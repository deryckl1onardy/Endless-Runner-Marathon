// Hazard definitions (data, separate from the art) and the runtime behaviours of the moving ones.
// kind: 'low'   - jump over it (feet above `height`)
//       'full'  - too tall to jump: change lane
//       'high'  - overhead bar: slide under it (player top below `clearance`)
//       'puddle'- no damage, slows the runner
// laneSpan: lanes it blocks (documentation + validator); halfW: lateral half extent in metres;
// depth: z length in metres.
import { CFG } from '../config.js';
import { Pool } from '../engine/pool.js';
import { P } from '../sprites/palette.js';
import { PigeonFlock } from './encounters/pigeons.js';

const LANE = CFG.lane.width;
export const laneX = (l) => l * LANE;

export const HAZARDS = {
  cone:     { id: 'cone',     sprite: 'cone',     kind: 'low',   laneSpan: 1, halfW: 0.5,  depth: 0.5, height: 0.65, damage: 'minor' },
  crate:    { id: 'crate',    sprite: 'crate',    kind: 'low',   laneSpan: 1, halfW: 0.62, depth: 0.8, height: 0.8,  damage: 'minor' },
  barrier:  { id: 'barrier',  sprite: 'barrier',  kind: 'full',  laneSpan: 1, halfW: 1.0,  depth: 0.5, height: 1.5,  damage: 'major' },
  // overhead banner across the whole road, bar between 1.1 m and 1.7 m: slide under it
  sign_low: { id: 'sign_low', sprite: 'sign_low', kind: 'high',  laneSpan: 3, halfW: 3.4,  depth: 0.5, clearance: 1.1, top: 1.75, damage: 'minor' },
  puddle:   { id: 'puddle',   sprite: 'puddle',   kind: 'puddle', laneSpan: 1, halfW: 0.82, depth: 1.0, height: 0.05, damage: null },
  // moving
  bajaj:    { id: 'bajaj',    sprite: 'bajaj_run', kind: 'full', laneSpan: 1, halfW: 0.92, depth: 1.6, height: 1.9, damage: 'major',
              move: 'bajaj', speed: 4.2, arm: 42, blinkGap: 27, blinkTime: 1.0, changeTime: 0.5 },
  moto:     { id: 'moto',     sprite: 'moto_run', kind: 'full', laneSpan: 1, halfW: 0.6, depth: 0.9, height: 1.5, damage: 'major',
              move: 'moto', crossSpeed: 7.5, warn: 1.2, startX: 5.6 },
  gerobak:  { id: 'gerobak',  sprite: 'cart',     kind: 'full', laneSpan: 1, halfW: 0.95, depth: 1.3, height: 1.8, damage: 'major',
              move: 'cart', speed: 1.8, arm: 60 },
  pigeons:  { id: 'pigeons',  kind: 'high', laneSpan: 2, damage: 'minor' },
  // Glodok: a rombong (pushcart with a steaming pot, parked), a tall stack of goods crates, a parked delivery motorbike
  rombong:  { id: 'rombong',  sprite: 'rombong',  kind: 'full', laneSpan: 1, halfW: 0.8,  depth: 1.9, height: 1.8, damage: 'major' },
  tumpukan: { id: 'tumpukan', sprite: 'tumpukan', kind: 'full', laneSpan: 1, halfW: 0.66, depth: 1.0, height: 1.6, damage: 'major' },
  kurir:    { id: 'kurir',    sprite: 'kurir',    kind: 'full', laneSpan: 1, halfW: 0.55, depth: 1.9, height: 1.3, damage: 'major' },
  // the lion dance (barongsai) troupe crosses the road after a drum cue; it blocks the lane it is crossing, like the moto
  lion:     { id: 'lion',     sprite: 'lion',     kind: 'full', laneSpan: 1, halfW: 1.2,  depth: 1.5, height: 1.7, damage: 'major',
              move: 'lion', crossSpeed: 3.4, warn: 1.7, startX: 6.4, beat: 0.34 },
  // Tanah Abang: a fabric rack (jump it), the angkot (a minibus that pulls out of its stop after a blinker, like the bajaj but bigger),
  // a porter (kuli panggul) walking with a huge sack, a porter's handcart of cloth bolts, and a crowd that gathers at the kerb and
  // then crosses in a wave (like the motorcycle: it reaches its danger lane exactly when the runner does)
  rakkain:  { id: 'rakkain',  sprite: 'crate',    kind: 'low',  laneSpan: 1, halfW: 0.74, depth: 0.75, height: 0.74, damage: 'minor' },
  angkot:   { id: 'angkot',   sprite: 'bajaj_run', kind: 'full', laneSpan: 1, halfW: 0.85, depth: 3.6, height: 2.0, damage: 'major',
              move: 'bajaj', speed: 3.6, arm: 50, blinkGap: 32, blinkTime: 1.2, changeTime: 0.7 },
  kuli:     { id: 'kuli',     sprite: 'cart',     kind: 'full', laneSpan: 1, halfW: 0.62, depth: 1.2, height: 2.0, damage: 'major',
              move: 'cart', speed: 1.6, arm: 55 },
  troli:    { id: 'troli',    sprite: 'cart',     kind: 'full', laneSpan: 1, halfW: 0.78, depth: 2.6, height: 1.8, damage: 'major',
              move: 'cart', speed: 1.4, arm: 60 },
  crowd:    { id: 'crowd',    sprite: 'moto_run', kind: 'full', laneSpan: 1, halfW: 0.95, depth: 2.2, height: 1.8, damage: 'major',
              move: 'crowd', crossSpeed: 3.2, warn: 1.4, startX: 4.7 },
  // ---- the other marathon runners that get in the way (all wear red / orange: warm red hurts). `sprite` is only the classic renderer's fallback.
  //  pelari   - a slow jogger who drifts a little inside his lane: overtake him by changing lane
  //  rombongan - a pace group of four holding a pace balloon: it covers two lanes (lane -0.5 / 0.5) and leaves exactly one free
  //  zigzag   - a weaving runner: head turn + arm swing 0.8 s before each lane change (like the bajaj's blinker)
  //  selfie   - flashes his phone for 1 s, then stops dead in his lane
  //  kram     - limps, then drops to sit on the road: a low obstacle you can jump
  //  elbow    - a fast runner who overtakes from behind in an adjacent lane; he only bumps you (stumble, no heart) if you change lane into him
  pelari:    { id: 'pelari',    sprite: 'crate', kind: 'full', laneSpan: 1, halfW: 0.5,  depth: 0.7, height: 1.7, damage: 'minor', move: 'jog', speed: 3.0, arm: 60, drift: 0.5, pad: 5 },
  rombongan: { id: 'rombongan', sprite: 'crate', kind: 'full', laneSpan: 2, halfW: 2.0,  depth: 1.3, height: 1.7, damage: 'minor', move: 'jog', speed: 3.6, arm: 80, drift: 0, pad: 5 },
  zigzag:    { id: 'zigzag',    sprite: 'crate', kind: 'full', laneSpan: 1, halfW: 0.5,  depth: 0.7, height: 1.7, damage: 'minor',
               move: 'bajaj', speed: 3.8, arm: 46, blinkGap: 16, blinkTime: 0.8, changeTime: 0.45 },
  selfie:    { id: 'selfie',    sprite: 'crate', kind: 'full', laneSpan: 1, halfW: 0.5,  depth: 0.7, height: 1.7, damage: 'minor', move: 'selfie', speed: 4.2, arm: 46, flashGap: 17, flash: 1.0, pad: 6 },
  kram:      { id: 'kram',      sprite: 'crate', kind: 'full', laneSpan: 1, halfW: 0.5,  depth: 0.8, height: 1.7, damage: 'minor', move: 'kram', speed: 2.0, arm: 50, sitGap: 11, sitH: 0.6, pad: 5 },
  elbow:     { id: 'elbow',     sprite: 'crate', kind: 'full', laneSpan: 1, halfW: 0.45, depth: 0.8, height: 1.7, damage: 'bump', move: 'elbow', rel: 4.5, behind: 4.5, pad: 0 },
  // ---- Sudirman. `sprite` is only the classic (perspective) renderer's fallback for the types it has no art for.
  //  bis    - a BRT bus pulls out of its halte: blinker (and an air-brake hiss), then it cuts into the next lane (like the angkot, longer)
  //  sepeda - a Car Free Day cyclist rolling along his lane at an easy pace (overtake him by changing lane)
  //  tukang - two site workers carry a long plank across the road after a whistle (like the crowd: they reach the danger lane when the runner does)
  bis:       { id: 'bis',       sprite: 'bajaj_run', kind: 'full', laneSpan: 1, halfW: 0.95, depth: 5.9, height: 2.6, damage: 'major',
               move: 'bajaj', speed: 3.4, arm: 56, blinkGap: 34, blinkTime: 1.2, changeTime: 0.8 },
  sepeda:    { id: 'sepeda',    sprite: 'crate', kind: 'full', laneSpan: 1, halfW: 0.45, depth: 1.7, height: 1.6, damage: 'minor', move: 'jog', speed: 5.2, arm: 70, drift: 0.3, pad: 6 },
  tukang:    { id: 'tukang',    sprite: 'moto_run', kind: 'full', laneSpan: 1, halfW: 0.95, depth: 2.0, height: 1.8, damage: 'major',
               move: 'crowd', crossSpeed: 3.0, warn: 1.6, startX: 4.7 },
};

