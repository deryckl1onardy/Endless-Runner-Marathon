// Buildings as iso boxes, baked once at load: two visible wall faces are facade textures sheared with an exact 2:1
// column staircase (the pixel-exact equivalent of setTransform(1,-0.5,0,1)), roofs are rasterised hip roofs.
// The sun comes from screen-left: the -z (left-facing) wall is lit, the +x (right-facing) wall sits in shade.
import { S, HM } from './cfg.js';
import { cv, R, pxl, outlined, wallLeft, wallRight, topFace, tri, quad, hash } from './gfx.js';
import { PI, hexToRgb } from './palette.js';
import { drawText } from '../ui/font.js';

const rgbOf = (h) => hexToRgb(h);
export const SHADE_R = [196, 178, 190];         // multiply tint for the shaded wall (warm plum, never blue)
export const LIT_L = [255, 246, 236];
export function tint(c, t) { const x = c.getContext('2d'); x.globalCompositeOperation = 'multiply'; x.fillStyle = `rgb(${t[0]},${t[1]},${t[2]})`; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'source-over'; }

export const WALLS = [
  { wall: PI.wall, trim: PI.wallHi },
  { wall: PI.wallHi, trim: PI.wall },
  { wall: PI.ochre, trim: PI.wallHi },
  { wall: '#e9d7b4', trim: PI.wallHi },
  { wall: '#d9c79b', trim: PI.wall },
];

// ---------------------------------------------------------------------------------------------------------------
function window_(x, cx, wy, ww, wh, o, seed) {
  const arch = o.arch && hash(seed) > 0.5;
  // shutters (left + right), slats every 2 px
  const sw = 5;
  for (const sx of [cx - ww / 2 - sw, cx + ww / 2]) {
    R(x, PI.shutter, sx, wy, sw, wh);
    for (let y = wy + 1; y < wy + wh; y += 2) R(x, PI.shutterDk, sx, y, sw, 1);
    R(x, PI.shutterHi, sx, wy, 1, wh);
  }
  R(x, PI.glassDk, cx - ww / 2, wy, ww, wh);
  R(x, '#2f4a47', cx - ww / 2, wy + (wh >> 1), ww, 1);
  R(x, '#2f4a47', cx - 1, wy, 1, wh);
  R(x, PI.glass, cx - ww / 2 + 1, wy + 1, 3, 4);          // a bit of sky in the glass
  R(x, o.trim, cx - ww / 2 - 1, wy + wh, ww + 2, 2);       // sill
  R(x, o.trim, cx - ww / 2 - 2, wy - 2, ww + 4, 2);        // lintel
  if (arch) { R(x, o.trim, cx - ww / 2, wy - 3, ww, 1); }
  if (hash(seed, 3) > 0.7) { R(x, PI.leaf, cx - ww / 2, wy + wh - 1, ww, 2); R(x, PI.pink, cx - 3, wy + wh - 2, 2, 1); R(x, PI.pink, cx + 2, wy + wh - 2, 2, 1); }
}

