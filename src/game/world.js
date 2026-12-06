// The world: streams the authored level (hazards, pickups, props) around the runner, places the
// seeded roadside scenery (tall colonial facades, big trees, crowds, vendors), owns the raised
// walkway and answers floor(x, z) for the player.
import { CFG } from '../config.js';
import { P } from '../sprites/palette.js';
import { fillConvex } from '../engine/rasterize.js';
import { mulberry32, hash2i } from '../util/rng.js';
import { spawnHazard, releaseHazard } from './hazards.js';
import { spawnPickup, releasePickup } from './collectibles.js';

const FAR = ['colonial3', 'colonial2', 'colonial3b', 'colonial2b', 'colonial3', 'colonial2b'];
const CROWD = ['cheer', 'cheer2', 'cheer3', 'cheer', 'cheer2'];
const DECK_A = '#c99a62', DECK_B = '#b9864f';          // warm timber boards, lighter than the dark faces beneath
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (t) => t * t * (3 - 2 * t);

export class World {
  constructor(seed = CFG.seed) {
    this.seed = seed;
    this.cells = new Map();
    this.level = null;
    this.hazards = []; this.pickups = [];
    this.hi = 0; this.pi = 0; this.si = 0;
    this.time = 0;
    this.deck = null; this.decks = []; this.peds = [];
  }

  load(level) {
    this.releaseAll();
    this.level = level; this.decks = level.decks || (level.deck ? [level.deck] : []); this.deck = this.decks[0] || null; this.cells.clear();
    this.hi = 0; this.pi = 0; this.si = 0; this.time = 0;
    // pedestrians strolling the sidewalks (scenery, never hazards)
    const rnd = mulberry32((level.seed ^ 0x9ed) >>> 0);
    this.peds = [];
    for (const s of level.sections) {
      const n = Math.round((s.peds * (s.z1 - s.z0)) / 40);
      for (let i = 0; i < n; i++) {
        const side = rnd() < 0.5 ? -1 : 1;
        this.peds.push({ x: side * (5.0 + rnd() * 2.6), z: s.z0 + rnd() * (s.z1 - s.z0), dir: rnd() < 0.5 ? 1 : -1, v: 0.9 + rnd() * 0.7, id: rnd() < 0.5 ? 'walk' : 'walk2', t: Math.floor(rnd() * 900) });
      }
    }
  }

  releaseAll() {
    for (const h of this.hazards) releaseHazard(h);
    for (const p of this.pickups) releasePickup(p);
    this.hazards.length = 0; this.pickups.length = 0;
  }

  // Restore streaming state for a given distance (restart / skipTo).
  seek(dist, run) {
    this.releaseAll();
    const L = this.level;
    this.hi = L.hazards.findIndex((h) => h.z >= dist - 15); if (this.hi < 0) this.hi = L.hazards.length;
    this.pi = L.pickups.findIndex((p) => p.z >= dist - 3); if (this.pi < 0) this.pi = L.pickups.length;
    this.si = L.sections.findIndex((s) => s.z1 > dist); if (this.si < 0) this.si = L.sections.length;
    if (run && this.si < L.sections.length) {
      const s = L.sections[this.si];
      run.section = s.label; run.sectionIndex = s.index;
    }
  }

  // Height of the walkable surface at lateral x, forward z. The raised walkway lives in the right lane;
  // it rises along a ramp, stays at deck.h, then drops straight away at its end (the runner falls and lands).
  floor(x, z) {
    for (const d of this.decks) {
      if (z < d.z0 || z >= d.z1) continue;
      const lat = smooth(clamp((x - (d.x0 - 0.15)) / 0.3, 0, 1));
      if (lat <= 0) return 0;
      return d.h * clamp((z - d.z0) / d.ramp, 0, 1) * lat;
    }
    return 0;
  }

