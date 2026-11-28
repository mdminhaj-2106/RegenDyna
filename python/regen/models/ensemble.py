"""Probabilistic ensemble world model (PRD v1.0 section 10, decision D9). Owner: R3.

Learns ONLY the endogenous battery response:  p_phi(dz, y | z, x, u)
  inputs (13, z-scored): z=(SOC, T_b, V1), x=(v, v_next, T_req, P_trac, grade, T_amb), u,
                         T_rg_max (computed by limits.py), braking flag, I_mean_{t-1}
  outputs (7, z-scored): dSOC, dT_b, dV1, E_rec, I_mean, c_chg, deficit -- Gaussian mean + logvar
Do NOT learn speed / driver / limits / reward.

Spec: 5 members, each on a bootstrap resample of D_real; MLP 3x200 SiLU; PETS-style soft-bounded
logvar; loss = Gaussian NLL + 0.01*(max_logvar - min_logvar); Adam lr 1e-3, wd 1e-5, batch 256,
<=200 epochs, early stop on val NLL (patience 10). Retrain from scratch every round.
Quality gates (train.yaml:gates) decide whether planning is allowed (k -> 0 if any fails).
"""
from __future__ import annotations

import numpy as np
import torch
from torch import nn

from ..limits import load_limit_params, regen_limit_wheel_Nm

WM_INPUTS = ["SOC", "T_b", "V1", "v", "v_next", "T_req", "P_trac", "grade", "T_amb",
             "u", "T_rg_max", "braking", "I_prev"]
WM_OUTPUTS = ["dSOC", "dT_b", "dV1", "E_rec", "I_mean", "c_chg", "deficit"]


def build_wm_transitions(episodes):
    """Raw (unnormalised) world-model transitions (PRD 10.2) from episode logs.

    Returns (X, Y): X is (N, 13) per WM_INPUTS, Y is (N, 7) per WM_OUTPUTS. `u` is the COMMANDED
    action u_cmd (what an imagined rollout would query the model with), not the realised u_eff.
    """
    lp = load_limit_params()
    X, Y = [], []
    for df, _meta in episodes:
        df = df.sort_values("t").reset_index(drop=True)
        n = len(df)
        I_prev_col = np.concatenate([[0.0], df["I_mean"].to_numpy(float)[:-1]])
        T_rg_max_col = regen_limit_wheel_Nm(df["v"].to_numpy(float), df["SOC"].to_numpy(float),
                                             df["T_b"].to_numpy(float), lp)
        for i in range(n - 1):
            row, nxt = df.iloc[i], df.iloc[i + 1]
            X.append([row["SOC"], row["T_b"], row["V1"], row["v"], row["v_next"], row["T_req"],
                      row["P_trac"], row["grade"], row["T_amb"], row["u_cmd"], T_rg_max_col[i],
                      float(row["braking"]), I_prev_col[i]])
            Y.append([nxt["SOC"] - row["SOC"], nxt["T_b"] - row["T_b"], nxt["V1"] - row["V1"],
                      row["E_rec"], row["I_mean"], row["c_chg"], row["deficit"]])
    return np.asarray(X, dtype=np.float64), np.asarray(Y, dtype=np.float64)


def fit_wm_norm_stats(X, Y):
    def stats(arr, names):
        out = {}
        for j, name in enumerate(names):
            col = arr[:, j]
            std = float(col.std())
            out[name] = {"mean": float(col.mean()), "std": std if std > 1e-9 else 1.0}
        return out
    return {"inputs": stats(X, WM_INPUTS), "outputs": stats(Y, WM_OUTPUTS)}


def _normalize(arr, stats, names):
    arr = np.atleast_2d(np.asarray(arr, dtype=np.float64))
    out = np.empty_like(arr)
    for j, name in enumerate(names):
        s = stats[name]
        out[:, j] = (arr[:, j] - s["mean"]) / s["std"]
    return out


def _denormalize(arr, stats, names):
    out = np.empty_like(arr)
    for j, name in enumerate(names):
        s = stats[name]
        out[:, j] = arr[:, j] * s["std"] + s["mean"]
    return out


def _gaussian_nll(mean, logvar, target):
    return (0.5 * (logvar + (target - mean) ** 2 / torch.exp(logvar))).sum(dim=1).mean()


