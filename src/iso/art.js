// Code-drawn pixel sprites for the diorama: the iso runner, people, birds, cat, cyclist, coin, es teh, lamp, small boxes.
// Everything is drawn at the world's pixel density (1.75 m person = ~26 px) so nothing mixes pixel scales.
// Each builder returns {canvas, ox, oy} where (ox, oy) is the offset from the ground contact point to the canvas corner.
import { S, HM } from './cfg.js';
import { getSheet, getFrame } from '../sprites/atlas-loader.js';
import { cv, R, pxl, outlined, wallLeft, wallRight, topFace, hash, recolorTeal } from './gfx.js';
import { PI, mul, css } from './palette.js';

const cache = new Map();
const memo = (k, f) => { let v = cache.get(k); if (!v) { v = f(); cache.set(k, v); } return v; };

function limb(x, col, x0, y0, x1, y1, t = 2) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 + 1;
  x.fillStyle = col;
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    x.fillRect(Math.round(x0 + (x1 - x0) * k - t / 2 + 0.01), Math.round(y0 + (y1 - y0) * k - t / 2 + 0.01), t, t);
  }
}

// -------------------------------------------------------------------------------------------------------------
// RUNNER: three-quarter rear view, running toward the upper-right. 30x36 frame, feet land on row 31.
const RW = 30, RH = 36, RFOOT = 31;
function shoe(x, fx, fy) { R(x, PI.white, fx - 2, fy, 5, 2); R(x, PI.teal, fx - 2, fy + 1, 5, 1); R(x, PI.yellow, fx - 1, fy, 1, 1); }

function drawRunner(p) {
  const [c, x] = cv(RW, RH);
  const hx = 14 + (p.lean || 0), hy = p.hipY ?? 21;      // hip
  const sx = hx + (p.lean || 0) * 0.6, sy = hy - 10;      // shoulder line
  // legs (back leg first)
  const legs = p.legs || [[-2, 10], [2, 10]];
  const order = [0, 1];
  for (const i of order) {
    const [fx, fy] = legs[i];
    const col = i === 0 ? PI.skinDk : PI.skin;
    const kx = hx + (i ? 1 : -1) + fx * 0.35, ky = hy + 4 + (p.kneeUp?.[i] || 0);
    limb(x, col, hx + (i ? 1.5 : -1.5), hy + 1, kx, ky, 3);
    limb(x, col, kx, ky, hx + fx, hy + fy - 1, 3);
    shoe(x, Math.round(hx + fx), Math.round(hy + fy - 1));
  }
  // far arm (behind torso)
  const arms = p.arms || [[-5, 6], [5, -4]];
  limb(x, PI.skinDk, sx - 3, sy + 1, sx + arms[0][0] * 0.5 - 3, sy + 4, 2);
  limb(x, PI.skinDk, sx + arms[0][0] * 0.5 - 3, sy + 4, sx + arms[0][0] - 3, sy + arms[0][1] + 3, 2);
  // torso + shorts
  R(x, PI.tealDk ?? '#23796d', hx - 3, sy, 7, 11);
  R(x, PI.teal, hx - 3, sy, 5, 11);
  R(x, PI.white, hx - 1, sy + 3, 2, 1);
  R(x, PI.maroon, hx - 3, hy - 1, 7, 4);
  R(x, PI.maroonHi, hx - 3, hy - 1, 4, 1);
  // near arm
  limb(x, PI.skin, sx + 3, sy + 1, sx + arms[1][0] * 0.5 + 3, sy + 4, 2);
  limb(x, PI.skin, sx + arms[1][0] * 0.5 + 3, sy + 4, sx + arms[1][0] + 3, sy + arms[1][1] + 3, 2);
  R(x, PI.skinHi, Math.round(sx + arms[1][0] + 3), Math.round(sy + arms[1][1] + 3), 2, 2);
  // head: hair seen from behind, red headband whose knot trails back (down-left)
  const hdx = sx + (p.headDx || 0), hdy = sy - 8 + (p.headDy || 0);
  R(x, PI.skinDk, hdx - 1, hdy + 5, 3, 3);                   // neck
  R(x, PI.ink, hdx - 3, hdy, 7, 7);
  R(x, PI.ink, hdx - 2, hdy - 1, 5, 1);
  R(x, PI.brown, hdx - 2, hdy + 1, 2, 1); R(x, PI.brown, hdx + 1, hdy + 3, 2, 1);
  R(x, PI.red, hdx - 3, hdy + 4, 7, 2);
  R(x, '#f06a58', hdx - 3, hdy + 4, 3, 1);
  R(x, PI.red, hdx - 5, hdy + 5, 2, 1); R(x, PI.red, hdx - 6, hdy + 6, 2, 1);
  R(x, PI.skin, hdx + 3, hdy + 3, 1, 2);                     // ear
  return outlined(c, PI.ink);
}

