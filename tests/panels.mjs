// Every panel, button and popup, on a computer and on a phone: is it there, does it fit, does it do what it says?
// All parts:  node tests/panels.mjs        One of them:  node tests/panels.mjs events        What there is:  node tests/panels.mjs --list
import { option, test } from './base.mjs';

const BOTH = ['1280x800', '390x844'];
const how = { draw: option('pictures') ? 'small' : 'none', graphics: 'low' }; // drawing is only needed to look at the pictures
/** Which buttons stand at the top, and what the card of facts shows. */
const buttons = ({ ev }) => ({
  top: () => ev(() => [...document.querySelectorAll('#acts button')].map(b => b.textContent)),
  press: text => ev(text => [...document.querySelectorAll('#acts button, #card button')].find(b => b.textContent === text)?.click(), text),
  card: () =>
    ev(() => {
      const c = document.querySelector('#card');
      return c.hidden
        ? null
        : { name: c.querySelector('h2').textContent, buttons: [...c.querySelectorAll('.ends button')].map(b => b.textContent), fits: c.scrollWidth <= c.clientWidth };
    }),
  shut: () =>
    ev(() => {
      const c = document.querySelector('#card');
      if (!c.hidden) c.querySelector('.close').click();
    }),
});
/** Choose a stand-in from the panel that opens after "Swap". */
const choose = async ({ ev, wait }, shelf, name) => {
  await wait(400);
  await ev(shelf => [...document.querySelectorAll('#swap .chips button')].find(b => b.textContent === shelf).click(), shelf);
  await wait(250);
  await ev(name => [...document.querySelectorAll('#swap .cast button')].find(b => b.querySelector('b').textContent === name).click(), name);
  await wait(2800);
};
/** Neptune stands free on a wide screen, Uranus on a phone. */
const free = W => (W < 700 ? ['uranus', 'Uranus'] : ['neptune', 'Neptune']);

