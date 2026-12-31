// Clocks and calendars.
//
// Everything in the simulation runs on one steady clock: t = days of TDB since J2000 (noon, 1 January 2000).
// People read civil time instead, which follows Earth's slightly uneven spin. The gap between the two is
// tabulated in data/clock.json: measured since 1973, from old eclipse records before that, predicted ahead.

export const J2000 = 2451545;            // Julian date of t = 0
export const FIRST_YEAR = 1550, LAST_YEAR = 2650;

let table = null;

export async function loadClock(url = 'data/clock.json') {
  table = await (await fetch(url)).json();
}
export function setClock(data) { table = data; }

const yearOf = t => 2000 + t / 365.25;

/** Seconds that steady time runs ahead of Earth-rotation time (UT1). */
export function deltaT(t) {
  const y = yearOf(t), { years, deltaT: d } = table;
  if (y <= years[0]) return d[0];
  const n = years.length;
  if (y >= years[n - 1]) return d[n - 1];
  let a = 0, b = n - 1;
  while (b - a > 1) { const m = (a + b) >> 1; if (years[m] <= y) a = m; else b = m; }
  const k = (y - years[a]) / (years[b] - years[a]);
  return d[a] + (d[b] - d[a]) * k;
}

/** Seconds that steady time runs ahead of the clock on the wall (UTC since 1972, UT1 otherwise). */
function clockOffset(t) {
  const jd = J2000 + t, { leaps } = table;
  if (jd < leaps[0][0] || yearOf(t) > 2028) return deltaT(t);
  let s = leaps[0][1];
  for (const [day, total] of leaps) if (jd - (total + 32.184) / 86400 >= day - 1e-9) s = total;
  return s + 32.184;
}

/** Steady time -> Julian date on the civil clock. */
export const civilJD = t => J2000 + t - clockOffset(t) / 86400;

/** Civil Julian date -> steady time. */
export function fromCivilJD(jd) {
  let t = jd - J2000;
  for (let i = 0; i < 3; i++) t = jd - J2000 + clockOffset(t) / 86400;
  return t;
}

/** The present moment. */
export const now = () => fromCivilJD(Date.now() / 86400000 + 2440587.5);

/** Julian date -> calendar. Julian calendar before 15 October 1582, as history books and NASA's catalogues use. */
export function calendar(jd) {
  const z = Math.floor(jd + .5), f = jd + .5 - z;
  let a = z;
  if (z >= 2299161) { const c = Math.floor((z - 1867216.25) / 36524.25); a = z + 1 + c - Math.floor(c / 4); }
  const b = a + 1524, c = Math.floor((b - 122.1) / 365.25), d = Math.floor(365.25 * c), e = Math.floor((b - d) / 30.6001);
  const day = b - d - Math.floor(30.6001 * e), month = e < 14 ? e - 1 : e - 13;
  return { year: month > 2 ? c - 4716 : c - 4715, month, day, hour: f * 24 };
}

export function julianDate(year, month, day, hour = 0) {
  const greg = year > 1582 || (year === 1582 && (month > 10 || (month === 10 && day >= 15)));
  if (month <= 2) { year--; month += 12; }
  const a = Math.floor(year / 100), b = greg ? 2 - a + Math.floor(a / 4) : 0;
  return Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + day + b - 1524.5 + hour / 24;
}

export const daysInMonth = (y, m) => Math.round(julianDate(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1, 1) - julianDate(y, m, 1));

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const two = n => String(n).padStart(2, '0');

/** Hours to add to UTC for this device's own clock. Only claimed for years with settled time zones. */
export function zoneOffset(t) {
  const y = yearOf(t);
  if (y < 1972 || y > 2100) return null;
  return -new Date((civilJD(t) - 2440587.5) * 86400000).getTimezoneOffset() / 60;
}

function zoneName(t) {
  try {
    const parts = new Intl.DateTimeFormat(undefined, { timeZoneName: 'short' }).formatToParts(new Date((civilJD(t) - 2440587.5) * 86400000));
    return parts.find(p => p.type === 'timeZoneName')?.value ?? '';
  } catch { return ''; }
}

/** Text for the clock: {date, time, zone, year, month, day, hour}. */
export function describe(t, local = true) {
  const off = local ? zoneOffset(t) : null;
  const c = calendar(civilJD(t) + (off ?? 0) / 24 + .5 / 86400);
  const s = Math.floor(c.hour * 3600), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return { ...c, date: `${c.day} ${MONTHS[c.month - 1]} ${c.year}`, short: `${c.day} ${MONTHS[c.month - 1].slice(0, 3)} ${c.year}`,
    time: `${two(h)}:${two(m)}`, seconds: two(s % 60), zone: off === null ? (yearOf(t) < 1972 ? 'UT' : 'UTC') : zoneName(t), offset: off };
}

export const inRange = t => { const y = calendar(civilJD(t)).year; return y >= FIRST_YEAR && y < LAST_YEAR; };
export const firstTime = () => fromCivilJD(julianDate(FIRST_YEAR, 1, 2));
export const lastTime = () => fromCivilJD(julianDate(LAST_YEAR, 1, 1));
