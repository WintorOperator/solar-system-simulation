// The camera. It always circles one world and looks at a spot on it from some distance away, handling like Google Earth:
// the ground you take hold of stays under the pointer, zooming goes towards the pointer, and nothing leans or turns
// unless you ask. Zooming in on another world makes it the one the camera circles; zooming far out gives the Sun back.
// Between worlds it glides by pulling back, sweeping across and closing in (van Wijk & Nuij 2003, "Smooth and efficient
// zooming and panning"). A second mode stands on the ground somewhere on Earth and looks up, with bare eyes or through a telescope.
import { AU, PARENT } from '../../js/ephemeris.js';
import { FAR } from '../../js/far.js';
import { stand, lift } from '../../js/horizon.js';
import { feel, glide as coast, thrown, EASE } from '../../js/feel.js';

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

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/** Latitude, longitude and heading of a camera that hangs in direction n with h upwards on the screen, about the pole z. Good right up to the poles, and over them. */
function placed(n, h, x = [1, 0, 0], y = [0, 1, 0], z = [0, 0, 1]) { const a = dot(n, x), b = dot(n, y), lon = Math.atan2(b, a), e = add(mul(x, -Math.sin(lon)), y, Math.cos(lon)); return [Math.atan2(dot(n, z), Math.hypot(a, b)), lon, Math.atan2(dot(h, e), dot(h, cross(n, e)))]; }
/** From 1 to 0 with a soft start and a soft end. */
const settling = (t, pace) => (1 + pace * t) * Math.exp(-pace * t);
/** Next to a pole the picture turns round it. That may go as fast as this, in radians for every pixel the hand moves: about 19° for 100 pixels. */
const WHIRL = 1 / 300;
/** Two directions square to z. */
const beside = z => { const x = unit(cross(Math.abs(z[0]) < .9 ? [1, 0, 0] : [0, 1, 0], z)); return [x, cross(z, x)]; };
/** An axis that points up on the screen: ahead along h, and as steep over the ground as another axis with this sine. */
const raised = (h, n, s) => add(mul(h, Math.sqrt(Math.max(0, 1 - s * s))), n, clamp(s, -1, 1));
/** A turn by an angle about an axis, for any direction. */
const turned = (k, a) => { const c = Math.cos(a), s = Math.sin(a); return v => add(add(mul(v, c), cross(k, v), s), k, dot(k, v) * (1 - c)); };
/** The shortest turn that takes direction a to b, for any direction. */
function swinging(a, b) { const k = cross(a, b), c = dot(a, b); return v => add(add(mul(v, c), cross(k, v)), k, dot(k, v) / Math.max(1e-9, 1 + c)); }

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

/** The same way, but swinging round a world takes its time as well: turn is the angle in all. */
function rounded(path, turn) {
  const S = path.length, weigh = s => s + 1.5 * turn * (1 - path.at(s)[0]), length = weigh(S);
  return { length, at: g => { let a = 0, b = S; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (weigh(m) < g) a = m; else b = m; } return path.at((a + b) / 2); } };
}

export class View {
  constructor(stage) {
    this.stage = stage; this.focus = 'sun'; this.frame = 'space'; this.lon = -60 * RAD; this.lat = 38 * RAD; this.range = 14 * AU; this.heading = 0; this.tilt = 0; this.spin = null; this.past = []; this.held = null; this.goal = null; this.swing = null; this.flight = null; this.sky = null; this.wide = 1;
    this.width = 400; this.height = 800; this.inset = [0, 0, 0, 0]; this.top = 0; this.speed = null; this.shift = [0, 0]; this.C = [0, 0, 1]; this.pitch = 0; this.looking = false; this.moved = 0; this.drift = 0; this.high = null; this.lift = 0; this.tread = 0; this.climb = 0; this.quiet = 0; this.landed = false;
  }

  /** inset: what the bars take from the top, right, bottom and left. top: how far down the picture itself has to keep clear in the middle, where a wide screen has no title. */
  resize(width, height, inset, top = inset[0]) { this.width = width; this.height = height; this.inset = inset; this.top = top; this.moved = 1; }
  /** Focal length in CSS pixels. */
  get f() { const h = this.height, w = this.width; return h / 2 / Math.tan((w < h ? 23.5 : 20) * RAD); }
  /** Free space for the picture between the bars: [width, height]. */
  get room() { const [, r, b, l] = this.inset; return [Math.max(this.width - l - r, .55 * this.width), this.height - this.top - b]; }
  /** Half the free space, seen from the camera: how wide this screen's view is. */
  get half() { return Math.min(...this.room) / 2 / this.f; }
  /** The world in this place, or whatever stands in for it. */
  body(name = this.focus) { return this.stage.chosen(name); }

  /** Closest the camera may come: where the real photographs run out of detail. */
  closest(name, lat, lon) {
    const b = this.body(name); const near = b.type === 'world' && this.stage.reaches(b) ? Math.max(FAR[b.as].dot / 1000 * this.f / 3.4, !this.stage.raised(b) ? 12 : b.as === 'earth' ? 2 : 4) : 0; if (near && b.as === 'earth') return near; const far = near || this.#nearest(name), list = !b.under && this.stage.raised(b) && this.stage.places?.[b.as]; if (!list?.length || !b.M[8] && lat === undefined) return far;
    if (lat === undefined) { if (name !== this.focus) return far; [lat, lon] = this.#over(b); } let least = far;
    for (const q of list) { const [W, S, E, N] = q.rect, k = 111.2 * b.R / 6371, x = Math.max(0, W - lon, lon - E) * k * Math.cos(lat * RAD), y = Math.max(0, S - lat, lat - N) * k, dot1 = 2 * Math.PI * b.R / (2048 << q.c); least = Math.min(least, Math.max(dot1 * this.f / 3.4, .8) + Math.hypot(x, y) * 1.3); } return least;
  }
  /** Latitude and longitude on the maps of the spot the camera looks at, in degrees. */
  #over(b, n = null) { const d = n ? into(b.M, n) : (() => { const F = frameOf(b, this.frame), c = Math.cos(this.lat); return into(b.M, out(F, [c * Math.cos(this.lon), c * Math.sin(this.lon), Math.sin(this.lat)])); })(), flat = b.info.level ? (b.radii[2] / b.R) ** 2 : 1; return [Math.atan2(d[2] / flat, Math.hypot(d[0], d[1])) / RAD, Math.atan2(d[1], d[0]) / RAD]; }
  /** Latitude on the maps to the one the camera counts in, which is measured at the centre of the world (back: the other way). Both in radians. */
  latFrom(name, lat, back = false) { const b = this.body(name); return b.info.level ? Math.atan(Math.tan(lat) * (b.radii[2] / b.R) ** (back ? -2 : 2)) : lat; }
  /** Distance from the centre to the smooth shape of a world in this direction. */
  #shape(b, n) { const d = into(b.M, n); return 1 / Math.hypot(d[0] / b.radii[0], d[1] / b.radii[1], d[2] / b.radii[2]); }
  /** How far the real ground rises above that, in km. Close by it counts in full, from far away not at all. */
  #tall(b, n, range = 0) { const k = 1 - smooth(40, 150, range); if (k <= 0 || !this.#rugged(b)) return 0; const e = b.globe.land.exact(...this.#over(b, n)); return e ? e[0] * e[1] * k : 0; }
  #rugged(b) { const { land } = b.globe ?? {}; return !!(land?.far || !b.under && land?.places); }
  #foot(b, n, range) { return this.#shape(b, n) + this.#tall(b, n, range); }
  #nearest(name) {
    const b = this.body(name); if (b.type !== 'world') return b.R * (b.type === 'star' ? b.guest ? 1.2 : .045 : { planet: .8, hole: .35, craft: b.visitor ? 1.25 : .55 }[b.type]); const i = this.stage.index[(b.under && b.info.under ? b.info.under : b.info).layers[0].folder], texel = 2 * Math.PI * b.R / (2048 << Math.max(i.c, i.best && (this.stage.how.finest || this.stage.how.far) ? i.best.c ?? 0 : 0)), land = this.stage.raised(b);
    return clamp(texel * this.f / 3.4, b.R * (i.best?.c > 4 && this.stage.how.far ? .035 : i.best?.c && (this.stage.how.finest || this.stage.how.far) ? land ? .055 : .08 : land ? .11 : .14), b.R * 1.6);
  }
  get farthest() { return Math.max((this.stage.squeezed ? 70 : this.stage.options.oort ? 3.2e5 : 400) * AU, ...Object.keys(this.stage.guests).map(n => 4.3 * this.framing(n))); }
  /** Distance from the centre at which a world fills a comfortable part of the free space. A stand-in shares it with the world it replaces, unless it is wanted alone. */
  framing(name, alone = false) {
    // the whole world is always in view, its rings too: as wide as the screen allows, and as high as the space between the bars. Saturn's rings lie flatter than they are wide; those of the others are so faint that the planet itself counts, with some air. The Sun keeps room for its glow, a black hole for its disc, and a spacecraft for what surrounds it
    const [w, h] = this.room, need = b => {
      const fill = b.type === 'star' ? .74 : b.type === 'hole' ? .68 : b.type === 'craft' ? .78 : .97, rings = b.outer > 1 && (b.as ?? b.name) === 'saturn', disc = b.type === 'hole' && b.outer > 1, wide = rings || disc ? b.outer : 1, high = rings ? b.outer * .60 : disc ? b.outer * .71 : b.outer > 1 ? 1.12 : 1;
      const k = Math.max(40, Math.min(w * Math.min(rings ? w > h ? .84 : .95 : .93, fill) / wide, h * fill / high) / 2) / this.f; return Math.max(b.R * Math.sqrt(1 + 1 / (k * k)), b.R * 2.2);
    }, b = this.body(name);
    return b.own && !alone ? Math.max(need(b), need(b.own)) : need(b);
  }

