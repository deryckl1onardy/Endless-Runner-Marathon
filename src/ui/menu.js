// Main menu: a living scene, not a UI stack. The runner idles on the Taman Fatahillah start line, the
// crowd cheers, pigeons peck. The logo hangs in the upper area, the play control is a race start
// banner strung between two poles in front of the runner, best distance sits on a small plate under it.
import { CFG } from '../config.js';
import { P } from '../sprites/palette.js';
import { drawText, measureText } from './font.js';
import { ButtonSet, slice9, sprite } from './widgets.js';
import { getFrame } from '../sprites/atlas-loader.js';
import { settings, setSetting } from '../game/settings.js';
import { loadBest } from '../game/best.js';
import { menuAnchor } from '../iso/cfg.js';

const HINT_H = 4 * 10 + 8;
const PIGEONS = [[-2.9, 7.0], [-1.7, 9.6], [1.1, 6.2], [2.5, 10.4], [0.3, 13.0], [-0.6, 16.2]];

export class Menu {
  constructor(game, gm) {
    this.game = game; this.gm = gm;
    this.t = 0;
    this.buttons = new ButtonSet();
    this.best = loadBest(this.finishZ());
    this.handler = {
      down: (x, y) => this.buttons.down(x, y),
      move: (x, y) => this.buttons.move(x, y),
      up: (x, y) => this.buttons.up(x, y),
      hover: (x, y) => this.buttons.hover(x, y),
    };
    this.layout();
  }

  enter() { this.best = loadBest(this.finishZ()); this.t = 0; this.layout(); }

  finishZ() { const lv = this.game.level; return (lv && lv.finishZ) || 0; }

  // Portrait: logo upper area, banner low and full width, the best plate and (desktop pointer) the key plate stacked
  // upwards from the bottom margin. Landscape: the runner stands left (menuAnchor), and the logo, banner, best plate and
  // key plate stack in one centred column on the right, vertically centred as a group.
  layout() {
    const W = CFG.W, H = CFG.H;
    const land = W > H * 1.05;
    this.land = land;
    this.hint = !this.game.input.showButtons;                       // desktop pointer, no touch seen: show the keys
    const hintH = this.hint ? HINT_H : 0;
    const lf = getFrame('ui', 'logo');
    if (land) {
      const left = Math.round(menuAnchor(W, H).x * W) + 44, right = W - 8;
      const colW = Math.min(right - left, 250), cx = Math.round((left + right) / 2);
      const bw = Math.max(150, colW - 44);
      const groupH = lf.h + 20 + 14 + 46 + 14 + 16 + (hintH ? 8 + hintH : 0);
      const top = Math.max(30, Math.round((H - groupH) / 2));
      this.col = { cx };
      this.logoPos = { x: Math.round(this.col.cx - lf.w / 2), y: top };
      this.bannerRect = { x: Math.round(this.col.cx - bw / 2), y: top + lf.h + 20 + 14, w: bw, h: 46 };
    } else {
      this.logoPos = { x: Math.round((W - lf.w) / 2), y: 46 };
      // from the bottom up: 12 margin, key plate, 8 gap, best plate (16), 20 gap up to the banner
      const bottom = H - 12;
      const bestY = bottom - (hintH ? hintH + 8 : 0) - 16;
      this.bannerRect = { x: 22, y: Math.max(this.logoPos.y + lf.h + 40, bestY - 20 - 46), w: W - 44, h: 46 };
    }
    const b = this.bannerRect;
    const tog = (id, x) => ({ id, x, y: 8, w: 21, h: 19, pad: 3, toggle: false, onClick: () => this.flip(id) });
    this.buttons.set([
      { id: 'play', x: b.x, y: b.y, w: b.w, h: b.h, pad: 0, onClick: () => this.gm.start() },
      tog('sound', W - 6 - 21 - 4 - 21),
      tog('haptics', W - 6 - 21),
    ]);
  }

  flip(id) { setSetting(id, !settings[id]); }

  update(dt) { this.t += dt; }

  // extra life for the start square: pigeons pecking around the runner
  queueScene(renderer) {
    const ms = this.t * 1000;
    PIGEONS.forEach(([x, z], i) => {
      const hop = Math.max(0, Math.sin(this.t * 1.7 + i * 2.1)) > 0.97 ? 0.12 : 0;
      renderer.queueSprite('pigeon_peck', x + Math.sin(this.t * 0.35 + i) * 0.25, hop, z, ms + i * 370, { flip: i % 2 === 1 });
    });
  }

  key(e) {
    if (e.key === 'Enter' || e.key === ' ' || e.code === 'Space') { e.preventDefault(); this.gm.start(); return true; }
    return false;
  }

