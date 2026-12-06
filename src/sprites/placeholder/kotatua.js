// Code-drawn Kota Tua set. Light comes from the upper-right (the low golden sun).
import { P } from '../palette.js';
import { mk, R, px, blob, outline, text, textW, pack, hash2 } from './draw.js';

// ---- helpers -------------------------------------------------------------------------
function speckle(ctx, x, y, w, h, base, lighter, darker, seed, density = 0.12) {
  R(ctx, base, x, y, w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const r = hash2(x + i + seed * 131, y + j + seed * 17);
    if (r < density * 0.5) px(ctx, darker, x + i, y + j);
    else if (r > 1 - density * 0.5) px(ctx, lighter, x + i, y + j);
  }
}

function tileRoof(ctx, x0, x1, y, h, seed) {
  // terracotta tiles in staggered rows; x0/x1 are functions of the row for the trapezoid
  for (let r = 0; r < h; r++) {
    const a = Math.round(x0(r)), b = Math.round(x1(r));
    const odd = r % 3 === 0;
    R(ctx, odd ? P.roofDk : P.roof, a, y + r, b - a, 1);
    for (let x = a + (r % 2 ? 2 : 0); x < b; x += 4) {
      px(ctx, P.roofHi, x, y + r);
      if (hash2(x, r + seed) > 0.7) px(ctx, P.roofHi, x + 1, y + r);
    }
    px(ctx, P.roofDk, b - 1, y + r);
  }
}

function shutteredWindow(ctx, x, y, w, h, arch = false) {
  R(ctx, P.wallDk, x - 1, y - 1, w + 2, h + 2);
  R(ctx, P.brown, x, y, w, h);
  R(ctx, '#7a5a3a', x + 1, y + 1, w - 2, 2);              // warm glass glint
  const sw = Math.max(3, Math.floor(w / 2));
  for (const sx of [x - sw + 1, x + w - 1]) {
    R(ctx, P.shutter, sx, y, sw, h);
    R(ctx, P.shutterDk, sx, y, 1, h);
    R(ctx, P.shutterHi, sx + sw - 1, y, 1, h);
    for (let yy = y + 2; yy < y + h - 1; yy += 2) R(ctx, P.shutterDk, sx + 1, yy, sw - 2, 1);   // slats
  }
  R(ctx, P.wallHi, x - 1, y + h + 1, w + 2, 1);              // sill
  R(ctx, P.wallSh, x - 1, y + h + 2, w + 2, 1);
  if (arch) { R(ctx, P.wallHi, x - 1, y - 3, w + 2, 1); }
}

// ---- museum facade chunk -------------------------------------------------------------
function museum() {
  const W = 112, H = 84;
  const [c, ctx] = mk(W, H);
  // roof (trapezoid) + central pediment
  tileRoof(ctx, (r) => 14 - r * 0.5, (r) => W - 14 + r * 0.5, 9, 12, 1);
  R(ctx, P.roofDk, 14, 8, W - 28, 1);
  // pediment
  for (let r = 0; r < 14; r++) {
    const half = Math.round(r * 1.45);
    R(ctx, P.wallHi, 56 - half, r, half * 2, 1);
    px(ctx, P.roofDk, 56 - half, r); px(ctx, P.roofDk, 55 + half, r);
  }
  R(ctx, P.roofDk, 36, 14, 40, 2);
  R(ctx, P.roof, 36, 14, 40, 1);
  blob(ctx, 56, 10, 3, 3, (x, y, dx, dy) => (dx + dy < -0.2 ? P.ochre : P.brown));
  // cornice
  R(ctx, P.wallHi, 4, 21, W - 8, 2);
  R(ctx, P.wallSh, 4, 23, W - 8, 2);
  R(ctx, P.wallDk, 4, 25, W - 8, 1);
  // wall body
  speckle(ctx, 6, 26, W - 12, 52, P.wall, P.wallHi, P.wallSh, 2, 0.10);
  R(ctx, P.wallSh, 6, 26, 2, 52);                   // left edge in shade
  R(ctx, P.wallHi, W - 8, 26, 2, 52);               // right edge catches the sun
  // string course between floors
  R(ctx, P.wallHi, 6, 51, W - 12, 2);
  R(ctx, P.wallSh, 6, 53, W - 12, 1);
  // upper windows
  const xs = [16, 36, 56, 76, 96];
  for (const cx of xs) shutteredWindow(ctx, cx - 4, 31, 8, 16);
  // lower windows + arched door
  for (const cx of [16, 36, 76, 96]) shutteredWindow(ctx, cx - 4, 58, 8, 14);
  // door
  R(ctx, P.wallDk, 46, 56, 20, 22, null);
  R(ctx, P.wallHi, 46, 55, 20, 23);
  R(ctx, P.wallSh, 47, 56, 18, 22);
  blob(ctx, 56, 63, 8, 8, (x, y, dx, dy) => (y < 63 ? P.brown : null));
  R(ctx, P.brown, 48, 63, 16, 15);
  R(ctx, '#6e4a2c', 49, 62, 14, 16);
  R(ctx, P.brown, 55, 62, 2, 16);
  for (let y = 64; y < 78; y += 3) { R(ctx, '#85603b', 50, y, 5, 1); R(ctx, '#85603b', 58, y, 5, 1); }
  blob(ctx, 56, 63, 7, 7, (x, y, dx, dy) => (y < 63 ? '#6e4a2c' : null));
  px(ctx, P.gold, 54, 71); px(ctx, P.gold, 58, 71);
  // columns beside the door
  for (const dx of [43, 67]) { R(ctx, P.wallHi, dx, 55, 3, 23); R(ctx, P.wallSh, dx, 55, 1, 23); }
  // plinth + steps
  speckle(ctx, 4, 78, W - 8, 6, P.wallDk, P.wallSh, P.brown, 3, 0.2);
  R(ctx, P.wallSh, 42, 80, 28, 2); R(ctx, P.wallHi, 42, 80, 28, 1);
  R(ctx, P.wallDk, 40, 82, 32, 2);
  outline(c, P.brown);
  return c;
}

