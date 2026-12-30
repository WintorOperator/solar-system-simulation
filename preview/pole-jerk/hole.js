// Black holes, drawn by following light rays through curved space.
//
// The equations are those that James, von Tunzelmann, Franklin and Thorne published for the film Interstellar
// ("Gravitational lensing by spinning black holes in astrophysics, and in the movie Interstellar", Classical and
// Quantum Gravity 32, 065001, 2015): the camera's frame, the constants b and q of each ray, the edge of the shadow
// and the shifts of colour and brightness. The film followed bundles of rays for hours on many computers. Here the
// same rays are followed on the graphics chip, in an equivalent form without square roots or poles (see BENT in
// shaders.js), and kept in a table: for every direction from the camera, where the ray meets the disc and where on
// the sky it came from. The table only changes when the camera's distance or height above the disc does.
//
// Lengths are in units of the hole's mass, GM/c2. Angles: the hole spins about +z, the camera sits at longitude 0.
import * as THREE from 'three';
import * as glsl from '../../js/shaders.js';
import { material, fullScreen, pass } from '../../js/render.js';

const TAU = Math.PI * 2, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const IN = 48, SIZES = [[208, 192], [464, 512]];   // columns inside the shadow; columns and rows of the table while moving, and at rest

/** The camera's frame at (r, theta), the paper's equations A.2 and A.3. */
export function frameAt(a, r, th) {
  const c = Math.cos(th), s = Math.sin(th), rho = Math.sqrt(r * r + a * a * c * c), D = r * r - 2 * r + a * a, S = Math.sqrt((r * r + a * a) ** 2 - a * a * D * s * s);
  return { a, r, th, c, s, rho, D, alpha: rho * Math.sqrt(D) / S, omega: 2 * a * r / (S * S), pomega: S * s / rho };
}

/** Edge of the shadow: for n directions round the hole, its angle from the middle. From the trapped orbits of light, A.7 and A.8. */
export function shadowEdge(f, n, out = new Float32Array(n)) {
  const { a, c, s, rho, alpha, omega, pomega } = f, orbit = k => 2 * (1 + Math.cos(2 / 3 * Math.acos(k * a))), lo = orbit(-1), hi = orbit(1);
  const at = r => { const b = -(r ** 3 - 3 * r * r + a * a * r + a * a) / (a * (r - 1)), q = -(r ** 3) * (r ** 3 - 6 * r * r + 9 * r - 4 * a * a) / (a * a * (r - 1) ** 2); return { b, up: q - c * c * (b * b / (s * s) - a * a) }; };
  // the stretch of trapped orbits that this camera can see
  let mid = lo, best = -Infinity; for (let i = 0; i <= 60; i++) { const r = lo + (hi - lo) * i / 60, u = at(r).up; if (u > best) { best = u; mid = r; } }
  const end = x => { let inside = mid, outside = x; if (at(x).up >= 0) return x; for (let i = 0; i < 44; i++) { const m = (inside + outside) / 2; if (at(m).up >= 0) inside = m; else outside = m; } return inside; }, r1 = end(lo), r2 = end(hi);
  const N = 420, psi = [], ang = []; for (let i = 0; i <= N; i++) { const { b, up } = at((r1 + r2) / 2 - (r1 - r2) / 2 * -Math.cos(Math.PI * i / N)), E = (1 - b * omega) / alpha, nf = -b * alpha / (pomega * (1 - b * omega)), nt = Math.sqrt(Math.max(0, up)) / (E * rho); psi.push(Math.atan2(nt, nf)); ang.push(Math.asin(Math.min(1, Math.hypot(nf, nt)))); }
  if (psi[0] > psi[N]) { psi.reverse(); ang.reverse(); } psi[0] = 0; psi[N] = Math.PI;
  for (let j = 0, k = 0; j <= n / 2; j++) { const p = TAU * j / n; while (k < N - 1 && psi[k + 1] < p) k++; const w = clamp((p - psi[k]) / (psi[k + 1] - psi[k] || 1), 0, 1); out[j] = ang[k] + (ang[k + 1] - ang[k]) * w; if (j) out[n - j] = out[j]; }
  return out;
}

