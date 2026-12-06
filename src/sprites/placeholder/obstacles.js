// Hazards and signage. Hazards: orange/white or dark-on-light silhouettes with an ink outline, so they
// read against the violet cobbles at a glance. Light from the upper-right.
import { P } from '../palette.js';
import { mk, R, px, blob, outline, text, textW, pack, hash2 } from './draw.js';

const WATER = '#5f9aa0', WATER_HI = '#b4dcd2', WATER_DK = '#3f747e';

function cone() {
  const [c, ctx] = mk(22, 26);
  R(ctx, P.ink, 1, 22, 20, 3);
  R(ctx, P.orangeDk, 2, 22, 18, 1);
  R(ctx, '#f7efe0', 2, 23, 18, 1);
  for (let y = 2; y < 22; y++) {
    const half = Math.round(1.5 + ((y - 2) / 19) * 7);
    const a = 11 - half, w = half * 2;
    const band = (y >= 8 && y <= 10) || (y >= 14 && y <= 16);
    R(ctx, band ? P.white : P.orange, a, y, w, 1);
    R(ctx, band ? P.wallSh : P.orangeDk, a, y, 2, 1);                 // shade on the left
    R(ctx, band ? P.white : '#f6a448', a + w - 3, y, 2, 1);          // sun on the right
  }
  R(ctx, P.ink, 10, 1, 2, 2);
  outline(c, P.ink);
  return c;
}

function crate() {
  const [c, ctx] = mk(28, 28);
  R(ctx, '#d6a468', 1, 1, 26, 26);
  for (let i = 0; i < 4; i++) R(ctx, i % 2 ? '#c4914f' : '#dcae72', 2, 2 + i * 6, 24, 5);
  for (let i = 0; i < 5; i++) R(ctx, P.brown, 2, 1 + i * 6, 24, 1);          // plank gaps
  R(ctx, P.trunk, 1, 1, 3, 26); R(ctx, P.trunk, 24, 1, 3, 26);              // side battens
  R(ctx, '#e9c48a', 24, 1, 1, 26);
  for (let i = 0; i < 20; i++) {                                              // diagonal brace
    R(ctx, P.brown, 4 + i, 4 + i, 3, 3);
  }
  R(ctx, P.red, 9, 11, 10, 4); text(ctx, 'AWAS', 10, 11, P.white, 0);        // stencilled label
  for (const [x, y] of [[2, 2], [24, 2], [2, 24], [24, 24]]) px(ctx, P.ink, x, y);
  R(ctx, P.brown, 1, 26, 26, 1);
  outline(c, P.ink);
  return c;
}

function barrier() {
  const [c, ctx] = mk(68, 48);
  // A-frame legs
  for (const lx of [6, 56]) {
    R(ctx, P.ink, lx, 18, 6, 29); R(ctx, P.iron, lx + 1, 18, 3, 29); R(ctx, P.ironHi, lx + 4, 18, 1, 29);
    R(ctx, P.ink, lx - 3, 44, 12, 3);
  }
  const board = (y, h, ph) => {
    R(ctx, P.ink, 0, y - 1, 68, h + 2);
    for (let x = 0; x < 68; x++) for (let j = 0; j < h; j++) {
      const stripe = Math.floor((x + j * 1 + ph) / 7) & 1;
      px(ctx, stripe ? P.white : P.orange, x, y + j);
    }
    R(ctx, P.orangeDk, 0, y + h - 1, 68, 1);
    R(ctx, P.white, 0, y, 68, 1);
  };
  board(5, 12, 0);
  board(22, 12, 4);
  // beacon on the top-left leg
  R(ctx, P.ink, 5, 0, 8, 5);
  R(ctx, P.yellow, 6, 0, 6, 4); R(ctx, P.white, 7, 1, 2, 1);
  outline(c, P.ink);
  return c;
}

