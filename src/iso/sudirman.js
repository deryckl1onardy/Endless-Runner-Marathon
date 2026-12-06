// Sudirman art, all drawn in code at the world's pixel density (same conventions as tanahabang.js):
//   towerSpec        - glass-curtain, concrete-ribbon and podium-and-glass office towers: window grids, a lit lobby under a sign canopy,
//                      mechanical penthouse and mast on the roof (bakeBuilding's `flatRoof`)
//   bakeViaductSeg   - one 12 m span of the MRT viaduct (girder, parapets, two tracks, catenary mast) with a pylon every other span
//   bakeTrain        - a three-car commuter train, drawn once and slid along the viaduct at draw time
//   bakeHalte        - a BRT bus shelter (far-kerb and near-kerb versions)
//   bakeCrane        - the construction crane of the detour, and the site hoarding bay
// Everything is nearest-neighbour pixel art; nothing here fades content in.
import { S, HM } from './cfg.js';
import { cv, R, pxl, outlined, wallLeft, wallRight, topFace, hash } from './gfx.js';
import { PI, hexToRgb } from './palette.js';
import { drawText, measureText } from '../ui/font.js';
import { boxProp } from './art.js';
import { tint, SHADE_R, LIT_L } from './buildings.js';

const memo = new Map();
const once = (k, f) => { let v = memo.get(k); if (!v) { v = f(); memo.set(k, v); } return v; };
const mulHex = (hex, f) => { const [r, g, b] = hexToRgb(hex); return `rgb(${Math.min(255, r * f) | 0},${Math.min(255, g * f) | 0},${Math.min(255, b * f) | 0})`; };
const rgb = hexToRgb;

export const SC = {
  conc: '#c9c5b8', concDk: '#9d998c', concHi: '#e2dfd2', steel: '#4a504c', steelHi: '#7c847e', yellow: '#f2c52f', orange: '#ea8420', red: '#d63a2f',
  teal: '#2f8f7e', tealDk: '#1f5f55', glassDk: '#2f4a52', lit: '#f2d58a', litDk: '#d9a64a', ink: '#2b1a14', white: '#f4f0e2',
};

// ------------------------------------------------------------------------------------------------------------------
// Office towers
const GLASS = [['#42747a', '#5f9094', '#8fbab4'], ['#4b7a86', '#6a97a2', '#98c0c0'], ['#3f6f68', '#5a8e84', '#8cb8a8'], ['#58808a', '#76a0a6', '#a4c8c2']];

function glassCell(x, cx, cy, w, h, pal, seed) {
  R(x, pal[0], cx, cy, w, h); R(x, pal[1], cx, cy, w, (h * 0.55) | 0); R(x, pal[2], cx, cy, w, 1);
  if (hash(seed) > 0.55) R(x, pal[2], cx + 1, cy + 2, 1, Math.max(1, h - 6));          // a streak of reflected sky
}
function litCell(x, cx, cy, w, h, seed) {
  R(x, SC.lit, cx, cy, w, h); R(x, SC.litDk, cx, cy + h - 3, w, 3); R(x, '#fbeab4', cx, cy, w, 1);
  const px = cx + 1 + ((hash(seed, 7) * Math.max(1, w - 4)) | 0); R(x, '#7a5a30', px, cy + h - 7, 2, 4);      // someone at a desk
}

