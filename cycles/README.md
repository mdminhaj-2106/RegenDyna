Drive cycles as plain workspace `.mat` files (column vectors `t_s`, `v_ms`, speed vs time).

This project is **not** using the Powertrain Blockset Drive Cycle Data add-on (not installed with
the course MATLAB), so `simulink/run_episode.m` loads every cycle the same way, via
`cycles/<name_lower>.mat`.

**Done** (raw sources in `raw_downloads/`, converted by `convert_raw_cycles.py` -> `*.csv` ->
`simulink/convert_cycle_csvs.m` -> `*.mat`; duration/top-speed sanity-checked against each
standard's published numbers):

- `udds.mat` (1369 s, 56.7 mph top speed), `hwfet.mat` (765 s, 59.9 mph), `us06.mat` (600 s,
  80.3 mph) -- EPA dynamometer drive schedules, source was mph, converted to m/s.
- `nedc.mat` (1184 s) -- UN/ECE urban (ECE-15) x4 + extra-urban (EUDC) x1, source was km/h.
- `wltp_class3.mat` (1800 s, 131.3 km/h top speed) -- WLTP Class 3b (this vehicle is ~69 W/kg,
  well above the 34 W/kg Class 3a/3b split), source was km/h.

**Still missing:**

- `jc08.mat` -- TODO(R1). The downloaded `raw_downloads/jc08_raw.pdf` is the WRONG document: it's
  a 98-page Japanese regulation on emissions *test procedure* (measurement equipment, CVS
  apparatus, correction factors), not the JC08 speed-vs-time schedule. Needs re-sourcing: look for
  the actual JC08 driving pattern table (a short numeric time/speed list), not a testing-method
  regulation.
- `midc.mat` (test scenarios T2, T5) -- TODO(R1). `raw_downloads/midc_raw.pdf` is also the WRONG
  document: it's "The Central Motor Vehicles Rules, 1989" (489 pages, licensing/registration/
  vehicle-construction law), unrelated to the Modified Indian Driving Cycle's speed trace. MIDC is
  less commonly published in clean form than the others; if it can't be found, the PRD's own
  minimum-tier fallback (section 16) already anticipates dropping T5, though T2 also depends on
  it and isn't on that list -- worth a team decision, not something to route around quietly.
- `ghat_descent.mat` - custom: 3 km flat approach, 12 km descent at -7% avg at 40-55 km/h with
  stop-and-go hairpins, 2 km flat (test scenario T3). Not downloadable -- R1 needs to author this
  one directly (e.g. as a synthesized profile matching the spec, or from a real route).
- `smoketest.mat` - NOT a real drive cycle. Written by `simulink/make_synthetic_cycle.m`, only to
  smoke-test build_model.m/run_episode.m/verify_model.m. Never use it in the PRD's real experiments.
