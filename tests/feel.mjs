// The feel: does zooming, dragging and leaning match what was measured on Google Maps (28 December 2026), and do flights of the camera start and settle softly?
// All parts:  node tests/feel.mjs        One of them:  node tests/feel.mjs maps        What there is:  node tests/feel.mjs --list
import { test } from './base.mjs';

const DEGREE = 57.29578;
const near = (a, b, by) => Math.abs(a - b) <= by;
const f = (v, digits = 2) => v.toFixed(digits);
const [X, Y] = [640, 340]; // in the middle of Earth, in a window of 1280 by 800

export default await test(import.meta.url, {
  maps: {
    what: 'The same moves as on Google Maps give the same result: wheel, touchpad, buttons, dragging, letting go, leaning, twisting',
    sizes: ['1280x800'],
    how: { draw: 'none', graphics: 'low' },
    async run({ page, ev, wait, say, still, visit }) {
      const range = () => ev(() => solar.view.range);
      const fresh = async (o = {}) => {
        await visit('earth', o, 200);
        await still();
        return range();
      };
      const wheel = (clicks, by, pause) => async () => {
        for (let i = 0; i < clicks; i++) {
          await page.mouse.wheel(0, by);
          await wait(pause);
        }
      };
      // Two fingers on a touchpad. Playwright's own wheel always counts as a mouse, so these are made by hand, with the two counts that a touchpad sends: alike, or one three times the other
      const slide = (moves, by, times = 1) => async () => {
        for (let i = 0; i < moves; i++) {
          await ev(([x, y, d, k]) => document.querySelector('canvas').dispatchEvent(new WheelEvent('wheel', { deltaY: d, wheelDeltaY: -k * d, clientX: x, clientY: y, bubbles: true, cancelable: true })), [X, Y, by, times]);
          await wait(16);
        }
      };
      await page.mouse.move(X, Y);
      for (const [name, there, act] of [
        ['one wheel click', 1.189, wheel(1, -100, 0)],
        ['one click out', 0.841, wheel(1, 100, 0)],
        ['five slow clicks', 2.378, wheel(5, -100, 400)],
        ['twelve fast clicks', 8, wheel(12, -100, 30)],
        ['a jump of 300', 1.26, wheel(1, -300, 0)],
        ['a jump of 600', 1.374, wheel(1, -600, 0)],
        // a touchpad is the other way round than on Google Maps, as the owner wants it: two fingers up come closer. Browsers report that as positive numbers
        ['touchpad, fingers up, 20 moves of 4', 1.149, slide(20, 4)],
        ['touchpad, fingers up, 20 moves of 30', 2.828, slide(20, 30)],
        ['touchpad, fingers down, 20 moves of 4', 0.871, slide(20, -4)],
        ['touchpad on a Mac or in Firefox, fingers up', 1.149, slide(20, 4, 3)],
        ['a slide with moves as large as a click in it', 2.054, async () => (await slide(5, 3)(), await slide(4, 100)())],
        ['a click of the wheel after a slide goes the way of the wheel', 0.863, async () => (await slide(5, 3)(), await wait(600), await wheel(1, 100, 0)())],
        ['a touchpad pinch', 2, async () => (await page.keyboard.down('Control'), await wheel(20, -5, 16)(), await page.keyboard.up('Control'))],
        ['the button +', 2, () => page.click('#closer')],
        ['the key +', 2, async () => (await page.mouse.move(X, Y), await ev(() => document.activeElement?.blur()), await page.keyboard.press('+'))],
        ['a double click', 2, () => page.mouse.dblclick(X, Y)],
        ['a double right click', 0.5, () => page.mouse.click(X, Y, { button: 'right', clickCount: 2, delay: 30 })],
      ]) {
        const a = await fresh({ range: 9000 });
        await act();
        await wait(700);
        await still();
        const times = a / (await range());
        say(name, near(Math.log2(times), Math.log2(there), 0.012), `${f(times, 3)} times closer, there ${f(there, 3)}`);
      }
      const a = await fresh({ range: 9000 });
      const eased = await ev(
        ([x, y]) =>
          new Promise(done => {
            const list = [];
            const start = performance.now();
            document.querySelector('canvas').dispatchEvent(new WheelEvent('wheel', { deltaY: -100, wheelDeltaY: 120, clientX: x, clientY: y, bubbles: true, cancelable: true }));
            const note = () => {
              list.push([performance.now() - start, solar.view.range]);
              if (list.at(-1)[0] > 700) done(list);
              else requestAnimationFrame(note);
            };
            note();
          }),
        [X, Y],
      );
      const part = ms => Math.log(a / eased.find(q => q[0] >= ms)[1]) / Math.log(a / eased.at(-1)[1]);
      say(
        'a click has eased in after 0.2 s',
        part(200) > 0.88 && part(100) > 0.55 && part(100) < 0.9,
        `${f(part(100))} after 0.1 s and ${f(part(200))} after 0.2 s, there 0.66 and 0.99`,
      );

      // the globe sticks to the pointer
      for (const [name, dx, dy, o] of [
        ['whole Earth: the spot stays under the pointer', 120, 0, {}],
        ['and downwards', 0, 100, {}],
        ['from 1,000 km', 150, 60, { range: 1000 }],
      ]) {
        await fresh(o);
        await page.mouse.move(X, Y);
        await page.mouse.down();
        await page.mouse.move(X + 4, Y);
        await page.mouse.move(X, Y);
        await wait(60);
        const g = await ev(([x, y]) => ground(x, y), [X, Y]);
        for (let i = 1; i <= 20; i++) {
          await page.mouse.move(X + (dx * i) / 20, Y + (dy * i) / 20);
          await wait(12);
        }
        await wait(400);
        const p = await ev(v => pixel(v), g);
        await page.mouse.up();
        const slip = Math.hypot(p[0] - X - dx, p[1] - Y - dy);
        say(name, slip < 14, `it slipped ${f(slip, 1)} px on the way of ${Math.hypot(dx, dy).toFixed(0)}`);
      }

      // letting go
      const flick = async (px, ms) => {
        await fresh();
        await wait(200);
        await page.mouse.move(X - px / 2, Y);
        const list = await ev(
          ([x, y, px, ms]) =>
            new Promise(done => {
              const canvas = document.querySelector('canvas');
              canvas.setPointerCapture = () => {};
              const send = (type, X, buttons = 1) =>
                canvas.dispatchEvent(
                  new PointerEvent(type, { pointerId: 1, pointerType: 'mouse', clientX: X, clientY: y, buttons, button: 0, bubbles: true, cancelable: true }),
                );
              send('pointerdown', x);
              const start = performance.now();
              const list = [];
              let up = 0;
              let was = null;
              let turned = 0;
              const note = () => {
                const now = performance.now();
                const { c } = pose();
                if (was) turned += Math.acos(Math.min(1, c[0] * was[0] + c[1] * was[1] + c[2] * was[2])) * 57.29578;
                was = c;
                if (up) list.push([(now - up) / 1000, turned]);
                else {
                  const k = Math.min(1, (now - start) / ms);
                  send('pointermove', x + px * k);
                  if (k === 1) {
                    send('pointerup', x + px, 0);
                    up = performance.now();
                  }
                }
                if (up && now - up > 2600) done(list);
                else requestAnimationFrame(note);
              };
              requestAnimationFrame(note);
            }),
          [X - px / 2, Y, px, ms],
        );
        const end = list.at(-1)[1];
        return { total: end - list[0][1], left: t => end - list.find(q => q[0] >= t)[1], speed: (px / ms) * 1000 };
      };
      const one = await flick(160, 120);
      const fades = [0.1, 0.2, 0.3, 0.4, 0.5].map(t => one.left(t + 0.1) / one.left(t));
      say(
        'the glide fades by a third every tenth of a second',
        fades.every(v => near(v, 0.67, 0.05)),
        `${fades.map(v => f(v)).join(' ')}; there 0.67`,
      );
      const each = await ev(() => (57.29578 * solar.view.range) / solar.view.f / solar.view.body().R); // degrees in a dot
      say('a flick goes a quarter of a second further', near(one.total / (one.speed * 0.25 * each), 1, 0.22), `${f(one.total, 0)}° at ${f(one.speed, 0)} px/s`);
      const fast = await flick(320, 80);
      say(
        'no top speed: three times as fast goes much further',
        fast.total / one.total > 2.3,
        `${f(fast.total, 0)}°, ${f(fast.total / one.total, 1)} times as far; there it goes less far`,
      );
      const slow = await flick(40, 220);
      say('a slow release puts it down', slow.total < 2, `${f(slow.total, 1)}° at ${f(slow.speed, 0)} px/s; there 1.4 to 2.1°`);

      // leaning and twisting, at every height alike
      for (const [name, o] of [
        ['at 5 km', { range: 5, lat: 0.8, lon: 0.13, frame: 'ground' }],
        ['at 80 km', { range: 80, lat: 0.8, lon: 0.13, frame: 'ground' }],
        ['at 9,000 km', { range: 9000 }],
      ]) {
        await fresh(o);
        const now = () => ev(() => [(solar.view.tilt + solar.view.pitch) * 57.29578, solar.view.heading * 57.29578]);
        const a = await now();
        await page.mouse.move(X, Y);
        await page.mouse.down({ button: 'right' });
        for (let i = 1; i <= 20; i++) await page.mouse.move(X, Y - 10 * i);
        await wait(150);
        const b = await now();
        for (let i = 1; i <= 10; i++) await page.mouse.move(X + 10 * i, Y - 200);
        await wait(150);
        const c = await now();
        await page.mouse.up({ button: 'right' });
        const [lean, twist] = [(200 * 152) / 800, (100 * 360) / 1280];
        say(`leaning ${name}`, near(b[0] - a[0], lean, 2), `200 px lean it by ${f(b[0] - a[0], 1)}°, there ${f(lean, 1)}°`);
        const t = Math.abs(((c[1] - b[1] + 540) % 360) - 180);
        say(`twisting ${name}`, near(t, twist, 1.5), `100 px turn it by ${f(t, 1)}°, there ${f(twist, 1)}°`);
      }
    },
  },
  tilt: {
    what: 'Leaning goes evenly from straight down over the horizon to straight up, stops at both ends, and comes back with the compass',
    sizes: ['1280x800', '412x892'],
    how: { draw: 'none' },
    async run({ page, ev, wait, say, visit, W, H, phone }) {
      await ev(() => (solar.clock.playing = false));
      for (const [world, o] of [
        ['system', {}],
        ['saturn', {}],
        ['earth', { range: 20000 }],
        ['earth', { range: 400, frame: 'ground' }],
        ['moon', { range: 3000 }],
        ['phobos', {}],
      ]) {
        await visit(world, o, 500);
        const name = `${world}${o.range ? ` from ${o.range} km` : ''}`;
        const r = await ev(() => {
          const V = solar.view;
          V.drift = 0;
          const at = () => {
            const p = V.pose(V);
            const l = Math.hypot(...p.C);
            return (
              Math.acos(
                Math.max(
                  -1,
                  Math.min(
                    1,
                    p.back.reduce((s, v, i) => s + (v * p.C[i]) / l, 0),
                  ),
                ),
              ) * 57.29578
            );
          };
          const go = (by, times) => {
            let was = at();
            let back = 0;
            let jump = 0;
            for (let i = 0; i < times; i++) {
              V.lean(by);
              const now = at();
              back = Math.max(back, (was - now) * Math.sign(by));
              jump = Math.max(jump, Math.abs(now - was));
              was = now;
            }
            return { end: was, back, jump };
          };
          const all = [go(-0.02, 60), go(0.02, 260), go(-0.02, 260), go(0.7, 9), go(-0.7, 9)];
          V.lean(1.3);
          return all;
        });
        const down = [r[0], r[2], r[4]].every(q => q.end < 0.01);
        const up = [r[1], r[3]].every(q => Math.abs(q.end - 180) < 0.03);
        const even = [r[1], r[2]].every(q => q.back < 0.01 && q.jump < 1.6);
        say(
          `${name}: straight down at one end, straight up at the other, even in between`,
          down && up && even,
          `${r.map(q => f(q.end, 1)).join('° ')}°, largest step ${f(Math.max(r[1].jump, r[2].jump))}°`,
        );
        await (phone ? page.tap('#compass') : page.click('#compass'));
        await wait(1900);
        const c = await ev(() => {
          const V = solar.view;
          const b = solar.stage.bodies[V.focus];
          return {
            off: Math.hypot(b.x - innerWidth / 2 - V.shift[0], b.y - innerHeight / 2 - V.shift[1]),
            seen: b.z > 0,
            turned: Math.abs(V.heading) + V.pitch + V.tilt,
          };
        });
        say(`${name}: the compass brings it back to the middle`, c.off < 1.5 && c.seen && c.turned < 1e-3, `${f(c.off)} px off`);
      }
      if (phone) return;
      // once the world is out of sight a drag looks around: a star follows the pointer
      await visit('saturn', {}, 600);
      await ev(() => (solar.view.range *= 1.7));
      for (const lean of [1.4, 2.4]) {
        await ev(lean => {
          const V = solar.view;
          V.level();
          Object.assign(V, { straighten: 0, heading: 0, pitch: 0, tilt: 0, drift: 0 });
          V.lean(lean);
        }, lean);
        await wait(200);
        for (const [dx, dy] of [
          [96, 0],
          [0, 80],
          [-72, -56],
        ]) {
          await ev(() => (window.star = solar.view.pose(solar.view).back.map(v => -v)));
          const [x, y] = [W * 0.5, H * 0.45];
          await page.mouse.move(x, y);
          await page.mouse.down();
          for (let i = 1; i <= 8; i++) {
            await page.mouse.move(x + (dx * i) / 8, y + (dy * i) / 8);
            await wait(12);
          }
          await wait(250);
          const g = await ev(() => {
            const V = solar.view;
            const p = V.pose(V);
            const d = a => a.reduce((s, v, i) => s + v * window.star[i], 0);
            return [(d(p.right) / -d(p.back)) * V.f, (d(p.up) / d(p.back)) * V.f, V.looking];
          });
          await page.mouse.up();
          say(
            `looking around, leaning by ${f(lean * DEGREE, 0)}°: the sky follows the pointer by ${dx},${dy}`,
            g[2] && Math.hypot(g[0] - dx, g[1] - dy) < 22,
            `${f(g[0], 0)},${f(g[1], 0)}`,
          );
          await wait(150);
        }
      }
      // a real right drag past the horizon, and a link to that view
      await visit('earth', { range: 9000, frame: 'ground' }, 700);
      for (let n = 0; n < 2; n++) {
        await page.mouse.move(W / 2, H * 0.7);
        await page.mouse.down({ button: 'right' });
        for (let i = 1; i <= 40; i++) {
          await page.mouse.move(W / 2, H * 0.7 - i * 10);
          await wait(8);
        }
        await page.mouse.up({ button: 'right' });
        await wait(500);
      }
      const now = () => ev(() => ({ tilt: solar.view.tilt, pitch: solar.view.pitch, focus: solar.view.focus }));
      const s = await now();
      say('dragging with the right button goes past the horizon', (s.tilt + s.pitch) * DEGREE > 110, `${f((s.tilt + s.pitch) * DEGREE, 0)}°`);
      const link = await ev(() => {
        document.querySelector('#share').click();
        document.querySelector('dialog[open]')?.close();
        return location.hash;
      });
      await ev(() => solar.view.level());
      await wait(1500);
      await ev(() => (location.hash = '#moon-t20260101000000'));
      await wait(1500);
      await ev(h => (location.hash = h), link);
      await wait(1500);
      await ev(() => solar.view.flight && (solar.view.flight.t = 1e9));
      await wait(300);
      const u = await now();
      say('a link keeps the angle', near(u.pitch, s.pitch, 0.01) && near(u.tilt, s.tilt, 0.01) && u.focus === 'earth', link);
    },
  },
  flights: {
    what: 'Flights between worlds: how suddenly does the camera start, turn and settle? Stepped by hand, 240 times a second',
    sizes: ['1600x900'],
    how: { draw: 'none' },
    async run({ ev, say }) {
      const list = await ev(async () => {
        const V = solar.view;
        const S = solar.stage;
        const dt = 1 / 240;
        const R = Math.PI / 180;
        window.requestAnimationFrame = () => 0; // from here on the test moves the camera
        await new Promise(r => setTimeout(r, 100));
        const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
        const step = () => {
          const p = V.update(dt);
          S.locate(solar.clock.t, 0, dt, V.wide);
          return p;
        };
        const alps = { lat: 46 * R, lon: 8 * R, range: 60, tilt: 70 * R, frame: 'ground' };
        const out = [];
        for (const [name, from, o, act, spin] of [
          ['the solar system to Earth', 'sun', {}, () => V.fly({ focus: 'earth' })],
          ['Earth to Mars', 'earth', {}, () => V.fly({ focus: 'mars' })],
          ['Mars to Saturn', 'mars', {}, () => V.fly({ focus: 'saturn' })],
          ['Saturn to Uranus', 'saturn', {}, () => V.fly({ focus: 'uranus' })],
          ['Uranus to the Moon', 'uranus', {}, () => V.fly({ focus: 'moon' })],
          ['the Alps, leaning, to Jupiter', 'earth', alps, () => V.fly({ focus: 'jupiter' })],
          ['Earth down to the Alps', 'earth', {}, () => V.fly({ focus: 'earth', ...alps })],
          ['Earth, still turning, to Mars', 'earth', {}, () => V.fly({ focus: 'mars' }), 14],
          [
            'to Mars, and on to Venus half-way',
            'earth',
            {},
            () => {
              V.fly({ focus: 'mars' });
              for (let i = 0; i < 300; i++) V.update(dt);
              V.fly({ focus: 'venus' });
            },
          ],
        ]) {
          V.fly({ focus: from, ...o });
          V.flight.t = 1e9;
          step();
          V.flight = V.spin = null;
          V.update(dt);
          for (let i = 0; spin && i < 40; i++) {
            V.drag(spin, 0);
            V.update(dt);
          }
          act();
          const rows = [];
          let was = null;
          let t = 0;
          while ((V.flight || t < 0.1) && t < 9) {
            const p = step();
            t += dt;
            const q = { r: [...p.right], u: [...p.up], b: [...p.back], w: V.flight ? Math.log(V.away ?? V.range) : null };
            if (was && q.w !== null) {
              const w = [cross(was.r, q.r), cross(was.u, q.u), cross(was.b, q.b)].reduce((a, v) => a.map((x, i) => x + v[i] / 2), [0, 0, 0]);
              rows.push({ w: w.map(x => x / dt / R), g: (q.w - was.w) / dt });
            }
            was = q;
          }
          let [jump, near, top] = [0, 0, 0];
          for (let i = 1; i < rows.length; i++) {
            jump = Math.max(jump, Math.hypot(...rows[i].w.map((x, k) => x - rows[i - 1].w[k])) / dt);
            near = Math.max(near, Math.abs(rows[i].g - rows[i - 1].g) / dt);
            top = Math.max(top, Math.hypot(...rows[i].w));
          }
          out.push({ name, t, top, jump, near, first: Math.hypot(...rows[0].w), lands: !V.flight });
        }
        return out;
      });
      for (const q of list)
        say(
          q.name,
          q.lands && q.t < 6 && q.jump < 260 && q.near < 110,
          `${f(q.t, 1)} s, turning at most ${f(q.top, 0)}°/s, sharpest change ${f(q.jump, 0)}°/s², of the approach ${f(q.near, 0)}/s²`,
        );
    },
  },
});
