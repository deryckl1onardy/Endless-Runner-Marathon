// RunState: everything the HUD, menus and audio need, plus a tiny event emitter.
// Events: hit, pickup, stumble, land, jump, slide, laneChange, sprintStart, exhausted, pigeons,
// bajajBlink, sectionStart, finish, runEnded (+ multiplierEnd, restart).
import { CFG } from '../config.js';
import { resetPace } from './pace.js';

export class RunState {
  constructor() { this.listeners = {}; this.reset(); }

  on(ev, fn) { (this.listeners[ev] || (this.listeners[ev] = [])).push(fn); return () => this.off(ev, fn); }
  off(ev, fn) { const l = this.listeners[ev]; if (l) { const i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); } }
  emit(ev, data = {}) {
    const l = this.listeners[ev];
    if (l) for (const fn of l.slice()) fn(data);
    const all = this.listeners['*'];
    if (all) for (const fn of all.slice()) fn(ev, data);
  }

  reset() {                                   // listeners survive a reset
    this.maxHearts = CFG.hearts;
    this.hearts = CFG.hearts;
    this.coins = 0;
    this._score = 0;
    this.distance = 0;
    this.multiplier = 1;
    this.multTime = 0;                        // seconds left of the gorengan x2
    this.invuln = 0;
    this.ended = false;
    this.finished = false;
    this.endReason = null;                    // 'dead' | 'finish'
    this.section = '';
    this.sectionIndex = -1;
    this.time = 0;
    this.stamina = 1;                         // 0..1 mirror of the player's stamina, for the HUD
    this.endless = false; this.lap = 0; this.loopBase = 0; this.lapFlag = false;   // endless: laps completed and the metres run on earlier laps
    resetPace(this);                          // pace multiplier (game/pace.js)
  }

  get score() { return Math.floor(this._score); }
  get scoreMultiplier() { return this.multiplier * this.paceMul; }    // gorengan x pace
  get total() { return this.loopBase + this.distance; }            // metres run in all, laps included
  get active() { return !this.ended && !this.finished; }

  addScore(n) { this._score += n * this.scoreMultiplier; }
  startMultiplier(mul, secs) { this.multiplier = mul; this.multTime = Math.max(this.multTime, secs); }

  update(dt, player) {
    if (this.ended) return;
    this.time += dt;
    this.invuln = Math.max(0, player.invuln);
    this.stamina = player.stamina.frac;
    if (this.multTime > 0) {
      this.multTime -= dt;
      if (this.multTime <= 0) { this.multTime = 0; this.multiplier = 1; this.emit('multiplierEnd'); }
    }
    if (!this.finished) {
      const dd = Math.max(0, player.dist - this.distance);
      this.distance = player.dist;
      this._score += dd * this.scoreMultiplier;
    }
  }

  // Damage entry point. Returns true when the heart was lost.
  hurt(info) {
    if (this.ended) return false;
    this.hearts = Math.max(0, this.hearts - 1);
    this.emit('hit', { ...info, hearts: this.hearts });
    return true;
  }

  endRun(reason) {
    if (this.ended) return;
    this.ended = true; this.endReason = reason;
    this.emit('runEnded', { reason, distance: this.distance, score: this.score, coins: this.coins, hearts: this.hearts, finished: reason === 'finish' });
  }
}
