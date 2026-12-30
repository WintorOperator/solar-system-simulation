// Use without internet: open the page once, pull the plug, open it again. Then keep everything, lose the internet half-way, get a new version, and let it all go.
// All parts:  node tests/offline.mjs        One of them:  node tests/offline.mjs first        What there is:  node tests/offline.mjs --list
// It serves the project itself, and takes three to four minutes, because the page has to fetch some 270 MB.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readJSON, ROOT, test } from './base.mjs';

const how = { offline: 'later', graphics: 'low' };
const sleep = ms => new Promise(done => setTimeout(done, ms));
const MB = bytes => Math.round(bytes / 1e6);

/** What a visitor does, and what the page has kept so far. */
const device = t => {
  const state = page =>
    page.evaluate(() => {
      const k = window.solar?.keeper;
      return k ? { ready: k.ready, trouble: k.trouble, busy: !!k.busy, words: k.words, sizes: k.sizes() } : null;
    });
  /** Waits until this is so. Gives the last state and the seconds it took, or -1. */
  const until = async (page, so, seconds) => {
    const start = Date.now();
    for (;;) {
      const s = await state(page);
      if (s && so(s)) return [s, (Date.now() - start) / 1000];
      if (Date.now() - start > seconds * 1000) return [s, -1];
      await sleep(250);
    }
  };
  return {
    state,
    until,
    /** A first visit, until the page says that it could open without internet. */
    async visit(hash) {
      const page = await t.another(hash);
      const [s, seconds] = await until(page, s => s.ready && !s.busy, 90);
      return { page, s, seconds };
    },
    async plug(pulled) {
      t.site.down = t.cut = pulled;
      await t.context.setOffline(pulled);
    },
    /** The switch "Keep everything on this device". */
    async row(page) {
      if (!(await page.locator('#settings[open]').count())) {
        await page.evaluate(() => document.querySelector('[data-open=settings]').click());
        await sleep(500);
      }
      return page.locator('label.row', { hasText: 'Keep everything on this device' });
    },
    kept: page =>
      page.evaluate(async () => {
        const F = solar.keeper.files;
        const keys = await (await caches.open('solar-system')).keys();
        return keys.reduce((sum, q) => sum + (F[q.url.split('/solar-system-simulation/')[1]?.split('?')[0]]?.[0] ?? 0), 0);
      }),
  };
};