  /** How far the camera leans from straight above, by moving round the spot it looks at. It never leans by itself, and from far out there is no horizon to lean towards. Beyond that it turns its head (pitch), over the horizon and on to straight up, away from the world. The other end is looking straight down on it. */
  steepest(s = this) { return this.body(s.focus).type === 'craft' ? 0 : 80 * RAD * (1 - smooth(2, 12, s.range / this.body(s.focus).R)); }
  leaning(s = this) { return clamp(s.tilt, 0, this.steepest(s)); }

  /** Camera place and attitude for a resting state. */
  pose(s) {
    const b = this.body(s.focus), F = frameOf(b, s.frame), cl = Math.cos(s.lat), sl = Math.sin(s.lat), co = Math.cos(s.lon), so = Math.sin(s.lon), n = out(F, [cl * co, cl * so, sl]), e = out(F, [-so, co, 0]), u = out(F, [-sl * co, -sl * so, cl]);
    const h = add(mul(u, Math.cos(s.heading)), e, Math.sin(s.heading)), tilt = this.leaning(s), seen = tilt + (s.pitch ?? 0), own = s === this && !this.flight && this.high !== null, r = own ? this.#shape(b, n) + this.#floor : this.#foot(b, n, s.range);
    const out1 = add(mul(n, Math.cos(tilt)), h, -Math.sin(tilt)), back = add(mul(n, Math.cos(seen)), h, -Math.sin(seen)), upward = add(mul(h, Math.cos(seen)), n, Math.sin(seen)); let C = add(mul(n, r), out1, s.range); if (own && this.lift) C = mul(C, 1 + this.lift / len(C)); if (s.range < 150 && this.#rugged(b)) { const l = len(C), q = mul(C, 1 / l), over = l - this.#foot(b, q, s.range), least = Math.min(.5, s.range * .2); this.clear = Math.max(over, least * .3); if (over < least && !own) C = mul(q, l + least - over); } else this.clear = 0;          // never inside a mountain
    return { C, back, up: upward, right: cross(upward, back), n, h };
  }

  /** Hold a place on the ground, or a point some km above it, in the middle of the picture, however the camera leans. Also while still flying there. */
  hold(lat, lon, high = 0) {
    let v = [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)]; if (this.frame === 'space') { v = into(still(this.body()), out(this.body().M, v)); lon = Math.atan2(v[1], v[0]); }
    const R = this.body().R, a = high > 0 ? this.leaning() : 0, d = a - Math.asin(R * Math.sin(a) / (R + high)), h = this.heading;                       // the line of sight through that point meets the ground a little further on
    this.lat = Math.asin(clamp(Math.sin(lat) * Math.cos(d) + Math.cos(lat) * Math.sin(d) * Math.cos(h), -1, 1)); this.lon = lon + Math.atan2(Math.sin(h) * Math.sin(d) * Math.cos(lat), Math.cos(d) - Math.sin(lat) * Math.sin(this.lat));
  }

  state() { const { focus, frame, lon, lat, range, heading, tilt, pitch } = this; return { focus, frame, lon, lat, range, heading, tilt, pitch }; }

  /** The frame has turned by d about its pole: what is held and what counts as upright come along. */
  #along(d) { const c = Math.cos(d), s = Math.sin(d), turn = h => [c * h[0] - s * h[1], s * h[0] + c * h[1], h[2]]; if (this.held) this.held = turn(this.held); if (Array.isArray(this.poise?.axis)) this.poise.axis = turn(this.poise.axis); }

