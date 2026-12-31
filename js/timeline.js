// Time: the clock that drives everything, and the ruler you drag to move through it.
import { now, describe, calendar, civilJD, fromCivilJD, julianDate, zoneOffset, firstTime, lastTime, MONTHS } from './time.js';
import { between, loaded } from './events.js';
import { brake } from './brake.js';
import { inward } from './feel.js';

export const SPEEDS = [[1, 'Real time'], [60, '1 minute per second'], [600, '10 minutes per second'], [3600, '1 hour per second'], [21600, '6 hours per second'], [86400, '1 day per second'], [604800, '1 week per second'], [2629746, '1 month per second'], [31556952, '1 year per second'], [157784760, '5 years per second']];

export class Clock {
  constructor() { this.t = now(); this.follow = true; this.speed = 1; this.playing = true; this.held = false; this.first = firstTime(); this.last = lastTime(); }
  /** Days of simulated time per real second. */
  get rate() { return this.playing && !this.held ? Math.sign(this.speed) * SPEEDS[Math.abs(this.speed) - 1][0] / 86400 : 0; }
  /** Following the real clock, second by second. */
  get live() { return this.follow && this.speed === 1 && this.playing; }
  get words() { return (this.speed < 0 ? 'Backwards, ' + SPEEDS[-this.speed - 1][1].replace('Real', 'real') : SPEEDS[this.speed - 1][1]); }
  step(dt) { if (this.held) return; if (this.live) this.t = now(); else { this.follow = false; this.t += this.rate * dt; } if (this.t <= this.first || this.t >= this.last) { this.t = Math.min(this.last, Math.max(this.first, this.t)); if (this.playing && this.speed !== 1) { this.playing = false; this.onend?.(); } } }
  faster() { this.speed = Math.min(SPEEDS.length, this.speed === -1 ? 1 : this.speed + 1); this.playing = true; }
  slower() { this.speed = Math.max(-SPEEDS.length, this.speed === 1 ? -1 : this.speed - 1); this.playing = true; }
  goNow() { this.t = now(); this.follow = true; this.speed = 1; this.playing = true; }
  jump(t, speed = this.speed, playing = false) { this.follow = false; this.t = t; this.speed = speed; this.playing = playing; }
}

// steps the ruler can be marked in: [days between labels, small ticks per label, unit, count]
const STEPS = [[1 / 288, 5, 'min', 5], [1 / 96, 3, 'min', 15], [1 / 48, 3, 'min', 30], [1 / 24, 4, 'min', 60], [1 / 8, 3, 'min', 180], [1 / 4, 6, 'min', 360], [1 / 2, 4, 'min', 720], [1, 4, 'day', 1], [2, 2, 'day', 2], [5, 5, 'day', 5], [10, 2, 'day', 10], [30.44, 3, 'month', 1], [91.3, 3, 'month', 3], [182.6, 2, 'month', 6], [365.25, 4, 'year', 1], [730.5, 2, 'year', 2], [1826.2, 5, 'year', 5], [3652.4, 2, 'year', 10], [9131, 5, 'year', 25], [18262, 5, 'year', 50], [36524, 4, 'year', 100]];
const two = n => String(n).padStart(2, '0'), SPANS = [.02, 400000];                         // days across the ruler, closest and furthest

