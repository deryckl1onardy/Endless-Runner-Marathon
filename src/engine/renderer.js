// Draws the whole scene into the 270x480 internal canvas.
// Ground: the road plane is rasterised scanline by scanline from the SAME camera as every sprite
// (each screen row maps to one ground depth), so cobbles, lane dashes, kerb stripes and paving are
// pixel-exact with no quad seams or antialiased edges. Sprites are depth-sorted billboards.
import { CFG } from '../config.js';
import { P, u32, hexToRgb } from '../sprites/palette.js';
import { MANIFEST } from '../sprites/manifest.js';
import { getFrame } from '../sprites/atlas-loader.js';
import { hash2i, mulberry32 } from '../util/rng.js';

const W = CFG.W;
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const BAYER8 = (() => {
  const m = [[0, 2], [3, 1]];
  let n = 2, cur = m;
  while (n < 8) {
    const nn = n * 2, next = Array.from({ length: nn }, () => new Array(nn));
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = cur[y][x] * 4;
      next[y][x] = v; next[y][x + n] = v + 2; next[y + n][x] = v + 3; next[y + n][x + n] = v + 1;
    }
    cur = next; n = nn;
  }
  return cur.flat().map((v) => (v + 0.5) / 64);
})();

// ---- ground colour tables (packed ABGR) ----------------------------------------------
const C = {
  cobA: [P.cobHi, P.cob, P.cob, P.cobLo].map((h) => u32(h)),
  cobB: [P.cobHi, P.cob, P.cob, P.cobLo].map((h) => u32(h, 0.88)),
  mortarA: u32(P.mortar), mortarB: u32(P.mortar, 0.9),
  lane: u32(P.wallHi), laneB: u32(P.wallSh),
  kerbLt: u32(P.kerbLt), kerbDk: u32(P.kerbDk), kerbEdge: u32(P.wallDk),
  payA: u32(P.pay), payB: u32(P.payHi), payC: u32(P.payLo), payD: u32(P.pay, 0.93), grout: u32(P.payLo, 0.9),
  grassA: u32(P.grass), grassB: u32(P.grassDk), grassC: u32(P.grass, 1.08),
  haze: u32(P.sky5),
};
const HAZE_RGB = hexToRgb(P.sky5);

const FOG_LEVELS = 8;

function groundColor(wx, wz, pw, segLen) {
  const ax = wx < 0 ? -wx : wx;
  const odd = Math.floor(wz / segLen) & 1;
  const road = CFG.road.half, kerb = road + CFG.road.kerb;
  if (ax < road) {
    // lane dashes at the two lane boundaries
    const lw = Math.max(0.075, pw * 0.7);
    const d = Math.abs(ax - CFG.lane.width / 2);
    if (d < lw) {
      const m = ((wz % 3.4) + 3.4) % 3.4;
      if (m < 1.8) return odd ? C.laneB : C.lane;
    }
    const tones = odd ? C.cobB : C.cobA;
    if (pw > 0.11) return tones[1];
    const cw = 0.26, ch = 0.21;
    const rz = Math.floor(wz / ch);
    const u = wx / cw + (rz & 1) * 0.5;
    const iu = Math.floor(u);
    const h = hash2i(iu, rz);
    const t = (h >>> 8) & 3;
    if (pw < 0.04) {
      const fx = u - iu, fz = wz / ch - rz;
      const mx = Math.max(0.09, pw / cw), mz = Math.max(0.1, pw / ch);
      if (fx < mx || fz < mz) return odd ? C.mortarB : C.mortarA;
      if (fz > 0.8 && fx < 0.5 && t) return tones[0];   // sunlit top-left chip
    }
    return tones[t];
  }
  if (ax < kerb) {
    const s = Math.floor(wz / 1.1) & 1;
    return s ? C.kerbDk : C.kerbLt;
  }
  const far = wx < 0;
  const edge = far ? 17 : 8.6;
  if (ax < edge) {
    if (pw > 0.16) return odd ? C.payD : C.payA;
    const ts = 0.7;
    const iu = Math.floor(wx / ts), iv = Math.floor(wz / ts);
    const fx = wx / ts - iu, fz = wz / ts - iv;
    if (pw < 0.07 && (fx < 0.045 || fz < 0.045)) return C.grout;
    const t = (iu + iv) & 1;
    return t ? (odd ? C.payD : C.payA) : C.payB;
  }
  const g = hash2i(Math.floor(wx / 0.6), Math.floor(wz / 0.6));
  if (pw > 0.2) return odd ? C.grassB : C.grassA;
  return (g & 7) === 0 ? C.grassC : (g >>> 5) & 1 ? C.grassA : (odd ? C.grassB : C.grassA);
}

