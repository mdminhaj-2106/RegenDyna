// The story, beat by beat. Each beat names its set, the plate formation, the camera shot and the
// overlay (a <section data-beat> in index.html with the same index). Chapters start a new act.
const dev = window.DECK.dev;
const cols = ['B1 max-regen', 'B3 myopic', 'DQN k=0 + AL', 'Dyna k=5 + AL', 'B2 rule-based', 'B0 friction'].map(k => Math.max(1, Math.round(Math.abs(dev[k].return) / 6)));

export const BEATS = [
  { set: 'studio', form: 'car', shot: 'hero', light: 1, intro: true },                     // cover
  { set: 'studio', form: 'explode', shot: 'wide', light: 1 },                                // title
  { set: 'circuit', form: 'car', shot: 'chase', drive: 'brake', ch: 'I' },                    // every stop is a choice
  { set: 'circuit', form: 'car', shot: 'heli', drive: 'drift' },                              // ghat numbers
  { set: 'studio', form: 'wall', shot: 'wall', light: .8, ch: 'II' },                         // 26 sources
  { set: 'studio', form: 'helix', shot: 'orbit', light: .7 },                                 // K1-K7
  { set: 'studio', form: 'wall', shot: 'wallLeft', light: .6 },                               // matrix
  { set: 'studio', form: 'orbit', shot: 'low', light: .55 },                                  // the gap
  { set: 'studio', form: 'halo', shot: 'orbit', light: .7 },                                  // R1-R5
  { set: 'studio', form: 'car', shot: 'side', light: .9 },                                    // problem statement
  { set: 'studio', form: 'car', shot: 'profile', light: 1, ch: 'III', forces: true },          // free-body
  { set: 'studio', form: 'lift', shot: 'motor', light: 1 },                                   // gear reduction
  { set: 'studio', form: 'lift', shot: 'liftWide', light: .9 },                               // motor curve
  { set: 'studio', form: 'explode', shot: 'wide', light: .8 },                                // regen limit
  { set: 'studio', form: 'lift', shot: 'pack', light: .8, pack: 'cold' },                     // derating
  { set: 'studio', form: 'car', shot: 'wheel', light: .8, disc: true },                       // blending + safety
  { set: 'studio', form: 'lift', shot: 'pack', light: .8, pack: 'heat' },                     // battery heat
  { set: 'studio', form: 'orbit', shot: 'wide', light: .6 },                                  // stress
  { set: 'studio', form: 'helix', shot: 'orbit', light: .6, ch: 'IV' },                       // decision
  { set: 'studio', form: 'halo', shot: 'low', light: .6 },                                    // reward
  { set: 'circuit', form: 'car', shot: 'trackside', drive: 'drift' },                         // why RL
  { set: 'studio', form: 'wall', shot: 'wallLeft', light: .6 },                               // Q-network
  { set: 'studio', form: 'orbit', shot: 'orbit', light: .6 },                                 // Dyna
  { set: 'studio', form: 'explode', shot: 'side', light: .7 },                                // two worlds
  { set: 'studio', form: 'explode', shot: 'low', light: .5, ch: 'V', chaos: true },           // six failures
  { set: 'studio', form: 'orbit', shot: 'wide', light: .5 },                                  // Q blow-up
  { set: 'studio', form: 'helix', shot: 'orbit', light: .6 },                                 // action gap
  { set: 'studio', form: 'columns', data: cols, shot: 'columns', light: .9, ch: 'VI', towers: true },   // leaderboard
  { set: 'studio', form: 'wall', shot: 'wallLeft', light: .6 },                               // planning
  { set: 'circuit', form: 'car', shot: 'chase', drive: 'replay' },                            // replay 5010
  { set: 'studio', form: 'halo', shot: 'wide', light: .7 },                                   // scorecard
  { set: 'studio', form: 'car', shot: 'hero', light: .8, ch: 'VII' },                         // next
  { set: 'studio', form: 'car', shot: 'outro', light: .35, outro: true },                     // thank you
];
export const CHAPTERS = { I: 'Every stop is a choice', II: 'What exists', III: 'The physics', IV: 'The method', V: 'Building it', VI: 'The evidence', VII: 'What comes next' };