export function facadeTex(len, h, o) {
  const W = Math.round(len * S), H = Math.round(h * HM);
  const [c, x] = cv(W, H);
  const seed = o.seed || 1;
  R(x, o.wall, 0, 0, W, H);
  for (let i = 0; i < W * H * 0.014; i++) pxl(x, hash(seed, i) > 0.5 ? PI.wallSh : PI.wallHi, hash(seed, i, 1) * W, hash(seed, i, 2) * H);
  for (let i = 0; i < W / 9; i++) { const sx = hash(seed, i, 5) * W; R(x, PI.wallSh, sx, 0, 1, H * (0.4 + hash(seed, i, 6) * 0.5)); }   // rain streaks
  const pl = Math.round(0.7 * HM);
  R(x, PI.wallDk, 0, H - pl, W, pl); R(x, PI.wallSh, 0, H - pl, W, 1);
  const floors = o.floors, fh0 = Math.round(3.4 * HM);
  const fhU = Math.round(((h - 3.4 - 0.5) / Math.max(1, floors - 1)) * HM);
  // cornice lines
  for (let f = 0; f < floors; f++) {
    const y = H - fh0 - f * fhU;
    if (f > 0 || floors > 1) { R(x, o.trim, 0, y - 2, W, 2); R(x, PI.wallSh, 0, y, W, 1); }
  }
  R(x, o.trim, 0, 0, W, 4); R(x, PI.wallSh, 0, 4, W, 1); R(x, PI.wallDk, 0, 5, W, 1);
  const n = Math.max(1, Math.round(W / (o.bay || 31)));
  const bw = W / n;
  for (let i = 0; i < n; i++) {
    const cx = Math.round((i + 0.5) * bw);
    for (let f = 1; f < floors; f++) {
      const base = H - fh0 - (f - 1) * fhU;
      const wh = Math.round(1.9 * HM), wy = base - fhU + Math.round(0.9 * HM) - 1;
      window_(x, cx, wy, 12, Math.min(wh, fhU - 14), o, seed * 7 + i * 13 + f);
    }
    // ground floor
    const gy = H - pl;
    if (o.shop && !o.side) {
      const dw = Math.min(Math.round(bw) - 8, 22), dh = Math.round(2.4 * HM);
      const col = [PI.ochreSh, '#9aa98a', PI.shutterDk, PI.maroonHi][Math.floor(hash(seed, i, 9) * 4)];
      R(x, PI.ink, cx - dw / 2 - 1, gy - dh - 1, dw + 2, dh + 1);
      R(x, col, cx - dw / 2, gy - dh, dw, dh);
      for (let yy = gy - dh + 1; yy < gy; yy += 3) R(x, mulHex(col, 0.78), cx - dw / 2, yy, dw, 1);
      if (hash(seed, i, 10) > 0.45) {                       // striped awning
        const aw = dw + 6, ay = gy - dh - 5;
        for (let k = 0; k < aw; k += 3) R(x, ((k / 3) & 1) ? PI.white : PI.red, cx - aw / 2 + k, ay, 3, 5);
        R(x, PI.redDk ?? '#a82a22', cx - aw / 2, ay + 5, aw, 1);
      }
    } else {
      const wh = Math.round(2.1 * HM) - 4, wy = gy - Math.round(0.5 * HM) - wh;
      window_(x, cx, wy, 12, wh, o, seed * 5 + i);
    }
  }
  if (o.sign) {           // painted wall sign (shop name)
    const sy = H - fh0 - 12;
    R(x, o.sign.bg || PI.maroon, o.sign.x, sy, o.sign.w, 9); R(x, o.sign.edge || PI.ochre, o.sign.x, sy, o.sign.w, 1);
    drawText(x, o.sign.text, o.sign.x + 3, sy + 1, { color: o.sign.fg || PI.gold, scale: 1 });
  }
  return c;
}
const mulHex = (hex, f) => { const [r, g, b] = rgbOf(hex); return `rgb(${(r * f) | 0},${(g * f) | 0},${(b * f) | 0})`; };

// ---------------------------------------------------------------------------------------------------------------
function slope(base, dk, hi, eaveY, seed) {
  const b = rgbOf(base), d = rgbOf(dk), h = rgbOf(hi);
  return (px, py) => {
    const dist = eaveY(px) - py;
    const row = Math.floor(dist / 3.4), ln = dist - row * 3.4 < 1.0;
    const k = hash(Math.floor(px / 5) + ((row & 1) * 2), row, seed);
    if (ln) return d;
    return k > 0.82 ? h : k < 0.18 ? d : b;
  };
}

// Hip roof raster. P() maps world (dx, dz, y) relative to the near corner to sprite pixels.
export function hipRoof(img, P, spec) {
  const { len, dep, h, o = 0.5, seed = 1 } = spec;
  const d = dep / 2 + o, rr = spec.rise ?? d * 0.56, xc = -dep / 2;
  const z0 = -o + d, z1 = len + o - d;
  const R1 = P(xc, z0, h + rr), R2 = P(xc, Math.max(z0, z1), h + rr);
  const a = P(o, -o, h), b = P(o, len + o, h), c = P(-dep - o, -o, h), e = P(-dep - o, len + o, h);
  const rc = spec.roof || [PI.roof, PI.roofDk, PI.roofHi];
  // back slopes first
  quad(img, c, e, R2, R1, slope(rc[1], PI.ink, rc[0], (px) => c[1] - 0.5 * (px - c[0]), seed + 1));
  tri(img, e, b, R2, slope(rc[1], PI.ink, rc[0], (px) => e[1] + 0.5 * (px - e[0]), seed + 2));
  // +x slope (in shade) and the -z hip (lit)
  quad(img, a, b, R2, R1, slope(rc[0], rc[1], rc[2], (px) => a[1] - 0.5 * (px - a[0]), seed + 3));
  tri(img, c, a, R1, slope(rc[2], rc[0], '#e89466', (px) => c[1] + 0.5 * (px - c[0]), seed + 4));
  return { top: Math.min(R1[1], R2[1], c[1], e[1], a[1], b[1]) };
}

