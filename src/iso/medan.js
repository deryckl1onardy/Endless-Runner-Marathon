// Medan Merdeka as a LIVING PARK (the finale's open ground). Everything is authored, nothing is a flat fill:
//   ground   - parkColor(): mown stripes, clover patches, wild-flower flecks, a clipped hedge, paved promenades, a radial plaza with
//              eight spokes round the Monas, flower beds, fountain plazas, the rusa paddock's trampled earth
//   statics  - buildPark(): groves, fountains, the rusa paddock fence, picnic mats with families, vendors with their gerobak
//   living   - deerFrame / kiteFrame / rideSprite: pixel-art actors the view animates (deer that graze, kites in the air, an
//              andong and a mini tourist train that ply the promenades)
// World metres, same axes as everywhere (x lateral, far side negative, z along the road). The runner's lanes are |x| < 3.3, so
// the whole park lives at x < -3.9 and never crosses them.
import { S, HM } from './cfg.js';
import { cv, R, pxl, outlined, topFace, hash } from './gfx.js';
import { PI, hexToRgb } from './palette.js';
import { boxProp } from './art.js';
import { getStack, bakeStack, bakeSunShadow, turnOf, headingOf } from './stacks.js';

const memo = new Map();
const once = (k, f) => { let v = memo.get(k); if (!v) { v = f(); memo.set(k, v); } return v; };
const C = hexToRgb;

export const PARK = { hedgeX: -6.45, promX: [-12.9, -19.6], promHalf: 0.62, plazaR: 4.5, node: { fx: -16.2, fr: 4.9 }, paddock: { x0: -18.7, x1: -13.7, hz: 4.6 } };

// ------------------------------------------------------------------------------------------------------------------ layout
// nodes along the open ground, spaced so the screen always has something alive to look at
export function makePark(z0, z1, mx, mz) {
  const kinds = [['deer', -52], ['monas', 0], ['fountain', 43], ['picnic', 84], ['fountain', 126], ['vendors', 168], ['picnic', 210], ['fountain', 252], ['kites', 294], ['vendors', 336], ['picnic', 378]];
  const nodes = kinds.map(([k, d]) => ({ k, z: mz + d })).filter((n) => n.z > z0 + 4 && n.z < z1 - 4);
  for (const n of nodes) n.x = n.k === 'monas' ? mx : PARK.node.fx;
  return { z0, z1, mx, mz, nodes };
}

const LAWN = [C('#4d7c28'), C('#5d8e2f'), C('#6f9a3a'), C('#7da13f'), C('#8aab45')];
const CLOVER = C('#58862f'), DIRT = [C('#8d7a4a'), C('#7a6a3e')], HEDGE = [C('#264a1c'), C('#316023'), C('#3f7229')];
const BEDG = C('#3a6428');
const FLOWER_A = ['#d63a2f', '#f4f0e2', '#e8604a', '#f4f0e2'].map(C), FLOWER_B = ['#f2c52f', '#ea8420', '#f6dd6a', '#d63a2f'].map(C), FLOWER_C = ['#dc4f8a', '#f4f0e2', '#e88aa8', '#f2c52f'].map(C);
const WATERP = [C('#4e8f93'), C('#6aa8a6'), C('#a6d2cc')];

// distance inside the nearest path (negative = inside, magnitude = depth from the centre line outward is not needed)
function pathEdge(P, x, z) {
  let best = 9;
  const take = (d) => { if (d < best) best = d; };
  for (const px of PARK.promX) take(Math.abs(x - px) - PARK.promHalf);
  for (const n of P.nodes) {
    if (n.k === 'monas' || n.k === 'deer') continue;
    if (x < PARK.hedgeX + 0.3 && x > PARK.promX[1] - 1) take(Math.abs(z - n.z) - 0.6);        // the cross path from the pavement out to the far promenade
  }
  const dx = x - P.mx, dz = z - P.mz, r = Math.hypot(dx, dz);
  if (r < 17) {
    const a = Math.atan2(dz, dx);
    for (let k = 0; k < 8; k++) { const th = k * Math.PI / 4 + Math.PI / 8, d = Math.abs(r * Math.sin(a - th)); if (r * Math.cos(a - th) > PARK.plazaR - 0.4) take(d - 0.55); }
    take(Math.abs(r - 9.4) - 0.5);                                                          // the ring path
  }
  return best;
}

