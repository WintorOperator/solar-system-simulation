// Where everything is, and which way up it is.
//
// Planets, the Sun and the Moon: NASA JPL's DE440, re-packed as short polynomial pieces (data/planets-*.json).
// Other moons: series fitted to JPL's satellite files (data/moons.json).
// Spins: the IAU's published rotation elements (data/rotation.json); Earth also gets precession, nutation and
// its measured, slightly irregular day length.
//
// Units: km and days. Frame: J2000 ecliptic, x towards the March equinox, z towards ecliptic north.
// Positions of planets are from the solar system's centre of mass; moons are from their planet's centre.
import { deltaT } from '../../js/time.js';

const EMRAT = 81.3005682214972154;       // Earth's mass / Moon's mass, from DE440
const RAD = Math.PI / 180, TAU = Math.PI * 2, ARCSEC = RAD / 3600;
const EPS0 = 84381.448 * ARCSEC, CE = Math.cos(EPS0), SE = Math.sin(EPS0);
export const AU = 149597870.7, LIGHT = 299792.458 * 86400;   // km; km per day

export const PLANETS = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'];
export const MOONS_OF = {
  earth: ['moon'], mars: ['phobos', 'deimos'], jupiter: ['io', 'europa', 'ganymede', 'callisto'],
  saturn: ['mimas', 'enceladus', 'tethys', 'dione', 'rhea', 'titan', 'iapetus'],
  uranus: ['miranda', 'ariel', 'umbriel', 'titania', 'oberon'], neptune: ['triton'], pluto: ['charon'],
};
export const PARENT = {};
for (const [p, list] of Object.entries(MOONS_OF)) for (const m of list) PARENT[m] = p;

const SPAN = 36525, CENTURIES = [1550, 1650, 1750, 1850, 1950, 2050, 2150, 2250, 2350, 2450, 2550];
const files = new Map();                 // century -> decoded polynomials
let outer = null, moons = null, rotation = null, base = 'data/';

function decode(json) {
  const bodies = {};
  for (const [name, b] of Object.entries(json.bodies)) {
    const bin = atob(b.data), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const coef = new Float64Array(b.n * 3 * b.widths.length);      // [segment][axis][order]
    let at = 0;
    b.widths.forEach((w, k) => {
      for (let axis = 0; axis < 3; axis++) for (let s = 0; s < b.n; s++) {
        let v = 0, m = 1;
        for (let j = 0; j < w; j++, m *= 256) v += bytes[at++] * m;
        if (w && v >= m / 2) v -= m;
        coef[(s * 3 + axis) * b.widths.length + k] = v * b.q;
      }
    });
    bodies[name] = { start: b.start, seg: b.seg, n: b.n, order: b.widths.length, coef };
  }
  return { from: json.from, to: json.to, bodies };
}

function cheb(b, t, out) {
  const s = Math.min(b.n - 1, Math.max(0, Math.floor((t - b.start) / b.seg)));
  const x = 2 * (t - b.start - s * b.seg) / b.seg - 1, x2 = 2 * x, K = b.order;
  for (let axis = 0; axis < 3; axis++) {
    const o = (s * 3 + axis) * K;
    let d1 = 0, d2 = 0;
    for (let k = K - 1; k > 0; k--) { const d = x2 * d1 - d2 + b.coef[o + k]; d2 = d1; d1 = d; }
    out[axis] = x * d1 - d2 + b.coef[o];
  }
  return out;
}

const centuryOf = t => {
  const y = 2000 + t / 365.25;
  let c = CENTURIES[0];
  for (const k of CENTURIES) if (y >= k) c = k;
  return c;
};
const getJSON = async url => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
};

/** Load what never changes: outer planets, moons, spins. */
export async function loadBasics(folder = 'data/', read = getJSON) {
  base = folder;
  const [o, m, r] = await Promise.all([read(base + 'planets-outer.json'), read(base + 'moons.json'), read(base + 'rotation.json')]);
  outer = decode(o); moons = m.moons; rotation = r;
  for (const m of Object.values(moons)) {
    for (const k of ['w', 'z']) m[k] = { n: m[k].length, f: Float64Array.from(m[k], v => v[0]), a: Float64Array.from(m[k], v => v[1]), b: Float64Array.from(m[k], v => v[2]) };
  }
}

