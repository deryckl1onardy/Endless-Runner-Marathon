// Monas finale art, drawn in code (same conventions as tanahabang.js / sudirman.js):
//   bakeMonument - an ORIGINAL welcome monument for the Bundaran HI roundabout: twin bronze figures raising a bowl on a tall column,
//                  inside a round fountain basin (the jets and the water sparkle are animated at draw time, see view.js)
//   bakeMonas    - the Monas obelisk with its stepped plinth, viewing deck and gold flame, plus pre-scaled hazy copies the view
//                  slides along the skyline while the runner is still far away
// Everything is nearest-neighbour pixel art; nothing here fades content in.
import { S, HM } from './cfg.js';
import { cv, R, pxl, outlined, topFace, hash } from './gfx.js';
import { PI, hexToRgb } from './palette.js';
import { boxProp } from './art.js';

const memo = new Map();
const once = (k, f) => { let v = memo.get(k); if (!v) { v = f(); memo.set(k, v); } return v; };
const rgb = hexToRgb;

const STONE = { top: [226, 220, 202], left: '#e6e0cc', right: '#b4ad98', leftHi: '#f6f2e4', rightHi: '#cdc6b0' };
const BRONZE = ['#6a4526', '#9a6a3c', '#c28b52', '#e3b072'];

// ------------------------------------------------------------------------------------------------------------------
export const MONUMENT = { r: 6.4, jets: [...[0, 1, 2, 3, 4, 5].map((i) => [Math.cos(i * Math.PI / 3) * 4.3, Math.sin(i * Math.PI / 3) * 4.3])], jetY: 1.2 };

function figure(x, cx, base, man, seed) {
  // a 24 x 64 bronze figure facing the viewer: one arm up and out (a wave of welcome), the other raised toward the bowl
  const [c0, c1, c2, c3] = BRONZE, h = 64, top = base - h;
  R(x, c0, cx - 5, base - 22, 4, 22); R(x, c1, cx + 1, base - 22, 4, 22); R(x, c2, cx - 5, base - 22, 1, 22);             // legs
  const robe = man ? 0 : 1;
  R(x, c1, cx - 7, base - 38, 14, robe ? 24 : 18); R(x, c0, cx + 2, base - 38, 5, robe ? 24 : 18); R(x, c3, cx - 7, base - 38, 2, robe ? 24 : 18);   // torso / dress
  R(x, c2, cx - 8, base - 40, 16, 4);                                                                                     // shoulders
  const dir = man ? -1 : 1;                                                                                               // the outer arm waves, the inner arm lifts the bowl
  for (let k = 0; k < 20; k++) { R(x, c2, cx + dir * (8 + k * 0.45), base - 40 - k * 1.6, 3, 3); R(x, c0, cx + dir * (8 + k * 0.45) + (dir > 0 ? 2 : -1), base - 40 - k * 1.6, 1, 3); }
  for (let k = 0; k < 20; k++) { R(x, c2, cx - dir * (7 - k * 0.55), base - 40 - k * 1.7, 3, 3); R(x, c0, cx - dir * (7 - k * 0.55) + (dir < 0 ? 2 : -1), base - 40 - k * 1.7, 1, 3); }
  R(x, c3, cx - 4, top + 9, 9, 10); R(x, c2, cx - 4, top + 9, 4, 10); R(x, c0, cx + 2, top + 12, 3, 7);                      // head
  if (man) R(x, c0, cx - 5, top + 7, 11, 4); else { R(x, c0, cx - 6, top + 7, 13, 5); R(x, c0, cx - 6, top + 12, 3, 9); R(x, c0, cx + 4, top + 12, 3, 9); }   // hair
  void seed;
}