// the long (street) face: curtain wall / ribbon windows above a lit lobby
function towerFront(len, h, o) {
  const W = Math.round(len * S), H = Math.round(h * HM), seed = o.seed, kind = o.kind % 3;
  const [c, x] = cv(W, H);
  R(x, o.wall, 0, 0, W, H);
  const lobbyH = Math.round(5.2 * HM), fl = Math.round(3.7 * HM), gy = H - lobbyH, pal = GLASS[(seed >> 1) & 3];
  const nFloors = Math.max(1, Math.floor((gy - 6) / fl));
  for (let f = 0; f < nFloors; f++) {
    const bot = gy - f * fl, top = bot - fl;
    const podium = kind === 2 && f < 3, glass = kind === 0 || (kind === 2 && !podium);
    if (glass) {
      const cw = 9, n = Math.floor(W / cw), ox = (W - n * cw) >> 1;
      R(x, '#8d9288', 0, top, W, fl);
      for (let i = 0; i < n; i++) {
        const cx = ox + i * cw, cy = top + 3, ch = fl - 15;
        if (hash(seed, i, f + 31) > 0.86) litCell(x, cx + 1, cy, cw - 1, ch, seed + i * 3 + f); else glassCell(x, cx + 1, cy, cw - 1, ch, pal, seed + i * 7 + f);
        R(x, SC.steel, cx, cy, 1, ch);
        if (i % 4 === 0) R(x, o.trim, cx, top, 1, fl);                                // a fin every fourth cell
      }
      R(x, '#a7aca2', 0, bot - 12, W, 12); R(x, '#767c74', 0, bot - 1, W, 1); R(x, '#c6cac0', 0, bot - 12, W, 1);   // spandrel
      R(x, o.trim, 0, top, W, 1);
    } else {
      // concrete with a ribbon of punched windows and deep piers
      const cw = 20, n = Math.floor(W / cw), ox = (W - n * cw) >> 1;
      R(x, mulHex(o.wall, 1.06), 0, top, W, fl);
      for (let i = 0; i < n; i++) {
        const cx = ox + i * cw + 3, cy = top + 7, ch = fl - 17;
        R(x, SC.glassDk, cx - 1, cy - 1, cw - 5, ch + 2);
        if (hash(seed, i, f + 41) > 0.82) litCell(x, cx, cy, cw - 7, ch, seed + i * 5); else glassCell(x, cx, cy, cw - 7, ch, pal, seed + i * 11 + f);
        R(x, o.trim, cx + ((cw - 7) >> 1), cy, 1, ch);
      }
      R(x, o.trim, 0, bot - 3, W, 3); R(x, mulHex(o.wall, 0.78), 0, bot - 1, W, 1); R(x, o.trim, 0, top, W, 2);
    }
  }
  // crown: a deeper parapet band under the roof
  R(x, o.trim, 0, 0, W, 5); R(x, mulHex(o.wall, 0.7), 0, 5, W, 2);
  // lobby: full-height warm glass, mullions, silhouettes, two door leaves, a dark canopy that carries the name
  R(x, '#3c4442', 0, gy, W, lobbyH);
  const ly = gy + 11, lh = lobbyH - 11 - 6;
  R(x, SC.litDk, 3, ly, W - 6, lh); R(x, SC.lit, 3, ly + 7, W - 6, lh - 7); R(x, '#fbeab4', 3, ly + 14, W - 6, 2);
  for (let xx = 8; xx < W - 8; xx += 22) { R(x, '#e9c36c', xx, ly + 2, 6, 2); }                       // ceiling lights
  for (let i = 0, nn = Math.floor(W / 40); i < nn; i++) { const px = 10 + ((hash(seed, i, 61) * (W - 24)) | 0); R(x, '#6b4a2a', px, ly + lh - 17, 4, 10); R(x, '#7a5a30', px, ly + lh - 21, 4, 4); }
  for (let xx = 3; xx < W - 3; xx += 18) R(x, SC.steel, xx, ly, 2, lh);
  const dw = 16, dx = (W - dw) >> 1;
  R(x, '#4a504c', dx - 2, ly + 2, dw + 4, lh - 2); R(x, SC.litDk, dx, ly + 4, (dw >> 1) - 1, lh - 4); R(x, SC.litDk, dx + (dw >> 1) + 1, ly + 4, (dw >> 1) - 1, lh - 4);
  R(x, '#6c746e', 0, H - 6, W, 6); R(x, '#2f3432', 0, H - 2, W, 2);
  const tw = measureText(o.text) + 12, cwid = Math.min(W - 6, Math.max(tw + 8, 60)), cx0 = (W - cwid) >> 1;
  R(x, '#2b3432', cx0, gy + 1, cwid, 10); R(x, '#5a6a64', cx0, gy + 1, cwid, 1); R(x, '#1b2220', cx0, gy + 10, cwid, 1);
  drawText(x, o.text, cx0 + ((cwid - measureText(o.text)) >> 1), gy + 3, { color: PI.white });
  // sheen: sky reflected high on the facade
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(0, 0, 0, H * 0.7); g.addColorStop(0, 'rgba(246,220,170,0.20)'); g.addColorStop(1, 'rgba(246,220,170,0)');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.globalCompositeOperation = 'source-over';
  return c;
}

