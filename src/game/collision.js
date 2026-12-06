// World-space hazard test against player.box(): lane (x) overlap, then a z window (swept over the
// last sim step so fast sprinting cannot tunnel), then the height test by hazard kind.
import { CFG } from '../config.js';
import { P } from '../sprites/palette.js';

const PUDDLE_FX = ['#b4dcd2', '#5f9aa0'];

function overlaps(b, r, pd, pdPrev) {
  if (b.laneX + b.halfW <= r.x0 || b.laneX - b.halfW >= r.x1) return false;
  const zf = b.zFront, zb = Math.min(b.zBack, pdPrev - (b.zFront - b.zBack) / 2);   // sweep back to where we were
  return zf > r.z0 && zb < r.z1;
}

function heightHit(b, r) {
  switch (r.kind) {
    case 'low': case 'full': return b.h < r.height;                       // feet below the top: not cleared
    case 'high': return b.h + b.height > r.clearance && b.h < r.top;      // head into the bar
    case 'puddle': return b.h < 0.12;
    default: return false;
  }
}

// Returns nothing; mutates player/run/fx. ctx: {world, player, run, fx, god}
export function resolveCollisions(ctx) {
  const { world, player, run, fx } = ctx;
  if (run.ended || run.finished) return;
  const b = player.box();
  const prev = player.pd;
  const onDeck = world.floor(player.laneX, player.dist) > 0.5;
  for (const h of world.hazards) {
    if (h.spent || h.done || h.live === false) continue;
    const r = h.rect();
    if (onDeck && r.kind !== 'high') continue;            // the deck is above ground-level hazards
    if (!overlaps(b, r, player.dist, prev)) continue;
    if (!heightHit(b, r)) continue;

    if (r.kind === 'puddle') {
      h.spent = true;
      player.slowDown(CFG.hazard.puddleSlow, CFG.hazard.puddleTime);
      fx.splash(player.laneX, 0.05, player.dist + 0.3);
      run.emit('puddle', { x: player.laneX, z: player.dist });
      continue;
    }
    if (player.invuln > 0 || ctx.god) continue;           // blinking: pass through
    if (r.damage === 'bump') {                            // an elbow: a stumble, never a heart
      h.spent = true;
      run.emit('bump', { x: player.laneX, z: player.dist });
      player.invuln = CFG.invuln * 0.6;
      fx.burst(player.laneX, Math.max(0, player.h) + 0.4, player.dist + 0.3, 6, 1.6, 1.6);
      player.stumble();
      break;
    }
    h.spent = true;                                       // a hazard only hurts once
    run.hurt({ id: h.def.id, damage: r.damage, kind: r.kind, x: player.laneX, z: player.dist });
    player.invuln = CFG.invuln;
    fx.burst(player.laneX, Math.max(0, player.h) + 0.4, player.dist + 0.3, r.damage === 'major' ? 14 : 9, 2.2, 2.2);
    if (run.hearts <= 0) {
      player.end();
      run.endRun('dead');
    } else {
      player.stumble();
    }
    break;
  }
}
