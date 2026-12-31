// Comets and asteroids. They fly like the spacecraft (missions.js) on paths from NASA JPL. This part gives them a body and, near the Sun, a tail.
//
// Sizes and proportions are measured where that was possible; hills and craters are drawn. How long a tail is follows a simple rule: the nearer the Sun,
// the longer. Which way it points is worked out: dust is pushed away gently and falls behind on its way round the Sun, gas is swept straight outwards.
import * as THREE from 'three';
import { material } from '../../js/render.js';
import { AU } from '../../js/ephemeris.js';

const RAD = Math.PI / 180, TILT = 84381.448 / 3600 * RAD, SUN = 132712440041.279, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(a[0], a[1], a[2]), unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dice = seed => () => { seed = seed + 0x6D2B79F5 | 0; let z = Math.imul(seed ^ seed >>> 15, 1 | seed); z = z + Math.imul(z ^ z >>> 7, 61 | z) ^ z; return ((z ^ z >>> 14) >>> 0) / 4294967296; };

// ---------------------------------------------------------------- which way they are turned
const SPINS = new Map();
/** The three axes of a body at a moment, in the page's frame. spin: right ascension and declination of its north pole, its angle at J2000 and degrees a day. Without one, an upright pole and a plausible pace. */
export function turned(c, t, M) {
  let s = SPINS.get(c.id); if (!s) {
    const [ra, dec, w0, pace] = c.spin ?? [0, 0, c.id.length * 40, 360 * 24 / (7 + c.id.length)], tip = v => [v[0], v[1] * Math.cos(TILT) + v[2] * Math.sin(TILT), v[2] * Math.cos(TILT) - v[1] * Math.sin(TILT)], pole = c.spin ? [Math.cos(dec * RAD) * Math.cos(ra * RAD), Math.cos(dec * RAD) * Math.sin(ra * RAD), Math.sin(dec * RAD)] : [0, -Math.sin(TILT), Math.cos(TILT)], node = unit(cross([0, 0, 1], pole));
    s = { z: tip(pole), x: tip(node), y: tip(cross(pole, node)), w0, pace }; SPINS.set(c.id, s);
  }
  const w = (s.w0 + s.pace * t) % 360 * RAD, C = Math.cos(w), S = Math.sin(w); for (let i = 0; i < 3; i++) { M[i] = s.x[i] * C + s.y[i] * S; M[3 + i] = s.y[i] * C - s.x[i] * S; M[6 + i] = s.z[i]; } return M;
}

