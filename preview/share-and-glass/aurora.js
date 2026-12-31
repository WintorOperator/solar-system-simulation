// Northern and southern lights. How strong they are and how far from the poles they reach comes from the Kp index, the
// measure of disturbance in Earth's magnetic field kept every three hours since 1932; the curtains themselves are drawn.
import * as THREE from 'three';
import { material } from '../../js/render.js';
import { aurora } from '../../js/shaders.js';
import { civilJD } from '../../js/time.js';

const RAD = Math.PI / 180, smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// Earth's magnetic north pole (the axis of the whole field): year, latitude, longitude. From the reference field IGRF-14.
const POLE = [[1900, 78.61, -68.79], [1925, 78.55, -68.27], [1950, 78.47, -68.85], [1975, 78.69, -70.47], [2000, 79.54, -71.57], [2025, 80.79, -72.76]];

export class Aurora {
  /** record: {from, kp} one letter for every three hours; great: storms from before the record, [day, strength]. */
  constructor(record, great = []) { Object.assign(this, { record, great }); this.level = 2.3; this.known = false; this.clock = 0; this.mesh = null; }

  /** The famous solar storms from before the record: strong lights on the nights they were seen. */
  remember(storms) { this.great = storms.filter(s => s[0] < this.record.from).map(s => [s[0], /Carrington|1872|1921/.test(s[3]) ? 9 : 8.3]); }

  /** Kp at a moment. known tells whether it was measured. */
  at(t) {
    const u = civilJD(t) - 2451545, { from, kp } = this.record, x = (u - from) * 8 - .5, i = Math.floor(x), read = k => { const c = kp.charCodeAt(k) - 48; return c >= 0 && c <= 27 ? c / 3 : null; };
    if (i >= 0 && i < kp.length - 1) { const a = read(i), b = read(i + 1); if (a !== null && b !== null) { this.known = true; return a + (b - a) * (x - i); } }
    this.known = false; let k = 2.2; for (const [d, strength] of this.great) { const far = Math.abs(u - d); if (far < 1.6) k = Math.max(k, k + (strength - k) * smooth(1.6, .55, far)); } return k;
  }

  attach(b, blend) {
    const u = b.uniforms, g = new THREE.SphereGeometry(1.0560, 96, 48); g.rotateX(Math.PI / 2);
    this.uniforms = { reach: u.reach, slice: u.slice, eye: u.eye, sun: u.sun, squash: u.squash, fluff: u.fluff, north: { value: new THREE.Vector3() }, south: { value: new THREE.Vector3() }, night: { value: new THREE.Vector3() }, band: { value: new THREE.Vector2() }, open: { value: 1 }, power: { value: 0 }, arcs: { value: 2 }, storm: { value: 0 }, clock: { value: 0 } };
    this.mesh = new THREE.Mesh(g, material(aurora, this.uniforms, { ...blend, side: THREE.BackSide })); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; b.globe.group.add(this.mesh);
  }

  /** Middles of the two ovals of light, and how far from them the lights reach. sun: direction of the Sun in Earth's turning frame. */
  #ovals(t, sun) {
    const year = Math.min(2025, Math.max(1900, 2000 + t / 365.25)), i = Math.min(POLE.length - 2, Math.floor((year - 1900) / 25)), f = (year - POLE[i][0]) / 25, [la, lo] = [1, 2].map(k => (POLE[i][k] + (POLE[i + 1][k] - POLE[i][k]) * f) * RAD);
    const A = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)], up = dot(sun, A), M = unit([0, 1, 2].map(k => up * A[k] - sun[k])), lean = 3.5 * RAD, C = sign => [0, 1, 2].map(k => sign * A[k] * Math.cos(lean) + M[k] * Math.sin(lean));     // the ovals sit a little towards the night side
    const kp = this.level = this.at(t), far = (20 + 2.04 * kp) * RAD; return { north: C(1), south: C(-1), night: M, near: far - (4.5 + .9 * kp) * RAD, far, kp };
  }

  /** Whether any of the lights can be seen: above the horizon, and inside the picture. planes: its four edges, in Earth's frame. */
  inView(t, sun, eye, planes) {
    const o = this.now = this.#ovals(t, sun), D = Math.hypot(...eye);
    for (const c of [o.north, o.south]) { const e = unit(cross(c, Math.abs(c[2]) < .9 ? [0, 0, 1] : [1, 0, 0])), f = cross(c, e);
      for (const a of [o.near - .03, (o.near + o.far) / 2, o.far + .03]) for (let k = 0; k < 24; k++) { const w = k / 24 * 2 * Math.PI, x = Math.sin(a) * Math.cos(w), y = Math.sin(a) * Math.sin(w), z = Math.cos(a), q = [0, 1, 2].map(i => c[i] * z + e[i] * x + f[i] * y);
        if (Math.acos(Math.min(1, dot(q, eye) / D)) > Math.acos(Math.min(1, 1 / D)) + .34) continue; for (const r of [1.012, 1.05]) if (planes.every(p => (p[0] * q[0] + p[1] * q[1] + p[2] * q[2]) * r + p[3] > -.14 * Math.min(1, D - 1))) return true; } }
    return false;
  }

  update(t, dt, rate, still, sun, ex) {
    const u = this.uniforms, { north, south, night, near, far, kp } = this.now ?? this.#ovals(t, sun); u.north.value.set(...north); u.south.value.set(...south); u.night.value.set(...night); u.band.value.set(near, far);
    // thousands of rayleighs, straight through the lights: about 2 on a quiet night, 20 in a lively one, over 100 in a great storm (classes I to IV of the scale used by observers)
    u.open.value = 1 / ex; u.power.value = 10 ** (.08 + .235 * kp); u.arcs.value = 1.6 + .3 * kp; u.storm.value = Math.min(1, Math.max(0, (kp - 4.5) / 4)); if (!still) this.clock += Math.sign(rate) * Math.min(Math.abs(rate) * 86400, 40) * dt * (.55 + .13 * kp);            // seconds on the page's clock: folds drift at some hundred metres a second, rays run along the curtains at a few km a second, faster in storms. When time runs faster they do too, up to a point
    u.clock.value = ((this.clock % 1e5) + 1e5) % 1e5;
  }
}
