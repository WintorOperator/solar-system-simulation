// How the page turns a world at given moments: rows of its 3x3 matrix, nine numbers each.
import fs from 'node:fs'; const P = decodeURIComponent(new URL('../../', import.meta.url).pathname); const { loadBasics, loadCentury, orientation } = await import(P + 'js/ephemeris.js'); const { loadClock } = await import(P + 'js/time.js');
globalThis.fetch = async f => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(P + f)) }); await loadClock(); await loadBasics('data/', f => JSON.parse(fs.readFileSync(P + f)));
const t = JSON.parse(fs.readFileSync(0)); for (const x of [t[0], t.at(-1)]) await loadCentury(x, async f => JSON.parse(fs.readFileSync(P + f))); process.stdout.write(JSON.stringify(t.map(x => [...orientation(process.argv[2], x, new Float64Array(9))])));
