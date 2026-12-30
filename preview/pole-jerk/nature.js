// Earth's great natural events, at the place and moment they happened: earthquakes and the waves they send round the world,
// eruptions, tsunamis crossing the oceans, and asteroids exploding in the air.
import * as THREE from 'three';
import { material } from '../../js/render.js';
import { marks } from '../../js/shaders.js';
import { describe, earthRows, NATURAL } from '../../js/events.js';

const RAD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const HOLD = { quake: .7, tsunami: 1.4, eruption: 3, fireball: .3, notable: 2, meteors: 1 }, SLACK = [0, .5, 15.5, 183];      // days an event stays marked; how loosely its date is known
const MOST = 10, SURFACE = 3.8 * 86400 / 6371;                          // the big slow waves of an earthquake roll round the globe at about 3.8 km a second

export class Nature {
  constructor(tiles) { this.tiles = tiles; this.mesh = null; this.now = []; this.last = null; this.onstart = null; }

  /** Everything going on at a moment. rate: days per second; when time flies, events stay long enough to be seen. */
  active(t, rate) {
    const hold = Math.min(400, Math.abs(rate) * 2.6), out = [];
    for (const r of earthRows()) { const [v, kind, p] = r, s = SLACK[p], end = Math.max(v, r.until ?? v); if (r.merged || t < v - s || t > end + s + Math.max(HOLD[kind] ?? 1, r.wave ? 1.4 : 0, hold)) continue; const said = r.said ??= describe(r); out.push({ r, kind, age: t - v, rest: t - end, said, rank: said.weight - Math.min(2.5, Math.max(0, t - v) / Math.max(30, hold) * .5) }); }
    return out.sort((a, b) => b.rank - a.rank);
  }

  attach(b, blend) {
    const u = b.uniforms, g = new THREE.SphereGeometry(1.02, 64, 32); g.rotateX(Math.PI / 2); const list = () => ({ value: Array.from({ length: MOST }, () => new THREE.Vector4()) });
    this.uniforms = { reach: u.reach, slice: u.slice, eye: u.eye, sun: u.sun, squash: u.squash, fluff: u.fluff, waves: { value: null }, wave: { value: new THREE.Vector4() }, count: { value: 0 }, spotAt: list(), spotLook: list(), level: { value: 1 }, grain: { value: .001 } };
    this.mesh = new THREE.Mesh(g, material(marks, this.uniforms, { ...blend, side: THREE.BackSide, defines: { MOST } })); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; b.globe.group.add(this.mesh); this.shape = b.shape;
  }

  /** b: Earth. clock: seconds on the wall, for the pulsing rings. */
  update(b, t, rate, clock, { on, order, ex, f, blend }) {
    if (!this.mesh) this.attach(b, blend); const u = this.uniforms, sq = u.squash.value; this.now = on ? this.active(t, rate) : [];
    // tell the sound when something big happens while time runs
    if (on && this.last !== null && rate > 0) { const from = this.last, big = Math.abs(rate) > .05 ? 3 : 1.5; if (t > from && t - from < 3) for (const e of this.now) if (e.r[0] > from && e.r[0] <= t && e.said.weight >= big) { this.onstart?.(e); break; } } this.last = t;
    let n = 0, wave = null; const slow = Math.abs(rate) <= 1 / 24 + 1e-6;
    for (const e of this.now) {
      if (n >= MOST) break; const { r, kind, age } = e, la = r[3], lo = r[4]; if (la === null || la === undefined) continue; const p = this.shape(la, lo), q = [p[0], p[1], p[2] / sq], l = Math.hypot(...q), C = q.map(v => v / l);
      const w = kind === 'tsunami' ? r : r.wave; if (w && !wave && age >= 0 && age < 1.4 + Math.abs(rate) * 2) { if (w.map !== undefined) wave = [w.map % 5, Math.floor(w.map / 5), Math.min(age, 1.6) * 24, 1 - smooth(1.05, 1.5, age)]; else if (n < MOST - 1) { u.spotAt.value[n].set(...C, 2); u.spotLook.value[n].set(age * 24 * 700 / 6371, 1 - smooth(.10, .45, age), 0, 0); n++; } }
      let look = null;
      if (kind === 'quake') { const m = r[5] ?? 7.5, R = clamp(10 ** (.42 * m - .75) / 6371, .012, .36); look = [R, 1, clock / 2.6 % 1, slow && r[2] === 0 && age > 0 ? age * SURFACE : 0]; }
      else if (kind === 'eruption') { const v = r[5] ?? 3, ash = [0, 0, 0, 60, 170, 420, 800, 1300][clamp(v, 0, 7)] / 6371, d = Math.max(0, age); look = [ash * smooth(0, .25, d + (r[2] ? .2 : 0)), 1 - .8 * smooth(0, 6, e.rest), clock * .05 % 100, (1 - smooth(1.5, 5, d)) * (v > 3 ? .85 : .6)]; }
      else if (kind === 'fireball') { const s = age * 86400; look = [Math.min(.05, .006 * (r[5] || 1) ** .25), s < 0 ? 0 : slow && Math.abs(rate) < 2e-5 ? Math.exp(-s / 2.2) : 1, clock / 2 % 1, 0]; }
      else if (kind === 'notable' || kind === 'meteors') look = null;
      if (look) { u.spotAt.value[n].set(...C, { quake: 0, eruption: 1, fireball: 3 }[kind]); u.spotLook.value[n].set(...look); n++; }
    }
    u.count.value = n; u.waves.value = this.tiles.get('tsunami.webp', wave || n ? 12 : 0, { colour: false, single: true }); u.wave.value.set(...(wave && u.waves.value ? wave : [0, 0, 0, 0])); u.level.value = 1 / ex; u.grain.value = 1 / f; this.mesh.renderOrder = order; this.mesh.visible = n > 0 || !!wave; return this.mesh.visible;
  }
}
export { NATURAL };
