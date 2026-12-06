// Set pieces baked once: the overhead banner and the finish arch (both as 1 m wide column strips so the runner can be
// painted in front of / behind the part of the cloth he is actually under), street signs, puddle decals and the
// raised walkway (deck) segments. Everything is nearest-neighbour pixel art at the world's density.
import { S, HM } from './cfg.js';
import { cv, R, outlined, wallLeft, topFace, quad } from './gfx.js';
import { PI, hexToRgb } from './palette.js';
import { drawText, measureText } from '../ui/font.js';
import { boxProp } from './art.js';

const rgb = hexToRgb;

// ------------------------------------------------------------------------------------------------------------------
// Gantry: two posts at x = +hx / -hx and a cloth between them (heights y0..y1), at one z. Returns column strips.
function gantry({ hx, y0, y1, postH, brick, post: postKind, drawCloth, flags }) {
  const w2 = 2 * hx, tw = Math.round(w2 * S), th = Math.round((y1 - y0) * HM);
  const OX = tw + 22, OY = Math.ceil(hx * S + postH * HM) + 16;
  const [c, x] = cv(OX + 22, OY + 14);
  const G = (dx, y) => [OX + dx * S, OY + dx * S / 2 - y * HM];           // point on the plane z = 0 at x = hx + dx
  const post = (dx) => {
    if (postKind === 'steel') {
      const spr = boxProp(0.3, 0.3, postH, { top: [160, 190, 180], left: '#4a9a8a', right: '#2f6f64', leftHi: '#6cb6a6', rightHi: '#4a9a8a' }, 'stlpil' + postH);
      const p = G(dx + 0.15, 0);
      x.drawImage(spr.canvas, Math.round(p[0] + spr.ox), Math.round(p[1] + 0.15 * S + spr.oy));
      const t = G(dx, postH - 0.05);
      R(x, '#f2c52f', Math.round(t[0]) - 3, Math.round(t[1]) + 1, 6, 2);
    } else if (postKind === 'lacquer') {
      const spr = boxProp(0.5, 0.5, postH, { top: [248, 213, 130], left: '#b83a2e', right: '#8a2a22', leftHi: '#d8584a', rightHi: '#a43a30' }, 'lacpil' + postH);
      const p = G(dx + 0.25, 0);
      x.drawImage(spr.canvas, Math.round(p[0] + spr.ox), Math.round(p[1] + 0.25 * S + spr.oy));
      const t = G(dx, postH - 0.1);
      R(x, '#d9a441', Math.round(t[0]) - 5, Math.round(t[1]) + 1, 10, 2);
    } else if (brick) {
      const spr = boxProp(0.62, 0.62, postH, { top: [226, 208, 168], left: '#e0c294', right: '#a98660', leftHi: '#fbf3e2', rightHi: '#c9a56d' }, 'pil' + postH);
      const p = G(dx + 0.31, 0);                                          // near corner of the pillar sits 0.31 m in front of its axis
      x.drawImage(spr.canvas, Math.round(p[0] + spr.ox), Math.round(p[1] + 0.31 * S + spr.oy));
      // cap ring and a banded base
      const t = G(dx, postH);
      R(x, PI.wallDk, Math.round(t[0]) - 6, Math.round(t[1]) + 2, 12, 2);
    } else {
      const p = G(dx, 0);
      R(x, PI.iron, p[0] - 1, p[1] - postH * HM, 3, postH * HM); R(x, PI.ironHi, p[0] - 1, p[1] - postH * HM, 1, postH * HM);
      R(x, PI.yellow, p[0] - 1, p[1] - postH * HM - 2, 3, 2);
    }
  };
  post(-w2);                                                              // far post first
  const [t, tx] = cv(tw, th);
  drawCloth(tx, tw, th);
  const base = G(0, y0);
  wallLeft(x, t, Math.round(base[0]), Math.round(base[1]));
  post(0);
  if (flags) flags(x, G);
  const o = outlined(c, PI.ink);
  // slice into 1 m (12 px) column strips; strip x-centre in metres relative to the near post
  const strips = [];
  const cx0 = OX + 1;                                                     // corner column in the outlined canvas
  const left = Math.max(0, cx0 - Math.round(w2 * S) - 14), right = Math.min(o.width, cx0 + 12);
  for (let a = left; a < right; a += 12) {
    const b = Math.min(right, a + 12), [sc, sx] = cv(b - a, o.height);
    sx.drawImage(o, a, 0, b - a, o.height, 0, 0, b - a, o.height);
    strips.push({ spr: { canvas: sc, ox: -(OX + 1) + a, oy: -(OY + 1) }, dx: ((a + b) / 2 - cx0) / S });
  }
  return strips;
}