function towerSide(dep, h, o) {
  const W = Math.round(dep * S), H = Math.round(h * HM), seed = o.seed + 23, pal = GLASS[(o.seed >> 1) & 3];
  const [c, x] = cv(W, H);
  R(x, o.wall, 0, 0, W, H);
  const fl = Math.round(3.7 * HM), gy = H - 8, nFloors = Math.max(1, Math.floor((gy - 6) / fl));
  for (let f = 0; f < nFloors; f++) {
    const bot = gy - f * fl, top = bot - fl, cw = 14, n = Math.floor(W / cw), ox = (W - n * cw) >> 1;
    R(x, '#8d9288', 0, top, W, fl);
    for (let i = 0; i < n; i++) { const cx = ox + i * cw + 1; if (hash(seed, i, f) > 0.88) litCell(x, cx, top + 3, cw - 2, fl - 15, seed + i); else glassCell(x, cx, top + 3, cw - 2, fl - 15, pal, seed + i * 5 + f); }
    R(x, '#a7aca2', 0, bot - 12, W, 12); R(x, o.trim, 0, top, W, 1);
  }
  R(x, o.trim, 0, 0, W, 5); R(x, '#6c746e', 0, H - 8, W, 8);
  R(x, '#2f4a40', (W >> 1) - 5, H - 22, 10, 14); R(x, '#4a6a5a', (W >> 1) - 4, H - 21, 3, 12);       // a service door
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(0, 0, 0, H * 0.7); g.addColorStop(0, 'rgba(246,220,170,0.20)'); g.addColorStop(1, 'rgba(246,220,170,0)');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.globalCompositeOperation = 'source-over';
  return c;
}

// spec for bakeBuilding: len along the street, dep, h, wall/trim, seed, `kind` (0 glass, 1 ribbon, 2 podium + glass), `text` on the lobby canopy
export function towerSpec({ len, dep = 7, h, wall, trim, seed, text, kind = 0, haze = 0 }) {
  return {
    len, dep, h, floors: Math.max(2, Math.round(h / 3.7)), wall, trim, shop: true, seed, rise: 0.5, flatRoof: true, padT: 72, haze,
    drawWalls({ x, OX, OY }) {
      const r = towerFront(len, h, { wall, trim, seed, text, kind }), l = towerSide(dep, h, { wall, trim, seed });
      tint(r, SHADE_R); tint(l, LIT_L);
      wallRight(x, r, OX, OY); wallLeft(x, l, OX, OY);
    },
    after(x, P) {
      const pent = boxProp(2.6, 3.4, 2.0, { top: [196, 198, 190], left: '#b9bcb0', right: '#8d9186', leftHi: '#dfe0d6', rightHi: '#b9bcb0' }, 'tpent');
      const unit = boxProp(1.0, 1.4, 0.7, { top: [214, 214, 204], left: '#c9c9bd', right: '#a1a196', leftHi: '#ecece0', rightHi: '#c9c9bd' }, 'tunit');
      const put = (spr, dx, dz) => { const p = P(dx, dz, h); x.drawImage(spr.canvas, Math.round(p[0] + spr.ox), Math.round(p[1] + spr.oy)); };
      put(pent, -1.6, Math.max(1, len * 0.38));
      if (len > 11) put(unit, -4.6, len * 0.78);
      put(unit, -1.2, len * 0.14);
      const m = P(-3.2, len * 0.42, h + 2.0);                                  // a mast with a red lamp
      R(x, '#5a605a', m[0], m[1] - 34, 2, 34); R(x, SC.red, m[0], m[1] - 36, 2, 2);
    },
  };
}

