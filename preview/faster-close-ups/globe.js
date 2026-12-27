// Globes cut into patches. Near the camera a patch splits into four sharper ones and fetches finer map tiles;
// far away one coarse patch wraps the whole world. Tiles stream in as needed and old ones are dropped.
import * as THREE from 'three';
import { surface } from '../../js/shaders.js';
import { material } from '../../js/render.js';
import { source } from '../../js/worlds.js';

const GRID = 32, RAD = Math.PI / 180, GUTTER = 8 / 1040, SPAN = 1024 / 1040;

// ---------------------------------------------------------------- map tiles
const AS_IS = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
const BAND = new THREE.Box2(), PLACE = new THREE.Vector2(), letGo = t => { const { image } = t; t.image = null; image.users = (image.users ?? 1) - 1; if (image.users < 1) image.close?.(); };
export class Tiles {
  constructor(renderer, folder, index, { anisotropy = 4, budget = 260e6 } = {}) {
    Object.assign(this, { renderer, folder, index, anisotropy, budget }); this.all = new Map(); this.loading = 0; this.arrived = []; this.frame = 0; this.bytes = 0; this.onchange = null; this.fars = {}; this.flying = 0; this.changes = 0; this.log = null;
    this.blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.blank.needsUpdate = true;
    this.level = [2, 3].map(n => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 0].slice(0, n)), 1, n, THREE.RedFormat); t.unpackAlignment = 1; t.needsUpdate = true; return t; });      // flat ground, for slope maps that have not arrived
  }

  /** The texture at this path if it is here; otherwise null, and it joins the queue (urgent ones first). */
  get(path, urgency = 0, { colour = true, wrap = false, keep = false, single = false, exact = false } = {}) {
    let t = this.all.get(path);
    if (!t) this.all.set(path, t = { path, ...source(path, this.index), colour, wrap, keep, single, exact, state: 'wanted', texture: null, bytes: 0, tries: 0, asked: -1, urgency: 0, retryAt: 0 });
    this.#ask(t, urgency); this.log?.push(t, urgency); return t.state === 'ready' ? t.texture : null;
  }
  #ask(t, urgency) { if (t.asked !== this.frame) { t.asked = this.frame; t.urgency = urgency; } else if (urgency > t.urgency) t.urgency = urgency; }
  /** Ask for the same ones as last time. list: tile, urgency, tile, urgency ... */
  again(list) { for (let i = 0; i < list.length; i += 2) this.#ask(list[i], list[i + 1]); }
  has(path) { return this.all.get(path)?.state === 'ready'; }
  /** Still in use, though nobody asked for it this frame. */
  touch(path) { const t = this.all.get(path); if (t) { this.#ask(t, 0); this.log?.push(t, 0); } }

  /** Load one now, for the opening screen. */
  async need(path, options) { this.get(path, 1e9, options); const t = this.all.get(path); if (t.state === 'wanted') await this.#fetch([t]); this.#upload(t); }

  /** Download one file and hand out the tiles in it. */
  async #fetch(tiles) {
    const { file, corner } = tiles[0], join = t => { t.state = 'loading'; }; tiles.forEach(join); const away = tiles[0].far; if (away) this.flying++; else this.loading++;
    try {
      if (away) { const t = tiles[0], q = await this.fars[file.split('/')[1]].get(file); t.image = q.image; t.facts = q; t.state = 'arrived'; this.arrived.push(t); this.flying--; return; }
      const r = await fetch(this.folder + file); if (!r.ok) throw new Error(`${file}: ${r.status}`); const whole = await createImageBitmap(await r.blob(), AS_IS);
      if (corner) for (const t of this.all.values()) if (t.file === file && t.state === 'wanted') { join(t); tiles.push(t); }      // asked for while the file was on its way
      whole.users = tiles.length;                    // tiles are taken straight out of the file's picture, which is let go after the last one
      for (const t of tiles) { t.image = whole; if (t.size) { const small = await createImageBitmap(whole, ...t.corner, { ...AS_IS, resizeWidth: t.size[0], resizeHeight: t.size[1], resizeQuality: 'high' }); letGo(t); t.image = small; } t.state = 'arrived'; this.arrived.push(t); }
    } catch (e) { for (const t of tiles) if (t.state === 'loading') { t.state = 'wanted'; t.tries++; t.retryAt = performance.now() + 1500 * 2 ** Math.min(t.far ? 2 : 6, t.tries); if (t.tries === 3) console.warn('Map tile not loading:', e.message); } }
    if (away) this.flying--; else this.loading--;
  }

  /** Hand a map to the graphics chip. most: how many dots may go across now; a bigger map takes several goes, or the picture on screen would have to wait for it. Hands back how many went. */
  #upload(t, most = Infinity) {
    if (t.state !== 'arrived') return 0; const [left, top, w, h] = t.size || !t.corner ? [0, 0, t.image.width, t.image.height] : t.corner; let q = t.part, sent = w * h;
    if (!q) {
      const whole = sent <= most * 1.1 && w * h === t.image.width * t.image.height, x = new THREE.Texture(whole ? t.image : { width: w, height: h }); q = t.part = { x, done: whole ? h : 0, from: whole ? null : new THREE.Texture(t.image) }; x.flipY = false; x.userData.wide = w; x.colorSpace = t.colour ? THREE.SRGBColorSpace : THREE.NoColorSpace; x.anisotropy = this.anisotropy; x.generateMipmaps = !t.exact; if (t.single) x.format = THREE.RedFormat;   // clouds and lamps need one channel, a quarter of the memory
      x.minFilter = t.exact ? THREE.NearestFilter : THREE.LinearMipmapLinearFilter; x.magFilter = t.exact ? THREE.NearestFilter : THREE.LinearFilter; if (t.wrap) x.wrapS = THREE.RepeatWrapping; x.source.dataReady = whole; x.needsUpdate = true; this.renderer.initTexture(x);                    // in several goes: only the room for it so far
    }
    const { x, done: a } = q; if (a < h) { const b = q.done = Math.min(h, a + Math.max(16, Math.floor(most / w))); BAND.min.set(left, top + a); BAND.max.set(left + w, top + b); x.generateMipmaps = b === h && !t.exact; this.renderer.copyTextureToTexture(q.from, x, BAND, PLACE.set(0, a)); sent = w * (b - a); if (b < h) return sent; }
    const i = this.arrived.indexOf(t); if (i >= 0) this.arrived.splice(i, 1); t.part = null; t.bytes = w * h * (t.single ? 1.34 : 5.34); this.bytes += t.bytes; letGo(t); t.texture = x;
    if (t.facts?.heights) { const { heights, slope, low, high } = t.facts, n = Math.sqrt(heights.length); x.userData.high = { list: heights, n, low, high, slope, texture: null }; this.bytes += t.high = heights.byteLength * 2; t.bytes += t.high; } t.facts = null; t.state = 'ready'; this.changes++; this.onchange?.(); return sent;
  }

  /** Once a frame: start downloads, hand at most a little work to the graphics chip, forget what is no longer seen. */
  tick(limit = 1.2e6) {
    const now = performance.now(), wanted = [];
    this.arrived = this.arrived.filter(t => { if (t.keep || t.asked >= this.frame - (t.far ? 12 : 40)) return true; t.part?.x.dispose(); t.part = null; letGo(t); this.all.delete(t.path); this.changes++; return false; });      // passed on the way, and out of sight by now
    if (this.arrived.length) { this.arrived.sort((a, b) => !!b.part - !!a.part || (b.asked >= this.frame - 1) - (a.asked >= this.frame - 1) || b.urgency - a.urgency); for (let left = limit; this.arrived.length && left > limit * .3;) left -= this.#upload(this.arrived[0], left); }
    for (const t of this.all.values()) if (t.state === 'wanted' && t.asked >= this.frame - 1 && t.retryAt < now) wanted.push(t);
    wanted.sort((a, b) => b.urgency - a.urgency); if (this.arrived.length > 14) wanted.length = 0;                    // first what is here already
    for (let i = 0; i < wanted.length; i++) if (wanted[i].far) { const [t] = wanted.splice(i--, 1); if (this.flying < 7 && this.fars[t.path.split('/')[1]]?.ok) this.#fetch([t]); }
    while (this.loading < 4 && wanted.length) { const { file } = wanted[0], mates = wanted.filter(t => t.file === file); for (const t of mates) wanted.splice(wanted.indexOf(t), 1); this.#fetch(mates); }
    if (this.bytes > this.budget) {
      const old = [...this.all.values()].filter(t => t.state === 'ready' && !t.keep && t.asked < this.frame - 30).sort((a, b) => a.asked - b.asked);
      for (const t of old) { if (this.bytes < this.budget * .85) break; t.texture.userData.gone = true; t.texture.userData.high?.texture?.dispose(); t.texture.dispose(); this.bytes -= t.bytes; this.all.delete(t.path); this.changes++; }
    }
    this.frame++;
  }
  get busy() { return this.loading + this.flying + this.arrived.length; }
}

// ---------------------------------------------------------------- shape
/** A point on a world and its straight-up direction, both in equatorial radii. kind: how the map counts latitude. */
export function shaper({ radii: [a, b, c], kind = 'centre', lumps = null }) {
  const B = b / a, C = c / a, c2 = C * C;
  if (lumps) {                                     // measured shape (Phobos)
    const { width: W, height: H, radius } = lumps;
    const r = (lat, lon) => {
      const x = ((lon + 180) / 360 * W - .5 + W) % W, y = Math.min(H - 1, Math.max(0, (90 - lat) / 180 * H - .5)), x0 = Math.floor(x), y0 = Math.min(H - 2, Math.floor(y)), fx = x - x0, fy = y - y0, q = (i, j) => radius[j * W + i % W];
      return ((q(x0, y0) * (1 - fx) + q(x0 + 1, y0) * fx) * (1 - fy) + (q(x0, y0 + 1) * (1 - fx) + q(x0 + 1, y0 + 1) * fx) * fy) / 1000 / a;
    };
    const at = (lat, lon) => { const k = r(lat, lon), cl = Math.cos(lat * RAD); return [k * cl * Math.cos(lon * RAD), k * cl * Math.sin(lon * RAD), k * Math.sin(lat * RAD)]; };
    return (lat, lon) => {
      const p = at(lat, lon), l = Math.max(-88, Math.min(88, lat)), u = at(l, lon + 1.5), v = at(l, lon - 1.5), s = at(l + 1.5, lon), t = at(l - 1.5, lon), e = [u[0] - v[0], u[1] - v[1], u[2] - v[2]], n = [s[0] - t[0], s[1] - t[1], s[2] - t[2]];
      const m = [e[1] * n[2] - e[2] * n[1], e[2] * n[0] - e[0] * n[2], e[0] * n[1] - e[1] * n[0]], k = Math.hypot(...m); return [...p, m[0] / k, m[1] / k, m[2] / k];
    };
  }
  const oval = f => Object.assign(f, { oval: { level: kind === 'level', B, C } });
  if (kind === 'level') return oval((lat, lon) => {     // latitude measured from the local horizon, as on Earth's maps
    const s = Math.sin(lat * RAD), k = Math.cos(lat * RAD), N = 1 / Math.sqrt(k * k + c2 * s * s), x = Math.cos(lon * RAD), y = Math.sin(lon * RAD); return [N * k * x, N * k * y, c2 * N * s, k * x, k * y, s];
  });
  return oval((lat, lon) => {                           // latitude measured at the centre
    const k = Math.cos(lat * RAD), x = k * Math.cos(lon * RAD), y = k * Math.sin(lon * RAD), z = Math.sin(lat * RAD), r = 1 / Math.hypot(x, y / B, z / C), n = [x, y / B / B, z / c2], m = Math.hypot(...n);
    return [x * r, y * r, z * r, n[0] / m, n[1] / m, n[2] / m];
  });
}

/** What all patches with this many cells have in common: which points make a triangle, and where on the patch each point lies. The outer ring of points is a skirt that hides hairline gaps between neighbours of different sharpness. */
const grids = new Map();
function gridOf(nx, ny) {
  const key = `${nx}/${ny}`; let q = grids.get(key); if (q) return q; const w = nx + 3, h = ny + 3, uv = new Float32Array(w * h * 2), inside = (i, n) => Math.min(1, Math.max(0, (i - 1) / n));
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) { uv[k * 2] = inside(i, nx); uv[k * 2 + 1] = inside(j, ny); }
  grids.set(key, q = { nx, ny, w, h, points: w * h, uv: new THREE.BufferAttribute(uv, 2), by: {} }); return q;
}
/** The triangles between those points, or between every second or fourth of them. Every dot on the edge between two triangles is coloured in twice, so where they would be tiny it is better to have fewer. */
function joined(q, step) {
  if (q.by[step]) return q.by[step]; const lines = n => [0, ...Array.from({ length: n / step + 1 }, (_, i) => 1 + i * step), n + 2], X = lines(q.nx), Y = lines(q.ny), list = new (q.points > 65535 ? Uint32Array : Uint16Array)((X.length - 1) * (Y.length - 1) * 6); let o = 0;
  for (let j = 0; j < Y.length - 1; j++) for (let i = 0; i < X.length - 1; i++) { const a = Y[j] * q.w + X[i], b = Y[j] * q.w + X[i + 1], c = Y[j + 1] * q.w + X[i], d = Y[j + 1] * q.w + X[i + 1]; list[o++] = a; list[o++] = c; list[o++] = b; list[o++] = b; list[o++] = c; list[o++] = d; }
  return q.by[step] = new THREE.BufferAttribute(list, 1);
}
const cosines = new Float64Array(256), sines = new Float64Array(256);
/** Put the points of a patch, p, and their straight-up directions, n, in place. hem: longer skirts where the ground is steep. */
function fillPatch(shape, { nx, ny, w, h }, p, n, { lat1, lon0, dLat, dLon }, hem) {
  const drop = 1 - Math.max(Math.min(.02, dLon * RAD * .006), hem), { oval } = shape, at = (i, n) => Math.min(1, Math.max(0, (i - 1) / n));
  if (oval) for (let i = 0; i < w; i++) { const a = (lon0 + at(i, nx) * dLon) * RAD; cosines[i] = Math.cos(a); sines[i] = Math.sin(a); }
  for (let j = 0, k = 0; j < h; j++) {
    const lat = lat1 - at(j, ny) * dLat, edge = j === 0 || j === h - 1;
    if (!oval) { for (let i = 0; i < w; i++, k += 3) { const q = shape(lat, lon0 + at(i, nx) * dLon), f = edge || i === 0 || i === w - 1 ? drop : 1; p[k] = q[0] * f; p[k + 1] = q[1] * f; p[k + 2] = q[2] * f; n[k] = q[3]; n[k + 1] = q[4]; n[k + 2] = q[5]; } continue; }
    const s = Math.sin(lat * RAD), c = Math.cos(lat * RAD), { level, B, C } = oval, c2 = C * C;
    if (level || B === 1) {                        // round about the axis: one circle of points after the other
      const N = level ? 1 / Math.sqrt(c * c + c2 * s * s) : 1 / Math.sqrt(c * c + s * s / c2), out = N * c, z = level ? c2 * N * s : N * s, m = level ? 1 : 1 / Math.sqrt(c * c + s * s / (c2 * c2)), a = c * m, b = level ? s : s / c2 * m;
      for (let i = 0; i < w; i++, k += 3) { const f = edge || i === 0 || i === w - 1 ? drop : 1, x = cosines[i], y = sines[i]; p[k] = out * x * f; p[k + 1] = out * y * f; p[k + 2] = z * f; n[k] = a * x; n[k + 1] = a * y; n[k + 2] = b; }
    } else for (let i = 0; i < w; i++, k += 3) { const f = edge || i === 0 || i === w - 1 ? drop : 1, x = c * cosines[i], y = c * sines[i], r = f / Math.sqrt(x * x + y * y / (B * B) + s * s / c2), a = y / (B * B), b = s / c2, m = 1 / Math.sqrt(x * x + a * a + b * b); p[k] = x * r; p[k + 1] = y * r; p[k + 2] = s * r; n[k] = x * m; n[k + 1] = a * m; n[k + 2] = b * m; }
  }
}

// ---------------------------------------------------------------- globe
// Patch levels: 0 = the whole map; 1 = 4 x 2 patches of 90 degrees; each further level halves them.
const across = level => level ? 2 << level : 1, down = level => level ? 1 << level : 1;

export class Globe {
  /** layers: [{slot, folder, kind, top, colour, single, coarser, blank}], the first being the colour map, which fades in as it sharpens. land: raises the ground (land.js); grid: cells along each side of a patch; far: sharper squares from elsewhere (far.js). */
  constructor({ tiles, shape, layers, shared, defines, deepest = 6, thrifty = false, land = null, grid = GRID, far = null }) {
    Object.assign(this, { tiles, shape, layers, shared, defines, deepest, thrifty, land, grid, far }); this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; this.nodes = new Map(); this.built = new Set(); this.free = [[], []]; this.shown = new Set(); this.needs = []; this.frame = 0; this.dressing = 0; this.sharp = Math.max(...layers.map(l => l.top));
  }

  /** Change the maps this globe wears; patches in view fade over as the new ones arrive. */
  setLayers(layers) { this.layers = layers; this.sharp = Math.max(...layers.map(l => l.top)); this.dressing++; }

  /** Draw with a longer program from now on. */
  redefine(more) { this.defines = { ...this.defines, ...more }; for (const { mesh } of [...this.built, ...this.free.flat()]) { mesh.material.defines = this.defines; mesh.material.needsUpdate = true; } }

  /** Start over with other settings; the group and everything else that hangs on it stay. */
  redo({ layers, ...settings }) {
    for (const p of this.built) this.#release(p); for (const x of this.free.flat()) { this.group.remove(x.mesh); x.mesh.geometry.setIndex(null); x.mesh.geometry.deleteAttribute('uv'); x.mesh.geometry.dispose(); x.mesh.material.dispose(); }                    // the parts they share stay
    this.free = [[], []]; this.nodes.clear(); this.shown = new Set(); this.needs = []; Object.assign(this, settings); this.setLayers(layers);
  }

  /** One square of the map, whether or not it is ever drawn: where it lies, and a ball that holds all of it. */
  #node(L, c, r) {
    const id = L * 268435456 + r * 16384 + c; let p = this.nodes.get(id); if (p) return p;
    const dLon = 360 / across(L), dLat = 180 / down(L), lon0 = -180 + c * dLon, lat1 = 90 - r * dLat, high = this.land ? this.land.peak(lat1, lon0, dLat, dLon) : 0;
    const pts = []; for (let j = 0; j <= 2; j++) for (let i = 0; i <= 2; i++) pts.push(this.shape(lat1 - j / 2 * dLat, lon0 + i / 2 * dLon));
    const mid = L ? pts[4].slice(0, 3) : [0, 0, 0], size = L ? Math.max(...pts.map(q => Math.hypot(q[0] - mid[0], q[1] - mid[1], q[2] - mid[2]))) * 1.02 + high : 1.05, len = Math.hypot(...mid) || 1;
    p = { id, key: `${L}/${c}/${r}`, L, c, r, mid, size, flat: { mid: mid.slice(), size: size - high }, tall: high, dir: mid.map(v => v / len), turn: L ? Math.min(Math.PI, 2 * Math.asin(Math.min(1, size / 2 / len)) * 1.05) + Math.sqrt(2 * high) : Math.PI, at: { lat1, lon0, dLat, dLon }, kids: null, mesh: null, own: null, first: true, used: 0, seen: 0, near: 1, need: 0, split: false, asks: [], state: '' }; this.nodes.set(id, p); return p;
  }

  /** Give a square its mesh. Meshes are made once and then used for one square after another. */
  #build(p) {
    const { land } = this, root = !p.L, pool = this.free[root ? 0 : 1], { at } = p, grid = gridOf(...(root ? [96, 48] : land ? [this.grid, this.grid] : [GRID, GRID])); let x = pool.pop();
    if (!x) {
      const v4 = (...q) => ({ value: new THREE.Vector4(...q) }), own = { ...(this.shared.slopeMax ? { slopeMax: { value: this.shared.slopeMax.value } } : {}), mapFade: { value: 1 }, mapOld: { value: null }, mapOldRect: v4(), patchSpan: { value: new THREE.Vector2() }, geoRect: v4(), detail: { value: 0 }, ...(land ? land.slots() : {}) }; for (const l of this.layers) { own[l.slot] = { value: null }; own[l.slot + 'Rect'] = v4(0, 0, 1, 1); }
      const g = new THREE.BufferGeometry(), points = () => new THREE.BufferAttribute(new Float32Array(grid.points * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', points()); g.setAttribute('normal', points()); g.setAttribute('uv', grid.uv); g.setIndex(joined(grid, 1));
      const mesh = new THREE.Mesh(g, material(surface, { ...this.shared, ...own }, { defines: this.defines, depthTest: true, depthWrite: true })); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; this.group.add(mesh); x = { mesh, own };
    }
    const { own, mesh } = x, { position, normal } = mesh.geometry.attributes; fillPatch(this.shape, grid, position.array, normal.array, at, p.L > 6 && (land?.places || this.far) ? 5e-4 : 0); position.needsUpdate = normal.needsUpdate = true; mesh.visible = false;
    if (own.slopeMax) own.slopeMax.value = this.shared.slopeMax.value; own.mapFade.value = 1; own.mapOld.value = null; own.detail.value = 0; own.patchSpan.value.set(1 / across(p.L), 1 / down(p.L)); own.geoRect.value.set((at.lon0 + 180) / 360, (90 - at.lat1) / 180, at.dLon / 360, at.dLat / 180); if (land) land.reset(own);
    for (const l of this.layers) { own[l.slot].value = l.blank ?? this.tiles.blank; own[l.slot + 'Rect'].value.set(0, 0, 1, 1); } Object.assign(p, { mesh, own, grid, step: 1, first: true, state: '', asks: [], born: performance.now(), lifted: false, sharpest: false, bare: false }); this.built.add(p);
  }
  /** Its mesh is free for another square. */
  #release(p) { if (!p.mesh) return; this.land?.drop(p); p.mesh.visible = false; this.free[p.L ? 1 : 0].push({ mesh: p.mesh, own: p.own }); p.mesh = p.own = null; this.built.delete(p); }

  /** Is it complete: colours, and heights and shadows where the ground is raised? One that is on show without them already stays, and they come up in place. */
  #whole(p) { return !!p.mesh && !p.first && (!p.L || !this.land || !this.land.ready || !!p.land?.sun || p.bare); }

  /** Choose squares for this view. eye: camera in radii, planes: view edges in the same frame, focal: screen pixels per radian. calm: nothing moves, so there is time.
   *  A square only gives way to its four quarters once all of those that show are complete, and the other way round. Until then the old ones stay, so nothing pops, goes flat or has to be made in a hurry. */
  update(eye, planes, focal, now, small, sun, calm = false) {
    const frame = ++this.frame, { land } = this, d = Math.hypot(eye[0], eye[1], eye[2]), up = [eye[0] / d, eye[1] / d, eye[2] / d], over = Math.acos(Math.min(1, 1 / d)), out = [], needs = []; let fits = calm ? 6 : 2;
    const seen = p => {
      if (!p.L) return true; const m = p.mid, a = p.dir[0] * up[0] + p.dir[1] * up[1] + p.dir[2] * up[2]; if (Math.acos(a > 1 ? 1 : a < -1 ? -1 : a) > over + p.turn + .03) return false;
      for (const q of planes) if (q[0] * m[0] + q[1] * m[1] + q[2] * m[2] + q[3] < -p.size) return false; return true;
    };
    const splits = p => {
      const { L } = p, spot = this.#spot(p), m = p.mid; if (land && L > 4 && (spot || p.away)) { const by = spot ? spot.low ?? spot : p.own?.slopes.value.userData?.high ?? land.known.get(p.key) ?? land.low; if (by && p.fitted !== by && (fits > 0 || !p.fitted)) { fits--; this.#fit(p, spot, by); } }
      const sharp = Math.max(this.sharp, spot ? Math.max(spot.c, spot.n) : 0, p.photo ? this.far.c : 0), deepest = spot || p.away ? sharp + 2 : this.deepest, x = eye[0] - m[0], y = eye[1] - m[1], z = eye[2] - m[2];
      const near = p.near = Math.max(d - 1.002, Math.sqrt(x * x + y * y + z * z) - p.size, 1e-4), pixels = focal / near * (p.split ? 1.08 : 1), map = (2048 << L) / (2 * Math.PI); p.need = focal / near / map; return p.split = L < deepest && (land && !L ? pixels > 30 : L < sharp ? pixels > map * 1.15 : pixels > map * (land ? 2.6 : 5));
    };
    const quarters = p => { if (p.kids) return p.kids; const C = p.L ? p.c * 2 : 0, R = p.L ? p.r * 2 : 0; p.kids = []; for (let j = 0; j < 2; j++) for (let i = 0; i < (p.L ? 2 : 4); i++) p.kids.push(this.#node(p.L + 1, C + i, R + j)); return p.kids; };
    /** Finer squares that are still here from a moment ago, when they cover all of it. */
    const leftovers = (p, depth) => { if (!p.kids) return false; const mark = out.length; for (const q of p.kids) { if (!seen(q)) continue; if (this.#whole(q)) { q.used = now; q.near = p.near; q.need = p.need / 2; out.push(q); } else if (depth > 1 || !leftovers(q, depth + 1)) { out.length = mark; return false; } } return true; };
    /** gap: how many levels up the nearest complete square is. */
    const choose = (p, gap) => {
      if (!seen(p)) return true; p.used = now; const whole = this.#whole(p);
      if (splits(p)) { const mark = out.length; let all = true; for (const q of quarters(p)) if (!choose(q, whole ? 1 : gap + 1)) all = false; if (all) return true; out.length = mark; if (whole) { out.push(p); return true; } if (land && gap > 0 && gap % 3 === 0) { needs.push(p); p.gap = gap; } return false; }          // nothing complete is near: this one first, as a stepping stone, so that the ground sharpens in a few steps instead of lying there in flat slabs
      if (whole) { out.push(p); return true; } needs.push(p); p.gap = gap; return leftovers(p, 0);
    };
    const root = this.#node(0, 0, 0); if (!root.mesh) this.#build(root); if (!choose(root, 0)) out.push(root);
    // make what is missing, the nearest first, a little at a time: more when nothing moves, and when there is next to nothing to show yet
    needs.sort((a, b) => b.need / (1 + b.near) - a.need / (1 + a.near)); this.behind = needs.some(p => p.gap > 2); let room = calm ? 6 : this.behind ? 5 : 2; for (const p of needs) if (!p.mesh && room-- > 0) this.#build(p); this.needs = needs;
    const next = new Set(), dark = p => !p.L || p.dir[0] * sun[0] + p.dir[1] * sun[1] + p.dir[2] * sun[2] < Math.sin(p.turn) + .04; out.sort((a, b) => a.near - b.near); let rank = 0; for (const p of out) { next.add(p); p.rank = rank++; p.mesh.visible = true; this.#join(p, focal); this.#dress(p, p.need / (1 + p.near), now, small, dark(p)); }
    for (const p of needs) if (p.mesh && !next.has(p)) this.#dress(p, p.need / (1 + p.near) * .7, now, small, dark(p)); for (const p of this.shown) if (!next.has(p) && p.mesh) p.mesh.visible = false; this.shown = next;
    const most = land ? 84 : 60; if (this.built.size > most) { const old = [...this.built].filter(p => p.L && p.used < now - 1200).sort((a, b) => a.used - b.used); for (const p of old) { if (this.built.size <= most * .8) break; this.#release(p); } } else if (land && frame % 30 === 0) for (const p of this.built) if (p.land && p.used < now - 6000) this.land.drop(p); if (this.nodes.size > 6000) for (const [k, p] of this.nodes) { p.kids = null; if (!p.mesh && p.used < now - 20000) this.nodes.delete(k); }
  }

  /** Fewer, larger triangles where nobody can tell: neither from the curve of the ground, within half a dot, nor from its hills. */
  #join(p, focal) {
    const { grid } = p, cell = p.at.dLat / grid.ny * RAD, dots = focal / p.near, fits = k => (cell * k) ** 2 / 4 * dots < .4 && p.tall * dots < 6 / k; const step = fits(4) ? 4 : fits(2) ? 2 : 1; if (step !== p.step) { p.step = step; p.mesh.geometry.setIndex(joined(grid, step)); }
  }

  /** Bound a patch of a famous place by the lowest and highest ground in it, or it would seem nearer than it is and split for nothing. */
  #fit(p, spot, by) { const [lo, hi] = this.land.span(p.at, spot), km = this.land.km, k = 1 + (lo + hi) / 2 / km; for (let i = 0; i < 3; i++) p.mid[i] = p.flat.mid[i] * k; p.size = p.flat.size + (hi - lo) / 2 / km; p.fitted = by; }
  /** The famous place this patch shows some of, if there is one with sharper maps. Where squares from elsewhere reach (p.away), their photos go first (p.photo), except in the middle of a place whose own are better (own). Heights from elsewhere, where there are any, go with the photos. */
  #spot(p) { const list = this.land?.places; if (p.spots !== list) { p.spots = list; const { lat1, lon0, dLat, dLon } = p.at; p.found = list?.find(q => q.rect[0] < lon0 + dLon && q.rect[2] > lon0 && q.rect[1] < lat1 && q.rect[3] > lat1 - dLat) ?? null; if (p.found) { const [W, S, E, N] = p.found.rect, x = (E - W) * p.found.edge, y = (N - S) * p.found.edge; p.inner = !!p.found.own && lon0 > W + x && lon0 + dLon < E - x && lat1 < N - y && lat1 - dLat > S + y; } }
    if (this.far) { p.reach ??= p.L >= this.far.first - 1 && this.far.land ? this.far.covers(p.at) : p.L < this.far.first - 1 ? false : undefined; p.away = !!p.reach && this.far.alive; p.photo = p.away && !p.inner; } p.spot = p.found && !(p.photo && this.far.n) ? p.found : null; if (p.spot && this.far?.n) p.away = false; return p.spot; }

  hide() { if (!this.shown.size) return; for (const p of this.shown) if (p.mesh) p.mesh.visible = false; if (this.land) for (const p of [...this.built]) if (p.L) this.#release(p); this.shown = new Set(); this.needs = []; }

  /** Give a patch the sharpest tiles that have arrived, and ask for better ones. As long as no map comes or goes, it only repeats what it asked for last time. */
  #dress(p, urgency, now, small, dark) {
    const own = p.own, { tiles } = this, state = `${tiles.changes}/${this.dressing}/${this.still ?? ''}/${small ? 1 : 0}${dark ? 1 : 0}${p.away ? 1 : 0}${p.photo ? 1 : 0}${p.spot ? 1 : 0}`;
    if (p.state === state) tiles.again(p.asks); else { p.state = state; tiles.log = p.asks = []; this.#wear(p, urgency, now, small, dark); tiles.log = null; }
    if (own.mapFade.value < 1) own.mapFade.value = Math.min(1, (now - p.fadeFrom) / 350); else own.mapOld.value = own.map.value;
  }
  #wear(p, urgency, now, small, dark) {
    const own = p.own, gone = x => x?.userData.gone;   // maps dropped while this patch was out of sight
    if (gone(own.map.value)) p.first = true; for (const l of this.layers) if (gone(own[l.slot].value)) own[l.slot].value = l.blank ?? this.tiles.blank;
    if (gone(own.mapOld.value)) { own.mapOld.value = own.map.value; own.mapFade.value = 1; }
    for (const l of this.layers) {
      if (l.night && !dark) continue;                // city lights are only fetched where it is getting dark
      if (p.L) this.tiles.touch(`${l.folder}/${l.kind}0.webp`);
      const own2 = l.slot === 'map' || l.slot === 'slopes', { far } = this, away = p.photo && own2 && p.L >= far.first && (l.kind === 'c' || far.n > 0), name = (L, c, r) => `${away && L >= far.first ? `far/${far.world}` : within && L >= deep ? `places/${l.folder}` : l.folder}/${l.kind}${L}-${c}-${r}${away && L >= far.first ? '' : '.webp'}`, deep = p.spot && this.land?.deep[l.kind], within = !away && deep && p.L >= deep && own2, want = away ? l.kind === 'c' ? Math.min(p.L, far.c) : Math.max(far.first, Math.min(p.L - (l.coarser ?? 0), far.n)) : within ? Math.min(p.L, p.spot[l.kind]) : l.slot === this.still ? 0 : Math.max(0, Math.min(p.L - (l.coarser ?? (this.thrifty && l.kind === 'n' ? 1 : 0)), l.top)); let got = null, L = want;
      for (; L >= 0; L--) {
        const k = p.L - L, c = L ? p.c >> k : 0, r = L ? p.r >> k : 0, path = L ? name(L, c, r) : small && l.slot === 'map' ? `${l.folder}/s.webp` : `${l.folder}/${l.kind}0.webp`;
        const t = L === want || L === 0 ? this.tiles.get(path, (L === 0 ? 50 : 1) * urgency * (l.weight ?? 1), { colour: l.colour !== false, single: l.single, wrap: L === 0, keep: small && l.slot === 'map' && L === 0 }) : this.tiles.has(path) ? this.tiles.get(path, urgency) : null;
        if (t) { got = { t, L, c, r }; break; }
      }
      if (own2 && want > (away ? far.first : 3) && (!got || got.L < want - 3)) { const L = away ? Math.max(far.first, want - 3) : want - 3, k = p.L - L; this.tiles.get(name(L, p.c >> k, p.r >> k), urgency * 8, { colour: l.colour !== false, single: l.single }); }      // something in between first, for many patches at once
      if (l.slot === 'slopes') p.sharpest = got?.L === want;
      const u = p.own; if (!got) { if (l.slot === 'map' && !small && p.first) { const t = this.tiles.get(`${l.folder}/s.webp`, 100 * urgency, { wrap: true, keep: true }); if (t) got = { t, L: 0, c: 0, r: 0 }; } if (!got) continue; }
      if (u[l.slot].value === got.t) continue;
      // where this patch sits inside that tile
      const nx = got.L ? across(p.L) / across(got.L) : across(p.L), ny = got.L ? down(p.L) / down(got.L) : down(p.L), rect = u[l.slot + 'Rect'].value;
      if (l.slot === 'map') own.detail.value = away && got.L >= far.first ? Math.min(1, (got.L - 5) / 3) : 0;
      const x = (p.c - got.c * nx) / nx, y = (p.r - got.r * ny) / ny, w = 1 / nx, h = 1 / ny;
      if (l.slot === 'map') { if (!p.first) { u.mapOld.value = u.map.value; u.mapOldRect.value.copy(rect); p.fadeFrom = now; u.mapFade.value = 0; } else { u.mapOld.value = got.t; u.mapFade.value = 1; } p.first = false; }
      if (got.L) rect.set(GUTTER + x * SPAN, GUTTER + y * SPAN, w * SPAN, h * SPAN); else rect.set(x, y, w, h);
      u[l.slot].value = got.t; if (l.slot === 'slopes' && u.slopeMax) u.slopeMax.value = got.t.userData.high?.slope ?? (within && got.L >= deep ? p.spot.slope : this.shared.slopeMax.value);
    }
  }
  get ready() { return [...this.shown].every(p => !p.first); }
}