export default await test(import.meta.url, {
  first: {
    what: 'One visit, then no internet: the page opens with all its parts, worlds, events and the view from the ground',
    sizes: ['412x892'],
    how,
    async run(t) {
      const { say, tell } = t;
      const { visit, plug, row } = device(t);
      const first = await visit();
      let { page } = first;
      const { s, seconds } = first;
      say('ready after the first visit', s?.ready, `${s?.words} After ${seconds.toFixed(0)} s, ${MB(t.site.sent)} MB`);
      const keep = await row(page);
      say('the switch to keep everything is in the settings', (await keep.count()) === 1, (await keep.innerText()).replace(/\n+/g, ' '));
      await page.close();
      await plug(true);
      const start = Date.now();
      page = await t.another();
      say('it opens without internet', true, `after ${((Date.now() - start) / 1000).toFixed(1)} s`);
      const parts = ['missions', 'craft', 'storms', 'aurora', 'nature', 'elsewhere', 'sunlife', 'edges'];
      await page.waitForFunction(parts => parts.every(p => solar.stage[p]), parts, { timeout: 40000 }).catch(() => {});
      const there = await page.evaluate(
        parts => ({ missing: parts.filter(p => !solar.stage[p]), letters: [...document.fonts].filter(f => f.status === 'loaded').length }),
        parts,
      );
      say('with all its parts and its own letters', !there.missing.length && there.letters > 0, there.missing.join(', ') || `${there.letters} sets of letters`);
      await page.evaluate(() => solar.fromEarth('moon'));
      await sleep(2500);
      say('the view from the ground works', await page.evaluate(() => !!solar.view.sky?.fov && solar.stage.ground.veil.visible), await page.textContent('#where'));
      await page.evaluate(() => solar.view.leaveSky());
      for (const n of ['mars', 'moon', 'saturn', 'earth']) {
        await page.evaluate(n => solar.visit(n), n);
        const seen = await page.waitForFunction(n => solar.view.focus === n && solar.stage.bodies[n].globe?.shown.size > 0, n, { timeout: 15000 }).catch(() => null);
        say(`${n} has a map`, !!seen);
      }
      await page.evaluate(() => document.querySelector('[data-open=events]').click());
      await sleep(1200);
      const n = await page.locator('#list li').count();
      say('events are listed', n > 5, `${n}`);
      tell('Not asked without internet:', [...t.outside].join(', ') || 'nothing');
      await plug(false);
    },
  },
  everything: {
    what: 'Keep everything on this device, lose the internet half-way, go on by itself; then clouds, Mars close up and music without internet',
    sizes: ['412x892'],
    how,
    async run(t) {
      const { say } = t;
      const { visit, until, plug, row, kept } = device(t);
      let { page, s } = await visit();
      const whole = s.sizes[1];
      let keep = await row(page);
      await keep.locator('input').click();
      await until(page, s => s.sizes[0] > 9e7, 60);
      say('it says how far it is', /Keeping \d+ of \d+ MB/.test(await keep.innerText()), (await keep.locator('small').innerText()).replace(/\n+/g, ' '));
      t.site.down = true;
      [s] = await until(page, s => s.trouble && !s.busy, 30);
      say('it says so when the internet goes', /when you are back/.test(s.words), s.words);
      t.site.down = false;
      await page.evaluate(() => dispatchEvent(new Event('online')));
      const [end, seconds] = await until(page, s => !s.busy && s.sizes[0] >= s.sizes[1], 150);
      say('it goes on by itself and finishes', seconds > 0, `${end.words} After another ${seconds.toFixed(0)} s`);
      say('all of it is really there', (await kept(page)) >= whole * 0.99, `${MB(await kept(page))} MB`);
      await page.close();
      await plug(true);
      page = await t.another('#earth-t20261220030000-n1500-w9000');
      await page.waitForFunction(() => solar.stage.weather && [...solar.stage.bodies.earth.globe.shown].length > 0, null, { timeout: 30000 }).catch(() => {});
      say('Earth without internet, with its clouds', await page.evaluate(() => !!solar.stage.weather && [...solar.stage.bodies.earth.globe.shown].length > 0));
      await page.evaluate(() => solar.visit('mars', { frame: 'ground', lat: -0.24, lon: -1.03, range: 900, heading: 0, tilt: 0 }));
      const level = () => Math.max(0, ...[...(solar.stage.bodies.mars.globe?.shown ?? [])].map(p => p.L)); // how sharp the ground is: the higher, the finer
      for (let i = 0; i < 50 && (await page.evaluate(level)) < 2; i++) await sleep(500);
      say('Mars from 900 km', (await page.evaluate(level)) >= 2, `squares down to level ${await page.evaluate(level)}`);
      const music = await page.evaluate(async () => {
        const a = new Audio('audio/frozen-star.mp3');
        const wait = (event, ms) => new Promise((yes, no) => ((a[`on${event}`] = yes), setTimeout(() => no(new Error(`no ${event}`)), ms)));
        a.muted = true;
        await wait('loadedmetadata', 8000);
        a.currentTime = 100;
        await wait('seeked', 8000);
        await a.play().catch(() => {});
        await new Promise(r => setTimeout(r, 1200));
        a.pause();
        return a.currentTime;
      });
      say('music plays from the middle', music > 100, `${music.toFixed(1)} s into the piece`);
      await page.close();
      await plug(false);
      ({ page } = await visit());
      keep = await row(page);
      await keep.locator('input').click();
      await sleep(3000);
      const left = await kept(page);
      say('switched off, it gives the room back', left < 6e7, `${MB(left)} MB left. ${(await keep.locator('small').innerText()).replace(/\n+/g, ' ')}`);
      await page.evaluate(() => solar.graphics.choose('best'));
      [s] = await until(page, s => s.sizes[1] > 4e8, 9);
      say('on Best it counts the finest maps too', s.sizes[1] > 4e8, s.words);
    },
  },
  update: {
    what: 'A new version of the page: shown at once, only what has changed is fetched, and it opens without internet too',
    sizes: ['412x892'],
    how,
    async run(t) {
      const { say } = t;
      const { visit, plug } = device(t);
      let { page } = await visit();
      await page.close();
      // a changed program and a changed map, with their new lines in offline.json
      const over = fs.mkdtempSync(path.join(os.tmpdir(), 'solar-system-version-'));
      const list = readJSON('offline.json');
      for (const [name, data] of [
        ['js/link.js', Buffer.concat([fs.readFileSync(path.join(ROOT, 'js/link.js')), Buffer.from('\nglobalThis.newVersion = 2;\n')])],
        ['maps/umbriel/c0.webp', fs.readFileSync(path.join(ROOT, 'maps/titania/c0.webp'))],
      ]) {
        fs.mkdirSync(path.dirname(path.join(over, name)), { recursive: true });
        fs.writeFileSync(path.join(over, name), data);
        list.files[name] = [data.length, crypto.createHash('sha256').update(data).digest('hex').slice(0, 10), 1];
      }
      fs.writeFileSync(path.join(over, 'offline.json'), JSON.stringify(list));
      t.site.over = over;
      const marks = page =>
        page.evaluate(async () => (await (await caches.open('solar-system')).keys()).map(q => q.url).filter(u => /js\/link|maps\/umbriel\/c0/.test(u)));
      const v = await visit();
      say('a new version shows at once', await v.page.evaluate(() => globalThis.newVersion === 2));
      const now = await marks(v.page);
      say(
        'the old copies are gone, the new ones are kept',
        now.length === 2 && now.every(u => Object.entries(list.files).some(([n, f]) => u.endsWith(`${n}?${f[1]}`))),
        now.map(u => u.split('/').slice(-2).join('/')).join(' '),
      );
      await v.page.close();
      await plug(true);
      page = await t.another();
      say('the new version opens without internet', await page.evaluate(() => globalThis.newVersion === 2));
      await plug(false);
      fs.rmSync(over, { recursive: true, force: true });
    },
  },
});
