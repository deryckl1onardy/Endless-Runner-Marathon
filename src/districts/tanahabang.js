// District 3: Tanah Abang, the textile market quarter. Multi-storey market blocks stacked with cloth, hijab and garments,
// porters (kuli panggul) with huge sacks, handcarts, PKL stalls under blue tarpaulin, rows of parked motorbikes, angkot stops,
// and a JPO (pedestrian skybridge) over the road as the landmark. Everything is drawn from scratch (src/iso/tanahabang.js).
// Plain data, same shape as glodok.js. Section lengths add up to 860 m.
//
// Encounters (all telegraphed, all readable at a glance):
//   crowd  - shoppers gather at the LEFT kerb, a whistle / murmur cue, then cross on the zebra in a wave that reaches its danger
//            lane exactly when the runner does
//   angkot - a minibus pulls out of its stop: blinker, then it cuts into the next lane (like the bajaj, but long)
//   kuli / troli - a porter under a sack and a cloth handcart, both rolling slowly along their lane
//   rakkain - a rack of cloth rolls: low, jump it;  sign_low (terpal) - a blue tarp hung across the road: slide under
//   deck 'jpo' - the loading deck / JPO stair landing on the right lane: a raised walkway with coins
const coins = (lane, at, n, step = 2, extra = {}) => ({ type: 'coins', lane, at, n, step, ...extra });
const esteh = (lane, at, h = 0.7) => ({ type: 'esteh', lane, at, h });
const goreng = (lane, at, h = 0.7) => ({ type: 'gorengan', lane, at, h });

