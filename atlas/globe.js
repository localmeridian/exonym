// A globe: a rigid ball seen from far off, that turns and nothing else. painter() draws the ball itself, on the
// graphics card: white glaze, a wash of blue for the land, and the lines engravers used to draw along a shore.
const RAD = Math.PI / 180;
export const vec = (lat, lon) => { const c = Math.cos(lat * RAD); return [c * Math.cos(lon * RAD), c * Math.sin(lon * RAD), Math.sin(lat * RAD)]; };
export const between = (a, b) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
export const STEEPEST = 80;

export class Globe {
  constructor() { this.lat = 20; this.lon = 10; this.R = 300; this.x = 0; this.y = 0; this.aim(); }
  /** Work out the view from lat, lon. Rows of the matrix: right, up, towards the eye. */
  aim() {
    const a = this.lat * RAD, o = this.lon * RAD, sa = Math.sin(a), ca = Math.cos(a), so = Math.sin(o), co = Math.cos(o);
    this.m = [-so, co, 0, -sa * co, -sa * so, ca, ca * co, ca * so, sa];
  }
  /** Where a unit vector is drawn: writes x, y into out, returns how squarely it faces us: 1 at the middle, 0 at the rim, less behind. */
  put(v, out, i = 0) {
    const m = this.m;
    out[0] = this.x + this.R * (m[0] * v[i] + m[1] * v[i + 1]);
    out[1] = this.y - this.R * (m[3] * v[i] + m[4] * v[i + 1] + m[5] * v[i + 2]);
    return m[6] * v[i] + m[7] * v[i + 1] + m[8] * v[i + 2];
  }
  /** The place on the ground under a point on the screen, as [lat, lon], or null beyond the rim. */
  under(px, py) {
    const x = (px - this.x) / this.R, y = (this.y - py) / this.R, r = x * x + y * y, m = this.m;
    if (r > 1) return null;
    const z = Math.sqrt(1 - r);
    return [Math.asin(Math.max(-1, Math.min(1, m[5] * y + m[8] * z))) / RAD, Math.atan2(m[1] * x + m[4] * y + m[7] * z, m[0] * x + m[3] * y + m[6] * z) / RAD];
  }
  /** Turn so that [lat, lon] lies under a point on the screen, north staying up. */
  bring([lat, lon], px, py) {
    let x = (px - this.x) / this.R, y = (this.y - py) / this.R; const r = Math.hypot(x, y);
    if (r > 0.94) { x *= 0.94 / r; y *= 0.94 / r; }
    const z = Math.sqrt(Math.max(0, 1 - x * x - y * y)), A = Math.hypot(y, z), s = Math.max(-1, Math.min(1, Math.sin(lat * RAD) / A)), tilt = Math.atan2(y, z);
    const a = Math.asin(s) - tilt, b = Math.PI - Math.asin(s) - tilt, now = this.lat * RAD, c = Math.abs(a - now) < Math.abs(b - now) ? a : b;
    this.lat = Math.max(-STEEPEST, Math.min(STEEPEST, c / RAD));
    const q = this.lat * RAD;
    this.lon = lon - Math.atan2(x, z * Math.cos(q) - y * Math.sin(q)) / RAD;
    this.aim();
  }

