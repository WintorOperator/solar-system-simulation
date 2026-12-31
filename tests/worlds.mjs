// Every world on arrival, and what may move the camera: whole and lit from the side on every screen, unmoved by a swap, clouds only where there are pictures of them.
// All parts:  node tests/worlds.mjs        One of them:  node tests/worlds.mjs arrive        What there is:  node tests/worlds.mjs --list
import fs from 'node:fs';
import { test } from './base.mjs';

export default await test(import.meta.url, {
  arrive: {
    what: 'Is every world whole and lit from the side on arrival, on six sizes of screen?',
    sizes: ['1280x800'],
    how: { draw: 'none' },
    async run({ page, ev, wait, say, visit }) {
      const all = await ev(() =>
        Object.values(solar.stage.bodies)
          .filter(b => ['world', 'planet'].includes(b.type))
          .map(b => b.name),
      );
      for (const [width, height] of [
        [1920, 1080],
        [2560, 1440],
        [1280, 720],
        [1024, 768],
        [412, 892],
        [844, 390],
      ]) {
        await page.setViewportSize({ width, height });
        await wait(400);
        const cut = [];
        const sun = [];
        const high = [];
        for (const n of all) {
          await visit(n, {}, 60);
          const q = await ev(n => {
            const V = solar.view;
            const b = solar.stage.bodies[n];
            const c = solar.stage.cam;
            const l = Math.hypot(...c.C);
            const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
            const half = V.f * Math.tan(Math.asin(b.R / l));
            const [x, y] = [V.width / 2 + V.shift[0], V.height / 2 + V.shift[1]];
            let box = [x - half, x + half, y - half, y + half];
            for (let a = 0; n === 'saturn' && a < 6.283; a += 0.05) {
              // round the outer edge of the rings
              const p = [0, 1, 2].map(i => (b.M[i] * Math.cos(a) + b.M[3 + i] * Math.sin(a)) * b.outer * b.R - c.C[i]);
              const z = -dot(p, c.back);
              const [X, Y] = [x + (V.f * dot(p, c.right)) / z, y - (V.f * dot(p, c.up)) / z];
              box = [Math.min(box[0], X), Math.max(box[1], X), Math.min(box[2], Y), Math.max(box[3], Y)];
            }
            return {
              box,
              w: V.width,
              h: V.height - V.inset[2],
              top: V.top,
              sun: (Math.acos(dot(c.C, b.sun) / l / Math.hypot(...b.sun)) * 180) / Math.PI,
              high: (200 * half) / V.height,
            };
          }, n);
          if (q.box[0] < 0 || q.box[1] > q.w || q.box[2] < q.top - 1 || q.box[3] > q.h + 1) cut.push(n);
          sun.push(q.sun);
          high.push(q.high);
        }
        say(`${width}x${height}: all ${all.length} worlds are whole`, all.length >= 30 && !cut.length, cut.join(', '));
        say(
          'and lit from the side',
          Math.min(...sun) > 40 && Math.max(...sun) < 95,
          `the Sun stands ${Math.min(...sun).toFixed(0)} to ${Math.max(...sun).toFixed(0)}° round; the worlds take ${Math.min(...high).toFixed(0)} to ${Math.max(...high).toFixed(0)}% of the height`,
        );
      }
    },
  },
  look: {
    what: 'Cinematic and Natural: the switch, what it changes, and that it is remembered',
    sizes: ['1280x800'],
    how: { draw: 'none' },
    async run({ page, ev, wait, say, visit }) {
      await visit('mars', {}, 3500);
      const film = () => ev(() => [solar.picture.develop.uniforms.film.value, solar.picture.develop.uniforms.gain.value].map(v => +v.toFixed(2)));
      const now = await film();
      say('Mars on film', now[0] === 1, now.join(', '));
      await page.click('[data-open=graphics]');
      await wait(400);
      say('the switch is there', (await page.isVisible('#graphics >> text=Cinematic')) && (await page.isVisible('#graphics >> text=Natural')));
      await page.click('#graphics >> text=Natural');
      await page.waitForFunction(() => solar.picture.develop.uniforms.film.value < 0.005, null, { timeout: 15000 }).catch(() => {});
      const plain = await film();
      say('Natural: no film', plain[0] < 0.01, plain.join(', '));
      say('it says what that means', /as they were measured/.test(await page.textContent('#graphics')));
      say('it is remembered', (await ev(() => JSON.parse(localStorage.getItem('solar-graphics')).look)) === 'natural');
      await ev(() => solar.graphics.see('cinematic'));
    },
  },
  stay: {
    what: 'Swapping a world never moves the camera, unless the newcomer would swallow it',
    sizes: ['1280x800', '412x892'],
    how: { draw: 'none' },
    async run({ page, ev, wait, say, visit, W }) {
      await ev(() => Object.assign(solar.clock, { playing: false }));
      const now = () =>
        ev(() => {
          const V = solar.view;
          const p = V.sky ? null : V.pose(V);
          return {
            focus: V.sky ? `sky ${V.sky.target}` : V.focus,
            C: p?.C,
            back: p?.back,
            name: document.querySelector('#name').textContent,
            guests: Object.entries(solar.stage.guests)
              .map(([p, b]) => `${p}=${b.guest.key}`)
              .join(),
            card: document.querySelector('#card').hidden ? '' : document.querySelector('#card h2').textContent,
            acts: [...document.querySelectorAll('#acts button')].map(b => b.textContent).join(),
          };
        });
      const turned = (a, b) => Math.hypot(...a.back.map((v, i) => v - b.back[i]));
      const same = (a, b) => a.focus === b.focus && Math.hypot(...a.C.map((v, i) => v - b.C[i])) < 1e-5 * Math.hypot(...a.C) && turned(a, b) < 1e-5;
      const swap = async (place, guest, ms = 1500) => {
        await ev(([place, guest]) => solar.swapIn(place, guest), [place, guest]);
        await wait(ms);
      };
      const press = text => ev(text => [...document.querySelectorAll('#card button, #acts button')].find(b => b.textContent === text).click(), text);
      const panel = async (place, shelf, name) => {
        await wait(400);
        await page.selectOption('#swap select', place);
        await wait(250);
        await ev(shelf => [...document.querySelectorAll('#swap .chips button')].find(b => b.textContent === shelf).click(), shelf);
        await wait(250);
        await ev(name => [...document.querySelectorAll('#swap .cast button')].find(b => b.querySelector('b').textContent === name).click(), name);
        await wait(2600);
      };
      const clear = () =>
        ev(() => {
          document.querySelector('dialog[open]')?.close();
          const c = document.querySelector('#card');
          if (!c.hidden) c.querySelector('.close').click();
          for (const k of Object.keys(solar.stage.guests)) solar.stage.swap(k, null, false);
        });

      const n = W < 700 ? 'uranus' : 'neptune';
      await page.mouse.click(...(await ev(n => [solar.stage.bodies[n].x, solar.stage.bodies[n].y], n)));
      await wait(900);
      let a = await now();
      await press('Swap');
      await panel(n, 'From here', 'Earth');
      let b = await now();
      say(
        `in the whole system, Earth for ${n}: the camera stays, the card shows the newcomer`,
        same(a, b) && b.guests === `${n}=earth` && b.name === 'Solar system' && b.card === 'Earth',
        JSON.stringify([b.focus, b.card, b.acts]),
      );
      await clear();
      await visit('jupiter', {}, 900);
      a = await now();
      await press('Facts');
      await wait(300);
      await press('Swap');
      await panel('mars', 'From here', 'Saturn');
      b = await now();
      say('at Jupiter, Saturn for Mars: nothing moves', same(a, b) && b.guests === 'mars=saturn' && b.name === 'Jupiter');
      await swap('jupiter', 'moon', 2500);
      b = await now();
      say('the one in the middle stays selected', b.focus === 'jupiter' && /jupiter=moon/.test(b.guests), b.name);
      await clear();
      for (const [world, guest, lean] of [
        ['saturn', 'neptune', 0],
        ['earth', 'mars', 0.5],
        ['mars', 'moon', 1.9],
        ['saturn', 'pluto', -0.6],
      ]) {
        await visit(world, {}, 700);
        await ev(lean => {
          Object.assign(solar.view, { drift: 0, spin: null });
          if (lean) solar.view.lean(lean);
        }, lean);
        await page.click('#leave');
        await wait(300);
        a = await now();
        await swap(world, guest);
        b = await now();
        await swap(world, null, 1200);
        const c = await now();
        say(
          `${world} let go${lean ? ', camera leaning' : ''}: ${guest} in and out again moves nothing`,
          same(a, b) && same(a, c) && !c.guests && b.name === 'Solar system',
          b.acts,
        );
        await clear();
      }
      await visit('earth', {}, 700);
      await page.click('#leave');
      a = await now();
      await swap('earth', 'jupiter', 1800);
      b = await now();
      const far = await ev(() => solar.view.range);
      say(
        'a giant swallows the camera: it moves outside and looks the same way',
        far > 0 && turned(a, b) < 1e-5 && b.name === 'Solar system',
        `${Math.round(far)} km above it`,
      );
      await clear();
      await ev(() => document.querySelector('#worlds [data-world=system]').click());
      await wait(2500);
      for (const g of ['rigel', 'gargantua']) {
        await swap('sun', g, 3500);
        b = await now();
        say(`${g} for the Sun: still the whole system`, b.focus === 'sun' && b.name === 'Solar system');
      }
      await swap('sun', null, 2500);
      await ev(() => solar.fromEarth('jupiter'));
      await wait(3500);
      await swap('mars', 'venus');
      b = await now();
      say('looking at Jupiter from Earth, Venus for Mars: still there', b.focus === 'sky jupiter', b.focus);
      await swap('earth', 'mars', 2500);
      b = await now();
      say('swapping Earth while standing on it: off to what was watched', b.focus === 'jupiter', b.focus);
    },
  },
  clouds: {
    what: 'Clouds over Earth only on dates and from distances for which there are pictures, unless "Always" is chosen',
    sizes: ['1280x800'],
    how: { draw: 'small' },
    async run({ page, ev, wait, say, landed }) {
      for (const [name, day, km, mode, from, to] of [
        ['June 2026, the whole globe', '2026-06-01', 28000, 'real', 0.95, 1],
        ['June 2026, from 9,000 km', '2026-06-01', 9000, 'real', 0.1, 0.6],
        ['June 2026, from 5,000 km', '2026-06-01', 5000, 'real', 0, 0.02],
        ['1990', '1990-06-01', 28000, 'real', 0, 0.02],
        ['1990, Always', '1990-06-01', 28000, 'always', 0.95, 1],
        ['June 2026, Off', '2026-06-01', 28000, false, 0, 0.02],
      ]) {
        await ev(
          ([day, km, mode]) => {
            solar.setOption('clouds', mode);
            solar.clock.jump((Date.parse(`${day}T06:00:00Z`) - Date.UTC(2000, 0, 1, 12)) / 864e5, 1, false);
            solar.visit('earth', { range: km });
          },
          [day, km, mode],
        );
        await landed();
        // clouds come and go softly: give them the time they need
        const so = ([from, to]) => {
          const v = solar.stage.bodies.earth.uniforms.cloudsOn.value;
          return v >= from && v <= to;
        };
        await wait(1000);
        await page.waitForFunction(so, [from, to], { timeout: 12000 }).catch(() => {});
        const now = await ev(() => solar.stage.bodies.earth.uniforms.cloudsOn.value);
        say(name, now >= from && now <= to, `${Math.round(now * 100)}%`);
      }
    },
  },
  air: {
    what: 'Is the sky above the ground as bright and as colourful as light in that air makes it?',
    sizes: ['420x300'],
    how: { page: '#sky-sun-t20260713180000-n3872-w917-z2850-up150', graphics: 'low' },
    async run({ ev, wait, say }) {
      const truth = JSON.parse(fs.readFileSync(new URL('./sky.json', import.meta.url))).rows;
      await wait(2500);
      const drawn = await ev(
        async suns => {
          const g = Object.values(solar.stage).find(v => v?.dome && v.sums);
          const c = solar.clock;
          const t0 = c.t;
          const half = v => (((v >> 10) & 31) === 0 ? (v & 1023) * 2 ** -24 : 2 ** (((v >> 10) & 31) - 15) * (1 + (v & 1023) / 1024));
          const out = {};
          c.playing = false;
          for (const want of suns) {
            let [a, z] = [-60, 170]; // minutes: the Sun sinks all the while
            for (let i = 0; i < 11; i++) {
              const m = (a + z) / 2;
              c.t = t0 + m / 1440;
              solar.wake(4);
              await new Promise(r => setTimeout(r, 170));
              if (g.now.sunHigh > want) a = m;
              else z = m;
            }
            await new Promise(r => setTimeout(r, 400));
            const { width: w, height: h, texture } = g.dome;
            const exact = texture.type === 1015;
            const buf = exact ? new Float32Array(w * h * 4) : new Uint16Array(w * h * 4);
            solar.picture.renderer.readRenderTargetPixels(g.dome, 0, 0, w, h, buf);
            const s = g.uniforms.toSun.value;
            out[want] = { high: g.now.sunHigh, gain: g.uniforms.gain.value, from: Math.atan2(s.x, s.y), w, h, dots: Array.from(buf, exact ? v => v : half) };
          }
          return out;
        },
        [...new Set(truth.map(r => r[0]))],
      );
      const light = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
      const off = [];
      const tint = [];
      for (const [sun, az, al, ...right] of truth) {
        const { gain, from, w, h, dots } = drawn[sun];
        const X = ((from + (az * Math.PI) / 180) / (2 * Math.PI)) * w - 0.5;
        const Y = Math.sqrt((al + 0.6) / 90.6) * (h - 1);
        const [x, y] = [Math.floor(X), Math.floor(Y)];
        const dot = (i, j, k) => dots[(j * w + (((i % w) + w) % w)) * 4 + k];
        const now = [0, 1, 2].map(
          k =>
            ((dot(x, y, k) * (x + 1 - X) + dot(x + 1, y, k) * (X - x)) * (y + 1 - Y) + (dot(x, y + 1, k) * (x + 1 - X) + dot(x + 1, y + 1, k) * (X - x)) * (Y - y)) /
            gain,
        );
        off.push(Math.abs(Math.log(light(now) / light(right))));
        tint.push(Math.abs(Math.log(now[0] / now[1] / (right[0] / right[1]))));
      }
      const at = (list, share) => 100 * (Math.exp([...list].sort((a, b) => a - b)[Math.floor(list.length * share)]) - 1);
      const suns = Object.entries(drawn).every(([want, d]) => Math.abs(d.high - want) < 0.15);
      say(
        'the Sun stands where it was asked to',
        suns,
        Object.values(drawn)
          .map(d => `${d.high.toFixed(2)}°`)
          .join(', '),
      );
      say(
        `brightness in ${truth.length} directions`,
        at(off, 0.5) < 12 && at(off, 0.9) < 35,
        `typically ${at(off, 0.5).toFixed(0)}% off, the worst tenth ${at(off, 0.9).toFixed(0)}% and more`,
      );
      say(
        'red against green',
        at(tint, 0.5) < 6 && at(tint, 0.9) < 12,
        `typically ${at(tint, 0.5).toFixed(0)}% off, the worst tenth ${at(tint, 0.9).toFixed(0)}% and more`,
      );
    },
  },
});
