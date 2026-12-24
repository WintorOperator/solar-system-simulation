// Satellites round Earth. The famous ones are worked out with SGP4, the method satellite trackers use, from orbits measured on
// one day; the great swarms with a simpler sum done on the graphics chip. Far from that day an orbit's height and tilt still
// hold, but the place along it is only an estimate, and the page says so.
import * as THREE from 'three';
import { material } from './render.js';
import { craftDots, craftTrails, swarmDots } from './shaders.js';
import { numbers, uOf } from './storms.js';

const RAD = Math.PI / 180, TAU = 2 * Math.PI, RE = 6378.137, MU = 398600.4418, J2 = 1.08262668e-3, STEPS = 48, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const RANK = { station: 5, telescope: 4, first: 3.5, weather: 2, earth: 2, science: 2, communication: 1.5 }, SURE = 14;           // SURE: days on either side of the measurement for which places can be trusted
/** Earth's turn since the spring point, radians (1982 formula, the one these orbits are defined with). */
const turn = u => { const T = u / 36525, s = 67310.54841 + (876600 * 3600 + 8640184.812866) * T + .093104 * T * T - 6.2e-6 * T ** 3; return ((s % 86400) / 240 * RAD % TAU + TAU) % TAU; };

export class Satellites {
  constructor({ rows }, sgp4) {
    this.sgp4 = sgp4; this.swarms = null; this.here = []; this.mesh = null; this.base = null;
    this.rows = rows.map(r => { const c = { ...r, rank: RANK[r.kind] ?? 1 }; if (r.id === 25544) c.rank = 9; else if (r.id === 20580) c.rank = 8; else if (r.id === 48274) c.rank = 7;
      if (r.tle) { c.rec = sgp4.twoline2satrec(...r.tle); c.epoch = c.rec.jdsatepoch - 2451545; c.el = { i: c.rec.inclo, node: c.rec.nodeo, w: c.rec.argpo, e: c.rec.ecco, M: c.rec.mo, n: c.rec.no * 1440 }; }
      else { const a = RE + (r.orbit.a + r.orbit.b) / 2, k = r.id * .6180339887 % 1; c.epoch = r.up; c.el = { i: r.orbit.i * RAD, node: k * TAU, w: k * 7 % 1 * TAU, e: (r.orbit.b - r.orbit.a) / (2 * a), M: k * 13 % 1 * TAU, n: Math.sqrt(MU / a ** 3) * 86400 }; } return c; });
  }