const waiting = new Map();
/** Make sure the century around t is in memory. Resolves when it is. */
export function loadCentury(t, read = getJSON) {
  const c = centuryOf(t);
  if (files.has(c)) return Promise.resolve();
  if (!waiting.has(c)) waiting.set(c, read(`${base}planets-${c}.json`).then(j => { files.set(c, decode(j)); waiting.delete(c); }, e => { waiting.delete(c); throw e; }));
  return waiting.get(c);
}

function fileFor(t) {
  const own = files.get(centuryOf(t));
  if (own) return own;
  for (const f of files.values()) if (t >= f.from && t <= f.to) return f;
  return null;
}
export const ready = t => !!fileFor(t);

const A = [0, 0, 0], B = [0, 0, 0];

const slowOut = [0, 0];
function slow(d, u) {                      // sum of d[k] T(k+1)(u)
  let a = 1, b = u, r = 0, i = 0;
  for (const c of d) { r += c[0] * b; i += c[1] * b; const n = 2 * u * b - a; a = b; b = n; }
  slowOut[0] = r; slowOut[1] = i;
  return slowOut;
}

function moonSeries(m, t, out) {
  const [c0, c1, c2] = m.phase, ph = (c0 + (c1 * t) % TAU + c2 * t * t) % TAU, cp = Math.cos(ph), sp = Math.sin(ph);
  let x = 0, y = 0, z1 = 0, z2 = 0;
  for (let i = 0, { n, f, a, b } = m.w; i < n; i++) { const q = f[i] * t, c = Math.cos(q), s = Math.sin(q); x += a[i] * c - b[i] * s; y += a[i] * s + b[i] * c; }
  for (let i = 0, { n, f, a, b } = m.z; i < n; i++) { const q = f[i] * t, c = Math.cos(q), s = Math.sin(q); z1 += a[i] * c - b[i] * s; z2 += a[i] * s + b[i] * c; }
  if (m.drift) {                           // Saturn's moons: main terms that change slowly over the centuries
    const u = t / m.drift.scale;
    m.drift.w.forEach((d, i) => { const [r, j] = slow(d, u), q = m.w.f[i] * t, c = Math.cos(q), s = Math.sin(q); x += r * c - j * s; y += r * s + j * c; });
    m.drift.z.forEach((d, i) => { const [r, j] = slow(d, u), q = m.z.f[i] * t, c = Math.cos(q), s = Math.sin(q); z1 += r * c - j * s; z2 += r * s + j * c; });
  }
  const X = cp * x - sp * y, Y = sp * x + cp * y, Z = cp * z1 - sp * z2, F = m.frame;
  out[0] = F[0] * X + F[3] * Y + F[6] * Z; out[1] = F[1] * X + F[4] * Y + F[7] * Z; out[2] = F[2] * X + F[5] * Y + F[8] * Z;
  return out;
}

/** A moon's position from its planet's centre, km. */
export function moonOffset(name, t, out = [0, 0, 0]) {
  if (name === 'moon') return cheb(fileFor(t).bodies.moon, t, out);
  return moonSeries(moons[name], t, out);
}

/** True when a moon's date lies outside JPL's own orbit file, so its place is an estimate. */
export const isEstimate = (name, t) => {
  if (name === 'moon' || !PARENT[name]) return false;
  const y = 2000 + t / 365.25;
  return y < moons[name].from || y > moons[name].to;
};

