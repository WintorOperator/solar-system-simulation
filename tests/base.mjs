// What every test in this folder needs: the project as a website on this computer, a browser without a screen, and a pair of hands.
// It does nothing by itself. What each test checks, and how to start it: README.md in this folder.
import { execFile, execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STORE = path.join(os.tmpdir(), 'solar-system-tests'); // what has to be fetched, and copies of the code: never kept in the project

// ---------- what was typed after the name of the test: the parts to run, and options such as --size 412x892

const chosen = [];
const options = {};
for (let words = process.argv.slice(2), i = 0; i < words.length; i++) {
  if (!words[i].startsWith('--')) chosen.push(words[i]);
  else options[words[i].slice(2)] = (words[i + 1]?.startsWith('--') ?? true) ? 'yes' : words[++i];
}
export const option = (name, otherwise) => options[name] ?? otherwise;

// ---------- keeping score

let checks = 0;
let failed = 0;
let old = 0;
/** One check: what should be so, whether it is, and what was found. */
export const say = (what, ok, found = '') => {
  checks++;
  if (!ok) failed++;
  console.log(ok ? 'ok  ' : 'FAIL', what, found === '' ? '' : `| ${found}`);
};
/** A fault that has been found and written down, but not put right yet: named every time, without spoiling the result. */
export const known = (what, ok, found = '') => {
  if (ok) return say(`${what} (this was a known fault and is gone: turn known() into say() here)`, true, found);
  checks++;
  old++;
  console.log('KNOWN', what, `| ${found}`);
};
/** Something worth knowing that is neither right nor wrong. */
export const tell = (...words) => console.log('    ', ...words);

// ---------- the project as a website

const KINDS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
  '.webm': 'video/webm',
};
/** Serves the project the way GitHub Pages does: below a folder name, kept by the browser for ten minutes, in pieces where asked.
 *  down = true: nobody answers, as without internet. over: a folder whose files take the place of the project's own. */
export const website = async () => {
  const site = { down: false, over: null, asked: 0, sent: 0 };
  const base = '/solar-system-simulation/';
  const server = http.createServer((ask, reply) => {
    if (site.down) return ask.socket.destroy();
    site.asked++;
    const name = decodeURIComponent(new URL(ask.url, 'http://x').pathname);
    const file = name.slice(base.length) + (name.endsWith('/') ? 'index.html' : '');
    const at = [site.over, ROOT]
      .filter(Boolean)
      .map(folder => path.join(folder, file))
      .find(f => fs.existsSync(f));
    if (!name.startsWith(base) || !at || path.relative(ROOT, path.join(ROOT, file)).startsWith('..')) {
      reply.writeHead(404);
      return reply.end('not here');
    }
    fs.readFile(at, (error, data) => {
      if (error) {
        reply.writeHead(404);
        return reply.end('not here');
      }
      const tag = `"${crypto.createHash('md5').update(data).digest('hex')}"`;
      const head = {
        'content-type': KINDS[path.extname(at)] ?? 'application/octet-stream',
        'cache-control': 'max-age=600',
        etag: tag,
        'accept-ranges': 'bytes',
        'access-control-allow-origin': '*',
      };
      const piece = /^bytes=(\d+)-(\d*)$/.exec(ask.headers.range ?? '');
      if (ask.headers['if-none-match'] === tag) {
        reply.writeHead(304, head);
        return reply.end();
      }
      const from = piece ? +piece[1] : 0;
      const to = piece?.[2] ? +piece[2] : data.length - 1;
      site.sent += to - from + 1;
      reply.writeHead(piece ? 206 : 200, { ...head, 'content-length': to - from + 1, ...(piece && { 'content-range': `bytes ${from}-${to}/${data.length}` }) });
      reply.end(data.subarray(from, to + 1));
    });
  });
  await new Promise(ready => server.listen(0, '127.0.0.1', ready));
  site.url = `http://127.0.0.1:${server.address().port}${base}`;
  site.close = () => (server.close(), server.closeAllConnections());
  return site;
};

// ---------- the browser

