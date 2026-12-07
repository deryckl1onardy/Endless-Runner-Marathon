// All-synthesised WebAudio: SFX, a city ambience bed and a light pentatonic chiptune loop.
// Unlocked by the first user gesture (browsers keep the context suspended until then). Everything
// subscribes to RunState events; nothing else in the game calls into here except update() and setState().
import { settings } from '../game/settings.js';

const MASTER = 0.7;
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);       // MIDI note -> Hz
const rnd = (a, b) => a + Math.random() * (b - a);

export class AudioEngine {
  constructor(run) {
    this.run = run;
    this.ctx = null;
    this.state = 'menu';
    this.nextStep = 0; this.step = 0;
    this.stepT = 0; this.lastPant = 0; this.nextBike = 0; this.nextBell = 0; this.nextChat = 0; this.district = null;
    this.targetMusic = 0; this.targetAmb = 0;
    this.bind();
  }

  // ---- setup -----------------------------------------------------------------------------
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { this.ctx = new AC(); } catch (e) { return; }
      this.build();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  build() {
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = settings.sound ? MASTER : 0; this.master.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.gain.value = 0.9; this.sfx.connect(this.master);
    this.music = c.createGain(); this.music.gain.value = 0; this.music.connect(this.master);
    this.amb = c.createGain(); this.amb.gain.value = 0; this.amb.connect(this.master);
    // one second of white noise, reused by every noise voice
    const len = c.sampleRate;
    this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // brown-ish noise bed for the city
    const bl = c.sampleRate * 4;
    const bb = c.createBuffer(1, bl, c.sampleRate), bd = bb.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bl; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; bd[i] = last * 3.2; }
    const src = c.createBufferSource(); src.buffer = bb; src.loop = true;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.13; lg.gain.value = 160;
    lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
    const bg = c.createGain(); bg.gain.value = 0.55;
    src.connect(lp); lp.connect(bg); bg.connect(this.amb); src.start();
    // Sudirman: the city's low hum (two detuned saws under a lowpass, a slow wobble); Monas: a crowd roar (band-passed noise) that swells with the run-in
    this.humG = c.createGain(); this.humG.gain.value = 0; this.humG.connect(this.amb);
    { const hl = c.createBiquadFilter(); hl.type = 'lowpass'; hl.frequency.value = 240; hl.connect(this.humG);
      for (const f of [54, 55.4, 109]) { const o = c.createOscillator(); o.type = f > 100 ? 'triangle' : 'sawtooth'; o.frequency.value = f; const g = c.createGain(); g.gain.value = f > 100 ? 0.25 : 0.5; o.connect(g); g.connect(hl); o.start(); }
      const wob = c.createOscillator(), wg = c.createGain(); wob.frequency.value = 0.21; wg.gain.value = 40; wob.connect(wg); wg.connect(hl.frequency); wob.start(); }
    this.roarG = c.createGain(); this.roarG.gain.value = 0; this.roarG.connect(this.amb);
    { const rs = c.createBufferSource(); rs.buffer = this.noiseBuf; rs.loop = true; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 780; bp.Q.value = 0.55;
      const sw = c.createOscillator(), sg = c.createGain(); sw.frequency.value = 0.37; sg.gain.value = 0.25; const ag = c.createGain(); ag.gain.value = 0.75; sw.connect(sg); sg.connect(ag.gain);
      rs.connect(bp); bp.connect(ag); ag.connect(this.roarG); rs.start(); sw.start(); }
    this.nextBike = c.currentTime + 3; this.nextBell = c.currentTime + 6;
    this.nextStep = c.currentTime + 0.1;
  }

  now() { return this.ctx.currentTime; }

  // ---- voices -----------------------------------------------------------------------------
  // tone: oscillator with an exponential pitch glide and an attack/decay envelope
  tone({ type = 'square', f0, f1 = f0, t = 0, dur = 0.1, gain = 0.15, attack = 0.004, bus = this.sfx, detune = 0 }) {
    const c = this.ctx, t0 = this.now() + t;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.detune.value = detune;
    o.frequency.setValueAtTime(Math.max(20, f0), t0);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(bus);
    o.start(t0); o.stop(t0 + dur + 0.03);
    return o;
  }

  // noise through a filter with an optional cutoff sweep
  noise({ f0 = 1000, f1 = f0, q = 1, type = 'bandpass', t = 0, dur = 0.1, gain = 0.15, attack = 0.004, bus = this.sfx }) {
    const c = this.ctx, t0 = this.now() + t;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t0);
    if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(bus);
    s.start(t0); s.stop(t0 + dur + 0.03);
  }

  // ---- effects ----------------------------------------------------------------------------
  step_(soft) {
    const k = soft ? 0.5 : 1;
    this.noise({ f0: soft ? 500 : 1100, q: 0.9, dur: 0.05, gain: 0.07 * k });
    this.tone({ type: 'sine', f0: soft ? 210 : 150, f1: soft ? 150 : 70, dur: 0.06, gain: 0.1 * k });
  }
  jump() { this.tone({ type: 'square', f0: 260, f1: 620, dur: 0.14, gain: 0.07 }); this.noise({ f0: 1400, f1: 3000, q: 0.7, dur: 0.1, gain: 0.04 }); }
  slide() { this.noise({ f0: 2200, f1: 450, q: 1.1, dur: 0.38, gain: 0.12, attack: 0.03 }); }
  land(hard) { this.tone({ type: 'sine', f0: hard ? 150 : 120, f1: 45, dur: 0.12, gain: hard ? 0.28 : 0.18 }); this.noise({ type: 'lowpass', f0: 900, dur: 0.08, gain: hard ? 0.14 : 0.07 }); }
  coin() { this.tone({ f0: 988, dur: 0.07, gain: 0.09 }); this.tone({ f0: 1319, t: 0.065, dur: 0.16, gain: 0.09 }); }
  esteh() { [0, 0.07, 0.15].forEach((t, i) => this.tone({ type: 'sine', f0: 360 - i * 30, f1: 170, t, dur: 0.09, gain: 0.16 })); this.noise({ type: 'lowpass', f0: 600, dur: 0.25, gain: 0.05 }); this.coin(); }
  gorengan() {
    this.noise({ type: 'highpass', f0: 3500, q: 0.5, dur: 0.55, gain: 0.1, attack: 0.02 });
    for (let i = 0; i < 9; i++) this.noise({ type: 'highpass', f0: 5000, dur: 0.02, t: 0.03 + i * 0.055 + rnd(0, 0.03), gain: rnd(0.05, 0.12), attack: 0.001 });
    this.tone({ f0: 659, dur: 0.07, gain: 0.07 }); this.tone({ f0: 988, t: 0.07, dur: 0.14, gain: 0.07 });
  }
  // pace tier up: a rising arpeggio that climbs with the tier; pace lost: a short falling slide
  paceUp(tier) { const base = 523 * Math.pow(2, (tier - 1) / 6); [0, 0.06, 0.12].forEach((t, i) => this.tone({ f0: base * [1, 1.26, 1.5][i], t, dur: 0.09, gain: 0.07 })); }
  paceLost() { this.tone({ type: 'triangle', f0: 660, f1: 220, dur: 0.3, gain: 0.08 }); }
  hit() {
    this.tone({ type: 'sine', f0: 130, f1: 38, dur: 0.28, gain: 0.4 });
    this.noise({ f0: 1000, f1: 400, q: 0.8, dur: 0.18, gain: 0.3, attack: 0.002 });
    this.tone({ type: 'sawtooth', f0: 190, f1: 70, dur: 0.12, gain: 0.1 });
  }
  stumble() { this.tone({ type: 'sawtooth', f0: 210, f1: 110, dur: 0.2, gain: 0.09 }); this.noise({ f0: 700, q: 1, dur: 0.07, gain: 0.08 }); }
  puddle() { this.noise({ f0: 1200, f1: 3400, q: 0.8, dur: 0.3, gain: 0.16, attack: 0.01 }); [0.08, 0.15, 0.24].forEach((t) => this.tone({ type: 'sine', f0: rnd(500, 800), f1: rnd(900, 1300), t, dur: 0.07, gain: 0.05 })); }
  coo(t = 0) { this.tone({ type: 'triangle', f0: 430, f1: 330, t, dur: 0.12, gain: 0.1 }); this.tone({ type: 'triangle', f0: 400, f1: 300, t: t + 0.15, dur: 0.2, gain: 0.1 }); }
  flutter() { for (let i = 0; i < 12; i++) this.noise({ f0: 2600, q: 1.2, t: i * 0.045 + rnd(0, 0.015), dur: 0.035, gain: 0.07 * (1 - i / 16) }); }
  horn() { [[523, 0], [415, 0.17]].forEach(([f, t]) => { this.tone({ type: 'square', f0: f, t, dur: 0.15, gain: 0.07 }); this.tone({ type: 'sawtooth', f0: f * 2.01, t, dur: 0.15, gain: 0.025 }); }); }
  bell() { [[1, 0.16], [2.76, 0.07], [5.4, 0.035]].forEach(([m, g]) => this.tone({ type: 'sine', f0: 1175 * m, dur: 1.1 / m ** 0.3, gain: g, attack: 0.002 })); }
  // MRT train overhead: a low rumble that swells and fades over about 6 s, panned across, with the rail clatter of the bogies on top
  mrt(dir = 1) {
    if (!this.ctx || !this.master || this.ctx.state !== 'running') return;
    const c = this.ctx, t0 = this.now(), d = 6.5;
    const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(110, t0); lp.frequency.linearRampToValueAtTime(260, t0 + d * 0.5); lp.frequency.linearRampToValueAtTime(100, t0 + d);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.5, t0 + d * 0.45); g.gain.linearRampToValueAtTime(0.0001, t0 + d);
    src.connect(lp); lp.connect(g);
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.setValueAtTime(-0.7 * dir, t0); p.pan.linearRampToValueAtTime(0.7 * dir, t0 + d); g.connect(p); p.connect(this.sfx); } else g.connect(this.sfx);
    src.start(t0); src.stop(t0 + d + 0.1);
    for (let i = 0; i < 26; i++) { const k = i / 26, amp = Math.sin(k * Math.PI); this.noise({ f0: 1900, q: 2, t: 0.4 + i * 0.24, dur: 0.04, gain: 0.05 * amp, attack: 0.001, bus: this.sfx }); this.noise({ f0: 1300, q: 2, t: 0.52 + i * 0.24, dur: 0.035, gain: 0.04 * amp, attack: 0.001, bus: this.sfx }); }
  }
  // a BRT bus pulling out: the pneumatic hiss of the air brakes, then a low horn
  airBrake() { this.noise({ type: 'highpass', f0: 3400, q: 0.6, dur: 0.7, gain: 0.12, attack: 0.02 }); this.noise({ f0: 2200, f1: 1200, q: 0.8, t: 0.05, dur: 0.5, gain: 0.07, attack: 0.03 }); this.tone({ type: 'sawtooth', f0: 98, f1: 92, t: 0.5, dur: 0.35, gain: 0.07 }); }
  // the finish: a triumphant chiptune fanfare (a rising arpeggio, a held major chord with vibrato, a cymbal) over a crowd roar
  fanfare() {
    const c = this.ctx; if (!c) return;
    [[67, 0], [72, 0.1], [76, 0.2], [79, 0.3], [84, 0.42]].forEach(([n, t]) => this.tone({ type: 'square', f0: hz(n), t, dur: 0.13, gain: 0.09 }));
    [[84, 0.6, 1.4], [79, 0.6, 1.4], [76, 0.6, 1.4], [72, 0.6, 1.4], [60, 0.6, 1.4]].forEach(([n, t, d]) => { this.tone({ type: 'square', f0: hz(n), t, dur: d, gain: 0.06, detune: 6 }); this.tone({ type: 'triangle', f0: hz(n - 12), t, dur: d, gain: 0.07 }); });
    [[79, 2.0], [84, 2.18], [88, 2.36]].forEach(([n, t]) => this.tone({ type: 'square', f0: hz(n), t, dur: 0.2, gain: 0.08 }));
    [[91, 2.6, 1.8], [88, 2.6, 1.8], [84, 2.6, 1.8], [72, 2.6, 1.8]].forEach(([n, t, d]) => this.tone({ type: 'square', f0: hz(n), t, dur: d, gain: 0.06 }));
    this.cymbal(); this.noise({ type: 'highpass', f0: 5200, q: 0.5, t: 0.6, dur: 1.2, gain: 0.08, attack: 0.002 });
    this.noise({ f0: 800, f1: 1100, q: 0.5, dur: 3.2, gain: 0.16, attack: 0.5, bus: this.sfx });
  }
  pant() { for (let i = 0; i < 3; i++) this.noise({ f0: 1500, f1: 700, q: 0.7, t: i * 0.3, dur: 0.22, gain: 0.1, attack: 0.07 }); }
  whoosh() { this.noise({ f0: 500, f1: 2400, q: 0.8, dur: 0.25, gain: 0.07, attack: 0.05 }); }
  multEnd() { this.tone({ f0: 660, f1: 330, dur: 0.18, gain: 0.07 }); }

  // distant scooter: a saw drone gliding past with a Doppler-ish pitch bend, panned across
  scooter() {
    const c = this.ctx, t0 = this.now(), d = rnd(2.6, 3.6);
    const o = c.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(rnd(75, 95), t0); o.frequency.linearRampToValueAtTime(rnd(120, 150), t0 + d * 0.5); o.frequency.linearRampToValueAtTime(rnd(60, 75), t0 + d);
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.05, t0 + d * 0.5); g.gain.linearRampToValueAtTime(0.0001, t0 + d);
    const nodes = [o, f, g];
    o.connect(f); f.connect(g);
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.setValueAtTime(-0.8, t0); p.pan.linearRampToValueAtTime(0.8, t0 + d); g.connect(p); p.connect(this.amb); } else g.connect(this.amb);
    o.start(t0); o.stop(t0 + d + 0.05); void nodes;
  }
  // Glodok: wind chimes on the lantern lines (a few soft high partials, random pentatonic picks) and market chatter (formant-ish noise syllables)
  lanternChime() { const base = [880, 1047, 1319, 1568][Math.floor(Math.random() * 4)]; [0, 0.13, 0.31].forEach((t, i) => this.tone({ type: 'sine', f0: base * [1, 1.5, 1.25][i], t, dur: 1.3, gain: 0.02, bus: this.amb, attack: 0.003 })); }
  chatter() { const n = 3 + Math.floor(Math.random() * 4), f = rnd(380, 620); for (let i = 0; i < n; i++) this.noise({ f0: f * rnd(0.8, 1.9), q: 4, t: i * rnd(0.09, 0.15), dur: rnd(0.05, 0.1), gain: 0.03, attack: 0.012, bus: this.amb }); }
  // lion dance: a tall drum (low thump with a skin slap) and a crash on the downbeat
  drum(strong) { this.tone({ type: 'sine', f0: 190, f1: 70, dur: 0.2, gain: strong ? 0.4 : 0.3 }); this.noise({ f0: 1800, q: 0.6, dur: 0.05, gain: 0.14, attack: 0.001 }); }
  cymbal() { this.noise({ type: 'highpass', f0: 5200, q: 0.5, dur: 0.4, gain: 0.07, attack: 0.002 }); }
  // Tanah Abang: the market murmur (a crowd of low formant-ish syllables, many at once), a vendor's rising call, the parking attendant's whistle,
  // and the angkot's two-tone horn (lower and brassier than the bajaj's)
  haggle() {
    const n = 7 + Math.floor(Math.random() * 7);
    for (let i = 0; i < n; i++) this.noise({ f0: rnd(260, 780), q: 3.5, t: i * rnd(0.05, 0.11) + rnd(0, 0.05), dur: rnd(0.04, 0.11), gain: rnd(0.018, 0.04), attack: 0.01, bus: this.amb });
    if (Math.random() < 0.45) { const f = rnd(420, 560), t = rnd(0.1, 0.5); this.tone({ type: 'triangle', f0: f, f1: f * 1.35, t, dur: 0.22, gain: 0.03, bus: this.amb, attack: 0.02 }); this.tone({ type: 'triangle', f0: f * 1.35, f1: f * 1.2, t: t + 0.22, dur: 0.18, gain: 0.025, bus: this.amb, attack: 0.01 }); }
  }
  // other runners: soft footfalls (a few overlapping ticks, quieter with distance), a "permisi!" (three falling syllables) for the elbow,
  // a shutter click for the selfie runner, a thin "hei!" for the weaver, a breath of panting from the pack
  runnerSteps(n) { const k = Math.min(1, n / 6); for (let i = 0; i < Math.min(3, 1 + (n >> 1)); i++) this.noise({ f0: rnd(500, 900), q: 1.2, t: i * rnd(0.03, 0.09), dur: 0.035, gain: 0.02 + 0.03 * k, attack: 0.002, bus: this.amb }); }
  permisi() { [[330, 0, 0.1], [440, 0.12, 0.1], [380, 0.26, 0.2]].forEach(([f, t, d]) => { this.tone({ type: 'triangle', f0: f, f1: f * 0.88, t, dur: d, gain: 0.07, attack: 0.01 }); this.noise({ f0: f * 2.2, q: 4, t, dur: d * 0.8, gain: 0.03, attack: 0.01 }); }); }
  shutter() { this.noise({ type: 'highpass', f0: 3000, q: 0.8, dur: 0.03, gain: 0.1, attack: 0.001 }); this.noise({ type: 'highpass', f0: 2200, q: 0.8, t: 0.06, dur: 0.04, gain: 0.08, attack: 0.001 }); }
  hei() { this.tone({ type: 'triangle', f0: 520, f1: 700, dur: 0.14, gain: 0.06, attack: 0.01 }); }
  whistle() { [0, 0.16].forEach((t) => this.tone({ type: 'sine', f0: 2350, f1: 2500, t, dur: 0.12, gain: 0.06, attack: 0.008 })); }
  angkotHorn() { [[330, 0], [262, 0.2]].forEach(([f, t]) => { this.tone({ type: 'sawtooth', f0: f, t, dur: 0.2, gain: 0.07 }); this.tone({ type: 'square', f0: f * 1.5, t, dur: 0.2, gain: 0.025 }); }); }
  vendorBell() { [0, 0.2].forEach((t) => this.tone({ type: 'sine', f0: 2093, t, dur: 0.5, gain: 0.025, bus: this.amb })); }

  // ---- music: slendro-ish pentatonic, 4 bars, 16 steps each --------------------------------
  // steps are 16ths at 126 bpm; -1 = rest. Melody in pentatonic degrees above the bar root.
  scheduleMusic() {
    const c = this.ctx, SP = 60 / 126 / 4;
    const gl = this.district === 'glodok', tb = this.district === 'tanahabang', mn = this.district === 'monas', sd = this.district === 'sudirman';
    const ROOTS = mn ? [48, 53, 55, 48] : sd ? [46, 41, 43, 46] : tb ? [45, 46, 45, 40] : gl ? [50, 47, 45, 41] : [48, 45, 43, 52];   // Kota Tua: C3 A2 G2 E3; Glodok: D3 B2 A2 F2 (a darker, lacquered turn)
    const MEL = [
      [0, -1, 2, -1, 4, -1, 2, 4, -1, 5, -1, 4, 2, -1, 0, -1],
      [4, -1, 5, -1, 7, -1, 5, 4, -1, 2, -1, 4, -1, 2, 0, -1],
      [2, -1, 4, -1, 5, 4, 2, -1, 0, -1, 2, -1, 4, -1, -1, -1],
      [7, -1, 5, -1, 4, -1, 2, 4, -1, 5, 4, 2, 0, -1, -1, -1],
    ];
    const SCALE = tb ? [0, 1, 4, 5, 7, 8, 10, 12] : [0, 2, 4, 7, 9, 12, 14, 16];             // C major pentatonic, octave and a bit; Tanah Abang: a hijaz-ish scale (flat 2nd, major 3rd)
    const horizon = this.now() + 0.35;
    if (this.nextStep < this.now() - 0.2) this.nextStep = this.now() + 0.05;
    while (this.nextStep < horizon) {
      const bar = Math.floor(this.step / 16) % 4, i = this.step % 16, t = this.nextStep - this.now();
      const m = MEL[bar][i];
      if (mn) {
        // the finale: a marching snare and kick under a bright square-wave tune (C, F, G, C), a brass stab on every bar's first beat
        if (m >= 0) this.tone({ type: 'square', f0: hz(72 + SCALE[m]), t, dur: SP * 1.8, gain: 0.06, bus: this.music, attack: 0.006 });
        if (i % 4 === 0) this.tone({ type: 'triangle', f0: hz(ROOTS[bar]), t, dur: SP * 3, gain: 0.17, bus: this.music, attack: 0.005 });
        if (i === 0 || i === 6 || i === 8 || i === 14) this.tone({ type: 'sine', f0: 150, f1: 52, t, dur: 0.16, gain: 0.26, bus: this.music });
        if (i % 2 === 0 && i !== 0) this.noise({ f0: 2100, q: 0.9, t, dur: 0.05, gain: 0.09, bus: this.music, attack: 0.001 });
        if (i === 15 || i === 7) this.noise({ f0: 2600, q: 0.9, t, dur: 0.03, gain: 0.07, bus: this.music, attack: 0.001 });
        if (i === 0) { this.tone({ type: 'sawtooth', f0: hz(ROOTS[bar] + 24), t, dur: SP * 3, gain: 0.03, bus: this.music, attack: 0.01 }); this.tone({ type: 'sawtooth', f0: hz(ROOTS[bar] + 28), t, dur: SP * 3, gain: 0.025, bus: this.music, attack: 0.01 }); }
      } else if (tb) {
        // dangdut feel: a breathy flute line over a bouncing bass and the kendang pattern (dung . . tak . dung | tak . dung . tak . tak tak)
        if (m >= 0) { this.tone({ type: 'triangle', f0: hz(69 + SCALE[m]), t, dur: SP * 2.2, gain: 0.075, bus: this.music, attack: 0.03 }); this.tone({ type: 'sine', f0: hz(81 + SCALE[m]), t, dur: SP * 1.4, gain: 0.014, bus: this.music, attack: 0.02 }); }
        if (i % 4 === 0 || i === 6 || i === 14) this.tone({ type: 'triangle', f0: hz(ROOTS[bar] + (i === 6 || i === 14 ? 7 : 0)), t, dur: SP * 2.2, gain: 0.15, bus: this.music, attack: 0.004 });
        if (i === 0 || i === 6 || i === 10) this.tone({ type: 'sine', f0: 170, f1: 70, t, dur: 0.13, gain: 0.24, bus: this.music });
        if (i === 4 || i === 8 || i === 12 || i === 14 || i === 15) this.noise({ f0: 2300, q: 1.1, t, dur: 0.045, gain: 0.07, bus: this.music, attack: 0.001 });
        if (i % 2 === 1) this.noise({ type: 'highpass', f0: 7000, t, dur: 0.015, gain: 0.02, bus: this.music });
      } else {
      if (m >= 0) this.tone({ type: 'square', f0: hz((gl ? 74 : 72) + SCALE[m]), t, dur: SP * 1.6, gain: 0.05, bus: this.music, attack: 0.006 });
      if (i % 4 === 0) this.tone({ type: 'triangle', f0: hz(ROOTS[bar]), t, dur: SP * 3.2, gain: 0.16, bus: this.music, attack: 0.005 });
      if (i === 0 || i === 8) this.tone({ type: 'sine', f0: 120, f1: 45, t, dur: 0.14, gain: 0.2, bus: this.music });
      if (i === 4 || i === 12) this.noise({ f0: 1700, q: 0.8, t, dur: 0.07, gain: 0.07, bus: this.music });
      if (i % 2 === 1) this.noise({ type: 'highpass', f0: 6000, t, dur: 0.02, gain: 0.025, bus: this.music });
      }
      if (bar === 3 && i === 14) this.tone({ type: 'square', f0: hz(79), t, dur: SP, gain: 0.04, bus: this.music });
      this.nextStep += SP; this.step++;
    }
  }

  // ---- wiring -----------------------------------------------------------------------------
  bind() {
    const on = (ev, fn) => this.run.on(ev, (d) => { if (this.ctx && this.master && this.ctx.state === 'running') fn(d || {}); });
    on('jump', () => this.jump());
    on('slide', () => this.slide());
    on('land', (d) => this.land(d.hard));
    on('laneChange', () => {});
    on('pickup', (d) => { if (d.kind === 'coin') this.coin(); else if (d.kind === 'esteh') this.esteh(); else this.gorengan(); });
    on('hit', () => this.hit());
    on('stumble', () => this.stumble());
    on('puddle', () => this.puddle());
    on('pigeons', (d) => { if (d.phase === 'cue') this.coo(); else { this.flutter(); this.coo(0.1); } });
    on('bajajBlink', (d) => (d.type === 'bis' ? this.airBrake() : d.type === 'angkot' ? this.angkotHorn() : d.type === 'zigzag' ? this.hei() : this.horn()));
    on('lap', () => this.fanfare());
    on('elbow', (d) => { if (d.phase === 'cue') this.permisi(); });
    on('selfie', () => this.shutter());
    on('bump', () => this.stumble());
    on('crowd', (d) => { if (d.phase === 'cue') { this.whistle(); this.haggle(); } });
    on('sectionStart', () => this.bell());
    on('finish', () => this.fanfare());
    on('lion', (d) => { if (d.phase === 'cue') { this.drum(true); this.cymbal(); } else this.drum(d.n % 4 === 0); });
    on('sprintStart', () => this.whoosh());
    on('exhausted', () => this.pant());
    on('multiplierEnd', () => this.multEnd());
    on('paceUp', (d) => this.paceUp(d.tier));
    on('paceLost', () => this.paceLost());
  }

  setState(s) { this.state = s; }

  // Called every frame with the game: footsteps, music scheduling, ambience, low-stamina pant, mute.
  update(dt, game) {
    if (!this.ctx || !this.master) return;
    const c = this.ctx, t = c.currentTime;
    this.master.gain.setTargetAtTime(settings.sound ? MASTER : 0, t, 0.05);
    const st = this.state;
    const playing = st === 'playing' && !game.paused;
    const sec = game.level && game.level.sectionAt && game.level.sectionAt(game.player.dist);
    this.district = sec ? sec.districtId : null;
    this.targetMusic = playing ? 0.8 : st === 'paused' ? 0.18 : 0;
    this.targetAmb = st === 'results' ? 0.12 : st === 'paused' ? 0.35 : 0.9;
    this.music.gain.setTargetAtTime(this.targetMusic, t, 0.15);
    this.amb.gain.setTargetAtTime(this.targetAmb, t, 0.25);
    if (this.humG) {
      this.humG.gain.setTargetAtTime(this.district === 'sudirman' ? 0.11 : 0, t, 0.8);
      const L = game.level, mz = L && L.districts && L.districts[L.districts.length - 1] ? L.districts[L.districts.length - 1].z0 : 0, fz = L ? L.finishZ : 0;
      const k = this.district === 'monas' && fz > mz ? Math.min(1, Math.max(0, (game.player.dist - mz) / (fz - mz))) : 0;
      this.roarG.gain.setTargetAtTime(this.district === 'monas' ? 0.04 + 0.34 * k * k : 0, t, 0.6);
    }
    if (c.state !== 'running') return;

    if (st === 'playing' || st === 'paused') { if (this.targetMusic > 0.02) this.scheduleMusic(); else this.nextStep = this.now() + 0.1; }
    else this.nextStep = this.now() + 0.1;

    if (t > this.nextBike) { this.scooter(); this.nextBike = t + rnd(9, 18); }
    if (t > this.nextBell) {
      if (this.district === 'glodok') { this.lanternChime(); this.nextBell = t + rnd(4, 9); } else { this.vendorBell(); this.nextBell = t + rnd(11, 22); }
    }
    if (this.district === 'glodok' && t > this.nextChat) { this.chatter(); this.nextChat = t + rnd(2.5, 6); }
    if (this.district === 'tanahabang' && t > this.nextChat) { this.haggle(); this.nextChat = t + rnd(1.4, 3.4); }

    if (playing) {
      const nr = game.view ? game.view.nearRunners : 0;
      if (nr > 0 && t > (this.nextRStep || 0)) { this.runnerSteps(nr); this.nextRStep = t + 0.27; }
      if (nr >= 3 && t > (this.nextRPant || 0)) { this.noise({ f0: 1300, f1: 800, q: 0.7, dur: 0.25, gain: 0.03, attack: 0.08, bus: this.amb }); this.nextRPant = t + rnd(3.5, 6.5); }
    }
    if (playing) {
      const p = game.player;
      const grounded = !p.airborne && (p.state === 'RUN' || p.state === 'LANE_CHANGE' || p.state === 'LAND' || p.state === 'EXHAUSTED');
      if (grounded && p.speed > 1) {
        this.stepT -= dt;
        if (this.stepT <= 0) { this.step_(p.floor > 0.5); this.stepT = 1 / (0.4 * Math.max(4, p.speed)); }
      }
      if (p.stamina.low && p.state !== 'ENDED' && t - this.lastPant > 1.3) { this.lastPant = t; this.noise({ f0: 1500, f1: 800, q: 0.7, dur: 0.3, gain: 0.07, attack: 0.1 }); }
    }
  }
}
