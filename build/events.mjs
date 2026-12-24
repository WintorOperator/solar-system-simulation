// Find eclipses, transits, close conjunctions, gatherings of planets and edge-on Saturn rings, 1550-2650.
//
// Usage: node events.mjs        (writes ../data/events/sky.json)
//
// Uses the page's own astronomy code, so every event lands exactly where the page draws it. Shadows allow for the
// time light takes to travel. The Moon counts as slightly smaller (RU) when it has to hide the whole Sun, because sunlight
// shines through valleys on its edge; NASA's catalogue does the same. Rows: [t, kind, ...details], t in TDB days from J2000:
//   ["solar", type T/A/H/P, magnitude, latitude, longitude of greatest eclipse, seconds of totality or ring there]
//   ["lunar", type T/P/N (total, partial, penumbral), umbral magnitude, minutes of totality or partial phase]
//   ["transit", planet, hours, closest distance from the Sun's centre in arcminutes]
//   ["pair", planet, planet, separation in arcminutes, distance from the Sun in degrees]
//   ["gathering", widest separation of the five bright planets in degrees, distance of the group from the Sun]
//   ["rings", latitude rate sign]   Earth crosses the plane of Saturn's rings
import fs from 'node:fs';
import * as E from '../js/ephemeris.js';
import * as T from '../js/time.js';

const here = new URL('..', import.meta.url).pathname, read = async u => JSON.parse(fs.readFileSync(u));
T.setClock(JSON.parse(fs.readFileSync(here + 'data/clock.json')));
await E.loadBasics(here + 'data/', read);
for (let y = 1550; y <= 2550; y += 100) await E.loadCentury((y - 1999) * 365.25, read);

const DEG = 180 / Math.PI, C = E.LIGHT;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(...a);
const unit = a => { const l = len(a); return a.map(v => v / l); }, add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const angle = (a, b) => { const u = unit(a), v = unit(b); return 2 * Math.asin(Math.min(1, len(sub(u, v)) / 2)) * DEG; };
const [RS] = E.radii('sun'), RE = E.radii('earth')[0], RP = E.radii('earth')[2], RM = 1738.09, RU = 1736.65, START = T.firstTime(), END = T.lastTime();

/** Where a body was when the light now reaching `from` left it. */
function seen(name, t, from) {
  let p = E.position(name, t);
  for (let i = 0; i < 2; i++) p = E.position(name, t - len(sub(p, from)) / C);
  return sub(p, from);
}
function minimise(f, a, b, tol = 1e-7) {           // golden section
  const g = (Math.sqrt(5) - 1) / 2; let c = b - g * (b - a), d = a + g * (b - a), fc = f(c), fd = f(d);
  while (b - a > tol) { if (fc < fd) { b = d; d = c; fd = fc; c = b - g * (b - a); fc = f(c); } else { a = c; c = d; fc = fd; d = a + g * (b - a); fd = f(d); } }
  return (a + b) / 2;
}
function zero(f, a, b) { let fa = f(a); for (let i = 0; i < 50; i++) { const m = (a + b) / 2, fm = f(m); if (fa * fm <= 0) b = m; else { a = m; fa = fm; } } return (a + b) / 2; }
const out = [], put = (t, ...rest) => { if (t >= START && t <= END) out.push([+t.toFixed(5), ...rest]); };

