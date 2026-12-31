// Raised ground. The relief maps say how steep the ground is everywhere, and a small measured map says how high it is, coarsely. Together they
// give heights as fine as the relief maps. The graphics chip works them out once for the whole world, then again, finer, for each patch in view.
// The same heights decide where the Sun's light reaches, how much sky a place sees, and how much light the slopes around it throw back.
import * as THREE from 'three';
import { landJoin, landClimb, landPush, landSettle, landKeep, landCopy, landTell, landLight, landGlow } from '../../js/shaders.js';
import { material, pass } from '../../js/render.js';

const RAD = Math.PI / 180, EDGE = 8, RIM = 2, TOLD = 48, v2 = () => ({ value: new THREE.Vector2() }), v4 = () => ({ value: new THREE.Vector4() }), is = value => ({ value });      // EDGE: spare points round a patch's heights, RIM: round its light
const plate = (w, h, type, format, smooth = true, extra = {}) => new THREE.WebGLRenderTarget(w, h, { type, format, depthBuffer: false, minFilter: smooth ? THREE.LinearFilter : THREE.NearestFilter, magFilter: smooth ? THREE.LinearFilter : THREE.NearestFilter, ...extra });

export class Land {
  /** name: folder of the maps. facts: its line in the index. km: the world's radius. polar: polar radius beside the equatorial one. level: do its maps count latitude from the local horizon? */
  constructor(renderer, tiles, name, facts, { km, polar, level, strips, onheights }) {
    Object.assign(this, { renderer, tiles, name, facts, km, strips }); this.ready = false; this.passes = 0; this.places = null; this.deep = {}; this.known = new Map(); this.high = facts.h[2] / km; const ext = renderer.extensions, exact = ext.has('EXT_color_buffer_float');
    this.sharp = exact ? THREE.FloatType : THREE.HalfFloatType; this.kept = exact && ext.has('OES_texture_float_linear') ? THREE.FloatType : THREE.HalfFloatType; this.spare = new Map();
    this.shape = { km: is(km), polar: is(polar), stretch: is(level ? polar : 1 / polar), high: is(this.high) };
    this.settle = material(landSettle, { from: is(null), lean: is(null), start: is(null), startAs: v4(), span: v4(), leanRect: v4(), size: v2(), km: is(km), most: is(facts.slope), lod: is(0), around: is(0), strips: is(0), mode: is(0), climb: is(null), push: is(null), ...this.#near() }); this.climb = material(landClimb, this.settle.uniforms); this.push = material(landPush, this.settle.uniforms);
    this.keep = material(landKeep, { from: is(null), lean: is(null), wet: is(facts.wet ? 1 : 0), leanRect: v4(), strips: is(0), size: v2() });
    this.copy = material(landCopy, { from: is(null), rect: v4(), size: v2() }); this.tell = material(landTell, { from: is(null), edge: is(0) });
    const both = { ...this.shape, land: is(null), fine: is(null), fineSpan: v4(), span: v4(), size: v2(), sun: is(new THREE.Vector3()), sunSize: is(.005), first: is(.001), rim: is(RIM), sunMap: is(null), ...this.#near() };
    this.light = material(landLight, both); this.glow = material(landGlow, both, { defines: { WAYS: 12, REACH: 8 } }); this.slice = 1e7; this.job = { p: null, run: this.#whole() }; this.low = null; this.#read(onheights);
    this.clear = new THREE.DataTexture(new Uint8Array([255, 0]), 1, 1, THREE.RGFormat); this.clear.unpackAlignment = 1; this.clear.needsUpdate = true;      // nothing in the way: all of the sky, no light from slopes
  }

  #near() { return { near: is(null), nearRect: v4(), nearEdge: is(0) }; }
  #setNear(u, spot) { const on = spot?.texture; u.near.value = on ?? this.tiles.blank; u.nearEdge.value = on ? spot.edge : 0; if (on) u.nearRect.value.set(...spot.rect.map(v => v * RAD)); }
  /** Famous places with sharper maps. deep: the first level of squares that only they have. */
  setPlaces(list, deep) { this.places = list; this.deep = deep; }
  /** Heights of a whole place, for the camera, for names, and to start the finer ones from. */
  async bring(spot) {
    if (spot.asked) return spot.asked; return spot.asked = (async () => {
      try {
        const m = await createImageBitmap(await fetch(`places/h-${spot.id}.webp`).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = m.width; c.height = m.height; g.drawImage(m, 0, 0);
        const { data } = g.getImageData(0, 0, c.width, c.height), [low, step] = spot.h, list = new Float32Array(c.width * c.height); for (let i = 0; i < list.length; i++) list[i] = low + step * (data[i * 4] * 256 + data[i * 4 + 1]); spot.low = { w: c.width, h: c.height, list };
        const fine = this.kept === THREE.FloatType, t = spot.texture = new THREE.DataTexture(fine ? list : Uint16Array.from(list, v => THREE.DataUtils.toHalfFloat(v)), c.width, c.height, THREE.RedFormat, fine ? THREE.FloatType : THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
        this.high = Math.max(this.high, spot.h[2] / this.km); this.shape.high.value = this.high;
      } catch (e) { console.warn('Place not loading:', e.message); setTimeout(() => { spot.asked = null; }, 8000); }
    })();
  }
  /** The heights of a square from elsewhere, as a picture for the graphics chip. */
  #picture(h) {
    if (h.texture) return h.texture; const fine = this.kept === THREE.FloatType, t = h.texture = new THREE.DataTexture(fine ? h.list : Uint16Array.from(h.list, v => THREE.DataUtils.toHalfFloat(v)), h.n, h.n, THREE.RedFormat, fine ? THREE.FloatType : THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  }
  /** What lies around a patch, sharper than the map of the whole world: its famous place, or a wider square from elsewhere. */
  #around(p) {
    if (p.spot) return p.spot; const { far } = this; if (!p.away || !far.n || p.L < far.first + 2) return null; const L = Math.max(far.first, Math.min(far.n, p.L) - 3), k = p.L - L, c = p.c >> k, r = p.r >> k, high = this.tiles.get(`far/${far.world}/n${L}-${c}-${r}`, .01, { colour: false, single: true })?.userData.high; if (!high) return null;
    if (!high.around) { const w = 180 / (1 << L), e = w * 8 / (high.n - 16); high.around = { texture: this.#picture(high), edge: .06, rect: [c * w - 180 - e, 90 - (r + 1) * w - e, (c + 1) * w - 180 + e, 90 - r * w + e] }; } return high.around;
  }
  /** Height in km inside a famous place, or null outside. */
  exact(lat, lon) {
    const e = this.#exact(lat, lon); if (!this.far || this.far.n || e?.[1] === 1) return e; const h = this.#seen(lat, lon) ?? this.#coarse(lat, lon); return [e ? e[0] * e[1] + h * (1 - e[1]) : h, 1];      // on Mars and the Moon the camera may come close anywhere
  }
  /** Height in km of the ground as it is drawn just now, or null where no patch has been worked out. */
  #seen(lat, lon) {
    for (let L = 13; L >= 5; L--) {
      const w = 180 / (1 << L), x = (lon + 540) % 360 / w, y = (90 - lat) / w, c = Math.floor(x), r = Math.floor(y), k = this.known.get(`${L}/${c}/${r}`); if (!k) continue; const n = TOLD - 1, a = (x - c) * n, b = (y - r) * n, i = Math.min(n - 1, Math.floor(a)), j = Math.min(n - 1, Math.floor(b)), f = a - i, g = b - j, q = j * TOLD + i;
      return (k[q] * (1 - f) + k[q + 1] * f) * (1 - g) + (k[q + TOLD] * (1 - f) + k[q + TOLD + 1] * f) * g;
    }
    return null;
  }
  /** Ask the graphics chip how high a patch turned out, at a few points. The answer comes a little later, so nothing has to wait. */
  #note(p) {
    if (!this.far || this.far.n || p.L < 5) return; const t = plate(TOLD, TOLD, THREE.UnsignedByteType, THREE.RGBAFormat, false), u = this.tell.uniforms, data = new Uint8Array(TOLD * TOLD * 4); u.from.value = p.land.fine.texture; u.edge.value = EDGE / p.land.fine.width; this.#run(this.tell, t);
    this.renderer.readRenderTargetPixelsAsync(t, 0, 0, TOLD, TOLD, data).then(() => { this.known.delete(p.key); this.known.set(p.key, Float32Array.from({ length: TOLD * TOLD }, (_, i) => (data[i * 4] * 256 + data[i * 4 + 1]) / 1000 - 20)); if (this.known.size > 400) this.known.delete(this.known.keys().next().value); }, () => {}).finally(() => t.dispose());
  }
  #exact(lat, lon) {
    const { far } = this; if (far?.n && Math.abs(lat) < 84) for (let L = far.n; L >= far.first; L--) {
      const w = 180 / (1 << L), x = (lon + 540) % 360 / w, y = (90 - lat) / w, c = Math.floor(x), r = Math.floor(y), h = this.tiles.all.get(`far/${far.world}/n${L}-${c}-${r}`)?.texture?.userData.high; if (!h) continue;
      const m = h.n - 16, a = 7.5 + (x - c) * m, b = 7.5 + (y - r) * m, i = Math.floor(a), j = Math.floor(b), f = a - i, g = b - j, q = h.list, k = j * h.n + i; return [(q[k] * (1 - f) + q[k + 1] * f) * (1 - g) + (q[k + h.n] * (1 - f) + q[k + h.n + 1] * f) * g, 1];
    }
    for (const s of this.places ?? []) {
      if (!s.low) continue; const [W, S, E, N] = s.rect, x = (lon - W) / (E - W), y = (N - lat) / (N - S); if (!(x > 0 && x < 1 && y > 0 && y < 1)) continue;
      const { w, h, list } = s.low, a = Math.min(w - 1.001, Math.max(0, x * w - .5)), b = Math.min(h - 1.001, Math.max(0, y * h - .5)), i = Math.floor(a), j = Math.floor(b), f = a - i, g = b - j, q = (i, j) => list[j * w + i], ease = v => { v = Math.min(1, v / s.edge); return v * v * (3 - 2 * v); };
      return [(q(i, j) * (1 - f) + q(i + 1, j) * f) * (1 - g) + (q(i, j + 1) * (1 - f) + q(i + 1, j + 1) * f) * g, ease(Math.min(x, 1 - x)) * ease(Math.min(y, 1 - y))];
    }
    return null;
  }

  /** What each patch of ground needs to know. */
  slots() { return { hills: is(this.tiles.blank), litMap: is(this.clear), glowMap: is(this.clear), fineSize: v4(), rise: v4(), landOn: is(0), trust: is(1) }; }

  reset(o) { o.hills.value = this.tiles.blank; o.litMap.value = o.glowMap.value = this.clear; o.landOn.value = 0; o.trust.value = 1; o.rise.value.set(0, 0, 0, 0); }

  /** The coarse heights once more, for names and for the camera. */
  async #read(onheights) {
    try {
      const { width: w, height: h, data } = await fetch(`${this.tiles.folder}${this.name}/h.webp`).then(r => r.blob()).then(b => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).then(m => { const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = m.width; c.height = m.height; g.drawImage(m, 0, 0); return g.getImageData(0, 0, m.width, m.height); });
      const [low, step] = this.facts.h, list = new Float32Array(w * h); for (let i = 0; i < list.length; i++) list[i] = low + step * (data[i * 4] * 256 + data[i * 4 + 1]); this.low = { w, h, list }; onheights?.();
    } catch { this.low = null; }
  }
  /** Height in km at a place, to within a few hundred metres. */
  at(lat, lon) { const e = this.exact(lat, lon); return e ? e[0] * e[1] + this.#coarse(lat, lon) * (1 - e[1]) : this.#coarse(lat, lon); }
  #coarse(lat, lon) {
    if (!this.low) return 0; const { w, h, list } = this.low, x = (lon + 180) / 360 * w - .5, y = Math.min(h - 1, Math.max(0, (90 - lat) / 180 * h - .5)), x0 = Math.floor(x), y0 = Math.min(h - 2, Math.floor(y)), fx = x - x0, fy = y - y0, q = (i, j) => list[j * w + ((i % w) + w) % w];
    return (q(x0, y0) * (1 - fx) + q(x0 + 1, y0) * fx) * (1 - fy) + (q(x0, y0 + 1) * (1 - fx) + q(x0 + 1, y0 + 1) * fx) * fy;
  }
  /** The highest point of a patch, in radii. */
  peak(lat1, lon0, dLat, dLon) {
    const spots = (this.places ?? []).filter(q => q.rect[0] < lon0 + dLon && q.rect[2] > lon0 && q.rect[1] < lat1 && q.rect[3] > lat1 - dLat); if (spots.length) return Math.max(this.facts.h[2], ...spots.map(q => q.h[2])) / this.km;
    if (!this.low || dLon > 100) return this.high; const { w, h, list } = this.low, x0 = Math.floor((lon0 + 180) / 360 * w), y0 = Math.floor((90 - lat1) / 180 * h), nx = Math.ceil(dLon / 360 * w), ny = Math.ceil(dLat / 180 * h); let top = 0;
    for (let y = Math.max(0, y0 - 1); y <= Math.min(h - 1, y0 + ny); y++) for (let x = x0 - 1; x <= x0 + nx; x++) top = Math.max(top, list[y * w + ((x % w) + w) % w]); return Math.min(this.high, (top + .6) / this.km);
  }

  /** Lowest and highest ground of a patch that touches a famous place, or that squares from elsewhere reach, in km. */
  span({ lat1, lon0, dLat, dLon }, spot) {
    if (!spot) { let lo = 1e9, hi = -1e9; for (let j = 0; j <= 6; j++) for (let i = 0; i <= 6; i++) { const v = this.at(lat1 - j / 6 * dLat, lon0 + i / 6 * dLon); lo = Math.min(lo, v); hi = Math.max(hi, v); } const more = (this.far?.n ? .03 : .3) + (hi - lo) * .2; return [lo - more, hi + more]; }
    const [W, S, E, N] = spot.rect, out = lon0 < W || lon0 + dLon > E || lat1 > N || lat1 - dLat < S; let lo = spot.h[0], hi = spot.h[2];
    if (spot.low) { const { w, h, list } = spot.low, at = (v, n) => Math.min(n - 1, Math.max(0, v)), x0 = at(Math.floor((lon0 - W) / (E - W) * w) - 1, w), x1 = at(Math.ceil((lon0 + dLon - W) / (E - W) * w) + 1, w), y0 = at(Math.floor((N - lat1) / (N - S) * h) - 1, h), y1 = at(Math.ceil((N - lat1 + dLat) / (N - S) * h) + 1, h); lo = 1e9; hi = -1e9; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const v = list[y * w + x]; if (v < lo) lo = v; if (v > hi) hi = v; } }
    if (out) for (let j = 0; j <= 4; j++) for (let i = 0; i <= 4; i++) { const v = this.at(lat1 - j / 4 * dLat, lon0 + i / 4 * dLon); lo = Math.min(lo, v); hi = Math.max(hi, v); } return [lo - .05, hi + .05];
  }

  /** One kind of temporary picture, made once and used again. */
  #scratch(w, h, k, format = THREE.RedFormat) { const id = `${w}/${h}/${k}`; let t = this.spare.get(id); if (!t) this.spare.set(id, t = plate(w, h, this.sharp, format, false)); return t; }
  #run(mat, target) { pass(this.renderer, mat, target); this.passes++; }
  /** Draw a picture in strips when it is too much work for one go. looks: how often each dot looks at a map. Hands back how much each strip took. */
  *#draw(mat, target, looks) {
    const { width: w, height: h } = target, n = Math.max(1, Math.ceil(w * h * looks / this.slice)); if (n === 1) { this.#run(mat, target); yield w * h * looks; return; }
    for (let i = 0; i < n; i++) { const a = Math.floor(h * i / n), b = Math.floor(h * (i + 1) / n); target.scissorTest = true; target.scissor.set(0, a, w, b - a); this.#run(mat, target); target.scissorTest = false; target.scissor.set(0, 0, w, h); yield w * (b - a) * looks; }
  }

  /** Heights that fit both the coarse map and the slopes: every point moves to where its neighbours say it should be, first on a coarse grid. */
  *#fit(w, h, rounds, set) {
    const u = this.settle.uniforms; let from = null;
    for (let i = 0; i < rounds.length; i++) {
      const k = rounds.length - 1 - i, W = w >> k, H = h >> k, climb = this.#scratch(W, H, 'climb', THREE.RGFormat), push = this.#scratch(W, H, 'push'); let a = this.#scratch(W, H, 0), b = this.#scratch(W, H, 1); u.size.value.set(W, H); u.lod.value = k; set(u, k);
      u.climb.value = u.push.value = u.from.value = null; yield* this.#draw(this.climb, climb, 2); u.climb.value = climb.texture; yield* this.#draw(this.push, push, 5); u.push.value = push.texture;
      for (let j = 0; j < rounds[i]; j++) { u.mode.value = from ? j ? 0 : 1 : 2; u.from.value = from?.texture ?? null; yield* this.#draw(this.settle, a, 5); from = a; [a, b] = [b, a]; }
    }
    return from;
  }

  *#whole() {
    const W = 4096, H = 2048, base = `${this.name}/h.webp`, sheet = (c, r) => `${this.name}/n1-${c}-${r}.webp`, plain = { colour: false }; const got = () => { let all = !!this.tiles.get(base, 1e5, { ...plain, exact: true }); for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) all = !!this.tiles.get(sheet(c, r), 9e4, plain) && all; return all; };
    while (!got()) yield 'wait';
    const lean = plate(W, H, THREE.UnsignedByteType, THREE.RGBAFormat, true, { minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping }), join = material(landJoin, { from: is(null), strips: is(this.strips) });
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) { join.uniforms.from.value = this.tiles.get(sheet(c, r), 9e4, plain); lean.viewport.set(c * 1024, r * 1024, 1024, 1024); lean.texture.generateMipmaps = r + c === 4; this.#run(join, lean); yield 3.2e6; }
    lean.viewport.set(0, 0, W, H);
    const [low, step] = this.facts.h, last = yield* this.#fit(W, H, [14, 14], u => { u.lean.value = lean.texture; u.strips.value = 0; u.leanRect.value.set(0, 0, 1, 1); u.span.value.set(-Math.PI, Math.PI / 2, 2 * Math.PI, Math.PI); u.around.value = 1; u.start.value = this.tiles.get(base, 1e5, { ...plain, exact: true }); u.startAs.value.set(low, step, 1, 0); });
    this.map = plate(W, H, THREE.HalfFloatType, THREE.RedFormat, true, { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, wrapS: THREE.RepeatWrapping }); const k = this.keep.uniforms; k.from.value = last.texture; k.lean.value = lean.texture; k.strips.value = 0; k.leanRect.value.set(0, 0, 1, 1); k.size.value.set(W, H); this.#run(this.keep, this.map); yield W * H * 2;
    lean.dispose(); join.dispose(); for (const t of this.spare.values()) t.dispose(); this.spare.clear(); this.light.uniforms.land.value = this.map.texture; this.ready = true;
  }

  /** Finer heights for one patch, from its own relief map, and then its light. n: points along a side */
  *#make(p, n, fancy, sun, sunSize) {
    const q = p.land ??= {}, size = n + 2 * EDGE, d = EDGE / n, { dLon, dLat, lon0, lat1 } = p.at, rect = p.own.slopesRect.value; if (q.fine && q.fine.width !== size) { q.fine.dispose(); q.fine = null; } q.fine ??= plate(size, size, this.kept, THREE.RedFormat);
    const span = [lon0 * RAD - d * dLon * RAD, lat1 * RAD + d * dLat * RAD, dLon * RAD * (1 + 2 * d), dLat * RAD * (1 + 2 * d)], each = [rect.x - d * rect.z, rect.y - d * rect.w, rect.z * (1 + 2 * d), rect.w * (1 + 2 * d)], lean = p.own.slopes.value, dots = lean.userData.wide, u0 = this.settle.uniforms, base = Math.max(0, Math.log2(dots * rect.z / n));
    const high = lean.userData.high, near = this.#around(p); q.span = span; q.deep = near?.texture ?? null; q.from = lean;
    if (high) {                                      // measured heights: nothing to work out
      const u = this.copy.uniforms, g = 8 / high.n, s = 1 - 2 * g, x = (rect.x - 8 / 1040) * 1040 / 1024, y = (rect.y - 8 / 1040) * 1040 / 1024, w = rect.z * 1040 / 1024, h = rect.w * 1040 / 1024; u.from.value = this.#picture(high); u.rect.value.set(g + (x - d * w) * s, g + (y - d * h) * s, w * (1 + 2 * d) * s, h * (1 + 2 * d) * s); u.size.value.set(size, size); this.#run(this.copy, q.fine); yield size * size * 4;
    } else {
      u0.most.value = p.own.slopeMax.value; this.#setNear(u0, near); const last = yield* this.#fit(size, size, n > 300 ? [6, 6, 8] : [6, 8], (u, k) => { u.lean.value = lean; u.strips.value = this.strips; u.leanRect.value.set(...each); u.span.value.set(...span); u.around.value = 0; u.lod.value = base + k; u.start.value = this.map.texture; u.startAs.value.set(0, 0, 0, 0); });
      const k = this.keep.uniforms; k.from.value = last.texture; k.lean.value = lean; k.strips.value = this.strips; k.leanRect.value.set(...each); k.size.value.set(size, size); this.#run(this.keep, q.fine); this.#note(p); yield size * size * 2;
    }
    q.n = n; yield* this.#shine(p, sun, sunSize, n, fancy);
  }