/** Any body's position from the solar system's centre of mass, km. */
export function position(name, t, out = [0, 0, 0]) {
  if (name === 'sun' || name === 'mercury' || name === 'venus' || name === 'mars') return cheb(fileFor(t).bodies[name], t, out);
  if (name === 'earth') {
    const f = fileFor(t).bodies; cheb(f.emb, t, out); cheb(f.moon, t, A);
    for (let i = 0; i < 3; i++) out[i] -= A[i] / (1 + EMRAT);
    return out;
  }
  const parent = PARENT[name];
  if (parent) { position(parent, t, out); moonOffset(name, t, B); for (let i = 0; i < 3; i++) out[i] += B[i]; return out; }
  // DE440 tracks each giant planet together with its moons; step from that balance point to the planet itself
  cheb(outer.bodies[name], t, out);
  const total = rotation.gm[{ jupiter: 5, saturn: 6, uranus: 7, neptune: 8, pluto: 9 }[name]];
  for (const m of MOONS_OF[name] ?? []) {
    moonSeries(moons[m], t, A);
    const k = rotation.bodies[m].gm / total;
    for (let i = 0; i < 3; i++) out[i] -= A[i] * k;
  }
  return out;
}

/** Place on the way round the Sun (or round the planet, for moons), km: quick, for drawing orbits. Null if not loaded. */
export function along(name, t, out = [0, 0, 0]) {
  if (PARENT[name] && name !== 'moon') return moonSeries(moons[name], t, out);
  const f = fileFor(t); if (!f) return null;
  if (name === 'moon') return cheb(f.bodies.moon, t, out);
  if (outer.bodies[name]) cheb(outer.bodies[name], t, out); else position(name, t, out);
  cheb(f.bodies.sun, t, A); for (let i = 0; i < 3; i++) out[i] -= A[i];
  return out;
}

const poly = (c, x) => { let v = 0; for (let k = c.length - 1; k >= 0; k--) v = v * x + c[k]; return v; };

/** Radii (equator, equator, pole) in km. */
export const radii = name => rotation.bodies[name].radii;
export const gm = name => rotation.bodies[name].gm;
export const moonInfo = name => moons[name];

function axes(ra, dec, w, out) {
  // body-fixed x, y, z axes written in the J2000 ecliptic frame: rows of a 3x3 matrix
  const cd = Math.cos(dec), sd = Math.sin(dec), ca = Math.cos(ra), sa = Math.sin(ra), cw = Math.cos(w), sw = Math.sin(w);
  const zx = cd * ca, zy = cd * sa, zz = sd, qx = -sa, qy = ca;
  const mx = -zz * qy, my = zz * qx, mz = zx * qy - zy * qx;
  const xx = cw * qx + sw * mx, xy = cw * qy + sw * my, xz = sw * mz;
  const yx = -sw * qx + cw * mx, yy = -sw * qy + cw * my, yz = cw * mz;
  const put = (o, x, y, z) => { out[o] = x; out[o + 1] = CE * y + SE * z; out[o + 2] = -SE * y + CE * z; };
  put(0, xx, xy, xz); put(3, yx, yy, yz); put(6, zx, zy, zz);
  return out;
}

/** Pole and spin angle from the IAU formulas, in radians: [ra, dec, w]. */
export function spin(name, t) {
  const b = rotation.bodies[name], T = t / 36525, list = rotation.angles[Math.floor(b.id / 100)];
  let ra = poly(b.ra, T), dec = poly(b.dec, T), w = (b.pm[0] + ((b.pm[1] ?? 0) * t) % 360 + (b.pm[2] ?? 0) * t * t);
  if (b.fix) w += poly(b.fix, T);
  const add = (c, f) => { let v = 0; for (let i = 0; i < c.length; i++) if (c[i]) v += c[i] * f((poly(list[i], T) % 360) * RAD); return v; };
  if (b.nra) ra += add(b.nra, Math.sin);
  if (b.ndec) dec += add(b.ndec, Math.cos);
  if (b.npm) w += add(b.npm, Math.sin);
  return [ra * RAD, dec * RAD, (w % 360) * RAD];
}

