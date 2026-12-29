// What happens on the other worlds: the comet that struck Jupiter, giant storms on Saturn, dust storms on Mars, volcanoes
// on Io, dark spots on Neptune, moonquakes. Dates and places come from the records; how the clouds look is drawn.
import * as THREE from 'three';
import { material } from '../../js/render.js';
import { marks, plumes } from '../../js/shaders.js';
import { describe, worldRows } from '../../js/events.js';
import { fromCivilJD } from '../../js/time.js';

const RAD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, at = u => fromCivilJD(u + 2451545);
const HOLD = { 'comet impact': 320, 'impact scar': 200, 'impact flash': .2, quake: .25, hit: .25, 'Great White Spot': 75, 'storm growth': 200, 'bright storm': 60, 'dark spot': 760, 'bright cloud': 30, 'dust storm': 120, eruption: 45, geyser: 20, thunderstorm: 60, rain: 60 }, SLACK = [0, .5, 15.5, 183], MOST = 22;
const SCAR = [0, 2000, 2500, 4200, 6500, 12000];                         // how wide a dark scar each class of hit left, km
/** Io's best-known volcanoes: latitude, longitude, height of the fountain in km (0: a glow only), strength. In order: Prometheus, Loki, Pele, Tvashtar, Pillan, Marduk, Amirani, Maui, Masubi,
 *  Zamama. Places: the IAU's list (data/names.json). Heights: Pele about 300 (Voyager), Prometheus 75, Masubi 100 (Galileo, 1999); the others stand at 80, because fountains of their kind stay below 100. */
const VOLCANOES = [[-1.52, -153.94, 75, .9], [13.01, 51.21, 0, 1.4], [-18.71, 104.72, 300, .75], [62.76, -123.53, 0, .6], [-12.3, 116.71, 0, .5], [-29.64, 150.1, 80, .45], [25.02, -115.18, 80, .4], [19.69, -122.28, 80, .4], [-50.29, -57.3, 100, .4], [18.7, -172.29, 0, .5]];
/** Enceladus's jets rise from four long cracks round its south pole. */
const JETS = Array.from({ length: 14 }, (_, i) => { const crack = i % 4, along = (Math.floor(i / 4) - 1.5) * 9 + crack * 2.3, a = 43 * RAD, x = along * Math.cos(a) - (crack - 1.5) * 8 * Math.sin(a), y = along * Math.sin(a) + (crack - 1.5) * 8 * Math.cos(a); return [Math.hypot(x, y) - 90, Math.atan2(y, x) / RAD, 110 + 260 * ((i * 0.618) % 1), .5 + .5 * ((i * .37) % 1)]; });

export class Elsewhere {
  constructor(tiles, spotLongitude) { Object.assign(this, { tiles, spotLongitude }); this.worlds = new Map(); this.now = {}; this.last = {}; this.onstart = null; this.dust = null; }

  /** Longitude in the frame our Jupiter map turns with (it is carried along with the Great Red Spot). */
  lonAt(world, lon, t) { return world === 'jupiter' ? lon - this.spotLongitude(t) + 38.2 : lon; }

  /** Everything going on at one world. rate: days per second. */
  active(world, t, rate) {
    const hold = Math.min(400, Math.abs(rate) * 2.6), out = [];
    for (const r of worldRows()) {
      if (r[2] !== world) continue; const what = r[3], s = SLACK[r[4]], end = Math.max(r[0], r.until ?? r[0]); if (t < r[0] - s || t > end + s + Math.max(r.until ? 0 : HOLD[what] ?? 20, hold)) continue;
      const said = r.said ??= describe(r); let lat = r[5], lon = r[6]; if (lat !== null && lon === null && ['Great White Spot', 'dark spot', 'bright cloud', 'bright storm', 'thunderstorm'].includes(what)) lon = 0;
      const flash = what === 'quake' || what === 'hit' || what === 'impact flash'; out.push({ r, what, age: t - r[0], rest: t - end, said, lat, lon: lon === null ? null : this.lonAt(world, lon, t), rank: said.weight - Math.min(2.5, Math.max(0, t - r[0]) / Math.max(flash ? 1 : 60, hold) * .5) });
    }
    return out.sort((a, b) => b.rank - a.rank);
  }

