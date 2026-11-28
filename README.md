# RegenDyna

Sample-efficient regenerative brake blending for EVs using Deep Dyna-Q on Simulink-generated drive
data. ME3106 Automotive Technology mini-project, IIT Patna.

- Spec: `docs/RegenDyna_PRD.pdf` (v1.0, locked)
- Orientation for humans and coding agents: `CLAUDE.md`
- Progress: `docs/STATUS.md`

## Quick start (Python side)

```bash
python3.11 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
pytest
```

## Quick start (MATLAB side)

```matlab
cd simulink
P = init_params();            % loads config/*.json
export_limits_grid();         % then run: pytest tests/test_limits_parity.py
```

## Pipeline

Simulink episodes → Parquet logs → reward + dataset → world-model ensemble → DreamEnv
(imagined rollouts) → Double DQN (Dyna, k = 5) → `qnet_weights.mat` → policy runs back in
Simulink (refresh rounds) → evaluation on 5 held-out scenarios vs baselines B0–B3.

## Status (frozen 6 Oct 2026, for the 10 Oct review)

Simulink evaluation on 20 held-out dev scenarios (training distribution; the PRD 9.4 test set
T1-T5 is untouched), mean over 3 training seeds:

| Controller | Return | Energy recovered |
|---|---|---|
| B1 always max regen | 89.3 | 88.5% |
| B3 myopic one-step optimiser | 88.8 | 88.2% |
| **Agent: Double DQN + CQL + advantage learning, k = 0** | **85.6** | 85.7% |
| Agent with planning (Dyna, k = 5) | 81.9 | 80.6% |
| B2 rule-based (production-like) | 67.4 | 65.4% |

Planning currently scores lower (H1 not supported), but ~2.7 of its 3.7-point deficit comes from its
6× larger update count, not the imagined data (`docs/STATUS.md`). Spec changes
pending team sign-off: `docs/PRD_CHANGELOG.md`. Plain-language explainer:
`docs/CLARIFICATION_NOTE.md`. Figures and tables: `reports/` (from `scripts/make_figures.py`).

## Reproduce the frozen numbers

```bash
python scripts/train_agent.py --rounds 0 --k 0 --seed 0 --cql --al-alpha 0.9    # seeds 0, 1, 2
cd python && python -m regen.export.export_weights ../runs/r0_k0_cql_al0.9_s0 && cd ..
matlab -batch "addpath('simulink'); run_eval('runs/r0_k0_cql_al0.9_s0/qnet_weights.mat', 'dev_r0_k0_cql_al0.9_s0', 5001:5020, 20)"
python scripts/make_figures.py --agent "DQN k=0 + AL=data/eval/dev_r0_k0_cql_al0.9_s0,..."
```

Round-0 data comes from `run_batch(0, 120, struct('p10',40,'p11',30,'p12',20,'p13',30), 1)` after
`build_model` (both in `simulink/`).