// ---- sky ------------------------------------------------------------------------------
function buildSky(horizonY) {
  const h = Math.ceil(horizonY) + 2;
  const c = document.createElement('canvas'); c.width = W; c.height = h;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, h);
  const u = new Uint32Array(img.data.buffer);
  const ramp = [P.sky0, P.sky1, P.sky2, P.sky3, P.sky4, P.sky5].map((x) => u32(x));
  const N = ramp.length - 1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < W; x++) {
      let t = Math.min(1, y / horizonY);
      t = Math.pow(t, 1.15);
      // warm lift toward the low sun in the upper-right
      const dx = (x - 232) / 150, dy = (y - horizonY * 0.82) / (horizonY * 0.9);
      t = Math.min(1, t + 0.22 * Math.exp(-(dx * dx + dy * dy) * 1.6));
      const f = t * N;
      const lo = Math.floor(f);
      const frac = f - lo;
      const th = BAYER8[(y & 7) * 8 + (x & 7)];
      u[y * W + x] = ramp[Math.min(N, lo + (frac > th ? 1 : 0))];
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function buildCloud(w, h, seed) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const rnd = mulberry32(seed);
  const blobs = [];
  const n = 7 + Math.floor(rnd() * 4);
  for (let i = 0; i < n; i++) blobs.push([w * (0.15 + 0.7 * (i / (n - 1))) + (rnd() - 0.5) * 6, h * (0.74 - rnd() * 0.3), h * (0.26 + rnd() * 0.24), 0]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let inside = false, top = 1e9;
    for (const [bx, by, r] of blobs) {
      const dx = x + 0.5 - bx, dy = (y + 0.5 - by) * 1.35;
      if (dx * dx + dy * dy < r * r) { inside = true; top = Math.min(top, y - (by - r / 1.35)); }
    }
    if (!inside || y > h * 0.86) continue;
    // flat bottom, bright lit top, peach underside
    const rel = y / h;
    ctx.fillStyle = rel < 0.38 || top < 1.5 ? P.cloudHi : rel < 0.62 ? P.cloudMid : P.cloudLo;
    if (rel >= 0.38 && rel < 0.62 && ((x + y) & 1) && top > 1.5) ctx.fillStyle = P.cloudHi;
    if (rel >= 0.62 && ((x + y) & 1)) ctx.fillStyle = P.cloudMid;
    ctx.fillRect(x, y, 1, 1);
  }
  return c;
}

export class Renderer {
  constructor(ctx, camera) {
    this.ctx = ctx;
    this.cam = camera;
    ctx.imageSmoothingEnabled = false;
    this.cloudDefs = [
      { c: buildCloud(120, 30, 11), x: 10, f: 0.28, v: 2.2 },
      { c: buildCloud(150, 36, 23), x: 170, f: 0.47, v: 1.4 },
      { c: buildCloud(90, 22, 37), x: 230, f: 0.125, v: 3.0 },
      { c: buildCloud(110, 26, 41), x: 70, f: 0.67, v: 1.0 },
    ];
    this.resize();
    this.queue = [];
    this.shadows = [];
    this.time = 0;
    this.stats = { sprites: 0 };
    this._p = {};
  }

  // Rebuild everything that depends on the live internal height (CFG.H) / camera horizon.
  resize() {
    const cam = this.cam;
    this.H = CFG.H;
    this.ctx.imageSmoothingEnabled = false;
    this.hy = Math.ceil(cam.horizonY);
    this.sky = buildSky(cam.horizonY);
    this.clouds = this.cloudDefs.map((d) => ({ c: d.c, x: d.x, v: d.v, y: Math.round(cam.horizonY * d.f) }));
    this.gh = this.H - this.hy;
    this.groundImg = this.ctx.createImageData(W, this.gh);
    this.ground32 = new Uint32Array(this.groundImg.data.buffer);
  }

  begin(dt) {
    this.time += dt;
    this.queue.length = 0;
    this.shadows.length = 0;
  }

  // ---- queueing ------------------------------------------------------------------------
  queueSprite(id, x, y, z, frameTime = 0, opts) {
    const def = MANIFEST[id];
    if (!def) return;
    const p = this.cam.project(x, y, z, {});
    if (!p) return;
    this.queue.push({ def, p, t: frameTime, id, alpha: opts && opts.alpha != null ? opts.alpha : 1, flip: !!(opts && opts.flip) });
  }

