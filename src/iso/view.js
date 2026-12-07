// The isometric picture. Draws the shared simulation (game.player, game.world hazards / pickups / floor, game.fx, game.run)
// as a painter's-order diorama on top of the baked scenery (see world.js). It owns no gameplay state: only the camera,
// the lazy bake budget and the purely visual animation of things that are already on screen.
import { CFG } from '../config.js';
import { S, HM, SPEED_SPAN, SUN, anchorFor, menuAnchor, clamp, lerp } from './cfg.js';
import { R } from './gfx.js';
import { PI } from './palette.js';
import { getSheet, getFrame } from '../sprites/atlas-loader.js';
import { getStack, drawStack, drawFootprintShadow, bakeStack, bakeSunShadow, headingOf, turnOf } from './stacks.js';
import { runnerFrame, coinFrame, estehSprite, gorenganSprite, lampSprite, personFrame, pigeonFrame, catFrame, cyclistFrame } from './art.js';
import { walkerAt, drawFlag, drawLaundry, drawSmoke, lampShadowSprite, ellipseShadow } from './actors.js';
import { puddleFrame, DECK_SEG } from './set.js';
import { lanternFrame, lanternLinePoints, lionFrame, drumSprite, umbrellaPerson, arcadeBay, ARCADE_BAY, GC } from './glodok.js';
import { hexToRgb } from './palette.js';
import { porterFrame, drawBunting, drawGarments, drawCall, JPO } from './tanahabang.js';
import { bakeTrain, TRAIN, VIADUCT } from './sudirman.js';
import { bakeMonas, drawFlameFlicker, drawJet, CONFETTI, MONAS } from './monas.js';
import { deerFrame, kiteFrame, rideSprite } from './medan.js';
import { Field, racerFrame, drawPaceBalloon, drawSparkle } from './field.js';
import { bakeWaterTable } from './water.js';
import { Chatter } from './chatter.js';

const AHEAD = 85, BEHIND = 48;                 // metres of statics kept baked around the runner (the screen sees ~ -30 .. +65)

export class IsoView {
  constructor({ ctx, game, scene }) {
    this.ctx = ctx; this.game = game; this.scene = scene;
    this.items = []; this.shadows = []; this.under = [];
    this.cam = { x: 0, z: 0 };
    { const m = menuAnchor(CFG.W, CFG.H); this.axf = m.x; this.ayf = m.y; }
    this.troupes = new Map(); this.keepClear = [];
    this.snapNext = true; this.warmNext = true;
    this.field = new Field(); this.nearRunners = 0;
    this.hitFlash = 0; this.shake = 0; this.t = 0;
    this.st = {
      bajaj: getStack('bajaj'), moto: getStack('moto'), gerobak: getStack('gerobak'),
      cone: getStack('cone'), barrier: getStack('barrier'), crate: getStack('crate'),
      rombong: getStack('rombong'), tumpukan: getStack('tumpukan'), kurir: getStack('kurir'),
      angkot: getStack('angkot'), troli: getStack('troli'), rakkain: getStack('rakkain'), bis: getStack('bis'),
      sedan_white: getStack('sedan_white'), sedan_silver: getStack('sedan_silver'), sedan_taxi: getStack('sedan_taxi'),
    };
    this.confetti = []; this.trainTick = 0; this.monasDZH = 40; this.Tl = 0; this.lift = 0;
    const bake = (name, hx, hz, turnSeed) => {
      const d = this.st[name], turn = turnOf(d, headingOf(hx, hz));
      return { spr: bakeStack(d, turn), shadow: bakeSunShadow(d, turn) };
    };
    this.baked = { cone: bake('cone', 0.7, 0.3), crate: bake('crate', 0.12, 1), barrier: bake('barrier', 1, 0), rombong: bake('rombong', 0, 1), tumpukan: bake('tumpukan', 0.1, 1), kurir: bake('kurir', 0, 1), rakkain: bake('rakkain', 0.1, 1) };
    game.run.on('hit', () => { this.hitFlash = 0.25; this.shake = 0.3; });
    game.run.on('restart', () => { this.hitFlash = 0; this.troupes.clear(); this.confetti.length = 0; this.resetTrains(); });
    game.run.on('finish', () => this.burstConfetti());
    game.run.on('lap', () => this.burstConfetti());
    game.run.on('wrap', () => { this.troupes.clear(); this.resetTrains(); });
    this.chatter = new Chatter(this);                         // NPC speech bubbles (prototype)
    this.skyRgb = scene.route.map((d) => d.tint.sky.map(hexToRgb));
    this.skyBands = scene.route[0].tint.sky.slice();
  }

  // session hook: the runner jumped (reset / skipTo): snap the camera and re-bake around him before the next frame
  snap() { this.snapNext = true; this.warmNext = true; }
  // the viewport changed: re-place the camera anchor without re-baking anything
  reanchor() { this.snapNext = true; }

  // ---------------------------------------------------------------------------------------- camera
  setCamera(rs, dt) {
    const c = this.cam, game = this.game;
    c.z = rs.dist;
    const sp = clamp(((rs.speed ?? game.player.speed) - SPEED_SPAN[0]) / (SPEED_SPAN[1] - SPEED_SPAN[0]), 0, 1);
    const menu = game.gm.state === 'menu';
    // landscape framing lift: while a tall landmark (the MRT train, the Monas) is near, the runner's feet ease down the frame
    const want = menu ? 0 : this.landmarkNear(rs.dist);
    this.lift += (want - this.lift) * (this.snapNext ? 1 : 1 - Math.exp(-1.7 * dt));
    const an = menu ? menuAnchor(CFG.W, CFG.H) : anchorFor(sp, CFG.W, CFG.H, this.lift);
    const tx = an.x, ty = an.y;
    if (this.snapNext) { c.x = rs.laneX; this.axf = tx; this.ayf = ty; this.snapNext = false; }
    const k = 1 - Math.exp(-(menu ? 8 : 2.2) * dt);
    c.x += (rs.laneX - c.x) * (1 - Math.exp(-5 * dt));
    this.axf += (tx - this.axf) * k; this.ayf += (ty - this.ayf) * k;
    let sh = 0;
    if (this.shake > 0) sh = Math.floor(this.shake * 40) % 2 ? 1 : -1;
    this.csx = Math.round((c.x + c.z) * S); this.csy = Math.round((c.x - c.z) * S * 0.5) + sh;
    this.ax = Math.round(this.axf * CFG.W); this.ay = Math.round(this.ayf * CFG.H);
  }
  // 1 while a tall landmark is within view range of the runner (the Monas beside the road, a train about to pass / passing), else 0
  landmarkNear(cz) {
    const sc = this.scene, m = sc.monas;
    if (m && m.z - cz > -12 && m.z - cz < 40) return 1;
    for (const tr of sc.trains) { const dz = tr.z - cz; if (tr.state === 'run' || (tr.state === 'idle' && dz < 46 && dz > -12)) return 1; }
    return 0;
  }
  // the diorama scale of the Monas for the live frame: its whole height (plinth, shaft, flame) stays well inside the HUD margins
  monasFh() { const Hs = clamp(CFG.H * 0.3, 76, 150); return Math.round(((Hs - 18) / MONAS.full) * 100) / 100; }
  sx(x, z) { return this.ax + (x + z) * S - this.csx; }
  sy(x, z, y = 0) { return this.ay + (x - z) * S * 0.5 - this.csy - y * HM; }

  // ---------------------------------------------------------------------------------------- helpers
  push(k, f) { this.items.push({ k, f }); }
  blit(spr, x, y, alpha) {
    const ctx = this.ctx;
    if (alpha !== undefined && alpha < 1) { const pa = ctx.globalAlpha; ctx.globalAlpha = pa * alpha; ctx.drawImage(spr.canvas, Math.round(x + spr.ox), Math.round(y + spr.oy)); ctx.globalAlpha = pa; }
    else ctx.drawImage(spr.canvas, Math.round(x + spr.ox), Math.round(y + spr.oy));
  }
  onScreen(spr, x, y, pad = 0) {
    const dx = x + spr.ox, dy = y + spr.oy;
    return dx < CFG.W + pad && dy < CFG.H + pad && dx + spr.canvas.width > -pad && dy + spr.canvas.height > -pad;
  }

  // Bake what is about to be needed. budget 0 = everything in range (used at start and after a jump).
  warm(cz, budget) {
    const sc = this.scene;
    sc.ground.ensure(cz, budget ? 1 : 0, BEHIND, AHEAD);
    let n = 0;
    for (const s of sc.statics) {
      const zc = s.zc ?? s.z;
      if (!s.make) continue;
      if (zc < cz - BEHIND - 50) { s.spr = null; continue; }
      if (s.spr || zc > cz + AHEAD || zc < cz - BEHIND) continue;
      if (budget && n >= budget) continue;
      s.spr = s.make(); n++;
    }
    for (const dk of sc.decks) for (let i = 0; i < dk.n; i++) { const za = dk.z0 + i * DECK_SEG; if (za > cz - 30 && za < cz + 90) dk.bake(i); }
  }

