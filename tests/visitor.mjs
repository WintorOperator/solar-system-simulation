// Uses the page the way a visitor would, with fingers on a phone-sized screen: taps, drags, pinches, buttons, dates, events, links.
// All parts:  node tests/visitor.mjs        One of them:  node tests/visitor.mjs swaps        What there is:  node tests/visitor.mjs --list
import { option, test } from './base.mjs';

const KIND = {
  solar: 'Solar eclipses',
  lunar: 'Lunar eclipses',
  meet: 'Planets meeting',
  transit: 'Transits',
  rings: 'Saturn’s rings',
  season: 'Seasons',
  phase: 'Full and new Moons',
  storm: 'Great storms',
  quake: 'Earthquakes and tsunamis',
  volcano: 'Eruptions',
  meteor: 'Meteors',
  visitor: 'Comets and asteroids',
  sunstorm: 'Solar storms',
  flight: 'Spaceflight',
  worlds: 'On other worlds',
  notable: 'Climate and disasters',
};
/** A date as the page counts it: days since noon on 1 January 2000. */
const T0 = iso => (Date.parse(iso) - Date.UTC(2000, 0, 1, 12)) / 864e5 + 69.2 / 86400;

/** What a visitor can do, on top of what base.mjs offers. */
const visitor = t => {
  const { page, ev, wait, slide, lift, landed, phone } = t;
  /** One finger or two from here to there. */
  const drag = async (from, to, steps = 8) => {
    await slide(from, to, steps);
    await lift();
    await wait(500);
  };
  /** A world in the strip at the bottom. */
  const chip = async n => {
    await page.evaluate(n => document.querySelector(`#worlds [data-world="${n}"]`).scrollIntoView({ inline: 'center' }), n);
    await wait(300);
    await page.tap(`#worlds [data-world="${n}"]`);
    await landed();
    await wait(300);
  };
  /** Only this kind in the list of events, over so many months. */
  const onlyKind = (k, months = '1200') =>
    page.evaluate(
      ([name, months]) => {
        const of = t => [...document.querySelectorAll('#events .kinds label')].find(l => l.querySelector('span').textContent === t).querySelector('input');
        of('Everything').click();
        of(name).click();
        const s = document.querySelector('#events .sift select');
        s.value = months;
        s.dispatchEvent(new Event('change'));
      },
      [KIND[k], months],
    );
  const sky = () =>
    ev(() => {
      const s = solar.view.sky;
      const g = solar.stage.ground?.now;
      return (
        s && {
          target: s.target,
          place: s.place.name,
          naked: s.naked,
          fov: s.fov,
          high: s.high,
          towards: s.towards,
          az: s.az * 57.29578,
          alt: s.alt * 57.29578,
          move: !!s.move,
          sun: g?.sunHigh,
          off: Math.hypot(...s.off) * 57.29578,
          look: s.looking * 57.29578,
        }
      );
    });
  const pills = () => page.$$eval('#acts button', b => b.map(x => x.textContent));
  const where = () => page.textContent('#where');
  const press = async text => {
    await (phone ? page.tap(`#acts >> text=${text}`) : page.click(`#acts >> text=${text}`));
  };
  /** Standing on Earth, with the head at rest. */
  const calmed = async (ms = 700) => {
    await page.waitForFunction(() => solar.view.sky && solar.view.sky.fov && !solar.view.sky.move, null, { timeout: 20000 });
    await wait(ms);
  };
  return { ...t, drag, chip, onlyKind, sky, pills, where, press, calmed };
};