  /** Orbit that only drifts the way Earth's bulge makes it, for dates far from the measurement. Position in km, not turning with Earth. */
  #drift({ i, node, w, e, M, n }, d) {
    const a = Math.cbrt(MU / (n / 86400) ** 2), k = 1.5 * J2 * (RE / (a * (1 - e * e))) ** 2 * n, m = (M + n * d) % TAU, N = node - k * Math.cos(i) * d, W = w + k * (2 - 2.5 * Math.sin(i) ** 2) * d; let E = m; for (let q = 0; q < 6; q++) E -= (E - e * Math.sin(E) - m) / (1 - e * Math.cos(E));
    const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E), cw = Math.cos(W), sw = Math.sin(W), p = x * cw - y * sw, q = x * sw + y * cw, ci = Math.cos(i), cn = Math.cos(N), sn = Math.sin(N); return [p * cn - q * ci * sn, p * sn + q * ci * cn, q * Math.sin(i)];
  }

  /** Paths measured later: catalogue number → a list of two-line sets, oldest first. */
  renew(sets) {
    for (const c of this.rows) if (c.rec && sets[c.id]) { const own = c.sets?.[0] ?? { rec: c.rec, epoch: c.epoch, el: c.el }, more = sets[c.id].map(l => { const rec = this.sgp4.twoline2satrec(...l); return { rec, epoch: rec.jdsatepoch + (rec.jdsatepochF ?? 0) - 2451545, el: { i: rec.inclo, node: rec.nodeo, w: rec.argpo, e: rec.ecco, M: rec.mo, n: rec.no * 1440 } }; }).filter(s => s.epoch > own.epoch + .01); c.sets = [own, ...more]; c.near = null; }
  }
  /** Work with the path that was measured nearest to this date. */
  #pick(c, u) { if (!c.sets || c.near !== null && Math.abs(u - c.near) < .25) return; c.near = u; Object.assign(c, c.sets.reduce((a, b) => Math.abs(b.epoch - u) < Math.abs(a.epoch - u) ? b : a)); }

  /** Place in space, km from Earth's centre in a frame that does not turn; sure: measured, not estimated. */
  place(c, u) {
    this.#pick(c, u);
    const d = u - c.epoch; if (c.rec && Math.abs(d) < 45) { const s = this.sgp4.sgp4(c.rec, d * 1440); if (s?.position) return [s.position.x, s.position.y, s.position.z]; }
    return this.#drift(c.el, d);
  }
  sure(c, u) { this.#pick(c, u); return !!c.rec && Math.abs(u - c.epoch) <= SURE; }
  /** The same, turning with the ground, in Earth radii along the axis the globe is drawn with. */
  fixed(c, u, g = turn(u)) { const p = this.place(c, u), s = Math.sin(g), k = Math.cos(g); return [(p[0] * k + p[1] * s) / RE, (p[1] * k - p[0] * s) / RE, p[2] / RE]; }
  spin(u) { return turn(u); }
  up(c, u) { return u >= c.up && (c.down === null || u <= c.down + 1); }
  /** Point on the ground below, degrees, and height in km. */
  below(c, u) { const p = this.fixed(c, u), r = Math.hypot(...p), la = Math.asin(p[2] / r); return { lat: la / RAD, lon: Math.atan2(p[1], p[0]) / RAD, high: r * RE - RE * (1 - .00335281 * Math.sin(la) ** 2) }; }

  // ---- words
  tell(c, u, day) {
    const { high } = this.below(c, u), a = this.place(c, u - 1e-4), b = this.place(c, u + 1e-4), v = Math.hypot(...a.map((x, k) => b[k] - x)) / 17.28, n = x => Math.round(x).toLocaleString('en-AU'), size = c.size && c.size >= 1 ? `, ${c.size >= 20 ? Math.round(c.size) : c.size} m ${c.kind === 'communication' && c.size > 20 ? 'across' : 'from end to end'}` : '', turnTime = TAU / c.el.n * 24;
    return [c.what, `Now ${n(high < 2000 ? Math.round(high) : Math.round(high / 100) * 100)} km up, moving at ${v.toFixed(1)} km a second. Once round Earth takes ${turnTime < 3 ? `${Math.round(turnTime * 60)} minutes` : `${turnTime.toFixed(turnTime < 20 ? 1 : 0)} hours`}`, `Launched on ${day(c.up)}${c.down !== null ? `, fell to Earth on ${day(c.down)}` : ''}${size}`, ...(this.sure(c, u) ? [] : ['Its height and tilt are right for this satellite, but where it is along its path on this date is an estimate'])];
  }

  // ---- drawing
  attach(b) {
    const u = b.uniforms, share = { eye: u.eye, sun: u.sun, squash: u.squash, size: { value: 3 }, level: { value: 1 } }, over = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }, N = this.rows.length;
    const g = new THREE.BufferGeometry(), t = new THREE.BufferGeometry(); this.at = new THREE.BufferAttribute(new Float32Array(N * 3), 3); this.look = new THREE.BufferAttribute(new Float32Array(N * 2), 2); g.setAttribute('position', this.at); g.setAttribute('look', this.look);
    this.path = new THREE.BufferAttribute(new Float32Array(5 * STEPS * 6), 3); this.pathLook = new THREE.BufferAttribute(new Float32Array(5 * STEPS * 2), 1); t.setAttribute('position', this.path); t.setAttribute('glow', this.pathLook); for (const a of [this.at, this.look, this.path, this.pathLook]) a.setUsage(THREE.DynamicDrawUsage);
    this.share = share; this.mesh = new THREE.Points(g, material(craftDots, share, over)); this.trails = new THREE.LineSegments(t, material(craftTrails, share, over)); this.cloud = null; for (const m of [this.mesh, this.trails]) { m.frustumCulled = false; m.matrixAutoUpdate = false; b.globe.group.add(m); } this.parent = b.globe.group;
  }

  /** Give the page the swarms once someone asks for them. */
  setSwarms({ made, groups }) {
    const parts = groups.map(g => numbers(g.rows)), n = parts.reduce((s, p) => s + p.length / 8, 0), el = this.elements = { made, n, up: new Float32Array(n), i: new Float32Array(n), node: new Float64Array(n), e: new Float32Array(n), w: new Float64Array(n), M: new Float64Array(n), rate: new Float64Array(n), group: new Float32Array(n) }; let k = 0; this.counts = groups.map((g, j) => [g.name, parts[j].length / 8]);
    parts.forEach((p, j) => { for (let q = 0; q < p.length; q += 8, k++) { el.up[k] = p[q]; el.i[k] = p[q + 1] / 100 * RAD; el.node[k] = p[q + 2] / 100 * RAD; el.e[k] = p[q + 3] / 1e5; el.w[k] = p[q + 4] / 100 * RAD; el.M[k] = p[q + 5] / 100 * RAD; el.rate[k] = p[q + 6] / 1e5 * TAU; el.group[k] = j; } }); this.base = null;
  }

  /** Numbers on the graphics chip are short, so every couple of days all orbits are brought up to date here. */
  #rebase(u) {
    const el = this.elements, n = el.n; if (!this.cloud) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); for (const name of ['orbit', 'pace', 'more']) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(n * 4), 4)); this.cloud = new THREE.Points(g, material(swarmDots, { ...this.share, since: { value: 0 }, turn: { value: 0 }, day: { value: 0 } }, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor })); this.cloud.frustumCulled = false; this.cloud.matrixAutoUpdate = false; this.parent.add(this.cloud); }
    this.base = u; const d = u - el.made, { orbit, pace, more } = this.cloud.geometry.attributes, wrap = x => ((x % TAU) + TAU) % TAU;
    for (let k = 0; k < n; k++) { const N = el.rate[k], a = Math.cbrt(MU / (N / 86400) ** 2), e = el.e[k], q = 1.5 * J2 * (RE / (a * (1 - e * e))) ** 2 * N, dn = -q * Math.cos(el.i[k]), dw = q * (2 - 2.5 * Math.sin(el.i[k]) ** 2); orbit.setXYZW(k, el.i[k], wrap(el.node[k] + dn * d), wrap(el.w[k] + dw * d), wrap(el.M[k] + N * d)); pace.setXYZW(k, dn, dw, N, a / RE); more.setXYZW(k, e, el.up[k], el.group[k], 0); }
    orbit.needsUpdate = pace.needsUpdate = more.needsUpdate = true;
  }

  /** b: Earth. swarm: show the swarms too. mark: the one being followed. */
  /** busy(c): is this one drawn elsewhere, as a craft of its own? */
  update(b, t, rate, { on, swarm, order, ex, dpr, mark, busy }) {
    if (!this.mesh) this.attach(b); const u = uOf(t), g = turn(u), s = Math.sin(g), k = Math.cos(g), fast = Math.abs(rate) > .3; this.here = []; this.share.level.value = 1 / ex; this.share.size.value = dpr; let n = 0, m = 0;
    if (on) for (const c of this.rows) {
      if (!this.up(c, u) || busy?.(c)) continue; const p = this.fixed(c, u, g), sure = this.sure(c, u), i = n * 3; this.at.array.set(p, i); this.look.array.set([(c.rank >= 7 || c.id === mark ? 2.5 : 1.7) + (c.id === mark ? .8 : 0), sure ? 1 : .55], n * 2); n++; this.here.push({ c, p, sure });
      if (fast || (c.rank < 7 && c.id !== mark)) continue; const span = (c.id === mark ? 1 : .3) * TAU / c.el.n, glow = (c.id === mark ? .95 : .7) * (sure ? 1 : .6); let last = p;
      for (let j = 1; j <= STEPS; j++) { const q = this.place(c, u - span * j / STEPS), v = [(q[0] * k + q[1] * s) / RE, (q[1] * k - q[0] * s) / RE, q[2] / RE], o = m * 6; this.path.array.set(last, o); this.path.array.set(v, o + 3); this.pathLook.array[m * 2] = glow * (1 - (j - 1) / STEPS); this.pathLook.array[m * 2 + 1] = glow * (1 - j / STEPS); last = v; m++; }
    }
    this.mesh.geometry.setDrawRange(0, n); this.trails.geometry.setDrawRange(0, m * 2); for (const a of [this.at, this.look, this.path, this.pathLook]) a.needsUpdate = true; this.mesh.visible = n > 0; this.trails.visible = m > 0; this.mesh.renderOrder = order + 1; this.trails.renderOrder = order;
    const many = on && swarm && this.elements; if (many) { if (this.base === null || Math.abs(u - this.base) > 2) this.#rebase(u); const w = this.cloud.material.uniforms; w.since.value = u - this.base; w.turn.value = g; w.day.value = u; } if (this.cloud) { this.cloud.visible = !!many; this.cloud.renderOrder = order; }
  }
}
