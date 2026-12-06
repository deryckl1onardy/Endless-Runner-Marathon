// On-screen action buttons, 48x48 round, up/down states. Frame names are the Aseprite-hash keys:
// btn_left, btn_left_down, btn_right, btn_jump, btn_slide, btn_sprint (+ _down).
// Phase 4 adds the HUD / menu frames (logo, logo_small, panel, plate, sign, menu_btn*, hearts, icons,
// stamina segments, toggles, cursor); see src/sprites/SPRITES.md for the full list.
// Face is warm brown-black with a two-tone rim; pressed fills orange with dark glyphs.
import { P } from '../palette.js';
import { mk, R, px, limb, poly, pack, outline, grid } from './draw.js';
import { glyphInfo } from './font.js';

const S = 48, C = S / 2;

function base(down) {
  const [c, ctx] = mk(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x + 0.5 - C, dy = y + 0.5 - C;
    const d = Math.hypot(dx, dy);
    if (d > C) continue;
    let col;
    if (d > C - 2) col = dx + dy < 0 ? (down ? P.orangeDk : P.gold) : (down ? P.brown : P.orangeDk);
    else if (d > C - 3) col = down ? P.orangeDk : P.brown;
    else col = down ? P.orange : P.ink;
    px(ctx, col, x, y);
  }
  return [c, ctx];
}

const glyphs = {
  left: (ctx, k) => { limb(ctx, k, 28, 12, 17, 24, 4); limb(ctx, k, 17, 24, 28, 36, 4); },
  right: (ctx, k) => { limb(ctx, k, 20, 12, 31, 24, 4); limb(ctx, k, 31, 24, 20, 36, 4); },
  jump: (ctx, k) => {
    limb(ctx, k, 14, 21, 24, 11, 4); limb(ctx, k, 24, 11, 34, 21, 4);
    limb(ctx, k, 14, 33, 24, 23, 4); limb(ctx, k, 24, 23, 34, 33, 4);
  },
  slide: (ctx, k) => {
    // runner sliding on its back, legs shooting forward; speed dashes behind
    R(ctx, k, 8, 33, 30, 2);                      // ground line
    R(ctx, k, 7, 22, 5, 2); R(ctx, k, 9, 27, 5, 2);
    for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) {   // head, corners trimmed
      if ((x === 0 || x === 5) && (y === 0 || y === 5)) continue;
      px(ctx, k, 16 + x, 17 + y);
    }
    limb(ctx, k, 20, 24, 27, 29, 5);              // torso, leaning back
    limb(ctx, k, 27, 29, 38, 22, 4);              // leg, forward and up
    limb(ctx, k, 27, 30, 38, 30, 4);              // leg, forward
    limb(ctx, k, 21, 25, 17, 31, 3);              // trailing arm
  },
  sprint: (ctx, k) => poly(ctx, k, [[27, 7], [14, 26], [22, 26], [18, 41], [34, 21], [26, 21], [32, 7]]),
};

// ---- Phase 4: HUD / menu frames --------------------------------------------------------
const HEART = [
  '..ooo.ooo..',
  '.oHHHoRRRo.',
  'oHHRRRRRRRo',
  'oHRRRRRRRRo',
  'oRRRRRRRRDo',
  '.oRRRRRRDo.',
  '..oRRRRDo..',
  '...oRRDo...',
  '....oDo....',
  '.....o.....',
];
const heartFrame = (map, w = 11) => { const [c, ctx] = mk(w, 10); grid(ctx, HEART, map, (w - 11) >> 1, 0); return c; };
const HEART_FULL = { o: P.maroon, H: '#f2806c', R: P.red, D: '#9c2822' };
const HEART_EMPTY = { o: P.trunk, H: '#5c3d2e', R: P.brown, D: '#3a2418' };

function heartBreak(step) {
  const [c, ctx] = mk(13, 14);
  const full = heartFrame(HEART_FULL, 13);
  if (step === 0) {
    ctx.drawImage(full, 0, 0);
    for (const [x, y] of [[6, 1], [5, 2], [6, 3], [5, 4], [6, 5], [5, 6]]) px(ctx, P.ink, x, y);   // crack
  } else {
    const dy = step === 1 ? 1 : 4;
    const dx = step === 1 ? 1 : 2;
    ctx.drawImage(full, 0, 0, 6, 10, -dx + 0, dy, 6, 10);                          // left half
    ctx.drawImage(full, 6, 0, 7, 10, 6 + dx, dy + (step === 2 ? 1 : 0), 7, 10);    // right half
    if (step === 2) { ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, 0, 13, 14); ctx.globalCompositeOperation = 'source-over'; }
  }
  return c;
}

const grid1 = (rows, col, w, h) => { const [c, ctx] = mk(w, h); grid(ctx, rows, { X: col, o: col }, 0, 0); return c; };
const map1 = (rows, m) => { const [c, ctx] = mk(rows[0].length, rows.length); grid(ctx, rows, m, 0, 0); return c; };