// ------------------------------------------------------------------------------------------------------------------
// The MRT viaduct (a stylised, lowered diorama deck so the train stays in frame in landscape). A span is 12 m along the road, 6 m wide; its near (road-facing) edge sits at x1 = -6.6.
export const VIADUCT = { x1: -6.6, dep: 6, len: 12, y0: 4.6, y1: 6.1, mast: 2.5, trackX: [-8.6, -10.8] };

export function bakeViaductSeg(withPylon) {
  return once('viaduct' + withPylon, () => {
    const { dep, len, y0, y1, mast } = VIADUCT, m = 5;
    const OX = Math.ceil(dep * S) + m, OY = Math.ceil((dep + len) * S / 2 + (y1 + mast + 1) * HM) + m;
    const W = OX + Math.ceil(len * S) + m, Hh = OY + m + 2;
    const [c, x] = cv(W, Hh);
    const P = (dx, dz, y) => [OX + (dx + dz) * S, OY + (dx - dz) * S / 2 - y * HM];
    const cols = { top: [196, 192, 180], left: '#cbc7ba', right: '#9d998c', leftHi: '#e2dfd2', rightHi: '#bdb9ac' };
    if (withPylon) {
      const py = boxProp(1.3, 1.3, y0 + 0.2, cols, 'vpylon'), cap = boxProp(3.6, 1.9, 0.8, cols, 'vcap');
      let p = P(-1.7, 5.35, 0); x.drawImage(py.canvas, Math.round(p[0] + py.ox), Math.round(p[1] + py.oy));
      p = P(-0.55, 5.05, y0 - 0.5); x.drawImage(cap.canvas, Math.round(p[0] + cap.ox), Math.round(p[1] + cap.oy));
    }
    // girder faces: +x (shaded) and the -z end (lit)
    const gh = Math.round((y1 - y0) * HM), gw = Math.round(len * S);
    const [gt, gx] = cv(gw, gh);
    R(gx, SC.conc, 0, 0, gw, gh); R(gx, SC.concHi, 0, 0, gw, 2); R(gx, SC.concDk, 0, gh - 5, gw, 5); R(gx, '#7c796d', 0, gh - 1, gw, 1);
    for (let xx = 0; xx < gw; xx += 18) R(gx, SC.concDk, xx, 2, 1, gh - 7);                   // panel joints
    tint(gt, SHADE_R);
    let p = P(0, 0, y0); wallRight(x, gt, Math.round(p[0]), Math.round(p[1]));
    const [et, ex] = cv(Math.round(dep * S), gh);
    R(ex, SC.conc, 0, 0, et.width, gh); R(ex, SC.concHi, 0, 0, et.width, 2); R(ex, SC.concDk, 0, gh - 5, et.width, 5);
    tint(et, LIT_L); wallLeft(x, et, Math.round(p[0]), Math.round(p[1]));
    // top face: parapets, two ballasted tracks with rails and sleepers
    const img = x.getImageData(0, 0, W, Hh);
    const slab = rgb('#a8a498'), parap = rgb('#d8d4c6'), ball = [rgb('#8a8a82'), rgb('#7a7a72'), rgb('#96968c')], sleep = rgb('#5a5650'), rail = rgb('#d6d2c4');
    topFace(img, OX, OY, -dep, 0, 0, len, y1, (dx, dz) => {
      if (dx > -0.4 || dx < -dep + 0.4) return parap;
      for (const r of [-1.3, -2.7, -3.5, -4.9]) if (Math.abs(dx - r) < 0.07) return rail;
      if ((dx > -3.0 && dx < -1.0) || (dx > -5.2 && dx < -3.2)) return (((dz % 0.6) + 0.6) % 0.6) < 0.14 ? sleep : ball[Math.floor(hash(Math.floor(dx * 9), Math.floor(dz * 9), 4) * 3)];
      return slab;
    });
    x.putImageData(img, 0, 0);
    // parapet walls above the deck edge (near one shaded, drawn over the track)
    const ph = Math.round(0.55 * HM), [pt, pxx] = cv(gw, ph);
    R(pxx, SC.concHi, 0, 0, gw, ph); R(pxx, SC.concDk, 0, ph - 2, gw, 2); R(pxx, '#bdb9ac', 0, 0, gw, 1);
    tint(pt, SHADE_R); p = P(0, 0, y1); wallRight(x, pt, Math.round(p[0]), Math.round(p[1]));
    // catenary mast and the contact wire
    const a = P(-0.9, 6, y1), b = P(-0.9, 6, y1 + mast), arm = P(-2.4, 6, y1 + mast);
    R(x, SC.steel, a[0] - 1, b[1], 2, a[1] - b[1]); R(x, SC.steelHi, a[0] - 1, b[1], 1, a[1] - b[1]);
    for (let k = 0; k <= 8; k++) R(x, SC.steel, b[0] + (arm[0] - b[0]) * k / 8, b[1] + (arm[1] - b[1]) * k / 8, 2, 1);
    const w0 = P(-2.4, 0, y1 + mast - 0.4), w1 = P(-2.4, len, y1 + mast - 0.4), nn = Math.ceil(w1[0] - w0[0]);
    for (let k = 0; k <= nn; k++) { pxl(x, '#3a3f3c', w0[0] + k, w0[1] + (w1[1] - w0[1]) * k / nn); }
    return { canvas: outlined(c, PI.ink), ox: -OX - 1, oy: -OY - 1 };
  });
}

