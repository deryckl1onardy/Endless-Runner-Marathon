// The marathon route, in running order: Kota Tua -> Glodok -> Tanah Abang -> Sudirman -> Thamrin / Bundaran HI -> Monas (finish).
// Plain data per district (src/districts/<name>.js, same shape as glodok.js) with its art in the iso kit. The last district
// (Monas) keeps its finish chunk and ends the race. The HUD km counter is scaled so that finish reads 42.195 km
// (see game/levels/build.js).
import { KOTA_TUA } from './kotatua.js';
import { GLODOK } from './glodok.js';
import { TANAH_ABANG } from './tanahabang.js';
import { SUDIRMAN } from './sudirman.js';
import { MONAS } from './monas.js';

export const ROUTE = [KOTA_TUA, GLODOK, TANAH_ABANG, SUDIRMAN, MONAS];
