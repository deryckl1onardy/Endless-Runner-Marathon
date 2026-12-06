// Viewport -> internal resolution. The internal SHORT side is max(235, shortCss / 3.2); the long side follows the aspect.
// k = CSS px per internal px (>= 1, about 3.2 on a big window, ~1.6 on a phone); W/H are rounded UP so the display canvas
// (W * k by H * k CSS px) always covers the window: there are never letterbox bands (at most one internal px is cropped).
import { MIN_SHORT, PX_PER_ART } from './cfg.js';

export const MAX_LONG = 1200;                       // ultrawide cap (internal px) so the bake ranges stay valid

export function computeView(vw, vh) {
  const short = Math.min(vw, vh), long = Math.max(vw, vh);
  const is = Math.max(MIN_SHORT, short / PX_PER_ART);            // internal short side
  let k = short / is;
  let il = long / k;
  if (il > MAX_LONG) { il = MAX_LONG; k = long / il; }
  const portrait = vh >= vw;
  const W = Math.ceil((portrait ? short / k : long / k) - 1e-6), H = Math.ceil((portrait ? long / k : short / k) - 1e-6);
  return { W, H, k };
}
