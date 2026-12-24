// Where the page puts a moon, from its planet's middle: names on the command line, moments on standard input.
import fs from 'node:fs'; const P = decodeURIComponent(new URL('../../', import.meta.url).pathname); const { loadBasics, moonOffset } = await import(P + 'js/ephemeris.js');
await loadBasics('data/', f => JSON.parse(fs.readFileSync(P + f))); const t = JSON.parse(fs.readFileSync(0)); process.stdout.write(JSON.stringify(t.map(x => moonOffset(process.argv[2], x, [0, 0, 0]).map(v => +v.toFixed(3)))));
