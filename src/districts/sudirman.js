// District 4: Jalan Jenderal Sudirman. The business boulevard: glass and concrete towers with lit lobbies, wide tree-lined pavements,
// the elevated MRT viaduct running overhead beside the road (with trains passing), pedestrian bridges (JPO) over the carriageway,
// bus shelters (halte), Car Free Day banners and cyclists, and a construction detour with a crane and site workers.
// Plain data, same shape as tanahabang.js. The eight sections add up to 1140 m (about 120 s at the speed ramp).
//
// Encounters (all telegraphed, all readable at a glance):
//   bis    - a BRT bus pulls out of its halte: blinker + an air-brake hiss, then it cuts into the next lane
//   sepeda - a Car Free Day cyclist rolls along his lane at an easy pace: overtake him
//   tukang - two site workers carry a plank across the road after a whistle (they reach the danger lane when the runner does)
//   barrier + cones - the construction detour: two lanes fenced off, the cones funnel you into the free one
//   deck 'skywalk' - the elevated walkway on the right lane (coins and a clean run above the ground traffic)
const coins = (lane, at, n, step = 2, extra = {}) => ({ type: 'coins', lane, at, n, step, ...extra });
const esteh = (lane, at, h = 0.7) => ({ type: 'esteh', lane, at, h });
const goreng = (lane, at, h = 0.7) => ({ type: 'gorengan', lane, at, h });