// ---------------------------------------------------------------- bodies
const speck = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function patchy(x, y, z) { const i = [Math.floor(x), Math.floor(y), Math.floor(z)], f = [x - i[0], y - i[1], z - i[2]].map(v => v * v * (3 - 2 * v)); let v = 0; for (let c = 0; c < 8; c++) v += speck(i[0] + (c & 1), i[1] + (c >> 1 & 1), i[2] + (c >> 2)) * (c & 1 ? f[0] : 1 - f[0]) * (c >> 1 & 1 ? f[1] : 1 - f[1]) * (c >> 2 ? f[2] : 1 - f[2]); return v; }
/** Several rounded lumps grown together: how far their skin is from the middle in this direction. lumps: [middle, half-axes]…, in half-lengths of the body. */
const lumps = list => d => { let sum = 0; for (const [c, a] of list) { const A = d.reduce((s, v, i) => s + (v / a[i]) ** 2, 0), B = d.reduce((s, v, i) => s + v * c[i] / a[i] ** 2, 0), C = c.reduce((s, v, i) => s + (v / a[i]) ** 2, 0) - 1, D = B * B - A * C; if (D > 0) { const t = (B + Math.sqrt(D)) / A; if (t > 0) sum += t ** 14; } } return Math.max(sum ** (1 / 14), .12); };
const egg = (a, b, c) => lumps([[[0, 0, 0], [a, b, c]]]);
// form: the outline; rough: how bumpy, as a share of the size; craters: how many, and the largest; grey: how light the ground is drawn, warm: how reddish
const SHAPES = {
  comet: { form: egg(1, .74, .68), rough: .16, craters: [26, .5], grey: .34, warm: .05 }, halley: { form: lumps([[[.34, 0, 0], [.66, .52, .5]], [[-.45, .04, 0], [.55, .44, .42]]]), rough: .10, craters: [22, .34], grey: .30, warm: .04 },
  duck: { form: lumps([[[-.27, 0, -.06], [.73, .62, .40]], [[.58, .03, .20], [.44, .42, .36]]]), rough: .10, craters: [24, .3], grey: .36, warm: .05 }, twin: { form: lumps([[[.42, 0, 0], [.58, .42, .40]], [[-.45, 0, 0], [.55, .38, .36]]]), rough: .07, craters: [24, .26], grey: .62, warm: .10 },
  cigar: { form: egg(1, .18, .16), rough: .05, craters: [10, .12], grey: .42, warm: .18 }, rock: { form: egg(1, .86, .8), rough: .12, craters: [30, .42], grey: .5, warm: .09 }, shoe: { form: d => { const r = egg(1, .34, .33)(d), x = d[0] * r; return r * (1 + .12 * d[1] * (1 - 3 * x * x)); }, rough: .035, craters: [44, .22], grey: .62, warm: .13 },
  top: { form: d => { const c = Math.hypot(d[0], d[1]), s = Math.abs(d[2]), edge = 1 / (c + .72 * s); return (edge * .34 + .66 * (1 - .10 * s * s)) * (1 + .018 * Math.cos(4 * Math.atan2(d[1], d[0])) * c); }, rough: .075, craters: [34, .24], grey: .36, warm: .02 },
  ceres: { form: egg(1, 1, .925), rough: .008, craters: [240, .17], grey: .44, warm: .03, spots: [[19.86, 239.3, .045, 1.5], [19.75, 242.1, .03, 1.1]] }, vesta: { form: egg(1, .975, .80), rough: .02, craters: [150, .13], grey: .78, warm: .06, basin: { lat: -75, lon: 301, wide: 55, deep: .062, peak: .068 } },
};
/** The body as a mesh, in metres. half: half its longest side. */
export function build(key, half) {
  const s = SHAPES[key], N = 96, r = dice(key.length * 7919 + key.charCodeAt(0)), at = [], dir = [], grey = [], index = [], seam = new Map(), pits = [], P = half; if (!s) throw new Error(`No shape ${key}`);
  for (let k = 0; k < s.craters[0]; k++) { const z = r() * 2 - 1, a = r() * 2 * Math.PI, c = Math.sqrt(1 - z * z), w = Math.max(.022, s.craters[1] * (k + 1) ** -.62 * (.75 + .5 * r())); pits.push({ d: [c * Math.cos(a), c * Math.sin(a), z], w, near: Math.cos(Math.min(3, w * 1.9)), deep: w * (.16 + .1 * r()) * (s.craters[0] > 100 ? .42 : .6) }); }
  const b = s.basin, south = b && [Math.cos(b.lat * RAD) * Math.cos(b.lon * RAD), Math.cos(b.lat * RAD) * Math.sin(b.lon * RAD), Math.sin(b.lat * RAD)], spots = (s.spots ?? []).map(([la, lo, w, much]) => ({ d: [Math.cos(la * RAD) * Math.cos(lo * RAD), Math.cos(la * RAD) * Math.sin(lo * RAD), Math.sin(la * RAD)], w, much }));
  const height = d => {
    let h = s.form(d), light = 0; const q = d.map(v => v * h); let bump = 0, size = 1.7, much = 1; for (let o = 0; o < 5; o++) { bump += (patchy(q[0] * size + 11 + o, q[1] * size + 5, q[2] * size + 3) - .5) * much; size *= 2.13; much *= .52; } h *= 1 + s.rough * bump; light = bump * .22;
    for (const p of pits) { const c = dot(d, p.d); if (c < p.near) continue; const x = Math.acos(Math.min(1, c)) / p.w; if (x < 1) { h -= p.deep * (1 - x * x) * .9; light -= .05 * (1 - x); } h += p.deep * .28 * Math.exp(-(((x - 1) / .28) ** 2)); light += .05 * Math.exp(-(((x - 1) / .35) ** 2)); }
    if (b) { const x = Math.acos(clamp(dot(d, south), -1, 1)) / (b.wide * RAD); if (x < 1.4) h += -b.deep * (1 - smooth(.15, 1, x)) + b.peak * Math.exp(-((x / .24) ** 2)) + .012 * Math.exp(-(((x - 1) / .1) ** 2)); }
    for (const p of spots) { const x = Math.acos(clamp(dot(d, p.d), -1, 1)) / p.w; if (x < 2) light += p.much * Math.exp(-x * x * 2.2); } return [h, light];
  };
  for (let f = 0; f < 6; f++) for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {                    // a cube blown up into a ball, so that the points lie evenly
    const x = Math.tan((i / N * 2 - 1) * Math.PI / 4), y = Math.tan((j / N * 2 - 1) * Math.PI / 4), d = unit([[1, x, y], [-1, -x, y], [-x, 1, y], [x, -1, y], [-y, x, 1], [y, x, -1]][f]), id = d.map(v => Math.round(v * 1e5)).join(); let n = seam.get(id);
    if (n === undefined) { n = dir.length / 3; seam.set(id, n); const [h, light] = height(d); dir.push(...d); at.push(d[0] * h * P, d[1] * h * P, d[2] * h * P); grey.push(light); } const row = f * (N + 1) * (N + 1); index[row + i * (N + 1) + j] = n;
  }
  const faces = [], cell = (f, i, j) => index[f * (N + 1) * (N + 1) + i * (N + 1) + j]; for (let f = 0; f < 6; f++) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = cell(f, i, j), q = cell(f, i + 1, j), c = cell(f, i + 1, j + 1), e = cell(f, i, j + 1); faces.push(a, q, c, a, c, e); }
  const n = dir.length / 3, normal = new Float32Array(n * 3), paint = new Float32Array(n * 4); for (let k = 0; k < faces.length; k += 3) { const [a, q, c] = [faces[k] * 3, faces[k + 1] * 3, faces[k + 2] * 3], u = [at[q] - at[a], at[q + 1] - at[a + 1], at[q + 2] - at[a + 2]], v = [at[c] - at[a], at[c + 1] - at[a + 1], at[c + 2] - at[a + 2]], w = cross(u, v), out = w[0] * dir[a] + w[1] * dir[a + 1] + w[2] * dir[a + 2] < 0 ? -1 : 1; for (const p of [a, q, c]) for (let i = 0; i < 3; i++) normal[p + i] += w[i] * out; }
  let reach = 0; for (let k = 0; k < n; k++) { const w = unit([normal[k * 3], normal[k * 3 + 1], normal[k * 3 + 2]]); normal.set(w, k * 3); const g = clamp(s.grey * (1 + grey[k]), .05, 1.4); paint.set([g * (1 + s.warm), g, g * (1 - s.warm), .1], k * 4); reach = Math.max(reach, Math.hypot(at[k * 3], at[k * 3 + 1], at[k * 3 + 2])); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.BufferAttribute(normal, 3)); g.setAttribute('paint', new THREE.BufferAttribute(paint, 4)); g.setIndex(faces); return { geometry: g, radius: reach, aim: 'spin' };
}

