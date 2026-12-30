// The ground while the camera moves: no gaps, nothing sharp that turns coarse again, no picture drawn with a map that was thrown away.
// All parts:  node tests/ground.mjs        One of them:  node tests/ground.mjs gaps        What there is:  node tests/ground.mjs --list
import fs from 'node:fs';
import path from 'node:path';
import { codeOf, option, ROOT, test } from './base.mjs';

const RAD = Math.PI / 180;

const called = world => world[0].toUpperCase() + world.slice(1);
// the page's own code, with one line added: the ground gives out nothing but white
const shaders = fs.readFileSync(path.join(codeOf(option('code')) ?? path.join(ROOT, 'js'), 'shaders.js'), 'utf8');
const end = shaders.indexOf('}` };', shaders.indexOf('export const surface = {'));
const white = { 'shaders.js': `${shaders.slice(0, end)}  result = vec4(1.);\n${shaders.slice(end)}` };

/** Zoom in, lean, sweep sideways and zoom out over one world, with ground that glows white: whatever is dark inside the edge of the world is a gap. */
const gaps = (world, far, near, lat, lon, tilt) => ({
  what: `${called(world)}: is any ground missing while zooming in, leaning, sweeping sideways and zooming out?`,
  sizes: ['480x300'],
  how: { draw: 'asked', graphics: 'high', files: white },
  async run({ ev, visit, say }) {
    await ev(() => {
      const P = solar.picture;
      P.quality = P.least = 1;
      const fit = P.fit.bind(P);
      P.fit = () => fit(true);
      solar.clock.jump(9690, 1, false);
    });
    await visit(world, { range: far, lat: lat * RAD, lon: lon * RAD, frame: 'ground', tilt: 0 }, 2500);
    const r = await ev(
      ([near, far, tilt]) =>
        new Promise(done => {
          const S = solar.stage;
          const V = solar.view;
          const P = solar.picture;
          const gl = P.renderer.getContext();
          const [W, H] = P.size;
          const dots = new Uint8Array(W * H * 4);
          const b = S.bodies[V.focus];
          const out = { pictures: 0, looked: 0, worst: 0, bad: [], low: far };
          const look = () => {
            const { cam } = S;
            const eye = cam.C;
            const R = Math.min(...b.radii) * 0.998;
            const away = Math.hypot(...eye) ** 2;
            const others = [...S.scene.children.filter(c => c !== b.group), ...b.group.children.filter(c => c !== b.globe.group)].filter(c => c.visible);
            for (const c of others) c.visible = false;
            realDraw(S.scene, 0);
            gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, dots);
            for (const c of others) c.visible = true;
            let [all, missing] = [0, 0];
            for (let y = 1; y < H - 1; y++)
              for (let x = 1; x < W - 1; x++) {
                const u = (x + 0.5) / P.dpr - cam.width / 2 - cam.shift[0];
                const v = (y + 0.5) / P.dpr - cam.height / 2 + cam.shift[1];
                const d = [0, 1, 2].map(i => cam.right[i] * u + cam.up[i] * v - cam.back[i] * cam.f);
                const t = (d[0] * eye[0] + d[1] * eye[1] + d[2] * eye[2]) / Math.hypot(...d);
                if (t >= 0 || away - t * t > R * R * 0.9995) continue; // this dot looks past the world
                all++;
                if (dots[(y * W + x) * 4] < 120) missing++;
              }
            out.looked += all;
            if (!missing) return;
            out.worst = Math.max(out.worst, missing / all);
            out.bad.push(`${missing} dots at ${Math.round(V.range)} km`);
          };
          const legs = [
            () => (V.zoomBy(0.94, null, true), V.range <= Math.max(near, V.limits[0] * 1.05)),
            k => (V.lean(tilt / 20), k > 20),
            k => (V.drag(26, 9), k > 36),
            () => (V.zoomBy(1.08, null, true), V.range > far * 0.8),
          ];
          let k = 0;
          const next = () => {
            if (out.pictures++ % 4 === 3) look();
            out.low = Math.round(Math.min(out.low, V.range));
            if (legs[0](++k) || k > 130) {
              legs.shift();
              k = 0;
            }
            if (legs.length) requestAnimationFrame(next);
            else done(out);
          };
          requestAnimationFrame(next);
        }),
      [near, far, tilt * RAD],
    );
    const found = r.bad.length ? `${r.bad.length} pictures with gaps, worst ${(r.worst * 100).toFixed(2)}%: ${r.bad.slice(0, 4).join(', ')}` : 'none missing';
    say(
      `from ${far} km down to ${r.low} km and back`,
      !r.bad.length && r.looked > 1e6,
      `${r.pictures} pictures, ${(r.looked / 1e6).toFixed(1)} million dots of ground looked at, ${found}`,
    );
  },
});

