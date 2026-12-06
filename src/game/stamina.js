// Stamina 0..100. Sprint drains it, plain running regenerates it after a short delay.
import { CFG } from '../config.js';

export class Stamina {
  constructor() { this.reset(); }
  reset() { this.value = CFG.stamina.max; this.delay = 0; }

  get low() { return this.value < CFG.stamina.low; }       // HUD flag
  get canSprint() { return this.value >= CFG.stamina.minSprint; }
  get empty() { return this.value <= 0; }
  get frac() { return this.value / CFG.stamina.max; }

  add(n) { this.value = Math.max(0, Math.min(CFG.stamina.max, this.value + n)); }

  update(dt, sprinting) {
    const c = CFG.stamina;
    if (sprinting) {
      this.value = Math.max(0, this.value - c.drain * dt);
      this.delay = c.regenDelay;
    } else if (this.delay > 0) {
      this.delay -= dt;
    } else {
      this.value = Math.min(c.max, this.value + c.regen * dt);
    }
  }
}
