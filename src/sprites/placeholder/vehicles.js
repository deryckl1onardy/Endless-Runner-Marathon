// Moving hazards. bajaj: rear view, orange body (the loudest colour on the street). Frames: bajaj_run (2),
// bajaj_blink_l / bajaj_blink_r (one indicator lit, solid amber with hard pixel rays, no blur).
// moto: side view heading right (the game mirrors it). gerobak: rear view of a pushed food cart.
import { P } from '../palette.js';
import { mk, R, px, blob, outline, text, pack } from './draw.js';

function bajaj(f, blink) {
  const [c, ctx] = mk(60, 60);
  const b = f % 2;                                   // body bob
  // rear wheels
  for (const wx of [5, 43]) {
    R(ctx, P.ink, wx, 43, 12, 16); R(ctx, P.iron, wx + 1, 44, 10, 3);
    for (let y = 47; y < 58; y += 3) R(ctx, P.brown, wx + 1 + ((y + b) % 2), y, 8, 1);
    R(ctx, P.ironHi, wx + 8, 45, 2, 12);
  }
  const y0 = b;
  // canopy roof (dark)
  R(ctx, P.ink, 7, 1 + y0, 46, 10);
  R(ctx, P.iron, 8, 2 + y0, 44, 7); R(ctx, P.ironHi, 40, 2 + y0, 12, 2);
  R(ctx, P.brown, 8, 9 + y0, 44, 2);
  // body
  R(ctx, P.orangeDk, 6, 11 + y0, 48, 34);
  R(ctx, P.orange, 8, 11 + y0, 44, 33);
  R(ctx, '#f5a548', 44, 11 + y0, 8, 33);              // sun on the right edge
  R(ctx, P.orangeDk, 8, 40 + y0, 44, 4);
  // rear window
  R(ctx, P.ink, 15, 14 + y0, 30, 13);
  R(ctx, '#6d4a30', 16, 15 + y0, 28, 11);
  R(ctx, '#d9a56a', 18, 16 + y0, 8, 2); R(ctx, '#d9a56a', 34, 19 + y0, 6, 2);
  // plate + bumper
  R(ctx, P.ink, 22, 32 + y0, 16, 8); R(ctx, P.white, 23, 33 + y0, 14, 6);
  text(ctx, 'B787', 24, 34 + y0, P.ink, 0);
  R(ctx, P.iron, 9, 44 + y0, 42, 3); R(ctx, P.ironHi, 9, 44 + y0, 42, 1);
  // tail lights (dim) + indicators
  for (const lx of [8, 46]) { R(ctx, P.maroon, lx, 30 + y0, 6, 8); R(ctx, P.red, lx + 1, 31 + y0, 4, 3); }
  const lamp = (lx, on) => {
    R(ctx, P.ink, lx - 1, 19 + y0 + 14, 9, 6);
    R(ctx, on ? P.yellow : '#7a5522', lx, 19 + y0 + 15, 7, 4);
    if (on) { R(ctx, P.white, lx + 2, 19 + y0 + 16, 3, 2); R(ctx, P.yellow, lx - 3, 19 + y0 + 16, 3, 2); R(ctx, P.yellow, lx + 7, 19 + y0 + 16, 3, 2); R(ctx, P.yellow, lx + 2, 19 + y0 + 12, 3, 3); }
  };
  lamp(2, blink === 'l'); lamp(51, blink === 'r');
  outline(c, P.ink);
  return c;
}

