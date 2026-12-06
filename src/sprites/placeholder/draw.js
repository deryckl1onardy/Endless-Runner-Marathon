// Shared helpers for the code-drawn placeholder sheets. Everything is pixel-exact fillRect work.
import { hash2 } from '../../util/rng.js';
export { hash2 };

export function mk(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingEnabled = false;
  return [c, x];
}

export function R(ctx, c, x, y, w, h) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function px(ctx, c, x, y) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); }

// Thick pixel line.
export function limb(ctx, c, x0, y0, x1, y1, t) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  const o = t >> 1;
  ctx.fillStyle = c;
  for (let i = 0; i <= n; i++) {
    ctx.fillRect(Math.round(x0 + ((x1 - x0) * i) / n) - o, Math.round(y0 + ((y1 - y0) * i) / n) - o, t, t);
  }
}

// Filled circle/ellipse via per-pixel callback colour (return null to skip).
export function blob(ctx, cx, cy, rx, ry, colorAt) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy > 1) continue;
      const c = colorAt(x, y, dx, dy);
      if (c) px(ctx, c, x, y);
    }
  }
}

// Paint a string-grid sprite. map: char -> colour; '.' and ' ' are transparent.
export function grid(ctx, rows, map, ox = 0, oy = 0) {
  for (let y = 0; y < rows.length; y++) {
    for (let x = 0; x < rows[y].length; x++) {
      const c = map[rows[y][x]];
      if (c) px(ctx, c, ox + x, oy + y);
    }
  }
}

// 1px outline around opaque pixels (4-neighbour), painted on transparent pixels only.
export function outline(canvas, color) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const w = canvas.width, h = canvas.height;
  const id = ctx.getImageData(0, 0, w, h);
  const d = id.data;
  const n = parseInt(color.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 127;
  const add = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (solid(x, y)) continue;
    if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) add.push((y * w + x) * 4);
  }
  for (const i of add) { d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255; }
  ctx.putImageData(id, 0, 0);
  return canvas;
}

// Tiny 3x5 caps for signs and bibs.
const GLYPH = {
  '0': '111101101101111', '1': '010110010010111', '7': '111001010010010', '8': '111101111101111',
  A: '010101111101101', E: '111100110100111', G: '011100101101011', H: '101101111101101',
  I: '111010010010111', K: '101101110101101', N: '110101101101101', O: '111101101101111',
  P: '110101110100100', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', W: '101101101111101', L: '100100100100111', M: '101111111101101',
  F: '111100110100100', D: '110101101101110', B: '110101110101110', C: '011100100100011', J: '001001001101010',
  Y: '101101010010010', V: '101101101101010', '.': '000000000000010', '!': '010010010000010', '-': '000000111000000',
  '^': '010111101000000', 'v': '000000101111010',
};
export function text(ctx, str, x, y, color, gap = 1, s = 1) {
  let cx = x;
  ctx.fillStyle = color;
  for (const ch of str) {
    const g = GLYPH[ch];
    if (g) for (let i = 0; i < 15; i++) if (g[i] === '1') ctx.fillRect(cx + (i % 3) * s, y + Math.floor(i / 3) * s, s, s);
    cx += (3 + gap) * s;
  }
  return cx;
}
export const textW = (str, gap = 1, s = 1) => str.length * (3 + gap) * s - gap * s;

// Shelf-pack frames into one sheet and emit an Aseprite "Hash" export shape.
// frames: [{canvas, duration?, name?}] (name = Aseprite-hash key; default '<sheet> <i>.aseprite'); tags: [{name, from, to}]
export function pack(sheetName, frames, tags, maxW = 512) {
  let x = 0, y = 0, rowH = 0, W = 0;
  const pos = frames.map((f) => {
    if (x + f.canvas.width > maxW) { x = 0; y += rowH; rowH = 0; }
    const p = { x, y };
    x += f.canvas.width; rowH = Math.max(rowH, f.canvas.height); W = Math.max(W, x);
    return p;
  });
  const H = y + rowH;
  const [img, ctx] = mk(W, H);
  const json = { frames: {}, meta: { app: 'placeholder', image: sheetName + '.png', size: { w: W, h: H }, frameTags: [] } };
  frames.forEach((f, i) => {
    ctx.drawImage(f.canvas, pos[i].x, pos[i].y);
    json.frames[f.name || `${sheetName} ${i}.aseprite`] = {
      frame: { x: pos[i].x, y: pos[i].y, w: f.canvas.width, h: f.canvas.height },
      duration: f.duration || 100,
    };
  });
  json.meta.frameTags = tags.map((t) => ({ name: t.name, from: t.from, to: t.to, direction: 'forward' }));
  return { image: img, json };
}

// Pixel-exact filled polygon (point-in-polygon at pixel centres, no antialiasing).
export function poly(ctx, color, pts) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  ctx.fillStyle = color;
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
    for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++) {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if ((yi > y + 0.5) !== (yj > y + 0.5) && x + 0.5 < ((xj - xi) * (y + 0.5 - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) ctx.fillRect(x, y, 1, 1);
    }
  }
}