// ---- solar eclipses: the Moon's shadow axis against Earth's flattened globe
function shadow(t) {
  const e = E.position('earth', t), s = seen('sun', t, e), m = seen('moon', t, e), axis = unit(sub(m, s));
  const k = -dot(m, axis), foot = add(m, axis, k), D = len(sub(m, s));
  return { s, m, axis, foot, miss: len(foot), D, k };         // foot: axis point nearest Earth's centre; k: distance from Moon to it
}
/** How far Earth's edge is from its centre, towards the nearest point of the shadow axis. */
function limb(t, sh) {
  const M = E.orientation('earth', t), pole = [M[6], M[7], M[8]], up = add(pole, sh.axis, -dot(pole, sh.axis)), c2 = dot(up, up);
  const b2 = RP * RP * c2 + RE * RE * (1 - c2), u = dot(unit(sh.foot), up) ** 2 / c2; return 1 / Math.sqrt(u / b2 + (1 - u) / (RE * RE));
}
/** Radius of the Moon's full shadow where it passes Earth's centre; negative past the tip of the cone. */
const cone = sh => RU - sh.k * (RS - RU) / sh.D;
/** Point on Earth where the shadow axis (or the nearest approach to it) lands, as a vector, and its surface up direction. */
function landing(t, sh) {
  const M = E.orientation('earth', t), f = RE / RP;           // stretch the globe into a sphere, in Earth's own axes
  const own = v => [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[6] * v[0] + M[7] * v[1] + M[8] * v[2]];
  const p = own(sh.foot), d = own(sh.axis), q = [p[0], p[1], p[2] * f], e = [d[0], d[1], d[2] * f];
  const a = dot(e, e), b = dot(q, e), c = dot(q, q) - RE * RE, disc = b * b - a * c;
  let g; if (disc >= 0) g = add(q, e, (-b - Math.sqrt(disc)) / a); else { g = add(q, e, -b / a); g = g.map(v => v * RE / len(g)); }
  const x = [g[0], g[1], g[2] / f], lon = Math.atan2(x[1], x[0]) * DEG, lat = Math.atan2(x[2] * f * f, Math.hypot(x[0], x[1])) * DEG;
  return { hit: disc >= 0, lat, lon, x };
}
/** Angular radii and separation of Sun and Moon from a point fixed on Earth. */
function view(t, x) {
  const e = E.position('earth', t), M = E.orientation('earth', t), p = [0, 1, 2].map(i => M[i] * x[0] + M[3 + i] * x[1] + M[6 + i] * x[2]);
  const s = sub(seen('sun', t, e), p), m = sub(seen('moon', t, e), p);
  return { rs: Math.asin(RS / len(s)) * DEG, rm: Math.asin(RM / len(m)) * DEG, ru: Math.asin(RU / len(m)) * DEG, d: angle(s, m) };
}
let phase = START - 40; const syn = 29.530588853;
const elong = t => { const e = E.position('earth', t), s = sub(E.position('sun', t), e), m = sub(E.position('moon', t), e); return ((Math.atan2(m[1], m[0]) - Math.atan2(s[1], s[0])) * DEG + 540) % 360 - 180; };
const count = {};
let guess = phase; { let b = 1e9; for (let t = phase; t < phase + 30; t += .5) { const v = Math.abs(elong(Math.max(t, START - 9))); if (v < b) { b = v; guess = t; } } }
for (let n = 0; guess + n * syn < END + 20; n++) {
  let t0 = Math.max(START - 9, guess + n * syn); for (let i = 0; i < 6; i++) t0 -= elong(t0) / 12.19;
  if (t0 > END) break;
  if (t0 > START) {
    const t = minimise(t => shadow(t).miss, t0 - .2, t0 + .2), sh = shadow(t), pen = (sh.D ** 2 - (RS + RM) ** 2) ** .5, half = RM + sh.k * (RS + RM) / pen;
    if (sh.miss < RE * .9966 + half) {
      const l = landing(t, sh), v = view(t, l.x), central = l.hit;
      let type = 'P', mag = (v.rs + v.rm - v.d) / (2 * v.rs), secs = 0;
      if (central || sh.miss < limb(t, sh) + Math.abs(cone(sh))) {
        mag = v.ru / v.rs; type = mag >= 1 ? 'T' : 'A';
        if (type === 'T' && central) {                        // total in the middle, but ring-shaped where the path begins or ends
          const off = q => { const w = shadow(q); return w.miss - limb(q, w); };
          if (cone(shadow(zero(off, t, t + .25))) < 0 || cone(shadow(zero(off, t - .25, t))) < 0) type = 'H';
        }
        if (central) { const f = q => { const w = view(q, l.x); return w.d - Math.abs(w.ru - w.rs); }; if (f(t) < 0) secs = Math.round((zero(f, t, t + .02) - zero(f, t - .02, t)) * 86400); }
      }
      if (mag > 0) { put(t, 'solar', type, +mag.toFixed(4), +l.lat.toFixed(1), +l.lon.toFixed(1), secs); count['solar ' + type] = (count['solar ' + type] ?? 0) + 1; }
    }
  }
  // ---- lunar eclipse half a month later: Earth's shadow, 1% larger because of the air around it (Danjon's rule, as NASA uses)
  let t1 = Math.max(START, t0 + syn / 2); const opp = t => { const v = elong(t); return v > 0 ? v - 180 : v + 180; };
  for (let i = 0; i < 6; i++) t1 -= opp(t1) / 12.19;
  if (t1 > START && t1 < END) {
    const f = t => { const m = E.position('moon', t), e = seen('earth', t, m), s = seen('sun', t, m), axis = unit(sub(e, s)); const back = add(e, axis, -dot(e, axis)); return { d: len(back), k: -dot(e, axis), D: len(sub(e, s)) }; };
    const t = minimise(t => f(t).d, t1 - .2, t1 + .2), q = f(t), Rq = RE * 1.01, umbra = Rq - q.k * (RS - RE) / q.D, pen = Rq + q.k * (RS + RE) / q.D;
    const mu = (umbra + RM - q.d) / (2 * RM), mp = (pen + RM - q.d) / (2 * RM);
    if (mp > 0) {
      const type = mu >= 1 ? 'T' : mu > 0 ? 'P' : 'N', lim = q => type === 'T' ? umbra - RM : type === 'P' ? umbra + RM : pen + RM, g = t => f(t).d - lim();
      put(t, 'lunar', type, +mu.toFixed(3), Math.round((zero(g, t, t + .2) - zero(g, t - .2, t)) * 1440)); count['lunar ' + type] = (count['lunar ' + type] ?? 0) + 1;
    }
  }
}