  draw(ctx) {
    const H = CFG.H;
    ctx.globalAlpha = 1;
    // settings: two small pixel toggles, top right
    for (const id of ['sound', 'haptics']) {
      const b = this.buttons.items.find((i) => i.id === id);
      const on = settings[id], pressed = this.buttons.pressed === b;
      slice9(ctx, 'panel', b.x, b.y, b.w, b.h, 4);
      const name = id === 'sound' ? (on ? 'icon_sound_on' : 'icon_sound_off') : (on ? 'icon_haptic_on' : 'icon_haptic_off');
      const f = getFrame('ui', name);
      sprite(ctx, name, b.x + ((b.w - f.w) >> 1), b.y + ((b.h - f.h) >> 1) + (pressed ? 1 : 0));
    }

    // logo, upper area, tagline tucked under its right end
    const W = CFG.W;
    const lf = getFrame('ui', 'logo');
    const lx = this.logoPos.x, ly = this.logoPos.y;
    sprite(ctx, 'logo', lx, ly);
    // the isometric game runs the whole route (game.district is the route array); the classic page is still Kota Tua only
    const tag = Array.isArray(this.game.district) ? 'MARATON JAKARTA' : 'MARATON KOTA TUA';
    drawText(ctx, tag, lx + lf.w - 6, ly + lf.h + 5, { align: 'right', color: P.white, outline: true });

    this.drawBanner(ctx, H);

    // best distance plate
    const lv = this.game.level, ks = (lv && lv.kmScale) || 1;
    const best = ((this.best.distance * ks) / 1000).toFixed(3);
    const a = 'REKOR ', v = best + ' KM';
    const tw = measureText(a) + measureText(v);
    const pw = tw + 20, py = this.bannerRect.y + this.bannerRect.h + (this.land ? 14 : 20);
    const bcx = this.bannerRect.x + this.bannerRect.w / 2;
    const px = Math.round(bcx - pw / 2);
    slice9(ctx, 'panel', px, py, pw, 16, 4);
    drawText(ctx, a, px + 10, py + 5, { color: P.white });
    drawText(ctx, v, px + 10 + measureText(a), py + 5, { color: P.gold });

    // desktop pointer, no touch seen: the keys on a small dark plate (keys right-aligned, actions left-aligned)
    if (this.hint && !this.game.input.showButtons) this.drawHint(ctx, Math.round(bcx), py + 16 + 8);
  }

  drawHint(ctx, cx, y) {
    const rows = [['< > / A D', 'GESER'], ['^ / W / SPASI', 'LOMPAT'], ['~ / S', 'MELUNCUR'], ['SHIFT', 'LARI CEPAT']];
    const kw = Math.max(...rows.map((r) => measureText(r[0]))), aw = Math.max(...rows.map((r) => measureText(r[1])));
    const gap = 8, padX = 9, w = padX * 2 + kw + gap + aw, h = HINT_H;
    const x = cx - (w >> 1);
    // opaque plate (the scene behind is busy): ink body, a lighter lip on top
    ctx.fillStyle = P.ink; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = P.brown; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h);
    rows.forEach(([k, a], i) => {
      const ry = y + 5 + i * 10;
      drawText(ctx, k, x + padX + kw, ry, { align: 'right', color: P.white });
      drawText(ctx, a, x + padX + kw + gap, ry, { color: P.gold });
    });
  }

  drawBanner(ctx, H) {
    const r = this.bannerRect, pressed = this.buttons.pressed && this.buttons.pressed.id === 'play';
    const postTop = r.y - 14, ground = r.y + r.h + 14;
    // poles
    const W = CFG.W;
    for (const px of [r.x - 12, r.x + r.w + 8]) {
      ctx.fillStyle = P.ink; ctx.fillRect(px - 1, postTop, 6, ground - postTop + 1);
      ctx.fillStyle = P.trunk; ctx.fillRect(px, postTop, 4, ground - postTop);
      ctx.fillStyle = P.trunkHi; ctx.fillRect(px, postTop, 1, ground - postTop);
      ctx.fillStyle = P.gold; ctx.fillRect(px, postTop - 3, 4, 3);
    }
    // ropes from pole tops to the cloth corners
    ctx.fillStyle = P.wallHi;
    const rope = (x0, y0, x1, y1) => { const n = Math.abs(x1 - x0) + Math.abs(y1 - y0); for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), 1, 1); };
    rope(r.x - 10, postTop, r.x + 5, r.y + 3); rope(r.x + r.w + 10, postTop, r.x + r.w - 6, r.y + 3);
    // cloth
    slice9(ctx, pressed ? 'menu_btn_down' : 'menu_btn_up', r.x, r.y, r.w, r.h, 6);
    // grommets
    for (const [gx, gy] of [[r.x + 4, r.y + 4], [r.x + r.w - 6, r.y + 4]]) { ctx.fillStyle = P.ink; ctx.fillRect(gx, gy, 2, 2); }
    // label, centred in the cloth face (above the 2px shade band when up)
    const shade = pressed ? 0 : 2, sc = 2;
    const ty = r.y + 1 + Math.floor((r.h - 2 - shade - 7 * sc) / 2);
    drawText(ctx, 'MULAI LARI', r.x + r.w / 2, ty, { align: 'center', color: P.ink, scale: sc });
    // running chevrons either side (same pair on both sides, pointing the way): a lit step travels right
    const tw = measureText('MULAI LARI', sc);
    const step = Math.floor(this.t * 6) % 4;
    const chev = (cx, lit) => {
      ctx.fillStyle = lit ? P.ink : P.orangeDk;
      for (let k = 0; k < 7; k++) ctx.fillRect(cx + Math.min(k, 6 - k), ty + 3 + k, 2, 1);
    };
    const mid = r.x + r.w / 2;
    const lx = Math.round(mid - tw / 2 - 24), rx = Math.round(mid + tw / 2 + 11);
    for (const x0 of [lx, rx]) { chev(x0, step === 0 || step === 1); chev(x0 + 7, step === 1 || step === 2); }
  }
}
