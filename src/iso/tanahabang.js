// Tanah Abang art, all drawn in code at the world's pixel density (see the notes in buildings.js / art.js):
//   blokSpec        - a multi-storey market block: an open shop front full of cloth bolts, hijab displays and hanging garments under
//                     a painted sign, ribbon windows with air-conditioners, a flat roof with water tanks (bakeBuilding's `flatRoof`)
//   bakeJpoSpan / bakeJpoStairs - the district landmark: a covered pedestrian skybridge (JPO) over the road with two stair flights
//   porterFrame     - a kuli panggul (porter) under a huge sack
//   bunting / hanging cloth / garments / vendor call bubbles - the cloth that moves in the breeze (animated at draw time)
// Everything is nearest-neighbour pixel art; nothing here fades content in.
import { S, HM } from './cfg.js';
import { getSheet, getFrame } from '../sprites/atlas-loader.js';
import { cv, R, pxl, outlined, wallLeft, wallRight, topFace, hash, recolorTeal } from './gfx.js';
import { PI, hexToRgb } from './palette.js';
import { drawText, measureText } from '../ui/font.js';
import { boxProp } from './art.js';
import { tint, SHADE_R, LIT_L } from './buildings.js';

// Tanah Abang's own colours: market cloth (saturated, never purple), tarpaulin blue, painted steel of the JPO
export const TC = {
  red: '#d63a2f', redDk: '#a82a22', redHi: '#ee5a48', gold: '#f2c52f', goldDk: '#c9981f', orange: '#ea8420', pink: '#dc4f8a', pinkHi: '#f58db4',
  teal: '#2fa896', tealDk: '#23796d', leaf: '#548530', cream: '#efe2c8', creamDk: '#d4bf9d', ink: '#2b1a14', dark: '#2a1d18',
  blue: '#2c78a0', blueDk: '#1f587a', blueHi: '#4a9cc0', steel: '#2f6f64', steelDk: '#1f4a42', steelHi: '#4a9a8a', glass: '#2a5b5f', glassHi: '#6fb2ac',
};
export const FAB = [TC.red, TC.gold, TC.teal, TC.pinkHi, TC.orange, TC.leaf, TC.cream, '#b83a2e', TC.blueHi, TC.pink];
const mulHex = (hex, f) => { const [r, g, b] = hexToRgb(hex); return `rgb(${(r * f) | 0},${(g * f) | 0},${(b * f) | 0})`; };
const memo = new Map();
const once = (k, f) => { let v = memo.get(k); if (!v) { v = f(); memo.set(k, v); } return v; };

// ------------------------------------------------------------------------------------------------------------------
// Market block
const GF = 3.6;                                    // ground-floor height (m)

// a cloth bolt: a short roll seen from the side (w x h), lit on top
function bolt(x, bx, by, w, h, col) {
  R(x, col, bx, by, w, h); R(x, mulHex(col, 0.72), bx, by + h - 1, w, 1); R(x, mulHex(col, 1.2), bx, by, w, 1);
  if (w >= 3) R(x, mulHex(col, 0.85), bx + w - 1, by, 1, h);
}