// Overhead banner across the road: iron poles, a red cloth between 1.0 and 1.65 m (slide under it).
export function bakeBanner(text = 'KOTA TUA 5K') {
  return gantry({
    hx: 3.7, y0: 1.0, y1: 1.65, postH: 1.95, brick: false,
    drawCloth(tx, tw, th) {
      R(tx, PI.red, 0, 0, tw, th);
      R(tx, PI.maroon, 0, th - 1, tw, 1); R(tx, PI.yellow, 0, 0, tw, 1);
      for (let k = 2; k < tw - 3; k += 6) { R(tx, '#e8584a', k, 1, 2, th - 3); }          // a bit of fold shading
      drawText(tx, text, (tw - measureText(text)) >> 1, (th - 7) >> 1, { color: PI.white });
    },
  });
}

// Finish arch: two brick pillars and a wide cloth with FINISH, checker band and a flag on each pillar.
// 'big' (the Monas finale): a tall steel gantry, 'FINISH' over '42.195 KM', red and white flags on both posts.
export function bakeFinishArch(kind = 'arch') {
  if (kind === 'big') {
    return gantry({
      hx: 4.6, y0: 3.4, y1: 5.9, postH: 6.4, post: 'steel',
      drawCloth(tx, tw, th) {
        R(tx, '#a8261f', 0, 0, tw, th);
        for (let k = 0; k < tw; k += 4) { R(tx, ((k >> 2) & 1) ? PI.ink : PI.white, k, 0, 4, 3); R(tx, ((k >> 2) & 1) ? PI.white : PI.ink, k, th - 3, 4, 3); }
        R(tx, '#6e1a14', 0, 3, tw, 1); R(tx, '#6e1a14', 0, th - 4, tw, 1);
        const sc = 2, wdt = measureText('FINISH', sc);
        drawText(tx, 'FINISH', (tw - wdt) >> 1, 7, { color: PI.white, scale: sc, outline: '#6e1a14' });
        const sub = '42.195 KM';
        drawText(tx, sub, (tw - measureText(sub)) >> 1, th - 14, { color: '#fbe8b4' });
      },
      flags(x, G) {
        for (const dx of [-9.2, 0]) {
          const p = G(dx, 6.4);
          R(x, PI.iron, p[0], p[1] - 16, 1, 16);
          R(x, PI.red, p[0] + 1, p[1] - 16, 10, 4); R(x, PI.white, p[0] + 1, p[1] - 12, 10, 4);
        }
      },
    });
  }
  return gantry({
    hx: 4.1, y0: 3.0, y1: 4.1, postH: 4.5, brick: true,
    drawCloth(tx, tw, th) {
      R(tx, PI.red, 0, 0, tw, th);
      for (let k = 0; k < tw; k += 4) { R(tx, ((k >> 2) & 1) ? PI.ink : PI.white, k, 0, 4, 3); R(tx, ((k >> 2) & 1) ? PI.white : PI.ink, k, th - 3, 4, 3); }
      R(tx, PI.maroon, 0, 3, tw, 1);
      const sc = 2, wdt = measureText('FINISH', sc);
      drawText(tx, 'FINISH', (tw - wdt) >> 1, ((th - 7 * sc) >> 1), { color: PI.white, scale: sc, outline: PI.maroon });
    },
    flags(x, G) {
      for (const dx of [-8.2, 0]) {
        const p = G(dx, 4.5);
        R(x, PI.iron, p[0], p[1] - 14, 1, 14);
        R(x, PI.red, p[0] + 1, p[1] - 14, 8, 3); R(x, PI.white, p[0] + 1, p[1] - 11, 8, 3);
      }
    },
  });
}

