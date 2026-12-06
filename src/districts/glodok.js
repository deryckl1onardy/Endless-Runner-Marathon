// District 2: Glodok (Pecinan). The Chinese-Indonesian old trading quarter: narrow shophouses (ruko) with deep covered
// five-foot-ways, red-and-gold shop boards, paper lanterns strung across the street, a temple gate (inspired by the
// Petak Sembilan vihara area, drawn from scratch), herbal and gold shops, hanging laundry and narrow side gangs.
// Plain data, same shape as src/districts/kotatua.js (see the notes there). Section lengths add up to 790 m
// (about 83 s at the game's speed ramp).
import { P } from '../sprites/palette.js';

const coins = (lane, at, n, step = 2, extra = {}) => ({ type: 'coins', lane, at, n, step, ...extra });
const esteh = (lane, at, h = 0.7) => ({ type: 'esteh', lane, at, h });
const goreng = (lane, at, h = 0.7) => ({ type: 'gorengan', lane, at, h });

export const CHUNKS = [
  {
    // the temple gate stands on the far pavement; the first hazards are single and slow
    name: 'gerbang', label: 'Pecinan Glodok', length: 120, style: 'gate', crowd: 0.9, peds: 3,
    items: [
      coins(0, 14, 5),
      { type: 'crate', lane: -1, at: 40 }, coins(-1, 33, 7, 2, { arc: 1.3 }),
      { type: 'kurir', lane: 0, at: 68 }, coins(1, 60, 7), goreng(1, 76),
      { type: 'rombong', lane: 1, at: 96 }, coins(-1, 88, 6), esteh(0, 108),
      { type: 'rombongan', lane: -0.5, at: 116 },                              // a pace group across two lanes: the free lane is the right one
    ],
  },
  {
    name: 'pasar', label: 'Pasar Petak Sembilan', length: 150, style: 'pasar', crowd: 0.6, peds: 4,
    items: [
      { type: 'tumpukan', lane: 0, at: 16 }, { type: 'rombong', lane: -1, at: 16 }, coins(1, 8, 7),
      // a hanging shop board across the road: slide under it
      { type: 'sign_low', at: 54, art: 'awning', text: 'TOKO EMAS' }, coins(0, 44, 6, 2, { h: 0.55 }), esteh(0, 66),
      { type: 'zigzag', lane: -1, to: 0, then: -1, at: 82 },                   // a weaver: head turn and arm swing before each move
      { type: 'kurir', lane: 1, at: 104 }, { type: 'crate', lane: 0, at: 104 }, coins(-1, 96, 7),
      { type: 'puddle', lane: 0, at: 122 }, coins(0, 112, 6, 2, { arc: 1.3 }),
      { type: 'tumpukan', lane: 1, at: 140 }, { type: 'rombong', lane: 0, at: 140 }, coins(-1, 132, 7),
    ],
  },
  {
    name: 'gang', label: 'Gang Kecil', length: 130, style: 'gang', crowd: 0.2, peds: 2,
    items: [
      { type: 'gap', at: 24, len: 4 },
      { type: 'puddle', lane: 0, at: 14 }, coins(0, 8, 5),
      { type: 'puddle', lane: -1, at: 34 }, { type: 'puddle', lane: 1, at: 34 }, coins(0, 28, 5),
    ],
    // crossers always enter from the LEFT kerb: on a portrait phone the right kerb is where the sprint / jump buttons sit
    variants: [   // the lion dance (barongsai): drums first, then the lion crosses the road
      [{ type: 'lion', from: -1, danger: 0, at: 72 }, coins(-1, 64, 4), coins(1, 80, 4)],
      [{ type: 'lion', from: -1, danger: 1, at: 72 }, coins(-1, 64, 4), coins(0, 80, 4)],
    ],
    tail: [
      { type: 'cone', lane: 0, at: 106 }, { type: 'crate', lane: -1, at: 106 }, coins(1, 98, 6),
      esteh(-1, 124),
    ],
  },
  {
    name: 'emas', label: 'Jalan Toko Emas', length: 120, style: 'emas', crowd: 0.5, peds: 3,
    items: [
      { type: 'sign_low', at: 22, art: 'awning', text: 'TOKO OBAT' }, coins(0, 12, 6, 2, { h: 0.55 }),
      coins(1, 40, 8, 2),
      { type: 'elbow', lane: 1, at: 44 },                                       // a fast runner passes from behind: do not change lane into him
      { type: 'water', at: 82, side: -1 }, esteh(-1, 80), esteh(-1, 84),
      { type: 'pigeons', lane: 0, span: 2, at: 66 },
      coins(-1, 58, 6, 2),
      { type: 'rombong', lane: 1, at: 98 }, { type: 'cone', lane: 0, at: 98 }, coins(-1, 90, 6), goreng(-1, 112),
    ],
  },
  {
    name: 'lorong', label: 'Lorong Pintas', length: 120, style: 'emas', crowd: 0.45, peds: 2,
    items: [
      { type: 'prop', id: 'sign_shortcut', x: 4.5, at: 0 },
      { type: 'prop', id: 'sign_shortcut', x: 4.1, at: 7 },
      coins(1, 0, 6, 2),
      { type: 'deck', at: 12, length: 90, kind: 'arcade' },       // the covered five-foot-way: ramp 12..18, walkway to 102
      coins(1, 12, 4, 2), coins(1, 20, 14, 2.5, { h: 0.7 }), esteh(1, 44), goreng(1, 60), coins(1, 66, 12, 2.5), esteh(1, 98),
      { type: 'prop', id: 'sign_turun', x: 4.0, at: 96 },
      // ground lanes, for runners who stay down
      { type: 'tumpukan', lane: 0, at: 36 }, coins(-1, 30, 5), { type: 'cone', lane: -1, at: 60 },
      { type: 'puddle', lane: 0, at: 76 }, { type: 'crate', lane: -1, at: 90 },
      coins(0, 108, 4),
    ],
  },
  {
    name: 'sprint', label: 'Sprint Glodok', length: 150, style: 'street', crowd: 0.5, peds: 2,
    items: [
      { type: 'kurir', lane: 0, at: 14 }, { type: 'crate', lane: 1, at: 14 }, coins(-1, 8, 6),
      { type: 'sign_low', at: 38, art: 'awning', text: 'KOPI TIAM' }, coins(0, 28, 6, 2, { h: 0.55 }),
      { type: 'rombong', lane: 0, at: 62 }, { type: 'rombong', lane: 1, at: 62 }, goreng(-1, 62), coins(-1, 54, 6),
      { type: 'tumpukan', lane: -1, at: 86 }, { type: 'crate', lane: 1, at: 86 }, coins(0, 78, 6),
    ],
    variants: [
      [{ type: 'lion', from: -1, danger: 0, at: 112 }, coins(-1, 104, 4), coins(1, 120, 4)],
      [{ type: 'lion', from: -1, danger: 1, at: 112 }, coins(0, 104, 4), coins(-1, 120, 4)],
    ],
    tail: [
      { type: 'cone', lane: 0, at: 138 }, coins(1, 130, 6),
    ],
  },
];

