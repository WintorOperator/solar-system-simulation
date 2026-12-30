// The controls, with a real mouse, real fingers and real keys: does everything go where the hand goes, start softly, and stop when it should?
// All parts:  node tests/hands.mjs        One of them:  node tests/hands.mjs wheel        What there is:  node tests/hands.mjs --list
import { test } from './base.mjs';

const DEGREE = 57.29578;
const AU = 149597870.7;
const one = v => v.toFixed(1);
const two = v => v.toFixed(2);
const nearly = (p, x, y) => (p ? Math.hypot(p[0] - x, p[1] - y) : Infinity);
/** Speeds in units per second, and the sharpest change from one picture to the next as a share of the top speed. */
const speeds = (list, of) => list.map((q, i) => (of(q, list[i - 1] ?? q) / Math.max(4, q.ms)) * 1000);
const jolt = v => {
  const top = Math.max(...v.map(Math.abs), 1e-9);
  return Math.max(...v.slice(1).map((q, i) => Math.abs(q - v[i]))) / top;
};
const sum = (list, k) => list.reduce((all, q) => all + q[k], 0);
/** The slider for the length of the timeline. */
const setSpan = value => {
  const s = document.getElementById('span');
  s.value = value;
  s.dispatchEvent(new Event('input', { bubbles: true }));
};
const span = () => +document.getElementById('span').value;

