// Glodok art, all drawn in code at the world's pixel density (see the notes in buildings.js / art.js):
//   rukoSpec       - Chinese-Indonesian shophouse: deep covered five-foot-way (recessed shop fronts behind red lacquer
//                    columns), a gilt-on-red signboard, jade-shuttered upper floors, a dark tiled roof
//   bakeTemple*    - the district landmark: a three-bay temple gate with jade-tile roofs and the hall behind it
//   lanternFrame / drawLanternLine / lionFrame / drumSprite / umbrellaPerson / arcadeBay - the living bits
// Everything is nearest-neighbour pixel art; nothing here fades content in.
import { S, HM } from './cfg.js';
import { cv, R, pxl, outlined, wallLeft, wallRight, topFace, quad, tri, hash } from './gfx.js';
import { PI, hexToRgb } from './palette.js';
import { drawText, measureText } from '../ui/font.js';
import { boxProp, personFrame } from './art.js';
import { facadeTex, tint, SHADE_R, LIT_L, bakeBuilding } from './buildings.js';

// Glodok's own colours (all of them sit in the warm lantern-red / jade / lacquer family)
export const GC = {
  lac: '#8a2a22', lacHi: '#b83a2e', lacDk: '#5b2a2a', gold: '#d9a441', goldHi: '#f2c96a', goldDk: '#a87a2c',
  jade: '#3e9a78', jadeDk: '#2a6f58', jadeHi: '#6cc6a0', shut: '#4f7d4b', shutDk: '#335a37', shutHi: '#6c9a5c',
  dark: '#2f1c14', paper: '#d63a2f', paperHi: '#ee5a48', paperDk: '#a82a22',
};
const rgbOf = hexToRgb;
const memo = new Map();
const once = (k, f) => { let v = memo.get(k); if (!v) { v = f(); memo.set(k, v); } return v; };
const mulHex = (hex, f) => { const [r, g, b] = rgbOf(hex); return `rgb(${(r * f) | 0},${(g * f) | 0},${(b * f) | 0})`; };

// ------------------------------------------------------------------------------------------------------------------
// Shophouse
const AD = 1.9;                                    // depth of the five-foot-way (m)
const GF = 3.4;                                    // ground floor height (m)

function shopBack(len, seed, kind) {
  // the recessed shop fronts seen from the street, one per ~4 m bay. kind: 0 herbal drawers, 1 gold counter, 2 tea tables, 3 goods
  const W = Math.round(len * S), H = Math.round(GF * HM);
  const [c, x] = cv(W, H);
  R(x, GC.dark, 0, 0, W, H);
  const nb = Math.max(1, Math.round(len / 4.3)), bw = W / nb;
  for (let i = 0; i < nb; i++) {
    const x0 = Math.round(i * bw) + 3, w = Math.round(bw) - 6, k = (kind + i) % 4;
    R(x, '#4a2a22', x0, 6, w, H - 10);                                     // lit interior
    R(x, '#6b3a2e', x0, 6, w, 3);
    if (k === 0) {                                                         // herbal shop: a wall of little drawers
      for (let yy = 12; yy < H - 18; yy += 5) for (let xx = x0 + 2; xx < x0 + w - 3; xx += 5) {
        R(x, '#8a5e3f', xx, yy, 4, 4); pxl(x, GC.gold, xx + 1, yy + 1); R(x, '#4d3023', xx, yy + 4, 4, 1);
      }
      R(x, GC.lac, x0, H - 15, w, 11); R(x, GC.gold, x0, H - 15, w, 1);
    } else if (k === 1) {                                                  // gold shop: glass counter, glitter
      R(x, '#a9d6cf', x0 + 2, H - 22, w - 4, 14); R(x, '#3d6a66', x0 + 2, H - 22, w - 4, 2);
      for (let xx = x0 + 4; xx < x0 + w - 5; xx += 5) { R(x, GC.goldHi, xx, H - 19, 3, 2); R(x, GC.gold, xx, H - 17, 3, 3); }
      R(x, GC.lac, x0, H - 8, w, 4); R(x, GC.gold, x0, H - 8, w, 1);
      R(x, GC.gold, x0 + 4, 12, w - 8, 4); R(x, GC.lac, x0 + 5, 13, w - 10, 2);
    } else if (k === 2) {                                                  // tea tables with a hanging lamp
      R(x, '#8a5e3f', x0 + 3, H - 18, 11, 3); R(x, '#4d3023', x0 + 5, H - 15, 2, 11); R(x, '#4d3023', x0 + 11, H - 15, 2, 11);
      R(x, GC.paper, x0 + w - 12, 10, 7, 8); R(x, GC.gold, x0 + w - 12, 10, 7, 1); R(x, GC.gold, x0 + w - 12, 17, 7, 1);
      R(x, PI.white, x0 + 5, H - 21, 5, 3); R(x, PI.orange, x0 + 11, H - 21, 3, 3);
    } else {                                                               // goods: sacks and jars
      for (let j = 0; j < 3; j++) { R(x, '#c9a56d', x0 + 3 + j * 11, H - 18, 9, 12); R(x, '#a98660', x0 + 3 + j * 11, H - 18, 9, 2); R(x, GC.lacHi, x0 + 6 + j * 11, H - 12, 3, 2); }
    }
    R(x, '#2f1c14', x0, H - 5, w, 5);
  }
  R(x, '#1f120d', 0, 0, W, 5);                                             // the dark soffit above the openings
  return c;
}