// ---------------------------------------------------------------------------------------------------------------
// spec: { len (z), dep (x), h, kind, wall, trim, floors, shop, seed, roof, haze, cutaway }
export function bakeBuilding(spec) {
  const { len, dep, h } = spec;
  const o = 0.5, m = 3;
  const d = dep / 2 + o, rr = spec.rise ?? d * 0.56;
  const topY = spec.cutaway ? h : h + rr;
  const W = Math.ceil((dep + len + 2 * o) * S) + m * 2 + (spec.padR || 0);
  const OX = Math.round((dep + o) * S) + m;
  // vertical: the highest point is the far (-x, +z) eave corner or the ridge
  const hiEave = (dep + o + len + o) * S / 2 + h * HM;
  const hiRidge = ((dep / 2 + (len + o - d)) * S / 2) + (h + rr) * HM;
  const OY = Math.ceil(Math.max(hiEave, hiRidge, spec.cutaway ? (dep + len) * S / 2 + h * HM : 0)) + m + (spec.padT || 0);
  const Hh = OY + m + 2;
  const [c, x] = cv(W, Hh);
  const P = (dx, dz, y) => [OX + (dx + dz) * S, OY + (dx - dz) * S * 0.5 - y * HM];
  const fo = { wall: spec.wall || PI.wall, trim: spec.trim || PI.wallHi, floors: spec.floors || 2, shop: spec.shop, seed: spec.seed || 1, sign: spec.sign, bay: spec.bay };
  if (spec.drawWalls) spec.drawWalls({ x, P, OX, OY, fo, len, dep, h });          // a district's own facades (see glodok.js)
  else {
    const texR = facadeTex(len, h, fo);
    const texL = facadeTex(dep, h, { ...fo, side: true, shop: false, seed: fo.seed + 17, sign: null });
    tint(texR, SHADE_R); tint(texL, LIT_L);
    if (spec.cutaway) return bakeCutaway(spec, c, x, P, OX, OY, texR, texL);
    wallRight(x, texR, OX, OY);
    wallLeft(x, texL, OX, OY);
  }
  if (spec.climb) spec.climb(x, P);
  const img = x.getImageData(0, 0, W, Hh);
  if (spec.flatRoof) {                                                     // a flat concrete roof slab with a darker parapet rim (market blocks)
    const slab = [rgbOf('#9a9388'), rgbOf('#8b8479'), rgbOf('#a8a195')], rim = rgbOf(PI.wallHi), rimSh = rgbOf(PI.wall), t = 0.28;
    topFace(img, OX, OY, -dep, 0, 0, len, h, (dx, dz, wx, wz) => {
      if (dx > -t) return rimSh;
      if (dx < -dep + t || dz < t || dz > len - t) return rim;
      return slab[(((Math.floor(wx / 0.9) + Math.floor(wz / 0.9) + (hash(Math.floor(wx / 0.9) + 50, Math.floor(wz / 0.9) + 50, 3) > 0.7 ? 1 : 0)) % 3) + 3) % 3];
    });
  } else hipRoof(img, P, { len, dep, h, seed: fo.seed, roof: spec.roofCols, rise: spec.rise, o, flat: spec.flatRoof });
  x.putImageData(img, 0, 0);
  if (spec.after) spec.after(x, P, img);
  let out = c;
  if (spec.haze) {
    const hx = out.getContext('2d'); hx.globalCompositeOperation = 'source-atop';
    hx.fillStyle = `rgba(244,189,119,${spec.haze})`; hx.fillRect(0, 0, out.width, out.height);
    hx.globalCompositeOperation = 'source-over';
  }
  const ol = outlined(out, PI.ink);
  return { canvas: ol, ox: -OX - 1, oy: -OY - 1, w: len, d: dep, h };
}