function shopBay(x, x0, w, gy, H, k, seed) {
  // the open shop front between two piers: interior shadow, then what is sold
  const top = gy + 12, bot = H - 3, ih = bot - top;
  R(x, TC.dark, x0, top, w, ih);
  R(x, '#4a3328', x0, top, w, 2);
  if (k === 0) {                                                           // shelves of cloth bolts, three rows
    for (let r = 0; r < 3; r++) {
      const y = top + 3 + r * 11;
      R(x, '#6b4630', x0, y + 9, w, 2);
      for (let xx = x0 + 1; xx < x0 + w - 3; xx += 3) bolt(x, xx, y, 3, 9, FAB[Math.floor(hash(seed, xx, r) * FAB.length)]);
    }
  } else if (k === 1) {                                                    // hijab displays: scarf-wrapped heads over long dresses
    const n = Math.max(2, Math.floor(w / 14));
    for (let i = 0; i < n; i++) {
      const hx = x0 + Math.round((i + 0.5) * w / n), sc = FAB[Math.floor(hash(seed, i, 3) * 7)], dr = FAB[Math.floor(hash(seed, i, 4) * 7)];
      R(x, PI.iron, hx, top + 22, 1, ih - 22);                              // pole
      R(x, sc, hx - 3, top + 3, 7, 8); R(x, mulHex(sc, 0.78), hx + 2, top + 4, 2, 7);   // wrapped head
      R(x, PI.skinHi, hx - 1, top + 5, 3, 4);                               // face
      R(x, sc, hx - 4, top + 10, 9, 3);                                     // scarf over the shoulders
      R(x, dr, hx - 4, top + 13, 9, 14); R(x, mulHex(dr, 0.78), hx + 2, top + 13, 3, 14); R(x, mulHex(dr, 1.18), hx - 4, top + 13, 1, 14);
    }
  } else {                                                                 // a rail of hanging shirts and dresses
    R(x, PI.iron, x0 + 1, top + 3, w - 2, 1);
    const n = Math.max(3, Math.floor((w - 2) / 5));
    for (let i = 0; i < n; i++) {
      const gx = x0 + 2 + Math.round(i * (w - 6) / n), c = FAB[Math.floor(hash(seed, i, 6) * FAB.length)], len = 14 + Math.floor(hash(seed, i, 7) * 9);
      R(x, c, gx, top + 4, 4, len); R(x, mulHex(c, 0.75), gx + 3, top + 4, 1, len); R(x, mulHex(c, 1.2), gx, top + 4, 4, 1);
      R(x, PI.iron, gx + 1, top + 3, 1, 2);
    }
  }
  // the rolled-up shutter over the opening and a lit plinth
  R(x, '#8a8174', x0 - 1, gy + 9, w + 2, 3); R(x, '#a89d8c', x0 - 1, gy + 9, w + 2, 1);
  R(x, '#4a3328', x0, bot, w, 3);
}

function blokFront(len, h, o) {
  const W = Math.round(len * S), H = Math.round(h * HM), seed = o.seed, floors = o.floors;
  const [c, x] = cv(W, H);
  R(x, o.wall, 0, 0, W, H);
  for (let i = 0; i < W * H * 0.01; i++) pxl(x, hash(seed, i) > 0.5 ? PI.wallSh : PI.wallHi, hash(seed, i, 1) * W, hash(seed, i, 2) * H);
  // parapet cap
  R(x, o.trim, 0, 0, W, 4); R(x, PI.wallSh, 0, 4, W, 1); R(x, PI.wallDk, 0, 5, W, 1);
  const GFH = Math.round(GF * HM), gy = H - GFH;
  const fhU = Math.round(((h - GF - 0.6) / Math.max(1, floors - 1)) * HM);
  const nb = Math.max(1, Math.round(len / 4.2)), bw = W / nb;
  const accent = [TC.red, TC.teal, TC.gold, TC.orange][o.kind & 3];
  // upper floors: a ribbon of windows (glass, white frame, mullions) over a painted spandrel, air-conditioners hung under some
  for (let f = 1; f < floors; f++) {
    const fb = gy - (f - 1) * fhU;                                          // bottom of this storey
    R(x, o.trim, 0, fb - 2, W, 2); R(x, PI.wallSh, 0, fb, W, 1);
    const wh = Math.min(fhU - 14, 22), wy = fb - 5 - wh;
    R(x, accent, 0, fb - 4, W, 2);                                           // painted spandrel line
    const n = Math.max(2, Math.round(W / 15)), cw = W / n;
    for (let i = 0; i < n; i++) {
      const cx0 = Math.round(i * cw) + 2, ww = Math.round(cw) - 4;
      R(x, o.trim, cx0 - 1, wy - 1, ww + 2, wh + 2);
      R(x, TC.glass, cx0, wy, ww, wh);
      R(x, TC.glassHi, cx0 + 1, wy + 1, Math.max(2, ww >> 2), wh - 3);
      R(x, o.trim, cx0 + (ww >> 1), wy, 1, wh); R(x, o.trim, cx0, wy + (wh >> 1), ww, 1);
      if (hash(seed, i, f + 20) > 0.62) { R(x, TC.cream, cx0 + 1, wy + wh + 1, ww - 2, 3); R(x, TC.creamDk, cx0 + 1, wy + wh + 3, ww - 2, 1); R(x, TC.dark, cx0 + 2, wy + wh + 2, ww - 4, 1); }
    }
  }
  // ground floor
  R(x, o.trim, 0, gy - 2, W, 2);
  const sc = [TC.red, TC.teal, TC.blue, TC.orange][(o.kind + 1) & 3], text = o.text;
  const sw = Math.min(W - 8, measureText(text) + 12), sx0 = (W - sw) >> 1;
  R(x, TC.dark, sx0 - 1, gy, sw + 2, 12); R(x, sc, sx0, gy + 1, sw, 10); R(x, TC.gold, sx0, gy + 1, sw, 1); R(x, mulHex(sc, 0.7), sx0, gy + 10, sw, 1);
  drawText(x, text, sx0 + ((sw - measureText(text)) >> 1), gy + 3, { color: PI.white });
  for (let i = 0; i < nb; i++) {
    const x0 = Math.round(i * bw) + 4, w = Math.round(bw) - 8;
    shopBay(x, x0, w, gy, H, (o.kind + i) % 3, seed * 3 + i);
    if (i > 0) { R(x, o.trim, x0 - 5, gy + 12, 3, H - gy - 12); R(x, PI.wallSh, x0 - 3, gy + 12, 1, H - gy - 12); }    // piers
  }
  R(x, o.trim, 0, gy + 12, 3, H - gy - 12); R(x, o.trim, W - 3, gy + 12, 3, H - gy - 12);
  R(x, PI.wallDk, 0, H - 3, W, 3);
  return c;
}

