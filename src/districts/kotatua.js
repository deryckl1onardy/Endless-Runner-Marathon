// District 1: Kota Tua (the old Batavia square and its streets). A district is plain data:
//   { id, name, chunks, hazards, kit, tint }
// chunks : the authored section list (a chunk is {name, label, length, style, crowd, peds, items, variants?, tail?}).
//          Item offsets (`at`) are metres from the chunk start, lanes are -1 / 0 / 1.
// hazards: the hazard mix this district uses (what the level builder, validator and art kit must support).
// kit    : how the ISOMETRIC diorama dresses each section style (see src/iso/world.js). The classic perspective
//          game ignores it and dresses sections from `style` alone.
// tint   : palette hooks (sky ramp, haze) so later districts can change the light without touching the code.
//
// Section timeline of the isometric tuning (speed 8 -> 9.5 m/s over 75 s, sprint x1.15 capped at 11 m/s):
// printed by `window.__game.timeline()`.
import { CFG } from '../config.js';

const coins = (lane, at, n, step = 2, extra = {}) => ({ type: 'coins', lane, at, n, step, ...extra });
const esteh = (lane, at, h = 0.7) => ({ type: 'esteh', lane, at, h });
const goreng = (lane, at, h = 0.7) => ({ type: 'gorengan', lane, at, h });

export const CHUNKS = [
  {
    name: 'start_square', label: 'Taman Fatahillah', length: 90, style: 'plaza', crowd: 1.0, peds: 2,
    scenery: { clearFar: [[12, 58]] },
    items: [
      { type: 'prop', id: 'museum_landmark', x: -8.4, at: 31 },
      coins(0, 30, 6), coins(1, 52, 6), coins(-1, 72, 5),
    ],
  },
  {
    name: 'first_hazards', label: 'Rintangan Pertama', length: 90, style: 'plaza', crowd: 0.35, peds: 2,
    items: [
      // a cone, alone, with a coin arc that teaches the jump
      { type: 'cone', lane: 0, at: 12 },
      coins(0, 6, 7, 2, { arc: 1.3 }),
      coins(0, 36, 4),
      { type: 'water', at: 74, side: -1 }, esteh(-1, 72), esteh(-1, 76),
    ],
    variants: [   // a barrier, alone: the open lane carries the reward
      [{ type: 'barrier', lane: 0, at: 56 }, coins(1, 50, 8, 2)],
      [{ type: 'barrier', lane: 1, at: 56 }, coins(0, 50, 8, 2)],
      [{ type: 'barrier', lane: -1, at: 56 }, coins(0, 50, 8, 2)],
    ],
  },
  {
    name: 'street_market', label: 'Pasar Kota Tua', length: 150, style: 'market', crowd: 0.55, peds: 3,
    items: [
      { type: 'crate', lane: 0, at: 18 }, goreng(0, 18, 2.05),                 // gorengan hangs over the crate
      coins(-1, 34, 5),
      { type: 'pelari', lane: 0, at: 38 },                                  // a slow jogger, alone: change lane to pass him
      { type: 'crate', lane: 1, at: 56 }, coins(1, 50, 7, 2, { arc: 1.3 }),
      { type: 'crate', lane: -1, at: 76 }, { type: 'crate', lane: 0, at: 76 }, goreng(0, 76, 2.05), coins(1, 70, 5),
      // low sign across the road: slide under it
      { type: 'sign_low', at: 108 }, coins(0, 98, 6, 2, { h: 0.55 }), esteh(0, 118),
      { type: 'crate', lane: 1, at: 134 }, coins(1, 128, 7, 2, { arc: 1.3 }),
    ],
  },
  {
    name: 'alley', label: 'Gang Sempit', length: 160, style: 'alley', crowd: 0.15, peds: 2,
    items: [
      { type: 'puddle', lane: 0, at: 15 }, coins(0, 9, 7, 2, { arc: 1.3 }),
      { type: 'puddle', lane: -1, at: 40 }, { type: 'puddle', lane: 1, at: 40 }, coins(0, 34, 5),
    ],
    // crossers always enter from the LEFT kerb: on a portrait phone the right kerb is where the sprint / jump buttons sit
    variants: [   // the motorcycle: it waits at the kerb revving, then cuts across
      [{ type: 'moto', from: -1, danger: 0, at: 66 }, coins(-1, 60, 4), coins(1, 72, 4)],
      [{ type: 'moto', from: -1, danger: 1, at: 66 }, coins(-1, 60, 4), coins(0, 72, 4)],
    ].concat([]),
    // common tail of the chunk (appended to every variant)
    tail: [
      { type: 'selfie', lane: 1, at: 82 },                                  // flash, then he stops dead
      { type: 'puddle', lane: 0, at: 98 }, { type: 'cone', lane: -1, at: 98 }, coins(1, 92, 6),
      { type: 'bajaj', lane: 1, to: 0, at: 128, gap: 27 }, coins(-1, 124, 8, 2), 
      esteh(-1, 146),
    ],
  },
  {
    name: 'pigeons', label: 'Merpati', length: 70, style: 'street', crowd: 0.3, peds: 2,
    items: [
      coins(1, 12, 8, 2),                              // the coin line runs straight into the flock
      { type: 'kram', lane: -1, at: 22 },               // cramping: limps, then sits down in his lane (jump him)
      { type: 'pigeons', lane: 0, span: 2, at: 44 },
      coins(-1, 36, 6, 2),
    ],
  },
  {
    name: 'shortcut', label: 'Jalan Pintas', length: 110, style: 'street', crowd: 0.4, peds: 2,
    items: [
      { type: 'prop', id: 'sign_shortcut', x: 4.5, at: 0 },
      { type: 'prop', id: 'sign_shortcut', x: 4.1, at: 7 },
      coins(1, 0, 6, 2),                               // trail leads up to the ramp
      { type: 'deck', at: 12, length: 84, kind: 'timber' },           // ramp 12..18, walkway to 96, then a step down
      coins(1, 12, 4, 2), coins(1, 20, 14, 2.5, { h: 0.7 }), esteh(1, 40), goreng(1, 56), coins(1, 62, 12, 2.5), esteh(1, 92),
      { type: 'prop', id: 'sign_turun', x: 4.0, at: 90 },
      // ground lanes, for runners who stay down
      { type: 'crate', lane: 0, at: 34 }, coins(-1, 28, 5), { type: 'cone', lane: -1, at: 56 },
      { type: 'puddle', lane: 0, at: 72 }, { type: 'crate', lane: -1, at: 84 },
      coins(1, 100, 4),
    ],
  },
  {
    name: 'final_sprint', label: 'Sprint Akhir', length: 130, style: 'street', crowd: 0.5, peds: 1,
    items: [
      { type: 'cone', lane: 0, at: 12 }, { type: 'crate', lane: 1, at: 12 }, coins(-1, 6, 6),
      { type: 'sign_low', at: 32 }, coins(0, 24, 5, 2, { h: 0.55 }),
      { type: 'barrier', lane: 0, at: 54 }, { type: 'barrier', lane: 1, at: 54 }, goreng(-1, 54), coins(-1, 46, 5),
      { type: 'gerobak', lane: -1, at: 78 }, { type: 'crate', lane: 1, at: 78 }, coins(0, 70, 6),
      { type: 'bajaj', lane: -1, to: 0, at: 100, gap: 27 }, goreng(1, 100), coins(1, 92, 8),
      { type: 'crate', lane: 0, at: 120 }, coins(0, 112, 7, 2, { arc: 1.3 }),
    ],
  },
];


