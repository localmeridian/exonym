// A globe that opens. Every projection here is azimuthal, seen from a centre: a point c radians away is drawn
// sin(k·c)/k from the middle. At k = 1 that is a globe seen from far off, half the world in view. At k = ½ it is
// Lambert's equal-area map, the whole world in one disc. Moving k between them opens the globe like a flower.
const RAD = Math.PI / 180;
export const vec = (lat, lon) => { const c = Math.cos(lat * RAD); return [c * Math.cos(lon * RAD), c * Math.sin(lon * RAD), Math.sin(lat * RAD)]; };

export class Globe {
  constructor() { this.lat = 20; this.lon = 10; this.k = 1; this.R = 300; this.x = 0; this.y = 0; this.lens = 1; this.aim(); }

  /** Work out the view from lat, lon. Rows of the matrix: right, up, towards the eye. */
  aim() {
    const a = this.lat * RAD, o = this.lon * RAD, sa = Math.sin(a), ca = Math.cos(a), so = Math.sin(o), co = Math.cos(o);
    this.m = [-so, co, 0, -sa * co, -sa * so, ca, ca * co, ca * so, sa];
    this.reach = Math.min(Math.PI, Math.PI / 2 / this.k); // how far from the centre can be seen
    this.rim = Math.sin(this.k * this.reach) / this.k;    // where that is drawn, in radii
  }
  /** Radius on screen of the whole visible disc. */
  get disc() { return this.R * this.rim; }

  /** Where a unit vector is drawn: writes x, y into out, returns how far it is from the centre, in radians. */
  put(v, out, i = 0) {
    const m = this.m, X = m[0] * v[i] + m[1] * v[i + 1], Y = m[3] * v[i] + m[4] * v[i + 1] + m[5] * v[i + 2], Z = m[6] * v[i] + m[7] * v[i + 1] + m[8] * v[i + 2];
    const s = Math.hypot(X, Y), c = Math.atan2(s, Z), q = Math.min(c, this.reach);
    let r = s < 1e-9 ? 0 : (this.k === 1 && c <= this.reach ? 1 : Math.sin(this.k * q) / this.k / s);
    if (this.lens !== 1 && r) r *= (r * s / this.rim) ** (this.lens - 1);
    out[0] = this.x + this.R * r * X; out[1] = this.y - this.R * r * Y;
    return c;
  }
  /** The place on the ground under a point on the screen, as [lat, lon], or null beyond the rim. */
  under(px, py) {
    let X = (px - this.x) / this.R, Y = (this.y - py) / this.R, r = Math.hypot(X, Y);
    if (r > this.rim) return null;
    if (this.lens !== 1 && r) { const f = (r / this.rim) ** (1 / this.lens - 1); X *= f; Y *= f; r *= f; }
    const c = Math.asin(Math.min(1, r * this.k)) / this.k, s = r < 1e-9 ? 0 : Math.sin(c) / r, x = X * s, y = Y * s, z = Math.cos(c), m = this.m;
    const v = [m[0] * x + m[3] * y + m[6] * z, m[1] * x + m[4] * y + m[7] * z, m[5] * y + m[8] * z];
    return [Math.asin(Math.max(-1, Math.min(1, v[2]))) / RAD, Math.atan2(v[1], v[0]) / RAD];
  }

  /** Unpack coastlines (tools/atlas-map.mjs) into unit vectors, with a bounding cap for every run of points. */
  static unpack({ unit, rings }) {
    return rings.map((r) => {
      const n = r.length / 2, v = new Float32Array(n * 3);
      for (let i = 0, x = 0, y = 0; i < n; i++) { x += r[i * 2]; y += r[i * 2 + 1]; const p = vec(y / unit, x / unit); v[i * 3] = p[0]; v[i * 3 + 1] = p[1]; v[i * 3 + 2] = p[2]; }
      const caps = [];
      for (let a = 0; a < n; a += 48) {
        const b = Math.min(n - 1, a + 48), c = [0, 0, 0];
        for (let i = a; i <= b; i++) { c[0] += v[i * 3]; c[1] += v[i * 3 + 1]; c[2] += v[i * 3 + 2]; }
        const l = Math.hypot(...c) || 1; let w = 0;
        for (let i = a; i <= b; i++) w = Math.max(w, Math.acos(Math.min(1, (c[0] * v[i * 3] + c[1] * v[i * 3 + 1] + c[2] * v[i * 3 + 2]) / l)));
        caps.push([a, b, c[0] / l, c[1] / l, c[2] / l, w]);
      }
      return { n, v, caps };
    });
  }

  /** Trace the coastlines into ctx as one path to fill with 'evenodd'. `view` is how far from the centre the screen reaches, in radians. */
  trace(ctx, land, view) {
    const m = this.m, out = [0, 0], see = Math.min(view, this.reach), disc = this.disc, x0 = this.x, y0 = this.y;
    let flips = 0;
    for (const { v, caps } of land) {
      // is any of it in sight?
      let any = false;
      for (const c of caps) { c.d = Math.acos(Math.max(-1, Math.min(1, m[6] * c[2] + m[7] * c[3] + m[8] * c[4]))); if (c.d - c[5] < see) any = true; }
      if (!any && caps.length < 12) continue;
      let first = true, sx = 0, sy = 0, before = null, turn = 0, a0 = 0;
      const point = (i) => {
        const c = this.put(v, out, i * 3), a = Math.atan2(out[1] - y0, out[0] - x0), past = c >= this.reach;
        if (first) { ctx.moveTo(out[0], out[1]); sx = a; first = false; } else {
          let d = a - a0; if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI;
          turn += d;
          // behind the rim, follow the rim rather than cutting across it
          if (past && before && Math.abs(d) > 0.05) ctx.arc(x0, y0, disc, a0, a0 + d, d < 0); else ctx.lineTo(out[0], out[1]);
        }
        a0 = a; before = past;
      };
      for (const c of caps) {
        if (c.d - c[5] > see + 0.02) { if (first) point(c[0]); point(c[1]); } else for (let i = first ? c[0] : c[0] + 1; i <= c[1]; i++) point(i);
      }
      ctx.closePath();
      // a coast that goes right round the far side encloses the rim, not the middle: the fill must be turned inside out
      if (Math.abs(turn) > 5 && this.far(v)) flips++;
      void sy;
    }
    if (flips % 2) { ctx.moveTo(x0 + disc, y0); ctx.arc(x0, y0, disc, 0, 2 * Math.PI); }
  }
  /** Does this ring hold the point opposite the centre (rather than the centre itself)? By which way round it runs. */
  far(v) {
    // signed area of the ring as drawn from the centre: the coastlines run one way, so the sign says which side is land
    let a = 0, px = 0, py = 0; const m = this.m, n = v.length / 3;
    for (let i = 0; i < n; i++) {
      const X = m[0] * v[i * 3] + m[1] * v[i * 3 + 1], Y = m[3] * v[i * 3] + m[4] * v[i * 3 + 1] + m[5] * v[i * 3 + 2], Z = m[6] * v[i * 3] + m[7] * v[i * 3 + 1] + m[8] * v[i * 3 + 2];
      const l = Math.sqrt(2 / Math.max(1e-6, 1 + Z)), x = X * l, y = Y * l;
      if (i) a += px * y - x * py;
      px = x; py = y;
    }
    return a > 0;
  }
}