function mowed(x, z) {
  const band = Math.floor(z / 2.6) & 1, h = hash(Math.floor(x * 2.4), Math.floor(z * 2.4), 7), field = hash(Math.floor(x / 7), Math.floor(z / 9), 13);
  let i = band ? 3 : 1;
  if (field > 0.7) i++; else if (field < 0.22) i--;
  if (h > 0.9) i++; else if (h < 0.08) i--;
  if (hash(Math.floor(x / 4.2), Math.floor(z / 4.2), 3) > 0.8 && hash(Math.floor(x * 1.2), Math.floor(z * 1.2), 5) > 0.4) return CLOVER;       // clover patches
  const f = hash(Math.floor(x * 3), Math.floor(z * 3), 9);
  if (f > 0.992) return C('#f4f0e2'); if (f > 0.985) return C('#f2c52f');                  // wild-flower flecks
  return LAWN[Math.max(0, Math.min(4, i))];
}

function flowers(x, z, pal, seed) {
  const h = hash(Math.floor(x * 4), Math.floor(z * 4), seed);
  return h < 0.3 ? BEDG : pal[Math.floor(hash(Math.floor(x * 4), Math.floor(z * 4), seed + 1) * pal.length)];
}

// colour of the park ground at (x, z), or null where the ordinary pavement rules still apply
export function parkColor(P, x, z, g) {
  if (z < P.z0 - 1 || z > P.z1 + 1) return null;
  const dx = x - P.mx, dz = z - P.mz, r = Math.hypot(dx, dz);
  const pavT = (s) => { const i = Math.floor(x / s), j = Math.floor(z / s), fx = x / s - i, fz = z / s - j; if (fx < 0.09 || fz < 0.09) return g.pavG; const h = hash(i, j, 3); return g.pav[h < 0.3 ? 0 : h < 0.8 ? 1 : 2]; };
  // the Monas plaza: a polar checker of big stones with a dark rim
  if (r < PARK.plazaR) {
    if (r > PARK.plazaR - 0.35) return g.pavG;
    const a = Math.atan2(dz, dx);
    return ((Math.floor(r / 0.9) + Math.floor((a + Math.PI) / (Math.PI / 8))) & 1) ? g.pav[2] : g.pav[0];
  }
  if (x > -6.0) return null;
  // fountain plazas
  for (const n of P.nodes) {
    if (n.k !== 'fountain') continue;
    const q = Math.hypot(x - n.x, z - n.z);
    if (q < PARK.node.fr) { if (q > PARK.node.fr - 0.35) return g.pavG; return ((Math.floor(q / 0.8) & 1) ? g.pav[2] : g.pav[1]); }
    if (q < PARK.node.fr + 0.9) { const a = Math.atan2(z - n.z, x - n.x); if (hash(Math.floor((a + 4) * 6), n.z | 0, 2) > 0.45) return mowed(x, z); }
  }
  // the paddock: trampled earth inside the fence
  for (const n of P.nodes) if (n.k === 'deer' && x > PARK.paddock.x0 && x < PARK.paddock.x1 && Math.abs(z - n.z) < PARK.paddock.hz) {
    const h = hash(Math.floor(x * 1.7), Math.floor(z * 1.7), 17);
    return h > 0.84 ? DIRT[0] : h > 0.74 ? DIRT[1] : mowed(x, z);
  }
  const pe = pathEdge(P, x, z);
  if (pe < 0) return pe > -0.13 ? g.pavG : pavT(0.8);
  // a clipped hedge along the pavement edge (gaps are the paths above)
  if (x > PARK.hedgeX - 0.5 && x <= -6.0) { const h = hash(Math.floor(x * 3), Math.floor(z * 3), 31); return h > 0.78 ? HEDGE[2] : h > 0.3 ? HEDGE[1] : HEDGE[0]; }
  // ring flower beds round the Monas, round beds along the near promenade
  if (r > 5.5 && r < 7.6) { const k = Math.floor((Math.atan2(dz, dx) + Math.PI) / (Math.PI / 4)); return flowers(x, z, (k & 1) ? FLOWER_B : FLOWER_A, 41 + k); }
  if (x < -13.9 && x > -16.1 - 1) {
    const c = Math.floor(z / 8), cz = c * 8 + 4;
    if (hash(c, 5, 61) > 0.3 && !P.nodes.some((n) => (n.k === 'fountain' || n.k === 'deer') && Math.abs(n.z - cz) < 7)) {
      const e = ((x + 15.0) / 1.2) ** 2 + ((z - cz) / 3.0) ** 2;
      if (e < 1) return flowers(x, z, [FLOWER_A, FLOWER_B, FLOWER_C][c % 3 < 0 ? 0 : c % 3], 70 + (c & 7));
      if (e < 1.18) return HEDGE[1];
    }
  }
  return mowed(x, z);
}