function blokSide(dep, h, o) {
  const W = Math.round(dep * S), H = Math.round(h * HM), seed = o.seed + 17, floors = o.floors;
  const [c, x] = cv(W, H);
  R(x, o.wall, 0, 0, W, H);
  R(x, o.trim, 0, 0, W, 4); R(x, PI.wallDk, 0, H - 6, W, 6);
  const GFH = Math.round(GF * HM), fhU = Math.round(((h - GF - 0.6) / Math.max(1, floors - 1)) * HM);
  for (let f = 0; f < floors; f++) {
    const fb = H - 6 - f * (f === 0 ? 0 : 0) - (f === 0 ? 0 : GFH + (f - 1) * fhU - 6);
    const top = f === 0 ? H - GFH : H - GFH - f * fhU, bottom = f === 0 ? H - 6 : H - GFH - (f - 1) * fhU;
    void fb;
    R(x, o.trim, 0, bottom - 2, W, 2);
    const wh = Math.min((bottom - top) - 14, 20), wy = bottom - 6 - wh;
    for (let xx = 6; xx < W - 14; xx += 24) { R(x, o.trim, xx - 1, wy - 1, 14, wh + 2); R(x, TC.glass, xx, wy, 12, wh); R(x, TC.glassHi, xx + 1, wy + 1, 3, wh - 2); R(x, o.trim, xx + 6, wy, 1, wh); }
  }
  return c;
}

// spec for bakeBuilding: len along the street, dep, h, floors, wall/trim colours, shop text, seed, `kind` varies the shop fronts
export function blokSpec({ len, dep = 7, h, floors, wall, trim, seed, text, kind = 0 }) {
  return {
    len, dep, h, floors, wall, trim, shop: true, seed, rise: 0.6, flatRoof: true, padT: 46,
    drawWalls({ x, OX, OY }) {
      const r = blokFront(len, h, { wall, trim, seed, floors, text, kind }), l = blokSide(dep, h, { wall, trim, seed, floors });
      tint(r, SHADE_R); tint(l, LIT_L);
      wallRight(x, r, OX, OY); wallLeft(x, l, OX, OY);
    },
    after(x, P) {
      // roof clutter: a water tank on legs, a stair head and two air-conditioner boxes (kept clear of the parapet)
      const tank = boxProp(1.3, 1.3, 1.1, { top: [190, 200, 196], left: '#8fa39c', right: '#6d7f79', leftHi: '#b4c4bd', rightHi: '#8fa39c' }, 'rooftank');
      const hut = boxProp(1.6, 1.6, 1.4, { top: [226, 208, 168], left: '#e0c294', right: '#a98660', leftHi: '#fbf3e2', rightHi: '#c9a56d' }, 'roofhut');
      const ac = boxProp(0.7, 0.9, 0.5, { top: [236, 226, 204], left: '#d4bf9d', right: '#b5a283', leftHi: '#fbf3e2', rightHi: '#d4bf9d' }, 'roofac');
      const put = (spr, dx, dz) => { const p = P(dx, dz, h); x.drawImage(spr.canvas, Math.round(p[0] + spr.ox), Math.round(p[1] + spr.oy)); };
      const n = (seed & 7);
      put(tank, -2.2, 1.0 + (n % 3));
      if (len > 8) put(hut, -3.4, len - 2.6);
      put(ac, -1.2, len * 0.55); if (len > 8.5) put(ac, -4.2, len * 0.3);
    },
  };
}

