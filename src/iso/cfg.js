// Isometric (2:1 dimetric) camera + shared constants for the diorama prototype.
// World: x lateral (+x = the runner's right = screen down-right), z forward along the road (= screen up-right),
// y up, all in metres. screen = ((x + z) * S, (x - z) * S / 2 - y * HM).
//
// Numbers (derived once, used everywhere):
//   S   = 12 px per metre along each ground axis (screen dx); the ground distance scale is S*sqrt(2) = 16.97 art px/m.
//   SQ  = 0.5   stack squash  = sin(30 deg): a 2:1 dimetric ground is a similarity (S*sqrt2) followed by a 0.5 squash,
//   SP  = 0.866 stack spacing = cos(30 deg): so one slice (1/16.97 m) lifts 0.866 px, HM = 16.97 * 0.866 = 14.7 px per metre of height.
export const S = 12;
export const SQ = 0.5;
export const SP = Math.cos(Math.PI / 6);
export const PPM = S * Math.SQRT2;
export const HM = PPM * SP;
export const XMIN = -22, XMAX = 22;           // ground slab, lateral extent
export const EDGE_T = 26;                     // px thickness of the slab's near edge
export const ROAD = { half: 3.3, kerb: 0.55, lane: 2.2 };
// Internal resolution follows the viewport (see viewport.js): the SHORT side is max(MIN_SHORT, shortCss / PX_PER_ART), the long
// side follows the aspect, so a big window shows more of the world instead of bigger pixels. Nothing reads a fixed W or H.
export const MIN_SHORT = 235;
export const PX_PER_ART = 3.2;
// runner's feet on screen (fraction of live W / H). Portrait: x 0.24 sliding to 0.08 as speed climbs 8 -> 11 m/s, y 0.78.
// Landscape: lower-left (0.28, 0.70) sliding to 0.15, so the road ahead (to the upper right) gets the extra width.
// The anchor is a function of the aspect, blended continuously between the two.
export const SPEED_SPAN = [8, 11];
// `lift` (0..1) is the landscape framing lift: while a tall landmark (the MRT train, the Monas) is near, the runner's feet ease
// down the frame (and a little right) so the landmark has room above the road. It is a no-op in portrait, which has the height.
export const LIFT = { y: 0.2, x: 0.2 };
export function anchorFor(sp, W, H, lift = 0) {
  const land = clamp((W / H - 0.9) / 0.5, 0, 1), l = land * clamp(lift, 0, 1);
  return { x: lerp(lerp(0.24, 0.28, land), lerp(0.08, 0.15, land), sp) + LIFT.x * l, y: lerp(0.78, 0.70, land) + LIFT.y * l };
}
// where the idling runner stands on the title screen: centre-left in portrait, left of the menu column in landscape
export function menuAnchor(W, H) {
  const land = clamp((W / H - 0.9) / 0.5, 0, 1);
  return { x: lerp(0.40, 0.27, land), y: lerp(0.50, 0.64, land) };
}

// world sun: the light travels toward +x and +z (it comes from screen-left), so shadows fall to screen-right.
// shadow offset (m) per metre of height, and the same thing in art px per stack slice (screen dx, dy)
export const SUN = { kx: 0.42, kz: 0.28, sdx: 0.49, sdy: 0.05 };

export const proj = (x, z, y = 0) => [(x + z) * S, (x - z) * S * 0.5 - y * HM];
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const TAU = Math.PI * 2;
export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
