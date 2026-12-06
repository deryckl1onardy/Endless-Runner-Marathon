// Pause overlay: a dark plate over the dimmed scene. LANJUT / ULANG / SUARA / GETAR / MENU.
// Pointer and keyboard (up/down + Enter, Esc or P resumes).
import { CFG } from '../config.js';
import { P } from '../sprites/palette.js';
import { drawText } from './font.js';
import { ButtonSet, slice9 } from './widgets.js';
import { settings, setSetting } from '../game/settings.js';

const PW = 170, PHT = 192;

export class Pause {
  constructor(game, gm) {
    this.game = game; this.gm = gm;
    this.buttons = new ButtonSet();
    this.handler = {
      down: (x, y) => this.buttons.down(x, y),
      move: (x, y) => this.buttons.move(x, y),
      up: (x, y) => this.buttons.up(x, y),
      hover: (x, y) => this.buttons.hover(x, y),
    };
  }

  enter() { this.layout(); }

  layout() {
    const W = CFG.W, H = CFG.H;
    const px = (W - PW) >> 1, py = Math.max(8, Math.round((H - PHT) / 2));
    this.rect = { x: px, y: py, w: PW, h: PHT };
    const bx = px + 12, bw = PW - 24;
    const btn = (id, label, y, kind, fn) => ({ id, label, x: bx, y, w: bw, h: 26, kind, scale: 2, onClick: fn });
    const row = (id, label, y) => ({ id, label, toggle: true, x: bx, y, w: bw, h: 20, get: () => settings[id === 'sound' ? 'sound' : 'haptics'], onClick: () => setSetting(id === 'sound' ? 'sound' : 'haptics', !settings[id === 'sound' ? 'sound' : 'haptics']) });
    this.buttons.focus = 0;
    this.buttons.kbd = false;
    this.buttons.set([
      btn('resume', 'LANJUT', py + 38, 'primary', () => this.gm.resume()),
      btn('restart', 'ULANG', py + 70, 'secondary', () => this.gm.restart()),
      row('sound', 'SUARA', py + 106),
      row('haptics', 'GETAR', py + 128),
      btn('menu', 'MENU', py + 158, 'secondary', () => this.gm.toMenu()),
    ]);
  }

  key(e) {
    const k = e.key;
    if (k === 'Escape' || k === 'p' || k === 'P') { this.gm.resume(); return true; }
    if (k === 'ArrowDown' || k === 's' || k === 'S') { this.buttons.step(1); return true; }
    if (k === 'ArrowUp' || k === 'w' || k === 'W') { this.buttons.step(-1); return true; }
    if (k === 'Enter' || k === ' ') { e.preventDefault(); this.buttons.activate(); return true; }
    return false;
  }

  draw(ctx) {
    const W = CFG.W;
    ctx.globalAlpha = 0.55; ctx.fillStyle = P.ink; ctx.fillRect(0, 0, W, CFG.H); ctx.globalAlpha = 1;
    const r = this.rect;
    slice9(ctx, 'plate', r.x, r.y, r.w, r.h, 5);
    drawText(ctx, 'JEDA', r.x + r.w / 2, r.y + 14, { align: 'center', color: P.gold, scale: 2 });
    this.buttons.draw(ctx);
  }
}