// ------------------------------------------------------------------------------------------------------------------
// JPO: a covered pedestrian skybridge (jembatan penyeberangan orang) over the road, two stair flights alongside.
// Anchored at the near corner of the span (x = +hx, z = z0), drawn in two layers with the same origin so the walkers on the deck
// stand between them: `back` (columns, deck, far rail) and `front` (girder, near rail, roof posts, roof).
export const JPO = { hx: 6.4, D: 3.0, deckY: 5.0, roofY: 7.3, stairLen: 9.5, stairW: 1.9, steps: 18 };

function steelBar(w, h, seed) {                                              // a railing plane: vertical bars, a top rail and a mid rail
  const [c, x] = cv(w, h);
  R(x, TC.steelDk, 0, h - 2, w, 2);
  for (let xx = 0; xx < w; xx += 4) R(x, xx % 8 === 0 ? TC.steelHi : TC.steel, xx, 2, 2, h - 3);
  R(x, TC.gold, 0, 0, w, 2); R(x, TC.goldDk, 0, 2, w, 1);
  R(x, TC.steelDk, 0, (h >> 1), w, 1);
  void seed;
  return c;
}

export function bakeJpoSpan(opts = {}) {
  const { hx, D, deckY, roofY } = JPO, w2 = 2 * hx;
  const OX = Math.ceil((w2 + 0.6) * S) + 12, OY = Math.ceil((w2 + D + 0.6) * S / 2 + (roofY + 0.5) * HM) + 12;
  const W = OX + Math.ceil((D + 0.6) * S) + 14, H = OY + 12;
  const P = (dx, dz, y) => [OX + (dx + dz) * S, OY + (dx - dz) * S / 2 - y * HM];
  const [back, bx] = cv(W, H), [front, fx] = cv(W, H);
  const colCols = { top: [160, 190, 180], left: TC.steelHi, right: TC.steel, leftHi: '#6cb6a6', rightHi: TC.steelHi };
  // -------- back layer: the two columns (under the deck), the deck plates, the far rail
  const col = boxProp(0.9, 0.9, deckY - 0.1, colCols, 'jpocol');
  for (const xc of [-5.3, 5.3]) { const p = P(xc + 0.45 - hx, D / 2 - 0.45, 0); bx.drawImage(col.canvas, Math.round(p[0] + col.ox), Math.round(p[1] + col.oy)); }
  let img = bx.getImageData(0, 0, W, H);
  const plate = [hexToRgb('#7c7468'), hexToRgb('#6f685c'), hexToRgb('#8a8174')], seam = hexToRgb('#4a443c'), yel = hexToRgb(TC.gold), blk = hexToRgb(TC.dark);
  topFace(img, OX, OY, -w2, 0, 0, D, deckY, (dx, dz, wx, wz) => {
    if (dz < 0.14 || dz > D - 0.14) return ((Math.floor(dx / 0.35) & 1) ? yel : blk);            // hazard-striped kerbs
    const u = Math.floor(dx / 1.1), v = (((dx % 1.1) + 1.1) % 1.1) / 1.1, t = Math.floor(dz / 0.55);
    if (v < 0.05 || (((dz % 0.55) + 0.55) % 0.55) < 0.05) return seam;
    return plate[Math.floor(hash(u, t, 5) * 3)];
  });
  bx.putImageData(img, 0, 0);
  const far = steelBar(Math.round((w2 + 0.1) * S), Math.round(1.1 * HM), 3); tint(far, SHADE_R);
  const pf = P(0, D, deckY); wallLeft(bx, far, Math.round(pf[0]), Math.round(pf[1]));
  // -------- front layer: girder face (with the name), the +x end cap, near rail, roof posts, roof
  const gh = Math.round(0.65 * HM), gw = Math.round(w2 * S);
  const [gt, gx] = cv(gw, gh);
  R(gx, TC.steel, 0, 0, gw, gh); R(gx, TC.steelHi, 0, 0, gw, 2); R(gx, TC.steelDk, 0, gh - 3, gw, 3);
  for (let xx = 4; xx < gw - 4; xx += 14) { R(gx, TC.steelDk, xx, 3, 2, gh - 6); }
  const nm = opts.name || 'JPO TANAH ABANG', nw = measureText(nm) + 10, nx = (gw - nw) >> 1;
  R(gx, TC.dark, nx - 1, 2, nw + 2, gh - 4); R(gx, TC.gold, nx, 3, nw, gh - 6);
  drawText(gx, nm, nx + 5, (gh - 7) >> 1, { color: TC.dark });
  tint(gt, LIT_L);
  const pg = P(0, 0, deckY - 0.65); wallLeft(fx, gt, Math.round(pg[0]), Math.round(pg[1]));
  const [ec, ex] = cv(Math.round(D * S), gh);
  R(ex, TC.steel, 0, 0, ec.width, gh); R(ex, TC.steelHi, 0, 0, ec.width, 2); R(ex, TC.steelDk, 0, gh - 3, ec.width, 3);
  tint(ec, SHADE_R); wallRight(fx, ec, Math.round(pg[0]), Math.round(pg[1]));
  const near = steelBar(Math.round((w2 + 0.1) * S), Math.round(1.1 * HM), 9); tint(near, LIT_L);
  const pn = P(0, 0, deckY); wallLeft(fx, near, Math.round(pn[0]), Math.round(pn[1]));
  if (!opts.roofless) {
    // roof posts (thin, every 3.2 m) on both edges, then the corrugated canopy
    const post = boxProp(0.25, 0.25, roofY - deckY - 0.05, colCols, 'jpopost');
    for (let k = 0; k <= 4; k++) {
      const xp = -w2 + 0.1 + k * (w2 - 0.4) / 4;
      for (const zp of [0.05, D - 0.3]) { if (zp > 1 && k === 0) { /* far posts are hidden behind the canopy anyway */ } const p = P(xp + 0.25, zp, deckY); fx.drawImage(post.canvas, Math.round(p[0] + post.ox), Math.round(p[1] + post.oy)); }
    }
    img = fx.getImageData(0, 0, W, H);
    const roofA = hexToRgb(TC.steel), roofB = hexToRgb(TC.steelHi);
    topFace(img, OX, OY, -w2 - 0.3, 0.3, -0.35, D + 0.35, roofY, (dx, dz, wx, wz) => (Math.floor((dx + 20) / 0.3) & 1 ? roofB : roofA));
    fx.putImageData(img, 0, 0);
    const rf = Math.round(0.5 * HM), rw = Math.round((w2 + 0.6) * S);
    const [rt, rx] = cv(rw, rf);
    R(rx, TC.steelDk, 0, 0, rw, rf); R(rx, TC.steel, 0, 0, rw, rf - 2); R(rx, TC.gold, 0, rf - 2, rw, 2);
    for (let xx = 6; xx < rw - 6; xx += 10) R(rx, TC.steelHi, xx, 1, 4, rf - 4);
    tint(rt, LIT_L);
    const pr = P(0.3, -0.35, roofY - 0.5); wallLeft(fx, rt, Math.round(pr[0]), Math.round(pr[1]));
    const sideR = cv(Math.round((D + 0.7) * S), rf); R(sideR[1], TC.steel, 0, 0, sideR[0].width, rf); R(sideR[1], TC.gold, 0, rf - 2, sideR[0].width, 2);
    tint(sideR[0], SHADE_R); wallRight(fx, sideR[0], Math.round(pr[0]), Math.round(pr[1]));
  }
  return {
    back: { canvas: outlined(back, PI.ink), ox: -OX - 1, oy: -OY - 1 },
    front: { canvas: outlined(front, PI.ink), ox: -OX - 1, oy: -OY - 1 },
  };
}

