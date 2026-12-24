// The restless Sun: the sunspots recorded every day since 1874, the great flares of the satellite age, and the clouds of gas
// that solar storms threw into space, some of them straight at Earth.
import * as THREE from 'three';
import { material } from './render.js';
import { sunSpots, sunFlares, sunLoops, stormCloud } from './shaders.js';
import { numbers, uOf, tOf } from './storms.js';
import { orientation, position, AU } from './ephemeris.js';
import { calendar, MONTHS } from './time.js';

const RAD = Math.PI / 180, RSUN = 695700, ROTATION = 27.2753, WIND = 400;        // days for a turn as seen from Earth; ordinary solar wind, km/s
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const dice = seed => () => { seed = seed + 0x6D2B79F5 | 0; let z = Math.imul(seed ^ seed >>> 15, 1 | seed); z = z + Math.imul(z ^ z >>> 7, 61 | z) ^ z; return ((z ^ z >>> 14) >>> 0) / 4294967296; };
const after = (list, u, at) => { let a = 0, b = list.length; while (a < b) { const m = (a + b) >> 1; if (at(list[m]) <= u) a = m + 1; else b = m; } return a; };
const SPOTS = 420, FLARES = 6, LOOPS = 220, CLOUDS = 6, OPEN = .766;                         // OPEN: sine of a storm cloud's half-width, 50°
const strength = c => ({ C: 1, M: 10, X: 100 }[c?.[0]] ?? 0) * (parseFloat(c?.slice(1)) || 1);
const day = u => { const c = calendar(u + 2451545); return `${c.day} ${MONTHS[c.month - 1]} ${c.year}`; };
const span = h => h < 1.5 ? `${Math.round(h * 60)} minutes` : h < 40 ? `${Math.round(h)} hours` : `${(h / 24).toFixed(1).replace('.0', '')} days`, thousands = v => Math.round(v).toLocaleString('en-AU');

export class SunLife {
  constructor({ flares, cmes, storms }) {
    this.flares = flares; this.storms = storms; this.spots = null; this.groups = []; this.burning = []; this.clouds = []; this.typical = false; this.layouts = new Map(); this.last = null; this.onstart = null;
    // storms from before the space age whose two dates are known set off a cloud too
    const old = storms.filter(s => s[5] !== null && !cmes.some(c => Math.abs(c[0] - s[5]) < .8)).map(s => [s[5], Math.round(AU / ((s[0] - s[5]) * 86400) * 1.15), null, null, 1, '', s[0]]);
    this.cmes = [...cmes.filter(c => c[6] !== null || c[2] !== null), ...old].sort((a, b) => a[0] - b[0]);
  }

  /** Newer records take the place of the stored ones from a certain day on: spots, flares and clouds of gas. */
  renew(fresh) {
    this.fresh = fresh; const from = fresh.spots?.from ?? fresh.kp?.from; if (!from) return; this.flares = [...this.flares.filter(f => f[0] < from), ...(fresh.flares ?? [])]; this.cmes = [...this.cmes.filter(c => c[0] < from), ...(fresh.cmes ?? [])]; if (this.spots) this.#join();
  }
  #join() { const f = this.fresh?.spots; if (!f || f.until <= this.spots.until) return; this.spots = { ...this.spots, rows: [...this.spots.rows.filter(r => r[0] < f.from), ...f.rows], until: f.until }; this.layouts.clear(); }
  /** Magnetic storms since the list was stored, and clouds that are still expected at Earth. */
  news(u) { return [...(this.fresh?.storms ?? []).map(s => [tOf(s[0]), 'solarstorm', s[3], s[4], s[1], s[2], s[5], false]), ...this.cmes.filter(c => c[7] && c[6] > u).map(c => [tOf(c[6]), 'solarstorm', 'A cloud from the Sun may arrive', 'NASA expects its edge at Earth about now. Such forecasts are often half a day off, and it may still miss', null, null, null, 1])]; }