  // ---------------------------------------------------------------------------------------- render
  render(alpha, dt, now = 0) {
    const ctx = this.ctx, game = this.game, W = CFG.W, H = CFG.H, sc = this.scene;
    const p = game.player, rs = p.renderState(alpha);
    rs.speed = p.speed;
    this.setCamera(rs, dt);
    const cz = this.cam.z;
    const sdt = game.paused ? 0 : dt;
    this.t = game.world.time;
    const t = this.t;
    if (this.warmNext) { this.warm(cz, 0); this.warmNext = false; } else this.warm(cz, 3);
    if (this.hitFlash > 0) this.hitFlash -= sdt;
    if (this.shake > 0) this.shake -= sdt;
    this.items.length = 0; this.shadows.length = 0; this.under.length = 0;

    // ---- sky + table ------------------------------------------------------------------------------
    ctx.fillStyle = PI.ink; ctx.fillRect(0, 0, W, H);
    const Tl = 2 * -22 * S + this.ax + 2 * this.ay - this.csx - 2 * this.csy;          // far slab edge: sx + 2 sy = T
    this.Tl = Tl;
    this.updateSky(cz);
    const bands = this.skyBands.length, skyH = Math.min(H, H * 0.62);
    ctx.save();
    ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(W, -4); ctx.lineTo(W, (Tl - W) / 2); ctx.lineTo(0, Tl / 2); ctx.closePath(); ctx.clip();
    for (let i = 0; i < bands; i++) { ctx.fillStyle = this.skyBands[i]; const y0 = Math.floor(i * skyH / bands), y1 = Math.floor((i + 1) * skyH / bands); ctx.fillRect(0, i === 0 ? -4 : y0, W, i === bands - 1 ? H : y1 - y0 + (i === 0 ? 4 : 0)); }
    ctx.restore();

    // ---- ground chunks ---------------------------------------------------------------------------
    for (const c of sc.ground.chunksAround(cz, BEHIND, AHEAD)) {
      const dx = Math.round(this.ax + c.sx0 - this.csx), dy = Math.round(this.ay + c.sy0 - this.csy);
      if (dx > W || dy > H || dx + c.canvas.width < 0 || dy + c.canvas.height < 0) continue;
      ctx.drawImage(c.canvas, dx, dy);
    }

    this.monasDZH = (W - this.ax) / S - (sc.monas ? sc.monas.x : 0) - 3;
    this.parkT = 0;
    this.queueStatics(cz, t);
    this.queueSudirman(cz, t, sdt, rs);
    this.queueMonas(cz, t, sdt, rs);
    this.queuePark(cz, t);
    this.queueDeck(cz, rs);
    this.queueActors(rs, sdt, t);
    this.queueHazards(t, dt);
    this.queueField(rs, sdt, t);
    this.queuePickups(t);
    this.queueRunner(rs);
    this.queueFx();
    this.queueGates(cz);

    for (const u of this.under) u();                          // ground decals (puddles, warnings)
    for (const s of this.shadows) this.blit(s.spr, s.x, s.y);
    for (const sh of this.shadowFns || []) sh();
    this.shadowFns = [];
    this.items.sort((a, b) => a.k - b.k);
    for (const it of this.items) it.f();
    this.chatter.draw(ctx, sdt, rs);                          // speech bubbles sit on top of the diorama, under the screens

    this.drawWipe();
    if (this.hitFlash > 0) { ctx.globalAlpha = Math.min(1, this.hitFlash * 1.2); ctx.fillStyle = PI.red; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  }

  // the lap wipe: ink blocks sweep in diagonally from the top left, the world is swapped behind them, then they sweep out again
  drawWipe() {
    const w = this.game.wipe;
    if (!w) return;
    const ctx = this.ctx, B = 14, cols = Math.ceil(CFG.W / B), rows = Math.ceil(CFG.H / B);
    const a = clamp(w.t / w.dur, 0, 1), cover = w.phase === 'in' ? a : 1 - a;
    ctx.fillStyle = PI.ink;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const th = ((i + j) / (cols + rows)) * 0.7 + hashf(i, j) * 0.3;
      if (cover * 1.001 > th) ctx.fillRect(i * B, j * B, B, B);
    }
  }

  // sky ramp: lerp between the two districts' skies across a blend zone (palette tint carries over the border)
  updateSky(cz) {
    const bl = this.game.level.blend(cz + 12);
    const A = this.skyRgb[bl.a], B = this.skyRgb[bl.b];
    for (let i = 0; i < this.skyBands.length; i++) {
      const a = A[i], b = B[i];
      this.skyBands[i] = `rgb(${Math.round(lerp(a[0], b[0], bl.w))},${Math.round(lerp(a[1], b[1], bl.w))},${Math.round(lerp(a[2], b[2], bl.w))})`;
    }
  }

  // ---- statics ------------------------------------------------------------------------------------------
  queueStatics(cz, t) {
    const sc = this.scene, ctx = this.ctx;
    for (const s of sc.statics) {
      const zc = s.zc ?? s.z, dz = zc - cz;
      if (dz < -BEHIND || dz > AHEAD) continue;
      let spr = s.spr;
      if (s.tree) { const f = Math.floor((((t * 0.42 + s.phase) % 1) + 1) % 1 * s.tree.frames.length); spr = s.tree.frames[f]; }
      if (s.lamp) { const hh = hashf(Math.floor(t * 9), s.seed); spr = lampSprite(hh > 0.965 ? 0 : hh > 0.8 ? 2 : 1); }
      if (!spr) continue;
      const sx = this.sx(s.x, s.z), sy = this.sy(s.x, s.z);
      if (!this.onScreen(spr, sx, sy, 4)) continue;
      if (s.tree) this.shadows.push({ spr: s.tree.shadow, x: sx, y: sy });
      else if (s.shadowSpr) this.shadows.push({ spr: s.shadowSpr, x: sx, y: sy });
      else if (s.lamp) this.shadows.push({ spr: lampShadowSprite(), x: sx, y: sy });
      this.push(s.key, () => this.blit(spr, sx, sy));
    }
    // living bits attached to the static world (flags, laundry, smoke, the museum flag)
    for (const f of sc.flags) {
      if (f.z - cz < -30 || f.z - cz > 55) continue;
      const x = this.sx(f.x, f.z), y = this.sy(f.x, f.z, f.y);
      this.push(f.x - f.z - 0.2, () => drawFlag(ctx, Math.round(x), Math.round(y), 12, 8, t, f.seed, 12));
    }
    for (const l of sc.laundry) {
      if (l.z - cz < -30 || l.z - cz > 55) continue;
      const ax_ = this.sx(l.x + 0.4, l.z), ay_ = this.sy(l.x + 0.4, l.z, l.y), bx = this.sx(l.x + 0.4, l.z + l.span), by = this.sy(l.x + 0.4, l.z + l.span, l.y);
      this.push(l.x - l.z + 0.3, () => drawLaundry(ctx, Math.round(ax_), Math.round(ay_), Math.round(bx), Math.round(by), t, l.seed));
    }
    const fp = sc.flagPole;
    if (Math.abs(fp.z - cz) < 60) {
      const x = this.sx(fp.x, fp.z), y = this.sy(fp.x, fp.z, fp.y);
      this.push(fp.x - fp.z + 0.1, () => drawFlag(ctx, Math.round(x), Math.round(y) - 9, 20, 12, t, 1.7, 22));
    }
    this.queueLanterns(cz, t);
    for (const kp of sc.keepers) {
      if (kp.z - cz < -30 || kp.z - cz > 70) continue;
      const sx = this.sx(kp.x, kp.z), sy = this.sy(kp.x, kp.z), spr = personFrame({ v: kp.v, dir: 'f', frame: kp.fan ? Math.floor(t * 6) & 3 : 0, act: kp.fan ? 'fan' : 'walk', bib: false });
      if (this.onScreen(spr, sx, sy, 6)) {
        this.push(kp.x - kp.z + 0.2, () => this.blit(spr, sx, sy));
        if (kp.call) this.push(kp.x - kp.z + 0.9, () => drawCall(ctx, Math.round(sx), Math.round(sy) - 28, t, kp.seed));      // vendors calling out
      }
    }
    this.queueBunting(cz, t);
    this.queueJpoLife(cz, t);
    if (sc.incense && Math.abs(sc.incense.z - cz) < 50) {
      const x = this.sx(sc.incense.x, sc.incense.z), y = this.sy(sc.incense.x, sc.incense.z, sc.incense.y + 1.2);
      this.push(sc.incense.x - sc.incense.z + 2, () => drawSmoke(ctx, Math.round(x), Math.round(y), t + 3));
    }
    for (const w of sc.warungs) {
      if (Math.abs(w.z0 - cz) > 50) continue;
      if (w.lapak) {                                   // a PKL stall: cloth on a rail along its street face, swaying
        const ax = this.sx(w.x1 + 0.05, w.z0 + 0.4), ay = this.sy(w.x1 + 0.05, w.z0 + 0.4, 2.15), bx = this.sx(w.x1 + 0.05, w.z0 + 4.6), by = this.sy(w.x1 + 0.05, w.z0 + 4.6, 2.15);
        this.push(w.x1 - w.z0 - 2.3 + 0.35, () => drawGarments(ctx, Math.round(ax), Math.round(ay), Math.round(bx), Math.round(by), t, w.seed || 0));
        continue;
      }
      const x = this.sx(w.x1 - 0.5, w.z0 + 2.3), y = this.sy(w.x1 - 0.5, w.z0 + 2.3, 1.3);
      this.push(w.x1 - 0.5 - w.z0 - 2.3 + 0.2, () => drawSmoke(ctx, Math.round(x), Math.round(y), t));
    }
  }

  // ---- lantern lines across the street: rope + swaying paper lanterns, high above the road. A lantern that would land
  // on a hazard or a pickup on screen is left off, so nothing hangs in front of something the runner must read.
  queueLanterns(cz, t) {
    const sc = this.scene, ctx = this.ctx, game = this.game;
    this.keepClear.length = 0;
    for (const h of game.world.hazards) {
      if (h.type === 'pigeons' || h.z - cz < -8 || h.z - cz > 75) continue;
      const sx = this.sx(h.x, h.z), sy = this.sy(h.x, h.z);
      this.keepClear.push([sx - 26, sy - 40, sx + 26, sy + 8]);
    }
    for (const c of game.world.pickups) {
      if (c.taken || c.z - cz < -6 || c.z - cz > 75) continue;
      const sx = this.sx(c.x, c.z), sy = this.sy(c.x, c.z, c.y);
      this.keepClear.push([sx - 8, sy - 10, sx + 8, sy + 8]);
    }
    for (const ln of sc.lanternLines) {
      if (ln.z - cz < -14 || ln.z - cz > 70) continue;
      const ax = this.sx(ln.xa, ln.z), ay = this.sy(ln.xa, ln.z, ln.ya), bx = this.sx(ln.xb, ln.z), by = this.sy(ln.xb, ln.z, ln.yb);
      if (bx < -10 || ax > CFG.W + 10) continue;
      const { pts, rope } = lanternLinePoints(ax, ay, bx, by, ln.sag, t, ln.seed, ln.n);
      const key = (ln.xa + ln.xb) / 2 - ln.z + 7;
      this.push(key, () => {
        ctx.fillStyle = GC.dark;
        for (const [rx, ry] of rope) ctx.fillRect(Math.round(rx), Math.round(ry), 1, 1);
        for (const p of pts) {
          const spr = lanternFrame(p.f, p.tone);
          const px = Math.round(p.x + spr.ox), py = Math.round(p.y + spr.oy);
          let hid = false;
          for (const r of this.keepClear) if (p.x > r[0] && p.x < r[2] && p.y + 12 > r[1] && p.y < r[3]) { hid = true; break; }
          if (!hid) ctx.drawImage(spr.canvas, px, py);
        }
      });
      // the mast on the near pavement
      const mx = this.sx(ln.xb, ln.z), my0 = this.sy(ln.xb, ln.z), my1 = this.sy(ln.xb, ln.z, ln.yb);
      this.push(ln.xb - ln.z + 0.1, () => { R(ctx, GC.dark, Math.round(mx) - 1, Math.round(my1), 3, Math.round(my0 - my1)); R(ctx, GC.lac, Math.round(mx), Math.round(my1), 1, Math.round(my0 - my1)); R(ctx, GC.gold, Math.round(mx) - 1, Math.round(my1) - 1, 3, 2); });
    }
  }

