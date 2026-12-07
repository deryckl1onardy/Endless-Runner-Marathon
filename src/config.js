// All tunables live here. World units are metres: x lateral (+right), y up, z forward along the road.
// Internal resolution: width is fixed at W; height H adapts to the viewport aspect (main.js writes it
// on resize, clamped to H_MIN..H_MAX). Anything that depends on H must read CFG.H live.
export const CFG = {
  W: 270,
  H: 480,
  H_MIN: 480,
  H_MAX: 640,

  lane: { count: 3, width: 2.2 },
  road: { half: 3.3, kerb: 0.55 }, // half-width of cobbles, kerb thickness

  cam: {
    yawDeg: 25,      // camera turned left of the road axis, so the road heads to the upper-right
    pitchDeg: 19,    // looking down
    height: 3.7,     // metres above the road
    back: 6.0,       // horizontal distance behind the runner, along the view direction
    F: 270,          // focal length in internal pixels
    anchorX: 0.40,   // where the runner's feet land on screen (fraction of W)
    anchorY: 0.72,   // (fraction of live H)
    followDamp: 5,   // lateral easing, 1/s
    near: 1.0,       // near plane (view depth, metres)
  },

  runner: { frameH: 68, heightM: 1.75 },

  world: {
    segLen: 3.0,     // length of one alternating road segment
    drawDist: 110,   // far clip, metres of view depth
    fogStart: 28,
    cell: 4,         // prop placement cell length
  },

  // forward speed (m/s) rises linearly from base to max over `ramp` seconds of running
  speed: { base: 8, max: 13, ramp: 75 },

  move: {
    laneTime: 0.18,        // eased lane change duration, s
    jumpApex: 1.1,         // m
    jumpAir: 0.62,         // s, takeoff to returning to the same floor
    landTime: 0.08,
    fastFallGravity: 3.2,  // gravity multiplier when sliding mid-air
    fastFallV: 9,          // m/s downward kick
    slideTime: 0.6,
    slideRecover: 0.1,
    buffer: 0.15,          // input buffer, s
    accel: 8,              // speed smoothing, 1/s
    stumbleTime: 0.7,
    heightStand: 1.75, heightSlide: 0.75, heightSlideRecover: 1.25,
    halfLen: 0.3, halfW: 0.4,
  },

  stamina: {
    max: 100, drain: 28, regen: 10, regenDelay: 0.5,
    minSprint: 5, low: 25,
    sprintMul: 1.4, exhaustMul: 0.85, exhaustTime: 1.2, stumbleMul: 0.5,
  },

  // pace multiplier (prototype, see game/pace.js): tiers x1 / x1.5 / x2 / x3 / x4, one tier = 1.0 of meter
  pace: {
    sprintFill: 0.2,     // meter per second while sprinting
    pass: 0.1,           // a hazard in your lane or the next one, cleared while jogging
    passSprint: 0.3,     // ...cleared while sprinting
    passBehind: 0.4,     // m behind the runner's centre at which a hazard counts as cleared
    grace: 1.2,          // s after a sprint ends before the meter starts to leak
    leak: 0.08,          // meter per second lost while jogging (after the grace)
    bumpLoss: 1,         // an elbow: one tier
    exhaustLoss: 0.5,    // running the stamina dry: half a tier
    // near miss ("NYARIS!"): a blocker you were still in front of with this little room left, a jump that clears the top by less than
    // nearClear, or a slide started this late under a sign. Pays pace and points (points x the multiplier).
    nearGap: 2.2, nearClear: 0.3, nearSlide: 0.22,
    nearPace: 0.35, nearScore: 25,
  },

  hearts: 3,
  invuln: 1.2,                 // s of invulnerability (blinking) after a hit
  pickup: { rx: 0.95, rz: 1.15, ry: 0.9 },   // generous grab radii around the runner
  hazard: { puddleSlow: 0.75, puddleTime: 0.6 },
  deck: { h: 1.2, x0: 1.1, x1: 3.3, ramp: 6 },   // raised walkway on the right lane
  endDelay: 1.8,               // s between the run ending and the results card (finish; deaths use 70%)

  seed: 1997,
};
