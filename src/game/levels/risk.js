// Risky rewards (prototype): moves coin lines and gorengan off the safe path and onto the lane that asks something of the runner.
// Runs on the built level, so the authored district files stay as they are and every seed / lap gets it.
//
//   low hazard  (cone, crate...)   -> the coins arc over it: the jump is the way to take them
//   high hazard (low sign)         -> a low line under it: the slide is the way to take them
//   full blocker (barrier, stall)  -> a line in its lane that ends just short of it: take them and switch late
//   gorengan                       -> hung over a low hazard (jump for it), or just in front of a blocker (switch late)
//
// Coins are only MOVED (a nearby group in another lane), never added, so the totals stay the same and the safe lane stays open
// for a new player. Pickups never hurt, so the fairness validator is untouched (it only reads hazards).
import { CFG } from '../../config.js';
import { HAZARDS } from '../hazards.js';

const LANE = CFG.lane.width;
const laneOf = (x) => Math.round(x / LANE);
const R = {
  share: 0.75,          // fraction of eligible hazards that get a lure
  search: [-16, 6],     // metres around the hazard to look for a coin group to move
  maxCoins: 8,
  lateGap: 3.0,         // a full blocker's lure ends this far in front of its face (about 0.3 s at speed)
  arc: 1.3,
};

export function riskify(L, rnd) {
  const inDeck = (z) => L.decks.some((d) => z > d.z0 - 10 && z < d.z1 + 10);
  const inGap = (z) => L.gaps.some(([a, b]) => z > a - 6 && z < b + 6) || L.crossings.some(([a, b]) => z > a - 6 && z < b + 6);
  const blocked = (lane, z0, z1, skip) => L.hazards.some((o) => o !== skip && (o.lane ?? 0) === lane && o.z > z0 - 2 && o.z < z1 + 2);
  const coinsNear = (lane, z0, z1) => L.pickups.some((p) => p.kind === 'coin' && laneOf(p.x) === lane && p.z > z0 && p.z < z1);
  const eligible = L.hazards.filter((h) => {
    const d = HAZARDS[h.type];
    return d && !d.move && h.lane != null && (d.kind === 'low' || d.kind === 'high' || d.kind === 'full')
      && h.z > 40 && h.z < L.finishZ - 30 && !inDeck(h.z) && !inGap(h.z);
  });
  let moved = 0, lures = 0;
  for (const h of eligible) {
    if (rnd() > R.share) continue;
    const d = HAZARDS[h.type], hl = d.laneSpan === 3 ? 0 : h.lane;
    if (coinsNear(hl, h.z - 12, h.z + 4)) continue;                     // already authored as a lure
    // the coin group to move: the biggest run of coins in another lane around the hazard
    const lo = h.z + R.search[0], hi = h.z + R.search[1];
    const byLane = new Map();
    for (const p of L.pickups) if (p.kind === 'coin' && p.z > lo && p.z < hi && laneOf(p.x) !== hl) {
      const l = laneOf(p.x); if (!byLane.has(l)) byLane.set(l, []); byLane.get(l).push(p);
    }
    let group = [];
    for (const g of byLane.values()) if (g.length > group.length) group = g;
    if (group.length < 3) continue;
    group.sort((a, b) => Math.abs(a.z - h.z) - Math.abs(b.z - h.z));
    const n = Math.min(R.maxCoins, group.length), take = group.slice(0, n);
    // where the lure goes
    const step = 2, x = hl * LANE;
    let place;
    if (d.kind === 'low') place = (i) => ({ z: h.z - (n - 1) + i * step, h: 0.7 + R.arc * 4 * (i / (n - 1)) * (1 - i / (n - 1)) });
    else if (d.kind === 'high') place = (i) => ({ z: h.z - (n - 1) + i * step, h: 0.55 });
    else { const end = h.z - d.depth / 2 - R.lateGap; place = (i) => ({ z: end - (n - 1 - i) * step, h: 0.7 }); }
    const z0 = place(0).z, z1 = place(n - 1).z;
    if (blocked(hl, z0, z1, h) || inDeck(z0) || inDeck(z1)) continue;
    for (const p of take) L.pickups.splice(L.pickups.indexOf(p), 1);
    for (let i = 0; i < n; i++) { const q = place(i); L.pickups.push({ kind: 'coin', x, z: q.z, h: q.h, risk: d.kind }); }
    moved += n; lures++;
  }
  // gorengan: hang each one over the nearest low hazard (a jump for it), else put it right in front of a blocker (grab it, switch late)
  let gor = 0;
  const used = new Set();
  const spotFree = (lane, z) => !L.pickups.some((q) => laneOf(q.x) === lane && Math.abs(q.z - z) < 1.5);
  for (const p of L.pickups) {
    if (p.kind !== 'gorengan' || p.h > 1.5) continue;
    let best = null, bestD = Infinity;
    for (const h of eligible) {
      const k = HAZARDS[h.type].kind;
      if (used.has(h) || (k !== 'low' && k !== 'full') || h.z < p.z - 25 || h.z > p.z + 45) continue;
      const z = k === 'low' ? h.z : h.z - HAZARDS[h.type].depth / 2 - 2.2;
      if (!spotFree(h.lane, z) || (k === 'full' && blocked(h.lane, z, z, h))) continue;
      const dd = Math.abs(h.z - p.z) + (k === 'full' ? 10 : 0);              // prefer the jump
      if (dd < bestD) { best = { h, z, k }; bestD = dd; }
    }
    if (!best) continue;
    used.add(best.h);
    p.x = best.h.lane * LANE; p.z = best.z; p.h = best.k === 'low' ? 2.05 : 0.7; p.risk = best.k;
    gor++;
  }
  L.pickups.sort((a, b) => a.z - b.z);
  L.risk = { moved, lures, gorengan: gor };
}
