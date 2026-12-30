// Runs all tests, several at the same time, and sums up at the end.
// Everything, about 20 minutes:              node tests/run.mjs
// The most telling ones, about 2 minutes:    node tests/run.mjs --quick
// Some:                                      node tests/run.mjs hands panels
// A preview instead of the website:          node tests/run.mjs --quick --page preview/sky-and-light/
import { spawn } from 'node:child_process';
import path from 'node:path';
import { option, ROOT } from './base.mjs';

const PROGRAMS = {
  orbits: 'worlds, eclipses and spacecraft against NASA’s numbers',
  camera: 'millions of random moves, without a browser',
  hands: 'mouse, fingers and keys',
  feel: 'the feel of Google Maps, leaning, flights',
  visitor: 'the page as a visitor uses it',
  panels: 'every panel, button and popup',
  worlds: 'every world on arrival, swaps, clouds',
  ground: 'no gaps and no blur while moving',
  offline: 'use without internet',
  previews: 'the website and every preview start',
  speed: 'the work per picture',
};
const QUICK = {
  orbits: null,
  camera: null,
  hands: ['drag', 'wheel', 'keys'],
  feel: ['maps'],
  visitor: ['moves', 'names'],
  panels: ['settings', 'letgo'],
  worlds: ['arrive'],
  previews: null,
};
const WITHOUT = ['orbits', 'camera']; // no browser: quick enough to run in one go
const ALONE = ['speed']; // it measures time, so nothing else may run

const words = process.argv.slice(2);
const wanted = words.filter((w, i) => !w.startsWith('--') && (!words[i - 1]?.startsWith('--') || words[i - 1] === '--quick'));
const unknown = wanted.filter(w => !PROGRAMS[w]);
if (unknown.length) {
  console.error(`There is no test called ${unknown.join(', ')}. There are: ${Object.keys(PROGRAMS).join(', ')}`);
  process.exit(2);
}
const quick = option('quick');
const lanes = +option('lanes', 3);
const limit = +option('limit', 300); // seconds for one part, before it is given up
// options for the tests themselves are handed on
const pass = ['graphics', 'page', 'site', 'code', 'moment', 'pictures', 'outside', 'against'].flatMap(name => (option(name) ? [`--${name}`, option(name)] : []));

const jobs = [];
for (const program of Object.keys(PROGRAMS)) {
  if (wanted.length ? !wanted.includes(program) : quick && !(program in QUICK)) continue;
  const parts = (await import(`./${program}.mjs`)).default;
  if (WITHOUT.includes(program)) {
    jobs.push({ program, name: program, args: [] });
    continue;
  }
  for (const [part, { sizes = ['1280x800'] }] of Object.entries(parts)) {
    if (quick && QUICK[program] && !QUICK[program].includes(part)) continue;
    for (const size of option('size') ? [option('size')] : quick ? sizes.slice(0, 1) : sizes)
      jobs.push({ program, name: `${program} ${part}, ${size}`, args: [part, '--size', size] });
  }
}
const start = Date.now();
const seconds = since => Math.round((Date.now() - since) / 1000);
console.log(`${jobs.length} parts, ${lanes} at a time\n`);

const once = job =>
  new Promise(done => {
    const began = Date.now();
    let text = '';
    const child = spawn(process.execPath, [path.join(ROOT, 'tests', `${job.program}.mjs`), ...job.args, ...pass], { cwd: ROOT });
    const timer = setTimeout(() => {
      text += `\nFAIL ${job.name} | not finished after ${limit} seconds`;
      child.kill('SIGKILL');
    }, limit * 1000);
    child.stdout.on('data', d => (text += d));
    child.stderr.on('data', d => (text += d));
    child.on('close', code => {
      clearTimeout(timer);
      const lines = text.split('\n');
      const all = mark => lines.filter(l => l.startsWith(mark));
      Object.assign(job, { ok: all('ok  ').length, failed: all('FAIL'), known: all('KNOWN'), lines });
      if (code && !job.failed.length) job.failed = [`FAIL ${job.name} | it stopped: ${lines.filter(Boolean).slice(-3).join(' ')}`];
      console.log(
        `${job.failed.length ? 'FAIL' : 'ok  '} ${job.name}: ${job.ok} checks passed${job.failed.length ? `, ${job.failed.length} failed` : ''}, ${seconds(began)} s`,
      );
      for (const line of job.failed) console.log(`       ${line.slice(5, 400)}`);
      if (job.program === 'speed') for (const line of lines.filter(l => /^ {5}\S/.test(l) && !/started after/.test(l))) console.log(`  ${line}`);
      done();
    });
  });
const run = async (list, lanes) => {
  const queue = [...list];
  await Promise.all(
    Array.from({ length: lanes }, async () => {
      while (queue.length) await once(queue.shift());
    }),
  );
};
await run(
  jobs.filter(j => !ALONE.includes(j.program)),
  lanes,
);
await run(
  jobs.filter(j => ALONE.includes(j.program)),
  1,
);

console.log();
for (const [program, what] of Object.entries(PROGRAMS)) {
  const own = jobs.filter(j => j.program === program);
  if (!own.length) continue;
  const failed = own.reduce((sum, j) => sum + j.failed.length, 0);
  console.log(`${failed ? 'FAIL' : 'ok  '} ${program.padEnd(9)} ${String(own.reduce((sum, j) => sum + j.ok, 0)).padStart(4)} passed, ${failed} failed   ${what}`);
}
const known = [...new Set(jobs.flatMap(j => j.known))];
if (known.length) console.log(`\nKnown faults, written down but not put right yet:\n${known.map(l => `  ${l.slice(6)}`).join('\n')}`);
const failed = jobs.reduce((sum, j) => sum + j.failed.length, 0);
console.log(
  `\n${jobs.reduce((sum, j) => sum + j.ok, 0) + failed + known.length} checks, ${failed ? `${failed} FAILED` : 'none failed'}, ${Math.round(seconds(start) / 6) / 10} minutes`,
);
process.exitCode = failed ? 1 : 0;