const LEG = {
  stand: [[-2, 10], [2, 10]],
  a: [[5, 8], [-5, 10]], b: [[2, 6], [-1, 10]], c: [[-5, 10], [5, 8]], d: [[-1, 10], [2, 6]],
};
const POSES = {
  idle: { legs: LEG.stand, arms: [[-3, 8], [3, 8]] },
  run0: { legs: LEG.a, arms: [[3, -3], [-5, 7]], lean: 1 },
  run1: { legs: LEG.b, arms: [[0, 3], [0, 3]], lean: 1, hipY: 20 },
  run2: { legs: LEG.c, arms: [[-5, 7], [3, -3]], lean: 1 },
  run3: { legs: LEG.d, arms: [[0, 3], [0, 3]], lean: 1, hipY: 20 },
  sprint0: { legs: [[7, 7], [-6, 10]], arms: [[5, -5], [-6, 7]], lean: 3, headDx: 1, headDy: 1 },
  sprint1: { legs: [[3, 5], [-2, 10]], arms: [[1, 2], [-1, 2]], lean: 3, hipY: 19, headDx: 1, headDy: 1 },
  sprint2: { legs: [[-6, 10], [7, 7]], arms: [[-6, 7], [5, -5]], lean: 3, headDx: 1, headDy: 1 },
  sprint3: { legs: [[-2, 10], [3, 5]], arms: [[-1, 2], [1, 2]], lean: 3, hipY: 19, headDx: 1, headDy: 1 },
  jump_up: { legs: [[5, 5], [-2, 8]], kneeUp: [-2, -4], arms: [[-4, -8], [5, -9]], hipY: 20, lean: 1 },
  jump_air: { legs: [[5, 4], [1, 5]], kneeUp: [-3, -5], arms: [[-5, -9], [6, -8]], hipY: 19, lean: 1 },
  fall: { legs: [[4, 9], [-2, 10]], arms: [[-6, -4], [6, -3]], hipY: 20, lean: 1 },
  land: { legs: [[-3, 8], [3, 8]], arms: [[-4, 6], [4, 6]], hipY: 23, lean: 2, headDy: 1 },
  stumble: { legs: [[6, 6], [-3, 10]], arms: [[-6, -6], [7, 0]], lean: 4, headDx: 2, headDy: 2 },
  finish: { legs: LEG.stand, arms: [[-6, -9], [6, -9]], lean: 0 },
};

function drawSlide() {
  const [c, x] = cv(RW, RH);
  // low figure sliding toward the upper-right: head back-left, legs forward-right
  limb(x, PI.skin, 15, 27, 27, 21, 3); shoe(x, 27, 19); limb(x, PI.skinDk, 14, 29, 26, 25, 3); shoe(x, 26, 23);
  R(x, PI.maroon, 11, 24, 6, 6);
  limb(x, PI.teal, 6, 22, 12, 26, 6); R(x, PI.white, 8, 23, 1, 1);
  limb(x, PI.skin, 9, 25, 15, 30, 2);
  R(x, PI.skinDk, 3, 20, 3, 3);
  R(x, PI.ink, 1, 17, 7, 6); R(x, PI.ink, 2, 16, 5, 1);
  R(x, PI.red, 1, 21, 7, 2); R(x, PI.red, 0, 22, 1, 2);
  return outlined(c, PI.ink);
}

