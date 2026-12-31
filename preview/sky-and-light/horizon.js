// Standing on Earth: which places there are to stand at, where things are in the sky from there, and when they rise, set and
// can be seen. Only numbers; ground.js draws the sky and the land.
import { AU, position, orientation, radii, ready } from '../../js/ephemeris.js';
import { placeNames } from '../../js/worlds.js';

const RAD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const out = (M, v) => [M[0] * v[0] + M[3] * v[1] + M[6] * v[2], M[1] * v[0] + M[4] * v[1] + M[7] * v[2], M[2] * v[0] + M[5] * v[1] + M[8] * v[2]];

/** A spot on level ground at sea level. M: which way Earth is turned. Returns where it is from Earth's middle (km), and which ways are up, east and north. */
export function stand(M, lat, lon) {
  const [a, , c] = radii('earth'), la = lat * RAD, lo = lon * RAD, s = Math.sin(la), k = Math.cos(la), N = a / Math.sqrt(1 - (1 - c * c / (a * a)) * s * s);
  const up = out(M, [k * Math.cos(lo), k * Math.sin(lo), s]), east = out(M, [-Math.sin(lo), Math.cos(lo), 0]); return { C: out(M, [N * k * Math.cos(lo), N * k * Math.sin(lo), N * c * c / (a * a) * s]), up, east, north: cross(up, east) };
}

/** How much the air lifts something, in radians, by its true height above the horizon (Saemundsson 1986; average weather at sea level). It eases off below the horizon. */
export function lift(h) { const d = Math.max(h / RAD, -1.9), r = 1.02 / Math.tan((d + 10.3 / (d + 5.11)) * RAD) / 60 * RAD; return h / RAD < -1.9 ? r * Math.max(0, 1 - (-1.9 - h / RAD) / 6) : Math.max(0, r); }

/** Share of a disc of radius r hidden by a disc of radius R whose centre is d away. */
export function covered(r, R, d) {
  if (d >= r + R) return 0; if (d <= R - r) return 1; if (d <= r - R) return (R / r) ** 2;
  const a = clamp((d * d + r * r - R * R) / (2 * d * r), -1, 1), b = clamp((d * d + R * R - r * r) / (2 * d * R), -1, 1);
  return (r * r * Math.acos(a) + R * R * Math.acos(b) - .5 * Math.sqrt(Math.max(0, (r + R - d) * (d + r - R) * (d + R - r) * (d + r + R)))) / (Math.PI * r * r);
}

// ---- where something is in the sky. where: its name, or a function that gives its place (km) at a time
const E = [0, 0, 0], P = [0, 0, 0], M = new Float64Array(9);
/** Height above the horizon and direction (from north through east), in degrees, as seen through the air. */
export function inSky(where, t, lat, lon) {
  orientation('earth', t, M); position('earth', t, E); const p = typeof where === 'function' ? where(t) : position(where, t, P), g = stand(M, lat, lon), v = [0, 1, 2].map(i => p[i] - E[i] - g.C[i]), d = Math.hypot(...v), h = Math.asin(clamp(dot(v, g.up) / d, -1, 1)); return { high: (h + lift(h)) / RAD, az: (Math.atan2(dot(v, g.east), dot(v, g.north)) / RAD + 360) % 360, dist: d };
}
const height = (where, t, at) => inSky(where, t, at.lat, at.lon).high;
/** Heights at which something counts as risen: its upper edge for the Sun and the Moon. */
const EDGE = { sun: -.267, moon: -.26 };

/** The next time something comes up (or goes down) here, within a day and a half. Null if it does neither. */
export function crossing(where, t, at, rising = true) {
  const low = EDGE[where] ?? 0, f = x => (height(where, x, at) - low) * (rising ? 1 : -1), step = 1 / 96; let a = t, fa = f(a);
  for (let x = t + step; x < t + 1.55; x += step) { if (!ready(x)) return null; const fx = f(x); if (fa < 0 && fx >= 0) { let b = x; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (f(m) < 0) a = m; else b = m; } return b; } a = x; fa = fx; } return null;
}

/** How far the Sun must be below the horizon to see it well, and how high up it should be, in degrees. The Sun and the Moon need no darkness. */
const NEEDS = { sun: [90, 8], moon: [90, 8], venus: [-2, 4], mercury: [-6, 3.5], jupiter: [-6, 9] };
const need = where => NEEDS[where] ?? [-9, 10];
/** Can it be seen well from here at this time? */
export const good = (where, t, at) => { const [dark, high] = need(where); return height(where, t, at) >= high && (dark > 80 || height('sun', t, at) <= dark); };
/** The next good moment to look at it from here, within 500 days. first: whether the sky is what we waited for, rather than the thing itself. */
export function nextGood(where, t, at) {
  const [dark, high] = need(where), step = 1 / 72; if (dark > 80) { for (let x = t; x < t + 3; x += step) { if (!ready(x)) return null; if (height(where, x, at) >= high) return edge(where, x - step, x, at); } }
  for (let x = t; x < t + 500; x += step) {
    if (!ready(x)) return null; const s = height('sun', x, at); if (s > dark) { if (s > dark + 25) x += 2 * step; continue; } if (height(where, x, at) >= high) return edge(where, x - step, x, at);
  }
  return null;
}
const edge = (where, a, b, at) => { for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (good(where, m, at)) b = m; else a = m; } return b; };

