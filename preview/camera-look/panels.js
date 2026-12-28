// The cards and dialogs: facts about a world, dates, events, view options, sources.
import { WORLDS } from '../../js/worlds.js';
import { loadCentury, ready, PARENT, PLANETS, MOONS_OF, AU, position, orientation, radii, gm, orbitPeriod, isEstimate, LIGHT } from '../../js/ephemeris.js';
import { describe, calendar, civilJD, julianDate, fromCivilJD, daysInMonth, zoneOffset, firstTime, lastTime, MONTHS, FIRST_YEAR, LAST_YEAR } from '../../js/time.js';
import { KINDS, between, loadEvents, flightsOf } from '../../js/events.js';
import { LEVELS, LOOKS, SAID } from '../../js/graphics.js';
import { reader } from '../../js/speech.js';
import { GROUPS, choices, guestOf, meanRadius, widthWords, the, start } from '../../js/swaps.js';

export const $ = id => document.getElementById(id);
export function el(tag, props = {}, ...kids) { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'text') e.textContent = v; else if (v !== null && v !== undefined && v !== false) e.setAttribute(k, v === true ? '' : v); e.append(...kids.filter(x => x !== null && x !== undefined)); return e; }
const cross = () => { const b = el('button', { type: 'button', class: 'close', 'aria-label': 'Close' }); b.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16"/></svg>'; return b; };
/** Keep each number on the same line as its unit. */
export const glue = s => s.replace(/(\d) (?=[^\s\d(])/g, '$1\u00a0').replace(/(million|billion) (?=km)/g, '$1\u00a0');
const comma = (n, d = 0) => n.toLocaleString('en-AU', { maximumFractionDigits: d, minimumFractionDigits: 0 });

/** A distance in words: km when near, millions of km further out. */
export function distance(km) { return km < 1e6 ? `${comma(km < 1e4 ? Math.round(km) : Math.round(km / 100) * 100)} km` : km < 1e9 ? `${comma(km / 1e6, km < 1e7 ? 2 : 1)} million km` : `${comma(km / 1e9, 2)} billion km`; }
const lightTime = km => { const s = km / LIGHT * 86400; return s < 90 ? `${s.toFixed(1)} seconds` : s < 5400 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : `${Math.floor(s / 3600)} h ${Math.round(s % 3600 / 60)} min`; };
const lap = d => d < 3 ? `${Math.floor(d * 24)} h ${Math.round(d * 1440 % 60)} min` : d < 900 ? `${comma(d, d < 100 ? 1 : 0)} days` : `${comma(d / 365.25, d < 40000 ? 1 : 0)} years`;
const gap = (a, b, t) => { const p = position(a, t), q = position(b, t); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
const speedOf = (n, c, t) => { const h = .02, a = position(n, t - h), b = position(n, t + h), p = position(c, t - h), q = position(c, t + h); return Math.hypot(b[0] - q[0] - a[0] + p[0], b[1] - q[1] - a[1] + p[1], b[2] - q[2] - a[2] + p[2]) / (2 * h * 86400); };

/** One line under the title. taken: is there a stand-in in that place? */
/** The same for a spacecraft: how high it is above the world that holds it, or how far from Earth. */
export function whereCraft(b, stage) { const q = stage.missions.beside(b), w = q.name === 'sun' ? stage.bodies.earth : q.world, d = Math.hypot(b.at[0] - w.at[0], b.at[1] - w.at[1], b.at[2] - w.at[2]), high = stage.missions.height(b, w); return `${distance(d < 4 * w.R ? high : d)} ${d < 4 * w.R ? 'above' : 'from'} ${the(w.info.name)}`; }
export function whereabouts(name, t, taken = () => false) { const from = name === 'sun' ? 'earth' : PARENT[name] ?? 'sun', w = the(WORLDS[from].name); return `${distance(gap(name, from, t))} from ${taken(from) ? `${w}’s place` : w}`; }

export class Card {
  /** offer: a button for going there, while the card describes something the camera is not at: { text, go }. swap: for putting something in its place, and for putting it back: { go, back: { text, go } }. */
  constructor(root) { this.root = root; this.name = this.guest = this.craft = this.offer = this.swap = null; }
  /** A button that reads the card aloud, or stops. aloud: what the page lends it: { muted, starts, ends }. */
  #loud() {
    if (!reader.able || !this.aloud) return null; const b = el('button', { type: 'button', class: 'pill', 'aria-pressed': 'false', text: 'Read aloud' }), word = el('p', { class: 'fine', role: 'status', hidden: true }), tell = t => { word.textContent = t; word.hidden = !t; }, show = on => { b.setAttribute('aria-pressed', String(on)); b.textContent = on ? 'Stop reading' : 'Read aloud'; };
    b.addEventListener('click', () => {
      if (b.getAttribute('aria-pressed') === 'true') { reader.stop(); return; } tell(''); if (this.aloud.muted()) { tell('Sound is off. Tap the loudspeaker at the top right, then try again.'); return; } const text = q => this.root.querySelector(q)?.textContent ?? '', facts = [...this.root.querySelectorAll('dl div')].map(d => `${d.children[0].textContent}: ${d.children[1].textContent}.`), notes = [...this.root.querySelectorAll('.fine')].filter(p => p !== word).map(p => p.textContent);
      show(true); reader.read([`${text('h2')}. ${text('.kind')}.`, text('.about'), ...facts, ...notes].filter(Boolean), { starts: this.aloud.starts, ends: () => { show(false); this.aloud.ends(); }, fails: () => tell('This device has no voice for reading aloud.') });
    }); return [b, word];
  }
  #fill(w, lines, ...rest) {
    reader.stop(); const loud = this.#loud(), go = this.offer ? el('button', { type: 'button', class: 'main', text: this.offer.text, onclick: this.offer.go }) : null, swap = this.swap ? [el('button', { type: 'button', class: 'pill', text: 'Swap', onclick: this.swap.go }), this.swap.back ? el('button', { type: 'button', class: 'pill', text: this.swap.back.text, onclick: this.swap.back.go }) : null] : [], close = cross(); close.addEventListener('click', () => this.close());
    this.root.replaceChildren(el('div', { class: 'bar' }, el('div', {}, el('h2', { text: w.name }), el('p', { class: 'kind', text: w.kind })), close), el('p', { class: 'about', text: w.about }), ...[go || swap.length || loud ? el('div', { class: 'ends' }, ...[go, ...swap, loud?.[0]].filter(Boolean)) : null, loud?.[1], el('dl', {}, ...lines.map(([k, v]) => el('div', {}, el('dt', { text: k }), typeof v === 'string' ? el('dd', { text: glue(v) }) : v))), ...rest].filter(x => x)); this.root.classList.toggle('peek', !!this.offer); this.root.hidden = false; this.root.scrollTop = 0; this.key = null; this.onchange?.(true);
  }
  /** The card of a stand-in: its own facts, and how big it is beside the world it replaces. */
  #guest(name, g) {
    const size = 2 * meanRadius(g.radii), was = 2 * meanRadius(radii(name)), hole = g.type === 'hole';
    this.#fill(g.info, [['In place of', start(the(WORLDS[name].name))], [hole ? 'Shadow' : 'Diameter', `${distance(size)}, ${widthWords(size / was, WORLDS[name].name)}`], ...g.info.facts],
      g.type === 'planet' ? el('p', { class: 'fine', text: 'Nobody has seen its face. How it looks here is a guess from its size, its temperature and its air.' }) : null, el('p', { class: 'fine', text: 'Only size is compared here. Orbits and sunlight stay as they were.' }));
  }
  /** name: a place in the solar system. guest: the stand-in that has taken it, if any. */
  open(name, guest = null) {
    this.name = name; this.guest = guest; this.craft = null; if (guest) { this.#guest(name, guest); return; }
    const w = WORLDS[name], r = radii(name), mean = Math.cbrt(r[0] * r[1] * r[2]), g = gm(name) ?? 0; this.live = {}; const lines = [], live = (k, label) => { const d = el('dd'); this.live[k] = d; lines.push([label, d]); };
    if (name !== 'sun') { live('sun', 'From the Sun'); if (PARENT[name]) live('parent', `From ${WORLDS[PARENT[name]].name}`); if (name !== 'earth' && name !== 'moon') live('earth', 'From Earth'); live('speed', PARENT[name] ? 'Orbital speed' : 'Speed'); live('phase', 'Sunlit, from Earth'); if (name === 'earth') delete this.live.phase, lines.pop(); if (name === 'moon') { live('moon', 'Phase'); live('wobble', 'Wobble'); } } else { live('earth', 'From Earth'); }
    const lumpy = r[2] / r[0] < .85, size = lumpy ? r.map(x => (2 * x).toFixed(x < 10 ? 1 : 0).replace('.0', '')).join(' × ') + ' km' : `${comma(2 * mean)} km` + (name === 'earth' ? '' : `, ${comma(2 * mean / 12742, 2 * mean > 12742 ? 1 : 2)} times Earth’s`);
    lines.push([lumpy ? 'Size' : 'Diameter', size]); if (g && name !== 'sun') lines.push(['Gravity', `${(g / mean ** 2 * 1000).toFixed(g / mean ** 2 * 1000 < .1 ? 3 : 2)} m/s²` + (name === 'earth' ? '' : `, ${comma(g / mean ** 2 * 1e5 / 9.82, 1)}% of Earth’s`)]);
    if (name !== 'sun') lines.push([PARENT[name] ? `Orbits ${WORLDS[PARENT[name]].name} in` : 'Year', lap(orbitPeriod(name))]); if (g && name !== 'earth') { const m = g / 398600.4355; lines.push(['Mass', m > 1000 ? `${comma(m)} Earths` : m >= .001 ? `${comma(m, m > 10 ? 1 : 4)} Earths` : `${comma(g / 4902.8001 * 100, 4)}% of the Moon’s`]); } lines.push(...w.facts);
    this.guess = el('p', { class: 'fine' }); this.#fill(w, lines, w.half ? el('p', { class: 'fine', text: 'Only the southern half has been mapped, by Voyager 2 in 1986. The north is drawn plain.' }) : '', this.guess);
  }
  /** The card of a spacecraft: where it is now, what it did, and the moments of its journey, to jump to. sure(b): how well its place is known. */
  board(b, stage, sure, go) {
    this.name = b.name; this.guest = null; this.craft = { b, stage, sure }; this.live = {}; const lines = [], live = (k, label) => { const d = el('dd'); this.live[k] = d; lines.push([label, d]); }; live('earth', 'From Earth'); live('sun', 'From the Sun'); live('speed', 'Speed'); lines.push(...b.info.facts); this.guess = el('p', { class: 'fine' });
    const steps = flightsOf(b.name, b.c.missions); this.#fill(b.info, lines, steps.length ? el('h3', { text: b.visitor ? 'Worth seeing' : 'Its journey' }) : null, steps.length ? el('ul', { class: 'journey' }, ...steps.map(e => { const w = describe(e.t, !e.loose); return el('li', {}, el('button', { type: 'button', onclick: () => go(e) }, el('time', { text: w.short }), el('span', { text: e.title }))); })) : null, this.guess);
  }
  #aboard(t) {
    const { b, stage, sure } = this.craft, key = Math.round(t * 17280); if (key === this.key || !b.here) return; this.key = key; const put = (k, words) => { const s = glue(words); if (this.live[k].textContent !== s) this.live[k].textContent = s; }, off = n => { const w = stage.bodies[n].at; return Math.hypot(b.at[0] - w[0], b.at[1] - w[1], b.at[2] - w[2]); }, e = off('earth'), s = off('sun'), w = stage.bodies[b.ruler], S = b.S, v = Math.hypot(S[3], S[4], S[5]);
    put('earth', `${distance(b.ruler === 'earth' ? stage.missions.height(b, w) : e)}${b.ruler === 'earth' ? ' above the ground' : ''}${e > 1e5 ? `. Light takes ${lightTime(e)}` : ''}`); put('sun', `${distance(s)}, ${(s / AU).toFixed(s < 20 * AU ? 2 : 1)} times Earth’s average`); put('speed', `${comma(v, v < 10 ? 2 : 1)} km/s${b.ruler === 'sun' ? '' : ` past ${the(w.info.name)}`}, or ${comma(Math.round(v * 3600 / 100) * 100)} km an hour`);
    const how = sure(b, t), text = [...(how === 'reckoned' ? [`Its path is worked out by JPL from everything that has been seen of it. ${b.c.tail ? 'Far ahead the real one can differ a little, because jets of gas push a comet about. ' : ''}Its shape is drawn from its size${b.c.tail ? ', and its tail follows a simple rule' : ''}.`] : how === 'beyond' ? [`JPL’s path ends in ${describe(b.flight.at.at(-1), false).year}. From there it coasts on under the Sun’s pull alone, so its place is an estimate.`] : how === 'planned' ? ['This part of its path is JPL’s plan. The real one can still change.'] : how === 'drawn' ? ['Its climb to space is drawn from the launch time, the pad and the path it was on afterwards.'] : how === 'measured' ? ['Its place comes from an orbit measured within two weeks of this date.'] : how === 'guess' ? ['Its height and tilt are right, but where it is along its path on this date is an estimate.'] : how === 'rebuilt' ? ['Its path is worked out from NASA’s own flight tables: where the ship was, and how fast, at each great moment. Between those it falls freely round Earth and the Moon.'] : []), ...(b.c.end ? [b.c.end] : [])].join(' '); if (this.guess.textContent !== text) this.guess.textContent = text;
  }
  close() { if (this.root.hidden) return; reader.stop(); this.root.hidden = true; this.name = this.craft = null; this.onchange?.(false); }
  update(t) {
    if (!this.name || this.guest) return; if (this.craft) { this.#aboard(t); return; } const n = this.name, L = this.live, key = Math.round(t * 1440); if (key === this.key) return; this.key = key; const put = (k, words) => { const s = glue(words); if (L[k] && L[k].textContent !== s) L[k].textContent = s; };
    if (n !== 'sun') { const d = gap(n, 'sun', t); put('sun', `${distance(d)}, ${(d / AU).toFixed(d < 2 * AU ? 3 : 2)} times Earth’s average. Sunlight takes ${lightTime(d)}`); } const e = n === 'earth' ? 0 : gap(n, 'earth', t); if (e) put('earth', `${distance(e)}. Light takes ${lightTime(e)}`);
    if (PARENT[n]) put('parent', distance(gap(n, PARENT[n], t))); if (n !== 'sun') put('speed', `${comma(speedOf(n, PARENT[n] ?? 'sun', t), 1)} km/s`);
    if (L.phase) { const p = position(n, t), s = position('sun', t), q = position('earth', t), a = [s[0] - p[0], s[1] - p[1], s[2] - p[2]], b = [q[0] - p[0], q[1] - p[1], q[2] - p[2]]; put('phase', `${Math.round((1 + (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / Math.hypot(...a) / Math.hypot(...b)) * 50)}% of the side we see`); }
    if (n === 'moon') {
      const m = position('moon', t), s = position('sun', t), q = position('earth', t), v = [q[0] - m[0], q[1] - m[1], q[2] - m[2]], M = orientation('moon', t), d = Math.hypot(...v), east = Math.atan2(M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[0] * v[0] + M[1] * v[1] + M[2] * v[2]) * 180 / Math.PI, north = Math.asin((M[6] * v[0] + M[7] * v[1] + M[8] * v[2]) / d) * 180 / Math.PI;
      const a = ((Math.atan2(-v[1], -v[0]) - Math.atan2(s[1] - q[1], s[0] - q[0])) * 180 / Math.PI + 720) % 360, age = a / 360 * 29.53, name = a < 6 || a > 354 ? 'New Moon' : a < 84 ? 'Waxing crescent' : a < 96 ? 'First quarter' : a < 174 ? 'Waxing gibbous' : a < 186 ? 'Full Moon' : a < 264 ? 'Waning gibbous' : a < 276 ? 'Last quarter' : 'Waning crescent';
      put('moon', `${name}, ${age < 1.5 ? 'about a day' : `about ${Math.round(age)} days`} after new Moon`); put('wobble', `Earth sees ${Math.abs(east).toFixed(1)}° round its ${east > 0 ? 'eastern' : 'western'} edge and ${Math.abs(north).toFixed(1)}° over its ${north > 0 ? 'north' : 'south'} pole`);
    }
    const text = isEstimate(n, t) ? `This date is outside the years JPL’s orbit file covers for ${WORLDS[n].name}, so its place along its orbit is an estimate.` : ''; if (this.guess.textContent !== text) this.guess.textContent = text;
  }
}

