// Kota Tua level (compat wrapper): the district data lives in src/districts/kotatua.js, the builder in build.js.
import { CFG } from '../../config.js';
import { KOTA_TUA } from '../../districts/kotatua.js';
import { buildLevel, timeAtDist, laneX } from './build.js';

export { KOTA_TUA, timeAtDist, laneX };
export const CHUNKS = KOTA_TUA.chunks;
export const buildKotatua = (seed = CFG.seed) => buildLevel(KOTA_TUA, seed);