// ---- colonial wall chunk -------------------------------------------------------------
function colonialWall() {
  const W = 96, H = 60;
  const [c, ctx] = mk(W, H);
  speckle(ctx, 2, 8, W - 4, 44, P.ochre, P.wallHi, P.ochreSh, 4, 0.12);
  // plaster cracks revealing brick
  for (const [bx, by, bw, bh] of [[8, 38, 9, 6], [70, 14, 7, 5], [44, 44, 10, 5]]) {
    R(ctx, P.roof, bx, by, bw, bh);
    for (let j = 0; j < bh; j += 2) R(ctx, P.roofDk, bx, by + j, bw, 1);
    R(ctx, P.roofHi, bx + 2, by + 1, 2, 1);
  }
  R(ctx, P.ochreSh, 2, 8, 2, 44);
  R(ctx, P.wallHi, W - 4, 8, 2, 44);
  // parapet cap in terracotta
  R(ctx, P.roofHi, 0, 2, W, 2);
  R(ctx, P.roof, 0, 4, W, 3);
  R(ctx, P.roofDk, 0, 7, W, 1);
  for (let x = 1; x < W; x += 4) px(ctx, P.roofDk, x, 5);
  // arched recesses with half-open shutters
  for (const cx of [18, 48, 78]) {
    R(ctx, P.ochreSh, cx - 8, 20, 16, 26);
    blob(ctx, cx, 20, 8, 8, (x, y, dx, dy) => (y < 20 ? P.ochreSh : null));
    R(ctx, P.brown, cx - 6, 22, 12, 24);
    blob(ctx, cx, 22, 6, 6, (x, y) => (y < 22 ? P.brown : null));
    R(ctx, P.shutter, cx - 6, 22, 5, 24); R(ctx, P.shutterDk, cx - 6, 22, 1, 24);
    for (let y = 24; y < 45; y += 2) R(ctx, P.shutterDk, cx - 5, y, 3, 1);
    R(ctx, P.wallHi, cx + 4, 20, 2, 26);
    R(ctx, P.wallHi, cx - 8, 46, 16, 2);
  }
  // plinth
  speckle(ctx, 0, 52, W, 8, P.wallDk, P.wallSh, P.brown, 5, 0.25);
  R(ctx, P.brown, 0, 59, W, 1);
  outline(c, P.brown);
  return c;
}