  // ---- Tanah Abang: pennants strung across the street (leave off any pennant that would hang over something the runner must read)
  queueBunting(cz, t) {
    const ctx = this.ctx, sc = this.scene, skip = (px, py) => { for (const r of this.keepClear) if (px > r[0] && px < r[2] && py + 10 > r[1] && py < r[3]) return true; return false; };
    for (const ln of sc.buntingLines) {
      if (ln.z - cz < -14 || ln.z - cz > 70) continue;
      const ax = this.sx(ln.xa, ln.z), ay = this.sy(ln.xa, ln.z, ln.ya), bx = this.sx(ln.xb, ln.z), by = this.sy(ln.xb, ln.z, ln.yb);
      if (bx < -10 || ax > CFG.W + 10) continue;
      this.push((ln.xa + ln.xb) / 2 - ln.z + 7, () => drawBunting(ctx, Math.round(ax), Math.round(ay), Math.round(bx), Math.round(by), ln.sag, t, ln.seed, ln.n, skip, ln.pal || undefined));
    }
  }

  // ---- the pedestrian bridges: pigeons perched on the Tanah Abang roof (they flutter off now and then and come back), walkers crossing the deck
  queueJpoLife(cz, t) {
    const ctx = this.ctx, dy = JPO.deckY;
    void ctx;
    for (const jp of this.scene.jpos) {
      if (Math.abs(jp.z - cz) > 60) continue;
      const ry = JPO.roofY + 0.05;
      for (const pg of jp.pigeons) {
        const u = (((t + pg.ph) % pg.period) + pg.period) % pg.period / pg.period;
        let x = pg.x, z = pg.z, y = ry, spr;
        if (u < 0.08) { const k = u / 0.08; x += 7 * k; z += 9 * k; y += 3.5 * Math.sin(k * 2.2) + 2 * k; spr = pigeonFrame('fly', Math.floor(t * 14 + pg.ph) & 1); }
        else if (u > 0.55 && u < 0.63) { const k = 1 - (u - 0.55) / 0.08; x += 7 * k; z += 9 * k; y += 3.5 * Math.sin(k * 2.2) + 2 * k; spr = pigeonFrame('fly', Math.floor(t * 14 + pg.ph) & 1); }
        else if (u < 0.55) spr = pigeonFrame('peck', Math.floor((t * 2.6 + pg.ph) % 5) < 1 ? 1 : 0);
        else continue;
        const sx = this.sx(x, z), sy = this.sy(x, z, y);
        if (this.onScreen(spr, sx, sy, 6)) this.push(5001, () => this.blit(spr, sx, sy));
      }
      // people crossing the bridge, both ways, at a walking pace
      for (let i = 0; i < 5; i++) {
        const per = 16 + i * 1.7, u = (((t * 1 + i * 5.3) % per) + per) % per / per, dirR = i % 2 === 0;
        const px = dirR ? -JPO.hx + 0.9 + u * (2 * JPO.hx - 1.8) : JPO.hx - 0.9 - u * (2 * JPO.hx - 1.8), pz = jp.z + 0.8 + (i % 3) * 0.7;
        const spr = personFrame({ v: 5 + i * 9, dir: dirR ? 'f' : 'b', frame: Math.floor(t * 5 + i) & 3, act: 'walk', bib: false, acc: jp.roofless ? (i % 2 ? 'bag' : '') : (i % 2 ? 'bag' : 'hijab') });
        const sx = this.sx(px, pz), sy = this.sy(px, pz, dy);
        if (this.onScreen(spr, sx, sy, 6)) this.push(5000.5, () => this.blit(spr, sx, sy));
      }
    }
  }

  // ---- the raised walkways ---------------------------------------------------------------------------------
  // ---- Sudirman: the MRT train on the viaduct, site workers, the far carriageway's traffic -------------------------------
  resetTrains() { for (const tr of this.scene.trains) { tr.state = 'idle'; tr.t0 = 0; } }

  queueSudirman(cz, t, dt, rs) {
    const ctx = this.ctx, sc = this.scene, game = this.game;
    // trains: one passes when the runner draws near its trigger (a big depth moment: it rushes along the viaduct above the far kerb)
    const TV = 24, trainSpr = sc.trains.length ? bakeTrain() : null;
    for (const tr of sc.trains) {
      const dz = tr.z - cz;
      if (tr.state === 'done' && dz > 90) tr.state = 'idle';
      if (tr.state === 'idle' && dz < 28 && dz > -10 && !game.paused) { tr.state = 'run'; tr.t0 = t; tr.zs = cz; if (game.audio && game.audio.mrt) game.audio.mrt(tr.dir); }
      if (tr.state !== 'run') continue;
      const e = Math.max(0, t - tr.t0), len = trainSpr.len;
      const zr = tr.dir > 0 ? tr.zs - 48 - len + TV * e : tr.zs + 84 - TV * e;
      if (zr + len < cz - 44 || zr > cz + 110) { if (e > 1) { tr.state = 'done'; continue; } }
      const xn = (tr.dir > 0 ? VIADUCT.trackX[0] : VIADUCT.trackX[1]) + TRAIN.w / 2;
      const sx = this.sx(xn, zr), sy = this.sy(xn, zr, VIADUCT.y1);
      // its shadow races over the pavement and the road edge below (a depth cue that also reads when the train itself is above the frame)
      { const xa = xn - TRAIN.w + SUN.kx * VIADUCT.y1, xb = xn + SUN.kx * (VIADUCT.y1 + TRAIN.h * 0.5), z0 = zr + SUN.kz * VIADUCT.y1, z1 = zr + len + SUN.kz * VIADUCT.y1;
        const P = [[xa, z0], [xb, z0], [xb, z1], [xa, z1]].map(([x, z]) => [this.sx(x, z), this.sy(x, z)]);
        if (P.some((q) => q[0] > -40 && q[0] < CFG.W + 40)) this.under.push(() => this.fillPolyRows(P, 'rgba(26,22,18,0.3)')); }
      if (!this.onScreen(trainSpr, sx, sy, 10)) continue;
      this.push(VIADUCT.x1 - VIADUCT.dep / 2 - (zr + len / 2) + 0.05, () => this.blit(trainSpr, sx, sy));
    }
    // site workers and the people waiting at the bus shelters
    for (const w of sc.workers) {
      if (w.z - cz < -30 || w.z - cz > 70) continue;
      const act = w.act, fr = act === 'fan' ? Math.floor(t * 6 + w.z) & 3 : w.wait ? ((Math.floor(t * 0.8 + w.v) % 6 === 0) ? 1 : 0) : (w.frame || 0);
      const spr = personFrame({ v: w.v, dir: w.dir, frame: fr, act, bib: false, acc: w.helm ? 'helm' : (w.v % 2 ? 'bag' : '') });
      const sx = this.sx(w.x, w.z), sy = this.sy(w.x, w.z);
      if (!this.onScreen(spr, sx, sy, 6)) continue;
      this.shadows.push({ spr: ellipseShadow(9, 4), x: sx + 3, y: sy + 1 });
      this.push(w.x - w.z + 0.1, () => this.blit(spr, sx, sy));
    }
    // traffic on the near carriageway: moves relative to the camera, so it always feels faster than the runner
    const bl = game.level.blend(cz + 12), idx = bl.w < 0.5 ? bl.a : bl.b;
    const live = !!sc.route[idx].kit.traffic;
    this.shadowFns = this.shadowFns || [];
    for (const v of sc.traffic) {
      const dir = v.lane ? -1 : 1, spd = v.lane ? 17 : 15;
      v.rel += (dir * spd - rs.speed) * dt;
      if (v.rel < -45) v.rel += 150; else if (v.rel > 105) v.rel -= 150;
      if (!live || game.gm.state === 'menu') continue;
      const d = this.st[v.kind], x = v.lane ? 11.9 : 9.5, z = cz + v.rel;
      if (!d) continue;
      const sx = this.sx(x, z), sy = this.sy(x, z), turn = turnOf(d, headingOf(0, dir));
      if (!this.onScreen({ canvas: d.buf, ox: -d.gx, oy: -d.gy }, sx, sy, 10)) continue;
      this.shadowFns.push(() => drawFootprintShadow(ctx, d, sx, sy, turn));
      this.push(x - z, () => drawStack(ctx, d, sx, sy, turn));
    }
  }