// ------------------------------------------------------------------------------------------------------------------
// A three-car train. Anchored at the near-edge ground point of its -z end; draws at the deck's height (the caller lifts it).
export const TRAIN = { cars: 3, carLen: 11.2, gap: 0.4, w: 2.9, h: 3.5 };
TRAIN.len = TRAIN.cars * TRAIN.carLen + (TRAIN.cars - 1) * TRAIN.gap;

export function bakeTrain() {
  return once('train', () => {
    const { cars, carLen, gap, w, h, len } = TRAIN, m = 5;
    const OX = Math.ceil(w * S) + m, OY = Math.ceil((w + len) * S / 2 + (h + 1.6) * HM) + m;
    const W = OX + Math.ceil(len * S) + m, Hh = OY + m + 2;
    const [c, x] = cv(W, Hh);
    const P = (dx, dz, y) => [OX + (dx + dz) * S, OY + (dx - dz) * S / 2 - y * HM];
    // +x side: bodies with a livery stripe, window band and doors
    const hp = Math.round(h * HM), tw = Math.round(len * S);
    const [st, sx] = cv(tw, hp);
    for (let k = 0; k < cars; k++) {
      const x0 = Math.round(k * (carLen + gap) * S), cw = Math.round(carLen * S);
      R(sx, '#e6e4da', x0, 0, cw, hp); R(sx, '#f4f2e8', x0, 0, cw, 2);
      R(sx, '#8a8e8c', x0, hp - 6, cw, 6); R(sx, '#5a5e5c', x0, hp - 2, cw, 2);         // skirt
      R(sx, SC.teal, x0, hp - 13, cw, 4); R(sx, SC.red, x0, hp - 9, cw, 2);              // livery stripes
      for (let wi = 0; wi < 7; wi++) {
        const wx = x0 + 6 + wi * 19;
        if (wi === 1 || wi === 5) {                                                         // doors
          R(sx, '#9aa09c', wx - 1, 5, 17, hp - 20); R(sx, SC.glassDk, wx + 1, 8, 6, hp - 26); R(sx, SC.glassDk, wx + 8, 8, 6, hp - 26); R(sx, SC.yellow, wx - 1, 5, 17, 1);
        } else {
          R(sx, SC.glassDk, wx, 8, 15, 17);
          const lit = hash(k * 9 + wi, 3) > 0.45;
          if (lit) { R(sx, '#d8b868', wx + 1, 9, 13, 8); R(sx, '#7a5a30', wx + 3 + ((k + wi) % 4) * 2, 12, 2, 5); }
          R(sx, '#7fb0ac', wx, 8, 15, 1);
        }
      }
      R(sx, '#6a6e6c', x0, 0, 1, hp); R(sx, '#6a6e6c', x0 + cw - 1, 0, 1, hp);
    }
    tint(st, SHADE_R);
    let p = P(0, 0, 0); wallRight(x, st, Math.round(p[0]), Math.round(p[1]));
    // -z end: the cab (windscreen, lamps, a bumper stripe)
    const ew = Math.round(w * S), [et, ex] = cv(ew, hp);
    R(ex, '#e6e4da', 0, 0, ew, hp); R(ex, '#f4f2e8', 0, 0, ew, 2); R(ex, '#8a8e8c', 0, hp - 6, ew, 6);
    R(ex, SC.glassDk, 4, 7, ew - 8, 18); R(ex, '#7fb0ac', 4, 7, ew - 8, 2); R(ex, '#d8b868', 6, 11, 4, 3);
    R(ex, SC.teal, 0, hp - 13, ew, 4); R(ex, SC.red, 0, hp - 9, ew, 2);
    R(ex, SC.yellow, 4, hp - 5, 5, 3); R(ex, SC.yellow, ew - 9, hp - 5, 5, 3);
    tint(et, LIT_L); wallLeft(x, et, Math.round(p[0]), Math.round(p[1]));
    // roof: grey with AC boxes, a pantograph on the middle car
    const img = x.getImageData(0, 0, W, Hh), roof = rgb('#b4b2aa'), vent = rgb('#8d8b84'), rim = rgb('#cfcdc4');
    topFace(img, OX, OY, -w, 0, 0, len, h, (dx, dz) => {
      if (dx > -0.2 || dx < -w + 0.2) return rim;
      const cz = dz % (carLen + gap);
      if (cz > 2.0 && cz < 3.6 && dx > -2.1 && dx < -0.8) return vent;
      if (cz > 7.4 && cz < 9.0 && dx > -2.1 && dx < -0.8) return vent;
      return roof;
    });
    x.putImageData(img, 0, 0);
    const pa = P(-w / 2, carLen * 1.5 + gap, h);                                      // pantograph
    R(x, SC.steel, pa[0] - 4, pa[1] - 9, 8, 1); R(x, SC.steel, pa[0] - 3, pa[1] - 9, 1, 9); R(x, SC.steel, pa[0] + 3, pa[1] - 9, 1, 9);
    return { canvas: outlined(c, PI.ink), ox: -OX - 1, oy: -OY - 1, len: len };
  });
}

