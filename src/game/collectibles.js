// Pickups: coin (+1 coin, +10 score), es teh (+25 stamina), gorengan (score x2 for 5 s).
// A pickup's `h` is its centre height above the walkable floor, so coins can float over a low
// obstacle, trail up the walkway ramp, or sit in a jump arc.
import { CFG } from '../config.js';
import { Pool } from '../engine/pool.js';

export const PICKUPS = {
  coin:     { id: 'coin',     sprite: 'coin',     score: 10, coins: 1 },
  esteh:    { id: 'esteh',    sprite: 'esteh',    score: 5,  stamina: 25 },
  gorengan: { id: 'gorengan', sprite: 'gorengan', score: 0,  multiplier: 2, seconds: 5 },
};

class Pickup {
  init(item, floorY) {
    this.def = PICKUPS[item.kind]; this.kind = item.kind;
    this.x = item.x; this.z = item.z; this.y = floorY + (item.h != null ? item.h : 0.7);
    this.taken = false; this.ph = (item.z * 7.1 + item.x * 3.3) % 6.28;
    return this;
  }
  queue(renderer, animMs, time) {
    const bob = Math.sin(time * 4 + this.ph) * 0.07;
    renderer.queueSprite(this.def.sprite, this.x, this.y + bob, this.z, animMs + this.ph * 100);
  }
}

const pool = new Pool(() => new Pickup(), (p, item, floorY) => p.init(item, floorY));
export const spawnPickup = (item, floorY) => pool.acquire(item, floorY);
export const releasePickup = (p) => pool.release(p);

export function collectPickups(ctx) {
  const { world, player, run, fx } = ctx;
  if (run.ended) return;
  const b = player.box(), R = CFG.pickup;
  const cy = b.h + b.height * 0.5;
  const z0 = Math.min(player.pd, player.dist) - R.rz * 0.5, z1 = player.dist + R.rz;
  for (const p of world.pickups) {
    if (p.taken || p.z < z0 || p.z > z1) continue;
    if (Math.abs(p.x - player.laneX) > R.rx || Math.abs(p.y - cy) > R.ry) continue;
    p.taken = true;
    const d = p.def;
    if (d.coins) run.coins += d.coins;
    if (d.score) run.addScore(d.score);
    if (d.stamina) player.stamina.add(d.stamina);
    if (d.multiplier) run.startMultiplier(d.multiplier, d.seconds);
    fx.sparkle(p.x, p.y, p.z, p.kind === 'coin' ? 8 : 14);
    run.emit('pickup', { kind: p.kind, x: p.x, y: p.y, z: p.z, coins: run.coins, score: run.score, multiplier: run.multiplier });
  }
}