export const CHUNKS = [
  {
    name: 'gerbang', label: 'Gerbang Tanah Abang', length: 110, style: 'blok', crowd: 0.8, peds: 4,
    items: [
      coins(0, 14, 5),
      { type: 'rakkain', lane: -1, at: 40 }, coins(-1, 32, 7, 2, { arc: 1.3 }),
      { type: 'tumpukan', lane: 0, at: 68 }, coins(1, 60, 7), goreng(1, 78),
      { type: 'rakkain', lane: 1, at: 94 }, coins(-1, 86, 6), esteh(0, 104),
      { type: 'pelari', lane: 0, at: 26 },
    ],
  },
  {
    name: 'pasar', label: 'Pasar Kain', length: 150, style: 'pasar', crowd: 0.7, peds: 5,
    items: [
      { type: 'rakkain', lane: 0, at: 16 }, { type: 'kurir', lane: 1, at: 16 }, coins(-1, 8, 7),
      // a tarpaulin hung across the road between two stalls: slide under it
      { type: 'sign_low', at: 54, art: 'terpal', text: 'GROSIR KAIN' }, coins(0, 44, 6, 2, { h: 0.55 }), esteh(0, 66),
      { type: 'kuli', lane: 1, at: 96 }, coins(-1, 88, 7), goreng(0, 108),
      { type: 'rakkain', lane: -1, at: 124 }, { type: 'rakkain', lane: 0, at: 124 }, coins(1, 116, 7), { type: 'cone', lane: 1, at: 140 },
    ],
  },
  {
    // the JPO crosses the road at the middle of this section
    name: 'kolong', label: 'Kolong JPO', length: 140, style: 'kolong', crowd: 0.6, peds: 4,
    items: [
      coins(0, 10, 5), { type: 'rakkain', lane: 1, at: 28 }, esteh(-1, 40),
      { type: 'selfie', lane: 0, at: 48 },
      // the angkot waiting at its stop pulls out and cuts in front of the runner: blinker first
      { type: 'angkot', lane: -1, to: 0, at: 72, gap: 34 }, coins(1, 64, 7), coins(-1, 80, 4),
      { type: 'puddle', lane: 0, at: 106 }, coins(0, 98, 5, 2, { arc: 1.2 }), { type: 'tumpukan', lane: 1, at: 126 }, coins(-1, 118, 6),
    ],
  },
  {
    name: 'seberang', label: 'Penyeberangan Ramai', length: 150, style: 'seberang', crowd: 0.9, peds: 3,
    items: [
      coins(1, 6, 6), { type: 'rakkain', lane: -1, at: 22 },
    ],
    // crossers always enter from the LEFT kerb: on a portrait phone the right kerb is where the sprint / jump buttons sit
    variants: [
      [{ type: 'crowd', from: -1, danger: 0, at: 62 }, coins(-1, 54, 4), coins(1, 70, 5), { type: 'crowd', from: -1, danger: -1, at: 112 }, coins(0, 104, 4), coins(1, 120, 4)],
      [{ type: 'crowd', from: -1, danger: -1, at: 62 }, coins(0, 54, 4), coins(1, 70, 5), { type: 'crowd', from: -1, danger: 0, at: 112 }, coins(1, 104, 4), coins(-1, 120, 4)],
    ],
    tail: [
      { type: 'cone', lane: 0, at: 140 }, coins(1, 132, 5),
      { type: 'elbow', lane: -1, at: 96 }, { type: 'water', at: 28, side: -1 }, esteh(-1, 26), esteh(-1, 30),
    ],
  },
  {
    name: 'tangga', label: 'Tangga JPO', length: 130, style: 'kolong', crowd: 0.5, peds: 3,
    items: [
      { type: 'prop', id: 'sign_shortcut', x: 4.5, at: 0 },
      { type: 'prop', id: 'sign_shortcut', x: 4.1, at: 7 },
      coins(1, 0, 6, 2),
      { type: 'deck', at: 12, length: 84, kind: 'jpo' },        // ramp 12..18, landing to 96
      coins(1, 12, 4, 2), coins(1, 20, 14, 2.5, { h: 0.7 }), esteh(1, 44), goreng(1, 60), coins(1, 66, 12, 2.5), esteh(1, 92),
      { type: 'prop', id: 'sign_turun', x: 4.0, at: 90 },
      // ground lanes, for runners who stay down
      { type: 'rakkain', lane: 0, at: 36 }, coins(-1, 30, 5), { type: 'kuli', lane: -1, at: 58 },
      { type: 'puddle', lane: 0, at: 76 }, { type: 'rakkain', lane: -1, at: 90 },
      { type: 'kram', lane: 0, at: 104 },
      coins(0, 108, 4), { type: 'cone', lane: 0, at: 124 },
    ],
  },
  {
    name: 'bongkar', label: 'Bongkar Muat', length: 130, style: 'bongkar', crowd: 0.6, peds: 3,
    items: [
      { type: 'troli', lane: 0, at: 22 }, { type: 'rakkain', lane: 1, at: 22 }, coins(-1, 14, 6),
      { type: 'sign_low', at: 52, art: 'terpal', text: 'KAIN METERAN' }, coins(0, 42, 6, 2, { h: 0.55 }), esteh(0, 64),
      { type: 'kuli', lane: -1, at: 86 }, { type: 'kurir', lane: 1, at: 86 }, coins(0, 78, 6), goreng(0, 100),
      { type: 'tumpukan', lane: 0, at: 114 }, { type: 'rakkain', lane: 1, at: 114 }, coins(-1, 106, 6),
    ],
  },
  {
    name: 'sprint', label: 'Sprint Tanah Abang', length: 132, style: 'blok', crowd: 0.7, peds: 3,
    items: [
      { type: 'rakkain', lane: 0, at: 16 }, { type: 'crate', lane: 1, at: 16 }, coins(-1, 8, 6),
      { type: 'zigzag', lane: 1, to: 0, then: 1, at: 40 },
      { type: 'angkot', lane: 1, to: 0, at: 70, gap: 34 }, coins(-1, 62, 6), coins(1, 78, 4),
      { type: 'rombongan', lane: -0.5, at: 98 },
      { type: 'rakkain', lane: -1, at: 114 }, { type: 'tumpukan', lane: 0, at: 114 }, coins(1, 106, 6),
      { type: 'cone', lane: 1, at: 130 },
    ],
  },
];

