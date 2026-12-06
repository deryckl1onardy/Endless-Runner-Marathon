// Street people and birds. Every frame set is an animation that is on screen from frame one.
// cheer / cheer2 / cheer3 (4): spectators with bibs and caps; vendor (2): fanning a tray;
// walk / walk2 (4): pedestrians in profile (heading right; the game mirrors them); pigeons.
import { P } from '../palette.js';
import { mk, R, px, blob, outline, text, poly, pack } from './draw.js';

const SKIN = [[P.skin, P.skinDk, P.skinHi], ['#9a6038', '#774523', P.skin], [P.skinHi, P.skin, '#e8b784']];

function head(ctx, cx, y, sk, cap, hair) {
  R(ctx, sk[1], cx - 4, y + 2, 9, 8);
  R(ctx, sk[0], cx - 4, y + 2, 8, 8);
  R(ctx, sk[2], cx - 3, y + 3, 2, 2);
  R(ctx, P.ink, cx - 2, y + 5, 1, 2); R(ctx, P.ink, cx + 1, y + 5, 1, 2);        // eyes
  R(ctx, P.maroon, cx - 1, y + 8, 3, 1);                                         // mouth, open and cheering
  if (cap) { R(ctx, cap, cx - 5, y, 11, 4); R(ctx, cap, cx - 5, y + 3, 14, 1); R(ctx, P.white, cx - 5, y + 1, 11, 1); }
  else R(ctx, hair, cx - 5, y, 11, 3);
}

// spectator: arms raised alternately, knees bob. v: variant
function cheer(f, v) {
  const [c, ctx] = mk(26, 42);
  const shirt = [P.red, P.teal, P.pink][v], shirt2 = [P.maroon, '#1d7266', P.pinkDk][v];
  const cap = [P.white, P.yellow, null][v], hair = [P.ink, P.ink, P.brown][v];
  const sk = SKIN[v];
  const bob = [0, 1, 0, 1][f], armUp = [0, 1, 1, 0][f];
  const cx = 13;
  // legs
  R(ctx, v === 2 ? P.pinkDk : P.iron, cx - 5, 30 + bob, 4, 9 - bob); R(ctx, P.iron, cx + 1, 30 + bob, 4, 9 - bob);
  R(ctx, P.ink, cx - 6, 39, 6, 3); R(ctx, P.ink, cx + 1, 39, 6, 3);
  // torso + bib
  R(ctx, shirt2, cx - 6, 14 + bob, 13, 17); R(ctx, shirt, cx - 6, 14 + bob, 11, 17);
  R(ctx, P.white, cx - 4, 17 + bob, 9, 8); text(ctx, v === 1 ? '08' : '17', cx - 3, 19 + bob, P.ink, 0);
  // arms
  const arm = (ax, up, flip) => {
    if (up) { R(ctx, sk[0], ax, 1 + bob, 3, 14); R(ctx, sk[2], ax, 0 + bob, 4, 3); }
    else { R(ctx, sk[1], ax + (flip ? 1 : -1), 16 + bob, 3, 11); R(ctx, sk[0], ax + (flip ? 1 : -1), 26 + bob, 3, 3); }
  };
  arm(cx - 9, armUp === 1, false); arm(cx + 7, armUp === 0, true);
  head(ctx, cx, 4 + bob, sk, cap, hair);
  outline(c, P.ink);
  return c;
}

function vendor(f) {
  const [c, ctx] = mk(30, 46);
  const cx = 14;
  R(ctx, P.iron, cx - 5, 32, 4, 11); R(ctx, P.iron, cx + 1, 32, 4, 11);
  R(ctx, P.ink, cx - 6, 42, 6, 3); R(ctx, P.ink, cx + 1, 42, 6, 3);
  R(ctx, P.shutterDk, cx - 7, 14, 15, 19); R(ctx, P.shutter, cx - 7, 14, 12, 19);       // shirt
  R(ctx, P.wallHi, cx - 5, 22, 11, 12); R(ctx, P.wallSh, cx - 5, 31, 11, 2);            // apron
  head(ctx, cx, 4, SKIN[1], P.ink, P.ink);
  R(ctx, P.ink, cx - 5, 3, 11, 2); R(ctx, P.yellow, cx - 3, 1, 7, 1);                   // songkok-style cap
  // fanning arm
  const ay = f ? 10 : 16;
  R(ctx, SKIN[1][0], cx + 7, ay, 3, 8); R(ctx, SKIN[1][1], cx + 7, ay, 1, 8);
  R(ctx, P.wallHi, cx + 8, ay - 6, 9, 7); R(ctx, P.red, cx + 8, ay - 6, 9, 1); R(ctx, P.wallSh, cx + 8, ay, 9, 1);   // fan
  R(ctx, SKIN[1][0], cx - 10, 17, 3, 12);
  outline(c, P.ink);
  return c;
}

