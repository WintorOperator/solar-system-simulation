// The camera. It always circles one world and looks at a spot on it from some distance away, handling like Google Earth:
// the ground you take hold of stays under the pointer, zooming goes towards the pointer, and nothing leans or turns
// unless you ask. Zooming in on another world makes it the one the camera circles; zooming far out gives the Sun back.
// Between worlds it glides by pulling back, sweeping across and closing in (van Wijk & Nuij 2003, "Smooth and efficient
// zooming and panning"). A second mode looks out from Earth through a telescope.
import { AU, PARENT } from './ephemeris.js';

const RAD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(a[0], a[1], a[2]);
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], unit = a => mul(a, 1 / (len(a) || 1));
const FLAT = [1, 0, 0, 0, 1, 0, 0, 0, 1];
/** The three directions a camera at rest measures from (rows: towards 0° of longitude, 90° and north). For the Sun and for spacecraft that is the flat plane of the planets, for a satellite its own way ahead and straight up, for any other world its own pole, standing still among the stars. */
const still = b => { if (b.name === 'sun' || b.type === 'craft') return b.level ?? FLAT; const M = b.M, z = [M[6], M[7], M[8]], x = unit([1 - z[0] * z[0], -z[0] * z[1], -z[0] * z[2]]); return [...x, ...cross(z, x), ...z]; };
const frameOf = (b, frame) => frame === 'ground' ? b.M : still(b);
/** Heading of a direction h (roughly upwards on the screen) for a camera above place n of frame F. */
const headingOf = (F, n, h) => { const v = into(F, n), w = into(F, h), l = Math.hypot(v[0], v[1]) || 1, e = [-v[1] / l, v[0] / l, 0]; return Math.atan2(dot(w, e), dot(w, cross(v, e))); };
const out = (M, v) => [M[0] * v[0] + M[3] * v[1] + M[6] * v[2], M[1] * v[0] + M[4] * v[1] + M[7] * v[2], M[2] * v[0] + M[5] * v[1] + M[8] * v[2]], into = (M, v) => [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[6] * v[0] + M[7] * v[1] + M[8] * v[2]];

/** Turn direction a towards b by share k of the angle between them. */
function swing(a, b, k) {
  const c = clamp(dot(a, b), -1, 1), w = Math.acos(c); if (w < 1e-9) return b.slice();
  if (Math.PI - w < 1e-3) { const side = unit(cross(a, Math.abs(a[2]) < .9 ? [0, 0, 1] : [1, 0, 0])); return add(mul(a, Math.cos(w * k)), cross(side, a), Math.sin(w * k)); }
  const s = Math.sin(w); return add(mul(a, Math.sin((1 - k) * w) / s), b, Math.sin(k * w) / s);
}

/** Smooth zoom-and-pan between two views: widths w0, w1 and sideways distance D. Returns {length, at(s) -> [share left to go, width]}. */
function glide(w0, w1, D, rho = 1.25) {
  const r2 = rho * rho;
  if (D < Math.min(w0, w1) * 1e-3) { const S = Math.abs(Math.log(w1 / w0)) / rho, sign = Math.sign(w1 - w0); return { length: S, at: s => [S ? 1 - s / S : 0, w0 * Math.exp(sign * rho * s)] }; }
  const b0 = (w1 * w1 - w0 * w0 + r2 * r2 * D * D) / (2 * w0 * r2 * D), b1 = (w1 * w1 - w0 * w0 - r2 * r2 * D * D) / (2 * w1 * r2 * D), r = b => -Math.asinh(b), r0 = r(b0), r1 = r(b1), S = (r1 - r0) / rho;
  // measured from the far end, so the last approach keeps its precision
  return { length: S, at: s => { const q = r1 - rho * (S - s), w = w1 * Math.cosh(r1) / Math.cosh(q), left = w1 / r2 * Math.cosh(r1) * (Math.tanh(r1) - Math.tanh(q)); return [clamp(left / D, 0, 1), w]; } };
}

export class View {
  constructor(stage) {
    this.stage = stage; this.focus = 'sun'; this.frame = 'space'; this.lon = -60 * RAD; this.lat = 38 * RAD; this.range = 14 * AU; this.heading = 0; this.tilt = 0; this.spin = null; this.past = []; this.held = null; this.goal = null; this.swing = null; this.flight = null; this.sky = null; this.wide = 1;
    this.width = 400; this.height = 800; this.inset = [0, 0, 0, 0]; this.shift = [0, 0]; this.C = [0, 0, 1]; this.moved = 0; this.drift = 0; this.side = 1;
  }