  update(dt, ctx) {
    const { player, run } = ctx, L = this.level, d = player.dist;
    this.time += dt;
    const ahead = d + CFG.world.drawDist;
    while (this.hi < L.hazards.length && L.hazards[this.hi].z < ahead) this.hazards.push(spawnHazard(L.hazards[this.hi++]));
    while (this.pi < L.pickups.length && L.pickups[this.pi].z < ahead) {
      const it = L.pickups[this.pi++];
      this.pickups.push(spawnPickup(it, this.floor(it.x, it.z)));
    }
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.update(dt, ctx);
      if (h.done || h.z < d - 15) { releaseHazard(h); this.hazards[i] = this.hazards[this.hazards.length - 1]; this.hazards.pop(); }
    }
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      if (p.taken || p.z < d - 6) { releasePickup(p); this.pickups[i] = this.pickups[this.pickups.length - 1]; this.pickups.pop(); }
    }
    while (this.si < L.sections.length && L.sections[this.si].z0 <= d) {
      const s = L.sections[this.si++];
      run.section = s.label; run.sectionIndex = s.index;
      run.emit('sectionStart', { name: s.label, id: s.name, index: s.index, z: s.z0, district: s.districtId });
    }
  }

  // ---- scenery ------------------------------------------------------------------------
  cellProps(i) {
    let list = this.cells.get(i);
    if (list) return list;
    list = [];
    const cell = CFG.world.cell, z0 = i * cell, zc = z0 + cell / 2;
    const rnd = mulberry32((this.seed ^ hash2i(i, 77)) >>> 0);
    const r1 = rnd(), r2 = rnd(), r3 = rnd(), r4 = rnd(), r5 = rnd(), r6 = rnd();
    const sec = this.level ? this.level.sectionAt(zc) : { style: 'plaza', crowd: 0.5, clearFar: [], crowdBoost: [] };
    const style = sec.style;
    const pos = (id, x, z, extra) => list.push({ id, x, z, t: Math.floor(r4 * 5000), ...extra });
    const alley = style === 'alley', market = style === 'market';

    // ---- near side (+x): lamps, bollards, planters; the right of the screen stays open for the sky
    if (i % 3 === 0) pos(r1 > 0.72 ? 'lamp_flicker' : 'lamp', 4.75, z0 + 1);
    if (i % 2 === 0) pos('bollard', -4.15, z0); else pos('bollard', 4.15, z0 + 2);
    if (i % 2 === 1 && r2 < 0.8 && !alley) pos('bougainvillea', 5.2 + r3 * 1.3, z0 + r1 * 3);
    if (i % 12 === 9) pos('bench', 5.7, z0 + 1);
    if (!alley && i % 7 === 3) pos('tree_big', 8.6 + r3 * 2.2, z0 + r2 * 3);
    if (market && i % 5 === 1) pos('warung', 6.6, z0 + 1);

    // ---- far side (-x): a wall of tall colonial facades, a hazy second row, big trees
    const cleared = sec.clearFar.some(([a, b]) => zc > a && zc < b);
    if (!cleared && i % 2 === 0) {
      const id = FAR[Math.floor(r5 * FAR.length) % FAR.length];
      pos(id, (alley ? -7.4 : -9.4) + (r2 - 0.5) * 0.8, z0 + 2);
    }
    if (i % 3 === 1) pos(r6 > 0.5 ? 'far_block_a' : 'far_block_b', -18.5 - r3 * 3, z0 + 1);
    if (alley && i % 2 === 1) pos('colonial_wall', -5.4, z0 + 2);
    if (!alley && !cleared && i % 4 === 3) pos('tree_big', -6.4 + (r3 - 0.5) * 1.0, z0 + r2 * 2);
    if (market && i % 3 === 2) { pos('warung', -5.8, z0 + 1); pos('vendor', -4.6, z0 + 2.4); }
    if (i % 6 === 4) pos('lamp', -4.75, z0 + 1);
    if (i % 12 === 5) pos('bench', -5.7, z0 + 1);

    // ---- crowd: spectators lining both sidewalks, cheering
    let dens = sec.crowd;
    for (const [a, b, dd] of sec.crowdBoost) if (zc >= a && zc <= b) dens = dd;
    if (style === 'finish' && zc > 850) dens = 0.5;
    for (const side of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const q = mulberry32((this.seed ^ hash2i(i, side * 10 + k)) >>> 0);
        if (q() < dens * 0.8) pos(CROWD[Math.floor(q() * CROWD.length)], side * (4.5 + q() * 2.4), z0 + k * 1.4 + q() * 1.3, { t: Math.floor(q() * 2000), flip: q() < 0.5 });
      }
    }
    this.cells.set(i, list);
    return list;
  }

  queue(renderer, dist, animMs) {
    const cell = CFG.world.cell, time = this.time;
    const a = Math.floor((dist - 22) / cell);
    const b = Math.floor((dist + CFG.world.drawDist + 12) / cell);
    for (let i = a; i <= b; i++) {
      for (const p of this.cellProps(i)) renderer.queueSprite(p.id, p.x, 0, p.z, animMs + p.t, p.flip ? { flip: true } : undefined);
    }
    if (this.cells.size > 240) for (const k of this.cells.keys()) if (k < a - 4) this.cells.delete(k);
    const L = this.level;
    for (const p of L.props) if (p.z > dist - 25 && p.z < dist + CFG.world.drawDist) renderer.queueSprite(p.id, p.x, 0, p.z, 0);
    for (const p of this.peds) {
      const z = p.z + p.dir * p.v * time;
      if (z > dist - 18 && z < dist + CFG.world.drawDist) renderer.queueSprite(p.id, p.x, 0, z, time * 1000 * p.v + p.t, p.dir < 0 ? { flip: true } : undefined);
    }
    for (const h of this.hazards) h.queue(renderer, animMs, time);
    for (const p of this.pickups) p.queue(renderer, animMs, time);
    renderer.deckFn = this.deck ? (ctx, cam) => this.drawDeck(ctx, cam) : null;
  }

  // ---- raised walkway ----------------------------------------------------------------
  drawDeck(ctx, cam) {
    const d = this.deck;
    if (!d) return;
    const z0 = Math.max(d.z0, cam.dist - 10), z1 = Math.min(d.z1, cam.dist + CFG.world.drawDist * 0.8);
    if (z1 <= z0) return;
    const step = 1.5;
    const hAt = (z) => d.h * clamp((z - d.z0) / d.ramp, 0, 1);
    const showL = cam.x < d.x0, showR = cam.x > d.x1;
    const start = Math.floor((z0 - d.z0) / step);
    for (let s = start; d.z0 + s * step < z1; s++) {
      const za = d.z0 + s * step, zb = Math.min(d.z1, za + step);
      if (zb <= z0) continue;
      const ha = hAt(za), hb = hAt(zb);
      const ramp = za < d.z0 + d.ramp;
      const odd = s & 1;
      // side faces
      if (showL || showR) {
        const x = showL ? d.x0 : d.x1;
        const face = cam.projectPoly([[x, 0, za], [x, 0, zb], [x, hb, zb], [x, ha, za]]);
        fillConvex(ctx, face, odd ? P.roofDk : P.brown);
        if (!ramp && s % 3 === 0) fillConvex(ctx, cam.projectPoly([[x, 0, za], [x, 0, za + 0.35], [x, hb, za + 0.35], [x, ha, za]]), P.ink);
      }
      // deck top: planks, edge trims
      const top = cam.projectPoly([[d.x0, ha, za], [d.x1, ha, za], [d.x1, hb, zb], [d.x0, hb, zb]]);
      fillConvex(ctx, top, ramp ? (odd ? P.gold : P.payHi) : (odd ? DECK_A : DECK_B));
      const trim = 0.3;
      fillConvex(ctx, cam.projectPoly([[d.x0, ha, za], [d.x0 + trim, ha, za], [d.x0 + trim, hb, zb], [d.x0, hb, zb]]), odd ? P.kerbLt : P.kerbDk);
      fillConvex(ctx, cam.projectPoly([[d.x1 - trim, ha, za], [d.x1, ha, za], [d.x1, hb, zb], [d.x1 - trim, hb, zb]]), odd ? P.kerbLt : P.kerbDk);
      // plank seam
      fillConvex(ctx, cam.projectPoly([[d.x0 + trim, ha, za], [d.x1 - trim, ha, za], [d.x1 - trim, ha + 0.001, za + 0.07], [d.x0 + trim, ha + 0.001, za + 0.07]]), ramp ? P.payLo : '#8f5f36');
    }
  }
}