const ease = (t) => t * t * (3 - 2 * t);

export class Hazard {
  init(item) {
    const d = HAZARDS[item.type];
    this.def = d; this.type = item.type;
    this.lane = item.lane || 0; this.to = item.to != null ? item.to : null;
    this.x = laneX(this.lane); this.z = item.z;
    this.item = item;
    this.state = 'idle'; this.t = 0; this.spent = false; this.done = false; this.dir = 0; this.live = true; this.passed = false; this.pm = null;
    this.armGap = item.gap || d.blinkGap || 0;
    this.ph = (item.z * 0.37) % 6.28; this.lt = 0; this.then = item.then != null ? item.then : null; this.chained = false;
    if (d.move === 'elbow') { this.live = false; this.state = 'wait'; }
    if (d.move === 'moto' || d.move === 'lion' || d.move === 'crowd') {
      this.dir = item.from < 0 ? 1 : -1;                // heading +x when it starts on the left roadside
      this.x = -this.dir * d.startX;
      const target = laneX(item.danger != null ? item.danger : 0);
      this.arrive = Math.abs(target - this.x) / d.crossSpeed;   // seconds from launch until it reaches the danger lane
    }
    return this;
  }

  update(dt, ctx) {
    const d = this.def, { player, run } = ctx;
    const gap = this.z - player.dist;
    if (d.move === 'bajaj') {
      if (this.state === 'idle' && gap < d.arm) this.state = 'drive';
      if (this.state === 'idle') return;
      this.z += d.speed * dt;
      if (this.state === 'drive' && this.to != null && gap < this.armGap) {
        this.state = 'blink'; this.t = 0;
        run.emit('bajajBlink', { lane: this.lane, to: this.to, dir: Math.sign(this.to - this.lane), z: this.z, type: this.type });
      } else if (this.state === 'blink') {
        this.t += dt;
        if (this.t >= d.blinkTime) { this.state = 'change'; this.t = 0; this.fromX = this.x; }
      } else if (this.state === 'change') {
        this.t += dt;
        const k = Math.min(1, this.t / d.changeTime);
        this.x = this.fromX + (laneX(this.to) - this.fromX) * ease(k);
        if (k >= 1) {
          this.lane = this.to; this.to = null; this.state = 'drive';
          if (this.then != null && !this.chained) { this.chained = true; this.to = this.then; this.armGap = Math.max(6, gap - 6); }      // the weaver's second move
        }
      }
    } else if (d.move === 'moto') {
      const eta = gap / Math.max(4, player.speed);
      if (this.state === 'idle' && eta <= d.warn + this.arrive + 0.25) { this.state = 'warn'; this.t = 0; }
      else if (this.state === 'warn') {
        this.t += dt;
        // launch once the runner is exactly `arrive` seconds away (after at least `warn` s of revving), so
        // the bike reaches the danger lane just as the runner does, whatever the speed
        if (this.t >= d.warn && eta <= this.arrive) { this.state = 'cross'; this.t = 0; }
      }
      else if (this.state === 'cross') {
        this.x += this.dir * d.crossSpeed * dt;
        if (Math.abs(this.x) > d.startX + 1.2) { this.state = 'gone'; this.live = false; this.done = true; }
      }
    } else if (d.move === 'lion') {
      const eta = gap / Math.max(4, player.speed);
      if (this.state === 'idle' && eta <= d.warn + this.arrive + 0.3) { this.state = 'warn'; this.t = 0; this.beatT = 0; this.beatN = 0; run.emit('lion', { phase: 'cue', z: this.z }); }
      else if (this.state === 'warn') {
        this.t += dt;
        if (this.t >= d.warn && eta <= this.arrive) { this.state = 'cross'; this.t = 0; }
      } else if (this.state === 'cross') {
        this.x += this.dir * d.crossSpeed * dt;
        if (Math.abs(this.x) > d.startX + 1.6) { this.state = 'gone'; this.live = false; this.done = true; }
      }
      if (this.state === 'warn' || this.state === 'cross') {                       // the drum keeps time the whole way across
        this.beatT += dt;
        if (this.beatT >= d.beat) { this.beatT -= d.beat; run.emit('lion', { phase: 'beat', n: this.beatN++ }); }
      }
    } else if (d.move === 'crowd') {
      const eta = gap / Math.max(4, player.speed);
      if (this.state === 'idle' && eta <= d.warn + this.arrive + 0.3) { this.state = 'warn'; this.t = 0; run.emit('crowd', { phase: 'cue', z: this.z }); }
      else if (this.state === 'warn') {
        this.t += dt;
        if (this.t >= d.warn && eta <= this.arrive) { this.state = 'cross'; this.t = 0; run.emit('crowd', { phase: 'go', z: this.z }); }
      } else if (this.state === 'cross') {
        this.x += this.dir * d.crossSpeed * dt;
        if (Math.abs(this.x) > d.startX + 1.4) { this.state = 'gone'; this.live = false; this.done = true; }
      }
    } else if (d.move === 'cart') {
      if (gap < d.arm) this.z += d.speed * dt;
    } else if (d.move === 'jog') {
      if (this.state === 'idle' && gap < d.arm) this.state = 'drive';
      if (this.state === 'drive') { this.z += d.speed * dt; this.lt += dt; if (d.drift) this.x = laneX(this.lane) + Math.sin(this.lt * 0.9 + this.ph) * d.drift; }
    } else if (d.move === 'selfie') {
      if (this.state === 'idle' && gap < d.arm) this.state = 'drive';
      if (this.state === 'drive' || this.state === 'flash') this.z += d.speed * dt;
      if (this.state === 'drive' && gap < d.flashGap) { this.state = 'flash'; this.t = 0; run.emit('selfie', { phase: 'flash', z: this.z }); }
      else if (this.state === 'flash') { this.t += dt; if (this.t >= d.flash) { this.state = 'stop'; this.t = 0; } }
      else if (this.state === 'stop') this.t += dt;
    } else if (d.move === 'kram') {
      if (this.state === 'idle' && gap < d.arm) this.state = 'limp';
      if (this.state === 'limp') { this.z += d.speed * dt; this.lt += dt; if (gap < d.sitGap) { this.state = 'sit'; this.t = 0; } }
      else if (this.state === 'sit') this.t += dt;
    } else if (d.move === 'elbow') {
      if (this.state === 'wait' && player.dist >= this.item.z) {
        // come up from behind in a lane next to the runner's (his preferred side first)
        const pl = Math.max(-1, Math.min(1, Math.round(player.laneX / LANE)));
        const pref = this.item.lane != null ? Math.sign(this.item.lane) || 1 : 1;
        let l = pl + pref; if (l < -1 || l > 1) l = pl - pref;
        this.lane = l; this.x = laneX(l); this.z = player.dist - d.behind; this.state = 'run'; this.live = true; this.t = 0;
        run.emit('elbow', { phase: 'cue', lane: l, z: this.z });
      } else if (this.state === 'run') {
        this.z += (Math.max(6, player.speed) + d.rel) * dt; this.t += dt;
        if (this.z > player.dist + 22) { this.state = 'gone'; this.live = false; this.done = true; }
      }
    }
  }

