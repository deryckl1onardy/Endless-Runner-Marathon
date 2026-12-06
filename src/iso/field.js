// The rest of the marathon field: other runners in bibs. Two kinds, split by one rule the whole game uses (warm red / orange hurts):
//   field runners (ambient, harmless) - cool singlet colours only (never red or orange), on the road edges and the kerb pavement
//   blockers (gameplay hazards)       - always red / orange singlets, each with its own silhouette and telegraph (see view.js)
// Sprites are drawn in code (16 x 32, feet on row 30, centred on column 8) and memoised; actors come from a pool.
import { S } from './cfg.js';
import { getSheet, getFrame } from '../sprites/atlas-loader.js';
import { cv, R, pxl, outlined, hash, recolorTeal } from './gfx.js';
import { PI } from './palette.js';
import { mulberry32 } from '../util/rng.js';

const memo = new Map();
const once = (k, f) => { let v = memo.get(k); if (!v) { v = f(); memo.set(k, v); } return v; };

export const SKIN = ['#f2c9a0', '#d9a273', '#a8683f', '#6e4429'];
export const SING = ['#2fa896', '#2c78a0', '#f2c52f', '#efe2c8', '#548530', '#dc4f8a', '#4a9cc0', '#a6c84a', '#f3f0e6'];       // cool / neutral only
export const HOT = ['#d63a2f', '#ea8420', '#c8321f', '#f08a2a'];                                                                // blockers only
const SHORTS = ['#2b2a28', '#3a4a6a', '#5b4f3e', '#23413a'];
const HEAD = ['none', 'cap', 'band', 'hijab'];
const mulHex = (hex, f) => { const n = parseInt(hex.slice(1), 16); return `rgb(${Math.min(255, ((n >> 16) & 255) * f) | 0},${Math.min(255, ((n >> 8) & 255) * f) | 0},${Math.min(255, (n & 255) * f) | 0})`; };

// 3 x 5 digits for the bibs
const DIG = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111'];
function digit(x, d, ox, oy, col) { const g = DIG[d]; for (let i = 0; i < 15; i++) if (g[i] === '1') pxl(x, col, ox + (i % 3), oy + ((i / 3) | 0)); }