// One stair flight descending along +z, anchored at the corner (x = outer edge, z = where the flight leaves the deck); every step is
// a solid block from the ground (so the flight reads as a masonry-and-steel stair), with a yellow nosing and a steel handrail on the
// +x edge. Used for both ends of the bridge.
export function bakeJpoStairs() {
  return once('jpostairs', () => {
    const { stairLen, stairW, deckY, steps } = JPO, run = stairLen / steps, rise = (deckY - 0.1) / steps;
    const OX = Math.ceil(stairW * S) + 10, OY = Math.ceil((stairLen + stairW) * S / 2 + deckY * HM) + 18;
    const W = OX + Math.ceil(stairLen * S) + 14, H = OY + 14;
    const [c, x] = cv(W, H);
    const P = (dx, dz, y) => [OX + (dx + dz) * S, OY + (dx - dz) * S / 2 - y * HM];
    for (let i = steps - 1; i >= 0; i--) {
      const ht = deckY - 0.1 - i * rise;
      const b = boxProp(stairW, run + 0.02, ht, { top: i % 2 ? [214, 206, 188] : [168, 160, 146], left: '#8a8174', right: '#554e44', leftHi: TC.gold, rightHi: '#7a7266' }, `jstep${i}`);
      const p = P(0, i * run, 0);
      x.drawImage(b.canvas, Math.round(p[0] + b.ox), Math.round(p[1] + b.oy));
    }
    // handrail on the +x edge: posts every 2 steps and a rail following the slope
    const rail = (dz0, y0, dz1, y1) => {
      const a = P(0, dz0, y0), b = P(0, dz1, y1), n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
      for (let k = 0; k <= n; k++) R(x, TC.steelHi, a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n - 1, 2, 2);
    };
    for (let i = 0; i <= steps; i += 2) { const ht = deckY - 0.1 - i * rise, p = P(0, i * run, ht), q = P(0, i * run, ht + 1.0); R(x, TC.steel, p[0] - 1, q[1], 2, p[1] - q[1]); }
    rail(0, deckY + 0.9, stairLen, 0.9 + 0.0);
    return { canvas: outlined(c, PI.ink), ox: -OX - 1, oy: -OY - 1 };
  });
}

