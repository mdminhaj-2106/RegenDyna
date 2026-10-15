# RegenDyna v4 — The braking film

Open `index.html` in Chrome. The committed `app.js` embeds the car, photographic
track environment and decoder, so playback also works offline by double-clicking
the HTML. Keep `presentation/vendor/fonts/` and `presentation/deck_data.js` alongside
the version folders. V1, V2 and V3 are unchanged.

38 new scenes follow motion, mechanical anatomy, the research question, learning,
implementation failures, dev evidence and next experiments. No old plate engine is
loaded. Fonts retain the saved Merriweather / Ubuntu preference. Mechanical shots
use an explicit 7.5-second unlock / transform / settle sequence, then hold for the
presenter. Navigation is deliberately locked during most of a transformation.

Controls: arrows / clicker / space to navigate; R replay; P pause; N presenter notes;
G scene index; Q low GPU mode; H clean camera view. Fullscreen button is at the top
right. Touch swipes and discrete wheel navigation also work. Reduced-motion OS
preferences shorten camera transitions and suppress the idle dolly.

`?s=6&t=10` selects zero-based scene 6 and freezes motion at 10 seconds. `?lite`
reduces pixel ratio and disables shadows and planar reflections.

Build with `npm run build` here. This reuses V3's **installed** pinned three.js 0.169
and esbuild 0.24 dependencies without changing its source or package files. If those
dependencies are absent, install them in V3 first. Playback never needs node_modules.
Run `npm test` for content, timing and independence checks.

For browser checks, start a dedicated headless Chrome with remote debugging on
port 9224, a temporary user-data directory, and software WebGL if needed. Run
`node render-check.mjs all` here. This opens local files, checks all 38 compositions
at 1600 × 900 and saves screenshots under `/private/tmp/regendyna-v4-<scene>.png`.
The script is for that isolated test browser, not a personal browser profile.
`node render-check.mjs motion` also checks navigation locking, pause/resume and
settling into the held camera shot after the 7.5-second transformation.

Numbers come from the existing generated `deck_data.js`, which is produced by
`presentation/build_data.py` from project configs and reports. The 12 km / −7%
potential-energy illustration follows the PRD T3 geometry. Historical diagnostic
figures (1,194; 71.5; 82.9; 94% / 100% agreement) are explicitly sourced to STATUS.
No simulation, training, or held-out test evaluation was run for this deck.

The Ferrari shell is a cinematic visual surrogate. Added motor, 96-cell pack,
reduction, bus and controller boards are illustrative EV anatomy, **not** a
Ferrari conversion or engineering CAD. Drift, tyre smoke and brake glow are art
direction, not model outputs. The real scenario-5010 chart uses existing logged
actions. The bench rig and missing recordings remain labelled pending.

Asset credits are in `assets/CREDITS.md`. GPU smoothness still needs rehearsal on
the actual presentation laptop; Q switches off the most expensive rendering.