export default await test(import.meta.url, {
  earth: gaps('earth', 20000, 14, 45.98, 7.66, 50),
  moon: gaps('moon', 4000, 60, -43.3, -11.2, 40),
  mars: gaps('mars', 9000, 60, -13.9, -59.2, 40),
  steady: {
    what: 'Does ground that is already sharp stay sharp while the camera drags, twists and leans?',
    sizes: ['640x400'],
    how: { draw: 'tiny', graphics: 'high' },
    async run({ ev, wait, say, visit }) {
      await ev(() => (solar.clock.playing = false));
      for (const [range, lat, lon, tilt] of [
        [900, 46, 8, 0],
        [120, 36.1, -112.1, 45],
        [5000, 28, 87, 0],
      ]) {
        await visit('earth', { range, tilt: tilt * RAD, lat: lat * RAD, lon: lon * RAD, frame: 'ground' }, 300);
        for (let i = 0; i < 30 && (await ev(() => solar.tiles.busy || solar.stage.restless)); i++) await wait(250);
        await wait(1500);
        const r = await ev(async () => {
          const V = solar.view;
          const G = solar.stage.bodies.earth.globe;
          const id = (L, c, r) => L * 268435456 + r * 16384 + c;
          // which level of sharpness covers this square now: its own, a coarser one, or -1 if it has left the picture
          const level = (shown, L, c, r) => {
            for (let k = 0; k < L; k++) {
              const q = shown.get(id(L - k, c >> k, r >> k));
              const open = q?.gaps?.some(g => (L >= g.L ? c >> (L - g.L) === g.c && r >> (L - g.L) === g.r : g.c >> (g.L - L) === c && g.r >> (g.L - L) === r));
              if (q && !open) return L - k;
            }
            return -1;
          };
          const out = { pictures: 0, seen: 0, fell: 0, worst: 0 };
          let last = new Map();
          for (const [a, b] of [
            [6, 0],
            [0, 5],
            [-7, 3],
            [4, -6],
            ['twist', 0.02],
            ['lean', 0.012],
            ['lean', -0.012],
            [-5, -4],
          ])
            for (let i = 0; i < 30; i++) {
              if (a === 'twist') V.twist(b);
              else if (a === 'lean') V.lean(b);
              else V.drag(a, b);
              V.past = [];
              await new Promise(r => requestAnimationFrame(r));
              out.pictures++;
              const shown = new Map([...G.shown].filter(p => p.L).map(p => [p.id, p]));
              for (const p of last.values()) {
                const now = level(shown, p.L, p.c, p.r);
                if (now < 0) continue;
                out.seen++;
                if (now < p.L - 1) {
                  out.fell++;
                  out.worst = Math.max(out.worst, p.L - now);
                }
              }
              last = shown;
            }
          return out;
        });
        say(
          `${range} km over ${lat}° north, ${Math.abs(lon)}° ${lon < 0 ? 'west' : 'east'}`,
          r.fell <= r.seen * 0.002,
          `${r.fell} of ${r.seen} squares fell back by more than one level, in ${r.pictures} pictures`,
        );
      }
    },
  },
  roam: {
    what: 'Much roaming with little memory: is anything ever drawn with a map that was thrown away?',
    sizes: ['412x892'],
    how: {
      draw: 'tiny',
      graphics: 'high',
      sharpness: 14,
      before: () => {
        window.gone = [];
        const own = WebGL2RenderingContext.prototype;
        const store = own.texStorage2D;
        own.texStorage2D = function (...words) {
          if (!(words[3] > 0)) window.gone.push(new Error().stack.split('\n')[2]?.trim()); // a map without a size: its picture is gone
          return store.apply(this, words);
        };
      },
    },
    async run({ ev, say, visit }) {
      await ev(() => {
        const { tiles } = solar;
        tiles.budget = 90e6;
        window.thrown = 0;
        const away = tiles.all.delete.bind(tiles.all);
        tiles.all.delete = name => (window.thrown++, away(name));
      });
      for (const [lat, lon, range] of [
        [36.1, -112.1, 40],
        [46, 7.7, 60],
        [36.1, -112.1, 40],
        [28, 86.9, 60],
        [46, 7.7, 300],
        [36.1, -112.1, 40],
      ]) {
        await visit('earth', { range, tilt: 40 * RAD, lat: lat * RAD, lon: lon * RAD, frame: 'ground' }, 4000);
        await ev(async () => {
          for (let i = 0; i < 25; i++) {
            solar.view.drag(-9, 4);
            await new Promise(r => requestAnimationFrame(r));
          }
        });
      }
      const gone = await ev(() => window.gone);
      const thrown = await ev(() => window.thrown);
      say(
        'no map is used after it was thrown away',
        thrown > 20 && !gone.length,
        `${thrown} maps thrown away, ${gone.length} of them drawn with afterwards${gone.length ? `, first ${gone[0]}` : ''}`,
      );
    },
  },
});