export default await test(import.meta.url, {
  settings: {
    what: 'The menu, graphics, settings, both sliders for sensitivity, and the sign for being offline',
    sizes: BOTH,
    how,
    async run({ page, context, ev, wait, say, visit, phone, shot, W }) {
      const tap = where => (phone ? page.tap(where) : page.click(where));
      const text = async where => (await page.innerText(where)).replace(/\u00a0/g, ' ').replace(/\n+/g, ' | ');
      await visit('earth', {}, 400);
      const menu = await page.$$eval('nav button', l => l.map(b => b.innerText || b.ariaLabel));
      say('the menu', menu.slice(0, 5).join() === 'Events,Layers,Graphics,Settings,About', menu.join(', '));
      const fits = await ev(() => {
        const r = [...document.querySelectorAll('nav button')].map(b => b.getBoundingClientRect());
        return r.every((q, i) => q.left >= 0 && q.right <= innerWidth && (!i || q.left >= r[i - 1].right - 1));
      });
      say('and it fits', fits);
      await tap('[data-open=graphics]');
      await wait(400);
      const g = await text('#graphics');
      say('graphics on its own', /Automatic/.test(g) && /Cinematic/.test(g) && /Show FPS/.test(g) && !/Music/.test(g));
      await shot('graphics');
      await tap('#graphics .close');
      await tap('[data-open=settings]');
      await wait(400);
      let s = await text('#settings');
      say(
        'settings hold sensitivity, sound and use without internet',
        /Sensitivity/.test(s) && /Zoom/.test(s) && /Rotation/.test(s) && /Music/.test(s) && !/Cinematic/.test(s),
      );
      say(
        'and say what a step does in distance',
        /takes you [\d,.]+( million)? km closer/.test(s) && /pixels turns Earth by about \d+°/.test(s),
        s.match(/takes you [^|]*/)?.[0],
      );
      await shot('settings');
      const slide = (i, v) =>
        ev(
          ([i, v]) => {
            const dial = document.querySelectorAll('#settings .strength .dial')[i];
            dial.value = v;
            dial.dispatchEvent(new Event('input', { bubbles: true }));
          },
          [i, v],
        );
      await slide(0, 50);
      await slide(1, 40);
      s = await text('#settings');
      say('the sliders say so', /50%/.test(s) && /40%/.test(s));
      say('and are remembered', (await ev(() => localStorage.getItem('solar-feel'))) === '{"zoom":0.5,"turn":0.4}');
      await tap('#settings .close');
      if (!phone) {
        const range = () => ev(() => solar.view.range);
        const a = await range();
        await page.mouse.move(640, 340);
        await page.mouse.wheel(0, -100);
        await wait(900);
        const closer = a / (await range());
        say('half the zoom', Math.abs(Math.log2(closer) - 0.125) < 0.01, `${closer.toFixed(3)} times closer for a click, 1.189 at 100%`);
        const lon = () => ev(() => (Math.atan2(solar.stage.cam.C[1], solar.stage.cam.C[0]) * 180) / Math.PI);
        const turn = async () => {
          await visit('earth', {}, 300);
          await page.mouse.move(640, 340);
          await page.mouse.down();
          await page.mouse.move(644, 340);
          await wait(50);
          const from = await lon();
          for (let i = 1; i <= 10; i++) {
            await page.mouse.move(644 + 10 * i, 340);
            await wait(12);
          }
          await wait(400);
          const to = await lon();
          await page.mouse.up();
          return Math.abs(to - from);
        };
        const less = await turn();
        await tap('[data-open=settings]');
        await wait(200);
        await page.click('#settings [aria-label="Reset zoom sensitivity"]');
        await page.click('#settings [aria-label="Reset rotation sensitivity"]');
        await tap('#settings .close');
        const full = await turn();
        say('two fifths of the turning, and both can be reset', Math.abs(less / full - 0.4) < 0.05, `${less.toFixed(1)}° and ${full.toFixed(1)}° for 100 px`);
      }
      const sign = () => page.isVisible('#cut');
      say('no sign while online', !(await sign()));
      await context.setOffline(true);
      await wait(500);
      say('without internet a sign says so', await sign(), await text('#cut'));
      const clear = await ev(() => {
        const a = document.querySelector('#cut').getBoundingClientRect();
        const apart = r => r.right <= a.left || r.left >= a.right || r.bottom <= a.top || r.top >= a.bottom;
        return (
          a.left >= 0 && a.right <= innerWidth && [...document.querySelectorAll('#head button')].filter(b => b.offsetWidth).every(b => apart(b.getBoundingClientRect()))
        );
      });
      say('it covers no button', clear, `${W} px wide`);
      await shot('offline-sign');
      await tap('#cut button');
      await wait(200);
      say('it can be put away', !(await sign()));
      await context.setOffline(false);
      await wait(300);
      await context.setOffline(true);
      await wait(300);
      say('and is back at the next cut', await sign());
      await context.setOffline(false);
      await wait(300);
      say('gone by itself once online', !(await sign()));
    },
  },
  buttons: {
    what: 'Swap and "Put back": where they stand, where they don’t, and that they work',
    sizes: BOTH,
    how,
    async run(t) {
      const { page, ev, wait, say, visit, shot, W } = t;
      const { top, press, card, shut } = buttons(t);
      const none = l => !l.some(x => /Swap|Put /.test(x));
      await ev(() => (solar.clock.playing = false));
      let p = await top();
      say('the whole system, nothing swapped: no buttons at the top', !p.length, p.join());
      const [n, name] = free(W);
      await page.mouse.click(...(await ev(n => [solar.stage.bodies[n].x, solar.stage.bodies[n].y], n)));
      await wait(900);
      let c = await card();
      say(
        `one press on ${name}: Swap stands on its card`,
        c?.name === name && c.buttons.includes('Swap') && !c.buttons.some(x => /^Put/.test(x)) && c.fits,
        JSON.stringify(c),
      );
      await press('Swap');
      await choose(t, 'From here', 'Earth');
      c = await card();
      p = await top();
      say(
        'swapped: the card can put it back, and so can the top',
        c?.name === 'Earth' && c.buttons.includes(`Put ${name} back`) && c.buttons.includes('Swap') && c.fits && p.join() === 'Put everything back',
        JSON.stringify([c, p]),
      );
      await shot('swapped');
      await press(`Put ${name} back`);
      await wait(2600);
      c = await card();
      p = await top();
      const plain = await ev(() => !Object.keys(solar.stage.guests).length && solar.view.focus === 'sun');
      say(`Put ${name} back does it, and the view stays`, c?.name === name && !c.buttons.some(x => /^Put/.test(x)) && !p.length && plain, JSON.stringify([c?.name, p]));
      for (const w of ['saturn', 'moon', 'earth', 'sun']) {
        await shut();
        await visit(w, {}, 1100);
        p = await top();
        await press('Facts');
        await wait(500);
        c = await card();
        say(`at ${w}: Swap only on the card`, none(p) && p.includes('Facts') && c?.buttons.includes('Swap'), p.join(', '));
      }
      await shut();
      await visit('saturn', {}, 900);
      await press('Facts');
      await wait(300);
      await press('Swap');
      await choose(t, 'From here', 'Jupiter');
      p = await top();
      c = await card();
      say(
        'Saturn swapped: "Put Saturn back" on the card, nothing at the top',
        none(p) && c?.name === 'Jupiter' && c.buttons.includes('Put Saturn back'),
        JSON.stringify([p, c?.buttons]),
      );
      await shut();
      await page.click('#leave');
      await wait(400);
      say('let go: no buttons', !(await top()).length);
      await ev(() => document.querySelector('#worlds [data-world=system]').click());
      await wait(2800);
      p = await top();
      say('the whole system: "Put everything back"', p.join() === 'Put everything back', p.join());
      await press('Put everything back');
      await wait(2600);
      say('and it works', !(await top()).length && (await ev(() => !Object.keys(solar.stage.guests).length)));
      await ev(() => solar.fromEarth('jupiter'));
      await wait(3500);
      p = await top();
      await press('Facts');
      await wait(500);
      c = await card();
      say('from Earth: Swap only on the card', none(p) && c?.buttons.includes('Swap'), p.join(', '));
      await shut();
      await visit('voyager2', {}, 2500);
      p = await top();
      await press('Facts');
      await wait(500);
      c = await card();
      say('a spacecraft has no Swap', none(p) && !(c?.buttons ?? []).includes('Swap'), JSON.stringify([p, c?.buttons]));
    },
  },
  events: {
    what: 'The list of events: kinds, lengths of time, own dates, arrows, a century at once, and choosing one',
    sizes: BOTH,
    how,
    async run({ page, ev, wait, say, visit, shot }) {
      await ev(() => (solar.clock.playing = false));
      await visit('saturn', {}, 1200);
      await page.click('[data-open=events]');
      await wait(900);
      const now = () =>
        ev(() => {
          const d = document.querySelector('#events');
          const [a, b] = [...d.querySelectorAll('.dates input')].map(x => x.value);
          const r = d.getBoundingClientRect();
          const inside = [...d.querySelectorAll('button, select, input')]
            .filter(e => e.offsetWidth && !e.closest('#list') && !e.closest('.kinds'))
            .every(e => e.getBoundingClientRect().left >= r.left && e.getBoundingClientRect().right <= r.right + 0.5);
          return {
            what: d.querySelector('.drop span').textContent,
            a,
            b,
            long: d.querySelector('select').selectedOptions[0].textContent,
            said: d.querySelector('.found').textContent,
            n: d.querySelectorAll('#list button').length,
            first: d.querySelector('#list b')?.textContent,
            fits: inside && d.scrollWidth <= d.clientWidth,
          };
        });
      const step = async (way, ms = 400) => {
        await ev(i => document.querySelectorAll('.step')[i].click(), way === 'back' ? 0 : 1);
        await wait(ms);
      };
      const kind = async name => {
        await ev(
          name =>
            [...document.querySelectorAll('.kinds label')]
              .find(l => l.querySelector('span').textContent === name)
              .querySelector('input')
              .click(),
          name,
        );
        await wait(400);
      };
      const date = async (i, day, ms) => {
        await ev(
          ([i, day]) => {
            const input = document.querySelectorAll('.dates input')[i];
            input.value = day;
            input.dispatchEvent(new Event('change'));
          },
          [i, day],
        );
        await wait(ms);
      };
      let s = await now();
      say('opens with a year of everything, and nothing sticks out', s.what === 'Everything' && s.n > 5 && s.fits && s.long === '1 year', `${s.said}, ${s.a} to ${s.b}`);
      await shot('events');
      await page.click('.drop');
      await wait(300);
      const all = await ev(() => {
        const k = document.querySelector('.kinds');
        const r = k.getBoundingClientRect();
        return { n: k.querySelectorAll('label').length, seen: r.width > 200 && r.bottom <= innerHeight && k.scrollWidth <= k.clientWidth };
      });
      say('the drop-down has every kind, inside the screen', all.n === 17 && all.seen, `${all.n}`);
      await shot('events-kinds');
      await kind('Solar eclipses');
      s = await now();
      say('one kind', s.what === 'Solar eclipses' && s.n >= 1 && s.n <= 5 && /solar eclipse/.test(s.first), s.said);
      await kind('Lunar eclipses');
      s = await now();
      say('two kinds together', s.what === 'Solar eclipses, Lunar eclipses' && s.n > 3, s.said);
      await kind('Full and new Moons');
      s = await now();
      say('and all Moons', s.n > 24, s.said);
      await kind('Everything');
      await page.click('.drop');
      await wait(200);
      say('back to everything, and the drop-down closes', (await now()).what === 'Everything' && (await ev(() => document.querySelector('.kinds').hidden)));
      const a0 = await now();
      await step('on');
      const a1 = await now();
      await step('back');
      await step('back');
      const a2 = await now();
      say('the arrows move it on and back by its own length', a1.a === a0.b && a2.b === a0.a, `${a2.a} < ${a0.a} > ${a1.a}`);
      await page.selectOption('#events select', '600');
      await wait(700);
      s = await now();
      say('50 years', s.n >= 200, `${s.a} to ${s.b}, ${s.said}`);
      await page.selectOption('#events select', '1200');
      await wait(900);
      s = await now();
      say('a century: the first 400, and it says so', s.n === 400 && /first 400 of/.test(s.said), s.said);
      await page.click('.drop');
      await kind('Seasons');
      await wait(1500);
      s = await now();
      say('all the seasons of a century', s.n === 400 && /40[0-4]/.test(s.said), s.said);
      await kind('Everything');
      await page.click('.drop');
      for (let i = 0; i < 9; i++) await step('back', 120);
      await wait(500);
      s = await now();
      say('it stops at 1550', s.a === '1550-01-01' && (await ev(() => document.querySelectorAll('.step')[0].disabled)), s.a);
      await page.selectOption('#events select', '12');
      await wait(300);
      await date(0, '1720-01-01', 1800);
      await page.click('.drop');
      await kind('Full and new Moons');
      s = await now();
      say('the full and new Moons of 1720', s.n === 25 || s.n === 24, s.said);
      await kind('Seasons');
      await kind('Full and new Moons');
      s = await now();
      say('its four seasons', s.n === 4, s.said);
      await kind('Everything');
      await page.click('.drop');
      for (let i = 0; i < 6; i++) await step('on', 0);
      await wait(900);
      s = await now();
      say('after quick presses the last one counts', s.a === '1726-01-01' && !/Looking/.test(s.said), `${s.a}, ${s.said}`);
      await date(0, '1969-07-01', 300);
      await date(1, '1969-07-31', 500);
      s = await now();
      say('own dates: July 1969', s.a === '1969-07-01' && s.b === '1969-07-31' && s.long === 'Own dates', `${s.said}, first ${s.first}`);
      await shot('events-own');
      await step('on');
      s = await now();
      say('the arrows move own dates as well', s.a === '1969-07-31' && s.b === '1969-08-30', `${s.a} to ${s.b}`);
      await step('back');
      await ev(() => [...document.querySelectorAll('#list button')].find(b => /Apollo 11/.test(b.textContent))?.click());
      await wait(2500);
      const day = await page.textContent('#day');
      say('choosing one goes there', !(await ev(() => document.querySelector('#events').open)) && /July 1969/.test(day), day);
    },
  },
  popups: {
    what: 'Every popup over a bright world: see-through, inside the screen, nothing cut off. And the popup with the link',
    sizes: ['1280x800', '390x844', '360x740'],
    how: { ...how, graphics: 'medium' }, // on Low the popups are more solid, as nothing behind them is blurred
    async run({ page, context, ev, wait, say, visit, shot }) {
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);
      await ev(() => (solar.clock.playing = false));
      await visit('saturn', {}, 1200);
      const bar = await ev(() => {
        const s = document.querySelector('#share').getBoundingClientRect();
        const d = document.querySelector('#dock').getBoundingClientRect();
        const f = document.querySelector('#finer').getBoundingClientRect();
        return {
          below: s.top >= d.top && s.bottom <= innerHeight,
          right: Math.round(innerWidth - s.right),
          clear: s.left >= f.right - 9,
          wide: document.documentElement.scrollWidth <= innerWidth,
        };
      });
      say('the share button is at the right end of the bar', bar.below && bar.right >= 0 && bar.right <= 24 && bar.clear && bar.wide, JSON.stringify(bar));
      await shot('bar');
      const link = () =>
        ev(() => {
          const d = document.querySelector('#link');
          const r = d.getBoundingClientRect();
          return {
            open: d.open,
            url: d.querySelector('input').value,
            word: d.querySelector('.copy').innerText.trim(),
            done: !!d.querySelector('.copy.done'),
            inside: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.top >= 0,
          };
        });
      await page.click('#share');
      await wait(500);
      let l = await link();
      say('the popup shows the link', l.open && /^http.*#saturn-t20/.test(l.url) && l.word === 'Copy' && !l.done && l.inside, l.url.split('/').pop());
      await shot('share');
      await page.click('#link .copy');
      await wait(600);
      l = await link();
      say('Copy puts it on the clipboard and shows a tick', (await ev(() => navigator.clipboard.readText())) === l.url && l.done && l.word === 'Copied', l.word);
      await page.keyboard.press('Escape');
      await wait(300);
      say('Esc closes it', !(await link()).open);
      await page.click('#share');
      await wait(300);
      l = await link();
      say('opened again, it starts fresh', !l.done && l.word === 'Copy');
      await ev(() => (navigator.clipboard.writeText = () => Promise.reject(new Error('no'))));
      await page.click('#link .copy');
      await wait(300);
      say(
        'without permission no tick, and the link is selected instead',
        !(await link()).done && (await ev(() => /selected/.test(document.querySelector('#link .fine').textContent) && (document.activeElement.selectionEnd ?? 0) > 20)),
      );
      await page.keyboard.press('Escape');
      await wait(300);
      const doors = {
        card: () => [...document.querySelectorAll('#acts button')].find(b => b.textContent === 'Facts').click(),
        layers: () => document.querySelector('#layered').click(),
        events: () => document.querySelector('[data-open=events]').click(),
        graphics: () => document.querySelector('[data-open=graphics]').click(),
        settings: () => document.querySelector('[data-open=settings]').click(),
        about: () => document.querySelector('[data-open=about]').click(),
        dates: () => document.querySelector('#clock').click(),
        swap: () => {
          [...document.querySelectorAll('#acts button')].find(b => b.textContent === 'Facts').click();
          [...document.querySelectorAll('#card button')].find(b => b.textContent === 'Swap').click();
        },
        fleet: () => document.querySelector('[data-world=fleet]').click(),
        wild: () => document.querySelector('[data-world=wild]').click(),
      };
      for (const [name, open] of Object.entries(doors)) {
        await ev(open);
        await wait(900);
        const q = await ev(name => {
          const e = document.querySelector(`#${name}`);
          const r = e.getBoundingClientRect();
          return {
            solid: +(
              getComputedStyle(e)
                .backgroundColor.match(/[\d.]+\)$/)?.[0]
                .slice(0, -1) ?? 1
            ),
            wide: r.width,
            inside: r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight + 1,
            whole: e.scrollWidth <= e.clientWidth + 1,
          };
        }, name);
        say(
          `${name}: see-through, inside the screen, nothing cut off`,
          q.solid < 0.9 && q.wide > 100 && q.inside && q.whole,
          `${Math.round(q.solid * 100)}% solid, ${Math.round(q.wide)} px wide`,
        );
        await shot(name);
        await ev(() => {
          document.querySelector('dialog[open]')?.close();
          for (const s of ['#card', '#layers']) {
            const e = document.querySelector(s);
            if (!e.hidden && !e.classList.contains('out')) e.querySelector('.close')?.click();
          }
        });
        await wait(400);
      }
    },
  },
  fps: {
    what: 'The number of pictures a second: a switch, a number in the corner, remembered after a reload',
    sizes: BOTH,
    how,
    async run({ page, ev, wait, say, phone, shot }) {
      const seen = () =>
        ev(() => {
          const q = document.getElementById('fps').getBoundingClientRect();
          return {
            on: !document.getElementById('fps').hidden,
            text: document.getElementById('fps').textContent,
            left: q.left,
            top: q.top,
            bottom: q.bottom,
            title: document.getElementById('name').getBoundingClientRect().top,
            menu: document.querySelector('nav button').getBoundingClientRect().top,
            kept: JSON.parse(localStorage.getItem('solar-graphics')),
          };
        });
      const box = page.getByRole('switch', { name: /Show FPS/ });
      say('hidden at first', !(await seen()).on);
      await page.click('[data-open="graphics"]');
      await wait(400);
      say('the switch is there, and off', (await box.count()) === 1 && !(await box.isChecked()));
      await box.check();
      await wait(1200);
      let q = await seen();
      say('switching it on shows a number', q.on && /^\d+ FPS$/.test(q.text), q.text);
      say('it is remembered on this device', q.kept.fps === true && q.kept.choice === 'low');
      await page.keyboard.press('Escape');
      await wait(600);
      q = await seen();
      await shot('fps');
      say(
        'in the top left corner, clear of the title and the buttons',
        q.left < 40 && q.top < 20 && q.bottom <= (phone ? q.menu + 12 : q.title + 1),
        `${Math.round(q.left)}, ${Math.round(q.top)}`,
      );
      await page.reload();
      await page.waitForFunction(() => window.solar, null, { timeout: 45000 });
      await wait(1500);
      say('still on after a reload', (await seen()).on);
      await page.click('[data-open="graphics"]');
      await wait(400);
      await box.uncheck();
      await wait(200);
      q = await seen();
      say('and off again', !q.on && !q.kept.fps);
    },
  },
  letgo: {
    what: 'Letting go of a world with × or Esc: the camera stays, the panels go, a tap selects it again',
    sizes: BOTH,
    how,
    async run({ page, ev, wait, say, visit, touch, lift, phone, W, H }) {
      const look = () =>
        ev(() => {
          const V = solar.view;
          return {
            name: document.querySelector('#name').textContent,
            where: document.querySelector('#where').textContent,
            x: !document.querySelector('#leave').hidden,
            acts: document.querySelector('#acts').children.length,
            card: !document.querySelector('#card').hidden,
            focus: V.focus,
            range: V.range,
            C: solar.stage.cam.C.map(v => v / V.range),
            now: document.querySelector('#worlds [aria-current=true]')?.dataset.world ?? null,
            sky: !!V.sky,
          };
        });
      let q = await look();
      say(
        'opens with real distances and sizes',
        q.where === 'Real distances and sizes' && q.name === 'Solar system' && (await ev(() => !solar.options.squeezed && !solar.options.enlarged)),
        q.where,
      );
      await visit('saturn', {}, 1500);
      const a = await look();
      say('Saturn is selected', a.name === 'Saturn' && a.x && a.acts > 1 && a.now === 'saturn');
      await page.click('#leave');
      await wait(1200);
      q = await look();
      const stayed = q.focus === 'saturn' && Math.abs(q.range / a.range - 1) < 1e-3 && Math.hypot(...q.C.map((v, i) => v - a.C[i])) < 0.01;
      say('× lets go and the camera stays', stayed && q.name === 'Solar system' && q.where === 'Near Saturn' && !q.x && !q.acts && !q.card && q.now === null, q.where);
      if (phone) {
        await touch('touchStart', [[W / 2, H * 0.3]]);
        for (let i = 1; i <= 6; i++) await touch('touchMove', [[W / 2 + 10 * i, H * 0.3]]);
        await lift();
      } else {
        await page.mouse.move(W / 2, H * 0.3);
        await page.mouse.down();
        await page.mouse.move(W / 2 + 60, H * 0.3, { steps: 6 });
        await page.mouse.up();
      }
      await wait(900);
      q = await look();
      say('turning still works', q.name === 'Solar system' && q.focus === 'saturn');
      const at = await ev(() => {
        const b = solar.stage.bodies.saturn;
        return [b.x + b.px * 0.3, b.y + b.px * 0.3];
      });
      await (phone ? page.touchscreen.tap(...at) : page.mouse.click(...at));
      await wait(900);
      q = await look();
      say('a tap on Saturn selects it again', q.name === 'Saturn' && q.x && q.card && q.now === 'saturn');
      await page.keyboard.press('Escape');
      await wait(300);
      q = await look();
      say('Esc closes the facts', !q.card && q.name === 'Saturn');
      await page.keyboard.press('Escape');
      await wait(400);
      q = await look();
      say('Esc again lets go', q.name === 'Solar system' && q.focus === 'saturn');
      await page.keyboard.press('Escape');
      await wait(400);
      q = await look();
      say('and once more does nothing', q.focus === 'saturn' && q.where === 'Near Saturn');
      const arrive = async () => {
        await wait(300);
        await ev(() => solar.view.flight && (solar.view.flight.t = 1e9));
        await wait(1200);
      };
      await page.click('#worlds [data-world=system]');
      await arrive();
      q = await look();
      say('"All" shows the whole system', q.focus === 'sun' && q.now === 'system' && q.where === 'Real distances and sizes');
      await visit('mars', {}, 1200);
      await page.click('#leave');
      await wait(300);
      for (let i = 0; i < 3; i++) {
        await ev(() => {
          for (let k = 0; k < 60; k++) solar.view.zoomBy(1.35, null, true);
        });
        await wait(1500);
      }
      q = await look();
      say('zooming far out leads to the whole system', q.focus === 'sun' && q.now === 'system', `${q.focus}, ${q.now}`);
      await visit('jupiter', {}, 1200);
      await page.click('#acts >> text=See from Earth');
      await wait(1800);
      q = await look();
      say('looking at Jupiter from Earth', q.sky && q.x);
      await page.click('#leave');
      await arrive();
      q = await look();
      say('× leaves Earth for Jupiter', !q.sky && q.focus === 'jupiter' && q.name === 'Jupiter', q.name);
    },
  },
});
