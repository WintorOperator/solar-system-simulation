// Spacecraft among the worlds: where each one is, the path it drew, its name and, close up, the craft itself.
//
// The paths come from flights.js. Each craft behaves like a tiny world: the camera can fly to it and circle it, and a tap
// opens its card. Launches without a recorded path rise from their pad along a line that is worked out here.
import * as THREE from 'three';
import { PARENT, MOONS_OF, AU, YEAR, position, moonOffset, orientation, ready, loadCentury, gm, radii } from '../../js/ephemeris.js';
import { unpack } from '../../js/flights.js';
import { material } from '../../js/render.js';
import * as glsl from '../../js/shaders.js';
import { uOf, tOf } from '../../js/storms.js';

const TAU = Math.PI * 2, RAD = Math.PI / 180, DAY = 86400, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(a[0], a[1], a[2]), unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const linear = hex => new THREE.Color(hex);
const OVER = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true };
// While distances are squeezed, a craft this near to a planet (km) keeps its true distance from it, and beyond the second number it is squeezed like everything else.
const HOLD = { mercury: [6e4, 1.1e5], venus: [1.5e5, 6e5], earth: [5e5, 1.6e6], mars: [1.5e5, 5.5e5], jupiter: [3e6, 8e6], saturn: [4e6, 1e7], uranus: [1e6, 4e6], neptune: [1e6, 4e6], pluto: [6e4, 1.8e5] };
const home = body => PARENT[body] ?? body, LAPS = 1.2, SPIN = TAU / 86164.1;                                       // SPIN: how fast the Earth turns, radians a second
/** A point near the Earth (from its middle, km), carried round with the ground for so many seconds. */
const carried = (p, M, seconds) => { const a = SPIN * seconds, c = Math.cos(a), s = Math.sin(a), k = [M[6], M[7], M[8]], d = dot(p, k) * (1 - c), x = cross(k, p); return [p[0] * c + x[0] * s + k[0] * d, p[1] * c + x[1] * s + k[1] * d, p[2] * c + x[2] * s + k[2] * d]; };

/** One spacecraft, in the shape the stage expects of a world. */
class Craft {
  constructor(c) {
    Object.assign(this, { name: c.id, c, flight: c.flight, type: 'craft', guest: null, own: null, as: null, parent: null, info: { name: c.name, kind: c.kind, about: c.about, colour: c.hue, icon: 0, expose: 1.15, facts: c.facts }, outer: 1, within: null, holds: false, bend: null, grow: null, under: false });
    this.size(4); this.wears = null; this.at = [0, 0, 0]; this.shown = [0, 0, 0]; this.off = [0, 0, 0]; this.sun = [1, 0, 0]; this.sunFar = AU; this.S = new Float64Array(6); this.M = new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1]); this.x = this.y = this.z = this.px = this.dist = 0; this.E = 1; this.seen = 0; this.near = 0; this.ruler = 'sun'; this.here = false; this.light = 1; this.nearby = null;
    this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; this.group.visible = false; this.shapes = new Map(); this.track = new Track(c.flight); this.dotColour = linear(c.hue);
  }
  size(metres) { this.R = metres / 1000; this.radii = [this.R, this.R, this.R]; this.mean = this.R; }
  get system() { return home(this.ruler); }
  /** Which model it wears at this moment: some leave a part behind on the way. */
  model(t) { const m = this.c.model; return typeof m === 'string' ? m : (m.find(q => q[1] === null || t < q[1]) ?? m.at(-1))[0]; }
}

/** Satellites that can be visited like the other craft: their number in data/satellites.json, the words for their card, and the missions that belong to their story. */
const RESIDENTS = {
  iss: { number: 25544, rank: 4, hue: '#e8edf2', kind: 'Space station, five space agencies', about: 'A home and laboratory in orbit, as long as a football pitch. There have been people aboard every day since November 2000.', facts: [['Size', '109 m from end to end'], ['Mass', 'About 420 tonnes'], ['Crew', 'Usually seven people'], ['Sunrises', '16 every day']], end: 'The model shows the station as it is today. It was put together in space, piece by piece, from 1998 on.', missions: ['International Space Station', 'Expedition 1', 'STS-135', 'Crew Dragon Demo-2'] },
  hubble: { number: 20580, rank: 4, hue: '#dfe6ee', kind: 'Space telescope, NASA and ESA', about: 'It circles above the air, which blurs the view from the ground. Its pictures helped to work out the age of the universe, and to show that it grows faster and faster.', facts: [['Size', '13.2 m long and 4.2 m wide'], ['Mass', 'About 12 tonnes'], ['Main mirror', '2.4 m across'], ['Laps of Earth', '15 every day']], end: 'Here it always looks north with its panels to the Sun. The real one turns to whatever it is observing.', missions: ['Hubble Space Telescope', 'STS-61'] },
  tiangong: { number: 48274, rank: 3, hue: '#f0e2cf', kind: 'Space station, China', about: 'China’s home in orbit. Its name means heavenly palace. Crews usually stay for about six months.', facts: [['Size', 'More than 55 m across its widest wings'], ['Mass', 'About 100 tonnes with visiting ships'], ['Crew', 'Usually three people'], ['Main parts', 'Tianhe, Wentian and Mengtian']], end: 'The model shows the station as it has been since its third part arrived in 2022.', missions: ['Tiangong'] },
};
/** The way of a satellite. Its places are worked out by satellites.js, so there is no list of points. */
class Circling {
  constructor(sats, c) { this.sats = sats; this.c = c; this.from = tOf(c.up); this.to = c.down === null ? Infinity : tOf(c.down); this.at = [this.from, this.to]; this.spells = [{ body: 'earth', mu: gm('earth'), i: 0, n: 2, from: this.from, to: this.to }]; this.lap = TAU / c.el.n; }
  flying(t) { return t >= this.from && t <= this.to; }
  spell() { return this.spells[0]; }
  /** Where it was at one moment, from the middle of the Earth (km). M: how the Earth is turned at the moment now. */
  spot(then, now, M) { const v = this.sats.fixed(this.c, uOf(then), this.sats.spin(uOf(now))), R = radii('earth')[0]; return [0, 1, 2].map(i => R * (v[0] * M[i] + v[1] * M[3 + i] + v[2] * M[6 + i])); }
  state(t, out = new Float64Array(6)) { const h = 1e-5, M = orientation('earth', t), p = this.spot(t, t, M), a = this.spot(t - h, t, M), b = this.spot(t + h, t, M); for (let i = 0; i < 3; i++) { out[i] = p[i]; out[i + 3] = (b[i] - a[i]) / (2 * h * DAY); } return out; }
}
/** The lap it has just flown, newest point first. */
class Lap {
  constructor(flight) { this.flight = flight; this.course = null; }
  local(t, centre, laps, put) { const { flight } = this, n = 200, M = orientation('earth', t); if (centre === 'earth') for (let i = 1; i <= n; i++) { const then = t - flight.lap * Math.min(laps, 1) * i / n; if (then < flight.from) return; put(...flight.spot(then, t, M), i / n, then); } }
  round() { return null; }
}