function shopUpper(len, h, o) {
  // the upper floors, painted wall plane at the street line, from GF upwards
  const W = Math.round(len * S), H = Math.round((h - GF) * HM);
  const [c, x] = cv(W, H);
  const seed = o.seed;
  R(x, o.wall, 0, 0, W, H);
  for (let i = 0; i < W * H * 0.012; i++) pxl(x, hash(seed, i) > 0.5 ? PI.wallSh : PI.wallHi, hash(seed, i, 1) * W, hash(seed, i, 2) * H);
  // the beam over the five-foot-way: dark lacquer with a gilt line, then the shop signboard
  R(x, GC.lacDk, 0, H - 9, W, 9); R(x, GC.gold, 0, H - 9, W, 1); R(x, GC.goldDk, 0, H - 1, W, 1);
  const bw = Math.min(W - 16, o.text.length * 6 + 14), bx = (W >> 1) - (bw >> 1) + (hash(seed, 4) > 0.5 ? 6 : -6);
  R(x, GC.dark, bx - 1, H - 15, bw + 2, 13); R(x, GC.lac, bx, H - 14, bw, 11); R(x, GC.gold, bx + 1, H - 13, bw - 2, 1); R(x, GC.gold, bx + 1, H - 4, bw - 2, 1);
  drawText(x, o.text, bx + ((bw - measureText(o.text)) >> 1), H - 11, { color: GC.goldHi });
  const floors = o.floors, fhU = Math.round(((h - GF - 0.5) / Math.max(1, floors - 1)) * HM);
  const n = Math.max(1, Math.round(W / 31)), bwd = W / n;
  for (let f = 1; f < floors; f++) {
    const fy = H - 9 - (f - 1) * fhU;                                      // floor line (bottom of this storey's wall)
    R(x, o.trim, 0, fy - fhU - 1, W, 2); R(x, PI.wallSh, 0, fy - fhU + 1, W, 1);
    for (let i = 0; i < n; i++) {
      const cx = Math.round((i + 0.5) * bwd), wh = Math.min(fhU - 18, 18), wy = fy - fhU + 8;
      // jade louvred shutters, dark glass, a red lacquer balcony rail below
      R(x, GC.dark, cx - 8, wy - 1, 16, wh + 2);
      R(x, '#3d6a66', cx - 7, wy, 14, wh);
      R(x, '#a9d6cf', cx - 6, wy + 1, 3, 4);
      R(x, GC.shut, cx - 8, wy, 5, wh); R(x, GC.shut, cx + 4, wy, 5, wh);
      for (let yy = wy + 1; yy < wy + wh; yy += 2) { R(x, GC.shutDk, cx - 8, yy, 5, 1); R(x, GC.shutDk, cx + 4, yy, 5, 1); }
      R(x, GC.shutHi, cx - 8, wy, 1, wh);
      R(x, o.trim, cx - 9, wy - 2, 18, 2); R(x, GC.lac, cx - 9, wy + wh, 18, 2);
      const ry = wy + wh + 2;
      R(x, GC.lacHi, cx - 9, ry, 18, 1);
      for (let bx2 = cx - 9; bx2 < cx + 9; bx2 += 3) R(x, GC.lac, bx2, ry + 1, 1, 3);
      R(x, GC.lacHi, cx - 9, ry + 4, 18, 1);
      if (hash(seed, i, f) > 0.55) { R(x, GC.paper, cx + 5, ry + 1, 4, 5); R(x, GC.gold, cx + 5, ry + 1, 4, 1); pxl(x, GC.gold, cx + 6, ry + 6); }   // a lantern on the rail
    }
  }
  // cornice with a gilt line and a small gable ornament
  R(x, o.trim, 0, 0, W, 4); R(x, GC.gold, 0, 4, W, 1); R(x, PI.wallDk, 0, 5, W, 1);
  const gx = (W >> 1) - 9;
  R(x, GC.lac, gx, 6, 18, 7); R(x, GC.gold, gx, 6, 18, 1); R(x, GC.lacDk, gx + 7, 8, 4, 4);
  return c;
}