// Diorama cutaway: a low shell with the roof taken off, so the interior floor and furniture read from above.
function bakeCutaway(spec, c, x, P, OX, OY, texR, texL) {
  const { len, dep, h } = spec, t = 0.32, W = c.width, Hh = c.height;
  // interior floor
  let img = x.getImageData(0, 0, W, Hh);
  const fl = [rgbOf(PI.payHi), rgbOf(PI.pay)];
  topFace(img, OX, OY, -dep + t, -t, t, len - t, 0.1, (dx, dz, wx, wz) => fl[(Math.floor(wx / 0.7) + Math.floor(wz / 0.7)) & 1]);
  x.putImageData(img, 0, 0);
  // inner faces of the two far walls
  const ih = Math.round((h - 0.1) * HM);
  const [it, ix] = cv(Math.round((len - 2 * t) * S), ih);
  ix.fillStyle = PI.wallSh; ix.fillRect(0, 0, it.width, ih); ix.fillStyle = PI.wall; ix.fillRect(0, 0, it.width, 3);
  for (let k = 0; k < it.width; k += 18) { ix.fillStyle = PI.shutter; ix.fillRect(k + 4, 3, 7, ih - 6); ix.fillStyle = PI.shutterDk; for (let y = 4; y < ih - 3; y += 2) ix.fillRect(k + 4, y, 7, 1); }
  tint(it, SHADE_R);
  wallRight(x, it, Math.round(P(-dep + t, t, 0.1)[0]), Math.round(P(-dep + t, t, 0.1)[1]));
  const [it2, ix2] = cv(Math.round((dep - 2 * t) * S), ih);
  ix2.fillStyle = PI.wallHi; ix2.fillRect(0, 0, it2.width, ih); ix2.fillStyle = PI.wall; ix2.fillRect(0, 0, it2.width, 3);
  ix2.fillStyle = PI.maroon; ix2.fillRect(8, 6, 14, 10); ix2.fillStyle = PI.ochre; ix2.fillRect(9, 7, 12, 8);
  tint(it2, LIT_L);
  const c2 = P(-t, len - t, 0.1);
  wallLeft(x, it2, Math.round(c2[0]), Math.round(c2[1]));
  // furniture: two tables with stools
  for (const [tx, tz] of [[-dep * 0.55, len * 0.3], [-dep * 0.45, len * 0.68]]) {
    const tb = P(tx, tz, 0.1);
    R(x, PI.trunk, tb[0] - 1, tb[1] - 9, 3, 9);
    R(x, PI.trunkHi, tb[0] - 6, tb[1] - 12, 12, 4);
    if (spec.interior === 'cloth') {                                          // a market stall: a trestle piled with cloth bolts, a plastic stool
      const cl = ['#d63a2f', '#f2c52f', '#2fa896', '#dc4f8a', '#ea8420', '#efe2c8'];
      for (let k = 0; k < 4; k++) { const bc = cl[(k * 2 + tb[0]) % cl.length | 0] || cl[0]; R(x, bc, tb[0] - 6 + k * 3, tb[1] - 17, 3, 5); R(x, PI.ink, tb[0] - 6 + k * 3, tb[1] - 12, 3, 0); }
      R(x, cl[(tb[0] | 0) % 6], tb[0] - 5, tb[1] - 21, 8, 4);
      const st = P(tx + 0.9, tz, 0.1); R(x, '#2c78a0', st[0] - 2, st[1] - 5, 5, 5); R(x, PI.ink, st[0] - 2, st[1] - 1, 5, 1);
      continue;
    }
    R(x, PI.white, tb[0] - 4, tb[1] - 13, 5, 2); R(x, PI.orange, tb[0] + 1, tb[1] - 13, 3, 2);
    for (const [sx, sz] of [[0.9, 0], [-0.9, 0.2]]) { const st = P(tx + sx, tz + sz, 0.1); R(x, PI.maroon, st[0] - 2, st[1] - 5, 5, 5); R(x, PI.ink, st[0] - 2, st[1] - 1, 5, 1); }
  }
  // outer walls last (near faces cover the floor behind them)
  wallRight(x, texR.getContext('2d') && cropH(texR, Math.round(h * HM)), OX, OY);
  wallLeft(x, cropH(texL, Math.round(h * HM)), OX, OY);
  img = x.getImageData(0, 0, W, Hh);
  const rim = rgbOf(PI.wallHi), rimSh = rgbOf(PI.wall);
  topFace(img, OX, OY, -dep, 0, 0, len, h, (dx, dz) => (dx > -dep + t && dx < -t && dz > t && dz < len - t) ? null : (dx > -t - 0.04 ? rimSh : rim));
  x.putImageData(img, 0, 0);
  const ol = outlined(c, PI.ink);
  return { canvas: ol, ox: -OX - 1, oy: -OY - 1, w: len, d: dep, h };
}
function cropH(tex, h) {
  if (tex.height === h) return tex;
  const [c, x] = cv(tex.width, h); x.drawImage(tex, 0, tex.height - h, tex.width, h, 0, 0, tex.width, h); return c;
}