// look: { skin, sing, short, build: 0 lean | 1 stocky, head: 0..3, num, hot }
export function racerFrame({ look, frame = 0, pose = 'run', dir = 'b', side = 1 }) {
  const L = look, key = `r${L.skin}${L.sing}${L.short}${L.build}${L.head}${L.num}${L.hot ? 1 : 0}|${frame & 3}${pose}${dir}${side}`;
  return once(key, () => {
    const sing = (L.hot ? HOT : SING)[L.sing % (L.hot ? 4 : SING.length)];
    if (!L.hot && (pose === 'idle' || pose === 'run' || pose === 'jog') && getSheet('iso_racers_cast')) {
      const arch = HEAD[L.head & 3] === 'hijab' ? 3 : L.build === 1 ? 2 : (L.num & 1);
      const name = `c${arch}_${pose === 'idle' ? 'idle' : 'run'}_${frame & 1}`;
      return { canvas: recolorTeal(getFrame('iso_racers_cast', name), sing), ox: -16, oy: -36 };
    }
    if (getSheet('iso_racers')) {
      const hw = HEAD[L.head & 3];
      let bobY = 0;
      let name;
      if (pose === 'idle') name = 'idle_' + ([0, 1, 2, 1][frame & 3]);
      else if (pose === 'sit') name = 'sit';
      else if (pose === 'weave') name = side < 0 ? 'weave_l' : 'weave_r';
      else if (pose === 'elbow') name = 'elbow_' + (frame & 1);
      else if (pose === 'selfie') name = 'selfie_' + (frame & 1);
      else if (pose === 'limp') name = 'limp_' + (frame & 1);
      else if (!L.hot && hw === 'hijab') { name = 'hijab_1'; bobY = -(frame & 1); }
      else if (!L.hot && hw === 'cap') { name = 'cap_0'; bobY = -(frame & 1); }
      else name = 'run_' + (frame & 3);
      return { canvas: recolorTeal(getFrame('iso_racers', name), sing, { bobY }), ox: -16, oy: -36 };
    }
    const [c, x] = cv(16, 32);
    const sk = SKIN[L.skin % 4], skd = mulHex(sk, 0.78), sh = SHORTS[L.short % 4];
    const st = L.build === 1, tx0 = st ? 4 : 5, tw = st ? 8 : 6, f = frame & 3;
    const fast = pose === 'elbow' || pose === 'run', idle = pose === 'idle', lift = idle ? 0 : [0, fast ? 3 : 2, 0, 0][f], rlift = idle ? 0 : [0, 0, 0, fast ? 3 : 2][f];
    let lean = 0, tilt = 0;
    if (pose === 'limp') { lean = 1; tilt = f & 1; }
    if (pose === 'sit') return sitSprite(L, sk, skd, sing, sh);
    // legs: shorts to row 21, skin below, shoes
    const legL = (a, b) => { R(x, sh, tx0 + a, 19, 3, 3); R(x, sk, tx0 + a, 22, 3, 8 - b); R(x, PI.white, tx0 + a, 30 - b, 3, 1 + b - b); };
    legL(0, lift); legL(tw - 3, rlift);
    R(x, PI.ink, tx0, 30 - lift, 3, 1); R(x, PI.ink, tx0 + tw - 3, 30 - rlift, 3, 1);
    R(x, sh, tx0, 18, tw, 2);
    // torso
    R(x, sing, tx0 + lean, 9, tw, 10); R(x, mulHex(sing, 0.8), tx0 + lean + tw - 2, 9, 2, 10);
    R(x, mulHex(sing, 1.12), tx0 + lean, 9, tw - 2, 1);
    if (st) R(x, sing, tx0 + lean, 15, tw, 3);
    // bib with a number: one digit on a lean build, two on a stocky one
    const bw = tw - 1, bx = tx0 + lean + 1;
    R(x, PI.white, bx, 11, bw, 7); R(x, '#c9c3b3', bx, 17, bw, 1);
    if (st) { digit(x, (L.num / 10 | 0) % 10, bx, 12, PI.ink); digit(x, L.num % 10, bx + 4, 12, PI.ink); } else digit(x, L.num % 10, bx + 1, 12, PI.ink);
    // arms
    const swL = [0, 2, 3, 1][f], swR = [3, 1, 0, 2][f];
    const armL = (y0, h) => R(x, sk, tx0 + lean - 2, y0, 2, h), armR = (y0, h) => R(x, sk, tx0 + lean + tw, y0, 2, h);
    if (pose === 'weave') { if (side < 0) { armL(1, 11); armR(11 + swR, 6); } else { armR(1, 11); armL(11 + swL, 6); } }
    else if (pose === 'elbow') { R(x, sk, tx0 - 4, 11, 4, 2); R(x, sk, tx0 - 4, 11, 2, 5); R(x, sk, tx0 + tw, 11, 4, 2); R(x, sk, tx0 + tw + 2, 11, 2, 5); }
    else if (pose === 'selfie') { armR(2, 9); R(x, sk, tx0 + lean + tw - 1, 2, 4, 2); R(x, '#23211f', tx0 + lean + tw + 1, 0, 4, 7); R(x, '#8fd4e8', tx0 + lean + tw + 2, 1, 2, 5); armL(10, 7); }
    else if (pose === 'limp') { armL(10 + (f & 1), 6); R(x, sk, tx0 + lean + tw - 1, 14, 3, 2); R(x, sk, tx0 + lean + tw, 15, 2, 5); }
    else if (pose === 'jog') { armL(10 + (f & 1), 6); armR(10 + (1 - (f & 1)), 6); }
    else { armL(9 + swL, 6); armR(9 + swR, 6); }
    // head (+ headwear)
    const hx0 = tx0 + lean, hy = 2 + tilt;
    R(x, sk, hx0, hy, tw, 7);
    if (dir === 'b') { R(x, PI.ink, hx0, hy, tw, 4); R(x, sk, hx0 + 1, hy + 6, tw - 2, 1); }
    else { R(x, PI.ink, hx0, hy, tw, 2); pxl(x, PI.ink, hx0 + 1, hy + 4); pxl(x, PI.ink, hx0 + tw - 2, hy + 4); R(x, skd, hx0 + (tw >> 1) - 1, hy + 6, 2, 1); if (pose === 'limp') R(x, PI.ink, hx0 + 1, hy + 3, 2, 1); }
    const hw = HEAD[L.head & 3], hc = ['#d9d4c3', '#2c78a0', '#efe2c8', '#2fa896', '#dc4f8a'][(L.num >> 1) % 5];
    if (L.hot) { if (hw === 'cap') { R(x, sing, hx0, hy - 1, tw, 3); } else if (hw === 'band') R(x, PI.white, hx0, hy + 2, tw, 1); }
    else if (hw === 'cap') { R(x, hc, hx0, hy - 1, tw, 3); R(x, mulHex(hc, 0.8), hx0 - 1, hy + 2, tw + 2, 1); }
    else if (hw === 'band') R(x, hc, hx0, hy + 2, tw, 2);
    else if (hw === 'hijab') { R(x, hc, hx0 - 1, hy - 1, tw + 2, 8); R(x, hc, hx0 - 1, hy + 6, tw + 2, 4); if (dir === 'f') { R(x, sk, hx0 + 1, hy + 2, tw - 2, 4); pxl(x, PI.ink, hx0 + 1, hy + 4); pxl(x, PI.ink, hx0 + tw - 2, hy + 4); } R(x, mulHex(hc, 0.78), hx0 + tw - 1, hy + 2, 1, 8); }
    return { canvas: outlined(c, PI.ink), ox: -9, oy: -32 };
  });
}