  /** The daily sunspot record, fetched when the Sun is first looked at. */
  load(url, done) { this.asked ??= fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(d => { this.spots = d; this.#join(); done?.(); }).catch(e => { this.asked = null; console.warn('Sunspots did not load', e); }); }

  /** A date outside the record borrows the same part of the eleven-year cycle from inside it, a whole number of turns away. */
  #lend(u) {
    const { from, until, cycles } = this.spots; if (u >= from && u <= until + .5) return [u, 1]; const N = cycles.length, step = 4018; let start, length, high = 180;
    if (u > until) { const k = Math.floor((u - cycles[N - 1][1]) / step); start = cycles[N - 1][1] + k * step; length = step; }
    else if (u < cycles[0][1]) { const k = Math.ceil((cycles[0][1] - u) / step); start = cycles[0][1] - k * step; length = step; }
    else { const k = cycles.findLastIndex(c => c[1] <= u); start = cycles[k][1]; length = cycles[k + 1][1] - start; high = cycles[k][3]; }
    const known = cycles.map((c, k) => [k, c]).filter(([k, c]) => c[1] > from && k < N - 1), [k] = known.reduce((a, b) => Math.abs(b[1][3] - high) < Math.abs(a[1][3] - high) ? b : a);
    const v = cycles[k][1] + (u - start) / length * (cycles[k + 1][1] - cycles[k][1]), share = u > -129600 && u < -103700 ? .05 : 1;          // 1645 to 1715: for seventy years hardly any spots were seen
    return [u - Math.round((u - v) / ROTATION) * ROTATION, share];
  }

  /** How the spots of a group are arranged is not in the record, only its place and size: this draws a plausible group. */
  #layout(i, most, lat) {
    let l = this.layouts.get(i); if (l) return l; const r = dice(i * 7919 + 13), n = most < 45 ? 1 + (r() < .5) : clamp(2 + Math.floor(most / 65), 2, 13), half = .8 * most ** .33 * RAD, tilt = .4 * lat * RAD, list = [], c = Math.cos(tilt), s = Math.sin(tilt), lead = n === 1 ? 1 : .42 + .2 * r(), trail = n < 3 ? 1 - lead : (1 - lead) * (.45 + .2 * r()); let rest = 0; const w = Array.from({ length: Math.max(0, n - 2) }, () => { const v = .08 + r() ** 2; rest += v; return v; });
    const put = (x, y, f) => list.push([(x * c + y * s) * half, (y * c - x * s) * half, f, r() * 97]); put(n === 1 ? 0 : .72, .08 * (r() - .5), lead); if (n > 1) put(-.7, .16 * (r() - .5), trail);
    for (const v of w) put(r() < .55 ? -.25 - .7 * r() : .1 + .8 * r(), .52 * (r() - .5), v / rest * (1 - lead - trail)); const mean = [0, 1].map(k => list.reduce((s, q) => s + q[k] * q[2], 0)); for (const q of list) { q[0] -= mean[0]; q[1] -= mean[1]; } l = list; this.layouts.set(i, l); if (this.layouts.size > 600) this.layouts.delete(this.layouts.keys().next().value); return l;
  }

  /** Sunspot groups on a day: place in degrees, area in millionths of half the Sun's surface. */
  #groupsAt(u) {
    const [v, share] = this.#lend(u), rows = this.spots.rows, out = []; this.typical = v !== u;
    for (let k = after(rows, v + .8, r => r[0]) - 1; k >= 0 && rows[k][0] > v - 18; k--) {
      const r = rows[k]; if (share < 1 && dice(k)() > share) continue; let d = r.d; if (!d) { const q = numbers(r[3]), n = q.length / 3, area = [], lat = [], lon = []; let a = r[1], b = r[2]; for (let j = 0; j < n; j++) { a += q[j * 3 + 1]; b += q[j * 3 + 2]; area.push(q[j * 3]); lat.push(a / 10); lon.push(b / 10); } d = { n, area, lat, lon, most: Math.max(...area) }; }
      const x = v - r[0]; if (x > d.n - 1 + .8) continue; const j = clamp(Math.floor(x), 0, Math.max(0, d.n - 2)), f = clamp(x - j, 0, 1), e = Math.min(d.n - 1, j + 1), mix = a => a[j] + (a[e] - a[j]) * f, shown = smooth(-.8, 0, x) * (1 - smooth(d.n - 1, d.n - .2, x));
      out.push({ i: k, lat: mix(d.lat), lon: mix(d.lon), area: mix(d.area) * shown, most: d.most, first: r[0] + u - v, last: r[0] + d.n - 1 + u - v, peak: d.most });
    }
    return out.sort((a, b) => b.area - a.area);
  }

