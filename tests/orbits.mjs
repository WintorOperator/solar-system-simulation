// Are the worlds where NASA says they are? Asks the page's own code, without a browser, and compares it with numbers from NASA (tests/nasa.json).
// All parts:  node tests/orbits.mjs        One of them:  node tests/orbits.mjs flybys        What there is:  node tests/orbits.mjs --list
import { known, modules, option, readJSON, say, tell, test } from './base.mjs';

const NASA = readJSON('tests/nasa.json');
const FIRST = -164350; // days since noon on 1 January 2000: the page covers 1550 to 2650
const LAST = 237400;

let code = null;
/** The page's own astronomy, with all eleven centuries in it. */
const astronomy = async () => {
  if (code) return code;
  const load = modules(option('code'));
  const [time, sky, flights, events] = await Promise.all(['time', 'ephemeris', 'flights', 'events'].map(load));
  const read = async file => readJSON(file);
  time.setClock(readJSON('data/clock.json'));
  await sky.loadBasics('data/', read);
  for (let year = 1550; year <= 2550; year += 100) await sky.loadCentury((year - 1999) * 365.25, read);
  return (code = { time, sky, flights, events });
};
const year = t => Math.floor(2000 + t / 365.25);
const called = n => ({ sun: 'the Sun', moon: 'the Moon', earth: 'Earth' })[n] ?? n[0].toUpperCase() + n.slice(1);
/** Keeps the worst case of each name. */
const worst = () => {
  const list = {};
  return { list, add: (n, off, t) => (off <= list[n]?.off ? null : (list[n] = { off, year: year(t) })) };
};

/** How far the page may be from NASA, in kilometres: the errors found in December 2026, rounded up. Moons count from their planet. */
const NEAR = { pluto: 6, mimas: 1100, iapetus: 3300 };
/** How far above the clouds or the ground craft passed, in kilometres, as NASA's own chronicle tells it: "Beyond Earth" by Asif Siddiqi (NASA SP-2018-4041). */
const FLYBYS = [
  ['mariner2', 'venus', '1962-12-14', 34854],
  ['pioneer10', 'jupiter', '1973-12-04', 130354],
  ['pioneer11', 'jupiter', '1974-12-03', 42500],
  ['voyager1', 'jupiter', '1979-03-05', 280000],
  ['voyager2', 'jupiter', '1979-07-09', 645000],
  ['pioneer11', 'saturn', '1979-09-01', 20900],
  ['voyager1', 'saturn', '1980-11-12', 126000],
  ['voyager2', 'saturn', '1981-08-26', 101000],
  ['voyager2', 'uranus', '1986-01-24', 81500],
  ['voyager2', 'neptune', '1989-08-25', 4800],
  ['cassini', 'jupiter', '2000-12-30', 9.7e6],
  ['rosetta', 'mars', '2007-02-25', 250],
  ['juno', 'jupiter', '2016-08-27', 4200],
];