// ---- warung --------------------------------------------------------------------------
function warung() {
  const W = 60, H = 52;
  const [c, ctx] = mk(W, H);
  // back wall + corrugated roof
  speckle(ctx, 3, 14, 54, 36, P.wall, P.wallHi, P.wallSh, 6, 0.10);
  R(ctx, P.wallSh, 3, 14, 2, 36);
  for (let y = 0; y < 8; y++) {
    const a = 1 + y * 0.2;
    R(ctx, y % 2 ? P.roofDk : P.roof, a, 4 + y, W - 2 * a, 1);
    for (let x = 3; x < W - 3; x += 3) px(ctx, P.roofHi, x, 4 + y);
  }
  R(ctx, P.roofDk, 1, 12, W - 2, 2);
  // sign board
  R(ctx, P.brown, 12, 15, 36, 9);
  R(ctx, P.trunk, 13, 16, 34, 7);
  text(ctx, 'WARUNG', 16, 17, P.gold);
  R(ctx, P.ink, 12, 24, 36, 1);
  // striped awning
  for (let i = 0; i < 15; i++) {
    const col = i % 2 ? P.wallHi : P.orange;
    R(ctx, col, 2 + i * 4, 25, 4, 6);
    R(ctx, i % 2 ? P.wallSh : P.orangeDk, 2 + i * 4, 31, 4, 1);
    px(ctx, col, 3 + i * 4, 32); px(ctx, col, 4 + i * 4, 32);
  }
  // opening + goods
  R(ctx, P.brown, 8, 33, 44, 13);
  R(ctx, P.ink, 8, 33, 44, 2);
  for (let i = 0; i < 6; i++) {                       // fried snacks in trays
    const x = 11 + i * 7;
    R(ctx, P.iron, x, 38, 6, 2);
    px(ctx, P.gold, x + 1, 37); px(ctx, P.orange, x + 2, 36); px(ctx, P.gold, x + 3, 37); px(ctx, P.orange, x + 4, 37);
  }
  R(ctx, P.yellow, 38, 34, 3, 3); px(ctx, P.red, 39, 35);   // hanging snack bags
  R(ctx, P.teal, 44, 34, 3, 3); px(ctx, P.wallHi, 45, 35);
  // counter
  R(ctx, P.trunk, 6, 44, 48, 5);
  R(ctx, P.trunkHi, 6, 44, 48, 1);
  R(ctx, P.brown, 6, 49, 48, 1);
  // crate stack at the side
  R(ctx, P.trunkHi, 53, 38, 6, 6); R(ctx, P.trunk, 53, 40, 6, 1); R(ctx, P.brown, 53, 43, 6, 1);
  outline(c, P.brown);
  return c;
}

// ---- lamp post -----------------------------------------------------------------------
function lamp(glow) {
  const W = 16, H = 72;
  const [c, ctx] = mk(W, H);
  const cx = 8;
  // base
  R(ctx, P.iron, cx - 4, 66, 8, 6); R(ctx, P.ironHi, cx + 1, 66, 3, 6);
  R(ctx, P.iron, cx - 3, 62, 6, 4); R(ctx, P.ironHi, cx + 1, 62, 2, 4);
  R(ctx, P.ink, cx - 5, 70, 10, 2);
  // shaft
  R(ctx, P.iron, cx - 1, 20, 3, 42); R(ctx, P.ironHi, cx + 1, 20, 1, 42);
  R(ctx, P.iron, cx - 2, 40, 5, 2); R(ctx, P.ironHi, cx + 1, 40, 2, 2);   // collar
  // arms
  R(ctx, P.iron, cx - 6, 21, 13, 1); px(ctx, P.iron, cx - 6, 22); px(ctx, P.iron, cx + 6, 22);
  // lantern
  const g = glow ? P.gold : '#e8c27c';
  R(ctx, P.iron, cx - 4, 10, 9, 2);
  R(ctx, P.ironHi, cx + 1, 10, 4, 1);
  R(ctx, g, cx - 3, 12, 7, 8);
  R(ctx, glow ? P.wallHi : P.gold, cx - 1, 13, 3, 6);
  R(ctx, P.ironHi, cx - 4, 12, 1, 8); R(ctx, P.iron, cx + 4, 12, 1, 8);
  R(ctx, P.iron, cx - 4, 20, 9, 2);
  // roof + finial
  for (let i = 0; i < 4; i++) R(ctx, P.iron, cx - 4 + i, 9 - i, 9 - 2 * i, 1);
  R(ctx, P.iron, cx, 4, 1, 3); px(ctx, P.ironHi, cx, 3);
  outline(c, P.ink);
  return c;
}

// ---- bollard -------------------------------------------------------------------------
function bollard() {
  const [c, ctx] = mk(10, 16);
  R(ctx, P.wallHi, 2, 4, 6, 11);
  R(ctx, P.wallSh, 2, 4, 2, 11);
  R(ctx, P.white, 6, 4, 2, 11);
  R(ctx, P.red, 2, 6, 6, 2);
  R(ctx, P.orangeDk, 2, 7, 6, 1);
  R(ctx, P.iron, 2, 3, 6, 2); R(ctx, P.ironHi, 5, 3, 3, 1);
  R(ctx, P.wallDk, 1, 14, 8, 2);
  outline(c, P.ink);
  return c;
}

