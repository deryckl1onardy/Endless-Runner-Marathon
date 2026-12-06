// Living-diorama actors: everything here only ANIMATES things that are already on screen (nothing is gated behind a fade).
// Pure data + draw helpers; the game decides ordering. All positions are world metres (x lateral, z along the road).
import { S, HM, TAU, lerp } from './cfg.js';
import { cv, R, pxl, hash } from './gfx.js';
import { PI } from './palette.js';
import { mulberry32 } from '../util/rng.js';
import { personFrame, pigeonFrame, catFrame, cyclistFrame } from './art.js';

// Everything here is generated once per district from its sections: pedestrians that stroll up and down a stretch of
// pavement, spectators (bibs near the start and finish), pigeon flocks, a cyclist on the start square and drifting leaves.
export function makeActors(level, L) {
  const rnd = mulberry32(42);
  const A = { walkers: [], crowd: [], pigeons: [], leaves: [], cyclist: { x: -9.2, lo: -16, hi: 31, v: 3.1, z0: 4 } };
  const rnd2 = mulberry32(77);                       // separate stream: parasols never disturb the rest of the cast
  const blokAt = (z) => level.route[level.sectionAt(z).district].kit.buildingKind === 'blok';
  const umbAt = (z) => ((level.route[level.sectionAt(z).district].kit.umbrellas) || 0);
  // strollers: each paces back and forth along a 36 m stretch of one pavement
  for (let a = -24, i = 0; a < L + 80; a += 17, i++) {
    const far = i % 2 === 0;
    const v = 0.9 + rnd() * 0.8;
    A.walkers.push({ x: far ? -4.9 - rnd() * 1.0 : 4.6 + rnd() * 1.1, a, span: 36, v, ph: rnd() * 72, vari: (rnd() * 64) | 0, umb: rnd2() < umbAt(a + 18) ? 1 + ((rnd2() * 4) | 0) : 0, acc: blokAt(a + 18) ? ['bag', 'hijab', 'bag hijab', 'hijab'][(rnd2() * 4) | 0] : '' });
  }
  // spectators along both pavements, thick where the section says so
  const secAt = (z) => { for (const s of level.sections) if (z < s.z1) return s; return level.sections[level.sections.length - 1]; };
  let n = 0;
  for (let z = -10; z < L + 60; z += 5.2) {
    const s = secAt(z);
    let dens = s.crowd;
    for (const [a, b, dd] of s.crowdBoost) if (z >= a && z <= b) dens = dd;
    if (z >= L - 6) dens = 1;
    for (const side of [-1, 1]) {
      if (rnd() > dens * 0.62) continue;
      const x = side < 0 ? -(4.8 + rnd() * 2.3) : 4.8 + rnd() * 1.1;
      const shop = blokAt(z) && rnd2() < 0.62;                                  // Tanah Abang: mostly shoppers with bags, a few runners' fans in bibs
      const bib = !shop && (s.index === 0 || z > L - 60 || rnd() < 0.3);
      A.crowd.push({ x, z: z + rnd() * 3, vari: (n * 7 + 3) % 64, bib, phase: rnd() * 6, shop, acc: shop ? ['bag', 'hijab', 'bag hijab', 'hijab'][n % 4] : '' }); n++;
    }
  }
  // pigeons: a flock every ~38 m on plazas and by the cafes; they peck until the runner comes near, flush up and away
  const homes = [];
  for (let z = 8; z < L + 40; z += 38) homes.push([(z / 38 & 1) ? 6.8 : -6.3, z + rnd() * 10]);
  homes.forEach(([x, z], h) => { for (let k = 0; k < 4; k++) A.pigeons.push({ hx: x + (rnd() - 0.5) * 2.2, hz: z + (rnd() - 0.5) * 2.4, flock: h, state: 'peck', t0: 0, ph: rnd() * 5, dir: rnd() < 0.5 ? 1 : -1, delay: rnd() * 0.25 }); });
  for (let i = 0; i < 16; i++) A.leaves.push({ x: -7 + rnd() * 14, z: rnd() * 40, y: rnd() * 6, ph: rnd() * 6, s: 0.6 + rnd() * 0.8 });
  return A;
}

// position and facing of a pacing pedestrian at time t
export function walkerAt(w, t) {
  const u = (w.ph + t * w.v) % (w.span * 2), fwd = u < w.span;
  return { z: w.a + (fwd ? u : w.span * 2 - u), fwd };
}