/** The path as points, close together where it bends. Made stretch by stretch when it is wanted, and kept. */
class Track {
  constructor(flight) { this.flight = flight; this.kept = new Map(); this.course = null; }
  #point(s, t) { const o = new Float64Array(7); this.flight.state(t, o.subarray(1), s); o[0] = t; return o; }
  /** From node i to the next, without the last point: [time, x, y, z]…, and how far it turns round the middle. */
  piece(s, i) {
    const old = this.kept.get(i); if (old) return old; const { at } = this.flight, a = at[i], b = at[i + 1], out = []; let turned = 0; if (this.kept.size > 700) this.kept.clear();
    const angle = (p, q, k) => { const u = p.subarray(k, k + 3), v = q.subarray(k, k + 3), c = cross(u, v); return Math.atan2(len(c), dot(u, v)); };
    const cut = (P, Q, deep) => { const turn = angle(P, Q, 1), r = len(P.subarray(1, 4)) / len(Q.subarray(1, 4)); if (deep < 9 && Q[0] - P[0] > 2e-5 && (angle(P, Q, 4) > .06 || turn > .15 || r > 1.35 || r < .74)) { const m = this.#point(s, (P[0] + Q[0]) / 2); cut(P, m, deep + 1); cut(m, Q, deep + 1); } else { out.push(P[0], P[1], P[2], P[3]); turned += turn; } };
    const A = this.#point(s, a), r0 = len(A.subarray(1, 4)), grip = 2 / r0 - (A[4] ** 2 + A[5] ** 2 + A[6] ** 2) / s.mu, lap = grip > 0 ? TAU * Math.sqrt(1 / (grip ** 3 * s.mu)) / DAY : Infinity, n = Math.min(400, Math.max(1, Math.ceil((b - a) / lap * 9))); let P = A;                       // a stretch can hold several laps
    for (let k = 1; k <= n; k++) { const Q = this.#point(s, a + (b - a) * k / n); cut(P, Q, 0); P = Q; } const p = { points: Float64Array.from(out), turned }; this.kept.set(i, p); return p;
  }
  /** The way so far round one body, newest point first: calls put(x, y, z, share of the way back 0..1, when it was there). */
  local(t, centre, laps, put) {
    const { flight } = this, { spells, at } = flight, now = flight.spell(t); let k = spells.indexOf(now), turned = 0, done = false, n = 0, loops = 0; const tmp = [0, 0, 0], most = laps * TAU, parts = [];
    for (; k >= 0 && !done; k--) {
      const s = spells[k]; if (s.body !== centre && PARENT[s.body] !== centre) break; let i = s.i + s.n - 2; if (s === now) { let a = s.i, b = s.i + s.n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (at[m] <= t) a = m; else b = m; } i = Math.min(a, s.i + s.n - 2); }
      for (; i >= s.i; i--) { const p = this.piece(s, i); parts.push([s, p.points]); if (s.body === centre) { n += p.points.length / 4; turned += p.turned; } else loops += p.points.length / 4; if (turned > most || n > 1100) { done = true; break; } }
    }
    // walk back point by point, and stop after the last so many laps
    let angle = 0, last = null, count = 0; const thin = Math.ceil(loops / 320), all = Math.min(turned, most) || 1, first = parts.length ? parts.at(-1)[1][0] : t, whole = !done; for (const [s, p] of parts) for (let j = p.length - 4; j >= 0; j -= 4) {
      if (p[j] > t) continue; let x = p[j + 1], y = p[j + 2], z = p[j + 3]; if (s.body !== centre) { if (count++ % thin) continue; if (!ready(p[j])) return; const o = moonOffset(s.body, p[j], tmp); x += o[0]; y += o[1]; z += o[2]; }
      if (s.body === centre) { const l = Math.hypot(x, y, z), u = [x / l, y / l, z / l]; if (last) { const c = clamp(dot(u, last), -1, 1); angle += Math.acos(c); } last = u; } if (angle > most) return; put(x, y, z, whole ? (t - p[j]) / (t - first || 1) : angle / all, p[j]);
    }
  }

  /** The whole way round the Sun, once: [time, x, y, z]… and the angle turned so far. Null while the planets' places are still loading. */
  round() {
    if (this.course) return this.course; const { spells } = this.flight, out = [], place = [0, 0, 0], sun = [0, 0, 0], none = [0, 0, 0];
    const by = (body, t, o) => { position(body, t, place); position('sun', t, sun); out.push(t, place[0] - sun[0] + o[0], place[1] - sun[1] + o[1], place[2] - sun[2] + o[2]); };
    for (const s of spells) for (const t of [s.from, s.to]) if (s.body !== 'sun' && !ready(t)) { loadCentury(t).catch(() => {}); return null; }
    for (const s of spells) {
      if (s.body === 'sun') { for (let i = s.i; i < s.i + s.n - 1; i++) out.push(...this.piece(s, i).points); continue; }
      // past a planet: the real bend. In orbit round one: just the planet's own way
      const p = home(s.body), parts = []; let turned = 0; if (p === s.body) for (let i = s.i; i < s.i + s.n - 1 && turned < TAU; i++) { const q = this.piece(s, i); parts.push(q.points); turned += q.turned; }
      if (parts.length && turned < TAU) { let far = 0, last = null; for (const q of parts) for (let k = 0; k < q.length; k += 4) far = Math.max(far, Math.hypot(q[k + 1], q[k + 2], q[k + 3])); for (const q of parts) for (let k = 0; k < q.length; k += 4) { const o = [q[k + 1], q[k + 2], q[k + 3]]; if (last && Math.hypot(o[0] - last[0], o[1] - last[1], o[2] - last[2]) < far * .06) continue; last = o; by(p, q[k], o); } continue; }
      const n = Math.max(1, Math.ceil((s.to - s.from) / (YEAR[p] / 80))); for (let k = 0; k < n; k++) { const t = s.from + (s.to - s.from) * k / n; if (!ready(t)) { loadCentury(t).catch(() => {}); return null; } by(p, t, none); }
    }
    const P = Float64Array.from(out), n = P.length / 4, turned = new Float64Array(n); for (let i = 1; i < n; i++) { const a = [P[i * 4 - 3], P[i * 4 - 2], P[i * 4 - 1]], b = [P[i * 4 + 1], P[i * 4 + 2], P[i * 4 + 3]]; turned[i] = turned[i - 1] + Math.atan2(len(cross(a, b)), dot(a, b)); } this.kept.clear(); return this.course = { P, n, turned };
  }
  /** Which of those points are behind it at a moment: from the first to the last, going back so many radians. */
  since(t, back) { const { P, n, turned } = this.course; let a = 0, z = n; while (a < z) { const m = (a + z) >> 1; if (P[m * 4] <= t) a = m + 1; else z = m; } const hi = a - 1; let lo = hi; while (lo > 0 && turned[hi] - turned[lo] < back && hi - lo < 1000) lo--; return [lo, hi]; }
}

/** One glowing line of up to so many points, written afresh every frame, relative to the camera. */
class Thread {
  constructor(shared, scene, most, hue) {
    this.most = most; this.data = new Float32Array((most + 1) * 4); this.buffer = new THREE.InstancedInterleavedBuffer(this.data, 4); this.buffer.setUsage(THREE.DynamicDrawUsage); const g = this.geometry = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
    g.setAttribute('a', new THREE.InterleavedBufferAttribute(this.buffer, 4, 0)); g.setAttribute('b', new THREE.InterleavedBufferAttribute(this.buffer, 4, 4)); this.uniforms = { ...shared, width: { value: 1.35 }, colour: { value: linear(hue) }, alpha: { value: 1 } }; this.shared = shared;
    this.mesh = new THREE.Mesh(g, material(glsl.trail, this.uniforms, { ...OVER, side: THREE.DoubleSide })); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 90000; scene.add(this.mesh); this.n = 0;
  }
  start() { this.n = 0; }
  put(x, y, z, glow) { if (this.n > this.most) return; const o = this.n++ * 4, d = this.data; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = glow; }
  end(level, broad = 1) { const on = this.mesh.visible = level > .01 && this.n > 1; if (!on) return; this.uniforms.width.value = this.shared.width.value * broad; this.geometry.instanceCount = this.n - 1; this.buffer.clearUpdateRanges(); this.buffer.addUpdateRange(0, this.n * 4); this.buffer.needsUpdate = true; this.uniforms.alpha.value = level; }
}

/** A craft's own shadow on itself: its outline seen from the Sun, with depths. */
const shadeScene = new THREE.Scene(), shadeCamera = new THREE.Camera(); let shadeMesh = null;
class Shade {
  constructor(geometry, u) { this.geometry = geometry; this.u = u; this.last = null; }
  turn(renderer, sun) {
    if (this.last && dot(this.last, sun) > .999999) return; this.last = sun; const side = unit(cross(Math.abs(sun[2]) > .9 ? [1, 0, 0] : [0, 0, 1], sun)), up = cross(sun, side); this.u.turn.value.set(...side, ...up, ...sun);
    if (!this.map) { const n = 1024, depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); this.map = new THREE.WebGLRenderTarget(n, n, { depthTexture, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.u.shade.value = depthTexture; }
    shadeMesh ??= Object.assign(new THREE.Mesh(this.geometry, material(glsl.vesselShade, { turn: { value: null }, size: { value: 1 } }, { depthTest: true, depthWrite: true, colorWrite: false, side: THREE.DoubleSide })), { frustumCulled: false }); if (!shadeMesh.parent) shadeScene.add(shadeMesh);
    shadeMesh.geometry = this.geometry; shadeMesh.material.uniforms.turn.value = this.u.turn.value; shadeMesh.material.uniforms.size.value = this.u.size.value; renderer.setRenderTarget(this.map); renderer.clear(true, true, false); renderer.render(shadeScene, shadeCamera); renderer.setRenderTarget(null);
  }
}

export class Missions {
  constructor(stage, record, rows = []) {
    this.stage = stage; this.sizes = record.sizes; this.fleet = unpack(record).map(c => new Craft(c)); this.of = Object.fromEntries(this.fleet.map(b => [b.name, b])); for (const b of this.fleet) { stage.bodies[b.name] = b; stage.scene.add(b.group); } this.here = []; this.marked = null; this.shaped = null; this.t = NaN;
    this.rows = rows; this.launches = rows.filter(r => r.what === 'launch' && r.place && !(r.craft && this.of[r.craft])); this.lifts = rows.filter(r => r.what === 'launch' && !r.loose); this.sites = rows.filter(r => r.what === 'landing' && r.place && r.world && r.world !== 'earth'); this.rising = []; this.lines = new Map(); this.#dots();
  }
  #dots() {
    const n = 64, g = new THREE.BufferGeometry(); this.dotAt = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.dotTint = new THREE.BufferAttribute(new Float32Array(n * 4), 4); for (const a of [this.dotAt, this.dotTint]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.dotAt); g.setAttribute('tint', this.dotTint);
    this.dots = new THREE.Points(g, material(glsl.ghosts, { dpr: { value: 1 } }, OVER)); this.dots.frustumCulled = false; this.dots.renderOrder = 90002; this.stage.scene.add(this.dots);
  }
  /** The best-known satellites can be visited too, once their orbits have arrived. */
  adopt(sats) {
    for (const [id, w] of Object.entries(RESIDENTS)) { const sat = sats.rows.find(r => r.id === w.number); if (!sat || this.of[id]) continue; const flight = new Circling(sats, sat), b = new Craft({ ...w, id, name: sat.name, model: id, launch: flight.from, known: flight.from, best: null, flight }); b.sat = sat; b.track = new Lap(flight); b.level = new Float64Array(9); this.fleet.push(b); this.of[id] = b; this.stage.bodies[id] = b; this.stage.scene.add(b.group); }
  }
  /** Comets and asteroids join them. kit: their bodies and tails (visitors.js). */
  enlist(record, kit) { this.wild = kit; this.tails = new kit.Tails(this.stage.scene, this.stage, this.stage.trailShared); for (const c of unpack(record)) { const b = new Craft(c); b.visitor = true; this.fleet.push(b); this.of[c.id] = b; this.stage.bodies[c.id] = b; this.stage.scene.add(b.group); } }
  /** Is it worth showing on its own? Comets when they have a tail, asteroids around the days when they pass close by, and always the two largest. */
  awake(b) { const { c } = b, r = b.sunFar / AU; return !!c.always || !!c.tail && r < c.tail[2] || c.sort === 'star' && r < 6 || !!c.near?.some(d => Math.abs(d - this.t) < 40); }
  /** How much of the sky a comet and its tail take up as seen from Earth, in degrees, or 0 while it has none. */
  breadth(b) { const t = b.visitor && b.c.tail && b.here ? this.wild.Tails.of(b) : null; if (!t || t.on < .06) return 0; const e = this.stage.bodies.earth.at, p = [0, 1, 2].map(i => b.at[i] - e[i]), L = Math.max(t.dust, t.gas * .85), q = p.map((v, i) => v - b.sun[i] * L); return Math.acos(clamp(dot(p, q) / len(p) / len(q), -1, 1)) / RAD; }
  /** Is this satellite shown as a craft at the moment, with its own dot, line and name? */
  riding(sat) { return this.here.some(b => b.sat === sat && b.seen > .5); }
  get on() { return this.stage.options.probes !== false; }
  /** Is it under way at this moment? */
  flying(id, t = this.stage.t) { const b = this.of[id]; return !!b && b.flight.flying(t); }

  // ---- where they are
  locate(t, stage) {
    const ran = t - this.t; if (ran > 0 && ran < .005 && this.on) for (const r of this.lifts) if (r.t > this.t && r.t <= t) { this.onlaunch?.(r); break; }                    // time has just run past a lift-off
    this.t = t; this.here = []; const sun = stage.bodies.sun;
    for (const b of this.fleet) {
      b.here = b.flight.flying(t); if (!b.here) { b.seen = 0; b.group.visible = false; continue; } this.here.push(b); const m = b.model(t); if (m !== b.wears) { b.wears = m; b.size(b.c.size ?? this.sizes[m] ?? 4); } const s = b.spell = b.flight.spell(t), S = b.flight.state(t, b.S, s), r = stage.bodies[s.body]; b.ruler = s.body; for (let i = 0; i < 3; i++) b.at[i] = r.at[i] + S[i];
      const h = [b.at[0] - sun.at[0], b.at[1] - sun.at[1], b.at[2] - sun.at[2]], d = b.far = b.sunFar = len(h), k = stage.pull(d); for (let i = 0; i < 3; i++) b.sun[i] = -h[i] / d;
      const p = s.body === 'sun' ? this.#beside(b, s) : home(s.body); let w = 0, off = null; if (p) { const q = stage.bodies[p]; off = [b.at[0] - q.at[0], b.at[1] - q.at[1], b.at[2] - q.at[2]]; const g = len(off); w = k === 1 ? 0 : 1 - smooth(HOLD[p][0], HOLD[p][1], g); b.beside = p; b.gap = g; } else { b.beside = null; b.gap = Infinity; }
      for (let i = 0; i < 3; i++) { const far = sun.shown[i] + h[i] * k; b.shown[i] = w ? far * (1 - w) + (stage.bodies[p].shown[i] + off[i]) * w : far; } if (s.body !== 'sun' && k === 1) for (let i = 0; i < 3; i++) b.shown[i] = r.shown[i] + S[i];
      this.#aim(b, t, stage);
    }
    this.#rise(t, stage);
  }
  /** The world that looks biggest from there, with its place relative to the craft (km): the one it is visiting. The Sun, when nothing else is near. */
  beside(b) {
    const { bodies } = this.stage, off = n => { const w = bodies[n].at; return [w[0] - b.at[0], w[1] - b.at[1], w[2] - b.at[2]]; }; let best = 'sun', v = off('sun'), size = bodies.sun.R / len(v); if (b.system !== 'sun') for (const n of [b.system, ...(MOONS_OF[b.system] ?? [])]) { const q = off(n), k = bodies[n].R / len(q); if (k > size && k > .004 || n === b.ruler && best === 'sun') { best = n; v = q; size = k; } } return { name: best, v, away: len(v), world: bodies[best] };
  }
  /** The planet it has just left or is about to reach. */
  #beside(b, s) { const L = b.flight.spells, k = L.indexOf(s), a = L[k - 1], c = L[k + 1], near = a && c ? this.t - s.from < s.to - this.t ? a : c : a ?? c; return near && near.body !== 'sun' ? home(near.body) : null; }
  /** Which way it points: its dish to Earth, its shield to the Sun, or its nose along the way. And how much sunlight falls on it. */
  #aim(b, t, stage) {
    if (b.visitor) { this.wild.turned(b.c, t, b.M); b.light = 1; return; }
    const how = b.shape?.aim ?? 'earth', e = stage.bodies.earth.at, z = how === 'sun' ? b.sun : how === 'along' ? unit([b.S[3], b.S[4], b.S[5]]) : unit([e[0] - b.at[0], e[1] - b.at[1], e[2] - b.at[2]]), x = unit(cross(Math.abs(z[2]) > .98 ? [0, 1, 0] : [0, 0, 1], z)), y = cross(z, x); b.M.set([...x, ...y, ...z]); b.light = 1;
    if (b.level) { const up = unit(b.S), side = unit(cross(up, [b.S[3], b.S[4], b.S[5]])), ahead = cross(side, up); b.level.set([...ahead, ...side, ...up]); if (how === 'along') b.M.set([...side, ...up, ...ahead]); }                    // a station keeps its floor to the Earth, and the camera goes round with it
    if (b.ruler !== 'sun') for (const n of [b.ruler, home(b.ruler)]) { const w = stage.bodies[n], v = [w.at[0] - b.at[0], w.at[1] - b.at[1], w.at[2] - b.at[2]], along = dot(v, b.sun); if (along <= 0) continue; const miss = Math.sqrt(Math.max(0, dot(v, v) - along * along)), blur = Math.max(w.mean * .004, along * 695700 / b.sunFar); b.light = Math.min(b.light, smooth(w.mean - blur, w.mean + blur, miss)); }
  }

  /** What has come down on this world so far, the best known first. */
  landings(world, t) { return this.sites.filter(e => e.world === world && e.t <= t).sort((a, b) => b.weight - a.weight); }

  // ---- launches that left no path on record
  #rise(t, stage) {
    this.rising = []; if (!this.on || Math.abs(stage.rate) > 1.5) return; const L = this.launches; let a = 0, b = L.length; while (a < b) { const m = (a + b) >> 1; if (L[m].t < t - .11) a = m + 1; else b = m; }
    for (; a < L.length && L[a].t <= t + .01; a++) { const r = L[a], age = (t - r.t) * DAY; if (age < 0 || r.loose) continue; const way = r.way ??= this.#ascent(r), end = way.end; if (age > end * 1.25) continue; this.rising.push({ r, way, age, fade: 1 - smooth(end, end * 1.25, age) }); }
  }
  /** Up from the pad: as many minutes of climbing as the flight took (nine when nobody wrote it down), then a lap of the Earth 200 km up. It heads east, tilted as the flight's orbit was. Minutes below zero: a hop, up and straight down again, that took so long in all. */
  #ascent(r) {
    const [la, lo] = r.place, M = orientation('earth', r.t), R = radii('earth')[0], c = Math.cos(la * RAD), up = [0, 1, 2].map(i => c * Math.cos(lo * RAD) * M[i] + c * Math.sin(lo * RAD) * M[3 + i] + Math.sin(la * RAD) * M[6 + i]), pole = [M[6], M[7], M[8]], east = unit(cross(pole, up)), north = cross(up, east), tilt = Math.max(Math.abs(la) + .05, r.tilt ?? Math.abs(la) + .05), s = clamp(Math.cos(tilt * RAD) / c, -1, 1), south = tilt > 80 || la < 0 ? -1 : 1, n = Math.sqrt(1 - s * s) * south, ahead = [0, 1, 2].map(i => east[i] * s + north[i] * n);
    const hop = r.minutes < 0 ? r.minutes * -60 : 0, W = Math.sqrt(gm('earth') / (R + 200) ** 3), v0 = SPIN * s * c, T = r.minutes > 0 ? r.minutes * 60 : 540, end = hop || 6400;
    const at = hop ? q => { const k = q / hop; return [.075 * k, R + 187 * 4 * k * (1 - k)]; } : q => { const k = Math.min(1, q / T); return [v0 * Math.min(q, T) + (W - v0) * T / 2.15 * k ** 2.15 + W * Math.max(0, q - T), R + 200 * (1 - (1 - k) ** 2) * (1 - Math.exp(-k / .05))]; };
    return { end, point: q => { const [a, d] = at(q), C = Math.cos(a) * d, S = Math.sin(a) * d; return [up[0] * C + ahead[0] * S, up[1] * C + ahead[1] * S, up[2] * C + ahead[2] * S]; } };
  }