// ---- tree (rain tree canopy) ---------------------------------------------------------
function tree() {
  const W = 72, H = 96;
  const [c, ctx] = mk(W, H);
  // trunk + branches
  R(ctx, P.trunk, 33, 56, 7, 38);
  R(ctx, P.trunkHi, 37, 56, 3, 38);
  R(ctx, P.brown, 33, 56, 2, 38);
  R(ctx, P.trunk, 30, 90, 13, 4); R(ctx, P.brown, 30, 92, 13, 2);
  for (let i = 0; i < 14; i++) { R(ctx, P.trunk, 33 - i, 60 - Math.floor(i * 0.7), 3, 3); R(ctx, P.trunk, 38 + i, 60 - Math.floor(i * 0.8), 3, 3); }
  // canopy blobs, back to front, lit from the upper right
  const blobs = [
    [22, 40, 20, 16, 0], [50, 38, 20, 16, 0], [36, 28, 24, 18, 0],
    [14, 50, 13, 10, 0], [58, 50, 13, 10, 0], [36, 46, 26, 14, 1],
    [24, 26, 14, 11, 1], [49, 24, 14, 11, 1], [36, 16, 17, 11, 1],
  ];
  blobs.forEach(([bx, by, rx, ry, layer], bi) => {
    blob(ctx, bx, by, rx, ry, (x, y, dx, dy) => {
      const light = -dy * 0.55 + dx * 0.45 + (layer ? 0.18 : -0.1);
      const n = hash2(x + bi * 9, y) * 0.5;
      const v = light + n * 0.5;
      if (dy > 0.55 + n * 0.3) return P.leafDeep;
      if (v > 0.62) return P.leafHi;
      if (v > 0.22) return P.leaf;
      if (v > -0.18) return P.leafDk;
      return P.leafDeep;
    });
  });
  // hanging leaf specks along the lower edge
  for (let i = 0; i < 60; i++) {
    const x = 6 + Math.floor(hash2(i, 5) * 60), y = 44 + Math.floor(hash2(i, 9) * 18);
    if (ctx.getImageData(x, y, 1, 1).data[3] > 0) px(ctx, hash2(i, 3) > 0.5 ? P.leafDk : P.leaf, x, y + 1);
  }
  outline(c, P.leafDeep);
  return c;
}

// ---- bougainvillea bush --------------------------------------------------------------
function bougainvillea() {
  const W = 52, H = 38;
  const [c, ctx] = mk(W, H);
  // terracotta planter wall
  R(ctx, P.roof, 6, 28, 40, 9); R(ctx, P.roofHi, 6, 28, 40, 2); R(ctx, P.roofDk, 6, 35, 40, 2);
  for (let x = 8; x < 46; x += 6) R(ctx, P.roofDk, x, 31, 1, 4);
  const mound = [[14, 20, 13, 11], [38, 20, 13, 11], [26, 14, 17, 12], [8, 26, 7, 6], [44, 26, 7, 6]];
  mound.forEach(([bx, by, rx, ry], bi) => {
    blob(ctx, bx, by, rx, ry, (x, y, dx, dy) => {
      const r = hash2(x + bi * 7, y * 3);
      const light = -dy * 0.5 + dx * 0.4 + r * 0.45;
      if (r > 0.55 && light > -0.15) return light > 0.4 ? P.pinkHi : P.pink;   // blossom clusters
      if (r > 0.80) return P.pinkDk;
      return light > 0.35 ? P.leaf : light > -0.1 ? P.leafDk : P.leafDeep;
    });
  });
  for (let i = 0; i < 22; i++) {                       // loose petals on top
    const x = 8 + Math.floor(hash2(i, 41) * 36), y = 6 + Math.floor(hash2(i, 43) * 16);
    if (ctx.getImageData(x, y, 1, 1).data[3] > 0) px(ctx, i % 3 ? P.pinkHi : P.pink, x, y);
  }
  outline(c, P.leafDeep);
  return c;
}

// ---- bench ---------------------------------------------------------------------------
function bench() {
  const [c, ctx] = mk(30, 20);
  R(ctx, P.iron, 3, 8, 2, 11); R(ctx, P.iron, 25, 8, 2, 11);
  R(ctx, P.ironHi, 4, 8, 1, 11); R(ctx, P.ironHi, 26, 8, 1, 11);
  for (let i = 0; i < 3; i++) { R(ctx, P.trunkHi, 1, 1 + i * 3, 28, 2); R(ctx, P.trunk, 1, 2 + i * 3, 28, 1); }   // back slats
  R(ctx, P.trunkHi, 0, 11, 30, 2); R(ctx, P.trunk, 0, 13, 30, 2); R(ctx, P.brown, 0, 15, 30, 1);              // seat
  R(ctx, P.iron, 2, 16, 3, 3); R(ctx, P.iron, 25, 16, 3, 3);
  outline(c, P.ink);
  return c;
}


// ---- tall colonial facades (review fix: fill the upper screen) -------------------------
function balcony(ctx, x, y, w) {
  R(ctx, P.iron, x, y, w, 1);
  for (let i = 0; i < w; i += 3) R(ctx, P.iron, x + i, y - 4, 1, 4);
  R(ctx, P.iron, x, y - 4, w, 1);
  R(ctx, P.wallSh, x - 1, y + 1, w + 2, 2);
}