// ------------------------------------------------------------------------------------------------------------------
// BRT bus shelter: a roof on four posts, a bench, a route board. side 'far' = the open side faces the road (+x); 'near' = its back faces us.
export function bakeHalte(side = 'far') {
  return once('halte' + side, () => {
    const dep = 1.9, len = 5.2, m = 4;
    const OX = Math.ceil(dep * S) + m + 6, OY = Math.ceil((dep + len) * S / 2 + 3.2 * HM) + m;
    const W = OX + Math.ceil(len * S) + m + 4, Hh = OY + m + 2;
    const [c, x] = cv(W, Hh);
    const P = (dx, dz, y) => [OX + (dx + dz) * S, OY + (dx - dz) * S / 2 - y * HM];
    const put = (spr, dx, dz, y = 0) => { const p = P(dx, dz, y); x.drawImage(spr.canvas, Math.round(p[0] + spr.ox), Math.round(p[1] + spr.oy)); };
    const steel = { top: [160, 190, 180], left: '#4a9a8a', right: '#2f6f64', leftHi: '#6cb6a6', rightHi: '#4a9a8a' };
    const glass = { top: [168, 206, 200], left: '#8fc0b8', right: '#5f948e', leftHi: '#b4dcd2', rightHi: '#8fc0b8' };
    const bench = { top: [150, 150, 142], left: '#8d9288', right: '#666b62', leftHi: '#aeb2a8', rightHi: '#8d9288' };
    const back = boxProp(0.08, len - 0.3, 1.9, glass, 'hbackg');
    const bk = side === 'far' ? -dep + 0.1 : -0.05;
    if (side === 'far') put(back, bk + 0.08, 0.15);                               // glass back panel on the building side
    const post = boxProp(0.14, 0.14, 2.35, steel, 'hpost');
    for (const dz of [0.1, len - 0.3]) for (const dx of [-dep + 0.3, -0.2]) if (side === 'far' || dx < -1) put(post, dx + 0.14, dz);
    if (side === 'far') { const bn = boxProp(0.5, len - 1.4, 0.45, bench, 'hbench'); put(bn, -dep + 0.8, 0.7); }
    // the roof slab with a teal fascia and a route board standing at one end
    const roof = boxProp(dep + 0.3, len + 0.3, 0.16, { top: [60, 128, 112], left: '#2f8f7e', right: '#1f5f55', leftHi: '#4ab09c', rightHi: '#2f8f7e' }, 'hroof');
    put(roof, 0.15, -0.15, 2.35);
    if (side === 'near') {                                                          // the back of the shelter is a lit ad panel facing the viewer
      const ad = boxProp(0.1, len - 0.5, 1.7, { top: [244, 236, 214], left: '#f4f0e2', right: '#e9c36c', leftHi: '#ffffff', rightHi: '#f2d58a' }, 'hadnear');
      put(ad, -0.05, 0.25, 0.25);
    }
    const bs = boxProp(0.12, 0.12, 2.9, steel, 'hsignpost'); put(bs, 0.1 - (side === 'far' ? 0 : 0.2), len + 0.4);
    const bw = 30, bh = 20, [bt, bx] = cv(bw, bh);
    R(bx, '#f4f0e2', 0, 0, bw, bh); R(bx, SC.teal, 1, 1, bw - 2, 8); drawText(bx, 'BRT', 5, 2, { color: PI.white }); drawText(bx, 'HALTE', 3, 11, { color: SC.ink });
    const sp = P(0.1, len + 0.4, 2.9);
    wallLeft(x, bt, Math.round(sp[0]) + 4, Math.round(sp[1]) + bh - 2);
    return { canvas: outlined(c, PI.ink), ox: -OX - 1, oy: -OY - 1 };
  });
}

