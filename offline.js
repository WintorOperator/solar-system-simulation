// Lets the page open without internet, from what is kept on this device. js/keep.js decides what that is; this file only hands it out.
// The page and its records are always asked for on the internet first, so that a new version shows at once. Maps, films and music come from the device when they are there.
const LIVE = /^https:\/\/raw\.githubusercontent\.com\/[^/]+\/solar-system-simulation\/live\//;
const SHELF = 'solar-system', HOME = new URL('./', self.location.href).href, LIST = HOME + 'offline.json', FAR = /^https:\/\/(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)\//, BIG = /^(maps|finest|audio)\//;
const shelf = () => caches.open(SHELF), after = ms => new Promise(r => setTimeout(r, ms));
// the files of the version kept here: name → [bytes, fingerprint]
let list = null; const known = () => list ??= shelf().then(s => s.match(LIST)).then(r => r?.json()).then(d => d?.files ?? (list = null), () => (list = null));

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('message', e => { if (e.data === 'list') list = null; });
self.addEventListener('fetch', e => {
  const q = e.request; if (LIVE.test(q.url)) { e.respondWith(fresh(q)); return; } const far = FAR.test(q.url); if (q.method !== 'GET' || q.headers.has('x-keep') || !far && !q.url.startsWith(HOME)) return;
  e.respondWith(far ? fromFar(q) : fromHome(q, decodeURIComponent(new URL(q.url).pathname.slice(new URL(HOME).pathname.length)) || 'index.html'));
});

/** The drawing library and the letters. Their addresses hold their version, so one copy is good for ever. */
async function fromFar(q) {
  const s = await shelf(), had = await s.match(q.url, { ignoreVary: true }); if (had) return had;
  const r = await fetch(q); if (r.ok) { const copy = r.clone(); s.put(q.url, copy).catch(() => {}); } return r;
}

/** Live data: the list is always asked for anew; the files it names never change. */
async function fresh(q) {
  const s = await shelf(), list = q.url.endsWith('/index.json'), had = await s.match(q.url, { ignoreVary: true }); if (had && !list) return had;
  try { const r = await fetch(q); if (r.ok) { const copy = r.clone(); s.put(q.url, copy).catch(() => {}); } return r; } catch (e) { if (had) return had; throw e; }
}

/** The browser remembers files for ten minutes, each for itself, which could mix an old version with a new one. So it always asks whether they are still the newest. */
const newest = q => fetch(q, { cache: 'no-cache' });
async function fromHome(q, name) {
  const mark = (await known())?.[name]?.[1], key = `${HOME}${name}?${mark}`, kept = async () => mark ? (await shelf()).match(key, { ignoreVary: true }) : undefined;
  if (BIG.test(name)) {
    const had = await kept(); if (had) return part(q, had);
    const r = await newest(q); if (mark && r.status === 200) { const copy = r.clone(); shelf().then(s => s.put(key, copy)).catch(() => {}); } return r;            // seen once, kept from then on
  }
  const online = newest(q).then(r => r.ok || r.type === 'opaqueredirect' ? r : Promise.reject(r)), first = await Promise.race([online.catch(() => null), after(4000)]); if (first) return first;
  return await kept() ?? online.catch(r => r instanceof Response ? r : Promise.reject(r));
}

/** Players ask for music in parts. */
async function part(q, r) {
  const want = /^bytes=(\d+)-(\d*)$/.exec(q.headers.get('range') ?? ''); if (!want) return r;
  const all = await r.blob(), from = +want[1], to = Math.min(want[2] ? +want[2] : Infinity, all.size - 1); if (from > to) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${all.size}` } });
  return new Response(all.slice(from, to + 1), { status: 206, headers: { 'content-type': r.headers.get('content-type') ?? 'application/octet-stream', 'content-range': `bytes ${from}-${to}/${all.size}`, 'content-length': String(to - from + 1), 'accept-ranges': 'bytes' } });
}
