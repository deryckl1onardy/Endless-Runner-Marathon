// Small canvas / raster helpers shared by every iso module. Everything is nearest-neighbour and pixel exact.
import { S, HM } from './cfg.js';

export function cv(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  const x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingEnabled = false;
  return [c, x];
}
export function R(x, col, a, b, w, h) { x.fillStyle = col; x.fillRect(a | 0, b | 0, w | 0, h | 0); }
export function pxl(x, col, a, b) { x.fillStyle = col; x.fillRect(a | 0, b | 0, 1, 1); }

// A 1-colour copy of a canvas' alpha.
export function silhouette(src, color) {
  const [c, x] = cv(src.width, src.height);
  x.drawImage(src, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
  return c;
}

// One crisp 1px outline traced around the alpha of the FINISHED canvas (never per slice). Returns a canvas
// 2px larger in each dimension; the caller offsets by -1.
export function outlined(src, color) {
  const sil = silhouette(src, color);
  const [c, x] = cv(src.width + 2, src.height + 2);
  for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) x.drawImage(sil, dx, dy);
  x.drawImage(src, 1, 1);
  return c;
}

// Rasterise a triangle into ImageData by pixel centres. shade(px, py) -> [r,g,b] | null.
export function tri(img, a, b, c, shade) {
  const minx = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), maxx = Math.min(img.width - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
  const miny = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), maxy = Math.min(img.height - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
  const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  if (Math.abs(area) < 1e-6) return;
  const sgn = area > 0 ? 1 : -1, d = img.data, W = img.width;
  for (let y = miny; y <= maxy; y++) {
    const py = y + 0.5;
    for (let x = minx; x <= maxx; x++) {
      const px = x + 0.5;
      const w0 = sgn * ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px));
      const w1 = sgn * ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px));
      const w2 = sgn * ((a[0] - px) * (b[1] - py) - (a[1] - py) * (b[0] - px));
      if (w0 < -0.01 || w1 < -0.01 || w2 < -0.01) continue;
      const col = shade(x, y);
      if (!col) continue;
      const i = (y * W + x) * 4;
      d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
    }
  }
}
export function quad(img, a, b, c, d, shade) { tri(img, a, b, c, shade); tri(img, a, c, d, shade); }

// Rasterise the top face (a horizontal rectangle at height y) of a box. Sprite-local coordinates: the world point
// (x1, z0) at ground level sits at pixel (OX, OY). colorFn(wx, wz) -> [r,g,b] | null in world metres relative to (x1, z0).
export function topFace(img, OX, OY, x0, x1, z0, z1, y, colorFn) {
  const d = img.data, W = img.width, Hh = img.height;
  // screen bounds of the rectangle
  const xs = [], ys = [];
  for (const [ax, az] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) {
    xs.push(OX + (ax - x1 + az - z0) * S); ys.push(OY + (ax - x1 - az + z0) * S * 0.5 - y * HM);
  }
  const minx = Math.max(0, Math.floor(Math.min(...xs))), maxx = Math.min(W - 1, Math.ceil(Math.max(...xs)));
  const miny = Math.max(0, Math.floor(Math.min(...ys))), maxy = Math.min(Hh - 1, Math.ceil(Math.max(...ys)));
  for (let py = miny; py <= maxy; py++) {
    for (let px = minx; px <= maxx; px++) {
      const u = (px + 0.5 - OX) / S, v = (py + 0.5 - OY + y * HM) * 2 / S;   // u = dx + dz, v = dx - dz  (dx = x - x1, dz = z - z0)
      const wx = (u + v) / 2, wz = (u - v) / 2;
      const x = wx + x1, z = wz + z0;
      if (x < x0 || x >= x1 || z < z0 || z >= z1) continue;
      const col = colorFn(x - x1, z - z0, x, z);
      if (!col) continue;
      const i = (py * W + px) * 4;
      d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
    }
  }
}

// Blit a texture as a wall facing +x (runs along +z, rises 1px per 2 columns to the right) or -z (runs along +x, rises to the LEFT).
// (cx, cy) = the bottom-left pixel of the face's bottom edge at the corner column. Pixel-exact 2:1 staircase
// (equivalent to setTransform(1,-0.5,0,1) but without half-pixel resampling).
export function wallRight(ctx, tex, cx, cy) {
  for (let c = 0; c < tex.width; c++) ctx.drawImage(tex, c, 0, 1, tex.height, cx + c, cy - (c >> 1) - tex.height, 1, tex.height);
}
export function wallLeft(ctx, tex, cx, cy) {
  // cx = the corner column (rightmost column of the face); columns run leftwards
  const W = tex.width;
  for (let k = 0; k < W; k++) ctx.drawImage(tex, W - 1 - k, 0, 1, tex.height, cx - 1 - k, cy - ((k + 1) >> 1) - tex.height, 1, tex.height);
}

export function hash(a, b = 0, c = 0) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Draw an atlas frame onto a fresh canvas and optionally tint teal (#2fa896-like) shirt pixels to targetHex.
export function recolorTeal(frame, targetHex, { bobY = 0 } = {}) {
  const [c, ctx] = cv(frame.w, frame.h);
  ctx.drawImage(frame.image, frame.x, frame.y, frame.w, frame.h, 0, bobY, frame.w, frame.h);
  if (!targetHex) return c;
  const n = parseInt(targetHex.slice(1), 16);
  const tr = (n >> 16) & 255, tg = (n >> 8) & 255, tb = n & 255;
  const img = ctx.getImageData(0, 0, frame.w, frame.h), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const r = d[i], g = d[i + 1], b = d[i + 2];
    if (g > r + 18 && b > r + 10) {
      const k = Math.max(0.55, Math.min(1.35, (0.299 * r + 0.587 * g + 0.114 * b) / 128));
      d[i] = Math.min(255, (tr * k) | 0);
      d[i + 1] = Math.min(255, (tg * k) | 0);
      d[i + 2] = Math.min(255, (tb * k) | 0);
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}
