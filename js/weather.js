// Earth's clouds: a film made from a year of satellite pictures, one every six hours. Between two pictures the clouds are
// carried along the way they really drifted. Where that year ends, fresh pictures go on, one every three hours (js/live.js).
// Some famous days since 1988 have pictures of their own. Every other date borrows the same day of that year, as typical weather.
import * as THREE from 'three';
import { material, pass } from './render.js';
import { reel, fluff } from './shaders.js';
import { civilJD } from './time.js';

const YEAR = 365.2425, DAY = 4, LIVE = -1, LINGER = .375;      // pictures in a day; each day of film starts with a complete picture. The newest picture stays up to nine hours if no other follows

/** Find the single pictures inside a WebM film. */
function cut(buffer) {
  const b = new Uint8Array(buffer), out = [];
  const number = (p, keep) => { let n = 1; while (n < 8 && !(b[p] & (0x80 >> (n - 1)))) n++; let v = keep ? b[p] : b[p] & (0xff >> n), open = v === (0xff >> n); for (let i = 1; i < n; i++) { v = v * 256 + b[p + i]; open = open && b[p + i] === 255; } return [v, p + n, open]; };
  const walk = (p, end) => {
    while (p < end - 1) {
      const [id, a] = number(p, true), [size, q, open] = number(a), stop = open ? end : Math.min(end, q + size);
      if (id === 0x18538067 || id === 0x1f43b675 || id === 0xa0) walk(q, stop);                        // containers
      else if (id === 0xa3 || id === 0xa1) out.push(b.subarray(number(q)[1] + 3, stop));                // one picture
      p = stop;
    }
  };
  walk(0, b.length); return out;
}

const LOOK = { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, wrapS: THREE.RepeatWrapping };
/** A sheet of billows and wisps that repeats without a seam, for detail finer than any satellite picture. */
export function makeFluff(renderer) { const sheet = new THREE.WebGLRenderTarget(512, 512, { ...LOOK, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true }); pass(renderer, material(fluff, {}), sheet); renderer.setRenderTarget(null); return sheet.texture; }

export class Weather {
  /** films, runs: [{file, at, u0, n}]: n pictures from number at in a file, the first one u0 days from noon on 1 January 2000, universal time. The films together are one whole year; the runs are famous days. */
  constructor(renderer, folder, { size: [W, H, tall], films, runs = [] }) {
    Object.assign(this, { renderer, folder, W, H, tall }); this.films = [...films, ...runs]; this.months = films.length; this.reels = new Map(); this.year = [films[0].u0, films.at(-1).u0 + films.at(-1).n / DAY]; this.days = new Map(); this.on = false; this.real = false; this.shown = ''; this.stamp = 0; this.failed = 0; this.live = null;
    this.target = new THREE.WebGLRenderTarget(W, H, { ...LOOK, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 4 });
    this.reel = material(reel, { a: { value: null }, b: { value: null }, part: { value: 0 }, drifting: { value: 1 }, size: { value: new THREE.Vector2(W, H) }, tall: { value: tall } });
  }

  /** Fresh pictures: {from, per, seen, n, parts}: per pictures a day, seen of them from satellites and the rest only carried on; one file for each day. */
  renew(film, base) { if (this.live?.parts.at(-1) === film.parts.at(-1) && this.live.n === film.n) return; this.live = { ...film, u0: film.from, base }; this.shown = ''; this.onchange?.(); }
  #film(i) { return i === LIVE ? this.live : this.films[i]; }
  /** Which file a picture is in, and which of that file's groups; a group starts with a complete picture. */
  #place([i, k]) { const f = this.#film(i), per = f.per ?? DAY, g = Math.floor(k / per); return { f, per, g, file: f.parts ? f.parts[g] : f.file, first: g * per, skip: f.parts ? g * per : -(f.at ?? 0), key: f.parts ? f.parts[g] : `${i}/${g}` }; }

  /** Where the clouds at this moment come from: 'seen', 'carried' on from the last picture, or null. */
  source(t) { const u = civilJD(t) - 2451545, f = this.live; if (f && u >= f.u0) { const x = (u - f.u0) * f.per; return x <= f.seen - .5 ? { how: 'seen', u: f.u0 + Math.round(Math.min(x, f.seen - 1)) / f.per } : u <= f.u0 + (f.n - 1) / f.per + LINGER ? { how: 'carried', u: f.u0 + (f.seen - 1) / f.per } : null; } return this.covers(t) ? { how: 'seen', u: Math.round(u * DAY) / DAY } : null; }
  /** Is there a real satellite picture for this moment? */
  covers(t) { const u = civilJD(t) - 2451545, half = .5 / DAY, f = this.live; if (f && u >= f.u0 && u <= f.u0 + (f.n - 1) / f.per + LINGER) return true; return this.films.some((f, i) => i < this.months ? false : u >= f.u0 - half && u <= f.u0 + (f.n - .5) / DAY) || u >= this.year[0] && u < this.year[1] - half; }

  /** Can this device play the film? */
  static async able() { try { return typeof VideoDecoder === 'function' && (await VideoDecoder.isConfigSupported({ codec: 'vp09.00.40.08', codedWidth: 1536, codedHeight: 960 })).supported; } catch { return false; } }