// is there free lawn at (x, z)? (for trees and mats: not on a path, plaza, bed, paddock or the Monas ring)
export function parkFree(P, x, z, pad = 0.9) {
  if (z < P.z0 + 2 || z > P.z1 - 2 || x > -7.0 || x < -21.2) return false;
  if (pathEdge(P, x, z) < pad) return false;
  const dx = x - P.mx, dz = z - P.mz, r = Math.hypot(dx, dz);
  if (r < PARK.plazaR + pad || (r > 5.2 && r < 7.9)) return false;
  for (const n of P.nodes) {
    if (n.k === 'fountain' && Math.hypot(x - n.x, z - n.z) < PARK.node.fr + 1.6) return false;
    if (n.k === 'deer' && x > PARK.paddock.x0 - 1.4 && x < PARK.paddock.x1 + 1.4 && Math.abs(z - n.z) < PARK.paddock.hz + 1.4) return false;
    if (n.k === 'vendors' && Math.abs(z - n.z) < 4 && x > -13) return false;
  }
  if (x < -13.3 && x > -17.3) { const c = Math.floor(z / 8); if (hash(c, 5, 61) > 0.3) return false; }
  return true;
}

// ------------------------------------------------------------------------------------------------------------------ sprites
const WOOD = { top: [150, 104, 68], left: '#8a5e3f', right: '#6b4630', leftHi: '#a97a55', rightHi: '#8a5e3f' };
const PAL = ['#d63a2f', '#2fa896', '#dc4f8a', '#f2c52f', '#ea8420', '#3d7ea6', '#efe2c8', '#548530'];
const SKIN = ['#e8b68a', '#cf9a6c', '#b27d55'];

// a seated person (10 x 13): crossed legs, torso, head; mum wears a hijab, a child is smaller
function sitter(v, kind) {
  return once(`sit${v}${kind}`, () => {
    const [c, x] = cv(12, 15), sh = PAL[v % PAL.length], pa = ['#3b4a63', '#6b4630', '#4a4a44', '#2f5a64'][v % 4], skin = SKIN[v % 3];
    const kid = kind === 'kid', s = kid ? 1 : 0;
    R(x, pa, 2, 11 - s * 0, 8, 3); R(x, '#2a1a14', 2, 13, 3, 1); R(x, '#2a1a14', 7, 13, 3, 1);
    R(x, sh, 3, 5 + s * 2, 6, 6 - s * 2); R(x, '#00000022', 7, 5 + s * 2, 2, 6 - s * 2);
    R(x, skin, 3, 0 + s * 2, 6, 5); pxl(x, '#2a1a14', 4, 2 + s * 2); pxl(x, '#2a1a14', 7, 2 + s * 2);
    if (kind === 'mum') { R(x, PAL[(v + 3) % PAL.length], 2, 0, 8, 3); R(x, PAL[(v + 3) % PAL.length], 2, 3, 2, 4); R(x, PAL[(v + 3) % PAL.length], 8, 3, 2, 4); }
    else R(x, '#2a1a14', 3, 0 + s * 2, 6, 2);
    return { canvas: outlined(c, PI.ink), ox: -7, oy: -15 };
  });
}

// a picnic: a checked mat with a basket and a family sitting round it. Anchor = the mat's (+x, -z) corner.
export function bakePicnic(v) {
  return once('picnic' + v, () => {
    const mw = 3.0, md = 2.4, m = 10, OX = Math.ceil(mw * S) + m, OY = Math.ceil((mw + md) * S / 2) + 26;
    const W = OX + Math.ceil(md * S) + m + 6, Hh = OY + Math.ceil((mw + md) * S / 2) + m;
    const [c, x] = cv(W, Hh);
    const pal = [['#d63a2f', '#f4f0e2'], ['#3d7ea6', '#f4f0e2'], ['#e0a73a', '#f4f0e2']][v % 3].map(C);
    let img = x.getImageData(0, 0, W, Hh);
    topFace(img, OX, OY, -mw, 0, 0, md, 0.02, (dx, dz) => {
      if (dx > -0.1 || dx < -mw + 0.1 || dz < 0.1 || dz > md - 0.1) return C('#2a1a14');
      return ((Math.floor(dx / 0.3) + Math.floor(dz / 0.3)) & 1) ? pal[0] : pal[1];
    });
    x.putImageData(img, 0, 0);
    const P = (dx, dz, y = 0) => [OX + (dx + dz) * S, OY + (dx - dz) * S / 2 - y * HM];
    const who = [[-0.55, 0.45, 'dad', v * 3 + 1], [-2.45, 1.95, 'mum', v * 3 + 2], [-0.6, 1.95, 'kid', v * 3 + 4], [-2.5, 0.4, 'kid', v * 3 + 5]].slice(0, 3 + (v % 2))
      .sort((a, b) => (a[0] - a[1]) - (b[0] - b[1]));
    const bp = P(-1.5, 1.2, 0.02);
    R(x, '#7a4a28', bp[0] - 4, bp[1] - 5, 9, 5); R(x, '#b98652', bp[0] - 4, bp[1] - 6, 9, 2); R(x, '#d63a2f', bp[0] - 1, bp[1] - 7, 3, 2);
    for (const [dx, dz, kind, sv] of who) { const s = sitter(sv, kind), p = P(dx, dz, 0.02); x.drawImage(s.canvas, Math.round(p[0] + s.ox), Math.round(p[1] + s.oy + 1)); }
    return { canvas: c, ox: -OX, oy: -OY };
  });
}

