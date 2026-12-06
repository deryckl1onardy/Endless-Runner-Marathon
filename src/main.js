// Entry for /classic.html: the original perspective version. The simulation, screens, audio and debug hooks live in
// game/session.js (shared with the isometric game); this file only owns the perspective camera, renderer and canvas.
import { CFG } from './config.js';
import { Camera } from './engine/camera.js';
import { Renderer } from './engine/renderer.js';
import { loadSheets } from './sprites/atlas-loader.js';
import { createSession } from './game/session.js';
import { KOTA_TUA } from './districts/kotatua.js';

async function boot() {
  await loadSheets(['runner', 'kotatua', 'backdrop', 'ui', 'obstacles', 'vehicles', 'pickups', 'crowd', 'font']);

  // Internal canvas: fixed width, viewport-adaptive height. The display canvas has a DEVICE-pixel
  // backing store and is filled from the internal canvas with nearest-neighbour at the (fractional)
  // scale that fits the width.
  const off = document.createElement('canvas');
  off.width = CFG.W; off.height = CFG.H;
  const ctx = off.getContext('2d', { alpha: false });
  ctx.imageSmoothingEnabled = false;

  const display = document.getElementById('stage');
  const dctx = display.getContext('2d', { alpha: false });

  const camera = new Camera();
  const renderer = new Renderer(ctx, camera);
  let game = null;
  game = createSession({
    display, off, district: KOTA_TUA,
    follow: (dt, snap) => { if (game) camera.follow(dt, game.player.dist, game.player.laneX, snap); },
  });
  game.camera = camera; game.renderer = renderer;
  game.follow(0, true);
  const { world, player, fx, hud, gm, audio, input } = game;
  if (import.meta.env.DEV) game.validate();

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const vw = window.innerWidth, vh = window.innerHeight;
    const H = Math.max(CFG.H_MIN, Math.min(CFG.H_MAX, Math.floor((CFG.W * vh) / vw)));
    if (H !== CFG.H) {
      CFG.H = H;
      off.height = H;
      ctx.imageSmoothingEnabled = false;
      camera.configure(H);
      renderer.resize();
      input.relayout();
    }
    // fit: fill the width; only letterbox (vertically) when H hit a clamp
    const s = Math.min((vw * dpr) / CFG.W, (vh * dpr) / H);
    display.width = Math.max(1, Math.round(CFG.W * s));
    display.height = Math.max(1, Math.round(H * s));
    display.style.width = display.width / dpr + 'px';
    display.style.height = display.height / dpr + 'px';
    dctx.imageSmoothingEnabled = false;
    game.scale = s / dpr;
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', resize);
  resize();

  function frame(now) {
    const dt = game.advance(now);
    audio.update(dt, game);
    const alpha = game.alpha, st = gm.state;
    camera.interp(alpha);
    const rs = player.renderState(alpha);
    renderer.begin(dt);
    world.queue(renderer, rs.dist, st === 'menu' ? gm.menu.t * 1000 : player.animMs);
    if (st === 'menu') gm.menu.queueScene(renderer);
    fx.queue(renderer);
    player.draw(renderer, rs);
    renderer.render();
    game.drawScreens(ctx, now);
    if (game.debug) game.drawDebug(ctx);
    dctx.drawImage(off, 0, 0, display.width, display.height);
    requestAnimationFrame(frame);
  }
  gm.toMenu();
  requestAnimationFrame(frame);
}

boot().catch((e) => { console.error(e); });
