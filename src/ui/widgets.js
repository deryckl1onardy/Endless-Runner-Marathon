// Shared pixel-UI helpers: 9-slice frames, buttons, toggles and a tiny pointer/keyboard hit-tester.
import { getFrame } from '../sprites/atlas-loader.js';
import { drawText, measureText, TEXT_H } from './font.js';
import { P } from '../sprites/palette.js';

export function slice9(ctx, name, x, y, w, h, s, alpha = 1) {
  const f = getFrame('ui', name);
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  const sw = f.w - 2 * s, sh = f.h - 2 * s, mw = w - 2 * s, mh = h - 2 * s;
  const prev = ctx.globalAlpha;
  ctx.globalAlpha = prev * alpha;
  const d = (sx, sy, sw_, sh_, dx, dy, dw, dh) => { if (dw > 0 && dh > 0) ctx.drawImage(f.image, f.x + sx, f.y + sy, sw_, sh_, dx, dy, dw, dh); };
  d(0, 0, s, s, x, y, s, s); d(f.w - s, 0, s, s, x + w - s, y, s, s);
  d(0, f.h - s, s, s, x, y + h - s, s, s); d(f.w - s, f.h - s, s, s, x + w - s, y + h - s, s, s);
  d(s, 0, sw, s, x + s, y, mw, s); d(s, f.h - s, sw, s, x + s, y + h - s, mw, s);
  d(0, s, s, sh, x, y + s, s, mh); d(f.w - s, s, s, sh, x + w - s, y + s, s, mh);
  d(s, s, sw, sh, x + s, y + s, mw, mh);
  ctx.globalAlpha = prev;
}

export function sprite(ctx, name, x, y, alpha = 1) {
  const f = getFrame('ui', name);
  const prev = ctx.globalAlpha; ctx.globalAlpha = prev * alpha;
  ctx.drawImage(f.image, f.x, f.y, f.w, f.h, Math.round(x), Math.round(y), f.w, f.h);
  ctx.globalAlpha = prev;
  return f;
}

// Button: {id, label, x, y, w, h, kind: 'primary'|'secondary', scale, onClick} drawn with the 16px 9-slice.
// Toggle row: {id, toggle: true, label, get(): bool, onClick}
export function drawButton(ctx, b, { pressed = false, focus = false, kbd = false } = {}) {
  const sc = b.scale || 1;
  const base = b.kind === 'secondary' ? 'menu_btn2' : 'menu_btn';
  slice9(ctx, `${base}_${pressed ? 'down' : 'up'}`, b.x, b.y, b.w, b.h, 6);
  const shade = pressed ? 0 : 2;
  const ty = b.y + 1 + Math.floor((b.h - 2 - shade - TEXT_H * sc) / 2);
  drawText(ctx, b.label, b.x + b.w / 2, ty, { align: 'center', color: P.ink, scale: sc });
  if (focus && kbd) sprite(ctx, 'cursor', b.x - 9, b.y + ((b.h - 7) >> 1));
}

export function drawToggleRow(ctx, b, { pressed = false, focus = false, kbd = false } = {}) {
  const on = b.get();
  const cy = b.y + (b.h >> 1);
  drawText(ctx, b.label, b.x + 4, cy - 3, { color: P.white });
  const f = getFrame('ui', on ? 'toggle_on' : 'toggle_off');
  const tx = b.x + b.w - f.w - 4, ty = cy - (f.h >> 1);
  sprite(ctx, on ? 'toggle_on' : 'toggle_off', tx, ty + (pressed ? 1 : 0));
  // the state word sits on the track, opposite the knob
  drawText(ctx, on ? 'ON' : 'OFF', on ? tx + 11 : tx + 24, ty + 3 + (pressed ? 1 : 0), { align: 'center', color: P.white });
  if (focus && kbd) sprite(ctx, 'cursor', b.x - 7, cy - 3);
}

export class ButtonSet {
  constructor() { this.items = []; this.pressed = null; this.focus = 0; this.kbd = false; this.over = null; }
  set(items) { this.items = items; this.focus = Math.min(this.focus, items.length - 1); this.pressed = null; }
  at(x, y) {
    for (const b of this.items) {
      const p = b.pad == null ? 2 : b.pad;
      if (x >= b.x - p && x <= b.x + b.w + p && y >= b.y - p && y <= b.y + b.h + p) return b;
    }
    return null;
  }
  down(x, y) { this.pressed = this.at(x, y); this.kbd = false; if (this.pressed) this.focus = this.items.indexOf(this.pressed); }
  move(x, y) { this.over = this.at(x, y); }
  up(x, y) {
    const b = this.at(x, y), p = this.pressed;
    this.pressed = null;
    if (b && b === p) b.onClick();
  }
  hover(x, y) { return !!this.at(x, y); }
  step(d) { this.kbd = true; this.focus = (this.focus + d + this.items.length) % this.items.length; }
  activate() { this.kbd = true; const b = this.items[this.focus]; if (b) b.onClick(); }
  draw(ctx) {
    this.items.forEach((b, i) => {
      const st = { pressed: this.pressed === b, focus: i === this.focus, kbd: this.kbd };
      if (b.toggle) drawToggleRow(ctx, b, st); else drawButton(ctx, b, st);
    });
  }
}

export { measureText };
