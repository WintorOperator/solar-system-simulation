// Sharp photos of Earth, Mars, the Moon and Mercury, a sharp radar map of Venus, and sharp heights of Earth, fetched square by square while zooming in. They come from open services,
// not from this website: photos of Earth from Sentinel-2 cloudless 2016 by EOX, of Mars from the Context Camera (Murray Lab, by way of Esri), of the
// Moon and Mercury from NASA's Trek; the radar map from the US Geological Survey; heights from the Terrain Tiles on Amazon's open data. A few workers fetch and prepare them (one of them the heights,
// whose squares it shares between neighbours), so that moving stays smooth. Where a service does not answer, the page goes on with its own maps.

/** The levels they add. first to c: colours; n: heights, from first on; lat: how far south and north; dot: metres a dot at the deepest level. */
export const FAR = {
  earth: { first: 6, c: 11, n: 10, lat: [-60, 83.5], dot: 9.6 },
  mars: { first: 4, c: 11, n: 0, lat: [-85, 85], dot: 5.1 },
  moon: { first: 5, c: 6, n: 0, lat: [-72, 72], dot: 83 },
  mercury: { first: 3, c: 5, n: 0, lat: [-78, 78], dot: 234 },
  venus: { first: 3, c: 8, n: 0, lat: [-85, 85], dot: 73 },
};
const able = typeof Worker === 'function' && typeof OffscreenCanvas === 'function' && typeof DecompressionStream === 'function' && !navigator.connection?.saveData;

/** The workers, shared by all worlds. */
const crew = { waiting: new Map(), id: 0, turn: 0, team: null, broken: false,
  ask(job) {
    this.team ??= Array.from({ length: (navigator.hardwareConcurrency ?? 4) > 4 ? 4 : 3 }, () => { const w = new Worker(new URL('./far-worker.js', new URL('../../js/far.js', import.meta.url).href)); w.onmessage = ({ data }) => { const q = this.waiting.get(data.id); this.waiting.delete(data.id); if (data.error) q?.[1](new Error(data.error)); else q?.[0](data); }; w.onerror = () => { this.broken = true; for (const q of this.waiting.values()) q[1](new Error('no worker')); this.waiting.clear(); }; return w; });
    const id = ++this.id, at = job.kind === 'n' ? 0 : 1 + this.turn++ % (this.team.length - 1); return new Promise((yes, no) => { this.waiting.set(id, [yes, no]); this.team[at].postMessage({ id, ...job }); });
  } };

export class Far {
  constructor(world) { Object.assign(this, { world, ...FAR[world], misses: 0, until: 0, failing: 0, worked: false, land: null, onback: null }); }
  get able() { return able && !crew.broken; }
  /** Is it worth asking for more now? After four misses in a row it rests for half a minute. */
  get ok() { return this.able && navigator.onLine !== false && performance.now() > this.until; }
  /** Can the page count on it? What has come in stays on show through a short trouble. */
  get alive() { return this.able && (this.worked && (!this.failing || performance.now() - this.failing < 90000) || this.ok); }

  /** Where there is land or shallow water, in cells of a third of a degree: photos of the open sea would show nothing. */
  async begin() {
    if (!this.able || this.asked) return; this.asked = true; if (this.world !== 'earth') { this.land = true; return; }
    try { const m = await createImageBitmap(await fetch('maps/earth/shore.webp').then(r => r.blob())), c = new OffscreenCanvas(1024, 512), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(m, 0, 0); const { data } = g.getImageData(0, 0, 1024, 512); this.land = Uint8Array.from({ length: 1024 * 512 }, (_, i) => data[i * 4] > 100 ? 1 : 0); } catch { this.land = new Uint8Array(1024 * 512).fill(1); /* then ask everywhere */ } this.onback?.();
  }
  /** Is there something to see in this square? */
  covers({ lat1, lon0, dLat, dLon }) {
    if (lat1 > this.lat[1] || lat1 - dLat < this.lat[0] || !this.land) return false; if (this.land === true) return true; const x0 = Math.floor((lon0 + 180) / 360 * 1024), x1 = Math.ceil((lon0 + dLon + 180) / 360 * 1024), y0 = Math.floor((90 - lat1) / 180 * 512), y1 = Math.ceil((90 - lat1 + dLat) / 180 * 512);
    for (let y = y0; y < Math.max(y1, y0 + 1); y++) for (let x = x0; x < Math.max(x1, x0 + 1); x++) if (this.land[y * 1024 + x]) return true; return false;
  }

  /** One prepared square: { image, heights, slope, low, high }. path: far/earth/c9-300-120 or far/earth/n8-150-60 */
  async get(path) {
    const [, world, kind, L, c, r] = /far\/(\w+)\/([cn])(\d+)-(\d+)-(\d+)$/.exec(path);
    try { const q = await crew.ask({ world, kind, L: +L, c: +c, r: +r }); this.misses = this.failing = 0; this.worked = true; return q; } catch (e) { this.#missed(); throw e; }
  }
  #missed() { if (++this.misses >= 4) { this.misses = 0; this.failing ||= performance.now(); this.until = performance.now() + 30000; setTimeout(() => this.onback?.(), 30100); this.onback?.(); } }
}
