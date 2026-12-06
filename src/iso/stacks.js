// Strip format: public/iso/stacks/<name>.png is `count` equal slices side by side (bottom slice leftmost, nose down) described by <name>.json {count,w,h,nose}.
// Sprite-stacking runtime (see ~/.claude/skills/sprite-stacking): a stack is a horizontal strip of `count` flat top-down
// slices (ground slice on the left, nose pointing DOWN = +y inside each slice). Each slice is rotated about its
// symmetric centre ((w-1)/2, (h-1)/2), squashed by SQ (camera pitch), lifted round(z * SP) px and drawn with
// nearest filtering. The finished stack is outlined ONCE (never per slice) and snapped to a whole pixel once.
import { SQ, SP, SUN, BAYER, TAU } from './cfg.js';
import { cv, silhouette, outlined } from './gfx.js';
import { PI } from './palette.js';

const defs = new Map();
export const getStack = (n) => defs.get(n);

function loadImage(url) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('image failed: ' + url)); i.src = url; });
}

export async function loadStacks(names) {
  const base = import.meta.env.BASE_URL || '/';
  await Promise.all(names.map(async (name) => {
    const meta = await (await fetch(`${base}iso/stacks/${name}.json`)).json();
    const img = await loadImage(`${base}iso/stacks/${name}.png`);
    // validate at load time: a strip whose slice count changed must never slice mid-frame
    if (img.width % meta.count !== 0 || img.width / meta.count !== meta.w || img.height !== meta.h) {
      throw new Error(`stack ${name}: ${img.width}x${img.height} does not match {count:${meta.count}, w:${meta.w}, h:${meta.h}}`);
    }
    const d = { name, img, count: meta.count, w: meta.w, h: meta.h, nose: meta.nose || '+y' };
    d.turnOffset = d.nose === '+y' ? -Math.PI / 2 : d.nose === '-y' ? Math.PI / 2 : 0;
    // union footprint of all slices (for the vehicle ground shadow)
    const [fp, fx] = cv(d.w, d.h);
    for (let z = 0; z < d.count; z++) fx.drawImage(img, z * d.w, 0, d.w, d.h, 0, 0, d.w, d.h);
    d.footprint = silhouette(fp, 'rgb(74,42,58)');
    // reusable scratch buffers for live drawing
    const diag = Math.ceil(Math.hypot(d.w, d.h)) + 4;
    d.bw = diag + 10; d.bh = Math.ceil(diag * SQ) + Math.ceil(d.count * SP) + 10;
    d.gx = d.bw >> 1; d.gy = d.bh - Math.ceil(diag * SQ / 2) - 5;
    [d.buf, d.bufx] = cv(d.bw, d.bh);
    defs.set(name, d);
  }));
}

// heading (ground angle in ART coordinates, atan2(b, a)) -> turn
export const turnOf = (d, heading) => heading + d.turnOffset;

// World velocity (vx lateral, vz forward) -> heading in the stack's ground plane. Art ground coords are
// a = (x + z) * S, b = (x - z) * S, so a unit vector (vx, vz) maps to (vx + vz, vx - vz).
export const headingOf = (vx, vz) => Math.atan2(vx - vz, vx + vz);

function drawSlices(x, d, gx, gy, turn, sway) {
  const ox = -(d.w - 1) * 0.5, oy = -(d.h - 1) * 0.5;
  for (let z = 0; z < d.count; z++) {
    x.save();
    x.translate(Math.round(gx + (sway ? sway(z) : 0)), Math.round(gy - z * SP));
    x.scale(1, SQ);
    x.rotate(turn);
    x.drawImage(d.img, z * d.w, 0, d.w, d.h, ox, oy, d.w, d.h);
    x.restore();
  }
}

