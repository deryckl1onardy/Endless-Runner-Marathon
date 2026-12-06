// Crisp (non-antialiased) fill of a convex screen-space polygon, sampled at pixel centres.
// Canvas path fills antialias their edges, which would put off-palette blends into the pixel art.
export function fillConvex(ctx, pts, color) {
  const n = pts.length;
  if (n < 3) return;
  let y0 = Infinity, y1 = -Infinity;
  for (const p of pts) { if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
  ctx.fillStyle = color;
  const ys = Math.max(0, Math.ceil(y0 - 0.5)), ye = Math.min(ctx.canvas.height - 1, Math.floor(y1 - 0.5));
  for (let y = ys; y <= ye; y++) {
    const sy = y + 0.5;
    let lo = Infinity, hi = -Infinity;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const a = pts[j], b = pts[i];
      if ((a[1] > sy) === (b[1] > sy)) continue;
      const x = a[0] + ((sy - a[1]) * (b[0] - a[0])) / (b[1] - a[1]);
      if (x < lo) lo = x;
      if (x > hi) hi = x;
    }
    if (hi < lo) continue;
    const xs = Math.max(0, Math.ceil(lo - 0.5)), xe = Math.min(ctx.canvas.width - 1, Math.floor(hi - 0.5));
    if (xe >= xs) ctx.fillRect(xs, y, xe - xs + 1, 1);
  }
}
