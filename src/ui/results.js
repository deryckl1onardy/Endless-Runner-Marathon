// Results: a race-bib card (rounded corners, four safety-pin holes, torn bottom edge, bib 087) with
// the run summary, an optional rotated REKOR BARU! stamp, and LARI LAGI / MENU.
import { CFG } from '../config.js';
import { P } from '../sprites/palette.js';
import { drawText, measureText } from './font.js';
import { ButtonSet, sprite } from './widgets.js';
import { getFrame } from '../sprites/atlas-loader.js';

const STAMP = '#a8261f';
const PAPER = '#fff8ea';

const bibCache = {};
function bibCanvas(BW, BH) {
  const key = BW + 'x' + BH;
  if (bibCache[key]) return bibCache[key];
  const c = document.createElement('canvas'); c.width = BW; c.height = BH;
  const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  // torn bottom: sawtooth edge, 6px teeth 4px deep
  for (let cx = 0; cx < BW; cx++) {
    const bottom = BH - 1 - Math.floor(Math.abs((cx % 12) - 6) * 0.66);
    x.fillStyle = P.ink; x.fillRect(cx, 0, 1, bottom + 1);
    if (cx > 0 && cx < BW - 1) { x.fillStyle = PAPER; x.fillRect(cx, 1, 1, Math.max(0, bottom - 1)); }
  }
  x.fillStyle = P.ink; x.fillRect(0, 0, BW, 1);
  x.fillStyle = PAPER; x.fillRect(1, 1, BW - 2, 1);
  x.fillStyle = P.wallSh; x.fillRect(1, 2, BW - 2, 1);                        // paper lip under the top edge
  x.fillStyle = PAPER; x.fillRect(1, 3, BW - 2, 1);
  for (const [px, py] of [[0, 0], [BW - 1, 0]]) x.clearRect(px, py, 1, 1);
  for (const [px, py] of [[1, 1], [BW - 2, 1]]) { x.clearRect(px, py, 1, 1); x.fillStyle = P.ink; x.fillRect(px, py, 1, 1); }
  // four safety-pin holes: dark hole, pale ring, tiny pin glint
  const hole = (hx, hy) => {
    x.fillStyle = P.wallDk; x.fillRect(hx - 3, hy - 2, 7, 5); x.fillRect(hx - 2, hy - 3, 5, 7);
    x.fillStyle = P.ink; x.fillRect(hx - 2, hy - 1, 5, 3); x.fillRect(hx - 1, hy - 2, 3, 5);
    x.fillStyle = '#b8b0a4'; x.fillRect(hx - 1, hy, 3, 1);
  };
  hole(11, 11); hole(BW - 12, 11); hole(11, BH - 24); hole(BW - 12, BH - 24);
  bibCache[key] = c;
  return c;
}

// race distance: real metres scaled so the finish line reads 42.195 km
const fmtKm = (m, lv, endless) => (((endless ? m : Math.min(m, lv.finishZ || Infinity)) * (lv.kmScale || 1)) / 1000).toFixed(3) + ' KM';
const fmtTime = (s) => { const t = Math.floor(s); return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };

export class Results {
  constructor(game, gm) {
    this.game = game; this.gm = gm;
    this.buttons = new ButtonSet();
    this.data = null; this.t = 0;
    this.handler = {
      down: (x, y) => this.buttons.down(x, y),
      move: (x, y) => this.buttons.move(x, y),
      up: (x, y) => this.buttons.up(x, y),
      hover: (x, y) => this.buttons.hover(x, y),
    };
  }

  enter(data) {
    this.data = data; this.t = 0;
    this.layout();
  }