/** Earth: precession (IAU 2006), main nutation terms, and rotation angle from UT1. */
function earthAxes(t, out) {
  const T = t / 36525;
  const zeta = (2.650545 + T * (2306.083227 + T * (0.2988499 + T * (0.01801828 + T * (-0.000005971 - T * 3.173e-7))))) * ARCSEC;
  const z = (-2.650545 + T * (2306.077181 + T * (1.0927348 + T * (0.01826837 + T * (-0.000028596 - T * 2.904e-7))))) * ARCSEC;
  const th = T * (2004.191903 + T * (-0.4294934 + T * (-0.04182264 + T * (-0.000007089 - T * 1.274e-7)))) * ARCSEC;
  const om = (125.04452 - 1934.136261 * T) * RAD, ls = (280.4665 + 36000.7698 * T) * RAD, lm = (218.3165 + 481267.8813 * T) * RAD;
  const dpsi = (-17.2 * Math.sin(om) - 1.32 * Math.sin(2 * ls) - .23 * Math.sin(2 * lm) + .21 * Math.sin(2 * om)) * ARCSEC;
  const deps = (9.2 * Math.cos(om) + .57 * Math.cos(2 * ls) + .1 * Math.cos(2 * lm) - .09 * Math.cos(2 * om)) * ARCSEC;
  const eps = (84381.406 + T * (-46.836769 + T * (-.0001831 + T * .0020034))) * ARCSEC;
  const tu = t - deltaT(t) / 86400;
  const era = TAU * ((.779057273264 + .00273781191135448 * tu + tu % 1) % 1);
  const gst = era + (.014506 + T * (4612.156534 + T * 1.3915817)) * ARCSEC + dpsi * Math.cos(eps);
  // rows of the matrix taking J2000 equatorial to Earth-fixed: R3(gst) R1(-eps-deps) R3(-dpsi) R1(eps) R3(-z) R2(th) R3(-zeta)
  let M = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const r3 = a => { const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 3; i++) { const p = M[i], q = M[3 + i]; M[i] = c * p + s * q; M[3 + i] = -s * p + c * q; } };
  const r1 = a => { const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 3; i++) { const p = M[3 + i], q = M[6 + i]; M[3 + i] = c * p + s * q; M[6 + i] = -s * p + c * q; } };
  const r2 = a => { const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 3; i++) { const p = M[i], q = M[6 + i]; M[i] = c * p - s * q; M[6 + i] = s * p + c * q; } };
  r3(-zeta); r2(th); r3(-z); r1(eps); r3(-dpsi); r1(-eps - deps); r3(gst);
  for (let r = 0; r < 9; r += 3) { const y = M[r + 1], zz = M[r + 2]; out[r] = M[r]; out[r + 1] = CE * y + SE * zz; out[r + 2] = -SE * y + CE * zz; }
  return out;
}

/** Body-fixed axes (rows x, y, z) in the ecliptic frame: x is where the map's zero longitude meets the equator. */
export function orientation(name, t, out = new Float64Array(9)) {
  if (name === 'earth') return earthAxes(t, out);
  const [ra, dec, w] = spin(name, t);
  return axes(ra, dec, w, out);
}

/** Latitude and east longitude (degrees) of a direction, on a body's own map grid. */
export function toLatLon(name, t, v) {
  const m = orientation(name, t), x = m[0] * v[0] + m[1] * v[1] + m[2] * v[2], y = m[3] * v[0] + m[4] * v[1] + m[5] * v[2], z = m[6] * v[0] + m[7] * v[1] + m[8] * v[2];
  return [Math.asin(z / Math.hypot(x, y, z)) / RAD, Math.atan2(y, x) / RAD];
}

/** Ecliptic J2000 vector -> right ascension and declination in degrees. */
export function toRaDec(v) {
  const y = CE * v[1] - SE * v[2], z = SE * v[1] + CE * v[2];
  return [(Math.atan2(y, v[0]) / RAD + 360) % 360, Math.atan2(z, Math.hypot(v[0], y)) / RAD];
}

/** Time for one trip round the Sun or planet, in days, from the current orbit (mean values for planets). */
export const YEAR = { mercury: 87.9691, venus: 224.7008, earth: 365.25636, mars: 686.9796, jupiter: 4332.589, saturn: 10759.22, uranus: 30688.5, neptune: 60195, pluto: 90560, moon: 27.321661 };
export const orbitPeriod = name => YEAR[name] ?? moons[name].period;