// Live draw: slices into a scratch buffer, outline once, blit. (x, y) = ground contact point in float screen px.
const OUT = [[0, -1], [-1, 0], [1, 0], [0, 1]];
let silBuf = null;
export function drawStack(ctx, d, x, y, turn, opt = {}) {
  d.bufx.clearRect(0, 0, d.bw, d.bh);
  drawSlices(d.bufx, d, d.gx, d.gy, turn, opt.sway);
  const dx = Math.round(x) - d.gx, dy = Math.round(y) - d.gy;
  if (!silBuf || silBuf.width < d.bw || silBuf.height < d.bh) silBuf = cv(Math.max(d.bw, 96), Math.max(d.bh, 96))[0];
  const sx = silBuf.getContext('2d');
  sx.globalCompositeOperation = 'source-over';
  sx.clearRect(0, 0, silBuf.width, silBuf.height);
  sx.drawImage(d.buf, 0, 0);
  sx.globalCompositeOperation = 'source-in';
  sx.fillStyle = opt.edge || PI.ink; sx.fillRect(0, 0, d.bw, d.bh);
  const a = ctx.globalAlpha;
  if (opt.alpha !== undefined) ctx.globalAlpha = a * opt.alpha;
  for (const [ox, oy] of OUT) ctx.drawImage(silBuf, 0, 0, d.bw, d.bh, dx + ox, dy + oy, d.bw, d.bh);
  ctx.drawImage(d.buf, dx, dy);
  ctx.globalAlpha = a;
}

// Vehicle shadow: union footprint at z = 0, offset +2,+3 art px, drawn before slice 0.
export function drawFootprintShadow(ctx, d, x, y, turn, alpha = 0.34) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(Math.round(x) + 2, Math.round(y) + 3);
  ctx.scale(1, SQ);
  ctx.rotate(turn);
  ctx.drawImage(d.footprint, -(d.w - 1) * 0.5, -(d.h - 1) * 0.5);
  ctx.restore();
}

// Bake a static stack to a plain sprite (one draw per frame instead of `count`).
export function bakeStack(d, turn, sway = null, margin = 0) {
  const [c, x] = cv(d.bw + margin * 2, d.bh);
  drawSlices(x, d, d.gx + margin, d.gy, turn, sway);
  const o = outlined(c, PI.ink);
  return { canvas: o, ox: -(d.gx + margin) - 1, oy: -d.gy - 1 };
}

// Sun-projected shadow of a tall prop, baked: each slice's footprint is shifted along the sun vector by its height,
// the union is thinned with a Bayer 4x4 ordered dither that gets sparser toward the tip.
export function bakeSunShadow(d, turn, fromSlice = 0) {
  const spread = Math.ceil(d.count * SUN.sdx) + 6;
  const W = d.bw + spread, H = d.bh + 6;
  const zmap = new Float32Array(W * H).fill(-1);
  const [m, mx] = cv(W, H);
  const gx = d.gx, gy = d.gy;
  const ox = -(d.w - 1) * 0.5, oy = -(d.h - 1) * 0.5;
  for (let z = fromSlice; z < d.count; z++) {
    mx.clearRect(0, 0, W, H);
    mx.save();
    mx.translate(Math.round(gx + SUN.sdx * z), Math.round(gy + SUN.sdy * z));
    mx.scale(1, SQ); mx.rotate(turn);
    mx.drawImage(d.img, z * d.w, 0, d.w, d.h, ox, oy, d.w, d.h);
    mx.restore();
    const id = mx.getImageData(0, 0, W, H).data;
    for (let i = 0; i < W * H; i++) if (id[i * 4 + 3] > 40) zmap[i] = z;
  }
  const [o, ox2] = cv(W, H);
  const out = ox2.getImageData(0, 0, W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const z = zmap[y * W + x];
    if (z < 0) continue;
    const dens = 1 - 0.55 * (z / d.count);
    const thr = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
    if (dens <= thr) continue;
    const i = (y * W + x) * 4;
    out.data[i] = 58; out.data[i + 1] = 34; out.data[i + 2] = 50; out.data[i + 3] = 96;
  }
  ox2.putImageData(out, 0, 0);
  return { canvas: o, ox: -gx, oy: -gy };
}

export function swayFn(d, t, from, amp = 2.4, freq = 1, wave = 0.09, phase = 0) {
  const span = Math.max(1, d.count - 1 - from);
  return (z) => {
    if (z <= from) return 0;
    const k = (z - from) / span;
    return Math.sin(t * freq - z * wave + phase) * amp * k * k;
  };
}
export { TAU };