  /** Unpack coastlines (tools/atlas-map.mjs): unit vectors, with a bounding cap for every run of points. */
  static unpack({ unit, rings }) {
    const land = rings.map((r) => {
      const n = r.length / 2, v = new Float32Array(n * 3), seam = new Uint8Array(n), flat = new Float32Array(n * 2);
      for (let i = 0, x = 0, y = 0; i < n; i++) {
        x += r[i * 2]; y += r[i * 2 + 1]; const p = vec(y / unit, x / unit); v[i * 3] = p[0]; v[i * 3 + 1] = p[1]; v[i * 3 + 2] = p[2]; flat[i * 2] = x / unit; flat[i * 2 + 1] = y / unit;
        seam[i] = y / unit < -86 || (y / unit < -70 && Math.abs(Math.abs(x / unit) - 180) < 0.05) ? 1 : 0; // Antarctica's edge on a flat map is no coast
      }
      const caps = [];
      for (let a = 0; a < n - 1; a += 40) {
        const b = Math.min(n - 1, a + 40), c = [0, 0, 0];
        for (let i = a; i <= b; i++) { c[0] += v[i * 3]; c[1] += v[i * 3 + 1]; c[2] += v[i * 3 + 2]; }
        const l = Math.hypot(...c) || 1; let w = 0;
        for (let i = a; i <= b; i++) w = Math.max(w, Math.acos(Math.min(1, (c[0] * v[i * 3] + c[1] * v[i * 3 + 1] + c[2] * v[i * 3 + 2]) / l)));
        caps.push({ a, b, v: [c[0] / l, c[1] / l, c[2] / l], w });
      }
      return { n, v, seam, flat, caps };
    });
    return land;
  }
  /** The coasts in sight, as a path to stroke. `reach`: how far from the middle the screen shows, in radians. */
  coast(ctx, land, reach) {
    const out = [0, 0], mid = this.m.slice(6), see = Math.min(reach, Math.PI / 2);
    for (const { v, seam, caps } of land) for (const c of caps) {
      if (between(mid, c.v) - c.w > see) continue;
      let pen = false;
      for (let i = c.a; i <= c.b; i++) {
        const z = this.put(v, out, i * 3);
        if (z < 0.01) { pen = false; continue; }
        if (pen && !(seam[i] && seam[i - 1])) ctx.lineTo(out[0], out[1]); else ctx.moveTo(out[0], out[1]);
        pen = true;
      }
    }
  }
  /** The land in sight as a path to fill ('evenodd'), for close views, where the far side of the world is out of the picture. */
  ground(ctx, land, reach) {
    const out = [0, 0], mid = this.m.slice(6);
    for (const { v, caps } of land) {
      if (!caps.some((c) => between(mid, c.v) - c.w < reach)) { // it may still go all round the screen
        if (caps.length < 12) continue;
      }
      let first = true;
      const point = (i) => { let z = this.put(v, out, i * 3); if (z < 0) { const d = Math.hypot(out[0] - this.x, out[1] - this.y) || 1; out[0] = this.x + (out[0] - this.x) / d * this.R * (2 + z); out[1] = this.y + (out[1] - this.y) / d * this.R * (2 + z); } if (first) ctx.moveTo(out[0], out[1]); else ctx.lineTo(out[0], out[1]); first = false; };
      for (const c of caps) if (between(mid, c.v) - c.w > reach + 0.05) point(c.a); else for (let i = c.a; i < c.b; i++) point(i);
      ctx.closePath();
    }
  }
}

const VERTEX = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
const HEAD = `#version 300 es
precision highp float; precision highp int; out vec4 o; const float PI = 3.14159265359;
vec3 onBall(vec2 uv) { float a = (uv.x - .5) * 2. * PI, b = (uv.y - .5) * PI; return vec3(cos(b) * cos(a), cos(b) * sin(a), sin(b)); }`;
// How far is every point of the world from the nearest shore? Each point passes on the best answer it has heard,
// over ever shorter distances ("jump flooding"), measured on the ball rather than on the flat picture of it.
const SEED = HEAD + `uniform sampler2D land; uniform vec2 size;
void main() { ivec2 q = ivec2(gl_FragCoord.xy), s = ivec2(size); float m = texelFetch(land, q, 0).r; bool shore = false;
  for (int i = 0; i < 4; i++) { ivec2 d = ivec2[4](ivec2(1,0), ivec2(-1,0), ivec2(0,1), ivec2(0,-1))[i]; ivec2 n = q + d; n.x = (n.x + s.x) % s.x; if (n.y < 0 || n.y >= s.y) continue; if ((texelFetch(land, n, 0).r > .5) != (m > .5)) shore = true; }
  ivec2 e = q; o = shore ? vec4(e.x >> 8, e.x & 255, e.y >> 8, e.y & 255) / 255. : vec4(1.); }`;
