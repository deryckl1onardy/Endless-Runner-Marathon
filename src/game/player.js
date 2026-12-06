// Player: explicit finite-state machine + lane / jump / slide / sprint physics (world space only).
//
// States: RUN, LANE_CHANGE, JUMP, FALL, LAND, SLIDE, SPRINT, STUMBLE, EXHAUSTED, ENDED.
//
// SPRINT is NOT a separate FSM node: it is the flag `player.sprinting` layered over the grounded /
// airborne states (you can sprint through a lane change, a jump, a slide...). `player.state` is the
// base state; `player.label` reports 'SPRINT' for RUN/LANE_CHANGE while sprinting, which is what the
// debug overlay shows. Layering keeps the transition table small and avoids RUN<->SPRINT x JUMP...
// state explosions.
//
// The lane tween (eased laneX) is orthogonal to the FSM: left/right retarget it in any state that
// allows lane input (RUN and LANE_CHANGE by changing the state; air/land/slide/exhausted keep it).
//
// Transition table: TABLE[state][action] -> rule name (see RULES) | 'buffer' | undefined (rejected).
// 'buffer' holds the action for CFG.move.buffer seconds and retries when the state frees up.
import { CFG } from '../config.js';
import { Stamina } from './stamina.js';

export const S = {
  RUN: 'RUN', LANE_CHANGE: 'LANE_CHANGE', JUMP: 'JUMP', FALL: 'FALL', LAND: 'LAND', SLIDE: 'SLIDE',
  SPRINT: 'SPRINT', STUMBLE: 'STUMBLE', EXHAUSTED: 'EXHAUSTED', ENDED: 'ENDED',
};

const SPR = { sprintStart: 'sprintOn', sprintEnd: 'sprintOff' };
const LANES = { left: 'lane', right: 'lane' };
const GROUND = { ...LANES, ...SPR, jump: 'jump', slide: 'slide' };

export const TABLE = {
  RUN: { ...GROUND },
  LANE_CHANGE: { ...GROUND },
  JUMP: { ...LANES, ...SPR, slide: 'fastFall' },              // slide in the air: fast-fall, then slide
  FALL: { ...LANES, ...SPR, slide: 'fastFall', jump: 'buffer' },
  LAND: { ...LANES, ...SPR, jump: 'buffer', slide: 'buffer' },
  SLIDE: { ...LANES, ...SPR, jump: 'jump', slide: 'buffer' },  // jump cancels the slide; slide again waits
  STUMBLE: { sprintEnd: 'sprintOff' },
  EXHAUSTED: { ...LANES, sprintEnd: 'sprintOff' },
  ENDED: {},
};

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (t) => t * t * (3 - 2 * t);

// jump physics derived from apex + airtime: apex = v0^2/2g, airtime = 2 v0/g
const J = CFG.move;
const G = (8 * J.jumpApex) / (J.jumpAir * J.jumpAir);
const V0 = (G * J.jumpAir) / 2;

const RULES = {
  lane(p, a) {
    const dir = a === 'left' ? -1 : 1;
    const next = p.lane + dir;
    if (next < -1 || next > 1) return false;                  // road edge
    p.lane = next;
    p.laneFrom = p.laneX; p.laneTo = next * CFG.lane.width; p.laneT = 0; p.laneDir = dir;
    p.emit('laneChange', { dir, lane: next });
    if (p.state === S.RUN || p.state === S.LANE_CHANGE) p._enter(S.LANE_CHANGE);
    return true;
  },
  jump(p) {
    p.v = V0; p.fastFall = false; p.pendingSlide = false;
    p._enter(S.JUMP);
    p.fx.burst(p.laneX, p.h, p.dist, 3, 0.9, 0.9);
    p.emit('jump', { h: p.h });
    return true;
  },
  slide(p) { p.slidePhase = 0; p._enter(S.SLIDE); return true; },
  fastFall(p) {
    if (p.state === S.JUMP) p._enter(S.FALL);
    p.v = Math.min(p.v, -J.fastFallV); p.fastFall = true; p.pendingSlide = true;
    return true;
  },
  sprintOn(p) {
    if (!p.stamina.canSprint) return false;                   // below 5: cannot start
    p.sprinting = true; p.emit('sprintStart'); return true;
  },
  sprintOff(p) { p.sprinting = false; return true; },
};

export class Player {
  constructor(world, fx) {
    this.world = world; this.fx = fx;
    this.emit = () => {};            // set by main: (event, data) => run.emit(...)
    this.stamina = new Stamina();
    this.reset();
  }