// the fountain basin: a round stone rim, water, a central pedestal and bowl; the jets are drawn live around it (view.js drawJet)
export const FOUNTAIN = { r: 2.5, jets: [[1.3, 0], [-1.3, 0], [0, 1.3], [0, -1.3]] };
export function bakeFountain() {
  return once('fountain', () => {
    const R0 = FOUNTAIN.r, m = 6, OX = Math.ceil(2 * R0 * S) + m, OYc = Math.ceil(R0 * S / 2 + 2.2 * HM) + m;     // (OX, OYc) = the basin's centre on the ground
    const W = OX * 2 - m, Hh = OYc + Math.ceil(R0 * S / 2) + m + 2, OYa = OYc + R0 * S;                          // topFace anchors at the box corner (+x, -z)
    const [c, x] = cv(W, Hh);
    let img = x.getImageData(0, 0, W, Hh);
    const wall = C('#9d9784'), rimA = C('#e6e0cc'), rimB = C('#b4ad98');
    for (let k = 1; k <= 6; k++) topFace(img, OX, OYa, -R0, R0, -R0, R0, k / HM, (a, b, px, pz) => { const r = Math.hypot(px, pz); return r < R0 && r > R0 - 0.55 ? wall : null; });
    topFace(img, OX, OYa, -R0, R0, -R0, R0, 0.45, (a, b, px, pz) => {
      const r = Math.hypot(px, pz);
      if (r > R0) return null;
      if (r > R0 - 0.55) return (Math.floor(Math.atan2(pz, px) * 7) & 1) ? rimA : rimB;
      if (r < 0.62) return rimB;
      const w = Math.sin((px + pz) * 3.3) + Math.sin((px - pz) * 2.4);
      return w > 1.5 ? WATERP[2] : w > 0.3 ? WATERP[1] : WATERP[0];
    });
    x.putImageData(img, 0, 0);
    const stone = { top: [226, 220, 202], left: '#e6e0cc', right: '#b4ad98', leftHi: '#f6f2e4', rightHi: '#cdc6b0' };
    const ped = boxProp(0.5, 0.5, 1.2, stone, 'fped'), bowl = boxProp(1.0, 1.0, 0.22, stone, 'fbowl');
    x.drawImage(ped.canvas, Math.round(OX + ped.ox), Math.round(OYc + 0.5 * S / 2 - 0.45 * HM + ped.oy));
    x.drawImage(bowl.canvas, Math.round(OX + bowl.ox), Math.round(OYc + 1.0 * S / 2 - 1.65 * HM + bowl.oy));
    R(x, '#a6d2cc', OX - 3, OYc - Math.round(2.05 * HM), 7, 2);
    return { canvas: outlined(c, PI.ink), ox: -OX - 1, oy: -OYc - 1 };
  });
}

