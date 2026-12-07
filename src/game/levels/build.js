// Level builder: turns a ROUTE (an ordered list of districts, see src/districts/index.js) or a single district into the
// flat level the world streams ({hazards, pickups, props, sections, decks, gaps, finishZ, length}). Seeded: variants and
// 'rand' lanes are picked per seed.
//
// A route is one continuous level: the districts' chunks are concatenated, a blend zone of TRANSITION metres is laid
// across every district boundary (centred on it) and `level.blend(z)` says how far the picture has moved from one
// district to the next there. Only the LAST district of a route (or a lone district) keeps its finish chunk; the race
// distance shown by the HUD is scaled so the finish reads exactly 42.195 km (`kmScale`).
import { CFG } from '../../config.js';
import { mulberry32 } from '../../util/rng.js';
import { riskify } from './risk.js';

const LANE = CFG.lane.width;
export const laneX = (l) => l * LANE;
export const RACE_M = 42195;               // metres of the race the finish line stands for
export const TRANSITION = 40;              // blend zone length across a district boundary

const DEFAULT_FINISH = {
  name: 'finish', label: 'Garis Finish', length: 50, style: 'finish', crowd: 1.0, peds: 0,
  items: [{ type: 'finish', at: 0 }, { type: 'coins', lane: 0, at: -14, n: 5, step: 2 }],
};
const smooth = (t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };

export function buildLevel(arg, seed = CFG.seed, opts = {}) {
  const isRoute = Array.isArray(arg);
  const route = isRoute ? arg : [arg];
  const rnd = mulberry32((seed ^ 0xa11ce) >>> 0);
  const L = {
    district: route[0], districts: [], route, name: route.map((d) => d.name).join(' - '), seed,
    hazards: [], pickups: [], props: [], sections: [], decks: [], deck: null, gaps: [], crossings: [], waters: [], gateways: [], transitions: [],
    finishZ: 0, length: 0, kmScale: 1,
  };
  let z0 = 0;
  const pickLane = (l) => (l === 'rand' ? Math.floor(rnd() * 3) - 1 : l);
  let index = 0;

  route.forEach((d, di) => {
    const last = di === route.length - 1;
    const chunks = last ? d.chunks.concat([d.finish || DEFAULT_FINISH]) : d.chunks;
    const dz0 = z0;
    chunks.forEach((ch) => {
      let items = ch.items.slice();
      if (ch.variants) items = items.concat(ch.variants[Math.floor(rnd() * ch.variants.length)]);
      if (ch.tail) items = items.concat(ch.tail);
      // decorative alley mouths: every moto / lion crossing (in ANY variant) and every explicit 'gap'
      for (const it of [...ch.items, ...(ch.variants || []).flat(), ...(ch.tail || [])]) {
        const z = z0 + (it.at || 0);
        const w = it.type === 'moto' ? 1.9 : it.type === 'lion' ? 2.9 : it.type === 'gap' ? (it.len || 4) / 2 : 0;
        if (w && !L.gaps.some(([a]) => Math.abs(a - (z - w)) < 1)) L.gaps.push([z - w, z + w]);
        // the zebra crossing a crowd wave uses (every variant: the ground is baked once for the route)
        if (it.type === 'crowd' && !L.crossings.some(([a]) => Math.abs(a - (z - 1.4)) < 1)) L.crossings.push([z - 1.4, z + 1.4]);
      }
      L.sections.push({ name: ch.name, label: ch.label, index: index++, z0, z1: z0 + ch.length, style: ch.style, crowd: ch.crowd, peds: ch.peds || 0,
        district: di, districtId: d.id, chunk: ch,
        crowdBoost: (ch.crowdBoost || []).map(([a, b, dd]) => [z0 + a, z0 + b, dd]),
        clearFar: ((ch.scenery && ch.scenery.clearFar) || []).map(([a, b]) => [z0 + a, z0 + b]) });
      for (const it of items) {
        const z = z0 + (it.at || 0);
        switch (it.type) {
          case 'coins': {
            const lane = pickLane(it.lane);
            for (let i = 0; i < it.n; i++) {
              const u = it.n > 1 ? i / (it.n - 1) : 0;
              const h = (it.h != null ? it.h : 0.7) + (it.arc ? it.arc * 4 * u * (1 - u) : 0);
              L.pickups.push({ kind: 'coin', x: laneX(lane), z: z + i * it.step, h });
            }
            break;
          }
          case 'esteh': case 'gorengan':
            L.pickups.push({ kind: it.type, x: laneX(pickLane(it.lane)), z, h: it.h != null ? it.h : 0.7 });
            break;
          case 'prop': L.props.push({ id: it.id, x: it.x, z, district: di }); break;
          case 'gap': break;
          case 'water': L.waters.push({ z, district: di, side: it.side || -1 }); break;
          case 'deck': {
            const dk = { z0: z, z1: z + it.length, ramp: CFG.deck.ramp, h: CFG.deck.h, x0: CFG.deck.x0, x1: CFG.deck.x1, kind: it.kind || d.shortcut || 'timber', district: di };
            L.decks.push(dk); if (!L.deck) L.deck = dk; break;
          }
          case 'finish': L.finishZ = z; L.props.push({ id: 'finish_arch', x: 0, z, district: di }); break;
          default: {
            const h = { type: it.type, z };
            if (it.lane != null) h.lane = pickLane(it.lane);
            for (const k of ['to', 'from', 'danger', 'gap', 'span', 'art', 'text', 'n', 'then']) if (it[k] != null) h[k] = it[k];
            L.hazards.push(h);
          }
        }
      }
      z0 += ch.length;
    });
    L.districts.push({ district: d, index: di, id: d.id, z0: dz0, z1: z0 });
    if (di > 0) {
      const half = Math.min(TRANSITION / 2, (dz0 - L.districts[di - 1].z0) / 2);
      L.transitions.push({ from: di - 1, to: di, z0: dz0 - half, z1: dz0 + half, at: dz0 });
      L.gateways.push({ z: dz0 + 3, district: di });
    }
  });
  L.length = z0;
  L.lap = opts.lap || 0;
  L.wrapZ = L.finishZ > 0 ? L.finishZ + 30 : 0;                     // endless: the loop point, a little way past the gantry
  L.gaps.sort((a, b) => a[0] - b[0]);
  L.hazards.sort((a, b) => a.z - b.z);
  L.pickups.sort((a, b) => a.z - b.z);
  if (isRoute && L.finishZ > 0) L.kmScale = RACE_M / L.finishZ;
  if (L.lap > 0 && L.finishZ > 0) densify(L, mulberry32((seed ^ 0x51ed) >>> 0), L.lap);
  if (opts.risk !== false && L.finishZ > 0) riskify(L, mulberry32((seed ^ 0x7157) >>> 0));   // rewards on the risky lane (prototype)
  L.sectionAt = (z) => { for (const s of L.sections) if (z < s.z1) return s; return L.sections[L.sections.length - 1]; };
  // blend(z) -> { a, b, w }: district indices and how far (0..1, eased) the picture has moved from a to b
  L.blend = (z) => {
    for (const t of L.transitions) if (z > t.z0 && z < t.z1) return { a: t.from, b: t.to, w: smooth((z - t.z0) / (t.z1 - t.z0)) };
    const s = L.sectionAt(z);
    return { a: s.district, b: s.district, w: 0 };
  };
  return L;
}