  reset() {
    this.state = S.RUN; this.stateT = 0; this.time = 0; this.runTime = 0;
    this.dist = 0; this.lane = 0; this.laneX = 0; this.h = 0; this.v = 0;
    this.laneFrom = 0; this.laneTo = 0; this.laneT = 1; this.laneDir = 0;
    this.speed = CFG.speed.base;
    this.sprinting = false; this.fastFall = false; this.pendingSlide = false; this.exhaustPending = false;
    this.slidePhase = 0;
    this.invuln = 0; this.slowT = 0; this.slowMul = 1; this.stumbleOnLand = false; this.finished = false; this.speedMul = 1;
    this.buffer = [];
    this.animMs = 0; this.dustT = 0;
    this.running = true;                  // false -> 'idle' animation, no forward motion
    this.stamina.reset();
    this.snapPrev();
  }

  snapPrev() { this.pd = this.dist; this.px = this.laneX; this.ph = this.h; }

  get label() { return this.sprinting && (this.state === S.RUN || this.state === S.LANE_CHANGE) ? S.SPRINT : this.state; }
  get airborne() { return this.state === S.JUMP || this.state === S.FALL; }
  get floor() { return this.world.floor(this.laneX, this.dist); }
  get baseSpeed() { return (CFG.speed.base + (CFG.speed.max - CFG.speed.base) * Math.min(1, this.runTime / CFG.speed.ramp)) * (this.speedMul || 1); }

  // World-space collision box for Phase 3: x centre, feet height, body height, z extents.
  box() {
    let height = J.heightStand;
    if (this.state === S.SLIDE) height = this.slidePhase === 0 ? J.heightSlide : J.heightSlideRecover;
    return { laneX: this.laneX, h: this.h, height, zFront: this.dist + J.halfLen, zBack: this.dist - J.halfLen, halfW: J.halfW };
  }

  _enter(s) {
    this.state = s; this.stateT = 0;
    if (s === S.STUMBLE || s === S.EXHAUSTED || s === S.ENDED) this.sprinting = false;
    if (s === S.EXHAUSTED) { this.exhaustPending = false; this.emit('exhausted'); }
    if (s === S.SLIDE) this.emit('slide');
  }

  // Phase 3 hooks.
  stumble() {
    if (this.state === S.ENDED) return;
    this.buffer.length = 0;
    if (this.h - this.floor > 0.05) { this.v = Math.min(this.v, 0); this._enter(S.FALL); this.stumbleOnLand = true; this.emit('stumble', { air: true }); return; }
    this.v = 0; this._enter(S.STUMBLE); this.emit('stumble', { air: false });
  }
  slowDown(mul, time) { this.slowMul = mul; this.slowT = Math.max(this.slowT, time); }
  finishRun() { this.finished = true; this.sprinting = false; this.buffer.length = 0; this._enter(S.ENDED); }
  // endless: the runner carries on after the finish gantry
  resumeRun() { this.finished = false; this.running = true; this._enter(S.RUN); }
  end() { this._enter(S.ENDED); }

  // Feed one action name. Returns true when accepted.
  handle(action) {
    const rule = TABLE[this.state][action];
    if (!rule) return false;
    if (rule === 'buffer') { this.buffer.push({ action, until: this.time + J.buffer }); return false; }
    return RULES[rule](this, action);
  }

  _drainBuffer() {
    if (!this.buffer.length) return;
    if (this.state !== S.RUN && this.state !== S.LANE_CHANGE) return;
    const live = this.buffer.filter((b) => b.until > this.time);
    this.buffer.length = 0;
    for (const b of live) if (this.handle(b.action)) break;
  }