// the finish chunk is only used when Kota Tua is the LAST district of the route (or played alone, as in /classic.html)
export const FINISH = {
  name: 'finish', label: 'Garis Finish', length: 50, style: 'finish', crowd: 1.0, peds: 0,
  items: [
    { type: 'finish', at: 0 },
    coins(0, -14, 5),
  ],
};

export const KOTA_TUA = {
  id: 'kotatua',
  name: 'Kota Tua',
  chunks: CHUNKS,
  finish: FINISH,
  shortcut: 'timber',
  get length() { return CHUNKS.reduce((n, c) => n + c.length, 0); },
  hazards: ['cone', 'crate', 'barrier', 'sign_low', 'puddle', 'bajaj', 'moto', 'gerobak', 'pigeons', 'pelari', 'selfie', 'kram'],
  // the other marathon runners: ambient field density (runners around the player at any time), headwear / build mix, and a thicker pack at the start
  field: { density: 14, start: 2.2, hijab: 0.12, cap: 0.22, band: 0.18, stocky: 0.3 },
  ambience: 'kotatua',
  tint: {
    sky: ['#d9894f', '#e59857', '#eeaa63', '#f4bd77', '#f8cf92', '#fbdfb0'],     // golden hour
    haze: '#f4bd77',
  },
  kit: {
    buildingKind: 'colonial',
    // ground palette (the Ground bakes whichever set a tile belongs to; transitions swap per tile)
    ground: {
      cob: ['#6a5f70', '#82778a', '#9a8f9c'], mortar: '#4e4249', pav: ['#b98f60', '#cfa977', '#e0c294'], pavG: '#a9825a',
      kerb: ['#d63a2f', '#f3e8d2'], lane: '#f3e8d2', under: '#6a5f70', arcade: 0,
    },
    signs: ['TOKO MAJU', 'KOPI TUA', 'BATIK', 'APOTEK', 'ES TEH', 'WARUNG', 'JAMU', 'KELONTONG'],
    wallSeq: [0, 3, 1, 4, 2, 0, 1, 3],
    landmark: { id: 'museum', z: 4 },                                             // Museum Fatahillah on the start square
    // per section style: what stands on the far side (row0), the pavement, the near-side shells, street life
    styles: {
      plaza:  { paving: 'plaza', row0: false, cafes: false, stalls: false, groves: true,  benches: 34, lamps: 0 },
      market: { paving: 'pay',   row0: true,  cafes: true,  stalls: true,  groves: false, benches: 46, lamps: 24, laundry: true },
      alley:  { paving: 'pay',   row0: true,  cafes: true,  stalls: false, groves: false, benches: 0,  lamps: 30, laundry: true, dense: true, shells: true },
      street: { paving: 'pay',   row0: true,  cafes: true,  stalls: false, groves: false, benches: 52, lamps: 24, laundry: true },
      finish: { paving: 'plaza', row0: false, cafes: false, stalls: false, groves: true,  benches: 0,  lamps: 0 },
    },
  },
};

// the seed-keyed level builder lives in src/game/levels/build.js
