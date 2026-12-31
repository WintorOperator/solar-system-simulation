// Where the spacecraft are. Their paths come from NASA JPL's Horizons service, shortened to a list of points in space and
// time (data/flights.json). Between two points a craft falls freely round the body that rules there, and a small, smooth
// correction for everything else that pulls or pushes brings it exactly to the next point.
//
// Units: km, km/s and days. Each stretch is measured from the middle of its own body: the Sun, a planet or our Moon.
import { gm } from '../../js/ephemeris.js';

/** Their names in links and in the event list. */
export const FLEET = new Set('iss hubble tiangong mariner2 pioneer10 pioneer11 voyager1 voyager2 galileo ulysses pathfinder cassini huygens spirit opportunity rosetta messenger newhorizons dawn juno curiosity hayabusa2 osirisrex parker bepicolombo solarorbiter perseverance lucy webb artemis1 juice psyche clipper artemis2 apollo8 apollo10 apollo11 apollo12 apollo13 apollo14 apollo15 apollo16 apollo17'.split(' '));

/** The same for comets and asteroids. */
export const VISITORS = new Set('halley encke halebopp hyakutake neowise tsuchinshan lemmon swifttuttle tempeltuttle churyumov oumuamua borisov atlas apophis wn5 yr4 bennu ryugu eros ceres vesta'.split(' '));

const SUN = 132712440041.279, DAY = 86400, STARS = 1e-14;
const bytes = s => Uint8Array.from(atob(s), ch => ch.charCodeAt(0));
/** The two series behind Kepler's equation in the form that serves every kind of orbit. */
function series(z) {
  if (z > .01) { const s = Math.sqrt(z); return [(1 - Math.cos(s)) / z, (s - Math.sin(s)) / (s * z)]; } if (z < -.01) { const s = Math.sqrt(-z); return [(1 - Math.cosh(s)) / z, (Math.sinh(s) - s) / (-z * s)]; }
  return [.5 - z / 24 + z * z / 720 - z ** 3 / 40320, 1 / 6 - z / 120 + z * z / 5040 - z ** 3 / 362880];
}
/** Free fall round one body: state S (x, y, z in km, then km/s) carried on by s seconds. */
export function fall(S, mu, s, out = new Float64Array(6)) {
  const r0 = Math.hypot(S[0], S[1], S[2]), q = Math.sqrt(mu), rv = (S[0] * S[3] + S[1] * S[4] + S[2] * S[5]) / q, a = 2 / r0 - (S[3] ** 2 + S[4] ** 2 + S[5] ** 2) / mu, sign = s < 0 ? -1 : 1; let x = q * s * Math.max(a, 0) || q * s / r0;
  if (a < -STARS) { const w = -2 * mu * a * s / (rv * q + sign * Math.sqrt(-mu / a) * (1 - r0 * a)); x = Math.abs(q * s / r0) < .3 * Math.sqrt(-1 / a) || w <= 0 ? q * s / r0 : sign * Math.sqrt(-1 / a) * Math.log(w); }
  let C = .5, B = 1 / 6; for (let i = 0; i < 60; i++) {
    [C, B] = series(a * x * x); const z = a * x * x, F = rv * x * x * C + (1 - a * r0) * x ** 3 * B + r0 * x - q * s, d = rv * x * (1 - z * B) + (1 - a * r0) * x * x * C + r0, e = rv * (1 - z * C) + (1 - a * r0) * x * (1 - z * B), step = 5 * F / (d + Math.sign(d) * Math.sqrt(Math.abs(16 * d * d - 20 * F * e))); x -= step; if (Math.abs(step) < 1e-9 * (1 + Math.abs(x))) break;
  }
  [C, B] = series(a * x * x); const f = 1 - x * x * C / r0, g = s - x ** 3 * B / q; for (let i = 0; i < 3; i++) out[i] = f * S[i] + g * S[i + 3];
  const r = Math.hypot(out[0], out[1], out[2]), u = q / (r * r0) * x * (a * x * x * B - 1), v = 1 - x * x * C / r; for (let i = 0; i < 3; i++) out[i + 3] = u * S[i] + v * S[i + 3]; return out;
}

/** One spacecraft's way through space. */
export class Flight {
  /** spells: [[body, number of points]…]; at: moments; S: six numbers for each moment. beyond: does it fly on after the last one? */
  constructor(spells, at, S, beyond) {
    let i = 0; this.spells = spells.map(([body, n]) => { const s = { body, mu: body === 'sun' ? SUN : gm(body), i, n, from: at[i], to: at[i + n - 1] }; i += n; return s; }); this.at = at; this.S = S; this.beyond = beyond; this.from = at[0]; this.to = beyond ? Infinity : at[at.length - 1]; this.kept = new Map(); this.last = 0;
  }
  flying(t) { return t >= this.from && t <= this.to; }
  /** The stretch a moment belongs to: which body rules it. */
  spell(t) { const { spells } = this; let k = this.last; if (!(t >= spells[k].from && t < spells[k].to)) { k = spells.findIndex(s => t < s.to); if (k < 0) k = spells.length - 1; this.last = k; } return spells[k]; }
  /** What is left over after free fall from point i to the next one. */
  #gap(s, i) {
    let g = this.kept.get(i); if (g) return g; const A = this.S.subarray(i * 6, i * 6 + 6), T = (this.at[i + 1] - this.at[i]) * DAY, e = fall(A, s.mu, T); g = new Float64Array(7); for (let k = 0; k < 6; k++) g[k] = this.S[i * 6 + 6 + k] - e[k]; g[6] = T; if (this.kept.size > 4000) this.kept.clear(); this.kept.set(i, g); return g;
  }
  /** Place and speed at a moment, from the middle of the body that rules there. */
  state(t, out = new Float64Array(6), s = this.spell(t)) {
    const { at } = this; let a = s.i, b = s.i + s.n - 1; if (t >= at[b]) return fall(this.S.subarray(b * 6, b * 6 + 6), s.mu, (t - at[b]) * DAY, out); while (b - a > 1) { const m = (a + b) >> 1; if (at[m] <= t) a = m; else b = m; }
    const g = this.#gap(s, a), T = g[6], tau = (t - at[a]) * DAY; fall(this.S.subarray(a * 6, a * 6 + 6), s.mu, tau, out); const u = tau / T, p = u * u * (3 - 2 * u), q = (u - 1) * u * u * T, p1 = 6 * u * (1 - u) / T, q1 = u * (3 * u - 2);
    for (let k = 0; k < 3; k++) { out[k] += p * g[k] + q * g[k + 3]; out[k + 3] += p1 * g[k] + q1 * g[k + 3]; } return out;
  }
}

/** Unpack the file of flights: [{id, flight, …words}]. */
export function unpack({ craft, times, states }) {
  const at = new Float64Array(bytes(times).buffer), S = new Float32Array(bytes(states).buffer); let i = 0;
  return craft.map(c => { const n = c.spells.reduce((k, s) => k + s[1], 0), a = at.slice(i, i + n), b = Float64Array.from(S.subarray(i * 6, (i + n) * 6)); i += n; return { ...c, flight: new Flight(c.spells, a, b, c.beyond) }; });
}