// Full-road overhead banner on two posts. Bar bottom edge sits 1.1 m above the ground (30 px/m).
function signLow() {
  const W = 192, H = 72;
  const [c, ctx] = mk(W, H);
  for (const px0 of [3, 183]) {
    R(ctx, P.iron, px0, 8, 6, 64); R(ctx, P.ironHi, px0 + 4, 8, 2, 64); R(ctx, P.ink, px0 - 2, 68, 10, 4);
    R(ctx, P.ink, px0 - 1, 6, 8, 3);
  }
  const x0 = 9, x1 = 183, top = 21, bot = 39;
  R(ctx, P.ink, x0, top - 1, x1 - x0, bot - top + 3);
  R(ctx, P.red, x0 + 1, top, x1 - x0 - 2, bot - top - 4);
  R(ctx, '#e8604f', x0 + 1, top, x1 - x0 - 2, 1);
  // hazard chevrons along the lower edge of the bar: where your head would hit
  for (let x = x0 + 1; x < x1 - 1; x++) for (let j = 0; j < 4; j++) {
    px(ctx, Math.floor((x + j) / 5) & 1 ? P.ink : P.yellow, x, bot - 4 + j);
  }
  const label = 'AWAS KEPALA';
  const tw = textW(label, 1, 2);
  text(ctx, label, Math.round((x0 + x1 - tw) / 2), top + 2, P.white, 1, 2);
  // down arrows either side of the label
  for (const ax of [x0 + 18, x1 - 26]) {
    for (let i = 0; i < 4; i++) R(ctx, P.yellow, ax + i, top + 3 + i, 8 - i * 2, 1);
    R(ctx, P.yellow, ax + 2, top + 2, 4, 1);
  }
  // hanging straps
  for (const sx of [40, 96, 152]) R(ctx, P.ink, sx, top - 9, 2, 9);
  R(ctx, P.ink, 9, 11, 174, 2);
  return c;
}

function puddle() {
  const [c, ctx] = mk(60, 20);
  const rim = (x, y, dx, dy) => (dx * dx + dy * dy > 0.78 ? P.mortar : null);
  blob(ctx, 30, 10, 29, 9, (x, y, dx, dy) => {
    if (dx * dx + dy * dy > 0.8) return P.mortar;
    const sky = hash2(x, y) > 0.78 || (dy < -0.2 && dx > -0.1 && dx < 0.5);
    return sky ? WATER_HI : (dy > 0.35 ? WATER_DK : WATER);
  });
  // ripples
  for (const [rx, ry, w] of [[16, 8, 8], [34, 12, 10], [24, 5, 5]]) { R(ctx, WATER_HI, rx, ry, w, 1); }
  R(ctx, P.white, 40, 6, 2, 1);
  return c;
}

function signBoard(label, arrowUp) {
  const [c, ctx] = mk(60, 72);
  R(ctx, P.iron, 28, 32, 5, 40); R(ctx, P.ironHi, 31, 32, 2, 40); R(ctx, P.ink, 24, 68, 13, 4);
  R(ctx, P.ink, 1, 1, 58, 33);
  R(ctx, P.white, 2, 2, 56, 31);
  R(ctx, P.teal, 4, 4, 52, 27);
  text(ctx, label, Math.round((60 - textW(label, 1, 2)) / 2), 7, P.white, 1, 2);
  // arrow
  const cx = 30;
  if (arrowUp) { for (let i = 0; i < 5; i++) R(ctx, P.gold, cx - i, 19 + i, 1 + i * 2, 1); R(ctx, P.gold, cx - 1, 24, 3, 5); }
  else { for (let i = 0; i < 5; i++) R(ctx, P.gold, cx - 4 + i, 23 - i, 9 - i * 2, 1); R(ctx, P.gold, cx - 1, 18, 3, 5); }
  return c;
}

export default {
  build() {
    const list = [['cone', cone()], ['crate', crate()], ['barrier', barrier()], ['sign_low', signLow()], ['puddle', puddle()],
      ['sign_shortcut', signBoard('PINTAS', true)], ['sign_turun', signBoard('TURUN', false)]];
    const frames = list.map(([, cv]) => ({ canvas: cv }));
    const tags = list.map(([name], i) => ({ name, from: i, to: i }));
    return pack('obstacles', frames, tags, 400);
  },
};