export default await test(import.meta.url, {
  drag: {
    what: 'Dragging Earth with the mouse: level sideways, the ground under the pointer, leaning, the compass',
    how: { draw: 'none' },
    async run({ page, ev, wait, say, still, visit, W, H }) {
      const [cx, cy] = [W / 2, H / 2 - 60];
      await visit('earth');
      for (const y of [cy - 110, cy, cy + 115]) {
        const lat = await ev(() => solar.view.lat);
        await page.mouse.move(cx - 90, y);
        await page.mouse.down();
        let most = 0;
        for (const x of [...Array(12).keys(), ...Array(12).keys()].map((i, k) => (k < 12 ? cx - 90 + (i + 1) * 12 : cx + 54 - (i + 1) * 12))) {
          await page.mouse.move(x, y);
          most = Math.max(most, Math.abs((await ev(() => solar.view.lat)) - lat) * DEGREE);
        }
        await page.mouse.up();
        await ev(() => (solar.view.spin = null));
        say(`left and right at ${Math.round(y - cy)} px from the middle never climbs or sinks`, most < 0.5, `${two(most)}°`);
      }
      for (const [name, x, y, X, Y] of [
        ['down and right', cx - 60, cy - 50, cx + 70, cy + 80],
        ['up', cx + 20, cy + 60, cx + 20, cy - 90],
        ['from near the edge', cx + 120, cy, cx - 40, cy + 30],
      ]) {
        await visit('earth');
        await page.mouse.move(x, y);
        await wait(60);
        const g = await ev(([x, y]) => ground(x, y), [x, y]);
        await page.mouse.down();
        for (let i = 1; i <= 8; i++) await page.mouse.move(x + ((X - x) * i) / 8, y + ((Y - y) * i) / 8);
        await wait(500);
        const off = nearly(await ev(v => pixel(v), g), X, Y);
        await page.mouse.up();
        say(`${name}: the ground stays under the pointer`, off < Math.max(4, 0.06 * Math.hypot(X - x, Y - y)), `off by ${one(off)} px`);
      }
      await visit('earth', { range: 2600 });
      await page.keyboard.down('Shift');
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await page.mouse.move(cx + 120, cy - 130, { steps: 6 });
      await page.mouse.up();
      await page.keyboard.up('Shift');
      await wait(300);
      const t = await ev(() => [solar.view.heading, solar.view.leaning()]);
      say('Shift and drag turns and leans', Math.abs(t[0]) > 0.3 && t[1] > 0.2, t.map(v => `${(v * DEGREE).toFixed(0)}°`).join(' '));
      await page.click('#compass');
      await wait(200);
      await still();
      const u = await ev(() => [solar.view.heading, solar.view.leaning()]);
      say('the compass turns it upright', Math.abs(u[0]) < 0.01 && u[1] < 0.01, u.map(v => v.toFixed(3)).join(' '));
      say('and stays on the screen', await page.isVisible('#compass'));
    },
  },
  wheel: {
    what: 'The wheel, the touchpad and the buttons + and −: towards the pointer, down to the ground, and back out',
    how: { draw: 'none' },
    async run({ page, ev, wait, say, still, visit, W, H }) {
      const [cx, cy] = [W / 2, H / 2 - 60];
      const range = () => ev(() => solar.view.range);
      for (const [x, y] of [
        [cx, cy],
        [cx + 90, cy - 70],
      ]) {
        await visit('earth');
        await page.mouse.move(x, y);
        await wait(80);
        const g = await ev(([x, y]) => ground(x, y), [x, y]);
        const a = await range();
        await page.mouse.wheel(0, -100);
        await wait(100);
        await still();
        const closer = a / (await range());
        const off = nearly(await ev(v => pixel(v), g), x, y);
        say(
          'one click of the wheel, as in Google Maps',
          Math.abs(closer - 1.189) < 0.01 && off < 2,
          `${closer.toFixed(3)} times closer; the spot under the pointer moved ${one(off)} px`,
        );
      }
      await visit('earth', { range: 14000 });
      for (let i = 0; i < 4; i++) {
        const [x, y] = [W / 2 + 150, H / 2 - 120];
        await page.mouse.move(x, y);
        const g = await ev(([x, y]) => ground(x, y), [x, y]);
        const r = await range();
        for (let k = 0; k < 4; k++) await page.mouse.wheel(0, -100);
        await wait(100);
        await still();
        const off = nearly(await ev(v => pixel(v), g), x, y);
        say(`${Math.round(r)} to ${Math.round(await range())} km: the spot stays under the pointer`, off < 5, `off by ${one(off)} px`);
      }
      await visit('earth');
      const spot = await ev(() => ground(innerWidth / 2 + solar.view.shift[0], innerHeight / 2 + solar.view.shift[1]));
      for (let i = 0; i < 24 && !(await page.isDisabled('#closer')); i++) {
        await ev(() => document.getElementById('closer').click());
        await wait(120);
      }
      await still();
      await wait(300);
      const end = await ev(() => ({ range: solar.view.range, low: solar.view.closest('earth'), lean: solar.view.leaning() }));
      const mid = await ev(v => {
        const p = pixel(v);
        return Math.hypot(p[0] - innerWidth / 2 - solar.view.shift[0], p[1] - innerHeight / 2 - solar.view.shift[1]);
      }, spot);
      say(
        '+ all the way in: straight down, the same spot in the middle',
        end.lean === 0 && end.range < end.low * 1.05 && mid < 8,
        `${Math.round(end.range)} km up, the middle moved ${one(mid)} px`,
      );
      say('+ goes grey at the bottom', await page.isDisabled('#closer'));
      const box = await (await page.$('#further')).boundingBox();
      await page.mouse.move(box.x + 20, box.y + 20);
      await page.mouse.down();
      await wait(2200);
      await page.mouse.up();
      await wait(100);
      await still();
      say('holding − keeps going', (await range()) / end.range > 3, `${one((await range()) / end.range)} times further`);
      await visit('earth', { range: 60000 });
      await page.mouse.move((await (await page.$('#closer')).boundingBox()).x + 20, (await (await page.$('#closer')).boundingBox()).y + 20);
      await page.click('#leave');
      await still();
      say('× goes back to the solar system', (await page.textContent('#name')) === 'Solar system' && !(await page.isVisible('#leave')));
    },
  },
  handover: {
    what: 'Flying from world to world with the wheel alone: scrolling onto a planet takes you there, scrolling out gives the Sun back',
    how: { draw: 'none' },
    async run({ page, ev, wait, say, still, landed, W, H }) {
      const signs = [];
      for (const y of [0.2, 0.3, 0.42, 0.5, 0.6])
        for (const x of [0.3, 0.5, 0.7]) {
          await ev(() => Object.assign(solar.view, { lat: 0.7, spin: null }));
          await wait(60);
          const a = await ev(() => solar.view.lat);
          await page.mouse.move(W * x, H * y);
          await page.mouse.down();
          await page.mouse.move(W * x, H * y + 60, { steps: 4 });
          await wait(60);
          signs.push(Math.sign((await ev(() => solar.view.lat)) - a));
          await page.mouse.up();
        }
      say(
        'swiping down always tips the whole system the same way',
        signs.every(s => s === 1),
        signs.join(' '),
      );
      for (const n of ['jupiter', 'saturn']) {
        await ev(() => solar.visit('system'));
        await landed();
        await wait(300);
        const at = await ev(n => [solar.stage.bodies[n].x, solar.stage.bodies[n].y], n);
        await page.mouse.move(...at);
        await wait(80);
        await ev(() => {
          window.log = [];
          const s = solar.stage;
          const note = () => {
            const c = s.cam;
            window.log.push([c.focus, ...c.C.map((v, i) => v + s.bodies[c.focus].shown[i]), ...c.back]);
            if (window.log.length < 4000) requestAnimationFrame(note);
          };
          note();
        });
        for (let i = 0; i < 12 && (await ev(() => solar.view.focus)) === 'sun'; i++) {
          await page.mouse.wheel(0, -100);
          await wait(400);
        }
        const jump = await ev(() => {
          const i = window.log.findIndex((q, k) => k && q[0] !== window.log[k - 1][0]);
          if (i < 0) return null;
          const [a, b] = [window.log[i - 1], window.log[i]];
          return {
            far: Math.hypot(a[1] - b[1], a[2] - b[2], a[3] - b[3]) / Math.hypot(b[1], b[2], b[3]),
            turn: Math.acos(Math.min(1, a[4] * b[4] + a[5] * b[5] + a[6] * b[6])) * 57.3,
          };
        });
        const title = (await page.textContent('#name')).toLowerCase();
        say(
          `scrolling on ${n} takes you there, without a jump`,
          title === n && jump && jump.turn < 1 && jump.far < 0.2,
          jump && `the camera moved ${one(jump.far * 100)}% and turned ${two(jump.turn)}° at the hand-over`,
        );
        for (let i = 0; i < 160 && (i % 8 || (await ev(n => solar.stage.bodies[n].truePx, n)) < 300); i++) {
          await page.mouse.wheel(0, -100);
          await wait(25);
        }
        await still();
        const seen = await ev(n => {
          const b = solar.stage.bodies[n];
          const v = solar.view;
          return [b.truePx, Math.hypot(b.x - innerWidth / 2 - v.shift[0], b.y - innerHeight / 2 - v.shift[1])];
        }, n);
        say('and on down to it', seen[0] > 150, `${Math.round(seen[0])} px wide, ${one(seen[1])} px off the middle`);
      }
      for (const [from, trail] of [
        ['saturn', 'saturn,sun'],
        ['moon', 'moon,earth,sun'],
      ]) {
        await ev(n => solar.visit(n), from);
        await landed();
        const seen = [from];
        await page.mouse.move(40, H / 2);
        for (let i = 0; i < 160 && seen.at(-1) !== 'sun'; i++) {
          await page.mouse.wheel(0, 200);
          await wait(50);
          const f = await ev(() => solar.view.focus);
          if (seen.at(-1) !== f) seen.push(f);
        }
        await still();
        await wait(400);
        say(
          `scrolling out from ${from}: ${trail.replaceAll(',', ', then ')}`,
          seen.join() === trail && (await page.textContent('#name')) === 'Solar system',
          `${seen.join(' > ')}, ${one(await ev(au => solar.view.range / au, AU))} AU`,
        );
      }
      await ev(() => solar.visit('earth'));
      await wait(500);
      await page.click('#leave');
      await still();
      say('× works in mid-flight', (await page.textContent('#name')) === 'Solar system');
      for (const [a, b] of [
        ['earth', 'moon'],
        ['moon', 'earth'],
        ['saturn', 'titan'],
        ['pluto', 'charon'],
        ['system', 'uranus'],
      ]) {
        await ev(n => {
          solar.visit(n);
          if (solar.view.flight) solar.view.flight.t = 1e9;
        }, a);
        await wait(300);
        const r = await ev(to => {
          const v = solar.view;
          const full = p => p.C.map((x, i) => x + solar.stage.bodies[v.focus].shown[i]);
          v.update(0);
          const p = v.update(0);
          const A = full(p);
          const axes = ['right', 'up', 'back'].map(k => [...p[k]]);
          const taken = v.takeOver(to);
          const q = v.update(0);
          const d = Math.hypot(...full(q).map((x, i) => x - A[i])) / Math.hypot(...q.C);
          return {
            taken,
            d,
            turn: Math.max(...['right', 'up', 'back'].map((k, i) => Math.acos(Math.min(1, axes[i][0] * q[k][0] + axes[i][1] * q[k][1] + axes[i][2] * q[k][2])) * 57.3)),
          };
        }, b);
        say(
          `handing over from ${a} to ${b} moves nothing`,
          r.taken && r.d < 5e-5 && r.turn < 0.001,
          `camera ${(r.d * 100).toExponential(1)}%, turned ${r.turn.toFixed(4)}°`,
        );
        await still();
      }
    },
  },
  needle: {
    what: 'Does the needle of the compass point north, on seven worlds?',
    how: { draw: 'none' },
    async run({ ev, say, visit }) {
      for (const n of ['earth', 'saturn', 'uranus', 'pluto', 'venus', 'moon', 'mars']) {
        await visit(n, {}, 900);
        const q = await ev(() => {
          const c = solar.stage.cam;
          const { M } = solar.stage.bodies[c.focus];
          const d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
          const N = [M[6], M[7], M[8]];
          return [Math.atan2(d(N, c.right), d(N, c.up)) * 57.3, -solar.view.heading * 57.3];
        });
        say(`${n}`, Math.abs(Math.sin((q[0] - q[1]) / 57.3)) < 0.12, `north lies at ${one(q[0])}°, the needle shows ${one(q[1])}°`);
      }
    },
  },
  keys: {
    what: 'Arrow keys, + and space: start softly, stop soon, and work whatever was clicked before',
    how: { draw: 'none' },
    async run({ page, ev, wait, say, visit, record }) {
      await ev(() => addEventListener('keyup', () => (window.upAt = film.list.length), true));
      await visit('earth');
      let l = await record(async () => {
        await page.keyboard.down('ArrowRight');
        await wait(700);
        await page.keyboard.up('ArrowRight');
        await wait(900);
      });
      const v = speeds(l, q => q.side).map(Math.abs);
      const top = Math.max(...v);
      const first = v.find(q => q > 0.5);
      const up = await ev(() => window.upAt);
      const held = Math.abs(sum(l.slice(0, up), 'side'));
      const after = Math.abs(sum(l.slice(up), 'side'));
      say('an arrow key starts softly', first < 0.5 * top, `first picture ${one(first)}°/s, top speed ${one(top)}°/s`);
      say('and stops soon', after < 0.3 * held, `${one(held)}° while held, ${one(after)}° after letting go`);
      await visit('earth');
      l = await record(async () => {
        await page.keyboard.press('ArrowRight', { delay: 60 });
        await wait(600);
      });
      say('a short tap is a small step', Math.abs(sum(l, 'side')) < 14, `${one(Math.abs(sum(l, 'side')))}°`);
      const lat = await ev(() => solar.view.lat);
      await page.keyboard.down('ArrowUp');
      await wait(900);
      await page.keyboard.up('ArrowUp');
      say('arrow up goes north', (await ev(() => solar.view.lat)) > lat + 0.02);
      await visit('earth', { range: 60000 });
      await page.keyboard.down('=');
      for (let i = 0; i < 30; i++) {
        await wait(33);
        if (i > 12) await page.keyboard.down('=');
      }
      await page.keyboard.up('=');
      await wait(700);
      const closer = 60000 / (await ev(() => solar.view.range));
      say('holding + for a second zooms steadily', closer > 1.7 && closer < 40, `${one(closer)} times closer`);
      await visit('earth');
      await page.click('#closer');
      await wait(400);
      const playing = await ev(() => solar.clock.playing);
      await page.keyboard.press(' ');
      await wait(300);
      say('space pauses, also right after a click on a button', (await ev(() => solar.clock.playing)) !== playing);
      await visit('earth');
      await page.click('#span');
      await wait(200);
      l = await record(async () => {
        await page.keyboard.down('ArrowRight');
        await wait(300);
        await page.keyboard.up('ArrowRight');
        await wait(200);
      });
      say('arrow keys turn the view, also after the slider was used', Math.abs(sum(l, 'side')) > 3, `${one(Math.abs(sum(l, 'side')))}°`);
    },
  },
  soft: {
    what: 'Nothing jolts: the + button, the compass, the timeline, a hand on the wheel while flying',
    how: { draw: 'none' },
    async run({ page, ev, wait, say, visit, record, still, W, H }) {
      const [cx, cy] = [W / 2, H / 2 - 20];
      const zooming = (q, p) => Math.log(q.range / p.range);
      await visit('earth', { range: 60000 });
      const plus = await (await page.$('#closer')).boundingBox();
      await page.mouse.move(plus.x + 20, plus.y + 20);
      let l = await record(async () => {
        await page.mouse.down();
        await wait(1000);
        await page.mouse.up();
        await wait(600);
      });
      const v = speeds(l, zooming).map(Math.abs);
      const peak = Math.max(...v);
      const last = v.findLastIndex(q => q > 0.6 * peak);
      say(
        'holding + ends softly',
        v[last + 1] > 0.15 * peak,
        `speeds as it ends: ${v
          .slice(last - 1, last + 6)
          .map(one)
          .join(' ')}`,
      );
      for (const h of [180, 40]) {
        await visit('earth');
        await ev(h => Object.assign(solar.view, { heading: (h * Math.PI) / 180, poise: null }), h);
        await wait(120);
        l = await record(async () => {
          await page.click('#compass');
          await wait(2300);
        });
        const j = jolt(speeds(l, q => q.roll));
        say(
          `the compass from ${h}° starts softly and ends upright`,
          j < 0.45 && Math.abs(await ev(() => solar.view.heading)) < 0.01,
          `sharpest change ${Math.round(j * 100)}% of the top speed`,
        );
      }
      await visit('earth');
      await ev(() => {
        solar.visit('mars');
        solar.view.flight.t = 0;
      });
      await wait(300);
      l = await record(async () => {
        await page.mouse.move(cx, cy);
        await page.mouse.down();
        for (let i = 1; i <= 10; i++) {
          await page.mouse.move(cx + 20 * i, cy);
          await wait(12);
        }
      });
      await page.mouse.up();
      say('a drag during a flight is felt at once', sum(l, 'turn') > 20, `200 px turned the view by ${one(sum(l, 'turn'))}°`);
      await still();
      // the compass, and a hand that drags over the North Pole before it is done: the hand wins, and the straightening fades out
      let most = 0;
      for (const [dx, dy] of [
        [8, 0],
        [0, 8],
        [-8, 0],
        [0, -8],
      ]) {
        await visit('earth', { range: 12000, lat: 85 / 57.29578, lon: 0, frame: 'ground', heading: 2.1, tilt: 0 });
        await page.click('#compass');
        await page.mouse.move(cx, cy);
        await page.mouse.down();
        l = await record(async () => {
          for (let i = 1; i <= 35; i++) {
            await page.mouse.move(cx + dx * i, cy + dy * i);
            await wait(14);
          }
        });
        await page.mouse.up();
        most = Math.max(most, ...l.map(q => Math.abs(q.roll)));
      }
      say(
        'dragging over a pole while the compass turns: no swing',
        most < 4,
        `the picture turns by ${one(most)}° at most from one to the next; it was 11° until 30 December 2026`,
      );
      const ruler = await (await page.$('#ruler')).boundingBox();
      const [x, y] = [ruler.x + ruler.width / 2, ruler.y + 30];
      await visit('earth');
      await ev(() => {
        solar.clock.playing = false;
        window.when = [];
        const note = ms => {
          requestAnimationFrame(note);
          when.push([ms, solar.clock.t]);
        };
        requestAnimationFrame(note);
      });
      await page.mouse.move(x + 150, y);
      await page.mouse.down();
      for (let i = 1; i <= 12; i++) {
        await page.mouse.move(x + 150 - 12 * i, y);
        await wait(14);
      }
      const k = await ev(() => when.length);
      await page.mouse.up();
      await wait(1500);
      const s = await ev(() => when);
      const pace = s.map((q, i) => (i ? ((q[1] - s[i - 1][1]) / Math.max(4, q[0] - s[i - 1][0])) * 1000 : 0));
      const before = Math.abs(pace.slice(k - 8, k - 1).reduce((a, b) => a + b, 0) / 7);
      const after = Math.max(...pace.slice(k, k + 4).map(Math.abs));
      say('the timeline goes on at the speed of the hand', Math.abs(after / before - 1) < 0.35, `${two(after / before)} times as fast`);
      for (const [what, act] of [
        ['a tap on the timeline', () => page.mouse.click(x + 200, y)],
        ['an arrow key on the timeline', async () => (await page.focus('#ruler'), page.keyboard.press('ArrowRight'))],
      ]) {
        await wait(400);
        await ev(() => (when.length = 0));
        await act();
        await wait(700);
        const d = (await ev(() => when)).map(q => q[1]);
        const all = Math.abs(d.at(-1) - d[0]);
        const most = Math.max(...d.slice(1).map((t, i) => Math.abs(t - d[i])));
        say(`${what} glides there`, all > 0 && most < 0.5 * all, `the largest step is ${Math.round((100 * most) / all)}% of the way`);
      }
    },
  },
  lookup: {
    what: 'Looking about from the ground: a flick glides on, and straight up nothing spins wildly',
    how: { draw: 'none' },
    async run({ page, ev, wait, say, W, H }) {
      const [cx, cy] = [W / 2, H / 2 - 20];
      await ev(() => solar.fromEarth('moon', { at: { name: 'Cape Town', lat: -33.92, lon: 18.42 } }));
      await page.waitForFunction(() => solar.view.sky?.fov && !solar.view.sky.move, null, { timeout: 20000 });
      await ev(() => {
        window.eyes = [];
        const note = () => {
          requestAnimationFrame(note);
          const g = solar.view.sky?.gaze;
          if (g) window.eyes.push([...g]);
        };
        requestAnimationFrame(note);
      });
      await page.mouse.move(cx + 150, cy);
      await page.mouse.down();
      for (let i = 1; i <= 12; i++) {
        await page.mouse.move(cx + 150 - 20 * i, cy);
        await wait(14);
      }
      await ev(() => (window.eyes.length = 0));
      await page.mouse.up();
      await wait(900);
      const g = await ev(() => {
        const [a, b] = [window.eyes[0], window.eyes.at(-1)];
        return Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) * 57.3;
      });
      say('letting go glides on', g > 0.5, `${one(g)}° after letting go`);
      await ev(() => Object.assign(solar.view.sky, { follow: false, alt: 1.5, az: 0 }));
      await wait(200);
      const az = () => ev(() => solar.view.sky.az * 57.3);
      const a = await az();
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await page.mouse.move(cx + 100, cy, { steps: 6 });
      await wait(100);
      const b = await az();
      await page.mouse.up();
      say('looking straight up: no wild spinning', Math.abs(b - a) < 40, `100 px turned you ${one(Math.abs(b - a))}°`);
    },
  },
  timeline: {
    what: 'The slider for the length of the timeline, its − and +, and what faster, pause and "back to now" do to it',
    sizes: ['1280x800', '412x892'],
    how: { draw: 'none' },
    async run({ page, ev, wait, say, touch, phone }) {
      const click = where => (phone ? page.tap(where) : page.click(where));
      const hold = async (id, ms) => {
        const b = await (await page.$(id)).boundingBox();
        const p = [b.x + b.width / 2, b.y + b.height / 2];
        if (phone) await touch('touchStart', [p]);
        else {
          await page.mouse.move(...p);
          await page.mouse.down();
        }
        await wait(ms);
        const held = await ev(span);
        if (phone) await touch('touchEnd', []);
        else await page.mouse.up();
        await wait(60);
        const let1 = await ev(span);
        await wait(500);
        return [held, let1, await ev(span)];
      };
      const a = await ev(span);
      await click('#finer');
      const b = await ev(span);
      await click('#wider');
      say('one click each way', b - a === 40 && (await ev(span)) === a, `${a} > ${b} > ${await ev(span)}`);
      const h = await hold('#wider', 1400);
      say('holding − keeps going and stops when let go', h[0] < a - 100 && h[2] === h[1], h.join(' '));
      await ev(setSpan, 930);
      const e = await hold('#finer', 2200);
      say('+ stops at the end and goes grey', e[2] === 1000 && (await page.isDisabled('#finer')) && !(await page.isDisabled('#wider')), e.join(' '));
      await click('#wider');
      await wait(700);
      say('− works from there, and it does not run back', (await ev(span)) === 960 && !(await page.isDisabled('#finer')), String(await ev(span)));
      await ev(setSpan, 20);
      const f = await hold('#wider', 1500);
      say('− stops at the other end and goes grey', f[2] === 0 && (await page.isDisabled('#wider')), f.join(' '));
      await ev(setSpan, 450);
      await wait(800);
      await click('#toggle');
      await wait(500);
      const paused = await ev(span);
      await click('#toggle');
      await wait(500);
      say('pausing leaves it alone', paused === 450 && (await ev(span)) === 450, `${paused} ${await ev(span)}`);
      await ev(setSpan, 800);
      const seen = [];
      for (let i = 0; i < 7; i++) {
        await click('#faster');
        await wait(250);
        seen.push(`${await ev(() => solar.clock.words)}: ${await ev(span)}`);
      }
      const fast = await ev(span);
      await click('#toggle');
      await wait(1000);
      say('fast time shows a longer stretch, and pausing keeps it', (await ev(span)) === fast, seen.join(' | '));
      await click('#now');
      await wait(500);
      say('"back to now" keeps it too', (await ev(span)) === fast);
      await page.focus('#finer');
      const k = await ev(span);
      await page.keyboard.press('Enter');
      say('it works from the keyboard', (await ev(span)) === Math.min(1000, k + 40));
    },
  },
  glass: {
    what: 'Fingers on a phone: swiping, pinching at a spot, tapping twice and sliding, and room for every button',
    sizes: ['412x892', '360x740'],
    how: { draw: 'none' },
    async run({ page, ev, wait, say, slide, lift, still, visit, cdp, W }) {
      const signs = [];
      for (const y of [150, 200, 260, 330, 420, 500])
        for (const x of [0.22, 0.5, 0.78].map(k => k * W)) {
          await ev(() => Object.assign(solar.view, { lat: 0.9, spin: null }));
          await wait(50);
          const a = await ev(() => solar.view.lat);
          await slide([[x, y]], [[x + 4, y + 70]], 4);
          signs.push(Math.sign((await ev(() => solar.view.lat)) - a));
          await lift();
        }
      say(
        'swiping down always tips the same way',
        signs.every(s => s === 1),
        signs.join(' '),
      );
      await visit('earth', {}, 500);
      const m = W / 2;
      const g = await ev(m => ground(m, 330), m);
      const r = await ev(() => solar.view.range);
      await slide(
        [
          [m - 35, 330],
          [m + 35, 330],
        ],
        [
          [m - 75, 380],
          [m + 95, 400],
        ],
        10,
      );
      await wait(400);
      const off = nearly(await ev(v => pixel(v), g), m + 10, 390);
      say('pinching: the ground between the fingers comes along', off < 14, `off by ${one(off)} px, ${two(r / (await ev(() => solar.view.range)))} times closer`);
      await lift();
      await wait(300);
      const r0 = await ev(() => solar.view.range);
      const start = Date.now() / 1000;
      const at = (type, points, after) =>
        cdp.send('Input.dispatchTouchEvent', { type, timestamp: start + after, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
      await at('touchStart', [[m, 360]], 0);
      await at('touchEnd', [], 0.06);
      await at('touchStart', [[m, 360]], 0.19);
      for (let i = 1; i <= 8; i++) await at('touchMove', [[m, 360 + i * 14]], 0.2 + i * 0.03);
      await at('touchEnd', [], 0.5);
      await wait(400);
      say('tap twice, hold and slide zooms', (await ev(() => solar.view.range)) < r0 * 0.7, `${two(r0 / (await ev(() => solar.view.range)))} times closer`);
      await page.tap('#leave');
      await still();
      await wait(400);
      say('× works by finger', (await page.textContent('#name')) === 'Solar system');
      const over = await ev(() => {
        const [head, tools, dock] = ['#head', '#tools', '#dock'].map(q => document.querySelector(q).getBoundingClientRect());
        return {
          head: Math.round(head.bottom),
          tools: [Math.round(tools.top), Math.round(tools.bottom)],
          dock: Math.round(dock.top),
          wide: document.documentElement.scrollWidth <= innerWidth,
        };
      });
      say('nothing overlaps', over.tools[0] > over.head && over.tools[1] <= over.dock + 2 && over.wide, JSON.stringify(over));
    },
  },
});
