// Entry for "/": the isometric "living miniature diorama" version of Lari Terus!. The simulation, screens, audio and
// debug hooks come from game/session.js (shared with /classic.html); this file owns the isometric canvas, the baked
// district scenery and the view. tuning.js MUST stay the first import (it sets CFG.W before the UI modules read it).
import './tuning.js';
import { TOP_SPEED } from './tuning.js';
import { CFG } from '../config.js';
import { loadSheets, loadSheet } from '../sprites/atlas-loader.js';
import { createSession, STEP } from '../game/session.js';
import { useRouteBest } from '../game/best.js';
import { timeAtDist } from '../game/levels/build.js';
import { ROUTE } from '../districts/index.js';
import { computeView } from './viewport.js';
import { loadStacks } from './stacks.js';
import { buildWorld } from './world.js';
import { IsoView } from './view.js';
import { telegraphAudit, reportAudit } from './audit.js';


async function boot() {
  const display = document.getElementById('stage');
  const dctx = display.getContext('2d', { alpha: false });
  dctx.fillStyle = '#2b1a14'; dctx.fillRect(0, 0, display.width, display.height);

  await loadSheets(['ui', 'font']);
  await Promise.all([
    loadSheet('iso_runner').catch(() => {}),
    loadSheet('iso_npc').catch(() => {}),
    loadSheet('iso_racers').catch(() => {}),
    loadSheet('iso_racers_cast').catch(() => {}),
  ]);
  await loadStacks(['bajaj', 'moto', 'gerobak', 'cone', 'bollard', 'barrier', 'crate', 'tree', 'planter', 'rombong', 'tumpukan', 'kurir', 'lampion', 'angkot', 'troli', 'rakkain', 'scooter_red', 'scooter_teal', 'scooter_orange', 'scooter_white', 'bis', 'sedan_white', 'sedan_silver', 'sedan_taxi']);

  // internal canvas: fixed width, viewport-adaptive height; device-pixel display canvas filled with nearest-neighbour
  const off = document.createElement('canvas');
  off.width = CFG.W; off.height = CFG.H;
  const ctx = off.getContext('2d', { alpha: false });
  ctx.imageSmoothingEnabled = false;

  useRouteBest();                                  // route metres under `lariTerus.best.v2` (the old key held pre-scaling metres)
  let view = null;
  const game = createSession({ display, off, district: ROUTE, validateSpeed: TOP_SPEED, follow: (dt, snap) => { if (snap && view) view.snap(); } });
  const t0 = performance.now();
  const scene = buildWorld(game.level);
  view = new IsoView({ ctx, game, scene });
  game.view = view; game.scene = scene;
  console.info(`[iso] route ${game.level.name}: ${scene.statics.length} statics laid out in ${(performance.now() - t0).toFixed(0)} ms (sprites bake lazily), ${game.level.length} m, finish ${game.level.finishZ} m = 42.195 km (x${game.level.kmScale.toFixed(3)})`);
  game.validate();

  // Live resize / rotation: the internal resolution follows the viewport (short side max(235, short / 3.2)); the display canvas is
  // W*k by H*k CSS px with k >= 1 CSS px per internal px, so it always covers the window (no letterbox). Nothing is rebuilt:
  // ground chunks and building sprites are world-space bakes, the camera anchor and the screens just re-read the live W and H.
  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const v = computeView(window.innerWidth, window.innerHeight);
    if (v.W !== CFG.W || v.H !== CFG.H) {
      CFG.W = v.W; CFG.H = v.H; off.width = v.W; off.height = v.H;
      ctx.imageSmoothingEnabled = false;
      game.input.relayout();
      game.relayout();
      view.reanchor();
    }
    const cw = v.W * v.k, ch = v.H * v.k;
    display.width = Math.max(1, Math.round(cw * dpr));
    display.height = Math.max(1, Math.round(ch * dpr));
    display.style.width = cw + 'px';
    display.style.height = ch + 'px';
    dctx.imageSmoothingEnabled = false;
    game.scale = v.k;
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => { resize(); setTimeout(resize, 150); setTimeout(resize, 500); });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
  resize();

  const present = () => dctx.drawImage(off, 0, 0, display.width, display.height);
  function draw(alpha, dt, now) {
    view.render(alpha, dt, now);
    game.drawScreens(ctx, now);
    if (game.debug) game.drawDebug(ctx);
    present();
  }
  function frame(now) {
    const dt = game.advance(now);
    game.audio.update(dt, game);
    draw(game.alpha, dt, now);
    requestAnimationFrame(frame);
  }
  game.gm.toMenu();
  requestAnimationFrame(frame);

  // ---- extra debug surface (window.__game also has god, skipTo, update, restart, freezeAt, validate, gm, ...) ----
  // advance the simulation by n fixed steps and draw one frame (works even when the pane is throttled)
  game.step = (n = 1, a = 1) => { for (let i = 0; i < n; i++) game.update(STEP); draw(a, STEP, performance.now()); return game.player.dist; };
  game.lookAhead = (speed, w, h) => view.lookAhead(speed, w, h);
  game.endlessOK = true;
  game.telegraphAudit = (o) => reportAudit(telegraphAudit(game.level, o));
  game.timeline = () => {
    const rows = game.level.sections.map((s) => ({ district: s.districtId, section: s.label, from_m: s.z0, to_m: s.z1, from_s: +timeAtDist(s.z0).toFixed(1), to_s: +timeAtDist(s.z1).toFixed(1) }));
    console.table(rows);
    return rows;
  };
  game.tuning = { speed: CFG.speed, sprintMul: CFG.stamina.sprintMul, topSpeed: TOP_SPEED };
}

boot().catch((e) => { console.error(e); });
