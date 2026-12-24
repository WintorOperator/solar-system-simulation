// Keeps the page's files on this device, so that it opens without internet. Only on the page's own address: inside claude.ai there is no room for this, and this file is not used.
// offline.json lists every file with its size and a fingerprint of what is in it. A file is kept under its name and its fingerprint, so an old version can never be taken for a new one.
const SHELF = 'solar-system', HOME = new URL('../', import.meta.url).href, LIST = HOME + 'offline.json', FAR = /^https:\/\/(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)\//, PASS = { headers: { 'x-keep': '1' } }, KEY = 'solar-keep';
const fingerprint = async data => [...new Uint8Array(await crypto.subtle.digest('SHA-256', data)).slice(0, 5)].map(b => b.toString(16).padStart(2, '0')).join('');
const MB = n => Math.round(n / 1e6), known = r => r?.json().then(d => d.files);

export class Keeper {
  /** finest(): whether the page is using the very finest maps. */
  constructor(finest) { this.finest = finest; this.files = null; this.on = new Set(); this.ready = false; this.trouble = ''; this.onchange = null; this.busy = null; try { this.all = localStorage.getItem(KEY) === 'all'; } catch { this.all = false; } }

  async start() {
    await navigator.serviceWorker.register(HOME + 'offline.js', { updateViaCache: 'none' }); this.shelf = await caches.open(SHELF); await this.#look();
    this.files = await this.shelf.match(LIST).then(known).catch(() => null) ?? null; this.ready = !!this.files && !this.#lacks(true).length; this.onchange?.();
    addEventListener('online', () => this.#go()); await this.#go();
  }
  key(name, files = this.files) { return `${HOME}${name}?${files[name][1]}`; }
  /** What is still missing: of the files for the first visit, or of everything this device would use. */
  #lacks(first, files = this.files) { return Object.keys(files).filter(n => (first ? files[n][2] : this.#mine(n)) && !this.on.has(this.key(n, files))); }
  #mine(name) { return !name.startsWith('finest/') || this.finest(); }
  async #look() { this.on = new Set((await this.shelf.keys()).map(q => q.url)); }

  /** How much of everything is here: [bytes kept, bytes in all]. */
  sizes() { let a = 0, b = 0; for (const n in this.files ?? {}) if (this.#mine(n)) { const s = this.files[n][0]; b += s; if (this.on.has(this.key(n))) a += s; } return [a, b]; }
  get words() {
    if (!this.ready) return this.trouble ? 'This page could not be kept for use without internet yet. It tries again on your next visit.' : 'Getting ready to open without internet…'; const [a, b] = this.sizes().map(MB);
    if (!this.all) return `This page also opens without internet, with the places you have visited. Switch this on to keep all ${b} MB.`;
    if (a >= b && !this.busy) return `Everything is here: ${b} MB. The page works without internet.`;
    return this.trouble === 'full' ? `Kept ${a} of ${b} MB. There is no more room on this device.` : this.trouble ? `Kept ${a} of ${b} MB. It goes on when you are back on the internet.` : `Keeping ${a} of ${b} MB. You can go on meanwhile.`;
  }
  async want(all) {
    this.all = all; try { if (all) localStorage.setItem(KEY, 'all'); else localStorage.removeItem(KEY); } catch { /* private window */ } this.trouble = '';
    if (all) { navigator.storage?.persist?.().catch(() => {}); this.#go(); } this.onchange?.(); if (all) return;
    await this.busy; await Promise.all(Object.keys(this.files ?? {}).filter(n => !this.files[n][2]).map(n => this.key(n)).filter(k => this.on.has(k)).map(async k => { if (!this.all) { await this.shelf.delete(k); this.on.delete(k); } }));
  }
  /** Another graphics setting may use more of the maps. */
  more() { this.onchange?.(); if (this.all && this.ready) this.#go(); }

  /** One round of work at a time, also when the page is open twice. */
  #go() { return this.busy ??= (navigator.locks ? navigator.locks.request(SHELF, () => this.#round()) : this.#round()).catch(e => { this.trouble = e.name === 'QuotaExceededError' ? 'full' : 'away'; console.warn('Keeping files:', e.message); }).finally(() => { this.busy = null; this.onchange?.(); if (this.trouble === 'away' && (this.all || !this.ready)) setTimeout(() => this.#go(), 60000); }); }
  async #round() {
    this.trouble = ''; await this.#look(); const text = await this.#get(LIST, 'no-cache').then(r => r.text()), files = JSON.parse(text).files;
    // first everything the new version needs, then the switch to it, then away with the old one
    await this.#keep(this.#lacks(true, files), files); for (const url of await this.#far()) if (!this.on.has(url)) { await this.shelf.put(url, await this.#get(url)); this.on.add(url); }
    await this.shelf.put(LIST, new Response(text, { headers: { 'content-type': 'application/json' } })); this.files = files; this.ready = true; for (const r of await navigator.serviceWorker.getRegistrations()) r.active?.postMessage('list');
    for (const url of this.on) if (url.startsWith(HOME) && url !== LIST) { const [name, mark] = url.slice(HOME.length).split('?'); if (files[name]?.[1] !== mark) { await this.shelf.delete(url); this.on.delete(url); } } this.onchange?.();
    await this.#fresh().catch(() => {}); const seen = performance.getEntriesByType('resource').map(e => e.name.startsWith(HOME) ? e.name.slice(HOME.length) : '').filter(n => files[n] && !n.startsWith('audio/') && !this.on.has(this.key(n))); await this.#keep([...new Set(seen)], files);
    if (this.all) await this.#keep(this.#lacks(false).sort((a, b) => a.startsWith('finest/') - b.startsWith('finest/') || files[a][0] - files[b][0]), files, () => this.all);
  }
  /** The live data: its list, the files it names and the last two days of clouds. Files that no list names any more go. */
  async #fresh() {
    const old = /^(https:\/\/raw\.githubusercontent\.com\/.*\/live\/)(.*)$/, base = [...performance.getEntriesByType('resource').map(e => e.name), ...this.on].map(u => old.exec(u)?.[1]).find(Boolean); if (!base) return;
    const r = await fetch(base + 'index.json'), text = await r.clone().text(), list = JSON.parse(text), { swarms, ...files } = list.files; await this.shelf.put(base + 'index.json', r);
    for (const n of [...Object.values(files), ...(list.clouds?.parts.slice(-2) ?? [])]) if (!this.on.has(base + n)) { const q = await fetch(base + n); if (q.ok) { await this.shelf.put(base + n, q); this.on.add(base + n); } }
    for (const url of this.on) { const n = old.exec(url)?.[2]; if (n && n !== 'index.json' && !text.includes(n)) { await this.shelf.delete(url); this.on.delete(url); } }
  }
  async #get(url, cache = 'default') { const r = await fetch(url, FAR.test(url) ? { cache } : { ...PASS, cache }); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r; }
  /** Fetch files, four at a time, and keep those that are what the list says. */
  async #keep(names, files, still = () => true) {
    const queue = [...names]; let told = 0;
    await Promise.all([0, 1, 2, 3].map(async () => {
      for (let n; (n = queue.shift()) !== undefined && still();) {
        let r = await this.#get(HOME + n), data = await r.arrayBuffer(); if (await fingerprint(data) !== files[n][1]) { r = await this.#get(HOME + n, 'reload'); data = await r.arrayBuffer(); if (await fingerprint(data) !== files[n][1]) throw new Error(`${n} is not the version in the list`); }
        const key = this.key(n, files); await this.shelf.put(key, new Response(data, { headers: { 'content-type': r.headers.get('content-type') ?? '' } })); this.on.add(key); if (performance.now() - told > 400) { told = performance.now(); this.onchange?.(); }
      }
    }).map(p => p.catch(e => { queue.length = 0; throw e; })));
  }
  /** The drawing library, the satellite sums and the letters come from other addresses. */
  async #far() {
    const map = JSON.parse(document.querySelector('script[type=importmap]').textContent).imports, sheet = document.querySelector('link[rel=stylesheet][href^="https://fonts.googleapis.com"]').href, css = await (await fetch(sheet)).text();
    const letters = css.split('/* ').filter(s => /^latin(-ext)? \*\//.test(s)).map(s => /url\((https:[^)]+)\)/.exec(s)?.[1]).filter(Boolean);
    return new Set([...Object.values(map), map.three.replace('module', 'core'), sheet, ...letters, ...performance.getEntriesByType('resource').map(e => e.name).filter(u => FAR.test(u))]);
  }
}
