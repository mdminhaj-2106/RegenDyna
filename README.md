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
