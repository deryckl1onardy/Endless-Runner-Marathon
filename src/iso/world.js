// The isometric dressing of one district. Reads the district's kit (src/districts/*.js) and the authored level, lays out
// the scenery for the WHOLE district (deterministic), and returns it as data:
//   statics   - everything that never moves (buildings, trees, lamps, benches...); sprites are baked lazily by the view
//   ground    - the lazily baked ground chunks (+ baked building / deck shadows)
//   deck      - the raised walkway's segment sprites
//   actors    - pedestrians, spectators, pigeons, cyclist
// Nothing here knows about the simulation; the view draws the simulation's hazards / pickups on top.
import { mulberry32 } from '../util/rng.js';
import { PI } from './palette.js';
import { WALLS, bakeBuilding, bakeMuseum, bakeWarung } from './buildings.js';
import { getStack, bakeStack, bakeSunShadow, swayFn, turnOf, headingOf } from './stacks.js';
import { boxProp, lampSprite } from './art.js';
import { Ground } from './ground.js';
import { makeActors } from './actors.js';
import { bakeBanner, bakeFinishArch, bakeSign, bakeDeckSegment, bakeAwningSign, bakeWelcome, bakeTerpalSign, bakeCfdBanner, DECK_SEG } from './set.js';
import { rukoSpec, templeGateSpec, templeHallSpec, GC } from './glodok.js';
import { hash } from './gfx.js';
import { blokSpec, bakeJpoSpan, bakeJpoStairs, JPO, TC } from './tanahabang.js';
import { bakeWaterTable } from './water.js';
import { lookFor } from './field.js';
import { towerSpec, bakeViaductSeg, bakeHalte, bakeCrane, bakeHoardingBay, VIADUCT } from './sudirman.js';
import { bakeMonument, MONUMENT } from './monas.js';
import { makePark, buildPark, parkFree } from './medan.js';

export const MUSEUM = { x1: -13.5, len: 22, dep: 11, h: 8.2 };
export const TEMPLE = { len: 14, gateX1: -6.5, hallX1: -10.4 };
export { JPO };

const BENCH = { top: [138, 94, 63], left: '#6b4630', right: '#4d3023', leftHi: '#8a5e3f', rightHi: '#6b4630' };

