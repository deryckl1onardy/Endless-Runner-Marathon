// Code-drawn pixel runner, three-quarter REAR view, 48x68 frames, feet on row 66 (row 67 = outline).
// Every frame is composed pixel by pixel from a pose; the same builder yields every tag.
// Slide uses its own low, legs-forward drawing (toward the road's upper-right).
import { P } from '../palette.js';
import { mk, R, px, limb, outline, text, pack } from './draw.js';

const W = 48, H = 68;
const TAU = Math.PI * 2;
const CX = 24;
const FOOT = 63;          // ankle row of a standing foot (shoe occupies rows 63..66)

function shoe(ctx, sx, ay, sole) {
  if (sole) {
    // kicked-up foot: the sole faces the camera
    R(ctx, P.teal, sx, ay, 9, 5);
    R(ctx, P.white, sx + 1, ay + 1, 7, 3);
    R(ctx, P.yellow, sx + 3, ay + 2, 3, 1);
  } else {
    R(ctx, P.teal, sx, ay, 9, 3);
    R(ctx, P.orange, sx, ay, 9, 1);
    R(ctx, P.yellow, sx + 3, ay + 1, 3, 1);       // heel tab
    R(ctx, P.white, sx, ay + 3, 9, 1);
  }
}

function drawLeg(ctx, hx, hipY, leg, side) {
  const ay = FOOT + leg.ay;
  const ax = hx + leg.ax;
  const ky = Math.round((hipY + ay) / 2) + 1 + leg.ky;
  const kx = hx + leg.kx;
  limb(ctx, P.skinDk, hx - side, hipY + 1, kx - side, ky, 6);
  limb(ctx, P.skin, hx, hipY, kx, ky, 6);
  limb(ctx, P.skinDk, kx - side, ky, ax - side, ay - 1, 5);
  limb(ctx, P.skin, kx, ky, ax, ay - 1, 5);
  px(ctx, P.skinHi, hx + 1, hipY + 2); px(ctx, P.skinHi, hx + 1, hipY + 3);
  shoe(ctx, ax - 4, ay, leg.sole);
}

function drawArm(ctx, sx, sy, out, arm) {
  let ex, ey, hx, hy;
  if (arm.t === 'up')        { ex = sx + out * 4; ey = sy - 3; hx = sx + out * 7; hy = sy - 12; }
  else if (arm.t === 'out')  { ex = sx + out * 7; ey = sy + 3; hx = sx + out * 14; hy = sy + 2 + (arm.dy || 0); }
  else if (arm.t === 'knee') { ex = sx + out * 4; ey = sy + 9; hx = sx + out * 1; hy = sy + 19; }
  else {
    const a = arm.a || 0;
    ex = sx + out * 3; ey = sy + 9 - (a > 0 ? 2 : 0);
    hx = sx + out * (a > 0 ? 4 : 3); hy = sy + 16 - 6 * a;
  }
  const o = out > 0 ? 0 : 1;
  limb(ctx, P.skinDk, sx, sy, ex, ey, 4);
  limb(ctx, P.skin, sx + o, sy, ex + o, ey, 3);
  limb(ctx, P.skinDk, ex, ey, hx, hy, 4);
  limb(ctx, P.skin, ex + o, ey, hx + o, hy, 3);
  R(ctx, P.skinHi, hx - 2, hy - 2, 4, 4);
}

