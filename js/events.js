// Things worth jumping to: eclipses, transits, close pairs, gatherings, Saturn's rings edge-on, seasons and Moon phases.
// Eclipses and meetings were found ahead of time with the same astronomy code (build/events.mjs); seasons and Moon
// phases are worked out here when needed.
import { position, orientation, ready, LIGHT } from './ephemeris.js';
import { WORLDS, placeNames } from './worlds.js';
import { calendar, civilJD, fromCivilJD, julianDate } from './time.js';

const RAD = Math.PI / 180, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(...a);
const name = k => WORLDS[k].name;
const span = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, q = s % 60; return h ? `${h} h${m ? ` ${m} min` : ''}` : m ? `${m} min${q ? ` ${q} s` : ''}` : `${q} s`; };
const arc = m => m < 1 ? `${Math.round(m * 60)} arcseconds` : m < 60 ? `${m < 10 ? m.toFixed(1).replace(/\.0$/, '') : Math.round(m)} arcminutes` : `${(m / 60).toFixed(1)}°`;
const spot = (la, lo) => `${Math.abs(la).toFixed(0)}° ${la < 0 ? 'S' : 'N'}, ${Math.abs(lo).toFixed(0)}° ${lo < 0 ? 'W' : 'E'}`;

export const KINDS = [['all', 'Everything'], ['solar', 'Solar eclipses'], ['lunar', 'Lunar eclipses'], ['meet', 'Planets meeting'], ['transit', 'Transits'], ['rings', 'Saturn’s rings'], ['storm', 'Great storms'], ['quake', 'Earthquakes and tsunamis'], ['volcano', 'Eruptions'], ['meteor', 'Meteors'], ['visitor', 'Comets and asteroids'], ['sunstorm', 'Solar storms'], ['flight', 'Spaceflight'], ['worlds', 'On other worlds'], ['notable', 'Climate and disasters'], ['season', 'Seasons'], ['phase', 'Full and new Moons']];
const GROUP = { world: 'worlds', solarstorm: 'sunstorm', flare: 'sunstorm', pair: 'meet', gathering: 'meet', tsunami: 'quake', eruption: 'volcano', fireball: 'meteor', meteors: 'meteor' };
/** Which group of the list a stored row belongs to. */
const groupOf = r => r[1] === 'flight' && r[2] === 'visit' ? 'visitor' : GROUP[r[1]] ?? r[1];
export const NATURAL = new Set(['quake', 'tsunami', 'eruption', 'fireball', 'notable', 'meteors']);