export function buildWorld(level) {
  const rnd = mulberry32(level.seed ^ 0x5eed);
  const L = level.length, D = level.route;
  const statics = [], casters = [];
  const world = { L, statics, casters, flags: [], laundry: [], warungs: [], props: [], banners: [], lanternLines: [], buntingLines: [], waters: [], keepers: [], troupes: [], cats: [], gateways: [], jpo: null, jpos: [], trains: [], flagPoles: [], drummers: [], jets: [], monas: null, workers: [], traffic: [], district: D[0], route: D };
  const secs = level.sections, gaps = level.gaps;
  const secAt = (z) => { if (z <= secs[0].z0) return secs[0]; for (const s of secs) if (z < s.z1) return s; return secs[secs.length - 1]; };
  const kitAt = (z) => D[secAt(z).district].kit;                 // the kit of the SECTION (gameplay-relevant layout: styles)
  const styleAt = (z) => kitAt(z).styles[secAt(z).style];
  const plazaAt = (z) => styleAt(z).paving === 'plaza';
  // which district's LOOK a thing at z gets: across a transition each lot / lamp picks one side (mixed lots), per tile
  const lookKit = (z, r) => { const bl = level.blend(z); return D[(bl.a === bl.b ? bl.a : (r < bl.w ? bl.b : bl.a))].kit; };

  // Medan Merdeka: the living park spans the open sections and is centred on the Monas prop
  const monasProp = level.props.find((p) => p.id === 'monas');
  const openSecs = secs.filter((sc) => D[sc.district].kit.styles[sc.style].open);
  const park = monasProp && openSecs.length ? makePark(openSecs[0].z0, openSecs[openSecs.length - 1].z1, monasProp.x, monasProp.z) : null;
  const inPark = (z) => park && z > park.z0 && z < park.z1;

  // landmarks (kit.landmark.z is relative to the start of its district)
  const landmarks = [];
  level.districts.forEach((dd) => { const lm = dd.district.kit.landmark; if (lm) landmarks.push({ id: lm.id, z: dd.z0 + lm.z, di: dd.index }); });
  const lmOf = (id) => landmarks.find((l) => l.id === id);
  const museumLm = lmOf('museum'), templeLm = lmOf('temple'), jpoLm = lmOf('jpo');
  // pedestrian bridges: the Tanah Abang landmark and every authored 'jpo_bridge' prop (Sudirman): { z, name, roofless }
  const jpoList = [];
  if (jpoLm) jpoList.push({ z: jpoLm.z, name: 'JPO TANAH ABANG', roofless: false, pigeons: true });
  for (const pr of level.props) if (pr.id === 'jpo_bridge') jpoList.push({ z: pr.z, name: 'JPO SUDIRMAN', roofless: true, pigeons: false });
  const halteList = level.props.filter((pr) => pr.id === 'halte');
  const nearHalte = (z, x) => halteList.some((h) => (x < 0) === (h.x < 0) && z > h.z - 3 && z < h.z + 8);
  const inMuseum = (z, pad = 3) => museumLm && z > museumLm.z - pad && z < museumLm.z + MUSEUM.len + pad;
  const inTemple = (z, pad = 1) => templeLm && z > templeLm.z - pad && z < templeLm.z + TEMPLE.len + pad;

  const inJpo = (z, pad = 2) => jpoList.some((j) => z > j.z - pad && z < j.z + JPO.D + JPO.stairLen + pad);
  const nearWater = (z, pad = 5) => level.waters.some((w) => Math.abs(w.z - z) < pad + 2);
  const hasSign = (z, r = 9) => level.hazards.some((h) => h.type === 'sign_low' && Math.abs(h.z - z) < r);
  const inGap = (z, pad = 0) => gaps.some(([a, b]) => z > a - pad && z < b + pad);

  const add = (s) => { statics.push(s); return s; };
  const zEnd = L + 110;
  let bi = 0, ri = 0;

  // ---------------------------------------------------------------- row 0: the far-side shophouses (lazily baked)
  for (let z = -30; z < zEnd;) {
    const st = styleAt(z);
    if (!st.row0 || (inMuseum(z) && plazaAt(z)) || inTemple(z) || plazaAt(z)) { z += 6; continue; }
    const kit = lookKit(z, rnd());
    const ruko = kit.buildingKind === 'ruko', blok = kit.buildingKind === 'blok', tower = kit.buildingKind === 'tower';
    const bx0 = -6.5 - (kit.setback || 0);                               // a boulevard's towers stand back behind a wide pavement
    let len = ruko ? 6.6 + rnd() * 1.8 : blok ? 8 + rnd() * 3.2 : tower ? 11 + rnd() * 5 : 8.6 + rnd() * 1.8;
    for (const [a, b] of gaps) {                       // never build across an alley mouth
      if (z < a && z + len > a) len = a - z;
      if (z >= a && z < b) { z = b; len = 0; break; }
    }
    if (templeLm && z < templeLm.z - 1 && z + len > templeLm.z - 1) len = templeLm.z - 1 - z;
    if (len < 4.5) { z += Math.max(len, 0.5); continue; }
    const floors = blok ? (rnd() < 0.5 ? 4 : 3) : (st.dense ? rnd() < 0.62 : rnd() < 0.3) ? 3 : 2;
    const h = tower ? 17 + rnd() * 13 : blok ? 4.2 + (floors - 1) * 3.3 + rnd() * 0.5 : floors === 3 ? 10.0 + rnd() * 0.5 : 7.1 + rnd() * 1.3;
    const idx = ri++;
    const text = kit.signs[idx % kit.signs.length];
    let spec;
    if (tower) {
      const w = kit.walls[bi % kit.walls.length];
      spec = towerSpec({ len, h, wall: w.wall, trim: w.trim, seed: 7 + (bi++) * 17, text, kind: idx });
    } else if (blok) {
      const w = kit.walls[bi % kit.walls.length];
      spec = blokSpec({ len, h, floors, wall: w.wall, trim: w.trim, seed: 5 + (bi++) * 13, text, kind: idx });
    } else if (ruko) {
      const w = kit.walls[bi % kit.walls.length];
      spec = rukoSpec({ len, h, floors, wall: w.wall, trim: w.trim, seed: 3 + (bi++) * 11, text, kind: idx });
    } else {
      const w = st.dense ? [{ wall: PI.wallSh, trim: PI.wall }, { wall: PI.ochreSh, trim: PI.ochre }, { wall: '#c4ad88', trim: PI.wallHi }][bi % 3] : WALLS[kit.wallSeq[bi % kit.wallSeq.length]];
      const sign = !st.dense && idx % 3 === 1 && len > 8.5;
      spec = { len, dep: 7, h, floors, wall: w.wall, trim: w.trim, shop: true, seed: 3 + (bi++) * 11, sign: sign ? { x: 8, w: text.length * 6 + 5, text } : null };
    }
    const z0_ = z;
    add({ x: bx0, z: z0_, zc: z0_ + len / 2, key: bx0 - 3.5 - (z0_ + len / 2), kind: 'bld', make: () => bakeBuilding(spec) });
    casters.push({ x0: bx0 - 7, x1: bx0, z0: z0_, z1: z0_ + len, h: (tower ? Math.min(h, 10) : h) + 1.4 });
    if (blok && !inGap(z0_ + 2, 1) && idx % 2 === 0) world.keepers.push({ x: -6.15 - rnd() * 0.3, z: z0_ + 1.6 + rnd() * (len - 3.2), v: 8 + (idx * 5) % 44, call: true, seed: idx });
    if (st.laundry && idx % 4 === 0) world.laundry.push({ x: -6.5, z: z0_ + 2.2, y: floors === 3 ? 6.9 : 4.9, span: Math.min(4.2, len - 3), seed: idx });
    if (!ruko && !blok && !tower && idx % 3 === 2) world.flags.push({ x: -6.1, z: z0_ + len * 0.3, y: floors === 3 ? 8.4 : 6.2, seed: idx });
    if (ruko && !inGap(z0_ + 2, 1)) {                  // a shopkeeper (or two) in the five-foot-way
      world.keepers.push({ x: -7.7 - rnd() * 0.5, z: z0_ + 1.2 + rnd() * (len - 2.4), v: 20 + (idx * 7) % 40, fan: idx % 3 === 0 });
    }
    z += len;
  }

  // ---------------------------------------------------------------- the landmarks
  if (museumLm) {
    const mz = museumLm.z;
    add({ x: MUSEUM.x1, z: mz, zc: mz + MUSEUM.len / 2, key: MUSEUM.x1 - MUSEUM.dep / 2 - (mz + MUSEUM.len / 2), kind: 'bld', make: () => { const m = bakeMuseum(); world.museumFlagY = m.flag.y; return m; } });
    casters.push({ x0: -24.5, x1: -13.5, z0: mz, z1: mz + MUSEUM.len, h: 9 });
    world.flagPole = { x: MUSEUM.x1 - 5.5, z: mz + 11, y: 8.2 + 2.5 + 3.4 + 2.2 };
  } else world.flagPole = { x: -99, z: -99, y: 0 };
  if (templeLm) {
    const tz = templeLm.z;
    const gate = templeGateSpec(), hall = templeHallSpec();
    add({ x: TEMPLE.hallX1, z: tz, zc: tz + TEMPLE.len / 2, key: TEMPLE.hallX1 - 3.5 - (tz + TEMPLE.len / 2), kind: 'bld', make: () => bakeBuilding(hall) });
    add({ x: TEMPLE.gateX1, z: tz, zc: tz + TEMPLE.len / 2, key: TEMPLE.gateX1 - 1.4 - (tz + TEMPLE.len / 2), kind: 'bld', make: () => bakeBuilding(gate) });
    casters.push({ x0: -17.4, x1: -10.4, z0: tz, z1: tz + TEMPLE.len, h: 6.5 + 2.4 });
    casters.push({ x0: -9.3, x1: -6.5, z0: tz, z1: tz + TEMPLE.len, h: 4.3 + 1.2 });
    world.incense = { x: -8.6, z: tz + TEMPLE.len / 2, y: 0.9 };
  }

  for (const jp of jpoList) {
    const jz = jp.z;
    const jo = { z: jz, span: null, stairs: null, pigeons: jp.pigeons ? [-4.6, -1.2, 2.3, 5.0].map((px, i) => ({ x: px, z: jz + 0.5 + (i % 2) * 1.6, ph: i * 2.7, period: 11 + i * 1.7 })) : [], roofless: jp.roofless };
    world.jpos.push(jo); if (!world.jpo) world.jpo = jo;
    casters.push({ x0: -JPO.hx, x1: JPO.hx, z0: jz, z1: jz + JPO.D, h: jp.roofless ? JPO.deckY + 1 : JPO.roofY });
    casters.push({ x0: 4.5, x1: JPO.hx, z0: jz + JPO.D, z1: jz + JPO.D + JPO.stairLen, h: 2.6 });
    casters.push({ x0: -JPO.hx, x1: -4.5, z0: jz + JPO.D, z1: jz + JPO.D + JPO.stairLen, h: 2.6 });
    const jkey = (-jz - JPO.D);
    const spanOf = () => (jo.span = jo.span || bakeJpoSpan({ name: jp.name, roofless: jp.roofless }));
    add({ x: JPO.hx, z: jz, zc: jz + JPO.D / 2, key: jkey - 0.5, kind: 'jpo_back', make: () => spanOf().back });
    add({ x: JPO.hx, z: jz, zc: jz + JPO.D / 2, key: 5000, kind: 'jpo_front', make: () => spanOf().front });
    for (const ax of [JPO.hx, -4.5]) {                                   // a stair flight on each side, descending away from the span
      add({ x: ax, z: jz + JPO.D, zc: jz + JPO.D + JPO.stairLen / 2, key: ax - JPO.stairW / 2 - jz - JPO.D - JPO.stairLen / 2, kind: 'jpo_stairs', make: () => bakeJpoStairs() });
    }
  }
  const nearJpo = (z) => inJpo(z, 2);

  // ---------------------------------------------------------------- rows 1-3: the stepped city behind
  const rows = [{ xm: -14.5, h: [10.4, 12.2], haze: 0.07 }, { xm: -22.5, h: [13.2, 15.2], haze: 0.15 }, { xm: -30.5, h: [16.4, 19], haze: 0.24 }];
  rows.forEach((row, ri2) => {
    let z = -40, k = 0;
    while (z < zEnd) {
      const len = 14 + rnd() * 8, z1 = z + len;
      if (styleAt(z + len / 2).open) { z = z1; k++; continue; }                    // Medan Merdeka: an open park, no blocks behind the trees
      const hitsMuseum = museumLm && row.xm - 7 < MUSEUM.x1 && row.xm > -24.5 - 7 && z1 > museumLm.z - 1 && z < museumLm.z + MUSEUM.len + 1 && ri2 < 2;
      const hitsTemple = templeLm && ri2 < 2 && z1 > templeLm.z - 1 && z < templeLm.z + TEMPLE.len + 1;
      if (!hitsMuseum && !hitsTemple) {
        const kit = lookKit(z + len / 2, rnd());
        const walls = kit.walls || WALLS;
        const w = walls[(k + ri2 * 2) % walls.length];
        const isTower = kit.buildingKind === 'tower', rx = row.xm - (kit.setback || 0);
        const h = isTower ? row.h[0] * 1.35 + rnd() * (row.h[1] - row.h[0]) * 1.5 : row.h[0] + rnd() * (row.h[1] - row.h[0]);
        let spec = { len, dep: 7, h, floors: Math.round(h / 3.4), wall: w.wall, trim: w.trim, shop: false, seed: 100 + ri2 * 31 + k, haze: row.haze };
        if (isTower) spec = towerSpec({ len, h, wall: w.wall, trim: w.trim, seed: 100 + ri2 * 31 + k, text: kit.signs[(k + ri2 * 3) % kit.signs.length], kind: k + ri2, haze: row.haze });
        if (kit.buildingKind === 'ruko') spec.roofCols = ['#6b3f33', '#432820', '#8a5846'];
        if (kit.buildingKind === 'blok') { spec.flatRoof = true; spec.rise = 0.4; }
        add({ x: rx, z, zc: z + len / 2, key: rx - 3.5 - (z + len / 2), kind: 'bld', make: () => bakeBuilding(spec) });
        if (ri2 === 0) casters.push({ x0: rx - 7, x1: rx, z0: z, z1, h: (isTower ? Math.min(h, 10) : h) + 1.5 });
      }
      z = z1; k++;
    }
  });

  // ---------------------------------------------------------------- near side: cutaway cafes (diorama shells)
  {
    let ci = 0;
    for (const s of secs) {
      const st = D[s.district].kit.styles[s.style];
      if (!st.cafes) continue;
      const step = st.shells ? 11 : 46, len = st.shells ? 11 : 10;
      for (let z = s.z0 + (st.shells ? 2 : 8); z + len < s.z1 - 2; z += step) {
        const lk = lookKit(z + len / 2, 0.5);
        const walls = lk.walls || WALLS;
        const w = walls[(ci * 2 + 1) % walls.length];
        const spec = { len, dep: 6, h: 1.25, floors: 1, wall: w.wall, trim: w.trim, shop: true, seed: 900 + ci++, cutaway: true, interior: lk.buildingKind === 'blok' ? 'cloth' : undefined };
        add({ x: 13.5, z, zc: z + len / 2, key: 13.5 - 3 - (z + len / 2), kind: 'cafe', make: () => bakeBuilding(spec) });
        casters.push({ x0: 7.5, x1: 13.5, z0: z, z1: z + len, h: 1.25 });
        world.cafes = (world.cafes || []).concat([[z, len]]);
      }
    }
  }
  const nearCafe = (z) => (world.cafes || []).some(([c0, cl]) => z > c0 - 3 && z < c0 + cl + 3);

  // ---------------------------------------------------------------- warungs (market stalls on the far pavement)
  for (const s of secs) {
    const sk = D[s.district].kit;
    if (!sk.styles[s.style].stalls) continue;
    const ruko = sk.buildingKind === 'ruko', blok = sk.buildingKind === 'blok';
    let k = 0;
    for (let z = s.z0 + 14; z < s.z1 - 22; z += (ruko ? 21 : blok ? 17 : 29) + (k % 2) * 6) {
      if (hasSign(z, 9) || hasSign(z + 5, 4)) { z += 12; }                           // keep clear of the overhead sign
      if (nearJpo(z) || nearJpo(z + 5) || nearWater(z, 5)) { z += 14; continue; }
      const text = (ruko ? ['BAKPAO', 'KUE', 'JAMU', 'TEH'] : blok ? ['KERUDUNG', 'KAOS', 'MUKENA', 'BATIK'] : ['GORENGAN', 'ES TEH', 'SOTO', 'KOPI'])[k % 4];
      const wallc = (ruko ? ['#8a2a22', '#a43a30', '#7a3c36', '#8a2a22'] : blok ? ['#a8694a', '#7f5a45', '#b07a50', '#8a6a58'] : ['#9c6c48', '#8a5e3f', '#a7754f', '#7f5a45'])[k % 4];
      const wz = z, kk = k++;
      add({ x: -4.1, z: wz, zc: wz + 2.5, key: -4.1 - 1.2 - (wz + 2.5), kind: 'warung', make: () => (ruko
        ? bakeWarung(text, wallc, 31 + kk * 3, [GC.gold, GC.lacHi], { bg: GC.lacDk, fg: GC.goldHi, edge: GC.gold })
        : blok ? bakeWarung(text, wallc, 31 + kk * 3, [kk % 2 ? TC.blue : TC.blueHi, kk % 2 ? TC.blueHi : TC.cream], { bg: TC.blueDk, fg: PI.white, edge: TC.gold })
        : bakeWarung(text, wallc, 31 + kk * 3)) });
      const counter = boxProp(0.55, 4.2, 0.95, { top: [138, 94, 63], left: '#8a5e3f', right: '#6b4630', leftHi: '#a97a55', rightHi: '#8a5e3f' }, 'ctr');
      add({ x: -3.7, z: wz + 0.4, zc: wz + 2.5, key: -3.7 - 0.3 - (wz + 2.5), kind: 'counter', spr: counter });
      casters.push({ x0: -4.1 - 2.4, x1: -4.1, z0: wz, z1: wz + 5, h: 2.6 });
      world.warungs.push({ z0: wz, x1: -4.1, fan: kk % 2 === 0, ruko, lapak: blok, seed: kk });
    }
  }
  const nearWarung = (z) => world.warungs.some((w) => z > w.z0 - 3 && z < w.z0 + 8);
  const blocked = (z, x) => inGap(z, 3) || nearJpo(z) || nearHalte(z, x) || (x < 0 && (nearWarung(z) || nearWater(z, 3)));

  // ---------------------------------------------------------------- stacks baked at load: trees (10 sway frames x 3 turns), planters, bollards
  const treeD = getStack('tree'), planD = getStack('planter'), bolD = getStack('bollard'), lamD = getStack('lampion');
  const NF = 10;
  const trees = [0.2, 1.9, 3.6].map((tr) => ({
    frames: Array.from({ length: NF }, (_, f) => bakeStack(treeD, turnOf(treeD, tr), swayFn(treeD, (f / NF) * Math.PI * 2, 27, 2.6, 1, 0.09), 4)),
    shadow: bakeSunShadow(treeD, turnOf(treeD, tr), 0),
  }));
  const plant = [0.4, 2.2].map((tr) => ({ frame: bakeStack(planD, turnOf(planD, tr)), shadow: bakeSunShadow(planD, turnOf(planD, tr)) }));
  const bolSpr = bakeStack(bolD, turnOf(bolD, 0.5)), bolSh = bakeSunShadow(bolD, turnOf(bolD, 0.5));
  const lamSpr = bakeStack(lamD, turnOf(lamD, 0.5)), lamSh = bakeSunShadow(lamD, turnOf(lamD, 0.5));
  let ti = 0;
  const st_trees = (z) => { const t = styleAt(z).trees; return t === undefined ? 1 : t; };
  const putTree = (x, z) => { if (st_trees(z) < hash(Math.floor(z * 3), Math.floor(x), 5)) return; const v = ti++ % 3; add({ x, z, tree: trees[v], phase: rnd() * 10, key: x - z, kind: 'tree', spr: trees[v].frames[0] }); };

  // trees: far pavement (in front of the facades), near ones stand back on the lawn (no canopy ever reaches a lane),
  // plaza groves on the open squares
  for (let z = -20; z < zEnd; z += 21 + rnd() * 6) {
    const st = styleAt(z);
    if (st.groves) continue;
    if (!blocked(z, -5)) putTree(-5.15, z);
  }
  for (let z = -14; z < zEnd; z += 27 + rnd() * 8) {
    const st = styleAt(z);
    if (st.groves) continue;
    if (!blocked(z, 8.6) && !nearCafe(z)) putTree(kitAt(z).nearTreeX || 8.7, z);
  }
  for (let z = -30; z < zEnd; z += 9 + rnd() * 7) {
    if (!styleAt(z).groves) continue;
    if (!inMuseum(z, 2) && !inPark(z)) putTree(-(9 + rnd() * 3.2), z);
    putTree(9 + rnd() * 3.6, z + rnd() * 4);
    if (rnd() < 0.4 && !inPark(z + 5)) putTree(-(7.4 + rnd() * 0.8), z + 5);
  }

  // lamps (flicker handled in the draw), bollards, planters, benches
  let li = 0;
  for (const side of [-1, 1]) {
    for (let z = side < 0 ? 16 : 28; z < zEnd; z += (styleAt(z).lamps || 28)) {
      const st = styleAt(z);
      if (!st.lamps || blocked(z, side * 4.6) || nearWarung(z)) continue;
      const x = side < 0 ? -4.55 : 4.5;
      const bl = level.blend(z), lk = D[bl.w > 0.5 ? bl.b : bl.a].kit;
      if (lk.buildingKind === 'ruko') add({ x, z, key: x - z, kind: 'lamp', spr: lamSpr, shadowSpr: lamSh });       // Glodok: lantern posts
      else add({ x, z, lamp: true, seed: li++, key: x - z, kind: 'lamp', spr: lampSprite(1) });
    }
  }
  for (let z = 6; z < zEnd; z += 3.2) {
    if (plazaAt(z) || blocked(z, -4.05)) continue;
    add({ x: -4.05, z, key: -4.05 - z, kind: 'bol', spr: bolSpr, shadowSpr: bolSh });
  }
  let pi = 0;
  for (let z = 61; z < zEnd; z += 19) { if (!plazaAt(z) && !blocked(z, -5.7)) { const p = plant[pi++ & 1]; add({ x: -5.75, z, key: -5.75 - z, kind: 'plant', spr: p.frame, shadowSpr: p.shadow }); } }
  for (let z = 70; z < zEnd; z += 23) { if (!plazaAt(z)) { const p = plant[pi++ & 1]; add({ x: 6.3, z, key: 6.3 - z, kind: 'plant', spr: p.frame, shadowSpr: p.shadow }); } }
  for (let z = -4; z < zEnd; z += 14) { if (plazaAt(z)) { const p = plant[pi++ & 1]; add({ x: -13.0, z, key: -13 - z, kind: 'plant', spr: p.frame, shadowSpr: p.shadow }); } }
  const bench = [boxProp(0.5, 1.7, 0.42, { ...BENCH }, 'bs'), boxProp(0.12, 1.7, 0.45, { ...BENCH }, 'bb')];
  const putBench = (x, z) => { add({ x, z, key: x - z, kind: 'bench', spr: bench[0] }); add({ x: x + 0.62, z, key: x + 0.62 - z + 0.01, kind: 'bench', spr: bench[1] }); };
  for (let z = 44; z < zEnd; z += 1) {
    const st = styleAt(z);
    if (!st.benches || Math.round(z - 44) % st.benches !== 0 || blocked(z, 6.1) || nearWarung(z)) continue;
    putBench(6.1, z);
  }
  for (const [x, z] of [[-9, 14], [-9, 26], [8.5, 8], [8.5, 30]]) putBench(x, z);
  for (const z of [L - 24, L - 12]) { putBench(-9, z); putBench(8.5, z + 3); }

  // greenery median (Sudirman / Thamrin): low planters along the lawn strip beside the kerb (never a canopy over a lane)
  for (let z = 6; z < zEnd; z += 4.6) {
    const kg = kitAt(z).ground;
    if (!kg || !kg.lawn || styleAt(z).open || nearJpo(z) || nearHalte(z, 1)) continue;
    const p = plant[pi++ & 1], mx = (kg.lawn[0] + kg.lawn[1]) / 2;
    add({ x: mx, z, key: mx - z, kind: 'plant', spr: p.frame, shadowSpr: p.shadow });
  }

  // ---------------------------------------------------------------- Sudirman: the MRT viaduct beside the road, bus shelters, the crane, site hoarding
  for (const dd of level.districts) {
    const v = dd.district.kit.viaduct;
    if (!v) continue;
    for (let z = dd.z0 + v.from, i = 0; z < dd.z0 + v.to; z += VIADUCT.len, i++) {
      const pyl = i % 2 === 0;
      add({ x: VIADUCT.x1, z, zc: z + VIADUCT.len / 2, key: VIADUCT.x1 - VIADUCT.dep / 2 - (z + VIADUCT.len / 2), kind: 'viaduct', make: () => bakeViaductSeg(pyl) });
      casters.push({ x0: VIADUCT.x1 - VIADUCT.dep, x1: VIADUCT.x1, z0: z, z1: z + VIADUCT.len, h: 6.1 });
    }
  }
  for (const pr of level.props) {
    if (pr.id === 'train') world.trains.push({ z: pr.z, dir: pr.dir || 1, state: 'idle', zt: 0, t0: 0 });
    else if (pr.id === 'halte') {
      const far = pr.x < 0, ox = far ? pr.x : pr.x + 1.9;
      add({ x: ox, z: pr.z, zc: pr.z + 2.6, key: ox - 1 - (pr.z + 2.6), kind: 'halte', make: () => bakeHalte(far ? 'far' : 'near') });
      casters.push({ x0: ox - 1.9, x1: ox, z0: pr.z, z1: pr.z + 5.2, h: 2.4 });
      for (let k = 0; k < 3; k++) world.workers.push({ x: far ? pr.x - 0.9 : pr.x + 1.0, z: pr.z + 0.9 + k * 1.3, v: 3 + k * 11, act: 'walk', frame: k & 1, dir: far ? 'b' : 'f', wait: true, helm: false });
    } else if (pr.id === 'crane') {
      add({ x: pr.x, z: pr.z, zc: pr.z + 0.7, key: pr.x - 0.7 - pr.z, kind: 'crane', make: () => bakeCrane() });
      casters.push({ x0: pr.x - 1.4, x1: pr.x, z0: pr.z, z1: pr.z + 1.4, h: 10 });
    } else if (pr.id === 'detour_sign') {
      const sg = bakeSign(['ALIH', 'JALUR'], '#d9822b', PI.ink);
      add({ x: pr.x + 0.9, z: pr.z, key: pr.x + 0.9 - pr.z + 0.2, kind: 'sign', make: () => sg });
    }
  }
  // the detour: hoarding along the far kerb through the construction section, with site workers waving the runners past
  for (const sec of secs) {
    if (sec.style !== 'proyek') continue;
    const tk = level.hazards.filter((h) => h.type === 'tukang').map((h) => h.z);
    const bay = bakeHoardingBay();
    for (let z = sec.z0 + 4; z + 3 <= sec.z1 - 2; z += 3) {
      if (tk.some((tz) => Math.abs(tz - (z + 1.5)) < 4.5) || inGap(z, 1)) continue;
      add({ x: -5.4, z, zc: z + 1.5, key: -5.4 - z - 1.5, kind: 'hoarding', spr: bay });
      casters.push({ x0: -5.55, x1: -5.4, z0: z, z1: z + 3, h: 1.9 });
    }
    for (let z = sec.z0 + 18; z < sec.z1 - 14; z += 31) world.workers.push({ x: -4.85, z, v: 17 + (z | 0) % 9, act: 'fan', dir: 'f', helm: true });
  }
  world.workers.forEach((w) => { w.helm = w.helm !== false; });

  // ---------------------------------------------------------------- Monas finale: flags on both kerbs, drummers, the roundabout monument, the obelisk
  for (let z = 0; z < zEnd; z += 1) {
    const st = styleAt(z), gap = st.flags;
    if (!gap || z % gap !== 0 || nearJpo(z)) continue;
    world.flagPoles.push({ x: -4.2, z, y: 5.4, seed: z }, { x: 4.2, z, y: 5.4, seed: z + 3 });
  }
  for (const sec of secs) {
    if (!D[sec.district].kit.styles[sec.style].drums) continue;
    for (let z = sec.z0 + 10; z < sec.z1 - 6; z += 26) { world.drummers.push({ x: -5.6, z, side: -1, seed: z | 0 }, { x: 5.5, z: z + 13, side: 1, seed: (z | 0) + 5 }); }
  }
  for (const pr of level.props) {
    if (pr.id === 'monument_hi') {
      add({ x: pr.x, z: pr.z, key: pr.x - pr.z, kind: 'monument', make: () => bakeMonument() });
      casters.push({ x0: pr.x - 1, x1: pr.x + 1, z0: pr.z - 1, z1: pr.z + 1, h: 14 });
      for (const [jx, jz2] of MONUMENT.jets) world.jets.push({ x: pr.x + jx, z: pr.z + jz2, y: 0.5, key: pr.x - pr.z + 0.2, seed: world.jets.length });
    } else if (pr.id === 'monas') {
      // the diorama Monas is drawn by the view at a scale that fits the live frame (see IsoView.queueMonas)
      casters.push({ x0: pr.x - 2.3, x1: pr.x + 2.3, z0: pr.z - 2.3, z1: pr.z + 2.3, h: 3.5 });
      world.monas = { x: pr.x, z: pr.z };
    }
  }
  if (park) {
    world.parkGeo = park;
    world.park = buildPark({ P: park, add, casters, world, rnd, putTree: (x, z) => putTree(x, z), putBench, lampSprite });
    // keep the Monas plaza clear of pavement furniture
    for (let i = statics.length - 1; i >= 0; i--) { const s2 = statics[i]; if ((s2.kind === 'plant' || s2.kind === 'bol') && Math.abs(s2.z - park.mz) < 6 && s2.x > -7) statics.splice(i, 1); }
    world.drummers = world.drummers.filter((d) => !(d.x < 0 && Math.abs(d.z - park.mz) < 7));
    void parkFree;
  }
  // the far carriageway: a few cars and buses per lane drive past (visual only; the view moves them relative to the runner)
  for (let i = 0; i < 14; i++) { const r = mulberry32(900 + i); world.traffic.push({ lane: i % 2, kind: ['sedan_white', 'sedan_silver', 'sedan_taxi', 'bis', 'sedan_white', 'sedan_silver', 'sedan_taxi'][i % 7], rel: (i * 17.3) % 120 - 40, v: 12 + r() * 6 }); }

  // the cats' steps on the far pavement (one per district that has the spot free)
  {
    const step = boxProp(0.7, 1.2, 0.3, { top: [215, 190, 150], left: '#e0c294', right: '#b98f60', leftHi: '#fbf3e2', rightHi: '#d0aa77' }, 'step');
    for (const cz of [240, 1010]) {
      if (cz > L - 30 || nearWarung(cz) || hasSign(cz, 6) || inGap(cz, 3)) continue;
      add({ x: -5.4, z: cz, key: -5.4 - cz, kind: 'step', spr: step }); world.cats.push({ x: -5.75, z: cz + 0.3, y: 0.3 });
    }
  }

  // ---------------------------------------------------------------- lantern lines across the street (Glodok)
  {
    let k = 0;
    for (let z = 4; z < L - 10;) {
      const bl = level.blend(z);
      const kit = D[bl.w > 0.35 ? bl.b : bl.a].kit, sec = secAt(z);
      const st = bl.w > 0.35 && bl.a !== bl.b ? kit.styles[kit.entryStyle || sec.style] : kit.styles[sec.style];
      const gap = st && st.lanterns;
      if (!gap || inGap(z, 2.5) || inMuseum(z, 0) || inTemple(z, 0) || hasSign(z, 5) || (templeLm && z > templeLm.z - 1)) { z += 3; continue; }
      world.lanternLines.push({ z, xa: -6.35, ya: 5.5 + (k % 3) * 0.25, xb: 5.9, yb: 5.4, sag: 5 + (k % 2) * 2, n: 4 + (k % 3), seed: k });
      k++; z += gap;
    }
  }

  // ---------------------------------------------------------------- water stations (pos minum) on the far kerb
  for (const w of level.waters) {
    const f = D[w.district].field || {}, z = w.z;
    const sign = bakeSign(['POS', 'MINUM'], '#2c78a0', PI.white, false);
    add({ x: -4.5, z: z - 1.8, zc: z, key: -4.9 - z, kind: 'water', make: () => bakeWaterTable(3.6) });
    add({ x: -4.4, z: z - 3.2, zc: z - 3.2, key: -4.4 - (z - 3.2) + 0.2, kind: 'sign', make: () => sign });
    casters.push({ x0: -5.3, x1: -4.5, z0: z - 1.8, z1: z + 1.8, h: 0.95 });
    world.waters.push({
      z, crew: [{ x: -5.9, dz: -1.1, v: 11 }, { x: -5.9, dz: 0.2, v: 26 }, { x: -5.9, dz: 1.4, v: 35 }],
      milling: Array.from({ length: 8 }, (_, i) => ({ x: [-3.5, -3.2, -4.1, -3.65][i % 4] - (i > 3 ? 0.5 : 0), dz: -6 + i * 1.6, ph: i * 1.7, look: lookFor(900 + w.z * 3 + i, f) })),
    });
  }

  // ---------------------------------------------------------------- Tanah Abang: parked motorbike rows and bunting across the street
  {
    const inCross = (z, pad) => (level.crossings || []).some(([a, b]) => z > a - pad && z < b + pad);
    const names = ['scooter_red', 'scooter_teal', 'scooter_orange', 'scooter_white', 'scooter_red', 'scooter_white'];
    const baked = names.map((nm, i) => { const d = getStack(nm); if (!d) return null; const turn = turnOf(d, headingOf(1, 0.14 * ((i % 3) - 1))); return { spr: bakeStack(d, turn), shadow: bakeSunShadow(d, turn) }; });
    let sk = 0;
    for (const s of secs) {
      const st = D[s.district].kit.styles[s.style], kit = D[s.district].kit;
      if (kit.buildingKind !== 'blok' || !st.scooters || !baked[0]) continue;
      for (let z = s.z0 + 6; z < s.z1 - 8; z += 13 + (sk % 3) * 4) {
        if (hash(Math.floor(z), 3, 91) > st.scooters || blocked(z, -5.5) || inCross(z, 6) || hasSign(z, 6) || nearWarung(z + 2)) { sk++; continue; }
        const n = 3 + (sk % 4);
        for (let i = 0; i < n; i++) {
          const b = baked[(sk + i * 2) % baked.length], zz = z + i * 0.82 + hash(sk, i, 5) * 0.12;
          add({ x: -5.3 - hash(sk, i, 8) * 0.25, z: zz, key: -5.3 - zz, kind: 'scooter', spr: b.spr, shadowSpr: b.shadow });
        }
        casters.push({ x0: -6.3, x1: -4.6, z0: z, z1: z + n * 0.82, h: 1.1 });
        sk++;
      }
    }
    // bunting (rows of pennants in market colours) across the street
    let bk = 0;
    for (let z = 10; z < L - 10;) {
      const bl = level.blend(z), kit = D[bl.w > 0.35 ? bl.b : bl.a].kit, sec = secAt(z);
      const st = kit.styles[bl.w > 0.35 && bl.a !== bl.b ? (kit.entryStyle || sec.style) : sec.style], gap = st && st.bunting;
      if (!gap || !(kit.buildingKind === 'blok' || kit.bunting) || inGap(z, 2.5) || hasSign(z, 5) || inJpo(z, 6) || (level.crossings || []).some(([a, b]) => z > a - 4 && z < b + 4)) { z += 3; continue; }
      world.buntingLines.push({ z, xa: -6.2, ya: 6.6 + (bk % 3) * 0.3, xb: 6.0, yb: 6.0, sag: 6 + (bk % 2) * 2, n: 6 + (bk % 4), seed: bk, pal: kit.buntingPal || null });
      bk++; z += gap;
    }
  }

  // ---------------------------------------------------------------- authored props: signs, gateways and the finish arch
  const signs = {};
  const signOf = (di, which) => {
    const key = di + which;
    if (signs[key]) return signs[key];
    const sc = D[di].kit.shortcut;
    return (signs[key] = which === 'go'
      ? bakeSign(sc ? sc.lines : ['JALAN', 'PINTAS'], sc ? sc.bg : '#2f6b4a')
      : bakeSign(['TURUN'], '#8a3a2e', PI.white, false));
  };
  const strips = {};
  for (const p of level.props) {
    if (p.id === 'sign_shortcut') add({ x: p.x + 2.4, z: p.z, key: p.x + 2.4 - p.z + 0.2, kind: 'sign', make: () => signOf(p.district, 'go') });
    else if (p.id === 'sign_turun') add({ x: p.x + 1.6, z: p.z, key: p.x + 1.6 - p.z + 0.2, kind: 'sign', make: () => signOf(p.district, 'down') });
    else if (p.id === 'finish_arch') { const ak = D[p.district].kit.finishArch || 'arch'; world.arch = { z: p.z, strips: strips[ak] = strips[ak] || bakeFinishArch(ak), hx: ak === 'big' ? 4.6 : 4.1 }; }
  }
  // overhead shop boards (Glodok) share the banner's geometry; the banners are baked per art/text on first use
  const banners = new Map();
  world.bannerFor = (h) => {
    const art = h.art || 'cloth', text = h.text || 'KOTA TUA 5K', key = art + text;
    let b = banners.get(key);
    if (!b) { b = { strips: art === 'awning' ? bakeAwningSign(text) : art === 'terpal' ? bakeTerpalSign(text) : art === 'cfd' ? bakeCfdBanner(text) : bakeBanner(), hx: 3.7 }; banners.set(key, b); }
    return b;
  };
  for (const g of level.gateways) {
    const gw = D[g.district].gateway;
    if (gw) world.gateways.push({ z: g.z, strips: bakeWelcome({ ...gw, look: D[g.district].id }), hx: gw.hx || 5.2 });
  }

  // ---------------------------------------------------------------- the raised walkways
  world.decks = level.decks.map((d) => {
    const n = Math.ceil((d.z1 - d.z0) / DECK_SEG);
    const dk = { ...d, n, segs: new Array(n).fill(null), bake: (i) => (dk.segs[i] = dk.segs[i] || bakeDeckSegment(d, i)) };
    casters.push({ x0: d.x0, x1: d.x1, z0: d.z0, z1: d.z0 + d.ramp, h: d.h * 0.5 });
    casters.push({ x0: d.x0, x1: d.x1, z0: d.z0 + d.ramp, z1: d.z1, h: d.h });
    return dk;
  });
  world.deck = world.decks[0] || null;

  // lion-dance troupes: the drummers wait at the kerb the lion comes from
  for (const h of level.hazards) if (h.type === 'lion') world.troupes.push({ z: h.z, side: h.from, x: h.from * 5.2 });

  // ---------------------------------------------------------------- ground + actors
  const sections = secs.map((sc) => ({ z0: sc.z0, z1: sc.z1, index: sc.index, style: sc.style, district: sc.district, pave: D[sc.district].kit.styles[sc.style].paving, open: !!D[sc.district].kit.styles[sc.style].open }));
  world.ground = new Ground({
    sections, sets: D.map((d) => d.kit.ground), blends: level.transitions.map((t) => ({ z0: t.z0, z1: t.z1, from: t.from, to: t.to })),
    casters, gaps, crossings: level.crossings || [], finishZ: level.finishZ, length: L, park,
  });
  world.actors = makeActors(level, L);
  world.trees = trees;
  statics.sort((a, b) => a.key - b.key);
  return world;
}
