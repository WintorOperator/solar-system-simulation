// Fresh data. Every three hours a job in the project's repository (build/live and .github/workflows/live.yml) collects the newest cloud pictures and
// records, and leaves them on the branch "live". This part fetches them and hands them to the parts of the page that keep those records. The newest
// earthquakes and the magnetic index are also read straight from their makers. Without internet, what was fetched last stays in use.
import { describe } from './time.js';
import { addQuakes, addSunStorms, addPasses } from './events.js';
import { tOf } from './storms.js';

const HERE = 'https://raw.githubusercontent.com/WintorOperator/solar-system-simulation/live/', QUAKES = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson', KP = 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json', EVERY = 10 * 60e3;
const day = ms => (ms - Date.UTC(2000, 0, 1, 12)) / 864e5, letter = kp => String.fromCharCode(48 + Math.round(3 * kp)), read = async (url, how = 'default') => { const r = await fetch(url, { cache: how }); if (!r.ok) throw new Error(`${url} (${r.status})`); return r.json(); };
const MOOD = ['very quiet', 'very quiet', 'quiet', 'quiet', 'restless', 'a small magnetic storm', 'a magnetic storm', 'a strong magnetic storm', 'a severe magnetic storm', 'an extreme magnetic storm'];

export class Live {
  /** onnews: called when something new has arrived. */
  constructor(stage, onnews) { this.stage = stage; this.onnews = onnews; this.names = {}; this.data = {}; this.quakes = []; this.kp = null; this.timer = 0; }

  start() { this.#look(); addEventListener('online', () => this.#look()); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - this.last > EVERY) this.#look(); }); }
  async #look() {
    clearTimeout(this.timer); this.timer = setTimeout(() => { if (!document.hidden) this.#look(); }, EVERY); this.last = Date.now();
    const get = (what, work) => work().catch(e => console.warn(`Live data, ${what}:`, e.message)); let news = false;
    await get('list', async () => {
      const list = await read(HERE + 'index.json', 'no-cache'); this.made = list.made; if (list.clouds && this.stage.weather) this.stage.weather.renew(list.clouds, HERE);
      await Promise.all(['sun', 'earth', 'satellites'].map(k => list.files[k] && list.files[k] !== this.names[k] ? get(k, async () => { this.data[k] = await read(HERE + list.files[k]); this.names[k] = list.files[k]; news = true; }) : null)); this.names.swarms = list.files.swarms;
    });
    await Promise.all([get('quakes', async () => { const d = await read(QUAKES); this.quakes = d.features.filter(f => f.properties.type === 'earthquake' && f.properties.mag >= 4.95).map(({ properties: p, geometry: { coordinates: c } }) => [day(p.time), 'quake', 0, c[1], c[0], Math.round(p.mag * 10) / 10, Math.round(c[2]), null, p.place ? p.place[0].toUpperCase() + p.place.slice(1) : '', 0]); news = true; }),
      get('magnetic index', async () => { this.kp = (await read(KP)).map(x => [day(Date.parse(x.time_tag + 'Z')), +x.kp, x.observed]); news = true; })]);
    if (news) { this.#share(); this.onnews?.(); }
  }

  /** Hand everything to the parts of the page it belongs to. */
  #share() {
    const { aurora, sunlife, storms, craft, nature } = this.stage, { sun, earth, satellites } = this.data;
    if (sun || this.kp) { const { kp, soon } = this.#magnetic(sun); aurora?.renew({ kp, soon }); if (sun && sunlife) { sunlife.renew({ ...sun, kp, soon }); addSunStorms(sunlife.news(day(Date.now()))); } }
    if (earth?.passes) addPasses(earth.passes, new Set(['99942', '153814', '2024 YR4', '101955'])); if (earth?.storms) storms?.renew(earth.storms); if (satellites) craft?.renew(satellites.sets);
    if (nature) { const from = earth?.quakes?.from ?? 9852.5, old = earth?.quakes?.rows ?? []; addQuakes([...old, ...this.quakes.filter(q => q[0] >= from && !old.some(o => Math.abs(o[0] - q[0]) < 1e-3 && Math.abs(o[3] - q[3]) < 1.5))]); }
  }
  /** The measured index from Potsdam, then what NOAA has measured since, then NOAA's prediction. */
  #magnetic(sun) {
    const kp = { ...(sun?.kp ?? { from: 9830.5, kp: '' }) }, rows = this.kp; if (!rows) return { kp, soon: sun?.soon }; let s = kp.kp; for (const [u, v, how] of rows) { const i = Math.round((u - kp.from) * 8); if (how === 'observed' && i >= s.length) s += '~'.repeat(i - s.length) + letter(v); } kp.kp = s;
    const later = rows.filter(r => r[2] !== 'observed'); return { kp, soon: later.length ? { from: later[0][0], kp: later.map(r => letter(r[1])).join('') } : sun?.soon };
  }

  // ---- words for the Earth's card
  clouds(t) {
    const { weather, options } = this.stage, mode = options.clouds, s = weather?.source(t), at = u => { const d = describe(tOf(u)), now = describe(t); return d.date === now.date ? d.time : `${d.time} on ${d.day} ${d.short.split(' ')[1]}`; };
    return !mode ? 'Switched off under Layers' : !weather ? 'This browser can’t play the cloud film' : s?.how === 'seen' ? `As satellites saw them at ${at(s.u)}` : s ? `Carried on from the satellite picture of ${at(s.u)}` : mode === 'always' ? 'Typical for the season. There are no satellite pictures for this date' : 'No satellite pictures for this date';
  }
  lights(t) { const a = this.stage.aurora; if (!a) return '…'; const kp = a.at(t), what = `${MOOD[Math.min(9, Math.round(kp))]} (Kp ${kp.toFixed(1)} of 9)`, said = what[0].toUpperCase() + what.slice(1); return a.known === true ? said : a.known === 'soon' ? `${said}, NOAA’s forecast` : 'Not measured on this date, so drawn as on a typical night'; }
  /** The newest list of the satellite networks, or null if there is none to be had. */
  async swarms() { return this.names.swarms ? read(HERE + this.names.swarms).catch(() => null) : null; }
  /** For the switch under Layers. */
  get newest() { const f = this.stage.weather?.live; if (!f) return ''; const h = (Date.now() / 864e5 - 10957.5 - (f.from + (f.seen - 1) / f.per)) * 24; return h < 36 ? ` The newest is ${h < 1.5 ? 'about an hour' : `${Math.round(h)} hours`} old.` : ''; }
}