  // Portrait: the 200x254 bib centred, stats stacked, buttons stacked. Landscape: a 280x190 bib to the right of the runner,
  // stats in a 2x2 grid, buttons side by side.
  layout() {
    const W = CFG.W, H = CFG.H;
    this.land = W > H * 1.05;
    // a finished marathon also offers LARI TERUS! (endless), so the card is taller for the extra button
    const more = !!(this.data && this.data.finished && !this.data.endless && this.game.endlessOK);
    this.more = more;
    const BW = this.land ? 280 : 200, BH = this.land ? (more ? 218 : 198) : (more ? 284 : 254);
    this.BW = BW; this.BH = BH;
    const x0 = this.land ? Math.max(Math.round(W * 0.32), W - BW - 12) : (W - BW) >> 1;
    const y0 = Math.max(6, Math.round((H - BH) / 2));
    this.card = { x: x0, y: y0 };
    this.buttons.focus = 0; this.buttons.kbd = false;
    const again = () => this.gm.restart(), menu = () => this.gm.toMenu(), endless = () => this.gm.continueEndless();
    if (more) this.buttons.set(this.land ? [
      { id: 'endless', label: 'LARI TERUS!', x: x0 + 22, y: y0 + 150, w: BW - 44, h: 24, kind: 'primary', scale: 2, onClick: endless },
      { id: 'again', label: 'LARI LAGI', x: x0 + 22, y: y0 + 180, w: 120, h: 24, kind: 'secondary', scale: 2, onClick: again },
      { id: 'menu', label: 'MENU', x: x0 + 22 + 120 + 16, y: y0 + 180, w: BW - 44 - 136, h: 24, kind: 'secondary', scale: 2, onClick: menu },
    ] : [
      { id: 'endless', label: 'LARI TERUS!', x: x0 + 22, y: y0 + 184, w: BW - 44, h: 28, kind: 'primary', scale: 2, onClick: endless },
      { id: 'again', label: 'LARI LAGI', x: x0 + 22, y: y0 + 216, w: BW - 44, h: 24, kind: 'secondary', scale: 2, onClick: again },
      { id: 'menu', label: 'MENU', x: x0 + 22, y: y0 + 244, w: BW - 44, h: 24, kind: 'secondary', scale: 2, onClick: menu },
    ]);
    else this.buttons.set(this.land ? [
      { id: 'again', label: 'LARI LAGI', x: x0 + 22, y: y0 + 158, w: 120, h: 28, kind: 'primary', scale: 2, onClick: again },
      { id: 'menu', label: 'MENU', x: x0 + 22 + 120 + 16, y: y0 + 158, w: BW - 44 - 136, h: 28, kind: 'secondary', scale: 2, onClick: menu },
    ] : [
      { id: 'again', label: 'LARI LAGI', x: x0 + 22, y: y0 + 186, w: BW - 44, h: 28, kind: 'primary', scale: 2, onClick: again },
      { id: 'menu', label: 'MENU', x: x0 + 22, y: y0 + 218, w: BW - 44, h: 24, kind: 'secondary', scale: 2, onClick: menu },
    ]);
  }

  update(dt) { this.t += dt; }

  key(e) {
    const k = e.key;
    if (k === 'ArrowDown' || k === 'ArrowRight' || k === 's' || k === 'd') { this.buttons.step(1); return true; }
    if (k === 'ArrowUp' || k === 'ArrowLeft' || k === 'w' || k === 'a') { this.buttons.step(-1); return true; }
    if (k === 'Enter' || k === ' ') { e.preventDefault(); this.buttons.activate(); return true; }
    if (k === 'Escape' || k === 'm' || k === 'M') { this.gm.toMenu(); return true; }
    return false;
  }