  update(dt) {
    this.snapPrev();
    this.time += dt; this.stateT += dt;
    if (this.invuln > 0) this.invuln -= dt;
    if (this.slowT > 0) this.slowT -= dt;
    const st = this.state;
    if (st !== S.ENDED && this.running) this.runTime += dt;

    // lane tween (eased, fixed duration)
    if (this.laneT < 1) {
      this.laneT = Math.min(1, this.laneT + dt / CFG.move.laneTime);
      this.laneX = this.laneFrom + (this.laneTo - this.laneFrom) * ease(this.laneT);
    }

    // timed state exits
    switch (this.state) {
      case S.LANE_CHANGE: if (this.laneT >= 1) this._enter(S.RUN); break;
      case S.LAND: if (this.stateT >= J.landTime) this._enter(S.RUN); break;
      case S.SLIDE:
        if (this.slidePhase === 0 && this.stateT >= J.slideTime) this.slidePhase = 1;
        if (this.stateT >= J.slideTime + J.slideRecover) this._enter(S.RUN);
        break;
      case S.STUMBLE: if (this.stateT >= J.stumbleTime) this._enter(S.RUN); break;
      case S.EXHAUSTED: if (this.stateT >= CFG.stamina.exhaustTime) this._enter(S.RUN); break;
    }

    // vertical: gravity in the air, floor following on the ground (raised walkway aware)
    const floor = this.floor;
    if (this.airborne) {
      const g = G * (this.fastFall ? J.fastFallGravity : 1);
      this.h += this.v * dt - 0.5 * g * dt * dt;
      this.v -= g * dt;
      if (this.state === S.JUMP && this.v <= 0) this._enter(S.FALL);
      if (this.v <= 0 && this.h <= floor) this._land(floor);
    } else if (this.state === S.ENDED) {
      this.h = Math.max(floor, this.h - 6 * dt);             // settle after the run ended mid-air
    } else if (this.h - floor > 0.02) {
      this.v = 0; this._enter(S.FALL);                      // walked off a ledge
    } else {
      this.h = floor;                                        // snap up/down onto the surface
    }

    // buffered input
    this._drainBuffer();

    // sprint + stamina
    if (this.sprinting && (this.state === S.STUMBLE || this.state === S.ENDED)) this.sprinting = false;
    this.stamina.update(dt, this.sprinting);
    if (this.sprinting && this.stamina.empty) { this.sprinting = false; this.exhaustPending = true; }
    if (this.exhaustPending && (this.state === S.RUN || this.state === S.LANE_CHANGE || this.state === S.LAND)) {
      this._enter(S.EXHAUSTED);
    }

    // forward motion, smoothed toward the state's target speed
    let mul = 1;
    if (this.sprinting) mul = CFG.stamina.sprintMul;
    if (this.state === S.EXHAUSTED) mul = CFG.stamina.exhaustMul;
    if (this.state === S.STUMBLE) mul = CFG.stamina.stumbleMul;
    if (this.slowT > 0) mul *= this.slowMul;
    const target = !this.running || this.state === S.ENDED ? 0 : this.baseSpeed * mul;
    this.speed += (target - this.speed) * (1 - Math.exp(-J.accel * dt));
    this.dist += this.speed * dt;
    this.animMs += dt * 1000 * (this.speed / CFG.speed.base);

    // dust: sprint scuffs and slide spray at the feet
    if (!this.airborne) {
      this.dustT -= dt;
      if (this.dustT <= 0) {
        if (this.state === S.SLIDE && this.slidePhase === 0) { this.fx.trail(this.laneX, this.h, this.dist, 2, 2.2, 1.3); this.dustT = 0.05; }
        else if (this.sprinting) { this.fx.trail(this.laneX, this.h, this.dist - 0.2, 1, 1.2); this.dustT = 0.07; }
        else this.dustT = 0;
      }
    }
  }

  _land(floor) {
    this.h = floor; this.v = 0;
    const hard = this.fastFall;
    this.fastFall = false;
    this.emit('land', { hard });
    this.fx.burst(this.laneX, floor, this.dist, hard ? 11 : 8, hard ? 2.2 : 1.7);
    if (this.pendingSlide) { this.pendingSlide = false; this.slidePhase = 0; this._enter(S.SLIDE); }
    else if (this.stumbleOnLand) { this.stumbleOnLand = false; this.stumble(); }
    else this._enter(S.LAND);
  }

  // Animation tag + clock for the current state.
  anim() {
    if (this.finished) return { tag: 'finish', t: this.stateT * 1000 };
    if (this.state === S.ENDED) return { tag: 'stumble', t: 400 };
    switch (this.state) {
      case S.JUMP: return { tag: this.v > V0 * 0.35 ? 'jump_up' : 'jump_air', t: this.stateT * 1000 };
      case S.FALL: return { tag: 'fall', t: this.stateT * 1000 };
      case S.LAND: return { tag: 'land', t: this.stateT * 1000 };
      case S.SLIDE: return { tag: 'slide', t: this.stateT * 1000 };
      case S.STUMBLE: return { tag: 'stumble', t: this.stateT * 1000 };
      case S.EXHAUSTED: return { tag: 'exhausted', t: this.stateT * 1000 };
      case S.LANE_CHANGE: return { tag: this.laneDir < 0 ? 'lane_l' : 'lane_r', t: this.stateT * 1000 };
      default:
        if (!this.running) return { tag: 'idle', t: this.time * 1000 };
        return { tag: this.sprinting ? 'sprint' : 'run', t: this.animMs };
    }
  }

  // Interpolated render state between the previous and current sim step.
  renderState(a) {
    return { dist: this.pd + (this.dist - this.pd) * a, laneX: this.px + (this.laneX - this.px) * a, h: this.ph + (this.h - this.ph) * a };
  }

  draw(renderer, rs) {
    const floor = this.world.floor(rs.laneX, rs.dist);
    const up = Math.max(0, rs.h - floor);
    renderer.queueShadow(rs.laneX, rs.dist, 0.55 - 0.18 * clamp(up / 1.1, 0, 1), clamp(1 - up / 2.4, 0.5, 1), floor);
    const a = this.anim();
    // invulnerability: blink between solid and ghosted
    const al = this.invuln > 0 && Math.floor(this.time * 16) % 2 ? 0.3 : 1;
    renderer.queueSprite('runner_' + a.tag, rs.laneX, rs.h, rs.dist, a.t, { alpha: al });
  }
}