export function bakeMonument() {
  return once('monument', () => {
    const R0 = MONUMENT.r, Rm = R0 + 1.5, m = 6, colH = 16.2;
    const OX = Math.ceil(2 * Rm * S) + m, OY = Math.ceil(2 * Rm * S / 2 + colH * HM) + m;
    const W = OX * 2 - m, Hh = OY + Math.ceil(2 * Rm * S / 2) + m + 2;
    const [c, x] = cv(W, Hh);
    const P = (dx, dz, y) => [OX + (dx + dz) * S, OY + (dx - dz) * S / 2 - y * HM];
    let img = x.getImageData(0, 0, W, Hh);
    const paveA = rgb('#cfc8b4'), paveB = rgb('#bdb6a0'), wall = rgb('#9d9784'), rimTop = rgb('#e6e0cc'), rimJ = rgb('#b4ad98');
    const w0 = rgb('#4e8f93'), w1 = rgb('#6aa8a6'), w2 = rgb('#a6d2cc'), w3 = rgb('#3e7480'), grass = [rgb('#6f9a3a'), rgb('#7da13f'), rgb('#5c8530')];
    // a lawn skirt, then the stone apron, then the rim (stacked 1 px steps so its outer face reads as a wall), then the water
    topFace(img, OX, OY, -R0 - 1.4, R0 + 1.4, -R0 - 1.4, R0 + 1.4, 0, (dx, dz) => { const r = Math.hypot(dx, dz); if (r > R0 + 1.3) return null; return r > R0 + 0.55 ? grass[Math.floor(hash(Math.floor(dx * 3), Math.floor(dz * 3), 2) * 3)] : (((Math.floor(dx / 0.9) + Math.floor(dz / 0.9)) & 1) ? paveA : paveB); });
    for (let k = 1; k <= 7; k++) {
      const y = k / HM;
      topFace(img, OX, OY, -R0, R0, -R0, R0, y, (dx, dz) => { const r = Math.hypot(dx, dz); return r < R0 - 0.2 && r > R0 - 1.0 ? wall : null; });
    }
    topFace(img, OX, OY, -R0, R0, -R0, R0, 0.5, (dx, dz) => {
      const r = Math.hypot(dx, dz);
      if (r > R0 - 0.2) return null;
      if (r > R0 - 1.0) return (Math.floor(Math.atan2(dz, dx) * 9) & 1) ? rimTop : rimJ;
      if (r < 2.6) return (((Math.floor(dx / 0.8) + Math.floor(dz / 0.8)) & 1) ? paveA : paveB);                 // the central island
      const a = Math.sin((dx + dz) * 3.1) + Math.sin((dx - dz) * 2.3);
      if (r < 2.9) return w3;
      return a > 1.55 ? w2 : a > 0.4 ? w1 : a < -1.3 ? w3 : w0;
    });
    x.putImageData(img, 0, 0);
    // the stepped pedestal, the column and its capital
    const put = (w, d, h, y, name) => { const s = boxProp(w, d, h, STONE, name), p = P(w / 2, -d / 2, y); x.drawImage(s.canvas, Math.round(p[0] + s.ox), Math.round(p[1] + s.oy)); };
    put(3.6, 3.6, 0.7, 0.5, 'mon1'); put(2.8, 2.8, 2.6, 1.2, 'mon2'); put(1.6, 1.6, 7.6, 3.8, 'mon3'); put(2.6, 2.6, 0.7, 11.4, 'mon4'); put(1.8, 1.8, 0.4, 12.1, 'mon5');
    // twin figures (a man and a woman) holding a gilded bowl between their raised hands
    const t = P(0, 0, 12.5), base = Math.round(t[1]) + 0;
    figure(x, Math.round(t[0]) - 13, base, true, 1);
    figure(x, Math.round(t[0]) + 13, base, false, 2);
    const bx = Math.round(t[0]), by = base - 64 - 6;
    R(x, '#a87a2c', bx - 9, by + 4, 18, 3); R(x, '#d9a441', bx - 8, by, 16, 5); R(x, '#f2c96a', bx - 8, by, 16, 1); R(x, '#d9a441', bx - 3, by + 7, 6, 3);
    R(x, '#f2c52f', bx - 2, by - 6, 4, 6); R(x, '#fbe27a', bx - 1, by - 9, 2, 4);                                  // a small flame in the bowl
    return { canvas: outlined(c, PI.ink), ox: -OX - 1, oy: -OY - 1 };
  });
}