/** Follow one ray backwards from the camera, in double precision. N: look direction [outwards, south, east]. Used to place planets, and to check the graphics chip's work. */
export function follow(f, N, { h = .05, most = 4000, each = null } = {}) {
  const { a, c, s, r, D, rho, alpha, omega, pomega } = f, E = 1 / (alpha - omega * pomega * N[2]), b = -E * pomega * N[2], pt = -E * rho * N[1], q = pt * pt + c * c * (b * b / (s * s) - a * a), eta = (b - a) ** 2 + q, K = q + b * b, scale = Math.sqrt(K + a * a + 4), uh = 1 / (1 + Math.sqrt(1 - a * a));
  let y = [1 / r, -Math.sqrt(D) * rho * E * N[0] / (r * r) / scale, s, 0, c, -pt * c / scale, -b / s / scale, pt * s / scale, 0]; const s2 = scale * scale, A = (a * a - b * b - q) / s2, B = 3 * eta / s2, C = -2 * a * a * q / s2, K2 = K / s2, a2 = a * a / s2;
  const rate = y => { const u = y[0], z = y[4], k = -(K2 + 2 * a2 * z * z); return [y[1], u * (A + u * (B + u * C)), y[5], y[6], y[7], k * y[2], k * y[3], k * z + a2 * z, -a * u * (2 - a * b * u) / (1 - 2 * u + a * a * u * u) / scale]; };
  const crossings = []; let end = 'lost'; const herm = (p, q, i, j, t) => { const m = t * t, n = m * t; return (2 * n - 3 * m + 1) * p[i] + (n - 2 * m + t) * h * p[j] + (3 * m - 2 * n) * q[i] + (n - m) * h * q[j]; };
  for (let i = 0; i < most; i++) {
    const add = (p, k, w) => p.map((v, j) => v + k[j] * w), k1 = rate(y), k2 = rate(add(y, k1, h / 2)), k3 = rate(add(y, k2, h / 2)), k4 = rate(add(y, k3, h)), next = y.map((v, j) => v + h / 6 * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]));
    if (y[4] * next[4] < 0) { let lo = 0, hi = 1; for (let n = 0; n < 40; n++) { const m = (lo + hi) / 2; if (herm(y, next, 4, 7, m) * y[4] > 0) lo = m; else hi = m; } const t = lo, u = herm(y, next, 0, 1, t), x = herm(y, next, 2, 5, t), w = herm(y, next, 3, 6, t), chi = y[8] + (next[8] - y[8]) * t; if (u > 0) crossings.push({ r: 1 / u, phi: Math.atan2(w, x) + chi }); }
    if (each && each(next, y) === false) { end = 'stopped'; break; }
    if (next[0] >= uh * .985) { end = 'hole'; break; }
    if (next[0] <= 0) { let lo = 0, hi = 1; for (let n = 0; n < 40; n++) { const m = (lo + hi) / 2; if (herm(y, next, 0, 1, m) > 0) lo = m; else hi = m; } const v = [2, 3, 4].map(i => herm(y, next, i, i + 3, lo)), chi = y[8] + (next[8] - y[8]) * lo, k = Math.hypot(...v), cc = Math.cos(chi), ss = Math.sin(chi); return { end: 'sky', b, q, crossings, towards: [(cc * v[0] - ss * v[1]) / k, (ss * v[0] + cc * v[1]) / k, v[2] / k] }; }
    y = next;
  }
  return { end, b, q, crossings, y };
}

