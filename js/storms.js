// Every recorded tropical storm since 1842: where it was, how strong, and its whole track. On dates with satellite film the
// storm is in the picture itself; on other dates a real hurricane of the same strength, cut from a weather satellite's
// picture, is placed where the record says it was.
import * as THREE from 'three';
import { material } from './render.js';
import { trackDots, trackLine } from './shaders.js';
import { civilJD, fromCivilJD, calendar, MONTHS } from './time.js';

const RAD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const FAMILY = { NA: 'hurricane', EP: 'hurricane', SA: 'hurricane', WP: 'typhoon' }, SIZE = 1150 / 6371;          // half-width of a cut-out, in Earth radii
const LOOK = [[0, 0], [30, 0], [62, 1], [82, 2], [102, 3], [122, 4], [145, 5], [400, 5]];                          // wind in knots → which cut-out
export const category = kt => kt >= 137 ? 5 : kt >= 113 ? 4 : kt >= 96 ? 3 : kt >= 83 ? 2 : kt >= 64 ? 1 : 0;
export const uOf = t => civilJD(t) - 2451545, tOf = u => fromCivilJD(u + 2451545);                              // days since noon on 1 January 2000, by the clock
const capital = s => s[0].toUpperCase() + s.slice(1), kmh = kt => Math.round(kt * 1.852 / 5) * 5;
const curve = (a, k, f) => { const n = a.length, p = a[Math.max(0, k - 1)], q = a[k], r = a[Math.min(n - 1, k + 1)], s = a[Math.min(n - 1, k + 2)]; return q + .5 * f * (r - p + f * (2 * p - 5 * q + 4 * r - s + f * (3 * (q - r) + s - p))); };

/** Unpack a string of whole numbers: base 46, last digit marked, signs folded in. */
export function numbers(code) {
  const out = []; let z = 0, m = 1;
  for (let k = 0; k < code.length; k++) { let c = code.charCodeAt(k); if (c === 33) c = 92; let d = c - 35; const more = d >= 46; if (more) d -= 46; z += d * m; m *= 46; if (!more) { out.push(z % 2 ? -(z + 1) / 2 : z / 2); z = 0; m = 1; } }
  return out;
}