export const CHUNKS = [
  {
    name: 'gerbang', label: 'Gerbang Sudirman', length: 120, style: 'boulevard', crowd: 0.5, peds: 5,
    items: [
      coins(0, 14, 5),
      { type: 'cone', lane: -1, at: 40 }, coins(-1, 32, 7, 2, { arc: 1.3 }),
      { type: 'sepeda', lane: 1, at: 74 }, coins(0, 62, 6), goreng(0, 82),
      { type: 'crate', lane: 0, at: 102 }, coins(1, 94, 5), esteh(-1, 110),
    ],
  },
  {
    name: 'halte', label: 'Halte Bus', length: 150, style: 'halte', crowd: 0.5, peds: 5,
    items: [
      { type: 'prop', id: 'halte', x: -5.0, at: 64 }, { type: 'prop', id: 'halte', x: 5.75, at: 110 },
      { type: 'crate', lane: 1, at: 22 }, coins(-1, 14, 6),
      // the bus waiting at its halte pulls out and cuts into the runner's lane: blinker and air brakes first
      { type: 'bis', lane: -1, to: 0, at: 72, gap: 38 }, coins(1, 64, 7), coins(-1, 84, 4),
      { type: 'sign_low', at: 112, art: 'cfd', text: 'CAR FREE DAY' }, coins(0, 102, 6, 2, { h: 0.55 }), esteh(0, 124),
      { type: 'cone', lane: 0, at: 142 },
    ],
  },
  {
    // a pedestrian bridge crosses over the road in the middle of this section; nothing sits on the 22 m the span hides
    name: 'jpo', label: 'JPO Sudirman', length: 140, style: 'jpo', crowd: 0.5, peds: 5,
    items: [
      { type: 'prop', id: 'jpo_bridge', x: 0, at: 54 },
      coins(0, 8, 5), { type: 'sepeda', lane: -1, at: 22 }, esteh(1, 30),
      { type: 'zigzag', lane: 1, to: 0, at: 44, gap: 16 },
      coins(1, 80, 6), { type: 'pelari', lane: 0, at: 90 }, coins(-1, 84, 5),
      { type: 'puddle', lane: 1, at: 108 }, { type: 'cone', lane: 0, at: 124 }, coins(-1, 108, 5, 2, { arc: 1.2 }), { type: 'crate', lane: -1, at: 136 },
    ],
  },
  {
    name: 'tangga', label: 'Jalur Elevated', length: 140, style: 'jpo', crowd: 0.5, peds: 3,
    items: [
      { type: 'prop', id: 'sign_shortcut', x: 4.5, at: 0 },
      { type: 'prop', id: 'sign_shortcut', x: 4.1, at: 7 },
      coins(1, 0, 6, 2),
      { type: 'deck', at: 12, length: 90, kind: 'skywalk' },      // ramp 12..18, walkway to 102
      coins(1, 12, 4, 2), coins(1, 20, 14, 2.5, { h: 0.7 }), esteh(1, 46), goreng(1, 62), coins(1, 68, 14, 2.5), esteh(1, 98),
      { type: 'prop', id: 'sign_turun', x: 4.0, at: 96 },
      // ground lanes, for runners who stay down
      { type: 'crate', lane: 0, at: 38 }, coins(-1, 30, 5), { type: 'sepeda', lane: -1, at: 58 },
      { type: 'puddle', lane: 0, at: 78 }, { type: 'cone', lane: -1, at: 90 },
      { type: 'kram', lane: 0, at: 112 },
      coins(0, 118, 3), { type: 'cone', lane: 0, at: 134 },
    ],
  },
  {
    // the MRT viaduct is overhead for the whole section; two trains pass (the first overtakes the runner from behind)
    name: 'mrt', label: 'Jalur MRT', length: 160, style: 'mrt', crowd: 0.45, peds: 3,
    items: [
      { type: 'prop', id: 'train', x: 0, at: 6, dir: 1 }, { type: 'prop', id: 'train', x: 0, at: 96, dir: -1 },
      coins(0, 10, 6), { type: 'rombongan', lane: -0.5, at: 36 },
      coins(1, 28, 5),
      { type: 'bis', lane: 1, to: 0, at: 80, gap: 38 }, coins(-1, 72, 6), coins(1, 90, 4),
      { type: 'selfie', lane: -1, at: 118 }, coins(1, 108, 6), esteh(0, 112),
      { type: 'cone', lane: 0, at: 144 }, { type: 'crate', lane: 1, at: 144 }, coins(-1, 136, 5),
    ],
  },
  {
    // the detour: the site fence takes two lanes, a cone line funnels the runner, the crane swings overhead
    name: 'proyek', label: 'Proyek Pembangunan', length: 170, style: 'proyek', crowd: 0.2, peds: 2,
    items: [
      { type: 'prop', id: 'crane', x: -10.5, at: 80 }, { type: 'prop', id: 'detour_sign', x: -5.0, at: 14 },
      { type: 'cone', lane: 1, at: 12 }, { type: 'cone', lane: 1, at: 28 }, coins(-1, 4, 5),
      { type: 'barrier', lane: 1, at: 42 }, { type: 'barrier', lane: 0, at: 42 }, coins(-1, 34, 7),
      { type: 'cone', lane: 0, at: 64 }, { type: 'cone', lane: 1, at: 64 }, coins(-1, 56, 4),
      { type: 'tukang', from: -1, danger: -1, at: 100 }, coins(0, 92, 4), coins(1, 108, 5),
      { type: 'barrier', lane: -1, at: 140 }, { type: 'barrier', lane: 0, at: 140 }, coins(1, 132, 7),
      { type: 'cone', lane: 0, at: 160 }, esteh(1, 150),
    ],
  },
  {
    name: 'cfd', label: 'Car Free Day', length: 140, style: 'cfd', crowd: 0.9, peds: 6,
    items: [
      { type: 'sepeda', lane: 0, at: 22 }, { type: 'sepeda', lane: 1, at: 22 }, coins(-1, 14, 7),
      { type: 'sign_low', at: 52, art: 'cfd', text: 'HARI BEBAS KENDARAAN' }, coins(0, 42, 6, 2, { h: 0.55 }), esteh(0, 64),
      { type: 'water', at: 90, side: -1 }, esteh(-1, 88), esteh(-1, 92),
      { type: 'elbow', lane: 1, at: 74 },
      { type: 'zigzag', lane: -1, to: 0, then: -1, at: 112 }, coins(1, 104, 6),
      { type: 'cone', lane: 1, at: 134 },
    ],
  },
  {
    name: 'sprint', label: 'Sprint Sudirman', length: 120, style: 'boulevard', crowd: 0.6, peds: 4,
    items: [
      { type: 'crate', lane: 0, at: 16 }, { type: 'cone', lane: 1, at: 16 }, coins(-1, 8, 6),
      { type: 'pelari', lane: 0, at: 44 }, coins(1, 38, 5),
      { type: 'bis', lane: 1, to: 0, at: 80, gap: 38 }, coins(-1, 72, 6),
      { type: 'cone', lane: 0, at: 108 }, { type: 'sepeda', lane: -1, at: 108 }, coins(1, 100, 6),
    ],
  },
];