  // a convex polygon filled in whole-pixel rows (crisp edges, no anti-aliasing)
  fillPolyRows(P, col) {
    const ctx = this.ctx, H = CFG.H;
    let y0 = Infinity, y1 = -Infinity;
    for (const q of P) { y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    y0 = Math.max(0, Math.floor(y0)); y1 = Math.min(H - 1, Math.ceil(y1));
    ctx.fillStyle = col;
    for (let y = y0; y <= y1; y++) {
      let xl = Infinity, xr = -Infinity;
      for (let i = 0; i < P.length; i++) {
        const a = P[i], b = P[(i + 1) % P.length], yy = y + 0.5;
        if ((a[1] <= yy && b[1] > yy) || (b[1] <= yy && a[1] > yy)) { const x = a[0] + (b[0] - a[0]) * (yy - a[1]) / (b[1] - a[1]); xl = Math.min(xl, x); xr = Math.max(xr, x); }
      }
      if (xr > xl) ctx.fillRect(Math.round(xl), y, Math.round(xr) - Math.round(xl), 1);
    }
  }

  // ---- the finale: flags, drummers, fountain jets, the Monas flame and horizon, the confetti ------------------------------
  burstConfetti() {
    const fz = this.game.level.finishZ, list = this.confetti;
    for (let i = 0; i < 170; i++) {
      const side = i % 2 ? 1 : -1, r = hashf(i, 77), r2 = hashf(i, 91), r3 = hashf(i, 13);
      list.push({ x: side * (4.2 + r * 0.4), z: fz + (r2 - 0.5) * 1.2, y: 5.2 + r3 * 0.8, vx: -side * (2.2 + r2 * 4.4), vz: (r3 - 0.5) * 6, vy: 5 + r * 7, c: CONFETTI[i % CONFETTI.length], ph: r * 40, t: 0 });
    }
    if (list.length > 400) list.splice(0, list.length - 400);
  }

  queueMonas(cz, t, dt, rs) {
    const ctx = this.ctx, sc = this.scene, W = CFG.W, H = CFG.H;
    for (const fp of sc.flagPoles) {
      if (fp.z - cz < -20 || fp.z - cz > 62) continue;
      const bx = Math.round(this.sx(fp.x, fp.z)), by = Math.round(this.sy(fp.x, fp.z)), top = Math.round(fp.y * HM);
      if (bx < -20 || bx > W + 20 || by - top > H || by < -4) continue;
      this.push(fp.x - fp.z + 0.1, () => drawFlag(ctx, bx, by - top, 13, 8, t, fp.seed, top));
    }
    for (const dm of sc.drummers) {
      if (dm.z - cz < -20 || dm.z - cz > 60) continue;
      const hit = Math.floor(t / 0.3 + dm.seed) & 1, px = dm.x, sx = this.sx(px, dm.z), sy = this.sy(px, dm.z);
      const spr = personFrame({ v: 33 + (dm.seed % 5) * 7, dir: 'f', frame: Math.floor(t * 6 + dm.seed) & 3, act: 'fan', bib: false });
      if (!this.onScreen(spr, sx, sy, 10)) continue;
      this.shadows.push({ spr: ellipseShadow(9, 4), x: sx + 3, y: sy + 1 });
      this.push(px - dm.z, () => this.blit(spr, sx, sy));
      const d = drumSprite(hit), dx = this.sx(px - dm.side * 0.9, dm.z), dy = this.sy(px - dm.side * 0.9, dm.z);
      this.push(px - dm.side * 0.9 - dm.z + 0.1, () => this.blit(d, dx, dy));
    }
    for (const j of sc.jets) {
      if (j.z - cz < -20 || j.z - cz > 60) continue;
      const sx = Math.round(this.sx(j.x, j.z)), sy = Math.round(this.sy(j.x, j.z, j.y));
      if (sx < -20 || sx > W + 20 || sy < 0 || sy > H + 20) continue;
      this.push(j.key + 0.1, () => drawJet(ctx, sx, sy, t, j.seed, 1));
    }
    const m = sc.monas;
    if (m) {
      const dz = m.z - cz, full = bakeMonas(this.monasFh());
      if (dz > -45 && dz <= this.monasDZH) {                                  // beside the road: the whole diorama Monas, with the live flame on top of the baked one
        const sx = Math.round(this.sx(m.x, m.z)), sy = Math.round(this.sy(m.x, m.z));
        if (sx > -90 && sx < W + 90) {
          this.push(m.x - m.z + 0.01, () => this.blit(full, sx, sy));
          this.push(m.x - m.z + 0.02, () => drawFlameFlicker(ctx, sx + full.flame.x, sy + full.flame.y, t, full.flame.k));
        }
      } else if (dz > this.monasDZH && dz < 560) {                           // on the horizon: a hazy copy that grows as the runner nears (seen from the Thamrin approach on)
        const u = clamp((dz - this.monasDZH) / (560 - this.monasDZH), 0, 1), v = Math.pow(u, 0.55), k = 1 - 0.6 * v;
        const hx = this.sx(m.x, m.z - (dz - this.monasDZH)), hy = this.sy(m.x, m.z - (dz - this.monasDZH));       // where the static is at the hand-off
        let sp = full;
        if (k < 0.97) { sp = full.scaled[0]; for (const s2 of full.scaled) if (s2.k <= k + 0.001) sp = s2; }
        const fx = W * 0.8, fy = Math.max((this.Tl - fx) / 2 + 4, H * 0.36, 54 - sp.oy);     // never under the HUD strip
        const bx = hx + (fx - hx) * v, by = hy + (fy - hy) * v;
        const px = Math.round(bx), py = Math.round(by);
        if (px + sp.ox < W && px + sp.ox + sp.canvas.width > 0) this.push(-1e5, () => this.blit(sp, px, py));
      }
    }
    // confetti
    const cf = this.confetti;
    for (let i = cf.length - 1; i >= 0; i--) {
      const p = cf[i]; p.t += dt;
      if (p.t > 6) { cf.splice(i, 1); continue; }
      p.vy = Math.max(-2.0, p.vy - 9 * dt); p.vx *= 1 - 1.3 * dt; p.vz *= 1 - 1.3 * dt;
      p.x += (p.vx + Math.sin(t * 3 + p.ph) * 0.5) * dt; p.z += p.vz * dt; p.y += p.vy * dt;
      if (p.y < 0.05) { p.y = 0.05; p.vy = 0; p.vx = 0; p.vz = 0; }
      const sx = Math.round(this.sx(p.x, p.z)), sy = Math.round(this.sy(p.x, p.z, p.y)), w = (Math.floor(t * 9 + p.ph) & 1) ? 2 : 1;
      if (sx < -4 || sx > W + 4 || sy < -4 || sy > H + 4) continue;
      this.push(p.x - p.z + 9, () => { ctx.fillStyle = p.c; ctx.fillRect(sx, sy, w + 1, 2 - (w & 1)); });
    }
  }

  // ---- Medan Merdeka's living things: the rusa deer, kite flyers with kites in the air, the andong and the mini train ----------
  queuePark(cz, t) {
    const ctx = this.ctx, pk = this.scene.park;
    if (!pk) return;
    for (const d of pk.deer) {
      if (d.cz - cz < -40 || d.cz - cz > 75) continue;
      const ph = t * d.sp + d.ph, x = d.cx + Math.sin(ph) * d.ax, z = d.cz + Math.sin(ph * 0.8 + 1) * d.az;
      const vs = Math.cos(ph) * d.ax + Math.cos(ph * 0.8 + 1) * d.az * 0.8, cyc = Math.floor(t * 0.22 + d.v * 0.37) % 4;
      const pose = cyc === 0 ? 2 : cyc === 3 ? ((Math.floor(t * 3 + d.v) & 1) ? 3 : 0) : 1;
      const spr = deerFrame(vs >= 0 ? 'r' : 'l', pose, d.stag, d.v), sx = this.sx(x, z), sy = this.sy(x, z);
      if (!this.onScreen(spr, sx, sy, 6)) continue;
      this.shadows.push({ spr: ellipseShadow(14, 5), x: sx + 3, y: sy + 1 });
      this.push(x - z, () => this.blit(spr, sx, sy));
    }
    for (const k of pk.kites) {
      if (k.z - cz < -30 || k.z - cz > 70) continue;
      const sx = this.sx(k.x, k.z), sy = this.sy(k.x, k.z), ps = personFrame({ v: 21 + k.seed * 9, dir: 'f', frame: Math.floor(t * 2.4 + k.seed) & 1, act: 'cheer', bib: false });
      const kx = k.x - 2.6 + Math.sin(t * 0.9 + k.seed) * 1.6, kz = k.z + 5.5 + Math.sin(t * 0.7 + k.seed * 2) * 1.8, ky = 7.4 + Math.sin(t * 1.3 + k.seed) * 0.8;
      const kxs = Math.round(this.sx(kx, kz)), kys = Math.round(this.sy(kx, kz, ky)), spr = kiteFrame(k.c[0], k.c[1]);
      if (this.onScreen(ps, sx, sy, 6)) { this.shadows.push({ spr: ellipseShadow(9, 4), x: sx + 3, y: sy + 1 }); this.push(k.x - k.z, () => this.blit(ps, sx, sy)); }
      if (kxs < -12 || kxs > CFG.W + 12 || kys < -12 || kys > CFG.H + 12) continue;
      this.push(k.x - k.z + 30, () => {
        const ax = Math.round(sx) + 2, ay = Math.round(sy) - 24, n = Math.max(Math.abs(kxs - ax), Math.abs(kys - ay), 1);
        ctx.fillStyle = '#f4f0e2';
        for (let i = 0; i <= n; i += 2) { const q = i / n; ctx.fillRect(Math.round(ax + (kxs - ax) * q), Math.round(ay + (kys - ay) * q + Math.sin(q * 3 + t * 2) * 1.5 * q), 1, 1); }
        this.blit(spr, kxs, kys);
        ctx.fillStyle = k.c[0];
        for (let i = 0; i < 7; i++) ctx.fillRect(kxs + Math.round(Math.sin(t * 6 + i * 0.9 + k.seed) * (1 + i * 0.35)), kys + 7 + i * 2, 2, 2);
      });
    }
    for (const r of pk.rides) {
      const span = r.hi - r.lo, u = (((r.ph + t * r.v) % (2 * span)) + 2 * span) % (2 * span), fwd = u < span, z = r.lo + (fwd ? u : 2 * span - u);
      if (z - cz < -30 || z - cz > 80) continue;
      const spr = rideSprite(r.kind, fwd ? 1 : -1, r.key), sx = this.sx(r.x, z), sy = this.sy(r.x, z) + (r.kind === 'andong' && (Math.floor(t * 6) & 1) ? 1 : 0);
      if (!this.onScreen(spr, sx, sy, 8)) continue;
      this.shadows.push({ spr: ellipseShadow(r.kind === 'train' ? 40 : 26, 8), x: sx + 3, y: sy + 1 });
      this.push(r.x - z, () => this.blit(spr, sx, sy));
    }
  }

  // ---- Sudirman hazards ---------------------------------------------------------------------------------------------------
  queueSepeda(h, sx, sy, t) {
    const spr = cyclistFrame('b', Math.floor(t * 6 + h.z) & 1, (h.item.z | 0) % 5);
    if (!this.onScreen(spr, sx, sy, 10)) return;
    this.shadows.push({ spr: ellipseShadow(14, 5), x: sx + 3, y: sy + 1 });
    const bob = Math.floor(t * 6 + h.z) & 1 ? 0 : 0;
    this.push(h.x - h.z, () => this.blit(spr, sx, sy + bob));
  }

  // two site workers carry a plank across the road after a whistle; like the crowd, a flashing line and a "!" tell where
  queueTukang(h, t) {
    const ctx = this.ctx, st = h.state, dir = h.dir || 1;
    if (st === 'warn' && Math.floor(t * 8) % 2 === 0) {
      this.under.push(() => { for (let i = -3; i <= 3; i++) { const x = this.sx(i * 0.95, h.z), y = this.sy(i * 0.95, h.z); R(ctx, PI.orange, Math.round(x) - 2, Math.round(y) - 1, 5, 2); R(ctx, PI.yellow, Math.round(x) - 1, Math.round(y) - 1, 2, 1); } });
    }
    const moving = st === 'cross', pts = [];
    for (const oz of [-0.75, 0.75]) {
      const pz = h.z + oz, sx = this.sx(h.x, pz), sy = this.sy(h.x, pz);
      const spr = personFrame({ v: 17 + (oz > 0 ? 9 : 0), dir: dir > 0 ? 'f' : 'b', frame: moving ? Math.floor(t * 5.5 + (oz > 0 ? 2 : 0)) & 3 : 0, act: 'walk', bib: false, acc: 'helm' });
      pts.push([sx, sy - 14]);
      if (!this.onScreen(spr, sx, sy, 8)) continue;
      this.shadows.push({ spr: ellipseShadow(9, 4), x: sx + 3, y: sy + 1 });
      this.push(h.x - pz, () => this.blit(spr, sx, sy));
    }
    // the plank between their hands
    this.push(h.x - h.z + 0.05, () => {
      const [a, b] = pts, n = Math.max(2, Math.round(Math.abs(b[0] - a[0]))), steps = Math.max(n, Math.round(Math.abs(b[1] - a[1])));
      for (let i = 0; i <= steps; i++) { const k = i / steps, x = Math.round(a[0] + (b[0] - a[0]) * k), y = Math.round(a[1] + (b[1] - a[1]) * k); R(ctx, PI.ink, x - 1, y - 1, 3, 3); }
      for (let i = 0; i <= steps; i++) { const k = i / steps, x = Math.round(a[0] + (b[0] - a[0]) * k), y = Math.round(a[1] + (b[1] - a[1]) * k); R(ctx, i % 6 < 3 ? '#c9a06a' : '#a97f4c', x, y, 2, 2); }
    });
    if (st === 'warn') {
      const sx = this.sx(h.x, h.z), sy = this.sy(h.x, h.z, 2.4);
      if (Math.floor(t * 6) % 2 === 0) this.push(h.x - h.z + 0.9, () => { R(ctx, PI.ink, Math.round(sx) - 3, Math.round(sy) - 11, 7, 13); R(ctx, PI.yellow, Math.round(sx) - 2, Math.round(sy) - 10, 5, 11); R(ctx, PI.ink, Math.round(sx), Math.round(sy) - 9, 1, 5); R(ctx, PI.ink, Math.round(sx), Math.round(sy) - 3, 1, 1); });
    }
  }

  queueDeck(cz, rs) {
    for (const dk of this.scene.decks) {
      const kx = (dk.x0 + dk.x1) / 2;
      for (let i = 0; i < dk.n; i++) {
        const za = dk.z0 + i * DECK_SEG;
        if (za - cz < -30 || za - cz > 70) continue;
        const seg = dk.segs[i];
        if (!seg) continue;
        const x = this.sx(dk.x1, seg.za), y = this.sy(dk.x1, seg.za);
        if (!this.onScreen(seg, x, y, 4)) continue;
        this.push(kx - seg.zb, () => this.blit(seg, x, y));
      }
      if (dk.kind === 'arcade') this.queueArcade(dk, cz, rs);
    }
  }

  // the covered five-foot-way: the beams / eave and the street-edge columns are drawn in front of the runner, the far columns behind.
  // Hard cutaway (never an alpha fade): a near column whose box would stand across the runner's body is simply not drawn
  // (it comes back the moment he is clear of it), and the beams of the bay he is jumping through are skipped while he is in the air.
  queueArcade(dk, cz, rs) {
    const ab = arcadeBay(dk), t = this.t, ctx = this.ctx;
    const hh = this.scene.decks.length ? dk.h : 0;
    const rx = this.sx(rs.laneX, rs.dist), ry = this.sy(rs.laneX, rs.dist, rs.h);
    const body = [rx - 10, ry - 36, rx + 10, ry + 3];                                    // the runner's screen box
    const onWalk = rs.dist > dk.z0 && rs.dist < dk.z1 && rs.laneX > dk.x0 - 0.4;
    const up = rs.h - this.game.world.floor(rs.laneX, rs.dist) > 0.5;
    for (let z = dk.z0 + dk.ramp - 1; z < dk.z1 - 1; z += ARCADE_BAY) {
      if (z - cz < -14 || z - cz > 60) continue;
      const h0 = hh * Math.min(1, Math.max(0, (z - dk.z0) / dk.ramp));
      const fx = this.sx(dk.x1, z), fy = this.sy(dk.x1, z, h0);
      if (this.onScreen(ab.near, fx, fy, 6)) {
        this.push(dk.x0 - z - 0.2, () => this.blit(ab.far, fx, fy));
        const colBox = [fx - 6, fy - ab.hh * HM - 3, fx + 6, fy + 5];
        const hit = !(colBox[2] < body[0] || colBox[0] > body[2] || colBox[3] < body[1] || colBox[1] > body[3]);
        if (!(hit || (onWalk && Math.abs(z - rs.dist) < 1.6))) this.push(dk.x1 - z + 0.4, () => this.blit(ab.post, fx, fy));
        if (!(up && onWalk && rs.dist > z - 1.6 && rs.dist < z + ARCADE_BAY + 1.6)) this.push(dk.x1 - z + 0.41, () => this.blit(ab.near, fx, fy));
        // a paper lantern hangs from the cross beam of every bay, swaying
        const lx = this.sx((dk.x0 + dk.x1) / 2, z + 1.2), ly = this.sy((dk.x0 + dk.x1) / 2, z + 1.2, h0 + ab.hh - 0.1);
        const spr = lanternFrame(Math.floor(((t * 1.6 + z * 0.3) % 3 + 3) % 3), (z / ARCADE_BAY | 0) & 1);
        this.push(dk.x1 - z + 0.5, () => ctx.drawImage(spr.canvas, Math.round(lx + spr.ox), Math.round(ly + spr.oy)));
      }
    }
  }

  // ---- gates: the overhead banners and the finish arch, as 1 m strips -------------------------------------
  queueGates(cz) {
    const sc = this.scene;
    const strips = (list, hx, z, off = 0) => {
      for (const s of list) {
        const xw = hx + s.dx, sx = this.sx(hx, z), sy = this.sy(hx, z);
        if (!this.onScreen(s.spr, sx, sy, 4)) continue;
        this.push(xw - z + off, () => this.blit(s.spr, sx, sy));
      }
    };
    for (const h of this.game.world.hazards) if (h.type === 'sign_low') { const b = sc.bannerFor(h.item || {}); strips(b.strips, b.hx, h.z); }
    for (const g of sc.gateways) if (Math.abs(g.z - cz) < 70) strips(g.strips, g.hx, g.z);
    if (sc.arch && Math.abs(sc.arch.z - cz) < 70) strips(sc.arch.strips, sc.arch.hx, sc.arch.z);
  }

  // ---- actors ------------------------------------------------------------------------------------------------
  queueActors(rs, dt, t) {
    const ctx = this.ctx, A = this.scene.actors, cz = this.cam.z, over = this.game.run.ended;
    const person = (x, z, y, o, key) => {
      const sx = this.sx(x, z), sy = this.sy(x, z, y), spr = personFrame(o);
      if (!this.onScreen(spr, sx, sy, 6)) return;
      this.shadows.push({ spr: ellipseShadow(9, 4), x: sx + 3, y: sy + 1 });
      this.push(key ?? x - z, () => this.blit(spr, sx, sy));
    };
    for (const w of A.walkers) {
      const { z, fwd } = walkerAt(w, t);
      if (z - cz < -30 || z - cz > 70) continue;
      const po = { v: w.vari, dir: fwd ? 'b' : 'f', frame: Math.floor(t * 5.2 * w.v + w.vari) & 3, act: 'walk', bib: false, acc: w.acc || '' };
      if (w.umb) {
        const sx = this.sx(w.x, z), sy = this.sy(w.x, z), spr = umbrellaPerson(po, w.umb);
        if (this.onScreen(spr, sx, sy, 6)) { this.shadows.push({ spr: ellipseShadow(9, 4), x: sx + 3, y: sy + 1 }); this.push(w.x - z, () => this.blit(spr, sx, sy)); }
      } else person(w.x, z, 0, po);
    }
    for (const c of A.crowd) {
      if (c.z - cz < -30 || c.z - cz > 70) continue;
      const near = Math.abs(c.z - this.game.player.dist) < 11 && !over;
      const far = c.x < 0;
      if (c.shop) person(c.x, c.z, 0, { v: c.vari, dir: far ? 'f' : 'b', frame: near ? Math.floor(t * 1.4 + c.phase) & 1 : 0, act: 'walk', bib: false, acc: c.acc });        // shoppers browse, they do not cheer
      else person(c.x, c.z, 0, { v: c.vari, dir: far ? 'f' : 'b', frame: near ? Math.floor(t * 5 + c.phase) & 1 : 0, act: near ? 'cheer' : 'walk', bib: c.bib });
    }
    // the warung vendors fan the gorengan
    for (const w of this.scene.warungs) {
      const vz = w.z0 - 0.9;
      if (Math.abs(vz - cz) < 50) {
        person(w.x1 - 0.4, vz, 0, { v: 9 + (w.z0 | 0) % 5, dir: 'f', frame: Math.floor(t * 6) & 3, act: w.lapak ? 'cheer' : 'fan', bib: false, acc: w.lapak ? 'hijab' : '' });
        if (w.lapak) { const bx = this.sx(w.x1 - 0.4, vz), by = this.sy(w.x1 - 0.4, vz); this.push(w.x1 - 0.4 - vz + 0.9, () => drawCall(ctx, Math.round(bx), Math.round(by) - 28, t, w.seed || 0)); }
      }
    }
    // cyclist rides the start square back and forth
    {
      const cy = A.cyclist, span = cy.hi - cy.lo;
      const u = (t * cy.v + cy.z0) % (span * 2), fwd = u < span;
      const z = cy.lo + (fwd ? u : span * 2 - u);
      if (Math.abs(z - cz) < 60) {
        const sx = this.sx(cy.x, z), sy = this.sy(cy.x, z), spr = cyclistFrame(fwd ? 'b' : 'f', Math.floor(t * 6) & 1);
        if (this.onScreen(spr, sx, sy, 6)) { this.shadows.push({ spr: ellipseShadow(14, 5), x: sx + 3, y: sy + 1 }); this.push(cy.x - z, () => this.blit(spr, sx, sy)); }
      }
    }
    for (const cat of this.scene.cats) {
      if (Math.abs(cat.z - cz) > 50) continue;
      const sx = this.sx(cat.x, cat.z), sy = this.sy(cat.x, cat.z, cat.y);
      this.push(cat.x - cat.z + 0.2, () => this.blit(catFrame(Math.floor(t * 0.9) % 2 === 0 && (t * 1.7) % 1 > 0.55 ? 1 : 0), sx, sy));
    }
    // lion-dance troupes: the drummers stay at the kerb the lion came from; the drum answers the beat of the live hazard
    for (const tr of this.troupes.values()) {
      if (Math.abs(tr.z - cz) > 45) continue;
      const lion = tr.h, live = lion && !lion.done && (lion.state === 'warn' || lion.state === 'cross');
      const hit = live ? Math.floor(t / 0.34) & 1 : 0;
      for (const [dz, kind] of [[-1.6, 'drum'], [1.9, 'cymbal']]) {
        const px = tr.x + tr.side * 0.2, pz = tr.z + dz;
        const sx = this.sx(px, pz), sy = this.sy(px, pz);
        const spr = personFrame({ v: kind === 'drum' ? 33 : 41, dir: 'f', frame: live ? (Math.floor(t * 6) & 3) : 0, act: live ? 'fan' : 'walk', bib: false });
        if (!this.onScreen(spr, sx, sy, 10)) continue;
        this.shadows.push({ spr: ellipseShadow(9, 4), x: sx + 3, y: sy + 1 });
        this.push(px - pz, () => this.blit(spr, sx, sy));
        if (kind === 'drum') { const d = drumSprite(hit), dx = this.sx(px - tr.side * 0.9, pz), dy = this.sy(px - tr.side * 0.9, pz); this.push(px - tr.side * 0.9 - pz + 0.1, () => this.blit(d, dx, dy)); }
      }
    }
    // ambient pigeons: peck until the runner comes near, flush up and away, come back later
    for (const pg of A.pigeons) {
      const hz = pg.hz;
      if (hz - cz < -30 || hz - cz > 70) continue;
      const dx = pg.hx - rs.laneX, dz = hz - rs.dist;
      if (pg.state === 'peck' && Math.abs(dz) < 7 && dz > -5 && Math.abs(dx) < 8.5 && !over) { pg.state = 'fly'; pg.t0 = t + pg.delay; }
      else if (pg.state === 'gone' && Math.abs(dz) > 45) pg.state = 'peck';
      if (pg.state === 'peck') {
        const sx = this.sx(pg.hx, hz), sy = this.sy(pg.hx, hz);
        const f = Math.floor((t * (3 + pg.ph % 2) + pg.ph) % 4) < 1 ? 1 : 0;
        const spr = pigeonFrame('peck', f);
        if (this.onScreen(spr, sx, sy, 6)) this.push(pg.hx - hz, () => this.blit(spr, sx, sy));
      } else if (pg.state === 'fly') {
        const e = t - pg.t0;
        if (e < 0) { const sx = this.sx(pg.hx, hz), sy = this.sy(pg.hx, hz); this.push(pg.hx - hz, () => this.blit(pigeonFrame('peck', 0), sx, sy)); continue; }
        if (e > 3.2) { pg.state = 'gone'; continue; }
        const wx = pg.hx - 1.6 * e * pg.dir, wz = hz + 2.6 * e + 0.4 * e * e, wy = 0.15 + 2.2 * e + 0.5 * e * e;
        const sx = this.sx(wx, wz), sy = this.sy(wx, wz, wy);
        const spr = pigeonFrame('fly', Math.floor(e * 14 + pg.ph) & 1);
        this.shadows.push({ spr: ellipseShadow(6, 3), x: this.sx(wx, wz) + 2, y: this.sy(wx, wz) + 1 });
        this.push(wx - wz + 6, () => this.blit(spr, sx, sy));
      }
    }
    // drifting leaves
    for (const lf of A.leaves) {
      lf.y -= 0.35 * lf.s * dt; lf.x += Math.sin(t * 1.3 + lf.ph) * 0.25 * dt; lf.z += 0.18 * dt;
      if (lf.y < 0 || lf.z < cz - 6 || lf.z > cz + 34) { lf.y = 5 + Math.random() * 2; lf.z = cz + Math.random() * 30; lf.x = -7 + Math.random() * 14; }
      const x = this.sx(lf.x, lf.z), y = this.sy(lf.x, lf.z, lf.y);
      this.push(lf.x - lf.z + 20, () => { ctx.fillStyle = lf.ph > 3 ? PI.leafHi : PI.leaf; ctx.fillRect(Math.round(x), Math.round(y), 2, 1); ctx.fillStyle = PI.leafDk; ctx.fillRect(Math.round(x) + 1, Math.round(y) + 1, 1, 1); });
    }
  }

  // ---- hazards (the simulation's own objects) -------------------------------------------------------------------
  queueHazards(t, dt) {
    const ctx = this.ctx, game = this.game;
    for (const h of game.world.hazards) {
      const type = h.type;
      if (type === 'pigeons') { if (!h.done) this.queueFlock(h, t); continue; }
      if (h.live === false || h.state === 'gone') continue;
      const sx = this.sx(h.x, h.z), sy = this.sy(h.x, h.z);
      if (type === 'cone' || type === 'crate' || type === 'barrier' || type === 'rombong' || type === 'tumpukan' || type === 'kurir' || type === 'rakkain') {
        const b = this.baked[type];
        if (!this.onScreen(b.spr, sx, sy, 6)) continue;
        this.shadows.push({ spr: b.shadow, x: sx, y: sy });
        this.push(h.x - h.z, () => this.blit(b.spr, sx, sy));
        if (type === 'rombong') { const px = this.sx(h.x + 0.5, h.z + 0.55), py = this.sy(h.x + 0.5, h.z + 0.55, 1.45); this.push(h.x - h.z + 0.6, () => drawSmoke(this.ctx, Math.round(px), Math.round(py), t + h.z)); }
      } else if (type === 'lion') {
        this.queueLion(h, t);
      } else if (type === 'puddle') {
        const spr = puddleFrame(Math.floor(t * 1.4 + h.z) & 1, 0.82, 0.5);
        if (this.onScreen(spr, sx, sy, 6)) this.under.push(() => this.blit(spr, sx, sy));
      } else if (type === 'sign_low') {
        // drawn by queueGates
      } else if (type === 'pelari' || type === 'rombongan' || type === 'zigzag' || type === 'selfie' || type === 'kram' || type === 'elbow') this.queueRunnerHaz(h, sx, sy, t);
      else if (type === 'crowd') this.queueCrowd(h, t);
      else if (type === 'kuli') this.queueKuli(h, sx, sy, t);
      else if (type === 'bajaj' || type === 'moto' || type === 'gerobak' || type === 'angkot' || type === 'troli' || type === 'bis') this.queueVehicle(h, sx, sy, t, dt);
      else if (type === 'sepeda') this.queueSepeda(h, sx, sy, t);
      else if (type === 'tukang') this.queueTukang(h, t);
    }
  }

  // the lion dance: it waits at the kerb dancing while the drum counts in, then crosses the road (telegraph: dashed orange line)
  queueLion(h, t) {
    const ctx = this.ctx, sx = this.sx(h.x, h.z), sy = this.sy(h.x, h.z);
    if (!this.troupes.has(h.item.z)) this.troupes.set(h.item.z, { z: h.item.z, side: h.item.from, x: h.item.from * 5.0, h });
    else this.troupes.get(h.item.z).h = h;
    const dir = h.dir || 1, cross = h.state === 'cross', warn = h.state === 'warn';
    const f = Math.floor(t * (cross ? 7 : warn ? 5 : 2.4) + h.z) & 3, blink = Math.floor(t * 1.3 + h.z) % 5 === 0;
    const spr = lionFrame(dir, f, blink);
    if (warn && Math.floor(t * 8) % 2 === 0) {
      this.under.push(() => { for (let i = -3; i <= 3; i++) { const x = this.sx(i * 0.95, h.z), y = this.sy(i * 0.95, h.z); R(ctx, PI.orange, Math.round(x) - 2, Math.round(y) - 1, 5, 2); R(ctx, PI.yellow, Math.round(x) - 1, Math.round(y) - 1, 2, 1); } });
    }
    if (!this.onScreen(spr, sx, sy, 12)) return;
    this.shadows.push({ spr: ellipseShadow(34, 10), x: sx + 3, y: sy });
    const bob = cross ? 0 : warn ? Math.round(Math.sin(t * 9) * 1) : 0;
    this.push(h.x - h.z + 0.3, () => this.blit(spr, sx, sy + bob));
  }

  // ---- the other runners ------------------------------------------------------------------------------------
  // Blockers (red / orange singlets) have a silhouette and a telegraph each:
  //   pelari: stocky jogger with a white headband drifting in his lane;  rombongan: four abreast under an orange pace balloon;
  //   zigzag: head turn + a raised arm on the side he is about to move to, ground marks in the target lane;  selfie: phone up, a flash
  //   sparkle for the last second, then he stands still;  kram: limps, then sits on the road (low: jump him);  elbow: arms out, comes
  //   from behind, an arrow at the screen edge and a footstep cue 1 s ahead.
  hotLook(h, i = 0) { const n = ((h.item.z | 0) * 7 + i * 13) | 0; return { skin: n % 4, sing: (n >> 2) % 4, short: n % 4, build: h.type === 'pelari' || h.type === 'kram' ? 1 : (n >> 1) & 1, head: h.type === 'pelari' ? 2 : (n % 3 === 0 ? 1 : 0), num: 200 + (n * 37) % 700, hot: true }; }
  queueRunnerHaz(h, sx, sy, t) {
    const ctx = this.ctx, type = h.type, st = h.state;
    const put = (spr, x, z, y = 0, key = null) => {
      const px = this.sx(x, z), py = this.sy(x, z, y);
      if (!this.onScreen(spr, px, py, 10)) return;
      this.shadows.push({ spr: ellipseShadow(spr === null ? 10 : 12, 4), x: px + 3, y: py + 1 });
      this.push(key ?? x - z, () => this.blit(spr, px, py));
    };
    const fr = (rate, k = 0) => Math.floor(t * rate + k) & 3;
    if (type === 'pelari') {
      const look = this.hotLook(h), moving = st === 'drive';
      put(racerFrame({ look, frame: moving ? fr(5, h.z) : 0, pose: 'jog' }), h.x, h.z);
    } else if (type === 'rombongan') {
      const moving = st === 'drive';
      [-1.65, -0.55, 0.55, 1.65].forEach((ox, i) => put(racerFrame({ look: this.hotLook(h, i), frame: moving ? fr(5.2, i) : 0, pose: 'jog' }), h.x + ox, h.z + (i % 2 ? 0.28 : -0.2)));
      const bx = this.sx(h.x, h.z), by = this.sy(h.x, h.z, 3.6);
      this.push(h.x - h.z + 1.2, () => drawPaceBalloon(ctx, Math.round(bx), Math.round(by), t, 'P'));
    } else if (type === 'zigzag') {
      const look = this.hotLook(h), blink = st === 'blink', change = st === 'change';
      const side = h.to != null ? Math.sign(h.to - h.lane) || 1 : 1;
      const turned = blink && Math.floor(t * 7) % 2 === 0;
      put(racerFrame({ look, frame: fr(6.5, h.z), pose: blink || change ? 'weave' : 'run', dir: turned ? 'f' : 'b', side }), h.x, h.z);
      if (blink && Math.floor(t * 6) % 2 === 0) {
        const lx = h.to * CFG.lane.width;
        this.under.push(() => { for (let k = 0; k < 3; k++) { const bz = h.z - 1.4, x = this.sx(lx + (k - 1) * 0.55, bz), y = this.sy(lx + (k - 1) * 0.55, bz); R(ctx, PI.yellow, Math.round(x) - 2, Math.round(y) - 1, 4, 2); } });
      }
    } else if (type === 'selfie') {
      const look = this.hotLook(h), pose = st === 'flash' || st === 'stop' ? 'selfie' : 'run';
      put(racerFrame({ look, frame: fr(6, h.z), pose, dir: pose === 'selfie' ? 'f' : 'b' }), h.x, h.z);
      if (st === 'flash' || (st === 'stop' && h.t < 0.5)) {
        const px = this.sx(h.x, h.z) + 6, py = this.sy(h.x, h.z, 1.9);
        const on = Math.floor(t * 9) % 2 === 0;
        this.push(h.x - h.z + 0.9, () => drawSparkle(ctx, Math.round(px), Math.round(py), on));
      }
    } else if (type === 'kram') {
      const look = this.hotLook(h), sit = st === 'sit';
      put(racerFrame({ look, frame: sit ? 0 : Math.floor(t * 2.4 + h.z) & 3, pose: sit ? 'sit' : 'limp' }), h.x, h.z);
    } else if (type === 'elbow') {
      const look = this.hotLook(h), rs = this.game.player;
      put(racerFrame({ look, frame: fr(9, 0), pose: 'elbow' }), h.x, h.z);
      // cue: a chevron arrow on the ground ahead of him and, if he is off screen, an arrow clamped to the screen edge
      const ahead = h.z - rs.dist < 2.5;
      if (ahead && Math.floor(t * 8) % 2 === 0) {
        const ax = this.sx(h.x, h.z + 2), ay = this.sy(h.x, h.z + 2), W = CFG.W, H = CFG.H;
        const cx = Math.max(8, Math.min(W - 8, ax)), cy = Math.max(10, Math.min(H - 8, ay - 6));
        this.push(9000, () => { for (let k = 0; k < 3; k++) { R(ctx, PI.ink, cx - 5 + k * 4, cy - 4 + k * 0, 3, 9); R(ctx, PI.orange, cx - 4 + k * 4, cy - 3, 2, 7); R(ctx, PI.yellow, cx - 4 + k * 4, cy - 1, 1, 3); } });
      }
    }
  }

  // ambient field: pooled runners drifting along the road edges, plus the start pack and the water-station crowd. Cool singlets only.
  queueField(rs, dt, t) {
    const ctx = this.ctx, cz = this.cam.z, game = this.game, L = game.level, over = game.run.ended;
    const sec = L.sectionAt(cz), cfgF = (L.route[sec.district] || {}).field || { density: 12, start: 1.5 };
    this.field.cfg = cfgF;
    if (!game.paused && game.gm.state !== 'menu') this.field.update(dt, cz, L.waters);
    const startBoost = 1 + (cfgF.start - 1) * clamp(1 - cz / 140, 0, 1);
    const n = Math.min(this.field.a.length, Math.round(cfgF.density * startBoost));
    const menu = game.gm.state === 'menu';
    let near = 0;
    const draw = (look, x, z, rate, k) => {
      const spr = racerFrame({ look, frame: Math.floor(t * (menu ? 2.4 : rate) + k) & 3, pose: menu ? 'idle' : 'run' });
      const px = this.sx(x, z), py = this.sy(x, z);
      if (Math.abs(z - rs.dist) < 6 && Math.abs(x - rs.laneX) < 6) near++;
      if (!this.onScreen(spr, px, py, 8)) return;
      this.shadows.push({ spr: ellipseShadow(10, 4), x: px + 3, y: py + 1 });
      this.push(x - z - 0.02, () => this.blit(spr, px, py));
    };
    for (let i = 0; i < n; i++) {
      const f = this.field.a[i], z = cz + f.rel;
      if (cz + f.rel < 0 || z > L.finishZ + 6) continue;
      draw(f.look, f.x, z, 5.4 + Math.abs(f.dv) * 0.8, f.ph);
    }
    // the start pack: set off at the gun
    if (game.world.time < 30) for (const p of this.field.pack) { const z = p.z0 + p.v * Math.max(0, game.world.time - (game.gm.state === 'menu' ? 999 : 0)); if (z - cz > -14 && z - cz < 60) draw(p.look, p.x, z, 6 + p.v * 0.3, p.ph); }
    // water stations: volunteers behind the table, runners slowing to drink in front of it
    for (const w of this.scene.waters) {
      if (Math.abs(w.z - cz) > 48) continue;
      for (const v of w.crew) {
        const px = this.sx(v.x, w.z + v.dz), py = this.sy(v.x, w.z + v.dz);
        const spr = personFrame({ v: v.v, dir: 'f', frame: Math.floor(t * 3 + v.dz) & 3, act: 'fan', bib: false });
        if (!this.onScreen(spr, px, py, 8)) continue;
        this.shadows.push({ spr: ellipseShadow(9, 4), x: px + 3, y: py + 1 });
        this.push(v.x - w.z - v.dz + 0.05, () => this.blit(spr, px, py));
      }
      for (const m of w.milling) {
        const z = w.z + m.dz + Math.sin(t * 0.7 + m.ph) * 1.1;
        draw(m.look, m.x, z, 3.2, m.ph);
      }
    }
    this.nearRunners = near;
  }

  // a porter (kuli panggul) under a huge sack, walking along his lane
  queueKuli(h, sx, sy, t) {
    const moved = h.z !== h.item.z, spr = porterFrame(moved ? Math.floor(t * 4.2 + h.z) & 3 : 0, (h.item.z | 0) % 3);
    if (!this.onScreen(spr, sx, sy, 10)) return;
    this.shadows.push({ spr: ellipseShadow(20, 7), x: sx + 4, y: sy });
    this.push(h.x - h.z, () => this.blit(spr, sx, sy));
  }

  // the crossing crowd: shoppers loiter along the LEFT kerb (they drift together as the runner nears), pull tight and wave when the
  // signal flashes (warn), then cross the zebra in a block. Telegraph = the same flashing dashed line the motorcycle uses.
  queueCrowd(h, t) {
    const ctx = this.ctx, st = h.state, dir = h.dir || 1, cz = this.cam.z;
    const OFF = [[-0.3, -0.85, 0], [0.3, -0.45, 1], [-0.25, 0.02, 2], [0.32, 0.42, 3], [-0.05, 0.85, 4]], ACC = ['bag', 'hijab', 'bag hijab', 'hijab', 'bag'];
    const loose = st === 'idle' ? 1 + clamp((h.z - cz - 22) / 30, 0, 1) * 1.6 : st === 'warn' ? 1 + Math.max(0, 1 - h.t / 0.7) * 0.7 : 1;
    const moving = st === 'cross', base = (h.item.z | 0) * 3;
    if (st === 'warn' && Math.floor(t * 8) % 2 === 0) {
      this.under.push(() => { for (let i = -3; i <= 3; i++) { const x = this.sx(i * 0.95, h.z), y = this.sy(i * 0.95, h.z); R(ctx, PI.orange, Math.round(x) - 2, Math.round(y) - 1, 5, 2); R(ctx, PI.yellow, Math.round(x) - 1, Math.round(y) - 1, 2, 1); } });
    }
    for (const [ox, oz, i] of OFF) {
      const wob = st === 'idle' ? Math.sin(t * 0.9 + i * 2.1) * 0.12 : 0;
      const px = h.x + ox * loose * 0.7 + wob + (st === 'warn' ? dir * Math.min(0.35, h.t * 0.5) : 0), pz = h.z + oz * loose;
      const sx = this.sx(px, pz), sy = this.sy(px, pz);
      const spr = personFrame({ v: base + i * 7 + 3, dir: dir > 0 ? 'f' : 'b', frame: moving ? (Math.floor(t * 5.5 + i) & 3) : st === 'warn' ? (Math.floor(t * 4 + i) & 1) : 0, act: st === 'warn' && i % 2 === 0 ? 'cheer' : 'walk', bib: false, acc: ACC[i] });
      if (!this.onScreen(spr, sx, sy, 8)) continue;
      this.shadows.push({ spr: ellipseShadow(9, 4), x: sx + 3, y: sy + 1 });
      this.push(px - pz, () => this.blit(spr, sx, sy));
    }
    // a "!" over the group while the signal flashes
    if (st === 'warn') {
      const sx = this.sx(h.x, h.z), sy = this.sy(h.x, h.z, 2.2);
      if (Math.floor(t * 6) % 2 === 0) this.push(h.x - h.z + 0.9, () => { R(ctx, PI.ink, Math.round(sx) - 3, Math.round(sy) - 11, 7, 13); R(ctx, PI.yellow, Math.round(sx) - 2, Math.round(sy) - 10, 5, 11); R(ctx, PI.ink, Math.round(sx), Math.round(sy) - 9, 1, 5); R(ctx, PI.ink, Math.round(sx), Math.round(sy) - 3, 1, 1); });
    }
  }

  queueVehicle(h, sx, sy, t, dt) {
    const ctx = this.ctx, type = h.type;
    // heading from the observed motion (smoothed); defaults: forward, or across the road for the motorcycle
    if (h._vx === undefined) { h._vx = 0; h._vz = 1; h._rx = h.x; h._rz = h.z; h._rt = t; }
    else if ((h.x !== h._rx || h.z !== h._rz) && t > h._rt) {              // only when the sim moved it (frames can outrun the sim)
      const k = Math.min(1, 12 * (t - h._rt));
      h._vx += ((h.x - h._rx) / (t - h._rt) - h._vx) * k; h._vz += ((h.z - h._rz) / (t - h._rt) - h._vz) * k;
      h._rx = h.x; h._rz = h.z; h._rt = t;
    }
    let hvx = h._vx, hvz = h._vz;
    if (type === 'moto') { hvx = h.dir; hvz = 0; }
    else if (Math.hypot(hvx, hvz) < 0.4) { hvx = 0; hvz = 1; }
    const d = this.st[type === 'gerobak' ? 'gerobak' : type];
    const turn = turnOf(d, headingOf(hvx, hvz));
    if (!this.onScreen({ canvas: d.buf, ox: -d.gx, oy: -d.gy }, sx, sy, 10)) return;
    const shake = type === 'moto' && h.state === 'warn' ? Math.sin(t * 70) * 0.6 : 0;
    this.shadowFns = this.shadowFns || [];
    this.shadowFns.push(() => drawFootprintShadow(ctx, d, sx + shake, sy, turn));
    const fl = Math.hypot(hvx, hvz) || 1, fx = hvx / fl, fz = hvz / fl;
    // telegraphs on the road: the motorcycle's dashed crossing line, the lane the bajaj is about to cut into
    if (type === 'moto' && h.state === 'warn' && Math.floor(t * 8) % 2 === 0) {
      this.under.push(() => { for (let i = -3; i <= 3; i++) { const x = this.sx(i * 0.95, h.z), y = this.sy(i * 0.95, h.z); R(ctx, PI.orange, Math.round(x) - 2, Math.round(y) - 1, 5, 2); R(ctx, PI.yellow, Math.round(x) - 1, Math.round(y) - 1, 2, 1); } });
    }
    const big = type === 'angkot' || type === 'bis', blinking = (type === 'bajaj' || big) && h.to != null && (h.state === 'blink' || h.state === 'change');
    const LEN = type === 'bis' ? 3.7 : big ? 2.7 : 1.9, WID = type === 'bis' ? 1.12 : big ? 0.88 : 0.65, FR = type === 'bis' ? [2.9, -2.85] : big ? [1.75, -1.7] : [1.1, -1.05];
    if (blinking && h.state === 'blink' && Math.floor(t * 6) % 2 === 0) {
      const lx = h.to * CFG.lane.width;
      this.under.push(() => { for (let k = 0; k < 3; k++) { const bz = h.z - LEN, x = this.sx(lx + (k - 1) * 0.55, bz), y = this.sy(lx + (k - 1) * 0.55, bz); R(ctx, PI.yellow, Math.round(x) - 2, Math.round(y) - 1, 4, 2); } });
    }
    this.push(h.x - h.z, () => {
      drawStack(ctx, d, sx + shake, sy, turn);
      if (blinking && Math.floor(t * 4) % 2 === 0) {
        // amber flash on the side the bajaj is about to move to, front + rear corners
        const s = Math.sign(h.to - h.lane) || 1, px = fz * s * WID, pz = -fx * s * WID;
        for (const off of FR) {
          const wx = h.x + fx * off + px, wz = h.z + fz * off + pz;
          const bx = Math.round(this.sx(wx, wz)), by = Math.round(this.sy(wx, wz, 0.75));
          R(ctx, PI.yellow, bx - 1, by - 1, 3, 3); R(ctx, PI.orange, bx, by, 1, 1);
        }
      }
      if (type === 'gerobak' || type === 'troli') {
        // the vendor / porter pushes from behind
        const back = type === 'troli' ? 2.05 : 1.75;
        const px = h.x - fx * back, pz = h.z - fz * back;
        const spr = personFrame({ v: type === 'troli' ? 26 : 17, dir: 'b', frame: Math.floor(t * 5) & 3, act: 'walk', bib: false, acc: type === 'troli' ? 'hijab' : '' });
        this.blit(spr, this.sx(px, pz), this.sy(px, pz));
      }
    });
  }

  queueFlock(f, t) {
    for (const b of f.birds) {
      const peck = f.state === 'peck';
      const bx = peck ? b.x + Math.sin(t * 0.8 + b.ph) * 0.1 : b.x;
      const sx = this.sx(bx, b.z), sy = this.sy(bx, b.z, b.y);
      const spr = peck ? pigeonFrame('peck', Math.floor((t * 3.4 + b.ph) % 4) < 1 ? 1 : 0) : pigeonFrame('fly', Math.floor(t * 14 + b.ph) & 1);
      if (!this.onScreen(spr, sx, sy, 6)) continue;
      this.shadows.push({ spr: ellipseShadow(peck ? 8 : 6, 3), x: this.sx(bx, b.z) + 2, y: this.sy(bx, b.z) + 1 });
      this.push(bx - b.z + b.y, () => this.blit(spr, sx, sy));
    }
  }

  // ---- pickups --------------------------------------------------------------------------------------------------
  queuePickups(t) {
    for (const c of this.game.world.pickups) {
      if (c.taken || c.z - this.cam.z < -8 || c.z - this.cam.z > 70) continue;
      const bob = Math.sin(t * 4 + c.ph) * 0.07;
      const x = this.sx(c.x, c.z), y = this.sy(c.x, c.z, c.y + bob);
      const spr = c.kind === 'coin' ? coinFrame(Math.floor(t * 8 + c.z) & 3) : c.kind === 'esteh' ? estehSprite() : gorenganSprite(Math.floor(t * 4 + c.z) & 1);
      if (!this.onScreen(spr, x, y, 4)) continue;
      const fl = this.game.world.floor(c.x, c.z);
      if (fl < 0.3) this.shadows.push({ spr: ellipseShadow(6, 3), x: this.sx(c.x, c.z) + 1, y: this.sy(c.x, c.z) + 1 });
      this.push(c.x - c.z + 0.3 + c.y * 0.5, () => this.blit(spr, x, y));
    }
  }

  // ---- the runner -------------------------------------------------------------------------------------------------
  queueRunner(rs) {
    const game = this.game, p = game.player;
    const a = p.anim();
    let tag = a.tag;
    const sx = this.sx(rs.laneX, rs.dist), sy = this.sy(rs.laneX, rs.dist, rs.h);
    const floor = game.world.floor(rs.laneX, rs.dist);
    const gy = this.sy(rs.laneX, rs.dist, floor);
    const up = clamp((rs.h - floor) / 1.2, 0, 1);
    const sh = ellipseShadow(14 - Math.round(up * 5), 5 - (up > 0.5 ? 1 : 0));
    const key = rs.laneX - rs.dist + 0.05 + Math.max(0, rs.h);
    // on the walkway the shadow must sit above the deck sprites: it is an item right under the runner
    if (floor > 0.3) this.push(key - 0.01, () => this.blit(sh, sx + 3, gy + 1)); else this.shadows.push({ spr: sh, x: sx + 3, y: gy + 1 });
    const blink = p.invuln > 0 && Math.floor(p.time * 16) % 2;
    const sheet = getSheet('iso_runner');
    if (sheet) {
      const f = getFrame('iso_runner', tag, a.t);
      this.push(key, () => {
        const ctx = this.ctx, pa = ctx.globalAlpha;
        if (blink) ctx.globalAlpha = pa * 0.35;
        ctx.drawImage(f.image, f.x, f.y, f.w, f.h, Math.round(sx - f.w / 2), Math.round(sy - f.h + 2), f.w, f.h);
        ctx.globalAlpha = pa;
      });
    } else {
      if (tag === 'exhausted') tag = 'land';
      const step = Math.floor(a.t / (p.sprinting ? 70 : 95));
      const spr = runnerFrame(tag, step);
      this.push(key, () => this.blit(spr, sx, sy, blink ? 0.35 : 1));
    }
  }

  // ---- particles (the shared Fx list: world metres) ---------------------------------------------------------------------
  queueFx() {
    const ctx = this.ctx;
    for (const q of this.game.fx.list) {
      const k = 1 - q.t / q.life;
      const s = Math.max(1, Math.round(q.size * 17 * (0.55 + 0.6 * k)));
      const x = this.sx(q.x, q.z), y = this.sy(q.x, q.z, q.y);
      this.push(q.x - q.z + 0.4, () => { ctx.fillStyle = q.c; ctx.fillRect(Math.round(x), Math.round(y), s, s); });
    }
  }

  // ---- measurement for the report --------------------------------------------------------------------------------
  // How far ahead (metres) and for how long (seconds at `speed`) a hazard sprite is on screen before the runner reaches
  // it. `off` = the hazard's lane minus the runner's lane (the camera follows the runner's lane): 0 = the lane he is in,
  // +1 = one lane to his right (it enters the screen last, because the right edge cuts it off), -1 = one to his left.
  // The camera anchor is where it sits at that speed.
  lookAhead(speed, WW = CFG.W, HH = CFG.H) {
    const out = {};
    const sp = clamp((speed - SPEED_SPAN[0]) / (SPEED_SPAN[1] - SPEED_SPAN[0]), 0, 1);
    const an = anchorFor(sp, WW, HH);
    const ax = Math.round(an.x * WW), ay = Math.round(an.y * HH), W = WW;
    for (const off of [-2, -1, 0, 1, 2]) {
      let first = 0;
      for (let dz = 90; dz > 0; dz -= 0.05) {
        // a hazard sprite reaches up to 22 px to the left of its ground point; it counts as visible once that edge is on screen
        const x = off * CFG.lane.width;
        const sx = ax + (x + dz) * S, sy = ay + (x - dz) * S * 0.5;
        if (sx - 22 < W && sy + 4 > 0) { first = dz; break; }
      }
      out[off] = { metres: +first.toFixed(1), seconds: +(first / speed).toFixed(2) };
    }
    return out;
  }
}

function hashf(a, b) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