// ---- Mercury and Venus crossing the Sun's face
for (const [p, every] of [['mercury', 115.8775], ['venus', 583.92]]) {
  const sep = t => { const e = E.position('earth', t); return angle(seen('sun', t, e), seen(p, t, e)); };
  const near = t => { const e = E.position('earth', t); return len(sub(E.position(p, t), e)) < len(sub(E.position('sun', t), e)); };
  let last = -1e9;
  for (let t = START + 2; t < END - 2; t += 1.5) {
    if (sep(t) > 4 || !near(t) || t - last < every * .5) continue;
    const m = minimise(sep, t - 4, t + 4), e = E.position('earth', m), rs = Math.asin(RS / len(seen('sun', m, e))) * DEG; last = m;
    if (sep(m) < rs) put(m, 'transit', p, +((zero(t => sep(t) - rs, m, m + .5) - zero(t => sep(t) - rs, m - .5, m)) * 24).toFixed(1), +(sep(m) * 60).toFixed(1));
    count['transit ' + p] = (count['transit ' + p] ?? 0) + (sep(m) < rs ? 1 : 0);
  }
}

// ---- planets passing very close to one another in the sky, and gatherings of all five bright ones
const BRIGHT = ['mercury', 'venus', 'mars', 'jupiter', 'saturn'];
const dirs = t => { const e = E.position('earth', t); return Object.fromEntries([...BRIGHT, 'sun'].map(n => [n, unit(seen(n, t, e))])); };
const STEP = 1; let prev = null, prev2 = null, spread2 = null, spread1 = null;
const widest = d => { let m = 0; for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) m = Math.max(m, angle(d[BRIGHT[i]], d[BRIGHT[j]])); return m; };
let lastGather = -1e9, gather = [];
for (let t = START + 1; t < END - 1; t += STEP) {
  const d = dirs(t), row = {};
  for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) row[i * 5 + j] = angle(d[BRIGHT[i]], d[BRIGHT[j]]);
  if (prev && prev2) for (const k in row) if (prev[k] < prev2[k] && prev[k] <= row[k] && prev[k] < 3) {
    const a = BRIGHT[Math.floor(k / 5)], b = BRIGHT[k % 5], f = q => { const e = E.position('earth', q); return angle(seen(a, q, e), seen(b, q, e)); };
    const m = minimise(f, t - 2 * STEP, t), s = f(m), e = E.position('earth', m), away = angle(seen('sun', m, e), seen(a, m, e));
    const great = a === 'jupiter' && b === 'saturn';
    if (great || (s < 1 / 6 && away > 12)) { put(m, 'pair', a, b, +(s * 60).toFixed(1), Math.round(away)); count[great ? 'jupiter-saturn' : 'pair'] = (count[great ? 'jupiter-saturn' : 'pair'] ?? 0) + 1; }
  }
  const w = widest(d); if (spread1 !== null && spread1 < spread2 && spread1 <= w && spread1 < 26) gather.push([t - STEP, spread1]);
  spread2 = spread1; spread1 = w; prev2 = prev; prev = row;
}
gather.sort((a, b) => a[1] - b[1]); const kept = [];
for (const g of gather) if (kept.every(k => Math.abs(k[0] - g[0]) > 400)) kept.push(g);
for (const [t0] of kept) { const t = minimise(t => widest(dirs(t)), t0 - 1.5, t0 + 1.5, 1e-4), d = dirs(t); put(t, 'gathering', +widest(d).toFixed(1), Math.round(Math.min(...BRIGHT.map(b => angle(d[b], d.sun))))); }
count.gathering = kept.length;

// ---- Saturn's rings turning edge-on to Earth
const tilt = t => { const s = E.position('saturn', t), M = E.orientation('saturn', t), v = unit(sub(E.position('earth', t), s)); return M[6] * v[0] + M[7] * v[1] + M[8] * v[2]; };
for (let t = START, a = tilt(t); t < END - 10; t += 10) { const b = tilt(t + 10); if (a * b < 0) { put(zero(tilt, t, t + 10), 'rings', b > 0 ? 1 : -1); count.rings = (count.rings ?? 0) + 1; } a = b; }

out.sort((a, b) => a[0] - b[0]);
fs.mkdirSync(here + 'data/events', { recursive: true });
fs.writeFileSync(here + 'data/events/sky.json', '[\n' + out.map(r => JSON.stringify(r)).join(',\n') + '\n]\n');
console.log(out.length, 'events', count, fs.statSync(here + 'data/events/sky.json').size, 'bytes');