/** Where a ray first meets the plane of the disc: its direction from the hole there, 1/r long. The same steps as follow(), written out for speed. False when it falls in first. */
function landing(f, N0, N1, N2, out) {
  const { a, c, s, r, D, rho, alpha, omega, pomega } = f, E = 1 / (alpha - omega * pomega * N2), b = -E * pomega * N2, pt = -E * rho * N1, q = pt * pt + c * c * (b * b / (s * s) - a * a), eta = (b - a) ** 2 + q, K = q + b * b, k = Math.sqrt(K + a * a + 4), s2 = k * k, uh = .985 / (1 + Math.sqrt(1 - a * a)), h = .1, m = h / 2, w = h / 6;
  const A = (a * a - b * b - q) / s2, B = 3 * eta / s2, C = -2 * a * a * q / s2, K2 = K / s2, a2 = a * a / s2, spin = u => -a * u * (2 - a * b * u) / (1 - 2 * u + a * a * u * u) / k;
  let u = 1 / r, du = -Math.sqrt(D) * rho * E * N0 / (r * r) / k, x = s, y = 0, z = c, dx = -pt * c / k, dy = -b / s / k, dz = pt * s / k, chi = 0;
  for (let i = 0; i < 700; i++) {
    let g = -(K2 + 2 * a2 * z * z); const u1 = du, v1 = u * (A + u * (B + u * C)), x1 = dx, y1 = dy, z1 = dz, X1 = g * x, Y1 = g * y, Z1 = (g + a2) * z, c1 = spin(u);
    let p = u + m * u1, t = z + m * z1; g = -(K2 + 2 * a2 * t * t); const u2 = du + m * v1, v2 = p * (A + p * (B + p * C)), x2 = dx + m * X1, y2 = dy + m * Y1, z2 = dz + m * Z1, X2 = g * (x + m * x1), Y2 = g * (y + m * y1), Z2 = (g + a2) * t, c2 = spin(p);
    p = u + m * u2; t = z + m * z2; g = -(K2 + 2 * a2 * t * t); const u3 = du + m * v2, v3 = p * (A + p * (B + p * C)), x3 = dx + m * X2, y3 = dy + m * Y2, z3 = dz + m * Z2, X3 = g * (x + m * x2), Y3 = g * (y + m * y2), Z3 = (g + a2) * t, c3 = spin(p);
    p = u + h * u3; t = z + h * z3; g = -(K2 + 2 * a2 * t * t); const u4 = du + h * v3, v4 = p * (A + p * (B + p * C)), x4 = dx + h * X3, y4 = dy + h * Y3, z4 = dz + h * Z3, X4 = g * (x + h * x3), Y4 = g * (y + h * y3), Z4 = (g + a2) * t, c4 = spin(p);
    const U = u + w * (u1 + 2 * u2 + 2 * u3 + u4), dU = du + w * (v1 + 2 * v2 + 2 * v3 + v4), X = x + w * (x1 + 2 * x2 + 2 * x3 + x4), Y = y + w * (y1 + 2 * y2 + 2 * y3 + y4), Z = z + w * (z1 + 2 * z2 + 2 * z3 + z4), dX = dx + w * (X1 + 2 * X2 + 2 * X3 + X4), dY = dy + w * (Y1 + 2 * Y2 + 2 * Y3 + Y4), dZ = dz + w * (Z1 + 2 * Z2 + 2 * Z3 + Z4), turn = chi + w * (c1 + 2 * c2 + 2 * c3 + c4);
    if (z * Z <= 0) {
      const cubic = (p, d, q, e, t) => { const t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * p + (t3 - 2 * t2 + t) * h * d + (3 * t2 - 2 * t3) * q + (t3 - t2) * h * e; };
      let lo = 0, hi = 1, t = z / (z - Z || 1e-30); for (let j = 0; j < 9; j++) { const v = cubic(z, dz, Z, dZ, t); if (v * z > 0) lo = t; else hi = t; const d = (cubic(z, dz, Z, dZ, t + 1e-4) - v) / 1e-4, next = t - v / (d || 1e-30); t = next > lo && next < hi ? next : (lo + hi) / 2; }
      const at = cubic(u, du, U, dU, t), phi = Math.atan2(cubic(y, dy, Y, dY, t), cubic(x, dx, X, dX, t)) + chi + (turn - chi) * t; if (at >= uh) return false; out[0] = at * Math.cos(phi); out[1] = at * Math.sin(phi); return true;      // past infinity at is below zero, so aims that miss the plane still tell which way to correct
    }
    if (U >= uh) return false; u = U; du = dU; x = X; y = Y; z = Z; dx = dX; dy = dY; dz = dZ; chi = turn;
  }
  return false;
}

