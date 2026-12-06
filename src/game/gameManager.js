// Game state machine: MENU -> PLAYING -> PAUSED -> RESULTS (and back). Owns the screens, routes
// pointer and keyboard to whichever screen is up, and stores the best result when a run ends.
import { CFG } from '../config.js';
import { Menu } from '../ui/menu.js';
import { Pause } from '../ui/pause.js';
import { Results } from '../ui/results.js';
import { submitResult, submitEndless } from './best.js';

export const STATE = { MENU: 'menu', PLAYING: 'playing', PAUSED: 'paused', RESULTS: 'results' };

export class GameManager {
  constructor(game) {
    this.game = game;
    this.state = STATE.MENU;
    this.menu = new Menu(game, this);
    this.pause_ = new Pause(game, this);
    this.results = new Results(game, this);
    this.endT = -1;
    game.run.on('runEnded', (d) => this.onRunEnded(d));
    window.addEventListener('keydown', (e) => {
      if (this.state === STATE.PLAYING) return;           // gameplay keys belong to Input
      const s = this.screen();
      if (s && s.key && s.key(e)) e.preventDefault();
    });
  }

  screen() { return this.state === STATE.MENU ? this.menu : this.state === STATE.PAUSED ? this.pause_ : this.state === STATE.RESULTS ? this.results : null; }

  set(state) {
    this.state = state;
    const g = this.game;
    g.audio.setState(state);
    const s = this.screen();
    g.input.setUi(s ? s.handler : null);
  }

  // Menu scene: runner idles on the start line, world drawn but not moving.
  toMenu() {
    const g = this.game;
    g.paused = false;
    g.reset(true, false);
    this.endT = -1;
    this.menu.enter();
    this.set(STATE.MENU);
  }

  start() {
    if (this.state !== STATE.MENU) return;
    const g = this.game;
    g.beginRun();
    this.set(STATE.PLAYING);
    g.resetClock();
  }

  restart() {
    const g = this.game;
    g.paused = false;
    g.beginRun();
    this.endT = -1;
    this.set(STATE.PLAYING);
    g.resetClock();
  }

  // after a finish: carry on round the route again, faster (the isometric front-end only)
  continueEndless() {
    if (this.state !== STATE.RESULTS) return;
    const g = this.game, run = g.run;
    run.endless = true; run.ended = false; run.finished = false; run.endReason = null; run.lapFlag = true;
    g.player.resumeRun(); g.paused = false;
    g.wipe = { phase: 'in', t: 0, dur: 0.3 };
    this.endT = -1;
    this.set(STATE.PLAYING);
    g.resetClock();
  }

  pause() {
    if (this.state !== STATE.PLAYING || this.game.run.ended) return;
    this.game.paused = true;
    this.pause_.enter();
    this.set(STATE.PAUSED);
  }

  resume() {
    if (this.state !== STATE.PAUSED) return;
    this.game.paused = false;
    this.set(STATE.PLAYING);
    this.game.resetClock();
  }

  onRunEnded(d) { this.endT = 0; this.endInfo = d; }

  // advance the end-of-run delay (the sim keeps running so the runner can finish / tumble)
  tick(dt) {
    if (this.endT < 0 || this.state !== STATE.PLAYING) return;
    this.endT += dt;
    const wait = this.endInfo && this.endInfo.finished ? CFG.endDelay : CFG.endDelay * 0.7;
    if (this.endT >= wait) {
      const run = this.game.run;
      const fz = this.game.level.finishZ || 0;
      const { record, best } = run.endless ? submitEndless(run.total, run.score, fz) : submitResult(run.distance, run.score, fz);
      this.endT = -1;
      this.results.enter({ finished: !!run.finished, endless: run.endless, lap: run.lap, distance: run.endless ? run.total : run.distance, score: run.score, coins: run.coins, time: run.time, record, best });
      this.set(STATE.RESULTS);
    }
  }
}
