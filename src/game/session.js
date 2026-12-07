// A game session: everything the two front-ends (perspective /classic.html, isometric /) share. The simulation
// (Player FSM, streamed World, hazards, pickups, collisions, RunState events), the screens (GameManager, Hud),
// audio, haptics, input, the fixed-step clock and the debug hooks. A front-end supplies only the picture:
//   follow(dt, snap)  - move its camera to the runner (snap = jump there, no easing)
// and calls session.advance(now) once per frame, then draws world + screens (see main.js and iso/main.js).
import { CFG } from '../config.js';
import { Input } from '../engine/input.js';
import { getSheet } from '../sprites/atlas-loader.js';
import { World } from './world.js';
import { Player } from './player.js';
import { Fx } from './fx.js';
import { RunState } from './run.js';
import { buildLevel, timeAtDist } from './levels/build.js';
import { validate } from './levels/validate.js';
import { resolveCollisions } from './collision.js';
import { collectPickups } from './collectibles.js';
import { bindPace, updatePace } from './pace.js';
import { GameManager } from './gameManager.js';
import { Hud } from '../ui/hud.js';
import { AudioEngine } from '../engine/audio.js';
import { bindHaptics } from '../engine/haptics.js';

const ENDLESS_TOP = 11.7;                   // m/s: the sprint speed the endless laps never exceed (a telegraph still has >= 1.6 s on screen at it)

export const STEP = 1 / 60;

