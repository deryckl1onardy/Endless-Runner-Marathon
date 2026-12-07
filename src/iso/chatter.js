// NPC chatter (prototype): short speech bubbles from the spectators, the other runners, the warung vendors and the drivers, so the run
// talks back. Bubbles hang over the speaker's head in screen space (drawn on top of the diorama, never hidden by it), they never block
// input, at most two are up at once, and nothing is said while the runner is on the menu, paused or on the results card.
//
// Triggers (RunState events): a near miss ("NYARIS!" pops over the runner, sometimes a spectator adds a line), a pace tier up, a hit,
// running out of stamina, a gorengan grab (the nearest vendor), a district change, the drivers / selfie runner / porters announcing
// themselves, a sprint next to other runners, the finish and each lap. Between events a spectator or runner ahead says something now
// and then. Lines are Bahasa Indonesia with a Jakarta flavour; the 5x7 font draws them in capitals (A-Z 0-9 ! . , - / % ? only).
import { CFG } from '../config.js';
import { drawText, measureText } from '../ui/font.js';
import { mulberry32 } from '../util/rng.js';
import { PI } from './palette.js';

export const LINES = {
  cheer: ['SEMANGAT!', 'AYO, AYO, AYO!', 'LARI TERUS!', 'JANGAN NYERAH!', 'SEMANGAT, KAK!', 'GAS, BANG!', 'DIKIT LAGI... BOONG!', 'FOTOIN DONG!', 'KEREN, BANG!'],
  racer: ['DULUAN, BANG!', 'SANTAI, MASIH JAUH', 'KAKI GUE PEGEL...', 'BARENG YUK!', 'EH, CEPET JUGA', 'AIR MANA AIR...'],
  sprint: ['BUSET, CEPET AMAT!', 'PAMER YA?', 'HEMAT TENAGA, BANG!', 'WUSHH!'],
  near: ['NYARIS, BANG!', 'WIH, TIPIS!', 'HAMPIR AJA!', 'JANTUNGAN GUE!', 'GILA, MEPET!', 'ASTAGA!'],
  pace2: ['GAS TERUS!', 'KENCENG JUGA!', 'MANTAP!'],
  pace3: ['NGEBUT AMAT!', 'KAYAK DIKEJAR UTANG!', 'WADUH, LAJU!'],
  pace4: ['INI ATLET APA OJOL?', 'TERBANG, BANG!', 'GAK KELIATAN!'],
  hit: ['ADUH, ATI-ATI!', 'LIHAT JALAN DONG!', 'SAKIT TUH...', 'BANGUN, BANG!', 'GAPAPA, LANJUT!'],
  tired: ['MINUM ES TEH DULU!', 'NGOS-NGOSAN TUH', 'NAPAS, NAPAS!', 'JANGAN DIPAKSA!'],
  gorengan: ['GORENGAN ANGET!', 'BAKWAN, BANG?', 'TAHU ISI, MURAH!', 'DUA RIBUAN AJA!'],
  kotatua: ['SELAMAT DATANG DI BATAVIA!'],
  glodok: ['MAMPIR KE PETAK SEMBILAN!', 'CUAN, CUAN!'],
  tanahabang: ['GROSIR, GROSIR!', 'KAIN MURAH, BANG!'],
  sudirman: ['CAR FREE DAY, BANG!', 'AWAS ORANG KANTORAN!'],
  monas: ['MONAS DI DEPAN!', 'DIKIT LAGI FINIS!'],
  bajaj: ['MINGGIR, MINGGIR!'], angkot: ['NGETEM DULU AH'], bis: ['TRANSJAKARTA LEWAT!'], zigzag: ['PERMISI, PERMISI!'],
  selfie: ['CEKREK! VIRAL NIH'], elbow: ['PERMISI, MAS!'], crowd: ['NYEBRANG, NYEBRANG!'], lion: ['BARONGSAI LEWAT!'],
  lap: ['MUTER LAGI? GILA!'], finish: ['MANTAP, FINIS!'],
};

const MAX_W = 96;                 // bubble text width (internal px): two lines of ~16 characters on the narrowest phone
const HUD_BOTTOM = 46, BTN_TOP = 66;
const PRIORITY = new Set(['hit', 'near', 'pace', 'district', 'cue', 'finish']);

function wrap(text) {
  if (measureText(text) <= MAX_W) return [text];
  const w = text.split(' ');
  let best = [text], bm = Infinity;
  for (let i = 1; i < w.length; i++) {
    const a = w.slice(0, i).join(' '), b = w.slice(i).join(' '), m = Math.max(measureText(a), measureText(b));
    if (m < bm) { bm = m; best = [a, b]; }
  }
  return best;
}

