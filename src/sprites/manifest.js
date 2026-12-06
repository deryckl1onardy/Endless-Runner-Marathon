// Game-side data for every sprite id. Art can be swapped freely; scale comes from worldHeight
// (metres for the full frame height), so replaced sheets keep their on-screen size.
// anchor: fraction of the frame that sits on the world point. snap: render at an integer
// pixel multiple of native size (crisp hero sprite). screen: backdrop piece, not a billboard.
const A = { x: 0.5, y: 1 };
import { CFG } from '../config.js';
const cam = CFG.cam, T = (cam.pitchDeg * Math.PI) / 180;
// the 68px runner frame renders at exactly 1x where the runner stands (68px ~ 1.75m + headroom)
const RUNNER_H = (CFG.runner.frameH * (cam.back * Math.cos(T) + cam.height * Math.sin(T))) / cam.F;

const runnerTags = ['run', 'idle', 'lane_l', 'lane_r', 'jump_up', 'jump_air', 'fall', 'land', 'slide', 'sprint', 'stumble', 'exhausted', 'finish'];

export const MANIFEST = {
  ...Object.fromEntries(runnerTags.map((t) => [`runner_${t}`, { sheet: 'runner', tag: t, anchor: A, worldHeight: RUNNER_H, snap: true }])),

  museum:        { sheet: 'kotatua', tag: 'museum',        anchor: A, worldHeight: 7.0 },
  colonial_wall: { sheet: 'kotatua', tag: 'colonial_wall', anchor: A, worldHeight: 5.0 },
  warung:        { sheet: 'kotatua', tag: 'warung',        anchor: A, worldHeight: 4.4 },
  lamp:          { sheet: 'kotatua', tag: 'lamp',          anchor: A, worldHeight: 6.0 },
  lamp_flicker:  { sheet: 'kotatua', tag: 'lamp_flicker',  anchor: A, worldHeight: 6.0 },
  bollard:       { sheet: 'kotatua', tag: 'bollard',       anchor: A, worldHeight: 1.0 },
  tree:          { sheet: 'kotatua', tag: 'tree',          anchor: A, worldHeight: 8.0 },
  bougainvillea: { sheet: 'kotatua', tag: 'bougainvillea', anchor: A, worldHeight: 2.9 },
  bench:         { sheet: 'kotatua', tag: 'bench',         anchor: A, worldHeight: 1.3 },

  // review fix: tall facades, big canopies, the landmark museum, far second row
  museum_landmark: { sheet: 'kotatua', tag: 'museum_landmark', anchor: A, worldHeight: 18.0 },
  colonial3:     { sheet: 'kotatua', tag: 'colonial3',     anchor: A, worldHeight: 12.5 },
  colonial3b:    { sheet: 'kotatua', tag: 'colonial3b',    anchor: A, worldHeight: 12.5 },
  colonial2:     { sheet: 'kotatua', tag: 'colonial2',     anchor: A, worldHeight: 9.6 },
  colonial2b:    { sheet: 'kotatua', tag: 'colonial2b',    anchor: A, worldHeight: 9.6 },
  tree_big:      { sheet: 'kotatua', tag: 'tree_big',      anchor: A, worldHeight: 12.0 },
  far_block_a:   { sheet: 'kotatua', tag: 'far_block_a',   anchor: A, worldHeight: 24.0 },
  far_block_b:   { sheet: 'kotatua', tag: 'far_block_b',   anchor: A, worldHeight: 19.2 },
  finish_arch:   { sheet: 'kotatua', tag: 'finish_arch',   anchor: A, worldHeight: 6.55 },
  near_canopy:   { sheet: 'kotatua', tag: 'canopy_near',   anchor: { x: 0, y: 0 }, screen: true },
  near_lamp:     { sheet: 'kotatua', tag: 'lamp_near',     anchor: { x: 1, y: 1 }, screen: true },
  near_bougain:  { sheet: 'kotatua', tag: 'bougain_near',  anchor: { x: 1, y: 1 }, screen: true },

  // hazards (obstacles sheet), ~32 px per metre; sign_low 30 px/m so the bar bottom sits at 1.1 m
  cone:      { sheet: 'obstacles', tag: 'cone',    anchor: A, worldHeight: 0.81 },
  crate:     { sheet: 'obstacles', tag: 'crate',   anchor: A, worldHeight: 0.88 },
  barrier:   { sheet: 'obstacles', tag: 'barrier', anchor: A, worldHeight: 1.5 },
  sign_low:  { sheet: 'obstacles', tag: 'sign_low', anchor: A, worldHeight: 2.4 },
  puddle:    { sheet: 'obstacles', tag: 'puddle',  anchor: { x: 0.5, y: 0.5 }, worldHeight: 0.55 },
  sign_shortcut: { sheet: 'obstacles', tag: 'sign_shortcut', anchor: A, worldHeight: 3.0 },
  sign_turun:    { sheet: 'obstacles', tag: 'sign_turun',    anchor: A, worldHeight: 3.0 },

  bajaj_run:     { sheet: 'vehicles', tag: 'bajaj_run',     anchor: A, worldHeight: 2.1, fps: 8 },
  bajaj_blink_l: { sheet: 'vehicles', tag: 'bajaj_blink_l', anchor: A, worldHeight: 2.1 },
  bajaj_blink_r: { sheet: 'vehicles', tag: 'bajaj_blink_r', anchor: A, worldHeight: 2.1 },
  moto_run:      { sheet: 'vehicles', tag: 'moto_run',      anchor: A, worldHeight: 1.55, fps: 12 },
  cart:          { sheet: 'vehicles', tag: 'cart',          anchor: A, worldHeight: 1.8, fps: 6 },

  // pickups: anchor at the centre, y is the pickup's centre height
  coin:     { sheet: 'pickups', tag: 'coin',     anchor: { x: 0.5, y: 0.5 }, worldHeight: 0.55 },
  esteh:    { sheet: 'pickups', tag: 'esteh',    anchor: { x: 0.5, y: 0.5 }, worldHeight: 0.9 },
  gorengan: { sheet: 'pickups', tag: 'gorengan', anchor: { x: 0.5, y: 0.5 }, worldHeight: 0.7 },

  cheer:  { sheet: 'crowd', tag: 'cheer',  anchor: A, worldHeight: 1.85 },
  cheer2: { sheet: 'crowd', tag: 'cheer2', anchor: A, worldHeight: 1.85 },
  cheer3: { sheet: 'crowd', tag: 'cheer3', anchor: A, worldHeight: 1.5 },
  vendor: { sheet: 'crowd', tag: 'vendor',  anchor: A, worldHeight: 1.9 },
  walk:   { sheet: 'crowd', tag: 'walk',    anchor: A, worldHeight: 1.8 },
  walk2:  { sheet: 'crowd', tag: 'walk2',   anchor: A, worldHeight: 1.75 },
  pigeon_peck: { sheet: 'crowd', tag: 'pigeon_peck', anchor: A, worldHeight: 0.4 },
  pigeon_fly:  { sheet: 'crowd', tag: 'pigeon_fly',  anchor: { x: 0.5, y: 0.5 }, worldHeight: 1.0 },

  bd_monas:  { sheet: 'backdrop', tag: 'monas',  anchor: { x: 0.5, y: 1 }, screen: true },
  bd_towers: { sheet: 'backdrop', tag: 'towers', anchor: { x: 0, y: 1 },   screen: true },
};