  /** Where sunlight reaches this patch, how much sky it sees, and what light comes back from the slopes around it. */
  *#shine(p, sun, sunSize, n, fancy) {
    const q = p.land, u = this.light.uniforms, { dLon, dLat, lon0, lat1 } = p.at, half = Math.max(64, n >> 1), at = sun.slice(); q.lit ??= plate(n + 2 * RIM, n + 2 * RIM, THREE.UnsignedByteType, THREE.RedFormat);
    u.sunMap.value = null; u.fine.value = q.fine.texture; u.fineSpan.value.set(...q.span); u.span.value.set(lon0 * RAD, lat1 * RAD, dLon * RAD, dLat * RAD); u.sun.value.set(...at); u.sunSize.value = sunSize; u.first.value = Math.max(dLat * RAD / n, p.spot || p.away ? 4e-6 : 2e-5) * 1.2; this.#setNear(u, this.#around(p)); u.size.value.set(n + 2 * RIM, n + 2 * RIM); yield* this.#draw(this.light, q.lit, 26);
    if (fancy) { q.glow ??= plate(half + 2 * RIM, half + 2 * RIM, THREE.UnsignedByteType, THREE.RGFormat); u.sunMap.value = q.lit.texture; u.size.value.set(half + 2 * RIM, half + 2 * RIM); yield* this.#draw(this.glow, q.glow, 115); u.sunMap.value = null; } q.sun = at; q.off = 0;
  }

