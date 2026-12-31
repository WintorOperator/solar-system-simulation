// Globes cut into patches. Near the camera a patch splits into four sharper ones and fetches finer map tiles;
// far away one coarse patch wraps the whole world. Tiles stream in as needed and old ones are dropped.
import * as THREE from 'three';
import { surface } from '../../js/shaders.js';
import { material } from '../../js/render.js';
import { source } from '../../js/worlds.js';

const GRID = 32, RAD = Math.PI / 180, GUTTER = 8 / 1040, SPAN = 1024 / 1040;

// ---------------------------------------------------------------- map tiles
const AS_IS = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
export class Tiles {
  constructor(renderer, folder, index, { anisotropy = 4, budget = 260e6 } = {}) {
    Object.assign(this, { renderer, folder, index, anisotropy, budget }); this.all = new Map(); this.loading = 0; this.arrived = []; this.frame = 0; this.bytes = 0; this.onchange = null; this.fars = {}; this.flying = 0;
    this.blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.blank.needsUpdate = true;
    this.level = [2, 3].map(n => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 0].slice(0, n)), 1, n, THREE.RedFormat); t.unpackAlignment = 1; t.needsUpdate = true; return t; });      // flat ground, for slope maps that have not arrived
  }

  /** The texture at this path if it is here; otherwise null, and it joins the queue (urgent ones first). */
  get(path, urgency = 0, { colour = true, wrap = false, keep = false, single = false, exact = false } = {}) {
    let t = this.all.get(path);
    if (!t) this.all.set(path, t = { path, ...source(path, this.index), colour, wrap, keep, single, exact, state: 'wanted', texture: null, bytes: 0, tries: 0, asked: -1, urgency: 0, retryAt: 0 });
    if (t.asked !== this.frame) { t.asked = this.frame; t.urgency = urgency; } else t.urgency = Math.max(t.urgency, urgency);
    return t.state === 'ready' ? t.texture : null;
  }
  has(path) { return this.all.get(path)?.state === 'ready'; }
  /** Still in use, though nobody asked for it this frame. */
  touch(path) { const t = this.all.get(path); if (t) t.asked = this.frame; }

  /** Load one now, for the opening screen. */
  async need(path, options) { this.get(path, 1e9, options); const t = this.all.get(path); if (t.state === 'wanted') await this.#fetch([t]); this.#upload(t); }

  /** Download one file and hand out the tiles in it. */
  async #fetch(tiles) {
    const { file, corner } = tiles[0], join = t => { t.state = 'loading'; }; tiles.forEach(join); const away = tiles[0].far; if (away) this.flying++; else this.loading++;
    try {
      if (away) { const t = tiles[0], q = await this.fars[file.split('/')[1]].get(file); t.image = q.image; t.facts = q; t.state = 'arrived'; this.arrived.push(t); this.flying--; return; }
      const r = await fetch(this.folder + file); if (!r.ok) throw new Error(`${file}: ${r.status}`); const whole = await createImageBitmap(await r.blob(), AS_IS);
      if (corner) for (const t of this.all.values()) if (t.file === file && t.state === 'wanted') { join(t); tiles.push(t); }      // asked for while the file was on its way
      for (const t of tiles) { t.image = t.corner ? await createImageBitmap(whole, ...t.corner, t.size ? { ...AS_IS, resizeWidth: t.size[0], resizeHeight: t.size[1], resizeQuality: 'high' } : AS_IS) : whole; t.state = 'arrived'; this.arrived.push(t); }
      if (corner) whole.close();
    } catch (e) { for (const t of tiles) if (t.state === 'loading') { t.state = 'wanted'; t.tries++; t.retryAt = performance.now() + 1500 * 2 ** Math.min(t.far ? 2 : 6, t.tries); if (t.tries === 3) console.warn('Map tile not loading:', e.message); } }
    if (away) this.flying--; else this.loading--;
  }

  #upload(t) {
    if (t.state !== 'arrived') return;
    const i = this.arrived.indexOf(t); if (i >= 0) this.arrived.splice(i, 1);
    const x = new THREE.Texture(t.image); x.flipY = false; x.userData.wide = t.image.width; x.colorSpace = t.colour ? THREE.SRGBColorSpace : THREE.NoColorSpace; x.anisotropy = this.anisotropy; x.generateMipmaps = !t.exact; if (t.single) x.format = THREE.RedFormat;   // clouds and lamps need one channel, a quarter of the memory
    x.minFilter = t.exact ? THREE.NearestFilter : THREE.LinearMipmapLinearFilter; x.magFilter = t.exact ? THREE.NearestFilter : THREE.LinearFilter; if (t.wrap) x.wrapS = THREE.RepeatWrapping; x.needsUpdate = true; this.renderer.initTexture(x);
    t.bytes = t.image.width * t.image.height * (t.single ? 1.34 : 5.34); this.bytes += t.bytes; t.image.close?.(); t.image = null; t.texture = x; if (t.facts?.heights) { const { heights, slope, low, high } = t.facts, n = Math.sqrt(heights.length); x.userData.high = { list: heights, n, low, high, slope, texture: null }; this.bytes += t.high = heights.byteLength * 2; t.bytes += t.high; } t.facts = null; t.state = 'ready'; this.onchange?.();
  }

  /** Once a frame: start downloads, hand at most a little work to the graphics chip, forget what is no longer seen. */
  tick(limit = 1.2e6) {
    const now = performance.now(), wanted = [];
    this.arrived = this.arrived.filter(t => { if (!t.far || t.asked >= this.frame - 12) return true; t.image.close?.(); this.all.delete(t.path); return false; });      // passed on the way, and out of sight by now
    for (let spent = 0; this.arrived.length && spent < limit;) { const t = this.arrived.sort((a, b) => (b.asked >= this.frame - 1) - (a.asked >= this.frame - 1) || b.urgency - a.urgency)[0]; spent += t.image.width * t.image.height; this.#upload(t); }
    for (const t of this.all.values()) if (t.state === 'wanted' && t.asked >= this.frame - 1 && t.retryAt < now) wanted.push(t);
    wanted.sort((a, b) => b.urgency - a.urgency); for (let i = 0; i < wanted.length; i++) if (wanted[i].far) { const [t] = wanted.splice(i--, 1); if (this.flying < 7 && this.fars[t.path.split('/')[1]]?.ok) this.#fetch([t]); }
    while (this.loading < 4 && wanted.length) { const { file } = wanted[0], mates = wanted.filter(t => t.file === file); for (const t of mates) wanted.splice(wanted.indexOf(t), 1); this.#fetch(mates); }
    if (this.bytes > this.budget) {
      const old = [...this.all.values()].filter(t => t.state === 'ready' && !t.keep && t.asked < this.frame - 30).sort((a, b) => a.asked - b.asked);
      for (const t of old) { if (this.bytes < this.budget * .85) break; t.texture.userData.gone = true; t.texture.userData.high?.texture?.dispose(); t.texture.dispose(); this.bytes -= t.bytes; this.all.delete(t.path); }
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
  if (kind === 'level') return (lat, lon) => {     // latitude measured from the local horizon, as on Earth's maps
    const s = Math.sin(lat * RAD), k = Math.cos(lat * RAD), N = 1 / Math.sqrt(k * k + c2 * s * s), x = Math.cos(lon * RAD), y = Math.sin(lon * RAD); return [N * k * x, N * k * y, c2 * N * s, k * x, k * y, s];
  };
  return (lat, lon) => {                           // latitude measured at the centre
    const k = Math.cos(lat * RAD), x = k * Math.cos(lon * RAD), y = k * Math.sin(lon * RAD), z = Math.sin(lat * RAD), r = 1 / Math.hypot(x, y / B, z / C), n = [x, y / B / B, z / c2], m = Math.hypot(...n);
    return [x * r, y * r, z * r, n[0] / m, n[1] / m, n[2] / m];
  };
}

function patchGeometry(shape, lat1, lon0, dLat, dLon, nx = GRID, ny = GRID, hem = 0) {
  // (nx+3) x (ny+3) points: the outer ring is a skirt that hides hairline gaps between neighbours of different sharpness
  const w = nx + 3, h = ny + 3, p = new Float32Array(w * h * 3), n = new Float32Array(w * h * 3), uv = new Float32Array(w * h * 2), geo = new Float32Array(w * h * 2), index = [];
  const drop = 1 - Math.max(Math.min(.02, dLon * RAD * .006), hem);          // hem: longer skirts where the ground is steep
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) {
    const x = Math.min(1, Math.max(0, (i - 1) / nx)), y = Math.min(1, Math.max(0, (j - 1) / ny)), skirt = i === 0 || j === 0 || i === w - 1 || j === h - 1 ? drop : 1, q = shape(lat1 - y * dLat, lon0 + x * dLon);
    p[k * 3] = q[0] * skirt; p[k * 3 + 1] = q[1] * skirt; p[k * 3 + 2] = q[2] * skirt; n[k * 3] = q[3]; n[k * 3 + 1] = q[4]; n[k * 3 + 2] = q[5];
    uv[k * 2] = x; uv[k * 2 + 1] = y; geo[k * 2] = (lon0 + x * dLon + 180) / 360; geo[k * 2 + 1] = (90 - lat1 + y * dLat) / 180;
    if (i < w - 1 && j < h - 1) index.push(k, k + w, k + 1, k + 1, k + w, k + w + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('geo', new THREE.BufferAttribute(geo, 2)); g.setIndex(index);
  return g;
}

// ---------------------------------------------------------------- globe
// Patch levels: 0 = the whole map; 1 = 4 x 2 patches of 90 degrees; each further level halves them.
const across = level => level ? 2 << level : 1, down = level => level ? 1 << level : 1;

export class Globe {
  /** layers: [{slot, folder, kind, top, colour, single, coarser, blank}], the first being the colour map, which fades in as it sharpens. land: raises the ground (land.js); grid: cells along each side of a patch; far: sharper squares from elsewhere (far.js). */
  constructor({ tiles, shape, layers, shared, defines, deepest = 6, thrifty = false, land = null, grid = GRID, far = null }) {
    Object.assign(this, { tiles, shape, layers, shared, defines, deepest, thrifty, land, grid, far }); this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; this.patches = new Map(); this.shown = new Set(); this.sharp = Math.max(...layers.map(l => l.top));
  }

  /** Change the maps this globe wears; patches in view fade over as the new ones arrive. */
  setLayers(layers) { this.layers = layers; this.sharp = Math.max(...layers.map(l => l.top)); }

  /** Start over with other settings; the group and everything else that hangs on it stay. */
  redo({ layers, ...settings }) { for (const p of this.patches.values()) this.#drop(p); this.patches.clear(); this.shown.clear(); Object.assign(this, settings); this.setLayers(layers); }
  #drop(p) { this.land?.drop(p); this.group.remove(p.mesh); p.mesh.geometry.dispose(); p.mesh.material.dispose(); }

  #patch(L, c, r) {
    const key = `${L}/${c}/${r}`; let p = this.patches.get(key); if (p) return p;
    const dLon = 360 / across(L), dLat = 180 / down(L), lon0 = -180 + c * dLon, lat1 = 90 - r * dLat, own = { ...(this.shared.slopeMax ? { slopeMax: { value: this.shared.slopeMax.value } } : {}), mapFade: { value: 1 }, mapOld: { value: null }, mapOldRect: { value: new THREE.Vector4() }, patchSpan: { value: new THREE.Vector2(1 / across(L), 1 / down(L)) }, detail: { value: 0 } }, { land } = this, grid = land && L ? this.grid : GRID, high = land ? land.peak(lat1, lon0, dLat, dLon) : 0;
    if (land) Object.assign(own, land.slots());
    for (const l of this.layers) { own[l.slot] = { value: l.blank ?? this.tiles.blank }; own[l.slot + 'Rect'] = { value: new THREE.Vector4(0, 0, 1, 1) }; }
    const mat = material(surface, { ...this.shared, ...own }, { defines: this.defines, depthTest: true, depthWrite: true }), geometry = patchGeometry(this.shape, lat1, lon0, dLat, dLon, L ? grid : 96, L ? grid : 48, L > 6 && (land?.places || this.far) ? 5e-4 : 0);
    const mesh = new THREE.Mesh(geometry, mat); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.visible = false; this.group.add(mesh);
    // a bounding ball, from corners, edges and middle
    const pts = []; for (let j = 0; j <= 2; j++) for (let i = 0; i <= 2; i++) pts.push(this.shape(lat1 - j / 2 * dLat, lon0 + i / 2 * dLon));
    const mid = L ? pts[4].slice(0, 3) : [0, 0, 0], size = L ? Math.max(...pts.map(q => Math.hypot(q[0] - mid[0], q[1] - mid[1], q[2] - mid[2]))) * 1.02 + high : 1.05, len = Math.hypot(...mid) || 1;
    p = { key, L, c, r, mesh, own, mid, size, flat: { mid: mid.slice(), size: size - high }, dir: mid.map(v => v / len), turn: L ? Math.min(Math.PI, 2 * Math.asin(Math.min(1, size / 2 / len)) * 1.05) + Math.sqrt(2 * high) : Math.PI, at: { lat1, lon0, dLat, dLon }, first: true, used: 0 }; this.patches.set(key, p); return p;
  }

  /** Choose patches for this view. eye: camera in radii, planes: view edges in the same frame, focal: screen pixels per radian. */
  update(eye, planes, focal, now, small, sun) {
    const d = Math.hypot(...eye), up = eye.map(v => v / d), over = Math.acos(Math.min(1, 1 / d)), pick = [];
    const visit = (L, c, r) => {
      const p = this.#patch(L, c, r), m = p.mid;
      if (L) {
        if (Math.acos(Math.max(-1, Math.min(1, p.dir[0] * up[0] + p.dir[1] * up[1] + p.dir[2] * up[2]))) > over + p.turn + .03) return;
        for (const q of planes) if (q[0] * m[0] + q[1] * m[1] + q[2] * m[2] + q[3] < -p.size) return;
      }
      const spot = this.#spot(p); if (this.land && L > 4 && (spot || p.away)) { const by = spot ? spot.low ?? spot : p.own.slopes.value.userData?.high ?? this.land.known.get(p.key) ?? this.land.low; if (by && p.fitted !== by) this.#fit(p, spot, by); } const sharp = Math.max(this.sharp, spot ? Math.max(spot.c, spot.n) : 0, p.photo ? this.far.c : 0), deepest = spot || p.away ? sharp + 2 : this.deepest;
      const near = Math.max(d - 1.002, Math.hypot(eye[0] - m[0], eye[1] - m[1], eye[2] - m[2]) - p.size, 1e-4), pixels = focal / near, map = (2048 << L) / (2 * Math.PI);
      if (L < deepest && (this.land && !L ? pixels > 30 : L < sharp ? pixels > map * 1.15 : pixels > map * (this.land ? 2.6 : 5))) { const C = L ? c * 2 : 0, R = L ? r * 2 : 0; for (let j = 0; j < 2; j++) for (let i = 0; i < (L ? 2 : 4); i++) visit(L + 1, C + i, R + j); return; }
      pick.push([p, pixels / map, near]);
    };
    visit(0, 0, 0);
    const next = new Set();
    for (const [p, need, near] of pick) { next.add(p); p.used = now; p.mesh.visible = true; this.#dress(p, need / (1 + near), now, small, !p.L || p.dir[0] * sun[0] + p.dir[1] * sun[1] + p.dir[2] * sun[2] < Math.sin(p.turn) + .04); }
    for (const p of this.shown) if (!next.has(p)) p.mesh.visible = false;
    this.shown = next;
    if (this.patches.size > 90) for (const [k, p] of this.patches) if (p.used < now - 8000) { this.#drop(p); this.patches.delete(k); }
    if (this.land) for (const p of this.patches.values()) if (p.land && p.used < now - 4000) this.land.drop(p);
  }

  /** Bound a patch of a famous place by the lowest and highest ground in it, or it would seem nearer than it is and split for nothing. */
  #fit(p, spot, by) { const [lo, hi] = this.land.span(p.at, spot), km = this.land.km, k = 1 + (lo + hi) / 2 / km; for (let i = 0; i < 3; i++) p.mid[i] = p.flat.mid[i] * k; p.size = p.flat.size + (hi - lo) / 2 / km; p.fitted = by; }
  /** The famous place this patch shows some of, if there is one with sharper maps. Where squares from elsewhere reach (p.away), their photos go first (p.photo), except in the middle of a place whose own are better (own). Heights from elsewhere, where there are any, go with the photos. */
  #spot(p) { const list = this.land?.places; if (p.spots !== list) { p.spots = list; const { lat1, lon0, dLat, dLon } = p.at; p.found = list?.find(q => q.rect[0] < lon0 + dLon && q.rect[2] > lon0 && q.rect[1] < lat1 && q.rect[3] > lat1 - dLat) ?? null; if (p.found) { const [W, S, E, N] = p.found.rect, x = (E - W) * p.found.edge, y = (N - S) * p.found.edge; p.inner = !!p.found.own && lon0 > W + x && lon0 + dLon < E - x && lat1 < N - y && lat1 - dLat > S + y; } }
    if (this.far) { p.reach ??= p.L >= this.far.first - 1 && this.far.land ? this.far.covers(p.at) : p.L < this.far.first - 1 ? false : undefined; p.away = !!p.reach && this.far.alive; p.photo = p.away && !p.inner; } p.spot = p.found && !(p.photo && this.far.n) ? p.found : null; if (p.spot && this.far?.n) p.away = false; return p.spot; }

  hide() { for (const p of this.shown) p.mesh.visible = false; if (this.land && this.shown.size) for (const p of this.patches.values()) this.land.drop(p); this.shown = new Set(); }

  /** Give a patch the sharpest tiles that have arrived, and ask for better ones. */
  #dress(p, urgency, now, small, dark) {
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
      if (away && want > far.first && (!got || got.L < want - 3)) { const L = Math.max(far.first, want - 3), k = p.L - L; this.tiles.get(name(L, p.c >> k, p.r >> k), urgency * 8, { colour: l.colour !== false, single: l.single }); }      // something in between first, for many patches at once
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
    if (own.mapFade.value < 1) own.mapFade.value = Math.min(1, (now - p.fadeFrom) / 350); else own.mapOld.value = own.map.value;
  }
  get ready() { return [...this.shown].every(p => !p.first); }
}