// Glodok: the hanging shop board across the road (same geometry as the banner: slide under it) ...
export function bakeAwningSign(text = 'TOKO EMAS') {
  return gantry({
    hx: 3.7, y0: 1.0, y1: 1.65, postH: 2.1, post: 'lacquer',
    drawCloth(tx, tw, th) {
      R(tx, '#8a2a22', 0, 0, tw, th);
      R(tx, '#d9a441', 0, 0, tw, 1); R(tx, '#d9a441', 0, th - 1, tw, 1); R(tx, '#5b2a2a', 0, th - 2, tw, 1);
      for (let k = 3; k < tw - 3; k += 7) { if (Math.abs(k - tw / 2) > measureText(text) / 2 + 6) R(tx, '#d9a441', k, 3, 2, th - 7); }
      drawText(tx, text, (tw - measureText(text)) >> 1, (th - 7) >> 1, { color: '#f2c96a' });
    },
  });
}
// ... and the welcome gantry where a district begins (high enough to run under without slowing down)
export function bakeWelcome({ kicker, name, hx = 5.2, look = 'glodok' }) {
  const tan = look === 'tanahabang', sud = look === 'sudirman', mon = look === 'monas', steel = tan || sud || mon;
  return gantry({
    hx, y0: 3.3, y1: 5.1, postH: 5.6, post: steel ? 'steel' : 'lacquer',
    drawCloth(tx, tw, th) {
      const bg = tan ? '#2c78a0' : sud ? '#245e58' : mon ? '#a8261f' : '#b83a2e', edge = tan ? '#f2c52f' : sud ? '#f2c52f' : mon ? '#f4f0e2' : '#d9a441',
        dk = tan ? '#1f587a' : sud ? '#17423e' : mon ? '#6e1a14' : '#5b2a2a', kc = tan ? '#f6d98a' : sud ? '#f6d98a' : mon ? '#fbe8b4' : '#f2c96a';
      R(tx, bg, 0, 0, tw, th);
      if (tan) for (let k = 3; k < tw - 3; k += 9) R(tx, '#4a9cc0', k, 3, 2, th - 6);        // tarpaulin ribs
      if (sud) for (let k = 3; k < tw - 3; k += 9) R(tx, '#2f7a70', k, 3, 2, th - 6);        // glass-fin ribs
      if (mon) for (let k = 0; k < tw; k += 6) R(tx, ((k / 6) & 1) ? '#f4f0e2' : '#a8261f', k, th - 6, 6, 2);       // a red-white hem
      R(tx, edge, 0, 0, tw, 2); R(tx, edge, 0, th - 2, tw, 2); R(tx, dk, 0, 2, tw, 1); R(tx, dk, 0, th - 3, tw, 1);
      if (steel) { R(tx, bg, ((tw - measureText(kicker)) >> 1) - 3, 4, measureText(kicker) + 6, 9); }
      drawText(tx, kicker, (tw - measureText(kicker)) >> 1, 5, { color: kc });
      const sc = 2;
      if (steel) R(tx, bg, ((tw - measureText(name, sc)) >> 1) - 3, 13, measureText(name, sc) + 6, 17);
      drawText(tx, name, (tw - measureText(name, sc)) >> 1, 14, { color: PI.white, scale: sc, outline: dk });
    },
    flags(x, G) {
      for (const dx of [-2 * hx, 0]) {
        const p = G(dx, 5.6);
        if (mon) { R(x, PI.iron, p[0], p[1] - 14, 1, 14); R(x, PI.red, p[0] + 1, p[1] - 14, 8, 3); R(x, PI.white, p[0] + 1, p[1] - 11, 8, 3); }
        else if (sud) { R(x, '#f2c52f', p[0] - 2, p[1] - 3, 5, 3); R(x, '#2f8f7e', p[0] - 1, p[1], 3, 5); R(x, '#f4f0e2', p[0], p[1] + 5, 1, 3); }
        else if (tan) { R(x, '#f2c52f', p[0] - 2, p[1] - 3, 5, 3); R(x, '#d63a2f', p[0] - 1, p[1], 3, 4); R(x, '#2fa896', p[0], p[1] + 4, 3, 4); R(x, '#f2c52f', p[0], p[1] + 8, 1, 3); }
        else { R(x, '#d9a441', p[0] - 2, p[1] - 3, 5, 3); R(x, '#d63a2f', p[0] - 1, p[1], 3, 5); R(x, '#d9a441', p[0], p[1] + 5, 1, 3); }
      }
    },
  });
}

