// HUD: top strip following the concept art, adapted to the 270px canvas. Dark translucent pixel panels
// (9-slice 'panel'), pixel hearts, segmented stamina bar, km readout, coin counter, pause button,
// gorengan multiplier ticks and the painted street-sign section banner.
import { CFG } from '../config.js';
import { P } from '../sprites/palette.js';
import { drawText, measureText } from './font.js';
import { slice9, sprite } from './widgets.js';
import { getFrame } from '../sprites/atlas-loader.js';
import { TIERS } from '../game/pace.js';

const M = 6, ROW1 = 6, ROW2 = 26, PH = 16, SEGS = 10;
const BANNER_T = 2.4;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeIn = (t) => t * t * t;

export class Hud {
  constructor(game) {
    this.game = game;
    this.reset();
    const run = game.run;
    run.on('pickup', (d) => { this.bump = 0.16; if (d.kind !== 'coin') this.bumpSecondary = 0.16; });
    run.on('hit', (d) => { this.breakIdx = d.hearts; this.breakT = 0; this.shake = 0.3; });
    run.on('sectionStart', (d) => { this.banner = { name: String(d.name).toUpperCase(), t: 0 }; });
    run.on('restart', () => this.reset());
    run.on('paceUp', () => { this.pacePop = 0.2; });
    run.on('paceLost', () => { this.paceLostT = 0.6; });
  }

  reset() { this.bump = 0; this.bumpSecondary = 0; this.breakT = -1; this.breakIdx = -1; this.shake = 0; this.banner = null; this.t = 0; this.pacePop = 0; this.paceLostT = 0; }

  update(dt) {
    this.t += dt;
    this.bump = Math.max(0, this.bump - dt);
    this.bumpSecondary = Math.max(0, this.bumpSecondary - dt);
    this.shake = Math.max(0, this.shake - dt);
    this.pacePop = Math.max(0, this.pacePop - dt);
    this.paceLostT = Math.max(0, this.paceLostT - dt);
    if (this.breakT >= 0) this.breakT += dt;
    if (this.banner) { this.banner.t += dt; if (this.banner.t > BANNER_T) this.banner = null; }
  }

  draw(ctx) {
    const W = CFG.W;
    const g = this.game, run = g.run, player = g.player;
    ctx.globalAlpha = 1;
    // ---- row 1: logo, km, coins, pause --------------------------------------------------
    sprite(ctx, 'logo_small', M + 4, ROW1 + 2); // nudged in so the speed streak keeps a real gutter from the screen edge

    const pausePressed = g.input.down.has('pause');
    let x = W - M - PH;
    slice9(ctx, 'panel', x, ROW1, PH, PH, 4);
    sprite(ctx, 'icon_pause', x + 5, ROW1 + 4 + (pausePressed ? 1 : 0));
    if (pausePressed) slice9(ctx, 'panel', x, ROW1, PH, PH, 4, 0.6);

    const coinStr = String(run.coins);
    const coinTextW = Math.max(measureText('000', 1, true), measureText(coinStr, 1, true));
    const cw = 5 + 9 + 4 + coinTextW + 5;
    x -= 4 + cw;
    const b = this.bump > 0 ? 1 : 0;
    slice9(ctx, 'panel', x - b, ROW1 - b, cw + 2 * b, PH + 2 * b, 4);
    sprite(ctx, 'coin_icon', x + 5, ROW1 + 3);
    drawText(ctx, coinStr, x + 5 + 9 + 4, ROW1 + 4 - b, { color: b ? P.gold : P.white, tabular: true });

    // the race distance: real metres scaled so the finish line reads exactly 42.195 km
    const lv = g.level, km = (((run.endless ? run.total : Math.min(run.distance, lv.finishZ || Infinity)) * (lv.kmScale || 1)) / 1000).toFixed(3) + ' KM';
    const dw = 5 + 7 + 4 + measureText(run.endless ? '000.000 KM' : '00.000 KM', 1, true) + 5;
    x -= 4 + dw;
    slice9(ctx, 'panel', x, ROW1, dw, PH, 4);
    sprite(ctx, 'pin_icon', x + 5, ROW1 + 4);
    drawText(ctx, km, x + 5 + 7 + 4, ROW1 + 4, { color: P.white, tabular: true });

    // ---- row 2: hearts, stamina, multiplier ----------------------------------------------
    const sh = this.shake > 0 ? (Math.floor(this.shake * 30) % 2 ? 1 : -1) : 0;
    const hw = 5 + 3 * 11 + 2 * 2 + 5;
    slice9(ctx, 'panel', M + sh, ROW2, hw, PH, 4);
    for (let i = 0; i < run.maxHearts; i++) {
      const hx = M + sh + 5 + i * 13, hy = ROW2 + 3;
      if (i < run.hearts) sprite(ctx, 'heart_full', hx, hy);
      else if (i === this.breakIdx && this.breakT >= 0 && this.breakT < 0.4) {
        const fr = Math.min(2, Math.floor(this.breakT / 0.13));
        sprite(ctx, `heart_break_${fr}`, hx - 1, hy - 1);
      } else sprite(ctx, 'heart_empty', hx, hy);
    }

    const sx = M + hw + 4;
    const label = 'STAMINA', lw = measureText(label);
    const bw = SEGS * 6 - 1;
    const sw = 5 + lw + 4 + bw + 5;
    slice9(ctx, 'panel', sx, ROW2, sw, PH, 4);
    const frac = clamp(run.stamina, 0, 1);
    const low = player.stamina.low;
    drawText(ctx, label, sx + 5, ROW2 + 4, { color: low && Math.floor(this.t * 5) % 2 ? '#ff8a78' : P.white });
    const lit = Math.ceil(frac * SEGS - 1e-6);
    const flash = Math.floor(this.t * 6) % 2 === 0;
    const onName = low ? (flash ? 'seg_red' : 'seg_amber') : frac < 0.5 ? 'seg_amber' : 'seg_on';
    for (let i = 0; i < SEGS; i++) sprite(ctx, i < lit ? onName : 'seg_off', sx + 5 + lw + 4 + i * 6, ROW2 + 4.5 | 0);

    // ---- pace panel (prototype): the TOTAL score multiplier (gorengan x pace), the pace meter toward the next tier (teal, gold
    // at the top tier) and, while a gorengan runs, its seconds as yellow ticks under the number. Always shown, so x1 teaches it.
    {
      const mx = sx + sw + 4;
      const total = run.scoreMultiplier;
      const label2 = 'x' + (Number.isInteger(total) ? total : total.toFixed(1));
      const tw = Math.max(measureText('x1.5', 1, true), measureText(label2, 1, true));
      const SEG = 5, mw = 5 + tw + 4 + SEG * 4 - 1 + 5;
      const pop = this.pacePop > 0 || this.bumpSecondary > 0 ? 1 : 0;
      slice9(ctx, 'panel', mx - pop, ROW2 - pop, mw + 2 * pop, PH + 2 * pop, 4);
      const top = run.paceTier >= TIERS.length - 1;
      const lost = this.paceLostT > 0 && Math.floor(this.paceLostT * 12) % 2 === 0;
      const col = lost ? '#ff8a78' : run.multiplier > 1 ? P.yellow : top ? P.gold : P.white;
      drawText(ctx, label2, mx + 5, ROW2 + 4 - pop, { color: col, tabular: true });
      if (run.multiplier > 1) {
        const ticks = Math.ceil(run.multTime - 1e-6);
        ctx.fillStyle = P.yellow;
        for (let i = 0; i < ticks; i++) ctx.fillRect(mx + 5 + i * 4, ROW2 + 12, 3, 1);
      }
      const frac = top ? 1 : run.pace - run.paceTier;
      const lit = Math.floor(frac * SEG + 1e-6);
      const bx = mx + 5 + tw + 4, glow = top && Math.floor(this.t * 6) % 2 === 0;
      for (let i = 0; i < SEG; i++) {
        ctx.fillStyle = i < lit ? (top ? (glow ? P.gold : P.yellow) : P.teal) : '#4d3023';
        ctx.fillRect(bx + i * 4, ROW2 + 4, 3, 8);
      }
    }

    // The sign slides out from under the HUD strip: clipped below row 2 so it never overlaps the panels.
    // At rest (restY) it sits fully inside the clip, so the text is never cut.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, ROW2 + PH + 2, W, CFG.H);
    ctx.clip();
    this.drawBanner(ctx);
    ctx.restore();
  }