// ------------------------------------------------------------------------------------------------------------------
// The detour: a tower crane (the jib reaches over the road) and a bay of site hoarding.
export function bakeCrane() {
  return once('crane', () => {
    const mastH = 24, m = 6, jibL = 15, cjL = 7.5;
    const OX = Math.ceil((cjL + 2) * S) + m, OY = Math.ceil((jibL + cjL + 2) * S / 2 + (mastH + 3.2) * HM) + m;
    const W = OX + Math.ceil((jibL + 2) * S) + m, Hh = OY + m + 2;
    const [c, x] = cv(W, Hh);
    const P = (dx, dz, y) => [OX + (dx + dz) * S, OY + (dx - dz) * S / 2 - y * HM];
    const YEL = SC.yellow, DK = '#3b3a34';
    // lattice mast: two faces with chords and zig-zag bracing
    const mw = Math.round(1.4 * S), mh = Math.round(mastH * HM);
    const lat = (shade) => {
      const [t, tx] = cv(mw, mh);
      R(tx, YEL, 0, 0, 2, mh); R(tx, YEL, mw - 2, 0, 2, mh);
      for (let yy = 0; yy < mh; yy += 12) { R(tx, YEL, 0, yy, mw, 1); for (let k = 0; k < 12; k++) { const u = ((yy / 12) & 1) ? k : 11 - k; R(tx, YEL, 2 + Math.round(u * (mw - 5) / 11), yy + k, 1, 1); } }
      R(tx, DK, 0, 0, 1, mh);
      tint(t, shade); return t;
    };
    let p = P(0, 0, 0);
    wallRight(x, lat(SHADE_R), Math.round(p[0]), Math.round(p[1]));
    wallLeft(x, lat(LIT_L), Math.round(p[0]), Math.round(p[1]));
    const cap = boxProp(1.8, 1.8, 0.4, { top: [200, 196, 180], left: '#8d8a7c', right: '#6c6a5e', leftHi: '#aaa798', rightHi: '#8d8a7c' }, 'cranefoot');
    p = P(0.2, -0.2, 0); x.drawImage(cap.canvas, Math.round(p[0] + cap.ox), Math.round(p[1] + cap.oy));
    const cab = boxProp(1.7, 1.9, 1.5, { top: [236, 200, 70], left: YEL, right: '#b88f1f', leftHi: '#fbe27a', rightHi: '#d9ad2a' }, 'cranecab');
    p = P(0.15, -0.25, mastH); x.drawImage(cab.canvas, Math.round(p[0] + cab.ox), Math.round(p[1] + cab.oy));
    const jib = boxProp(jibL + cjL, 0.5, 0.7, { top: [236, 200, 70], left: YEL, right: '#b88f1f', leftHi: '#fbe27a', rightHi: '#d9ad2a' }, 'cranejib');
    p = P(jibL, 0.4, mastH + 1.5); x.drawImage(jib.canvas, Math.round(p[0] + jib.ox), Math.round(p[1] + jib.oy));
    const cw = boxProp(1.4, 1.2, 1.3, { top: [150, 148, 138], left: '#8d8a7c', right: '#5f5d52', leftHi: '#aaa798', rightHi: '#8d8a7c' }, 'cranecw');
    p = P(-cjL + 1.4, 0.2, mastH + 0.2); x.drawImage(cw.canvas, Math.round(p[0] + cw.ox), Math.round(p[1] + cw.oy));
    // a stay from the apex to the jib, the hook line and a load of rebar
    const a = P(0.2, 0.6, mastH + 3.2), tipJ = P(jibL - 1, 0.6, mastH + 1.9), tipC = P(-cjL + 1, 0.6, mastH + 1.9);
    R(x, YEL, a[0] - 1, a[1], 2, P(0.2, 0.6, mastH + 1.5)[1] - a[1]);
    for (const q of [tipJ, tipC]) { const n = Math.ceil(Math.abs(q[0] - a[0])); for (let k = 0; k <= n; k++) pxl(x, '#3b3a34', a[0] + (q[0] - a[0]) * k / n, a[1] + (q[1] - a[1]) * k / n); }
    const hk = P(jibL - 4.5, 0.4, mastH + 1.5), hy = P(jibL - 4.5, 0.4, mastH - 7);
    R(x, '#3b3a34', hk[0], hk[1], 1, hy[1] - hk[1]);
    R(x, '#d63a2f', hy[0] - 4, hy[1], 9, 4); R(x, '#8a8a82', hy[0] - 6, hy[1] + 4, 13, 4);
    const lamp = P(0.9, 0.9, mastH + 3.3); R(x, SC.red, lamp[0], lamp[1] - 2, 2, 2);
    return { canvas: outlined(c, PI.ink), ox: -OX - 1, oy: -OY - 1 };
  });
}