export const SUDIRMAN = {
  id: 'sudirman',
  name: 'Sudirman',
  chunks: CHUNKS,
  shortcut: 'skywalk',
  get length() { return CHUNKS.reduce((n, c) => n + c.length, 0); },
  hazards: ['cone', 'crate', 'barrier', 'sign_low', 'puddle', 'bis', 'sepeda', 'tukang', 'pelari', 'rombongan', 'zigzag', 'selfie', 'kram', 'elbow'],
  field: { density: 20, start: 1.5, hijab: 0.2, cap: 0.3, band: 0.2, stocky: 0.3 },
  ambience: 'sudirman',
  gateway: { kicker: 'SELAMAT DATANG DI', name: 'SUDIRMAN', hx: 6.6 },
  tint: {
    sky: ['#7fb2c0', '#9ec3c2', '#bfd0bc', '#dcd4ac', '#efd29b', '#f6d6a6'],     // a clear late-afternoon: teal-haze fading into gold
    haze: '#d9cfae',
  },
  kit: {
    buildingKind: 'tower',
    setback: 4.6,                                   // the far buildings stand back behind a wide pavement
    nearTreeX: 7.1,                                 // the near trees stay on the pavement (a second carriageway lies beyond)
    signs: ['MENARA SAKTI', 'GRAHA ARTHA', 'WISMA CAHAYA', 'BANGUN TOWER', 'SATRIA PLAZA', 'GRAHA NUSA', 'MENARA JAYA', 'WISMA KARYA'],
    walls: [
      { wall: '#8fa6a8', trim: '#eef0ea' }, { wall: '#b9b2a2', trim: '#f4f0e4' }, { wall: '#6f8f96', trim: '#e6ece8' },
      { wall: '#c8bda4', trim: '#f4f0e4' }, { wall: '#7d8f8a', trim: '#e8ece4' },
    ],
    entryStyle: 'boulevard',
    umbrellas: 0,
    shortcut: { lines: ['JALUR', 'ELEVATED'], bg: '#2f6f64' },
    viaduct: { from: 20, to: 1140 },                  // metres from the start of the district
    traffic: true,                                    // cars and buses on the far carriageway beyond the median
    ground: {
      cob: ['#46494a', '#585b5b', '#6d6f6c'], mortar: '#3a3b3a', pav: ['#aaa595', '#bdb7a5', '#cfc9b6'], pavG: '#8f8a7a',
      kerb: ['#2b2a28', '#ddd8c8'], lane: '#f4f0e2', under: '#55574f', arcade: 4.6, asphalt: true, lawn: [4.45, 5.75], road2: [7.7, 14.2], nearPave: 7.7,
    },
    styles: {
      boulevard: { paving: 'pay', row0: true, cafes: false, stalls: false, groves: false, benches: 0, lamps: 20, laundry: false, lanterns: 0, trees: 0.7, bunting: 0, scooters: 0 },
      halte:     { paving: 'pay', row0: true, cafes: false, stalls: false, groves: false, benches: 0, lamps: 20, laundry: false, lanterns: 0, trees: 0.6, bunting: 0, scooters: 0 },
      jpo:       { paving: 'pay', row0: true, cafes: false, stalls: false, groves: false, benches: 0, lamps: 20, laundry: false, lanterns: 0, trees: 0.6, bunting: 0, scooters: 0 },
      mrt:       { paving: 'pay', row0: true, cafes: false, stalls: false, groves: false, benches: 0, lamps: 24, laundry: false, lanterns: 0, trees: 0.35, bunting: 0, scooters: 0 },
      proyek:    { paving: 'pay', row0: true, cafes: false, stalls: false, groves: false, benches: 0, lamps: 24, laundry: false, lanterns: 0, trees: 0.2, bunting: 0, scooters: 0 },
      cfd:       { paving: 'pay', row0: true, cafes: false, stalls: false, groves: false, benches: 0, lamps: 18, laundry: false, lanterns: 0, trees: 0.6, bunting: 16, scooters: 0 },
      finish:    { paving: 'pay', row0: false, cafes: false, stalls: false, groves: true, benches: 0, lamps: 0 },
    },
  },
};