// spec for bakeBuilding: len along the street, dep, h, floors, wall/trim colours, shop text, seed, dark tile roof
export function rukoSpec({ len, dep = 7, h, floors, wall, trim, seed, text, kind = 0 }) {
  return {
    len, dep, h, floors, wall, trim, shop: true, seed, rise: 1.9,
    roofCols: ['#6b3f33', '#432820', '#8a5846'],
    drawWalls({ x, P, OX, OY, fo }) {
      const back = shopBack(len, seed, kind);
      tint(back, [214, 196, 205]);
      wallRight(x, back, Math.round(OX - AD * S), Math.round(OY - AD * S / 2));
      const texL = facadeTex(dep, h, { ...fo, side: true, shop: false, seed: seed + 17, sign: null });
      tint(texL, LIT_L);
      wallLeft(x, texL, OX, OY);
      // red lacquer columns on the street line
      const cols = { top: [248, 213, 130], left: GC.lacHi, right: GC.lac, leftHi: '#d8584a', rightHi: '#a43a30' };
      const col = boxProp(0.5, 0.5, GF - 0.05, cols, 'rukocol');
      const nb = Math.max(1, Math.round(len / 4.3));
      for (let k = 0; k <= nb; k++) {
        const zc = Math.min(len - 0.5, Math.max(0, k * len / nb - 0.25));
        const p = P(0, zc, 0);
        x.drawImage(col.canvas, Math.round(p[0] + col.ox), Math.round(p[1] + col.oy));
      }
      const up = shopUpper(len, h, { wall, trim, seed, text, floors });
      tint(up, SHADE_R);
      wallRight(x, up, OX, OY - Math.round(GF * HM));
    },
  };
}