const COIN = [
  '..ooooo..', '.oGGYYYo.', 'oGGYYYYYo', 'oGYYYDYYo', 'oYYYDDDYo', 'oYYYYDYYo', 'oYYYYYYYo', '.oYYYYYo.', '..ooooo..',
];
const PIN = [
  '.ooooo.', 'oHRRRRo', 'oRRwRRo', 'oRwwwRo', 'oRRwRRo', '.oRRRo.', '..oRo..', '...o...',
];
const SND_ON = [
  '....X......', '...XX....X.', 'XXXXX.X...X', 'XXXXX..X..X', 'XXXXX..X..X', 'XXXXX..X..X', 'XXXXX.X...X', '...XX....X.', '....X......',
];
const SND_OFF = [
  '....X......', '...XX......', 'XXXXX.X...X', 'XXXXX..X.X.', 'XXXXX...X..', 'XXXXX..X.X.', 'XXXXX.X...X', '...XX......', '....X......',
];
const HAP_ON = [
  '..XXXXX..', 'X.X...X.X', 'X.X...X.X', 'X.X.X.X.X', 'X.X...X.X', 'X.X...X.X', '..XXXXX..',
];
const HAP_OFF = [
  '..XXXXX..', '..X...X..', '..X...X..', '..X.X.X..', '..X...X..', '..X...X..', '..XXXXX..',
];
const CURSOR = ['X....', 'XX...', 'XXX..', 'XXXX.', 'XXX..', 'XX...', 'X....'];

function seg(body, lip) {
  const [c, ctx] = mk(5, 7);
  R(ctx, body, 0, 0, 5, 7);
  R(ctx, lip, 1, 0, 3, 1);
  for (const [x, y] of [[0, 0], [4, 0], [0, 6], [4, 6]]) ctx.clearRect(x, y, 1, 1);
  return c;
}

// Rounded-corner pixel box (9-slice source). o outline, f face, lip top highlight row, sh bottom band.
function box9(w, h, { o, f, lip, sh, shH = 2, alphaFill = null }) {
  const [c, ctx] = mk(w, h);
  R(ctx, o, 0, 0, w, h);
  ctx.clearRect(1, 1, w - 2, h - 2);
  ctx.fillStyle = f; ctx.fillRect(1, 1, w - 2, h - 2);
  if (sh) R(ctx, sh, 1, h - 1 - shH, w - 2, shH);
  if (lip) R(ctx, lip, 1, 1, w - 2, 1);
  for (const [x, y] of [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]]) ctx.clearRect(x, y, 1, 1);
  for (const [x, y] of [[1, 1], [w - 2, 1], [1, h - 2], [w - 2, h - 2]]) { ctx.clearRect(x, y, 1, 1); R(ctx, o, x, y, 1, 1); }
  return c;
}

function panel() {
  // translucent warm brown-black (80%), 1px lighter self-coloured lip on top, rounded 1px corners
  const [c, ctx] = mk(12, 12);
  ctx.fillStyle = 'rgba(43,26,20,0.80)'; ctx.fillRect(0, 0, 12, 12);
  ctx.fillStyle = 'rgba(112,74,52,0.85)'; ctx.fillRect(1, 0, 10, 1);
  for (const [x, y] of [[0, 0], [11, 0], [0, 11], [11, 11]]) ctx.clearRect(x, y, 1, 1);
  return c;
}

function sign() {
  const [c, ctx] = mk(24, 16);
  R(ctx, P.ink, 0, 0, 24, 16);
  R(ctx, P.white, 1, 1, 22, 14);
  R(ctx, P.shutterDk, 3, 3, 18, 10);
  R(ctx, P.shutter, 3, 3, 18, 1);                                  // lit top edge of the enamel
  for (const [x, y] of [[0, 0], [23, 0], [0, 15], [23, 15]]) ctx.clearRect(x, y, 1, 1);
  for (const [x, y] of [[2, 2], [21, 2], [2, 13], [21, 13]]) px(ctx, P.wallDk, x, y);   // rivets
  return c;
}

function toggle(on) {
  const [c, ctx] = mk(36, 13);
  const track = on ? P.leaf : P.maroon, edge = on ? P.leafDeep : P.ink;
  R(ctx, edge, 0, 0, 36, 13);
  R(ctx, track, 1, 1, 34, 11);
  R(ctx, on ? P.leafHi : P.maroonHi, 1, 1, 34, 1);
  for (const [x, y] of [[0, 0], [35, 0], [0, 12], [35, 12]]) ctx.clearRect(x, y, 1, 1);
  const kx = on ? 24 : 2;
  R(ctx, P.ink, kx - 1, 1, 12, 11);
  R(ctx, P.white, kx, 2, 10, 8);
  R(ctx, P.wallSh, kx, 10, 10, 1);
  return c;
}