// hy = top row of the hair; head + neck span 18 rows.
function drawHead(ctx, hx, hy, tail = 0) {
  const hair = P.ink, hairHi = P.brown;
  const rows = [[-4, 3], [-6, 5], [-7, 6], [-8, 7], [-8, 7], [-8, 7], [-8, 7]];
  rows.forEach(([a, b], i) => R(ctx, hair, hx + a, hy + i, b - a + 1, 1));
  for (const [dx, dy] of [[-5, 1], [-1, 1], [3, 2], [-6, 4], [0, 3], [5, 4], [-3, 5], [2, 6], [-7, 6]]) px(ctx, hairHi, hx + dx, hy + dy);
  // red headband + knot tail (tail lengthens when sprinting)
  R(ctx, P.red, hx - 8, hy + 7, 16, 3);
  R(ctx, '#f06a58', hx - 7, hy + 7, 8, 1);
  R(ctx, P.red, hx + 8, hy + 8, 3 + tail, 1);
  R(ctx, P.red, hx + 9, hy + 9, 3 + tail, 1);
  R(ctx, P.red, hx + 9 + tail, hy + 10, 2, 1);
  px(ctx, P.red, hx + 11, hy + 7);
  // ears + nape hair
  R(ctx, P.skin, hx - 9, hy + 10, 1, 3);
  R(ctx, P.skinDk, hx + 8, hy + 10, 1, 3);
  R(ctx, hair, hx - 8, hy + 10, 16, 4);
  R(ctx, hair, hx - 6, hy + 14, 12, 1);
  for (const dx of [-6, -3, 0, 3, 6]) px(ctx, hairHi, hx + dx, hy + 11);
  // neck
  R(ctx, P.skinDk, hx - 3, hy + 15, 6, 3);
  R(ctx, P.skin, hx - 2, hy + 15, 3, 2);
}

function drawBib(ctx, bx, by) {
  R(ctx, P.red, bx, by, 15, 13);
  R(ctx, '#fff1c9', bx + 1, by + 1, 13, 11);
  text(ctx, '087', bx + 2, by + 4, P.ink);
  px(ctx, P.ink, bx, by); px(ctx, P.ink, bx + 14, by); px(ctx, P.ink, bx, by + 12); px(ctx, P.ink, bx + 14, by + 12);
}

function drawTorso(ctx, tx, ub) {
  const top = 18 + ub;
  R(ctx, P.skin, tx - 11, top, 4, 4);
  R(ctx, P.skinDk, tx + 8, top, 4, 4);
  R(ctx, P.wall, tx - 7, top, 4, 3);
  R(ctx, P.white, tx + 3, top, 4, 3);
  R(ctx, P.skin, tx - 3, top - 1, 6, 3);
  R(ctx, P.white, tx - 10, top + 3, 20, 14);
  R(ctx, P.white, tx - 9, top + 17, 18, 3);
  R(ctx, P.wallSh, tx - 10, top + 3, 2, 14);
  R(ctx, P.wallSh, tx - 9, top + 17, 1, 3);
  R(ctx, P.wall, tx + 8, top + 3, 2, 14);
  drawBib(ctx, tx - 7, top + 5);
}

function drawShorts(ctx, ub) {
  const top = 37 + ub;
  R(ctx, P.maroon, 14, top, 20, 10);
  R(ctx, P.maroonHi, 28, top, 6, 10);
  R(ctx, P.ink, 23, top + 5, 2, 5);
  R(ctx, P.red, 14, top, 20, 1);
}

// pose: {bob, crouch, lean, hd, tail, legL, legR, armL, armR}
function drawRunner(ctx, pz) {
  const ub = (pz.bob || 0) + (pz.crouch || 0);
  const lean = pz.lean || 0;
  const tx = CX + lean;
  const hipY = 46 + ub;
  drawLeg(ctx, CX - 5, hipY, pz.legL, -1);
  drawLeg(ctx, CX + 5, hipY, pz.legR, 1);
  drawShorts(ctx, ub);
  const aL = pz.armL, aR = pz.armR;
  const behindL = aL.t === 'swing' && aL.a > 0.3, behindR = aR.t === 'swing' && aR.a > 0.3;
  const sy = 20 + ub;
  if (behindL) drawArm(ctx, tx - 9, sy, -1, aL);
  if (behindR) drawArm(ctx, tx + 8, sy, 1, aR);
  drawTorso(ctx, tx, ub);
  if (!behindL) drawArm(ctx, tx - 9, sy, -1, aL);
  if (!behindR) drawArm(ctx, tx + 8, sy, 1, aR);
  drawHead(ctx, CX + Math.round(lean * 0.8), 2 + ub + (pz.hd || 0), pz.tail || 0);
}