export class Ruler {
  constructor(canvas, clock, { onscrub, onpick, onspan }) {
    Object.assign(this, { canvas, clock, onscrub, onpick, onspan }); this.g = canvas.getContext('2d'); this.base = 2; this.span = 2; this.pointers = new Map(); this.speed = 0; this.aim = null; this.marks = []; this.key = '';
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); this.pointers.set(e.pointerId, e.clientX); this.speed = 0; this.aim = null; this.travel = 0; this.trail = []; this.clock.held = true; });
    canvas.addEventListener('pointermove', e => {
      if (!this.pointers.has(e.pointerId)) return; const was = this.pointers.get(e.pointerId), dx = e.clientX - was;
      if (this.pointers.size === 2) { const [a, b] = [...this.pointers.values()], before = Math.abs(a - b); this.pointers.set(e.pointerId, e.clientX); const [c, d] = [...this.pointers.values()], after = Math.abs(c - d); if (before > 12 && after > 12) this.zoom(before / after); this.travel += 20; return; }
      this.pointers.set(e.pointerId, e.clientX); this.travel += Math.abs(dx); if (this.travel < 4) return; const move = -dx / this.width * this.span, { trail } = this; trail.push([e.timeStamp, (trail.at(-1)?.[1] ?? 0) + move]); while (e.timeStamp - trail[0][0] > 100) trail.shift(); this.shift(move);
    });
    const up = e => { if (!this.pointers.delete(e.pointerId)) return; if (this.pointers.size) return; this.clock.held = false; if (this.travel < 6) { this.speed = 0; this.#tap(e); } else { const { trail } = this, a = trail[0], b = trail.at(-1), n = trail.length; this.speed = n > 1 && e.timeStamp - b[0] < Math.max(50, 2.5 * (b[0] - a[0]) / (n - 1)) ? (b[1] - a[1]) / Math.max(.012, (b[0] - a[0]) / 1000) : 0; } };                    // days a second over the last moments, or none if the hand had come to rest
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', e => { e.preventDefault(); if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) this.shift(e.deltaX / this.width * this.span); else this.zoom(Math.exp(-inward(e) * .0016)); }, { passive: false });
    canvas.addEventListener('keydown', e => { const k = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[e.key]; if (!k) return; e.preventDefault(); this.speed = 0; this.glide((this.aim ?? this.clock.t) + k * this.tick * (e.repeat ? .35 : 1)); });
  }

  zoom(k) { this.base = Math.min(SPANS[1], Math.max(SPANS[0], this.base * k)); this.span = this.base; this.key = ''; this.onspan?.(); }
  /** The zoom as a share from 0, all the centuries, to 1, minutes. */
  get level() { return Math.log(SPANS[1] / this.base) / Math.log(SPANS[1] / SPANS[0]); }
  set level(k) { this.base = SPANS[1] * (SPANS[0] / SPANS[1]) ** Math.min(1, Math.max(0, k)); this.onspan?.(); }
  /** How much time the ruler shows, in words. */
  get words() { const d = this.base, say = (n, unit) => { n = n < 10 ? Math.max(1, Math.round(n)) : Math.round(n / 5) * 5; return `${n} ${unit}${n === 1 ? '' : 's'}`; }; return d < .06 ? say(d * 1440, 'minute') : d < 1.5 ? say(d * 24, 'hour') : d < 14 ? say(d, 'day') : d < 60 ? say(d / 7, 'week') : d < 700 ? say(d / 30.44, 'month') : say(d / 365.25, 'year'); }
  /** After a change of speed: zoom out if time would now rush by too fast to read. It never zooms back in by itself, so pausing changes nothing. */
  fit() { const rate = Math.abs(this.clock.rate) || Math.abs(SPEEDS[Math.abs(this.clock.speed) - 1][0] / 86400); if (rate * this.width / this.base > 260) { this.base = Math.min(SPANS[1], rate * this.width / 60); this.onspan?.(); } }
  shift(days) { this.clock.follow = false; this.clock.t = Math.min(this.clock.last, Math.max(this.clock.first, this.clock.t + days)); this.onscrub?.(); }

  #tap(e) {
    const x = e.clientX - this.canvas.getBoundingClientRect().left; let best = null, near = 22; for (const m of this.marks) { const d = Math.min(Math.abs(m.x - x), m.box && x > m.box[0] && x < m.box[1] ? 0 : 1e9); if (d < near) { near = d; best = m; } }
    if (best) this.onpick(best.event); else this.glide(this.clock.t + (x / this.width - .5) * this.span);
  }

  /** Move smoothly to another time. */
  glide(t) { this.aim = Math.min(this.clock.last, Math.max(this.clock.first, t)); this.put = this.clock.t; this.onscrub?.(); }
  /** Is time being moved by hand, or still gliding on? */
  get busy() { return this.pointers.size > 0 || this.speed !== 0 || this.aim !== null || this.span !== this.base; }

  update(dt) {
    if (this.speed && !this.pointers.size) { const day = this.width / this.span, way = Math.sign(this.speed), { v, went } = brake(Math.abs(this.speed) * day, dt, 1.9); this.shift(way * went / day); this.speed = way * v / day; }                    // let go, it glides on at the speed it had and comes to rest softly
    if (this.aim !== null) { const { clock } = this, left = this.aim - clock.t, near = Math.abs(left) * this.width / this.span < .4; if (Math.abs(clock.t - this.put) > Math.abs(clock.rate) * .6 + 1e-9) this.aim = null; else { this.shift(near ? left : left * (1 - Math.exp(-dt * 10))); this.put = clock.t; if (near) this.aim = null; } }                    // unless something else has set the time meanwhile
    const left = Math.log(this.base / this.span); this.span = Math.abs(left) < .002 ? this.base : this.span * Math.exp(left * Math.min(1, dt * 9));
  }

  resize() { const r = this.canvas.getBoundingClientRect(), k = Math.min(2.5, devicePixelRatio || 1), w = Math.round(r.width * k), h = Math.round(r.height * k); this.width = r.width; this.height = r.height; this.k = k; if (w !== this.canvas.width || h !== this.canvas.height) { this.canvas.width = w; this.canvas.height = h; this.draw(true); } }

  /** Moments to mark between two times: {t, text, strong}. */
  #ticks(t0, t1, [, small, unit, n]) {
    const out = [], off = (zoneOffset((t0 + t1) / 2) ?? 0) / 24, local = t => civilJD(t) + off, back = jd => fromCivilJD(jd - off), a = local(t0), b = local(t1);
    if (unit === 'min') { const m = n / 1440, first = Math.floor((a - .5) / m) * m + .5; for (let j = first; j <= b + m; j += m) { const c = calendar(j + 1e-6), mins = Math.round(c.hour * 60), midnight = mins % 1440 === 0; out.push({ t: back(j), text: midnight ? `${c.day} ${MONTHS[c.month - 1].slice(0, 3)}` : `${two(Math.floor(mins / 60))}:${two(mins % 60)}`, strong: midnight, w: m / small }); } }
    else if (unit === 'day') { for (let j = Math.floor(a - .5) + .5; j <= b + 1; j++) { const c = calendar(j + 1e-6); const on = n === 1 || (c.day === 1 || ((c.day - 1) % n === 0 && c.day + n / 2 < 31)); out.push(on ? { t: back(j), text: c.day === 1 && c.month === 1 ? String(c.year) : `${c.day} ${MONTHS[c.month - 1].slice(0, 3)}`, strong: c.day === 1, w: n === 1 ? .25 : 0 } : { t: back(j) }); } }
    else { const c = calendar(a); let y = c.year, m = unit === 'year' ? 1 : c.month; const all = unit === 'year' ? null : n; if (unit === 'year') { y = Math.floor(y / n) * n; const s = Math.max(1, n / small); for (; ; y += s >= 1 && n > 1 ? s : 1) { const j = julianDate(y, 1, 1); if (j > b + n * 366) break; const on = Math.abs(y / n - Math.round(y / n)) < 1e-6; out.push(on ? { t: back(j), text: String(Math.round(y)), strong: n < 100 && Math.round(y) % (n < 10 ? 10 : 100) === 0, w: n === 1 ? 365.25 / 4 : 0 } : { t: back(j) }); } } else { m = 1; for (;;) { const j = julianDate(y, m, 1); if (j > b + 40) break; const on = (m - 1) % all === 0; out.push(on ? { t: back(j), text: m === 1 ? String(y) : MONTHS[m - 1].slice(0, 3), strong: m === 1 } : { t: back(j) }); if (++m > 12) { m = 1; y++; } } } }
    return out;
  }

  draw(force) {
    const { clock, g, width: W, height: H, k, span } = this; if (!W) return; const key = `${Math.round(clock.t / span * W * 4)}|${span.toPrecision(4)}|${loaded()}|${Math.round(performance.now() / 2000)}`; if (key === this.key && !force) return; this.key = key;
    const per = W / span, step = STEPS.find(s => s[0] * per >= 74) ?? STEPS.at(-1); this.tick = step[0]; const t0 = clock.t - span / 2, t1 = clock.t + span / 2, x = t => (t - clock.t) * per + W / 2, base = 20;
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineWidth = 1;
    const from = Math.max(0, x(clock.first)), to = Math.min(W, x(clock.last)); g.strokeStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.moveTo(from, base + .5); g.lineTo(to, base + .5); g.stroke();
    g.font = '500 13px "Hanken Grotesk", sans-serif'; let edge = -1e9;
    for (const q of this.#ticks(t0 - step[0], t1 + step[0], step)) {
      if (q.t < clock.first - 1 || q.t > clock.last + 1) continue; const X = x(q.t), tall = q.text ? 9 : 5; g.strokeStyle = q.text ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.26)'; g.beginPath(); g.moveTo(X, base); g.lineTo(X, base + tall); if (q.w) for (let s = q.w, i = 1; s < step[0] - 1e-9 && i < 8; s += q.w, i++) { g.moveTo(x(q.t + s), base); g.lineTo(x(q.t + s), base + 4.500); } g.stroke();
      if (q.text && X > edge) { g.fillStyle = q.strong ? '#f3f0ea' : '#aeaaa1'; g.fillText(q.text, X, base + 24); edge = X + g.measureText(q.text).width / 2 + 26; }
    }
    this.#events(g, t0, t1, x, W); const n = now(), X = x(n); if (X > 0 && X < W && Math.abs(X - W / 2) > 5) { g.fillStyle = '#ff7d61'; g.beginPath(); g.arc(X, base, 3, 0, 7); g.fill(); }
    g.fillStyle = '#ff7d61'; g.fillRect(W / 2 - 1, 6, 2, 27); g.beginPath(); g.moveTo(W / 2 - 6, 2); g.lineTo(W / 2 + 6, 2); g.lineTo(W / 2, 9); g.fill();
  }

  #events(g, t0, t1, x, W) {
    this.marks = []; if (!loaded()) return; const span = t1 - t0, least = span < 120 ? .5 : span < 1500 ? 2 : span < 4000 ? 3 : span < 16000 ? 4 : 5; if (span > 60000) return;
    const list = between(t0, t1, 'all', span < 90).filter(e => (e.weight ?? 1) >= least).sort((a, b) => b.weight - a.weight), used = [[W / 2 - 14, W / 2 + 14]]; g.font = '500 13px "Hanken Grotesk", sans-serif';
    for (const e of list.slice(0, 60)) {
      const X = x(e.t), m = { x: X, event: e }; this.marks.push(m); g.fillStyle = e.group === 'season' || e.group === 'phase' ? '#8d8a83' : '#f3f0ea'; g.beginPath(); g.moveTo(X, 13.500); g.lineTo(X + 3.500, 17); g.lineTo(X, 20.500); g.lineTo(X - 3.500, 17); g.fill();
      const w = g.measureText(e.title).width / 2 + 9; if (this.marks.length < 14 && X - w > 2 && X + w < W - 2 && !used.some(u => X - w < u[1] && X + w > u[0])) { used.push([X - w, X + w]); m.box = [X - w, X + w]; g.fillStyle = '#c9c5bc'; g.fillText(e.title, X, 9.500); }
    }
  }
}

/** Words for the date and time shown on the dock. */
export function clockWords(t) { const d = describe(t), old = d.year < 1972; return { day: d.date, hour: `${d.time}${d.zone ? ' ' + (old ? 'Universal Time' : d.zone) : ''}`, seconds: d.seconds, d }; }