// the temporary finish (until Tanah Abang / Sudirman / Monas exist): the same arch as Kota Tua's
export const FINISH = {
  name: 'finish', label: 'Garis Finish', length: 50, style: 'finish', crowd: 1.0, peds: 0,
  items: [{ type: 'finish', at: 0 }, coins(0, -14, 5)],
};

export const GLODOK = {
  id: 'glodok',
  name: 'Glodok',
  chunks: CHUNKS,
  finish: FINISH,
  shortcut: 'arcade',
  get length() { return CHUNKS.reduce((n, c) => n + c.length, 0); },
  hazards: ['cone', 'crate', 'sign_low', 'puddle', 'pigeons', 'rombong', 'tumpukan', 'kurir', 'lion', 'rombongan', 'zigzag', 'elbow'],
  field: { density: 16, start: 1.8, hijab: 0.1, cap: 0.3, band: 0.2, stocky: 0.3 },
  ambience: 'glodok',
  // street banner hung across the road where the district begins
  gateway: { kicker: 'SELAMAT DATANG DI', name: 'GLODOK' },
  tint: {
    sky: ['#c4603f', '#d4704a', '#e0825a', '#eb9a6c', '#f2b583', '#f7cfa0'],     // the golden hour a few degrees redder
    haze: '#eb9a6c',
  },
  kit: {
    buildingKind: 'ruko',
    signs: ['TOKO EMAS', 'TOKO OBAT', 'JAMU', 'KOPI TIAM', 'BAKPAO', 'KUE KERING', 'SINAR JAYA', 'TOKO MAS', 'UNTUNG', 'TEH KOPI'],
    // wall colours of the shophouses (lantern red, old gold, cream, pale jade) and of the hazy rows behind
    walls: [
      { wall: '#d9a24b', trim: '#fbf3e2' }, { wall: '#c24a3a', trim: '#e4c58e' }, { wall: '#efe2c8', trim: '#c24a3a' },
      { wall: '#9dae8a', trim: '#fbf3e2' }, { wall: '#d4a06a', trim: '#7a3c36' },
    ],
    landmark: { id: 'temple', z: 34 },
    entryStyle: 'gate',
    umbrellas: 0.5,
    shortcut: { lines: ['LORONG', 'PINTAS'], bg: '#8a2a22' },
    ground: {
      cob: ['#62514c', '#7a6860', '#917e75'], mortar: '#3f2f2b', pav: ['#a85a3c', '#c0704a', '#d68a5e'], pavG: '#8f4a32',
      kerb: ['#8a2a22', '#e8c27a'], lane: '#f0dca8', under: '#4d3023', arcade: 1.9,
    },
    styles: {
      gate:   { paving: 'pay', row0: true, cafes: false, stalls: false, groves: false, benches: 0, lamps: 18, laundry: true, lanterns: 15, trees: 0.25 },
      pasar:  { paving: 'pay', row0: true, cafes: true,  stalls: true,  groves: false, benches: 0, lamps: 20, laundry: true, lanterns: 12, trees: 0.2 },
      gang:   { paving: 'pay', row0: true, cafes: true,  stalls: false, groves: false, benches: 0, lamps: 24, laundry: true, lanterns: 9, dense: true, shells: true, trees: 0.1 },
      emas:   { paving: 'pay', row0: true, cafes: true,  stalls: false, groves: false, benches: 0, lamps: 18, laundry: true, lanterns: 13, trees: 0.25 },
      street: { paving: 'pay', row0: true, cafes: true,  stalls: false, groves: false, benches: 0, lamps: 20, laundry: true, lanterns: 14, trees: 0.25 },
      finish: { paving: 'pay', row0: false, cafes: false, stalls: false, groves: true, benches: 0, lamps: 0 },
    },
  },
};