// the JPO deck-level rails of the shortcut walkway (kind 'jpo'): a tall steel rail on the far edge (behind the runner) and a knee-high
// guard on the near edge (never across his body). One 3 m bay each, anchored at (x edge, bay start z).
export const RAIL_BAY = 3;
export function jpoRailBay(side) {
  return once('jrail' + side, () => {
    const hgt = side === 'far' ? 1.05 : 0.42;
    const m = 3, W = Math.ceil((0.4 + RAIL_BAY) * S) + m * 2, OY = Math.ceil((0.4 + RAIL_BAY) * S / 2 + hgt * HM) + m + 2;
    const [c, x] = cv(W, OY + m + 1);
    const OX = Math.round(0.4 * S) + m;
    const P = (dx, dz, y) => [OX + (dx + dz) * S, OY + (dx - dz) * S / 2 - y * HM];
    const cols = { top: [160, 190, 180], left: TC.steelHi, right: TC.steel, leftHi: '#6cb6a6', rightHi: TC.steelHi };
    if (side === 'far') {
      const post = boxProp(0.16, 0.16, hgt, cols, 'jrpost');
      const bar = (y, h, nm) => boxProp(0.1, RAIL_BAY, h, { ...cols, top: [242, 197, 47], left: TC.gold, right: TC.goldDk }, nm);
      const top = bar(hgt, 0.1, 'jrtop'), mid = boxProp(0.08, RAIL_BAY, 0.07, cols, 'jrmid');
      for (const pz of [0.02, 1.5]) { const p = P(0, pz, 0); x.drawImage(post.canvas, Math.round(p[0] + post.ox), Math.round(p[1] + post.oy)); }
      let p = P(0, 0, hgt - 0.06); x.drawImage(top.canvas, Math.round(p[0] + top.ox), Math.round(p[1] + top.oy));
      p = P(0, 0, 0.5); x.drawImage(mid.canvas, Math.round(p[0] + mid.ox), Math.round(p[1] + mid.oy));
    } else {
      const g = boxProp(0.2, RAIL_BAY, hgt, { top: [242, 197, 47], left: TC.steelHi, right: TC.steel, leftHi: TC.gold, rightHi: TC.steelHi }, 'jrguard');
      const p = P(0, 0, 0); x.drawImage(g.canvas, Math.round(p[0] + g.ox), Math.round(p[1] + g.oy));
    }
    return { canvas: outlined(c, PI.ink), ox: -OX - 1, oy: -OY - 1 };
  });
}