  // Painted street sign hung on two ropes; swings in from above, then lifts away. Position-only
  // animation: the text is always fully drawn and readable.
  drawBanner(ctx) {
    const W = CFG.W;
    const b = this.banner;
    if (!b) return;
    // long names wrap onto two lines (never shrink below scale 2, never touch the screen edges: 14 px gutter each side)
    const scale = 2, maxW = W - 28 - 28;
    let lines = [b.name];
    if (measureText(b.name, scale) > maxW) {
      const words = b.name.split(' ');
      let best = null;
      for (let i = 1; i < words.length; i++) { const a = words.slice(0, i).join(' '), c = words.slice(i).join(' '), m = Math.max(measureText(a, scale), measureText(c, scale)); if (!best || m < best.m) best = { a, c, m }; }
      if (best) lines = [best.a, best.c];
    }
    const tw = Math.max(...lines.map((l) => measureText(l, scale)));
    const w = tw + 28, lh = 7 * scale, h = lines.length === 1 ? 30 : 2 * lh + 4 + 18;
    const restY = 52;
    let y, off;
    const tIn = 0.5, tOut = 0.4, tHold = BANNER_T - tOut;
    if (b.t < tIn) { const k = easeOut(b.t / tIn); y = -h - 8 + (restY + h + 8) * k; off = 0; }
    else if (b.t < tHold) y = restY;
    else y = restY - (restY + h + 8) * easeIn((b.t - tHold) / tOut);
    off = b.t < tHold ? Math.round(Math.sin(b.t * 8) * 12 * Math.exp(-b.t * 2.6)) : 0;
    const cx = W / 2, x = clamp(Math.round(cx - w / 2 + off), 4, Math.max(4, W - w - 4));
    y = Math.round(y);
    // ropes: fixed anchors at the top edge, free ends at the sign's upper corners
    ctx.fillStyle = P.trunkHi;
    const rope = (ax, bx) => {
      const n = Math.max(1, y + 4);
      for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(ax + (bx - ax) * (i / n)), Math.round(-2 + (y + 3) * (i / n)), 1, 1);
    };
    rope(Math.round(cx - w / 2 + 8), x + 8); rope(Math.round(cx + w / 2 - 9), x + w - 9);
    slice9(ctx, 'sign', x, y, w, h, 4);
    const th = lines.length * lh + (lines.length - 1) * 4, ty0 = y + Math.floor((h - th) / 2);
    lines.forEach((l, i) => drawText(ctx, l, x + w / 2, ty0 + i * (lh + 4), { align: 'center', color: P.white, scale }));
  }
}
