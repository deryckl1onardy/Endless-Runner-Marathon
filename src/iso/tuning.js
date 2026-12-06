// Isometric tuning. MUST be the first import of the entry (ES modules evaluate in import order), because the shared UI
// modules read CFG.W when they are evaluated. It only changes the shared CFG object of THIS page: /classic.html is a
// different page with its own copy, so the perspective game keeps its numbers.
import { CFG } from '../config.js';
import { HAZARDS } from '../game/hazards.js';
import { computeView } from './viewport.js';

// the internal resolution follows the viewport (main.js re-runs this on resize / rotation); no fixed W or H anywhere
{ const v = computeView(window.innerWidth || 375, window.innerHeight || 812); CFG.W = v.W; CFG.H = v.H; }

// Speed: base ramp 8 -> 9.5 m/s over 75 s, sprint x1.15 -> 10.9 m/s. The cap is 11 m/s so that a hazard is on screen
// at least 1.6 s before the runner reaches it in every lane (measured by view.lookAhead()).
CFG.speed = { base: 8, max: 9.5, ramp: 75 };
CFG.stamina.sprintMul = 1.15;
export const TOP_SPEED = 11;

// Hit rectangles follow the SPRITE-STACK models (1 art px = 1/16.97 m), not the classic billboards.
Object.assign(HAZARDS.cone, { halfW: 0.4, depth: 0.5 });
Object.assign(HAZARDS.crate, { halfW: 0.62, depth: 0.8, height: 0.72 });
Object.assign(HAZARDS.bajaj, { halfW: 0.78, depth: 2.3 });
Object.assign(HAZARDS.moto, { halfW: 0.95, depth: 0.7 });          // it crosses sideways: long axis along x
Object.assign(HAZARDS.gerobak, { halfW: 0.82, depth: 2.0 });
Object.assign(HAZARDS.rombong, { halfW: 0.78, depth: 1.9 });
Object.assign(HAZARDS.tumpukan, { halfW: 0.66, depth: 1.0 });
Object.assign(HAZARDS.kurir, { halfW: 0.55, depth: 2.0 });
Object.assign(HAZARDS.rakkain, { halfW: 0.74, depth: 0.75, height: 0.74 });
Object.assign(HAZARDS.angkot, { halfW: 0.85, depth: 3.7 });
Object.assign(HAZARDS.troli, { halfW: 0.78, depth: 2.6 });
Object.assign(HAZARDS.kuli, { halfW: 0.62, depth: 1.2 });
Object.assign(HAZARDS.crowd, { halfW: 0.95, depth: 2.2 });
Object.assign(HAZARDS.bis, { halfW: 0.95, depth: 5.9 });
Object.assign(HAZARDS.sepeda, { halfW: 0.45, depth: 1.7 });
Object.assign(HAZARDS.tukang, { halfW: 0.95, depth: 2.0 });