// Sudirman / Thamrin: a Car Free Day banner across the road (teal cloth, white lettering: slide under it)
export function bakeCfdBanner(text = 'CAR FREE DAY') {
  return gantry({
    hx: 3.7, y0: 1.0, y1: 1.65, postH: 2.1, post: 'steel',
    drawCloth(tx, tw, th) {
      R(tx, '#2f8f7e', 0, 0, tw, th);
      R(tx, PI.white, 0, 0, tw, 1); R(tx, '#1f5f55', 0, th - 2, tw, 2); R(tx, '#f2c52f', 0, th - 3, tw, 1);
      for (let k = 3; k < tw - 3; k += 10) if (Math.abs(k - tw / 2) > measureText(text) / 2 + 6) { R(tx, '#f2c52f', k, 3, 3, 3); R(tx, PI.white, k + 4, 4, 2, 2); }       // confetti dots
      drawText(tx, text, (tw - measureText(text)) >> 1, (th - 7) >> 1, { color: PI.white });
    },
  });
}

// Tanah Abang: a blue tarpaulin hung across the road between two stalls (same geometry as the banner: slide under it)
export function bakeTerpalSign(text = 'GROSIR KAIN') {
  return gantry({
    hx: 3.7, y0: 1.0, y1: 1.65, postH: 2.1, post: 'steel',
    drawCloth(tx, tw, th) {
      R(tx, '#2c78a0', 0, 0, tw, th);
      for (let k = 2; k < tw - 2; k += 8) if (Math.abs(k - tw / 2) > measureText(text) / 2 + 6) R(tx, '#4a9cc0', k, 1, 2, th - 3);
      R(tx, '#1f587a', 0, th - 2, tw, 2); R(tx, '#f2c52f', 0, 0, tw, 1);
      for (let k = 4; k < tw; k += 14) { R(tx, '#f2c52f', k, th - 3, 2, 2); }                 // rope eyelets along the hem
      drawText(tx, text, (tw - measureText(text)) >> 1, (th - 7) >> 1, { color: PI.white });
    },
  });
}

// ------------------------------------------------------------------------------------------------------------------
// A street sign on a post (board faces the runner, i.e. the -z / lit side). lines: up to two short lines.
export function bakeSign(lines, bg = '#2f6b4a', fg = PI.white, arrow = true) {
  const bw = Math.max(...lines.map((l) => measureText(l))) + (arrow ? 12 : 6) + 6, bh = lines.length * 9 + 5;
  const [t, tx] = cv(bw, bh);
  R(tx, PI.white, 0, 0, bw, bh); R(tx, bg, 1, 1, bw - 2, bh - 2);
  lines.forEach((l, i) => drawText(tx, l, 4, 3 + i * 9, { color: fg }));
  if (arrow) { const ax = bw - 10, ay = (bh >> 1) - 3; for (let k = 0; k < 4; k++) R(tx, fg, ax + k, ay + k, 1, 7 - 2 * k); R(tx, fg, ax - 3, (bh >> 1), 4, 1); }
  const wpx = bw, postH = 1.9, OX = wpx + 12, OY = Math.ceil(wpx / 2 + (postH + 0.9) * HM) + 12;
  const [c, x] = cv(OX + 12, OY + 8);
  // board: left-facing wall, near edge at the post. post: a short timber beam under the board's right end
  const p = [OX - 3, OY];
  R(x, PI.trunk, p[0], p[1] - postH * HM, 4, postH * HM); R(x, PI.trunkHi, p[0], p[1] - postH * HM, 1, postH * HM);
  wallLeft(x, t, OX, OY - Math.round((postH - bh / HM) * HM));
  const o = outlined(c, PI.ink);
  return { canvas: o, ox: -(OX + 1), oy: -(OY + 1) };
}