// site hoarding: one 3 m bay, face toward the road (+x), anchored at its near-bottom corner
export function bakeHoardingBay() {
  return once('hoarding', () => {
    const len = 3, h = 1.9, m = 2;
    const OX = Math.ceil(0.15 * S) + m, OY = Math.ceil((len + 0.15) * S / 2 + h * HM) + m;
    const [c, x] = cv(OX + Math.ceil(len * S) + m, OY + m + 2);
    const tw = Math.round(len * S), th = Math.round(h * HM), [t, tx] = cv(tw, th);
    R(tx, '#2f6a58', 0, 0, tw, th); R(tx, '#3d7f69', 0, 0, tw, 2); R(tx, '#244f42', 0, th - 4, tw, 4);
    for (let xx = 0; xx < tw; xx += 6) R(tx, '#285a4a', xx, 3, 1, th - 7);                       // corrugation
    for (let xx = 0; xx < tw; xx += 8) R(tx, ((xx >> 3) & 1) ? SC.yellow : SC.ink, xx, 0, 8, 3);  // hazard stripe along the top
    R(tx, SC.white, 6, 11, 20, 10); R(tx, SC.orange, 7, 12, 18, 3); drawText(tx, 'AWAS', 9, 16, { color: SC.ink });
    tint(t, SHADE_R); const p = [OX, OY]; wallRight(x, t, p[0], p[1]);
    return { canvas: outlined(c, PI.ink), ox: -OX - 1, oy: -OY - 1 };
  });
}