// n floors, 3 windows per floor, hipped terracotta roof. tone: 'cream' | 'ochre' | 'white'
function colonial(floors, tone, seed) {
  const W = 92, fh = 30, H = 22 + floors * fh + 8;
  const [c, ctx] = mk(W, H);
  const base = tone === 'ochre' ? P.ochre : tone === 'white' ? P.wallHi : P.wall;
  const lit = tone === 'ochre' ? P.wallHi : P.white, shade = tone === 'ochre' ? P.ochreSh : P.wallSh;
  tileRoof(ctx, (r) => 8 - r * 0.2, (r) => W - 8 + r * 0.2, 4, 14, seed);
  R(ctx, P.roofDk, 6, 3, W - 12, 1);
  R(ctx, P.roofHi, 8, 4, W - 16, 1);
  // dormer
  if (floors > 2) { R(ctx, base, 38, 6, 16, 10); R(ctx, P.brown, 42, 8, 8, 8); R(ctx, P.shutter, 40, 8, 3, 8); R(ctx, P.shutter, 49, 8, 3, 8); R(ctx, P.roofDk, 36, 5, 20, 2); }
  R(ctx, P.wallHi, 3, 18, W - 6, 2); R(ctx, shade, 3, 20, W - 6, 2);
  speckle(ctx, 5, 22, W - 10, floors * fh + 6, base, lit, shade, seed + 1, 0.1);
  R(ctx, shade, 5, 22, 3, floors * fh + 6);
  R(ctx, lit, W - 8, 22, 3, floors * fh + 6);
  for (let f = 0; f < floors; f++) {
    const y = 26 + f * fh;
    for (const cx of [22, 46, 70]) {
      if (f === floors - 1) {                                           // ground floor: arched door / shop opening
        if (cx === 46) { R(ctx, P.wallDk, cx - 8, y + 2, 16, 24); R(ctx, P.brown, cx - 7, y + 3, 14, 23); blob(ctx, cx, y + 6, 7, 5, (x, yy) => (yy < y + 6 ? P.brown : null)); R(ctx, P.shutter, cx - 7, y + 4, 6, 22); R(ctx, P.shutter, cx + 1, y + 4, 6, 22); R(ctx, P.shutterDk, cx, y + 4, 1, 22); }
        else shutteredWindow(ctx, cx - 5, y + 4, 10, 17, true);
      } else shutteredWindow(ctx, cx - 5, y + 3, 10, 16);
    }
    if (f === 1 && floors > 2) balcony(ctx, 12, y + 24, W - 24);
    if (f < floors - 1) { R(ctx, lit, 5, y + fh - 4, W - 10, 1); R(ctx, shade, 5, y + fh - 3, W - 10, 1); }
  }
  speckle(ctx, 3, H - 8, W - 6, 8, P.wallDk, P.wallSh, P.brown, seed + 2, 0.25);
  outline(c, P.brown);
  return c;
}

