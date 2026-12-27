// The stage: puts every world in its place for a moment in time and hands the drawing to the shaders.
//
// Two honest cheats, both switchable and both explained on the page. "Squeezed" distances pull the outer planets in
// so the whole system fits a screen; "enlarged" sizes keep far-off worlds from shrinking to nothing. Both fade away
// as the camera comes close, and light, shadows and eclipses are always worked out from the true places and sizes.
//
// Any world can be swapped for a stand-in from swaps.js. The stand-in takes over its place, not its light or its pull:
// it is drawn at its own true size, and whatever is far bigger than an orbit really does swallow the worlds inside it.
import * as THREE from 'three';
import { PLANETS, MOONS_OF, PARENT, AU, position, moonOffset, radii, orientation, orbitPeriod, along, loadCentury, ready } from '../../js/ephemeris.js';
import { WORLDS, strips } from '../../js/worlds.js';
import { civilJD } from '../../js/time.js';
import { Globe, shaper } from '../../js/globe.js';
import { makeAir, hasAir, airTop } from '../../js/air.js';
import * as glsl from '../../js/shaders.js';
import { material, fullScreen, pass } from '../../js/render.js';
import { RSUN, faceOf, glareOf } from '../../js/swaps.js';
import { Land } from '../../js/land.js';
import { FAR, Far } from '../../js/far.js';
import { HOW } from '../../js/graphics.js';
import { lift, covered } from '../../js/horizon.js';
import { Ground } from '../../js/ground.js';

export const NAMES = ['sun', ...PLANETS.flatMap(p => [p, ...(MOONS_OF[p] ?? [])])];
const TAU = Math.PI * 2, RAD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]);
const wrap = a => a - TAU * Math.round(a / TAU);
const linear = hex => new THREE.Color(hex);        // three turns the hex colour into linear light

/** Squeezed distance from the Sun: logarithmic, with Earth left at 1 AU. */
const SQUEEZE = .3, squeeze = r => AU * Math.log1p(r / AU / SQUEEZE) / Math.log1p(1 / SQUEEZE);

const TRAIL_BLEND = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true };
const ADD = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };

// ---------------------------------------------------------------- one world
class Body {
  /** name: its place in the solar system. guest: the stand-in from swaps.js that has taken the place of own, if any. */
  constructor(name, guest = null, own = null) {
    const as = guest ? guest.as ?? null : name;    // whose maps it wears; null for stars, far-off planets and black holes
    Object.assign(this, { name, guest, own, as, info: guest?.info ?? WORLDS[name], type: guest?.type ?? (name === 'sun' ? 'star' : 'world'), T: guest?.T ?? 5772, parent: PARENT[name] ?? null, roams: !!PARENT[as], radii: guest?.radii ?? radii(name) });
    this.R = this.radii[0]; this.mean = Math.cbrt(this.radii[0] * this.radii[1] * this.radii[2]);
    if (this.type === 'star') { this.face = faceOf(this.T); this.glow = glareOf(this.T); this.hue = this.T === 5772 ? [1, 1, 1] : this.glow; }
    this.outer = this.info.ringOuter ?? 1; this.within = this.grow = this.bend = null; this.holds = false;
    this.at = own?.at ?? [0, 0, 0]; this.shown = own?.shown ?? [0, 0, 0]; this.off = own?.off ?? [0, 0, 0]; this.sun = own?.sun ?? [1, 0, 0]; this.M = new Float64Array(9); this.x = this.y = this.z = this.px = this.dist = 0; this.E = 1; this.seen = 0; this.turn = 0; this.held = null; this.under = false;
    this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; this.group.visible = false;
  }
  get system() { return this.parent ?? this.name; }
  /** A place on the ground, at its real height where the ground is raised: point and straight up, in radii. */
  spot(lat, lon) { const p = this.shape(lat, lon), h = this.globe?.land ? this.globe.land.at(lat, lon) / this.R : 0; if (h) for (let i = 0; i < 3; i++) p[i] += p[i + 3] * h; return p; }
}

// ---------------------------------------------------------------- orbit lines
const HEAD = 24;
class Trail {
  constructor(name, slots, stage) {
    Object.assign(this, { name, slots, period: orbitPeriod(name), stage }); this.step = this.period / slots; this.ids = new Float64Array(slots + 1).fill(NaN); this.points = new Float64Array((slots + 1) * 3); this.count = slots + HEAD;
    this.data = new Float32Array((this.count + 1) * 4); this.buffer = new THREE.InstancedInterleavedBuffer(this.data, 4); this.buffer.setUsage(THREE.DynamicDrawUsage);
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
    g.setAttribute('a', new THREE.InterleavedBufferAttribute(this.buffer, 4, 0)); g.setAttribute('b', new THREE.InterleavedBufferAttribute(this.buffer, 4, 4)); g.instanceCount = this.count;
    this.uniforms = { ...stage.trailShared, colour: { value: linear(WORLDS[name].colour) }, alpha: { value: 1 } };
    this.mesh = new THREE.Mesh(g, material(glsl.trail, this.uniforms, { ...TRAIL_BLEND, side: THREE.DoubleSide })); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 90000; this.missing = false;
  }

  /** Refresh places along the last lap. budget limits the work done in one frame. */
  refresh(t, budget) {
    const { step, slots, ids, points } = this, last = Math.floor(t / step), tmp = [0, 0, 0]; let done = 0; this.missing = false;
    for (let i = 0; i <= slots && done < budget; i++) {
      const id = last - i, k = ((id % (slots + 1)) + slots + 1) % (slots + 1); if (ids[k] === id) continue;
      let when = id * step; if (!ready(when)) { if (when < t - 1 && this.name !== 'moon' && !PARENT[this.name]) { loadCentury(when).catch(() => {}); if (!ready(when + this.period)) { this.missing = true; continue; } when += this.period; } else { this.missing = true; continue; } }
      const p = along(this.name, when, tmp); if (!p) { this.missing = true; continue; }
      points[k * 3] = p[0]; points[k * 3 + 1] = p[1]; points[k * 3 + 2] = p[2]; ids[k] = id; done++;
    }
    return done;
  }

