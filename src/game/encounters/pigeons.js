// Pigeon chaos. A flock pecks on the road (the telegraph), and when the runner is ~15 m away it
// bursts into the air, flaps at head height across 1-2 lanes for ~1.5 s (a 'high' hazard: slide under
// it or change lane), then flies up and out of the scene.
import { CFG } from '../../config.js';
import { mulberry32 } from '../../util/rng.js';

const LANE = CFG.lane.width;
export const PIGEON_DEF = { id: 'pigeons', kind: 'high', clearance: 0.95, top: 2.15, damage: 'minor', depth: 3.2 };
const TRIGGER_GAP = 15, HAZARD_TIME = 1.75, CUE_GAP = 42;

export class PigeonFlock {
  constructor(item) {
    this.def = PIGEON_DEF;
    this.type = 'pigeons';
    this.lane = item.lane; this.span = item.span || 2;
    this.z = item.z;
    this.x0 = (this.lane - 0.5) * LANE;                 // left edge of the covered lanes
    this.x1 = (this.lane + this.span - 0.5) * LANE;
    this.state = 'peck'; this.t = 0; this.cued = false;
    this.spent = false; this.done = false;
    const rnd = mulberry32(Math.floor(item.z * 31) ^ 0x51ed);
    this.birds = [];
    const n = item.count || 8;
    for (let i = 0; i < n; i++) {
      this.birds.push({
        x: this.x0 + 0.35 + rnd() * (this.x1 - this.x0 - 0.7), z: item.z - 1.3 + rnd() * 2.6,
        ph: rnd() * 6, y: 0, vy: 0, side: rnd() < 0.5 ? -1 : 1, rise: 3 + rnd() * 1.6, hover: 1.2 + rnd() * 0.75, face: rnd() < 0.5,
      });
    }
  }

  update(dt, ctx) {
    const { player, run, fx } = ctx;
    const gap = this.z - player.dist;
    if (this.state === 'peck') {
      if (!this.cued && gap < CUE_GAP) { this.cued = true; run.emit('pigeons', { phase: 'cue', z: this.z }); }
      if (gap < TRIGGER_GAP) {
        this.state = 'fly'; this.t = 0;
        run.emit('pigeons', { phase: 'takeoff', z: this.z, lane: this.lane, span: this.span });
        for (const b of this.birds) fx.burst(b.x, 0, b.z, 2, 0.7, 0.9);
      }
      return;
    }
    this.t += dt;
    if (this.state === 'fly') {
      // rise to head height, hover and drift toward the runner, flapping
      const drift = this.t < 1.6 ? -2.4 : 0;
      for (const b of this.birds) {
        b.z += drift * dt;
        const target = b.hover + Math.sin(this.t * 14 + b.ph) * 0.12;
        b.y += (target - b.y) * (1 - Math.exp(-9 * dt));
      }
      this.z += drift * dt;
      if (this.t >= 1.5) this.state = 'leave';
    } else if (this.state === 'leave') {
      for (const b of this.birds) { b.vy += 9 * dt; b.y += b.vy * dt * 0.55 + 2.2 * dt; b.x += b.side * 1.6 * dt; b.z += 1.5 * dt; }
      if (this.t > 3.6) this.done = true;
    }
    if (this.t > HAZARD_TIME) this.spent = true;     // stops being dangerous once it has climbed away
  }

  rect() {
    return { x0: this.x0 - 0.25, x1: this.x1 + 0.25, z0: this.z - PIGEON_DEF.depth / 2, z1: this.z + PIGEON_DEF.depth / 2,
      kind: 'high', clearance: PIGEON_DEF.clearance, top: PIGEON_DEF.top, damage: 'minor', height: 0 };
  }
  get live() { return this.state === 'fly' || (this.state === 'leave' && this.t < HAZARD_TIME); }

  queue(renderer, animMs, time) {
    for (const b of this.birds) {
      if (this.state === 'peck') {
        // peck cycle: head up/down, each bird on its own phase; some shuffle around
        const t = animMs + b.ph * 400;
        renderer.queueSprite('pigeon_peck', b.x + Math.sin(time * 0.8 + b.ph) * 0.1, 0, b.z, t, { flip: b.face });
      } else {
        renderer.queueSprite('pigeon_fly', b.x, b.y, b.z, animMs + b.ph * 200, { flip: b.face });
      }
    }
  }
}