// a low wooden paddock fence, 4 m long: along z ('z') or along x ('x')
export function bakeFence(axis) {
  return once('fence' + axis, () => {
    const L = 4, m = 4, w = axis === 'z' ? 0.14 : L, d = axis === 'z' ? L : 0.14;
    const OX = Math.ceil((w + d) * S) + m, OY = Math.ceil((w + d) * S / 2 + 0.95 * HM) + m, W = OX + Math.ceil(d * S) + m, Hh = OY + m + 3;
    const [c, x] = cv(W, Hh);
    const P = (dx, dz, y) => [OX + (dx + dz) * S, OY + (dx - dz) * S / 2 - y * HM];
    const put = (bw, bd, bh, bx, bz, y, nm) => { const s = boxProp(bw, bd, bh, WOOD, nm), p = P(bx, bz, y); x.drawImage(s.canvas, Math.round(p[0] + s.ox), Math.round(p[1] + s.oy)); };
    // rails first, posts over them
    put(axis === 'z' ? 0.08 : L, axis === 'z' ? L : 0.08, 0.1, axis === 'z' ? 0 : 0, axis === 'z' ? 0 : 0.03, 0.42, 'frl' + axis);
    put(axis === 'z' ? 0.08 : L, axis === 'z' ? L : 0.08, 0.1, axis === 'z' ? 0 : 0, axis === 'z' ? 0 : 0.03, 0.72, 'frl' + axis);
    for (let k = 0; k <= 2; k++) put(0.16, 0.16, 0.95, axis === 'z' ? 0.03 : -L + k * L / 2 + 0.16 + (k === 2 ? -0.16 : 0), axis === 'z' ? k * (L - 0.16) / 2 : 0.15, 0, 'fpost');
    return { canvas: outlined(c, PI.ink), ox: -OX - 1, oy: -OY - 1 };
  });
}

// ---- the rusa (Javan rusa deer): 22 x 18 pixel art, side view. face 'r' | 'l', pose 0 stand, 1 graze, 2 head up, 3 stride
export function deerFrame(face, pose, stag, v = 0) {
  return once(`deer${face}${pose}${stag}${v & 1}`, () => {
    const [c, x] = cv(24, 20);
    const body = v & 1 ? '#8e5e34' : '#a06c3c', dk = '#6b4426', lt = '#c89a64', sp = '#f2e2c0';
    // legs
    const st = pose === 3;
    R(x, dk, 6, 13, 2, 5 - (st ? 1 : 0)); R(x, dk, 8, 13, 2, 5 + (st ? 0 : 0)); R(x, dk, 15, 13, 2, 5); R(x, dk, 17, 13, 2, 5 - (st ? 1 : 0));
    R(x, '#2a1a14', 6, 18, 2, 1); R(x, '#2a1a14', 8, 18, 2, 1); R(x, '#2a1a14', 15, 18, 2, 1); R(x, '#2a1a14', 17, 18, 2, 1);
    // body, belly, rump, tail
    R(x, body, 5, 8, 14, 6); R(x, lt, 7, 12, 10, 2); R(x, body, 4, 9, 2, 4); R(x, '#fff6dc', 3, 8, 2, 2);
    R(x, sp, 8, 9, 1, 1); R(x, sp, 11, 10, 1, 1); R(x, sp, 14, 9, 1, 1); R(x, sp, 10, 8, 1, 1);
    // neck and head
    if (pose === 1) { R(x, body, 18, 9, 3, 4); R(x, body, 19, 12, 4, 4); R(x, '#2a1a14', 22, 15, 1, 1); R(x, dk, 19, 11, 1, 2); }
    else if (pose === 2) { R(x, body, 18, 3, 3, 7); R(x, lt, 19, 6, 2, 3); R(x, body, 19, 1, 4, 4); R(x, '#2a1a14', 22, 3, 1, 1); R(x, sp, 18, 4, 1, 1); }
    else { R(x, body, 18, 5, 3, 5); R(x, body, 19, 3, 4, 4); R(x, '#2a1a14', 22, 5, 1, 1); R(x, '#2a1a14', 20, 4, 1, 1); }
    if (stag) { const ay = pose === 1 ? 7 : pose === 2 ? -1 : 0; if (ay >= 0) { R(x, '#e2cfa0', 19, ay, 1, 3); R(x, '#e2cfa0', 21, ay, 1, 3); R(x, '#e2cfa0', 18, ay + 1, 1, 1); R(x, '#e2cfa0', 22, ay + 1, 1, 1); } }
    let src = c;
    if (face === 'l') { const [fc, fx] = cv(24, 20); fx.translate(24, 0); fx.scale(-1, 1); fx.drawImage(c, 0, 0); src = fc; }
    return { canvas: outlined(src, PI.ink), ox: -13, oy: -20 };
  });
}

// ---- kites: a diamond of two colours on a cross of sticks (11 x 14), the tail is drawn live
export function kiteFrame(a, b) {
  return once('kite' + a + b, () => {
    const [c, x] = cv(11, 14);
    for (let r = 0; r < 14; r++) { const hw = r < 6 ? Math.round(r * 0.9) : Math.round((13 - r) * 0.7); for (let k = -hw; k <= hw; k++) R(x, k < 0 ? a : b, 5 + k, r, 1, 1); }
    R(x, '#f4f0e2', 5, 1, 1, 12); R(x, '#f4f0e2', 1, 6, 9, 1);
    return { canvas: outlined(c, PI.ink), ox: -6, oy: -7 };
  });
}