export class Chatter {
  constructor(view) {
    this.view = view; this.game = view.game;
    this.list = []; this.pop = null;
    this.rnd = mulberry32(2026);
    this.bags = {};
    this.ambientT = 4; this.cool = {}; this.district = null;
    const run = this.game.run, on = (ev, fn) => run.on(ev, (d) => { if (this.live()) fn(d || {}); });
    on('nearMiss', () => { this.pop = { t: 0 }; if (this.ready('near', 3.5) && this.rnd() < 0.55) this.say('near', this.spectator() || this.racer(), 'near'); });
    on('paceUp', (d) => { if (d.tier >= 2) this.say('pace' + Math.min(4, d.tier), this.spectator() || this.racer(), 'pace'); });   // tier 2 = x2, 3 = x3, 4 = x4
    on('hit', () => this.say('hit', this.racer() || this.spectator(), 'hit'));
    on('exhausted', () => { if (this.ready('tired', 6)) this.say('tired', this.crew() || this.spectator() || this.racer(), 'tired'); });
    on('sprintStart', () => { if (this.ready('sprint', 12) && this.rnd() < 0.5) this.say('sprint', this.racer(), 'sprint'); });
    on('pickup', (d) => { if (d.kind === 'gorengan') this.say('gorengan', this.vendor() || this.spectator(), 'gorengan'); });
    on('sectionStart', (d) => {
      if (!d.district || d.district === this.district) return;
      this.district = d.district;
      if (LINES[d.district]) this.say(d.district, this.spectator(), 'district');
    });
    on('bajajBlink', (d) => { if (LINES[d.type]) this.say(d.type, this.hazard(d.type, d.z), 'cue'); });
    on('selfie', (d) => this.say('selfie', this.hazard('selfie', d.z), 'cue'));
    on('elbow', (d) => { if (d.phase === 'cue') this.say('elbow', this.hazard('elbow', d.z), 'cue'); });
    on('crowd', (d) => { if (d.phase === 'cue') this.say('crowd', this.spectator(), 'cue'); });
    on('lion', (d) => { if (d.phase === 'cue') this.say('lion', this.spectator(), 'cue'); });
    on('finish', () => this.say('finish', this.spectator(), 'finish'));
    on('lap', () => this.say('lap', this.spectator(), 'finish'));
    const clear = () => { this.list.length = 0; this.pop = null; this.ambientT = 4; };
    run.on('restart', () => { clear(); this.district = null; this.cool = {}; });
    run.on('wrap', clear);
  }

  live() { return this.game.gm && this.game.gm.state === 'playing' && !this.game.run.ended; }
  ready(cat, secs) { const now = this.game.world.time; if ((this.cool[cat] ?? -99) > now - secs) return false; this.cool[cat] = now; return true; }

  line(cat) {
    let bag = this.bags[cat];
    if (!bag || !bag.length) {
      bag = this.bags[cat] = LINES[cat].slice();
      for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
    }
    return bag.pop();
  }

  say(cat, speaker, kind = 'ambient') {
    if (!speaker || !LINES[cat]) return;
    if (this.list.some((b) => b.key === speaker.key)) return;           // one bubble per speaker
    const prio = PRIORITY.has(kind);
    if (this.list.length >= 2) {
      const i = this.list.findIndex((b) => !b.prio);
      if (!prio || i < 0) return;
      this.list.splice(i, 1);
    }
    const text = this.line(cat);
    this.list.push({ lines: wrap(text), pos: speaker.pos, key: speaker.key, t: 0, dur: Math.min(2.8, 1.5 + text.length * 0.05), prio });
    this.ambientT = 5 + this.rnd() * 4;
  }

  // ---- speakers: { key, pos() -> {x, z, y} | null }. Only ones whose head is on screen, a little ahead of the runner. ------------
  visible(x, z, y) {
    const v = this.view, sx = v.sx(x, z), sy = v.sy(x, z, y);
    return sx > 12 && sx < CFG.W - 12 && sy > HUD_BOTTOM + 18 && sy < CFG.H - BTN_TOP;
  }
  pick(cands) { return cands.length ? cands[Math.floor(this.rnd() * cands.length)] : null; }
  spectator() {
    const d = this.game.player.dist, A = this.view.scene.actors, c = [];
    for (const s of A.crowd) if (s.z - d > 3 && s.z - d < 16 && this.visible(s.x, s.z, 1.8)) c.push({ key: s, pos: () => ({ x: s.x, z: s.z, y: 1.8 }) });
    return this.pick(c);
  }
  racer() {
    const v = this.view, d = this.game.player.dist, c = [];
    for (const f of v.field.a) {
      const z = v.cam.z + f.rel;
      if (z - d < -1 || z - d > 9 || !this.visible(f.x, z, 1.9)) continue;
      let last = f.rel;
      c.push({ key: f, pos: () => { const jump = Math.abs(f.rel - last) > 5; last = f.rel; return jump ? null : { x: f.x, z: v.cam.z + f.rel, y: 1.9 }; } });
    }
    return this.pick(c);
  }
  vendor() {
    const d = this.game.player.dist, c = [];
    for (const w of this.view.scene.warungs) { const x = w.x1 - 0.4, z = w.z0 - 0.9; if (z - d > -2 && z - d < 25 && this.visible(x, z, 1.8)) c.push({ key: w, pos: () => ({ x, z, y: 1.8 }) }); }
    return this.pick(c);
  }
  crew() {
    const d = this.game.player.dist, c = [];
    for (const w of this.view.scene.waters) for (const m of w.crew) { const z = w.z + m.dz; if (z - d > -2 && z - d < 20 && this.visible(m.x, z, 1.8)) c.push({ key: m, pos: () => ({ x: m.x, z, y: 1.8 }) }); }
    return this.pick(c);
  }
  hazard(type, z) {
    let best = null;
    for (const h of this.game.world.hazards) if (h.type === type && !h.done && (!best || Math.abs(h.z - z) < Math.abs(best.z - z))) best = h;
    if (!best) return null;
    const h = best, item = h.item, y = type === 'bis' ? 3.0 : 2.1;
    return { key: h, pos: () => (h.item === item && !h.done ? { x: h.x, z: h.z, y } : null) };
  }