  /** Where the rocket of this launch is, from the middle of the Earth (km). Null when it is not flying. */
  climb(e, t) { const b = this.of[e.craft]; if (b) return b.flight.flying(t) && b.flight.spell(t).body === 'earth' ? Array.from(b.flight.state(t)).slice(0, 3) : null; const way = e.way ??= this.#ascent(e), age = (t - e.t) * DAY; return age >= 0 && age <= way.end ? way.point(age) : null; }

  /** Which way the rocket of this launch sets off over the ground: radians from north towards east. */
  heads(e) {
    const b = this.of[e.craft], t = e.t + 480 / DAY, v = b?.flight.flying(t) && b.flight.spell(t).body === 'earth' ? b.flight.state(t) : (e.way ??= this.#ascent(e)).point(480), M = orientation('earth', t), w = [0, 3, 6].map(i => v[0] * M[i] + v[1] * M[i + 1] + v[2] * M[i + 2]), la = e.place[0] * RAD, lo = e.place[1] * RAD;
    return Math.atan2(w[1] * Math.cos(lo) - w[0] * Math.sin(lo), w[2] * Math.cos(la) - (w[0] * Math.cos(lo) + w[1] * Math.sin(lo)) * Math.sin(la));
  }

  // ---- seen from this camera
  #view(b, cam) {
    const o = b.off, { right, up, back, f, width: W, height: H } = cam, d = b.dist = len(o), z = b.z = -dot(o, back); b.x = W / 2 + cam.shift[0] + f * dot(o, right) / z; b.y = H / 2 + cam.shift[1] - f * dot(o, up) / z; return d;
  }
  /** Is a world in the way? */
  #behind(o, d) {
    for (const w of this.stage.hides ?? []) { const along = dot(o, w.off) / d, R = w.R * w.E; if (along <= 0) continue; const miss2 = dot(w.off, w.off) - along * along; if (miss2 >= R * R) continue; if (d > along - Math.sqrt(R * R - miss2)) return true; } return false;
  }
  arrange(cam, F) {
    const { stage } = this, sail = this.on && !cam.sky, roam = stage.options.visitors !== false; this.cam = cam; stage.hides = stage.order.filter(w => w.seen > .02 && !w.within && w.px > 1.5 && w.type !== 'hole'); const crowd = stage.wide;
    for (const b of this.here) {
      const mine = b.name === cam.focus || b.name === this.marked, show = b.visitor ? cam.sky ? cam.sky.target === b.name : roam && (mine || this.awake(b)) : sail, lone = b.sat && !mine; for (let i = 0; i < 3; i++) b.off[i] = (b.name === cam.focus ? 0 : b.shown[i] - F[i]) - cam.C[i]; const d = this.#view(b, cam); b.px = d > b.R ? cam.f * b.R / Math.sqrt(d * d - b.R * b.R) : 1e9; b.near = d - b.R;
      const w = b.beside && stage.bodies[b.beside], lap = w ? cam.f * Math.hypot(b.shown[0] - w.shown[0], b.shown[1] - w.shown[1], b.shown[2] - w.shown[2]) / Math.max(d, 1) - (w.E > 1.02 ? w.px * .8 : 0) : 1e9;                    // beside a far-off planet there is no room for it
      b.hid = this.#behind(b.off, d); b.seen = (show || b.name === cam.focus) && b.z > 0 && !lone ? mine ? 1 : smooth(9, 20, lap) * (stage.pitted && crowd > .5 ? 0 : 1) : 0;
    }
    for (const q of this.rising) { const e = stage.bodies.earth, p = q.way.point(Math.min(q.age, q.way.end)); q.off = p.map((v, i) => e.off[i] + v); this.#view(q, cam); q.hid = this.#behind(q.off, q.dist); q.seen = sail && q.z > 0 && e.px > 30 ? q.fade : 0; }
  }

  /** Those near enough to show their shape, for the stage to draw among the worlds. */
  close() { const { cam } = this; return this.here.filter(b => { const room = b.px * Math.max(1.5, (b.shape?.full ?? 0) / b.R) + 4, on = b.seen > .02 && b.px > 1.1 && b.dist > b.R * .05 && Math.abs(b.x - cam.width / 2) < cam.width / 2 + room && Math.abs(b.y - cam.height / 2) < cam.height / 2 + room; b.group.visible = on; return on; }); }
  #shape(b) {
    const key = b.wears; if (b.shape?.key === key) return b.shape; if (!this.kit && !b.visitor) { this.kit = import('../../js/models.js').then(m => { this.shaped = m; this.stage.onlife?.(); }, e => { console.warn('Models:', e.message); this.kit = null; }); return null; } if (!this.shaped && !b.visitor) return null;
    // full: how far it reaches, to the tips of its longest wires (km)
    let s = b.shapes.get(key); if (!s) { const m = b.visitor ? this.wild.build(key, b.c.size) : this.shaped.build(key), p = m.geometry.attributes.position.array, u = { reach: { value: new THREE.Vector2() }, slice: { value: new THREE.Vector2() }, eye: { value: new THREE.Vector3() }, sun: { value: new THREE.Vector3() }, light: { value: 1 }, globe: { value: new THREE.Vector4() }, globeHue: { value: new THREE.Vector3() }, fill: { value: 0 }, size: { value: m.radius * 1.03 }, turn: { value: new THREE.Matrix3() }, shade: { value: null } }, mesh = new THREE.Mesh(m.geometry, material(glsl.vessel, u, { depthTest: true, depthWrite: true })); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; b.group.add(mesh); let full = 0; for (let i = 0; i < p.length; i += 3) full = Math.max(full, Math.hypot(p[i], p[i + 1], p[i + 2])); s = { key, mesh, u, aim: m.aim, full: full / 1000, shade: new Shade(m.geometry, u) }; b.shapes.set(key, s); }
    for (const q of b.shapes.values()) q.mesh.visible = q === s; b.shape = s; this.#aim(b, this.t, this.stage); this.stage.restless = true; return s;
  }
  /** Draw one craft in its own share of the depth range. */
  dressOne(b, order, slice) {
    const s = this.#shape(b); if (!s) return; const M = b.M, k = .001, o = b.off, u = s.u; b.group.matrix.set(M[0] * k, M[3] * k, M[6] * k, o[0], M[1] * k, M[4] * k, M[7] * k, o[1], M[2] * k, M[5] * k, M[8] * k, o[2], 0, 0, 0, 1); s.mesh.renderOrder = order; const size = s.full * 1.01, into = v => [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[6] * v[0] + M[7] * v[1] + M[8] * v[2]];
    const near = Math.max(b.dist - size, b.R * .02), sun = into(b.sun); u.reach.value.set(near, b.dist + size); u.slice.value.set(...slice); u.eye.value.set(...into(o.map(v => -v / k))); u.sun.value.set(...sun); u.light.value = b.light; u.fill.value = (this.stage.options.fill ? .3 : .15) * (1 + 2.6 * (1 - smooth(-.75, .2, dot(this.cam.back, b.sun)))); s.shade.turn(this.stage.renderer, sun);
    const { world: w, v, away: d } = this.beside(b); u.globe.value.w = 0; if (w.name !== 'sun') { const n = v.map(x => x / d), sine = Math.min(.999, w.R / d); if (sine > .004) { const full = .15 + .85 * clamp((1 - dot(n, w.sun)) / 2, 0, 1), c = linear(w.info.colour), p = (w.info.p ?? .3) * 1.5 * full / Math.max(c.r, c.g, c.b); u.globe.value.set(...into(n), sine); u.globeHue.value.set(c.r * p, c.g * p, c.b * p); } }       // light from the planet beside it
  }