function moto(f) {
  const [c, ctx] = mk(64, 50);
  const wheel = (cx) => {
    blob(ctx, cx, 38, 10, 10, (x, y, dx, dy) => (dx * dx + dy * dy > 0.55 ? P.ink : P.iron));
    blob(ctx, cx, 38, 3, 3, () => P.ironHi);
    const a = f * 0.9;
    for (let i = 0; i < 3; i++) { const ax = Math.cos(a + i * 1.047) * 7, ay = Math.sin(a + i * 1.047) * 7; R(ctx, P.ironHi, cx + ax, 38 + ay, 1, 1); R(ctx, P.ironHi, cx - ax, 38 - ay, 1, 1); }
  };
  wheel(12); wheel(50);
  // body
  R(ctx, P.red, 14, 25, 34, 9); R(ctx, '#ee6b52', 14, 25, 34, 2); R(ctx, P.maroon, 14, 32, 34, 2);
  R(ctx, P.red, 40, 20, 10, 8);                                  // tank / headlight shroud
  R(ctx, P.yellow, 49, 22, 3, 4);                                // headlight
  R(ctx, P.iron, 44, 28, 3, 12); R(ctx, P.ironHi, 46, 28, 1, 12); // fork
  R(ctx, P.iron, 18, 33, 18, 3);                                  // exhaust
  // rider
  const bob = f;
  R(ctx, P.teal, 20, 8 + bob, 14, 16);                          // jacket
  R(ctx, '#3bc3ac', 30, 8 + bob, 4, 16);
  R(ctx, P.ink, 20, 22 + bob, 14, 4);                           // trousers
  R(ctx, P.teal, 33, 14 + bob, 12, 4); R(ctx, P.skin, 45, 14 + bob, 3, 4);   // arm to bars
  R(ctx, P.ink, 26, 24 + bob, 6, 11);                            // leg
  R(ctx, P.white, 24, 0 + bob, 12, 9);                          // helmet
  R(ctx, P.wallSh, 24, 6 + bob, 12, 3);
  R(ctx, P.ink, 31, 3 + bob, 5, 3);                              // visor
  R(ctx, P.red, 24, 0 + bob, 12, 1);
  outline(c, P.ink);
  return c;
}

function cart(f) {
  const [c, ctx] = mk(64, 58);
  const b = f;
  // awning
  for (let i = 0; i < 8; i++) { R(ctx, i % 2 ? P.white : P.red, 2 + i * 7.5, 2, 8, 9); R(ctx, i % 2 ? P.wallSh : P.maroon, 2 + i * 7.5, 11, 8, 2); }
  R(ctx, P.ink, 2, 1, 60, 1);
  for (const sx of [6, 56]) R(ctx, P.trunk, sx, 13, 3, 26);
  // box
  R(ctx, P.trunk, 5, 28 + b, 54, 20); R(ctx, P.trunkHi, 5, 28 + b, 54, 2); R(ctx, P.brown, 5, 46 + b, 54, 2);
  for (let x = 5; x < 59; x += 9) R(ctx, P.brown, x, 30 + b, 1, 17);
  R(ctx, P.wallHi, 17, 33 + b, 30, 9); text(ctx, 'SATE', 20, 35 + b, P.red, 1, 1);
  text(ctx, 'SATE', 20, 35 + b, P.red, 1);
  R(ctx, P.iron, 9, 24 + b, 46, 4);                               // counter edge / pot
  R(ctx, P.yellow, 14, 20 + b, 8, 4); R(ctx, P.orange, 26, 19 + b, 8, 5); R(ctx, P.gold, 38, 20 + b, 8, 4);
  // wheels
  for (const wx of [1, 51]) { blob(ctx, wx + 6, 47, 6.5, 8, (x, y, dx, dy) => (dx * dx + dy * dy > 0.5 ? P.ink : P.iron)); }
  // push handle
  R(ctx, P.trunkHi, 14, 50 + b, 36, 3); R(ctx, P.ink, 14, 53 + b, 36, 1);
  outline(c, P.ink);
  return c;
}

export default {
  build() {
    const frames = [{ canvas: bajaj(0) }, { canvas: bajaj(1) }, { canvas: bajaj(0, 'l') }, { canvas: bajaj(0, 'r') },
      { canvas: moto(0) }, { canvas: moto(1) }, { canvas: cart(0) }, { canvas: cart(1) }];
    frames.forEach((f) => { f.duration = 120; });
    const tags = [{ name: 'bajaj_run', from: 0, to: 1 }, { name: 'bajaj_blink_l', from: 2, to: 2 }, { name: 'bajaj_blink_r', from: 3, to: 3 },
      { name: 'moto_run', from: 4, to: 5 }, { name: 'cart', from: 6, to: 7 }];
    return pack('vehicles', frames, tags, 360);
  },
};