  // Dark ellipse on the ground at (x, z); r in metres, k 0..1 strength (shrinks as the runner rises).
  queueShadow(x, z, r = 0.55, k = 1, y = 0) {
    const p = this.cam.project(x, y, z, {});
    if (p) this.shadows.push({ p, r, k });
  }

  // Small square particle (size in metres), depth-sorted with the sprites.
  queueRect(x, y, z, size, color, alpha = 1) {
    const p = this.cam.project(x, y, z, {});
    if (p) this.queue.push({ rect: true, p, size, color, alpha });
  }

  // ---- frame ---------------------------------------------------------------------------
  render() {
    const ctx = this.ctx;
    this.drawSky();
    this.drawFar();
    this.drawGround();
    if (this.deckFn) this.deckFn(ctx, this.cam);
    this.drawShadows();
    this.drawSprites();
    this.drawNear();
  }

  // Screen-space foreground layer: canopy in the top-left corner, lamp and bougainvillea at the
  // bottom-right. Always on screen, slow sway, shifts a little with the lane for a depth read.
  drawNear() {
    const ctx = this.ctx, cam = this.cam, t = this.time, H = this.H;
    ctx.globalAlpha = 1;
    const put = (id, x, y, ax, ay) => {
      const fr = getFrame(MANIFEST[id].sheet, MANIFEST[id].tag);
      ctx.drawImage(fr.image, fr.x, fr.y, fr.w, fr.h, Math.round(x - fr.w * ax), Math.round(y - fr.h * ay), fr.w, fr.h);
    };
    const par = -cam.fx * 2.5;
    put('near_canopy', -8 + Math.sin(t * 0.55) * 2 + par * 0.6, -6 + Math.sin(t * 0.8 + 1) * 1.2, 0, 0);
    put('near_lamp', W + 6 + Math.sin(t * 0.4) * 0.8 + par * 1.2, H + 2, 1, 1);
    put('near_bougain', W + 12 + Math.sin(t * 0.7 + 2) * 1.6 + par * 1.2, H + 4 + Math.sin(t * 0.9) * 0.8, 1, 1);
  }

  drawSky() {
    const ctx = this.ctx;
    ctx.globalAlpha = 1;
    ctx.drawImage(this.sky, 0, 0);
    for (const cl of this.clouds) {
      const span = W + cl.c.width + 40;
      const x = ((cl.x + this.time * cl.v) % span + span) % span - cl.c.width - 20 + 0;
      ctx.drawImage(cl.c, Math.round(x), cl.y);
    }
  }

  drawFar() {
    const ctx = this.ctx, cam = this.cam;
    const hy = Math.round(cam.horizonY);
    const sheetOf = (id) => getFrame(MANIFEST[id].sheet, MANIFEST[id].tag);
    const t = sheetOf('bd_towers'), m = sheetOf('bd_monas');
    const shift = Math.round(-(cam.fx * 1.2 + cam.dist * 0.02));
    const off = ((shift % t.w) + t.w) % t.w;
    ctx.drawImage(t.image, t.x, t.y, t.w, t.h, off - t.w, hy - t.h + 3, t.w, t.h);
    ctx.drawImage(t.image, t.x, t.y, t.w, t.h, off, hy - t.h + 3, t.w, t.h);
    const mx = Math.round(Math.min(W - 26, cam.vpX - 36) - cam.fx * 0.5);
    ctx.drawImage(m.image, m.x, m.y, m.w, m.h, mx - (m.w >> 1), hy - m.h + 5, m.w, m.h);
  }