  // ---- dots and lines
  dress(ex, dpr) {
    const { cam, stage } = this, W = cam.width, H = cam.height, p = this.dotAt.array, c = this.dotTint.array; let k = 0; const dotAt = (x, y, size, hue, a) => { if (k >= 64) return; p[k * 3] = 2 * x / W - 1; p[k * 3 + 1] = 1 - 2 * y / H; p[k * 3 + 2] = size; c.set([hue.r, hue.g, hue.b, a / ex], k * 4); k++; };
    for (const b of [...this.here].sort((a, b) => a.c.rank - b.c.rank)) { if (b.seen < .3 || b.hid || b.x < -9 || b.y < -9 || b.x > W + 9 || b.y > H + 9) continue; const mine = b.name === cam.focus || b.name === this.marked, a = 1 - smooth(1.6, 5, b.px); if (a > .02) dotAt(b.x, b.y, (mine ? 4.1 : 3.1) * a, b.dotColour, stage.eyes?.shows(2.5, b.name) ?? 1); }
    for (const q of this.rising) if (q.seen > .05 && !q.hid) dotAt(q.x, q.y, 3.4, linear('#fff1dc'), q.seen);
    this.dotAt.needsUpdate = this.dotTint.needsUpdate = true; this.dots.geometry.setDrawRange(0, k); this.dots.visible = k > 0; this.dots.material.uniforms.dpr.value = dpr; this.spare = 1; this.#threads(ex);
    if (this.tails) { const sun = [0, 0, 0]; this.tails.dress(this.here.filter(b => b.visitor && b.c.tail && b.seen > .05).map(b => ({ b, strength: b.seen * (stage.eyes?.tails ?? 1) })), cam, ex, p => { const k = stage.pull(len(p)); return [p[0] * k, p[1] * k, p[2] * k]; }); }
  }
  #line(id, most, hue) { let l = this.lines.get(id); if (!l) { l = new Thread(this.stage.trailShared, this.stage.scene, most, hue); this.lines.set(id, l); } l.used = true; l.start(); return l; }
  #threads(ex) {
    const { cam, stage } = this, F = stage.bodies[cam.focus].shown, wide = stage.wide, on = stage.options.orbits && !cam.sky, C = cam.C, focus = this.of[cam.focus], system = stage.bodies[cam.focus].system; for (const l of this.lines.values()) l.used = false;
    if (on) for (const b of this.here) {
      const mine = b.name === this.marked || b === focus && !this.marked, calm = this.marked && !mine ? .35 : 1, clear = b.R * 1.2, fresh = (l, x, y, z, g) => { const gap = Math.hypot(x - b.off[0], y - b.off[1], z - b.off[2]) / clear; l.put(x, y, z, g * smooth(1.5, 9, gap)); };
      if (b.sat && !mine || (b.visitor ? b.seen < .05 : !this.on)) continue;
      // round the Sun
      const far = b.sat ? 0 : (mine ? .9 : .13 + .05 * b.c.rank) * wide + (mine && b.system === 'sun' ? .5 : 0) * (1 - wide); if (far > .02 && !(stage.pitted && wide > .5)) {
        const way = b.track.course ?? (this.spare-- > 0 ? b.track.round() : null); if (!way) stage.restless = true; else {                                      // working one out takes a moment, so only one is done for each picture
          const { P, turned } = way, sun = stage.bodies.sun.shown, l = this.#line(b.name + '/sun', 1100, b.c.hue), beyond = b.flight.beyond && this.t > b.flight.at.at(-1), [lo, hi] = b.track.since(this.t, mine ? LAPS * TAU : b.far > 12 * AU ? 9 : .55), put = (x, y, z, g) => { const k = stage.pull(Math.hypot(x, y, z)); fresh(l, sun[0] + x * k - F[0] - C[0], sun[1] + y * k - F[1] - C[1], sun[2] + z * k - F[2] - C[2], g); };
          const full = turned[hi] - turned[lo] || 1, from = P[lo * 4], span = this.t - from || 1, glow = i => { const age = mine || b.far > 12 * AU ? (this.t - P[i * 4]) / span : (turned[hi] - turned[i]) / Math.max(full, .3); return mine ? .3 + .7 * (1 - age) : (1 - age) ** 1.4 + (b.far > 12 * AU ? .16 : 0); };
          for (let i = lo; i <= hi; i++) put(P[i * 4 + 1], P[i * 4 + 2], P[i * 4 + 3], glow(i)); if (beyond) for (let j = 1; j < 12; j++) { const e = b.flight.at.at(-1), t = e + (this.t - e) * j / 12, S = b.flight.state(t); put(S[0], S[1], S[2], 1); }                 // on past the last known point, nearly straight
          fresh(l, b.off[0], b.off[1], b.off[2], 1); l.end((mine ? 1.25 : calm) * far * .8 / ex, b.name === this.marked ? 1.9 : 1);
        }
      }
      // round a planet or the Moon
      if (b.ruler === 'sun' || b.system !== system || wide > .98) continue; const moon = PARENT[b.ruler] && (cam.focus === b.ruler || mine && b.dist < 9e4), centre = moon ? b.ruler : b.system, w = stage.bodies[centre], laps = mine ? 1.6 : 1.05, l = this.#line(b.name + '/near', 1500, b.c.hue), o = [w.shown[0] - F[0] - C[0], w.shown[1] - F[1] - C[1], w.shown[2] - F[2] - C[2]];
      const turn = centre === 'earth' ? 1 - smooth(2.5, 5, (this.t - b.c.launch) * 24) : 0;                       // in its first hours the trail stays above the ground it was drawn over, so that it starts at the pad
      fresh(l, b.off[0], b.off[1], b.off[2], 1); b.track.local(this.t, centre, laps, (x, y, z, age, then) => { if (turn) [x, y, z] = carried([x, y, z], w.M, (this.t - then) * DAY * turn); fresh(l, o[0] + x, o[1] + y, o[2] + z, (mine ? .22 : .06) + (1 - age) ** 1.3 * .8); }); l.end((mine ? 1.05 : .45 * calm) * (1 - wide) * .8 / ex, b.name === this.marked ? 1.6 : 1);
    }
    // launches
    if (this.on && !cam.sky) for (const [j, q] of this.rising.entries()) { const e = stage.bodies.earth, l = this.#line('rise' + j, 260, '#ffb98a'), last = Math.min(q.age, q.way.end), n = clamp(Math.ceil(last / 14), 40, 250), bunch = last < 1200 ? 1.7 : 1.3; for (let i = 0; i <= n; i++) { const a = last * (i / n) ** bunch, p = carried(q.way.point(a), e.M, last - a); l.put(e.off[0] + p[0], e.off[1] + p[1], e.off[2] + p[2], .25 + .75 * (i / n) ** 1.5); } l.end(q.seen * .9 / ex); }
    for (const l of this.lines.values()) if (!l.used) l.mesh.visible = false;
  }