class GaussianMLP(nn.Module):
    """3x200 SiLU body, Gaussian (mean, logvar) head, PETS-style soft-bounded logvar."""

    def __init__(self, n_in: int = 13, hidden=(200, 200, 200), n_out: int = 7, min_logvar_init: float = -10.0):
        super().__init__()
        layers = []
        d = n_in
        for h in hidden:
            layers += [nn.Linear(d, h), nn.SiLU()]
            d = h
        self.body = nn.Sequential(*layers)
        self.mean_head = nn.Linear(d, n_out)
        self.logvar_head = nn.Linear(d, n_out)
        self.max_logvar = nn.Parameter(torch.full((n_out,), 0.5))
        self.min_logvar = nn.Parameter(torch.full((n_out,), min_logvar_init))

    def forward(self, x):
        h = self.body(x)
        mean = self.mean_head(h)
        logvar = self.logvar_head(h)
        logvar = self.max_logvar - nn.functional.softplus(self.max_logvar - logvar)
        logvar = self.min_logvar + nn.functional.softplus(logvar - self.min_logvar)
        return mean, logvar


class Ensemble:
    """5-member probabilistic ensemble (PRD 10.2). fit() trains from scratch every round."""

    def __init__(self, n_members: int = 5, hidden=(200, 200, 200), n_in: int = 13, n_out: int = 7,
                 seed: int = 0, min_logvar_init: float = -10.0):
        self.n_members = n_members
        self.members = [GaussianMLP(n_in, hidden, n_out, min_logvar_init) for _ in range(n_members)]
        self.stats = None
        self.sigma_scale = np.ones(n_out)   # per-output post-hoc width fix, fit on TRAIN (see training.py)
        self.rng = np.random.default_rng(seed)

    def fit(self, X_train, Y_train, X_val, Y_val, lr=1e-3, weight_decay=1e-5, batch=256,
            max_epochs=200, patience=10, logvar_bound_reg=0.01):
        self.stats = fit_wm_norm_stats(X_train, Y_train)
        Xt = torch.tensor(_normalize(X_train, self.stats["inputs"], WM_INPUTS), dtype=torch.float32)
        Yt = torch.tensor(_normalize(Y_train, self.stats["outputs"], WM_OUTPUTS), dtype=torch.float32)
        Xv = torch.tensor(_normalize(X_val, self.stats["inputs"], WM_INPUTS), dtype=torch.float32)
        Yv = torch.tensor(_normalize(Y_val, self.stats["outputs"], WM_OUTPUTS), dtype=torch.float32)
        n = Xt.shape[0]
        val_nlls = []
        for member in self.members:
            opt = torch.optim.Adam(member.parameters(), lr=lr, weight_decay=weight_decay)
            idx = self.rng.integers(0, n, size=n)   # bootstrap resample (PRD 10.2)
            Xb, Yb = Xt[idx], Yt[idx]
            best_val, best_state, bad = float("inf"), None, 0
            for _epoch in range(max_epochs):
                perm = torch.randperm(Xb.shape[0])
                for s0 in range(0, Xb.shape[0], batch):
                    bidx = perm[s0:s0 + batch]
                    mean, logvar = member(Xb[bidx])
                    loss = _gaussian_nll(mean, logvar, Yb[bidx]) + logvar_bound_reg * (
                        member.max_logvar.sum() - member.min_logvar.sum())
                    opt.zero_grad()
                    loss.backward()
                    opt.step()
                with torch.no_grad():
                    mean_v, logvar_v = member(Xv)
                    val_nll = _gaussian_nll(mean_v, logvar_v, Yv).item()
                if val_nll < best_val - 1e-4:
                    best_val, best_state, bad = val_nll, {k: v.clone() for k, v in member.state_dict().items()}, 0
                else:
                    bad += 1
                    if bad >= patience:
                        break
            if best_state is not None:
                member.load_state_dict(best_state)
            val_nlls.append(best_val)
        return val_nlls

    def predict(self, X, member: int | None = None):
        """X: raw physical inputs, (N,13). Returns raw (mean, std) of the 7 outputs.
        member=None -> stacked over every member, shape (n_members, N, 7)."""
        xn = _normalize(X, self.stats["inputs"], WM_INPUTS)
        xt = torch.tensor(xn, dtype=torch.float32)
        idxs = range(self.n_members) if member is None else [member]
        out_std = np.array([self.stats["outputs"][name]["std"] for name in WM_OUTPUTS]) * self.sigma_scale
        means, stds = [], []
        with torch.no_grad():
            for i in idxs:
                mean_n, logvar_n = self.members[i](xt)
                means.append(_denormalize(mean_n.numpy(), self.stats["outputs"], WM_OUTPUTS))
                stds.append(np.exp(0.5 * logvar_n.numpy()) * out_std)
        if member is not None:
            return means[0], stds[0]
        return np.stack(means), np.stack(stds)

    def sample_step(self, x_raw, member: int, rng: np.random.Generator):
        """One imagined step (DreamEnv). x_raw: (13,) raw inputs. Samples (not just the mean) from
        the chosen member's Gaussian, which is what makes rollouts stochastic (PRD 10.4)."""
        mean, std = self.predict(x_raw[None, :], member=member)
        sample = mean[0] + std[0] * rng.standard_normal(len(WM_OUTPUTS))
        return sample[:3], sample[3:]   # dz=(dSOC,dT_b,dV1), y=(E_rec,I_mean,c_chg,deficit)

    def disagreement(self, x_raw):
        """Std across members of predicted dSOC, dT_b (raw units) -- DreamEnv's truncation gate.
        ponytail: raw std, so bold regen (bigger changes) is cut more often (59% vs 22-26% at
        braking). A relative "normalised" std was tried and did worse (PRD_CHANGELOG C5, rejected)."""
        means, _ = self.predict(x_raw[None, :])   # (n_members, 1, 7)
        m = means[:, 0, :]
        return float(m[:, 0].std()), float(m[:, 1].std())