// profile walker heading right
function walk(f, v) {
  const [c, ctx] = mk(22, 44);
  const shirt = [P.orange, P.leaf][v], pants = [P.iron, P.maroon][v], sk = SKIN[v === 0 ? 1 : 2];
  const bob = [0, 1, 0, 1][f];
  const sw = [-4, 0, 4, 0][f], sw2 = [4, 0, -4, 0][f];
  const cx = 11;
  const leg = (dx, c2) => { R(ctx, c2, cx - 2 + dx, 28 + bob, 4, 10); R(ctx, P.ink, cx - 2 + dx + (dx > 0 ? 1 : 0), 38, 6, 3); };
  leg(sw2, P.ink); leg(sw, pants);
  R(ctx, v ? P.leafDk : P.orangeDk, cx - 4, 13 + bob, 9, 16); R(ctx, shirt, cx - 4, 13 + bob, 7, 16);
  R(ctx, sk[0], cx - 2 + sw / 2, 17 + bob, 3, 10);                                   // arm swings opposite
  R(ctx, sk[0], cx - 3, 4 + bob, 8, 9); R(ctx, sk[1], cx + 2, 4 + bob, 3, 9); R(ctx, P.ink, cx - 3, 3 + bob, 8, 3);
  R(ctx, P.ink, cx + 2, 8 + bob, 1, 1);
  if (v) { R(ctx, P.pink, cx - 3, 2 + bob, 8, 2); }                                   // headscarf
  outline(c, P.ink);
  return c;
}

const PG = '#bdb4c6', PG_LT = '#f3eee8', PG_DK = '#5e5466';
function pigeonPeck(f) {
  const [c, ctx] = mk(16, 14);
  const dip = f;
  blob(ctx, 8, 8, 6, 4, (x, y, dx, dy) => (dy > 0.3 ? PG_LT : dx > 0.2 ? PG_DK : PG));
  R(ctx, P.white, 6, 8, 5, 1);                                     // wing bar
  R(ctx, PG_DK, 12, 8, 3, 2);                                      // tail
  // head: up or pecking down
  if (!dip) { R(ctx, PG, 2, 2, 4, 4); R(ctx, P.teal, 3, 5, 3, 1); R(ctx, P.orange, 0, 3, 2, 1); px(ctx, P.ink, 3, 3); R(ctx, PG, 3, 6, 2, 2); }
  else { R(ctx, PG, 1, 6, 4, 4); R(ctx, P.teal, 3, 7, 2, 1); R(ctx, P.orange, 0, 9, 2, 1); px(ctx, P.ink, 2, 7); }
  R(ctx, P.orangeDk, 7, 12, 1, 2); R(ctx, P.orangeDk, 10, 12, 1, 2);
  outline(c, P.ink);
  return c;
}

function pigeonFly(f) {
  const [c, ctx] = mk(34, 26);
  const tip = [-10, -2, 6, -2][f];                                  // wing tip height: up, mid, down, mid
  // far-side wing first, then body, then near-side wing, so the body sits between them
  const wing = (s, front) => {
    const sx = 17 + s * 2;
    const tipx = 17 + s * 15, tipy = 13 + tip;
    poly(ctx, PG_DK, [[sx, 11], [tipx, tipy], [tipx - s * 2, tipy + 4], [sx + s * 2, 17]]);
    poly(ctx, front ? PG : PG_DK, [[sx, 11], [17 + s * 11, 13 + tip * 0.8 - 1], [17 + s * 9, 13 + tip * 0.7 + 4], [sx + s * 1, 16]]);
    // pale lining along the leading edge
    poly(ctx, PG_LT, [[sx, 12], [17 + s * 9, 13 + tip * 0.75], [17 + s * 8, 13 + tip * 0.75 + 2], [sx, 14]]);
  };
  wing(-1, false);
  blob(ctx, 17, 14, 7, 4, (x, y, dx, dy) => (dy > 0.25 ? PG_LT : dx > 0.4 ? PG_DK : PG));
  R(ctx, PG_DK, 8, 14, 5, 2);                                       // tail
  R(ctx, PG, 22, 10, 5, 5); R(ctx, P.teal, 22, 13, 3, 2);           // head + glossy neck
  px(ctx, P.ink, 25, 11); R(ctx, P.orange, 27, 12, 3, 1);
  wing(1, true);
  outline(c, P.ink);
  return c;
}

export default {
  build() {
    const frames = [], tags = [];
    const add = (name, cvs, dur) => { const from = frames.length; cvs.forEach((cv) => frames.push({ canvas: cv, duration: dur })); tags.push({ name, from, to: frames.length - 1 }); };
    for (let v = 0; v < 3; v++) add(v ? `cheer${v + 1}` : 'cheer', [0, 1, 2, 3].map((f) => cheer(f, v)), 170);
    add('vendor', [0, 1].map(vendor), 220);
    add('walk', [0, 1, 2, 3].map((f) => walk(f, 0)), 150);
    add('walk2', [0, 1, 2, 3].map((f) => walk(f, 1)), 150);
    add('pigeon_peck', [0, 1].map(pigeonPeck), 220);
    add('pigeon_fly', [0, 1, 2, 3].map(pigeonFly), 90);
    return pack('crowd', frames, tags, 400);
  },
};
