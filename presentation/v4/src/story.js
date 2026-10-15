export const scenes = [
  {title:'RegenDyna',act:'The team',mode:'hero',layout:'cover',body:'ME3106 · Automotive Technology<br>Indian Institute of Technology Patna · 2026',detail:'team',source:'Team RegenDyna · car mesh: vicent091036 / three.js',notes:'Introduce all six members. The car is a visual surrogate, not the vehicle simulated in this project.'},
  {title:'The second<br>before the stop',act:'01 / Motion',mode:'drift',layout:'low',body:'A car carries energy. Braking decides where it goes.',source:'Cinematic driving illustration',notes:'Let the drift settle before speaking. The film starts with motion, then follows the energy inside the machine.'},
  {title:'One stop',act:'01 / Motion',mode:'wheel',detail:'stop',body:'At 60 km/h, the vehicle carries this much kinetic energy.',source:'½mv² · config/vehicle.json · curb mass',notes:'A single stop is a small energy event. A long descent repeats the decision hundreds of times.'},
  {title:'The descent<br>changes everything',act:'01 / Motion',mode:'drift',detail:'descent',body:'12 km at −7% releases gravitational energy before road losses.',source:'T3 geometry · config/scenarios.yaml · config/vehicle.json',notes:'This is potential energy, not recovered energy and not a T3 test result. Use the curb mass for this illustration.'},
  {title:'Heat',act:'01 / Motion',mode:'brake',layout:'center',body:'The pads turn motion into energy we cannot use again.',source:'Friction braking illustration',notes:'The camera enters the front wheel. Brake glow is illustrative, not a simulated disc temperature.'},
  {title:'Or charge',act:'01 / Motion',mode:'motor',layout:'low',body:'The same motor can work as a generator. The battery decides how much it can accept.',source:'PRD §7 · generator operation',notes:'Reverse power flow, not rotation. Friction remains available for the rest of the request.'},
  {title:'Open the machine',act:'02 / Anatomy',mode:'explode',layout:'low',body:'Body. Wheels. Electric drive. Battery. One braking request.',source:'Illustrative EV anatomy · detailed mesh used as a visual surrogate',notes:'The shell separates slowly, followed by the wheels. Added EV components illustrate our model, not the real Ferrari drivetrain.'},
  {title:'The road still<br>sets the demand',act:'02 / Anatomy',mode:'explode',detail:'forces',body:'Grade adds energy. Air drag and rolling resistance remove it.',source:'config/vehicle.json · longitudinal forces at 60 km/h, −7%',notes:'Explain the free-body balance. Wheel torque is in N·m, speed in m/s. The policy controls allocation, not the drive cycle.'},
  {title:'A motor has<br>an envelope',act:'02 / Anatomy',mode:'motor',detail:'motor',body:'Constant torque first. Constant power at higher speed.',source:'config/vehicle.json · peak torque, peak power, reduction',notes:'The motor torque reaches the wheel through the fixed reduction and driveline efficiency. All values use project config.'},
  {title:'The smallest<br>limit wins',act:'02 / Anatomy',mode:'motor',detail:'limit',body:'Motor capability and battery acceptance meet at the wheel.',source:'Equation 6 · config/limits.json · python/regen/limits.py',notes:'Also multiply by the low-speed taper. The safety map is deterministic and shared by MATLAB and Python.'},
  {title:'A full pack<br>closes the door',act:'02 / Anatomy',mode:'pack',detail:'soc',body:'More energy now leaves less capacity for the next descent.',source:'config/limits.json · f_soc',notes:'The curve is the configured derating map, not a learned prediction.'},
  {title:'Temperature<br>narrows the window',act:'02 / Anatomy',mode:'pack',detail:'temperature',body:'The battery accepts less charge when it is too cold or too hot.',source:'config/limits.json · f_temp',notes:'Temperature is a state variable and changes future availability. This makes the choice sequential.'},
  {title:'The battery<br>remembers',act:'02 / Anatomy',mode:'pack',detail:'battery',body:'SOC, temperature and polarisation carry the effect of each decision forward.',source:'PRD D2 · 1-RC ECM and lumped thermal model',notes:'Our own ECM tracks V1 explicitly. Thermal dynamics balance I²R heating with cooling to ambient.'},
  {title:'The pads<br>cover the rest',act:'02 / Anatomy',mode:'wheel',detail:'safety',body:'The controller requests a split. The safety layer applies the available regen and fills with friction.',source:'PRD D6 · simulink/build_model.m · config friction lag',notes:'The requested trajectory is shared across policies. Actuator lag can still cause transient torque deficit; measured H4 feasibility remains unresolved.'},
  {title:'What the literature<br>leaves open',act:'03 / The question',mode:'brain',layout:'wide',detail:'literature',source:'Team literature review §1–3 · 26 sources',notes:'Four source families: 5 reviews, 8 classical/MPC, 6 learning, 7 industry/battery. These are the team review counts.'},
  {title:'Thirteen controllers.<br>Seven criteria.',act:'03 / The question',mode:'brain',layout:'wide',detail:'matrix',source:'Team literature review §3 · B1–B7 and C1–C6 review IDs',notes:'Y yes, P partial, N no, S not stated. These B/C IDs are literature IDs, not the project baseline names. The gaps apply to this reviewed set only.'},
  {title:'A policy that<br>sees the next brake',act:'03 / The question',mode:'brain',layout:'wide',detail:'requirements',body:'Use battery state, value future recovery, and learn within a fixed simulation budget.',source:'Literature review §5–6 · PRD D8–D10',notes:'Our requirements also include battery stress, braking delivery, held-out evaluation and comparison with the myopic optimiser.'},
  {title:'One second.<br>Eleven choices.',act:'04 / The decision',mode:'brain',detail:'actions',body:'Choose the regen share while braking. Coasting permits only zero.',source:'PRD D4, D6 · config/train.yaml',notes:'The share is 0 to 1 in increments of 0.1. The action is held between decisions. Mask illegal actions in both selection and Bellman targets.'},
  {title:'Recovery has<br>a price',act:'04 / The decision',mode:'pack',layout:'wide',detail:'reward',source:'config/reward.yaml · reward computed only in Python',notes:'Energy is the gain. Charging stress, chatter, over-temperature and deficit are the four costs. There is no SOC or jerk reward term.'},
  {title:'Now changes later',act:'04 / The decision',mode:'pack',layout:'wide',detail:'sequence',source:'PRD D9 · sequential battery response · γ = 0.99',notes:'Taking regen now increases SOC and temperature. Those alter the limit available on the next braking event.'},
  {title:'The controller<br>inside the car',act:'04 / The decision',mode:'brain',detail:'qnet',body:'Eleven state features become eleven action values.',source:'python/regen/models/qnet.py · PRD D11',notes:'11–256–256–11, ReLU. MATLAB runs a hand-written MLP forward pass from exported weights. State order and normalisation are frozen.'},
  {title:'Five models.<br>One imagined future.',act:'04 / The decision',mode:'brain',layout:'wide',detail:'dyna',source:'PRD D9–D10 · ensemble.py · dream_env.py',notes:'Learn only battery response and step outputs; replay speed, demand and grade from logs. A random member is used each imagined step. Real and model buffers stay separate.'},
  {title:'Imagination earns<br>permission',act:'04 / The decision',mode:'brain',layout:'wide',detail:'gates',source:'PRD §10.3 · quality gates',notes:'All gates must pass to plan. Coverage passes after width recalibration; do not claim that proves true calibration. Horizon 20, truncate at ensemble disagreement.'},
  {title:'Two workshops.<br>Files between them.',act:'05 / Building it',mode:'lab',layout:'wide',detail:'pipeline',source:'PRD D1, D5, D11 · offline batch coupling',notes:'Simulink writes Parquet and JSON. Python computes rewards, trains, and exports MAT weights plus frozen stats. Python never calls MATLAB.'},
  {title:'A small data budget',act:'05 / Building it',mode:'lab',layout:'wide',detail:'budget',source:'PRD §9 · designed exploration budget',notes:'Round 0 is 120 episodes from four behaviour policies. Rounds 1 and 2 budget 30 each. This is the planned budget, not a claim that all rounds are complete.'},
  {title:'The first failure<br>was confidence',act:'05 / Building it',mode:'brain',detail:'divergence',body:'Unconstrained Q-values climbed far beyond the return scale. CQL stabilised training.',source:'docs/CLARIFICATION_NOTE.md · docs/STATUS.md · C1 pending team sign-off',notes:'Q reached 1,194 against a scale near 7.7. Explain why offline unseen actions can receive inflated values.'},
  {title:'Then the car saw<br>the wrong second',act:'05 / Building it',mode:'lab',layout:'wide',detail:'parity',source:'docs/STATUS.md · 6 Oct schema v2 fix',notes:'T_req_obs records the interval start, not the coming interval mean. Previous current uses true previous-second mean. The correction raised action agreement to 100% over 1,610 braking steps.'},
  {title:'Small action gaps<br>hid the decision',act:'05 / Building it',mode:'brain',detail:'advantage',body:'Advantage learning made the action ranking clearer and raised dev return.',source:'docs/STATUS.md · Round 0, 3 seeds · C4 pending sign-off',notes:'Plain k=0 averaged 71.5. Advantage learning k=0 averaged 85.6. These are dev findings, not held-out test claims.'},
  {title:'The evidence',act:'06 / What happened',mode:'hero',layout:'wide',detail:'ranking',source:'reports/tables/dev_metrics.csv · 20 dev scenarios · agents averaged over 3 seeds',notes:'The frozen k=0+AL policy beats the rate-limited rule, but remains below max-regen and the myopic baseline. Read the comparison honestly.'},
  {title:'85.7% recovered',act:'06 / What happened',mode:'pack',detail:'recovery',body:'The frozen agent recovers most of the available braking energy on the dev set.',source:'reports/tables/dev_metrics.csv · η_rec · dev set',notes:'Compare η_rec with B1. The degradation hypothesis is not established, and the number is not from T1–T5.'},
  {title:'Planning did not<br>pay for itself',act:'06 / What happened',mode:'brain',layout:'wide',detail:'planning',source:'docs/STATUS.md · 100k vs 600k update control · dev set',notes:'Most of the k=5 deficit is explained by extra updates. Equal-total-update comparison is pending. H1 remains unsupported.'},
  {title:'Watch the hesitation',act:'06 / What happened',mode:'wheel',layout:'wide',detail:'replay',source:'Real Simulink dev log · scenario 5010 · frozen agent vs B1',notes:'At cold battery conditions the agent sometimes backs off without entering the stress penalty. The chart uses logged actions, not cinematic car motion.'},
  {title:'The claims<br>still on trial',act:'06 / What happened',mode:'lab',layout:'wide',detail:'hypotheses',source:'PRD H1–H4 · docs/STATUS.md · T1–T5 remain untouched',notes:'H1 unsupported currently. H2 not met on dev. H3 needs evaluation. H4 feasibility is unresolved because friction lag can create onset shortfall even for baselines.'},
  {title:'Five drives<br>have the final word',act:'07 / The next run',mode:'drift',layout:'wide',detail:'tests',source:'config/scenarios.yaml · held-out T1–T5 · no new test runs',notes:'Show the test conditions. No held-out data was read or run while building this deck.'},
  {title:'The physical proof',act:'07 / The next run',mode:'motor',layout:'low',body:'A flywheel, generator and controllable friction pad could make the energy split tangible.',detail:'prototype',source:'Team playbook · proposed bench rig',notes:'Concept only, not built or validated. Replay and Simulink recordings are still pending assets and are not represented as completed demos.'},
  {title:'The next experiment<br>is a fair one',act:'07 / The next run',mode:'explode',layout:'wide',detail:'next',source:'docs/STATUS.md · next experiments before 17 Nov',notes:'Equal total update budgets first, then locked policy evaluation and team sign-off. Do not change limits or gates to manufacture a pass.'},
  {title:'Every brake<br>leaves a future',act:'08 / Return',mode:'hero',layout:'low',body:'RegenDyna · learning the energy split, one second at a time.',source:'ME3106 · IIT Patna',notes:'The car reassembles. Pause for the final camera move.'},
  {title:'Thank you',act:'08 / Return',mode:'hero',layout:'center',body:'RegenDyna<br>ME3106 · IIT Patna',source:'Questions and discussion',notes:'Thank the audience. Use SCENES to return directly to any evidence or physics scene.'},
];