const FLOOD = HEAD + `uniform sampler2D seen; uniform vec2 size; uniform int leap;
void main() { ivec2 q = ivec2(gl_FragCoord.xy), s = ivec2(size); vec3 me = onBall((vec2(q) + .5) / size); float best = -2.; vec4 keep = vec4(1.);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { ivec2 n = q + ivec2(i, j) * leap; if (n.y < 0 || n.y >= s.y) continue; n.x = (n.x % s.x + s.x) % s.x; vec4 c = texelFetch(seen, n, 0); if (c == vec4(1.)) continue;
    ivec4 b = ivec4(c * 255. + .5); vec2 at = vec2(b.x * 256 + b.y, b.z * 256 + b.w); float d = dot(me, onBall((at + .5) / size)); if (d > best) { best = d; keep = c; } }
  o = keep; }`;
// …and how the wash fell: never quite even
const SHORE = HEAD + `uniform sampler2D seen, land; uniform vec2 size;
float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y), mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main() { ivec2 q = ivec2(gl_FragCoord.xy); ivec4 b = ivec4(texelFetch(seen, q, 0) * 255. + .5); vec2 at = vec2(b.x * 256 + b.y, b.z * 256 + b.w);
  float d = distance(onBall((vec2(q) + .5) / size), onBall((at + .5) / size)); // in radians, near enough
  o = vec4(texelFetch(land, q, 0).r, sqrt(clamp(d / .26, 0., 1.)), noise(onBall((vec2(q) + .5) / size) * 5.) * .6 + noise(onBall((vec2(q) + .5) / size) * 13.) * .4, 1.); }`;

const BALL = HEAD + `
uniform sampler2D world; uniform vec2 mid; uniform float R, px, soft; uniform mat3 turn;
uniform vec3 page, glaze, wash, pool, line, from; uniform float wave, waves;
float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main() {
  vec2 p = (gl_FragCoord.xy - mid) / R; float r = length(p);
  // the room: a little light behind the ball, and the shadow it stands in
  vec3 room = page * (1.06 - .2 * smoothstep(.6, 2.6, length(p - vec2(-.25, .3))));
  room = mix(room, room * .62, .75 * exp(-max(0., length((p - vec2(.05, -.10)) * vec2(1., 1.02)) - 1.) * 9.));
  if (r > 1. + 2. * px) { o = vec4(room + (hash(vec3(gl_FragCoord.xy, 2.)) - .5) / 200., 1.); return; }
  float z = sqrt(max(0., 1. - r * r)); vec3 v = turn * vec3(p, z);
  vec2 uv = vec2(atan(v.y, v.x) / (2. * PI) + .5, asin(clamp(v.z, -1., 1.)) / PI + .5);
  vec4 w = textureLod(world, uv, 0.);
  float edge = soft + .7 * px / max(z, .08), land = smoothstep(.5 - .32, .5 + .32, w.r);
  // the wash: paler inland, pooled where the brush stopped at the shore, and never quite even
  float inland = w.g * w.g * .26, mottle = w.b;
  vec3 ground = mix(wash, pool, .85 * exp(-inland * 75.) + .16 * (mottle - .5));
  ground = mix(ground, glaze, .16 * smoothstep(.02, .14, inland) + .26 * (mottle - .5));
  // the sea: glaze, and lines that follow the shore, further apart as they go out, fainter too
  float s = w.g / .098, dist = abs(fract(s) - .5), wide = fwidth(s); if (wide > .9) wide = .9;
  float ink = (1. - smoothstep(0., 1.15 * wide, .5 - dist)) * step(.5, s) * exp(-s * .36) * (1. - smoothstep(.28, .6, wide));
  vec3 sea = mix(glaze, pool, .20 * exp(-s * 1.1)); sea = mix(sea, line, .62 * ink);
  vec3 c = mix(sea, ground, land);
  c = mix(c, line, .55 * (1. - smoothstep(0., 1., abs(w.r - .5) / max(fwidth(w.r) * .9, .12))) * smoothstep(.05, .3, z)); // the pen, round the shore
  // a stone in the water: rings run out from a chosen place
  if (waves > 0.) { float d = acos(clamp(dot(v, from), -1., 1.)) - wave, near = exp(-d * d * 60.) * step(d, .02); float k = d * 26., f = fwidth(k); c = mix(c, line, waves * near * (1. - smoothstep(.0, 1.6 * f + .05, abs(fract(k) - .5) * 2.)) * .8); }
  // light from the upper left, the ball's own curve, and the shine on the glaze
  vec3 n = vec3(p, z), sun = normalize(vec3(-.42, .55, .82)); float lit = max(0., dot(n, sun));
  c *= mix(vec3(.60, .66, .84), vec3(1.015), smoothstep(-.1, .92, lit));
  c = mix(c, line, .34 * pow(1. - z, 3.2));
  float shine = pow(max(0., dot(reflect(-sun, n), vec3(0., 0., 1.))), 26.); c += vec3(1., .99, .96) * shine * .05;
  c += (hash(vec3(gl_FragCoord.xy, 1.)) - .5) / 200.; room += (hash(vec3(gl_FragCoord.xy, 2.)) - .5) / 200.; // a little grain, so that no steps show in the shading
  o = vec4(mix(c, room, smoothstep(1. - px, 1. + px, r)), 1.);
}`;