export function runnerFrame(tag, step = 0) {
  return memo('runner:' + tag + step, () => {
    let key = tag;
    if (tag === 'run' || tag === 'sprint') key = tag + (step & 3);
    if (tag === 'lane_l' || tag === 'lane_r') key = 'run' + (step & 3);
    const canvas = key === 'slide' ? drawSlide() : drawRunner({ ...POSES[key] || POSES.idle, ...(tag === 'lane_l' ? { lean: 0, headDx: -1 } : tag === 'lane_r' ? { lean: 3, headDx: 1 } : {}) });
    return { canvas, ox: -(14 + 1), oy: -(RFOOT + 3) };       // foot contact point is (14, 31) + outline margin
  });
}

// -------------------------------------------------------------------------------------------------------------
// PEOPLE: 12x28, feet on row 27, centred on column 6. dir: 'b' (walking away = up-right: back view) | 'f' (toward us).
const SHIRTS = [PI.red, PI.teal, PI.yellow, PI.pink, PI.white, PI.orange, PI.shutter, PI.maroonHi];
const PANTS = [PI.iron, PI.maroon, PI.brown, '#5b4f3e', PI.ochreSh];
const HAIR = [PI.ink, PI.ink, PI.brown, PI.maroon];

export function personFrame({ v = 0, dir = 'b', frame = 0, act = 'walk', bib = false, acc = '' }) {
  return memo(`p${v}${dir}${frame}${act}${bib}${acc}`, () => {
    if (getSheet('iso_npc')) {
      const name = act === 'cheer' ? 'cheer_' + (frame & 1)
        : act === 'fan' ? 'fan_' + (frame & 1)
        : (dir === 'b' ? 'walk_b_' : 'walk_f_') + (frame & 3);
      return { canvas: recolorTeal(getFrame('iso_npc', name), SHIRTS[v % SHIRTS.length]), ox: -16, oy: -38 };
    }
    const [c, x] = cv(12, 28);
    const sh = SHIRTS[v % SHIRTS.length], pa = PANTS[(v >> 1) % PANTS.length], hair = HAIR[v % HAIR.length];
    const skin = v % 3 === 0 ? PI.skin : v % 3 === 1 ? PI.skinHi : PI.skinDk;
    const sw = act === 'walk' ? [0, 2, 0, -2][frame & 3] : 0;
    const bob = act === 'walk' && (frame & 1) ? 1 : 0;
    // legs
    R(x, pa, 3, 17 + bob, 3, 10 - bob); R(x, mul(pa, 0.8) && PI.ink, 3, 26, 3, 1);
    R(x, pa, 6, 17 + bob, 3, 10 - bob); R(x, PI.ink, 6, 26, 3, 1);
    if (sw > 0) { R(x, pa, 3, 17 + bob, 3, 8); R(x, skin, 3, 25, 3, 1); R(x, PI.ink, 3, 26 - 2, 3, 0); }
    if (sw < 0) { R(x, pa, 6, 17 + bob, 3, 8); R(x, skin, 6, 25, 3, 1); }
    // torso
    R(x, sh, 2, 8 + bob, 8, 9); R(x, mul(sh, 0.82) && PI.iron, 2, 8 + bob, 0, 0);
    x.fillStyle = css(mul(sh, 0.82)); x.fillRect(8, 8 + bob, 2, 9);
    if (bib) { R(x, PI.orange, 3, 9 + bob, 5, 6); R(x, PI.white, 4, 11 + bob, 3, 1); R(x, PI.white, 5, 13 + bob, 1, 1); }
    // arms
    if (act === 'cheer') {
      const up = frame & 1;
      R(x, skin, 0, up ? 1 : 3, 2, 8); R(x, skin, 10, up ? 3 : 1, 2, 8);
      R(x, PI.skinHi, 0, up ? 0 : 2, 2, 2); R(x, PI.skinHi, 10, up ? 2 : 0, 2, 2);
    } else if (act === 'fan') {
      R(x, skin, 0, 10, 2, 7);
      const f = frame & 3;
      R(x, skin, 10, 8 + f, 2, 6 - f); R(x, PI.yellow, 9 + (f & 1), 6 + f, 4, 3);
    } else {
      R(x, skin, 0, 9 + bob, 2, 7 - (sw > 0 ? 1 : 0)); R(x, skin, 10, 9 + bob, 2, 7 + (sw > 0 ? 0 : -1));
    }
    // head
    R(x, skin, 3, 2 + bob, 6, 6);
    if (dir === 'b') { R(x, hair, 3, 1 + bob, 6, 6); R(x, hair, 4, 0 + bob, 4, 1); R(x, skin, 4, 7 + bob, 4, 1); }
    else {
      R(x, hair, 3, 1 + bob, 6, 3); R(x, hair, 4, 0 + bob, 4, 1);
      pxl(x, PI.ink, 4, 5 + bob); pxl(x, PI.ink, 7, 5 + bob); R(x, PI.skinDk, 5, 7 + bob, 2, 1);
    }
    if (v % 4 === 2) { R(x, PI.red, 3, 1 + bob, 6, 2); R(x, PI.white, 4, 1 + bob, 2, 1); }   // cap / hijab-free headwear variety
    if (acc.includes('hijab')) {                                              // Tanah Abang: a headscarf in a market colour, face left open
      const sc = ['#d63a2f', '#2fa896', '#dc4f8a', '#f2c52f', '#ea8420', '#efe2c8', '#548530'][(v >> 1) % 7];
      R(x, sc, 2, 0 + bob, 8, 5); R(x, sc, 2, 5 + bob, 2, 4); R(x, sc, 8, 5 + bob, 2, 4); R(x, sc, 3, 8 + bob, 6, 1);
      if (dir === 'b') R(x, sc, 3, 5 + bob, 6, 4); else { R(x, skin, 4, 3 + bob, 4, 4); pxl(x, PI.ink, 4, 5 + bob); pxl(x, PI.ink, 7, 5 + bob); }
    }
    if (acc.includes('bag')) {                                                // a shopping bag from the hand, and one on the shoulder
      const bc = ['#d63a2f', '#2fa896', '#f2c52f', '#dc4f8a', '#2c78a0'][(v >> 2) % 5];
      R(x, bc, 9, 15 + bob, 3, 7); R(x, PI.white, 9, 15 + bob, 3, 1); R(x, PI.ink, 10, 13 + bob, 1, 2);
    }
    if (acc.includes('helm')) {                                               // a site worker: hi-vis vest with reflective bands, a hard hat
      R(x, '#ea8420', 2, 8 + bob, 8, 9); R(x, '#c7650f', 8, 8 + bob, 2, 9); R(x, '#f4f0e2', 2, 12 + bob, 8, 1); R(x, '#f4f0e2', 2, 15 + bob, 8, 1);
      R(x, '#f2c52f', 2, 0 + bob, 8, 3); R(x, '#f2c52f', 1, 3 + bob, 10, 1); R(x, '#c9981f', 2, 2 + bob, 8, 1);
    }
    return { canvas: outlined(c, PI.ink), ox: -7, oy: -29 };
  });
}