  /** The picture before this moment and the one after it: [film, number] twice, and how far along between them. */
  #find(u) {
    const f = this.live; if (f && u >= f.u0 && u <= f.u0 + (f.n - 1) / f.per + LINGER) { const x = Math.min((u - f.u0) * f.per, f.n - 1), k = Math.min(Math.floor(x), Math.max(0, f.n - 2)); this.real = true; return { a: [LIVE, k], b: [LIVE, Math.min(k + 1, f.n - 1)], part: x - k, wraps: false }; }
    for (let i = this.months; i < this.films.length; i++) {
      const x = (u - this.films[i].u0) * DAY, last = this.films[i].n - 1; if (x <= -1 || x >= last + 1) continue; this.real = x > -.5 && x < last + .5; const k = Math.floor(x); if (x >= 0 && x < last) return { a: [i, k], b: [i, k + 1], part: x - k, wraps: false };
      const usual = this.#typical(u), other = usual.part < .5 ? usual.a : usual.b; return x < 0 ? { a: other, b: [i, 0], part: x + 1, wraps: true } : { a: [i, last], b: other, part: x - last, wraps: true };      // fade from the usual weather of the season into the real thing, and back
    }
    return this.#typical(u);
  }
  #typical(u) {
    this.real = u >= this.year[0] && u < this.year[1] - 1 / DAY; if (!this.real) { u -= Math.round(Math.floor((u - this.year[0]) / YEAR) * YEAR); if (u < this.year[0]) u += Math.round(YEAR); }
    const x = (u - this.year[0]) * DAY; let k = Math.floor(x), i = 0; const part = x - k; while (i < this.months - 1 && k >= this.films[i].n) k -= this.films[i++].n; k = Math.min(k, this.films[i].n - 1);
    return { a: [i, k], b: k + 1 < this.films[i].n ? [i, k + 1] : i + 1 < this.months ? [i + 1, 0] : [0, 0], part, wraps: k + 1 >= this.films[i].n && i + 1 >= this.months };
  }
  #have(p) { const { per, key } = this.#place(p), d = this.days.get(key); if (d) d.used = ++this.stamp; return d?.pictures?.[p[1] % per] ?? null; }

  /** Decode one day of film: four pictures. */
  async #load([i, k]) {
    const { f: film, per, file, first, skip, key } = this.#place([i, k]); if (this.days.has(key) || this.working) return; const day = { used: ++this.stamp, pictures: null }; this.days.set(key, day); this.working = true;
    let reel = this.reels.get(file); if (!reel) this.reels.set(file, reel = { cuts: null, coming: null, used: 0 });
    try {
      reel.cuts ??= await (reel.coming ??= fetch((film.base ?? this.folder) + file).then(r => { if (!r.ok) throw new Error(`${file}: ${r.status}`); return r.arrayBuffer(); }).then(cut)); reel.used = this.stamp;
      const frames = [], player = new VideoDecoder({ output: f => frames.push(createImageBitmap(f, { colorSpaceConversion: 'none' }).finally(() => f.close())), error: e => { player.broken = e; } });
      player.configure({ codec: 'vp09.00.40.08', codedWidth: this.W, codedHeight: this.tall, optimizeForLatency: true });
      for (let n = first; n < Math.min(film.n, first + per); n++) player.decode(new EncodedVideoChunk({ type: n % per ? 'delta' : 'key', timestamp: n * 1000, data: reel.cuts[n - skip] }));
      await player.flush(); player.close(); day.pictures = (await Promise.all(frames)).map(image => { const x = new THREE.Texture(image); x.flipY = false; x.format = THREE.RedFormat; x.generateMipmaps = false; x.minFilter = x.magFilter = THREE.LinearFilter; x.wrapS = THREE.RepeatWrapping; x.needsUpdate = true; this.renderer.initTexture(x); image.close(); x.image = null; return x; }); this.failed = 0;
      const old = [...this.days].filter(d => d[1].pictures).sort((p, q) => p[1].used - q[1].used); while (old.length > 6) { const [k, d] = old.shift(); d.pictures.forEach(x => x.dispose()); this.days.delete(k); }
      const reels = [...this.reels].filter(([, r]) => r.cuts).sort((p, q) => p[1].used - q[1].used); while (reels.length > 3) this.reels.delete(reels.shift()[0]);
    } catch (e) { reel.coming = null; this.days.delete(key); this.failed++; this.again = performance.now() + 2000 * 2 ** Math.min(5, this.failed); if (this.failed === 2) console.warn('Cloud film not loading:', e.message); }
    this.working = false; this.onchange?.();
  }

  /** Bring the sky to this moment. rate: days per second. Returns true when the picture changed. */
  update(t, rate) {
    const u = civilJD(t) - 2451545, speed = Math.abs(rate); if (speed > 2.5 && this.on) return false;                      // months rush by: hold the sky still
    const { a, b, part, wraps } = this.#find(u), A = this.#have(a), B = this.#have(b), now = performance.now();
    if (!(this.again > now)) { if (!A) this.#load(a); else if (!B) this.#load(b); else if (rate) { const f = this.#film(a[0]), k = a[1] + (f.per ?? DAY) * Math.sign(rate); if (k >= 0 && k < f.n) this.#load([a[0], k]); } }
    if (!A && !B) return false; const mix = A && B ? part : A ? 0 : 1, id = `${a}|${mix.toFixed(3)}|${!!A}${!!B}`; if (id === this.shown) return false; this.shown = id;
    const q = this.reel.uniforms; q.a.value = A ?? B; q.b.value = B ?? A; q.part.value = mix; q.drifting.value = A && B && !wraps ? 1 : 0; pass(this.renderer, this.reel, this.target); this.renderer.setRenderTarget(null); this.on = true; return true;
  }
}