// the landmark: Museum Fatahillah with a clock cupola and the red-and-white flag
function museumLandmark() {
  const W = 152, H = 168;
  const [c, ctx] = mk(W, H);
  const cx = 76;
  R(ctx, P.brown, cx, 0, 1, 14);                                      // flagpole
  R(ctx, P.red, cx + 1, 1, 12, 3); R(ctx, P.white, cx + 1, 4, 12, 3);
  // cupola dome
  for (let r = 0; r < 14; r++) { const half = Math.round(4 + r * 0.9); R(ctx, r % 3 ? P.roof : P.roofDk, cx - half, 12 + r, half * 2, 1); px(ctx, P.roofHi, cx + half - 3, 12 + r); }
  R(ctx, P.roofDk, cx - 14, 26, 28, 2);
  // clock stage
  R(ctx, P.wallHi, cx - 12, 28, 24, 22); R(ctx, P.wallSh, cx - 12, 28, 3, 22);
  blob(ctx, cx, 38, 7, 7, (x, y, dx, dy) => (dx * dx + dy * dy > 0.7 ? P.brown : P.white));
  R(ctx, P.ink, cx, 33, 1, 5); R(ctx, P.ink, cx, 38, 4, 1);
  R(ctx, P.gold, cx - 10, 45, 4, 4); R(ctx, P.gold, cx + 7, 45, 4, 4);
  R(ctx, P.wallDk, cx - 14, 50, 28, 2);
  // louvred bell stage
  R(ctx, P.wallSh, cx - 10, 52, 20, 12);
  for (let y = 54; y < 63; y += 2) R(ctx, P.brown, cx - 8, y, 16, 1);
  // main roof, wide hipped
  tileRoof(ctx, (r) => 12 - r * 0.3, (r) => W - 12 + r * 0.3, 64, 16, 3);
  R(ctx, P.roofDk, 10, 63, W - 20, 1);
  // pediment
  for (let r = 0; r < 16; r++) { const half = Math.round(r * 1.7); R(ctx, P.wallHi, cx - half, 70 + r, half * 2, 1); px(ctx, P.roofDk, cx - half, 70 + r); px(ctx, P.roofDk, cx + half - 1, 70 + r); }
  blob(ctx, cx, 80, 4, 4, (x, y, dx, dy) => (dx + dy < 0 ? P.ochre : P.brown));
  // cornice + wall
  R(ctx, P.wallHi, 6, 86, W - 12, 3); R(ctx, P.wallSh, 6, 89, W - 12, 2); R(ctx, P.wallDk, 6, 91, W - 12, 1);
  speckle(ctx, 8, 92, W - 16, 66, P.wall, P.wallHi, P.wallSh, 7, 0.1);
  R(ctx, P.wallSh, 8, 92, 3, 66); R(ctx, P.wallHi, W - 12, 92, 3, 66);
  for (const wx of [20, 40, 60, 92, 112, 132]) shutteredWindow(ctx, wx - 4, 98, 8, 18, true);
  R(ctx, P.wallHi, 8, 121, W - 16, 2); R(ctx, P.wallSh, 8, 123, W - 16, 1);
  for (const wx of [20, 40, 112, 132]) shutteredWindow(ctx, wx - 4, 130, 8, 16);
  // grand door under the pediment + columns
  R(ctx, P.wallHi, cx - 14, 124, 28, 34); R(ctx, P.wallSh, cx - 13, 125, 26, 33);
  R(ctx, P.brown, cx - 9, 134, 18, 24); blob(ctx, cx, 134, 9, 8, (x, y) => (y < 134 ? P.brown : null));
  R(ctx, '#7a5632', cx - 8, 135, 7, 23); R(ctx, '#7a5632', cx + 1, 135, 7, 23);
  px(ctx, P.gold, cx - 2, 148); px(ctx, P.gold, cx + 1, 148);
  for (const dx of [cx - 18, cx + 14]) { R(ctx, P.wallHi, dx, 100, 4, 58); R(ctx, P.wallSh, dx, 100, 1, 58); }
  speckle(ctx, 4, 158, W - 8, 10, P.wallDk, P.wallSh, P.brown, 8, 0.2);
  R(ctx, P.wallSh, cx - 22, 160, 44, 3); R(ctx, P.wallHi, cx - 22, 160, 44, 1);
  outline(c, P.brown);
  return c;
}

// hazy far block for the second row: lower contrast, atmospheric
function farBlock(w, h, seed) {
  const [c, ctx] = mk(w, h);
  R(ctx, P.farMid, 0, 6, w, h - 6); R(ctx, P.farHi, w - 4, 6, 4, h - 6); R(ctx, P.farLo, 0, 6, 3, h - 6);
  R(ctx, P.farLo, 0, 2, w, 5); R(ctx, P.farMid, 0, 2, w, 1);
  for (let y = 14; y < h - 6; y += 9) for (let x = 6; x < w - 6; x += 9) {
    const lit = hash2(x + seed, y) > 0.82;
    R(ctx, lit ? '#f4cf91' : P.farLo, x, y, 4, 5);
  }
  return c;
}

// big rain tree: wide canopy on a slim trunk (the old tree, scaled up with more mass)
function treeBig() {
  const W = 128, H = 150;
  const [c, ctx] = mk(W, H);
  R(ctx, P.trunk, 58, 84, 11, 64); R(ctx, P.trunkHi, 65, 84, 4, 64); R(ctx, P.brown, 58, 84, 3, 64);
  R(ctx, P.trunk, 52, 142, 23, 8); R(ctx, P.brown, 52, 146, 23, 4);
  for (let i = 0; i < 26; i++) { R(ctx, P.trunk, 58 - i, 90 - Math.floor(i * 0.8), 4, 4); R(ctx, P.trunk, 66 + i, 90 - Math.floor(i * 0.9), 4, 4); }
  const blobs = [];
  for (let i = 0; i < 17; i++) {
    const a = (i / 17) * Math.PI * 2;
    blobs.push([64 + Math.cos(a) * 36 + (hash2(i, 1) - 0.5) * 10, 56 + Math.sin(a) * 20 + (hash2(i, 2) - 0.5) * 8, 16 + hash2(i, 3) * 9, 12 + hash2(i, 4) * 6, 0]);
  }
  blobs.push([64, 52, 34, 22, 1], [44, 40, 22, 14, 1], [86, 38, 22, 14, 1], [64, 30, 26, 14, 1]);
  blobs.forEach(([bx, by, rx, ry, layer], bi) => {
    blob(ctx, bx, by, rx, ry, (x, y, dx, dy) => {
      const light = -dy * 0.55 + dx * 0.45 + (layer ? 0.18 : -0.1);
      const n = hash2(x + bi * 9, y) * 0.5;
      const v = light + n * 0.5;
      if (dy > 0.55 + n * 0.3) return P.leafDeep;
      if (v > 0.62) return P.leafHi;
      if (v > 0.22) return P.leaf;
      if (v > -0.18) return P.leafDk;
      return P.leafDeep;
    });
  });
  outline(c, P.leafDeep);
  return c;
}