// ------------------------------------------------------------------------------------------------------------------
// Puddle decal on the ground (2 shimmer frames). rx / rz = half extents in metres.
const puddles = new Map();
export function puddleFrame(f, rx = 0.82, rz = 0.55) {
  const key = `${f & 1}${rx}${rz}`;
  let v = puddles.get(key);
  if (v) return v;
  const OX = Math.ceil((rx + rz) * S) + 3, OY = Math.ceil((rx + rz) * S / 2) + 3;
  const [c, x] = cv(OX * 2, OY * 2);
  const img = x.getImageData(0, 0, c.width, c.height);
  const W0 = rgb('#7fb3ae'), W1 = rgb('#5f9aa0'), W2 = rgb('#b4dcd2'), W3 = rgb('#3f6f72');
  topFace(img, OX, OY, -rx, rx, -rz, rz, 0, (dx, dz) => {
    const r2 = (dx / rx) ** 2 + (dz / rz) ** 2 + Math.sin(dx * 3.1 + dz * 2.3) * 0.05;
    if (r2 > 1) return null;
    if (r2 > 0.82) return W3;                                           // wet rim
    const a = Math.sin((dx + dz) * 5.3 + f * 2.4);
    if (a > 0.92 && r2 < 0.7) return W2;
    return r2 > 0.5 ? W1 : W0;
  });
  x.putImageData(img, 0, 0);
  v = { canvas: c, ox: -OX, oy: -OY };
  puddles.set(key, v);
  return v;
}

// ------------------------------------------------------------------------------------------------------------------
// The raised walkway: a timber platform on the right lane, x0..x1 wide, ramp up over `ramp` m to `h`, flat after.
// One sprite per 2 m segment. Origin of a segment sprite = ground point (x1, za) (its nearest-bottom corner).
const PLANK = [rgb('#c99a62'), rgb('#b9864f'), rgb('#d8ad74')], SEAM = rgb('#8f5f36'), RAILC = [rgb('#e0c294'), rgb('#a98660')];
export const DECK_SEG = 2;
const PLANK_J = [rgb('#7c7468'), rgb('#6f685c'), rgb('#8a8174')], SEAM_J = rgb('#4a443c');
const PLANK_S = [rgb('#aeaca2'), rgb('#a0a096'), rgb('#bcbab0')], SEAM_S = rgb('#6a685f');
const PLANK_A = [rgb('#b5703f'), rgb('#a05f33'), rgb('#c98550')], SEAM_A = rgb('#6e3a22');

