// Same golden-hour Kota Tua palette as the main game, plus the three quiet extras the iso scene needs
// (blue-grey bajaj canvas, window glass, shadow tint). Nothing else new: no purple, no blue-black.
import { P, hexToRgb } from '../sprites/palette.js';
export { hexToRgb };
export const PI = {
  ...P,
  canvas: '#7b8f98', canvasHi: '#9bb0b6', canvasDk: '#5a6c78',
  glass: '#a9d6cf', glassDk: '#3d6a66',
  shadow: [112, 82, 98],            // multiplied onto lit ground inside sun shadows (warm plum-brown)
  haze: '#f4bd77',
};
export const rgb = (hex) => hexToRgb(hex);
export function mul(hex, f) { const [r, g, b] = hexToRgb(hex); return [Math.min(255, r * f) | 0, Math.min(255, g * f) | 0, Math.min(255, b * f) | 0]; }
export function css(c) { return `rgb(${c[0]},${c[1]},${c[2]})`; }