/** The direction in which something at (x, y) in the plane of the disc is seen, once the hole has bent its light. last: the answer for the frame before. Null if its light does not get here. */
export function sight(f, x, y, last = null) {
  const r = f.r, X = f.s * x - r, Y = y, Z = f.c * x, T = [1 / (x * x + y * y) * x, 1 / (x * x + y * y) * y], P = [0, 0], Q = [0, 0], S = [0, 0];      // X, Y, Z: from the camera to it: away from the hole, round it and down
  let N = last; if (!N) {                          // first guess: the bending by a point mass, for things behind the hole
    const across = Math.hypot(Y, Z), beta = Math.atan2(across, -X), behind = -X - r, e2 = behind > 0 ? 4 * behind / (r * -X) : 0, a = behind > 0 ? Math.max(.5 * (beta + Math.sqrt(beta * beta + 4 * e2)), Math.asin(Math.min(1, 5.4 / r)) * 1.04) : beta; N = [-Math.cos(a), Math.sin(a) * Z / (across || 1), Math.sin(a) * Y / (across || 1)];
  }
  let best = Infinity, answer = null, ground = Math.hypot(...T);
  for (let i = 0; i < 12; i++) {
    if (!landing(f, ...N, P)) { const k = .25 / Math.hypot(N[1], N[2]) * .05 + 1.05, n = [N[0], N[1] * k, N[2] * k], l = Math.hypot(...n); N = n.map(v => v / l); continue; }       // fell in: aim a little wider
    const e0 = T[0] - P[0], e1 = T[1] - P[1], miss = Math.hypot(e0, e1); if (miss < best) { best = miss; answer = N; } if (miss < ground * 2e-5) break;
    const wide = Math.hypot(N[1], N[2]), h = Math.max(1e-7, wide * 1e-4), e = [-N[1], N[0], 0], l = Math.hypot(...e), E1 = e.map(v => v / l), E2 = [N[1] * E1[2] - N[2] * E1[1], N[2] * E1[0] - N[0] * E1[2], N[0] * E1[1] - N[1] * E1[0]], step = (E, t) => { const n = N.map((v, j) => v + E[j] * t), q = Math.hypot(...n); return n.map(v => v / q); };
    if (!landing(f, ...step(E1, h), Q) || !landing(f, ...step(E2, h), S)) { N = step(N, 0); const k = 1.03, n = [N[0], N[1] * k, N[2] * k], q = Math.hypot(...n); N = n.map(v => v / q); continue; }
    const a = (Q[0] - P[0]) / h, b = (S[0] - P[0]) / h, c = (Q[1] - P[1]) / h, g = (S[1] - P[1]) / h, det = a * g - b * c; if (Math.abs(det) < 1e-30) break; let s = (g * e0 - b * e1) / det, t = (a * e1 - c * e0) / det; const far = Math.hypot(s, t), most = Math.max(wide * .4, 2 / r); if (far > most) { s *= most / far; t *= most / far; }
    const n = N.map((v, j) => v + E1[j] * s + E2[j] * t), q = Math.hypot(...n); N = n.map(v => v / q);
  }
  return best < ground * .02 ? answer : null;
}