  // ---- words
  spotTitle(g) { return 'Sunspot group'; }
  tellSpot(g) {
    const wide = 1.6 * g.area ** .33 * RAD * RSUN / 12742, lines = [`These dark spots cover ${thousands(g.area * 1e-6 * 2 * Math.PI * RSUN ** 2 / 1e6)} million square km, ${(g.area / 168).toFixed(g.area < 1680 ? 1 : 0).replace('.0', '')} times the whole surface of Earth. They look dark only because they are about 2,000 degrees cooler than the rest`];
    lines.push(this.typical ? 'No daily record exists for this date, so these are typical spots for this part of the Sun’s eleven-year cycle' : `Observatories followed this group from ${day(g.first)} to ${day(g.last)}, while it faced Earth`); return lines;
  }
  flareTitle(f) { return `${f[1].replace('.0', '')} solar flare`; }
  tellFlare(f) { return [`An explosion on the Sun, brightest on ${day(f[0])}. X is the strongest class, and each step in the number adds as much again`, 'Its X-rays reached Earth in about eight minutes and disturbed radio on the daytime side']; }
  cloudTitle(c) { return 'Solar storm cloud'; }
  tellCloud(c) { return [`Billions of tonnes of hot gas, thrown out on ${day(c[0])}${c[5] ? ` with an ${c[5]} flare` : ''}. ${c[2] === null && !c.measured ? 'Its speed is worked out from the time it took' : `It left at about ${thousands(c[1])} km a second`}`, c[7] ? `NASA expected it near Earth ${span((c[6] - c[0]) * 24)} later, on ${day(c[6])}. That is a forecast, often half a day off, and such clouds can also miss` : c[6] !== null ? `It reached Earth after ${span((c[6] - c[0]) * 24)}, on ${day(c[6])}` : c[4] ? 'No arrival at Earth was recorded' : 'It left from the far side, away from Earth', 'Real clouds are very thin and hard to see; this one is drawn brighter, with a simple rounded shape']; }
  /** For the list of events: the great geomagnetic storms, and flares of class X10 and more. */
  events() {
    const flares = this.flares.filter(f => strength(f[1]) >= 1000); return [...this.storms.map((s, i) => [tOf(s[0]), 'solarstorm', s[3], s[4], s[1], s[2], s[5], Math.abs(s[0] - Math.round(s[0])) < 1e-6 && s[0] < -53000]), ...flares.map(f => [tOf(f[0]), 'flare', f[1], f[2], f[3], f[6]])];
  }