// ---------------------------------------------------------------- dialogs
/** Places to look up from that show how different the sky is around the world. */
const SUGGESTED = ['London', 'New York', 'Los Angeles', 'São Paulo', 'Cape Town', 'Nairobi', 'Cairo', 'Delhi', 'Tokyo', 'Singapore', 'Sydney', 'Auckland', 'Honolulu', 'Reykjavík', 'Mount Everest', 'South Pole'];
export function dialogs({ go, showEvent, clock, options, setOption, sound, graphics, feel, reach, finest, swaps, fleet, wild, stand, keep }) {
  const sheet = (id, title, build) => { const d = $(id), body = el('div'), x = cross(); x.addEventListener('click', () => d.close()); d.replaceChildren(el('div', { class: 'bar' }, el('h2', { id: `${id}-h`, text: title }), x), body); d.addEventListener('click', e => { if (e.target === d) { const r = d.getBoundingClientRect(); if (e.clientY < r.top || e.clientX < r.left || e.clientX > r.right || e.clientY > r.bottom) d.close(); } }); return { d, body, open() { build(body); if (!d.open) d.showModal(); } }; };

  const dates = sheet('dates', 'Go to a date', body => {
    const c = describe(clock.t), day = el('input', { type: 'number', inputmode: 'numeric', min: 1, max: 31, value: c.day, required: true }), month = el('select', {}, ...MONTHS.map((m, i) => el('option', { value: i + 1, text: m }))), year = el('input', { type: 'number', inputmode: 'numeric', min: FIRST_YEAR, max: LAST_YEAR - 1, value: c.year, required: true }), time = el('input', { type: 'time', value: c.time }), error = el('p', { class: 'error', role: 'alert' }); month.value = c.month;
    const form = el('form', { novalidate: true, onsubmit: e => { e.preventDefault(); const y = Math.round(+year.value), m = +month.value, d = Math.round(+day.value), [h, q] = (time.value || '12:00').split(':').map(Number); if (!(y >= FIRST_YEAR && y < LAST_YEAR)) { error.textContent = `Choose a year from ${FIRST_YEAR} to ${LAST_YEAR - 1}. That is the span NASA’s DE440 covers.`; return; } if (y === 1582 && m === 10 && d > 4 && d < 15) { error.textContent = '5 to 14 October 1582 never happened: the calendar skipped from the 4th to the 15th.'; return; } if (!(d >= 1 && d <= (y === 1582 && m === 10 ? 31 : daysInMonth(y, m)))) { error.textContent = `${MONTHS[m - 1]} ${y} has ${daysInMonth(y, m)} days.`; return; } let t = fromCivilJD(julianDate(y, m, d, h + q / 60)); t -= (zoneOffset(t) ?? 0) / 24; dates.d.close(); go(t); } },
      el('div', { class: 'fields' }, el('label', {}, 'Day', day), el('label', {}, 'Month', month), el('label', {}, 'Year', year), el('label', {}, 'Time', time)), error, el('div', { class: 'ends' }, el('button', { type: 'submit', class: 'main', text: 'Go to this date' }), el('button', { type: 'button', class: 'quiet', text: 'Now', onclick: () => { dates.d.close(); go(null); } }), el('button', { type: 'button', class: 'quiet', text: 'Find an event', onclick: () => { dates.d.close(); events.open(); } })), el('p', { class: 'fine', text: c.year >= 1972 && c.year <= 2100 ? 'In your local time.' : c.year < 1583 ? 'In Universal Time (UTC). Dates before 15 October 1582 use the Julian calendar, as history books do.' : 'In Universal Time (UTC).' }));
    body.replaceChildren(form);
  });

  // what the list of events shows: which kinds (none ticked: everything), and between which two days
  const asked = new Set(), SHELVES = [['In the sky', ['solar', 'lunar', 'meet', 'transit', 'rings', 'phase', 'season']], ['On Earth', ['storm', 'quake', 'volcano', 'meteor', 'notable']], ['In space', ['visitor', 'sunstorm', 'flight', 'worlds']]], LENGTHS = [[1, '1 month'], [3, '3 months'], [12, '1 year'], [60, '5 years'], [120, '10 years'], [600, '50 years'], [1200, '100 years']], MOST = 400;
  let since = null, until = null, monthsLong = 12, latest = 0;                    // days as [year, month, day]
  const later = ([y, m, d], n) => { const k = y * 12 + m - 1 + n, Y = Math.floor(k / 12), M = k - Y * 12 + 1; return [Y, M, Math.min(d, daysInMonth(Y, M))]; }, dayOf = q => fromCivilJD(julianDate(...q)), startOf = q => { const t = dayOf(q); return t - (zoneOffset(t) ?? 0) / 24; }, plus = (q, days) => { const w = calendar(civilJD(dayOf(q) + .5 + days)); return [w.year, w.month, w.day]; }, FAR = [firstTime(), lastTime()], FIRST = [FIRST_YEAR, 1, 1], LAST = [LAST_YEAR - 1, 12, 31], before = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2], within = q => before(q, FIRST) < 0 ? FIRST : before(q, LAST) > 0 ? LAST : q;
  const typed = q => `${String(q[0]).padStart(4, '0')}-${String(q[1]).padStart(2, '0')}-${String(q[2]).padStart(2, '0')}`, read = s => { const q = s.split('-').map(Number); return q.length === 3 && q.every(n => n > 0) ? q : null; };
  const events = sheet('events', 'Events', body => {
    const c = describe(clock.t); since = within([c.year, c.month, c.day]); until = within(later(since, monthsLong || 12)); if (!before(since, until)) since = within(later(until, -(monthsLong || 12)));
    const list = el('ul', { id: 'list' }), said = el('p', { class: 'found', role: 'status' }), arrow = (way, words) => { const b = el('button', { type: 'button', class: 'round step', 'aria-label': words, title: words, onclick: () => move(way) }); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${way < 0 ? 'M14.500 5.500L8 12l6.500 6.500' : 'M9.500 5.500L16 12l-6.500 6.500'}"/></svg>`; return b; };
    const field = (words, set) => { const box = el('input', { type: 'date', min: typed(FIRST), max: typed(LAST), 'aria-label': words, onclick: () => { try { box.showPicker(); } catch {} } }); box.addEventListener('change', () => { const q = read(box.value); if (q && !before(within(q), q)) set(q); fill(); }); return box; };
    const back = arrow(-1, 'Earlier'), on = arrow(1, 'Later'), a = field('From', q => { since = q; if (before(q, until) >= 0) until = within(later(q, monthsLong || 12)); else monthsLong = 0; }), b = field('To', q => { until = q; if (before(since, q) >= 0) since = within(later(q, -(monthsLong || 12))); else monthsLong = 0; });
    const long = el('select', { 'aria-label': 'How long', onchange: () => { monthsLong = +long.value; until = within(later(since, monthsLong)); fill(); } }, ...LENGTHS.map(([n, words]) => el('option', { value: n, text: words })), el('option', { value: 0, text: 'Own dates', hidden: true }));
    /** Move both days by as much as lies between them. */
    const move = way => {
      const n = monthsLong || 0, days = Math.max(1, Math.round(dayOf(until) - dayOf(since))), by = (q, way) => n ? later(q, way * n) : plus(q, way * days); let p = by(since, way), q = by(until, way);
      if (before(p, FIRST) < 0) { p = FIRST; q = by(p, 1); } if (before(q, LAST) > 0) { q = LAST; p = within(by(q, -1)); } since = p; until = q; fill();
    };
    const ticks = new Map(), tick = (k, words) => { const box = el('input', { type: 'checkbox', onchange: () => { if (k === 'all') asked.clear(); else if (box.checked) asked.add(k); else asked.delete(k); fill(); } }), n = el('small'); ticks.set(k, { box, n }); return el('label', {}, box, el('span', { text: words }), n); }, named = Object.fromEntries(KINDS);
    const drawer = el('div', { class: 'kinds', hidden: true, id: 'kinds' }, tick('all', 'Everything'), ...SHELVES.map(([title, kinds]) => el('fieldset', {}, el('legend', { text: title }), ...kinds.map(k => tick(k, named[k]))))), what = el('span'), open = (yes = drawer.hidden) => { drawer.hidden = !yes; which.setAttribute('aria-expanded', String(yes)); };
    const which = el('button', { type: 'button', class: 'drop', 'aria-expanded': 'false', 'aria-controls': 'kinds', onclick: () => open() }, what); which.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.500l6 6 6-6"/></svg>');
    list.addEventListener('pointerdown', () => { if (!drawer.hidden) open(false); }); body.onkeydown = e => { if (e.key === 'Escape' && !drawer.hidden) { e.preventDefault(); e.stopPropagation(); open(false); which.focus(); } };
    const fill = async () => {
      a.value = typed(since); b.value = typed(until); long.value = monthsLong; back.disabled = !before(since, FIRST); on.disabled = !before(until, LAST); what.textContent = !asked.size ? 'Everything' : [...asked].map(k => named[k]).join(', ');
      if (!list.children.length) list.replaceChildren(el('li', { class: 'fine', text: 'Looking…' })); try { await loadEvents(); } catch { said.textContent = ''; list.replaceChildren(el('li', { class: 'fine', text: 'The event list did not load. Check your connection and try again.' })); return; }
      // seasons and Moons are worked out from where the planets are, which comes century by century
      const t0 = startOf(since), t1 = startOf(until) + 1 - 1e-6, by = new Map(), mine = ++latest; let lost = ''; for (let t = t0 - 20; !lost; t = Math.min(t1 + 20, t + 30000)) { if (t > FAR[0] && t < FAR[1] && !ready(t)) { said.textContent = 'Looking…'; try { await loadCentury(t); } catch { lost = 'Seasons and Moons did not load. Check your connection and try again.'; } if (mine !== latest) return; } if (t >= t1 + 20) break; } for (const e of between(t0, t1)) if (e.group !== 'season') { const l = by.get(e.group); if (l) l.push(e); else by.set(e.group, [e]); } const turns = []; for (let t = t0; t < t1; t += 29000) turns.push(...between(t, Math.min(t1, t + 29000 - 1e-6), 'season')); by.set('season', turns); by.set('phase', between(t0, t1, 'phase')); let all = 0; for (const [k, l] of by) if (k !== 'phase') all += l.length;
      for (const [k, { box, n }] of ticks) { box.checked = k === 'all' ? !asked.size : asked.has(k); const m = k === 'all' ? all : by.get(k)?.length ?? 0; n.textContent = m.toLocaleString('en-AU'); n.parentElement.classList.toggle('none', !m); }
      const found = (asked.size ? [...asked] : [...by.keys()].filter(k => k !== 'phase')).flatMap(k => by.get(k) ?? []).sort((p, q) => p.t - q.t), years = (t1 - t0) / 365.25, short = years > 10.9 && asked.has('phase') ? 'Full and new Moons are listed for up to 10 years at a time.' : lost;
      said.textContent = [found.length > MOST ? `The first ${MOST} of ${found.length.toLocaleString('en-AU')} events. Choose fewer kinds or a shorter time to see the rest.` : found.length ? `${found.length} event${found.length === 1 ? '' : 's'}${asked.size ? '' : ', without full and new Moons'}` : 'Nothing between these days. The arrows take you to earlier or later ones.', short].filter(Boolean).join('. ').replace('..', '.');
      list.replaceChildren(...found.slice(0, MOST).map(e => { const w = describe(e.t, !e.loose); return el('li', {}, el('button', { type: 'button', onclick: () => { events.d.close(); showEvent(e); } }, el('time', { text: e.loose === 3 ? String(w.year) : e.loose === 2 ? `${MONTHS[w.month - 1].slice(0, 3)} ${w.year}` : w.short }), el('span', {}, el('b', { text: e.title }), el('small', { text: e.detail })))); })); list.scrollTop = 0;
    };
    body.replaceChildren(el('div', { class: 'sift' }, el('div', { class: 'one' }, el('div', { class: 'label', text: 'Show' }), which), el('div', { class: 'one' }, el('div', { class: 'label', text: 'For' }), long), drawer), el('div', { class: 'dates' }, back, a, el('span', { text: 'to' }), b, on), said, list); fill();
  });

  const pick = (key, values) => { const box = el('div', { class: 'pick', role: 'group' }); const draw = () => box.replaceChildren(...values.map(([v, label]) => el('button', { type: 'button', 'aria-pressed': String(options[key] === v), text: label, onclick: () => { setOption(key, v); draw(); } }))); draw(); return box; };
  const toggle = (label, small, on, set) => el('label', { class: 'row' }, el('span', {}, label, small ? el('small', { text: small }) : null), el('input', { type: 'checkbox', class: 'switch', role: 'switch', checked: on, onchange: e => set(e.target.checked) }));
  const flip = (key, label, small) => toggle(label, small, options[key], v => setOption(key, v));
  const offline = () => { const k = keep?.(); if (!k) return []; const row = toggle('Keep everything on this device', k.words, k.all, v => k.want(v)), small = row.querySelector('small'); small.setAttribute('role', 'status'); k.onchange = () => { small.textContent = k.words; }; return [row]; };
  const tune = () => { const name = el('small', { role: 'status' }), row = el('div', { class: 'row' }, el('span', {}, 'Now playing', name), el('button', { type: 'button', class: 'pill', text: 'Next piece', onclick: () => sound.skip() })), show = () => { name.textContent = sound.title; }; show(); sound.onchange = show; row.hidden = !sound.music; return row; };
  const finely = () => {
    const dial = el('input', { type: 'range', class: 'dial', min: 0, max: LEVELS.length - 1, step: 1, 'aria-label': 'Graphics' }), said = el('small', { role: 'status' }), at = () => LEVELS[dial.value], names = LEVELS.map((k, i) => el('button', { type: 'button', text: SAID[k][0], onclick: () => { dial.value = i; pick1(); } }));
    const show = () => {
      const k = at(), [name, does] = SAID[k]; dial.setAttribute('aria-valuetext', name); names.forEach((b, i) => b.setAttribute('aria-pressed', String(LEVELS[i] === k)));
      said.textContent = `${does}${k === 'auto' && graphics.choice === 'auto' ? ` Now: ${SAID[graphics.level][0]}.` : ''}${k === 'best' && finest() === false ? ' The very finest maps are too big for this version of the page, so the ground is as sharp as on High.' : ''}`;
    }, pick1 = () => { show(); if (at() !== graphics.choice) requestAnimationFrame(() => setTimeout(() => { graphics.choose(at()); show(); setTimeout(show, 2500); })); };          // first the words, then the work
    dial.value = LEVELS.indexOf(graphics.choice); dial.addEventListener('input', show); dial.addEventListener('change', pick1); show(); return el('div', { class: 'row tall finely' }, el('span', {}, 'Graphics', said), el('div', { class: 'stops' }, dial, el('div', {}, ...names)));
  };
  const film = () => {
    const said = el('small', { role: 'status' }), box = el('div', { class: 'pick', role: 'group', 'aria-label': 'Look' }), draw = () => { said.textContent = LOOKS[graphics.look][1]; box.replaceChildren(...Object.entries(LOOKS).map(([k, [name]]) => el('button', { type: 'button', 'aria-pressed': String(graphics.look === k), text: name, onclick: () => { graphics.see(k); draw(); box.querySelector('[aria-pressed="true"]').focus(); } }))); };
    draw(); return el('div', { class: 'row stack' }, el('span', {}, 'Look', said), box);
  };
  /** A slider for how strongly the picture answers to the hand, with what that means from here in plain distances. */
  const strength = (what, label, does) => {
    const small = el('small', { role: 'status' }), dial = el('input', { type: 'range', class: 'dial', min: 10, max: 200, step: 5, value: Math.round(feel[what] * 100), 'aria-label': `${label} sensitivity` }), much = el('b', { class: 'much' }), same = el('button', { type: 'button', class: 'pill', text: 'Reset', 'aria-label': `Reset ${label.toLowerCase()} sensitivity`, onclick: () => { dial.value = 100; put(); } });
    const show = () => { const v = Math.round(feel[what] * 100); much.textContent = `${v}%`; dial.setAttribute('aria-valuetext', `${v}%`); same.style.visibility = v === 100 ? 'hidden' : ''; small.textContent = glue(does(reach())); }, put = () => { feel.set(what, dial.value / 100); show(); };
    dial.addEventListener('input', put); show(); return el('div', { class: 'row tall strength' }, el('span', {}, label, small), same, much, dial);
  };
  const km = v => distance(v), touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
  const controls = () => [
    strength('zoom', 'Zoom', r => r.sky ? `One press of + magnifies ${(2 ** feel.zoom).toFixed(2)} times.` : touch ? `From here, one press of + takes you ${km(r.press)} closer.` : `From here, one click of the mouse wheel takes you ${km(r.click)} closer, and one press of + takes you ${km(r.press)}.`),
    strength('turn', 'Rotation', r => r.sky ? 'How far a drag turns your view.' : r.turn < 1 ? `From here, a drag of 100 pixels moves the ground by ${km(r.km)}.` : `From here, a drag of 100 pixels turns ${r.world} by about ${Math.round(r.turn)}°. The slider changes tilting as well.`),
    el('p', { class: 'fine', text: 'At 100% both feel as they do in Google Maps.' })];
  const drawing = sheet('graphics', 'Graphics', body => body.replaceChildren(finely(), film(), toggle('Show FPS', 'Pictures drawn per second, in the top left corner.', graphics.fps, v => graphics.count(v))));
  const settings = sheet('settings', 'Settings', body => {
    const piece = tune(), music = toggle('Music', 'Three quiet pieces by Kevin MacLeod.', sound.music, v => sound.setMusic(v)), effects = toggle('Sound effects', 'For eclipses, storms, quakes and buttons.', sound.effects, v => sound.setEffects(v)), mute = toggle('Mute everything', null, sound.muted, v => sound.setMuted(v)), named = sound.onchange;
    sound.onchange = () => { named(); music.querySelector('input').checked = sound.music; effects.querySelector('input').checked = sound.effects; mute.querySelector('input').checked = sound.muted; piece.hidden = !sound.music; }; const away = offline();
    body.replaceChildren(el('h3', { text: 'Sensitivity' }), ...controls(), el('h3', { text: 'Sound' }), mute, music, piece, effects, ...(away.length ? [el('h3', { text: 'Without internet' }), ...away] : []));
  });

  // the layers slide in from the side and stay while you look around, so that every change can be seen at once
  const side = $('layers'), stack = (label, small, box) => el('div', { class: 'row stack' }, el('span', {}, label, el('small', { text: small })), box);
  const layers = {
    onchange: null, get shown() { return !side.classList.contains('out'); },
    show(on = !this.shown) {
      if (on === this.shown) return; if (on) {
        const x = cross(); x.addEventListener('click', () => this.show(false)); const part = (title, ...rows) => [el('h3', { text: title }), ...rows];
        side.replaceChildren(el('div', { class: 'bar' }, el('h2', { id: 'layers-h', text: 'Layers' }), x), el('div', {},
          stack('Distances', 'Squeezed pulls the outer planets in, so that everything fits.', pick('squeezed', [[true, 'Squeezed'], [false, 'Real']])), stack('Sizes', 'Enlarged keeps far-off worlds visible. At real size most are specks.', pick('enlarged', [[true, 'Enlarged'], [false, 'Real']])),
          ...part('Names and lines', flip('labels', 'World names'), flip('places', 'Place names', 'They appear as you get close.'), flip('stars', 'Star names'), flip('orbits', 'Orbit trails')),
          ...part('Earth', stack('Clouds', 'Real shows satellite pictures, on dates that have them. Always fills the other dates with typical clouds.', pick('clouds', [[false, 'Off'], ['real', 'Real'], ['always', 'Always']])), flip('stay', 'Clouds close up', 'Otherwise they clear away on the way down.'), flip('lamps', 'City lights'), flip('auroras', 'Northern and southern lights'), flip('storms', 'Storm tracks', 'Hurricanes, typhoons and cyclones since 1842.'), flip('craft', 'Satellites', 'Space stations, telescopes and other famous ones, from Sputnik on.'), flip('swarms', 'Satellite swarms', 'About 12,500 more, such as Starlink.')),
          ...part('Space', flip('moons', 'Moons'), flip('probes', 'Spacecraft and launches'), flip('visitors', 'Comets and asteroids'), flip('sunstorms', 'Solar storms', 'Sunspots, flares, and the clouds they throw into space.'), flip('nature', 'Natural events', 'Quakes, eruptions, comet impacts and dust storms, on Earth and other worlds.'), flip('edge', 'Edge of the Sun’s bubble', 'Where the wind from the Sun ends.'), flip('oort', 'Oort cloud', 'Icy bodies far beyond the planets. Nobody has seen it yet.'), flip('fill', 'Light up night sides', 'A soft lamp for exploring. Real nights are black.'))));
        side.lastChild.scrollTop = 0;
      }
      side.classList.toggle('out', !on); side.inert = !on; this.onchange?.(on);
    },
  }; side.inert = true;

  /** For browsers that don't let a page copy: the link, ready to be copied by hand. */
  const link = sheet('link', 'Share this view', body => {
    const url = link.text ?? '', box = el('input', { type: 'text', readonly: true, value: url, 'aria-label': 'Link to this view', onclick: () => box.select() }), word = el('span', { text: 'Copy' }), copy = el('button', { type: 'button', class: 'main copy' }), said = el('p', { class: 'fine', role: 'status', text: 'It opens this date, place and angle.' });
    copy.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><g class="two"><rect x="8.500" y="8.500" width="11" height="11" rx="2.500"/><path d="M15.500 5.500a2 2 0 0 0-2-1h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 1 2"/></g><path class="tick" d="M5 12.500l4.700 4.700L19.500 7.300"/></svg>'; copy.append(word);
    copy.onclick = async () => {
      copy.classList.remove('done'); try { await navigator.clipboard.writeText(url); copy.offsetWidth; copy.classList.add('done'); word.textContent = 'Copied'; said.textContent = 'Copied. It opens this date, place and angle.'; } catch { box.focus(); box.select(); word.textContent = 'Copy'; said.textContent = 'This browser doesn’t let the page copy. The link is selected: press and hold it, or press Ctrl and C.'; }
    };
    const send = navigator.share && matchMedia('(pointer: coarse)').matches ? el('button', { type: 'button', class: 'quiet', text: 'Send with an app', onclick: () => navigator.share({ title: document.title, url }).catch(() => {}) }) : null;
    body.replaceChildren(...[el('div', { class: 'url' }, box, copy), said, send && el('div', { class: 'ends' }, send)].filter(Boolean)); requestAnimationFrame(() => copy.focus({ focusVisible: false }));
  });

  // which place to fill, and which shelf of stand-ins is open
  let place = 'sun', shelf = 'holes';
  const swap = sheet('swap', 'Swap worlds', body => {
    const at = Object.fromEntries(swaps.now()), choose = key => { swap.d.close(); swaps.put(place, key); }, options = names => names.map(n => el('option', { value: n, text: WORLDS[n].name + (at[n] ? ` (now ${guestOf(at[n]).name})` : '') }));
    const where = el('select', { onchange: () => { place = where.value; swap.open(place); } }, ...options(['sun', ...PLANETS]), el('optgroup', { label: 'Moons' }, ...options(Object.values(MOONS_OF).flat()))); where.value = place;
    const chips = el('div', { class: 'chips', role: 'group', 'aria-label': 'Kinds of stand-in' }), list = el('ul', { class: 'cast' }), was = meanRadius(radii(place)), mine = WORLDS[place].name;
    const fill = () => {
      chips.replaceChildren(...GROUPS.map(([k, label]) => el('button', { type: 'button', class: 'pill', 'aria-pressed': String(k === shelf), text: label, onclick: () => { shelf = k; fill(); } })));
      list.replaceChildren(...choices(shelf, place).map(g => el('li', {}, el('button', { type: 'button', 'aria-pressed': String(at[place] === g.key), onclick: () => choose(g.key) }, swaps.picture(g), el('span', {}, el('b', { text: g.name }), el('small', { text: `${g.info.kind}. ${glue(start(`${g.type === 'hole' ? 'its shadow is ' : ''}${widthWords(meanRadius(g.radii) / was, mine)}`))}.` }))))));
    };
    body.replaceChildren(el('div', { class: 'fields one' }, el('label', {}, 'In place of', where)), at[place] ? el('div', { class: 'ends' }, el('button', { type: 'button', class: 'main', text: `Put ${the(mine)} back`, onclick: () => choose(null) })) : '', chips, list, el('p', { class: 'fine', text: 'Everything comes in at its true size. Orbits and sunlight stay as they were.' })); fill();
  });
  const open = swap.open; swap.open = (at = place) => { place = at; open(); };

  const crew = sheet('fleet', 'Spacecraft', body => {
    const list = fleet.list(), row = q => el('li', {}, el('button', { type: 'button', onclick: () => { crew.d.close(); fleet.go(q.id); } }, el('i', { class: 'spark', style: `background:${q.hue}`, 'aria-hidden': 'true' }), el('span', {}, el('b', { text: q.name }), el('small', { text: glue(q.words) })))), some = (title, rows) => rows.length ? [el('h3', { text: title }), el('ul', { class: 'cast fleet' }, ...rows.map(row))] : [];
    body.replaceChildren(...(list ? [...some('Flying on this date', list.filter(q => q.now)), ...some('At other times', list.filter(q => !q.now))] : [el('p', { class: 'fine', text: 'The spacecraft have not loaded yet. Try again in a moment.' })]));
  });

  const stray = sheet('wild', 'Comets and asteroids', body => {
    const list = wild.list(), row = q => el('li', {}, el('button', { type: 'button', onclick: () => { stray.d.close(); wild.go(q.id); } }, el('i', { class: 'spark', style: `background:${q.hue}`, 'aria-hidden': 'true' }), el('span', {}, el('b', { text: q.name }), el('small', { text: glue(q.words) })))), some = (title, sort) => [el('h3', { text: title }), el('ul', { class: 'cast fleet' }, ...list.filter(q => sort.includes(q.sort)).map(row))];
    body.replaceChildren(...(list ? [...some('Comets', ['comet']), ...some('From other stars', ['star']), ...some('Asteroids, and one dwarf planet', ['asteroid', 'dwarf'])] : [el('p', { class: 'fine', text: 'The comets have not loaded yet. Try again in a moment.' })]));
  });

  const spots = sheet('stand', 'Where do you stand?', body => {
    const find = el('input', { type: 'search', placeholder: 'City or famous sight', 'aria-label': 'Find a place', autocomplete: 'off' }), list = el('ul', { class: 'cast spots' }), now = stand.now(), plain = s => s.normalize('NFD').replace(/[^A-Za-z ]/g, '').toLowerCase();
    const row = (p, words) => el('li', {}, el('button', { type: 'button', 'aria-pressed': String(now?.name === p.name && now?.lat === p.lat), onclick: () => { spots.d.close(); stand.go({ name: p.name, lat: p.lat, lon: p.lon }); } }, el('span', {}, el('b', { text: p.name }), el('small', { text: words ?? p.about }))));
    const fill = async () => {
      let all, home; try { [all, home] = await Promise.all([stand.list(), stand.town()]); } catch { list.replaceChildren(el('li', { class: 'fine', text: 'The list of places did not load. Check your connection and try again.' })); return; } const q = plain(find.value).trim();
      if (!q) { list.replaceChildren(row(home, 'The main city of your time zone'), ...SUGGESTED.map(n => all.find(p => p.name === n)).filter(p => p && p.name !== home.name).map(p => row(p))); return; }
      const hits = all.map(p => [plain(p.name), p]).filter(([n]) => n.startsWith(q) || n.includes(' ' + q)).sort((a, b) => b[0].startsWith(q) - a[0].startsWith(q) || a[1].rank - b[1].rank).slice(0, 40).map(([, p]) => row(p)); list.replaceChildren(...(hits.length ? hits : [el('li', { class: 'fine', text: 'No place of that name in the list. Try a bigger city close by.' })]));
    };
    find.addEventListener('input', fill); body.replaceChildren(el('div', { class: 'fields one' }, find), list, el('p', { class: 'fine', text: 'The sky is worked out for the place you choose. Your own location is never asked for or sent.' })); fill();
  });

  const about = sheet('about', 'About this simulation', body => { body.innerHTML = $('about-text').innerHTML; if (!keep) body.querySelector('.own').remove(); });
  return { dates, events, graphics: drawing, settings, layers, link, swap, about, fleet: crew, wild: stray, stand: spots };
}