  resize(width, height, inset) { this.width = width; this.height = height; this.inset = inset; this.moved = 1; }
  /** Focal length in CSS pixels. */
  get f() { const h = this.height, w = this.width; return h / 2 / Math.tan((w < h ? 23.5 : 20) * RAD); }
  /** Free space for the picture between the bars: [width, height]. */
  get room() { const [t, r, b, l] = this.inset; return [Math.max(this.width - l - r, .55 * this.width), this.height - t - b]; }
  /** Half the free space, seen from the camera: how wide this screen's view is. */
  get half() { return Math.min(...this.room) / 2 / this.f; }
  /** The world in this place, or whatever stands in for it. */
  body(name = this.focus) { return this.stage.chosen(name); }

  /** Closest the camera may come: where the real photographs run out of detail. */
  closest(name) {
    const b = this.body(name); if (b.type !== 'world') return b.R * (b.type === 'star' ? b.guest ? 1.2 : .045 : { planet: .8, hole: .35, craft: b.visitor ? 1.25 : .55 }[b.type]); const i = this.stage.index[(b.under && b.info.under ? b.info.under : b.info).layers[0].folder], texel = 2 * Math.PI * b.R / (2048 << Math.max(i.c, i.best && this.stage.how.finest ? i.best.c ?? 0 : 0)), land = this.stage.how.land && b.globe?.land;
    return clamp(texel * this.f / 3.4, b.R * (land && i.best?.c && this.stage.how.finest ? .055 : land ? .11 : .14), b.R * 1.6);
  }
  get farthest() { return Math.max((this.stage.squeezed ? 70 : this.stage.options.oort ? 3.2e5 : 400) * AU, ...Object.keys(this.stage.guests).map(n => 3 * this.framing(n))); }
  /** Distance from the centre at which a world fills a comfortable part of the free space. A stand-in shares it with the world it replaces, unless it is wanted alone. */
  framing(name, fill = .66, alone = false) {
    const [w, h] = this.room, need = b => { const half = Math.max(60, Math.min(w, h * (b.outer > 1 ? 1.35 : 1)) / 2) * fill, k = half / this.f; return Math.max(b.R * (b.outer > 1 ? b.outer * .96 : 1) * Math.sqrt(1 + 1 / (k * k)), b.R * 2.2); }, b = this.body(name);
    return b.own && !alone ? Math.max(need(b), need(b.own)) : need(b);
  }

  /** How far the camera leans from straight above. It never leans by itself, and from far out there is no horizon to lean towards. */
  steepest(s = this) { return this.body(s.focus).type === 'craft' ? 0 : 80 * RAD * (1 - smooth(2, 12, s.range / this.body(s.focus).R)); }
  leaning(s = this) { return clamp(s.tilt, 0, this.steepest(s)); }

  /** Camera place and attitude for a resting state. */
  pose(s) {
    const b = this.body(s.focus), F = frameOf(b, s.frame), cl = Math.cos(s.lat), sl = Math.sin(s.lat), co = Math.cos(s.lon), so = Math.sin(s.lon), n = out(F, [cl * co, cl * so, sl]), e = out(F, [-so, co, 0]), u = out(F, [-sl * co, -sl * so, cl]);
    const h = add(mul(u, Math.cos(s.heading)), e, Math.sin(s.heading)), tilt = this.leaning(s), d = into(b.M, n), r = 1 / Math.hypot(d[0] / b.radii[0], d[1] / b.radii[1], d[2] / b.radii[2]);
    const back = add(mul(n, Math.cos(tilt)), h, -Math.sin(tilt)), upward = add(mul(h, Math.cos(tilt)), n, Math.sin(tilt)); return { C: add(mul(n, r), back, s.range), back, up: upward, right: cross(upward, back), n, h };
  }