  rect() {
    const d = this.def, sit = d.move === 'kram' && this.state === 'sit';
    return { x0: this.x - d.halfW, x1: this.x + d.halfW, z0: this.z - d.depth / 2, z1: this.z + d.depth / 2,
      kind: sit ? 'low' : d.kind, height: sit ? d.sitH : d.height, clearance: d.clearance, top: d.top, damage: d.damage };
  }

  queue(renderer, animMs, time) {
    const d = this.def;
    let id = d.sprite, opts, t = animMs;
    if (d.move === 'bajaj' && this.state === 'blink') {
      const on = Math.floor(time * 6) % 2 === 0;
      if (on) id = this.to < this.lane ? 'bajaj_blink_l' : 'bajaj_blink_r';
      // the lane it is about to cut into, flagged on the road ahead of the bumper
      if (on) for (let k = 0; k < 3; k++) renderer.queueRect(laneX(this.to) + (k - 1) * 0.55, 0.03, this.z - 1.6 - k * 0.0, 0.28, P.yellow, 0.95);
    } else if (d.move === 'bajaj' && this.state === 'change') {
      id = Math.floor(time * 6) % 2 === 0 ? (this.to < this.lane ? 'bajaj_blink_l' : 'bajaj_blink_r') : 'bajaj_run';
    } else if (d.move === 'moto') {
      if (this.state === 'gone') return;
      opts = { flip: this.dir < 0 };
      let x = this.x;
      if (this.state === 'warn' || this.state === 'idle') { x += (Math.sin(time * 70) * 0.04) * (this.state === 'warn' ? 1 : 0); }
      renderer.queueSprite(id, x, 0, this.z, this.state === 'idle' ? animMs * 0.3 : animMs, opts);
      if (this.state === 'warn') {
        // telegraphed path: a flashing dashed line across the road at the bike's z
        if (Math.floor(time * 8) % 2 === 0) for (let i = -3; i <= 3; i++) renderer.queueRect(i * 0.95, 0.03, this.z, 0.3, P.orange, 0.95);
      }
      return;
    } else if (id === 'puddle') t = 0;
    renderer.queueSprite(id, this.x, 0, this.z, t, opts);
  }
}

const pool = new Pool(() => new Hazard(), (h, item) => h.init(item));
export const spawnHazard = (item) => (item.type === 'pigeons' ? new PigeonFlock(item) : pool.acquire(item));
export const releaseHazard = (h) => { if (h instanceof Hazard) pool.release(h); };
