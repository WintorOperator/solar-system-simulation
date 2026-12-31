// Links that reopen an exact moment and view. Everything sits after the #, in letters, digits and hyphens only:
//   #earth-t20270802100700-n2650-e3310-d5200-g          2 August 2027, 10:07 UTC, 5,200 km above 26.5 N 33.1 E
//   #sky-moon-t20260303113300-n5150-w12-f800            the Moon through a telescope in London, 0.8 degrees of sky across
//   #sky-moon-t20260303113300-n5150-w12-z1350-up250     the same with bare eyes, looking south-east and 25 degrees up
// t time (UTC) · n/s, e/w hundredths of a degree · d distance in km (or metres, ending in m) · h heading and l/r lean in tenths
// of a degree · g turns with the ground · v half-width of the sender's view · f field in thousandths of a degree · x/y how far the
// telescope points beside it · z direction from north through east, up/um height, in tenths of a degree
// p how far the camera has turned its head beyond leaning, in tenths of a degree
// sunasgargantua: Gargantua in the Sun's place · a spacecraft can stand where a world does: #voyager2-t19890825…
import { WORLDS } from '../../js/worlds.js';
import { guestOf } from '../../js/swaps.js';
import { FLEET, VISITORS } from '../../js/flights.js';
import { calendar, civilJD, fromCivilJD, julianDate, firstTime, lastTime } from '../../js/time.js';

const RAD = Math.PI / 180, two = n => String(n).padStart(2, '0'), signed = (v, plus, minus) => (v < 0 ? minus : plus) + Math.abs(Math.round(v));

export function writeLink({ t, wide, options, view, under, swaps = [] }) {
  const c = calendar(civilJD(t) + .5 / 86400), s = Math.floor(c.hour * 3600), out = [], sky = view.sky;
  const time = `t${String(c.year).padStart(4, '0')}${two(c.month)}${two(c.day)}${two(Math.floor(s / 3600))}${two(Math.floor(s / 60) % 60)}${two(s % 60)}`;
  if (sky) {
    out.push('sky', sky.target, time, signed(sky.lat * 100, 'n', 's'), signed(sky.lon * 100, 'e', 'w')); const [x, y] = view.slip, bare = sky.naked && sky.fov > .95 * view.widest;
    if (sky.naked) out.push(`z${Math.round((sky.az / RAD % 360 + 360) % 360 * 10) % 3600}`, signed(sky.alt / RAD * 10, 'up', 'um')); if (sky.fov && !bare) out.push(`f${Math.round(sky.fov * 1000)}`); if (!sky.naked && Math.hypot(x, y) > 1e-6) out.push(signed(x * 1e6, 'xp', 'xm'), signed(y * 1e6, 'yp', 'ym'));
  } else {
    const p = view.state(), whole = wide && p.focus === 'sun', lon = Math.atan2(Math.sin(p.lon), Math.cos(p.lon)) / RAD; out.push(whole ? 'system' : p.focus, time, signed(p.lat / RAD * 100, 'n', 's'), signed(lon * 100, 'e', 'w'));
    if (Math.abs(p.range / view.welcome(p.focus).range - 1) > .02 || p.focus === 'sun' && !whole) out.push(p.range < 1000 ? `d${Math.round(p.range * 1000)}m` : `d${Math.round(p.range)}`, `v${Math.round(view.half * 1000)}`);
    const turn = Math.round((p.heading / RAD % 360 + 360) % 360 * 10) % 3600; if (turn) out.push(`h${turn}`); if (Math.abs(p.tilt) > .001) out.push(signed(p.tilt / RAD * 10, 'l', 'r')); if (Math.abs(p.pitch) > .001) out.push(`p${Math.round(p.pitch / RAD * 10)}`); if (p.frame === 'ground') out.push('g');
  }
  if (!options.squeezed) out.push('realdistances'); if (!options.enlarged) out.push('realsizes'); if (options.swarms) out.push('swarms'); for (const [place, key] of swaps) out.push(`${place}as${key}`); if (options.film && swaps.some(s => s[1] === 'gargantua')) out.push('film'); if (under) out.push('under'); return out.join('-');
}

/** What a link asks for, or null if it is not one of ours. */
export function readLink(hash) {
  const words = hash.replace(/^#/, '').toLowerCase().split('-'), sky = words[0] === 'sky' && words.shift(), whole = words[0] === 'system', name = whole ? 'sun' : words[0]; if (!Object.hasOwn(WORLDS, name) && !(FLEET.has(name) && !sky) && !VISITORS.has(name)) return null;
  const has = k => words.includes(k), num = (re, k = 1) => { for (const w of words) { const m = re.exec(w); if (m) return (m[2] !== undefined && /^(s|w|xm|ym|um|r)$/.test(m[1]) ? -1 : 1) * +(m[2] ?? m[1]) * k; } };
  const link = { world: name, wide: whole, sky: !!sky, options: { squeezed: !has('realdistances'), enlarged: !has('realsizes'), ...(has('swarms') ? { swarms: true } : {}), film: has('film') }, under: has('under'), swaps: [] }, d = /^t(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)$/.exec(words.find(w => /^t\d{14}$/.test(w)) ?? '');
  for (const w of words) for (const place in WORLDS) { const key = w.startsWith(place + 'as') && w.slice(place.length + 2); if (key && key !== place && guestOf(key)) link.swaps.push([place, key]); }
  if (d) { const [y, mo, da, h, mi, s] = d.slice(1).map(Number), t = fromCivilJD(julianDate(y, mo, da, h + mi / 60 + s / 3600)); if (mo >= 1 && mo <= 12 && da >= 1 && da <= 31 && t > firstTime() && t < lastTime()) link.t = t; }
  const lat = num(/^([ns])(\d+)$/, .01), lon = num(/^([ew])(\d+)$/, .01);
  if (sky) { if (name === 'earth') return null; const fov = num(/^f(\d+)$/, .001); if (lat !== undefined && lon !== undefined) link.place = [Math.max(-90, Math.min(90, lat)), lon]; if (fov) link.fov = Math.max(.004, Math.min(70, fov)); link.slip = [num(/^(xp|xm)(\d+)$/, 1e-6) ?? 0, num(/^(yp|ym)(\d+)$/, 1e-6) ?? 0]; const az = num(/^z(\d+)$/, .1), high = num(/^(up|um)(\d+)$/, .1); if (az !== undefined && high !== undefined) Object.assign(link, { az: az * RAD, alt: Math.max(-20, Math.min(89, high)) * RAD }); return link; }
  const v = link.view = {}; if (lat !== undefined) v.lat = Math.max(-89.4, Math.min(89.4, lat)) * RAD; if (lon !== undefined) v.lon = lon * RAD; const range = num(/^d(\d+)$/) ?? num(/^d(\d+)m$/, .001); if (range) { v.range = range; link.half = num(/^v(\d+)$/, .001); }
  v.heading = (num(/^h(\d+)$/, .1) ?? 0) * RAD; if (v.heading > Math.PI) v.heading -= 2 * Math.PI; v.tilt = Math.max(-80, Math.min(80, num(/^([lr])(\d+)$/, .1) ?? 0)) * RAD; v.pitch = Math.min(180, num(/^p(\d+)$/, .1) ?? 0) * RAD; v.frame = has('g') && name !== 'sun' ? 'ground' : 'space'; return link;
}
