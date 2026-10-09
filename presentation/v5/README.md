# RegenDyna v5: the transforming car

One real car mesh tells the whole story. It is sliced into ~70 armour plates; between beats every
plate unlocks, rides out on a hydraulic piston, ratchets round and locks into the next formation
(a wall of sources, a helix, a halo, the results columns, an exploded drivetrain), with synthesised
servo whine and a clank on every lock. Two sets: a black mirror studio and a photographic circuit
where the car drifts and brakes on our vehicle model and eq. 6 regen limit.

Open `index.html` (works from file://, no internet). Built from `src/` with `npm i && npm run build`.

| Key | Action |
|---|---|
| → / space / clicker | next beat (each transformation takes ~3.5 s, then the text arrives) |
| ← | previous beat |
| r | replay the current beat |
| m | sound on/off (sound starts after the first key press) |
| q | lite GPU mode (no mirror floor, no shadows, 1× resolution) |
| h | hide all text |
| f | fullscreen |

URL: `?b=12` starts at beat 12, `?t=8` freezes time at 8 s (stills), `?lite`.

Numbers come from `../deck_data.js` (`python presentation/build_data.py`). The car is a visual
stand-in; see `assets/CREDITS.md`.