// ---------------------------------------------------------------- tails
const STEPS = 26, MOST = 8, glow = {
  vertex: `in vec4 look; in vec3 hue; out vec3 vL, vD; out vec4 vC; uniform vec2 lens, shift; void main() { gl_Position = vec4(position.xy, 0., 1.); vD = vec3((position.xy - shift) * lens, position.z); vL = look.xyz; vC = vec4(hue, look.w); }`,
  fragment: `in vec3 vL, vD; in vec4 vC; out vec4 result; uniform int hiders; uniform vec4 hider[8]; uniform float hiderFar[8];      // worlds that can stand in front: direction, sine of angular radius, distance
void main() { float a = vL.z > .5 ? pow(max(0., 1. - length(vL.xy)), 2.6) : exp(-vL.y * vL.y * 3.4) * smoothstep(1., .72, abs(vL.y)) * pow(max(0., 1. - vL.x), 1.35); vec3 d = normalize(vec3(vD.xy, -1.));
  for (int i = 0; i < 8; i++) {
    if (i >= hiders) break; float along = dot(d, hider[i].xyz), off = length(cross(d, hider[i].xyz)); if (along <= 0. || off >= hider[i].w) continue;
    if (vD.z > (along - sqrt(hider[i].w * hider[i].w - off * off)) * hiderFar[i]) discard;
  }
  if (a < .002) discard; result = vec4(vC.rgb * a * vC.a, 0.); }` };
