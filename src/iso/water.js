// Water station (pos minum): a long trestle table with a white cloth and two rows of paper cups. Anchored at the table's near corner
// (+x edge, lowest z), like boxProp.
import { S, HM } from './cfg.js';
import { cv, R, outlined } from './gfx.js';
import { PI } from './palette.js';
import { boxProp } from './art.js';

let cache = null;
export function bakeWaterTable(len = 3.6) {
  if (cache) return cache;
  const h = 0.95, tb = boxProp(0.8, len, h, { top: [244, 240, 230], left: '#ece8da', right: '#b9b4a4', leftHi: '#ffffff', rightHi: '#d4cfc0' }, 'wtable');
  const [c, x] = cv(tb.canvas.width, tb.canvas.height);
  x.drawImage(tb.canvas, 0, 0);
  const ax = -tb.ox, ay = -tb.oy;
  const P = (dx, dz, y) => [Math.round(ax + (dx + dz) * S), Math.round(ay + (dx - dz) * S / 2 - y * HM)];
  const cols = ['#2c78a0', '#f2f0e6', '#ea8420', '#4a9cc0', '#f2f0e6', '#2fa896'];
  for (let r = 0; r < 2; r++) for (let i = 0; i < 14; i++) {
    const p = P(-0.22 - r * 0.34, 0.2 + i * (len - 0.4) / 13, h), col = cols[(i + r * 2) % cols.length];
    R(x, PI.ink, p[0] - 2, p[1] - 4, 4, 5); R(x, col, p[0] - 1, p[1] - 3, 2, 3); R(x, '#ffffff', p[0] - 1, p[1] - 3, 2, 1);
  }
  // a hanging cloth front: POS MINUM stripe
  cache = { canvas: c, ox: tb.ox, oy: tb.oy };
  return cache;
}