// seconds into a run at which the nominal speed ramp (no sprinting) reaches a distance
export function timeAtDist(m) {
  const { base, max, ramp } = CFG.speed, a = (max - base) / (2 * ramp);
  const dRamp = base * ramp + a * ramp * ramp;
  if (m <= dRamp) return (-base + Math.sqrt(base * base + 4 * a * m)) / (2 * a);
  return ramp + (m - dRamp) / max;
}

// Endless laps: once the speed cap binds, every further lap adds hazards instead. A cone / crate goes in the middle of a hazard-free
// stretch (never closer than 20 m to a neighbour, never on a deck, a gap, a crossing or a pickup), so the fairness margin of every
// existing row pair is untouched and the new ones are long (>= 1.2 s at the top speed). Lap 1 adds a few, each lap after more.
function densify(L, rnd, lap) {
  const p = Math.min(0.9, 0.3 + 0.2 * lap), added = [];
  const zs = [60, ...L.hazards.filter((h) => h.z > 60 && h.z < L.finishZ - 30).map((h) => h.z), L.finishZ - 40];
  for (let i = 0; i + 1 < zs.length; i++) {
    const a = zs[i], b = zs[i + 1];
    if (b - a < 44 || rnd() > p) continue;
    const z = Math.round(a + 22 + rnd() * (b - a - 44));
    const bad = L.decks.some((d) => z > d.z0 - 12 && z < d.z1 + 12) || L.gaps.some(([g0, g1]) => z > g0 - 6 && z < g1 + 6) || L.crossings.some(([c0, c1]) => z > c0 - 6 && z < c1 + 6)
      || L.waters.some((w) => Math.abs(w.z - z) < 14) || L.props.some((pr) => pr.id === 'jpo_bridge' && Math.abs(pr.z - z) < 8) || L.transitions.some((t) => z > t.z0 - 4 && z < t.z1 + 4);
    if (bad) continue;
    const lane = Math.floor(rnd() * 3) - 1;
    if (L.pickups.some((pk) => Math.abs(pk.z - z) < 3 && Math.abs(pk.x - laneX(lane)) < 1)) continue;
    added.push({ type: rnd() < 0.5 ? 'cone' : 'crate', z, lane });
  }
  L.hazards.push(...added);
  L.hazards.sort((x, y) => x.z - y.z);
  L.densified = added.length;
}