// ---------------------------------------------------------------- the colour of glowing things
// The CIE 1931 colour response of the human eye, in the formulas of Wyman, Sloan and Shirley (2013).
const bump = (x, m, a, b) => Math.exp(-.5 * ((x - m) * (x < m ? a : b)) ** 2);
const EYE = Array.from({ length: 81 }, (_, i) => { const w = 380 + i * 5; return [w, 1.056 * bump(w, 599.8, .0264, .0323) + .362 * bump(w, 442, .0624, .0374) - .065 * bump(w, 501.1, .049, .0382), .821 * bump(w, 568.8, .0213, .0247) + .286 * bump(w, 530.9, .0613, .0322), 1.217 * bump(w, 437, .0845, .0278) + .681 * bump(w, 459, .0385, .0725)]; });
function planck(T) {
  let X = 0, Y = 0, Z = 0; for (const [w, x, y, z] of EYE) { const L = 1 / (w / 560) ** 5 / Math.expm1(1.438777e7 / (w * T)); X += x * L; Y += y * L; Z += z * L; }
  return [3.2406 * X - 1.5372 * Y - .4986 * Z, -.9689 * X + 1.8758 * Y + .0415 * Z, .0557 * X - .204 * Y + 1.057 * Z];
}
const bright = c => .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
/** Light of a glowing body in red, green and blue, for a camera that sees `white` kelvin as white. Brightness 1 = a body at `unit` kelvin. */
export function glowOf(T, { white = 6500, unit = 6500 } = {}) { const w = planck(white), k = bright(planck(unit).map((v, i) => v / w[i])); return planck(T).map((v, i) => Math.max(0, v / w[i] / k)); }

const HOT = [700, 26000];
function glowMap(unit) {                          // red, green and blue for 512 temperatures, evenly spaced in their logarithm
  const n = 512, d = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const c = glowOf(HOT[0] * (HOT[1] / HOT[0]) ** (i / (n - 1)), { white: 6500, unit }); d.set([...c.map(v => v ** .25), 1], i * 4); }      // fourth roots, so that dim red and bright blue both keep their precision
  const t = new THREE.DataTexture(d, n, 1, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t;
}

// ---------------------------------------------------------------- the hole on the stage
export class Hole {
  constructor(renderer, { lens, shift, blend, add }) {
    this.renderer = renderer; this.spin = 0; this.key = ''; this.fine = false; const value = v => ({ value: v }), blank = null;
    const deep = renderer.extensions.has('EXT_color_buffer_float') ? THREE.FloatType : THREE.HalfFloatType;
    this.tables = SIZES.map(([w, h]) => new THREE.WebGLRenderTarget(w, h, { count: 3, type: deep, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false }));
    this.edges = SIZES.map(([, h]) => { const t = new THREE.DataTexture(new Float32Array(h), h, 1, THREE.RedFormat, THREE.FloatType); t.needsUpdate = true; return t; });
    this.shared = { lens, shift, near: value(blank), later: value(blank), skyward: value(blank), edge: value(blank), size: value(new THREE.Vector2()), spread: value(new THREE.Vector2()), into: value(new THREE.Matrix3()), home: value(new THREE.Matrix3()), side: value(1), high: value(0), spin: value(0), far: value(100), pixel: value(.001), camera: value(new THREE.Vector4()) };
    this.trace = material(glsl.holeTable, { size: this.shared.size, edge: this.shared.edge, spread: this.shared.spread, spin: this.shared.spin, eyeAt: value(new THREE.Vector4()), frame: value(new THREE.Vector4()), pace: value(.1) });
    this.sky = fullScreen(material(glsl.holeSky, { ...this.shared, sky: value(null), level: value(1) })); this.sky.renderOrder = -1000; this.sky.visible = false;
    this.disc = fullScreen(material(glsl.holeDisc, { ...this.shared, span: value(new THREE.Vector2(9.26, 18.7)), glow: value(null), heat: value(4500), shifts: value(0), level: value(1), streaks: value(null), turnAt: value(new THREE.Vector4(0, 350, 0, 0)), ways: value(0), paths: value(null), pathHue: value(Array.from({ length: 9 }, () => new THREE.Vector4())), pathAt: value(new Array(9).fill(0)), pathGap: value(new Array(9).fill(0)), pathWidth: value(1) }, blend)); this.disc.visible = false;
    this.stars = [0, 1].map(image => { const m = material(glsl.holeStars, { ...this.shared, image: value(image), years: value(0), level: value(1), dpr: value(1), limit: value(6.8) }, add); return m; }); this.points = [];
    this.paths = new THREE.DataTexture(new Float32Array(256 * 9).fill(0), 256, 9, THREE.RedFormat, THREE.FloatType); this.paths.wrapS = THREE.RepeatWrapping; this.paths.needsUpdate = true; this.disc.material.uniforms.paths.value = this.paths;
  }