  drawGround() {
    const cam = this.cam, buf = this.ground32;
    const { F, cx, cy, sinT, cosT, sinY, cosY } = cam;
    const camH = cam.y, drawDist = CFG.world.drawDist, fogStart = CFG.world.fogStart, seg = CFG.world.segLen;
    const hz = C.haze;
    for (let ry = 0; ry < this.gh; ry++) {
      const sy = this.hy + ry;
      const o = ry * W;
      const v = (sy + 0.5 - cy) / F;
      const den = v * cosT + sinT;
      if (den <= 1e-5) { buf.fill(hz, o, o + W); continue; }
      const Zc = camH / den;
      if (Zc >= drawDist) { buf.fill(hz, o, o + W); continue; }
      const Zh = Zc * (cosT - v * sinT);
      const pw = Zc / F;
      const ox = 0.5 - cx;
      let wx = cam.x - Zh * sinY + ox * pw * cosY;
      let wz = cam.z + Zh * cosY + ox * pw * sinY;
      const sx_ = pw * cosY, sz_ = pw * sinY;
      let ff = (Zc - fogStart) / (drawDist - fogStart);
      ff = ff <= 0 ? 0 : ff >= 1 ? 1 : ff * ff * (3 - 2 * ff);
      const fl = ff * FOG_LEVELS;
      const by = (sy & 3) * 4;
      for (let x = 0; x < W; x++) {
        let col = groundColor(wx, wz, pw, seg);
        if (fl > 0) {
          const q = Math.floor(fl + BAYER4[by + (x & 3)]) / FOG_LEVELS;
          if (q >= 1) col = hz;
          else if (q > 0) {
            const r = col & 255, g = (col >> 8) & 255, b = (col >> 16) & 255;
            col = (255 << 24) | (((b + (HAZE_RGB[2] - b) * q) | 0) << 16) | (((g + (HAZE_RGB[1] - g) * q) | 0) << 8) | ((r + (HAZE_RGB[0] - r) * q) | 0);
          }
        }
        buf[o + x] = col;
        wx += sx_; wz += sz_;
      }
    }
    this.ctx.putImageData(this.groundImg, 0, this.hy);
  }

  drawShadows() {
    const ctx = this.ctx;
    for (const s of this.shadows) {
      const rx = Math.max(1, Math.round(s.r * s.p.scale));
      const ry = Math.max(1, Math.round(rx * 0.42));
      ctx.fillStyle = `rgba(52,28,18,${(0.42 * s.k).toFixed(2)})`;
      const cx = Math.round(s.p.sx), cy = Math.round(s.p.sy);
      for (let y = -ry; y <= ry; y++) {
        const half = Math.round(rx * Math.sqrt(1 - (y * y) / (ry * ry + 0.0001)));
        ctx.fillRect(cx - half, cy + y, half * 2, 1);
      }
    }
  }

  drawSprites() {
    const ctx = this.ctx;
    const q = this.queue;
    q.sort((a, b) => b.p.depth - a.p.depth);
    const drawDist = CFG.world.drawDist;
    let drawn = 0;
    for (const it of q) {
      const { def, p } = it;
      if (it.rect) {
        const sz = Math.max(1, Math.round(it.size * p.scale));
        ctx.globalAlpha = it.alpha;
        ctx.fillStyle = it.color;
        ctx.fillRect(Math.round(p.sx - sz / 2), Math.round(p.sy - sz / 2), sz, sz);
        continue;
      }
      const fr = getFrame(def.sheet, def.tag || def.frame, it.t, def.fps || 0);
      let h = def.worldHeight * p.scale;
      let w = (h * fr.w) / fr.h;
      let dw, dh;
      if (def.snap) {
        const k = Math.max(1, Math.round(h / fr.h));
        dw = fr.w * k; dh = fr.h * k; w = dw; h = dh;
      } else {
        dw = Math.max(1, Math.round(w)); dh = Math.max(1, Math.round(h));
      }
      const dx = Math.round(p.sx - w * def.anchor.x);
      const dy = Math.round(p.sy - h * def.anchor.y);
      if (dx > W || dx + dw < 0 || dy > this.H || dy + dh < 0) continue;
      let a = it.alpha;
      const fade = (drawDist - p.depth) / (drawDist * 0.22);
      if (fade < 1) a *= Math.max(0, fade);
      if (!def.snap) {                                                          // dissolve props that sweep past the lens
        const lim = def.sheet === 'kotatua' || def.sheet === 'crowd' ? 7.0 : 5.6;
        if (p.depth < lim) a *= Math.max(0, (p.depth - 3.0) / (lim - 3.0));
      }
      if (a <= 0) continue;
      ctx.globalAlpha = a;
      if (it.flip) {
        ctx.save(); ctx.translate(dx + dw, dy); ctx.scale(-1, 1);
        ctx.drawImage(fr.image, fr.x, fr.y, fr.w, fr.h, 0, 0, dw, dh);
        ctx.restore();
      } else ctx.drawImage(fr.image, fr.x, fr.y, fr.w, fr.h, dx, dy, dw, dh);
      drawn++;
    }
    ctx.globalAlpha = 1;
    this.stats.sprites = drawn;
  }
}