  // ---- per frame -----------------------------------------------------------------------------------------------------------------
  draw(ctx, dt, rs) {
    const g = this.game, st = g.gm && g.gm.state;
    if (st !== 'playing' && st !== 'paused') { this.list.length = 0; this.pop = null; return; }
    const v = this.view;
    if (st === 'playing' && dt > 0 && !g.run.ended) {
      this.ambientT -= dt;
      if (this.ambientT <= 0 && !this.list.length) {
        if (this.rnd() < 0.65) this.say('cheer', this.spectator()); else this.say('racer', this.racer());
        if (!this.list.length) this.ambientT = 1.5;
      }
    }
    const placed = [];
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i];
      b.t += dt;
      const p = b.pos();
      if (!p || b.t > b.dur) { this.list.splice(i, 1); continue; }
      const hx = Math.round(v.sx(p.x, p.z)), hy = Math.round(v.sy(p.x, p.z, p.y));
      if (hx < -20 || hx > CFG.W + 20 || hy < 0 || hy > CFG.H) { this.list.splice(i, 1); continue; }
      const tw = Math.max(...b.lines.map((l) => measureText(l)));
      const w = tw + 8, h = b.lines.length * 9 + 4;
      let x = Math.max(3, Math.min(CFG.W - w - 3, hx - (w >> 1)));
      let y = Math.max(HUD_BOTTOM, Math.min(CFG.H - BTN_TOP - h - 4, hy - h - 4));
      for (const r of placed) if (x < r.x + r.w && x + w > r.x && y < r.y + r.h + 2 && y + h + 2 > r.y) y = Math.max(HUD_BOTTOM, r.y - h - 3);
      placed.push({ x, y, w, h });
      const a = b.t < 0.1 ? 0.6 : b.t > b.dur - 0.3 ? Math.max(0, (b.dur - b.t) / 0.3) : 1;
      if (b.t < 0.1) y += 2;
      ctx.globalAlpha = a;
      ctx.fillStyle = PI.ink; ctx.fillRect(x - 1, y, w + 2, h); ctx.fillRect(x, y - 1, w, h + 2);
      ctx.fillStyle = PI.white; ctx.fillRect(x, y, w, h);
      // the tail points at the speaker's head (kept inside the bubble's span)
      const tx = Math.max(x + 3, Math.min(x + w - 4, hx));
      if (hy > y + h) { ctx.fillStyle = PI.ink; ctx.fillRect(tx - 1, y + h, 3, 2); ctx.fillRect(tx, y + h + 2, 1, 1); ctx.fillStyle = PI.white; ctx.fillRect(tx, y + h, 1, 1); }
      b.lines.forEach((l, k) => drawText(ctx, l, x + 4, y + 3 + k * 9, { color: PI.ink }));
      ctx.globalAlpha = 1;
    }
    // "NYARIS!" over the runner: pops, rises a little, fades
    if (this.pop) {
      const P0 = this.pop; P0.t += dt;
      if (P0.t > 0.8) this.pop = null;
      else {
        const k = P0.t / 0.8, x = Math.round(v.sx(rs.laneX, rs.dist)), y = Math.round(v.sy(rs.laneX, rs.dist, rs.h + 2.3) - k * 10);
        ctx.globalAlpha = k > 0.6 ? (1 - k) / 0.4 : 1;
        drawText(ctx, 'NYARIS!', x, Math.max(HUD_BOTTOM, y - 14), { align: 'center', color: PI.yellow, outline: true, scale: P0.t < 0.08 ? 1 : 2 });
        ctx.globalAlpha = 1;
      }
    }
  }
}