// the temporary finish (until Sudirman / Monas exist): the same arch as before
export const FINISH = {
  name: 'finish', label: 'Garis Finish', length: 50, style: 'finish', crowd: 1.0, peds: 0,
  items: [{ type: 'finish', at: 0 }, coins(0, -14, 5)],
};

export const TANAH_ABANG = {
  id: 'tanahabang',
  name: 'Tanah Abang',
  chunks: CHUNKS,
  finish: FINISH,
  shortcut: 'jpo',
  get length() { return CHUNKS.reduce((n, c) => n + c.length, 0); },
  hazards: ['cone', 'crate', 'sign_low', 'puddle', 'tumpukan', 'kurir', 'rakkain', 'angkot', 'kuli', 'troli', 'crowd', 'pelari', 'rombongan', 'zigzag', 'selfie', 'kram', 'elbow'],
  field: { density: 18, start: 1.5, hijab: 0.34, cap: 0.16, band: 0.14, stocky: 0.32 },
  ambience: 'tanahabang',
  gateway: { kicker: 'SELAMAT DATANG DI', name: 'TANAH ABANG', hx: 6.6 },
  tint: {
    sky: ['#b9743f', '#c9854a', '#d8975a', '#e5a96c', '#efbd82', '#f6d29f'],     // a dustier, later amber than Glodok
    haze: '#e5a96c',
  },
  kit: {
    buildingKind: 'blok',
    signs: ['GROSIR KAIN', 'BUSANA MUSLIM', 'JILBAB', 'BATIK', 'SERAGAM', 'MUKENA', 'KAOS', 'TEXTILE', 'GAMIS', 'ANEKA KAIN'],
    // wall colours of the market blocks (washed concrete, sand, terracotta, pale sage) and of the hazy rows behind
    walls: [
      { wall: '#e0d3b8', trim: '#fbf3e2' }, { wall: '#d9a07a', trim: '#f3e2c4' }, { wall: '#c9c4a8', trim: '#f3ede0' },
      { wall: '#e8cf9a', trim: '#fbf3e2' }, { wall: '#bfa58c', trim: '#efe2c8' },
    ],
    landmark: { id: 'jpo', z: 300 },
    entryStyle: 'blok',
    umbrellas: 0.25,
    shortcut: { lines: ['TANGGA', 'JPO'], bg: '#2f6f64' },
    ground: {
      cob: ['#4c4844', '#5c5752', '#716b64'], mortar: '#3a3733', pav: ['#a39a88', '#b8ae9a', '#ccc2ac'], pavG: '#857b6a',
      kerb: ['#2b2a28', '#e9c441'], lane: '#efe9d8', under: '#4a4136', arcade: 0, asphalt: true, nearPave: 14.5,
    },
    styles: {
      blok:     { paving: 'pay', row0: true, cafes: false, stalls: false, groves: false, benches: 0, lamps: 20, laundry: false, lanterns: 0, trees: 0.12, bunting: 18, scooters: 0.5, tabs: false },
      pasar:    { paving: 'pay', row0: true, cafes: true,  stalls: true,  groves: false, benches: 0, lamps: 22, laundry: false, lanterns: 0, trees: 0.08, bunting: 12, scooters: 0.85, dense: true },
      kolong:   { paving: 'pay', row0: true, cafes: false, stalls: true,  groves: false, benches: 0, lamps: 20, laundry: false, lanterns: 0, trees: 0.1,  bunting: 22, scooters: 0.6 },
      seberang: { paving: 'pay', row0: true, cafes: true,  stalls: false, groves: false, benches: 0, lamps: 18, laundry: false, lanterns: 0, trees: 0.1,  bunting: 20, scooters: 0.4 },
      bongkar:  { paving: 'pay', row0: true, cafes: true,  stalls: true,  groves: false, benches: 0, lamps: 24, laundry: false, lanterns: 0, trees: 0.05, bunting: 14, scooters: 0.7, dense: true, shells: true },
      finish:   { paving: 'pay', row0: false, cafes: false, stalls: false, groves: true, benches: 0, lamps: 0 },
    },
  },
};