  // ---- words
  /** How high it is above a world (km): above the cloud tops or the ground right below it, for worlds are flattened. */
  height(b, w) { const v = [b.at[0] - w.at[0], b.at[1] - w.at[1], b.at[2] - w.at[2]], d = len(v), M = w.M, s = M ? dot(v, [M[6], M[7], M[8]]) / d : 0; return Math.max(0, d - 1 / Math.sqrt((1 - s * s) / w.radii[0] ** 2 + s * s / w.radii[2] ** 2)); }
  /** How sure is its place at this moment? */
  sure(b, t = this.t) { if (b.sat) return this.stage.craft.sure(b.sat, uOf(t)) ? 'measured' : 'guess'; const c = b.c, last = b.flight.at.at(-1); if (b.visitor) return 'reckoned'; return t > last ? 'beyond' : c.planned && t > c.planned ? 'planned' : t < c.known - 1e-4 ? 'drawn' : c.rebuilt ? 'rebuilt' : 'known'; }
  /** How far the camera opens for it: more beside a dark world, so that both can be seen. */
  expose(b) { const { world: w, away } = this.beside(b), k = w.R / away, { back } = this.cam ?? {}, dim = back && k < .012 ? 1 - smooth(-.45, .15, dot(back, b.sun)) : 0; return b.info.expose * (1 + 3 * (1 - b.light)) * (1 + 1.4 * dim) * (w.name === 'sun' ? 1 : 1 + Math.max(0, w.info.expose * .62 - 1) * smooth(.05, .5, k)); }
  /** The best way to look at it. Beside a world: with that world's edge behind it, on the side where both are in sunlight, and the world below rather than above. Out in space: from its sunny side. Longitude and latitude for the camera, and which way is up when that is not north. */
  look(id, home = false) {
    const b = this.of[id], { world: w, v: to, away: g } = this.beside(b); let v = null, above = null; const tail = b.visitor && b.c.tail && b.ruler === 'sun' ? this.wild.Tails.of(b) : null; if (tail?.on > .06) {              // a comet with its tail: from the side, far enough away to see all of it
      const { cam, stage } = this, out = b.sun.map(x => -x), L = Math.max(tail.dust, tail.gas * .85), side = unit(cross(out, [b.S[3], b.S[4], b.S[5]])), s = side[2] < 0 ? -1 : 1, n = unit(side.map((x, i) => x * s * .92 + b.sun[i] * .30)), h = out.map(x => x * b.sunFar), e = out.map(x => x * (b.sunFar + L)), k = Math.abs(len(e) * stage.pull(len(e)) - len(h) * stage.pull(len(h))), f = cam?.f ?? 900, room = Math.min(cam?.width ?? 400, (cam?.height ?? 800) * .9); return { lon: Math.atan2(n[1], n[0]), lat: Math.asin(clamp(n[2], -1, 1)), range: Math.max(k * f / (room * .40), b.R * 40) };
    }
    if (home) {                    // over its shoulder, back to Earth
      const e = this.stage.bodies.earth.at, d = unit([b.at[0] - e[0], b.at[1] - e[1], b.at[2] - e[2]]), up = b.ruler === 'sun' ? [0, 0, 1] : unit(to.map(x => -x)), s = unit(cross(d, up)); above = b.ruler === 'sun' ? null : up; v = unit(d.map((x, i) => x + s[i] * .2 + cross(s, d)[i] * .1));
    } else {
      const n = to.map(x => -x / g), wide = Math.asin(Math.min(1, w.R / g)); if (wide > (w.name === 'sun' ? .05 : .012)) {
        const near = smooth(.2, .6, wide), a = wide + .15 * (1 - near) - .13 * near, x = unit(cross(Math.abs(n[2]) > .9 ? [1, 0, 0] : [0, 0, 1], n)), y = cross(n, x); let best = -9;
        for (let i = 0; i < 48; i++) { const q = i / 48 * TAU, s = x.map((k, j) => k * Math.cos(q) + y[j] * Math.sin(q)), c = n.map((k, j) => k * Math.cos(a) + s[j] * Math.sin(a)), edge = n.map((k, j) => k * Math.sin(wide) - s[j] * Math.cos(wide)), score = smooth(-.55, .4, dot(c, b.sun)) + 1.15 * smooth(-.25, .35, dot(edge, b.sun)) - (b.level ? 0 : .32 * s[2] + .5 * smooth(.75, 1, Math.abs(c[2]))); if (score > best) { best = score; v = c; } }
      }
    }
    if (!v) { const a = Math.atan2(b.sun[1], b.sun[0]) + (b.c.side ?? 38) * RAD; v = [Math.cos(a) * Math.cos(.22), Math.sin(a) * Math.cos(.22), Math.sin(.22)]; } if (b.level) { const L = b.level; v = [dot(L.subarray(0, 3), v), dot(L.subarray(3, 6), v), dot(L.subarray(6, 9), v)]; } return { lon: Math.atan2(v[1], v[0]), lat: Math.asin(clamp(v[2], -1, 1)), ...(above ? { above } : {}) };
  }
  /** The view that shows its whole path: which world to stand over, how far from it the path reaches in the picture (km), and the direction straight above the plane it lies in. */
  path(id) {
    const b = this.of[id], { spells } = b.flight, now = spells.indexOf(b.spell), near = [], n = [0, 0, 0]; let turned = 0, far = 0; const lay = pts => { for (let i = 1; i < pts.length; i++) { const c = cross(pts[i], pts[i - 1]), l = len(c) / (len(pts[i]) * len(pts[i - 1]) || 1); turned += Math.asin(clamp(l, 0, 1)); for (let k = 0; k < 3; k++) n[k] += c[k]; } };
    if (b.ruler !== 'sun') {                                       // circling a planet, or never far from Earth: the planet and what is around it. Otherwise the whole way round the Sun
      b.track.local(this.t, b.system, 1.6, (x, y, z) => { near.push([x, y, z]); far = Math.max(far, Math.hypot(x, y, z)); }); lay(near); if (turned > 6 || !spells.slice(0, now).some(s => s.body === 'sun')) { const w = this.stage.bodies[b.system].at; return { focus: b.system, far: Math.max(far, b.gap), n: unit(n), at: unit([b.at[0] - w[0], b.at[1] - w[1], b.at[2] - w[2]]) }; }
    }
    const way = b.track.round(), pts = []; far = this.stage.reach(b.far); n.fill(0); if (way) { const [lo, hi] = b.track.since(this.t, LAPS * TAU); for (let i = hi; i >= lo; i--) { const p = [way.P[i * 4 + 1], way.P[i * 4 + 2], way.P[i * 4 + 3]], r = this.stage.reach(len(p)); far = Math.max(far, r); pts.push(unit(p).map(v => v * r / AU)); } lay(pts); } return { focus: 'sun', far, n: unit(n) };
  }
}