let rows = null, sky = false, cities = null, earth = [], worlds = [], flights = [], stormWords = null;
export async function loadEvents() {
  if (sky) return; const r = await fetch('data/events/sky.json'); if (!r.ok) throw new Error('The event list did not load.'); join(await r.json()); sky = true;
  placeNames().then(d => { cities = d.earth.filter(x => x[4] === 'city' || x[4] === 'capital'); }).catch(() => {});
}
export const loaded = () => !!rows;
/** Put more rows among the others, in order of time. */
export function join(more) { rows = [...(rows ?? []), ...more].sort((a, b) => a[0] - b[0]); }
/** Earth's natural events. Their files count days from noon on 1 January 2000, universal time. */
export async function loadNature() {
  if (earth.length) return; const r = await fetch('data/events/earth.json'); if (!r.ok) throw new Error('The list of natural events did not load.'); const d = await r.json(), at = u => fromCivilJD(u + 2451545);
  const list = d.rows.map(q => { const row = [at(q[0]), ...q.slice(1)], end = { eruption: 8, notable: 7 }[q[1]]; if (end && q[end] !== null && q[end] !== undefined) row.until = at(q[end]); return row; }).sort((a, b) => a[0] - b[0]), quakes = list.filter(q => q[1] === 'quake');
  for (const w of list) if (w[1] === 'tsunami') {
    const i = (d.waves ?? []).findIndex(m => m && Math.abs(at(m[0]) - w[0]) < .01 && Math.abs(m[1] - w[3]) < .1); if (i >= 0) w.map = i; let best = null, far = 4; for (const q of quakes) if (Math.abs(q[0] - w[0]) < 1.1) { const e = Math.hypot(q[3] - w[3], ((q[4] - w[4] + 540) % 360 - 180) * Math.cos(w[3] * RAD)); if (e < far) { far = e; best = q; } }
    if (best && !(best.wave?.map !== undefined && w.map === undefined)) { best.wave = w; w.merged = true; }
  }
  earth = list; join(list.filter(q => !q.merged));
}
export const earthRows = () => earth;
/** Earthquakes that came in after the list was stored: all from magnitude 5 on show on the globe, those from 6 on are in the list of events. */
export function addQuakes(list) { const fresh = list.map(q => Object.assign([fromCivilJD(q[0] + 2451545), ...q.slice(1)], { fresh: true })), stored = r => !r.fresh; earth = [...earth.filter(stored), ...fresh].sort((a, b) => a[0] - b[0]); rows = [...(rows ?? []).filter(r => !(r.fresh && r[1] === 'quake')), ...fresh.filter(q => q[5] >= 6)].sort((a, b) => a[0] - b[0]); }
/** Small asteroids that pass closer than the Moon. Those with a path of their own are left out. */
export function addPasses(list, known) { const km = v => (Math.round(v / 1000) * 1000).toLocaleString('en-AU'), fresh = list.filter(p => !known.has(p[1])).map(([u, des, far, a, b]) => Object.assign([fromCivilJD(u + 2451545), 'flight', 'visit', 0, null, des, `Asteroid ${des} passes by`, `${a ? `It is ${a} to ${b} m wide, judging by its light. ` : ''}It comes within ${km(far)} km, closer than the Moon, and misses`, 'earth', null, null, '', null, null, far < 1e5 ? 1.6 : 1.1], { fresh: true })); rows = [...(rows ?? []).filter(r => !(r.fresh && r[1] === 'flight')), ...fresh].sort((a, b) => a[0] - b[0]); }
/** Solar storms that are new since the list was stored, or still on their way. */
export function addSunStorms(list) { const fresh = list.map(q => Object.assign(q, { fresh: true })); rows = [...(rows ?? []).filter(r => !(r.fresh && r[1] === 'solarstorm')), ...fresh].sort((a, b) => a[0] - b[0]); }
/** Events on the other worlds and the Moon: [time, 'world', world, what, how loosely dated, latitude, longitude, size, end, title, story, class of scar, minutes until Earth saw it]. */
export async function loadWorlds() {
  if (worlds.length) return; const r = await fetch('data/events/worlds.json'); if (!r.ok) throw new Error('The list of events on other worlds did not load.'); const d = await r.json(), at = u => fromCivilJD(u + 2451545);
  worlds = d.rows.map(q => { const row = [at(q[0]), 'world', ...q.slice(1)]; row.u = q[0]; if (q[7] !== null) row.until = at(q[7]); return row; }); join(worlds);
}
export const worldRows = () => worlds;
/** Launches, flybys, landings and people in space: [time, 'flight', what, how loosely dated, craft, mission, title, story, world, latitude, longitude, site, tilt of the orbit, minutes in flight, weight]. */
export async function loadFlights() {
  if (flights.length) return flights; const r = await fetch('data/events/flights.json'); if (!r.ok) throw new Error('The list of space flights did not load.'); const d = await r.json(), list = d.rows.map(q => [fromCivilJD(q[0] + 2451545), 'flight', ...q.slice(1)]); join(list); return flights = list.map(describe);
}
/** Comets and asteroids, in the same form. */
export async function loadVisitors() { const r = await fetch('data/events/visitors.json'); if (!r.ok) throw new Error('The list of comets did not load.'); const list = (await r.json()).rows.map(q => [fromCivilJD(q[0] + 2451545), 'flight', ...q.slice(1)]); join(list); flights = [...flights, ...list.map(describe)].sort((a, b) => a.t - b.t); }
/** The moments of one craft's journey. missions: further ones that belong to its story. */
export const flightsOf = (craft, missions = []) => flights.filter(e => e.craft === craft || missions.includes(e.mission));
/** Famous storms, from the storm records. */
export function addStorms(storms) { stormWords = storms; join(storms.events()); }

function where(la, lo) {
  let best = null, far = 6; if (cities) for (const c of cities) { let d = Math.abs(c[2] - lo); if (d > 180) d = 360 - d; d = Math.hypot(c[1] - la, d * Math.cos(la * RAD)); if (d < far) { far = d; best = c[0]; } } return best ? `near ${best}` : `at ${spot(la, lo)}`;
}

