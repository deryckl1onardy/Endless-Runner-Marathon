// District 5 (the finale): Jalan M.H. Thamrin -> Bundaran HI -> Medan Merdeka -> the MONAS finish. A flag-lined avenue that opens
// out: the Selamat Datang monument and its fountain ring beside the road, then the Monas obelisk (gold flame) growing on the
// skyline until it stands next to the course, dense crowds, drummers, and a fair final sprint of mixed runner blockers.
// Plain data, same shape as sudirman.js. The chunks add up to 790 m; the finish chunk (70 m) closes the route.
//
// Encounters: the crossing crowd (a zebra wave from the left kerb), and the field's own runners as blockers
// (pelari / rombongan / zigzag / selfie / kram / elbow), all telegraphed like in the earlier districts.
const coins = (lane, at, n, step = 2, extra = {}) => ({ type: 'coins', lane, at, n, step, ...extra });
const esteh = (lane, at, h = 0.7) => ({ type: 'esteh', lane, at, h });
const goreng = (lane, at, h = 0.7) => ({ type: 'gorengan', lane, at, h });

export const CHUNKS = [
  {
    name: 'thamrin', label: 'Jalan Thamrin', length: 130, style: 'avenue', crowd: 0.7, peds: 4,
    items: [
      coins(0, 12, 5), { type: 'cone', lane: 1, at: 34 }, coins(-1, 26, 7, 2, { arc: 1.3 }),
      { type: 'pelari', lane: 0, at: 60 }, coins(1, 52, 6), goreng(1, 72),
      { type: 'crate', lane: -1, at: 90 }, { type: 'cone', lane: 0, at: 90 }, coins(1, 82, 6),
      { type: 'sepeda', lane: 1, at: 114 }, coins(-1, 104, 6), esteh(0, 120),
    ],
  },
  {
    name: 'thamrin2', label: 'Bendera Merah Putih', length: 130, style: 'avenue', crowd: 0.8, peds: 4,
    items: [
      { type: 'water', at: 22, side: -1 }, esteh(-1, 20), esteh(-1, 24), coins(0, 6, 4),
      { type: 'zigzag', lane: 1, to: 0, at: 52, gap: 16 }, coins(-1, 44, 6), coins(1, 62, 4),
      { type: 'selfie', lane: -1, at: 84 }, coins(1, 74, 6),
      { type: 'sign_low', at: 108, art: 'cfd', text: 'JAKARTA MARATHON' }, coins(0, 98, 6, 2, { h: 0.55 }), goreng(0, 120),
    ],
  },
  {
    // Bundaran HI: the roundabout with the Selamat Datang monument stands on the right of the road (x 12) for the whole section
    name: 'bundaran', label: 'Bundaran HI', length: 140, style: 'bundaran', crowd: 0.9, peds: 5,
    items: [
      { type: 'prop', id: 'monument_hi', x: 13.5, at: 62 },
      coins(1, 6, 5),
      { type: 'crate', lane: 0, at: 26 }, coins(-1, 18, 6), esteh(1, 34),
      { type: 'kram', lane: 1, at: 56 }, coins(-1, 48, 4), coins(0, 64, 5),
      { type: 'elbow', lane: -1, at: 88 }, coins(1, 80, 6),
      { type: 'cone', lane: 0, at: 118 }, { type: 'cone', lane: 1, at: 118 }, coins(-1, 110, 7), goreng(-1, 130),
    ],
  },
  {
    name: 'merdeka', label: 'Medan Merdeka', length: 140, style: 'merdeka', crowd: 0.9, peds: 5,
    items: [
      { type: 'prop', id: 'monas', x: -8.0, at: 70 },
      coins(0, 8, 5), { type: 'rombongan', lane: -0.5, at: 36 }, coins(1, 28, 5),
      { type: 'crowd', from: -1, danger: 0, at: 82 }, coins(-1, 74, 4), coins(1, 90, 5),
      { type: 'pelari', lane: 1, at: 112 }, { type: 'cone', lane: -1, at: 112 }, coins(0, 104, 6), esteh(0, 128),
    ],
  },
  {
    name: 'tugu', label: 'Tugu Monas', length: 130, style: 'merdeka', crowd: 1.0, peds: 5,
    items: [
      coins(1, 6, 6), { type: 'cone', lane: 0, at: 26 }, { type: 'crate', lane: -1, at: 26 }, coins(1, 20, 5),
      { type: 'zigzag', lane: -1, to: 0, then: -1, at: 52 }, coins(1, 44, 6), esteh(1, 62),
      { type: 'sepeda', lane: 0, at: 78 }, coins(-1, 70, 6), coins(1, 86, 4),
      { type: 'selfie', lane: 1, at: 104 }, coins(-1, 96, 6), goreng(0, 118),
    ],
  },
  {
    // the final sprint: mixed blockers, every one telegraphed, none stacked on another (fair at 11 m/s)
    name: 'sprint', label: 'Sprint Terakhir', length: 120, style: 'finale', crowd: 1.0, peds: 5,
    items: [
      { type: 'pelari', lane: 0, at: 16 }, coins(-1, 8, 6),
      { type: 'zigzag', lane: 1, to: 0, then: 1, at: 44 }, coins(-1, 36, 6),
      { type: 'rombongan', lane: -0.5, at: 74 }, coins(1, 66, 5), esteh(1, 82),
      { type: 'kram', lane: 0, at: 96 }, { type: 'cone', lane: 1, at: 96 }, coins(-1, 88, 6),
      { type: 'cone', lane: 0, at: 114 }, coins(1, 108, 5),
    ],
  },
];