// ------------------------------------------------------------------------------------------------------------------
// Temple gate (three bays) and the hall behind it. Original drawing, inspired by the vihara gates of Petak Sembilan.
export function templeGateSpec() {
  const len = 14, dep = 2.8, h = 4.3;
  return {
    len, dep, h, floors: 1, wall: GC.lac, trim: GC.gold, seed: 91, shop: false, rise: 1.2, padT: 90,
    roofCols: [GC.jade, GC.jadeDk, GC.jadeHi],
    drawWalls({ x, P, OX, OY }) {
      const cols = { top: [248, 213, 130], left: GC.lacHi, right: GC.lac, leftHi: '#d8584a', rightHi: '#a43a30' };
      const pil = boxProp(0.7, 0.7, h - 1.1, cols, 'gatepil');
      const zs = [0, 4.2, 9.1, 13.3];
      // lintel beams between the pillars, drawn as a wall plane at the street line from y = h - 1.1 up
      const W = Math.round(len * S), Hh = Math.round(1.1 * HM);
      const [t, tx] = cv(W, Hh);
      R(tx, GC.lacDk, 0, 0, W, Hh); R(tx, GC.gold, 0, 0, W, 2); R(tx, GC.goldDk, 0, Hh - 2, W, 2);
      for (let k = 6; k < W - 6; k += 9) { R(tx, GC.lacHi, k, 4, 5, Hh - 9); R(tx, GC.gold, k + 1, 5, 3, 1); }
      // the plaque over the centre bay
      const pw = 44, px = (W >> 1) - (pw >> 1);
      R(tx, GC.dark, px - 1, 1, pw + 2, Hh - 2); R(tx, GC.lac, px, 2, pw, Hh - 4); R(tx, GC.goldHi, px + 1, 3, pw - 2, 1); R(tx, GC.goldHi, px + 1, Hh - 4, pw - 2, 1);
      drawText(tx, 'VIHARA', px + ((pw - measureText('VIHARA')) >> 1), (Hh >> 1) - 3, { color: GC.goldHi });
      tint(t, SHADE_R);
      // far side of the pillars first (they stand in two rows: street line and 1.6 m behind)
      for (const z of zs) { const p = P(-1.6, z, 0); x.drawImage(pil.canvas, Math.round(p[0] + pil.ox), Math.round(p[1] + pil.oy)); }
      wallRight(x, t, OX - Math.round(1.6 * S) + 0, OY - Math.round(1.6 * S / 2) - Math.round((h - 1.1) * HM));
      for (const z of zs) { const p = P(0, z, 0); x.drawImage(pil.canvas, Math.round(p[0] + pil.ox), Math.round(p[1] + pil.oy)); }
      wallRight(x, t, OX, OY - Math.round((h - 1.1) * HM));
    },
    after(x, P) {
      // a higher central roof block and curled ridge ends: the gate reads as a tiered temple gate, not a shed
      const cen = bakeBuilding({
        len: 5.6, dep: 2.4, h: 1.5, floors: 1, wall: GC.lac, trim: GC.gold, seed: 93, rise: 1.3, bay: 60, roofCols: [GC.jade, GC.jadeDk, GC.jadeHi],
        drawWalls({ x: cx, P: cp, OX: ox, OY: oy, len: l, h: hh }) {
          const W = Math.round(l * S), Hh = Math.round(hh * HM);
          const [t, tx] = cv(W, Hh);
          R(tx, GC.lac, 0, 0, W, Hh); R(tx, GC.gold, 0, 0, W, 2);
          for (let k = 4; k < W - 4; k += 8) { R(tx, GC.goldDk, k, 4, 4, Hh - 6); R(tx, GC.lacDk, k + 1, 5, 2, Hh - 8); }
          tint(t, SHADE_R); wallRight(cx, t, ox, oy);
          const [t2, t2x] = cv(Math.round(2.4 * S), Hh);
          R(t2x, GC.lacHi, 0, 0, t2.width, Hh); R(t2x, GC.gold, 0, 0, t2.width, 2); tint(t2, LIT_L); wallLeft(cx, t2, ox, oy);
        },
      });
      const cp = P(-1.2, 4.2, 4.3 + 0.35);
      x.drawImage(cen.canvas, Math.round(cp[0] + cen.ox), Math.round(cp[1] + cen.oy));
      // ridge-end horns (gilt, curling up) on the main roof
      for (const [dz, hh] of [[0.6, 4.3 + 1.2], [13.4, 4.3 + 1.2]]) {
        const p = P(-1.4, dz, hh);
        const bx = Math.round(p[0]), by = Math.round(p[1]);
        R(x, GC.gold, bx - 1, by - 2, 3, 3); R(x, GC.goldHi, bx, by - 4, 2, 3); R(x, GC.goldHi, bx + 1, by - 6, 1, 3);
      }
    },
  };
}

