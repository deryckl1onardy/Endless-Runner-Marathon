// Telegraph audit: for every hazard that warns the runner (a blinker, a whistle, a flash, a limp...) this measures, by actually
// stepping the simulation along the route, how long the warning has been ON SCREEN before the runner reaches the hazard.
//
// Method (headless: its own World / Player, no rendering, no side effects on the live game):
//   * the runner holds the hazard's DANGER lane (the lane it ends up in / crosses to) at a constant speed (default 11 m/s, the top speed),
//     the camera follows his lane and sits at the real anchor of that aspect and speed (iso/cfg.js anchorFor);
//   * each step the hazard's sprite box is projected with the same formula the renderer uses (iso/view.js sx / sy);
//   * telegraph start = the first step the hazard is in its warning state; contact = the step the runner reaches the hazard's
//     near edge; visible lead = contact - max(start, first step from which the box is ON SCREEN continuously until contact).
// Pass = every telegraphed hazard has lead >= minLead (1.6 s) in both portrait and landscape.
import { CFG } from '../config.js';
import { World } from '../game/world.js';
import { Player } from '../game/player.js';
import { Fx } from '../game/fx.js';
import { RunState } from '../game/run.js';
import { HAZARDS } from '../game/hazards.js';
import { S, HM, anchorFor } from './cfg.js';
import { computeView } from './viewport.js';

const STEP = 1 / 60;
// which hazard states count as "the warning is showing", and the half width (art px) / height of the sprite box that must be on screen
const TELE = {
  bajaj:  { on: ['blink', 'change'], half: 16, up: 30 },
  angkot: { on: ['blink', 'change'], half: 30, up: 36 },
  bis:    { on: ['blink', 'change'], half: 40, up: 40 },
  zigzag: { on: ['blink', 'change'], half: 9, up: 34 },
  moto:   { on: ['warn', 'cross'], half: 14, up: 30 },
  lion:   { on: ['warn', 'cross'], half: 26, up: 34 },
  crowd:  { on: ['warn', 'cross'], half: 16, up: 40 },
  selfie: { on: ['flash', 'stop'], half: 9, up: 34 },
  kram:   { on: ['limp', 'sit'], half: 9, up: 34 },
  tukang: { on: ['warn', 'cross'], half: 16, up: 36 },
};
export const VIEWS = [{ name: 'portrait', w: 375, h: 812 }, { name: 'landscape', w: 812, h: 375 }, { name: 'tablet', w: 768, h: 1024 }];

function dangerLane(item) {
  if (item.type === 'crowd' || item.type === 'moto' || item.type === 'lion' || item.type === 'tukang') return item.danger != null ? item.danger : 0;
  if (item.then != null) return item.then;
  if (item.to != null) return item.to;
  return item.lane || 0;
}

export function telegraphAudit(level, opts = {}) {
  const speed = opts.speed || 11, minLead = opts.minLead || 1.6, views = opts.views || VIEWS;
  const isTele = (h) => TELE[h.type] && (['bajaj', 'angkot', 'zigzag', 'bis'].includes(h.type) ? h.to != null : true);
  const targets = level.hazards.filter(isTele);
  const rows = [];
  for (const view of views) {
    const V = computeView(view.w, view.h), an = anchorFor(1, V.W, V.H, opts.lift || 0);
    const ax = Math.round(an.x * V.W), ay = Math.round(an.y * V.H);
    const world = new World(); world.load(level);
    const fx = new Fx(), player = new Player(world, fx), run = new RunState();
    player.emit = () => {};
    player.reset(); player.running = true; player.runTime = 1e4; world.seek(0, run);
    const ctx = { world, player, run, fx, god: true };
    const rec = new Map();                                    // level hazard -> measurement
    let k = 0;
    const end = (targets.length ? targets[targets.length - 1].z : 0) + 60;
    for (let step = 0; player.dist < end && step < 4e5; step++) {
      // park the runner in the danger lane of the next unfinished target (instant: only the camera cares)
      while (k < targets.length && rec.get(targets[k]) && rec.get(targets[k]).done) k++;
      if (k < targets.length && targets[k].z - player.dist < 75) {
        const ln = dangerLane(targets[k]);
        player.lane = ln; player.laneX = player.px = player.laneTo = ln * CFG.lane.width; player.laneT = 1;
      }
      player.update(STEP);
      player.dist += (speed - player.speed) * STEP; player.speed = speed;       // constant top speed
      world.update(STEP, ctx);
      const t = step * STEP;
      for (const h of world.hazards) {
        const T = TELE[h.type];
        if (!T || !h.item || !targets.includes(h.item)) continue;
        let r = rec.get(h.item);
        if (!r) { r = { item: h.item, type: h.type, z: h.item.z, lane: dangerLane(h.item), t0: null, vis: null, done: false }; rec.set(h.item, r); }
        if (r.done) continue;
        const camX = r.lane * CFG.lane.width;
        const dz = h.z - player.dist, dx = h.x - camX;
        const sx = ax + (dx + dz) * S, sy = ay + (dx - dz) * S * 0.5;
        // strict: the sprite's ground point (its centre) must be on screen, not just a sliver of its edge
        // (hazards arrive from the top-right, so only the right and top edges decide when it comes into view)
        const visible = sx < V.W && sy + 8 > 0 && sy - T.up * 0.5 < V.H;
        if (r.t0 === null && T.on.includes(h.state)) r.t0 = t;
        if (visible) { if (r.vis === null) r.vis = t; } else r.vis = null;       // continuous visibility run that ends at contact
        const depth = HAZARDS[h.type].depth || 1;
        if (player.dist >= h.z - depth / 2) {
          r.done = true; r.tc = t; r.state = h.state;
          r.lead = r.t0 === null ? 0 : t - Math.max(r.t0, r.vis === null ? t : r.vis);
          r.tele = r.t0 === null ? 0 : t - r.t0;
        }
      }
    }
    for (const r of rec.values()) rows.push({ view: view.name, type: r.type, z: Math.round(r.z), lane: r.lane, lead: +(r.lead || 0).toFixed(2), tele: +(r.tele || 0).toFixed(2), pass: (r.lead || 0) >= minLead });
    const missing = targets.filter((h) => !rec.has(h));
    for (const h of missing) rows.push({ view: view.name, type: h.type, z: Math.round(h.z), lane: dangerLane(h), lead: 0, tele: 0, pass: false, note: 'never simulated' });
  }
  const bad = rows.filter((r) => !r.pass);
  const worst = rows.reduce((m, r) => (r.lead < m.lead ? r : m), { lead: Infinity });
  return { pass: bad.length === 0, minLead, speed, count: rows.length, worst, bad, rows };
}

// compact console report
export function reportAudit(res, log = console) {
  const byType = {};
  for (const r of res.rows) { const k = r.view + ' ' + r.type; (byType[k] = byType[k] || []).push(r.lead); }
  const table = Object.entries(byType).map(([k, v]) => ({ case: k, n: v.length, minLead_s: +Math.min(...v).toFixed(2), maxLead_s: +Math.max(...v).toFixed(2) }));
  if (log.table) log.table(table);
  log.info(`[audit] telegraph lead at ${res.speed} m/s: ${res.pass ? 'PASS' : 'FAIL'} - ${res.count} telegraphs, worst ${res.worst.lead} s (${res.worst.view} ${res.worst.type} @${res.worst.z}m), need >= ${res.minLead} s`);
  res.bad.forEach((r) => log.warn(`[audit]   ${r.view} ${r.type} @${r.z}m lane ${r.lane}: lead ${r.lead} s`));
  return res;
}
void HM;