def _openloop_20step_mae(ensemble: Ensemble, val_episodes, H: int = 20):
    soc_errs, tb_errs = [], []
    lp = load_limit_params()
    for df, _meta in val_episodes:
        df = df.sort_values("t").reset_index(drop=True)
        n = len(df)
        if n <= H:
            continue
        for t0 in range(0, n - H, H):   # non-overlapping windows
            z = np.array([df["SOC"].iloc[t0], df["T_b"].iloc[t0], df["V1"].iloc[t0]])
            I_prev = 0.0 if t0 == 0 else float(df["I_mean"].iloc[t0 - 1])
            for h in range(H):
                row = df.iloc[t0 + h]
                T_rg_max = regen_limit_wheel_Nm(np.array([row["v"]]), np.array([z[0]]),
                                                 np.array([z[1]]), lp)[0]
                x = np.array([z[0], z[1], z[2], row["v"], row["v_next"], row["T_req"],
                              row["P_trac"], row["grade"], row["T_amb"], row["u_cmd"], T_rg_max,
                              float(row["braking"]), I_prev])
                means, _ = ensemble.predict(x[None, :])
                mean_pred = means.mean(axis=0)[0]
                z = z + mean_pred[:3]
                I_prev = mean_pred[4]
            actual = df.iloc[t0 + H - 1]
            soc_errs.append(abs(z[0] - actual["SOC"]))
            tb_errs.append(abs(z[1] - actual["T_b"]))
    soc_mae = float(np.mean(soc_errs)) if soc_errs else float("nan")
    tb_mae = float(np.mean(tb_errs)) if tb_errs else float("nan")
    return soc_mae, tb_mae


def _calibration_2sigma(ensemble: Ensemble, X_val, Y_val):
    means, stds = ensemble.predict(X_val)         # (n_members, N, 7) each
    mix_mean = means.mean(axis=0)
    mix_var = (stds ** 2 + means ** 2).mean(axis=0) - mix_mean ** 2   # law of total variance
    mix_std = np.sqrt(np.maximum(mix_var, 1e-12))
    inside = np.abs(Y_val - mix_mean) <= 2 * mix_std
    return float(inside.mean())


def evaluate_gates(ensemble: Ensemble, val_episodes, cfg: dict):
    """One-step R2, 20-step open-loop SOC/T_b MAE, 2-sigma calibration (PRD 10.3).
    cfg: train.yaml's top level (or just its "gates" sub-dict) -- either works."""
    gates = cfg["gates"] if "gates" in cfg else cfg
    X_val, Y_val = build_wm_transitions(val_episodes)
    means, _ = ensemble.predict(X_val)
    mean_pred = means.mean(axis=0)

    def r2(y_true, y_pred):
        ss_res = np.sum((y_true - y_pred) ** 2)
        ss_tot = np.sum((y_true - y_true.mean()) ** 2)
        return 1.0 - ss_res / max(ss_tot, 1e-12)

    r2_dSOC = r2(Y_val[:, 0], mean_pred[:, 0])
    r2_dTb = r2(Y_val[:, 1], mean_pred[:, 1])
    r2_Erec = r2(Y_val[:, 3], mean_pred[:, 3])
    soc_mae, tb_mae = _openloop_20step_mae(ensemble, val_episodes)
    coverage = _calibration_2sigma(ensemble, X_val, Y_val)

    passed = {
        "r2_dSOC": r2_dSOC >= gates["r2_min"],
        "r2_dTb": r2_dTb >= gates["r2_min"],
        "r2_Erec": r2_Erec >= gates["r2_min"],
        "soc_mae_20step": soc_mae < gates["soc_mae_20step"],
        "tb_mae_20step": tb_mae < gates["tb_mae_20step_K"],
        "calibration": gates["calib_2sigma"][0] <= coverage <= gates["calib_2sigma"][1],
    }
    metrics = {"r2_dSOC": r2_dSOC, "r2_dTb": r2_dTb, "r2_Erec": r2_Erec, "soc_mae_20step": soc_mae,
               "tb_mae_20step": tb_mae, "calibration_coverage": coverage}
    return metrics, all(passed.values()), passed