// ---- near foreground layer (screen-space, drawn in front of everything) ----------------
// Leafy canopy hanging into the top-left corner. Solid at the corner, scalloped toward the lower-right.
function canopyNear() {
  const W = 168, H = 118;
  const [c, ctx] = mk(W, H);
  const blobs = [];
  for (let i = 0; i < 26; i++) {
    const t = i / 25;
    const x = t * (W + 10) - 10, edge = Math.max(0, 1 - t) ;
    blobs.push([x, 12 + hash2(i, 5) * 20 + (1 - t) * 58 * (hash2(i, 6) * 0.5 + 0.7), 12 + hash2(i, 7) * 12, 10 + hash2(i, 8) * 9]);
  }
  for (let i = 0; i < 8; i++) blobs.push([-4 + hash2(i, 9) * 14, 20 + i * 12, 16 + hash2(i, 10) * 8, 12]);
  // the mass along the top edge and left edge is built from overlapping blobs too, tapering off to the right
  for (let i = 0; i < 14; i++) { const t = i / 13; blobs.push([t * (W * 0.78) - 6, 2 + hash2(i, 61) * 6, 7 + (1 - t) * 11 + hash2(i, 62) * 4, 7 + (1 - t) * 12]); }
  for (let i = 0; i < 6; i++) blobs.push([-6 + hash2(i, 63) * 10, 70 + i * 6, 14 + hash2(i, 64) * 6, 12]);
  blobs.forEach(([bx, by, rx, ry], bi) => blob(ctx, bx, by, rx, ry, (x, y, dx, dy) => {
    const light = -dy * 0.5 + dx * 0.4;
    const n = hash2(x + bi * 13, y * 3) * 0.55;
    const v = light + n * 0.55;
    if (dy > 0.5 + n * 0.3) return P.leafDeep;
    if (n > 0.5 && v > 0.1) return v > 0.45 ? P.pinkHi : P.pink;          // bougainvillea tucked in the canopy
    if (v > 0.55) return P.leafHi;
    if (v > 0.15) return P.leaf;
    if (v > -0.25) return P.leafDk;
    return P.leafDeep;
  }));
  for (let i = 0; i < 40; i++) {                                           // hanging leaf tips
    const x = Math.floor(hash2(i, 31) * W), y = 20 + Math.floor(hash2(i, 33) * 70);
    if (ctx.getImageData(x, y, 1, 1).data[3] > 0 && ctx.getImageData(x, y + 1, 1, 1).data[3] === 0) { px(ctx, P.leafDk, x, y + 1); px(ctx, P.leafDeep, x, y + 2); px(ctx, P.leaf, x + 1, y + 1); }
  }
  outline(c, P.leafDeep);
  return c;
}

// slim lamp post for the bottom-right corner, hugging the right edge
function lampNear() {
  const W = 30, H = 220;
  const [c, ctx] = mk(W, H);
  R(ctx, P.ink, 8, 206, 20, 14); R(ctx, P.iron, 10, 206, 16, 12); R(ctx, P.ironHi, 20, 206, 4, 12);
  R(ctx, P.iron, 13, 196, 10, 10); R(ctx, P.ironHi, 19, 196, 3, 10);
  R(ctx, P.iron, 15, 28, 6, 168); R(ctx, P.ironHi, 19, 28, 2, 168);
  R(ctx, P.iron, 13, 90, 10, 4); R(ctx, P.ironHi, 19, 90, 3, 4);
  R(ctx, P.iron, 2, 26, 22, 3); R(ctx, P.iron, 2, 28, 2, 5);
  R(ctx, P.iron, 2, 33, 10, 2);
  R(ctx, P.ink, 0, 33, 14, 3);
  R(ctx, P.gold, 2, 36, 10, 14); R(ctx, P.wallHi, 5, 38, 4, 10);
  R(ctx, P.iron, 1, 36, 1, 14); R(ctx, P.iron, 12, 36, 1, 14); R(ctx, P.iron, 0, 50, 14, 3);
  for (let i = 0; i < 5; i++) R(ctx, P.iron, 1 + i, 32 - i, 12 - 2 * i, 1);
  outline(c, P.ink);
  return c;
}

