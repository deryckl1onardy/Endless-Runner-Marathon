import { CFG } from '../config.js';

const DEG = Math.PI / 180;

// Real perspective camera. World: x lateral (+right), y up, z forward along the road.
// The camera sits behind and above an anchor point under the runner, yawed left so the
// straight road recedes toward the upper-right. Principal point (cx, cy) is calibrated so
// the anchor lands at CFG.cam.anchorX/anchorY on screen.
export class Camera {
  constructor() {
    const c = CFG.cam;
    this.F = c.F;
    this.near = c.near;
    this.yaw = c.yawDeg * DEG;
    this.pitch = c.pitchDeg * DEG;
    this.sinY = Math.sin(this.yaw); this.cosY = Math.cos(this.yaw);
    this.sinT = Math.sin(this.pitch); this.cosT = Math.cos(this.pitch);

    this.configure(CFG.H);

    this.dist = 0;  // anchor z (render value, interpolated)
    this.fx = 0;    // anchor x (eases toward the runner)
    this.sd = 0; this.sfx = 0; this.pd = 0; this.pfx = 0; // sim + previous sim values for interpolation
    this.x = 0; this.y = c.height; this.z = 0; // camera position
    this._update();
  }

  // (Re)calibrate the principal point for the live internal height H, so the runner's feet land
  // at anchorX*W, anchorY*H. The horizon and vanishing point follow.
  configure(H) {
    const c = CFG.cam;
    const Zh = c.back, Y = -c.height;
    const Yc = Y * this.cosT + Zh * this.sinT;
    const Zc = Zh * this.cosT - Y * this.sinT;
    this.cx = c.anchorX * CFG.W;
    this.cy = c.anchorY * H + this.F * (Yc / Zc);
    this.anchorDepth = Zc;
    this.pxPerMetre = this.F / Zc;               // on-screen scale at the runner
    this.horizonY = this.cy - this.F * Math.tan(this.pitch);
    this.vpX = this.cx + (this.F * Math.tan(this.yaw)) / this.cosT; // road vanishing point
  }

  _update() {
    const c = CFG.cam;
    // forward (horizontal) = (-sinY, 0, cosY)
    this.x = this.fx + this.sinY * c.back;
    this.z = this.dist - this.cosY * c.back;
    this.y = c.height;
  }

  // Track distance exactly, ease laterally toward the runner's laneX. Called once per sim step.
  follow(dt, runnerDist, runnerX, snap = false) {
    this.pd = snap ? runnerDist : this.sd; this.pfx = snap ? runnerX : this.sfx;
    this.sd = runnerDist;
    this.sfx = snap ? runnerX : this.sfx + (runnerX - this.sfx) * (1 - Math.exp(-CFG.cam.followDamp * dt));
    this.interp(1);
  }

  // Render-time interpolation between the previous and current sim state (alpha 0..1).
  interp(a) {
    this.dist = this.pd + (this.sd - this.pd) * a;
    this.fx = this.pfx + (this.sfx - this.pfx) * a;
    this._update();
  }

  // Returns out = {sx, sy, scale, depth} or null when behind the near plane.
  project(x, y, z, out = {}) {
    const dx = x - this.x, dy = y - this.y, dz = z - this.z;
    const X = dx * this.cosY + dz * this.sinY;
    const Zh = -dx * this.sinY + dz * this.cosY;
    const Yc = dy * this.cosT + Zh * this.sinT;
    const Zc = Zh * this.cosT - dy * this.sinT;
    if (Zc < this.near) return null;
    const s = this.F / Zc;
    out.sx = this.cx + X * s;
    out.sy = this.cy - Yc * s;
    out.scale = s;
    out.depth = Zc;
    return out;
  }

  // Project a polygon (array of [x,y,z]) clipped against the near plane.
  // Returns array of [sx, sy] (possibly empty). For raised walkways / future quads.
  projectPoly(pts) {
    const v = pts.map(([x, y, z]) => {
      const dx = x - this.x, dy = y - this.y, dz = z - this.z;
      const X = dx * this.cosY + dz * this.sinY;
      const Zh = -dx * this.sinY + dz * this.cosY;
      return [X, dy * this.cosT + Zh * this.sinT, Zh * this.cosT - dy * this.sinT];
    });
    const out = [];
    const n = this.near;
    for (let i = 0; i < v.length; i++) {
      const a = v[i], b = v[(i + 1) % v.length];
      const ain = a[2] >= n, bin = b[2] >= n;
      if (ain) out.push(a);
      if (ain !== bin) {
        const t = (n - a[2]) / (b[2] - a[2]);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, n]);
      }
    }
    return out.map(([X, Yc, Zc]) => [this.cx + (X * this.F) / Zc, this.cy - (Yc * this.F) / Zc]);
  }
}
