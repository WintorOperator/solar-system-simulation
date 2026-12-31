// How much work is one picture? A computer without a graphics card can't say how many pictures a second a visitor gets, but it can compare two versions.
// All parts:  node tests/speed.mjs        One of them:  node tests/speed.mjs zoom        What there is:  node tests/speed.mjs --list
// Today's files against a branch, a commit or a folder with .js files:  node tests/speed.mjs --against main
// Part of every major update: once with --graphics high and once with --graphics best. Nothing else should run at the same time.
import { open, option, test } from './base.mjs';

const RAD = Math.PI / 180;
const against = option('against');
const f = (v, digits = 1) => v.toFixed(digits);
const sorted = list => [...list].sort((a, b) => a - b);
const part = (list, share) => sorted(list)[Math.min(list.length - 1, Math.floor(share * list.length))];

/** Counts how long the page's own work takes in every picture. */
const count = () => {
  const own = window.requestAnimationFrame.bind(window);
  window.busyMs = 0;
  window.requestAnimationFrame = act =>
    own(ms => {
      const start = performance.now();
      act(ms);
      window.busyMs += performance.now() - start;
    });
};

/** Measures today's files, and with --against the other version before and after them, so that a busy moment of the computer doesn't count for one side only. */
const compare = async (how, measure) => {
  const once = async code => {
    const t = await open({ graphics: 'high', draw: 'tiny', before: count, ...how, code });
    try {
      return await measure(t);
    } finally {
      await t.done();
    }
  };
  if (!against) return [await once(), null];
  const a = await once(against);
  const now = await once();
  const b = await once(against);
  // the better of the two runs of the other version
  return [now, Object.fromEntries(Object.entries(a).map(([k, v]) => [k, v.ms <= b[k].ms ? v : b[k]]))];
};
/** Prints one line, and with --against also whether it got slower. */
const report = (t, name, now, was, words) => {
  t.tell(`${name.padEnd(26)} ${words(now)}`);
  if (!was) return;
  t.tell(`${`   ${against}`.padEnd(26)} ${words(was)}`);
  t.say(`${name}: not slower than ${against}`, now.ms < was.ms * 1.25 + 0.5, `${f(now.ms)} ms, before ${f(was.ms)} ms`);
};

const VIEWS = {
  'the solar system': () => solar.visit('sun', { range: 6e9 }),
  'a month a second': () => {
    solar.visit('sun', { range: 6e9 });
    solar.clock.jump(9690, 8, true);
  },
  Earth: () => solar.visit('earth'),
  'Earth with all satellites': () => {
    solar.visit('earth');
    solar.setOption('swarms', true);
  },
  'Earth, an hour a second': () => {
    solar.visit('earth');
    solar.clock.jump(9690, 4, true);
  },
  'the Moon': () => solar.visit('moon'),
  Jupiter: () => solar.visit('jupiter'),
  Saturn: () => solar.visit('saturn'),
  'the Sun': () => solar.visit('sun', { range: 4e6 }),
  'from the ground': () => solar.fromEarth('saturn'),
  'a black hole': () => {
    solar.swapIn('jupiter', 'gargantua');
    solar.visit('jupiter');
  },
};