function sitSprite(L, sk, skd, sing, sh) {
  const [c, x] = cv(16, 32), st = L.build === 1;
  const w = st ? 10 : 8, x0 = 8 - (w >> 1);
  R(x, sh, x0, 24, w, 3); R(x, sk, x0 - 1, 25, 3, 5); R(x, sk, x0 + w - 2, 25, 3, 5);          // thighs, knees up
  R(x, PI.white, x0 - 1, 29, 3, 1); R(x, PI.white, x0 + w - 2, 29, 3, 1);
  R(x, sing, x0, 16, w, 9); R(x, mulHex(sing, 0.8), x0 + w - 2, 16, 2, 9);
  R(x, PI.white, x0 + 1, 18, w - 2, 5); digit(x, L.num % 10, x0 + (w >> 1) - 1, 19, PI.ink);
  R(x, sk, x0 + 1, 10, w - 2, 7); R(x, PI.ink, x0 + 1, 10, w - 2, 3);                         // head hung low
  R(x, sk, x0 - 2, 19, 2, 8); R(x, sk, x0 + w, 19, 2, 8);                                      // hands on the shins
  return { canvas: outlined(c, PI.ink), ox: -9, oy: -32 };
}

// a pace balloon / flag for the pace group (drawn live: it sways)
export function drawPaceBalloon(ctx, x, y, t, label) {
  const sw = Math.round(Math.sin(t * 2.1) * 2);
  ctx.fillStyle = PI.ink; for (let i = 0; i < 18; i++) ctx.fillRect(x + Math.round(sw * (1 - i / 18)), y + i, 1, 1);
  const bx = x + sw - 7, by = y - 17;
  R(ctx, PI.ink, bx, by + 1, 15, 15); R(ctx, PI.ink, bx + 1, by, 13, 17);
  R(ctx, '#ea8420', bx + 1, by + 1, 13, 15); R(ctx, '#ea8420', bx + 2, by, 11, 17); R(ctx, '#f6a24a', bx + 2, by + 2, 4, 5); R(ctx, '#b8611a', bx + 9, by + 10, 4, 5);
  R(ctx, PI.ink, bx + 6, by + 17, 3, 2);
  return [bx, by];
}

// sparkle: a 4-point star that blinks (the selfie runner's flash)
export function drawSparkle(ctx, x, y, k) {
  const r = k ? 4 : 2;
  R(ctx, PI.white, x - r, y, 2 * r + 1, 1); R(ctx, PI.white, x, y - r, 1, 2 * r + 1);
  R(ctx, '#ffe9a0', x - 1, y - 1, 3, 3);
}

export function lookFor(i, cfg) {
  const r = mulberry32(i * 7919 + 13), c = cfg || {};
  const head = r() < (c.hijab ?? 0.15) ? 3 : r() < (c.cap ?? 0.2) / (1 - (c.hijab ?? 0.15)) ? 1 : r() < (c.band ?? 0.15) / 0.65 ? 2 : 0;
  return { skin: (r() * 4) | 0, sing: (r() * SING.length) | 0, short: (r() * 4) | 0, build: r() < (c.stocky ?? 0.3) ? 1 : 0, head, num: 100 + ((r() * 880) | 0), hot: false };
}

// ----- ambient field: a pool of runners that drift relative to the player (some faster, some slower) on the road edges and kerb pavement
const EDGE_X = [-3.55, -3.35, -3.15, -3.0, 3.0, 3.15, 3.35, 3.55];
export class Field {
  constructor(seed = 7) {
    this.rnd = mulberry32(seed); this.cfg = null;
    this.a = [];
    for (let i = 0; i < 34; i++) this.a.push(this.make(i, true));
    this.pack = [];                                          // the start pack: world-fixed runners that set off with the gun
    for (let i = 0; i < 22; i++) this.pack.push({ z0: -7 + this.rnd() * 36, x: EDGE_X[(this.rnd() * 8) | 0] + (this.rnd() - 0.5) * 0.4, v: 6.2 + this.rnd() * 3.4, look: this.look(100 + i), ph: this.rnd() * 6 });
  }

  look(i, cfg) { return lookFor(i, cfg); }

  make(i, init) {
    const r = this.rnd;
    return { rel: init ? -30 + r() * 88 : 0, dv: (r() < 0.5 ? -1 : 1) * (0.5 + r() * 2.1), x: EDGE_X[(r() * 8) | 0] + (r() - 0.5) * 0.35, id: i, look: this.look((r() * 4000) | 0, this.cfg), ph: r() * 6, k: r() };
  }

  // dt in seconds of game time; slows near water stations; count = how many of the pool are active
  update(dt, cz, waters) {
    for (const f of this.a) {
      let dv = f.dv;
      if (waters) for (const w of waters) if (Math.abs(cz + f.rel - w.z) < 12) { dv *= 0.25; break; }
      f.rel += dv * dt;
      if (f.rel > 58) { Object.assign(f, this.make(f.id, false)); f.rel = -33; f.dv = Math.abs(f.dv); }
      else if (f.rel < -34) { Object.assign(f, this.make(f.id, false)); f.rel = 56; f.dv = -Math.abs(f.dv); }
    }
  }
}
