// Far layer: Monas spire and a hazy skyline strip (tiles horizontally across 270px).
import { P } from '../palette.js';
import { mk, R, px, outline, pack, hash2 } from './draw.js';

function monas() {
  const W = 44, H = 84;
  const [c, ctx] = mk(W, H);
  const cx = 22;
  // low plaza/base, hazy and pale (atmospheric perspective)
  R(ctx, P.farMid, 4, 78, 36, 6); R(ctx, P.farHi, 4, 78, 36, 1); R(ctx, P.farLo, 4, 83, 36, 1);
  R(ctx, P.farMid, 9, 74, 26, 4); R(ctx, P.farHi, 9, 74, 26, 1);
  // shaft: tapers from 6px to 3px
  for (let y = 22; y < 74; y++) {
    const t = (y - 22) / 52;
    const half = 1.5 + t * 2.5;
    const a = Math.round(cx - half), b = Math.round(cx + half);
    R(ctx, P.farMid, a, y, b - a, 1);
    R(ctx, P.farLo, a, y, 1, 1);
    px(ctx, P.farHi, b - 1, y);
  }
  // viewing platform (the "cup")
  R(ctx, P.farMid, cx - 6, 50, 13, 3); R(ctx, P.farHi, cx - 6, 50, 13, 1); R(ctx, P.farLo, cx - 6, 52, 13, 1);
  R(ctx, P.farMid, cx - 4, 53, 9, 2);
  // flame
  R(ctx, '#ffd36a', cx - 1, 12, 3, 8);
  R(ctx, '#ffeaa0', cx, 13, 1, 6);
  px(ctx, '#ffd36a', cx, 10); px(ctx, '#ffd36a', cx, 11);
  R(ctx, P.farLo, cx - 1, 20, 3, 2);
  return c;
}

function towers() {
  const W = 270, H = 104;
  const [c, ctx] = mk(W, H);
  // two depth layers of skyline, lighter at the back
  const layers = [
    { col: P.farHi, hi: '#f0ccA4', seed: 1, min: 14, max: 62, y0: 0 },
    { col: P.farMid, hi: P.farHi, seed: 2, min: 12, max: 88, y0: 0 },
  ];
  for (const L of layers) {
    let x = 0, i = 0;
    while (x < W) {
      let w = 8 + Math.floor(hash2(i, L.seed) * 14);
      if (W - x - w < 8) w = W - x;
      const h = L.min + Math.floor(hash2(i, L.seed + 9) * (L.max - L.min));
      const tall = hash2(i, L.seed + 5) > 0.82;
      const hh = tall ? Math.min(H - 6, h + 10) : h;
      R(ctx, L.col, x, H - hh, w, hh);
      R(ctx, L.hi, x + w - 1, H - hh, 1, hh);
      if (tall) R(ctx, L.col, x + (w >> 1), H - hh - 4, 1, 4);               // antenna
      else if (hash2(i, L.seed + 3) > 0.6) R(ctx, L.col, x + 2, H - hh - 2, w - 4, 2);   // rooftop box
      // sparse lit windows
      for (let wy = H - hh + 3; wy < H - 3; wy += 4) for (let wx = x + 2; wx < x + w - 2; wx += 3) {
        if (hash2(wx + L.seed * 7, wy) > 0.8) px(ctx, '#f9d598', wx, wy);
      }
      x += w; i++;
    }
  }
  R(ctx, P.farLo, 0, H - 2, W, 2);
  return c;
}

export default {
  build() {
    const frames = [{ canvas: monas() }, { canvas: towers() }];
    const tags = [{ name: 'monas', from: 0, to: 0 }, { name: 'towers', from: 1, to: 1 }];
    return pack('backdrop', frames, tags, 300);
  },
};