export default await test(import.meta.url, {
  start: {
    what: 'The first visit: how many files, how many megabytes, how long until it moves',
    async run(t) {
      const measure = async t => ({ start: { ms: t.started, files: t.site.asked, mb: t.site.sent / 1e6 } });
      const [now, was] = await compare({ draw: 'full', graphics: option('graphics', 'medium') }, measure);
      report(t, 'first visit', now.start, was?.start, q => `${q.files} files, ${f(q.mb)} MB, everything there after ${f(q.ms / 1000)} s`);
      t.say('the first visit stays under 40 MB', now.start.mb < 40, `${f(now.start.mb)} MB`);
    },
  },
  views: {
    what: 'The processor’s time per picture in eleven kinds of views, while the camera turns',
    async run(t) {
      const measure = async ({ ev, wait }) => {
        const out = {};
        await wait(3000);
        for (const [name, go] of Object.entries(VIEWS)) {
          await ev(go);
          await wait(300);
          await ev(() => solar.view.flight && (solar.view.flight.t = 1e9));
          await wait(1800);
          const list = await ev(
            () =>
              new Promise(done => {
                const list = [];
                let was = window.busyMs;
                const next = () => {
                  solar.wake(3);
                  solar.view.drag(2, 0);
                  list.push(window.busyMs - was);
                  was = window.busyMs;
                  if (list.length > 90) done(list.slice(10));
                  else requestAnimationFrame(next);
                };
                requestAnimationFrame(next);
              }),
          );
          out[name] = { ms: part(list, 0.5), slow: part(list, 0.95), worst: Math.max(...list) };
          await ev(() => {
            solar.clock.jump(9690, 1, true);
            solar.setOption('swarms', false);
          });
        }
        return out;
      };
      const [now, was] = await compare({}, measure);
      for (const name of Object.keys(VIEWS))
        report(t, name, now[name], was?.[name], q => `typical ${f(q.ms)} ms, one in twenty over ${f(q.slow)} ms, worst ${f(q.worst, 0)} ms`);
    },
  },
  zoom: {
    what: 'One long zoom onto Earth, the Moon and Mars: the processor’s time per picture, and how much the graphics chip has to work out for heights, shadows and maps',
    async run(t) {
      const measure = async ({ ev, wait, visit }) => {
        const out = {};
        for (const [world, far, near, lat, lon] of [
          ['earth', 30000, 300, 46, 8],
          ['moon', 6000, 150, -43, -11],
          ['mars', 12000, 300, -14, -59],
        ]) {
          await visit(world, { range: far, lat: lat * RAD, lon: lon * RAD, frame: 'ground', tilt: 0 }, 1200);
          for (let i = 0; i < 40 && (await ev(() => solar.tiles.busy || solar.stage.restless)); i++) await wait(250);
          await wait(800);
          const rows = await ev(
            near =>
              new Promise(done => {
                const R = solar.picture.renderer;
                const V = solar.view;
                const S = solar.stage;
                const own = { render: R.render, initTexture: R.initTexture, copyTextureToTexture: R.copyTextureToTexture };
                const rows = [];
                let row = null;
                // the scene itself is drawn very small here; what counts are the extra drawings for the ground and the maps that are handed over
                R.render = function (scene, camera) {
                  const to = R.getRenderTarget();
                  const area = to && scene !== S.scene ? (to.scissorTest ? to.scissor : to.viewport) : null;
                  own.render.call(R, scene, camera);
                  if (row && area) row.ground += area.z * area.w;
                };
                R.initTexture = function (map) {
                  own.initTexture.call(R, map);
                  if (row && map.source.dataReady !== false) row.maps += (map.image?.width ?? 0) * (map.image?.height ?? 0);
                };
                R.copyTextureToTexture = function (from, to, box, ...more) {
                  own.copyTextureToTexture.call(R, from, to, box, ...more);
                  if (row && box) row.maps += (box.max.x - box.min.x) * (box.max.y - box.min.y);
                };
                let last = 0;
                let rest = 0;
                const next = () => {
                  if (row) rows.push({ ...row, ms: window.busyMs - last });
                  last = window.busyMs;
                  row = { ground: 0, maps: 0 };
                  const low = Math.max(near, V.limits[0] * 1.03);
                  if (V.range > low && rows.length < 220) V.zoomBy(0.97, null, true);
                  else if (++rest > 40) {
                    for (const k in own) delete R[k];
                    Object.assign(R, own);
                    return done({ rows, low: V.range });
                  }
                  requestAnimationFrame(next);
                };
                requestAnimationFrame(next);
              }),
            near,
          );
          const ms = rows.rows.map(r => r.ms);
          const all = k => rows.rows.reduce((sum, r) => sum + r[k], 0) / 1e6;
          const most = k => Math.max(...rows.rows.map(r => r[k])) / 1e6;
          out[world] = {
            ms: part(ms, 0.5),
            slow: part(ms, 0.95),
            worst: Math.max(...ms),
            pictures: ms.length,
            ground: all('ground'),
            groundMost: most('ground'),
            maps: all('maps'),
            mapsMost: most('maps'),
            low: rows.low,
          };
        }
        return out;
      };
      const [now, was] = await compare({}, measure);
      for (const [world, q] of Object.entries(now)) {
        report(
          t,
          `${world} down to ${Math.round(q.low)} km`,
          q,
          was?.[world],
          q =>
            `typical ${f(q.ms)} ms, one in twenty over ${f(q.slow)} ms, worst ${f(q.worst, 0)} ms | heights and shadows ${f(q.ground, 0)} million dots, at most ${f(q.groundMost)} in a picture | maps ${f(q.maps, 0)} million dots, at most ${f(q.mapsMost)}`,
        );
        // what one picture may take is rationed in js/graphics.js
        t.say(
          `${world}: no picture has too much to do`,
          q.groundMost < 12 && q.mapsMost < 5,
          `${f(q.groundMost)} million dots of heights and shadows and ${f(q.mapsMost)} of maps at most`,
        );
        if (was)
          t.say(
            `${world}: no more work for the graphics chip`,
            q.ground < was[world].ground * 1.25 + 2 && q.maps < was[world].maps * 1.25 + 2,
            `${f(q.ground + q.maps, 0)} million dots, before ${f(was[world].ground + was[world].maps, 0)}`,
          );
      }
    },
  },
  drawing: {
    what: 'How long a finished picture takes to draw without a graphics card: only good for comparing two versions',
    sizes: ['640x400'],
    async run(t) {
      const measure = async ({ ev, wait, visit }) => {
        const out = {};
        for (const [name, world, o] of [
          ['Earth from 40,000 km', 'earth', { range: 40000 }],
          ['Earth from 9,000 km', 'earth', { range: 9000 }],
          ['the Alps, leaning', 'earth', { range: 60, tilt: 65 * RAD, lat: 46 * RAD, lon: 8 * RAD, frame: 'ground' }],
          ['Jupiter', 'jupiter', {}],
          ['Saturn', 'saturn', {}],
          ['the Sun', 'sun', { range: 4e6 }],
          ['the solar system', 'system', {}],
        ]) {
          await visit(world, o, 700);
          let calm = 0;
          for (let i = 0; i < 40 && calm < 4; i++) {
            calm = (await ev(() => solar.tiles.busy || solar.stage.restless || solar.view.busy)) ? 0 : calm + 1;
            await wait(250);
          }
          const list = await ev(() => {
            const P = solar.picture;
            const gl = P.renderer.getContext();
            const dot = new Uint8Array(4);
            return Array.from({ length: 6 }, () => {
              const start = performance.now();
              realDraw(solar.stage.scene, 0);
              gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot); // waits until the picture is really finished
              return performance.now() - start;
            });
          });
          out[name] = { ms: part(list.slice(1), 0.4), calls: await ev(() => solar.picture.renderer.info.render.calls) };
        }
        return out;
      };
      const [now, was] = await compare({ size: '640x400', draw: 'asked' }, measure);
      for (const name of Object.keys(now)) report(t, name, now[name], was?.[name], q => `${f(q.ms, 0)} ms`);
    },
  },
});