// ---- rides: an andong (a horse cart) and a mini tourist train, baked facing +z (dir 1) or -z (dir -1). Anchor = the middle.
const CANOPY = ['#d63a2f', '#2f6f94', '#d9a441'];
export function rideSprite(kind, dir, v = 0) {
  return once(`ride${kind}${dir}${v}`, () => {
    const LEN = kind === 'train' ? 9.6 : 5.2, m = 8, OX = Math.ceil((LEN / 2 + 1.5) * S) + m, OY = Math.ceil((LEN / 2 + 1.5) * S / 2 + 2.6 * HM) + m;
    const W = OX * 2, Hh = OY + Math.ceil((LEN / 2 + 1.5) * S / 2) + m + 2;
    const [c, x] = cv(W, Hh);
    const P = (dx, dz, y) => [OX + (dx + dz) * S, OY + (dx - dz) * S / 2 - y * HM];
    const nm = `${kind}${dir}${v}`;
    const put = (bw, bd, bh, cx, cz, y, cols, name) => { const s = boxProp(bw, bd, bh, cols, name), p = P(cx + bw / 2, dir * cz - bd / 2, y); x.drawImage(s.canvas, Math.round(p[0] + s.ox), Math.round(p[1] + s.oy)); };
    const col = (top, side) => ({ top: C(top), left: side, right: side, leftHi: top, rightHi: side });
    const sh = (hex, f) => { const [r, g, b] = C(hex); const h2 = (n) => Math.round(n * f).toString(16).padStart(2, '0'); return `#${h2(r)}${h2(g)}${h2(b)}`; };
    const body = (hex) => ({ top: C(hex), left: hex, right: sh(hex, 0.74), leftHi: sh(hex, 1.15 > 1 ? 1 : 1), rightHi: hex });
    const person = (cx, cz, hairHex, shirt, scale = 1) => {
      const p = P(cx, dir * cz, 0.9);
      R(x, shirt, p[0] - 2, p[1] - 5 * scale, 5, 5 * scale | 0); R(x, SKIN[(cx * 7 | 0) & 1], p[0] - 2, p[1] - 9 * scale, 5, 4); R(x, hairHex, p[0] - 2, p[1] - 10 * scale, 5, 2);
    };
    if (kind === 'andong') {
      // the horse, leading (at +cz), then the two-wheel cart behind it
      const hz = 1.7;
      for (const [lx, lz] of [[-0.2, hz - 0.5], [0.2, hz - 0.5], [-0.2, hz + 0.45], [0.2, hz + 0.45]]) put(0.14, 0.14, 0.7, lx, lz, 0, { top: [60, 38, 24], left: '#4d3023', right: '#3a2418', leftHi: '#4d3023', rightHi: '#3a2418' }, 'hleg');
      put(0.62, 1.55, 0.72, 0, hz, 0.62, body(v & 1 ? '#7a4a28' : '#a06c3c'), 'hbody' + nm);
      put(0.36, 0.5, 0.5, 0, hz + 0.95, 1.05, body('#8a5a32'), 'hhead');
      put(0.34, 0.2, 0.42, 0, hz + 0.3, 1.05, body('#7a4a28'), 'hneck');
      put(0.1, 0.6, 0.1, 0, hz - 1.15, 1.1, body('#2a1a14'), 'htail');
      put(0.2, 1.25, 0.1, 0, 0.6, 0.55, WOOD, 'shaft');
      for (const sx of [-0.78, 0.78]) put(0.08, 0.86, 0.86, sx, -0.4, 0, { top: [40, 30, 26], left: '#3a2c24', right: '#2a1f1a', leftHi: '#3a2c24', rightHi: '#2a1f1a' }, 'wheel');
      put(1.35, 1.75, 0.5, 0, -0.4, 0.45, body(['#d9a441', '#2f8f7e', '#c0503a'][v % 3]), 'cartb' + nm);
      for (const [px, pz] of [[-0.6, -1.15], [0.6, -1.15], [-0.6, 0.3], [0.6, 0.3]]) put(0.08, 0.08, 1.0, px, pz, 0.95, WOOD, 'cpost');
      person(0.3, 0.1, '#2a1a14', '#3d7ea6'); person(-0.3, -0.8, '#4a3020', '#dc4f8a');
      put(1.5, 1.95, 0.1, 0, -0.4, 1.95, body(CANOPY[v % 3]), 'canopy' + nm);
    } else {
      // engine at +cz, three wagons behind
      const ex = 3.6;
      for (const [wz, hex] of [[ex - 0.0, '#d63a2f']]) { put(1.25, 2.1, 1.1, 0, wz, 0.35, body(hex), 'eng'); put(1.25, 1.0, 0.7, 0, wz - 0.2, 1.4, body('#f2c52f'), 'cab'); put(0.34, 0.34, 0.8, 0, wz + 0.7, 1.45, body('#2a2a26'), 'chim'); put(1.0, 0.5, 0.3, 0, wz + 1.15, 0.35, body('#f4f0e2'), 'bump'); }
      const wag = [['#f2c52f', 1.55], ['#3d7ea6', 0.1], ['#2fa896', -1.35]];
      wag.forEach(([hex, wz], i) => {
        put(1.2, 1.55, 0.6, 0, wz, 0.3, body(hex), 'wg' + i);
        for (const sx of [-0.5, 0.5]) for (const sz of [-0.62, 0.62]) put(0.07, 0.07, 0.7, sx, wz + sz, 0.9, WOOD, 'wpost');
        person(-0.25, wz - 0.3, '#2a1a14', PAL[(v + i * 2) % PAL.length]); person(0.3, wz + 0.25, '#4a3020', PAL[(v + i * 2 + 3) % PAL.length], 0.8);
        put(1.3, 1.65, 0.09, 0, wz, 1.6, body(['#d63a2f', '#f4f0e2', '#d9a441'][(i + v) % 3]), 'wroof');
      });
      put(0.12, 0.5, 0.1, 0, ex - 1.5, 0.55, body('#2a2a26'), 'coup');
    }
    return { canvas: outlined(c, PI.ink), ox: -OX - 1, oy: -OY - 1, len: LEN };
  });
}