const tool = () => {
  const global = () =>
    path.join(
      execFileSync('npm', ['root', '-g'], { shell: process.platform === 'win32' })
        .toString()
        .trim(),
      'x.js',
    );
  for (const from of [() => import.meta.url, global]) {
    try {
      return createRequire(from())('playwright');
    } catch {
      // not there: try the next place
    }
  }
  console.error(
    'These tests steer a browser with Playwright, which is not on this computer. To put it there:\n  npm install -g playwright\n  npx playwright install chromium',
  );
  process.exit(2);
};

const run = promisify(execFile);
/** What the page borrows to start (Three.js, satellite.js, the letters) is fetched once and then taken from the temporary folder. */
const borrowed = async (url, agent) => {
  const file = path.join(STORE, 'borrowed', crypto.createHash('sha256').update(url).digest('hex').slice(0, 24));
  if (!fs.existsSync(file)) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await run('curl', ['-sSfL', '-m', '60', '-A', agent, '-o', `${file}.${process.pid}`, url]);
    fs.renameSync(`${file}.${process.pid}`, file);
  }
  return fs.readFileSync(file);
};
const LIBRARY = /^https:\/\/cdn\.jsdelivr\.net\//;
const LETTERS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;
const HARMLESS = /GL Driver|GPU stall|Keeping files|Service Worker registration blocked|ERR_INTERNET_DISCONNECTED/; // the last one: the tests pull the plug themselves

/** Another version of the code to compare with: a folder with .js files, or a branch or commit of this project. */
export const codeOf = where => {
  if (!where || fs.existsSync(where)) return where ? path.resolve(where) : null;
  const folder = path.join(STORE, `code-${where.replace(/\W+/g, '-')}-${process.pid}`);
  const git = (...words) => execFileSync('git', ['-C', ROOT, ...words], { maxBuffer: 1e8 });
  fs.mkdirSync(folder, { recursive: true });
  for (const file of git('ls-tree', '-r', '--name-only', where, 'js/').toString().trim().split('\n'))
    fs.writeFileSync(path.join(folder, path.basename(file)), git('show', `${where}:${file}`));
  process.on('exit', () => fs.rmSync(folder, { recursive: true, force: true }));
  return folder;
};

/** Things a test can ask inside the page: go() visits without the flight, film writes down every picture, ground() and pixel() go from a dot on the screen to the ground and back. */
const insidePage = how => {
  const { view: V, picture: P } = solar;
  const RAD = Math.PI / 180;
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  P.steady = true; // no change of sharpness by itself
  if (how.draw === 'small') P.quality = P.least = how.quality ?? 0.3; // the whole picture, at a third of its size
  if (how.draw === 'tiny') {
    P.quality = 1; // all the work for the ground, in a picture a twentieth of the size
    P.least = P.dots = 0.05;
    solar.stage.sharpness = how.sharpness ?? 20;
  }
  if (how.draw === 'none' || how.draw === 'asked') {
    window.realDraw = P.draw.bind(P); // nothing is drawn, or only when the test asks: hands and camera at full speed
    P.draw = () => {};
  }
  if (how.draw === 'none') solar.tiles.tick = () => {};
  if (how.draw !== 'small') solar.graphics.how.rate = 0;
  dispatchEvent(new Event('resize'));
  solar.wake(1e9);

  window.go = (world, o = {}) => {
    solar.visit(world, o);
    if (V.flight) V.flight.t = 1e9;
    V.spin = null;
  };
  window.pose = () => {
    const c = solar.stage.cam;
    const l = Math.hypot(...c.C);
    return { c: c.C.map(v => v / l), l, right: [...c.right], up: [...c.up], back: [...c.back] };
  };
  window.film = { on: false, list: [] };
  let was = null;
  let then = 0;
  const watch = ms => {
    requestAnimationFrame(watch);
    if (!solar.stage.cam) return;
    const p = pose();
    if (film.on && was) {
      const up = [
        was.c[1] * was.right[2] - was.c[2] * was.right[1],
        was.c[2] * was.right[0] - was.c[0] * was.right[2],
        was.c[0] * was.right[1] - was.c[1] * was.right[0],
      ];
      const n = Math.hypot(...up) || 1;
      const within = v => Math.max(-1, Math.min(1, v));
      film.list.push({
        ms: ms - then,
        side: -Math.asin(within(dot(p.c, was.right))) / RAD,
        climb: Math.asin(within(dot(p.c, up) / n)) / RAD,
        roll: Math.atan2(dot(p.right, up) / n, dot(p.right, was.right)) / RAD,
        turn: Math.acos(within(dot(p.back, was.back))) / RAD,
        range: V.range,
        focus: V.focus,
      });
    }
    was = p;
    then = ms;
  };
  requestAnimationFrame(watch);

  window.ground = (x, y) => {
    const c = solar.stage.cam;
    const b = solar.stage.bodies[c.focus];
    const X = x - c.width / 2 - c.shift[0];
    const Y = c.height / 2 + c.shift[1] - y;
    let d = [0, 1, 2].map(i => c.right[i] * X + c.up[i] * Y - c.back[i] * c.f);
    const l = Math.hypot(...d);
    d = d.map(v => v / l);
    const B = dot(c.C, d);
    const q = B * B - dot(c.C, c.C) + b.mean ** 2;
    if (q < 0) return null;
    const hit = c.C.map((v, i) => v + d[i] * (-B - Math.sqrt(q)));
    return [0, 3, 6].map(k => b.M[k] * hit[0] + b.M[k + 1] * hit[1] + b.M[k + 2] * hit[2]);
  };
  window.pixel = v => {
    const b = solar.stage.bodies[solar.stage.cam.focus];
    return solar.stage.project(
      b,
      [0, 1, 2].map(k => b.M[k] * v[0] + b.M[k + 3] * v[1] + b.M[k + 6] * v[2]),
    );
  };
};