  /** Change between a camera fixed against the stars and one that turns with the ground, without a jump. */
  #reframe(frame) {
    if (frame === this.frame) return; const b = this.body(), n = into(frameOf(b, frame), this.pose(this).n), lon = Math.atan2(n[1], n[0]); this.#along(lon - this.lon); this.lon = lon; this.frame = frame;     // both share the same pole
  }

  // ---- height over rugged ground
  /** How high the ground in the middle of the picture lies above the smooth shape, as far as the camera reckons with it. */
  get #floor() { return this.high ? this.high * (1 - smooth(40, 150, this.range)) : 0; }
  /** While the view is dragged the camera keeps its height, like an aeroplane, instead of hopping over every ridge. Once that is over, it is worked out anew what it looks at, without moving it. Right after arriving it rises along with the ground, whose heights may still be coming in. */
  #level(dt) {
    const b = this.body(); if (this.range >= 150 || !this.#rugged(b)) { this.high = null; this.lift = this.tread = 0; return; } const fresh = this.high === null, here = this.#tall(b, this.pose(this).n); if (fresh) { this.high = here; this.lift = this.climb = 0; }
    this.quiet = this.spin || this.goal ? 0 : this.quiet + dt; if (!this.landed) { this.climb += ((here - this.high) * 36 - this.climb * 12) * dt; this.high += this.climb * dt; if (Math.abs(this.climb) > 1e-5 * this.range) this.moved = 1; } else if (!this.pitch && this.quiet > .12 && Math.abs(here - this.high) > Math.max(.0005, this.range * 2e-5)) this.#sight(b);
    const { C } = this.pose(this), l = len(C), need = Math.max(0, Math.min(.5, this.range * .2) - (l - this.lift - this.#foot(b, mul(C, 1 / l), this.range))), was = this.lift; this.lift += (need - was) * (1 - Math.exp(-dt * (fresh ? 1e3 : need > was ? 10 : 2))); this.lift = this.lift < 1e-5 ? 0 : Math.max(this.lift, need - Math.min(.35, this.range * .14)); if (Math.abs(this.lift - was) > 1e-5 * this.range) this.moved = 1;          // over a ridge it rises, and comes down slowly
  }
  /** Where a line of sight from the camera meets the real ground: [direction, distance], or null. */
  #meets(b, C, d, range, counts) {
    const over = s => { const P = add(C, d, s), l = len(P); return l - this.#shape(b, mul(P, 1 / l)) - this.#tall(b, mul(P, 1 / l), counts ? s : 0); }; let a = range * .05, z = a; if (over(a) <= 0) return null;
    for (let i = 0; i < 70; i++) { z = a * 1.08; if (over(z) <= 0) break; if (i === 69) return null; a = z; } for (let i = 0; i < 24; i++) { const m = (a + z) / 2; if (over(m) > 0) a = m; else z = m; } return [unit(add(C, d, z)), z];
  }
  /** Take the spot of ground in the middle of the picture as the one the camera looks at. The camera itself stays exactly where it is. */
  #sight(b) {
    const { C, back } = this.pose(this), hit = this.#meets(b, C, mul(back, -1), this.range, true); if (!hit) { this.quiet = -1e9; return; }                    // it looks past the horizon: nothing to find until it is moved again
     const [n, range] = hit, tilt = Math.acos(clamp(dot(back, n), -1, 1)), F = frameOf(b, this.frame), h = tilt > 1e-4 ? unit(add(mul(n, Math.cos(tilt)), back, -1)) : this.pose(this).h;
    [this.lat, this.lon, this.heading] = placed(into(F, n), into(F, unit(add(h, n, -dot(h, n))))); this.range = range; this.high = this.#tall(b, n); this.lift = 0; if (this.tilt > 1e-4) this.tilt = tilt;
  }
  /** Take hold of the ground at a pixel, at the height where it really is there. */
  #tread(x, y) {
    const b = this.body(); this.tread = this.#floor; if (this.range >= 150 || !this.#rugged(b) || this.flight) return; const { C, back, up, right } = this.pose(this), X = x - this.width / 2 - this.shift[0], Y = this.height / 2 + this.shift[1] - y, hit = this.#meets(b, C, unit([0, 1, 2].map(i => right[i] * X + up[i] * Y - back[i] * this.f)), this.range, false); if (hit) this.tread = Math.min(this.#tall(b, hit[0]), this.#floor + .8 * (len(C) - this.#ground - this.#floor));                    // a summit above the camera is held as if it were a little below it
  }

  // ---- hands on the globe (pixels)
  /** Radius of the ground below the camera. */
  get #ground() { const b = this.body(), F = frameOf(b, this.frame), c = Math.cos(this.lat), d = into(b.M, out(F, [c * Math.cos(this.lon), c * Math.sin(this.lon), Math.sin(this.lat)])); return 1 / Math.hypot(d[0] / b.radii[0], d[1] / b.radii[1], d[2] / b.radii[2]); }
  /** How big the globe is drawn: its radius in pixels. */
  get #big() { return this.body().R * this.f / this.range; }
  /** So far out it is not a globe that the hand turns, but the flat plate of orbits. */
  get #plate() { return this.focus === 'sun' && this.#big < 150; }

  /** How the camera hangs over the globe, in radii of the ground that is held: D from its middle, leaning by a from looking straight at that middle. The spot in the middle of the picture lies d ahead of the one right below the camera. */
  get #rig() { const g = this.#ground, T = this.leaning(), x = Math.sin(T) * this.range, y = g + this.#floor + Math.cos(T) * this.range, d = Math.atan2(x, y), R = g + this.tread; return { far: this.range / R, D: Math.max(1 + 1e-9, (Math.hypot(x, y) + this.lift) / R), d, a: T - d + this.pitch }; }
  /** The camera's own directions in the frame of its world. Seen from the spot in the middle of the picture: n straight up, h ahead along the ground. Seen from below the camera: c straight up, v ahead. r is to the right for both. */
  #axes(n, h) {
    const { d } = this.#rig, cd = Math.cos(d), sd = Math.sin(d); if (!n) { const cl = Math.cos(this.lat), sl = Math.sin(this.lat), co = Math.cos(this.lon), so = Math.sin(this.lon), cH = Math.cos(this.heading), sH = Math.sin(this.heading); n = [cl * co, cl * so, sl]; h = [-sl * co * cH - so * sH, -sl * so * cH + co * sH, cl * cH]; }
    return { n, h, r: cross(h, n), v: add(mul(h, cd), n, sd), c: add(mul(n, cd), h, -sd) };
  }
  /** Look at that spot instead, with h upwards on the screen. */
  #face(n, h) { [this.lat, this.lon, this.heading] = placed(n, h); }

  /** The spot of ground under a pixel. p: that spot, as [r, v, c] from the middle of the globe. b: how far the pixel is from the middle of the disc, where 1 is its edge. From the rim outwards it is the nearest spot on the rim. move: how the spot moves along when the pointer does. */
  #under(x, y, rim = .92) {
    const { D, a } = this.#rig, { f } = this, ca = Math.cos(a), sa = Math.sin(a), X = x - this.width / 2 - this.shift[0], Y = this.height / 2 + this.shift[1] - y; let d = unit([X, ca * Y + sa * f, sa * Y - ca * f]); const l = Math.hypot(d[0], d[1]), b = d[2] < 0 ? D * l : D + 1;
    if (b > rim) { const s = Math.min(.999999, rim / D); d = [l ? d[0] / l * s : 0, l ? d[1] / l * s : s, -Math.sqrt(1 - s * s)]; } const q = Math.min(b, rim), t = -D * d[2] - Math.sqrt(1 - q * q), p = [t * d[0], t * d[1], D + t * d[2]], deep = Math.max(.05, sa * d[1] - ca * d[2]) / f;
    return { p, b, move: (dx, dy) => { const w = [dx, -ca * dy, -sa * dy], e = mul(add(w, d, -dot(d, w)), deep); return add(mul(e, t), d, -t * dot(p, e) / dot(p, d)); } };
  }
  /** That spot as a place on the globe. */
  #place({ p }) { const { r, v, c } = this.#axes(); return add(add(mul(r, p[0]), v, p[1]), c, p[2]); }
  /** Up to where, from the middle of the disc, the ground is held exactly. Further out it would race away under the finger, so there the globe just keeps turning, at the same speed. */
  #rim(near) { const { far, D } = this.#rig, s = 3 * far, most = 1 - .1 * smooth(0, .1, D - 1), k = (D * D + 1 - s * s) / (2 * D); return .65 + (Math.min(.998, s * s < D * D - 1 ? Math.min(most, D * Math.sqrt(Math.max(0, 1 - k * k)) / s) : most) - .65) * near; }

  /** The upright of this view: the axis about which a sideways drag turns the globe. That is its own pole, as long as this points up or down on the screen; or straight up from the planets' plane for a world with rings, which is first shown that way; or, after the picture was turned by hand, the upright of the screen. */
  #upright() {
    const b = this.body(), own = [0, 0, 1], flat = into(frameOf(b, this.frame), own), { r, h, n } = this.#axes(), axis = k => k === 'own' ? own : k === 'flat' ? flat : k, off = k => { const Z = axis(k), a = Math.abs(Math.atan2(dot(Z, r), dot(Z, h))); return Math.min(a, Math.PI - a); };
    if (this.poise && (this.poise.loose || off(this.poise.axis) < .07)) return axis(this.poise.axis);
    const best = b.outer > 1 && b.type !== 'hole' && off('flat') < off('own') ? 'flat' : 'own'; this.poise = { axis: off(best) < .07 ? best : raised(h, n, dot(axis(best), n)), loose: false }; return axis(this.poise.axis);
  }
  /** Does the globe stay upright here (1), or does it roll freely under the hand (0)? With a pole in the middle of the picture there is no upright: keeping to it would set the picture spinning. The closer to the ground, the smaller that area is. */
  #firm({ n, c }, Z) {
    if (this.#plate) return 1; const { d } = this.#rig, near = 1.2 * Math.hypot(...this.room) / this.#big, steep = (v, reach) => { const s = Math.abs(dot(v, Z)); return s / Math.sqrt(Math.max(1e-18, 1 - s * s)) * Math.min(1, reach); };
    return 1 - smooth(2.2, 6.5, Math.max(steep(n, near / Math.max(.1, Math.cos(this.leaning()))), steep(c, Math.max(near, Math.tan(d)))));
  }
  /** How far a spot moves to the right when the globe turns about its axis. lead: the spot that sets the direction, which never turns round during a drag: the front of a whole globe, or the middle of the picture close to the ground. hand: the spot p in the hand. use: what to reckon with, so that a spot close to the pole or beyond it can't set the globe spinning, or turn it backwards. */
  #lever({ v, c }, Z, p) { const t = this.#big < 1.75 * Math.min(...this.room) ? 0 : Math.tan(this.#rig.d), k = p ? 1 - smooth(.65, 1.3, p.b) : 0, lead = dot(Z, v) - dot(Z, c) * t, hand = k ? dot(Z, v) - dot(Z, c) * (t + (p.p[1] / p.p[2] - t) * k) : lead, s = lead < 0 ? -1 : 1; return { lead, hand, use: s * Math.max(s * hand, .55 * s * lead, 1e-6) }; }
  /** Upright on the screen (1) or lying on its side (0)? */
  #stands({ n, h, v, c }, Z) { const up = (o, w) => dot(Z, w) ** 2 / Math.max(1e-18, 1 - dot(Z, o) ** 2); return smooth(.5, .97, Math.min(up(n, h), up(c, v))); }

  /** Turn the globe: the ground moves right, and the camera climbs up, both as angles. This never comes to an end. A sideways turn goes about the upright axis, so nothing climbs or sinks by itself. Close to a pole the ground just follows the hand. The globe may lean after that, and straightens up while it is turned further on. p: the spot in the hand; a globe held closer to its pole has to turn more to keep up. firm: that spot must not slip. */
  #roll(right, up, p = null, firm = false, round = Infinity) {
    let all = Math.hypot(right, up); if (!(all > 0 && all < Infinity)) return; if (all > 1.5) { right *= 1.5 / all; up *= 1.5 / all; all = 1.5; } this.quiet = 0; this.landed = true; const Z = this.#upright(), [x, y] = beside(Z), steps = Math.ceil(all / .06), size = all / steps, { cos, sin, sign, abs, PI } = Math, plate = this.#plate; right /= steps; up /= steps; let a = this.#axes(); this.gone ??= [0, 0];
    for (let i = 0; i < steps; i++) {
      const { r, c, v } = a, w = this.#firm(a, Z), roll = turned(unit(cross(c, add(mul(r, -right), v, up))), size); let n = roll(a.n), h = roll(a.h), went = right, straight = 0;                    // rolling freely
      if (w) {                                                                                                             // turning about the axis, as far as it stands upright
        let [lat, lon, H] = placed(a.n, a.h, x, y, Z); const k = plate ? 1 : w * this.#stands(a, Z), cH = cos(H), sH = sin(H), { lead, use } = this.#lever(a, Z, p), fast = Math.min(round / steps, size * Math.max(9, this.#big * WHIRL)), spin = plate ? right : clamp(right / use, -fast, fast), turn = plate ? right : clamp(spin * dot(Z, a.h), -2 * size, 2 * size), H1 = k < 1 ? placed(n, h, x, y, Z)[2] : H;
        lat += up * cH + turn * sH; lon += (up * sH - turn * cH) / (plate ? 1 : Math.max(1e-6, cos(lat))); if (!plate) went = k * spin * lead + (1 - k) * right;
        if (abs(lat) > PI / 2) { lat = sign(lat) * PI - lat; lon += PI; H += PI; }          // over the top
        H = H1 + k * wrap(H - H1); const lean = H - Math.round(H / PI) * PI; if (lean) { straight = sign(lean) * Math.min(abs(lean), w * size * (1.4 * sin(2 * abs(lean)) + .04)); this.poise.loose = abs(lean - straight) > .07; }
        const e = add(mul(x, -sin(lon)), y, cos(lon)), n2 = add(mul(cross(e, Z), cos(lat)), Z, sin(lat)); n = k < 1 ? unit(add(mul(n2, k), n, 1 - k)) : n2; const east = k < 1 ? unit(cross(Z, n)) : e; h = add(mul(cross(n, east), cos(H)), east, sin(H));
      } else this.poise.loose = true;
      this.gone[0] += went; this.gone[1] += up; a = this.#axes(n, h);
      if (straight) { const level = turned(firm ? add(add(mul(a.r, p.p[0]), a.v, p.p[1]), a.c, p.p[2]) : n, straight); a = this.#axes(level(n), level(h)); }                    // it straightens up about that spot, or else about the middle of the picture
    }
    this.#face(a.n, a.h);
  }

  /** Bring a place under a pixel, turning the globe by no more than this angle. */
  #carry(g, x, y, most = Infinity, rim = .92, round = Infinity) {
    for (let i = 0; i < 6 && most > 0; i++) {
      const u = this.#under(x, y, rim), { p } = u, a = this.#axes(), Z = this.#upright(), k = this.#firm(a, Z) * this.#stands(a, Z), { hand, use } = this.#lever(a, Z, u), sure = clamp(k * hand / use + 1 - k, 0, 1);              // beyond its pole the ground moves the other way, so there a turn can't put things right
      const right = (p[0] - dot(g, a.r)) / p[2] * sure, up = (dot(g, a.v) - p[1]) / p[2], far = Math.hypot(right, up), spin = Math.abs(right / use) * k, part = Math.min(1, most / far, spin ? round / spin : 1); if (far < 1e-11 || part < 1e-6) return; round -= spin * part; this.#roll(right * part, up * part, u, true); most -= far * part;
    }
  }

  /** The globe follows the finger, for as long as it moves. A sideways drag only turns it round its axis, and an upright one only tips it, so the view never climbs or sinks by itself. Close to the ground, where that makes hardly any difference, and near a pole, where the globe rolls freely, the spot that was grabbed is also kept exactly under the finger. */
  #follow(dx, dy, x, y) {
    const big = this.#big, near = smooth(900, 2600, big), rim = this.#rim(near), n = Math.min(16, Math.ceil(Math.hypot(dx, dy) / 10)), slow = Math.min(1, big / 192), loose = () => { const a = this.#axes(), Z = this.#upright(); return 1 - this.#firm(a, Z) * this.#stands(a, Z); }; let all = 0;
    if (!near && (slow < 1 || !loose())) this.held = null; else if (!this.held) { const u = this.#under(x - dx, y - dy, rim); if (u.b < rim) this.held = this.#place(u); }
    for (let i = 0; i < n; i++) { const k = 1 - (i + .5) / n, u = this.#under(x - dx * k, y - dy * k, rim), g = slow / u.p[2], s = u.move(dx / n, 0), t = u.move(0, dy / n), right = (s[0] + near * t[0]) * g, up = -(t[1] + near * s[1]) * g; this.#roll(right, up, u, !!this.held, Math.hypot(dx, dy) / n * (WHIRL + 4 / Math.max(192, big))); all += Math.hypot(right, up); }
    if (this.held && this.#under(x, y, rim).b >= rim) this.held = null; if (this.held) this.#carry(this.held, x, y, all * Math.max(.6 * near, 1.75 * loose()), rim, Math.hypot(dx, dy) * WHIRL);
  }

  /** A finger or the mouse takes hold here. On a globe it holds that spot of ground. The flat plate of orbits is only turned: its far half moves the other way, but the same swipe has to do the same thing wherever it begins, or it feels inverted. */
  grab(x, y) {
    this.spin = null; this.goal = null; this.drift = 0; this.rise = 0; this.past = []; this.held = null; this.looking = false; this.hand = [x, y, x, y]; if (this.sky || this.flight) return; if (this.looking = this.#away(x, y)) return; this.#tread(x, y); if (this.#plate) return; const u = this.#under(x, y); if (u.b < .92) this.held = this.#place(u);
  }
  /** Forget what was held: for the arrow keys, which push the view along. */
  loosen() { this.held = null; this.spin = null; this.rise = 0; this.looking = !this.sky && !this.flight && this.#away(this.width / 2, this.height / 2); }
  /** Has the camera turned so far away that what it circles is out of sight? Then a drag looks around instead of turning something nobody sees. */
  #away(x, y) { if (!this.pitch) return false; const { D, a } = this.#rig, half = Math.atan(Math.hypot(this.width, this.height) / 2 / this.f); return Math.abs(wrap(a)) > half + (this.#plate ? 0 : Math.asin(1 / D)) && this.#under(x, y).b > 1; }
  /** Look around by some pixels: what is seen comes along with the finger. */
  #look(dx, dy) { const k = 1 / this.f, s = Math.sin(this.leaning() + this.pitch); this.heading -= dx * k * (s < 0 ? -1 : 1) / Math.max(.34, Math.abs(s)); this.lean(dy * k); this.poise = null; }
  /** What a drag of 100 pixels does from here, at the strength that the visitor chose: how far it moves the ground, in km, and how far it turns the world, in degrees. */
  get reach() { const km = 100 * feel.turn * this.range / this.f, R = this.body().R; return { km, turn: this.#plate ? .32 * feel.turn / RAD : km / R / RAD, flat: this.#plate }; }
  /** Move by dx, dy; x, y: where the pointer is now; at: when that was. As it comes, the spot in the hand stays under it. With another strength of turning the globe follows a hand that moves so much more or less. */
  drag(dx, dy, x, y, at = performance.now()) {
    this.drift = 0; this.moved = 1; if (this.straighten) this.straighten.free = true; this.gone ??= [0, 0]; this.pushed ??= [0, 0]; this.pushed[0] += dx; this.pushed[1] += dy; const by = feel.turn, k = by / Math.max(192, this.#big);
    if (this.sky) { this.#glance(dx * by, dy * by); this.gone[0] += dx * by; this.gone[1] += dy * by; } else if (this.looking && !this.flight) { this.#look(dx * by, dy * by); this.gone[0] += dx * by; this.gone[1] += dy * by; } else if (this.flight) this.#steer(() => this.#roll(dx * by / 340, dy * by / 340)); else if (this.#plate) this.#roll(dx * by * .0032, dy * k); else if (x !== undefined) { const h = this.hand ??= [x - dx, y - dy, x - dx, y - dy]; h[0] += (x - h[2]) * by; h[1] += (y - h[3]) * by; h[2] = x; h[3] = y; this.#follow(dx * by, dy * by, h[0], h[1]); } else this.#roll(dx * k, dy * k);
    this.past.push([at, ...this.gone, ...this.pushed]); while (at - this.past[0][0] > 160) this.past.shift();
  }
  /** Let go: what was still moving glides on, at the speed it had, however fast that was. */
  fling(at = performance.now()) {
    const p = this.past, a = p[0], b = p.at(-1); this.past = []; this.held = null; if (p.length < 2 || at - b[0] > Math.max(50, 2.5 * (b[0] - a[0]) / (p.length - 1))) return;                         // it had come to rest under the finger
    const dt = Math.max(.012, (b[0] - a[0]) / 1000), keep = thrown(Math.hypot(b[3] - a[3], b[4] - a[4]) / dt); this.spin = keep ? [(b[1] - a[1]) / dt * keep, (b[2] - a[2]) / dt * keep] : null;
  }
  /** On the way to another place the hand turns the whole way: where it leads as well as where it came from, so the picture follows at once. */
  #steer(turn) { const f = this.flight, a = this.pose(this); turn(); this.landed = false; const b = this.pose(this), too = v => add(add(mul(b.n, dot(v, a.n)), b.h, dot(v, a.h)), b.right, dot(v, a.right)); f.from = Object.fromEntries(Object.entries(f.from).map(([k, v]) => [k, Array.isArray(v) ? too(v) : v])); }

  /** Zoom by a factor (below 1: closer), eased in over a few frames. at: a pixel whose spot of ground should stay where it is; without it the middle stays. now: at once, for fingers. */
  zoomBy(k, at = null, now = false) {
    this.drift = 0; this.moved = 1; if (this.sky) { const s = this.sky; if (!s.fov) return; s.move = null; s.goal = clamp((s.goal ?? s.fov) * k, .004, this.widest * 1.2); return; }
    const range = clamp((now || !this.goal ? this.range : this.goal.range) * k, this.closest(this.focus), this.farthest); if (!now && !this.flight) { if (at && !this.goal?.at) this.#tread(at.x, at.y); this.goal = { range, at }; return; } this.goal = null; if (!this.flight) { this.#closeIn(range, at); return; }
    const f = this.flight, C = f.from.C, q = Math.max(range / this.range, Math.min(1, 1.2 * this.body(f.start).R / len(C))); f.w0 *= q; f.from = { ...f.from, C: mul(C, q) }; this.range = range;                    // in flight the start of the way changes along with its end, so that this too is felt at once
  }
  /** By how much a whole globe may turn to keep a spot in place while the picture grows by k and moves by some pixels. Close to its edge it would take a wild swing, so there the spot may slip a little. */
  #swing(k, px = 0) { const big = this.#big; return big > 2600 ? Infinity : 1.4 * Math.abs(Math.log(k)) + 2 * px / Math.max(192, big); }
  #closeIn(range, at) {
    const u = at && !this.swing && this.#big > 40 ? this.#under(at.x, at.y) : null, g = u && u.b < .99 ? this.#place(u) : null, k = range / this.range; this.range = range; if (g) this.#carry(g, at.x, at.y, this.#swing(k));
    if (this.rise && k > 1 && Math.abs(this.lat) < this.rise) this.lat += (this.rise * (this.lat < 0 ? -1 : 1) - this.lat) * (1 - k ** -.9); if (k > 1) this.#letGo();
  }
  /** Let go while zooming: it eases to a stop. rate: how fast it went, as the logarithm of the distance, per second. */
  coast(rate, at = null) {
    if (this.flight || Math.abs(rate) < .15) return; const k = Math.exp(clamp(rate, -7, 7) / 10), s = this.sky; this.moved = 1; if (s) { if (s.fov) s.goal = clamp(s.fov * k, .004, this.widest * 1.2); } else this.goal = { range: clamp(this.range * k, this.closest(this.focus), this.farthest), at };
  }
  /** As close, or as far out, as it goes? */
  get limits() { if (this.sky) return [this.sky.fov <= .0041, this.sky.fov >= this.widest * 1.19]; const r = this.goal?.range ?? this.range; return [r <= this.closest(this.focus) * 1.002, this.focus === 'sun' && r >= this.farthest * .998]; }
  /** Two fingers: the ground between them stays between them while the picture grows, turns and moves along. */
  pinch(from, to, k, turn) {
    this.hand = null;
    if (this.sky) { this.zoomBy(k, null, true); this.drag(to.x - from.x, to.y - from.y); return; } const u = this.#big > 40 && !this.flight ? this.#under(from.x, from.y) : null, g = u && u.b < .99 ? this.#place(u) : null; this.zoomBy(k, null, true); if (turn) this.twist(turn); if (g) this.#carry(g, to.x, to.y, this.#swing(k, Math.hypot(to.x - from.x, to.y - from.y)) + 2 * Math.abs(turn)); else this.drag(to.x - from.x, to.y - from.y, to.x, to.y);
  }
  /** Turn the picture clockwise by this angle. What is upright on the screen turns with it. */
  twist(a) { const s = dot(this.#upright(), this.#axes().n); this.heading -= a; this.straighten = 0; this.moved = 1; const { n, h } = this.#axes(); this.poise = { axis: raised(h, n, s), loose: false }; }
  lean(a) {
    if (this.sky) return; const top = this.steepest(); this.tilt = clamp(this.tilt, 0, top); this.straighten = 0; this.moved = 1; if (a < 0) { const p = this.pitch + a > 1e-9 ? this.pitch + a : 0; a += this.pitch - p; this.pitch = p; if (p) return; }
    const t = this.pitch ? this.tilt : clamp(this.tilt + a, 0, top); a += this.tilt - t; this.tilt = t; if (a > 1e-9) { this.pitch += a; this.pitch -= Math.max(0, this.#rig.a - Math.PI); }                    // first round the spot in the middle, as far as that goes, then the head turns on, until it looks straight up
  }
  /** Upright again: north up, straight down. */
  level() { if (this.sky) { this.lookAgain(); return; } this.spin = null; this.looking = false; if (this.goal) this.goal.at = null; this.straighten = { t: 0, to: 0, left: wrap(this.heading), tilt: true, pace: 7 - 2.5 * Math.max(Math.abs(wrap(this.heading)), Math.abs(this.pitch)) / Math.PI }; this.moved = 1; }
  /** After turning the picture by hand to almost north up: exactly north up. */
  settle() { const w = Math.abs(wrap(this.heading)); if (!this.sky && w && w < .1) this.straighten = { t: 0, to: 0, left: wrap(this.heading), tilt: false, pace: 7 }; this.moved = 1; }

  // ---- which world the camera circles
  /** Make another world the one the camera circles, from where the camera is now; the picture then swings round to it. False if the scene would jump. */
  takeOver(name) {
    if (this.sky || this.flight || name === this.focus) return false; const p = this.swing ? this.now : this.pose(this), a = this.body().shown, b = this.body(name), C = [0, 1, 2].map(i => p.C[i] + a[i] - b.shown[i]), d = len(C), range = d - b.R;
    if (range < this.closest(name) || Math.abs(wideness(range) - wideness(this.range)) > .05) return false; const F = still(b), n = mul(C, 1 / d), v = into(F, n), roll = headingOf(F, n, p.up), up = b.outer > 1 && b.type !== 'hole' ? headingOf(F, n, [0, 0, 1]) : 0, off = Math.abs(wrap(roll - up)) / RAD;
    Object.assign(this, { focus: name, frame: 'space', lat: Math.asin(clamp(v[2], -1, 1)), lon: Math.atan2(v[1], v[0]), range, heading: off < 45 ? up : off > 135 ? up + Math.PI : roll, tilt: 0, pitch: 0, looking: false, goal: null, spin: null, held: null, poise: null, high: null, landed: false, lift: 0, tread: 0, straighten: 0, rise: name === 'sun' ? 34 * RAD : 0 });      // upright, or upside down, unless that would be a big turn
    const q = this.pose(this), sets = [[p.right, q.right], [p.up, q.up], [p.back, q.back]], m = (r, c) => sets.reduce((t, [o, n]) => t + o[r] * n[c], 0), w = [m(2, 1) - m(1, 2), m(0, 2) - m(2, 0), m(1, 0) - m(0, 1)], s = len(w) / 2, angle = Math.atan2(s, (m(0, 0) + m(1, 1) + m(2, 2) - 1) / 2);
    this.swing = s > 1e-7 ? { axis: mul(w, .5 / s), from: angle, t: 0 } : null; this.moved = 1; return true;
  }
  /** Something else takes the place of the world in the middle: the camera stays at the same spot in space and keeps looking the same way, whatever the size and the axis of the newcomer. */
  stay(change) {
    if (this.sky || this.flight) { change(); return; } const { C, right, back } = this.pose(this); change(); const b = this.body(), l = len(C), n = mul(C, 1 / l), h = cross(n, right), F = still(b), turned1 = Math.atan2(-dot(back, h), dot(back, n));
    [this.lat, this.lon, this.heading] = placed(into(F, n), into(F, h)); Object.assign(this, { frame: 'space', range: Math.max(l - this.#shape(b, n), this.closest(this.focus)), tilt: 0, pitch: turned1 > 1e-6 ? turned1 : 0, goal: null, spin: null, held: null, poise: null, high: null, landed: false, lift: 0, tread: 0, straighten: 0, drift: 0, moved: 1 });
  }
  /** Zooming out past the size of its orbit, a moon or a spacecraft gives way to its planet, and a planet to the Sun. */
  #letGo() {
    if (this.flight || this.focus === 'sun') return; const up = this.body().type === 'craft' ? this.body().ruler : PARENT[this.focus] ?? 'sun', a = this.body().shown, b = this.body(up).shown, orbit = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (this.range < Math.max(up === 'sun' ? Math.max(.5 * AU, orbit * 1.3) : orbit * 2.6, this.body().guest ? 2.3 * this.framing(this.focus) : 0)) return;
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
  /** A good place to look from: the whole world, with the Sun well round to one side, so that mountains and craters throw shadows and the edge of night is in view. */
  welcome(name) {
    const b = this.body(name), F = still(b), s = into(F, b.sun), lon = Math.atan2(s[1], s[0]);
    if (name === 'sun') { const w = this.room[0], h = this.height - this.inset[0] - this.inset[2], tall = clamp((h / w - .7) / .9, 0, 1), rim = (this.stage.squeezed ? 3.42 : 34) * AU, lat = (26 + 33 * tall) * RAD; return { focus: 'sun', frame: 'space', lon: -70 * RAD, lat, range: Math.max(rim * this.f / (w / 2), rim * Math.sin(lat) * this.f / (h / 2) * 1.02, b.guest ? 2.3 * this.framing(name) : 0) * 1.02, heading: 0, tilt: 0 }; }
    if (b.type === 'craft') return { focus: name, frame: 'space', range: this.framing(name) - b.R, ...this.stage.missions.look(name), heading: 0, tilt: 0 };
    if (b.type === 'hole') return { focus: name, frame: 'space', lon: this.clearSide(name, lon), lat: 5.5 * RAD, range: this.framing(name) - b.R, heading: 0, tilt: 0 };          // just above its disc, as in the film
    if (b.outer > 1) { const a = lon + 60 * RAD, la = b.as === 'uranus' ? clamp(Math.asin(s[2]) - 52 * RAD, -70 * RAD, 70 * RAD) : (s[2] < 0 ? -19 : 19) * RAD, n = out(F, [Math.cos(la) * Math.cos(a), Math.cos(la) * Math.sin(a), Math.sin(la)]); return { focus: name, frame: 'space', lon: a, lat: la, range: this.framing(name) - this.#shape(b, n), heading: headingOf(F, n, [0, 0, 1]), tilt: 0 }; }          // rings are shown as they really tip against the planets' plane
    const a = lon + 68 * RAD, la = 10 * RAD, n = out(F, [Math.cos(la) * Math.cos(a), Math.cos(la) * Math.sin(a), Math.sin(la)]); return { focus: name, frame: 'space', lon: a, lat: la, range: this.framing(name) - this.#shape(b, n), heading: 0, tilt: 0 };
  }

  /** anew: a stand-in has just come or gone here, so go by distance from the centre instead of height above the ground. */
  fly(target, { quick = false, anew = false } = {}) {
    this.leaveSky(); const to = { fixed: false, ...this.welcome(target.focus), ...(target.lat === undefined ? {} : { heading: 0 }), ...target }, busy = anew || this.flight || this.swing, from = busy && this.now ? this.now : this.pose(this), same = to.focus === this.focus && !anew, w0 = Math.max(same ? this.flight ? this.away : this.range : len(from.C), 1); this.drift = 0; this.spin = this.goal = this.held = this.swing = null; this.rise = this.straighten = 0;
    // whatever was moving goes on moving, and fades out along the way: no flight starts with a jolt
    const v = this.speed && performance.now() - this.speed.at < 150 ? this.speed : null, turn = v && !same ? len(v.turn) : 0, carry = v ? { axis: turn > 1e-4 ? mul(v.turn, 1 / turn) : [0, 0, 1], turn: Math.min(turn, 1.4), grow: clamp(v.grow, same ? 0 : -2.5, 2.5) } : null;
    this.flight = { to, from, start: this.focus, same, w0, s: 0, t: 0, quick, carry }; if (matchMedia('(prefers-reduced-motion: reduce)').matches) this.flight.t = 1e9; this.#adopt(to);
  }
  #adopt(s) { Object.assign(this, s); this.tilt = s.tilt ?? 0; this.pitch = s.pitch ?? 0; this.looking = false; this.poise = this.high = null; this.landed = false; this.lift = this.tread = 0; }

  #fly(dt) {
    const f = this.flight, end = this.pose(this), here = this.body().shown, there = this.body(f.start).shown, gap = [there[0] - here[0], there[1] - here[1], there[2] - here[2]]; let path, d0 = unit(f.from.C), d1 = unit(end.C);
    const angle = Math.acos(clamp(dot(f.same ? f.from.n ?? d0 : d0, f.same ? end.n : d1), -1, 1));
    if (f.same) path = rounded(glide(f.w0, this.range, Math.max(angle, 1e-6) * this.body().R), angle); else path = glide(f.w0, len(end.C), len(gap));
    const time = f.quick ? 1.1 : clamp(1.5 + path.length * .33, 1.9, 5.2); f.t += dt; const k = clamp(f.t / time, 0, 1), e = away(k); let [left, w] = path.at(path.length * e);
    if (k >= 1) { this.flight = null; return end; }
    const on = f.carry ? f.t * (1 - k) ** 3 : 0; if (on) w *= Math.exp(f.carry.grow * on);
    if (f.same) { const n = unit(swing(f.from.n, end.n, 1 - left)), way = between(n, f.from, end, e); this.away = w; return { C: add(mul(n, this.#foot(this.body(), n, w)), way.back, w), ...way, n }; }
    // the camera rides on an arc round the world it leaves and the one it nears, most of it on the way in, and turns from its first attitude to its last by the shortest way
    const arc = Math.acos(clamp(dot(d0, d1), -1, 1)), axis = arc > Math.PI - 1e-3 ? unit(add(f.from.up, d0, -dot(f.from.up, d0))) : arc < 1e-6 ? [0, 0, 1] : unit(cross(d0, d1)), ride = share => { const t = turned(axis, arc * share); return { right: t(f.from.right), up: t(f.from.up), back: t(f.from.back), dir: t(d0) }; };
    const last = ride(1), rest = turning(last, end), now = ride(e ** 1.5), own = unit(add(add(mul(now.right, rest.axis[0]), now.up, rest.axis[1]), now.back, rest.axis[2])), lean = turned(own, rest.angle * e), more = on ? turned(f.carry.axis, f.carry.turn * on) : v => v;
    const back = unit(more(lean(now.back))), up0 = more(lean(now.up)), rt = unit(cross(up0, back)), dir = more(now.dir); this.away = w; return { C: add(mul(dir, w), gap, left), back, right: rt, up: cross(back, rt), n: dir, h: up0 };
  }

  // ---- looking up from the ground
  /** How much sky bare eyes take in, in degrees across the shorter side of the free space, without stretching the far sides of a wide screen too much. */
  get widest() { const r = Math.min(...this.room) / 2; return 2 * Math.atan(r / Math.max(r / Math.tan(32 * RAD), this.width / 2 / Math.tan(50 * RAD))) / RAD; }
  /** Stand at a place and look at something. place: { name, lat, lon }. fov: how much sky the telescope takes in, in degrees. scope: use it straight away. az, alt: look that way with bare eyes instead. slip: how far beside the target the telescope points. */
  lookFromEarth(target, { place, fov = null, scope = false, az = null, alt = null, slip = null } = {}) {
    const was = this.sky, b = this.body(target), here = was && was.lat === place.lat && was.lon === place.lon; this.flight = this.goal = this.swing = this.spin = null; this.drift = 0; this.moved = 1;
    this.sky = { target, place, lat: place.lat, lon: place.lon, narrow: fov, fit: 3.2 * (b.outer > 1 ? 1.9 : 1), naked: !scope, az, alt, slip, off: [0, 0, 0], follow: az === null, fov: here ? was.fov : null, goal: null, gaze: here ? was.gaze : null, move: null, back: was?.back ?? this.state() }; if (here && was.gaze) this.#turn();
  }
  leaveSky() { if (!this.sky) return; const s = this.sky.back; this.sky = this.spin = null; this.#adopt(s); this.moved = 1; }
  /** How far beside its target the telescope points, sideways and upwards. */
  get slip() { const s = this.sky; return s?.right ? [dot(s.off, s.right), dot(s.off, cross(mul(s.gaze, -1), s.right))] : [0, 0]; }
  /** Pick up the telescope, or put it down again. */
  telescope(on) { const s = this.sky; if (!s || s.naked === !on) return; s.naked = !on; s.goal = null; if (on) s.off = [0, 0, 0]; else { s.az = s.alt = null; s.follow = true; } this.#turn(); }
  /** Look at the target again from wherever it now is: after a jump in time, or when the view was turned away. */
  lookAgain() { const s = this.sky; if (!s) return; s.off = [0, 0, 0]; s.az = s.alt = null; s.follow = true; s.goal = null; if (s.gaze) this.#turn(); }
  #turn() { const s = this.sky; this.spin = null; s.move = { from: s.gaze.slice(), w0: s.fov, t: 0, path: null }; this.moved = 1; }
  get zoom() { return this.sky?.fov ? Math.min(...this.room) / 2 / Math.tan(this.sky.fov / 2 * RAD) / this.f : 1; }
  /** Is the eyepiece in front of the eye? 0 to 1. */
  get scoped() { const s = this.sky; return s?.fov && !(s.naked && !s.move) ? smooth(.44, .2, s.fov / this.widest) : 0; }

  /** Beside a spacecraft, the camera keeps the planet it is passing (or the Sun) on the same side, unless that would make the sky spin. */
  #ride(dt) {
    if (this.fixed || this.body().level) { this.riding = null; return; } const b = this.body(), v = b.ruler === 'sun' ? b.sun : (w => [w.at[0] - b.at[0], w.at[1] - b.at[1], w.at[2] - b.at[2]])(this.stage.bodies[b.ruler]), a = Math.atan2(v[1], v[0]), key = b.name + b.ruler, was = this.riding, d = was?.key === key ? Math.atan2(Math.sin(a - was.a), Math.cos(a - was.a)) : 0; this.riding = { key, a };
    if (d && Math.abs(v[2]) < .85 * len(v) && Math.abs(d) < dt * 1.6) { this.lon += d; this.moved = 1; this.#along(d); }
  }

  #skyPose(dt) {
    const s = this.sky, e = this.body('earth'), t = this.body(s.target), { C, up, east, north } = stand(e.M, s.lat, s.lon), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)); for (let i = 0; i < 3; i++) C[i] += up[i] * .0017;
    const v = [0, 1, 2].map(i => t.at[i] - e.at[i] - C[i]), away = len(v), h0 = Math.asin(clamp(dot(v, up) / away, -1, 1)), h = h0 + lift(h0), az = Math.atan2(dot(v, east), dot(v, north)), way = (az, h) => add(mul(add(mul(north, Math.cos(az)), east, Math.sin(az)), Math.cos(h)), up, Math.sin(h)), d = way(az, h);
    const { widest } = this, px = Math.min(...this.room) / 2 / Math.tan(widest / 2 * RAD), [H, V] = this.room.map(l => 2 * Math.atan(l / 2 / px)), tele = Math.min(widest, s.narrow ?? clamp(2 * Math.asin(Math.min(1, t.R / away)) / RAD * s.fit, .004, 60)), up2 = h > -.01;
    if (s.az === null) { s.az = az; s.alt = h > .62 * V ? h - .27 * V : .3 * V; } else if (s.naked && s.follow && !s.move && up2) {                    // the land stays put and things cross the sky, but what you are watching is not lost from sight
      const a = wrap(az - s.az), side = .34 * H / Math.max(.2, Math.cos(h)), b = h - s.alt; if (Math.abs(a) > side) s.az += a - Math.sign(a) * side; if (b > .36 * V) s.alt += b - .36 * V; else if (b < -.3 * V && s.alt > .3 * V) s.alt = Math.max(.3 * V, s.alt + b + .3 * V);
    }
    if (s.slip) { const w = unit(cross(up, mul(d, -1))), u = cross(d, mul(w, -1)); s.off = add(mul(w, s.slip[0]), u, s.slip[1]); s.slip = null; }
    s.fov ??= s.naked ? widest : tele; let g = s.naked ? way(s.az, s.alt) : unit(add(d, s.off));
    if (s.move) {
      const m = s.move, end = s.naked ? widest : tele, far = Math.acos(clamp(dot(m.from, g), -1, 1)); m.path ??= glide(m.w0 * RAD, end * RAD, far); m.t += dt; const time = clamp(.5 + m.path.length * .3, .7, 3), k = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : clamp(m.t / time, 0, 1), ease = k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
      if (k >= 1) { s.move = null; s.fov = end; } else { const [left, w] = m.path.at(m.path.length * ease); g = unit(swing(g, m.from, left)); s.fov = w / RAD; } this.moved = 1;
    } else if (s.goal) {
      const left = Math.log(s.goal / s.fov), done = Math.abs(left) < .0015, was = s.fov; s.fov = done ? s.goal : was * Math.exp(left * (1 - Math.exp(-dt * EASE))); if (done) s.goal = null; this.moved = 1;
      if (s.fov < was && up2 && s.follow) g = unit(add(d, add(g, d, -1), (s.fov / was) ** 1.35));                    // zooming in draws the eye to what it is looking at
      if (s.naked && s.fov < .3 * widest && (s.follow ? up2 : dot(g, up) > .02)) s.naked = false; else if (!s.naked && s.fov > .46 * widest) { s.naked = true; s.follow = true; }
      if (s.naked) { s.alt = clamp(Math.asin(clamp(dot(g, up), -1, 1)), -.35, 1.553); s.az = Math.atan2(dot(g, east), dot(g, north)); } else s.off = add(g, d, -1);
    }
    s.gaze = g; Object.assign(s, { up, east, north, high: h / RAD, towards: (az / RAD + 360) % 360, away, near: Math.tan(32 * RAD) / Math.tan(s.fov / 2 * RAD), scope: this.scoped, looking: Math.atan2(dot(g, east), dot(g, north)) });
    const back = mul(g, -1), side = cross(up, back), l = len(side), right = l > 1e-3 ? mul(side, 1 / l) : s.right ?? east; s.right = right; return { C, back, right, up: cross(back, right) };
  }
  /** Turn the eyes, or push the telescope, by some pixels. */
  #glance(dx, dy) { const s = this.sky, k = 1 / this.f / this.zoom; if (!s.right) return; s.follow = false; s.move = null; if (s.naked) { s.az -= dx * k / Math.max(.34, Math.cos(s.alt)); s.alt = clamp(s.alt + dy * k, -.35, 1.553); } else s.off = add(add(s.off, s.right, -dx * k), cross(mul(s.gaze, -1), s.right), dy * k); }

  /** Is the camera on the move? */
  get busy() { return !!(this.flight || this.goal || this.spin || this.swing || this.straighten || this.sky?.move || this.sky?.goal); }

  /** Advance one frame and return the camera for the stage. */
  update(dt) {
    const [, r, b, l] = this.inset, goal = [(l - r) / 2, (this.top - b) / 2]; for (let i = 0; i < 2; i++) { const g = goal[i] - this.shift[i]; this.shift[i] += Math.abs(g) < .3 ? g : g * Math.min(1, dt * 9); if (Math.abs(g) >= .3) this.moved = 1; }
    if (this.goal && !this.flight && !this.sky) { const { range, at } = this.goal, left = Math.log(range / this.range), done = Math.abs(left) < .0015; if (done) this.goal = null; this.#closeIn(done ? range : this.range * Math.exp(left * (1 - Math.exp(-dt * EASE))), at); this.moved = 1; }
    const frame = { focus: this.focus, f: this.f, width: this.width, height: this.height, shift: this.shift, sky: null, skip: null };
    if (this.spin) {
      const [a, b] = this.spin, fast = Math.hypot(a, b), unit = this.sky || this.looking ? 1 : this.#plate ? 250 : Math.max(192, this.#big), { v, went } = coast(fast * unit, dt), far = fast ? went / unit / fast : 0, k = fast ? v / unit / fast : 0, on = () => this.#roll(a * far, b * far); if (this.sky) this.#glance(a * far, b * far); else if (this.flight) this.#steer(on); else if (this.looking) this.#look(a * far, b * far); else on();
      if (this.spin) this.spin = k > 0 ? this.spin.map(q => q * k) : null; this.moved = 1;
    }
    if (this.sky) { const p = this.#skyPose(dt); Object.assign(frame, p, { focus: 'earth', skip: 'earth', sky: this.sky, f: this.f * this.zoom }); this.wide = 0; this.C = p.C; return frame; }
    if (!this.flight) {
      if (this.drift) { this.lon += this.drift * dt; this.moved = 1; }
      const R = this.body().R; if (this.body().type === 'craft') this.#ride(dt); else if (this.focus !== 'sun') { if (this.range < R * 2.4) this.#reframe('ground'); else if (this.range > R * 3.2) this.#reframe('space'); }
      if (this.straighten) {
        const q = this.straighten, was = settling(q.t, q.pace), now = settling(q.t += dt, q.pace), k = now / was, end = now < 2e-3; if (q.free) { q.rate = (q.rate ?? 0) * Math.exp(-dt * 12); this.heading += q.rate * dt; } const before = this.heading; let left = wrap(this.heading - q.to); if (Math.abs(wrap(left - q.left)) > Math.PI / 2) { q.to += Math.PI; left = wrap(this.heading - q.to); }                    // dragged over a pole meanwhile: upright is now the other way up
        const own = Math.min(Math.abs(left), Math.abs(q.left)) * Math.sign(left);                    // it straightens what was crooked when it began, not what a glide over a pole adds. As soon as a hand drags, the hand has it, and this fades out
        if (!q.free) { q.left = end && Math.abs(left) < .05 ? 0 : own * k; this.heading = end && Math.abs(left) < .05 ? q.to : q.to + left - own + q.left; if (dt > 0) q.rate = wrap(this.heading - before) / dt; } if (q.tilt) { this.tilt = end ? 0 : clamp(this.tilt, 0, this.steepest()) * k; this.pitch = end ? 0 : this.pitch * k; } this.moved = 1; if (end) { this.straighten = 0; this.poise = null; }
      }
    }
    if (!this.flight && this.focus !== 'sun') { const least = this.closest(this.focus); if (this.range < least * .999) { this.range = Math.min(least, this.range + (least - this.range) * (1 - Math.exp(-dt * 9)) + least * 1e-4); if (this.goal?.range < least) this.goal = null; this.moved = 1; } }            // on leaving a famous place the maps get coarser, so the camera rises
    if (!this.flight) this.#level(dt);
    const p = this.flight ? this.#fly(dt) : this.pose(this); if (this.flight) this.moved = 1; else this.away = this.range;
    if (this.swing) { const { axis, from } = this.swing, angle = from * settling(this.swing.t += dt, 5.5), c = Math.cos(angle), s = Math.sin(angle), turn = v => add(add(mul(v, c), cross(axis, v), s), axis, dot(axis, v) * (1 - c)); for (const k of ['right', 'up', 'back']) p[k] = turn(p[k]); if (angle < 2e-4) this.swing = null; this.moved = 1; }
    if (dt > 0) { const was = this.speed, n = p.n ?? unit(p.C), w = this.away ?? this.range, same = was && was.focus === this.focus && was.flying === !!this.flight; this.speed = { focus: this.focus, flying: !!this.flight, n, w, at: performance.now(), turn: same ? mul(cross(was.n, n), 1 / dt) : [0, 0, 0], grow: same ? Math.log(w / was.w) / dt : 0 }; }
    this.now = p; this.C = p.C; this.wide = wideness(this.away ?? this.range); return Object.assign(frame, { clear: this.clear, C: p.C, back: p.back, right: p.right, up: p.up });
  }
}

/** 0 close to a world, where the scene has its true layout, to 1 far out, where it may be squeezed and enlarged. */
const wideness = range => smooth(Math.log(.03), Math.log(.35), Math.log(Math.max(range, 1) / AU));
/** How a flight spends its time: it gathers way gently, is fastest after two fifths, and takes the longest over settling at the end. */
const away = k => k * k * k * (20 - 45 * k + 36 * k * k - 10 * k * k * k);
/** The turn that takes one attitude to another: its angle, and its axis along the first one's right, up and back. */
function turning(a, b) {
  const A = [a.right, a.up, a.back], B = [b.right, b.up, b.back], m = (i, j) => dot(A[i], B[j]), t = m(0, 0) + m(1, 1) + m(2, 2), q = [1 + t, 1 + 2 * m(0, 0) - t, 1 + 2 * m(1, 1) - t, 1 + 2 * m(2, 2) - t], i = q.indexOf(Math.max(...q)), s = 2 * Math.sqrt(q[i]);
  let w = i ? 0 : s / 4, v = i ? [0, 0, 0] : [(m(2, 1) - m(1, 2)) / s, (m(0, 2) - m(2, 0)) / s, (m(1, 0) - m(0, 1)) / s]; if (i) { const [x, y, z] = [[0, 1, 2], [1, 2, 0], [2, 0, 1]][i - 1]; v[x] = s / 4; v[y] = (m(y, x) + m(x, y)) / s; v[z] = (m(z, x) + m(x, z)) / s; w = (m(z, y) - m(y, z)) / s; }
  if (w < 0) { w = -w; v = mul(v, -1); } const l = len(v); return { angle: 2 * Math.atan2(l, w), axis: l > 1e-9 ? mul(v, 1 / l) : [0, 0, 1] };
}
/** Attitude part-way between two poses over the same world, seen from the new spot n. */
function between(n, a, b, k) {
  // carried along the ground without turning, and turned evenly to the new heading on the way
  const flat = (h, n) => unit(add(h, n, -dot(h, n))), h1 = flat(swinging(a.n, b.n)(a.h), b.n), goal = flat(b.h, b.n), by = Math.atan2(dot(cross(h1, goal), b.n), dot(h1, goal)), h = turned(n, by * k)(flat(swinging(a.n, n)(a.h), n)), lean = p => Math.atan2(-dot(p.back, p.h), dot(p.back, p.n)), t = lean(a) + (lean(b) - lean(a)) * k, back = add(mul(n, Math.cos(t)), h, -Math.sin(t)), up = add(mul(h, Math.cos(t)), n, Math.sin(t));
  return { back, up, right: cross(up, back), h };
}