// -------------------------------------------------------------------------------------------------------------
export function pigeonFrame(kind, f) {
  return memo(`pg${kind}${f}`, () => {
    const [c, x] = cv(11, 9);
    const g = '#9a8f9c', gd = '#6a5f70', gl = '#c9bcc4';
    if (kind === 'peck') {
      const dn = f & 1;
      R(x, g, 2, 3, 6, 4); R(x, gd, 2, 5, 6, 2); R(x, gl, 3, 3, 3, 1);
      R(x, gd, 0, 4, 2, 2);                                            // tail
      R(x, PI.ink, dn ? 8 : 7, dn ? 5 : 2, 1, 1); R(x, g, dn ? 7 : 7, dn ? 4 : 2, 2, 2);
      R(x, PI.orange, 9, dn ? 6 : 3, 1, 1);
      R(x, PI.skinDk, 4, 7, 1, 1); R(x, PI.skinDk, 6, 7, 1, 1);
      R(x, PI.pinkHi, 7, 4, 1, 1);
    } else {
      const up = f & 1;
      R(x, g, 3, 4, 5, 3); R(x, gl, 4, 4, 2, 1); R(x, gd, 1, 5, 2, 2);
      R(x, g, 8, 3, 2, 2); R(x, PI.orange, 10, 4, 1, 1);
      R(x, gd, 2, up ? 0 : 6, 5, 2); R(x, gl, 3, up ? 1 : 6, 3, 1);
    }
    return { canvas: outlined(c, PI.ink), ox: -6, oy: -9 };
  });
}

