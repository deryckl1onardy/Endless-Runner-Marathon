// Pickups: gold coin (6-frame spin), es teh glass (4-frame bob), gorengan plate (4-frame sparkle).
// Silhouettes are round / tall-narrow / wide-flat, none of them orange-and-white like the hazards.
import { P } from '../palette.js';
import { mk, R, px, blob, outline, pack, hash2 } from './draw.js';

function coin(w) {
  const [c, ctx] = mk(16, 16);
  const cx = 8, rx = w / 2;
  blob(ctx, cx, 8, rx, 7, (x, y, dx, dy) => {
    if (w <= 2) return P.orangeDk;
    const rimm = dx * dx + dy * dy > 0.62;
    if (rimm) return dx + dy < 0 ? P.gold : P.orangeDk;
    return dx - dy > 0.15 ? P.gold : P.yellow;
  });
  if (w >= 8) { R(ctx, P.orangeDk, cx - 1, 5, 2, 6); R(ctx, P.orangeDk, cx - 2, 7, 4, 2); }   // embossed mark
  if (w >= 10) px(ctx, P.white, cx - 3, 4);
  outline(c, P.brown);
  return c;
}

function esteh(f) {
  const [c, ctx] = mk(18, 28);
  const b = [0, 1, 1, 0][f];                    // bob inside the frame
  // straw
  R(ctx, P.red, 11, 1 + b, 2, 9); R(ctx, P.white, 11, 3 + b, 2, 2); R(ctx, P.white, 11, 7 + b, 2, 2); R(ctx, P.red, 9, 1 + b, 3, 2);
  // glass: tapered
  for (let y = 0; y < 21; y++) {
    const half = 6 - Math.round(y * 0.07);
    const yy = 6 + y + b;
    R(ctx, '#d8efe8', 9 - half, yy, half * 2, 1);                 // glass wall (pale)
    R(ctx, '#e8a14a', 9 - half + 1, yy, half * 2 - 2, 1);         // tea
    R(ctx, '#c46a24', 9 - half + 1, yy, 2, 1);
    R(ctx, '#f4c877', 9 + half - 3, yy, 1, 1);
  }
  R(ctx, '#d8efe8', 2, 6 + b, 14, 1);                                // rim
  R(ctx, P.white, 3, 7 + b, 1, 8);                                   // glass shine
  // ice cubes drift
  const ice = [[5, 9], [9, 12], [6, 16], [11, 15]];
  ice.forEach(([x, y], i) => R(ctx, P.white, x, y + b + (i + f) % 2, 3, 3));
  R(ctx, '#b8ddd6', 5, 11 + b, 3, 1);
  R(ctx, '#a96a30', 4, 24 + b, 10, 3);                               // dregs/base
  R(ctx, '#d8efe8', 5, 26 + b, 8, 1);
  // lemon wedge
  R(ctx, P.yellow, 13, 6 + b, 4, 3); px(ctx, P.white, 14, 7 + b);
  outline(c, P.brown);
  return c;
}

function gorengan(f) {
  const [c, ctx] = mk(28, 22);
  // plate
  R(ctx, P.wallHi, 2, 14, 24, 4); R(ctx, P.wallSh, 3, 18, 22, 2); R(ctx, P.wallDk, 5, 20, 18, 1);
  R(ctx, P.white, 4, 13, 20, 1);
  // fritters (pisang goreng): golden ovals with crisp dark flecks
  const frit = [[7, 10, 5, 3], [14, 8, 6, 4], [21, 10, 5, 3], [11, 12, 5, 3], [18, 12, 5, 3]];
  frit.forEach(([fx, fy, rx, ry], i) => blob(ctx, fx, fy, rx, ry, (x, y, dx, dy) => {
    const r = hash2(x + i * 5, y);
    if (r > 0.86) return P.orangeDk;
    return dy < -0.2 && dx > -0.3 ? P.gold : dy > 0.3 ? '#c9811f' : P.yellow;
  }));
  // chilli
  R(ctx, P.red, 22, 15, 4, 1); px(ctx, P.pinkDk, 25, 15);
  outline(c, P.brown);
  // sparkle: a hard 5px cross moving around
  const sp = [[4, 4], [23, 3], [13, 2], [26, 8]][f];
  const sp2 = [[24, 7], [5, 7], [20, 4], [3, 10]][f];
  for (const [sx, sy] of [sp, sp2]) { R(ctx, P.white, sx - 2, sy, 5, 1); R(ctx, P.white, sx, sy - 2, 1, 5); px(ctx, P.gold, sx - 1, sy - 1); }
  return c;
}

export default {
  build() {
    const frames = [];
    const tags = [];
    const add = (name, cvs, dur) => { const from = frames.length; cvs.forEach((cv) => frames.push({ canvas: cv, duration: dur })); tags.push({ name, from, to: frames.length - 1 }); };
    add('coin', [12, 10, 6, 2, 6, 10].map(coin), 90);
    add('esteh', [0, 1, 2, 3].map(esteh), 160);
    add('gorengan', [0, 1, 2, 3].map(gorengan), 140);
    return pack('pickups', frames, tags, 300);
  },
};