// the finish: the big FINISH 42.195 KM gantry at 14 m, then the run-out through the crowd
export const FINISH = {
  name: 'finish', label: 'Garis Finish', length: 70, style: 'finish', crowd: 1.0, peds: 0,
  items: [{ type: 'finish', at: 14 }, coins(0, 0, 5, 2)],
};

export const MONAS = {
  id: 'monas',
  name: 'Monas',
  chunks: CHUNKS,
  finish: FINISH,
  shortcut: 'skywalk',
  get length() { return CHUNKS.reduce((n, c) => n + c.length, 0); },
  hazards: ['cone', 'crate', 'sign_low', 'sepeda', 'crowd', 'pelari', 'rombongan', 'zigzag', 'selfie', 'kram', 'elbow'],
  field: { density: 26, start: 1.5, hijab: 0.2, cap: 0.2, band: 0.2, stocky: 0.3 },
  ambience: 'monas',
  gateway: { kicker: 'MENUJU MONAS', name: 'THAMRIN', hx: 6.6 },
  tint: {
    sky: ['#79aeb8', '#96c0bc', '#b6d0b4', '#d6d8a8', '#ecd698', '#f6dcaa'],      // the clearest, brightest sky of the route
    haze: '#d9d2ae',
  },
  kit: {
    buildingKind: 'tower',
    setback: 4.6,
    nearTreeX: 7.1,
    signs: ['BANK NEGARA', 'MENARA INDO', 'GRAHA BANGSA', 'WISMA MERDEKA', 'PLAZA NUSANTARA', 'GRAHA TAMAN', 'MENARA PERSADA', 'WISMA KOTA'],
    walls: [
      { wall: '#a9b5ac', trim: '#f1f0e6' }, { wall: '#c8bda4', trim: '#f4f0e4' }, { wall: '#8aa3a4', trim: '#e8ece6' },
      { wall: '#d3c6a8', trim: '#f4f0e4' }, { wall: '#93a89a', trim: '#e8ece4' },
    ],
    entryStyle: 'avenue',
    umbrellas: 0,
    bunting: true,                                   // pennants across the avenue, like a race day
    buntingPal: ['#d63a2f', '#f4f0e2'],
    finishArch: 'big',
    shortcut: { lines: ['JALUR', 'ELEVATED'], bg: '#2f6f64' },
    ground: {
      cob: ['#4a4c4a', '#5b5e5b', '#707370'], mortar: '#3a3b3a', pav: ['#b2ad9b', '#c4bfac', '#d4cfbb'], pavG: '#948f7e',
      kerb: ['#2b2a28', '#ddd8c8'], lane: '#f4f0e2', under: '#58594f', arcade: 4.6, asphalt: true, lawn: [4.45, 5.75], nearPave: 7.7,
    },
    styles: {
      avenue:   { paving: 'pay', row0: true, cafes: false, stalls: false, groves: false, benches: 0, lamps: 18, laundry: false, lanterns: 0, trees: 0.6, bunting: 20, scooters: 0, flags: 7 },
      bundaran: { paving: 'pay', row0: true, cafes: false, stalls: false, groves: false, benches: 0, lamps: 18, laundry: false, lanterns: 0, trees: 0.5, bunting: 20, scooters: 0, flags: 7, roundabout: true },
      merdeka:  { paving: 'pay', row0: false, cafes: false, stalls: false, groves: true, benches: 0, lamps: 18, laundry: false, lanterns: 0, trees: 0.8, bunting: 18, scooters: 0, flags: 6, open: true },
      finale:   { paving: 'pay', row0: false, cafes: false, stalls: false, groves: true, benches: 0, lamps: 14, laundry: false, lanterns: 0, trees: 0.8, bunting: 16, scooters: 0, flags: 5, open: true, drums: true },
      finish:   { paving: 'pay', row0: false, cafes: false, stalls: false, groves: true, benches: 0, lamps: 0, flags: 5, open: true, drums: true },
    },
  },
};