const LATE = () => {
  const s = window.solar?.stage;
  return !!(s?.missions?.wild && s.storms && s.nature && s.elsewhere && s.craft && s.edges && s.sunlife);
};

/** Opens the page in a browser of its own and hands over everything a test needs.
 *  how: { size, draw: 'small' | 'tiny' | 'asked' | 'none' | 'full', quality, sharpness, graphics, touch, offline, page, hash,
 *         code: another version of the js folder, files: changed files of the js folder, before: something to do in the page before it starts } */
export const open = async (how = {}) => {
  const size = option('size', how.size ?? '1280x800');
  const [W, H] = size.split('x').map(Number);
  const phone = W < 720;
  const own = option('site') ? null : await website();
  const site = option('site')?.replace(/(index\.html)?$/, '') ?? own.url;
  const started = option('moment', '2026-12-28T10:00:00Z'); // the page always believes it is this moment, so a test finds the same sky every day
  if (how.offline) process.env.PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS = '1'; // lets the tests see what the page's own helper for offline use asks for
  const launch = option('screen')
    ? { headless: false }
    : { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=user-gesture-required'] };
  const browser = await tool().chromium.launch(launch);
  const context = await browser.newContext({
    viewport: { width: W, height: H },
    deviceScaleFactor: +option('dots', 1),
    isMobile: phone,
    hasTouch: phone || !!how.touch,
    locale: 'en-GB',
    timezoneId: 'Europe/London',
    serviceWorkers: how.offline ? 'allow' : 'block',
  });
  const faults = [];
  const outside = new Set(); // photo services and the like: not asked, so that no test depends on them
  const t = { W, H, size, phone, site: own, url: site + option('page', how.page ?? ''), browser, context, faults, outside, say, known, tell, cut: false };

  await context.route(/^https:/, async route => {
    const url = route.request().url();
    if (url.startsWith(site)) return route.continue();
    if (t.cut) return route.abort('internetdisconnected');
    const letters = LETTERS.test(url);
    if (!letters && !LIBRARY.test(url)) {
      if (option('outside')) return route.continue();
      outside.add(new URL(url).host);
      return route.abort();
    }
    try {
      const body = await borrowed(url, route.request().headers()['user-agent']);
      await route.fulfill({
        body,
        contentType: letters ? (url.includes('googleapis') ? 'text/css' : 'font/woff2') : 'text/javascript',
        headers: { 'access-control-allow-origin': '*' },
      });
    } catch (error) {
      if (!letters) tell(`Could not fetch ${url}: ${error.message.split('\n')[0]}`);
      await route.abort().catch(() => {});
    }
  });
  const code = codeOf(how.code ?? option('code'));
  if (code || how.files)
    await context.route('**/js/*.js', route => {
      const name = new URL(route.request().url()).pathname.split('/').pop();
      const body = how.files?.[name] ?? (code && fs.existsSync(path.join(code, name)) ? fs.readFileSync(path.join(code, name)) : null);
      if (!body) return route.continue();
      if (own) Object.assign(own, { asked: own.asked + 1, sent: own.sent + body.length }); // counts like the project's own files
      return route.fulfill({ body, contentType: 'text/javascript' });
    });
  await context.addInitScript(
    ([graphics, start]) => {
      try {
        if (!localStorage.getItem('solar-graphics')) localStorage.setItem('solar-graphics', JSON.stringify({ choice: graphics, found: graphics }));
      } catch {
        // an empty page has no storage
      }
      const Real = Date;
      const ahead = Real.parse(start) - Real.now();
      window.Date = class extends Real {
        constructor(...words) {
          super(...(words.length ? words : [Real.now() + ahead]));
        }
        static now() {
          return Real.now() + ahead;
        }
      };
    },
    [option('graphics', how.graphics ?? 'medium'), started],
  );
  if (how.before) await context.addInitScript(how.before);

  /** Listens for everything that goes wrong in a page. */
  t.mind = page => {
    page.on('pageerror', e => faults.push(e.message.slice(0, 300)));
    page.on('console', m => {
      const from = m.location().url;
      const expected =
        HARMLESS.test(m.text()) ||
        (how.offline && /Failed to load resource|Map tile not loading/.test(m.text())) ||
        (outside.size && /Map tile not loading: Failed to fetch/.test(m.text())) ||
        (/^https?:/.test(from) && outside.has(new URL(from).host));
      if (/error|warning/.test(m.type()) && !expected) faults.push(m.text().slice(0, 300));
    });
    page.on('response', r => r.status() >= 400 && faults.push(`${r.status()} ${r.url()}`));
    return page;
  };
  /** Opens one more window of the page. */
  t.another = async (hash = '') => {
    const page = t.mind(await context.newPage());
    await page.goto(`${t.url}index.html${hash}`);
    for (const start = Date.now(); !(await page.evaluate(() => !!window.solar)); await page.waitForTimeout(200)) {
      const waited = Date.now() - start;
      if (waited > 60000 || (waited > 8000 && faults.length)) throw new Error(`the page did not start: ${faults[0] ?? 'nothing after a minute'}`);
    }
    return page;
  };

  t.done = async () => {
    await browser.close();
    own?.close();
  };

  const began = Date.now();
  const page = (t.page = how.offline === 'later' ? null : await t.another(how.hash).catch(async error => (await t.done(), Promise.reject(error))));
  t.pictures = option('pictures');
  if (!page) return t;
  await page.waitForFunction(LATE, null, { timeout: 60000 }).catch(() => say('every part of the page arrives', false, 'after a minute some are still missing'));
  t.started = Date.now() - began;
  tell(`${size}, started after ${(t.started / 1000).toFixed(1)} s`);
  if (how.draw !== 'full') await page.evaluate(insidePage, { draw: how.draw ?? 'small', quality: how.quality, sharpness: how.sharpness });

  const cdp = (t.cdp = await context.newCDPSession(page));
  t.wait = ms => page.waitForTimeout(ms);
  t.ev = (f, a) => page.evaluate(f, a);
  /** Fingers on the glass: [[x, y], ...]. */
  t.touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  /** Fingers from here to there, still on the glass at the end. */
  t.slide = async (from, to, steps = 8, ms = 30) => {
    await t.touch('touchStart', from);
    for (let i = 1; i <= steps; i++) {
      await t.touch(
        'touchMove',
        from.map((p, k) => [p[0] + ((to[k][0] - p[0]) * i) / steps, p[1] + ((to[k][1] - p[1]) * i) / steps]),
      );
      await t.wait(ms);
    }
  };
  t.lift = () => t.touch('touchEnd', []);
  /** The flight is over. */
  t.landed = () => page.waitForFunction(() => !solar.view.flight, null, { timeout: 25000 }).catch(() => say('the flight ends', false, 'not after 25 seconds'));
  /** Nothing moves any more: no flight, no zoom, no glide. */
  t.still = () =>
    page
      .waitForFunction(() => ['flight', 'goal', 'swing', 'spin', 'straighten'].every(k => !solar.view[k]), null, { timeout: 25000 })
      .catch(() => say('the view comes to rest', false, 'not after 25 seconds'));
  /** Straight there, without the flight. */
  t.visit = async (world, o = {}, ms = 260) => {
    await t.ev(([world, o]) => go(world, o), [world, o]);
    await t.wait(ms);
  };
  /** Writes down every picture while something is done. */
  t.record = async act => {
    await t.ev(() => Object.assign(film, { list: [], on: true }));
    await act();
    return t.ev(() => {
      film.on = false;
      return film.list;
    });
  };
  /** Keeps a picture, if a folder was given with --pictures. */
  t.shot = async name => {
    if (!t.pictures) return;
    fs.mkdirSync(t.pictures, { recursive: true });
    await page.screenshot({ path: path.join(t.pictures, `${name}-${W}.png`) });
  };
  return t;
};

/** The page's own code without a browser, for sums. Copied first, because Node wants to be told that these files are modules. */
export const modules = where => {
  const folder = path.join(STORE, `modules-${process.pid}-${Math.random().toString(36).slice(2)}`);
  fs.cpSync(codeOf(where) ?? path.join(ROOT, 'js'), folder, { recursive: true });
  fs.writeFileSync(path.join(folder, 'package.json'), '{ "type": "module" }');
  process.on('exit', () => fs.rmSync(folder, { recursive: true, force: true }));
  return name => import(pathToFileURL(path.join(folder, `${name}.js`)).href);
};
export const readJSON = file => JSON.parse(fs.readFileSync(path.resolve(ROOT, file), 'utf8'));

// ---------- a test made of parts

/** parts: { name: { what, run(t), sizes, how } }. A part without `how` does its work without a browser.
 *  Runs them if this file was started by itself. Without names after it, all of them. */
export const test = async (file, parts) => {
  if (path.resolve(process.argv[1] ?? '') !== fileURLToPath(file)) return parts;
  if (option('list')) {
    for (const [name, part] of Object.entries(parts)) console.log(`${name.padEnd(12)} ${part.what}${part.sizes ? ` (${part.sizes.join(', ')})` : ''}`);
    return parts;
  }
  const unknown = chosen.filter(name => !parts[name]);
  if (unknown.length) {
    console.error(`There is no part called ${unknown.join(', ')}. There are: ${Object.keys(parts).join(', ')}`);
    process.exit(2);
  }
  const start = Date.now();
  for (const name of chosen.length ? chosen : Object.keys(parts)) {
    const part = parts[name];
    for (const size of option('size') ? [option('size')] : (part.sizes ?? [undefined])) {
      console.log(`\n${name}: ${part.what}`);
      let t = null;
      try {
        t = part.how ? await open({ ...part.how, size }) : { say, known, tell };
        await part.run(t);
        if (part.how) say('nothing went wrong in the page', !t.faults.length, [...new Set(t.faults)].slice(0, 5).join(' || '));
      } catch (error) {
        say(`${name} ran to its end`, false, error.stack?.split('\n').slice(0, 4).join(' ') ?? error);
      }
      await t?.done?.();
    }
  }
  console.log(`\n${checks} checks, ${failed ? `${failed} FAILED` : 'none failed'}${old ? `, ${old} known fault${old > 1 ? 's' : ''}` : ''}, ${Math.round((Date.now() - start) / 1000)} s`);
  process.exitCode = failed ? 1 : 0;
  setTimeout(() => process.exit(), 5000).unref(); // in case something is still open
  return parts;
};
