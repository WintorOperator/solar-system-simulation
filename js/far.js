// Sharp photos and heights of Earth, fetched square by square while zooming in. They come from two open services, not from this website:
// photos from Sentinel-2 cloudless 2016 by EOX, heights from the Terrain Tiles on Amazon's open data. A few workers fetch and prepare them (one of
// them the heights, whose squares it shares between neighbours), so that moving stays smooth. Where a service does not answer, the page goes on with its own maps.
export const FAR = { first: 6, c: 11, n: 10 };      // the levels they add: colours down to 10 m a dot, heights to about 40 m

export class Far {
  constructor() {
    this.waiting = new Map(); this.id = 0; this.misses = 0; this.until = 0; this.failing = 0; this.worked = false; this.team = null; this.turn = 0; this.land = null; this.onback = null;
    this.able = typeof Worker === 'function' && typeof OffscreenCanvas === 'function' && typeof DecompressionStream === 'function' && !navigator.connection?.saveData;
  }
  /** Is it worth asking for more now? After four misses in a row it rests for half a minute. */
  get ok() { return this.able && navigator.onLine !== false && performance.now() > this.until; }
  /** Can the page count on it? What has come in stays on show through a short trouble. */
  get alive() { return this.able && (this.worked && (!this.failing || performance.now() - this.failing < 90000) || this.ok); }

  /** Where there is land or shallow water, in cells of a third of a degree: photos of the open sea would show nothing. */
  async begin() {
    if (!this.able || this.asked) return; this.asked = true;
    try { const m = await createImageBitmap(await fetch('maps/earth/shore.webp').then(r => r.blob())), c = new OffscreenCanvas(1024, 512), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(m, 0, 0); const { data } = g.getImageData(0, 0, 1024, 512); this.land = Uint8Array.from({ length: 1024 * 512 }, (_, i) => data[i * 4] > 100 ? 1 : 0); } catch { this.land = new Uint8Array(1024 * 512).fill(1); /* then ask everywhere */ } this.onback?.();
  }
  /** Is there something to see in this square? */
  covers({ lat1, lon0, dLat, dLon }) {
    if (lat1 > 83.5 || lat1 - dLat < -60 || !this.land) return false; const x0 = Math.floor((lon0 + 180) / 360 * 1024), x1 = Math.ceil((lon0 + dLon + 180) / 360 * 1024), y0 = Math.floor((90 - lat1) / 180 * 512), y1 = Math.ceil((90 - lat1 + dLat) / 180 * 512);
    for (let y = y0; y < Math.max(y1, y0 + 1); y++) for (let x = x0; x < Math.max(x1, x0 + 1); x++) if (this.land[y * 1024 + x]) return true; return false;
  }

  /** One prepared square: { image, heights, slope, low, high }. path: far/c9-300-120 or far/n8-150-60 */
  get(path) {
    this.team ??= Array.from({ length: (navigator.hardwareConcurrency ?? 4) > 4 ? 4 : 3 }, () => { const w = new Worker(new URL('./far-worker.js', import.meta.url)); w.onmessage = ({ data }) => { const w = this.waiting.get(data.id); this.waiting.delete(data.id); if (data.error) { this.#missed(); w?.[1](new Error(data.error)); } else { this.misses = this.failing = 0; this.worked = true; w?.[0](data); } }; w.onerror = () => { this.able = false; for (const w of this.waiting.values()) w[1](new Error('no worker')); this.waiting.clear(); }; return w; });
    const [, kind, L, c, r] = /([cn])(\d+)-(\d+)-(\d+)$/.exec(path), id = ++this.id, at = kind === 'n' ? 0 : 1 + this.turn++ % (this.team.length - 1); return new Promise((yes, no) => { this.waiting.set(id, [yes, no]); this.team[at].postMessage({ id, kind, L: +L, c: +c, r: +r }); });
  }
  #missed() { if (++this.misses >= 4) { this.misses = 0; this.failing ||= performance.now(); this.until = performance.now() + 30000; setTimeout(() => this.onback?.(), 30100); this.onback?.(); } }
}