  /** Write the line relative to the camera, oldest point first. */
  fill(t, body, centre, cam, warp) {
    const { step, slots, ids, points, data } = this, last = Math.floor(t / step), tmp = [0, 0, 0], clear = body.R * body.E * (body.outer > 1 ? body.outer : 1); let o = 0;
    const put = (x, y, z, age) => {
      const k = warp ? warp(x, y, z) : 1, X = centre[0] + x * k - cam[0], Y = centre[1] + y * k - cam[1], Z = centre[2] + z * k - cam[2];
      const gap = Math.hypot(X - body.off[0], Y - body.off[1], Z - body.off[2]) / clear;
      data[o++] = X; data[o++] = Y; data[o++] = Z; data[o++] = (.24 + .76 * (1 - age) ** 1.6) * smooth(1.3, 5, gap);
    };
    for (let i = slots; i >= 0; i--) {
      const id = last - i, k = ((id % (slots + 1)) + slots + 1) % (slots + 1);
      const j = ids[k] === id ? k : -1; if (j < 0) { if (o) for (let q = 0; q < 4; q++, o++) data[o] = q === 3 ? 0 : data[o - 4]; else { data[0] = data[1] = data[2] = data[3] = 0; o = 4; } continue; }
      put(points[j * 3], points[j * 3 + 1], points[j * 3 + 2], Math.min(1, (t - id * step) / this.period));
    }
    const from = last * step;                      // the newest stretch, drawn finely right up to the world itself
    for (let i = 1; i <= HEAD; i++) { const when = from + (t - from) * i / HEAD, p = along(this.name, when, tmp); if (!p) break; put(p[0], p[1], p[2], (t - when) / this.period); }
    while (o < data.length) { data[o] = data[o - 4]; o++; }
    this.buffer.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- the whole scene
/** Press a world flatter along the upright, as the air does near the horizon. */
function squash(m, at, up, k) {
  const d = len(at), v = [0, 1, 2].map(i => at[i] / d), s = dot(up, v), u = [0, 1, 2].map(i => up[i] - v[i] * s), l = len(u) || 1, e = m.elements; for (let i = 0; i < 3; i++) u[i] /= l;
  for (let c = 0; c < 12; c += 4) { const a = (e[c] * u[0] + e[c + 1] * u[1] + e[c + 2] * u[2]) * (k - 1); for (let i = 0; i < 3; i++) e[c + i] += a * u[i]; }
}

export class Stage {
  constructor(picture, tiles, { index, rings, stars, shapes, redspot }) {
    Object.assign(this, { picture, tiles, index, ringData: rings, shapes, redspot, renderer: picture.renderer });
    this.scene = new THREE.Scene(); this.scene.matrixAutoUpdate = false; this.t = 0; this.wide = 1; this.rate = 0; this.guests = {}; this.wardrobe = new Map(); this.huge = false; this.real = this.flat = 0; this.whirl = 200; this.restless = false; this.how = HOW.medium; this.lands = {}; this.fars = Object.fromEntries(Object.keys(FAR).map(w => [w, new Far(w)])); tiles.fars = this.fars; for (const f of Object.values(this.fars)) f.onback = () => { this.restless = true; };
    this.options = { squeezed: true, enlarged: true, orbits: true, clouds: 'real', lamps: true, moons: true, fill: false, film: false };
    this.bodies = {}; for (const n of NAMES) { const b = this.bodies[n] = new Body(n); this.scene.add(b.group); } this.order = NAMES.map(n => this.bodies[n]);
    this.lens = { value: new THREE.Vector2(1, 1) }; this.shift = { value: new THREE.Vector2() }; this.exposure = 1;
    this.#sky(stars); this.#sunParts(); this.#dots();
    this.trailShared = { screen: { value: new THREE.Vector2() }, width: { value: 1.5 }, nearest: { value: 1 }, hiders: { value: 0 }, hider: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, hiderFar: { value: new Array(8).fill(0) }, hiderGhost: { value: new Array(8).fill(0) } };
    this.trails = {}; for (const n of NAMES) if (n !== 'sun') { const t = this.trails[n] = new Trail(n, PARENT[n] ? 144 : 288, this); this.scene.add(t.mesh); }
  }

  #sky(stars) {
    this.milky = fullScreen(material(glsl.milkyWay, { sky: { value: null }, turn: { value: new THREE.Matrix3() }, lens: this.lens, shift: this.shift, level: { value: 1 } })); this.milky.renderOrder = -1000; this.milky.visible = false; this.scene.add(this.milky);
    const bytes = s => Uint8Array.from(atob(s), ch => ch.charCodeAt(0)), short = s => new Int16Array(bytes(s).buffer), g = new THREE.BufferGeometry(), p = short(stars.position), m = short(stars.motion);
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(p, v => v / 32767), 3)); g.setAttribute('motion', new THREE.BufferAttribute(Float32Array.from(m, v => v * 1.1e-9), 3));
    g.setAttribute('mag', new THREE.BufferAttribute(Float32Array.from(bytes(stars.magnitude)), 1)); g.setAttribute('ci', new THREE.BufferAttribute(Float32Array.from(bytes(stars.colour)), 1));
    this.starPlaces = p; this.starNames = stars.names; this.starMag = bytes(stars.magnitude);
    this.starry = new THREE.Points(g, material(glsl.stars, { view: { value: new THREE.Matrix3() }, years: { value: 0 }, level: { value: 1 }, dpr: { value: 1 }, limit: { value: 6.8 }, lens: this.lens, shift: this.shift }, ADD)); this.starry.frustumCulled = false; this.starry.renderOrder = -900; this.scene.add(this.starry);
  }

  #granules() {
    const t = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 4 }); pass(this.renderer, material(glsl.granules, {}), t); this.renderer.setRenderTarget(null); return t.texture;
  }

  /** The body of a star or a far-off planet: a ball whose face is worked out in the shader. */
  #ball(b) {
    const g = b.guest, l = g?.look, v3 = v => ({ value: new THREE.Vector3(...v) }), u = b.uniforms = { reach: { value: new THREE.Vector2() }, slice: { value: new THREE.Vector2() }, eye: { value: new THREE.Vector3() }, level: { value: 1 }, time: { value: 0 } };
    if (b.type === 'star') { Object.assign(u, { detail: { value: 0 }, grain1: { value: .001 }, tint: { value: new THREE.Vector4(1, 1, 1, 1) }, coarse: { value: g?.coarse ?? 1 }, grains: { value: this.grains ??= this.#granules() } }); }
    else Object.assign(u, { sun: v3([1, 0, 0]), hueA: v3(l.a), hueB: v3(l.b), hueC: v3(l.c), ember: v3(l.ember), form: { value: new THREE.Vector4(l.kind, l.bands, l.land ?? 0, l.cover ?? 0) }, hot: { value: l.hot }, seed: { value: 3 + b.R % 97 / 9 }, fill: { value: 0 } });
    b.ball = new THREE.Mesh(this.sphere ??= new THREE.SphereGeometry(1, 128, 64), material(b.type === 'star' ? glsl.sunFace : glsl.strange, u, { depthTest: true, depthWrite: true })); b.ball.frustumCulled = false; b.ball.matrixAutoUpdate = false; b.group.add(b.ball);
  }

  #sunParts() {
    this.#ball(this.bodies.sun);
    this.glare = fullScreen(material(glsl.glare, { at: { value: new THREE.Vector3() }, size: { value: new THREE.Vector2() }, strength: { value: 1 }, disc: { value: .1 }, corona: { value: 0 }, reachPx: { value: 100 }, spin: { value: 0 }, part: { value: 1 }, veil: { value: new THREE.Vector3() }, hue: { value: new THREE.Vector3(1, .86, .66) } }, ADD));
    this.glare.geometry = new THREE.PlaneGeometry(2, 2); this.glare.frustumCulled = false; this.glare.renderOrder = 95000; this.scene.add(this.glare);
  }

  #dots() {
    const n = NAMES.length, g = new THREE.BufferGeometry(); this.dotAt = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.dotTint = new THREE.BufferAttribute(new Float32Array(n * 4), 4); this.dotAt.setUsage(THREE.DynamicDrawUsage); this.dotTint.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.dotAt); g.setAttribute('tint', this.dotTint); this.dots = new THREE.Points(g, material(glsl.dots, { dpr: { value: 1 } }, ADD)); this.dots.frustumCulled = false; this.dots.renderOrder = -800; this.scene.add(this.dots);
    const q = new THREE.BufferGeometry(); this.ghostAt = this.dotAt.clone(); this.ghostTint = this.dotTint.clone(); q.setAttribute('position', this.ghostAt); q.setAttribute('tint', this.ghostTint); this.ghosts = new THREE.Points(q, material(glsl.ghosts, { dpr: { value: 1 } }, TRAIL_BLEND)); this.ghosts.frustumCulled = false; this.ghosts.renderOrder = 90001; this.scene.add(this.ghosts);
  }

  // ---- stand-ins
  /** What stands in a world's place: the stand-in the visitor chose, even while it is hidden, or the world itself. */
  chosen(place) { return this.guests[place] ?? this.bodies[place]; }
  /** Are distances squeezed? Never beside something bigger than Mercury's distance would leave room for. */
  get squeezed() { return this.options.squeezed && !this.huge; }

  /** Let a stand-in take a world's place at its own size, or put the world itself back (null). glide: grow or shrink into it. */
  swap(place, guest = null, glide = true) {
    const now = this.chosen(place), own = now.own ?? now; if ((now.guest ?? null) === guest) return; const from = this.bodies[place] === now ? now.R * now.E : own.R; let b = own;
    if (guest) { const id = `${place}/${guest.key}`; b = this.wardrobe.get(id); if (!b) { b = new Body(place, guest, own); this.wardrobe.set(id, b); this.scene.add(b.group); } this.guests[place] = b; } else delete this.guests[place];
    b.grow = glide ? { from, at: performance.now() } : null; this.#cast(place, b); this.huge = Object.values(this.guests).some(g => g.R > .05 * AU); if (!glide) { this.real = this.huge ? 1 : 0; this.flat = this.pitted ? 1 : 0; }
  }
  #cast(place, b) { const old = this.bodies[place]; if (old === b) return; old.group.visible = false; old.globe?.hide(); Object.assign(b, { far: old.far, away: old.away, sunFar: old.sunFar, seen: old.seen }); this.bodies[place] = b; this.order = NAMES.map(n => this.bodies[n]); }
  /** Is there a black hole in the Sun's place that is big enough to bend the light of the planets? */
  get pitted() { const g = this.guests.sun; return g?.type === 'hole' && g.R > .05 * AU; }

  /** Fetch what it takes to draw black holes, the first time one is wanted. */
  async addHole() {
    if (this.hole) return; const kit = await (this.holeKit ??= import('../../js/hole.js').catch(e => { this.holeKit = null; throw e; })); if (this.hole) return;
    const h = new kit.Hole(this.renderer, { lens: this.lens, shift: this.shift, blend: TRAIL_BLEND, add: ADD }), t = new THREE.WebGLRenderTarget(1024, 512, { type: THREE.UnsignedByteType, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 8 });
    pass(this.renderer, material(glsl.streaks, {}), t); this.renderer.setRenderTarget(null); h.disc.material.uniforms.streaks.value = t.texture; h.attach(this.scene, this.starry); this.kit = kit; this.hole = h;
  }

  /** A camera inside something huge could not see out: hide it, and show the world whose place it took. */
  #tuck(cam) {
    const F = this.chosen(cam.focus).shown;
    for (const n in this.guests) {
      const g = this.guests[n], d = Math.hypot(...[0, 1, 2].map(i => (n === cam.focus ? 0 : g.shown[i] - F[i]) - cam.C[i])), inside = !g.grow && n !== cam.focus && d < (g.type === 'hole' ? 3.2 * g.guest.mass : g.R * 1.02);
      if (inside === (this.bodies[n] === g)) { this.#cast(n, inside ? g.own : g); if (inside) this.ontuck?.(g); }
    }
  }

  /** Which worlds lie inside a stand-in? */
  #swallow() {
    for (const n of NAMES) { this.bodies[n].within = null; this.bodies[n].holds = false; }
    for (const n in this.guests) { const g = this.bodies[n]; if (!g.guest || g.R < 2000) continue; const reach = g.R * Math.min(1, g.E) * (g.type === 'hole' ? .81 : 1); for (const b of this.order) if (b !== g && Math.hypot(b.shown[0] - g.shown[0], b.shown[1] - g.shown[1], b.shown[2] - g.shown[2]) < reach && !(b.within?.R > g.R)) { b.within = g; g.holds = true; } }
  }

  /** Light from the planets is bent on its way past a black hole in the Sun's place: find out where each of them is seen. */
  #bends(cam) {
    for (const n of PLANETS) this.bodies[n].bend = null; const g = this.bodies.sun; this.bent = null; if (g.type !== 'hole' || !this.pitted || !this.kit || this.flat * this.wide < .5) return;
    const { frameAt, sight } = this.kit, mass = g.guest.mass, F = this.chosen(cam.focus).shown, home = this.bodies[cam.focus].system, c = [0, 1, 2].map(i => ((cam.focus === 'sun' ? 0 : F[i] - g.shown[i]) + cam.C[i]) / mass), r = len(c), side = c[2] < 0 ? -1 : 1, th = Math.min(Math.PI / 2 - .0045, Math.max(.004, Math.acos(clamp(Math.abs(c[2]) / r, 0, 1)))), phi = Math.atan2(c[1], c[0]);
    const f = frameAt(this.filmed(g) ? .6 : g.guest.spin, r, th), co = Math.cos(th), si = Math.sin(th), cp = Math.cos(phi), sp = Math.sin(phi), R = [si * cp, si * sp, co * side], T = [co * cp, co * sp, -si * side], E = [-sp, cp, 0]; this.bent = f;
    for (const n of PLANETS) {
      const b = this.bodies[n]; if (n === home || b.within) { b.look = null; continue; } const X = (b.shown[0] - g.shown[0]) / mass, Y = (b.shown[1] - g.shown[1]) / mass, x = X * cp + Y * sp, y = Y * cp - X * sp, N = (b.look && sight(f, x, y, b.look)) ?? sight(f, x, y); b.look = N; if (!N) continue;
      const v = [X - c[0], Y - c[1], -c[2]], far = len(v); b.bend = [0, 1, 2].map(i => (far * (R[i] * N[0] + T[i] * N[1] + E[i] * N[2]) - v[i]) * mass);
    }
  }
  /** Gargantua the way the film shows it: spinning more slowly, and without the shifts of colour and brightness. */
  filmed(g) { return this.options.film && g?.guest?.key === 'gargantua'; }

  // ---- where everything is
  /** Work out true places, shown places and spins for time t. closeUp 0..1: 1 = no squeezing or enlarging. */
  locate(t, rate, dt, wide) {
    this.t = t; this.rate = rate; this.wide = wide; this.restless = false; const { bodies } = this, sun = bodies.sun, ease = (now, aim) => { const v = Math.abs(aim - now) < .003 ? aim : now + (aim - now) * Math.min(1, dt * 3.2); if (v !== aim) this.restless = true; return v; };
    this.real = ease(this.real, this.huge ? 1 : 0); this.flat = ease(this.flat, this.pitted ? 1 : 0); this.amount = this.options.squeezed ? wide * (1 - this.real) : 0; const lay = this.flat * wide;           // lay: the planets round a black hole are shown in the plane of its disc
    position('sun', t, sun.at); sun.shown[0] = sun.at[0]; sun.shown[1] = sun.at[1]; sun.shown[2] = sun.at[2];
    const off = [0, 0, 0];
    for (const p of PLANETS) {
      const b = bodies[p]; position(p, t, b.at); const h = [b.at[0] - sun.at[0], b.at[1] - sun.at[1], b.at[2] - sun.at[2]], r = len(h), k = this.pull(r);
      b.far = r; if (lay > 0) { const z = h[2] * (1 - lay), s = Math.sqrt((r * r - z * z) / (h[0] * h[0] + h[1] * h[1])); h[0] *= s; h[1] *= s; h[2] = z; } for (let i = 0; i < 3; i++) b.shown[i] = sun.shown[i] + h[i] * k;
      for (const m of MOONS_OF[p] ?? []) { const c = bodies[m]; moonOffset(m, t, off); c.away = len(off); for (let i = 0; i < 3; i++) { c.at[i] = b.at[i] + off[i]; c.shown[i] = b.shown[i] + off[i]; } }
    }
    for (const n of NAMES) if (n !== 'sun') { const b = bodies[n]; let r = 0; for (let i = 0; i < 3; i++) { b.sun[i] = sun.at[i] - b.at[i]; r += b.sun[i] ** 2; } r = b.sunFar = Math.sqrt(r); for (let i = 0; i < 3; i++) b.sun[i] /= r; }
    for (const n of NAMES) this.#spin(bodies[n], t, rate, dt);
    for (const n in this.guests) { const g = this.guests[n], b = bodies[n]; if (b !== g) { g.far = b.far; g.away = b.away; g.sunFar = b.sunFar; this.#spin(g, t, rate, dt); } }
    this.missions?.locate(t, this);
  }

  /** How much a distance from the Sun is squeezed right now. */
  pull(r) { return this.amount > 0 ? (squeeze(r) / r) ** this.amount : 1; }
  /** How far from the Sun something is shown in the wide view (km). */
  reach(r) { return this.squeezed ? squeeze(r) : r; }

  /** Which way a world is turned. When days fly past faster than the eye can follow, it holds the same time of day. */
  #spin(b, t, rate, dt) {
    if (!b.as) {                                   // stars, far-off planets and black holes stand upright on the plane of the planets
      const step = b.type === 'hole' ? 0 : (t - (b.lastT ?? t)) / (b.guest.days ?? .6); b.lastT = t; if (Math.abs(step) < .2) b.angle = ((b.angle ?? 0) + step) % 1; const c = Math.cos(TAU * b.angle), s = Math.sin(TAU * b.angle), M = b.M; M[0] = c; M[1] = s; M[3] = -s; M[4] = c; M[8] = 1; b.paused = false; return;
    }
    const alone = b.name === 'sun', length = b.info.solarDay; if (alone && b.guest && length && Math.abs(rate) * 2.4 > length) t = b.heldAt ??= t; else b.heldAt = null;
    const M = orientation(b.as, t, b.M); let extra = 0;
    if (b.as === 'jupiter') extra = this.spotLongitude(t) * Math.PI / 180 - 38.2 * Math.PI / 180;   // carry the cloud map along with the drifting Great Red Spot
    const winds = b.as === 'venus' && !b.under, day = winds ? 4.5 : length, fast = day && Math.abs(rate) * 2.4 > day && !b.roams; b.paused = !!fast;
    if (winds) extra = b.swept = fast ? b.swept ?? 0 : -wrap(TAU * ((t / 4.4) % 1)) + wrap(TAU * ((t / 243.0187) % 1));                                   // its cloud tops race round in about 4.4 days, far faster than the ground
    if (day && !b.roams && !alone) {
      const lon = Math.atan2(M[3] * b.sun[0] + M[4] * b.sun[1] + M[5] * b.sun[2], M[0] * b.sun[0] + M[1] * b.sun[1] + M[2] * b.sun[2]);
      if (fast) { if (b.held === null) b.held = lon - b.turn; b.turn = wrap(lon - b.held); } else { b.held = null; if (b.turn) { b.turn = wrap(b.turn) * Math.exp(-dt * 4); if (Math.abs(b.turn) < 1e-5) b.turn = 0; } }
    }
    const a = extra + b.turn; if (a) { const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 3; i++) { const x = M[i], y = M[3 + i]; M[i] = c * x + s * y; M[3 + i] = c * y - s * x; } }
  }

  /** East longitude of the Great Red Spot (System III): measured on Hubble's yearly maps 2015-2025, carried on at the same drift elsewhere. */
  spotLongitude(t) {
    const k = this.redspot.track, n = k.length; let i = 0; while (i < n - 2 && t > k[i + 1][0]) i++;
    if (t < k[0][0]) { const s = (k[4][1] - k[0][1]) / (k[4][0] - k[0][0]); return k[0][1] + s * (t - k[0][0]); }
    return k[i][1] + (k[i + 1][1] - k[i][1]) * (t - k[i][0]) / (k[i + 1][0] - k[i][0]);
  }

  // ---- arranging the picture
  /** Everything seen from this camera. cam: {focus, C, right, up, back, f, width, height, shift, sky} */
  arrange(cam) {
    this.cam = cam; this.#tuck(cam); this.#swallow(); this.#bends(cam); const { bodies, options } = this, F = bodies[cam.focus].shown, icon = (options.enlarged && !cam.sky ? 1 : 0), now = performance.now(), giant = Math.max(0, ...Object.values(this.guests).map(g => g.R > .05 * AU && this.bodies[g.name] === g ? g.px ?? 0 : 0)) / Math.min(cam.width, cam.height), modest = 1 - .55 * smooth(.05, .11, giant);   // beside a giant, the planets are enlarged less
    const { right, up, back, f, width: W, height: H } = cam;
    if (bodies.sun.type !== 'star') { const s = bodies.sun, v = [0, 1, 2].map(i => .75 * back[i] - .5 * right[i] + .4 * up[i]), l = len(v); for (let i = 0; i < 3; i++) s.sun[i] = v[i] / l; s.sunFar = AU; }                   // nothing lights a stand-in for the Sun, so a lamp hangs over the visitor's shoulder
    for (const n of NAMES) {
      const b = bodies[n], bend = b.bend ?? bodies[b.parent]?.bend; for (let i = 0; i < 3; i++) b.off[i] = (n === cam.focus ? 0 : b.shown[i] - F[i]) - cam.C[i] + (bend ? bend[i] : 0);
      if (cam.sky && n !== 'earth') this.#raise(b, cam.sky.up); const d = b.dist = len(b.off), z = b.z = -dot(b.off, back); b.x = W / 2 + cam.shift[0] + f * dot(b.off, right) / z; b.y = H / 2 + cam.shift[1] - f * dot(b.off, up) / z;
      const px = b.truePx = d > b.R ? f * b.R / Math.sqrt(d * d - b.R * b.R) : 1e9; let least = b.info.icon * icon * clamp(Math.min(W, H) / 420, 1, 1.5) * (b.guest ? 1 : modest), show = 1;
      if (b.parent) {
        const p = bodies[b.parent], orbit = f * b.away / Math.max(p.dist, 1); show = options.moons || cam.focus === n || cam.focus === b.parent ? smooth(17, 30, orbit) : 0; if (cam.focus === n) show = 1; if (cam.sky) show = n === 'moon' || n === cam.sky.target ? 1 : smooth(9, 18, orbit);
        const room = (b.away - p.R * p.E) * .22 * f / Math.max(d, 1); least = Math.min(least, room);                        // never let a swollen moon touch its planet
        if (Math.abs(this.rate) * .7 > orbitPeriod(n) && cam.focus !== n) show = 0;                                           // too fast to follow: leave only its orbit
      }
      if (b.guest || !b.parent && (cam.focus !== n || n === 'sun')) least *= smooth(.02, .6, this.wide);
      b.E = Math.max(1, least / px); if (b.grow) { const age = now - b.grow.at, k = smooth(0, 1500, age), size = b.grow.from * (b.R / b.grow.from) ** k; b.E *= Math.min(size, .6 * d) / b.R; this.restless = true; if (age > 7000 || age > 1500 && .6 * d > b.R) b.grow = null; }           // while the camera pulls back, a huge one never grows past it
      b.px = px * b.E; b.seen = z > 0 || d < b.R * b.E * b.outer * 1.5 ? show : 0; if (b.within) { b.E = 1; b.px = 3.4; if (b.within.type === 'hole') b.seen = 0; }
      b.near = d - b.R * b.E; if (cam.sky && n !== 'earth' && b.high < -.4 - Math.asin(Math.min(1, b.R * b.outer / d)) / RAD) b.seen = 0;
    }
    this.missions?.arrange(cam, F); this.#hidden();
  }

  /** Seen from the ground, the air lifts everything a little, most of all near the horizon, where it also squashes the Sun. high: how far up it then stands, in degrees. */
  #raise(b, up) {
    const v = b.off, d = len(v), h = Math.asin(clamp(dot(v, up) / d, -1, 1)), k = lift(h), side = [0, 1, 2].map(i => v[i] / d - up[i] * Math.sin(h)), l = len(side) || 1, c = Math.cos(h + k) / l, s = Math.sin(h + k); for (let i = 0; i < 3; i++) v[i] = d * (side[i] * c + up[i] * s);
    b.high = (h + k) / RAD; b.flat = b.high > 20 ? 1 : 1 + (lift(h + .002) - lift(h - .002)) / .004;
  }

  /** How much of the Sun's disc this camera can see. */
  #hidden() {
    const s = this.bodies.sun, d = s.dist, u = s.off.map(v => v / d), r = s.R * s.E / d; let clear = 1, most = 0; this.veil = null; if (s.type !== 'star' || s.within) { this.sunClear = 0; return; }
    for (const n of NAMES) {
      const b = this.bodies[n]; if (n === 'sun' || b.within || b.dist > d || b.seen <= 0 || n === this.cam.skip) continue; const R = Math.asin(Math.min(1, b.R * b.E / b.dist)), a = Math.acos(clamp(dot(b.off, u) / b.dist, -1, 1)), k = covered(r, R, a);
      clear *= 1 - k; if (k > most) { most = k; this.veil = { b, far: R / r }; }
    }
    this.sunOpen = clear; this.sunClear = this.cam.sky ? clear * smooth(-.35, .8, s.high) : clear;             // sunOpen: without what the horizon hides
  }

  /** Screen place of a point given relative to a world's centre (km, world axes). Null when behind the camera. */
  project(b, v) {
    const { right, up, back, f, width: W, height: H, shift } = this.cam, x = b.off[0] + v[0], y = b.off[1] + v[1], z = b.off[2] + v[2], depth = -(x * back[0] + y * back[1] + z * back[2]); if (depth <= 0) return null;
    return [W / 2 + shift[0] + f * (x * right[0] + y * right[1] + z * right[2]) / depth, H / 2 + shift[1] - f * (x * up[0] + y * up[1] + z * up[2]) / depth, depth];
  }

  // ---- giving each world its body
  #layers(list) { return list.map(l => { const i = this.index[l.folder]; const n = l.kind === 'n'; return { ...l, single: l.single || n, top: this.sharpest(l.folder, n ? 'n' : 'c'), blank: n ? this.tiles.level[strips(i) - 2] : this.tiles.blank }; }); }

  /** Whatever the graphics level changes about a globe. */
  #finish(b, look, base) {
    const { how } = this, layers = this.#layers(look.layers), id = layers.find(l => l.slot === 'slopes')?.folder, facts = this.index[id], defines = { ...base }; let land = null;
    if (defines.AIR) defines.STEPS = how.air; if (how.plain) defines.PLAIN = 1; if (how.near && defines.RINGS) defines.RINGLIGHT = 1; if (how.still) defines.KEEN = 1;
    if (how.land && facts?.h) { defines.LAND = 1; land = this.lands[id] ??= new Land(this.renderer, this.tiles, id, facts, { km: b.R, polar: b.radii[2] / b.R, level: !!b.info.level, strips: strips(facts), onheights: () => this.onlife?.() }); if (!land.places && this.index[id].deep) land.setPlaces(this.places[id], this.index[id].deep); }
    const far = how.far && this.fars[b.as] && look.layers[0].folder === b.as ? this.fars[b.as] : null; far?.begin(); if (land) land.far = far;
    return { layers, defines, land, far, grid: how.grid, deepest: (b.R > 2000 ? 6 : 5) + (land && how.finest ? 1 : 0), thrifty: this.thrifty && !land };
  }
  /** The deepest maps there are for this world on this level. */
  sharpest(folder, kind = 'c') { const i = this.index[folder]; return (this.how.finest || this.how.far) && i.best?.[kind] || (kind === 'c' ? Math.min(i.c, this.how.maps) : i.n ?? 0); }
  /** Best uses maps that are too big for some places this page lives in. Where they are missing, it does without. */
  async #findFinest() {
    if (this.finest !== undefined) return; this.finest = null; let list = {}; try { const r = await fetch('finest/index.json'); if (r.ok) list = await r.json(); } catch { /* not here */ }
    this.finest = Object.keys(list).length > 0; for (const [n, best] of Object.entries(list)) if (this.index[n]) this.index[n].best = best; if (this.finest && (this.how.finest || this.how.far)) this.restyle(this.how); this.onfinest?.();
  }
  /** Famous places with sharper maps of their own, for the levels that raise the ground. */
  async findPlaces() {
    this.places = {}; try { const r = await fetch('places/index.json'); if (!r.ok) return; for (const [id, q] of Object.entries(await r.json())) (this.places[q.world] ??= []).push({ id, ...q }); } catch { return; /* not here */ }
    for (const [w, list] of Object.entries(this.places)) { const deep = { c: Math.min(...list.map(q => q.from[0])), n: Math.min(...list.map(q => q.from[1])) }; this.index[w].deep = deep; this.lands[w]?.setPlaces(list, deep); } this.restless = true;
  }
  /** Can sharp squares of this world be fetched from elsewhere just now? */
  reaches(b) { const look = b.under && b.info.under || b.info; return !!this.how.far && look.layers?.[0].folder === b.as && !!this.fars[b.as]?.alive; }
  /** Will this world's ground be raised on this level? Known before any of it has loaded. */
  raised(b) { const look = b.under && b.info.under || b.info, f = look.layers?.find(l => l.slot === 'slopes')?.folder; return !!(this.how.land && this.index[f]?.h); }
  /** Draw everything another way from now on. */
  restyle(how) {
    this.how = how; if (how.finest || how.far) this.finding ??= this.#findFinest(); if (how.land) this.placing ??= this.findPlaces(); for (const b of new Set([...Object.values(this.bodies), ...this.wardrobe.values(), ...Object.values(this.bodies).map(q => q.own).filter(Boolean)])) for (const k of Object.values(b.kept ?? {})) { k.globe.redo(this.#finish(b, k.built, k.defines)); if (k.shell) { k.shell.material.defines = { STEPS: how.shell }; k.shell.material.needsUpdate = true; } b.folder = null; }
    if (!how.land) { for (const l of Object.values(this.lands)) l.dispose(); this.lands = {}; } this.restless = true;
  }

  #build(b) {
    const under = b.under && b.info.under, look = b.built = under || b.info, layers = this.#layers(look.layers), slopes = layers.find(l => l.slot === 'slopes'), airy = look.ground === 'air';
    if (b.globe) { b.globe.hide(); b.group.remove(b.globe.group); }
    if (b.kept?.[look.layers[0].folder]) { Object.assign(b, b.kept[look.layers[0].folder]); b.group.add(b.globe.group); return; }
    const u = { reach: { value: new THREE.Vector2() }, slice: { value: new THREE.Vector2() }, eye: { value: new THREE.Vector3() }, sun: { value: new THREE.Vector3() }, sunSize: { value: .005 }, squash: { value: b.radii[2] / b.R }, gain: { value: 1 }, km: { value: b.R }, bounce: { value: 1 }, shineHue: { value: new THREE.Vector3(.82, .92, 1) }, keen: this.keen ??= { value: 0 }, turnOf: this.turnOf ??= { value: 0 }, tint: { value: new THREE.Vector3(1, 1, 1) }, shine: { value: new THREE.Vector4() }, fill: { value: 0 },
      shades: { value: 0 }, shade: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, shadeAir: { value: [0, 0, 0, 0] } };
    const defines = {}; if (slopes) { defines.SLOPES = strips(this.index[slopes.folder]); u.slopeMax = { value: this.index[slopes.folder].slope }; }
    if (airy) { defines.AIR = 1; defines.CLEAR = (look.clear ?? 1).toFixed(2); } else if (look.ground === 'dust') defines.DUST = 1; else { defines.CLOUDTOPS = 1; defines.LIMB = look.limb.toFixed(2); }
    if (airy || b.info.haze) { b.air ??= makeAir(this.renderer, b.as, RSUN / b.sunFar); if (airy) Object.assign(u, b.air); }
    if (b.as === 'earth') { defines.EARTH = 1; Object.assign(u, { seasons: { value: 0 }, july: { value: this.tiles.blank }, monthA: { value: this.tiles.blank }, monthB: { value: this.tiles.blank }, monthMix: { value: 0 }, cloudsOn: { value: 1 }, lampsOn: { value: 1 }, cloudHeight: { value: 6 / 6378 }, weather: { value: this.tiles.blank }, fluff: { value: this.tiles.blank }, film: { value: 0 }, fine: { value: 0 }, deep: { value: 0 }, whirls: { value: 0 }, whirlMap: { value: null }, ...Object.fromEntries(['whirlAt', 'whirlX', 'whirlY'].map(k => [k, { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }])) }); }
    if (b.as === 'jupiter') { defines.BELT = 1; u.belt = { value: 0 }; } if (b.as === 'mars') { defines.DUSTY = 1; Object.assign(u, { dustMap: { value: this.tiles.blank }, dusty: { value: 0 }, fluff: { value: this.tiles.blank } }); }
    if (this.ringData[b.as]) { b.rings ??= this.#rings(b); if (b.as === 'saturn') { defines.RINGS = 1; u.ringMap = b.rings.uniforms.ringMap; u.ringSpan = b.rings.uniforms.ringSpan; u.ringLight = b.rings.uniforms.ringLight; u.ringShine = { value: b.rings.uniforms.ringGain.value }; } }
    const lumps = b.info.lumpy ? this.shapes[b.as] : null; b.shape = shaper({ radii: b.radii, kind: b.info.level ? 'level' : 'centre', lumps });
    b.uniforms = u; b.globe = new Globe({ tiles: this.tiles, shape: b.shape, shared: u, ...this.#finish(b, look, defines) }); b.group.add(b.globe.group);
    b.shell = null; if ((airy || b.info.haze) && hasAir(b.as)) {
      const s = { ...b.air, reach: u.reach, slice: u.slice, eye: u.eye, sun: u.sun, squash: u.squash, airGlow: { value: b.info.haze ? 5 : 1 } }, g = new THREE.SphereGeometry(1, 96, 48); g.rotateX(Math.PI / 2); g.scale(1, 1, b.radii[2] / b.R); const k = (1 + airTop(b.as)) * 1.004; g.scale(k, k, k);
      b.shell = new THREE.Mesh(g, material(glsl.shell, s, { ...TRAIL_BLEND, side: THREE.BackSide, depthTest: true, defines: { STEPS: this.how.shell } })); b.shell.frustumCulled = false; b.shell.matrixAutoUpdate = false; b.globe.group.add(b.shell);
    }
    (b.kept ??= {})[look.layers[0].folder] = { uniforms: u, globe: b.globe, shell: b.shell, built: look, defines };
  }

  #rings(b) {
    const d = this.ringData[b.as], N = 4096; let inner, outer; const map = new Uint8Array(N * 4), way = new Uint8Array(N * 4);
    if (d.colour) {
      const get = k => Uint8Array.from(atob(d[k]), ch => ch.charCodeAt(0)), col = get('colour'), back = get('back'), fwd = get('forward'), unlit = get('unlit'), clear = get('clear'); inner = d.inner; outer = d.outer;
      for (let i = 0; i < N; i++) { for (let k = 0; k < 3; k++) map[i * 4 + k] = col[i * 3 + k]; map[i * 4 + 3] = clear[i]; way[i * 4] = back[i]; way[i * 4 + 1] = fwd[i]; way[i * 4 + 2] = unlit[i]; way[i * 4 + 3] = 255; }
    } else {                                       // narrow dark rings: spread each over the texels it covers
      inner = Math.min(...d.rings.map(r => r[1] - r[2] / 2)) - 400; outer = Math.max(...d.rings.map(r => r[1] + r[2] / 2)) + 400; const step = (outer - inner) / N, hide = new Float64Array(N);
      for (const [, r, w, depth] of d.rings) for (let i = Math.floor((r - w / 2 - inner) / step); i <= (r + w / 2 - inner) / step; i++) { const a = inner + i * step, part = Math.max(0, Math.min(a + step, r + w / 2) - Math.max(a, r - w / 2)) / step; hide[i] += part * (1 - Math.exp(-depth)); }
      for (let i = 0; i < N; i++) { map[i * 4] = map[i * 4 + 1] = map[i * 4 + 2] = 225; map[i * 4 + 3] = Math.round(255 * (1 - hide[i])); const v = Math.min(255, 255 * hide[i]); way[i * 4] = v; way[i * 4 + 1] = v; way[i * 4 + 2] = v * .5; way[i * 4 + 3] = 255; }
    }
    const texture = a => { const x = new THREE.DataTexture(a, N, 1, THREE.RGBAFormat); x.magFilter = THREE.LinearFilter; x.minFilter = THREE.LinearMipmapLinearFilter; x.generateMipmaps = true; x.anisotropy = 1; x.needsUpdate = true; return x; };   // one-dimensional, so plain mipmaps filter it exactly
    const u = { ringMap: { value: texture(map) }, ringLight: { value: texture(way) }, ringSpan: { value: new THREE.Vector2(inner / b.R, outer / b.R) }, ringGain: { value: d.colour ? .66 : .11 } };
    const g = new THREE.RingGeometry(inner / b.R * .998, outer / b.R * 1.002, 256, 1); return { uniforms: u, geometry: g, inner: inner / b.R, outer: outer / b.R };
  }

  setUnder(name, on) { const b = this.bodies[name]; if (b.under === on) return; b.under = on; b.stale = true; }

  // ---- dressing the picture for one frame
  dress(now) {
    const { cam, bodies, scene, picture, options } = this, { f, width: W, height: H, right, up, back, shift } = cam, dpr = picture.dpr, F = f * dpr, camera = picture.camera;
    camera.matrix.set(right[0], up[0], back[0], 0, right[1], up[1], back[1], 0, right[2], up[2], back[2], 0, 0, 0, 0, 1); camera.matrixWorldNeedsUpdate = true;
    const nudge = this.nudge ?? [0, 0], sx = 2 * (shift[0] + nudge[0] / dpr) / W, sy = -2 * (shift[1] + nudge[1] / dpr) / H; if (this.turnOf) { this.turnOf.value = this.nudge ? nudge[2] : 0; this.keen.value = this.nudge ? -.7 : 0; } camera.projectionMatrix.set(2 * f / W, 0, -sx, 0, 0, 2 * f / H, -sy, 0, 0, 0, -1, -2, 0, 0, -1, 0);
    this.lens.value.set(W / 2 / f, H / 2 / f); this.shift.value.set(sx, sy); const ex = picture.exposure = this.exposure, eyes = this.eyes = cam.sky ? (this.ground ??= new Ground(this.renderer, scene, this.lens, this.shift, ADD)).update(this, cam, dpr) : null; if (!eyes) this.ground?.hide();

    // sky and stars (cos and sin of Earth's tilt turn the drawing's frame into the star map's)
    const cb = Math.cos(23.4392911 * Math.PI / 180), sb = Math.sin(23.4392911 * Math.PI / 180), eq = v => [v[0], cb * v[1] - sb * v[2], sb * v[1] + cb * v[2]], a = eq(right), b2 = eq(up), c = eq(back);
    this.milky.material.uniforms.turn.value.set(a[0], b2[0], c[0], a[1], b2[1], c[1], a[2], b2[2], c[2]); this.milky.material.uniforms.level.value = (eyes ? .12 * eyes.faint : .17) / ex;
    if (!this.milkyMap) { const t = this.tiles.get('sky.webp', 30, { wrap: true, keep: true }); if (t) this.milky.material.uniforms.sky.value = this.milkyMap = t; } const pit = this.pit = this.#dressHole(now, ex, F); this.milky.visible = !!this.milkyMap && !pit; this.starry.visible = !pit;
    const su = this.starry.material.uniforms; su.view.value.set(...right, ...up, ...back); su.years.value = this.t / 365.25; su.level.value = (eyes?.dark ?? 1) / ex; su.dpr.value = dpr; su.limit.value = eyes ? Math.min(6.7, eyes.limit) : 6.7;

    // which worlds are drawn as globes, far to near
    const list = []; for (const n of NAMES) { const b = bodies[n]; const on = b === pit || b.type !== 'hole' && b.seen > .02 && !b.within && b.px > .75 && n !== cam.skip && (b.dist < b.R * b.E * b.outer * 1.6 || (b.z > 0 && Math.abs(b.x - W / 2) < W / 2 + b.px * b.outer * 1.3 + 4 && Math.abs(b.y - H / 2) < H / 2 + b.px * b.outer * 1.3 + 4)); b.group.visible = on; if (on) list.push(b); else if (b.globe) b.globe.hide(); }
    if (this.missions) list.push(...this.missions.close()); list.sort((p, q) => q.near - p.near); list.forEach((b, i) => this.#dressBody(b, i, list.length, now, F, ex)); this.drawn = list;
    this.#dressSun(ex); this.#dressDots(ex, dpr); this.#dressTrails(dpr, ex); this.missions?.dress(ex, dpr); this.edges?.dress(ex, dpr);
    if (this.sunlife?.spotMesh) { const s = bodies.sun.shown, o = bodies[cam.focus].shown; this.sunlife.space(this.t, this.rate, { on: options.sunstorms !== false && !bodies.sun.guest && !cam.sky && (cam.focus === 'sun' || this.wide > .02), order: 94000, ex, centre: [0, 1, 2].map(k => s[k] - o[k] - cam.C[k]), pull: r => this.pull(r), near: cam.focus === 'sun' ? 1 : this.wide }); } scene.updateMatrixWorld(true);
  }

  /** Bend the whole sky round a black hole, if there is one and it is near enough for that to show. Returns the hole. */
  #dressHole(now, ex, F) {
    this.gassy = false; const h = this.hole, { cam } = this, b = this.order.find(q => q.type === 'hole'), g = b?.guest, mass = b && g.mass * b.E, on = !!(h && b && !b.within && this.milkyMap) && cam.f * Math.sqrt(4 * mass / b.dist) > 1.5; h?.show(on); this.picture.develop.uniforms.bloomMix.value = on && this.filmed(b) ? .085 : .05; if (!on) return null;
    const film = this.filmed(b), dt = Math.min(.1, (now - (this.holeSeen ?? now)) / 1000), busy = now - (this.holeAt ?? -1e9) < 200; this.holeSeen = now; if (h.look(b.off.map(v => -v / mass), cam, film ? .6 : g.spin, busy)) this.holeAt = now; if (busy) this.restless = true;                // a coarse table while the camera moves, a fine one once it rests
    const pixel = 1 / F, s = h.sky.material.uniforms, u = h.disc.material.uniforms; h.shared.pixel.value = pixel; s.sky.value = this.milkyMap; s.level.value = (this.eyes ? .12 * this.eyes.faint : .17) / ex; for (const m of h.stars) { m.uniforms.years.value = this.t / 365.25; m.uniforms.level.value = (this.eyes?.dark ?? 1) / ex; m.uniforms.dpr.value = this.picture.dpr; m.uniforms.limit.value = this.eyes ? Math.min(6.7, this.eyes.limit) : 6.7; }
    // the gas goes round as fast as it really does on the page's clock, up to a speed that eyes can follow
    const pace = Math.abs(this.rate) * 86400 / (g.mass / 299792.458), gassy = g.disc && b.px > 6; this.whirl += pace && !this.calm ? Math.sign(this.rate) * Math.min(pace, 18) * dt : 0; const a = Math.floor(this.whirl / 700), c = Math.floor(this.whirl / 700 + .5), seed = k => ((k * 7.31) % 9 + 9) % 9; u.turnAt.value.set(this.whirl - 700 * a, this.whirl + 350 - 700 * c, seed(a), seed(c + .5));
    if (g.disc) { h.glow(g.heat); u.heat.value = g.heat; u.span.value.set(...g.disc); } else u.span.value.set(1e7, 2e7); u.shifts.value = film ? 0 : 1; u.level.value = 1 / ex; this.gassy = gassy && pace > 0 && !this.calm; u.ways.value = 0; return b;
  }

  /** The planets' paths round a black hole, drawn by the light that bends round it. */
  #ways(level, ex, dpr) {
    const h = this.hole, u = h.disc.material.uniforms, sun = this.bodies.sun, mass = sun.guest.mass, D = h.paths.image.data; u.ways.value = PLANETS.length; u.pathWidth.value = 1.35 * dpr;
    PLANETS.forEach((n, i) => {
      const tr = this.trails[n], b = this.bodies[n], hue = tr.colour ??= linear(WORLDS[n].colour), last = Math.floor(this.t / tr.step), key = `${last}/${mass}`; tr.refresh(this.t, 200); if (tr.way !== key && !tr.missing) {
        const P = tr.points; let a0 = 0, r0 = 0; for (let j = 0; j <= tr.slots; j++) { const x = P[j * 3], y = P[j * 3 + 1], r1 = Math.hypot(x, y, P[j * 3 + 2]) / mass, a1 = Math.atan2(y, x) / TAU * 256; if (j) { const turn = a1 - a0 - 256 * Math.round((a1 - a0) / 256), lo = Math.ceil(Math.min(a0, a0 + turn)), hi = Math.floor(Math.max(a0, a0 + turn)); for (let k = lo; k <= hi; k++) D[i * 256 + (k % 256 + 256) % 256] = r0 + (r1 - r0) * (turn ? (k - a0) / turn : 0); } a0 = a1; r0 = r1; }
        tr.way = key; h.paths.needsUpdate = true;
      }
      const x = b.shown[0] - sun.shown[0], y = b.shown[1] - sun.shown[1], strong = tr.way && !b.within ? (this.cam.focus === n ? .34 : .13) * (1 - this.wide) + .85 * this.wide : 0; u.pathHue.value[i].set(hue.r / ex, hue.g / ex, hue.b / ex, strong * level * .8); u.pathAt.value[i] = Math.atan2(y, x); u.pathGap.value[i] = Math.min(.6, 1.4 * b.R * b.E / Math.hypot(x, y));
    });
  }

  #dressBody(b, i, n, now, F, ex) {
    if (b.type === 'craft') { this.missions.dressOne(b, i * 10, [1 - (i + 1) / n, 1 - i / n]); return; } if (b.type === 'hole') { this.hole.disc.renderOrder = i * 10; return; } if (b.type !== 'world') { if (!b.ball) this.#ball(b); } else if (!b.globe || b.stale) { b.stale = false; this.#build(b); }
    const { cam, bodies } = this, M = b.M, k = b.R * b.E, u = b.uniforms, o = b.off;
    b.group.matrix.set(M[0] * k, M[3] * k, M[6] * k, o[0], M[1] * k, M[4] * k, M[7] * k, o[1], M[2] * k, M[5] * k, M[8] * k, o[2], 0, 0, 0, 1);
    if (cam.sky && b.flat < .998) squash(b.group.matrix, o, cam.sky.up, b.flat);
    const eye = [-(M[0] * o[0] + M[1] * o[1] + M[2] * o[2]) / k, -(M[3] * o[0] + M[4] * o[1] + M[5] * o[2]) / k, -(M[6] * o[0] + M[7] * o[1] + M[8] * o[2]) / k];
    const size = k * Math.max(b.outer, b.as === 'earth' ? 1.06 : 1.02) * 1.01, gap = Math.max(b.dist - k, k * 1e-5), near = cam.clear && b.name === cam.focus ? Math.max(.08, Math.min(gap * .55, cam.clear * .35)) : b.outer > 1 && b.dist < size ? k * .002 : Math.max(gap * .55, b.z - size), far = Math.max(b.dist + size, near * 1.5);
    u.reach.value.set(near, far); u.slice.value.set(1 - (i + 1) / n, 1 - i / n); u.eye.value.set(...eye);
    if (b.type === 'star') { b.ball.renderOrder = i * 10; this.#dressStar(b, now, ex); const l = b.guest ? null : this.sunlife; if (l) { if (!l.spotMesh) { const { hiders, hider, hiderFar } = this.trailShared; l.attach(b, { hiders, hider, hiderFar }); this.scene.add(l.cloudGroup); } const show = this.options.sunstorms !== false; if (show && b.px > 24) l.load('data/spots.json', () => this.onlife?.()); l.face(this.t, this.rate, i * 10, show && b.px > 24, b.px); } return; }
    const s = b.sun, sun = [M[0] * s[0] + M[1] * s[1] + M[2] * s[2], M[3] * s[0] + M[4] * s[1] + M[5] * s[2], M[6] * s[0] + M[7] * s[1] + M[8] * s[2]], size0 = RSUN / b.sunFar; u.sun.value.set(...sun);
    const look = b.built, own = this.eyes ? Math.min(this.exposeFor(b.name), this.eyes.gain * (AU / b.sunFar) ** 2) * this.eyes.dark * this.eyes.boost(b.high) : this.exposeFor(b.name), auto = (own / ex) ** (cam.sky || cam.focus === 'sun' ? 1 : this.wide); if (b.type === 'planet') { b.ball.renderOrder = i * 10; u.level.value = auto; u.fill.value = cam.sky ? 0 : Math.max(.13 * this.wide, this.options.fill ? .16 : 0); u.time.value = (now / 9000) % 1e4; return; } u.sunSize.value = size0; u.gain.value = this.index[b.folder ?? look.layers[0].folder].gain * auto; u.fill.value = cam.sky ? 0 : Math.max(.13 * this.wide, this.options.fill ? .16 : 0);   // in the wide view a faint fill light keeps night sides from vanishing
    this.#shadows(b, u, size0);
    if (b.as === 'earth') this.#seasons(b, u); u.bounce.value = 1 / auto; if (b.name === 'moon' && !b.guest && !bodies.earth.guest) this.#earthshine(b, u); else if (this.how.near && b.parent && look.ground === 'dust' && !b.guest && !bodies[b.parent].guest) this.#planetshine(b, u); else u.shine.value.w = 0; if (b.as === 'jupiter') this.#clouds(b, u); if (b.as === 'mars') this.#dust(b, u);
    // the edges of the view, in the globe's own frame, decide which patches are worth drawing
    const { f, width: W, height: H, shift, right, up, back } = cam, edge = (v, q, sign) => { const w = [sign * v[0] - back[0] * q, sign * v[1] - back[1] * q, sign * v[2] - back[2] * q], l = len(w), p = [(M[0] * w[0] + M[1] * w[1] + M[2] * w[2]) / l, (M[3] * w[0] + M[4] * w[1] + M[5] * w[2]) / l, (M[6] * w[0] + M[7] * w[1] + M[8] * w[2]) / l]; return [...p, -(p[0] * eye[0] + p[1] * eye[1] + p[2] * eye[2])]; };
    const planes = [edge(right, (W / 2 + shift[0]) / f, 1), edge(right, (W / 2 - shift[0]) / f, -1), edge(up, (H / 2 - shift[1]) / f, 1), edge(up, (H / 2 + shift[1]) / f, -1)];
    b.globe.update(eye, planes, f * this.picture.full * (this.sharpness ?? 1), now, b.px < 90, sun, this.resting); for (const p of b.globe.shown) p.mesh.renderOrder = i * 10 + 2 + p.rank * .01;          // the nearest first, so that nothing behind it has to be coloured in
    if (b.globe.land) { const p = [...b.globe.shown].filter(q => q.L); if ((p.length || b.globe.needs.length) && b.globe.land.serve(p, b.globe.needs, sun, size0, now, { fine: this.how.land, budget: this.how.work * (this.resting ? 4 : (b.globe.behind ? 2 : 1) * Math.min(1, this.picture.quality)), fancy: this.how.glow, veiled: b.as === 'venus' })) this.restless = true; }
    if (b.shell) { b.shell.renderOrder = i * 10 + 2.95; b.shell.visible = !b.under && b.px > 14 && !this.#covers(eye, b); }                    // after the ground, so that only what stands up past its edge is worked out
    if (b.name === 'earth' && !b.guest && this.storms) { if (!u.whirlMap.value) { const map = this.tiles.get('clouds/storms.webp', 20, { colour: false, keep: true, single: true }); if (map) u.whirlMap.value = map; } this.storms.update(b, this.t, this.rate, { on: this.options.storms !== false && b.px > 60, film: this.weather?.real && u.film.value > 0 && this.cloudy, order: i * 10 + 3, high: Math.max(100, b.dist - b.R), ex, dpr: this.picture.dpr }); }
    if (b.name === 'earth' && !b.guest && this.nature) this.nature.update(b, this.t, this.rate, now / 1000, { on: this.options.nature !== false && b.px > 40, order: i * 10 + 3, ex, f: F, blend: TRAIL_BLEND });
    if (b.name !== 'earth' && !b.guest && this.elsewhere) this.elsewhere.update(b, this.t, this.rate, now / 1000, { on: this.options.nature !== false && b.px > 40, order: i * 10 + 3, ex, f: F, blend: TRAIL_BLEND, add: ADD, fluff: this.fluff ?? this.tiles.blank });
    if (b.name === 'earth' && !b.guest && this.craft) this.craft.update(b, this.t, this.rate, { on: this.options.craft !== false && b.px > (this.marked ? 3 : 26) && !cam.sky, swarm: this.options.swarms, order: i * 10 + 6, ex, dpr: this.picture.dpr, mark: this.marked, busy: c => this.missions?.riding(c) });
    if (b.name === 'earth' && !b.guest && this.aurora && this.fluff) { const a = this.aurora; if (!a.mesh) a.attach(b, ADD); a.mesh.visible = this.options.auroras !== false && b.px > 30 && a.inView(this.t, sun, eye, planes); if (a.mesh.visible) { u.fluff.value = this.fluff; a.mesh.renderOrder = i * 10 + 4; a.update(this.t, Math.min(.1, (now - (a.last ?? now)) / 1000), this.rate, this.calm, sun, ex); if (!this.calm && this.rate) this.gassy = true; a.last = now; } }
    if (b.rings) {
      if (!b.ringMesh) { const r = b.rings.uniforms; b.ringMesh = new THREE.Mesh(b.rings.geometry, material(glsl.ring, { ...r, reach: u.reach, slice: u.slice, eye: u.eye, sun: u.sun, squash: u.squash, sunSize: u.sunSize, shades: u.shades, shade: u.shade, shadeAir: u.shadeAir }, { ...TRAIL_BLEND, side: THREE.DoubleSide, depthTest: true })); b.ringMesh.frustumCulled = false; b.ringMesh.matrixAutoUpdate = false; b.group.add(b.ringMesh); b.ringBase = r.ringGain.value; }
      b.rings.uniforms.ringGain.value = b.ringBase * auto; b.ringMesh.renderOrder = i * 10 + 5;
    }
  }

  /** Does the ground of this world fill the whole view, right into the corners? */
  #covers(eye, b) {
    const { f, width: W, height: H, shift, right, up, back } = this.cam, M = b.M, far = eye[0] ** 2 + eye[1] ** 2 + eye[2] ** 2; if (far > 9) return false;
    for (const x of [-W / 2 - shift[0], W / 2 - shift[0]]) for (const y of [-H / 2 + shift[1], H / 2 + shift[1]]) { const d = [0, 1, 2].map(k => right[k] * x + up[k] * y - back[k] * f), l = len(d), q = [0, 3, 6].map(k => (M[k] * d[0] + M[k + 1] * d[1] + M[k + 2] * d[2]) / l), t = dot(q, eye); if (t >= 0 || far - t * t > .975) return false; } return true;
  }

  /** Other worlds standing between this one and the Sun. */
  #shadows(b, u, size) {
    const { bodies } = this, family = [b.system, ...(MOONS_OF[b.system] ?? [])], found = [];
    for (const n of family) {
      const c = bodies[n]; if (n === b.name || c.within || c.type === 'star' || c.type === 'hole') continue; const v = [c.at[0] - b.at[0], c.at[1] - b.at[1], c.at[2] - b.at[2]], along = dot(v, b.sun); if (along <= 0) continue;
      const miss = Math.sqrt(Math.max(0, dot(v, v) - along * along)), reach = c.R + b.R * (b.rings ? b.outer : 1) + along * size * 1.1; if (miss < reach) found.push([miss / reach, c, v]);
    }
    found.sort((p, q) => p[0] - q[0]); const M = b.M, n = Math.min(4, found.length); u.shades.value = n;
    for (let i = 0; i < n; i++) { const [, c, v] = found[i]; u.shade.value[i].set((M[0] * v[0] + M[1] * v[1] + M[2] * v[2]) / b.R, (M[3] * v[0] + M[4] * v[1] + M[5] * v[2]) / b.R, (M[6] * v[0] + M[7] * v[1] + M[8] * v[2]) / b.R, c.mean * (c.as === 'earth' ? 1.012 : 1) / b.R); u.shadeAir.value[i] = c.as === 'earth' ? .03 : 0; }
    // share of the Sun still seen from five spots on this world, for setting the exposure
    b.light = 1; if (n) { const side = Math.abs(b.sun[2]) < .9 ? [-b.sun[1], b.sun[0], 0] : [1, 0, 0], q = len(side), e = side.map(x => x / q * b.R * .62), w = [b.sun[1] * e[2] - b.sun[2] * e[1], b.sun[2] * e[0] - b.sun[0] * e[2], b.sun[0] * e[1] - b.sun[1] * e[0]]; let sum = 0;
      for (const k of [[0, 0, 0], e, w, e.map(x => -x), w.map(x => -x)]) { let l = 1; for (let i = 0; i < n; i++) { const [, c, v] = found[i], p = [v[0] - k[0], v[1] - k[1], v[2] - k[2]], d = len(p); l *= 1 - covered(size, c.mean / d, Math.acos(clamp(dot(p, b.sun) / d, -1, 1))); } sum += l / 5; } b.light = sum; }
  }

  /** Clouds with real depth are a long program, so it is only made when clouds stay on the way down, and in the background. */
  #thicken(globe) {
    if (globe.defines.THICK || globe.thickening) return; const more = { THICK: 1, BEAMS: 1, BANKSTEPS: 22 }, first = [...globe.built][0]; if (!first || !this.picture.main) return; globe.thickening = true;
    const { mesh } = first, trial = new THREE.Mesh(mesh.geometry, material(glsl.surface, mesh.material.uniforms, { defines: { ...globe.defines, ...more }, depthTest: true, depthWrite: true })), stand = new THREE.Scene().add(trial), was = this.renderer.getRenderTarget(); this.renderer.setRenderTarget(this.picture.main); const done = this.renderer.compileAsync(stand, this.picture.camera); this.renderer.setRenderTarget(was);
    done.catch(() => {}).then(() => { globe.thickening = false; if (this.how.thick && globe.built.size) globe.redefine(more); setTimeout(() => trial.material.dispose(), 3e3); this.onlife?.(); });
  }

  #seasons(q, u) {
    const T = this.tiles, year = 2000 + this.t / 365.2425, m = ((((year % 1) + 1) % 1) * 12 - .5 + 12) % 12, i = Math.floor(m), file = k => { k = (k % 12) + 1; return k === 7 ? 'earth/c0.webp' : `earth/m${String(k).padStart(2, '0')}.webp`; }, get = (p, w) => T.get(p, w, { wrap: true });
    const j = get('earth/c0.webp', 40), a = get(file(i), 20), b = get(file(i + 1), 12); u.monthMix.value = b ? m - i : 0; if (j && (a || b)) { u.july.value = j; u.monthA.value = a ?? b; u.monthB.value = b ?? a; u.seasons.value = 1; } else { u.seasons.value = 0; u.july.value = u.monthA.value = u.monthB.value = T.blank; }
    const high = q.dist - q.R, mode = this.options.clouds, on = this.cloudy = mode === 'always' || mode === 'real' && !!this.weather?.covers(this.t);         // real: only on dates with satellite pictures
    const near = this.how.thick && (this.options.stay || this.keepClouds); if (near) this.#thicken(q.globe); const deep = near && q.globe.defines.THICK ? 1 - smooth(4500, 9000, high) : 0, thin = this.options.stay || this.keepClouds && deep > .9 ? 1 : this.keepClouds ? .22 + .78 * smooth(Math.log(1100), Math.log(5200), Math.log(Math.max(high, 1))) : smooth(Math.log(5200), Math.log(17000), Math.log(Math.max(high, 1)));   // clouds clear on the way down, to show the ground, unless you are following a storm or want them to stay
    if (this.weather && on) { this.weather.update(this.t, this.rate); if (this.weather.on) { u.weather.value = this.weather.target.texture; u.fluff.value = this.fluff; u.film.value = Math.min(1, u.film.value + .06); u.fine.value = 1 - smooth(7000, 22000, high); u.deep.value = deep; } }
    q.globe.still = u.film.value > .99 || !on && u.cloudsOn.value < .01 ? 'clouds' : null;               // the still picture of clouds is only for browsers that cannot play the film
    { const aim = on ? thin : 0, gap = aim - u.cloudsOn.value; u.cloudsOn.value = Math.abs(gap) < .004 ? aim : u.cloudsOn.value + gap * .18; if (!u.cloudsOn.value) u.deep.value = 0; }                    // clouds that have faded away cost nothing any more
     const lit = clamp((year - 1880) / 136, 0, 1); u.lampsOn.value = this.options.lamps ? lit ** 1.7 * .9 : 0;   // street lighting spreads after 1880
  }

  /** Jupiter wears the Hubble map taken nearest to the date: one a year or so from 2015. */
  #clouds(b, u) {
    const k = this.redspot.track, years = this.redspot.maps; let i = 0; while (i < k.length - 1 && this.t > (k[i][0] + k[i + 1][0]) / 2) i++;
    if (b.folder !== years[i]) { b.folder = years[i]; b.globe.setLayers(this.#layers([{ ...b.built.layers[0], folder: b.folder }])); } u.belt.value = this.elsewhere?.belt(this.t) ?? 0;
  }

  /** Dust storms on Mars, from spacecraft that measured the dust in its air. */
  #dust(b, u) {
    const e = this.elsewhere; if (!e || b.px < 30) return; if (!e.dust) e.loadDust(() => this.onlife?.()); const how = e.dustAt(civilJD(this.t) - 2451545); if (!how) return;
    u.dustMap.value = e.dust.image; u.fluff.value = this.fluff ?? this.tiles.blank; u.dusty.value += ((this.options.nature !== false && this.fluff ? 1 : 0) - u.dusty.value) * .2;
  }

  #earthshine(b, u) {
    const e = this.bodies.earth, v = [e.at[0] - b.at[0], e.at[1] - b.at[1], e.at[2] - b.at[2]], d = len(v), w = v.map(x => x / d), M = b.M, full = (1 - dot(w, e.sun)) / 2;   // how full Earth looks from the Moon
    u.shine.value.set(M[0] * w[0] + M[1] * w[1] + M[2] * w[2], M[3] * w[0] + M[4] * w[1] + M[5] * w[2], M[6] * w[0] + M[7] * w[1] + M[8] * w[2], .012 * full);
  }

  /** Light from the planet next door on a moon's night side, as strong as it really is: the planet's reflecting power, its size in the moon's sky, and how full it looks from there. */
  #planetshine(b, u) {
    const e = this.bodies[b.parent], v = [e.at[0] - b.at[0], e.at[1] - b.at[1], e.at[2] - b.at[2]], d = len(v), w = v.map(x => x / d), M = b.M, a = Math.acos(clamp(-dot(w, e.sun), -1, 1)), full = (Math.sin(a) + (Math.PI - a) * Math.cos(a)) / Math.PI, c = linear(e.info.colour), l = .2126 * c.r + .7152 * c.g + .0722 * c.b;
    u.shine.value.set(M[0] * w[0] + M[1] * w[1] + M[2] * w[2], M[3] * w[0] + M[4] * w[1] + M[5] * w[2], M[6] * w[0] + M[7] * w[1] + M[8] * w[2], e.info.p * (e.R / d) ** 2 * full + (e.rings && e.as === 'saturn' ? this.#ringshine(e, w) * (e.R / d) ** 2 : 0)); u.shineHue.value.set(c.r / l, c.g / l, c.b / l);
  }

  /** What Saturn's rings add to that: nothing for the moons that circle in their plane, a good deal for Iapetus. w: from the moon to Saturn. */
  #ringshine(e, w) {
    const pole = [e.M[6], e.M[7], e.M[8]], up = -dot(w, pole), sun = dot(e.sun, pole), U = Math.abs(up), S = Math.max(Math.abs(sun), .001), area = e.rings.outer ** 2 - e.rings.inner ** 2; return area * U * (up * sun > 0 ? .75 : .12) * S / (S + U);
  }

  /** A star's face. filter: as if a dark solar filter slid in when it fills the view. */
  #dressStar(b, now, ex) {
    const u = b.uniforms, filter = this.eyes?.filter ?? smooth(22, 85, b.px), g = b.guest; u.level.value = (9 * (1 - filter) + .80 * filter / (this.eyes?.through ?? 1)) / ex; u.detail.value = smooth(50, 240, b.px) * (g?.crisp ?? 1); u.tint.value.set(...b.face.map((v, i) => b.hue[i] + (v - b.hue[i]) * filter), 1 + .55 * filter); { const big = g?.coarse ?? 1, dt = Math.min(.1, (now - (b.boiled ?? now)) / 1000); b.boiled = now; if (!this.calm) b.gas = (b.gas ?? 40) + Math.sign(this.rate) * Math.min(Math.abs(this.rate) * 86400 * .0027 / big, .16 / Math.sqrt(big)) * dt; u.time.value = ((b.gas ?? 40) % 1e4 + 1e4) % 1e4; }        // a bubble of gas on the Sun lasts about ten minutes, on a giant star far longer u.grain1.value = 1 / this.cam.f / this.picture.dpr; if (b.px > 330 && !this.calm && this.rate) this.gassy = true;
  }

  /** The light that the star in the Sun's place spills into the lens. */
  #dressSun(ex) {
    const { cam } = this, b = this.bodies.sun, g = this.glare.material.uniforms, W = cam.width, H = cam.height, eyes = this.eyes, filter = eyes?.filter ?? smooth(22, 85, b.px), dazzle = eyes ? eyes.rush ? .2 : 1 + 2.2 * eyes.naked : 1; if (b.type !== 'star') { this.glare.visible = false; return; } g.hue.value.set(...b.glow.map((v, i) => v * (this.eyes?.tint[i] ?? 1)));
    // the corona only shows when something just big enough hides the whole bright face, as the Moon does from Earth
    const v = this.veil, total = v && this.sunOpen < .004 && v.far < 2.5 ? (1 - this.sunOpen / .004) * (eyes ? smooth(-.35, .8, b.high) : 1) : 0, reach = Math.max(90, Math.min(760, 150 * (1 + .5 * (dazzle - 1)) + b.px * 9));
    this.glare.visible = b.z > 0 && b.x > -W && b.x < 2 * W && b.y > -H && b.y < 2 * H && (this.sunClear > 0 || total > 0); if (!this.glare.visible) return;
    if (v) g.veil.value.set((v.b.x - b.x) / reach, (b.y - v.b.y) / reach, v.b.px / reach); else g.veil.value.set(0, 0, 0); g.part.value = this.sunClear;
    g.at.value.set(2 * b.x / W - 1, 1 - 2 * b.y / H, 0); g.size.value.set(2 * reach / W, 2 * reach / H); g.reachPx.value = reach; g.disc.value = Math.min(.95, b.px / reach);
    const bright = smooth(0, 4, b.px) * .7 + .3; g.strength.value = 1.15 * bright * dazzle * (1 - .93 * filter) * this.sunClear ** (eyes ? .3 : .5) / ex; g.corona.value = 1.5 * total / ex;
  }

  /** How a camera would be set for this world, opened right up for a Moon lit only by Earth's sunsets. */
  // Land and sea are much darker than clouds, so eyes open up when there are none. They also do close above airless ground while the Sun is low.
  // Over bright ice close by, a camera closes its aperture.
  exposeFor(name) { const b = this.bodies[name]; if (b.type === 'craft') return this.missions.expose(b); let k = (b.under && b.info.under ? b.info.under : b.info).expose; if (b.info.ground === 'dust' && b.info.p > .4 && !b.under) k *= 1 - .42 * smooth(.4, .75, b.info.p) * (1 - smooth(1.12, 2.2, b.dist / b.R)); if (b.as === 'earth') return k * (1 + .5 * (1 - (b.uniforms?.cloudsOn?.value ?? 1))); if (name === 'moon' && !b.guest && b.light < .14) return k * (1 + 11 * (1 - smooth(0, .14, b.light))); const { cam } = this; if (!cam || cam.sky || cam.focus !== name || b.info.ground !== 'dust') return k; const d = Math.hypot(...cam.C), high = (cam.C[0] * b.sun[0] + cam.C[1] * b.sun[1] + cam.C[2] * b.sun[2]) / d; return k * (1 + 1.3 * smooth(-.04, .1, high) * (1 - smooth(.1, .6, high)) * (1 - smooth(1.15, 2.2, d / b.R))); }

  /** Worlds too small to show a disc shine as points, as bright as they would really look from here. */
  #dressDots(ex, dpr) {
    const p = this.dotAt.array, c = this.dotTint.array, { cam, bodies } = this, W = cam.width, H = cam.height, q = this.ghostAt.array, g = this.ghostTint.array; let k = 0, j = 0;
    for (const n of NAMES) {
      const b = bodies[n]; if (n === cam.skip || b.z <= 0 || b.seen <= .02 || b.type === 'hole' || b.x < -9 || b.y < -9 || b.x > W + 9 || b.y > H + 9) continue;
      if (b.within) { const c = b.dotColour ??= linear(b.info.colour); q.set([2 * b.x / W - 1, 1 - 2 * b.y / H, b.px], j * 3); g.set([c.r, c.g, c.b, 1.1 / ex], j * 4); j++; continue; } if (n === 'sun' && b.type === 'star' || b.px > 2.4) continue;
      const mag = b.mag = b.type === 'star' ? -9 : this.magnitude(b), fade = (1 - smooth(1.1, 2.4, b.px)) * b.seen * (this.eyes ? this.eyes.shows(mag, n) : 1), amp = 10 ** (-.4 * mag) * 12, r = Math.min(5, 1.1 + .58 * Math.log2(1 + amp * .6)); if (fade <= 0) continue;
      const col = b.dotColour ??= linear(b.info.colour), level = Math.min(9, Math.max(.10, amp / (1 + amp * .30))) * fade / ex;
      p[k * 3] = 2 * b.x / W - 1; p[k * 3 + 1] = 1 - 2 * b.y / H; p[k * 3 + 2] = Math.max(1.25, r); c[k * 4] = col.r; c[k * 4 + 1] = col.g; c[k * 4 + 2] = col.b; c[k * 4 + 3] = level; k++;
    }
    this.dotAt.needsUpdate = this.dotTint.needsUpdate = true; this.dots.geometry.setDrawRange(0, k); this.dots.material.uniforms.dpr.value = dpr;
    this.ghostAt.needsUpdate = this.ghostTint.needsUpdate = true; this.ghosts.geometry.setDrawRange(0, j); this.ghosts.visible = j > 0; this.ghosts.material.uniforms.dpr.value = dpr;
  }

  /** Apparent magnitude from the camera: size, reflectivity, distances and phase. */
  magnitude(b, from = b.off, dist = b.dist) {
    const cosine = clamp(-dot(from, b.sun) / dist, -1, 1), a = Math.acos(cosine), deg = a * 180 / Math.PI, phase = b.info.ground === 'dust' ? 10 ** (-.4 * (.026 * deg + 4e-9 * deg ** 4)) : Math.max(1e-4, (Math.sin(a) + (Math.PI - a) * cosine) / Math.PI);
    return 5 * Math.log10(1329 / (2 * b.mean * Math.sqrt(b.info.p))) + 5 * Math.log10(b.sunFar / AU * dist / AU) - 2.5 * Math.log10(phase);
  }

  #dressTrails(dpr, ex) {
    const { cam, bodies, options } = this, s = this.trailShared, on = options.orbits && !cam.sky; s.screen.value.set(cam.width * dpr, cam.height * dpr); s.width.value = 1.35 * dpr; s.nearest.value = Math.max(Math.min(1, bodies[cam.focus].dist * .02), bodies[cam.focus].dist * 1e-4);
    const big = this.drawn.filter(b => b.px > 2 && (b.type !== 'craft' || b.visitor && b.px > 12)).sort((p, q) => q.px - p.px).slice(0, 8); s.hiders.value = big.length; big.forEach((b, i) => { const d = b.dist; s.hiderGhost.value[i] = b.holds && b.type !== 'hole' ? .5 : 0; s.hider.value[i].set(dot(b.off, cam.right) / d, dot(b.off, cam.up) / d, dot(b.off, cam.back) / d, Math.min(1, b.R * b.E * (b.visitor ? .84 : 1) / d)); s.hiderFar.value[i] = d; });
    let budget = 420; const sun = bodies.sun, focusSystem = bodies[cam.focus].system, pit = this.pitted && this.hole?.disc.visible && sun.type === 'hole'; if (pit && on) this.#ways(this.flat, ex, dpr);
    for (const n in this.trails) {
      const tr = this.trails[n], b = bodies[n]; let level = 0;
      if (on && !(pit && !b.parent) && b.within?.type !== 'hole') { if (b.parent) { const orbit = cam.f * b.away / Math.max(bodies[b.parent].dist, 1); level = smooth(26, 60, orbit) * (options.moons || focusSystem === b.system ? .36 : 0) * (1 - smooth(6, 40, orbit / Math.max(cam.width, cam.height))); } else level = (n === cam.focus || n === bodies[cam.focus].parent ? .34 : .13) * (1 - this.wide) + .85 * this.wide; if (n === cam.focus) level *= 1 - smooth(.45, .85, b.px / Math.min(cam.width, cam.height)); if (!b.parent && this.missions?.marked) level *= .3; }   // its own line fades once it fills the view, and all step back while one journey is picked out
      tr.mesh.visible = level > .01; if (!tr.mesh.visible) continue;
      budget -= tr.refresh(this.t, Math.max(budget, 40)); const c = b.parent ? bodies[b.parent].shown : sun.shown, F = bodies[cam.focus].shown, bend = bodies[b.parent]?.bend ?? [0, 0, 0], centre = [0, 1, 2].map(i => c[i] - F[i] + bend[i]);
      tr.fill(this.t, b, centre, cam.C, b.parent ? null : (x, y, z) => this.pull(Math.hypot(x, y, z))); tr.uniforms.alpha.value = level * .8 / ex; tr.uniforms.colour.value = tr.colour ??= linear(WORLDS[n].colour);
    }
  }
}