export default await test(import.meta.url, {
  places: {
    what: 'Sun, planets and moons on 24 dates from 1550 to 2650, against NASA’s own software',
    async run() {
      const { sky } = await astronomy();
      const { list, add } = worst();
      const moon = n => !!sky.PARENT[n] && n !== 'moon';
      for (const { t, km } of NASA.dates)
        for (const [n, place] of Object.entries(km)) {
          if (moon(n) && sky.isEstimate(n, t)) continue; // so far from today that the page itself says "estimate"
          const here = moon(n) ? sky.moonOffset(n, t) : sky.position(n, t);
          add(n, Math.hypot(...place.map((v, i) => v - here[i])), t);
        }
      for (const [n, { off, year }] of Object.entries(list)) {
        const most = NEAR[n] ?? (moon(n) ? 400 : 2);
        say(`${called(n)} within ${most} km`, off <= most, `at most ${off.toFixed(1)} km off, in ${year}`);
      }
      say('nobody is missing', Object.keys(list).length === 31, `${Object.keys(list).length} worlds`);
    },
  },
  turning: {
    what: 'Where the poles point, how far each world has turned, and whether moons still show their planet the same face',
    async run() {
      const { sky } = await astronomy();
      const { list, add } = worst();
      for (const { t, turn } of NASA.dates)
        for (const [n, axes] of Object.entries(turn)) {
          if (sky.PARENT[n] && !['moon', 'triton'].includes(n)) continue; // these get a small correction, see below
          const here = sky.orientation(n, t);
          add(n, (2 * Math.asin(Math.hypot(...axes.map((v, i) => v - here[i])) / Math.sqrt(8)) * 180) / Math.PI, t);
        }
      for (const [n, { off, year }] of Object.entries(list)) say(`${called(n)} is turned the right way`, off < 0.001, `at most ${off.toFixed(5)}° off, in ${year}`);
      const faces = worst();
      for (const n of Object.keys(sky.PARENT))
        for (let k = 0; k < 1500; k++) {
          const t = FIRST + ((LAST - FIRST) * (k + 0.5)) / 1500;
          const M = sky.orientation(n, t);
          const v = sky.moonOffset(n, t);
          faces.add(n, (Math.acos(-(M[0] * v[0] + M[1] * v[1] + M[2] * v[2]) / Math.hypot(...v)) * 180) / Math.PI, t);
        }
      // The formula for Mimas drifts: NASA's own figures turn it up to 30° away from Saturn by 2648. The page stays closer than that.
      for (const n of ['mimas', null]) {
        const [name, { off, year }] = Object.entries(faces.list)
          .filter(([k]) => (k === 'mimas') === !!n)
          .sort((a, b) => b[1].off - a[1].off)[0];
        say(
          n ? 'Mimas shows Saturn roughly the same face' : 'every other moon shows its planet the same face in all eleven centuries',
          off < (n ? 30 : 12),
          `${called(name)} at most ${off.toFixed(1)}° round, in ${year}`,
        );
      }
    },
  },
  flybys: {
    what: 'How close spacecraft came to other worlds, against NASA’s own chronicle',
    async run() {
      const { flights, sky } = await astronomy();
      const fleet = flights.unpack(readJSON('data/flights.json'));
      const out = new Float64Array(6);
      for (const [id, world, day, known] of FLYBYS) {
        const { name, flight } = fleet.find(c => c.id === id);
        const noon = (Date.parse(day) - Date.UTC(2000, 0, 1, 12)) / 864e5;
        let near = Infinity;
        for (let t = noon - 1.2; t < noon + 1.8; t += 1.5e-4) {
          const spell = flight.spell(t);
          if (spell.body === world) near = Math.min(near, Math.hypot(...flight.state(t, out, spell).subarray(0, 3)));
        }
        const above = near - sky.radii(world)[0];
        const km = v => `${Math.round(v).toLocaleString('en-GB')} km`;
        // NASA rounds, and the worlds are not quite round
        say(`${name} at ${called(world)}`, Math.abs(above - known) < Math.max(400, 0.025 * known), `${km(above)} above it, NASA says ${km(known)}`);
      }
      let wrong = 0;
      for (const c of [...fleet, ...flights.unpack(readJSON('data/visitors.json'))])
        for (let k = 0; k < 2000; k++) {
          const t = c.flight.from + ((c.flight.at.at(-1) - c.flight.from) * k) / 2000;
          if (!c.flight.state(t, out).every(Number.isFinite)) wrong++;
        }
      say('every craft, comet and asteroid has a place at every moment', !wrong, `${wrong} impossible numbers`);
    },
  },
  eclipses: {
    what: 'Eclipses against NASA’s catalogues: how many, and to the second on 88 dates',
    async run() {
      const { time } = await astronomy();
      const rows = readJSON('data/events/sky.json');
      for (const [kind, all, seconds] of [
        ['solar', 2609, 7],
        ['lunar', 2650, 20],
      ]) {
        const ours = rows.filter(r => r[1] === kind);
        const { list, add } = worst();
        let other = 0;
        for (const [y, m, d, clock, type] of NASA[kind]) {
          const [h, min, s] = clock.split(':').map(Number);
          const t = time.julianDate(y, m, d, h + min / 60 + s / 3600) - time.J2000;
          const best = ours.reduce((a, r) => (Math.abs(r[0] - t) < Math.abs(a[0] - t) ? r : a));
          add(kind, Math.abs(best[0] - t) * 86400, t);
          if (best[2] !== type) other++;
        }
        say(
          `${kind} eclipses at the right moment`,
          list[kind].off < seconds,
          `${NASA[kind].length} compared, at most ${list[kind].off.toFixed(1)} s off, in ${list[kind].year}`,
        );
        say(`${kind} eclipses of the right kind`, !other, `${other} of another kind`);
        say(`none of the ${all} ${kind} eclipses has gone missing`, ours.length === all, `${ours.length}`);
      }
    },
  },
  lists: {
    what: 'Moon phases, seasons and dates: nothing missing, nothing twice',
    async run() {
      const { events, time } = await astronomy();
      const from = y => time.fromCivilJD(time.julianDate(y, 1, 1));
      let gap = [Infinity, 0];
      let phases = 0;
      let seasons = 0;
      for (let y = 1552; y < 2648; y += 4) {
        const list = events.between(from(y), from(y + 4), 'phase');
        phases += list.length;
        for (let i = 1; i < list.length; i++) gap = [Math.min(gap[0], list[i].t - list[i - 1].t), Math.max(gap[1], list[i].t - list[i - 1].t)];
        seasons += events.between(from(y), from(y + 4), 'season').length;
      }
      const days = from(2648) - from(1552);
      say(
        'a new or a full Moon every 14.77 days',
        Math.abs(phases - days / 14.765294) < 2 && gap[0] > 13.8 && gap[1] < 15.8,
        `${phases} in 1,096 years, ${gap[0].toFixed(1)} to ${gap[1].toFixed(1)} days apart`,
      );
      known(
        'four seasons a year',
        seasons === 4 * 1096,
        `${seasons} in 1,096 years; the December solstice of 1582 is missing, because the page counts all of that year in the old calendar`,
      );
      const c = time.calendar(time.julianDate(1582, 10, 4) + 1);
      say('4 October 1582 is followed by 15 October', c.year === 1582 && c.month === 10 && c.day === 15, `${c.day} ${time.MONTHS[c.month - 1]} ${c.year}`);
      const ahead = time.fromCivilJD(time.julianDate(2020, 1, 1)) - (time.julianDate(2020, 1, 1) - time.J2000);
      say('the clock knows the leap seconds', Math.abs(ahead * 86400 - 69.184) < 0.01, `${(ahead * 86400).toFixed(3)} s in 2020, officially 69.184`);
      tell('Dates before 15 October 1582 are in the Julian calendar, as in history books');
    },
  },
});