/** Turn a stored row into words. weight ranks events when there is little room. */
export function describe(r) {
  const [t, kind, a, b, c, d, e] = r, base = { t, kind, row: r, group: groupOf(r) };
  if (kind === 'solar') { const type = { T: 'Total', A: 'Annular', H: 'Hybrid', P: 'Partial' }[a]; return { ...base, title: `${type} solar eclipse`, detail: a === 'P' ? `Up to ${Math.round(b * 100)}% of the Sun’s width hidden, deepest ${where(c, d)}` : a === 'A' ? `A ring of Sun for up to ${span(e)}, ${where(c, d)}` : `Day turns to night for up to ${span(e)}, ${where(c, d)}`, weight: { T: 5, H: 4.5, A: 4, P: 2 }[a], place: [c, d] }; }
  if (kind === 'lunar') return { ...base, title: `${{ T: 'Total', P: 'Partial', N: 'Penumbral' }[a]} lunar eclipse`, detail: a === 'T' ? `The whole Moon in shadow for ${span(c * 60)}` : a === 'P' ? `Up to ${Math.max(1, Math.round(b * 100))}% of the Moon’s width in shadow` : 'Only a faint shading, easy to miss', weight: { T: 4, P: 2.5, N: .6 }[a] };
  if (kind === 'transit') return { ...base, title: `${name(a)} crosses the Sun`, detail: `A tiny black dot takes ${span(b * 3600)} to cross`, weight: a === 'venus' ? 5 : 3 };
  if (kind === 'pair') return { ...base, title: `${name(a)} and ${name(b)} close together`, detail: `${arc(c)} apart in Earth’s sky, ${d}° from the Sun`, weight: c < 1 ? 4.2 : a === 'jupiter' && b === 'saturn' ? 4 : 2 };
  if (kind === 'gathering') return { ...base, title: 'Five planets gather', detail: `Mercury, Venus, Mars, Jupiter and Saturn within ${Math.round(a)}° in Earth’s sky`, weight: 5 };
  if (NATURAL.has(kind)) return { ...base, ...nature(r) };
  if (kind === 'storm') { const i = a, tr = stormWords.track(i), lines = stormWords.tell(i, tr.u0 - 1).filter(s => !s.startsWith('Its winds')); return { ...base, title: stormWords.title(i), detail: lines.at(-1).replace(/\.$/, ''), weight: b }; }
  if (kind === 'solarstorm') { const [, , title, text, kp, dst, left, loose] = r; return { ...base, loose: loose ? 1 : 0, title, detail: `${text.replace(/\.$/, '')}${left !== null ? `. The cloud from the Sun took ${Math.round((civilJD(t) - 2451545 - left) * 24)} hours to arrive` : ''}`, weight: /Carrington|1921|Quebec|May 2024|Halloween/.test(title) ? 4.7 : 3 }; }
  if (kind === 'flare') { const n = +a.slice(1); return { ...base, title: `${a.replace('.0', '')} solar flare`, detail: `One of the strongest explosions measured on the Sun, ${n >= 20 ? 'off the usual scale' : 'where X is the top class'}. Its X-rays disturbed radio on Earth’s daytime side`, weight: n >= 20 ? 3.4 : 2.2 }; }
  if (kind === 'world') {
    const [, , world, what, loose, la, lo, size, , words, text, , late] = r, own = name(world), place = la === null ? undefined : [la, lo]; let title = words, detail = text.replace(/\.$/, '');
    if (what === 'quake') detail = `The seismometers left by Apollo crews felt it. Magnitude ${size.toFixed(1)} on the scale made for the Moon, which reads about 1 lower than Earth’s${la === null ? '. Its place was not found' : ''}`; if (late) detail += `. Its light reached Earth ${late} minutes later`;
    const weight = what === 'comet impact' ? size ? 4.2 : 1.6 : what === 'dust storm' ? 3.4 : what === 'Great White Spot' ? r[0] > 3000 ? 3.6 : 2.6 : what === 'eruption' ? 2.6 : what === 'quake' ? .9 : what === 'hit' ? 1.3 : what === 'impact flash' ? 1.7 : 2.3; return { ...base, world, what, place, loose, label: words, title: title.includes(own) ? title : `${own}: ${title}`, detail, weight };
  }
  if (kind === 'flight') { const [, , what, loose, craft, mission, title, text, world, la, lo, site, tilt, minutes, weight] = r; return { ...base, what, loose, craft, mission, title, detail: text.replace(/\.$/, ''), world, place: la === null ? undefined : [la, lo], site, tilt, minutes, weight }; }
  if (kind === 'rings') return { ...base, title: 'Saturn’s rings edge-on', detail: `Earth crosses the plane of the rings, heading to their ${a > 0 ? 'north' : 'south'} side`, weight: 3 };
  return base;
}