function hallWall(len, h, side) {
  const W = Math.round(len * S), H = Math.round(h * HM);
  const [c, x] = cv(W, H);
  R(x, GC.lac, 0, 0, W, H);
  for (let i = 0; i < W * H * 0.01; i++) pxl(x, hash(7, i) > 0.5 ? GC.lacDk : GC.lacHi, hash(7, i, 1) * W, hash(7, i, 2) * H);
  R(x, GC.gold, 0, 0, W, 3); R(x, GC.goldDk, 0, 3, W, 1);
  R(x, GC.lacDk, 0, H - 9, W, 9);
  if (!side) {
    const n = Math.max(1, Math.round(W / 36));
    for (let i = 0; i < n; i++) {
      const cx = Math.round((i + 0.5) * W / n);
      R(x, GC.gold, cx - 10, H - 52, 20, 44); R(x, GC.dark, cx - 9, H - 51, 18, 42);        // tall lattice door
      for (let yy = H - 49; yy < H - 11; yy += 4) R(x, GC.lac, cx - 9, yy, 18, 1);
      for (let xx = cx - 8; xx < cx + 8; xx += 4) R(x, GC.lac, xx, H - 51, 1, 42);
      R(x, GC.gold, cx - 1, H - 51, 2, 42);
      R(x, GC.paper, cx - 18, 14, 6, 8); R(x, GC.gold, cx - 18, 14, 6, 1);                    // lanterns by the door
      R(x, GC.paper, cx + 12, 14, 6, 8); R(x, GC.gold, cx + 12, 14, 6, 1);
    }
  } else { R(x, GC.gold, (W >> 1) - 7, (H >> 1) - 8, 14, 16); R(x, GC.lacDk, (W >> 1) - 5, (H >> 1) - 6, 10, 12); }
  return c;
}
export function templeHallSpec() {
  const len = 14, dep = 7, h = 5.4;
  return {
    len, dep, h, floors: 2, wall: GC.lac, trim: GC.gold, seed: 95, rise: 2.6, padT: 40, roofCols: [GC.jade, GC.jadeDk, GC.jadeHi],
    drawWalls({ x, P, OX, OY }) {
      const r = hallWall(len, h, false), l = hallWall(dep, h, true);
      tint(r, SHADE_R); tint(l, LIT_L);
      wallRight(x, r, OX, OY); wallLeft(x, l, OX, OY);
    },
  };
}

// ------------------------------------------------------------------------------------------------------------------
// Paper lanterns: 7 x 11, frames 0..2 swing the tassel; `tone` 0 red, 1 gold-banded red
export function lanternFrame(f, tone = 0) {
  return once('lan' + f + tone, () => {
    const [c, x] = cv(9, 13);
    R(x, GC.dark, 4, 0, 1, 2);                                             // cord
    R(x, GC.gold, 2, 2, 5, 1);
    R(x, GC.paperDk, 1, 3, 7, 6); R(x, GC.paper, 1, 3, 5, 6); R(x, GC.paperHi, 2, 4, 2, 3);
    R(x, GC.paperDk, 1, 5, 7, 1); R(x, GC.paperDk, 1, 7, 7, 1);           // ribs
    if (tone) { R(x, GC.gold, 1, 6, 7, 1); }
    R(x, GC.gold, 2, 9, 5, 1);
    const sw = [0, 1, -1][f % 3];
    R(x, GC.goldHi, 4 + sw, 10, 1, 3); pxl(x, GC.gold, 3 + sw, 12); pxl(x, GC.gold, 5 + sw, 12);
    return { canvas: outlined(c, PI.ink), ox: -6, oy: -1 };
  });
}

// A line of lanterns strung across the street. a / b = screen points (already projected) of the two anchors.
// lanterns are returned as {x, y, f, tone} (screen px) so the view can sort / cull them; rope points are drawn as one pixel run.
export function lanternLinePoints(ax, ay, bx, by, sag, t, seed, n) {
  const pts = [], rope = [];
  const steps = Math.max(8, Math.round(Math.abs(bx - ax) / 2));
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    rope.push([ax + (bx - ax) * u, ay + (by - ay) * u + Math.sin(u * Math.PI) * sag]);
  }
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const sw = Math.sin(t * 1.9 + seed * 1.7 + i * 1.3) * 1.4;
    pts.push({ x: ax + (bx - ax) * u + sw, y: ay + (by - ay) * u + Math.sin(u * Math.PI) * sag, f: Math.floor(((t * 1.6 + i * 0.37 + seed) % 3 + 3) % 3), tone: (i + seed) & 1, i });
  }
  return { pts, rope };
}