// ------------------------------------------------------------------------------------------------------------------
// Porter (kuli panggul): walking away (up-right) bent under a huge cream sack on the shoulders. 24 x 36, feet on the last row.
export function porterFrame(f, v = 0) {
  return once(`porter${f & 3}${v}`, () => {
    if (getSheet('iso_npc')) {
      const shirt = [TC.teal, TC.orange, TC.blue][v % 3];
      return { canvas: recolorTeal(getFrame('iso_npc', 'porter_' + (f & 1)), shirt), ox: -16, oy: -38 };
    }
    const [c, x] = cv(26, 38);
    const sw = [0, 2, 0, -2][f & 3], bob = f & 1;
    const skin = [PI.skin, PI.skinDk, PI.skinHi][v % 3], pants = [PI.maroon, PI.iron, '#5b4f3e'][v % 3], shirt = [TC.teal, TC.orange, TC.blue][v % 3];
    // legs (bent a little forward), bare feet
    R(x, pants, 8, 25 + bob, 4, 11 - bob); R(x, pants, 13, 25 + bob, 4, 11 - bob);
    if (sw > 0) { R(x, pants, 8, 25 + bob, 4, 8); R(x, skin, 8, 33, 4, 3); } else if (sw < 0) { R(x, pants, 13, 25 + bob, 4, 8); R(x, skin, 13, 33, 4, 3); }
    R(x, PI.ink, 8, 36, 4, 1); R(x, PI.ink, 13, 36, 4, 1);
    // torso bent forward, arms up holding the sack
    R(x, shirt, 8, 14 + bob, 9, 12); R(x, mulHex(shirt, 0.78), 14, 14 + bob, 3, 12);
    R(x, skin, 5, 12 + bob, 3, 8); R(x, skin, 17, 12 + bob, 3, 8);
    // head tucked under the sack, a towel on it
    R(x, skin, 9, 10 + bob, 7, 5); R(x, PI.ink, 9, 9 + bob, 7, 2); R(x, TC.cream, 10, 8 + bob, 5, 2);
    // the sack: a huge lumpy cream bundle with a rope
    R(x, TC.cream, 2, 0 + bob, 22, 12); R(x, TC.creamDk, 2, 9 + bob, 22, 3); R(x, '#fbf3e2', 3, 1 + bob, 10, 3);
    R(x, TC.creamDk, 20, 1 + bob, 4, 10); R(x, '#9a6a3c', 11, 0 + bob, 2, 12); R(x, '#9a6a3c', 2, 5 + bob, 22, 1);
    R(x, TC.red, 14, 2 + bob, 5, 3);                                         // a red label
    return { canvas: outlined(c, PI.ink), ox: -14, oy: -38 };
  });
}

// ------------------------------------------------------------------------------------------------------------------
// Cloth in the breeze (animated at draw time, only ever moving things that are already on screen).

// bunting across the street: a rope between two screen points with pennants that flutter. Returns the pennant list for hazard culling.
export function drawBunting(ctx, ax, ay, bx, by, sag, t, seed, n, skip, pal = FAB) {
  const pts = [];
  const steps = Math.max(8, Math.round(Math.abs(bx - ax) / 2));
  ctx.fillStyle = PI.ink;
  for (let i = 0; i <= steps; i++) { const u = i / steps; ctx.fillRect(Math.round(ax + (bx - ax) * u), Math.round(ay + (by - ay) * u + Math.sin(u * Math.PI) * sag), 1, 1); }
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, px = ax + (bx - ax) * u, py = ay + (by - ay) * u + Math.sin(u * Math.PI) * sag;
    if (skip && skip(px, py + 5)) continue;
    const col = pal[(i * 3 + seed) % pal.length], fl = Math.sin(t * 3.1 + i * 1.7 + seed) * 1.6;
    const x0 = Math.round(px - 4), y0 = Math.round(py);
    for (let r = 0; r < 9; r++) {                                            // an inverted triangle that sways at its tip
      const w = 9 - r, off = Math.round(fl * (r / 8) * 1.6);
      ctx.fillStyle = r > 6 ? mulHex(col, 0.8) : col; ctx.fillRect(x0 + ((9 - w) >> 1) + off, y0 + 1 + r, w, 1);
    }
    pts.push({ x: px, y: py + 5 });
  }
  return pts;
}