const count = n => n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(/\.0$/, '')} million` : n.toLocaleString('en-AU'), died = n => n ? `. ${n >= 20 ? 'About ' : ''}${count(n >= 1e4 ? Math.round(n / 1e3) * 1e3 : n >= 1e3 ? Math.round(n / 100) * 100 : n)} ${n === 1 ? 'person' : 'people'} died` : '';
/** Words for one of Earth's natural events. */
function nature(r) {
  const [, kind, p, la, lo, a, b, c, d] = r, place = la === null || la === undefined ? undefined : [la, lo], loose = p;
  if (kind === 'quake') { const w = r.wave, dead = Math.max(c ?? 0, w?.[6] ?? 0), m = a ?? 0, high = w?.[5]; return { place, loose, title: m ? `Magnitude ${m.toFixed(1)} earthquake` : 'Great earthquake', detail: `${d}${high ? `. It sent out a tsunami up to ${high >= 10 ? Math.round(high) : high} m high` : w ? '. It set off a tsunami' : ''}${died(dead)}`, weight: Math.max(m >= 9 ? 5 : m >= 8.6 ? 4.1 : m >= 8.2 ? 3 : m >= 7.8 ? 2 : m >= 7 || !m ? 1.2 : m >= 6.5 ? 1 : m >= 6 ? .7 : .35, dead >= 1e5 ? 5 : dead >= 2e4 ? 4.2 : dead >= 5e3 ? 3.2 : dead >= 1e3 ? 2.2 : 0) }; }
  if (kind === 'tsunami') return { place, loose, title: d === 'landslide' ? 'Giant wave from a landslide' : 'Tsunami', detail: `${c}${a ? `. Waves up to ${a >= 10 ? Math.round(a) : a} m high` : ''}${died(b)}`, weight: Math.max(1.5, b >= 2e4 ? 4.5 : b >= 1e3 ? 3 : 0, a >= 150 ? 3.2 : 0) };
  if (kind === 'eruption') { const dead = r[9]; return { place, loose, title: `${b} erupts`, detail: `${c}${a ? `. Size ${a} on the scale of eruptions, which ends at 8` : ''}${died(dead)}`, weight: Math.max([0, 0, .8, 1, 1.9, 3.4, 4.6, 5][a ?? 2] ?? 5, dead >= 1e4 ? 4.6 : dead >= 1e3 ? 3.2 : 0) }; }
  if (kind === 'fireball') return { place, loose, title: !d ? 'An asteroid bursts in the air' : / fall$/.test(d) ? d : `${d} ${a >= 5000 ? 'explosion' : 'meteor'}`, detail: a ? `A small asteroid exploded${b ? ` ${Math.round(b)} km up` : ' in the air'} with the force of ${count(a >= 10 ? Math.round(a) : a)} kilotons of TNT${c ? `, after arriving at ${Math.round(c)} km a second` : ''}` : 'Pieces of an asteroid came down here after a bright fireball', weight: a >= 100 ? 4.6 : d ? 2.4 : a >= 20 ? 2.6 : a >= 5 ? 1.8 : .9 };
  return { place, loose, title: a, detail: (b ?? '').replace(/\.$/, ''), weight: kind === 'meteors' ? 3 : 3.3 };
}

// ---- worked out on the spot
const seasons = new Map(), phases = new Map();
function root(f, a, b) { let fa = f(a), fb = f(b); if (fa * fb > 0) return null; for (let i = 0; i < 40 && b - a > 1e-6; i++) { let m = (a * fb - b * fa) / (fb - fa); if (!(m > a && m < b) || i % 3 === 2) m = (a + b) / 2; const fm = f(m); if (fa * fm <= 0) { b = m; fb = fm; } else { a = m; fa = fm; } } return (a + b) / 2; }
/** The Sun as Earth sees it, on Earth's true equator of date: sine of declination and hour-free angle. */
function sunward(t) { const e = position('earth', t); let s = position('sun', t); s = sub(position('sun', t - len(sub(s, e)) / LIGHT), e); const v = position('earth', t + .01), u = position('earth', t - .01), k = [0, 1, 2].map(i => (v[i] - u[i]) / .02 / LIGHT), d = len(s), n = s.map((x, i) => x / d + k[i]), M = orientation('earth', t); return dot(n, [M[6], M[7], M[8]]) / len(n); }
function yearSeasons(y) {
  if (seasons.has(y)) return seasons.get(y); const out = [], at = (m, d) => fromCivilJD(julianDate(y, m, d)), julian = y < 1583 ? -10 : 0, eq = (m, d) => root(sunward, at(m, d + julian - 6 > 0 ? d + julian - 6 : 1), at(m, d + julian + 6)), sol = (m, d) => root(t => sunward(t + .5) - sunward(t - .5), at(m, Math.max(1, d + julian - 7)), at(m, d + julian + 7));
  if (!ready(at(1, 3)) || !ready(at(12, 28))) return []; for (const [t, title, detail] of [[eq(3, 20), 'March equinox', 'Day and night are nearly equal. Spring in the north, autumn in the south'], [sol(6, 21), 'June solstice', 'Longest day in the north, shortest in the south'], [eq(9, 23), 'September equinox', 'Day and night are nearly equal. Autumn in the north, spring in the south'], [sol(12, 21), 'December solstice', 'Shortest day in the north, longest in the south']]) if (t !== null) out.push({ t, kind: 'season', group: 'season', title, detail, weight: 1.6 });
  seasons.set(y, out); return out;
}
function elongation(t) { const e = position('earth', t); let s = sub(position('sun', t), e), m = sub(position('moon', t), e); const a = Math.atan2(m[1], m[0]) - Math.atan2(s[1], s[0]) + .0001; return Math.atan2(Math.sin(a), Math.cos(a)); }
function phasesIn(k) {                             // k counts new Moons from January 2000
  if (phases.has(k)) return phases.get(k); const mean = 5.597661 + 29.530588861 * k, half = mean + 14.765294; if (!ready(mean - 1) || !ready(half + 1)) return [];
  const a = root(elongation, mean - .8, mean + .8), b = root(t => { const x = elongation(t) + Math.PI; return Math.atan2(Math.sin(x), Math.cos(x)); }, half - .8, half + .8), out = []; if (a !== null) out.push({ t: a, kind: 'phase', group: 'phase', title: 'New Moon', detail: 'The Moon passes between us and the Sun', weight: .8 }); if (b !== null) out.push({ t: b, kind: 'phase', group: 'phase', title: 'Full Moon', detail: 'We see the whole sunlit side', weight: 1 }); phases.set(k, out); return out;
}

/** Events between two times, soonest first. group: one of KINDS. */
export function between(t0, t1, group = 'all', phasesToo = group === 'phase') {
  const out = []; if (rows && group !== 'season' && group !== 'phase') { let a = 0, b = rows.length; while (a < b) { const m = (a + b) >> 1; if (rows[m][0] < t0) a = m + 1; else b = m; } for (; a < rows.length && rows[a][0] <= t1; a++) { if (group === 'all' || groupOf(rows[a]) === group) out.push(rows[a]); } }
  const said = out.map(describe);
  if (group === 'all' || group === 'season') { const y0 = calendar(civilJD(t0)).year, y1 = calendar(civilJD(t1)).year; if (y1 - y0 < 90) for (let y = Math.max(1550, y0); y <= Math.min(2649, y1); y++) said.push(...yearSeasons(y).filter(e => e.t >= t0 && e.t <= t1)); }
  if (phasesToo && t1 - t0 < 4000) for (let k = Math.floor((t0 - 20) / 29.530588861); k <= Math.ceil((t1 + 1) / 29.530588861); k++) said.push(...phasesIn(k).filter(e => e.t >= t0 && e.t <= t1));
  return said.sort((p, q) => p.t - q.t);
}

/** The next (or previous) few events from a moment. */
export function upcoming(t, group, count, back = false) {
  const reach = group === 'phase' ? 700 : group === 'season' || group === 'all' ? 1500 : 6000; let far = reach, found = [];
  while (found.length < count && far < 420000) { found = back ? between(t - far, t - 1e-4, group) : between(t + 1e-4, t + far, group); if (group === 'phase' || group === 'season' || group === 'all') { if (far > 40000) break; } far *= 2.5; }
  return back ? found.slice(-count) : found.slice(0, count);
}