// bougainvillea spilling over the corner wall at the very bottom-right
function bougainNear() {
  const W = 84, H = 92;
  const [c, ctx] = mk(W, H);
  R(ctx, P.roof, 30, 70, 54, 22); R(ctx, P.roofHi, 30, 70, 54, 3); R(ctx, P.roofDk, 30, 88, 54, 4);
  for (let x = 34; x < 84; x += 8) R(ctx, P.roofDk, x, 76, 1, 10);
  const mound = [[70, 56, 18, 18], [48, 60, 18, 14], [76, 40, 12, 20], [34, 66, 11, 9], [60, 42, 14, 12]];
  mound.forEach(([bx, by, rx, ry], bi) => blob(ctx, bx, by, rx, ry, (x, y, dx, dy) => {
    const r = hash2(x + bi * 7, y * 3);
    const light = -dy * 0.5 + dx * 0.4 + r * 0.45;
    if (r > 0.5 && light > -0.15) return light > 0.4 ? P.pinkHi : P.pink;
    if (r > 0.82) return P.pinkDk;
    return light > 0.35 ? P.leaf : light > -0.1 ? P.leafDk : P.leafDeep;
  }));
  for (let i = 0; i < 40; i++) {
    const x = 20 + Math.floor(hash2(i, 51) * 60), y = 24 + Math.floor(hash2(i, 53) * 44);
    if (ctx.getImageData(x, y, 1, 1).data[3] > 0) px(ctx, i % 3 ? P.pinkHi : P.pink, x, y);
  }
  outline(c, P.leafDeep);
  return c;
}

// ---- finish arch ---------------------------------------------------------------------
function finishArch() {
  const W = 160, H = 120;
  const [c, ctx] = mk(W, H);
  for (const px0 of [6, 138]) {
    R(ctx, P.ink, px0 - 1, 16, 18, 104);
    R(ctx, P.wallHi, px0, 17, 16, 102); R(ctx, P.wallSh, px0, 17, 4, 102); R(ctx, P.white, px0 + 12, 17, 3, 102);
    for (let y = 24; y < 112; y += 8) R(ctx, P.red, px0, y, 16, 4);               // red/white bands, a race gate
    R(ctx, P.ink, px0 - 3, 114, 22, 6);
  }
  // banner
  R(ctx, P.ink, 4, 4, 152, 46);
  R(ctx, P.maroon, 5, 5, 150, 44);
  R(ctx, P.maroonHi, 5, 5, 150, 2);
  for (let x = 7; x < 153; x += 6) { R(ctx, P.white, x, 8, 3, 2); R(ctx, P.white, x, 44, 3, 2); }   // chequer rims
  const t1 = 'FINISH', t2 = 'KOTA TUA';
  text(ctx, t1, Math.round((W - textW(t1, 1, 4)) / 2), 12, P.gold, 1, 4);
  text(ctx, t2, Math.round((W - textW(t2, 1, 2)) / 2), 34, P.wallHi, 1, 2);
  // chequered flags dangling
  for (let i = 0; i < 6; i++) { R(ctx, P.ink, 10 + i * 5, 50, 1, 6 + (i % 2)); }
  for (let x = 10; x < 150; x += 8) { R(ctx, P.white, x, 52, 4, 4); R(ctx, P.ink, x + 4, 52, 4, 4); R(ctx, P.ink, x, 56, 4, 4); R(ctx, P.white, x + 4, 56, 4, 4); }
  outline(c, P.ink);
  return c;
}

export default {
  build() {
    const lampLit = lamp(true), lampDim = lamp(false);
    const list = [
      ['museum', museum()], ['colonial_wall', colonialWall()], ['warung', warung()],
      ['lamp', lampLit], ['lamp_flicker', lampLit, lampDim],
      ['bollard', bollard()], ['tree', tree()], ['bougainvillea', bougainvillea()], ['bench', bench()],
      ['museum_landmark', museumLandmark()], ['colonial3', colonial(3, 'cream', 11)], ['colonial3b', colonial(3, 'ochre', 23)],
      ['colonial2', colonial(2, 'white', 31)], ['colonial2b', colonial(2, 'ochre', 41)], ['tree_big', treeBig()],
      ['far_block_a', farBlock(56, 150, 1)], ['far_block_b', farBlock(72, 120, 5)],
      ['canopy_near', canopyNear()], ['lamp_near', lampNear()], ['bougain_near', bougainNear()], ['finish_arch', finishArch()],
    ];
    const frames = [], tags = [];
    for (const [name, ...cs] of list) {
      const from = frames.length;
      cs.forEach((cv, i) => frames.push({ canvas: cv, duration: name === 'lamp_flicker' ? (i ? 90 : 700) : 100 }));
      tags.push({ name, from, to: frames.length - 1 });
    }
    return pack('kotatua', frames, tags, 512);
  },
};