// Low slide: runner leaning back, legs shooting forward (up-right on screen), one hand trailing.
function drawSlide(ctx, k) {
  const bob = k === 1 ? 1 : 0;
  // legs first (they are behind the body, away from the camera)
  limb(ctx, P.skinDk, 25, 58 + bob, 40, 49 + bob, 6);
  limb(ctx, P.skin, 25, 57 + bob, 40, 48 + bob, 6);
  limb(ctx, P.skinDk, 23, 61, 38, 56, 6);
  limb(ctx, P.skin, 23, 60, 38, 55, 6);
  for (const [ex, ey] of [[41, 48 + bob], [39, 55]]) {
    R(ctx, P.orange, ex - 3, ey - 4, 8, 2);
    R(ctx, P.teal, ex - 3, ey - 2, 8, 5);
    R(ctx, P.white, ex + 5, ey - 4, 1, 7);
    R(ctx, P.yellow, ex - 1, ey - 1, 3, 1);
  }
  // shorts
  R(ctx, P.maroon, 12, 52 + bob, 19, 11);
  R(ctx, P.maroonHi, 26, 52 + bob, 5, 11);
  R(ctx, P.red, 12, 52 + bob, 19, 1);
  // trailing hand on the ground
  limb(ctx, P.skinDk, 11, 46 + bob, 7, 55, 4);
  limb(ctx, P.skin, 12, 46 + bob, 8, 55, 3);
  R(ctx, P.skinHi, 5, 55, 5, 4);
  // torso: stack of rows leaning back and up-left
  for (let i = 0; i < 14; i++) {
    const y = 51 + bob - i, x0 = 12 - Math.round(i * 0.55);
    R(ctx, P.white, x0, y, 18, 1);
    R(ctx, P.wallSh, x0, y, 2, 1);
    R(ctx, P.wall, x0 + 16, y, 2, 1);
    if (i >= 3 && i <= 11) {
      const edge = i === 3 || i === 11;
      R(ctx, P.red, x0 + 3, y, 11, 1);
      if (!edge) R(ctx, '#fff1c9', x0 + 4, y, 9, 1);
      if (i === 6 || i === 8) R(ctx, P.ink, x0 + 5, y, 2, 1), R(ctx, P.ink, x0 + 8, y, 2, 1), R(ctx, P.ink, x0 + 11, y, 1, 1);
    }
  }
  // shoulders + forward arm
  R(ctx, P.skin, 4, 38 + bob, 5, 4);
  R(ctx, P.skinDk, 21, 38 + bob, 5, 4);
  limb(ctx, P.skinDk, 24, 41 + bob, 34, 43 + bob, 4);
  limb(ctx, P.skin, 24, 40 + bob, 34, 42 + bob, 3);
  R(ctx, P.skinHi, 33, 41 + bob, 4, 4);
  // head tucked low between the shoulders
  drawHead(ctx, 13, 22 + bob + (k === 2 ? 1 : 0), 1);
}

const leg = (lift = 0, spread = 0, tuck = 0, bend = 0) => ({
  ax: Math.round(spread * 1.5), ay: -Math.round(lift * 8 + tuck * 12),
  kx: Math.round(spread * 0.9) + bend, ky: -Math.round(lift * 3 + tuck * 5),
  sole: lift > 0.35 || tuck > 0.4,
});
const swing = (a) => ({ t: 'swing', a });

function runPose(i, n, k = 1) {
  const f = (i / n) * TAU;
  const s = Math.sin(f);
  return {
    bob: Math.abs(s) < 0.5 ? 1 : 0, lean: 0,
    hd: k > 1 ? 2 : 0, crouch: k > 1 ? 2 : 0, tail: k > 1 ? 3 : 0,
    legL: leg(Math.max(0, s) * k, s > 0 ? 1 : -1), legR: leg(Math.max(0, -s) * k, -s > 0 ? -1 : 1),
    armL: swing(Math.max(-1, Math.min(1, s * k))), armR: swing(Math.max(-1, Math.min(1, -s * k))),
  };
}