  #attach(b, blend, add) {
    const u = b.uniforms, g = new THREE.SphereGeometry(1.02, 64, 32); g.rotateX(Math.PI / 2); const list = () => ({ value: Array.from({ length: MOST }, () => new THREE.Vector4()) });
    const own = { reach: u.reach, slice: u.slice, eye: u.eye, sun: u.sun, squash: u.squash, fluff: { value: null }, waves: { value: this.tiles.blank }, wave: { value: new THREE.Vector4() }, count: { value: 0 }, spotAt: list(), spotLook: list(), level: { value: 1 }, grain: { value: .001 } };
    const mesh = new THREE.Mesh(g, material(marks, own, { ...blend, side: THREE.BackSide, defines: { MOST, ELSEWHERE: 1 } })); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; const w = { own, mesh, fountains: null };
    const list2 = b.name === 'io' ? VOLCANOES.filter(v => v[2]).map(([la, lo, h, k]) => [la, lo, h, h * .85, 0, k]) : b.name === 'enceladus' ? JETS.map(([la, lo, h, k]) => [la, lo, h, h * .42, 1, k]) : null;
    if (list2) {
      const f = new THREE.InstancedBufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); f.setIndex([0, 1, 2, 0, 2, 3]); f.instanceCount = list2.length; const foot = [], form = [], kind = [];
      for (const [la, lo, h, wide, k, strength] of list2) { const p = b.shape(la, lo); foot.push(p[0], p[1], p[2], h / b.R); form.push(p[3], p[4], p[5], wide / b.R); kind.push(k, strength); }
      f.setAttribute('foot', new THREE.InstancedBufferAttribute(new Float32Array(foot), 4)); f.setAttribute('form', new THREE.InstancedBufferAttribute(new Float32Array(form), 4)); f.setAttribute('kind', new THREE.InstancedBufferAttribute(new Float32Array(kind), 2));
      w.fountains = new THREE.Mesh(f, material(plumes, { reach: u.reach, slice: u.slice, eye: u.eye, sun: u.sun, level: own.level, hue: { value: new THREE.Vector3(...(b.name === 'io' ? [.62, .72, 1] : [.86, .94, 1])) } }, { ...add, side: THREE.DoubleSide, depthTest: true })); w.fountains.frustumCulled = false; w.fountains.matrixAutoUpdate = false;
    }
    this.worlds.set(b.name, w); return w;
  }

  /** clock: seconds on the wall, for pulsing rings. */
  update(b, t, rate, clock, { on, order, ex, f, blend, add, fluff }) {
    const name = b.name, list = this.now[name] = on ? this.active(name, t, rate) : [], fixed = name === 'io' || name === 'enceladus'; let w = this.worlds.get(name); if (!w && !list.length && !fixed) { this.last[name] = t; return false; } w ??= this.#attach(b, blend, add);
    if (w.mesh.parent !== b.globe.group) { b.globe.group.add(w.mesh); if (w.fountains) b.globe.group.add(w.fountains); }                // the globe is rebuilt when the haze or clouds are lifted
    const from = this.last[name]; if (on && from !== undefined && rate > 0 && t > from && t - from < 20) for (const e of list) if (e.r[0] > from && e.r[0] <= t && e.r[4] < 3) { this.onstart?.(name, e); break; } this.last[name] = t;
    const u = w.own, sq = u.squash.value, days = Math.abs(rate); let n = 0; const put = (lat, lon, type, ...look) => { if (n >= MOST) return; const p = b.shape(lat, lon), q = [p[0], p[1], p[2] / sq], l = Math.hypot(...q); u.spotAt.value[n].set(q[0] / l, q[1] / l, q[2] / l, type); u.spotLook.value[n].set(...look); n++; };
    if (name === 'io' && on) for (const [la, lo, , k] of VOLCANOES) put(la, lo, 7, .007, .55 * k, clock * .05 % 100, 0);
    for (const e of list) {
      const { what, age, rest, r, lat, lon } = e; if (lat === null || lat === undefined || lon === null) continue; const size = r[7], seed = Math.abs(r[0] * .37) % 1;
      const flash = k => { const s = age * 86400; put(lat, lon, 3, .02 * k, s < 0 ? 0 : days < 2e-5 ? Math.exp(-s / 2.5) : 1, clock / 2 % 1, 0); };
      if (what === 'comet impact') { const c = SCAR[r[11] ?? 0]; if (c && age > 0) put(lat, lon, 4, c / 2 / b.R, smooth(0, .02, age) * Math.exp(-Math.max(0, age - 12) / 75), 1 + Math.min(5, age / 28), seed); if (age < .1) flash(1.6); }
      else if (what === 'impact scar' && age > 0) put(lat, lon, 4, (size ?? 4800) / 2 / b.R * .8, Math.exp(-Math.max(0, age - 12) / 60), 1.5 + Math.min(4, age / 28), seed);
      else if (what === 'impact flash') flash(1);
      else if (what === 'quake') put(lat, lon, 0, .03 + .022 * Math.max(0, (size ?? 2) - 1), 1, clock / 2.6 % 1, 0);
      else if (what === 'hit') { flash(.7); put(lat, lon, 0, .03, .8, clock / 2.6 % 1, 0); }
      else if (what === 'Great White Spot') { const year = r[0] > at(3990) && r[0] < at(3995), end = year ? 262 : 70, big = lat > 25 && lat < 40 || r[0] > at(-3400); put(lat, lon, 5, (year ? 5200 : 4600) / b.R * smooth(-2, 22, age) + .012, smooth(-1, 4, age) * (1 - smooth(end * .8, end * 1.05, age)), Math.min(6.1, (big ? .10 : .07) * Math.max(0, age)), seed); }
      else if (what === 'thunderstorm') put(lat, lon, 5, .018, .8, .22, seed);
      else if (what === 'bright storm') put(lat, lon, 5, (size ?? 8000) / 2 / b.R * .5, .75 * (1 - smooth(40, 60, age)), .25, seed);
      else if (what === 'bright cloud') put(lat, lon, 5, .035, .8, .12, seed);
      else if (what === 'dark spot') { const gone = r.until ? 1 - smooth(-200, 0, t - r.until) : 1, a = (size ?? 6000) / 2 / b.R; put(lat, lon, 6, a, .62 * gone, lat === -20 ? .5 : .55, lat < 0 ? -1 : 1); }
      else if (what === 'eruption') put(lat, lon, 7, .012, 1.5 * (1 - .8 * smooth(10, 45, rest)), clock * .05 % 100, 0);
    }
    u.count.value = n; u.fluff.value = fluff; u.level.value = 1 / ex; u.grain.value = 1 / f; w.mesh.renderOrder = order; w.mesh.visible = n > 0; if (w.fountains) { w.fountains.renderOrder = order + 1; w.fountains.visible = on; } return n > 0;
  }

  /** How pale Jupiter's southern belt has turned: it faded from the middle of 2009 and came back from November 2010. */
  belt(t) { return smooth(at(3500), at(3780), t) * (1 - smooth(at(3966), at(4200), t)); }

  // ---- dust in the air of Mars
  /** Fetch the dust record once Mars is worth a closer look. */
  loadDust(done) {
    if (this.dust) return; this.dust = {}; fetch('data/marsdust.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(d => {
      const read = s => Uint8Array.from(s, c => c.charCodeAt(0) - 35); const image = new THREE.DataTexture(new Uint8Array(432), 24, 18, THREE.RedFormat); image.wrapS = THREE.RepeatWrapping; image.magFilter = image.minFilter = THREE.LinearFilter; image.unpackAlignment = 1; image.needsUpdate = true;
      this.dust = { year: d.year, ref: d.ref, steps: d.steps, typical: read(d.typical), runs: d.runs.map(r => ({ from: r.from, step: r.step, v: read(r.rows) })), image, at: null }; done?.();
    }).catch(() => { this.dust = null; });
  }
  /** Fill the dust map for a moment, u in days from noon on 1 January 2000. Returns how it is known: measured, borrowed or typical. */
  dustAt(u) {
    const d = this.dust; if (!d?.image) return null; const step = Math.round(u * 8); if (d.at === step) return d.how; d.at = step; const out = d.image.image.data, N = 432;
    const mix = (v, x, n) => { const i = clamp(Math.floor(x), 0, n - 1), j = Math.min(n - 1, i + 1), k = clamp(x - i, 0, 1), a = i * N, b = j * N; return q => v[a + q] * (1 - k) + v[b + q] * k; }, run = u2 => { for (const r of d.runs) { const n = r.v.length / N, x = (u2 - r.from) / r.step; if (x >= 0 && x <= n - 1) return mix(r.v, x, n); } return null; };
    const ph = ((((u - d.ref) / d.year) % 1) + 1) % 1 * d.steps - .5, i = Math.floor(ph), a = ((i % d.steps) + d.steps) % d.steps * N, b = (i + 1 + d.steps) % d.steps * N, k = ph - i, usual = q => d.typical[a + q] * (1 - k) + d.typical[b + q] * k, known = run(u); let how = known ? 'measured' : 'typical', get = known ?? usual;
    if (!known) for (const r of worldRows()) if (r[3] === 'dust storm') { const x = u - r.u; if (x > -8 && x < 215) { const like = run(536 + x), w = smooth(-8, 0, x) * (1 - smooth(170, 215, x)); if (like) { how = 'borrowed'; get = q => Math.max(usual(q), like(q) * w); } } }      // the great storms before 1998 borrow the spread of the one in 2001
    for (let q = 0; q < N; q++) out[q] = get(q) + .5; d.image.needsUpdate = true; return d.how = how;
  }
}
