// Ground slab, baked lazily into 10 m chunks by INVERSE-mapping every pixel centre to world (x, z): no polygon seams,
// pixel-exact 2:1 cobbles, kerb stripes, lane dashes, sidewalk pavers, plaza, lawns, zebra crossings at every section
// start, the start / finish lines and the static building shadows (swept along the sun vector). The slab's near edge is
// drawn as a strata face, so the street reads as a diorama. Chunks are baked a few frames ahead of the runner and
// dropped behind him, so memory stays flat however long the district is.
import { S, XMIN, XMAX, EDGE_T, SUN, ROAD } from './cfg.js';
import { cv, hash } from './gfx.js';
import { PI, hexToRgb } from './palette.js';
import { parkColor } from './medan.js';

const c3 = (h) => hexToRgb(h);
// one ground palette per district (district.kit.ground, hex strings); tiles of the road, pavement, kerb and lane marks
// all come from the set the tile belongs to, so a transition can swap them tile by tile
export function mkSet(g) {
  return { cob: g.cob.map(c3), mort: c3(g.mortar), pav: g.pav.map(c3), pavG: c3(g.pavG), kerb: g.kerb.map(c3), lane: c3(g.lane), under: c3(g.under), arcade: g.arcade || 0, asphalt: !!g.asphalt, nearPave: g.nearPave || 0, lawn: g.lawn || null, road2: g.road2 || null };
}
const DEFAULT_SET = mkSet({ cob: [PI.cobLo, PI.cob, PI.cobHi], mortar: PI.mortar, pav: [PI.payLo, PI.pay, PI.payHi], pavG: '#a9825a', kerb: [PI.red, PI.kerbLt], lane: '#f3e8d2', under: PI.cobLo, arcade: 0 });
const smooth01 = (t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
const GR = [c3(PI.grassDk), c3(PI.grass), c3('#7da13f')];
const KL = c3(PI.kerbLt), INK = c3(PI.ink);
const SOIL = [c3('#8c5a3c'), c3('#6b4630'), c3('#4d3023'), c3('#3a2418')];
const SH = [0.64, 0.55, 0.64];

export const CHUNK = 10;

function payTile(x, z, s, g) {
  const i = Math.floor(x / s), j = Math.floor(z / s), fx = x / s - i, fz = z / s - j;
  if (fx < 0.09 || fz < 0.09) return g.pavG;
  const h = hash(i, j, 3);
  return g.pav[h < 0.3 ? 0 : h < 0.8 ? 1 : 2];
}
function plazaTile(x, z, g) {
  // big pavers with a diagonal two-tone weave (the Taman Fatahillah feel)
  const s = 1.2, i = Math.floor(x / s), j = Math.floor(z / s), fx = x / s - i, fz = z / s - j;
  if (fx < 0.075 || fz < 0.075) return g.pavG;
  if (((i + j) & 1) === 0) return g.pav[2];
  return hash(i, j, 5) < 0.3 ? g.pav[0] : g.pav[1];
}
function cobble(x, z, g) {
  if (g.asphalt) {                                           // worn tarmac: speckled, with the odd patched slab and a crack
    const i = Math.floor(x / 0.28), j = Math.floor(z / 0.28), h = hash(i, j, 21);
    const patch = hash(Math.floor(x / 2.2), Math.floor(z / 2.6), 9) > 0.86;
    if (h > 0.93) return g.cob[2];
    if (h < 0.1) return g.cob[0];
    return patch ? g.cob[0] : g.cob[1];
  }
  const cs = 0.5, j = Math.floor(z / cs), xo = x / cs + (j & 1) * 0.5, i = Math.floor(xo);
  const fx = xo - i, fz = z / cs - j;
  if (fx < 0.17 || fz < 0.17) return g.mort;
  const h = hash(i, j);
  return g.cob[h < 0.28 ? 0 : h < 0.82 ? 1 : 2];
}

export class Ground {
  // layout: { sections:[{z0,z1,style}], paving:{style:'plaza'|'pay'}, casters:[{x0,x1,z0,z1,h}], gaps:[[z0,z1]], finishZ, length }
  constructor(layout) {
    this.L = layout;
    this.park = layout.park || null;
    this.sets = (layout.sets || []).map(mkSet);
    if (!this.sets.length) this.sets = [DEFAULT_SET];
    this.blends = layout.blends || [];
    this.cache = new Map();
    this.sorted = layout.casters.slice().sort((a, b) => a.z0 - b.z0);
    this.maxH = layout.casters.reduce((m, c) => Math.max(m, c.h), 0);
  }

  sectionAt(z) {
    const ss = this.L.sections;
    if (z <= ss[0].z0) return ss[0];
    for (const s of ss) if (z < s.z1) return s;
    return ss[ss.length - 1];
  }
  isOpen(z) { return !!this.sectionAt(z).open; }
  inPlaza(z) { return this.sectionAt(z).pave === 'plaza'; }
  // the ground set of the tile at (x, z): inside a blend zone each ~1.6 m tile belongs to one district or the other
  setAt(x, z) {
    for (const b of this.blends) {
      if (z > b.z0 && z < b.z1) {
        const w = smooth01((z - b.z0) / (b.z1 - b.z0));
        return this.sets[hash(Math.floor(x / 1.6), Math.floor(z / 1.6), 11) < w ? b.to : b.from] || DEFAULT_SET;
      }
    }
    return this.sets[this.sectionAt(z).district || 0] || DEFAULT_SET;
  }
  inGap(z) { for (const [a, b] of this.L.gaps) if (z >= a && z < b) return true; return false; }

  colorAt(x, z) {
    const ax = Math.abs(x), L = this.L, g = this.setAt(x, z);
    if (ax < ROAD.half) {
      // start / finish checker lines
      if (z >= 0 && z < 0.9 && ax < ROAD.half - 0.15) return ((Math.floor((x + 10) / 0.45) + Math.floor(z / 0.45)) & 1) ? INK : KL;
      if (z >= L.finishZ && z < L.finishZ + 0.9 && ax < ROAD.half - 0.15) return ((Math.floor((x + 10) / 0.45) + Math.floor(z / 0.45)) & 1) ? INK : KL;
      // zebra crossing just before every section start
      for (const s of L.sections) if (s.index > 0 && z >= s.z0 - 3.4 && z < s.z0 - 0.8 && ax < ROAD.half - 0.2 && (Math.floor((x + 10) / 0.55) & 1)) return KL;
      if (L.crossings) for (const [c0, c1] of L.crossings) if (z >= c0 && z < c1 && ax < ROAD.half - 0.1 && (Math.floor((x + 10) / 0.6) & 1)) return KL;
      if (ax > 1.01 && ax < 1.19 && (((z % 2.6) + 2.6) % 2.6) < 1.3) return g.lane;           // dashed lane marks
      if (ax > 3.02 && ax < 3.18) return g.lane;                                              // edge line
      return cobble(x, z, g);
    }
    if (ax < ROAD.half + ROAD.kerb) return (Math.floor(z / 0.8) & 1) ? g.kerb[0] : g.kerb[1];   // striped kerb
    const plaza = this.inPlaza(z);
    if (x < 0) {
      if (this.inGap(z) && x > -13.5) return cobble(x, z, g);                               // alley floor between two houses
      if (plaza) return x > -13.5 ? plazaTile(x, z, g) : g.cob[0];
      if (this.isOpen(z)) {                                                                    // an open park / plaza (Medan Merdeka): pavement, then the living park
        if (this.park) { const pc = parkColor(this.park, x, z, g); if (pc) return pc; }
        if (x > -9) return payTile(x, z, 0.8, g);
        if (x > -9.5) return g.pav[0];
        return GR[hash(Math.floor(x * 1.5), Math.floor(z * 1.5), 7) < 0.3 ? 0 : hash(Math.floor(x * 1.5), Math.floor(z * 1.5), 7) < 0.85 ? 1 : 2];
      }
      if (x > -6.5 - g.arcade) return payTile(x, z, 0.8, g);                                 // (the five-foot-way floor runs under the shophouses)
      return g.under;                                                                        // under buildings
    }
    if (g.lawn && !plaza && x > 0 && x < (g.road2 ? g.road2[1] + 1.4 : g.lawn[1] + 1.2)) {
      // a boulevard: pavement, a greenery median with kerb stones, pavement, then (Sudirman) the far carriageway
      const lw = g.lawn, r2 = g.road2;
      if (x >= lw[0] && x < lw[1]) return (x < lw[0] + 0.14 || x > lw[1] - 0.14) ? g.kerb[1] : GR[hash(Math.floor(x * 2), Math.floor(z * 2), 7) < 0.5 ? 0 : 1];
      if (r2 && x >= r2[0] - 0.3 && x < r2[1] + 0.3) {
        if (x < r2[0] || x >= r2[1]) return (Math.floor(z / 0.8) & 1) ? g.kerb[0] : g.kerb[1];
        const mid = (r2[0] + r2[1]) / 2, dm = Math.abs(x - mid);
        if (dm < 0.09) return g.lane;                                                                 // the centre line of the far carriageway
        if (dm > 1.9 && dm < 2.0 && (((z % 2.6) + 2.6) % 2.6) < 1.3) return g.lane;
        if (x < r2[0] + 0.17 || x > r2[1] - 0.17) return g.lane;
        return cobble(x, z, g);
      }
      return payTile(x, z, 0.8, g);
    }
    if (plaza) { if (x < 14.5) return plazaTile(x, z, g); }
    else if (x < 6.5) return payTile(x, z, 0.8, g);
    if (x < 6.8) return g.pav[0];
    if (g.nearPave && x < g.nearPave) return x > g.nearPave - 0.5 ? g.pav[0] : payTile(x, z, 0.8, g);       // a market district paves its near side too
    const h = hash(Math.floor(x * 1.5), Math.floor(z * 1.5), 7);
    if (Math.abs(x - 9.5) < 0.55 && (Math.floor(z / 4) % 3 === 0)) return payTile(x, z, 0.5, g);
    return GR[h < 0.3 ? 0 : h < 0.85 ? 1 : 2];
  }

  shadowed(x, z, near) {
    for (const c of near) {
      const tmin = Math.max(0, (x - c.x1) / SUN.kx, (z - c.z1) / SUN.kz);
      const tmax = Math.min(c.h, (x - c.x0) / SUN.kx, (z - c.z0) / SUN.kz);
      if (tmin < tmax) return true;
    }
    return false;
  }

  bake(k) {
    const z0 = k * CHUNK, z1 = z0 + CHUNK;
    const sx0 = Math.floor((XMIN + z0) * S), sx1 = Math.ceil((XMAX + z1) * S);
    const sy0 = Math.floor((XMIN - z1) * S / 2), sy1 = Math.ceil((XMAX - z0) * S / 2) + EDGE_T;
    const [c, x] = cv(sx1 - sx0, sy1 - sy0);
    const img = x.createImageData(c.width, c.height), d = img.data;
    const near = [];
    for (const cs of this.sorted) {
      if (cs.z0 > z1 + 1) break;
      if (cs.z1 + cs.h * SUN.kz > z0 - 1) near.push(cs);
    }
    for (let py = 0; py < c.height; py++) {
      for (let px = 0; px < c.width; px++) {
        const sx = sx0 + px + 0.5, sy = sy0 + py + 0.5;
        const u = sx / S, v = sy * 2 / S;
        const wx = (u + v) / 2, wz = (u - v) / 2;
        let col;
        if (wx >= XMIN && wx < XMAX) {
          if (wz < z0 || wz >= z1) continue;
          col = this.colorAt(wx, wz);
          if (near.length && this.shadowed(wx, wz, near)) col = [col[0] * SH[0], col[1] * SH[1], col[2] * SH[2]];
        } else if (wx >= XMAX) {
          const zf = sx / S - XMAX;                   // the slab's front face (x = XMAX), 2:1 skewed like a wall
          if (zf < z0 || zf >= z1) continue;
          const dd = sy - (XMAX - zf) * S / 2;
          if (dd < 0 || dd >= EDGE_T) continue;
          const band = dd < 5 ? 0 : dd < 12 ? 1 : dd < 19 ? 2 : 3;
          col = SOIL[band];
          if (hash(Math.floor(sx), Math.floor(dd)) > 0.93) col = SOIL[(band + 1) & 3];
        } else continue;
        const i = (py * c.width + px) * 4;
        d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
      }
    }
    x.putImageData(img, 0, 0);
    const ch = { canvas: c, sx0, sy0, z0, k };
    this.cache.set(k, ch);
    return ch;
  }

  // Bake the chunks around z that are still missing, at most `budget` of them (0 = all); drop the ones far behind.
  ensure(z, budget = 1, behind = 70, ahead = 110) {
    const a = Math.floor((z - behind) / CHUNK), b = Math.floor((z + ahead) / CHUNK);
    let n = 0;
    // nearest-to-the-runner first, then outwards ahead
    for (let k = Math.floor(z / CHUNK); k <= b; k++) if (!this.cache.has(k)) { this.bake(k); if (++n >= budget && budget) break; }
    if (!budget || n < budget) for (let k = Math.floor(z / CHUNK) - 1; k >= a; k--) if (!this.cache.has(k)) { this.bake(k); if (++n >= budget && budget) break; }
    for (const k of this.cache.keys()) if (k < a - 3 || k > b + 6) this.cache.delete(k);
    return n;
  }
  chunksAround(z, behind = 70, ahead = 110) {
    const out = [];
    for (let k = Math.floor((z - behind) / CHUNK); k <= Math.floor((z + ahead) / CHUNK); k++) { const c = this.cache.get(k); if (c) out.push(c); }
    return out;
  }
}
