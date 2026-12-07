// Pace multiplier (prototype). A risk / reward layer on the score: it builds while the runner sprints and clears hazards cleanly,
// leaks while they jog, and drops on mistakes. Every metre and every coin is scored at gorengan x pace.
//
//   run.pace      0 .. TIERS.length - 1 + 1 (float). The whole part is the tier, the fraction is the progress bar to the next one.
//   run.paceTier  floor(pace), capped at the top tier
//   run.paceMul   TIERS[paceTier]
//   run.paceMax   the highest tier reached this run (results / tuning)
//
// Sprinting is the engine (the meter fills only while it runs, plus extra for a hazard cleared at sprint speed), so stamina becomes the
// thing to manage and es teh becomes a target. Running dry costs pace, a hit loses it all. All numbers live in CFG.pace for tuning.
import { CFG } from '../config.js';

export const TIERS = [1, 1.5, 2, 3, 4];
const TOP = TIERS.length - 1;

export function resetPace(run) {
  run.pace = 0; run.paceTier = 0; run.paceMul = 1; run.paceMax = 0; run.paceIdle = 0; run.nearMisses = 0;
}

function setPace(run, v) {
  const p = Math.max(0, Math.min(TOP + 0.999, v));
  const before = run.paceTier;
  run.pace = p;
  run.paceTier = Math.min(TOP, Math.floor(p));
  run.paceMul = TIERS[run.paceTier];
  if (run.paceTier > before) {
    run.paceMax = Math.max(run.paceMax, run.paceTier);
    run.emit('paceUp', { tier: run.paceTier, mul: run.paceMul });
  } else if (run.paceTier < before) {
    run.emit('paceDown', { tier: run.paceTier, mul: run.paceMul });
  }
}

export const addPace = (run, n) => setPace(run, run.pace + n);

// Near miss bookkeeping, per hazard (h.pm, reset by Hazard.init). Decided while the hazard is in front of / under the runner, paid when
// it is cleared without a hit (updatePace). Puddles and elbows never count.
function watchNear(h, r, b, player, c) {
  if (r.kind === 'puddle' || r.damage === 'bump' || h.spent) return;
  const lateral = b.laneX + b.halfW > r.x0 && b.laneX - b.halfW < r.x1;
  if (!lateral) return;
  const gap = r.z0 - b.zFront;                                // metres of road left before the hazard's face
  const over = b.zFront > r.z0 && b.zBack < r.z1;             // the runner is level with it
  const pm = h.pm || (h.pm = { near: null });
  if (r.kind === 'full') { if (gap >= 0 && gap < c.nearGap && !player.airborne) pm.near = 'swerve'; return; }
  if (!over) return;
  if (r.kind === 'low' && b.h - r.height >= 0 && b.h - r.height < c.nearClear) pm.near = pm.near || 'jump';
  if (r.kind === 'high' && player.state === 'SLIDE' && pm.slideT == null) { pm.slideT = player.stateT; if (pm.slideT < c.nearSlide) pm.near = 'slide'; }
}

// Penalties, wired to RunState events once per session (listeners survive a reset).
export function bindPace(run) {
  run.on('hit', () => { if (run.pace > 0) { setPace(run, 0); run.emit('paceLost'); } });
  run.on('bump', () => setPace(run, run.pace - CFG.pace.bumpLoss));
  run.on('exhausted', () => setPace(run, run.pace - CFG.pace.exhaustLoss));
}

// One fixed step. Called after collisions, so a hazard hit this step is already `spent`.
export function updatePace(ctx, dt) {
  const { world, player, run } = ctx;
  if (!run.active || !player.running) return;
  const c = CFG.pace;

  // hazards the runner has just got past, in their lane or the next one, without being hurt by them
  const line = player.dist - c.passBehind;
  const b = player.box();
  for (const h of world.hazards) {
    if (h.passed || h.live === false) continue;
    const r = h.rect();
    watchNear(h, r, b, player, c);
    if (r.z1 >= line) continue;
    h.passed = true;
    if (h.spent || player.invuln > 0 || r.z1 < player.pd - c.passBehind - 1) continue;   // hit it, blinking through it, or already behind (seek, lap wrap)
    const cx = (r.x0 + r.x1) / 2;
    if (Math.abs(cx - player.laneX) > CFG.lane.width + 0.3) continue;      // two lanes away: nothing was dodged
    addPace(run, player.sprinting ? c.passSprint : c.pass);
    run.emit('paceDodge', { sprint: player.sprinting });
    if (h.pm && h.pm.near) {
      addPace(run, c.nearPace);
      run.addScore(c.nearScore);
      run.nearMisses++;
      run.emit('nearMiss', { type: h.type, how: h.pm.near, x: player.laneX, z: player.dist, sprint: player.sprinting });
    }
  }

  if (player.sprinting) {
    run.paceIdle = 0;
    addPace(run, c.sprintFill * dt);
  } else {
    run.paceIdle += dt;
    if (run.paceIdle > c.grace) setPace(run, run.pace - c.leak * dt);
  }
}