// ------------------------------------------------------------------------------------------------------------------
export const MONAS = { podium: [4.6, 3.8, 3.0], podiumH: 0.4, full: 560 };

// A stylised DIORAMA-scale Monas on a three-step stone podium: the obelisk is built at `fh` of its real height and a chunkier
// 1.7x width, so the whole monument (plinth, shaft, viewing deck, gold flame) always fits the frame under the HUD.
// fh is quantised by the caller; sprites are memoised per fh. The sprite's origin is the ground point under the shaft.
export function bakeMonas(fh = 0.2) {
  fh = Math.max(0.06, Math.round(fh * 100) / 100);
  return once('monas' + fh, () => {
    const wx = fh * 1.7, hy = fh, nm = '_' + Math.round(fh * 100), m = 6, ph = MONAS.podiumH, podTop = ph * MONAS.podium.length;
    const half = 3.2;
    const OX = Math.ceil(2 * half * S) + m, OY = Math.ceil(2 * half * S / 2 + (podTop + 38.5 * hy) * HM + 130 * hy) + m;
    const W = OX * 2 - m, Hh = OY + Math.ceil(2 * half * S / 2) + m + 2;
    const [c, x] = cv(W, Hh);
    const P = (dx, dz, y) => [OX + (dx + dz) * S, OY + (dx - dz) * S / 2 - y * HM];
    const put = (w, d, h, y, name, cols = STONE) => { const s2 = boxProp(w, d, h, cols, name + nm), p = P(w / 2, -d / 2, y); x.drawImage(s2.canvas, Math.round(p[0] + s2.ox), Math.round(p[1] + s2.oy)); };
    const dark = { top: [180, 174, 156], left: '#cfc8b2', right: '#9b947e', leftHi: '#e6e0cc', rightHi: '#b4ad98' };
    MONAS.podium.forEach((w, i) => { const q = boxProp(w, w, ph, i === 1 ? dark : STONE, 'mnp' + i); const p = P(w / 2, -w / 2, i * ph); x.drawImage(q.canvas, Math.round(p[0] + q.ox), Math.round(p[1] + q.oy)); });
    const B = podTop;
    put(9.6 * wx, 9.6 * wx, 0.6 * hy, B, 'mn1', dark); put(8.4 * wx, 8.4 * wx, 0.7 * hy, B + 0.6 * hy, 'mn2', dark);
    put(6.6 * wx, 6.6 * wx, 1.8 * hy, B + 1.2 * hy, 'mn3');                                                           // the cawan (bowl) plinth
    const shaftCols = { top: [250, 246, 228], left: '#f6f1de', right: '#cdc6ae', leftHi: '#ffffff', rightHi: '#e2dcc6' };
    for (let i = 0; i < 8; i++) { const w = (3.7 - i * 0.14) * wx; put(w, w, (3.1 + 0.02) * hy, B + (3.0 + i * 3.1) * hy, 'mnS' + i, shaftCols); }
    put(5.8 * wx, 5.8 * wx, 0.9 * hy, B + 27.9 * hy, 'mnd1', dark); put(6.4 * wx, 6.4 * wx, 1.1 * hy, B + 28.8 * hy, 'mnd2'); put(4.6 * wx, 4.6 * wx, 0.6 * hy, B + 29.9 * hy, 'mnd3', dark);   // the viewing deck
    put(2.2 * wx, 2.2 * wx, 1.5 * hy, B + 30.5 * hy, 'mnc', shaftCols);
    // the gold flame: a teardrop of layered golds with a white-hot core
    const tip = P(0, 0, B + 32.0 * hy), fb = Math.round(tip[1]), fx = Math.round(tip[0]), FH = Math.max(16, Math.round(66 * hy * 1.7)), FW = Math.max(6, 15 * hy * 2.4);
    const cols = ['#a87a2c', '#d9a441', '#f2c52f', '#fbe27a', '#fff6c8'];
    for (let r = 0; r < FH; r++) {
      const u = r / FH, wdt = Math.max(1, Math.round(Math.sin(Math.pow(1 - u, 0.8) * Math.PI * 0.95) * FW * (1 - u * 0.3)));
      for (let layer = 0; layer < cols.length; layer++) {
        const lw = Math.max(0, Math.round(wdt * (1 - layer * 0.2))); if (lw <= 0) continue;
        R(x, cols[layer], fx - (lw >> 1), fb - r, lw, 1);
      }
    }
    const bw = Math.max(6, Math.round(FW * 1.4)); R(x, '#a87a2c', fx - (bw >> 1), fb, bw, 3); R(x, '#d9a441', fx - (bw >> 1) + 1, fb, bw - 2, 2);
    const canvas = outlined(c, PI.ink);
    const spr = { canvas, ox: -OX - 1, oy: -OY - 1, flame: { x: 0, y: fb - OY - Math.round(FH * 0.55), k: Math.max(0.45, fh * 2.2) } };
    // hazy, pre-scaled copies for the skyline (nearest-neighbour, one pixel scale at a time)
    spr.scaled = [0.4, 0.5, 0.62, 0.74, 0.86].map((k, i, a) => {
      const w = Math.max(1, Math.round(canvas.width * k)), h = Math.max(1, Math.round(canvas.height * k));
      const [sc, sx] = cv(w, h); sx.imageSmoothingEnabled = false; sx.drawImage(canvas, 0, 0, w, h);
      sx.globalCompositeOperation = 'source-atop'; sx.fillStyle = `rgba(214,214,176,${0.42 - 0.38 * (i / (a.length - 1))})`; sx.fillRect(0, 0, w, h); sx.globalCompositeOperation = 'source-over';
      return { canvas: sc, ox: Math.round(spr.ox * k), oy: Math.round(spr.oy * k), k };
    });
    return spr;
  });
}