// The wordmark: the 5x7 font blown up, sheared into a slant, three marigold tones, a darker extruded
// edge and a heavy dark-brown outline, with a speed streak trailing from the left.
function logo(scale, { ext, ol, slant, pad, streak }) {
  const text = 'LARI TERUS!';
  const infos = [...text].map((ch) => ({ ch, ...glyphInfo(ch) }));
  const advTotal = infos.reduce((s, g) => s + g.w + 1, 0) - 1;
  const bodyH = 7 * scale, shearMax = Math.ceil(bodyH * slant);
  const W = pad + advTotal * scale + shearMax + ext + ol * 2 + 1, H = bodyH + ext + ol * 2;
  const [mask, mctx] = mk(W, H);
  let gx = ol + pad;
  for (const g of infos) {
    for (let r = 0; r < 7; r++) for (let c = 0; c < g.w; c++) {
      if (g.ch === ' ' || g.rows[r][c + g.x0] !== '1') continue;
      for (let dy = 0; dy < scale; dy++) {
        const sy = r * scale + dy;
        const sh = Math.floor((bodyH - 1 - sy) * slant);
        mctx.fillStyle = '#000'; mctx.fillRect(gx + c * scale + sh, ol + sy, scale, 1);
      }
    }
    gx += (g.w + 1) * scale;
  }
  const [c, ctx] = mk(W, H);
  // speed streak, left of the first letter (drawn first so the outline wraps it too)
  const sy0 = ol + Math.round(bodyH * 0.2), sp = Math.round(bodyH * 0.3);
  const lens = [pad * 0.62, pad * 0.9, pad * 0.5];
  lens.forEach((len, i) => { R(ctx, i === 1 ? P.white : P.gold, ol + pad - 3 - Math.round(len), sy0 + i * sp, Math.round(len), Math.max(1, scale - 1)); });
  // extrusion (down-right), then the face
  const md = mctx.getImageData(0, 0, W, H).data;
  const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && md[(y * W + x) * 4 + 3] > 0;
  for (let e = ext; e >= 1; e--) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (on(x - e, y - Math.ceil(e * 0.7))) px(ctx, P.roofDk, x, y);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!on(x, y)) continue;
    const t = (y - ol) / bodyH;
    let col = t < 0.4 ? P.yellow : t < 0.8 ? P.orange : P.orangeDk;
    if (!on(x, y - 1)) col = P.gold;
    px(ctx, col, x, y);
  }
  for (let i = 0; i < ol; i++) outline(c, P.ink);
  return c;
}

function extraFrames() {
  const f = [];
  const add = (name, canvas, duration = 100) => f.push({ canvas, name, duration });
  add('logo', logo(3, { ext: 2, ol: 2, slant: 0.28, pad: 34 }));
  add('logo_small', logo(1, { ext: 1, ol: 1, slant: 0.3, pad: 10 }));
  add('panel', panel());
  add('plate', box9(14, 14, { o: '#5a3a29', f: '#33201a', lip: '#4d3023', shH: 0 }));
  add('sign', sign());
  add('menu_btn_up', box9(16, 16, { o: P.ink, f: P.orange, lip: '#f6aa55', sh: P.orangeDk, shH: 2 }));
  add('menu_btn_down', box9(16, 16, { o: P.ink, f: '#cf7018', lip: P.orangeDk }));
  add('menu_btn2_up', box9(16, 16, { o: P.ink, f: P.wall, lip: P.wallHi, sh: P.wallSh, shH: 2 }));
  add('menu_btn2_down', box9(16, 16, { o: P.ink, f: P.wallSh, lip: P.wallDk }));
  add('heart_full', heartFrame(HEART_FULL));
  add('heart_empty', heartFrame(HEART_EMPTY));
  [0, 1, 2].forEach((i) => add(`heart_break_${i}`, heartBreak(i), 120));
  add('coin_icon', map1(COIN, { o: P.orangeDk, G: P.gold, Y: P.yellow, D: P.orangeDk }));
  add('pin_icon', map1(PIN, { o: P.maroon, H: '#f2806c', R: P.red, w: P.white }));
  add('icon_pause', grid1(['XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX'], P.white, 6, 8));
  add('icon_sound_on', grid1(SND_ON, P.white, 11, 9));
  add('icon_sound_off', grid1(SND_OFF, '#b59a80', 11, 9));
  add('icon_haptic_on', grid1(HAP_ON, P.white, 9, 7));
  add('icon_haptic_off', grid1(HAP_OFF, '#b59a80', 9, 7));
  add('cursor', grid1(CURSOR, P.gold, 5, 7));
  add('seg_on', seg('#86a843', '#b5cf6a'));
  add('seg_amber', seg(P.yellow, P.gold));
  add('seg_red', seg('#e8493b', '#ff8a78'));
  add('seg_off', seg('#4d3023', '#5a3a29'));
  add('toggle_on', toggle(true));
  add('toggle_off', toggle(false));
  return f;
}

export default {
  build() {
    const frames = [];
    for (const [id, draw] of Object.entries(glyphs)) {
      for (const down of [false, true]) {
        const [c, ctx] = base(down);
        const glyphCol = down ? P.ink : id === 'sprint' ? P.yellow : P.white;
        const [g, gctx] = mk(S, S);
        draw(gctx, glyphCol);
        ctx.drawImage(g, 0, down ? 1 : 0);        // glyph sinks 1px when pressed
        frames.push({ canvas: c, name: `btn_${id}${down ? '_down' : ''}`, duration: 100 });
      }
    }
    frames.push(...extraFrames());
    return pack('ui', frames, [], 400);
  },
};