const IDLE_ARM = { t: 'swing', a: -0.1 };
const TAGS = {
  run: () => [0, 1, 2, 3, 4, 5].map((i) => runPose(i, 6)),
  sprint: () => [0, 1, 2, 3, 4, 5].map((i) => runPose(i, 6, 1.5)),
  idle: () => [0, 0, 1, 1].map((b, i) => ({
    bob: b, hd: i === 3 ? 1 : 0, legL: leg(0, -1), legR: leg(0, 1), armL: IDLE_ARM, armR: IDLE_ARM,
  })),
  lane_l: () => [-4, -5].map((l, i) => ({ bob: i, lean: l, legL: leg(0.4, -2), legR: leg(0, 1), armL: swing(-0.6), armR: swing(0.6) })),
  lane_r: () => [4, 5].map((l, i) => ({ bob: i, lean: l, legL: leg(0, -1), legR: leg(0.4, 2), armL: swing(0.6), armR: swing(-0.6) })),
  // jump: knees driven up, shoes kicked up behind, both arms thrown high
  jump_up: () => [{ bob: -1, legL: leg(0.3, -1.5, 0.5), legR: leg(0, 1.5, 0.9), armL: { t: 'up' }, armR: { t: 'up' } }],
  jump_air: () => [0, 1].map((i) => ({ bob: -2, tail: 2, legL: leg(0, -2.2 - i * 0.5, 1.0), legR: leg(0, 2.2 + i * 0.5, 1.0), armL: { t: 'up' }, armR: { t: 'up' } })),
  fall: () => [0, 1].map((i) => ({ bob: -1, tail: 3, legL: leg(0.2, -2.5, 0.35), legR: leg(0.2, 2.5, 0.35), armL: { t: 'out', dy: -4 - i }, armR: { t: 'out', dy: -4 - i } })),
  land: () => [9, 5].map((c, i) => ({ crouch: c, hd: 2, legL: leg(0, -3 + i, 0, -3), legR: leg(0, 3 - i, 0, 3), armL: swing(-0.8), armR: swing(-0.8) })),
  slide: () => [0, 1, 2],
  stumble: () => [
    { bob: 1, lean: -5, hd: 2, legL: leg(0.9, -2), legR: leg(0, 2), armL: { t: 'out', dy: -7 }, armR: { t: 'up' } },
    { bob: 2, lean: -6, hd: 4, legL: leg(0.5, -3), legR: leg(0.2, 3), armL: { t: 'up' }, armR: { t: 'out', dy: -5 } },
    { bob: 1, lean: -2, hd: 1, legL: leg(0, -2), legR: leg(0.6, 1), armL: { t: 'out', dy: -2 }, armR: { t: 'out', dy: 3 } },
  ],
  exhausted: () => [5, 6, 6, 5].map((c, i) => ({ crouch: c, hd: 4, bob: i === 2 ? 1 : 0, legL: leg(0, -2, 0, -1), legR: leg(0, 2, 0, 1), armL: { t: 'knee' }, armR: { t: 'knee' } })),
  finish: () => [0, -1, -2, -1].map((b, i) => ({ bob: b, legL: leg(i === 1 ? 0.6 : 0, -1), legR: leg(i === 3 ? 0.6 : 0, 1), armL: { t: 'up' }, armR: { t: 'up' } })),
};

const DURATIONS = { run: 85, sprint: 62, idle: 260, lane_l: 90, lane_r: 90, jump_up: 120, jump_air: 110, fall: 110, land: 90, slide: 100, stumble: 120, exhausted: 230, finish: 150 };

export default {
  build() {
    const frames = [], tags = [];
    for (const [name, make] of Object.entries(TAGS)) {
      const from = frames.length;
      for (const pose of make()) {
        const [c, ctx] = mk(W, H);
        if (name === 'slide') drawSlide(ctx, pose); else drawRunner(ctx, pose);
        outline(c, P.ink);
        frames.push({ canvas: c, duration: DURATIONS[name] || 100 });
      }
      tags.push({ name, from, to: frames.length - 1 });
    }
    return pack('runner', frames, tags, 576);
  },
};