  /** How high the corners of a patch are, roughly, for as long as its real heights are not there. All from the same small map, or there would be cliffs between neighbours. */
  #lift(p) { const { lat1, lon0, dLat, dLon } = p.at; p.own.rise.value.set(this.#coarse(lat1, lon0), this.#coarse(lat1, lon0 + dLon), this.#coarse(lat1 - dLat, lon0), this.#coarse(lat1 - dLat, lon0 + dLon)); }

  /** What to work on next: first what the view is waiting for, then ground that is shown without its heights, then sharper relief that has come in, and last shadows that the Sun has left behind. */
  #next(shown, needs, sun, now, fine, slack, fancy, sunSize) {
    if (!this.ready) return this.job ?? null; const can = p => p.mesh && p.own.slopes.value?.userData.wide, make = p => ({ p, run: this.#make(p, fine, fancy, sun, sunSize) });
    for (const p of shown) if (!p.land?.sun && p.L && can(p)) return make(p); for (const p of needs) if (!p.land?.sun && can(p) && (p.sharpest || p.gap > 2 || now - p.born > 450)) return make(p);
    let best = null, most = slack; for (const p of shown) { const q = p.land; if (!p.L || !q?.sun) continue; if ((p.sharpest || q.from?.userData.gone) && (q.from !== p.own.slopes.value || q.deep !== (this.#around(p)?.texture ?? null)) && can(p)) return make(p); q.off = Math.hypot(q.sun[0] - sun[0], q.sun[1] - sun[1], q.sun[2] - sun[2]) / RAD; if (q.off > most) { most = q.off; best = p; } }
    return best && { p: best, run: this.#shine(best, sun, sunSize, best.land.n, fancy) };
  }

  /** Work on the ground for a moment. budget: how many looks at a map this picture may take. shown: what is on show; needs: what the view is waiting for. Returns whether something is left to do. */
  serve(shown, needs, sun, sunSize, now, { fine = 512, slack = .25, budget = 1e7, fancy = false, veiled = false }) {
    for (const list of [shown, needs]) for (const p of list) if (p.mesh && p.L) { if (p.L > 4 && p.spot && !p.spot.asked) this.bring(p.spot); if (this.low && !p.lifted) { this.#lift(p); p.lifted = true; } }
    if (!this.ready) { this.tiles.touch(`${this.name}/h.webp`); for (let i = 0; i < 8; i++) this.tiles.touch(`${this.name}/n1-${i & 3}-${i >> 2}.webp`); }                    // the whole world takes a while to work out: its maps must stay until then
    const old = this.renderer.getRenderTarget(); let left = budget, waits = false; this.slice = Math.max(4e6, budget);
    while (left > 0) {
      this.job ??= this.#next(shown, needs, sun, now, fine, slack, fancy, sunSize); if (!this.job) break; const { p, run } = this.job;
      if (p && (!p.mesh || p.used < now - 300 || p.own.slopes.value?.userData.gone || p.land?.from?.userData.gone)) { if (p.land) p.land.from = null; this.job = null; continue; }                    // nobody waits for this one any more
      const { value, done } = run.next(); if (value === 'wait') { waits = true; break; } if (!done) { left -= value; continue; } if (p && !p.bare) p.land.since ??= now - 1e3; this.job = null;
    }
    // ground that is on show before its heights are there rises all at once, when the last of it is ready
    let fades = false, flat = false; for (const p of shown) if (p.L && !p.land?.sun) { p.bare = true; if (p.own.slopes.value?.userData.wide) flat = true; }
    for (const p of shown) {
      const q = p.land, o = p.own; if (q?.sun && !flat) q.since ??= now; if (!q?.sun || q.since === undefined) { o.landOn.value = 0; continue; } o.hills.value = q.fine.texture; o.litMap.value = q.lit.texture; o.glowMap.value = q.glow?.texture ?? this.clear; o.fineSize.value.set(q.n, EDGE, q.lit.width - 2 * RIM, q.glow ? q.glow.width - 2 * RIM : 1);
      o.landOn.value = Math.min(1, (now - q.since) / 300); o.trust.value = veiled ? 0 : Math.min(1, Math.max(0, 1.5 - q.off / 5)); if (o.landOn.value < 1) fades = true; else p.bare = false;                  // when time runs so fast that shadows cannot keep up, they fade; veiled: thick clouds leave none at all
    }
    this.renderer.setRenderTarget(old); return waits || fades || !!this.job || needs.length > 0;
  }
  drop(p) { const q = p.land; if (q) { q.fine?.dispose(); q.lit?.dispose(); q.glow?.dispose(); p.land = null; const o = p.own; o.landOn.value = 0; o.hills.value = this.tiles.blank; o.litMap.value = o.glowMap.value = this.clear; } }
  dispose() { this.map?.dispose(); for (const t of this.spare.values()) t.dispose(); for (const m of [this.settle, this.climb, this.push, this.keep, this.copy, this.tell, this.light, this.glow]) m.dispose(); this.clear.dispose(); }
}