// ------------------------------------------------------------------------------------------------------------------
// Lion dance (barongsai). Faces the lower right (+x). f 0..3 = the step / head-toss cycle. 46 x 36, feet on the last row.
export function lionFrame(dir, f, blink = false) {
  return once(`lion${dir}${f}${blink}`, () => {
    const W = 46, H = 36;
    const [c, x] = cv(W, H);
    const step = [0, 1, 0, -1][f & 3], toss = [0, -2, -3, -1][f & 3];
    const hx = 25, hy = 9 + toss;                                          // head block origin
    // legs: two dancers, dark trousers, white shoes (the front dancer's legs sit under the head)
    const leg = (lx, ly, s) => { R(x, '#3a2a30', lx, ly, 3, 7 + s); R(x, PI.white, lx - 1, ly + 7 + s, 5, 2); };
    leg(30, 25, step); leg(35, 26, -step); leg(10, 24, -step); leg(15, 25, step);
    // body: red cloth tube with gold bands and a scalloped fringe
    R(x, GC.lac, 6, 12, 30, 14); R(x, GC.lacHi, 6, 12, 30, 5);
    for (let xx = 9; xx < 34; xx += 6) { R(x, GC.gold, xx, 13, 2, 12); R(x, GC.goldHi, xx, 13, 2, 1); }
    for (let xx = 6; xx < 36; xx += 3) { R(x, PI.white, xx, 26, 2, 2 + (((xx / 3) | 0) & 1)); }
    R(x, GC.lacDk, 6, 22, 30, 3);
    // spine fins in jade
    for (let xx = 8; xx < 34; xx += 5) R(x, GC.jade, xx, 10, 3, 3);
    // tail, curled up at the back
    R(x, GC.lac, 1, 6 - step, 6, 12); R(x, GC.gold, 1, 6 - step, 6, 2); R(x, GC.jadeHi, 0, 4 - step, 3, 3); R(x, PI.white, 2, 18 - step, 4, 3);
    // head: a big red face with a gold horn, white beard, round eyes and a wide mouth
    R(x, GC.lac, hx, hy, 17, 14); R(x, GC.lacHi, hx, hy, 17, 4);
    R(x, GC.gold, hx + 6, hy - 5, 3, 6); R(x, GC.goldHi, hx + 6, hy - 6, 3, 2);           // horn
    R(x, GC.jade, hx + 1, hy - 2, 4, 3); R(x, GC.jade, hx + 12, hy - 2, 4, 3);              // ears
    const eye = (ex) => { R(x, PI.white, ex, hy + 4, 5, 5); if (!blink) { R(x, PI.ink, ex + 2, hy + 5, 3, 3); pxl(x, PI.white, ex + 4, hy + 5); } else R(x, PI.ink, ex, hy + 6, 5, 1); };
    eye(hx + 2); eye(hx + 10);
    R(x, GC.dark, hx + 1, hy + 10, 15, 3); R(x, PI.white, hx + 2, hy + 10, 2, 1); R(x, PI.white, hx + 6, hy + 10, 2, 1); R(x, PI.white, hx + 11, hy + 10, 2, 1);
    R(x, PI.white, hx + 3, hy + 13, 11, 3 + (f & 1)); R(x, '#e8dcc0', hx + 3, hy + 15, 11, 1);   // the white beard
    R(x, GC.gold, hx, hy + 4, 1, 6); R(x, GC.gold, hx + 16, hy + 4, 1, 6);
    const out = outlined(c, PI.ink);
    if (dir > 0) return { canvas: out, ox: -24, oy: -(H + 1) };
    const [fc, fx2] = cv(out.width, out.height);
    fx2.translate(out.width, 0); fx2.scale(-1, 1); fx2.drawImage(out, 0, 0);
    return { canvas: fc, ox: -(out.width - 24), oy: -(H + 1) };
  });
}

// red lacquer drum on a stand, gold studs; f toggles the stick hit flash
export function drumSprite(f) {
  return once('drum' + f, () => {
    const [c, x] = cv(14, 16);
    R(x, GC.dark, 2, 10, 2, 6); R(x, GC.dark, 10, 10, 2, 6); R(x, GC.dark, 6, 11, 2, 4);
    R(x, GC.lacDk, 1, 2, 12, 9); R(x, GC.lac, 1, 2, 10, 9); R(x, GC.lacHi, 2, 3, 3, 4);
    R(x, GC.goldHi, 1, 2, 12, 1); R(x, GC.gold, 1, 10, 12, 1);
    for (let xx = 2; xx < 12; xx += 3) pxl(x, GC.goldHi, xx, 6);
    if (f & 1) { R(x, PI.white, 5, 0, 4, 2); } else { R(x, PI.wall, 3, 1, 2, 1); }
    return { canvas: outlined(c, PI.ink), ox: -8, oy: -17 };
  });
}