// ---- small procedural draws -------------------------------------------------------------------------------------
export function drawFlag(ctx, x, y, w, h, t, seed = 0, pole = 0) {
  if (pole) R(ctx, PI.iron, x, y - 1, 1, pole);
  for (let i = 0; i < w; i++) {
    const wave = Math.round(Math.sin(t * 5 + i * 0.55 + seed) * (0.6 + i * 0.07) * 1.2);
    const colh = Math.ceil(h / 2);
    R(ctx, PI.red, x + 1 + i, y + wave, 1, colh);
    R(ctx, PI.white, x + 1 + i, y + wave + colh, 1, h - colh);
  }
}

export function drawLaundry(ctx, ax, ay, bx, by, t, seed) {
  // sagging line (ax,ay) -> (bx,by) with clothes that swing
  const n = Math.max(2, Math.round((bx - ax) / 2));
  ctx.fillStyle = PI.iron;
  for (let i = 0; i <= n; i++) { const k = i / n; ctx.fillRect(Math.round(ax + (bx - ax) * k), Math.round(ay + (by - ay) * k + Math.sin(k * Math.PI) * 2), 1, 1); }
  const cols = [PI.white, PI.red, PI.yellow, PI.teal, PI.pinkHi, PI.orange];
  const items = Math.floor((bx - ax) / 7);
  for (let i = 0; i < items; i++) {
    const k = (i + 0.7) / (items + 0.4);
    const px = ax + (bx - ax) * k, py = ay + (by - ay) * k + Math.sin(k * Math.PI) * 2;
    const sw = Math.round(Math.sin(t * 2.6 + i * 1.3 + seed) * 1.2);
    const col = cols[(i + seed) % cols.length], h = 5 + ((i + seed) & 1) * 3;
    R(ctx, col, px + sw, py + 1, 5, h); R(ctx, PI.ink, px + sw, py + 1, 5, 0);
    R(ctx, PI.wallSh, px + sw + 4, py + 1, 1, h);
  }
}

// small rising wisps from the warung's frying pan
export function drawSmoke(ctx, x, y, t) {
  for (let i = 0; i < 5; i++) {
    const k = ((t * 0.55 + i / 5) % 1);
    const px = x + Math.round(Math.sin(k * 6 + i * 2) * 2.2), py = y - k * 22;
    const a = (1 - k) * 0.55;
    ctx_rect(ctx, px, py, k < 0.5 ? 2 : 3, a);
  }
}
function ctx_rect(ctx, x, y, s, a) { const pa = ctx.globalAlpha; ctx.globalAlpha = pa * a; ctx.fillStyle = PI.white; ctx.fillRect(Math.round(x), Math.round(y), s, s); ctx.globalAlpha = pa; }

export { personFrame, pigeonFrame, catFrame, cyclistFrame };

// the long projected sun shadow of a thin vertical object (lamp post, pole): a dithered 2px line along the sun vector
let lineShadow = null;
export function lampShadowSprite() {
  if (lineShadow) return lineShadow;
  const len = 46, [c, x] = cv(len + 6, 6);
  x.fillStyle = 'rgba(58,34,50,0.42)';
  for (let i = 0; i < len; i++) {
    const y = 1 + Math.floor(i * 0.1);
    if ((i + y) & 1 || i < 6) { x.fillRect(i, y, 1, 1); if (i < 30 || i & 2) x.fillRect(i, y + 1, 1, 1); }
  }
  x.fillRect(len - 4, 2, 4, 3);                                    // lantern head
  lineShadow = { canvas: c, ox: 0, oy: -1 };
  return lineShadow;
}

let ell = new Map();
export function ellipseShadow(w, h) {
  const k = w + 'x' + h;
  let s = ell.get(k);
  if (s) return s;
  const [c, x] = cv(w, h);
  x.fillStyle = 'rgba(58,34,50,0.38)';
  for (let j = 0; j < h; j++) {
    const dy = (j + 0.5 - h / 2) / (h / 2), half = Math.sqrt(Math.max(0, 1 - dy * dy)) * w / 2;
    x.fillRect(Math.round(w / 2 - half), j, Math.max(1, Math.round(half * 2)), 1);
  }
  s = { canvas: c, ox: -(w >> 1), oy: -(h >> 1) };
  ell.set(k, s);
  return s;
}