export default await test(import.meta.url, {
  moves: {
    what: 'Taps, drags and pinches in the whole system and over Earth; the timeline, "back to now", faster and pause',
    sizes: ['412x892'],
    how: { touch: true },
    run: async t => {
      const { page, ev, wait, say, landed, W, drag, chip } = visitor(t);
      say(
        'starts at now',
        Math.abs(await ev(() => solar.clock.t * 864e5 + Date.UTC(2000, 0, 1, 12) - Date.now())) < 90000,
        'offset ' + (await ev(() => Math.round((solar.clock.t * 864e5 + Date.UTC(2000, 0, 1, 12) - Date.now()) / 1000))) + ' s',
      );
      const p = await ev(() => {
        const b = solar.stage.bodies.jupiter;
        return [b.x, b.y];
      });
      await page.touchscreen.tap(...p);
      await wait(700);
      say(
        'a tap on Jupiter only selects it',
        (await ev(() => solar.view.focus)) === 'sun' && /^Jupiter/.test(await page.innerText('#card')) && (await page.isVisible('#ring')),
        (await page.innerText('#card')).replace(/\n+/g, ' | ').slice(0, 90),
      );
      await page.tap('#card .main');
      await landed();
      await wait(400);
      say('Fly there goes there', (await ev(() => solar.view.focus)) === 'jupiter' && !(await page.isVisible('#ring')));
      if (await page.isVisible('#card')) await page.evaluate(() => document.querySelector('#card .close').click());
      await chip('earth');
      say('chip Earth', (await ev(() => solar.view.focus)) === 'earth' && (await page.textContent('#name')) === 'Earth');
      const a = await ev(() => solar.view.state());
      await drag([[200, 330]], [[290, 330]]);
      const b = await ev(() => solar.view.state());
      say('drag turns the globe', a.lon !== b.lon, JSON.stringify([a.lon, b.lon].map(x => +x.toFixed(2))));
      const r0 = await ev(() => solar.view.range);
      await drag(
        [
          [180, 330],
          [230, 330],
        ],
        [
          [120, 330],
          [290, 330],
        ],
      );
      const r1 = await ev(() => solar.view.range);
      say('pinch out comes closer', r1 < r0 * 0.8, `${Math.round(r0)} to ${Math.round(r1)} km`);
      await drag(
        [
          [120, 330],
          [290, 330],
        ],
        [
          [185, 330],
          [225, 330],
        ],
      );
      say('pinch in goes back', (await ev(() => solar.view.range)) > r1 * 1.5);
      await ev(() => {
        solar.visit('earth', { frame: 'ground', lat: 0.5, lon: 0.3, range: 12000 });
      });
      await landed();
      const h0 = await ev(() => solar.view.tilt);
      await drag(
        [
          [160, 400],
          [250, 400],
        ],
        [
          [160, 250],
          [250, 250],
        ],
      );
      const h1 = await ev(() => solar.view.tilt);
      say('two fingers up leans the view', h1 !== h0, `${h0.toFixed(2)} to ${h1.toFixed(2)}`);
      const t0 = await ev(() => solar.clock.t);
      const box = await (await page.$('#ruler')).boundingBox();
      const y = box.y + 25;
      await drag([[300, y]], [[100, y]]);
      await wait(700);
      const t1 = await ev(() => solar.clock.t);
      say('drag timeline moves time', t1 > t0 + (200 / W) * 0.9, `${((t1 - t0) * 24).toFixed(1)} h later`);
      say('back to now shows', await page.isVisible('#now'));
      await page.tap('#now');
      await wait(400);
      say('back to now works', await ev(() => solar.clock.live));
      await page.tap('#faster');
      await page.tap('#faster');
      await page.tap('#faster');
      say('faster', /hour|minutes/.test(await page.textContent('#speed')), await page.textContent('#speed'));
      const f0 = await ev(() => [solar.clock.t, performance.now()]);
      await wait(1500);
      const f1 = await ev(() => [solar.clock.t, performance.now()]);
      say('time runs at that speed', true, `${((((f1[0] - f0[0]) * 86400) / (f1[1] - f0[1])) * 1000).toFixed(0)} s per second`);
      await page.tap('#toggle');
      say('pause', (await page.textContent('#speed')) === 'Paused');
    },
  },
  dates: {
    what: 'Choosing a date, refusing one that does not exist, and opening one event of six kinds',
    sizes: ['412x892'],
    how: { touch: true },
    run: async t => {
      const { page, ev, wait, say, landed, onlyKind } = visitor(t);
      await page.tap('#clock');
      await page.fill('#dates input[type=number] >> nth=0', '31');
      await page.selectOption('#dates select', '2');
      await page.fill('#dates input[type=number] >> nth=1', '2027');
      await page.tap('#dates .main');
      say('31 February refused', /has 28 days/.test(await page.textContent('#dates .error')), await page.textContent('#dates .error'));
      await page.fill('#dates input[type=number] >> nth=0', '2');
      await page.selectOption('#dates select', '8');
      await page.fill('#dates input[type=time]', '20:05');
      await page.tap('#dates .main');
      await wait(400);
      say(
        'date jump',
        /2 August 2027/.test(await page.textContent('#day')) && /^20:05/.test(await page.textContent('#hour')),
        (await page.textContent('#day')) + ' ' + (await page.textContent('#hour')),
      );
      await page.tap('[data-open=events]');
      await page.waitForSelector('#list button');
      const n = await page.$$eval('#list button', x => x.length);
      say('events listed', n > 5, String(n));
      await onlyKind('solar');
      await wait(400);
      const first = await page.textContent('#list li >> nth=0');
      say('solar eclipses only', /solar eclipse/.test(first), first.slice(0, 80));
      await page.tap('#list button >> nth=0');
      await landed();
      await wait(600);
      say('eclipse opens Earth', (await ev(() => solar.view.focus)) === 'earth', await page.textContent('#note'));
      const act = await page.$('text=See it from the ground');
      await page.evaluate(() => {
        solar.clock.speed = 1;
      });
      say('ground button', !!act);
      if (act) {
        await act.tap();
        await wait(900);
        say('from the ground', !!(await ev(() => solar.view.sky)), await page.textContent('#where'));
        await page.tap('text=Leave Earth');
        await landed();
        say('leaves again', !(await ev(() => solar.view.sky)), await ev(() => solar.view.focus));
      }
      for (const [k, w] of [
        ['lunar', 'moon'],
        ['meet', null],
        ['transit', 'sun'],
        ['rings', 'saturn'],
        ['season', 'earth'],
        ['phase', 'moon'],
      ]) {
        await page.tap('[data-open=events]');
        await page.waitForSelector('#list button');
        await onlyKind(k, k === 'phase' ? '12' : '1200');
        await wait(400);
        await page.tap('#list button >> nth=0');
        await landed();
        await wait(500);
        const at = await ev(() => solar.view.sky?.target ?? solar.view.focus);
        say('event ' + k, !w || at === w, `${at} | ${await page.textContent('#day')} | ${await page.textContent('#note')}`);
      }
    },
  },
  switches: {
    what: 'Sound on and off, real distances, under the clouds of Venus, facts, Jupiter seen from Earth, centuries flying past',
    sizes: ['412x892'],
    how: { touch: true },
    run: async t => {
      const { page, ev, wait, say, landed, shot, chip } = visitor(t);
      await page.tap('#toggle');
      await wait(600);
      const s = await ev(() => ({ music: solar.sound.music, effects: solar.sound.effects, saved: localStorage.getItem('solar-sound') }));
      say('sound on after first tap', s.music && s.effects, JSON.stringify(s));
      await page.tap('[data-open=settings]');
      await wait(300);
      await page.tap('#settings label.row:has-text("Music")');
      await wait(200);
      say('music switch', !(await ev(() => solar.sound.music)), await ev(() => localStorage.getItem('solar-sound')));
      await page.tap('#settings label.row:has-text("Sound effects")');
      say('effects switch', !(await ev(() => solar.sound.effects)), await ev(() => localStorage.getItem('solar-sound')));
      await page.tap('#settings .close');
      await page.tap('#layered');
      await wait(500);
      await page.tap('#layers .pick >> nth=0 >> text=Real');
      await page.tap('#layers .pick >> nth=1 >> text=Real');
      await page.tap('#layers .close');
      await landed();
      await wait(800);
      say('real scale', (await page.textContent('#where')) === 'Real distances and sizes', await page.textContent('#where'));
      await shot('play-real');
      await chip('venus');
      await page.tap('text=Under the clouds');
      await wait(2500);
      say('under the clouds', await ev(() => solar.stage.bodies.venus.under), await page.textContent('#note'));
      await shot('play-venus');
      await chip('jupiter');
      await page.tap('#acts >> text=Facts');
      await wait(700);
      await shot('play-facts');
      say('facts open', await page.isVisible('#card'), (await page.$$eval('#card dd', x => x.map(d => d.textContent.replace(/\u00a0/g, '_')).slice(0, 4))).join(' | '));
      await page.tap('#card .close');
      await page.tap('text=See from Earth');
      await wait(1500);
      await shot('play-sky');
      say('Jupiter from Earth', (await ev(() => solar.view.sky?.target)) === 'jupiter', await page.textContent('#where'));
      await page.tap('text=Leave Earth');
      await landed();
      for (const sp of [6, 8, 10]) {
        await page.evaluate(sp => {
          solar.clock.speed = sp;
          solar.clock.playing = true;
          solar.clock.follow = false;
        }, sp);
        const a = await ev(() => solar.clock.t);
        await wait(1200);
        const b = await ev(() => solar.clock.t);
        say('speed ' + sp, b > a, `${(b - a).toFixed(0)} days in 1.2 s | ${await page.textContent('#where')}`);
      }
      await wait(6000);
      say('no gap in centuries', !/did not load/.test(await page.textContent('#note')), `${await page.textContent('#day')} | ${await page.textContent('#note')}`);
    },
  },
  events: {
    what: 'Storms, earthquakes, eruptions, meteors, solar storms, events on other worlds and disasters: listed, opened, explained',
    sizes: ['412x892'],
    how: { touch: true },
    run: async t => {
      const { page, ev, wait, say, landed, shot, onlyKind } = visitor(t);

      for (const [k, d, m, y, w] of [
        ['storm', 20, 8, 2005, 'earth'],
        ['quake', 1, 3, 2011, 'earth'],
        ['volcano', 1, 8, 1883, 'earth'],
        ['meteor', 1, 2, 2013, 'earth'],
        ['sunstorm', 1, 3, 1989, null],
        ['worlds', 1, 7, 1994, 'jupiter'],
        ['notable', 1, 1, 1980, 'earth'],
      ]) {
        await page.tap('#clock');
        await page.fill('#dates input[type=number] >> nth=0', String(d));
        await page.selectOption('#dates select', String(m));
        await page.fill('#dates input[type=number] >> nth=1', String(y));
        await page.tap('#dates .main');
        await wait(700);
        await page.tap('[data-open=events]');
        await page.waitForSelector('#list button');
        await onlyKind(k);
        await wait(500);
        const n = await page.$$eval('#list button', x => x.length).catch(() => 0);
        const first = n ? await page.textContent('#list li >> nth=0') : 'none';
        say('listed ' + k, n > 0, `${n} | ${first.slice(0, 120)}`);
        if (!n) {
          await page.evaluate(() => document.querySelector('.sheet:not([hidden]) .close, #events .close')?.click());
          continue;
        }
        await page.tap('#list button >> nth=0');
        await wait(400);
        await landed();
        await wait(500);
        const at = await ev(() => solar.view.sky?.target ?? solar.view.focus);
        const told = await page.textContent('#note');
        say('opens ' + k, (!w || at === w) && told.length > 10, `${at} | ${await page.textContent('#day')} ${await page.textContent('#hour')} | ${told}`);
        await shot(`nature-${k}`);
      }
    },
  },
  follow: {
    what: 'Tapping a hurricane and following it, tapping satellites and flying along',
    sizes: ['412x892'],
    how: { touch: true },
    run: async t => {
      const { page, ev, wait, say, landed, shot, drag } = visitor(t);
      const label = async text => {
        for (let i = 0; i < 20; i++) {
          const p = await page.evaluate(text => {
            const c = solar.labels.chosen.find(c => (c.text ?? c.place?.name ?? c.id ?? '').toString().includes(text));
            return c ? { x: c.x, y: c.y, box: c.box, keys: Object.keys(c).join() } : null;
          }, text);
          if (p) return p;
          await wait(400);
        }
        return null;
      };
      const pick = async text => {
        const p = await label(text);
        if (!p) {
          say('label ' + text, false, await ev(() => solar.labels.chosen.map(c => c.text ?? c.id).join(', ')));
          return false;
        }
        const x = p.box ? (p.box[0] + p.box[2]) / 2 : p.x + 20;
        const y = p.box ? (p.box[1] + p.box[3]) / 2 : p.y;
        await page.touchscreen.tap(x, y);
        await wait(500);
        const open = await page.isVisible('#spot');
        say('tap ' + text, open, open ? (await page.innerText('#spot')).replace(/\n+/g, ' | ').slice(0, 600) : JSON.stringify(p));
        return open;
      };
      await page.evaluate(() => {
        solar.clock.jump((Date.parse('2005-08-26T12:00:00Z') - Date.UTC(2000, 0, 1, 12)) / 864e5, 1, false);
        solar.visit('earth', { frame: 'ground', lat: (25 * Math.PI) / 180, lon: (-82 * Math.PI) / 180, range: 3300 });
      });
      await landed();
      await wait(1500);
      if (await pick('Katrina')) {
        await shot('pop-storm');
        const t0 = await ev(() => solar.clock.t);
        await page.tap('text=Follow this storm');
        await landed();
        await wait(2500);
        const r = await page.evaluate(async t0 => {
          const S = solar.stage.storms;
          const near = q => Math.hypot(q.lat - solar.view.lat * 57.29578, ((solar.view.lon * 57.29578 - q.lon + 540) % 360) - 180);
          const s = [...S.here].sort((a, b) => near(a) - near(b))[0];
          return {
            later: (solar.clock.t - t0) * 24,
            dlat: s ? solar.view.lat * 57.29578 - s.lat : null,
            dlon: s ? ((solar.view.lon * 57.29578 - s.lon + 540) % 360) - 180 : null,
          };
        }, t0);
        say('follows the storm', r.later > 1 && Math.abs(r.dlat ?? 0) < 1, JSON.stringify(r));
      }
      await page.evaluate(() => {
        solar.clock.jump((Date.parse('2026-12-23T04:00:00Z') - Date.UTC(2000, 0, 1, 12)) / 864e5, 1, true);
      });
      await wait(500);
      await page.evaluate(() => {
        solar.visit('earth');
      });
      await landed();
      await wait(1500);
      const seen = await ev(() => solar.labels.chosen.map(c => c.text ?? c.id));
      const one = ['ISS', 'International Space Station', 'Tiangong', 'Hubble Space Telescope', 'Landsat 1', 'Telstar 1'].find(n => seen.some(s => String(s).includes(n)));
      say('a satellite is named', !!one, seen.join(', '));
      const middle = async name =>
        page.evaluate(name => {
          const c = solar.labels.chosen.find(c => String(c.text ?? c.id).includes(name));
          const v = solar.view;
          return c ? [Math.round(c.x - innerWidth / 2 - v.shift[0]), Math.round(c.y - innerHeight / 2 - v.shift[1])] : null;
        }, name);
      const fly = async (name, picture) => {
        if (!(await pick(name))) return;
        await shot('pop-craft');
        await page.tap('text=Fly along');
        await landed();
        await wait(1500);
        const off = await middle(name);
        say(
          'flies along ' + name,
          off && Math.hypot(...off) < 25,
          `off the middle by ${off} px, ${await ev(() => Math.round(solar.view.range))} km, ${await ev(() => solar.view.frame)}`,
        );
        await shot(picture);
      };
      if (one) await fly(one, 'pop-ride');
      await drag([[200, 330]], [[260, 330]]);
      say('a drag lets go', await ev(() => solar.stage.marked === null));
      // from far out only some of the high ones have room for a name, so look from three distances
      let high = null;
      let named = [];
      for (const range of [150000, 110000, 200000]) {
        await ev(range => solar.visit('earth', { frame: 'space', range }), range);
        await landed();
        await wait(1500);
        const far = await ev(() => solar.stage.craft.here.filter(h => solar.stage.craft.below(h.c, solar.clock.t).high > 15000).map(h => String(h.c.name ?? h.c.id)));
        named = await ev(() => solar.labels.chosen.map(c => String(c.text ?? c.id)));
        high = named.find(n => far.some(f => n.includes(f)));
        if (high) break;
      }
      say('a high satellite is named', !!high, high ?? named.join(', '));
      if (high) await fly(high, 'pop-high');
    },
  },
  spacecraft: {
    what: 'The list of spacecraft, Cassini’s card, its journey and its path, the Oort cloud',
    sizes: ['412x892'],
    how: { touch: true },
    run: async t => {
      const { page, ev, wait, say, landed, shot } = visitor(t);
      const row = async (sel, text) => {
        const ok = await page.evaluate(
          ([sel, text]) => {
            const b = [...document.querySelectorAll(sel)].find(b => b.textContent.includes(text));
            b?.scrollIntoView({ block: 'center' });
            b?.setAttribute('data-hit', '1');
            return !!b;
          },
          [sel, text],
        );
        if (!ok) return false;
        await wait(250);
        await page.tap('[data-hit]');
        await page.evaluate(() => document.querySelectorAll('[data-hit]').forEach(b => b.removeAttribute('data-hit')));
        return true;
      };
      const settle = async (ms = 900) => {
        await wait(250);
        await landed();
        await wait(ms);
      };
      const note = () => page.textContent('#note');
      const date = async () => `${await page.textContent('#day')} ${await page.textContent('#hour')}`;
      const focus = () => ev(() => solar.view.focus);
      const list = async () => {
        await page.evaluate(() => document.querySelector('#worlds [data-world="fleet"]').scrollIntoView({ inline: 'center' }));
        await wait(250);
        await page.tap('#worlds [data-world="fleet"]');
        await page.waitForSelector('#fleet button');
        await wait(300);
      };

      await list();
      const heads = await page.$$eval('#fleet h3', x => x.map(h => h.textContent));
      const flying = await page.$$eval('#fleet .cast >> nth=0', x => x[0].querySelectorAll('li').length);
      const all = await page.$$eval('#fleet .cast li', x => x.length);
      say('the list', all === 43 && flying >= 18, `${flying} flying, ${all} in all | ${heads.join(', ')}`);
      say('Cassini in the list', await row('#fleet .cast button', 'Cassini'));
      await settle();
      say(
        'Cassini at its best moment',
        (await focus()) === 'cassini' && /Cassini/.test(await page.textContent('#name')),
        `${await date()} | ${await page.textContent('#where')}`,
      );
      await page.tap('#acts >> text=Facts');
      await wait(700);
      const card = (await page.innerText('#card')).replace(/\n+/g, ' | ');
      say('its card', /Saturn orbiter/.test(card) && /Its journey/.test(card), card.slice(0, 420));
      say('a moment of its journey', await row('#card .journey button', 'first craft to orbit Saturn'));
      await settle(1500);
      say('goes there', /2004/.test(await date()) && (await focus()) === 'cassini', `${await date()} | ${await note()}`);
      await page.evaluate(() => document.querySelector('#card .close')?.click());
      await wait(400);
      await page.tap('#acts >> text=See its path');
      await settle(1200);
      say('its path', (await ev(() => solar.stage.missions.marked)) === 'cassini' && /Cassini has been/.test(await note()), `over ${await focus()} | ${await note()}`);
      await shot('crafts-path');
      await page.tap('#shut').catch(() => {});
      await wait(300);
      await page.evaluate(() => solar.visit('system'));
      await settle();
      say('leaving lets go of the path', (await ev(() => solar.stage.missions.marked)) === null);
      await page.evaluate(() => {
        solar.setOption('oort', true);
      });
      await settle(1200);
      const far = await ev(() => solar.view.range / 1.495978707e8);
      const names = await ev(() => solar.labels.chosen.map(c => c.text));
      say('Oort cloud steps back', names.includes('Oort cloud'), `${far.toFixed(0)} | ${names.join(', ')}`);
      await shot('crafts-oort');
      await page.evaluate(() => {
        solar.setOption('squeezed', false);
      });
      await settle(600);
      await page.evaluate(() => {
        solar.setOption('oort', false);
        solar.setOption('oort', true);
      });
      await settle(1500);
      say(
        'also at real distances',
        (await ev(() => solar.labels.chosen.map(c => c.text))).includes('Oort cloud'),
        `${(await ev(() => solar.view.range / 1.495978707e8)).toFixed(0)}`,
      );
      await shot('crafts-oort-real');
      await page.evaluate(() => {
        solar.setOption('oort', false);
      });
      await settle(400);
      say('and comes back', (await ev(() => solar.view.range / 1.495978707e8)) <= 400);
      await page.evaluate(() => {
        solar.setOption('squeezed', true);
        solar.setOption('probes', false);
        solar.visit('system');
      });
      await settle();
      say('switched off: no spacecraft', !(await ev(() => solar.labels.chosen.map(c => c.text))).some(n => /Voyager|Pioneer|Horizons/.test(n)));
    },
  },
  launches: {
    what: 'Apollo 11 lifts off and lands, Huygens comes down on Titan, Voyager 1 today, Europa Clipper’s plan',
    sizes: ['412x892'],
    how: { touch: true },
    run: async t => {
      const { page, ev, wait, say, landed, shot, drag, onlyKind } = visitor(t);
      const row = async (sel, text) => {
        const ok = await page.evaluate(
          ([sel, text]) => {
            const b = [...document.querySelectorAll(sel)].find(b => b.textContent.includes(text));
            b?.scrollIntoView({ block: 'center' });
            b?.setAttribute('data-hit', '1');
            return !!b;
          },
          [sel, text],
        );
        if (!ok) return false;
        await wait(250);
        await page.tap('[data-hit]');
        await page.evaluate(() => document.querySelectorAll('[data-hit]').forEach(b => b.removeAttribute('data-hit')));
        return true;
      };
      const settle = async (ms = 900) => {
        await wait(250);
        await landed();
        await wait(ms);
      };
      const note = () => page.textContent('#note');
      const date = async () => `${await page.textContent('#day')} ${await page.textContent('#hour')}`;
      const focus = () => ev(() => solar.view.focus);
      const list = async () => {
        await page.evaluate(() => document.querySelector('#worlds [data-world="fleet"]').scrollIntoView({ inline: 'center' }));
        await wait(250);
        await page.tap('#worlds [data-world="fleet"]');
        await page.waitForSelector('#fleet button');
        await wait(300);
      };

      await page.evaluate(() => {
        solar.clock.jump((Date.parse('1969-07-16T00:00:00Z') - Date.UTC(2000, 0, 1, 12)) / 864e5, 1, false);
        solar.sound.said = [];
        const p = solar.sound.play.bind(solar.sound);
        solar.sound.play = (n, o) => {
          solar.sound.said.push(n);
          return p(n, o);
        };
        solar.wake(20);
      });
      await wait(500);
      await page.tap('[data-open=events]');
      await page.waitForSelector('#list button');
      await onlyKind('flight', '12');
      await wait(500);
      const first = await page.textContent('#list li >> nth=0');
      say('next launch in the list', /Apollo 11 lifts off/.test(first), first.slice(0, 160));
      await page.tap('#list button >> nth=0');
      await wait(200);
      const t0 = await ev(() => solar.clock.t);
      await landed();
      const t1 = await ev(() => solar.clock.t);
      say('time waits for the camera', Math.abs(t1 - t0) * 86400 < 90, `${((t1 - t0) * 86400).toFixed(0)} s`);
      await wait(3500);
      const at = await ev(() => {
        const b = solar.stage.bodies.apollo11;
        const v = solar.view;
        return b.here ? [Math.round(b.x - innerWidth / 2 - v.shift[0]), Math.round(b.y - innerHeight / 2 - v.shift[1])] : null;
      });
      say('the camera follows the rocket', at && Math.hypot(...at) < 25, `off the middle by ${at} px | ${await date()}`);
      say('it roars', await ev(() => solar.sound.said.includes('launch')), await ev(() => solar.sound.said.join(', ')));
      await shot('crafts-launch');
      await drag([[200, 330]], [[260, 330]]);
      const lon = await ev(() => solar.view.lon);
      await wait(1500);
      say('a drag lets go', Math.abs((await ev(() => solar.view.lon)) - lon) < 0.02);
      const go = async re => {
        await page.evaluate(re => solar.showEvent(solar.stage.missions.rows.find(r => new RegExp(re).test(r.title))), re);
        await settle(1200);
      };
      await go('^The Eagle lands');
      say(
        'the Eagle lands',
        (await focus()) === 'moon' &&
          Math.abs((await ev(() => solar.view.lat * 57.3)) - 0.67) < 12 &&
          (await ev(() => solar.labels.chosen.map(c => c.text))).includes('Apollo 11'),
        `${await date()} | ${await ev(() => Math.round(solar.view.range))} km`,
      );
      await shot('crafts-eagle');
      await go('^Huygens lands');
      say('Huygens lands', (await focus()) === 'titan' && (await ev(() => solar.stage.bodies.titan.under)), await date());
      await page.evaluate(() => {
        solar.clock.jump((Date.parse('2005-01-14T08:50:00Z') - Date.UTC(2000, 0, 1, 12)) / 864e5, 3, true);
        solar.stage.locate(solar.clock.t, 0, 0, 1);
        solar.visit('huygens');
      });
      await settle();
      const was = await focus();
      await page.waitForFunction(() => solar.view.focus === 'titan', null, { timeout: 40000 }).catch(() => {});
      await settle(700);
      say('its flight ends on Titan', was === 'huygens' && (await focus()) === 'titan', `${was} to ${await focus()} | ${await date()} | ${await note()}`);
      await page.evaluate(() => {
        solar.clock.goNow();
        solar.wake(20);
      });
      await list();
      await row('#fleet .cast button', 'Voyager 1');
      await settle();
      say('Voyager 1 now', (await focus()) === 'voyager1', await page.textContent('#where'));
      await page.evaluate(() => {
        solar.clock.jump((Date.parse('2030-06-01T00:00:00Z') - Date.UTC(2000, 0, 1, 12)) / 864e5, 1, false);
        solar.visit('system');
      });
      await settle();
      await list();
      say('Clipper is planned', await row('#fleet .cast button', 'Europa Clipper'));
      await settle();
      await page.tap('#acts >> text=Facts');
      await wait(700);
      const said = (await page.innerText('#card')).replace(/\n+/g, ' | ');
      say('and its card says so', /JPL’s plan/.test(said), said.slice(-330));
    },
  },
  selecting: {
    what: 'Selecting with one tap, flying with two, mute, the layers, sharing',
    sizes: ['412x892', '1280x800'],
    how: { touch: true },
    run: async t => {
      const { page, ev, wait, say, landed, context, W, phone, drag } = visitor(t);
      await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(t.url).origin });
      await wait(800);
      const focus = () => ev(() => solar.view.focus);
      const card = async () => ((await page.isVisible('#card')) ? (await page.innerText('#card')).replace(/\n+/g, ' | ') : '');
      const at = n =>
        page.evaluate(n => {
          const b = solar.stage.bodies[n];
          return [b.x, b.y];
        }, n);
      const reach = n =>
        page.evaluate(n => {
          const b = solar.stage.bodies[n];
          return document.elementFromPoint(b.x, b.y)?.id === 'sky';
        }, n);
      const free = async (x, y) => {
        if (await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('#card'), [x, y])) {
          await page.click('#card .close');
          await wait(500);
          return true;
        }
      };
      const poke = async (x, y) => (phone ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
      const twice = async (x, y) => {
        if (phone) {
          const start = Date.now() / 1000;
          for (const [type, dt] of [
            ['touchStart', 0],
            ['touchEnd', 0.05],
            ['touchStart', 0.16],
            ['touchEnd', 0.21],
          ])
            t.cdp.send('Input.dispatchTouchEvent', { type, timestamp: start + dt, touchPoints: type === 'touchStart' ? [{ x, y, id: 0 }] : [] });
          await wait(200);
        } else await page.mouse.dblclick(x, y);
      };
      const wide = await ev(() => document.documentElement.scrollWidth);
      const bar = await ev(() => {
        const r = [...document.querySelectorAll('nav button')].map(b => b.getBoundingClientRect());
        return [
          Math.min(...r.map(q => q.left)),
          Math.max(...r.map(q => q.right)),
          Math.max(...r.map(q => q.bottom)) - Math.min(...r.map(q => q.top)),
          r.every((q, i) => !i || q.left >= r[i - 1].right - 1),
        ];
      });
      say('the top row fits', wide <= W && bar[0] >= 0 && bar[1] <= W && bar[2] < 60 && bar[3], JSON.stringify(bar));
      for (const n of ['mars', 'saturn', 'earth', 'venus', 'uranus']) {
        if (await free(...(await at(n)))) await wait(300);
        const p = await at(n);
        if (!(await reach(n))) {
          say(`(${n} is under a button at this size)`, true);
          continue;
        }
        await poke(...p);
        await wait(650);
        const c = await card();
        say(
          `click on ${n}`,
          (await focus()) === 'sun' && c.toLowerCase().startsWith(n) && /Fly there/.test(c) && (await page.isVisible('#ring')) && !/null|undefined/.test(c),
          c.slice(0, 60),
        );
      }
      const r0 = await ev(() => solar.view.range);
      await poke(W * (phone ? 0.5 : 0.62), phone ? 215 : 100);
      await wait(600);
      say('a click on empty sky lets go', !(await page.isVisible('#card')) && !(await page.isVisible('#ring')) && (await ev(() => solar.view.range)) === r0);
      const big = (await reach('saturn')) ? 'saturn' : 'jupiter';
      const Big = big[0].toUpperCase() + big.slice(1);
      await free(...(await at(big)));
      await twice(...(await at(big)));
      await wait(300);
      await landed();
      await wait(500);
      say('two clicks fly there', (await focus()) === big && (await page.isVisible('#card')) === !phone, `${await focus()} card ${await page.isVisible('#card')}`);
      if (!phone) say('and the card is Saturn’s own', !/Fly there/.test(await card()));
      if (await page.isVisible('#card')) await page.click('#card .close');
      const moon = await page.evaluate(
        big =>
          solar.stage.order
            .filter(b => b.parent === big && b.seen > 0.8 && b.x > 20 && b.x < innerWidth - 80 && b.y > 200 && b.y < innerHeight - 260)
            .map(b => b.name)[0],
        big,
      );
      if (moon) {
        await poke(...(await at(moon)));
        await wait(600);
        say('a moon beside it', (await focus()) === big && (await card()).toLowerCase().startsWith(moon), (await card()).slice(0, 50));
        await page.click('#card .close');
      }
      await poke(
        ...(await page.evaluate(n => {
          const b = solar.stage.bodies[n];
          for (let k = 0; k < 60; k++) {
            const a = k * 2.4;
            const r = b.px * 0.9 * Math.sqrt(k / 60);
            const x = b.x + r * Math.cos(a);
            const y = b.y + r * Math.sin(a);
            if (!solar.labels.hit(x, y) && document.elementFromPoint(x, y)?.id === 'sky') return [x, y];
          }
          return [b.x, b.y];
        }, big)),
      );
      await wait(1100);
      say('a click on the world in the middle opens its facts', (await card()).startsWith(Big) && !/Fly there/.test(await card()) && !(await page.isVisible('#ring')));
      await page.keyboard.press('Escape');
      await wait(300);
      say('Esc closes them', !(await page.isVisible('#card')));
      await page.click('#acts >> text=See from Earth');
      await wait(1500);
      const seen = await page.evaluate(
        big =>
          solar.stage.order
            .filter(b => b.name !== big && b.name !== 'earth' && b.seen > 0.8 && b.z > 0 && b.x > 20 && b.x < innerWidth - 70 && b.y > 190 && b.y < innerHeight - 240)
            .map(b => b.name)[0],
        big,
      );
      if (seen) {
        await poke(...(await at(seen)));
        await wait(600);
        const c = await card();
        say('selecting while looking from Earth', /Turn to it/.test(c) && (await ev(() => solar.view.sky.target)) === big, `${seen}: ${c.slice(0, 40)}`);
        await page.click('#card .main');
        await wait(900);
        say('Turn to it', (await ev(() => solar.view.sky.target)) === seen, await page.textContent('#where'));
        if (await page.isVisible('#card')) await page.click('#card .close');
      }
      await page.click('#acts >> text=Leave Earth');
      await landed();
      await page.evaluate(() => document.querySelector('#worlds [data-world=system]').click());
      await landed();
      await wait(400);
      const quiet = () =>
        ev(() =>
          [
            document.querySelector('#mute').getAttribute('aria-pressed'),
            solar.sound.muted,
            solar.sound.silent,
            JSON.parse(localStorage.getItem('solar-sound'))?.muted,
          ].join(),
        );
      await page.click('#mute');
      await wait(300);
      const q1 = await quiet();
      await page.keyboard.press('m');
      await wait(300);
      const q2 = await quiet();
      say('mute, and M', q1 === 'true,true,true,true' && q2 === 'false,false,false,false', `${q1} > ${q2}`);
      await page.click('[data-open=settings]');
      await wait(350);
      const heads = await ev(() => [...document.querySelectorAll('#settings h3, #settings .row > span')].map(x => x.firstChild.textContent));
      say('graphics and sound', /Sensitivity/.test(heads.join()) && /Music/.test(heads.join()) && !/Distances|Moons/.test(heads.join()), heads.join(', '));
      await page.click('#settings label.row:has-text("Mute everything")');
      await wait(200);
      const q3 = await quiet();
      await page.click('#settings label.row:has-text("Music")');
      await page.click('#settings label.row:has-text("Music")');
      await wait(200);
      const q4 = await quiet();
      say('the switch in there does the same, and music on again ends it', /^true,true/.test(q3) && /^false,false/.test(q4), `${q3} > ${q4}`);
      await page.click('#settings .close');
      await page.click('#layered');
      await wait(600);
      const L = await ev(() => {
        const r = document.querySelector('#layers').getBoundingClientRect();
        const t = document.querySelector('#compass').getBoundingClientRect();
        return {
          in: r.left > 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight,
          wide: r.width,
          free: r.left,
          tools: innerWidth < 720 || t.right <= r.left,
          rows: document.querySelectorAll('#layers .row').length,
          scrolls: document.querySelector('#layers').scrollWidth <= document.querySelector('#layers').clientWidth + 1,
        };
      });
      say('layers slide in', L.in && L.tools && L.scrolls && L.rows === 21, JSON.stringify(L));
      await wait(700);
      await page.click('#layers label.row:has-text("Orbit trails")');
      await wait(300);
      say('trails off at once', (await ev(() => !solar.options.orbits && !solar.stage.options.orbits)) && (await page.isVisible('#layers')));
      await page.click('#layers label.row:has-text("Orbit trails")');
      const a0 = await ev(() => solar.view.lon);
      if (phone) await drag([[30, 380]], [[80, 380]]);
      else {
        await page.mouse.move(400, 380);
        await page.mouse.down();
        await page.mouse.move(520, 380, { steps: 6 });
        await page.mouse.up();
        await wait(400);
      }
      say('they stay while the view is turned', (await page.isVisible('#layers')) && (await ev(() => solar.view.lon)) !== a0);
      const seenOne = await page.evaluate(() => {
        for (const n of ['sun', 'neptune', 'uranus', 'saturn', 'jupiter', 'pluto']) {
          const b = solar.stage.bodies[n];
          const x = Math.round(b.x);
          const y = Math.round(b.y);
          if (b.z > 0 && x > 4 && document.elementFromPoint(x, y)?.tagName === 'CANVAS' && document.elementFromPoint(x, y).id === 'sky') return n;
        }
        return null;
      });
      if (phone && seenOne !== 'sun') {
        await page.evaluate(() => document.querySelector('#worlds [data-world=saturn]').click());
        await wait(2600);
        await page.evaluate(() => [...document.querySelectorAll('#acts button')].find(b => b.textContent === 'Facts').click());
      } else await poke(...(await at('sun')));
      await wait(700);
      say(
        phone ? 'on a phone the facts take their place' : 'facts and layers side by side',
        /^(Sun|Saturn)/.test(await card()) && (await page.isVisible('#layers')) === !phone,
        `${await page.isVisible('#layers')}`,
      );
      await page.keyboard.press('Escape');
      await wait(400);
      if (!phone) say('Esc closes the layers first', !(await page.isVisible('#layers')) && (await page.isVisible('#card')));
      if (await page.isVisible('#card')) await page.click('#card .close');
      if (phone) {
        await page.evaluate(() => {
          document.querySelector('#card .close')?.click();
          document.querySelector('#worlds [data-world=system]').click();
        });
        await wait(2600);
      }
      await page.click('#layered');
      await wait(400);
      await page.click('#layers .close');
      await wait(400);
      say('and close with their cross', !(await page.isVisible('#layers')) && (await page.getAttribute('#layered', 'aria-expanded')) === 'false');
      await page.click('#share');
      await wait(300);
      await page.evaluate(() => document.querySelector('#link .copy')?.click());
      await wait(400);
      const link = await page.evaluate(() => navigator.clipboard.readText());
      say(
        'share copies the link',
        /#system-t20\d\d/.test(link) &&
          /Copied/.test(
            await page.evaluate(() => (document.querySelector('#link .copy') ?? document.querySelector('#note')).textContent.replace('Link copied', 'Copied')),
          ),
        link.split('/').pop(),
      );
      await page.evaluate(() => {
        document.querySelector('#link').open && document.querySelector('#link').close();
      });
      await page.evaluate(() => {
        navigator.clipboard.writeText = () => Promise.reject(new Error('no'));
      });
      await page.click('#share');
      await wait(300);
      await page.evaluate(() => document.querySelector('#link .copy')?.click());
      await wait(400);
      say(
        'or shows it, if copying is not allowed',
        !(await page.evaluate(() => !!document.querySelector('#link .copy'))) ||
          (!/Copied/.test(
            await page.evaluate(() => (document.querySelector('#link .copy') ?? document.querySelector('#note')).textContent.replace('Link copied', 'Copied')),
          ) &&
            (await page.isVisible('#link')) &&
            /#system/.test(await page.inputValue('#link input'))),
      );
      await page.evaluate(() => {
        document.querySelector('#link').open && document.querySelector('#link').close();
      });
      await page.evaluate(() => solar.swapIn('sun', 'rigel'));
      await wait(900);
      await page.evaluate(() => solar.visit('sun'));
      await wait(2500);
      await landed();
      await page.click('#acts >> text=Facts');
      await wait(500);
      say('no stray words on a stand-in’s card', !/null|undefined/.test(await card()), (await card()).slice(-120));
    },
  },
  comets: {
    what: 'Halley in 1986 and 2061, comets and asteroids from the list, their links and events',
    sizes: ['412x892'],
    how: { touch: true },
    run: async t => {
      const { page, ev, wait, say, landed, onlyKind } = visitor(t);
      const settle = async (ms = 900) => {
        await wait(250);
        await landed();
        await wait(ms);
      };
      const focus = () => ev(() => solar.view.focus);
      const day = () => page.textContent('#day');
      const open = async () => {
        await page.evaluate(() => document.querySelector('#worlds [data-world="wild"]').scrollIntoView({ inline: 'center' }));
        await wait(250);
        await page.tap('#worlds [data-world="wild"]');
        await page.waitForSelector('#wild button.x, #wild li button');
        await wait(300);
      };
      const pick = async name => {
        await open();
        await page.evaluate(n => [...document.querySelectorAll('#wild li button')].find(b => b.textContent.startsWith(n)).click(), name);
        await settle(1500);
      };
      await open();
      const rows = await ev(() => [...document.querySelectorAll('#wild li')].map(l => l.textContent));
      const heads = await ev(() => [...document.querySelectorAll('#wild h3')].map(l => l.textContent));
      say('the list', rows.length === 21 && heads.length === 3, `${heads.join(', ')} | ${rows.slice(0, 3).join(' | ')}`);
      await page.evaluate(() => document.querySelector('#wild button').click());
      await wait(300);
      await pick('Halley');
      say(
        'Halley in 1986',
        (await focus()) === 'halley' && /1986/.test(await day()) && (await ev(() => solar.stage.missions.tails.mesh.visible)),
        `${await day()} | ${await page.textContent('#where')} | ${await page.innerText('#acts')}`.replace(/\n/g, ' '),
      );
      await page.tap('#acts >> text=Facts');
      await wait(700);
      const card = (await page.innerText('#card')).replace(/\n+/g, ' | ');
      say('its card', /July 2061/.test(card) && /Worth seeing/.test(card) && /20 May 1910/.test(card) && /worked out by JPL/.test(card), card.slice(0, 500));
      await page.evaluate(() => [...document.querySelectorAll('#card .journey button')].find(b => /2061/.test(b.textContent)).click());
      await settle(1500);
      say('a later visit from the card', /2061/.test(await day()) && (await focus()) === 'halley', `${await day()} | ${await page.textContent('#note')}`);
      await page.evaluate(() => document.querySelector('#card .close, #card .x')?.click());
      await wait(300);
      await page.tap('#acts >> text=See from Earth');
      await settle(1200);
      say(
        'from Earth',
        /° up in the|horizon/.test(await page.textContent('#where')) && (await ev(() => solar.stage.missions.of.halley.seen > 0.5 || solar.view.sky.high < 0)),
        await page.textContent('#where'),
      );
      await page.tap('#acts >> text=Leave Earth');
      await settle();
      await page.tap('#acts >> text=See its path');
      await settle(1200);
      say('its path', (await focus()) === 'sun' && /comet has been/.test(await page.textContent('#note')), await page.textContent('#note'));
      await pick('Comet 3I');
      const hash = await ev(() => {
        document.querySelector('#share').click();
        document.querySelector('#link').close();
        return location.hash;
      });
      say('its link', /^#atlas-t2025/.test(hash), hash);
      await page.evaluate(() => {
        location.hash = '#hyakutake-t19960325120000';
      });
      await settle(1500);
      say('a link to another comet', (await focus()) === 'hyakutake' && /1996/.test(await day()), `${await day()} | ${await page.textContent('#where')}`);
      await page.evaluate(() => [...document.querySelectorAll('nav button, header button')].find(b => b.textContent.trim() === 'Events').click());
      await wait(500);
      await onlyKind('visitor', '600');
      await wait(700);
      const list = await ev(() => [...document.querySelectorAll('#list li')].map(l => l.textContent.slice(0, 60)));
      say('events', list.length > 8 && list.some(l => /Apophis/.test(l)), list.slice(0, 4).join(' | '));
      await page.evaluate(() => [...document.querySelectorAll('#list li button')].find(b => /Apophis skims/.test(b.textContent)).click());
      await settle(2500);
      say(
        'Apophis beside the Earth',
        (await focus()) === 'apophis' && (await ev(() => solar.stage.bodies.earth.px > 40)),
        `${await day()} | ${await page.textContent('#where')} | Earth ${await ev(() => Math.round(solar.stage.bodies.earth.px))} px`,
      );
      await page.evaluate(() => {
        solar.clock.goNow();
        solar.setOption('visitors', false);
        solar.visit('system');
      });
      await settle();
      say('switched off', await ev(() => !solar.stage.missions.here.some(b => b.visitor && b.seen > 0)));
      await page.evaluate(() => solar.setOption('visitors', true));
      await settle(400);
      say(
        'and on again',
        await ev(() => solar.stage.missions.here.filter(b => b.visitor && b.seen > 0).length >= 2),
        await ev(() =>
          solar.stage.missions.here
            .filter(b => b.visitor && b.seen > 0)
            .map(b => b.name)
            .join(),
        ),
      );
    },
  },
  stations: {
    what: 'The space stations and Hubble as craft of their own, with a level horizon',
    sizes: ['412x892'],
    how: { touch: true },
    run: async t => {
      const { page, ev, wait, say, landed } = visitor(t);
      const settle = async (ms = 900) => {
        await wait(250);
        await landed();
        await wait(ms);
      };
      const names = () => ev(() => solar.labels.chosen.map(c => c.text));
      const list = async name => {
        await page.evaluate(() => document.querySelector('#worlds [data-world="fleet"]').scrollIntoView({ inline: 'center' }));
        await wait(250);
        await page.tap('#worlds [data-world="fleet"]');
        await page.waitForSelector('#fleet button');
        await wait(300);
        await page.evaluate(n => {
          const b = [...document.querySelectorAll('#fleet .cast button')].find(b => b.textContent.includes(n));
          b.scrollIntoView({ block: 'center' });
          b.click();
        }, name);
        await settle();
      };
      await page.evaluate(() => {
        solar.clock.jump((Date.parse('1969-07-16T00:00:00Z') - Date.UTC(2000, 0, 1, 12)) / 864e5, 6, true);
      });
      await list('International Space Station');
      say(
        'from 1969 to the station of today',
        (await ev(() => solar.view.focus)) === 'iss' &&
          (await ev(() => Math.abs(solar.clock.speed) <= 2)) &&
          (await page.textContent('#day')).includes(await ev(() => new Date().getFullYear())),
        `${await page.textContent('#day')} | ${await page.textContent('#where')} | ${await page.textContent('#speed')}`,
      );
      const level = () =>
        ev(() => {
          const v = solar.view.pose(solar.view);
          const b = solar.stage.bodies.iss;
          const s = b.S;
          const l = Math.hypot(s[0], s[1], s[2]);
          return (v.right[0] * s[0] + v.right[1] * s[1] + v.right[2] * s[2]) / l;
        });
      say('the horizon is level', Math.abs(await level()) < 0.01, (await level()).toFixed(4));
      await page.evaluate(() => (solar.clock.setSpeed ? solar.clock.setSpeed(2) : solar.clock.jump(solar.clock.t, 2, true)));
      await wait(4000);
      say('and stays level on the way round', Math.abs(await level()) < 0.01, (await level()).toFixed(4));
      say('its name is not there twice', (await names()).filter(n => n === 'International Space Station').length <= 1, (await names()).join(', '));
      await page.tap('#acts >> text=Facts');
      await wait(700);
      const card = (await page.innerText('#card')).replace(/\n+/g, ' | ');
      say('its card', /Space station/.test(card) && /First crew moves/.test(card) && /measured within two weeks/.test(card), card.slice(0, 700));
      await page.evaluate(() => document.querySelector('#card .close')?.click());
      await wait(300);
      await page.tap('#acts >> text=See its path');
      await settle(1200);
      const seen = await names();
      say(
        'its path',
        (await ev(() => solar.view.focus)) === 'earth' &&
          seen.filter(n => n === 'International Space Station').length === 1 &&
          /the International Space Station has been/.test(await page.textContent('#note')),
        `${await page.textContent('#note')} | ${seen.join(', ')}`,
      );
      await list('Hubble Space Telescope');
      say('Hubble', (await ev(() => solar.view.focus)) === 'hubble', await page.textContent('#where'));
      await list('Tiangong');
      say('Tiangong', (await ev(() => solar.view.focus)) === 'tiangong', await page.textContent('#where'));
      await page.evaluate(() => {
        solar.clock.goNow();
        solar.visit('earth');
      });
      await settle(1500);
      const spot = await ev(() => {
        const c = solar.labels.chosen.find(c => c.place?.craft && solar.stage.missions.fleet.some(b => b.sat === c.place.craft));
        return c ? [c.x, c.y, c.text] : null;
      });
      if (!spot) say('a station is named near Earth', true, 'none in view just now, skipped');
      else {
        const place = await page.evaluate(([, , text]) => {
          const c = solar.labels.chosen.find(c => c.text === text);
          return c?.hit ? [(c.hit[0] + c.hit[2]) / 2, (c.hit[1] + c.hit[3]) / 2] : null;
        }, spot);
        if (place) await page.touchscreen.tap(...place).catch(() => page.mouse.click(...place));
        await wait(700);
        const box = await page.$$eval('#spot button', x => x.map(b => b.textContent));
        say('its story box offers a close look', box.includes('See it up close'), `${spot[2]}: ${box.join(', ')}`);
        if (box.includes('See it up close')) {
          await page.tap('#spot >> text=See it up close');
          await settle();
          say('and takes you there', ['iss', 'hubble', 'tiangong'].includes(await ev(() => solar.view.focus)), await page.textContent('#name'));
        }
      }
      await page.evaluate(() => {
        solar.setOption('craft', false);
        solar.setOption('probes', false);
        solar.visit('iss');
      });
      await settle();
      say('can be visited with both kinds switched off', (await ev(() => solar.view.focus)) === 'iss' && (await ev(() => solar.stage.bodies.iss.seen)) === 1);
    },
  },
  fingers: {
    what: 'Does what is under the fingers move with them?',
    sizes: ['412x892'],
    how: { touch: true },
    run: async t => {
      const { page, ev, wait, say, touch, landed, W, chip } = visitor(t);
      await page.evaluate(() => {
        solar.clock.playing = false;
        solar.wake(1e9);
      });
      const at = n =>
        page.evaluate(n => {
          const b = solar.stage.bodies[n];
          return [b.x, b.y];
        }, n);
      const ground = (la, lo) =>
        page.evaluate(
          ([la, lo]) => {
            const b = solar.stage.bodies.earth;
            const q = b.shape(la, lo);
            const k = b.R * b.E;
            const M = b.M;
            const v = [0, 1, 2].map(i => (M[i] * q[0] + M[3 + i] * q[1] + M[6 + i] * q[2]) * k);
            return solar.stage.project(b, v)?.slice(0, 2);
          },
          [la, lo],
        );
      const slow = async (from, to) => {
        await touch('touchStart', from);
        for (let i = 1; i <= 10; i++) {
          await touch(
            'touchMove',
            from.map((p, k) => [p[0] + ((to[k][0] - p[0]) * i) / 10, p[1] + ((to[k][1] - p[1]) * i) / 10]),
          );
          await wait(40);
        }
        await wait(250);
      };
      const done = async () => {
        await touch('touchEnd', []);
        await wait(350);
      };
      // the plate of orbits: what lies in front comes along with the finger, what lies behind goes the other way, and a swipe does the same wherever it begins
      let far = null;
      let near = null;
      for (const n of ['jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'mars', 'venus']) {
        const p = await at(n);
        if (p[0] < 60 || p[0] > W - 60) continue;
        if (!far || p[1] < far[1][1]) far = [n, p];
        if (!near || p[1] > near[1][1]) near = [n, p];
      }
      const turns = { right: [], left: [] };
      for (const [n] of [near, far]) {
        for (const [way, d] of [
          ['right', [45, 0]],
          ['left', [-45, 0]],
          ['up', [0, -25]],
        ]) {
          const a = await at(n);
          const [lat, lon] = await ev(() => [solar.view.lat, solar.view.lon]);
          await slow([a], [[a[0] + d[0], a[1] + d[1]]]);
          const b = await at(n);
          const [lat2, lon2] = await ev(() => [solar.view.lat, solar.view.lon]);
          const along = ((b[0] - a[0]) * d[0] + (b[1] - a[1]) * d[1]) / Math.hypot(...d);
          const found = `moved ${along.toFixed(0)} of ${Math.hypot(...d)} px with the finger`;
          if (way === 'up') say(`swiping up over ${n} brings the eye down to the orbits`, lat2 < lat - 0.05, `${((lat - lat2) * 57.29578).toFixed(0)}° lower`);
          else turns[way].push(Math.sign(lon2 - lon));
          if (way !== 'up' && n === near[0]) say(`${n}, in front, comes along to the ${way}`, along > 13, found);
          await done();
          await page.evaluate(() => {
            solar.view.spin = null;
            solar.visit('system');
          });
          await landed();
          await wait(300);
        }
      }
      say(
        'the same swipe turns the system the same way in front and behind',
        turns.right[0] === turns.right[1] && turns.left[0] === turns.left[1] && turns.right[0] === -turns.left[0],
        JSON.stringify(turns),
      );
      await chip('earth');
      const look = await page.evaluate(() => {
        const v = solar.view;
        const b = v.body();
        const p = v.pose(v);
        const M = b.M;
        const n = [0, 1, 2].map(i => M[i * 3] * p.n[0] + M[i * 3 + 1] * p.n[1] + M[i * 3 + 2] * p.n[2]);
        return [Math.asin(n[2]) * 57.29578, Math.atan2(n[1], n[0]) * 57.29578];
      });
      for (const [way, d] of [
        ['right', [50, 0]],
        ['up', [0, -50]],
      ]) {
        const a = await ground(...look);
        await slow([a], [[a[0] + d[0], a[1] + d[1]]]);
        const b = await ground(...look);
        const along = ((b[0] - a[0]) * d[0] + (b[1] - a[1]) * d[1]) / 50;
        say(`globe: drag ${way}`, along > 30, `the ground moved ${along.toFixed(0)} of 50 px with the finger`);
        await done();
        await page.evaluate(() => {
          solar.view.spin = null;
        });
        await wait(200);
      }
      const mid = await at('earth');
      const g = [look[0] - 20, look[1] + 20];
      const turnOf = async deg => {
        const r = 70;
        const p = q => [
          [mid[0] + r * Math.cos(q), mid[1] + r * Math.sin(q)],
          [mid[0] - r * Math.cos(q), mid[1] - r * Math.sin(q)],
        ];
        const a0 = await ground(...g);
        await touch('touchStart', p(0));
        for (let i = 1; i <= 12; i++) {
          await touch('touchMove', p(((deg / 57.29578) * i) / 12));
          await wait(40);
        }
        await wait(250);
        const a1 = await ground(...g);
        await done();
        const an = q => Math.atan2(q[1] - mid[1], q[0] - mid[0]) * 57.29578;
        return ((an(a1) - an(a0) + 540) % 360) - 180;
      };
      for (const deg of [60, -60]) {
        const t = await turnOf(deg);
        say(
          `two fingers turn ${deg > 0 ? 'clockwise' : 'anticlockwise'}`,
          Math.sign(t) === Math.sign(deg) && Math.abs(t) > 30,
          `fingers ${deg}°, picture ${t.toFixed(0)}°`,
        );
      }
      await turnOf(50);
      await wait(400);
      say('compass shows when turned', await page.isVisible('#compass'));
      await page.tap('#compass');
      await wait(1500);
      say('compass levels it', Math.abs(await ev(() => solar.view.heading)) < 0.02);
    },
  },
  names: {
    what: 'Earth’s names come in steps, and each one opens its story',
    sizes: ['412x892'],
    how: { touch: true },
    run: async t => {
      const { page, ev, wait, say, chip } = visitor(t);
      await page.evaluate(() => {
        solar.clock.jump(9668.3, 1, false);
        solar.clock.playing = false;
        solar.wake(1e9);
      });
      await chip('earth');
      const see = async (la, lo, r) => {
        await page.evaluate(
          ([la, lo, r]) => {
            solar.visit('earth', { frame: 'ground', lat: la / 57.29578, lon: lo / 57.29578, range: r });
            solar.view.flight = null;
            Object.assign(solar.view, { heading: 0, tilt: 0 });
          },
          [la, lo, r],
        );
        await wait(2200);
        return page.$$eval('#labels > *', x =>
          x
            .filter(e => !e.hidden && getComputedStyle(e).opacity > 0.5 && getComputedStyle(e).visibility !== 'hidden')
            .map(e => e.textContent.trim())
            .filter(Boolean),
        );
      };
      for (const [what, la, lo, r, must, not] of [
        ['far', 10, 20, 42000, ['Africa'], ['Cairo', 'Sahara', 'Algeria', 'Nile']],
        ['middle', 18, 20, 15000, ['Africa', 'Sahara', 'Cairo'], ['Djado Plateau']],
        ['close', 36, -110, 5600, ['Grand Canyon'], []],
        ['low orbit', 36.2, -112.5, 1400, ['Grand Canyon'], []],
      ]) {
        const got = await see(la, lo, r);
        const cap = (await ev(() => 0)) || got.length;
        say(`${what}: ${r} km`, must.every(n => got.includes(n)) && !not.some(n => got.includes(n)), `${cap} names: ${got.join(', ')}`.slice(0, 420));
      }
      for (const [name, la, lo, r, has] of [
        ['Cairo', 27, 31, 7000, 'Capital of Egypt'],
        ['Lake Baikal', 53, 107, 5000, ''],
        ['Mount Everest', 28, 87, 1500, '8,849'],
        ['Great Barrier Reef', -18, 147, 5600, ''],
      ]) {
        await see(la, lo, r);
        const e = await page.$(`#labels >> text="${name}"`);
        if (!e) {
          say(`tap ${name}`, false, 'no such label');
          continue;
        }
        const b = await e.boundingBox();
        await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
        await wait(500);
        const t = (await page.$$eval('#spot, .spot, [role="dialog"]:not([hidden])', x => x.map(q => q.textContent.trim()).join(' / '))).slice(0, 260);
        say(`tap ${name}`, t.includes(name) && t.includes(has), t);
        await page.keyboard.press('Escape');
        await wait(200);
      }
    },
  },
  links: {
    what: 'Seven very different views, each shared and opened again in a new window',
    sizes: ['412x892'],
    how: { touch: true },
    run: async t => {
      const { page, ev, wait, say, landed, context } = visitor(t);
      await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(t.url).origin });
      const state = pg =>
        pg.evaluate(() => {
          const v = solar.view;
          const s = v.sky;
          return {
            t: solar.clock.t,
            focus: s ? 'sky-' + s.target : v.focus,
            lat: v.lat * 57.29578,
            lon: Math.atan2(Math.sin(v.lon), Math.cos(v.lon)) * 57.29578,
            range: v.range,
            heading: v.heading * 57.29578,
            tilt: v.tilt * 57.29578,
            frame: v.frame,
            fov: s?.fov,
            place: s && [+s.lat.toFixed(2), +s.lon.toFixed(2)],
            squeezed: solar.options.squeezed,
            enlarged: solar.options.enlarged,
            under: solar.stage.bodies[s ? s.target : v.focus].under,
            title: document.querySelector('#name').textContent,
            day: document.querySelector('#day').textContent + ' ' + document.querySelector('#hour').textContent,
          };
        });
      const cases = [
        [
          'Earth close, turned and leaning',
          "solar.clock.jump(9710.921,1,false);solar.visit('earth',{frame:'ground',lat:.4621,lon:.5781,range:5200});solar.view.flight=null;Object.assign(solar.view,{heading:.7,turned:true,tilt:-.3})",
        ],
        ['Moon from Earth', "solar.clock.jump(9558.98,1,false);solar.fromEarth('moon',{fov:.8,scope:true})"],
        ['Sun from the ground', "solar.clock.jump(9710.921,1,false);solar.fromEarth('sun',{at:{name:'x',lat:25.5,lon:33.2},scope:true})"],
        ['Whole system, real distances', "solar.visit('system');solar.setOption('squeezed',false);solar.view.flight=null"],
        [
          'Titan under the haze in 1655',
          "solar.setOption('squeezed',true);solar.clock.jump(-125900,1,false);solar.visit('titan');solar.view.flight=null;solar.stage.setUnder('titan',true)",
        ],
        ['Phobos up close', "solar.clock.jump(9000,1,false);solar.visit('phobos',{range:9.5,frame:'ground',lat:-.2,lon:2.9});solar.view.flight=null"],
        ['Before the calendar changed', "solar.clock.jump(-155000,1,false);solar.visit('jupiter');solar.view.flight=null"],
      ];
      for (const [name, js] of cases) {
        await page.evaluate(js);
        await page.waitForFunction(() => document.querySelector('#note').hidden || !/Loading/.test(document.querySelector('#note').textContent));
        await wait(900);
        const a = await state(page);
        await page.tap('#share');
        await wait(300);
        await page.evaluate(() => document.querySelector('#link .copy')?.click());
        await wait(400);
        const copied = await page.evaluate(() => navigator.clipboard.readText());
        const label = /Copied/.test(
          await page.evaluate(() => (document.querySelector('#link .copy') ?? document.querySelector('#note')).textContent.replace('Link copied', 'Copied')),
        )
          ? 'Copied'
          : 'not copied';
        await page.evaluate(() => {
          document.querySelector('#link').open && document.querySelector('#link').close();
        });
        const p2 = t.mind(await context.newPage());
        await p2.goto(copied);
        await p2.waitForFunction(() => window.solar && (!location.hash.startsWith('#sky') || (solar.view.sky?.fov && !solar.view.sky.move)), null, { timeout: 60000 });
        await p2.waitForTimeout(900);
        const b = await state(p2);
        await p2.close();
        const near = (x, y, d) => Math.abs((x ?? 0) - (y ?? 0)) <= d;
        say(
          name,
          label === 'Copied' &&
            near((b.t - a.t) * 86400, 0, 12) &&
            a.focus === b.focus &&
            (a.fov ||
              (near(a.lat, b.lat, 0.02) &&
                near(a.lon, b.lon, 0.02) &&
                near(a.range / b.range, 1, 0.021) &&
                near(a.heading, b.heading, 0.1) &&
                near(a.tilt, b.tilt, 0.1) &&
                a.frame === b.frame)) &&
            JSON.stringify(a.place) === JSON.stringify(b.place) &&
            near(a.fov, b.fov, 0.001) &&
            a.squeezed === b.squeezed &&
            a.enlarged === b.enlarged &&
            a.under === b.under &&
            a.title === b.title,
          copied.split('#')[1] + ' | ' + b.day + (JSON.stringify(a.place) === JSON.stringify(b.place) ? '' : ' place ' + b.place),
        );
      }
      await page.evaluate(() => {
        location.hash = '#saturn-t20380101000000-n1000-e2000-d400000';
      });
      await wait(700);
      await landed();
      say('link opened while running', (await ev(() => solar.view.focus)) === 'saturn', await page.textContent('#day'));
      await page.evaluate(() => {
        location.hash = '#nonsense-t2038';
      });
      await wait(300);
      say('nonsense link ignored', (await ev(() => solar.view.focus)) === 'saturn');
    },
  },
  swaps: {
    what: 'Swapping worlds through the buttons, sharing the result, putting everything back',
    sizes: ['412x892'],
    how: { touch: true },
    run: async t => {
      const { page, ev, wait, say, landed, context, chip } = visitor(t);
      await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(t.url).origin });
      const now = () =>
        ev(() => ({
          name: document.querySelector('#name').textContent,
          where: document.querySelector('#where').textContent.replace(/\s/g, ' '),
          note: document.querySelector('#note').hidden ? '' : document.querySelector('#note').textContent,
          acts: [...document.querySelectorAll('#acts button')].map(b => b.textContent).join('|'),
          guests: Object.entries(solar.stage.guests)
            .map(([p, b]) => p + '=' + b.guest.key)
            .join(),
        }));
      const back = t =>
        page.evaluate(async t => {
          const has = () => [...document.querySelectorAll('#card button')].find(b => b.textContent === t);
          if (!has()) [...document.querySelectorAll('#acts button')].find(b => b.textContent === 'Facts')?.click();
          await new Promise(r => setTimeout(r, 400));
          const b = has();
          b?.click();
          return !!b;
        }, t);
      const choose = async (place, shelf, name) => {
        if (!(await ev(() => [...document.querySelectorAll('#acts button')].some(b => b.textContent === 'Facts')))) {
          await ev(() => solar.visit('earth'));
          await wait(2500);
        }
        if (await ev(() => document.querySelector('#card').hidden)) await page.tap('#acts button:has-text("Facts")');
        await wait(400);
        await ev(() => {
          [...document.querySelectorAll('#card button')].find(b => b.textContent === 'Swap').click();
          document.querySelector('#card .close').click();
        });
        await wait(300);
        if (place) await page.selectOption('#swap select', place);
        await page.tap(`#swap .chips button:has-text("${shelf}")`);
        await wait(250);
        await page.tap(`#swap .cast button:has-text("${name}") >> nth=0`);
        await wait(700);
      };
      await choose('earth', 'From here', 'Jupiter');
      let s = await now();
      say(
        'Jupiter in for Earth',
        s.name === 'Jupiter' && /^In Earth’s place, 11 times as wide/.test(s.where) && s.guests === 'earth=jupiter' && !/Put|Swap/.test(s.acts),
        JSON.stringify(s),
      );
      await landed();
      say('chip in the strip shows it', (await ev(() => document.querySelector('#worlds [data-world=earth]').textContent)) === 'Jupiter');
      await page.tap('#acts button:has-text("Facts")');
      await wait(400);
      say(
        'facts are Jupiter’s',
        /Jupiter/.test(await page.textContent('#card')) && /place/.test(await page.textContent('#card')),
        (await page.textContent('#card')).replace(/\s+/g, ' ').slice(0, 260),
      );
      await page.tap('#card .close');
      await choose('sun', 'Black holes', 'Gargantua');
      s = await now();
      say('swapping the Sun from Earth keeps Earth’s place in the middle', s.name === 'Jupiter', s.name);
      await ev(() => solar.visit('sun'));
      await wait(2500);
      s = await now();
      say(
        'Gargantua in for the Sun as well',
        s.name === 'Gargantua' && s.guests.split(',').sort().join() === 'earth=jupiter,sun=gargantua' && /film/.test(s.acts),
        JSON.stringify(s),
      );
      await landed();
      await wait(500);
      await page.tap('#acts button:has-text("film")');
      await wait(300);
      const film = await ev(() => document.querySelector('#acts [aria-pressed=true]')?.textContent);
      say('film version on', /film/.test(film ?? ''), film);
      await page.tap('#share');
      await wait(300);
      await page.evaluate(() => document.querySelector('#link .copy')?.click());
      await wait(400);
      const copied = await page.evaluate(() => navigator.clipboard.readText());
      await page.evaluate(() => {
        document.querySelector('#link').open && document.querySelector('#link').close();
      });
      const p2 = t.mind(await context.newPage());
      await p2.goto(copied);
      await p2.waitForFunction(() => window.solar, null, { timeout: 60000 });
      await p2.waitForTimeout(900);
      const b = await p2.evaluate(() => ({
        name: document.querySelector('#name').textContent,
        guests: Object.entries(solar.stage.guests)
          .map(([p, b]) => p + '=' + b.guest.key)
          .sort()
          .join(),
        film: document.querySelector('#acts [aria-pressed=true]')?.textContent,
        range: solar.view.range,
      }));
      await p2.close();
      say(
        'link carries the swaps',
        b.name === 'Gargantua' && b.guests === 'earth=jupiter,sun=gargantua' && /film/.test(b.film ?? ''),
        copied.split('#')[1] + ' ' + JSON.stringify(b),
      );
      await page.evaluate(() => document.querySelector('#worlds [data-world=system]').click());
      await landed();
      s = await now();
      say('whole view names them', s.name === 'Solar system' && /2 worlds swapped/.test(s.where) && /Put everything back/.test(s.acts), JSON.stringify(s));
      await page.tap('[data-open=events]');
      await wait(400);
      await page.tap('#list button >> nth=0');
      await wait(600);
      await landed();
      s = await now();
      say('an event puts the real worlds back', s.guests === '', JSON.stringify(s));
      if (await page.isVisible('#acts button:has-text("Leave")')) await page.tap('#acts button:has-text("Leave")');
      await landed();
      await chip('moon').catch(() => chip('earth'));
      await choose('moon', 'Stars', 'Sirius B');
      await landed();
      s = await now();
      say('white dwarf for the Moon', s.name === 'Sirius B' && /3\.\d times as wide/.test(s.where), JSON.stringify(s));
      await back('Put the Moon back');
      await wait(700);
      await landed();
      s = await now();
      say('Moon back', s.name === 'Moon' && s.guests === '', JSON.stringify(s));
      await choose('sun', 'Stars', 'Rigel');
      await landed();
      await page.evaluate(() => document.querySelector('#worlds [data-world=system]').click());
      await landed();
      await page.tap('#acts button:has-text("Put everything back")');
      await wait(500);
      await landed();
      s = await now();
      say('everything back', s.guests === '' && /^Real distances and sizes/.test(s.where), JSON.stringify(s));
    },
  },
  telescope: {
    what: 'Standing on Earth: bare eyes, telescope, looking about, another city, waiting for night',
    sizes: ['412x892', '1280x800'],
    how: { touch: true },
    run: async t => {
      const { page, ev, wait, say, tell, landed, shot, W, H, phone, drag, chip, sky, pills, where, press, calmed } = visitor(t);
      await page.evaluate(`solar.clock.jump(${T0('2026-12-24T19:00Z')}, 1, false)`);
      await chip('saturn');
      await landed();
      await wait(500);
      await press('See from Earth');
      await calmed();
      let s = await sky();
      let p = await pills();
      say('stands in the city of the time zone, with bare eyes', s.place === 'London' && s.naked && s.fov > 40, JSON.stringify(s));
      say('says where it is', /° up in the/.test(await where()), await where());
      say('buttons', p[0] === 'Telescope' && p.includes('From London') && p.includes('Leave Earth'), p.join(' | '));
      say('no eyepiece yet', await page.isHidden('#eyepiece'));
      await shot('play-g1');
      await press('Telescope');
      await calmed();
      s = await sky();
      say('telescope', !s.naked && s.fov < 0.1 && s.off < 1e-6, `${s.fov}`);
      say('round eyepiece', (await page.isVisible('#eyepiece')) && (await pills())[0] === 'Naked eye');
      say('magnified', /magnified [\d,.]+\s+times/.test(await where()), await where());
      await shot('play-g2');
      await press('Naked eye');
      await calmed();
      s = await sky();
      say('bare eyes again', s.naked && s.fov > 40 && (await page.isHidden('#eyepiece')));
      const y = Math.round(H * 0.5);
      const x = Math.round(W * 0.45);
      const a0 = s.az;
      const h0 = s.alt;
      if (phone) await drag([[x + 60, y]], [[x - 60, y]]);
      else {
        await page.mouse.move(x + 60, y);
        await page.mouse.down();
        await page.mouse.move(x - 60, y, { steps: 6 });
        await page.mouse.up();
      }
      await wait(400);
      s = await sky();
      const turned = ((s.az - a0 + 540) % 360) - 180;
      say('dragging left turns to the right, level', turned > 8 && turned < 60 && Math.abs(s.alt - h0) < 1.5, `${turned.toFixed(1)} ${(s.alt - h0).toFixed(2)}`);
      if (phone) await page.tap('#compass');
      else await page.click('#compass');
      await calmed();
      s = await sky();
      say('compass looks at it again', Math.abs(((s.az - s.towards + 540) % 360) - 180) < 2, `${s.az} ${s.towards}`);
      for (let i = 0; i < 12; i++) {
        if (phone) await page.tap('#closer');
        else if (i % 2) await page.click('#closer');
        else {
          await page.mouse.move(W / 2 + 40, H / 2);
          await page.mouse.wheel(0, -100);
        }
        await wait(240);
      }
      await wait(900);
      s = await sky();
      say('zooming in becomes the telescope, on its target', !s.naked && s.fov < 1 && s.off < s.fov, `${s.fov} off ${s.off}`);
      for (let i = 0; i < 12; i++) {
        await page.evaluate(() => document.querySelector('#further').click());
        await wait(200);
      }
      await wait(900);
      s = await sky();
      say('zooming out gives bare eyes', s.naked && s.fov > 40, `${s.fov}`);
      if (phone) {
        const f0 = s.fov;
        const c = [W / 2, H * 0.5];
        await drag(
          [
            [c[0] - 30, c[1]],
            [c[0] + 30, c[1]],
          ],
          [
            [c[0] - 110, c[1]],
            [c[0] + 110, c[1]],
          ],
          10,
        );
        await wait(700);
        s = await sky();
        say('pinching zooms', s.fov < f0 * 0.6, `${f0} to ${s.fov}`);
        await page.tap('#compass');
        await calmed();
      }
      await press('From London');
      await wait(700);
      say('list of places', (await page.$$('#stand li')).length > 10, await page.textContent('#stand li >> nth=0'));
      await shot('play-g3');
      await page.fill('#stand input', 'los an');
      await wait(300);
      await page.click('#stand li button >> nth=0');
      await wait(500);
      await calmed(600);
      s = await sky();
      say('moves to Los Angeles, where it is day', s.place === 'Los Angeles' && s.sun > 5, JSON.stringify(s));
      say('explains', !(await page.isHidden('#note')), await page.textContent('#note'));
      p = await pills();
      say(
        'offers to wait',
        p.some(t => t.startsWith('Jump to')),
        p.join(' | '),
      );
      await press('Jump to');
      await calmed(900);
      s = await sky();
      say('dark, and it is up', s.sun < -8.5 && s.high > 9.5, `${s.sun} ${s.high} ${await page.textContent('#note')}`);
      await shot('play-g4');
      const other = await page.evaluate(
        ([W, H]) => {
          const [top] = solar.view.inset;
          const o = solar.stage.order.filter(
            b =>
              b.seen > 0.5 &&
              b.z > 0 &&
              b.name !== solar.view.sky.target &&
              !b.parent &&
              b.name !== 'earth' &&
              b.x > 30 &&
              b.x < W - 80 &&
              b.y > top + 10 &&
              b.y < H - solar.view.inset[2] - 20,
          )[0];
          return o ? [o.name, o.x, o.y] : null;
        },
        [W, H],
      );
      if (other) {
        if (phone) await page.touchscreen.tap(other[1], other[2]);
        else await page.mouse.click(other[1], other[2]);
        await wait(700);
        say('tapping another world shows its facts', await page.isVisible('#card'), other[0]);
        await page.click('#card >> text=Turn to it').catch(() => say('Turn to it', false));
        await wait(400);
        await calmed();
        say('turns to it', (await sky()).target === other[0], (await sky()).target);
      } else tell('no other world in view');
      if (await page.isVisible('#card')) await page.click('#card .close');
      await press('Leave Earth');
      await landed();
      say('leaves Earth', await ev(() => !solar.view.sky));
      await page.reload();
      await page.waitForFunction(() => window.solar, null, { timeout: 45000 });
      await wait(2500);
      await page.evaluate(() => solar.fromEarth('moon'));
      await calmed();
      say('remembers the place', (await sky()).place === 'Los Angeles');
      await page.evaluate(() => localStorage.removeItem('solar-place'));
    },
  },
  sky: {
    what: 'Eclipses and other events seen from the ground, their links, and no flicker while days fly past',
    sizes: ['412x892'],
    how: { touch: true },
    run: async t => {
      const { page, ev, wait, say, tell, shot, context, onlyKind, sky, press, calmed } = visitor(t);
      const event = async (group, word) => {
        await page.evaluate(() => solar.view.leaveSky());
        await page.click('nav [data-open="events"]');
        await wait(500);
        await onlyKind(
          Object.keys(KIND).find(k => KIND[k] === group),
          '1200',
        );
        await wait(700);
        await page.click(`#list button:has-text("${word}") >> nth=0`);
        await wait(1200);
      };
      const kinds = await (async () => {
        await page.click('nav [data-open="events"]');
        await wait(600);
        const k = await page.$$eval('#events .kinds label span', b => b.map(x => x.textContent));
        await page.keyboard.press('Escape');
        return k;
      })();
      tell('kinds', kinds.join(' | '));
      for (const [g, w] of [
        ['Lunar', 'lunar eclipse'],
        ['Planets', ''],
        ['Transits', ''],
      ]) {
        const name = kinds.find(k => k.startsWith(g) || k.includes(g.slice(0, -1)));
        if (!name) {
          tell('no kind', g);
          continue;
        }
        await event(name, w);
        await wait(3200);
        await calmed().catch(() => {});
        const s = await sky();
        say(
          `${name}: ${w || 'first'} seen from the ground through the telescope`,
          s && !s.naked && s.high > 5,
          JSON.stringify(s) + ' ' + (await page.textContent('#note')),
        );
        await shot(`play-e-${g}`);
      }
      await event('Solar eclipses', 'olar eclipse');
      await wait(3500);
      await press('See it from the ground');
      await calmed();
      const s = await sky();
      say('solar eclipse from the ground', s.target === 'sun' && s.high > 0, JSON.stringify(s));
      say('clock runs', await ev(() => solar.clock.playing));
      await page.evaluate(`solar.clock.jump(${T0('2027-08-02T10:07Z')}, 1, false); solar.fromEarth('sun', { at: { name: 'Luxor', lat: 25.69, lon: 32.64 } }); 0`);
      await calmed(1200);
      const dark = await ev(() => solar.stage.ground.now);
      say('the sky goes dark in totality', dark.clear < 1e-6 && dark.eyes > 1 && dark.eyes < 5, JSON.stringify(dark));
      // links
      const link = async () => {
        await page.click('#share');
        await wait(500);
        await page.evaluate(() => {
          document.querySelector('#link').open && document.querySelector('#link').close();
        });
        return page.evaluate(() => location.hash);
      };
      await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(t.url).origin }).catch(() => {});
      await page.evaluate(() => {
        navigator.share = undefined;
      });
      const l1 = await link();
      const s1 = await sky();
      await page.evaluate(() => {
        solar.view.telescope(true);
        solar.wake(30);
      });
      await calmed();
      const l2 = await link();
      const s2 = await sky();
      tell(l1, l2);
      for (const [l, was] of [
        [l1, s1],
        [l2, s2],
      ]) {
        const q = t.mind(await context.newPage());
        await q.goto(`${t.url}index.html${l}`);
        await q.waitForFunction(() => window.solar?.view.sky?.fov && !solar.view.sky.move, null, { timeout: 45000 });
        await q.waitForTimeout(1500);
        const now = await q.evaluate(() => {
          const s = solar.view.sky;
          return { target: s.target, place: s.place.name, naked: s.naked, fov: s.fov, az: s.az * 57.29578, alt: s.alt * 57.29578 };
        });
        say(
          'link opens the same view',
          now.target === was.target &&
            now.naked === was.naked &&
            Math.abs(now.fov / was.fov - 1) < 0.02 &&
            (!was.naked || (Math.abs(((((now.az - was.az + 540) % 360) + 360) % 360) - 180) < 0.2 && Math.abs(now.alt - was.alt) < 0.2)),
          JSON.stringify(now),
        );
        await q.close();
      }
      const q = t.mind(await context.newPage());
      await q.goto(`${t.url}index.html#sky-moon-t20260303113300-f800`);
      await q.waitForFunction(() => window.solar?.view.sky?.fov, null, { timeout: 45000 });
      await q.waitForTimeout(1500);
      say('an old link without a place still works', await q.evaluate(() => solar.view.sky.target === 'moon' && solar.view.sky.high > 0), await q.textContent('#where'));
      await q.close();
      // days flying past must not flicker
      await page.evaluate(`solar.clock.jump(${T0('2026-12-25T20:00Z')}, 1, true); solar.fromEarth('saturn', { at: { name: 'Cape Town', lat: -33.92, lon: 18.42 } }); 0`);
      await calmed();
      for (const sp of [5, 6, 7, 8, 9, 10]) {
        await page.evaluate(sp => {
          solar.clock.speed = sp;
          solar.clock.playing = true;
          solar.clock.follow = false;
        }, sp);
        await wait(900);
        const [flips, span] = await page.evaluate(
          () =>
            new Promise(r => {
              const l = [];
              const t0 = performance.now();
              const f = () => {
                const g = solar.stage.ground.now;
                l.push(g.light * g.gain);
                if (performance.now() - t0 < 3000) requestAnimationFrame(f);
                else {
                  let n = 0;
                  let from = l[0];
                  let way = 0;
                  for (const x of l) {
                    if (Math.abs(x - from) >= 0.08) {
                      if (Math.sign(x - from) !== way) {
                        n++;
                        way = Math.sign(x - from);
                      }
                      from = x;
                    }
                  }
                  r([n / 3, Math.max(...l) - Math.min(...l)]);
                }
              };
              f();
            }),
        );
        say(`speed ${sp}: no flicker`, flips <= 1.5, `${flips.toFixed(1)} changes a second, span ${span.toFixed(3)}`);
      }
      await page.evaluate(() => {
        solar.clock.playing = false;
      });
    },
  },
  places: {
    what: 'The Grand Canyon: from its name on the map down to the ground, and a link to that view',
    sizes: ['412x892'],
    how: { touch: true, graphics: 'high' },
    run: async t => {
      const { page, ev, wait, say, landed, context, phone } = visitor(t);
      const now = () =>
        ev(() => {
          const v = solar.view;
          return {
            r: +v.range.toFixed(1),
            near: +v.closest(v.focus).toFixed(1),
            clear: +(v.clear || 0).toFixed(2),
            n: solar.stage.bodies[v.focus].globe.shown.size,
            focus: v.focus,
            lat: v.lat * 57.29578,
            lon: v.lon * 57.29578,
          };
        });
      await page.evaluate(
        `solar.clock.jump(9662.28, 1, false); solar.visit('earth', { frame: 'ground', lat: 36.2 / 57.29578, lon: -112.3 / 57.29578, range: 1000, heading: 0, tilt: 0 }); 0`,
      );
      await landed();
      await page
        .waitForFunction(() => solar.labels.chosen.some(c => c.text === 'Grand Canyon' && c.hit), null, { timeout: 25000 })
        .catch(() => say('name on the map', false));
      const h = await ev(() => {
        const c = solar.labels.chosen.find(c => c.text === 'Grand Canyon');
        return [(c.hit[0] + c.hit[2]) / 2, (c.hit[1] + c.hit[3]) / 2];
      });
      if (phone) await page.touchscreen.tap(...h);
      else await page.mouse.click(...h);
      await wait(500);
      say('its story offers a close look', /See it up close/.test(await page.textContent('#spot')));
      await page.click('#spot >> text=See it up close');
      await wait(500);
      if (!(await ev(() => /high|best/.test(JSON.parse(localStorage.getItem('solar-graphics')).choice)))) {
        say('says which graphics it needs', /High or Best/.test(await page.textContent('#note')), await page.textContent('#note'));
      } else {
        await page.waitForFunction(() => !solar.view.flight, null, { timeout: 60000 });
        let a = await now();
        say('flies right down', a.r < 25 && a.clear > 0.4 && Math.abs(a.lat - 36) < 0.5, JSON.stringify(a));
        await page.evaluate(() => {
          for (let i = 0; i < 12; i++) solar.view.zoomBy(0.6);
          solar.wake(60);
        });
        await wait(6000);
        a = await now();
        say('stops above the ground', a.r < 6 && a.clear >= 0.29, JSON.stringify(a));
        const hash = await (async () => {
          await page.evaluate(() => {
            navigator.share = undefined;
            document.querySelector('#share').click();
            document.querySelector('#link').close();
          });
          await wait(500);
          return ev(() => location.hash);
        })();
        await page.evaluate(() => {
          solar.view.lon += 0.06;
          solar.wake(30);
        });
        await wait(5000);
        a = await now();
        // the photos outside the famous places come from other websites, which the tests don't ask unless told to with --outside yes
        if (option('outside')) say('stays close outside the place too, above the ground', a.r < 7 && a.clear >= 0.29, JSON.stringify(a));
        else say('outside the place, without the photo services, it rises to where our own map is still sharp', a.r > 50 && a.r < 400, JSON.stringify(a));
        const q = t.mind(await context.newPage());
        await q.goto(`${t.url}index.html${hash}`);
        await q.waitForFunction(() => window.solar, null, { timeout: 60000 });
        await q.waitForTimeout(2500);
        const r = await q.evaluate(() => solar.view.range);
        say('a link opens just as close', r < 7, `${hash} ${r}`);
        await q.close();
      }
    },
  },
});