export function createSession({ display, off, district, validateSpeed = CFG.speed.max, follow = () => {} }) {
  const world = new World();
  const fx = new Fx();
  const player = new Player(world, fx);
  const input = new Input(display);
  const run = new RunState();
  player.emit = (ev, data) => run.emit(ev, data);
  bindHaptics(run);
  bindPace(run);

  let runCount = 1;
  let level = buildLevel(district, CFG.seed);
  world.load(level);
  follow(0, true);

  const game = { autoPause: true, off, cfg: CFG, district, world, player, input, fx, run, level, god: false, scale: 1, fps: 60, frameMs: 16.7, paused: false, debug: false, alpha: 0, getSheet, follow };
  window.__game = game;

  // Fairness check (dev): the default seed loudly, plus every variant seed quietly.
  game.validate = () => {
    const res = validate(level, { speed: validateSpeed });
    let bad = 0;
    for (let s = 1; s <= 40; s++) if (!validate(buildLevel(district, CFG.seed + s), { quiet: true, speed: validateSpeed }).pass) bad++;
    console.info(`[validate] ${bad === 0 ? 'PASS' : 'FAIL'} - variant seeds: ${40 - bad}/40 pass (checked at ${validateSpeed} m/s)`);
    return res.pass && bad === 0;
  };

  // Reset to the start line. idle = menu scene (runner idles, nothing moves); newSeed = a fresh level variant
  // (the very first run uses the default seed).
  let started = false;
  game.reset = (idle = false, newSeed = false) => {
    if (newSeed) runCount++;
    level = buildLevel(district, runCount === 1 ? CFG.seed : CFG.seed + runCount);
    game.level = level;
    run.reset(); player.reset(); fx.list.length = 0; game.wipe = null;
    world.load(level); world.seek(0, run);
    follow(0, true);
    player.running = !idle;
    if (idle) player.speed = 0;
    if (!idle) run.emit('restart', { seed: level.seed });
  };
  // internal: a fresh run from the start line (the game manager calls this, then changes screen)
  game.beginRun = () => { game.reset(false, started); started = true; };
  // public / debug: start a run from anywhere; from the MENU this also leaves the menu (so no overlay is drawn over a moving world)
  game.startRun = () => { if (game.gm && game.gm.state === 'menu') game.gm.start(); else game.beginRun(); };

  const audio = new AudioEngine(run);
  game.audio = audio;
  const hud = new Hud(game);
  game.hud = hud;
  const gm = new GameManager(game);
  game.gm = gm;
  // the screens re-read the live W and H (called by the front-end after a resize / rotation; run state is untouched)
  game.relayout = () => { gm.menu.layout(); if (gm.state === 'paused') gm.pause_.layout(); if (gm.state === 'results') gm.results.layout(); };
  game.restart = () => gm.restart();            // debug / retry: straight into a fresh run
  const unlock = () => audio.unlock();
  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('keydown', unlock, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden && game.autoPause && gm.state === 'playing') gm.pause(); });

  // Debug: jump to a distance with the matching speed on the ramp.
  game.skipTo = (m) => {
    if (gm.state === 'menu') gm.start();                 // a jump only makes sense inside a run: leave the menu first
    player.dist = m; player.pd = m; player.px = player.laneX;
    player.runTime = timeAtDist(m); player.speed = player.baseSpeed;
    player.h = world.floor(player.laneX, m); player.ph = player.h; player.v = 0;
    fx.list.length = 0;
    world.seek(m, run);
    run.distance = m;
    follow(0, true);
  };

  // Endless: back to the start of the route, a bit faster (+5 % a lap, capped so a telegraph keeps 1.6 s of look-ahead; past the
  // cap every lap gets more hazards instead, see densify in levels/build.js). The picture hides the jump behind a pixel wipe.
  game.endlessOK = false;                      // the isometric entry switches this on (the classic page has one short district)
  game.wipe = null;
  game.nextLap = () => {
    run.lap++; run.lapFlag = false;
    const old = player.dist, nd = Math.max(0, old - level.wrapZ);
    run.loopBase += old - nd;
    level = buildLevel(district, CFG.seed + runCount + run.lap * 131, { lap: run.lap });
    game.level = level;
    player.speedMul = Math.min(Math.pow(1.05, run.lap), ENDLESS_TOP / (CFG.speed.max * CFG.stamina.sprintMul));
    world.load(level);
    player.dist = nd; player.pd = nd; player.px = player.laneX; player.h = 0; player.ph = 0;
    fx.list.length = 0;
    world.seek(nd, run);
    run.distance = nd;
    follow(0, true);
    run.emit('wrap', { lap: run.lap });
  };

  function update(dt) {
    const st = gm.state;
    const acts = input.drain();
    if (st === 'playing') {
      for (const a of acts) {
        if (a === 'pause') { gm.pause(); return; }
        player.handle(a);
      }
    }
    if (st === 'menu') {
      gm.menu.update(dt);
      player.update(dt); world.time += dt; fx.update(dt);
      follow(dt);
      return;
    }
    if (st === 'paused') return;
    if (st === 'results') gm.results.update(dt);
    player.update(dt);
    const ctx = { world, player, run, fx, god: game.god };
    world.update(dt, ctx);
    resolveCollisions(ctx);
    collectPickups(ctx);
    updatePace(ctx, dt);
    run.update(dt, player);
    if (run.endless && !run.ended) {                  // endless: the gantry is a lap mark, the loop point a little way past it
      if (!run.lapFlag && player.dist >= level.finishZ) { run.lapFlag = true; run.emit('lap', { lap: run.lap }); }
      if (!game.wipe && player.dist >= level.wrapZ) game.wipe = { phase: 'in', t: 0, dur: 0.3 };
    }
    if (game.wipe) {
      const w = game.wipe; w.t += dt;
      if (w.phase === 'in' && w.t >= w.dur) { game.nextLap(); game.wipe = { phase: 'out', t: 0, dur: 0.45 }; }
      else if (w.phase === 'out' && w.t >= w.dur) game.wipe = null;
    }
    if (!run.ended && !run.finished && !run.endless && player.dist >= level.finishZ) {
      player.finishRun();
      run.finished = true;
      run.emit('finish', { distance: player.dist, score: run.score, coins: run.coins, hearts: run.hearts, time: run.time });
      run.endRun('finish');
    }
    if (st === 'playing') { hud.update(dt); gm.tick(dt); }
    fx.update(dt);
    follow(dt);
  }
  game.update = update;   // debug / headless bot: advance the simulation one fixed step

  // Debug: park the runner at a distance/lane in god mode, paused, after a few sim steps.
  game.freezeAt = (m, lane = 0, steps = 2) => {
    game.paused = true; game.god = true;
    player.lane = lane; player.laneX = lane * CFG.lane.width; player.laneTo = player.laneX; player.laneT = 1;
    game.skipTo(m);
    for (let i = 0; i < steps; i++) update(STEP);
    return player.dist;
  };

  // the fixed-step clock: call once per animation frame with the rAF timestamp; returns the frame's dt (seconds)
  let last = performance.now(), acc = 0;
  game.resetClock = () => { last = performance.now(); acc = 0; };
  game.advance = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    game.frameMs += (dt * 1000 - game.frameMs) * 0.05;
    game.fps = 1000 / game.frameMs;
    if (!game.paused) {
      acc += dt;
      let n = 0;
      while (acc >= STEP && n < 5) { update(STEP); acc -= STEP; n++; if (game.paused) break; }
      if (n === 5) acc = 0;
      game.alpha = acc / STEP;
    } else input.drain();
    return dt;
  };

  // The screen layer both front-ends draw after the world.
  game.drawScreens = (ctx, now) => {
    const st = gm.state;
    if (st === 'playing') { input.draw(ctx, now); hud.draw(ctx); }
    else if (st === 'paused') { hud.draw(ctx); gm.pause_.draw(ctx); }
    else if (st === 'menu') gm.menu.draw(ctx);
    else if (st === 'results') gm.results.draw(ctx);
  };

  game.drawDebug = (ctx) => {
    ctx.font = '8px monospace'; ctx.textBaseline = 'top';
    const lines = [
      `${gm.state} ${player.label}${game.paused ? ' (frozen)' : ''}`,
      `spd ${player.speed.toFixed(1)} m/s  h ${player.h.toFixed(2)}`,
      `stm ${player.stamina.value.toFixed(0)}${player.stamina.low ? ' LOW' : ''}  lane ${player.lane}`,
      `hp ${run.hearts}  coins ${run.coins}  sc ${run.score} x${run.multiplier}  pace ${run.pace.toFixed(2)} x${run.paceMul}`,
      `${(run.section || '-')}  ${player.dist.toFixed(0)}m`,
      `fps ${game.fps.toFixed(0)}  H ${CFG.H}  x${game.scale.toFixed(2)}`,
    ];
    ctx.fillStyle = 'rgba(43,26,20,0.72)';
    ctx.fillRect(3, 56, 150, lines.length * 10 + 4);
    ctx.fillStyle = '#fff8ea';
    lines.forEach((l, i) => ctx.fillText(l, 6, 59 + i * 10));
  };

  window.addEventListener('keydown', (e) => { if (e.key === '`' || e.code === 'Backquote') game.debug = !game.debug; });
  return game;
}