export const clamp = (v, a=0, b=1) => Math.max(a,Math.min(b,v));
export const smooth = v => {v=clamp(v);return v*v*v*(v*(v*6-15)+10);};
export const segment = (time, start, duration) => smooth((time-start)/duration);
export function phaseAt(t, duration=7.5){return t>=duration?'HOLD':t<1.2?'UNLOCK':t<duration*.7?'TRANSFORM':'SETTLE';}
export const cameraPoses = {
  hero:[[5.7,1.8,-6.3],[1.65,.6,0],42], drift:[[5,1.1,-6],[1.3,.5,0],47],
  wheel:[[2.7,.8,-3.0],[1.5,.5,-1.1],36], brake:[[1.75,.55,-1.2],[.75,.38,-1.15],38],
  explode:[[7,4.6,-7.4],[.7,1.1,0],43], motor:[[3.7,1.8,-4.0],[1.15,.9,0],38],
  pack:[[4,4.8,-3.3],[1.5,.45,0],43], brain:[[6,3.4,-7],[2,1.3,0],42],
  lab:[[6.5,4.7,-7.6],[.6,.7,0],44],
};

// These shots are authored around the component being discussed, not a slide wall.
const shots={
  3:[[6.3,1.3,-4.5],[1.5,.5,0],44],
  7:[[7.4,6.7,-4.2],[1.3,1.2,0],42],
  9:[[3.8,1.2,-3.1],[1.2,1,0],40],
  11:[[3.7,6.3,-2.6],[1.4,.6,0],42],
  12:[[5.5,2.6,-4.6],[1.6,.8,0],40],
  17:[[4.6,1.7,-5.2],[1.8,1.4,0],42],
  19:[[5.4,5.8,-2.5],[1.2,.6,0],43],
  20:[[4.5,2.4,-4.8],[1.7,1.4,0],40],
  21:[[5,5,-4.6],[1.2,1.5,0],42],
  22:[[5.8,1.8,-5.5],[1.5,1.5,0],42],
  25:[[4.8,2.2,-6],[1.6,1.3,0],37],
  27:[[4.3,3.5,-5.5],[1.7,1.3,0],40],
  30:[[6.2,5.5,-3.8],[1.3,1.4,0],42],
  36:[[4.6,1.0,-6.8],[.8,.5,0],44],
  37:[[6.6,3.3,-6.6],[0,.65,0],42],
};
for(const [i,shot] of Object.entries(shots))scenes[i].shot=shot;