  draw(ctx) {
    const d = this.data;
    if (!d) return;
    const W = CFG.W, BW = this.BW, BH = this.BH, lv = this.game.level;
    ctx.globalAlpha = 0.5; ctx.fillStyle = P.ink; ctx.fillRect(0, 0, W, CFG.H); ctx.globalAlpha = 1;
    // the card settles into place (position only; it is fully drawn from the first frame)
    const slide = Math.round(14 * Math.pow(1 - Math.min(1, this.t / 0.3), 2));
    const { x, y: y0 } = this.card;
    const y = y0 + slide;
    ctx.drawImage(bibCanvas(BW, BH), x, y);

    // bib number (left) and the stamp or wordmark (right)
    drawText(ctx, '087', x + 18, y + 14, { color: P.ink, scale: 4, tabular: true });
    if (d.record) this.drawStamp(ctx, x + 142, y + 29);
    else { const lf = getFrame('ui', 'logo_small'); sprite(ctx, 'logo_small', x + 146 - (lf.w >> 1), y + 26); }

    // title band
    const band = d.finished ? P.shutterDk : P.maroon;
    ctx.fillStyle = P.ink; ctx.fillRect(x + 12, y + 56, BW - 24, 26);
    ctx.fillStyle = band; ctx.fillRect(x + 13, y + 57, BW - 26, 24);
    drawText(ctx, d.finished ? 'FINISH!' : 'KECAPEAN!', x + BW / 2, y + 57 + 5, { align: 'center', color: P.white, scale: 2 });

    // stat rows: label left, dotted leader, value right
    const rows = [['JARAK', fmtKm(d.distance, lv, d.endless)], ['SKOR', String(d.score)], ['KOIN', String(d.coins)], ['WAKTU', fmtTime(d.time)]];
    if (this.land) {
      // 2x2 grid: small label over a big value, each cell centred in its half of the card
      const cw = (BW - 32) / 2;
      rows.forEach(([lab, val], i) => {
        const cx = x + 16 + (i % 2) * cw + cw / 2, cy = y + 90 + Math.floor(i / 2) * 33;
        drawText(ctx, lab, cx, cy, { align: 'center', color: P.brown });
        drawText(ctx, val, cx, cy + 9, { align: 'center', color: P.ink, scale: 2, tabular: true });
      });
    } else rows.forEach(([lab, val], i) => {
      const ry = y + 90 + i * 22;
      drawText(ctx, lab, x + 16, ry + 7, { color: P.brown });
      const vw = measureText(val, 2, true);
      drawText(ctx, val, x + BW - 16, ry + 3, { align: 'right', color: P.ink, scale: 2, tabular: true });
      ctx.fillStyle = P.wallDk;
      for (let dx = x + 16 + measureText(lab) + 5; dx < x + BW - 16 - vw - 5; dx += 3) ctx.fillRect(dx, ry + 13, 1, 1);
    });

    // buttons ride with the card while it settles
    const items = this.buttons.items;
    const base = items.map((b) => b.y);
    items.forEach((b) => { b.y += slide; });
    this.buttons.draw(ctx);
    items.forEach((b, i) => { b.y = base[i]; });
  }

  drawStamp(ctx, cx, cy) {
    const bump = Math.max(0, 1 - this.t / 0.25);
    const w = 70, h = 42;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const s = c.getContext('2d'); s.imageSmoothingEnabled = false;
    s.fillStyle = STAMP;
    s.fillRect(0, 0, w, 2); s.fillRect(0, h - 2, w, 2); s.fillRect(0, 0, 2, h); s.fillRect(w - 2, 0, 2, h);   // outer frame
    s.fillRect(4, 4, w - 8, 1); s.fillRect(4, h - 5, w - 8, 1); s.fillRect(4, 4, 1, h - 8); s.fillRect(w - 5, 4, 1, h - 8);   // inner hairline frame
    drawText(s, 'REKOR', w / 2, 6, { align: 'center', color: STAMP, scale: 2 });
    drawText(s, 'BARU!', w / 2, 21, { align: 'center', color: STAMP, scale: 2 });
    // a stamp landing: starts 5px high and a touch tilted extra, then thumps down
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(cx), Math.round(cy - bump * 5));
    ctx.rotate(-0.16 - bump * 0.05);
    ctx.drawImage(c, -(w >> 1), -(h >> 1));
    ctx.restore();
  }
}