export class Tails {
  /** screen: the stage's lens and shift; worlds: those that can stand in front, as for the orbit lines. */
  constructor(scene, { lens, shift }, { hiders, hider, hiderFar }) {
    const n = MOST * (2 * (STEPS + 1) * 2 + 4), g = new THREE.BufferGeometry(); this.at = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.look = new THREE.BufferAttribute(new Float32Array(n * 4), 4); this.hue = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.index = new THREE.BufferAttribute(new Uint16Array(MOST * (2 * STEPS + 1) * 6), 1);
    for (const a of [this.at, this.look, this.hue, this.index]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.at); g.setAttribute('look', this.look); g.setAttribute('hue', this.hue); g.setIndex(this.index);
    this.mesh = new THREE.Mesh(g, material(glow, { lens, shift, hiders, hider, hiderFar }, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 89990; scene.add(this.mesh);
  }
  /** How awake a comet is at this distance from the Sun (0 to 1), and how long its two tails are (km): dust, gas. */
  static of(b) { const [dust, gas, wakes] = b.c.tail, r = b.sunFar / AU, on = 1 - smooth(wakes * .3, wakes, r), grow = Math.min(3, 1 / r) * on; return { on, dust: dust * AU * grow, gas: gas * AU * grow }; }

  /** fleet: the comets on show. shown(p): where a place round the Sun (km) appears, relative to the camera, while distances may be squeezed. */
  dress(fleet, cam, ex, shown) {
    let v = 0, i = 0; const P = this.at.array, L = this.look.array, H = this.hue.array, I = this.index.array, { width: W, height: T, f, right, up, back } = cam, near = 1e-3, see = o => { const z = -dot(o, back); return z > near ? [W / 2 + cam.shift[0] + f * dot(o, right) / z, T / 2 + cam.shift[1] - f * dot(o, up) / z, z] : null; };
    let own = 0; const put = (x, y, a, b, kind, alpha, hue, far) => { P.set([2 * x / W - 1, 1 - 2 * y / T, far - own], v * 3); L.set([a, b, kind, alpha], v * 4); H.set(hue, v * 3); return v++; };
    for (const { b, strength } of fleet.slice(0, MOST)) {
      const t = Tails.of(b); if (t.on < .01) continue; own = b.R * b.E * 1.05; const out = b.sun.map(x => -x), S = b.S, V = [S[3], S[4], S[5]], along = dot(V, out), w = V.map((x, k) => x - along * out[k]), across = len(w), lag = unit(w), d = b.sunFar, place = out.map(x => x * d), pull = SUN / (d * d) * .5, turn = across / d, base = shown(place), close = smooth(2e3, 9e4, b.dist);
      for (const [length, hue, bright, wide, dusty] of [[t.dust, [1, .93, .80], .62, .15, true], [t.gas, [.42, .62, 1], .40, .045, false]]) {
        const pts = []; for (let k = 0; k <= STEPS; k++) {
          const u = k / STEPS, q = length * u ** 1.6, y = dusty ? 2 / 3 * turn * Math.sqrt(2 * q / pull) * q : q * across / 400, p = place.map((x, j) => x + out[j] * q - lag[j] * Math.min(y, q * 1.2)), o = shown(p).map((x, j) => b.off[j] + x - base[j]), s = see(o); if (!s) break; const e = shown(p.map((x, j) => x + lag[j] * length * .01)), scale = len(e.map((x, j) => x - (o[j] - b.off[j] + base[j]))) / (length * .01); pts.push([s[0], s[1], Math.max(1.1, f * (wide * q + .012 * length) * scale / s[2]), u, len(o)]);
        }
        if (pts.length < 3) continue; const dim = bright * t.on * strength * close * clamp(Math.hypot(pts.at(-1)[0] - pts[0][0], pts.at(-1)[1] - pts[0][1]) / 9, 0, 1) / ex; let last = null;
        for (let k = 0; k < pts.length; k++) { const a = pts[Math.max(0, k - 1)], c = pts[Math.min(pts.length - 1, k + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, nx = -(c[1] - a[1]) / l, ny = (c[0] - a[0]) / l, [x, y, r, u, far] = pts[k], one = put(x + nx * r, y + ny * r, u, 1, 0, dim, hue, far), two = put(x - nx * r, y - ny * r, u, -1, 0, dim, hue, far); if (last) { I.set([last[0], last[1], one, last[1], two, one], i); i += 6; } last = [one, two]; }
      }
      const s = see(b.off); if (!s) continue; const o2 = shown(place.map((x, j) => x + lag[j] * 1e5)), r = clamp(f * 1.6e5 * t.on * len(o2.map((x, j) => x - base[j])) / 1e5 / s[2], 5 + 7 * t.on, Math.min(W, T) * .45), q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => put(s[0] + x * r, s[1] + y * r, x, y, 1, .75 * t.on * strength * (.12 + .88 * close) / ex, [.80, 1, .90], b.dist)); I.set([q[0], q[1], q[2], q[0], q[2], q[3]], i); i += 6;                                   // the head: gas glowing round it
    }
    for (const a of [this.at, this.look, this.hue, this.index]) a.needsUpdate = true; this.mesh.geometry.setDrawRange(0, i); this.mesh.visible = i > 0;
  }
}