  /** Hold a place on the ground, or a point some km above it, in the middle of the picture, however the camera leans. Also while still flying there. */
  hold(lat, lon, high = 0) {
    let v = [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)]; if (this.frame === 'space') { v = into(still(this.body()), out(this.body().M, v)); lon = Math.atan2(v[1], v[0]); }
    const R = this.body().R, a = high > 0 ? this.leaning() : 0, d = a - Math.asin(R * Math.sin(a) / (R + high)), h = this.heading;                       // the line of sight through that point meets the ground a little further on
    this.lat = Math.asin(clamp(Math.sin(lat) * Math.cos(d) + Math.cos(lat) * Math.sin(d) * Math.cos(h), -1, 1)); this.lon = lon + Math.atan2(Math.sin(h) * Math.sin(d) * Math.cos(lat), Math.cos(d) - Math.sin(lat) * Math.sin(this.lat));
  }

  state() { const { focus, frame, lon, lat, range, heading, tilt } = this; return { focus, frame, lon, lat, range, heading, tilt }; }

  /** Change between a camera fixed against the stars and one that turns with the ground, without a jump. */
  #reframe(frame) {
    if (frame === this.frame) return; const b = this.body(), n = into(frameOf(b, frame), this.pose(this).n), lon = Math.atan2(n[1], n[0]), d = lon - this.lon, h = this.held; if (h) this.held = [h[0] * Math.cos(d) - h[1] * Math.sin(d), h[0] * Math.sin(d) + h[1] * Math.cos(d), h[2]]; this.lon = lon; this.frame = frame;     // both share the same pole
  }

  // ---- hands on the globe (pixels)
  /** Radius of the ground below the camera. */
  get #ground() { const b = this.body(), F = frameOf(b, this.frame), c = Math.cos(this.lat), d = into(b.M, out(F, [c * Math.cos(this.lon), c * Math.sin(this.lon), Math.sin(this.lat)])); return 1 / Math.hypot(d[0] / b.radii[0], d[1] / b.radii[1], d[2] / b.radii[2]); }
  /** How big the globe is drawn: its radius in pixels. */
  get #big() { return this.body().R * this.f / this.range; }

  /** Where a pixel points, as [east, north, up] from the middle of the globe, seen from the spot below the camera; on: is that spot on the globe? Near the edge and past it the angle just runs on, so a pointer that slips off the globe keeps turning it. */
  #under(x, y) {
    const far = this.range / this.#ground, T = this.leaning(), sT = Math.sin(T), cT = Math.cos(T), sH = Math.sin(this.heading), cH = Math.cos(this.heading), back = [-sT * sH, -sT * cH, cT], up = [cT * sH, cT * cH, sT], right = [cH, -sH, 0];
    const P = [back[0] * far, back[1] * far, 1 + back[2] * far], X = x - this.width / 2 - this.shift[0], Y = this.height / 2 + this.shift[1] - y, d = unit([0, 1, 2].map(i => right[i] * X + up[i] * Y - back[i] * this.f)), D = len(P), c = mul(P, 1 / D), along = dot(P, d);
    const q = along < 0 ? add(P, d, -along) : d, side = add(q, c, -dot(q, c)), wide = len(side), b = along < 0 ? len(q) : D; if (wide < 1e-9) return { p: c, on: true };
    const rim = .92, k = Math.min(b, rim); let a = Math.asin(k) - Math.asin(k / D); if (b > rim) a = Math.min(3, a + (b - rim) * (1 / Math.sqrt(1 - rim * rim) - 1 / Math.sqrt(D * D - rim * rim)));
    return { p: add(mul(c, Math.cos(a)), side, Math.sin(a) / wide), on: along < 0 && b < .99 };
  }
  /** That spot as a place on the globe, and the camera moved so that a place comes to lie under a pixel. */
  #place([e, u, n]) { const cl = Math.cos(this.lat), sl = Math.sin(this.lat), co = Math.cos(this.lon), so = Math.sin(this.lon), m = cl * n - sl * u; return [m * co - so * e, m * so + co * e, cl * u + sl * n]; }
  #carry(g, x, y) {
    const [e, u, n] = this.#under(x, y).p, turn = Math.atan2(n, u), s = Math.acos(clamp(g[2] / (Math.hypot(u, n) || 1), -1, 1)), off = v => Math.atan2(Math.sin(v - this.lat), Math.cos(v - this.lat)), a = off(turn + s), b = off(turn - s);
    const there = Math.abs(g[2]) < .998 * Math.hypot(u, n) ? smooth(.2, .5, n) : 0;                              // near the edge of the globe this would take a wild swing, so there the spot may slip a little
    this.lat = clamp(this.lat + there * (Math.abs(a) < Math.abs(b) ? a : b), -89.4 * RAD, 89.4 * RAD); this.lon = Math.atan2(g[1], g[0]) - Math.atan2(e, n * Math.cos(this.lat) - u * Math.sin(this.lat));
  }
  /** The globe follows the finger. A sideways drag only turns it round its axis, and an upright one only tips it, so the view never climbs or sinks by itself. Close to the ground, where that makes hardly any difference, the spot that was grabbed is also kept exactly under the finger. */
  #follow(dx, dy, x, y) {
    const from = this.#under(x - dx, y - dy).p, side = this.#under(x, y - dy).p, to = this.#under(x, y).p, cH = Math.cos(this.heading), sH = Math.sin(this.heading), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), round = Math.max(.06, Math.cos(this.lat));
    const across = p => Math.atan2(p[0] * cH - p[1] * sH, p[2]), upward = p => Math.atan2(p[0] * sH + p[1] * cH, p[2]), right = wrap(across(side) - across(from)), up = wrap(upward(side) - upward(to)); let lat = this.lat + up * cH + right * sH, turn = (up * sH - right * cH) / round;
    if (Math.abs(sH) < .03 && cH > 0 && right) { const p = this.#place(from), q = this.#place(side), l = Math.abs(wrap(Math.atan2(p[1], p[0]) - Math.atan2(q[1], q[0]))); turn = -Math.sign(right) * Math.min(l, 2.2 * Math.abs(right) / round); }          // places nearer a pole need more of a turn to keep up
    let lon = this.lon + turn; const near = smooth(900, 2600, this.#big); if (near > 0) { this.held ??= this.#place(from); this.#carry(this.held, x, y); const most = .35 * near * Math.hypot(right, up); lat += clamp(this.lat - lat, -most, most); lon += clamp(wrap(this.lon - lon), -most / round, most / round); } else this.held = null;
    this.lat = clamp(lat, -89.4 * RAD, 89.4 * RAD); this.lon = lon;
  }

  /** A finger or the mouse takes hold here. On a globe it holds that spot of ground. In the wide view it holds the flat plate of orbits: its far half moves the other way when the plate turns, so there a sideways drag turns it the other way round. Up and down always mean the same. */
  grab(x, y) {
    this.spin = null; this.goal = null; this.drift = 0; this.rise = 0; this.past = []; this.held = null; this.side = 1; this.rate = 0; if (this.sky || this.flight) return; if (this.#big > 150) { this.held = this.#place(this.#under(x, y).p); return; }
    if (this.focus !== 'sun' || Math.abs(this.lat) < 9 * RAD) return; const { C, back, up, right } = this.pose(this), X = x - this.width / 2 - this.shift[0], Y = this.height / 2 + this.shift[1] - y, d = [0, 1, 2].map(i => right[i] * X + up[i] * Y - back[i] * this.f), k = -C[2] / d[2]; if (Math.hypot(X, Y) < this.#big * 1.3) return; this.rate = .004; if (!(k > 0)) return;
    const h = add(C, d, k), out = Math.hypot(C[0], C[1]) || 1, deep = -(h[0] * C[0] + h[1] * C[1]) / out, edge = this.stage.bodies.neptune, rim = len(edge.shown.map((v, i) => v - this.body().shown[i])) * 1.15; if (Math.hypot(h[0], h[1]) > rim) return;
    const lever = deep / k; if (lever > 40) this.side = -1; this.rate = 1 / clamp(Math.abs(lever), 200, 1600);                       // turn just fast enough to keep up with the finger
  }
  /** Forget what was held: for the arrow keys, which push the view along. */
  loosen() { this.held = null; this.side = 1; this.rate = this.focus === 'sun' && this.#big < 150 ? .004 : 0; this.spin = null; this.rise = 0; }
  /** Move by dx, dy; x, y: where the pointer is now. */
  drag(dx, dy, x, y) {
    this.drift = 0; this.moved = 1; if (this.sky) { const k = 1 / this.f / this.zoom; this.sky.aim[0] += dx * k; this.sky.aim[1] += dy * k; return; }
    if (x !== undefined && !this.flight && this.#big > 150) this.#follow(dx, dy, x, y);
    else { const k = Math.min(1 / this.#big, .0052), c = Math.cos(this.heading), s = Math.sin(this.heading); this.lat = clamp(this.lat + (dx * s + dy * c) * k, -89.4 * RAD, 89.4 * RAD); this.lon += (dy * s - dx * c) * (this.rate ? this.side * this.rate : k / Math.max(.06, Math.cos(this.lat))); }
    this.past.push([performance.now(), this.lon, this.lat]); if (this.past.length > 9) this.past.shift();
  }
  /** Let go: a globe that was still moving glides on. */
  fling() {
    const n = performance.now(), p = this.past.filter(q => n - q[0] < 110); this.past = []; this.held = null; if (this.sky || p.length < 2) return; const a = p[0], b = p.at(-1), dt = Math.max(.012, (b[0] - a[0]) / 1000), v = [Math.atan2(Math.sin(b[1] - a[1]), Math.cos(b[1] - a[1])) / dt, (b[2] - a[2]) / dt], fast = Math.hypot(...v); this.spin = fast > 5 ? v.map(q => q * 5 / fast) : v;
  }

  /** Zoom by a factor (below 1: closer), eased in over a few frames. at: a pixel whose spot of ground should stay where it is; without it the middle stays. now: at once, for fingers. */
  zoomBy(k, at = null, now = false) {
    this.drift = 0; this.moved = 1; if (this.sky) { this.sky.goal = clamp((this.sky.goal ?? this.sky.fov ?? 1) * k, .004, 70); if (now) this.sky.fov = this.sky.goal; return; }
    const range = clamp((now || !this.goal ? this.range : this.goal.range) * k, this.closest(this.focus), this.farthest); if (now || this.flight) { this.goal = null; if (this.flight) this.range = range; else this.#closeIn(range, at); } else this.goal = { range, at };
  }
  #closeIn(range, at) {
    const u = at && !this.swing && this.#big > 40 ? this.#under(at.x, at.y) : null, g = u?.on ? this.#place(u.p) : null, k = range / this.range; this.range = range; if (g) this.#carry(g, at.x, at.y);
    if (this.rise && k > 1 && Math.abs(this.lat) < this.rise) this.lat += (this.rise * (this.lat < 0 ? -1 : 1) - this.lat) * (1 - k ** -.9); if (k > 1) this.#letGo();
  }
  /** As close, or as far out, as it goes? */
  get limits() { if (this.sky) return [this.sky.fov <= .0041, this.sky.fov >= 69]; const r = this.goal?.range ?? this.range; return [r <= this.closest(this.focus) * 1.002, this.focus === 'sun' && r >= this.farthest * .998]; }
  /** Two fingers: the ground between them stays between them while the picture grows, turns and moves along. */
  pinch(from, to, k, turn) {
    if (this.sky) { this.zoomBy(k, null, true); this.drag(to.x - from.x, to.y - from.y); return; } const u = this.#big > 40 && !this.flight ? this.#under(from.x, from.y) : null, g = u?.on ? this.#place(u.p) : null; this.zoomBy(k, null, true); if (turn) this.twist(turn); if (g) this.#carry(g, to.x, to.y);
  }
  /** Turn the picture clockwise by this angle. */
  twist(a) { this.heading -= a; this.straighten = 0; this.moved = 1; }
  lean(a) { this.tilt = clamp(clamp(this.tilt, 0, this.steepest()) + a, 0, this.steepest()); this.straighten = 0; this.moved = 1; }
  /** Upright again: north up, straight down. */
  level() { this.straighten = 1; this.moved = 1; if (this.sky) this.sky.aim = [0, 0]; }

  // ---- which world the camera circles
  /** Make another world the one the camera circles, from where the camera is now; the picture then swings round to it. False if the scene would jump. */
  takeOver(name) {
    if (this.sky || this.flight || name === this.focus) return false; const p = this.swing ? this.now : this.pose(this), a = this.body().shown, b = this.body(name), C = [0, 1, 2].map(i => p.C[i] + a[i] - b.shown[i]), d = len(C), range = d - b.R;
    if (range < this.closest(name) || Math.abs(wideness(range) - wideness(this.range)) > .05) return false; const F = still(b), n = mul(C, 1 / d), v = into(F, n), roll = headingOf(F, n, p.up);
    Object.assign(this, { focus: name, frame: 'space', lat: Math.asin(clamp(v[2], -1, 1)), lon: Math.atan2(v[1], v[0]), range, heading: b.outer > 1 || Math.abs(roll) > 45 * RAD ? roll : 0, tilt: 0, goal: null, spin: null, held: null, straighten: 0, rise: name === 'sun' ? 34 * RAD : 0 });      // north goes up, unless that would be a big turn
    const q = this.pose(this), sets = [[p.right, q.right], [p.up, q.up], [p.back, q.back]], m = (r, c) => sets.reduce((t, [o, n]) => t + o[r] * n[c], 0), w = [m(2, 1) - m(1, 2), m(0, 2) - m(2, 0), m(1, 0) - m(0, 1)], s = len(w) / 2, angle = Math.atan2(s, (m(0, 0) + m(1, 1) + m(2, 2) - 1) / 2);
    this.swing = s > 1e-7 ? { axis: mul(w, .5 / s), angle } : null; this.moved = 1; return true;
  }
  /** Zooming out past the size of its orbit, a moon or a spacecraft gives way to its planet, and a planet to the Sun. */
  #letGo() {
    if (this.flight || this.focus === 'sun') return; const up = this.body().type === 'craft' ? this.body().ruler : PARENT[this.focus] ?? 'sun', a = this.body().shown, b = this.body(up).shown, orbit = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (this.range < Math.max(up === 'sun' ? Math.max(.5 * AU, orbit * 1.3) : orbit * 2.6, this.body().guest ? 1.6 * this.framing(this.focus) : 0)) return;
    const goal = this.goal, k = goal ? goal.range / this.range : 1; if (this.takeOver(up) && k > 1) this.goal = { range: Math.min(this.farthest, this.range * k), at: null };
  }

  /** Longitude of a direction in space, for a camera at rest near that world. */
  facing(name, v) { const d = into(still(this.body(name)), v); return Math.atan2(d[1], d[0]); }

  /** The same view, turned until a path that lies in a plane is seen from above rather than from its edge. n: the direction straight above that plane. show: the direction of something that should not be behind the world. */
  above(to, n, show = null) {
    const b = this.body(to.focus), F = still(b), v = out(F, [Math.cos(to.lat) * Math.cos(to.lon), Math.cos(to.lat) * Math.sin(to.lon), Math.sin(to.lat)]), side = Math.abs(n[2]) > .3 ? Math.sign(n[2]) : Math.sign(dot(v, n)) || 1; let d = v; for (let k = 0; dot(d, n) * side < .62 && k < 6; k += .1) d = unit(add(v, n, k * side)); if (show) for (let k = 0; dot(d, show) < .3 && k < 60; k++) d = unit(add(d, show, .1));
    const q = into(F, d); return { ...to, lat: Math.asin(clamp(q[2], -1, 1)), lon: Math.atan2(q[1], q[0]), heading: b.outer > 1 ? headingOf(F, d, [0, 0, 1]) : 0 };
  }

  /** Black holes look best with dark sky behind them, so look at them away from the Milky Way: from 0 or 180 degrees, whichever is nearer. */
  clearSide(name, lon) { return this.body(name).type !== 'hole' ? lon : Math.cos(lon) < 0 ? Math.PI : 0; }

  /** Turn a view of a spacecraft so that the direction `above` points up in the picture. */
  upright(name, { above, ...to }) { const F = still(this.body(name)), c = Math.cos(to.lat), n = out(F, [c * Math.cos(to.lon), c * Math.sin(to.lon), Math.sin(to.lat)]); return above ? { ...to, heading: headingOf(F, n, above) } : to; }

  // ---- travel
  /** A good place to look from: the sunny side with a slice of night in view. */
  welcome(name) {
    const b = this.body(name), F = still(b), s = into(F, b.sun), lon = Math.atan2(s[1], s[0]);
    if (name === 'sun') { const [w, h] = this.room, tall = clamp((h / w - .7) / .9, 0, 1), rim = (this.stage.squeezed ? 3.42 : 34) * AU, lat = (26 + 33 * tall) * RAD; return { focus: 'sun', frame: 'space', lon: -70 * RAD, lat, range: Math.max(rim * this.f / (w / 2), rim * Math.sin(lat) * this.f / (h / 2) * 1.02, b.guest ? 1.6 * this.framing(name) : 0) * 1.02, heading: 0, tilt: 0 }; }
    if (b.type === 'craft') return { focus: name, frame: 'space', range: this.framing(name) - b.R, ...this.stage.missions.look(name), heading: 0, tilt: 0 };
    if (b.type === 'hole') return { focus: name, frame: 'space', lon: this.clearSide(name, lon), lat: 5.5 * RAD, range: this.framing(name) - b.R, heading: 0, tilt: 0 };          // just above its disc, as in the film
    if (b.outer > 1) { const a = lon + 32 * RAD, la = b.as === 'uranus' ? clamp(Math.asin(s[2]) - 24 * RAD, -70 * RAD, 70 * RAD) : (s[2] < 0 ? -19 : 19) * RAD, n = out(F, [Math.cos(la) * Math.cos(a), Math.cos(la) * Math.sin(a), Math.sin(la)]); return { focus: name, frame: 'space', lon: a, lat: la, range: this.framing(name) - b.R, heading: headingOf(F, n, [0, 0, 1]), tilt: 0 }; }          // rings are shown as they really tip against the planets' plane
    return { focus: name, frame: 'space', lon: lon + 38 * RAD, lat: 10 * RAD, range: this.framing(name) - b.R, heading: 0, tilt: 0 };
  }

  /** anew: a stand-in has just come or gone here, so go by distance from the centre instead of height above the ground. */
  fly(target, { quick = false, anew = false } = {}) {
    this.leaveSky(); const to = { fixed: false, ...this.welcome(target.focus), ...(target.lat === undefined ? {} : { heading: 0 }), ...target }, busy = anew || this.flight || this.swing, from = busy && this.now ? this.now : this.pose(this), same = to.focus === this.focus && !anew, w0 = Math.max(same ? this.flight ? this.away : this.range : len(from.C), 1); this.drift = 0; this.spin = this.goal = this.held = this.swing = null; this.rise = this.straighten = 0;
    this.flight = { to, from, start: this.focus, same, w0, s: 0, t: 0, quick }; if (matchMedia('(prefers-reduced-motion: reduce)').matches) this.flight.t = 1e9; this.#adopt(to);
  }
  #adopt(s) { Object.assign(this, s); this.tilt = s.tilt ?? 0; }

  #fly(dt) {
    const f = this.flight, end = this.pose(this), here = this.body().shown, there = this.body(f.start).shown, gap = [there[0] - here[0], there[1] - here[1], there[2] - here[2]]; let path, d0 = unit(f.from.C), d1 = unit(end.C);
    const angle = Math.acos(clamp(dot(f.same ? f.from.n ?? d0 : d0, f.same ? end.n : d1), -1, 1));
    if (f.same) path = glide(f.w0, this.range, Math.max(angle, 1e-6) * this.body().R); else path = glide(f.w0, len(end.C), len(gap));
    const time = f.quick ? .9 : clamp(1.1 + path.length * .30, 1.5, 4.6); f.t += dt; const k = clamp(f.t / time, 0, 1), e = k < .5 ? 4 * k * k * k : 1 - (2 - 2 * k) ** 3 / 2, [left, w] = path.at(path.length * e);
    if (k >= 1) { this.flight = null; return end; }
    if (f.same) { const n = unit(swing(f.from.n, end.n, 1 - left)), way = between(n, f.from, end, e); this.away = w; return { C: add(mul(n, this.body().mean), way.back, w), ...way, n }; }
    const q0 = attitude(f.from, d0), q1 = attitude(end, d1), dir = swing(d0, d1, smooth(.0, 1, e)), up = unit(add(mul(f.from.up, 1 - e), end.up, e)), base = look(dir, up), q = q0.map((v, i) => v * (1 - e) + q1[i] * e), a = q[0], b = q[1];
    // small tilts at either end are eased away on the way
    const back = unit(add(add(base.back, base.right, a), base.up, b)), rt = unit(cross(up, back)); this.away = w; return { C: add(mul(dir, w), gap, left), back, right: rt, up: cross(back, rt), n: dir, h: up };
  }

  // ---- looking out from Earth
  lookFromEarth(target, { place = null, fov } = {}) { const b = this.body(target); this.flight = this.goal = this.swing = null; this.drift = 0; this.sky = { target, place, aim: [0, 0], fov: fov ?? null, back: this.sky?.back ?? this.state() }; this.moved = 1; if (!fov) this.sky.fit = 3.2 * (b.outer > 1 ? 1.9 : 1); }
  leaveSky() { if (!this.sky) return; const s = this.sky.back; this.sky = null; this.#adopt(s); this.moved = 1; }
  get zoom() { return this.sky ? Math.min(this.room[0], this.room[1]) / 2 / Math.tan(this.sky.fov / 2 * RAD) / this.f : 1; }

  /** Beside a spacecraft, the camera keeps the planet it is passing (or the Sun) on the same side, unless that would make the sky spin. */
  #ride(dt) {
    if (this.fixed || this.body().level) { this.riding = null; return; } const b = this.body(), v = b.ruler === 'sun' ? b.sun : (w => [w.at[0] - b.at[0], w.at[1] - b.at[1], w.at[2] - b.at[2]])(this.stage.bodies[b.ruler]), a = Math.atan2(v[1], v[0]), key = b.name + b.ruler, was = this.riding, d = was?.key === key ? Math.atan2(Math.sin(a - was.a), Math.cos(a - was.a)) : 0; this.riding = { key, a };
    if (d && Math.abs(v[2]) < .85 * len(v) && Math.abs(d) < dt * 1.6) { this.lon += d; this.moved = 1; if (this.held) { const [x, y, z] = this.held, c = Math.cos(d), s = Math.sin(d); this.held = [c * x - s * y, s * x + c * y, z]; } }
  }

  #skyPose() {
    const s = this.sky, e = this.body('earth'), t = this.body(s.target); let C = [0, 0, 0], up = [e.M[6], e.M[7], e.M[8]];
    if (s.place) { const [la, lo] = s.place.map(v => v * RAD), n = out(e.M, [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)]); C = mul(n, e.mean); up = n; }
    const v = [t.at[0] - e.at[0] - C[0], t.at[1] - e.at[1] - C[1], t.at[2] - e.at[2] - C[2]], d = len(v); if (!s.fov) s.fov = clamp(2 * Math.asin(Math.min(1, t.R / d)) / RAD * s.fit, .004, 60); s.high = s.place ? Math.asin(dot(v, up) / d) / RAD : null; s.away = d;
    let back = mul(v, -1 / d), right = unit(cross(up, back)), u = cross(back, right); back = unit(add(add(back, right, s.aim[0]), u, -s.aim[1])); right = unit(cross(up, back)); u = cross(back, right); return { C, back, right, up: u };
  }

  /** Advance one frame and return the camera for the stage. */
  update(dt) {
    const [t, r, b, l] = this.inset, goal = [(l - r) / 2, (t - b) / 2]; for (let i = 0; i < 2; i++) { const g = goal[i] - this.shift[i]; this.shift[i] += Math.abs(g) < .3 ? g : g * Math.min(1, dt * 9); if (Math.abs(g) >= .3) this.moved = 1; }
    if (this.goal && !this.flight && !this.sky) { const { range, at } = this.goal, left = Math.log(range / this.range), done = Math.abs(left) < .0015; if (done) this.goal = null; this.#closeIn(done ? range : this.range * Math.exp(left * (1 - Math.exp(-dt * 10))), at); this.moved = 1; }
    if (this.sky?.goal && this.sky.fov) { const left = Math.log(this.sky.goal / this.sky.fov), done = Math.abs(left) < .0015; this.sky.fov = done ? this.sky.goal : this.sky.fov * Math.exp(left * (1 - Math.exp(-dt * 10))); if (done) this.sky.goal = null; this.moved = 1; }
    const frame = { focus: this.focus, f: this.f, width: this.width, height: this.height, shift: this.shift, sky: null, skip: null };
    if (this.sky) { const p = this.#skyPose(); Object.assign(frame, p, { focus: 'earth', skip: 'earth', sky: this.sky, f: this.f * this.zoom }); this.wide = 0; this.C = p.C; return frame; }
    if (!this.flight) {
      if (this.spin) { const [a, b] = this.spin, k = Math.exp(-dt * 2.7); this.lon += a * dt; this.lat = clamp(this.lat + b * dt, -89.4 * RAD, 89.4 * RAD); this.spin = Math.hypot(a, b) * Math.max(this.#big, 100) > 5 ? [a * k, b * k] : null; this.moved = 1; }
      if (this.drift) { this.lon += this.drift * dt; this.moved = 1; }
      const R = this.body().R; if (this.body().type === 'craft') this.#ride(dt); else if (this.focus !== 'sun') { if (this.range < R * 2.4) this.#reframe('ground'); else if (this.range > R * 3.2) this.#reframe('space'); }
      if (this.straighten) { const w = Math.atan2(Math.sin(this.heading), Math.cos(this.heading)), k = Math.exp(-dt * 5); this.heading = Math.abs(w) < 1e-4 ? 0 : w * k; this.tilt = clamp(this.tilt, 0, this.steepest()); this.tilt = this.tilt < 1e-3 ? 0 : this.tilt * k; this.moved = 1; if (!this.heading && !this.tilt) this.straighten = 0; }
    }
    const p = this.flight ? this.#fly(dt) : this.pose(this); if (this.flight) this.moved = 1; else this.away = this.range;
    if (this.swing) { const { axis, angle } = this.swing, c = Math.cos(angle), s = Math.sin(angle), turn = v => add(add(mul(v, c), cross(axis, v), s), axis, dot(axis, v) * (1 - c)); for (const k of ['right', 'up', 'back']) p[k] = turn(p[k]); this.swing.angle = angle * Math.exp(-dt * 3.6); if (this.swing.angle < 2e-4) this.swing = null; this.moved = 1; }
    this.now = p; this.C = p.C; this.wide = wideness(this.away ?? this.range); return Object.assign(frame, { C: p.C, back: p.back, right: p.right, up: p.up });
  }
}

/** 0 close to a world, where the scene has its true layout, to 1 far out, where it may be squeezed and enlarged. */
const wideness = range => smooth(Math.log(.03), Math.log(.35), Math.log(Math.max(range, 1) / AU));
const look = (dir, up) => { const back = unit(dir), right = unit(cross(up, back)); return { back, right, up: cross(back, right) }; };
/** How far a camera looks away from the centre of its world, as sideways and upward tangents. */
const attitude = (p, dir) => { const b = look(dir, p.up), z = dot(p.back, b.back); return [dot(p.back, b.right) / z, dot(p.back, b.up) / z]; };
/** Attitude part-way between two poses over the same world, seen from the new spot n. */
function between(n, a, b, k) {
  const h0 = swing(a.h, b.h, k), h = unit(add(h0, n, -dot(h0, n))), lean = p => Math.atan2(-dot(p.back, p.h), dot(p.back, p.n)), t = lean(a) + (lean(b) - lean(a)) * k, back = add(mul(n, Math.cos(t)), h, -Math.sin(t)), up = add(mul(h, Math.cos(t)), n, Math.sin(t));
  return { back, up, right: cross(up, back), h };
}