// ------------------------------------------------------------------------------------------------------------------ layout of the statics
// add(s) pushes a static; world is the scene object being built; rnd the level's rng; putTree(x, z) places a baked tree.
export function buildPark({ P, add, casters, world, rnd, putTree, putBench, lampSprite, lampShadow }) {
  const out = { deer: [], kites: [], rides: [], jets: 0 };
  const near = (z, pad) => P.nodes.some((n) => Math.abs(n.z - z) < pad);
  // groves: a clump of three to five trees on free lawn
  for (let z = P.z0 + 6; z < P.z1 - 4; z += 15 + rnd() * 9) {
    const cx = -(8.5 + rnd() * 12), n = 3 + ((rnd() * 3) | 0);
    for (let i = 0; i < n; i++) { const x = cx + (rnd() - 0.5) * 5.2, zz = z + (rnd() - 0.5) * 5.4; if (parkFree(P, x, zz, 1.1)) putTree(x, zz); }
  }
  // tree rows shading both sides of the near promenade, garden lamps along it, picnic mats scattered on the lawn between the nodes
  for (let z = P.z0 + 5, i = 0; z < P.z1 - 3; z += 9.5, i++) {
    for (const [x, dz] of [[-14.2, 4.7], [-11.5, 0]]) { const xx = x + (rnd() - 0.5) * 0.5, zz = z + dz + (rnd() - 0.5) * 1.2; if (parkFree(P, xx, zz, 0.55)) putTree(xx, zz); }
    if (i % 2 === 0 && parkFree(P, -11.3, z + 2.3, 0.3)) add({ x: -11.3, z: z + 2.3, lamp: true, seed: 300 + i, key: -11.3 - z - 2.3, kind: 'lamp', spr: lampSprite(1) });
  }
  for (let z = P.z0 + 8, i = 0; z < P.z1 - 6; z += 15 + rnd() * 7, i++) {
    const x = -(8.4 + rnd() * 9), v = (i + 1) % 3;
    if (parkFree(P, x - 1.6, z, 1.0) && parkFree(P, x, z + 2.4, 1.0) && parkFree(P, x - 1.6, z + 2.4, 1.0)) add({ x, z, key: x - z - 1.2, kind: 'picnic', make: () => bakePicnic(v) });
  }
  for (const n of P.nodes) {
    if (n.k === 'fountain') {
      add({ x: n.x, z: n.z, key: n.x - n.z, kind: 'fountain', make: () => bakeFountain() });
      for (const [jx, jz] of FOUNTAIN.jets) world.jets.push({ x: n.x + jx, z: n.z + jz, y: 0.6, key: n.x - n.z + 0.2, seed: world.jets.length });
      putBench(n.x + 4.0, n.z - 2.2); putBench(n.x + 4.0, n.z + 2.4);
    } else if (n.k === 'deer') {
      const pd = PARK.paddock, zc = n.z, fz = bakeFence('z'), fx = bakeFence('x');
      for (let z = zc - pd.hz; z < zc + pd.hz - 0.01; z += 4) { add({ x: pd.x0, z, key: pd.x0 - z - 4, kind: 'fence', spr: fz }); add({ x: pd.x1, z, key: pd.x1 - z - 4, kind: 'fence', spr: fz }); }
      for (let x = pd.x0; x < pd.x1 - 0.01; x += 4) { add({ x: x + 4, z: zc - pd.hz, key: x + 4 - (zc - pd.hz), kind: 'fence', spr: fx }); add({ x: x + 4, z: zc + pd.hz, key: x + 4 - (zc + pd.hz), kind: 'fence', spr: fx }); }
      for (let i = 0; i < 6; i++) out.deer.push({ cx: pd.x0 + 1.4 + hash(i, 3, 81) * (pd.x1 - pd.x0 - 2.8), cz: zc - 2.6 + hash(i, 5, 82) * 5.2, ax: 0.3 + hash(i, 7, 83) * 0.7, az: 0.8 + hash(i, 8, 84) * 1.6, sp: 0.16 + hash(i, 9, 85) * 0.14, ph: hash(i, 10, 86) * 6.28, stag: i % 3 === 0, v: i });
    } else if (n.k === 'picnic') {
      for (let i = 0; i < 4; i++) {
        const x = -(13.2 + i * 1.8 + hash(i, n.z | 0, 91) * 1.5), z = n.z + (i - 1.5) * 6.5 + hash(i, n.z | 0, 92) * 2;
        if (!parkFree(P, x - 1.5, z, 1.2) || !parkFree(P, x, z + 2.4, 1.2)) continue;
        const v = (i + (n.z | 0)) % 3;
        add({ x, z, key: x - z - 1.2, kind: 'picnic', make: () => bakePicnic(v) });
      }
      // kids and families also settle on the lawn near the road
      for (let i = 0; i < 2; i++) { const x = -(8.6 + i * 1.6), z = n.z + 14 + i * 5; if (parkFree(P, x - 1.5, z, 1.1)) add({ x, z, key: x - z - 1.2, kind: 'picnic', make: () => bakePicnic((i + 1) % 3) }); }
    } else if (n.k === 'vendors') {
      const g = getStack('gerobak');
      if (g) {
        const spots = [[-12.0, n.z - 1.5], [-12.0, n.z + 3.2], [-7.6, n.z + 8]];
        spots.forEach(([x, z], i) => {
          const turn = turnOf(g, headingOf(0.15, 1)), spr = bakeStack(g, turn), shadow = bakeSunShadow(g, turn);
          add({ x, z, key: x - z, kind: 'gerobak', spr, shadowSpr: shadow });
          world.keepers.push({ x: x + 0.9, z: z - 0.3, v: 12 + i * 11, fan: i !== 1, call: true, seed: i + (n.z | 0) });
          // two customers waiting at each cart
          world.keepers.push({ x: x + 1.6, z: z + 1.2, v: 40 + i * 5, fan: false, call: false, seed: 0 });
        });
      }
    } else if (n.k === 'kites') {
      for (let i = 0; i < 3; i++) out.kites.push({ x: -(11.5 + i * 2.6), z: n.z + (i - 1) * 9, seed: i + (n.z | 0) % 7, c: [['#d63a2f', '#f4f0e2'], ['#f2c52f', '#2fa896'], ['#dc4f8a', '#3d7ea6']][i] });
    }
  }
  // rides on the promenades: an andong on the near promenade, a mini train on the far one
  const lo = P.z0 + 14, hi = P.z1 - 14;
  out.rides.push({ kind: 'andong', x: PARK.promX[0] + 0.1, lo: P.mz + 52, hi: P.mz + 175, v: 2.6, ph: 0, key: 0 });
  out.rides.push({ kind: 'andong', x: PARK.promX[0] + 0.1, lo: P.mz + 215, hi: P.mz + 330, v: 2.9, ph: 40, key: 1 });
  out.rides.push({ kind: 'train', x: PARK.promX[1], lo: lo + 40, hi: P.mz + 255, v: 3.4, ph: 10, key: 2 });
  out.rides.push({ kind: 'train', x: PARK.promX[1], lo: P.mz + 270, hi: hi, v: 3.4, ph: 60, key: 3 });
  void near; void casters;
  return out;
}