/** Something that paints the ball into a canvas, or null where there is no WebGL 2. */
export function painter(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const program = (fragment) => {
    const p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    const at = {}; return Object.assign(p, { at: (n) => (at[n] ??= gl.getUniformLocation(p, n)) });
  };
  const quad = () => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); };
  const texture = (w, h, filter, data) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    if (data) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, data); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  quad();
  const ball = program(BALL); let world = null;

  return {
    /** Paint the land once onto a flat picture of the world, and work out the shores from it. */
    shape(land, wide) {
      const w = Math.min(wide, gl.getParameter(gl.MAX_TEXTURE_SIZE)), h = w / 2, flat = document.createElement('canvas'), c = flat.getContext('2d'); flat.width = w; flat.height = h;
      c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.beginPath();
      for (const { flat: f, n } of land) for (const turn of [-360, 0, 360]) { for (let i = 0; i < n; i++) { const X = (f[i * 2] + turn + 180) / 360 * w, Y = (f[i * 2 + 1] + 90) / 180 * h; if (i) c.lineTo(X, Y); else c.moveTo(X, Y); } c.closePath(); }
      c.fill('evenodd');
      const mask = texture(w, h, gl.NEAREST, flat), size = [w, h], two = [0, 1].map(() => texture(w, h, gl.NEAREST)), fb = gl.createFramebuffer();
      const run = (p, into, inputs, leap) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, into, 0); gl.viewport(0, 0, w, h); gl.useProgram(p); gl.uniform2fv(p.at('size'), size); if (leap) gl.uniform1i(p.at('leap'), leap);
        Object.entries(inputs).forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(p.at(n), i); }); gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
      const seed = program(SEED), flood = program(FLOOD), shore = program(SHORE);
      run(seed, two[0], { land: mask }); let k = 0;
      for (let leap = w / 4; leap >= 1; leap >>= 1, k ^= 1) run(flood, two[k ^ 1], { seen: two[k] }, leap);
      const next = texture(w, h, gl.LINEAR); run(shore, next, { seen: two[k], land: mask });
      if (world) gl.deleteTexture(world); world = next;
      for (const t of [mask, ...two]) gl.deleteTexture(t); gl.deleteFramebuffer(fb); for (const p of [seed, flood, shore]) gl.deleteProgram(p);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    draw(g, dpr, look, { from = [0, 0, 1], wave = 0, waves = 0 } = {}) {
      const { width: w, height: h } = canvas, m = g.m;
      gl.viewport(0, 0, w, h); gl.useProgram(ball); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, world);
      gl.uniform1i(ball.at('world'), 0); gl.uniform2f(ball.at('mid'), g.x * dpr, h - g.y * dpr); gl.uniform1f(ball.at('R'), g.R * dpr); gl.uniform1f(ball.at('px'), 1 / (g.R * dpr)); gl.uniform1f(ball.at('soft'), 0);
      gl.uniformMatrix3fv(ball.at('turn'), false, m); // our rows are its columns: from the screen back to the ground
      for (const k of ['page', 'glaze', 'wash', 'pool', 'line']) gl.uniform3fv(ball.at(k), look[k]);
      gl.uniform3fv(ball.at('from'), from); gl.uniform1f(ball.at('wave'), wave); gl.uniform1f(ball.at('waves'), waves);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    get ready() { return !!world; },
  };
}
