// Bitmap text. Glyphs come from the `font` sheet (frame "A" = fill, "A_o" = 1px outline ring).
// The fill is white in the sheet and tinted per colour here (one tinted copy of the sheet per colour).
// Everything is pixel-snapped; scale is an integer multiple of the 5x7 cell.
import { getSheet } from '../sprites/atlas-loader.js';
import { P } from '../sprites/palette.js';

export const TEXT_H = 7;
const tints = new Map();

function tinted(color) {
  let t = tints.get(color);
  if (t) return t;
  const img = getSheet('font').image;
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const x = c.getContext('2d');
  x.drawImage(img, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
  tints.set(color, c);
  return c;
}

function glyph(ch) {
  const s = getSheet('font');
  const k = ch === 'x' ? 'x' : ch.toUpperCase();
  return { fill: s.byName.get(k) || s.byName.get('?'), ring: s.byName.get(k + '_o') || s.byName.get('?_o') };
}

const isDigit = (ch) => ch >= '0' && ch <= '9';

// tabular: digits advance by a fixed 6px cell (glyph centred in it) so changing counters never jitter.
export function measureText(str, scale = 1, tabular = false) {
  let w = 0;
  for (const ch of String(str)) w += (tabular && isDigit(ch) ? 5 : glyph(ch).fill.w) + 1;
  return Math.max(0, w - 1) * scale;
}

// opts: align 'left'|'center'|'right', color, outline (true | colour), scale. (x, y) = top of the cell.
export function drawText(ctx, str, x, y, opts = {}) {
  const { align = 'left', color = P.white, outline = false, scale = 1, tabular = false } = opts;
  str = String(str);
  const w = measureText(str, scale, tabular);
  let cx = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x);
  y = Math.round(y);
  const fillSheet = tinted(color);
  const ringSheet = outline ? tinted(outline === true ? P.ink : outline) : null;
  const prevA = ctx.globalAlpha;
  const list = [];
  for (const ch of str) {
    const g = glyph(ch);
    const tab = tabular && isDigit(ch);
    list.push([g, cx + (tab ? ((5 - g.fill.w) >> 1) * scale : 0)]);
    cx += ((tab ? 5 : g.fill.w) + 1) * scale;
  }
  if (ringSheet) for (const [g, gx] of list) {
    const r = g.ring;
    if (r.w > 2) ctx.drawImage(ringSheet, r.x, r.y, r.w, r.h, gx - scale, y - scale, r.w * scale, r.h * scale);
  }
  for (const [g, gx] of list) {
    const f = g.fill;
    if (f.w > 0 && g.fill !== undefined && f.h > 0) ctx.drawImage(fillSheet, f.x, f.y, f.w, f.h, gx, y, f.w * scale, f.h * scale);
  }
  ctx.globalAlpha = prevA;
  return w;
}
