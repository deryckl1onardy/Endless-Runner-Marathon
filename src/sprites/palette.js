// One cohesive golden-hour Jakarta palette. Darks are warm brown-black, never slate.
export const P = {
  // sky ramp (top -> horizon haze)
  sky0: '#d9894f', sky1: '#e59857', sky2: '#eeaa63', sky3: '#f4bd77', sky4: '#f8cf92', sky5: '#fbdfb0',
  cloudHi: '#fde8cc', cloudMid: '#f8c39a', cloudLo: '#ec9d74',
  // roofs + colonial walls
  roofHi: '#d9784a', roof: '#b95a33', roofDk: '#8d3f25',
  wallHi: '#fbf3e2', wall: '#efe2c8', wallSh: '#d4bf9d', wallDk: '#ad9573',
  ochre: '#e4c58e', ochreSh: '#c9a56d',
  shutter: '#4f7d4b', shutterDk: '#335a37', shutterHi: '#6c9a5c',
  // ground
  cobHi: '#9a8f9c', cob: '#82778a', cobLo: '#6a5f70', mortar: '#4e4249',
  payHi: '#e0c294', pay: '#cfa977', payLo: '#b98f60',
  kerbLt: '#f3e8d2', kerbDk: '#8c5a3c',
  grass: '#6f8f3c', grassDk: '#58792f',
  // greens + blossom
  leafHi: '#86a843', leaf: '#548530', leafDk: '#34602c', leafDeep: '#20402a',
  pinkHi: '#f58db4', pink: '#dc4f8a', pinkDk: '#a82f64',
  // accents
  orange: '#ea8420', orangeDk: '#b45a16', red: '#d63a2f', yellow: '#f2c52f', teal: '#2fa896', gold: '#ffe2a0',
  // darks + skin + metal
  ink: '#2b1a14', brown: '#4d3023', trunk: '#6b4630', trunkHi: '#8a5e3f',
  skinHi: '#d49462', skin: '#b97848', skinDk: '#8f5733',
  maroon: '#5b2a2a', maroonHi: '#7a3c36',
  iron: '#43352d', ironHi: '#6a5648',
  white: '#fff8ea',
  // far-layer silhouettes (atmospheric, warm)
  farHi: '#e6bd92', farMid: '#d3a07b', farLo: '#c08a69',
};

export function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Packed little-endian ABGR for Uint32Array views over ImageData.
export function u32(hex, f = 1) {
  const [r, g, b] = hexToRgb(hex);
  return (255 << 24) | (Math.min(255, Math.round(b * f)) << 16) | (Math.min(255, Math.round(g * f)) << 8) | Math.min(255, Math.round(r * f));
}