export function bakeDeckSegment(deck, i) {
  const { z0, z1, x0, x1, h, ramp } = deck;
  const arc = deck.kind === 'arcade', sky = deck.kind === 'skywalk', jpo = deck.kind === 'jpo' || sky;
  const FASC = arc ? '#8a2a22' : sky ? '#46585a' : jpo ? '#2f6f64' : PI.trunk, FASCHI = arc ? '#b83a2e' : sky ? '#6e8a8a' : jpo ? '#4a9a8a' : PI.trunkHi, POST = arc ? '#5b2a2a' : sky ? '#2b3a3c' : jpo ? '#1f4a42' : PI.brown;
  const PLK = arc ? PLANK_A : sky ? PLANK_S : jpo ? PLANK_J : PLANK, SM = arc ? SEAM_A : sky ? SEAM_S : jpo ? SEAM_J : SEAM;
  const za = z0 + i * DECK_SEG, zb = Math.min(z1, za + DECK_SEG), lenz = zb - za;
  const hAt = (z) => h * Math.min(1, Math.max(0, (z - z0) / ramp));
  const ha = hAt(za), hb = hAt(zb), isRamp = za < z0 + ramp - 1e-6;
  const m = 3, dxw = x1 - x0;
  const OX = Math.ceil(dxw * S) + m, minY = (-dxw - lenz) * S / 2 - hb * HM;
  const OY = Math.ceil(-minY) + m;
  const Wc = OX + Math.ceil(lenz * S) + m, Hc = OY + m + 2;
  const [c, x] = cv(Wc, Hc);
  const P = (dx, dz, y) => [OX + (dx + dz) * S, OY + (dx - dz) * S / 2 - y * HM];     // dx = x - x1, dz = z - za
  // ---- +x side face (shaded): fascia board, dark void between timber posts every 2.4 m
  const cols = Math.round(lenz * S);
  const fas = 0.3, shade = (hex, f) => { const [r, g, b] = rgb(hex); return `rgb(${(r * f) | 0},${(g * f) | 0},${(b * f) | 0})`; };
  for (let col = 0; col < cols; col++) {
    const dz = (col + 0.5) / S, hh = ha + (hb - ha) * (dz / lenz);
    const zw = za + dz;
    const p0 = P(0, dz, 0), p1 = P(0, dz, hh);
    const yb = Math.round(p0[1]), yt = Math.round(p1[1]), px = Math.round(p0[0]);
    if (yb <= yt) continue;
    const post = (((zw - z0) % 2.4) + 2.4) % 2.4 < 0.24;
    const fasPx = Math.max(1, Math.round(Math.min(fas, hh) * HM));
    R(x, post ? POST : '#2f1c14', px, yt, 1, yb - yt);                          // under-deck void / post
    R(x, FASC, px, yt, 1, fasPx);                              // fascia board
    R(x, FASCHI, px, yt, 1, 1);                                                 // lit top lip
    if (post) R(x, FASC, px, yt + fasPx, 1, yb - yt - fasPx);
    if (hh > 0.5 && (((zw - z0 - 1.2) % 2.4) + 2.4) % 2.4 < 0.12) R(x, PI.brown, px, yt + fasPx, 1, Math.max(0, Math.min(yb - yt - fasPx, 3)));   // cross-brace nub
    // a dark foot line where posts meet the ground
    if (post) R(x, PI.ink, px, yb - 1, 1, 1);
  }
  // ---- top face: planks along z, seams, edge trim, cleats on the ramp
  const img = x.getImageData(0, 0, Wc, Hc);
  const s = (hb - ha) / lenz, k = 1 + 2 * s * HM / S;
  const quadPts = [P(-dxw, 0, ha), P(0, 0, ha), P(0, lenz, hb), P(-dxw, lenz, hb)];
  quad(img, quadPts[0], quadPts[1], quadPts[2], quadPts[3], (px, py) => {
    const a = (px + 0.5 - OX) / S, b = (py + 0.5 - OY + ha * HM) * 2 / S;
    const dz = (a - b) / (1 + k), dx = a - dz;
    const wx = x1 + dx, wz = za + dz;
    const u = (wx - x0) / 0.25, pi = Math.floor(u), fu = u - pi;
    let col = PLK[Math.floor(((pi * 7 + 3) * 0.6180339 % 1) * 3 + 3) % 3];
    if (fu < 0.1) col = SM;
    const jz = (((wz - z0) % 1.3) + 1.3) % 1.3;
    if (jz < 0.07) col = SM;
    if (isRamp && ((((wz - z0) % 0.55) + 0.55) % 0.55) < 0.09) col = arc ? rgb('#d9a441') : jpo ? rgb('#f2c52f') : RAILC[1];
    if (wx < x0 + 0.16 || wx > x1 - 0.16) col = jpo ? rgb((Math.floor((wz - z0) / 0.35) & 1) ? '#f2c52f' : '#2a1d18') : arc ? rgb(wx > x1 - 0.16 ? '#8a2a22' : '#b83a2e') : RAILC[wx > x1 - 0.16 ? 1 : 0];
    if (wx > x1 - 0.05) col = rgb(POST);
    return col;
  });
  x.putImageData(img, 0, 0);
  const o = outlined(c, PI.ink);
  return { canvas: o, ox: -(OX + 1), oy: -(OY + 1), za, zb };
}