  /** Where to look from to see a flare: straight above it, at a distance that shows a third of the disc. */
  lookAt(f) { const [la, lo] = this.#carrington(f); return { frame: 'ground', lat: la, lon: lo, range: 1.1e6 }; }

  // ---- drawing
  attach(b, shared) {
    const u = b.uniforms, patch = (n, seg) => { const p = new THREE.PlaneGeometry(2, 2, seg, seg), g = new THREE.InstancedBufferGeometry(); g.index = p.index; g.setAttribute('position', p.attributes.position); for (const name of ['at', 'look']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); } g.instanceCount = 0; return g; };
    const share = { reach: u.reach, slice: u.slice, eye: u.eye, level: u.level, tint: u.tint, detail: u.detail };
    this.spotMesh = new THREE.Mesh(patch(SPOTS, 4), material(sunSpots, { ...share, time: u.time }, { blending: THREE.CustomBlending, blendEquation: THREE.MinEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }));
    this.wipeMesh = new THREE.Mesh(this.spotMesh.geometry, material(sunSpots, { ...share, time: u.time }, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, defines: { CLEARED: 1 } }));
    this.flareMesh = new THREE.Mesh(patch(FLARES, 8), material(sunFlares, share, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }));
    const strip = new THREE.PlaneGeometry(1, 2, 28, 1), arches = new THREE.InstancedBufferGeometry(), q = strip.attributes.position; for (let k = 0; k < q.count; k++) q.setX(k, q.getX(k) + .5); arches.index = strip.index; arches.setAttribute('position', q);
    for (const name of ['foot1', 'foot2', 'mood']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(LOOPS * 4), 4); a.setUsage(THREE.DynamicDrawUsage); arches.setAttribute(name, a); } arches.instanceCount = 0;
    this.loopMesh = new THREE.Mesh(arches, material(sunLoops, { ...share, time: u.time, dot1: u.grain1, show: { value: 0 } }, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide }));
    for (const m of [this.wipeMesh, this.spotMesh, this.flareMesh, this.loopMesh]) { m.frustumCulled = false; m.matrixAutoUpdate = false; b.group.add(m); }
    const s = new THREE.SphereGeometry(1, 64, 40), dir = s.attributes.position; this.cloudGroup = new THREE.Group(); this.cloudGroup.matrixAutoUpdate = false;
    this.cloudMeshes = Array.from({ length: CLOUDS }, () => { const g = new THREE.BufferGeometry(); g.index = s.index; g.setAttribute('dir', dir); for (const name of ['position', 'out1']) { const a = new THREE.BufferAttribute(new Float32Array(dir.count * 3), 3); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); }
      const m = new THREE.Mesh(g, material(stormCloud, { ...shared, axis: { value: new THREE.Vector3() }, level: { value: 1 }, seed: { value: 0 } }, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide })); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; this.cloudGroup.add(m); return m; });
  }

  /** The Sun's face. b: the Sun, on: switched on and large enough to see. */
  face(t, rate, order, on, px = 0) {
    const u = uOf(t); this.groups = on && this.spots && Math.abs(rate) < 40 ? this.#groupsAt(u) : []; const at = this.spotMesh.geometry.attributes.at, look = this.spotMesh.geometry.attributes.look; let n = 0;
    for (const g of this.groups) {
      if (g.area < 2) continue; const la = g.lat * RAD, lo = g.lon * RAD, cl = Math.cos(la), sl = Math.sin(la), co = Math.cos(lo), so = Math.sin(lo), C = [cl * co, cl * so, sl], E = [-so, co, 0], N = [-sl * co, -sl * so, cl];
      for (const [x, y, f, seed] of this.#layout(g.i, g.most, g.lat)) { if (n >= SPOTS) break; const r = Math.sqrt(2e-6 * g.area * f); if (r < .0009) continue; const p = [0, 1, 2].map(k => C[k] + E[k] * x + N[k] * y), l = Math.hypot(...p); at.setXYZW(n, p[0] / l, p[1] / l, p[2] / l, r); look.setXYZW(n, seed, smooth(.0035, .008, r), 0, 0); n++; }
    }
    this.spotMesh.geometry.instanceCount = n; at.needsUpdate = look.needsUpdate = true; this.spotMesh.visible = n > 0; this.spotMesh.renderOrder = order + 1; this.wipeMesh.visible = n > 0 && px > 330; this.wipeMesh.renderOrder = order + .5; this.#arches(order + 3, smooth(150, 420, px));
    // flares: brightest at the recorded minute; when time flies, long enough to be noticed
    const hold = Math.min(20, Math.abs(rate) * .7), fa = this.flareMesh.geometry.attributes.at, fl = this.flareMesh.geometry.attributes.look; let m = 0; this.burning = [];
    if (on) for (let k = after(this.flares, u + .1, f => f[0]) - 1; k >= 0 && this.flares[k][0] > u - Math.max(.5, hold * 1.5); k--) {
      const f = this.flares[k], age = u - f[0], rise = clamp(f[5] ?? 12, 2, 60) / 1440, fall = Math.max(clamp(f[6] ?? 20, 6, 240) / 1440 * 1.3, hold), s = age < 0 ? Math.exp(age / rise * 2.2) : Math.exp(-age / fall); if (s < .02 || f[2] === null || m >= FLARES) continue;
      const [la, lo] = this.#carrington(f), p = strength(f[1]) / 100, size = .035 * Math.max(1, p) ** .22, cl = Math.cos(la); fa.setXYZW(m, cl * Math.cos(lo), cl * Math.sin(lo), Math.sin(la), size * 5); fl.setXYZW(m, f[0] * 7.3 % 97, s * (1.4 + 1.1 * Math.log10(1 + p * 2)), clamp(age / fall, 0, 1), f[2] < 0 ? -1 : 1); this.burning.push({ f, lat: la / RAD, lon: lo / RAD, glow: s }); m++;
    }
    this.flareMesh.geometry.instanceCount = m; fa.needsUpdate = fl.needsUpdate = true; this.flareMesh.visible = m > 0; this.flareMesh.renderOrder = order + 2;
    if (this.last !== null && rate > 0 && u > this.last && u - this.last < 2) { const big = Math.abs(rate) > .3 ? 1000 : Math.abs(rate) > .03 ? 300 : 90, f = this.flares[after(this.flares, u, f => f[0]) - 1]; if (f && f[0] > this.last && strength(f[1]) >= big) this.onstart?.({ kind: 'flare', f }); } this.last = u;
  }

  /** Glowing arches over the larger groups, from the leading spots to the trailing ones. Where the groups are is recorded; the arches themselves are drawn. */
  #arches(order, show) {
    const g = this.loopMesh.geometry, { foot1, foot2, mood } = g.attributes; let n = 0; this.loopMesh.material.uniforms.show.value = show;
    if (show > 0) for (const s of this.groups) {
      if (s.area < 40) continue; const list = this.#layout(s.i, s.most, s.lat), la = s.lat * RAD, lo = s.lon * RAD, cl = Math.cos(la), sl = Math.sin(la), co = Math.cos(lo), so = Math.sin(lo), C = [cl * co, cl * so, sl], E = [-so, co, 0], N = [-sl * co, -sl * so, cl], r = dice(s.i * 104729 + 7), at = (x, y) => { const p = [0, 1, 2].map(k => C[k] + E[k] * x + N[k] * y), l = Math.hypot(...p); return p.map(v => v / l); };
      const lead = list[0], trail = list[1] ?? [lead[0] - .03, lead[1], 0], dx = lead[0] - trail[0], dy = lead[1] - trail[1], span = Math.hypot(dx, dy), mx = (lead[0] + trail[0]) / 2, my = (lead[1] + trail[1]) / 2, many = clamp(Math.round(8 + s.area / 30), 8, 34);
      for (let k = 0; k < many && n < LOOPS; k++) {                 // small arches in the middle, larger ones over them
        const out = .16 + .46 * ((k + r()) / many), side = (r() - .5) * .55, jog = () => (r() - .5) * .10, a = at(mx + dx * (out + jog()) - dy * (side + jog()), my + dy * (out + jog()) + dx * (side + jog())), b = at(mx - dx * (out + jog()) - dy * (side + jog()), my - dy * (out + jog()) + dx * (side + jog()));
        foot1.setXYZW(n, ...a, span * out * (.55 + .65 * r())); foot2.setXYZW(n, ...b, .0007 + .0011 * r()); mood.setXYZW(n, r() * 60, (.4 + .8 * r()) * smooth(40, 260, s.area), side * 1.5 + (r() - .5) * .3, 0); n++;
      }
    }
    g.instanceCount = n; foot1.needsUpdate = foot2.needsUpdate = mood.needsUpdate = true; this.loopMesh.visible = n > 0; this.loopMesh.renderOrder = order;
  }

  /** Flare places are measured from the middle of the Sun as seen from Earth; turn them into places on the Sun, in radians. */
  #carrington(f) { return f.place ??= [f[2] * RAD, this.#facing(f[0]) + f[3] * RAD]; }
  #facing(u) { const t = tOf(u), s = position('sun', t, [0, 0, 0]), e = position('earth', t, [0, 0, 0]), M = orientation('sun', t), v = [0, 1, 2].map(k => e[k] - s[k]); return Math.atan2(M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[0] * v[0] + M[1] * v[1] + M[2] * v[2]); }
  /** Which way a cloud flies, in the drawing's frame: straight out from where it started, or at Earth if only its arrival is known. */
  #aim(c) {
    if (c.aim) return c.aim; if (c[2] !== null) { const t = tOf(c[0]), la = c[2] * RAD, lo = this.#facing(c[0]) + c[3] * RAD, v = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)], M = orientation('sun', t); return c.aim = [0, 1, 2].map(k => M[k] * v[0] + M[3 + k] * v[1] + M[6 + k] * v[2]); }
    const t = tOf(c[6]), s = position('sun', t, [0, 0, 0]), e = position('earth', t, [0, 0, 0]), v = [0, 1, 2].map(k => e[k] - s[k]), l = Math.hypot(...v); return c.aim = v.map(x => x / l);
  }
  /** Distance of the front from the Sun's middle after a while, km: dragged towards the speed of the solar wind, and on time where the arrival is known. */
  #front(c, days) {
    const v = Math.max(120, c[1] ?? 500), go = (g, T) => { const d = v - WIND, s = T * 86400; return RSUN + WIND * s + Math.sign(d) * Math.log(1 + g * Math.abs(d) * s) / g; };
    if (c.drag === undefined) { c.drag = 2e-8; c.pace = 1; if (c[6] !== null) { const T = c[6] - c[0]; let a = 1e-10, b = 3e-6; if ((go(a, T) - AU) * (go(b, T) - AU) < 0) { for (let k = 0; k < 44; k++) { const m = Math.sqrt(a * b); if ((go(m, T) - AU) * (go(a, T) - AU) > 0) a = m; else b = m; } c.drag = a; } else c.pace = AU / go(c.drag, T); } }
    return Math.max(RSUN, go(c.drag, days) * c.pace);
  }

  /** The clouds between the planets. centre: the Sun relative to the camera; pull: how the picture squeezes distances. */
  space(t, rate, { on, order, ex, centre, pull, near }) {
    const u = uOf(t), list = []; this.clouds = [];
    if (on && Math.abs(rate) < 12) for (let k = after(this.cmes, u, c => c[0]) - 1; k >= 0 && this.cmes[k][0] > u - 11; k--) { const c = this.cmes[k], r = this.#front(c, u - c[0]); if (r < 2.6 * AU) list.push({ c, r, rank: (c[6] !== null ? 2 : 0) + (c[1] ?? 0) / 2000 }); }
    list.sort((a, b) => b.rank - a.rank); this.cloudGroup.visible = list.length > 0;
    this.cloudMeshes.forEach((m, i) => {
      const e = list[i]; m.visible = !!e; if (!e) return; const { c, r } = e, D = this.#aim(c), mid = r / (1 + OPEN), a = mid * OPEN, g = m.geometry, dir = g.attributes.dir, at = g.attributes.position, out = g.attributes.out1, squeeze = (x, y, z) => { const k = pull(Math.hypot(x, y, z)); return [x * k, y * k, z * k]; }, C = squeeze(D[0] * mid, D[1] * mid, D[2] * mid);
      for (let k = 0; k < dir.count; k++) { const x = dir.getX(k), y = dir.getY(k), z = dir.getZ(k), p = squeeze(D[0] * mid + x * a, D[1] * mid + y * a, D[2] * mid + z * a), q = [p[0] - C[0], p[1] - C[1], p[2] - C[2]], l = Math.hypot(...q) || 1; at.setXYZ(k, p[0] + centre[0], p[1] + centre[1], p[2] + centre[2]); out.setXYZ(k, q[0] / l, q[1] / l, q[2] / l); }
      at.needsUpdate = out.needsUpdate = true; const w = m.material.uniforms; w.axis.value.set(...D); w.seed.value = c[0] * 3.7 % 61; const fade = smooth(1, 2.2, r / RSUN) * (1 - smooth(1.15, 2.6, r / AU)) * near; w.level.value = fade * (.30 + .75 * Math.exp(-r / (.12 * AU))) / ex; m.renderOrder = order;
      const top = squeeze(D[0] * r, D[1] * r, D[2] * r); this.clouds.push({ c, r, fade, at: [top[0] + centre[0], top[1] + centre[1], top[2] + centre[2]] });
    });
  }
}