// a bolt of cloth hanging on a shop wall (+x facing wall): baked once as a sheared sprite per palette, drawn as horizontal bands
// that shift sideways more toward the hem, so it ripples
export function wallClothSprite(seed, wPx = 22, hPx = 44) {
  return once(`wcloth${seed}`, () => {
    const [t, tx] = cv(wPx, hPx);
    const a = FAB[seed % FAB.length], b = FAB[(seed * 3 + 2) % FAB.length];
    R(tx, a, 0, 0, wPx, hPx);
    for (let xx = 0; xx < wPx; xx += 6) R(tx, b, xx, 0, 3, hPx);
    for (let yy = 6; yy < hPx; yy += 8) R(tx, mulHex(a, 0.82), 0, yy, wPx, 1);
    R(tx, TC.dark, 0, 0, wPx, 2);                                          // the rod
    R(tx, mulHex(b, 0.7), 0, hPx - 3, wPx, 3);                              // hem
    tint(t, SHADE_R);
    const [c, x] = cv(wPx + 2, hPx + (wPx >> 1) + 2);
    wallRight(x, t, 0, hPx + (wPx >> 1) + 1);
    return { canvas: c, h: hPx, w: wPx };
  });
}
export function drawWallCloth(ctx, spr, sx, sy, t, seed) {
  // (sx, sy) = the rod's left end on screen. Rows of 3 px are shifted right by up to 2 px toward the hem.
  const bh = 3, rows = Math.ceil(spr.canvas.height / bh);
  for (let r = 0; r < rows; r++) {
    const k = r / rows, sh = Math.round(Math.sin(t * 2.3 + seed * 1.9 + r * 0.55) * (0.4 + 1.6 * k * k));
    const y0 = r * bh, hh = Math.min(bh, spr.canvas.height - y0);
    ctx.drawImage(spr.canvas, 0, y0, spr.canvas.width, hh, Math.round(sx) + sh, Math.round(sy) + y0 + (sh >> 1), spr.canvas.width, hh);
  }
}

// a rail of hanging garments along a stall front, from screen point a to b (the rail follows the iso slope), swaying on their hangers
export function drawGarments(ctx, ax, ay, bx, by, t, seed) {
  const n = Math.max(2, Math.floor(Math.abs(bx - ax) / 6));
  ctx.fillStyle = PI.iron;
  for (let i = 0; i <= n * 6; i++) { const k = i / (n * 6); ctx.fillRect(Math.round(ax + (bx - ax) * k), Math.round(ay + (by - ay) * k), 1, 1); }
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n, gx = Math.round(ax + (bx - ax) * k), gy = Math.round(ay + (by - ay) * k);
    const sw = Math.round(Math.sin(t * 2.4 + i * 1.3 + seed) * 1.3), c = FAB[(i * 2 + seed) % FAB.length], len = 11 + ((i + seed) % 3) * 3;
    R(ctx, PI.ink, gx + 2, gy, 1, 2);
    for (let r = 0; r < len; r += 3) { const o = Math.round(sw * (r / len)); R(ctx, r > len - 4 ? mulHex(c, 0.78) : c, gx + o, gy + 2 + r, 5, Math.min(3, len - r)); }
    R(ctx, mulHex(c, 1.25), gx + Math.round(sw * 0.1), gy + 2, 5, 1);
    R(ctx, PI.ink, gx - 1, gy + 2, 1, len); R(ctx, PI.ink, gx + 5, gy + 2, 1, len);
  }
}

// a vendor's call: a little speech bubble with a pixel word, shown on a repeating cycle (never gates anything)
const CALLS = ['OBRAL!', 'MURAH!', '5RB AJA!', 'DISKON!', 'MAMPIR!', 'GROSIR!'];
export function drawCall(ctx, x, y, t, seed) {
  const cyc = 5.2, u = ((t + seed * 1.7) % cyc + cyc) % cyc;
  if (u > 1.7) return;
  const text = CALLS[Math.floor((t + seed * 1.7) / cyc + seed) % CALLS.length];
  const w = measureText(text) + 8, bx = Math.round(x - w / 2), by = Math.round(y - 14 - Math.sin(u * 3) * 1);
  R(ctx, PI.ink, bx - 1, by - 1, w + 2, 13); R(ctx, PI.white, bx, by, w, 11);
  R(ctx, PI.ink, bx + (w >> 1) - 1, by + 11, 3, 1); R(ctx, PI.white, bx + (w >> 1), by + 10, 1, 1);
  drawText(ctx, text, bx + 4, by + 2, { color: PI.ink });
}