export function catFrame(f) {
  return memo('cat' + f, () => {
    const [c, x] = cv(12, 13);
    const o = PI.orange, od = PI.orangeDk;
    R(x, o, 2, 5, 6, 7); R(x, od, 2, 9, 6, 3); R(x, od, 3, 6, 1, 3); R(x, od, 5, 6, 1, 2);
    R(x, o, 3, 1, 5, 5); R(x, od, 3, 0, 1, 2); R(x, od, 7, 0, 1, 2);
    pxl(x, PI.ink, 4, 3); pxl(x, PI.ink, 6, 3); pxl(x, PI.pinkHi, 5, 4);
    R(x, od, 8 + (f & 1), 8 - (f & 1) * 2, 2, 5 - (f & 1) * 2); R(x, od, 8, 11, 3, 1);
    R(x, PI.white, 3, 11, 2, 1);
    return { canvas: outlined(c, PI.ink), ox: -7, oy: -14 };
  });
}

// bicycle + rider, 20x28, two pedalling frames, away (up-right) or toward (down-left)
const JERSEY = [PI.yellow, '#2fa896', '#d63a2f', '#f4f0e2', '#ea8420'];
export function cyclistFrame(dir, f, v = 0) {
  return memo(`cy${dir}${f}${v}`, () => {
    if (getSheet('iso_npc')) {
      const name = dir === 'b' ? 'cyclist_b' : 'cyclist_f';
      return { canvas: recolorTeal(getFrame('iso_npc', name), null, { bobY: -(f & 1) }), ox: -16, oy: -38 };
    }
    const [c, x] = cv(22, 30);
    const away = dir === 'b';
    // wheels (iso ellipses are skewed; a tall thin ellipse along the travel direction reads right)
    for (const wy of [away ? 21 : 25, away ? 25 : 21]) { R(x, PI.ink, 8, wy - 3, 6, 6); R(x, PI.ironHi, 9, wy - 2, 4, 4); R(x, PI.ink, 10, wy - 1, 2, 2); }
    R(x, PI.red, 9, 17, 4, 7);                                   // frame
    const pd = f & 1;
    R(x, PI.maroon, 7, 12, 3, 8 + pd); R(x, PI.maroon, 12, 12, 3, 9 - pd);   // legs
    R(x, JERSEY[v % JERSEY.length], 6, 4, 10, 9);                // shirt
    R(x, PI.skin, 5, 6, 2, 6); R(x, PI.skin, 15, 6, 2, 6);
    R(x, PI.skin, 8, 0, 6, 6); R(x, away ? PI.ink : PI.ink, 8, 0, 6, away ? 4 : 2);
    if (!away) { pxl(x, PI.ink, 9, 3); pxl(x, PI.ink, 12, 3); }
    R(x, PI.iron, 5, 11, 12, 2);
    return { canvas: outlined(c, PI.ink), ox: -12, oy: -(away ? 27 : 27) };
  });
}

export function coinFrame(f) {
  return memo('coin' + f, () => {
    const w = [7, 5, 3, 5][f & 3];
    const [c, x] = cv(9, 9);
    const o = (9 - w) >> 1;
    R(x, PI.yellow, o, 1, w, 7); R(x, '#ffe98a', o, 1, Math.max(1, w - 2), 3); R(x, PI.orangeDk, o + w - 1, 3, 1, 4);
    R(x, PI.yellow, o + 1, 0, Math.max(1, w - 2), 1); R(x, PI.orangeDk, o + 1, 8, Math.max(1, w - 2), 1);
    return { canvas: outlined(c, PI.ink), ox: -6, oy: -6 };
  });
}

export function estehSprite() {
  return memo('esteh', () => {
    const [c, x] = cv(9, 15);
    R(x, PI.glass, 1, 3, 7, 11); R(x, PI.orange, 1, 6, 7, 8); R(x, PI.orangeDk, 1, 11, 7, 3);
    R(x, PI.white, 2, 7, 2, 2); R(x, PI.white, 5, 9, 2, 2);
    R(x, PI.white, 0, 2, 9, 1);
    R(x, PI.red, 5, 0, 1, 6); R(x, PI.white, 5, 0, 1, 2); R(x, PI.red, 6, 0, 1, 1);
    return { canvas: outlined(c, PI.ink), ox: -6, oy: -17 };
  });
}