// person under a parasol (red / jade / gold), composed from the normal person sprite
const PARASOL = ['#d63a2f', '#3e9a78', '#d9a441', '#8a2a22'];
export function umbrellaPerson(opts, pc = 0) {
  const key = `umb${JSON.stringify(opts)}${pc}`;
  return once(key, () => {
    const base = personFrame(opts);
    const bw = base.canvas.width, bh = base.canvas.height;
    const [c, x] = cv(Math.max(bw, 21), bh + 9);
    const ox = (c.width - bw) >> 1;
    x.drawImage(base.canvas, ox, 9);
    const mx = c.width >> 1, col = PARASOL[pc % PARASOL.length];
    R(x, PI.iron, mx, 3, 1, 12);
    R(x, col, mx - 9, 4, 19, 3); R(x, col, mx - 6, 2, 13, 2); R(x, col, mx - 3, 1, 7, 1); R(x, mulHex(col, 0.75), mx - 9, 6, 19, 1);
    for (let k = -8; k < 9; k += 4) R(x, PI.white, mx + k, 4, 1, 2);
    return { canvas: outlined(c, PI.ink), ox: base.ox - ox, oy: base.oy - 9 };
  });
}

// ------------------------------------------------------------------------------------------------------------------
// The covered five-foot-way of the shortcut: red lacquer columns, a jade-tiled eave on the street side and cross beams,
// open in between so the runner and the coins stay readable. Returns {far, near}: the far column and everything near.
const BAY = 3;
export const ARCADE_BAY = BAY;
export function arcadeBay(deck) {
  return once('arc', () => {
    const { x0, x1 } = deck, wdt = x1 - x0, hh = 3.1;
    const cols = { top: [248, 213, 130], left: GC.lacHi, right: GC.lac, leftHi: '#d8584a', rightHi: '#a43a30' };
    const colS = boxProp(0.34, 0.34, hh, cols, 'arccol');
    const mk = (dxList, beams) => {
      const W = Math.ceil((wdt + BAY + 1) * S) + 20, Hc = Math.ceil((wdt + BAY) * S / 2 + (hh + 1.0) * HM) + 12;
      const OXc = Math.ceil(wdt * S) + 8, OYc = Math.ceil((wdt) * S / 2 + (hh + 0.9) * HM) + 6;
      const [c, x] = cv(W, Hc);
      const P = (dx, dz, y) => [OXc + (dx + dz) * S, OYc + (dx - dz) * S / 2 - y * HM];
      for (const dx of dxList) { const p = P(dx, 0, 0); x.drawImage(colS.canvas, Math.round(p[0] + colS.ox), Math.round(p[1] + colS.oy)); }
      if (beams) {
        // longitudinal beam along the street edge (dx = 0) with a jade eave band above it, and a cross beam to the far column
        const lb = boxProp(0.36, BAY, 0.32, { top: [200, 150, 60], left: GC.lac, right: GC.lacDk, leftHi: GC.lacHi, rightHi: GC.lac }, 'arcbeam');
        const p = P(0, 0, hh); x.drawImage(lb.canvas, Math.round(p[0] + lb.ox), Math.round(p[1] + lb.oy));
        const eave = boxProp(0.8, BAY, 0.2, { top: [110, 198, 160], left: GC.jade, right: GC.jadeDk, leftHi: GC.jadeHi, rightHi: GC.jade }, 'arceave');
        const pe = P(0.2, 0, hh + 0.3); x.drawImage(eave.canvas, Math.round(pe[0] + eave.ox), Math.round(pe[1] + eave.oy));
        const cb = boxProp(wdt, 0.3, 0.26, { top: [200, 150, 60], left: GC.lac, right: GC.lacDk, leftHi: GC.lacHi, rightHi: GC.lac }, 'arccross' + wdt);
        const pc = P(0, 0, hh); x.drawImage(cb.canvas, Math.round(pc[0] + cb.ox), Math.round(pc[1] + cb.oy));
      }
      return { canvas: outlined(c, PI.ink), ox: -(OXc + 1), oy: -(OYc + 1) };
    };
    // the near column is a sprite of its own (same canvas + origin as `near`, which now holds only the beams and the eave), so the
    // view can cut away the one post that would stand across the runner without losing the roof above him
    return { far: mk([-wdt + 0.2], false), post: mk([-0.05], false), near: mk([], true), hh };
  });
}