  /** Attach to the scene, sharing the star list. */
  attach(scene, starry) { this.points = this.stars.map(m => { const p = new THREE.Points(starry.geometry, m); p.frustumCulled = false; p.renderOrder = -900; p.visible = false; scene.add(p); return p; }); scene.add(this.sky, this.disc); }

  show(on) { this.sky.visible = this.disc.visible = on; for (const p of this.points) p.visible = on; }

  /** Set the camera. C: its place from the hole's middle, in masses, north up; axes: right, up, back. */
  look(C, { right, up, back }, a, moving) {
    const r = Math.hypot(...C), low = .0045, u = this.shared, side = C[2] < 0 ? -1 : 1, th = Math.min(Math.PI / 2 - low, Math.max(.004, Math.acos(clamp(Math.abs(C[2]) / r, 0, 1)))), phi = Math.atan2(C[1], C[0]);
    const c = Math.cos(th), s = Math.sin(th), cp = Math.cos(phi), sp = Math.sin(phi), R = [s * cp, s * sp, c * side], F = [-sp, cp, 0], T = [c * cp, c * sp, -s * side], d = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
    u.into.value.set(d(R, right), d(R, up), d(R, back), d(T, right), d(T, up), d(T, back), d(F, right), d(F, up), d(F, back));      // from the camera's axes to outwards, south (north when seen from below), east
    u.home.value.set(cp, -sp, 0, sp, cp, 0, 0, 0, side);                                                                               // from the table's longitudes to the sky's
    u.side.value = side; u.high.value = c; u.spin.value = a; u.far.value = r;
    const fine = !moving, k = fine ? 1 : 0, key = `${a}/${(Math.log(r) * 2e4).toFixed(0)}/${(th * 2e4).toFixed(0)}`; if (key === this.key && (this.fine || !fine)) return false; this.key = key; this.fine = fine;
    const f = this.frame = frameAt(a, r, th), [w, h] = SIZES[k], e = this.edges[k]; shadowEdge(f, h, e.image.data); e.needsUpdate = true;
    const mid = e.image.data[0], first = mid * 2e-4; u.size.value.set(w, h); u.spread.value.set(first, Math.log1p((Math.PI - mid * .5) / first)); u.edge.value = e; u.camera.value.set(f.alpha, f.omega, f.pomega, r);
    this.trace.uniforms.pace.value = fine ? .05 : .1; this.trace.uniforms.eyeAt.value.set(r, s, c, 0); this.trace.uniforms.frame.value.set(f.alpha, f.omega, f.pomega, f.rho);
    const old = this.renderer.getRenderTarget(); pass(this.renderer, this.trace, this.tables[k]); this.renderer.setRenderTarget(old);
    [u.near.value, u.later.value, u.skyward.value] = this.tables[k].textures; return true;
  }

  glow(unit) { const u = this.disc.material.uniforms; if (this.unit !== unit) { this.unit = unit; u.glow.value?.dispose(); u.glow.value = glowMap(unit); } }
}