export class Storms {
  /** rows: [name, season, basin, first day, points six hours apart, strongest wind in knots, lowest pressure, code]; famous: [row, title, sentence] */
  constructor({ rows, famous }) {
    this.#sort(rows); this.famous = new Map(famous.map(([i, title, text]) => [i, { title, text }])); this.here = []; this.key = ''; this.group = null; this.fade = 0;
  }
  #sort(rows) { this.rows = rows; this.order = rows.map((_, i) => i).sort((a, b) => rows[a][3] - rows[b][3]); this.first = this.order.map(i => rows[i][3]); this.tracks = new Map(); }
  /** Newer tracks take the place of the stored ones from a certain day on. */
  renew({ from, rows }) { this.#sort([...this.rows.filter(r => r[3] < from), ...rows]); this.key = ''; }

  /** Latitudes, longitudes (running on past 180°) and winds, every six hours. */
  track(i) {
    let tr = this.tracks.get(i); if (tr) return tr; const [, , , u0, n, , , code] = this.rows[i], out = numbers(code);
    const lat = [], lon = [], wind = []; let a = 0, b = 0, w = 0; for (let k = 0; k < n; k++) { a += out[k * 3]; b += out[k * 3 + 1]; w += out[k * 3 + 2]; lat.push(a / 10); lon.push(b / 10); wind.push(w * 5); }
    tr = { u0, n, end: u0 + (n - 1) / 4, lat, lon, wind }; this.tracks.set(i, tr); if (this.tracks.size > 400) this.tracks.delete(this.tracks.keys().next().value); return tr;
  }

  /** Where one storm is at a moment, or null. */
  state(i, u) {
    const tr = this.track(i), x = (u - tr.u0) * 4; if (x < 0 || x > tr.n - 1) return null; const k = Math.min(Math.max(0, tr.n - 2), Math.floor(x)), f = x - k, wind = tr.wind[k] + (tr.wind[Math.min(tr.n - 1, k + 1)] - tr.wind[k]) * f;
    return { i, lat: curve(tr.lat, k, f), lon: curve(tr.lon, k, f), wind, shown: smooth(0, 3, x) * smooth(0, 3, tr.n - 1 - x), tr };
  }

  /** Storms alive at a moment. */
  at(u) {
    let a = 0, b = this.first.length; while (a < b) { const m = (a + b) >> 1; if (this.first[m] <= u) a = m + 1; else b = m; } const out = [];
    for (let k = a - 1; k >= 0 && this.first[k] > u - 50; k--) { const s = this.state(this.order[k], u); if (s) out.push(s); } return out;
  }

  // ---- words
  kind(i, wind) { const f = FAMILY[this.rows[i][2]] ?? 'cyclone', c = category(wind); return !wind ? 'tropical storm' : c ? f : wind < 34 ? 'tropical depression' : 'tropical storm'; }
  title(i, wind) {
    const [name, , basin, , , most] = this.rows[i], known = this.famous.get(i); if (known) return known.title; if (!name) return wind === undefined ? 'Unnamed storm' : capital(this.kind(i, wind));
    return `${most >= 64 ? capital(FAMILY[basin] ?? 'cyclone') : most ? 'Tropical storm' : 'Storm'} ${name}`;
  }
  /** Lines for the pop-up. */
  tell(i, u) {
    const [, , , , , most, low] = this.rows[i], s = this.state(i, u), known = this.famous.get(i), out = [], day = v => { const c = calendar(v + 2451545); return `${c.day} ${MONTHS[c.month - 1]} ${c.year}`; };
    if (s) out.push(s.wind ? `Now: ${this.kind(i, s.wind)}${category(s.wind) ? `, category ${category(s.wind)} of 5` : ''}, winds about ${kmh(s.wind)} km/h` : 'Its winds were not recorded'); const tr = this.track(i), k = tr.wind.indexOf(Math.max(...tr.wind));
    if (most) out.push(`Strongest on ${day(tr.u0 + k / 4)}: ${kmh(most)} km/h${low ? `, air pressure down to ${low} hectopascals` : ''}`); if (known) out.push(known.text); return out;
  }
  /** Famous storms and all that reached category 5, for the list of events. */
  events() {
    const out = []; for (const [i, r] of this.rows.entries()) { const known = this.famous.has(i); if (!known && r[5] < 137) continue; const tr = this.track(i), k = tr.wind.indexOf(Math.max(...tr.wind)); out.push([tOf(tr.u0 + k / 4), 'storm', i, known ? 4 + (r[5] >= 137 ? .4 : 0) : 1.8 + (r[5] - 137) / 60, r[1] >= 1980]); if (!known) this.tracks.delete(i); } return out;
  }

  // ---- drawing
  attach(b) {
    const u = b.uniforms, share = { reach: u.reach, slice: u.slice, eye: u.eye, squash: u.squash }; this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; this.look = { ...share, now: { value: 0 }, size: { value: 4 }, level: { value: 1 } };
    const none = new THREE.BufferGeometry(); this.dots = new THREE.Points(none, material(trackDots, this.look, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); this.lines = new THREE.LineSegments(none, material(trackLine, this.look, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    for (const m of [this.lines, this.dots]) { m.frustumCulled = false; m.matrixAutoUpdate = false; this.group.add(m); } b.globe.group.add(this.group); this.shape = b.shape;
  }

  #tracksFor(list) {
    const at = [], info = [], ends = [], link = []; this.base = list.length ? list[0].tr.u0 : 0;
    for (const { tr } of list) for (let k = 0; k < tr.n; k++) { const p = this.shape(tr.lat[k], tr.lon[k]).slice(0, 3), e = [tr.u0 + k / 4 - this.base, tr.wind[k]]; if (k) { ends.push(...at.slice(-3), ...p); link.push(...info.slice(-2), ...e); } at.push(...p); info.push(...e); }
    const make = (p, q) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('info', new THREE.Float32BufferAttribute(q, 2)); return g; }; this.dots.geometry.dispose(); this.lines.geometry.dispose(); this.dots.geometry = make(at, info); this.lines.geometry = make(ends, link);
  }

  /** b: Earth. film: the sky shown really is that day's. */
  update(b, t, rate, { on, film, order, high, ex, dpr }) {
    if (!this.group) this.attach(b); const u = b.uniforms, v = uOf(t), fast = Math.abs(rate) > 8; this.here = on && !fast ? this.at(v) : []; this.now = v;
    const key = this.here.map(s => s.i).sort().join(); if (key !== this.key) { this.key = key; this.#tracksFor([...this.here]); }
    this.group.visible = this.here.length > 0; this.look.now.value = v - (this.base ?? 0); this.look.size.value = clamp(2.2 + 9000 / high, 2.4, 5.5) * dpr; this.look.level.value = 1 / ex; this.lines.renderOrder = this.dots.renderOrder = order;
    // the cut-outs, nearest storms first. Satellite film is too coarse to show an eye, so there they only sharpen the heart of strong storms
    if (!u.whirls) return; const held = Math.abs(rate) > 2.5, e = u.eye.value, far = Math.hypot(e.x, e.y, e.z); let n = 0;
    if (!held && u.whirlMap.value) for (const s of this.here.map(s => { const la = s.lat * RAD, lo = s.lon * RAD, C = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)]; return { ...s, C, lo, la, up: (C[0] * e.x + C[1] * e.y + C[2] * e.z) / far }; }).filter(s => s.up > -.1 && (!film || s.wind > 55)).sort((p, q) => q.up - p.up).slice(0, 6)) {
      const wind = s.wind || 60, w = LOOK.findIndex(q => q[0] > wind), [x0, y0] = LOOK[w - 1], [x1, y1] = LOOK[w], look = y0 + (y1 - y0) * (wind - x0) / (x1 - x0), turn = ((v * 2.2 + s.i * 1.7) % (2 * Math.PI)), c = Math.cos(turn), q = Math.sin(turn), S = s.lat < 0 ? -1 : 1, big = .84 + .32 * ((s.i * 37 % 100) / 100);
      const E = [-Math.sin(s.lo), Math.cos(s.lo), 0], N = [-Math.sin(s.la) * Math.cos(s.lo) * S, -Math.sin(s.la) * Math.sin(s.lo) * S, Math.cos(s.la) * S];                     // mirrored south of the equator, where storms spin the other way
      u.whirlAt.value[n].set(...s.C, SIZE * big * (film ? .74 : 1)); u.whirlX.value[n].set(...[0, 1, 2].map(k => E[k] * c + N[k] * q), Math.min(4.999, look)); u.whirlY.value[n].set(...[0, 1, 2].map(k => E[k] * q - N[k] * c), (film ? .85 * smooth(55, 95, wind) : smooth(18, 42, wind)) * s.shown); n++;
    }
    u.whirls.value = n;
  }
}