// gorengan (fried fritter): a golden crunchy cluster on a paper twist, with a bright glint that toggles between two frames
export function gorenganSprite(f = 0) {
  return memo('goreng' + (f & 1), () => {
    const [c, x] = cv(13, 11);
    R(x, PI.white, 3, 8, 7, 2); R(x, PI.wallSh, 3, 9, 7, 1);                    // paper cone
    R(x, PI.orangeDk, 1, 3, 11, 6); R(x, PI.orange, 2, 2, 9, 6);                  // fritter body
    R(x, PI.yellow, 3, 2, 4, 2); R(x, PI.yellow, 7, 4, 3, 2);                     // crisp highlights
    R(x, PI.orangeDk, 5, 5, 2, 1); R(x, PI.orangeDk, 8, 6, 2, 1);
    R(x, PI.leafHi, 9, 1, 3, 2); R(x, PI.leaf, 10, 2, 2, 1);                       // a green chilli on top
    if (f & 1) { pxl(x, PI.white, 3, 1); pxl(x, PI.white, 2, 2); pxl(x, PI.white, 4, 2); pxl(x, PI.white, 3, 3); }
    return { canvas: outlined(c, PI.ink), ox: -7, oy: -7 };
  });
}

// lamp post: 14 x 78, two lantern states (flicker is a 1-2 px change, no halo)
export function lampSprite(lit) {
  return memo('lamp' + lit, () => {
    const [c, x] = cv(16, 80);
    R(x, PI.iron, 6, 14, 3, 64); R(x, PI.ironHi, 6, 14, 1, 64);
    R(x, PI.iron, 4, 74, 7, 4); R(x, PI.ironHi, 4, 74, 7, 1);       // plinth
    R(x, PI.iron, 6, 10, 2, 5); R(x, PI.iron, 3, 13, 9, 2);
    R(x, PI.iron, 3, 3, 9, 3);                                      // lantern cap
    R(x, lit ? PI.gold : '#e7cd8e', 4, 6, 7, 7);
    if (lit === 2) R(x, PI.white, 6, 8, 3, 3);
    R(x, PI.iron, 3, 13, 9, 1);
    return { canvas: outlined(c, PI.ink), ox: -9, oy: -79 };
  });
}

// A small box prop (bench, bollard, crate, stall counter): dx lateral, dz along the road, h tall (m).
export function boxProp(dx, dz, h, cols, name) {
  return memo('box' + name, () => {
    const m = 2;
    const W = Math.ceil((dx + dz) * S) + m * 2, OY = Math.ceil((dx + dz) * S / 2 + h * HM) + m;
    const [c, x] = cv(W, OY + m + 1);
    const OX = Math.round(dx * S) + m;
    const rt = cv(Math.max(1, Math.round(dz * S)), Math.max(1, Math.round(h * HM)));
    rt[1].fillStyle = cols.right; rt[1].fillRect(0, 0, rt[0].width, rt[0].height);
    rt[1].fillStyle = cols.rightHi || cols.right; rt[1].fillRect(0, 0, rt[0].width, 1);
    const lf = cv(Math.max(1, Math.round(dx * S)), Math.max(1, Math.round(h * HM)));
    lf[1].fillStyle = cols.left; lf[1].fillRect(0, 0, lf[0].width, lf[0].height);
    lf[1].fillStyle = cols.leftHi || cols.left; lf[1].fillRect(0, 0, lf[0].width, 1);
    wallRight(x, rt[0], OX, OY);
    wallLeft(x, lf[0], OX, OY);
    const img = x.getImageData(0, 0, c.width, c.height);
    const tc = [...(cols.top || [200, 200, 200])];
    topFace(img, OX, OY, -dx, 0, 0, dz, h, () => tc);
    x.putImageData(img, 0, 0);
    return { canvas: outlined(c, PI.ink), ox: -OX - 1, oy: -OY - 1 };
  });
}
