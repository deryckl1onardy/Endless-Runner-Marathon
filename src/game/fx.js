// Tiny world-space pixel particles (dust puffs). They live in world coordinates, so a puff left at
// the runner's feet stays on the road while the runner speeds away from it.
import { P } from '../sprites/palette.js';

const DUST = [P.wallHi, P.wall, P.ochre, P.payHi, P.wallSh];
const SPARK = [P.white, P.gold, P.yellow, P.white];
const WATER = ['#b4dcd2', '#5f9aa0', '#d8efe8', '#8cc4c0'];
const MAX = 220;

export class Fx {
  constructor() { this.list = []; this.seed = 7; }

  rnd() { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed / 4294967296; }

  // Radial burst along the ground (landing, takeoff).
  burst(x, y, z, n = 8, power = 1.6, up = 1.4, colors = DUST, size = 0.1) {
    for (let i = 0; i < n && this.list.length < MAX; i++) {
      const a = this.rnd() * Math.PI * 2, sp = (0.4 + this.rnd() * 0.6) * power;
      this.list.push({ x, y: y + 0.05, z, vx: Math.cos(a) * sp, vy: (0.3 + this.rnd()) * up, vz: Math.sin(a) * sp * 0.8,
        t: 0, life: 0.35 + this.rnd() * 0.25, size: size + this.rnd() * 0.08, c: colors[(this.rnd() * colors.length) | 0] });
    }
  }

  // Gold/white sparkle pop at a pickup (centre height y).
  sparkle(x, y, z, n = 9) {
    for (let i = 0; i < n && this.list.length < MAX; i++) {
      const a = this.rnd() * Math.PI * 2, sp = 0.8 + this.rnd() * 1.6;
      this.list.push({ x, y, z, vx: Math.cos(a) * sp * 0.6, vy: 0.6 + this.rnd() * 2.2, vz: Math.sin(a) * sp * 0.5,
        t: 0, life: 0.4 + this.rnd() * 0.3, size: 0.09 + this.rnd() * 0.07, c: SPARK[(this.rnd() * SPARK.length) | 0], float: true });
    }
  }

  splash(x, y, z, n = 12) { this.burst(x, y, z, n, 2.0, 2.6, WATER, 0.08); }

  // Trailing scuff behind the feet (sprint, slide). vzBack: how fast it is thrown backwards.
  trail(x, y, z, n = 1, vzBack = 0.5, up = 1.0) {
    for (let i = 0; i < n && this.list.length < MAX; i++) {
      this.list.push({ x: x + (this.rnd() - 0.5) * 0.5, y: y + 0.04, z, vx: (this.rnd() - 0.5) * 0.9, vy: (0.2 + this.rnd()) * up, vz: -vzBack * this.rnd(),
        t: 0, life: 0.28 + this.rnd() * 0.22, size: 0.08 + this.rnd() * 0.07, c: DUST[(this.rnd() * DUST.length) | 0] });
    }
  }

  update(dt) {
    const l = this.list;
    for (let i = l.length - 1; i >= 0; i--) {
      const p = l[i];
      p.t += dt;
      if (p.t >= p.life) { l[i] = l[l.length - 1]; l.pop(); continue; }
      p.vy -= (p.float ? 2.5 : 5) * dt;
      p.x += p.vx * dt; p.y = Math.max(p.float ? -9 : 0.02, p.y + p.vy * dt); p.z += p.vz * dt;
      p.vx *= 0.96; p.vz *= 0.96;
    }
  }

  queue(renderer) {
    for (const p of this.list) {
      const k = 1 - p.t / p.life;
      renderer.queueRect(p.x, p.y, p.z, p.size * (0.5 + 0.5 * k), p.c, Math.min(1, k * 1.6));
    }
  }
}