// ---------------------------------------------------------------------------------------------------------------
// Landmark: Museum Fatahillah. Long white colonial block, green shutters, central portico, hip roof, clock cupola.
export function bakeMuseum() {
  const len = 22, dep = 11, h = 8.2;
  const cup = bakeBuilding({
    len: 3.6, dep: 3.6, h: 3.4, floors: 1, wall: PI.wallHi, trim: PI.wall, seed: 77, rise: 2.2, roofCols: [PI.roofDk, PI.ink, PI.roof],
    after: null, bay: 44,
  });
  // clock on the cupola's +x face is drawn into its own facade via the `climb` hook of a second bake: simple overlay
  const spec = {
    len, dep, h, floors: 2, wall: PI.wallHi, trim: PI.wall, seed: 5, shop: false, bay: 33,
    padT: 120, rise: 3.6, roofCols: [PI.roof, PI.roofDk, PI.roofHi],
    after(x, P) {
      // portico: a taller white central block with four columns, drawn on top of the roof's front edge
      const pw = 6;
      const tex = cv(Math.round(pw * S), Math.round((h + 0.2) * HM));
      const px_ = tex[1];
      R(px_, PI.wallHi, 0, 0, tex[0].width, tex[0].height);
      R(px_, PI.wall, 0, 0, tex[0].width, 7); R(px_, PI.wallSh, 0, 7, tex[0].width, 1);
      for (let k = 0; k < 4; k++) { const cx = 6 + k * 20; R(px_, PI.white, cx, 8, 5, tex[0].height - 22); R(px_, PI.wallSh, cx + 4, 8, 1, tex[0].height - 22); }
      const dw = 14, dh = Math.round(2.8 * HM);
      R(px_, PI.maroon, tex[0].width / 2 - dw / 2, tex[0].height - 10 - dh, dw, dh);
      R(px_, PI.ochre, tex[0].width / 2 - 1, tex[0].height - 10 - dh, 2, dh);
      R(px_, PI.wallDk, 0, tex[0].height - 10, tex[0].width, 10);
      tint(tex[0], SHADE_R);
      const p0 = P(0.9, 8, 0);
      wallRight(x, tex[0], Math.round(p0[0]), Math.round(p0[1]));
      // pediment triangle above the portico
      const pt = P(0.9, 8, h + 0.2), pt2 = P(0.9, 14, h + 0.2), tp = P(0.9, 11, h + 1.8);
      const img = x.getImageData(0, 0, x.canvas.width, x.canvas.height);
      const pc = rgbOf(PI.wall).map((v, i) => (v * [0.77, 0.7, 0.75][i]) | 0);
      tri(img, pt, pt2, tp, () => pc);
      x.putImageData(img, 0, 0);
      // cupola sits on the ridge: its near corner is (x_max, z_min) = (-3.7, 9.2)
      const cp = P(-3.7, 9.2, h + 2.5);
      x.drawImage(cup.canvas, Math.round(cp[0] + cup.ox), Math.round(cp[1] + cup.oy));
      // clock face on the cupola's right (+x) wall
      const ck = P(-3.7, 11, h + 2.5 + 1.8);
      const cx0 = Math.round(ck[0]), cy0 = Math.round(ck[1]);
      R(x, PI.ink, cx0 - 5, cy0 - 5, 11, 11); R(x, PI.white, cx0 - 4, cy0 - 4, 9, 9);
      R(x, PI.ink, cx0, cy0 - 3, 1, 4); R(x, PI.ink, cx0, cy0, 3, 1);
    },
  };
  const b = bakeBuilding(spec);
  b.flag = { dx: -dep / 2, dz: 11, y: h + 2.5 + 3.4 + 2.2 };
  return b;
}

export function bakeWarung(text = 'GORENGAN', wall = '#9c6c48', seed = 31, awning = [PI.white, PI.red], sign = null) {
  const len = 5, dep = 2.4;
  return bakeBuilding({
    len, dep, h: 2.5, floors: 1, wall, trim: PI.wallHi, seed, shop: false, rise: 0.5, bay: 60,
    roofCols: ['#8a6a58', '#5e4538', '#a98068'], padR: 40,
    sign: { x: 6, w: text.length * 6 + 4, text, ...(sign || {}) },
    after(x, P) {
      // striped awning over the counter
      const img = x.getImageData(0, 0, x.canvas.width, x.canvas.height);
      const a = P(0, 0.2, 2.3), b = P(0, len - 0.2, 2.3), c = P(1.5, len - 0.2, 1.7), d = P(1.5, 0.2, 1.7);
      quad(img, a, b, c, d, (px, py) => {
        const z = (px - a[0]) / S + (py - a[1]) / (S * 0.5) * 0;     // stripe by screen column
        return ((Math.floor((px - a[0]) / 5)) & 1) ? rgbOf(awning[0]) : rgbOf(awning[1]);
      });
      x.putImageData(img, 0, 0);
    },
  });
}