// ---- places to stand
let zones = null, spots = null;
/** Cities and famous sights on land, the most important first. */
export async function places() {
  return spots ??= (await placeNames()).earth.filter(r => r[4] === 'city' || r[4] === 'capital' || r[7] === 1 && !WET.test(r[4])).map(r => ({ name: r[0].replace("'", '’'), lat: r[1], lon: r[2], town: r[4] === 'city' || r[4] === 'capital', size: r[3], rank: r[6], about: r[5] }));
}
const WET = /ocean|sea|gulf|bay|lake|strait|reef|trench|river|shallows|canal|channel|fjord|loneliest|current/;
/** The main city of the visitor's time zone. Nobody is asked where they are, and nothing is sent. */
export async function homeTown() {
  zones ??= await fetch('data/zones.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }); let z = ''; try { z = Intl.DateTimeFormat().resolvedOptions().timeZone ?? ''; } catch { /* an old browser */ }
  let at = zones[z]; if (typeof at === 'string') { z = at; at = zones[z]; } if (!at) return { name: 'Greenwich', lat: 51.48, lon: 0 };
  const plain = s => s.normalize('NFD').replace(/[^A-Za-z]/g, '').toLowerCase(), name = z.split('/').at(-1).replaceAll('_', ' '), town = (await places()).find(p => p.town && plain(p.name) === plain(name) && Math.abs(p.lat - at[0]) < 1 && Math.abs(p.lon - at[1]) < 1.5); return { name: town?.name ?? name, lat: town?.lat ?? at[0], lon: town?.lon ?? at[1] };
}
/** The nearest place to `home` from which all of these can be seen at this moment, or else the one where they stand highest. dark: whether the sky must be dark. */
export async function bestPlace(list, t, home, dark) {
  const low = dark ? -8 : 90, rate = p => { const h = Math.min(...list.map(w => height(w, t, p))), s = dark ? height('sun', t, p) : 0; return { p, h, s, ok: h >= 12 && s <= low }; }, here = rate(home); if (here.ok) return home;
  const all = (await places()).filter(p => p.town && p.rank <= 3).map(rate), far = p => { const c = Math.sin(p.lat * RAD) * Math.sin(home.lat * RAD) + Math.cos(p.lat * RAD) * Math.cos(home.lat * RAD) * Math.cos((p.lon - home.lon) * RAD); return Math.acos(clamp(c, -1, 1)); }, fine = all.filter(q => q.ok && q.h >= 25).sort((a, b) => far(a.p) - far(b.p))[0]; if (fine) return fine.p;
  return all.sort((a, b) => (b.h - Math.max(0, b.s - low) * 1.2) - (a.h - Math.max(0, a.s - low) * 1.2))[0].p;
}

/** How much of the Sun the Moon hides, seen from a spot, and how high the Sun stands there (degrees). */
export function eclipsed(t, at) {
  orientation('earth', t, M); const e = position('earth', t, [0, 0, 0]), g = stand(M, at.lat, at.lon), way = n => { const p = position(n, t, P), v = [0, 1, 2].map(i => p[i] - e[i] - g.C[i]), d = Math.hypot(...v); return { v: v.map(x => x / d), size: Math.asin(radii(n)[0] / d) }; }, s = way('sun'), m = way('moon');
  return { cover: covered(s.size, m.size, Math.hypot(...[0, 1, 2].map(i => s.v[i] - m.v[i]))), high: Math.asin(clamp(dot(s.v, g.up), -1, 1)) / RAD };
}
/** Where to watch an eclipse of the Sun: the spot where it is greatest, or if the Sun is only just rising or setting there, the city that sees the most of it with the Sun well up. */
export async function eclipsePlace(t, [lat, lon]) {
  const here = { lat, lon }; if (eclipsed(t, here).high > 6) return { name: await nameAt(lat, lon), lat, lon };
  const best = (await places()).filter(p => p.town).map(p => ({ p, ...eclipsed(t, p) })).filter(q => q.high > 8 && q.cover > .01).sort((a, b) => b.cover - a.cover)[0]; return best ? best.p : { name: await nameAt(lat, lon), lat, lon };
}
/** The time of day at a place, in words. sunHigh: degrees. */
export function timeOfDay(jd, lon, sunHigh) { const h = (((jd + .5 + lon / 360) % 1) + 1) % 1 * 24; return sunHigh < -4 ? h >= 12 && h < 22 ? 'evening' : h >= 3 && h < 12 ? 'early morning' : 'night' : h < 11 ? 'morning' : h < 14 ? 'midday' : h < 18 && sunHigh > 5 ? 'afternoon' : 'evening'; }

/** What to call a spot: the city or sight there, or else its latitude and longitude. */
export async function nameAt(lat, lon) {
  let best = null, near = .6; for (const p of await places()) { const d = Math.hypot(p.lat - lat, ((p.lon - lon + 540) % 360 - 180) * Math.cos(lat * RAD)); if (d < near) { near = d; best = p; } } return best?.name ?? `${Math.abs(lat).toFixed(0)}° ${lat < 0 ? 'S' : 'N'}, ${Math.abs(lon).toFixed(0)}° ${lon < 0 ? 'W' : 'E'}`;
}

const WINDS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
/** A direction in words. az: degrees from north through east. */
export const wind = az => WINDS[Math.round(((az % 360) + 360) % 360 / 45) % 8];