// the flame of the Monas stack at (x, y): a few flickering tongues drawn on top at draw time (pure motion on a visible thing)
export function drawFlameFlicker(ctx, x, y, t, k = 1) {
  const s = Math.max(1, Math.round(2 * k));
  for (let i = 0; i < 3; i++) {
    const h = (6 + Math.sin(t * 9 + i * 2.1) * 3) * k, dx = (i - 1) * 3 * k + Math.sin(t * 7 + i) * k;
    ctx.fillStyle = i === 1 ? '#fff6c8' : '#fbe27a'; ctx.fillRect(Math.round(x + dx), Math.round(y - h), s, Math.max(1, Math.round(h * 0.7)));
  }
}

// fountain jets: arcs of water pixels rising and falling around the monument; (x, y) = base on screen
export function drawJet(ctx, x, y, t, seed, power = 1) {
  for (let i = 0; i < 6; i++) {
    const u = (((t * 0.9 + i / 6 + seed * 0.13) % 1) + 1) % 1, h = Math.sin(u * Math.PI) * 15 * power, dx = (u - 0.5) * 6 * ((seed & 1) ? 1 : -1) * (power > 0.8 ? 1.2 : 1);
    ctx.fillStyle = i % 3 === 0 ? '#ffffff' : '#c6e6e2';
    ctx.fillRect(Math.round(x + dx), Math.round(y - h), 2, 2);
  }
}

// confetti: a particle is { x, y, z, vx, vy, vz, c, ph }; world metres. Lightly falling, fluttering.
export const CONFETTI = ['#d63a2f', '#f4f0e2', '#f2c52f', '#2fa896', '#ea8420', '#dc4f8a', '#a6c84a'];
void pxl;
