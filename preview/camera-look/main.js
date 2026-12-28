// Start-up, the frame loop, touch and mouse, and the glue between the picture and the buttons.
import { loadClock, civilJD, FIRST_YEAR, LAST_YEAR } from '../../js/time.js';
import { loadBasics, loadCentury, ready, position, orientation, radii, toLatLon, PLANETS, MOONS_OF, PARENT, AU } from '../../js/ephemeris.js';
import { WORLDS } from '../../js/worlds.js';
import { Clock, Ruler, clockWords } from '../../js/timeline.js';
import { loadEvents, loadNature, loadWorlds, loadFlights, loadVisitors, flightsOf, addStorms, join, NATURAL } from '../../js/events.js';
import { reader } from '../../js/speech.js';
import { $, el, glue, Card, dialogs, whereabouts, whereCraft } from '../../js/panels.js';
import { Sound } from '../../js/sound.js';
import { writeLink, readLink } from '../../js/link.js';
import { guestOf, meanRadius, widthWords, the, start as capital } from '../../js/swaps.js';
import { portrait, portraitOf, emblem, wanderer } from '../../js/portraits.js';
import { FLEET, VISITORS } from '../../js/flights.js';
import { homeTown, places, nameAt, inSky, crossing, nextGood, bestPlace, eclipsePlace, timeOfDay, wind } from '../../js/horizon.js';
import { uOf, tOf } from '../../js/storms.js';
import { Graphics, SAID, mood as moodOn } from '../../js/graphics.js';
import { feel, levels, closer, lean, twist, HOLD, SLIDE } from '../../js/feel.js';

const json = async url => { const r = await fetch(url); if (!r.ok) throw new Error(`${url} (${r.status})`); return r.json(); };
const bar = $('bar').firstElementChild, say = s => { $('start-more').textContent = s; };
let steps = 0; const TOTAL = 15, tick = () => { bar.style.width = `${Math.min(100, ++steps / TOTAL * 100)}%`; };
const got = p => p.then(v => { tick(); return v; });

async function start(saved = {}) {
  const [, , index, rings, stars, shapes, redspot, { Picture, STILL, nudgeOf }, { Tiles }, { Stage }, { View }, { Labels }] = await Promise.all([got(loadClock()), got(loadBasics()), got(json('maps/index.json')), got(json('data/rings.json')), got(json('data/stars.json')), got(json('data/shapes.json')), got(json('data/redspot.json')), got(import('../../js/render.js')), got(import('../../js/globe.js')), got(import('../../js/stage.js')), got(import('../../js/view.js')), got(import('../../js/labels.js'))]);
  const clock = new Clock(); if (saved.t) clock.jump(saved.t, saved.speed, saved.playing); else { const link = saved.view ? null : readLink(location.hash); if (link?.t !== undefined) clock.jump(link.t, 1, true); } await got(loadCentury(clock.t));

  const canvas = $('sky'), picture = new Picture(canvas), small = Math.min(innerWidth, innerHeight) < 600 || navigator.maxTouchPoints > 1;
  const tiles = new Tiles(picture.renderer, 'maps/', index, { anisotropy: picture.anisotropy, budget: small ? 230e6 : 520e6 }), stage = new Stage(picture, tiles, { index, rings, stars, shapes, redspot }); 
  // how finely to draw: chosen under Graphics and sound, or by timing this device
  const finely = how => { document.documentElement.classList.toggle('plain', !!how.plain); picture.rest(); picture.dots = how.dots; picture.least = how.least; picture.samples = how.samples; picture.quality = 1; tiles.budget = how.finest ? 1.1e9 : small ? 230e6 : 520e6; stage.sharpness = small && !how.finest ? .72 : 1; };
  const graphics = new Graphics(how => { finely(how); stage.restyle(how); layout(); wake(60); keeper?.more(); }, matchMedia('(pointer: coarse)').matches, () => picture.strength()); finely(graphics.how); stage.how = graphics.how; stage.placing = stage.findPlaces();
  stage.thrifty = small;    // phone pixels are too fine to need every last one, and phones have less memory
  /** The colour mood round a world: its own, or that of the world a spacecraft is at. A stand-in brings its own along. */
  const moodOf = name => { const b = stage.bodies[name]; return moodOn(b.type === 'craft' ? stage.bodies[b.ruler]?.as ?? b.ruler : b.as ?? name); }; graphics.onsee = () => wake(60);
  const view = new View(stage), labels = new Labels($('labels'), stage), card = new Card($('card')); let dirty = 3, still = 0, exposure = 1;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; stage.calm = calm;
  const wake = (n = 3) => { dirty = Math.max(dirty, n); still = 0; }; tiles.onchange = () => wake(26); tick();          // still: how many pictures in a row have shown the same thing
  // The rest arrives while the page is already in use. Each part stands on its own, so one that fails does not hold up the others.
  const late = (what, work) => work().then(() => { labels.at = 0; wake(26); }).catch(e => console.warn(`${what}:`, e.message));
  let boarding = null; const board = () => boarding ??= late('Spacecraft', async () => {
    const [{ Missions }, record, list] = await Promise.all([import('../../js/missions.js'), json('data/flights.json'), loadFlights().catch(e => { console.warn('Flights:', e.message); return []; })]); stage.missions = new Missions(stage, record, list); import('../../js/edges.js').then(({ Edges }) => { stage.edges = new Edges(stage); labels.at = 0; wake(20); }).catch(e => console.warn('Edges:', e.message)); stage.missions.onlaunch = () => { if (view.focus === 'earth' && !view.sky) sound.play('launch', { gain: .8 }); }; if (ready(clock.t)) stage.locate(clock.t, clock.rate, 0, view.wide); ruler.draw(true);
  });
  let manning = null; const man = () => manning ??= late('Satellites', async () => {
    const [{ Satellites }, record, sgp4] = await Promise.all([import('../../js/satellites.js'), json('data/satellites.json'), import('satellite.js')]); stage.craft = new Satellites(record, sgp4); if (options.swarms) swarm(); await board(); stage.missions?.adopt(stage.craft); if (ready(clock.t)) stage.locate(clock.t, clock.rate, 0, view.wide);
  });
  let roaming = null; const roam = () => roaming ??= late('Comets and asteroids', async () => { const [kit, record] = await Promise.all([import('../../js/visitors.js'), json('data/visitors.json'), board()]); stage.missions.enlist(record, kit); await loadVisitors().catch(e => console.warn('Comets:', e.message)); if (ready(clock.t)) stage.locate(clock.t, clock.rate, 0, view.wide); });
  /** Wait for the part of the page that this spacecraft, comet or asteroid comes with. */
  const crewed = id => VISITORS.has(id) ? roam() : FLEET.has(id) && (['iss', 'hubble', 'tiangong'].includes(id) ? man() : board());
  const arrive = async () => {
    const { Weather, makeFluff } = await import('../../js/weather.js'); stage.fluff = makeFluff(picture.renderer);
    await late('Moving clouds', async () => { if (!await Weather.able()) return; stage.weather = new Weather(picture.renderer, 'maps/', await json('data/clouds.json')); stage.weather.onchange = () => wake(26); });
    await board(); await roam();
    await late('Auroras', async () => { const [{ Aurora }, kp] = await Promise.all([import('../../js/aurora.js'), json('data/kp.json')]); stage.aurora = new Aurora(kp); });
    await late('Solar storms', async () => { const [{ SunLife }, record] = await Promise.all([import('../../js/sunlife.js'), json('data/sunstorms.json')]); stage.sunlife = new SunLife(record); stage.aurora?.remember(record.storms); stage.sunlife.onstart = () => { if (view.focus === 'sun' && !view.sky) sound.play('storm', { gain: .7 }); }; stage.onlife = () => { labels.at = 0; wake(26); }; join(stage.sunlife.events()); ruler.draw(true); });
    await late('Storms', async () => { const [{ Storms }, record] = await Promise.all([import('../../js/storms.js'), json('data/storms.json')]); stage.storms = new Storms(record); addStorms(stage.storms); ruler.draw(true); });
    await late('Natural events', async () => { const [{ Nature }] = await Promise.all([import('../../js/nature.js'), loadNature()]); stage.nature = new Nature(tiles); stage.nature.onstart = e => { if (view.focus === 'earth' && !view.sky) sound.play({ quake: 'quake', tsunami: 'quake', eruption: 'eruption', fireball: 'impact' }[e.kind], { gain: Math.min(1.1, .3 + e.said.weight * .16) }); }; ruler.draw(true); });
    await late('Other worlds', async () => { const [{ Elsewhere }] = await Promise.all([import('../../js/elsewhere.js'), loadWorlds()]); stage.elsewhere = new Elsewhere(tiles, t => stage.spotLongitude(t)); stage.elsewhere.onstart = (world, e) => { const kind = { 'comet impact': 'impact', 'impact flash': 'impact', hit: 'impact', quake: 'quake', eruption: 'eruption', 'dust storm': 'storm', 'Great White Spot': 'storm' }[e.what]; if (kind && view.focus === world && !view.sky) sound.play(kind, { gain: Math.min(1, .35 + e.said.weight * .13) }); }; ruler.draw(true); });
    await man();
  };
  // On its own address the page keeps its files on this device, so that it opens without internet. Inside claude.ai there is no room for that.
  let keeper = null; const keeps = window.top === window && 'serviceWorker' in navigator && 'caches' in window && !!crypto.subtle;
  arrive().catch(e => console.warn('Extras:', e.message)).then(() => keeps && setTimeout(async () => { try { const { Keeper } = await import('../../js/keep.js'); keeper = new Keeper(name => graphics.how.finest || !!graphics.how.far); globalThis.solar.keeper = keeper; await keeper.start(); } catch (e) { keeper = null; console.warn('Keeping files:', e.message); } }, 2500));

  // ---- sound: silent until the first tap, as browsers require, and off for good if muted at the top or switched off under Graphics and sound
  const sound = new Sound(); for (const kind of ['pointerup', 'touchend', 'keydown', 'click']) addEventListener(kind, () => sound.unlock(), { capture: true, passive: true });
  addEventListener('click', e => { if (e.target.closest?.('button, .switch')) sound.play('tap', { gain: .7 }); });

  // ---- what is on screen
  const options = { squeezed: false, enlarged: false, orbits: true, labels: true, places: true, stars: false, moons: true, clouds: 'real', stay: false, storms: true, nature: true, auroras: true, sunstorms: true, craft: true, swarms: false, probes: true, visitors: true, edge: true, oort: false, lamps: true, fill: false, film: false, ...(saved.options ?? {}) };
  const apply = () => { for (const k of ['squeezed', 'enlarged', 'orbits', 'moons', 'clouds', 'storms', 'nature', 'auroras', 'sunstorms', 'craft', 'swarms', 'probes', 'visitors', 'edge', 'oort', 'lamps', 'fill', 'film', 'stay']) stage.options[k] = options[k]; labels.show = { worlds: options.labels, places: options.places, stars: options.stars }; labels.at = 0; if (options.swarms) swarm(); wake(40); };
  const swarm = () => { if (stage.craft && !stage.craft.elements) json('data/swarms.json').then(d => { stage.craft.setSwarms(d); wake(8); }).catch(e => { options.swarms = false; apply(); note('The satellite swarms did not load. Check your connection and try again.'); console.warn(e); }); };
  const setOption = (k, v) => {
    options[k] = v; apply(); if (k === 'oort' && !stage.guests.sun) { if (v) visit('system', { range: Math.min(view.farthest, stage.reach(1e5 * AU) * 1.15 / Math.sin(Math.atan(view.half))) }); else if (view.focus === 'sun' && view.range > view.farthest) visit('system'); }                    // it is far bigger than all the rest: step back to it
    if (k !== 'squeezed') return; if (stage.huge) note('Distances stay real while something this big is here.'); else if (view.focus === 'sun') view.fly({ focus: 'sun' });
  }; apply();
  let noteTimer = 0; const note = (text, ms = 4200) => { const n = $('note'); clearTimeout(noteTimer); n.hidden = !text; n.textContent = text ?? ''; n.style.translate = '';
    if (text) { const side = $('tools').getBoundingClientRect(), over = n.getBoundingClientRect().right + 8 - side.left; if (side.width && over > 0) n.style.translate = `calc(-50% - ${over}px) 0`; }      // a wide one moves aside for the buttons
    covered(); if (text && ms) noteTimer = setTimeout(() => { n.hidden = true; covered(); }, ms); };
  const covered = () => labels.mind(['note', 'spot'].map($).filter(n => !n.hidden).map(n => n.getBoundingClientRect()));       // names stay out from under messages

  // ---- going places
  const awayFromSun = (w, base = w) => { const p = position(w, clock.t), s = position('sun', clock.t); return view.facing(base, [p[0] - s[0], p[1] - s[1], p[2] - s[2]]); }, fromSun = () => awayFromSun('earth', 'sun');                                                     // the side that faces Earth, where the spots were recorded
  const visit = (name, extra = {}, how) => { asking++; loose = false; closeSpot(); unchase(); sound.play('arrive', { gain: .7 }); labels.mark = extra.mark ?? null; view.fly({ focus: name === 'system' ? 'sun' : name, ...(name === 'sun' ? { range: view.framing('sun'), lon: view.clearSide('sun', fromSun()), lat: .1 } : {}), ...extra }, how); wide = name === 'system'; if (!$('card').hidden) { if (wide || picked && !roomy()) card.close(); else facts(view.focus); } refresh(); wake(); };
  /** Room for panels beside the picture? On a phone they cover it. */
  const roomy = () => innerWidth >= 720 && innerHeight > 520;
  /** The facts about something. Away from where the camera is they come as a preview, with a button to go there. */
  let picked = null; const facts = name => { const b = stage.chosen(name), sky = !!view.sky, here = sky ? view.sky.target : view.focus; picked = name !== here || name === 'sun' && wide && !sky ? name : null; labels.picked = picked; card.offer = picked ? { text: sky ? 'Turn to it' : 'Fly there', go: () => travel(name) } : null; card.swap = b.type === 'craft' ? null : { go: () => panels.swap.open(name), back: b.guest && { text: `Put ${the(nameOf(name))} back`, go: () => swapIn(name, null) } }; if (!roomy()) panels.layers.show(false); if (b.type === 'craft') card.board(b, stage, (q, t) => stage.missions.sure(q, t), showEvent); else card.open(name, b.guest); wake(); };
  /** Go to what was selected: fly there, or turn to it while looking from Earth. */
  const travel = name => { if (view.sky) { fromEarth(name, { at: view.sky.place, scope: !view.sky.naked }); if (!$('card').hidden) { if (roomy()) facts(name); else card.close(); } } else visit(name); };
  /** Go to a spacecraft: now if it is flying, or else at the best moment of its journey. */
  const aboard = async id => {
    const b = stage.missions.of[id]; if (b.sat) { if (!b.flight.flying(clock.t)) goTime(null); if (Math.abs(clock.speed) > 2) { clock.jump(clock.t, 2, true); ruler.fit(); } }          // a satellite is as it is now, and it takes only an hour and a half to go round
    if (b.flight.flying(clock.t) && (!b.visitor || stage.missions.awake(b))) { if (swapped().length) dress([]); stage.locate(clock.t, clock.rate, 0, view.wide); visit(id); return; }
    const best = b.c.best, near = flightsOf(id).filter(e => Math.abs(e.t - best) < 2).sort((p, q) => Math.abs(p.t - best) - Math.abs(q.t - best))[0]; if (near) showEvent(near); else showEvent({ t: best, kind: 'flight', what: 'milestone', craft: id, title: b.info.name, detail: b.info.about.replace(/\.$/, '') });
  };
  /** Its journey has not begun yet, or it is over: the camera goes back to the world that was near it. */
  const adrift = b => { if (b.visitor) { visit('system'); note(`The path of ${b.info.name} is not known for this date.`, 9000); return; } const t = clock.t, over = t > b.flight.from, end = over ? flightsOf(b.name).findLast(e => e.t <= t + .01 && (e.what === 'landing' || e.what === 'end')) : null, w = over ? b.flight.spells.at(-1).body : 'earth'; visit(end?.world ?? w, end?.place && end.world ? { frame: 'ground', lat: clampLat(end.place[0]) * RAD, lon: end.place[1] * RAD, range: view.body(end.world).R * (end.world === 'earth' ? .5 : .9), mark: { world: end.world, place: end.place, text: b.info.name } } : {}); note(end ? `${end.title}. ${end.detail}.` : over ? b.c.end ?? `${b.info.name}’s path ends here.` : `${b.info.name} had not lifted off yet.`, 9000); };
  const unchase = () => { chase = null; stage.marked = null; if (stage.missions) stage.missions.marked = null; };
  let wide = true, loose = false, standing = '', steady = null, eclipse = null, chase = null, waiting = false;                 // wide: looking at the whole system rather than at the Sun; loose: nothing is selected, though the camera still circles the last world
  // standing on Earth: at the place the visitor chose, or in the main city of their time zone
  let post = null, asking = 0; const town = async () => { if (!post) { try { post = JSON.parse(localStorage.getItem('solar-place')); } catch { /* nothing kept */ } if (typeof post?.lat !== 'number') post = await homeTown(); } return post; }, settleAt = p => { post = p; try { localStorage.setItem('solar-place', JSON.stringify(p)); } catch { /* not allowed here */ } };
  /** Look at something from the ground. at: from this place instead. fov: how much sky the telescope takes in. scope: look through the telescope at once; show: after a moment, once the sky around it has been seen. */
  const fromEarth = async (name, { at = null, show = false, quiet = false, ...how } = {}) => {
    const turn = ++asking; closeSpot(); labels.mark = null; if (!quiet) note(null); let place; try { place = at ?? await town(); } catch (e) { console.warn(e); note('The list of places did not load. Check your connection and try again.'); return; } if (turn !== asking) return;
    const first = !view.sky; if (first) sound.play('arrive', { gain: .6 }); unchase(); wide = loose = false; settle(); view.lookFromEarth(name, { ...how, place }); stripFor = null; refresh(); wake(60); if (show) setTimeout(() => { if (turn === asking && view.sky?.naked && mood() !== 'below') { view.telescope(true); refresh(); wake(); } }, calm ? 900 : 2600); else if (!quiet) setTimeout(() => { if (turn === asking && view.sky && $('note').hidden) explain(); }, 250);
  };
  /** Go to an event in the sky, at a place from which it can be seen. list: everything that must be up; dark: whether the sky must be dark. */
  const watch = async (e, name, { list = [name], dark = false, ...how } = {}) => {
    const turn = ++asking; let here, at; try { here = await town(); at = await bestPlace(list, e.t, here, dark); } catch (x) { console.warn(x); note('The list of places did not load. Check your connection and try again.'); return; } if (turn !== asking) return;
    fromEarth(name, { at, show: true, quiet: true, ...how }); note(`${e.title}. ${e.detail}.${at === here ? '' : ` Seen from ${at.name}, because it is out of sight in ${here.name}.`}`, 10000);
  };
  /** Can it be seen right now? below: under the horizon; low: so near it that the hills may hide it; daylight: hidden by the blue sky; faint: too faint for bare eyes. */
  const mood = () => {
    const s = view.sky, g = stage.ground?.now; if (!s || s.high === undefined || !g) return ''; const b = stage.bodies[s.target]; if (s.high < -.25) return 'below'; if (s.high < 2) return 'low'; if (s.target === 'sun' || s.target === 'moon' || b.type === 'star') return 'fine'; const mag = b.visitor ? 3 : stage.magnitude(b); return mag > g.eyes + .4 ? g.sunHigh > -9 ? 'daylight' : 'faint' : 'fine';
  };
  /** Where something is at any time: by name, or for a comet by its path. */
  const placeOf = name => { const b = stage.bodies[name]; if (b.type !== 'craft') return name; return t => { const s = b.flight.spell(t), p = position(s.body, t), q = b.flight.state(t); return [p[0] + q[0], p[1] + q[1], p[2] + q[2]]; }; };
  /** Say why something cannot be seen from here. */
  const explain = () => {
    const s = view.sky, how = mood(), name = the(stage.chosen(s.target).info.name), it = capital(name), at = s.place.name; if (how === 'below') { const t = crossing(placeOf(s.target), clock.t, s, true); note(`${it} is below the horizon in ${at}. ${t ? `It rises at ${clockWords(t).hour}.` : 'It does not rise there today.'}`, 9000); }
    else if (how === 'low') note(`${it} is very low in ${at}, so the hills may hide it.`, 8000); else if (how === 'daylight') note(`It is day in ${at}, so the blue sky hides ${name}.`, 8000); else if (how === 'faint') note(`${it} is too faint for bare eyes. The telescope shows it.`, 8000);
  };
  /** Move time on to when it can be seen well from here. */
  const waitForIt = () => {
    const s = view.sky, t = nextGood(placeOf(s.target), clock.t, s); if (!t) { note(`${capital(the(stage.chosen(s.target).info.name))} cannot be seen well from ${s.place.name} in the next 500 days.`, 8000); return; }
    sound.play('jump', { gain: .7 }); clock.jump(t, 1, clock.playing); settle(); ruler.fit(); view.lookAgain(); const q = inSky(placeOf(s.target), t, s.lat, s.lon), w = clockWords(t); note(`${w.day}, ${w.hour}: ${the(stage.chosen(s.target).info.name)} is ${Math.round(q.high)}° up in the ${wind(q.az)}.`, 9000); refresh(); wake(60);
  };
  const goTime = t => { sound.play('jump', { gain: .7 }); if (t === null) clock.goNow(); else clock.jump(t); if (view.sky && ready(clock.t)) { settle(); view.lookAgain(); } wake(); refresh(); };
  /** Let go of the world in the middle: its name, its buttons and its facts go, and the camera stays where it is. */
  const letGo = () => { if (view.sky) { const name = view.sky.target; view.leaveSky(); visit(name); return; } unchase(); closeSpot(); asking++; loose = true; if (!$('card').hidden) card.close(); refresh(); wake(); };
  const hold = name => { loose = false; refresh(); facts(name); };
  /** After a jump in time: put the worlds in their new places at once, so that a flight aims for the sunlit side as it is then. */
  const settle = () => { if (ready(clock.t)) stage.locate(clock.t, clock.rate, 0, view.wide); };
  /** Go to an event, once the planets' places for that century are here. */
  const showEvent = async e => {
    if (!ready(e.t - 12) || !ready(e.t + 12)) { note('Loading that century…', 0); try { await loadCentury(e.t - 12); await loadCentury(e.t + 12); note(null); } catch { note('That century did not load. Check your connection and try again.'); return; } } eventNow(e);
  };
  const eventNow = e => {
    if (swapped().length) dress([]);                   // events happened to the real worlds
    const r = e.row, set = (t, speed, play = true) => { clock.jump(t, speed, play); settle(); ruler.fit(); sound.play(e.kind === 'solar' || e.kind === 'lunar' ? 'eclipse' : 'jump', { gain: .8 }); };
    if (e.kind === 'solar') { set(e.t - 50 / 1440, 3); const [lat, lon] = e.place; visit('earth', { frame: 'ground', lat: clampLat(lat) * RAD, lon: lon * RAD, range: view.body('earth').R * 1.9, mark: { world: 'earth', place: e.place, text: 'Greatest eclipse' } }); note(`${e.title}. ${e.detail}.`, 9000); eclipse = e; }
    else if (e.kind === 'lunar') { set(e.t - 110 / 1440, 3); watch(e, 'moon'); }
    else if (e.kind === 'transit') { set(e.t - r[3] / 48, 3); watch(e, 'sun'); }
    else if (e.kind === 'pair') { set(e.t, 1, false); watch(e, r[2] === 'jupiter' ? 'jupiter' : r[3], { list: [r[2], r[3]], dark: true, fov: Math.max(.35, r[4] / 60 * 3.2) }); }
    else if (e.kind === 'gathering') { set(e.t, 1, false); watch(e, 'jupiter', { list: ['mercury', 'venus', 'mars', 'jupiter', 'saturn'], dark: true, fov: Math.min(68, r[2] * 2.1) }); }
    else if (e.kind === 'rings') { set(e.t, 1, false); watch(e, 'saturn', { dark: true }); }
    else if (e.kind === 'phase') { set(e.t, 1, false); watch(e, 'moon'); }
    else if (e.kind === 'storm') { const i = r[2], tr = stage.storms.track(i); set(Math.max(e.t - 2, tOf(tr.u0 + .1)), 5); const s = stage.storms.state(i, uOf(clock.t)); visit('earth', { frame: 'ground', lat: s.lat * RAD, lon: s.lon * RAD, range: 4600, heading: 0, tilt: 0 }); chase = i; note(`${e.title}. ${e.detail}.`, 9000); }
    else if (e.kind === 'flare') { set(e.t - 14 / 1440, 2); const b = stage.sunlife.flares.find(f => tOf(f[0]) === e.t); visit('sun', b && b[2] !== null ? { ...stage.sunlife.lookAt(b), heading: 0, tilt: 0 } : {}); note(`${e.title}. ${e.detail}.`, 10000); }
    else if (e.kind === 'solarstorm') { set(e.t - (e.loose ? 0 : .35), e.loose ? 3 : 4); visit('earth', { frame: 'space', lon: awayFromSun('earth') + .9, lat: 58 * RAD, range: view.body('earth').R * 4.6 }); note(`${e.title}. ${e.detail}.`, 10000); }
    else if (NATURAL.has(e.kind)) {
      const sea = r.wave ?? (e.kind === 'tsunami' ? r : null), wide = sea?.map !== undefined, [lead, speed] = e.loose ? [0, 3] : e.kind === 'fireball' ? [7 / 86400, 1] : e.kind === 'eruption' ? [.15, 4] : wide ? [50 / 1440, 3] : e.kind === 'notable' || e.kind === 'meteors' ? [0, 1] : [5 / 1440, 2]; set(e.t - lead, speed, e.kind !== 'notable' || !e.loose);
      visit('earth', e.place ? { frame: 'ground', lat: clampLat(e.place[0]) * RAD, lon: e.place[1] * RAD, range: e.kind === 'fireball' ? 1100 : wide ? 11000 : e.kind === 'eruption' ? 2400 : e.kind === 'notable' ? 6000 : 4200, heading: 0, tilt: 0 } : {}); note(`${e.title}. ${e.detail}.`, 10000);
    }
    else if (e.kind === 'world') elsewhere(e, set);
    else if (e.kind === 'flight') flight(e, set);
    else { set(e.t, 1, false); visit('earth'); note(`${e.title}. ${e.detail}.`, 9000); }
    wake(); refresh();
  };
  /** Go to a launch, a flyby or a landing: above the place where it happened, or else beside the craft where its path is known. Time waits until the camera is there. */
  const OVERLOOK = { earth: 2400, moon: 300, mars: 700, mercury: 700, venus: 2200, titan: 1300 };
  const flight = (e, set) => {
    const m = stage.missions, b = m?.of[e.craft], w = e.world && stage.bodies[e.world] ? e.world : null, says = () => { waiting = true; note(`${e.title}. ${e.detail}.`, 12000); }, name = b?.info.name ?? e.mission;
    if (e.what === 'launch' && e.place) {                    // from the south for one that heads east: it climbs from left to right
      set(e.t - (e.loose ? 0 : 5 / 86400), e.loose ? 1 : 2, !e.loose); visit('earth', { frame: 'ground', lat: clampLat(e.place[0]) * RAD, lon: e.place[1] * RAD, range: 850, heading: m && !e.loose ? m.heads(e) - Math.PI / 2 : 0, tilt: 1.02, mark: { world: 'earth', place: e.place, text: e.site || e.mission } }); if (m && !e.loose) chase = { launch: e }; says(); return;
    }
    if (w && e.place) {                    // on the ground: the last minutes of the way down, where they are known
      const down = b && !e.loose && (e.what === 'landing' || e.what === 'end') && Math.abs(e.t - b.flight.at.at(-1)) < .2, far = OVERLOOK[w] ?? view.body(w).R * .9; set(e.t - (e.loose ? 0 : down ? 360 : 20) / 86400, down ? 2 : 1, !e.loose); if (WORLDS[w].under) stage.setUnder(w, e.what === 'landing');
      visit(w, { frame: 'ground', lat: clampLat(e.place[0]) * RAD, lon: e.place[1] * RAD, range: far * (down ? 1.5 : 1), heading: 0, tilt: w === 'earth' ? 0 : .55, mark: { world: w, place: e.place, text: e.what === 'landing' && w !== 'earth' ? name : e.site || name } }); says(); return;
    }
    if (b?.flight.flying(e.t) || b && e.what !== 'launch' && Math.abs(e.t - b.flight.at.at(-1)) < .2) {
      const f = b.flight, t = Math.min(e.t, f.at.at(-1) - 1e-4), s = f.spell(t), S = f.state(t, new Float64Array(6), s), slow = Math.hypot(S[0], S[1], S[2]) / Math.hypot(S[3], S[4], S[5]), back = /Earthrise|Pale Blue Dot/.test(e.title), rise = back && s.body !== 'sun', pass = s.body === 'sun' ? 86400 : slow, last = e.what === 'end', lead = rise ? 240 : Math.min(last ? Math.min(pass, 1500) : e.what === 'milestone' && s.body === 'sun' ? 0 : pass * 1.6, (t - f.from) * 86400 * .5), pace = [60, 600, 3600, 21600, 86400].reduce((p, q, i) => Math.abs(Math.log(q / (lead / 6 || 3600))) < Math.abs(Math.log(p[0] / (lead / 6 || 3600))) ? [q, i + 2] : p, [1, 1])[1];
      set(e.loose ? t : t - lead / 86400, e.loose ? b.visitor ? 5 : 1 : pace, b.visitor || !e.loose); if (back) { stage.locate(clock.t, clock.rate, 0, 0); visit(e.craft, { ...view.upright(e.craft, m.look(e.craft, true)), fixed: true }); } else visit(e.craft); says(); return;                    // looking back to Earth, the camera keeps facing that way
    }
    set(e.t - (e.loose || !w ? 0 : 20 / 86400), 1, !e.loose); visit(w ?? (e.what === 'crew' || e.what === 'launch' ? 'earth' : 'system')); says();
  };
  /** Go to something that happened on another world, on its daylight side where the date leaves room for that. */
  const elsewhere = (e, set) => {
    const { world: w, what } = e, R = view.body(w).R, blurred = [.06, .55, 16, 40][e.loose];
    const noon = (lon, t) => { const sunny = q => { const M = orientation(w, q), a = position(w, q), b = position('sun', q), v = [0, 1, 2].map(i => b[i] - a[i]); return Math.atan2(M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[0] * v[0] + M[1] * v[1] + M[2] * v[2]); }, near = x => x - 2 * Math.PI * Math.round(x / 2 / Math.PI), dt = near(lon * RAD + .5 - sunny(t)) / (near(sunny(t + .01) - sunny(t)) / .01); return Math.abs(dt) <= blurred ? t + dt : t; };
    const [lead, speed] = { 'comet impact': [4 / 1440, 2], 'impact scar': [0, 3], 'impact flash': [7 / 86400, 1], 'dust storm': [5, 7], 'Great White Spot': [2, 7], 'storm growth': [0, 6], quake: [3 / 86400, 1], hit: [5 / 86400, 1], 'dark spot': [0, 3], 'bright cloud': [0, 3], thunderstorm: [0, 3], 'bright storm': [0, 3], 'comet flyby': [.02, 3] }[what] ?? [0, 1];
    const under = WORLDS[w].under && !/haze|dust/.test(what); if (WORLDS[w].under) stage.setUnder(w, !!under && e.place !== undefined); let lat = e.place?.[0], lon = e.place?.[1], t = e.t; if (lat !== undefined && lon === null) lon = 0; const local = () => stage.elsewhere?.lonAt(w, lon, clock.t) ?? lon;
    if (lat !== undefined && Math.abs(lat) < 85) t = noon(w === 'jupiter' ? e.place[1] ?? 0 : lon, t); set(t - lead, speed);
    const to = what === 'plume' || what === 'haze' ? { frame: 'space', lon: awayFromSun(w) + 1.02, lat: -.16, range: R * 2.6 } : lat === undefined || Math.abs(lat) > 85 ? {} : { frame: 'ground', lat: clampLat(lat * (what === 'dust storm' || w === 'saturn' ? .55 : .8)) * RAD, lon: (local() + (what === 'eruption' || what === 'geyser' ? 44 : 0)) * RAD, range: R * ({ 'dust storm': 2.3, 'Great White Spot': 2.4, 'comet impact': 1.7, quake: 1.6, hit: 1.2, eruption: 2 }[what] ?? 1.7) };
    visit(w, { ...to, heading: 0, tilt: 0 }); note(`${e.title}. ${e.detail}.`, 10000);
  };
  const RAD = Math.PI / 180, clampLat = v => Math.max(-86, Math.min(86, v));

  // ---- links that reopen this exact moment and view
  let own = location.hash; const homeLink = () => window.top === window ? location.href.split('#')[0] : document.querySelector('link[rel=canonical]')?.href;      // inside claude.ai the page cannot see its own address
  const share = () => { const at = homeLink(); if (!at) return null; const home = view.sky ? view.sky.target : view.focus; own = '#' + writeLink({ t: clock.t, wide, options, view, under: stage.chosen(home).under, swaps: swapped() }); location.hash = own; return at + own; };
  const follow = async (link, glide = true) => { loose = false;
    if (FLEET.has(link.world) || VISITORS.has(link.world)) { await crewed(link.world); if (!stage.missions?.of[link.world]?.flight.flying(link.t ?? clock.t)) { link.world = 'sun'; link.wide = true; link.view = {}; } }
    if (link.swaps.length || swapped().length) await dress(link.swaps); if (link.t !== undefined) { clock.jump(link.t, 1, true); settle(); } Object.assign(options, link.options); apply(); if (WORLDS[link.world]?.under) stage.setUnder(link.world, link.under); closeSpot(); labels.mark = null; note(null);
    if (link.sky) { const [la, lo] = link.place ?? [], at = link.place ? { name: await nameAt(la, lo).catch(() => 'Earth'), lat: la, lon: lo } : await town().then(p => bestPlace([placeOf(link.world)], clock.t, p, false)).catch(() => ({ name: 'Greenwich', lat: 51.48, lon: 0 })); await fromEarth(link.world, { at, fov: link.fov ?? null, scope: link.az === undefined, az: link.az ?? null, alt: link.alt ?? null, slip: link.slip }); if (link.az !== undefined && link.fov) view.sky.fov = link.fov; }
    else {
      if (!glide) { view.flight = null; Object.assign(view, view.welcome(link.world)); wide = link.wide; refresh(); layout(); }                    // the buttons for this world take up room, so put them there before measuring how much is left
      await Promise.all([stage.finding, stage.placing]);                              // the finest maps let the camera come closer, so wait to hear whether they are there
      const to = { ...view.welcome(link.world), ...link.view }; if (link.world === 'sun' && !link.wide && !link.view.range) to.range = view.framing('sun'); if (link.half > view.half) to.range *= link.half / view.half; to.range = Math.max(view.closest(link.world, ...(to.frame === 'ground' ? [view.latFrom(link.world, to.lat, true) / RAD, to.lon / RAD] : [])), Math.min(view.farthest, to.range)); wide = link.wide; view.leaveSky(); if (glide) view.fly(to); else { view.flight = null; Object.assign(view, to); } view.drift = 0; }
    refresh(); wake(60);
  };
  addEventListener('hashchange', () => { if (location.hash === own) return; own = location.hash; const link = readLink(own); if (link) follow(link); });

  // ---- stand-ins: any world can be swapped for something else, to compare their sizes
  const swapped = () => Object.entries(stage.guests).map(([place, b]) => [place, b.guest.key]), nameOf = place => WORLDS[place].name;
  /** Put exactly these stand-ins in place, as [place, key], and every other world back. */
  const dress = list => {
    const put = () => { for (const [place] of swapped()) if (!list.some(s => s[0] === place)) stage.swap(place, null, false); for (const [place, key] of list) stage.swap(place, guestOf(key), false); stripFor = null; if (ready(clock.t)) stage.locate(clock.t, clock.rate, 0, view.wide); refresh(); wake(60); };
    if (!stage.hole && list.some(s => guestOf(s[1])?.type === 'hole')) return stage.addHole().then(put, e => { console.warn(e); note('The black hole did not load. Check your connection and try again.'); }); put();
  };
  const gapBetween = (a, b) => { const p = position(a, clock.t), q = position(b, clock.t); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
  /** Is a world inside one of the giants? */
  const covers = (g, place, n) => n !== place && gapBetween(place, n) < g.radii[0] * (g.type === 'hole' ? .81 : 1), buried = n => Object.entries(stage.guests).some(([place, b]) => covers(b.guest, place, n));
  /** Can Earth see it? Not with something else in Earth's place, or from inside a giant. */
  const inSight = n => n !== 'earth' && (stage.bodies[n].type !== 'craft' || stage.bodies[n].visitor && stage.missions.breadth(stage.bodies[n]) > 0) && !stage.guests.earth && !buried('earth');
  const swapIn = async (place, key) => {
    const g = key ? guestOf(key) : null, fromHere = view.sky?.target === place, whole = view.focus === 'sun' && wide && !view.sky;
    if (g?.type === 'hole' && !stage.hole) { note('Fetching the black hole…', 0); try { await stage.addHole(); note(null); } catch (e) { console.warn(e); note('The black hole did not load. Check your connection and try again.'); return; } }
    const here = place === view.focus && !view.sky && !loose, shown = !$('card').hidden && (picked ?? view.focus) === place, swap = () => { stage.swap(place, g, !calm); stage.locate(clock.t, clock.rate, 0, view.wide); }; if (place === view.focus && !here) view.stay(swap); else swap(); stripFor = null; settle();
    // the camera and what is selected stay as they are. Only what is in the middle is framed anew, as its size may be quite another, and nobody can stand on an Earth that is gone
    if (fromHere && inSight(place)) fromEarth(place, { at: view.sky.place, scope: !view.sky.naked }); else if (view.sky && (stage.guests.earth || buried('earth') || fromHere)) visit(view.sky.target); else if (here) visit(whole ? 'system' : place, {}, { anew: true }); else { sound.play('arrive', { gain: .5 }); if (shown) facts(place); refresh(); wake(60); }
    note(g ? tale(place, g, here || fromHere) : null, 9000); words();
  };
  /** What to say when a stand-in arrives. */
  const tale = (place, g, close = true) => {
    const all = ['sun', ...PLANETS].filter(n => n !== place), inside = all.filter(n => covers(g, place, n)).map(n => the(nameOf(n))), rule = 'Only size is compared: orbits and sunlight stay as they were.', name = capital(the(g.name));
    if (inside.length) return `${name} is so big that ${inside.length === all.length ? place === 'sun' ? 'every planet is' : 'the Sun and every other planet are' : inside.length === 1 ? `${inside[0]} is` : `${inside.slice(0, -1).join(', ')} and ${inside.at(-1)} are`} inside ${g.type === 'hole' ? 'its shadow' : 'it'}. ${rule}`; if (!close) return `${name} is now in ${the(nameOf(place))}’s place. ${rule}`;
    return meanRadius(g.radii) / meanRadius(radii(place)) < .02 ? `Beside ${the(nameOf(place))}, ${the(g.name)} is too small to see. Tap “Go closer” to find it.` : rule;
  };
  /** Is the camera so close to a small stand-in that the world it replaced no longer fits the picture? Null when that makes no difference. */
  const near = name => { const b = stage.chosen(name); if (!b.guest) return null; const a = view.framing(name, true), c = view.framing(name); return c / a < 2 ? null : view.range + b.R < Math.sqrt(a * c); };
  stage.ontuck = g => note(`${capital(the(g.info.name))} is hidden while you are inside it.`, 6000);

  // ---- buttons
  /** What the controls do from where the camera is now, for the sliders in the settings: how much closer a click of the wheel and a press of the button get, and what a drag of 100 pixels turns. */
  const reach = () => { const sky = !!view.sky, far = view.range, world = view.reach.flat ? 'the whole plan' : the(stage.chosen(view.focus).info.name); return { sky, world, click: far * (1 - closer(levels(100))), press: far * (1 - closer(1)), times: 1 / closer(levels(100)), ...view.reach }; };
  const panels = dialogs({ go: goTime, showEvent, clock, options, setOption, sound, graphics, feel, reach, finest: () => stage.finest, swaps: { now: swapped, put: swapIn, picture: g => portraitOf(g, index) }, fleet: { go: aboard, list: roster }, wild: { go: aboard, list: strays }, stand: { list: places, town: homeTown, now: () => view.sky?.place, go: p => { settleAt(p); fromEarth(view.sky.target, { at: p, scope: !view.sky.naked }); } }, keep: keeps ? () => keeper : null }); for (const b of document.querySelectorAll('[data-open]')) b.addEventListener('click', () => panels[b.dataset.open].open());
  // without internet a sign says so. It can be put away, and comes back with the next cut
  { const cut = $('cut'); let away = false; const line = () => { const off = navigator.onLine === false; if (!off) away = false; cut.hidden = !off || away; mind(); wake(30); }; cut.lastElementChild.onclick = () => { away = true; line(); }; addEventListener('online', line); addEventListener('offline', line); setTimeout(line); }
  $('layered').onclick = () => panels.layers.show(); panels.layers.onchange = on => { $('layered').setAttribute('aria-expanded', String(on)); if (on && !roomy() && !$('card').hidden) card.close(); layout(); wake(); };
  const hush = () => { const off = sound.silent, b = $('mute'); b.setAttribute('aria-pressed', String(off)); b.setAttribute('aria-label', off ? 'Sound is off. Turn it on' : 'Mute'); b.title = off ? 'Turn the sound on (M)' : 'Mute (M)'; }, mute = () => { if (!sound.silent) sound.setMuted(true); else if (sound.music || sound.effects) sound.setMuted(false); else { sound.setMusic(true); sound.setEffects(true); } }; sound.onswitch = () => { hush(); if (sound.muted) reader.stop(); }; hush(); $('mute').onclick = mute; card.aloud = { muted: () => sound.muted, starts: () => sound.hush(true), ends: () => sound.hush(false) };
  /** A link to exactly this view, in a little window above the button. */
  $('share').hidden = !homeLink(); $('share').onclick = () => { panels.link.text = share(); $('link').style.setProperty('--at', `${Math.max(20, Math.round(innerWidth - $('share').getBoundingClientRect().right - 6))}px`); panels.link.open(); };
  $('slower').onclick = () => { clock.slower(); ruler.fit(); refresh(); wake(); }; $('faster').onclick = () => { clock.faster(); ruler.fit(); refresh(); wake(); }; $('toggle').onclick = () => { clock.playing = !clock.playing; refresh(); wake(); }; $('now').onclick = () => { clock.goNow(); if (view.sky && ready(clock.t)) { settle(); view.lookAgain(); } refresh(); wake(); }; $('compass').onclick = () => { view.level(); wake(); }; $('leave').onclick = letGo;
  const closing = dt => view.zoomBy(closer(HOLD * dt)), opening = dt => view.zoomBy(closer(-HOLD * dt));                    // while a button or key is held down
  let spanWords = 0; const zoomTime = level => { ruler.level = level; $('speed').textContent = `${ruler.words} across`; clearTimeout(spanWords); spanWords = setTimeout(() => { spanWords = 0; refresh(); }, 1400); wake(); };
  for (const [id, step, hold] of [['closer', () => zoom(closer(1)), closing], ['further', () => zoom(closer(-1)), opening], ['finer', () => zoomTime(ruler.level + .04), dt => zoomTime(ruler.level + .2 * dt)], ['wider', () => zoomTime(ruler.level - .04), dt => zoomTime(ruler.level - .2 * dt)]]) {           // a click zooms one step, holding it down keeps going
    const b = $(id); let timer = 0, long = false; const stop = () => { clearTimeout(timer); if (steady === hold) steady = null; }; b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); long = false; clearTimeout(timer); timer = setTimeout(() => { long = true; steady = hold; wake(); }, 260); });
    for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(kind, stop); b.addEventListener('contextmenu', e => e.preventDefault()); b.addEventListener('click', () => { if (long) long = false; else step(); });
  }
  clock.onend = () => { note(`JPL’s DE440 runs from ${FIRST_YEAR} to ${LAST_YEAR}, so this is as far as the timeline goes.`, 7000); refresh(); };
  const ruler = new Ruler($('ruler'), clock, { onscrub: () => { wake(); refresh(); }, onpick: showEvent, onspan: () => { $('span').value = Math.round(ruler.level * 1000); $('span').setAttribute('aria-valuetext', `${ruler.words} across`); wake(); } });
  $('span').addEventListener('input', e => zoomTime(e.target.value / 1000)); card.onchange = on => { if (!on) { picked = null; labels.picked = null; } layout(); refresh(); wake(); };

  const chips = $('worlds'), thumbs = new Map(); const chip = (name, label, little) => { const g = stage.guests[name]?.guest, id = g ? `${name}=${g.key}` : name, c = thumbs.get(id) ?? thumbs.set(id, g ? portraitOf(g, index) : portrait(name, index)).get(id), b = el('button', { type: 'button', class: (little ? 'small' : '') + (g ? ' guest' : ''), 'aria-label': g ? `${g.name}, in ${the(nameOf(name))}’s place` : null, onclick: () => visit(name) }, c, g ? g.name : label); b.dataset.world = name; return b; };
  const fly = () => { const b = el('button', { type: 'button', onclick: () => { man(); panels.fleet.open(); } }, emblem(), 'Spacecraft'); b.dataset.world = 'fleet'; return b; }, stray = () => { const b = el('button', { type: 'button', onclick: () => { roam(); panels.wild.open(); } }, wanderer(), 'Comets'); b.dataset.world = 'wild'; return b; };
  /** The moons of a planet share a box beside it, with a soft tip that points at the planet and a line on the edge that says whose they are. Only one moon is shown of Neptune and of Pluto, though they have more. */
  let family = null; const kin = p => { const moons = MOONS_OF[p], name = WORLDS[p].name, said = el('span', { class: 'whose', id: 'whose', text: moons.length > 1 ? `${name}’s moons` : p === 'earth' ? 'Earth’s moon' : `A moon of ${name}` }), edge = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); edge.setAttribute('aria-hidden', 'true'); edge.append(document.createElementNS('http://www.w3.org/2000/svg', 'path')); family = el('div', { class: 'family', role: 'group', 'aria-labelledby': 'whose' }, said, ...moons.map(m => chip(m, WORLDS[m].name, true))); family.append(edge); return [chip(p, name), family]; };
  /** Draw the box in one line with its tip. */
  const outline = () => {
    if (!family?.isConnected) return; family.style.minWidth = `${family.firstChild.offsetWidth + 26}px`; const q = family.previousElementSibling.firstChild.getBoundingClientRect(), b = family.getBoundingClientRect(); if (!b.width) return; const w = b.width - .5, h = b.height - .5, m = q.top + q.height / 2 - b.top, e = q.right - b.left + 4, r = Math.min(20, m - 14);
    family.lastChild.firstChild.setAttribute('d', `M${r} .5H${w - r}A${r} ${r} 0 0 1 ${w} ${r}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 .5 ${h - r}V${m + 14}C.5 ${m + 8} ${e + 5} ${m + 5} ${e + 1.5} ${m + 2}Q${e - .5} ${m} ${e + 1.5} ${m - 2}C${e + 5} ${m - 5} .5 ${m - 8} .5 ${m - 14}V${r}A${r} ${r} 0 0 1 ${r} .5Z`); centre();
  };
  /** The words stay in the middle of the part of the box that can be seen. */
  const centre = () => { if (!family?.isConnected) return; const a = chips.getBoundingClientRect(), b = family.getBoundingClientRect(), said = family.firstChild, half = said.offsetWidth / 2 + 13, x = (Math.max(a.left + 12, b.left) + Math.min(a.right - 12, b.right)) / 2 - b.left; said.style.left = `${Math.min(Math.max(x, Math.min(half, b.width / 2)), Math.max(b.width - half, b.width / 2)).toFixed(1)}px`; };
  chips.addEventListener('scroll', centre, { passive: true }); new ResizeObserver(outline).observe(chips); document.fonts?.ready.then(outline);
  let stripFor = null; const strip = () => { const home = view.sky ? view.sky.target : view.focus, sailing = stage.bodies[home].type === 'craft', sys = stage.bodies[home].system, free = loose && !view.sky, key = MOONS_OF[sys] && !free ? sys : ''; if (key !== stripFor) { stripFor = key; chips.replaceChildren(chip('system', 'All'), fly(), stray(), chip('sun', 'Sun'), ...PLANETS.flatMap(p => p === key ? kin(p) : [chip(p, WORLDS[p].name)])); if (!key) family = null; outline(); } const on = free ? null : home === 'sun' && wide && !view.sky ? 'system' : sailing ? stage.bodies[home].visitor ? 'wild' : 'fleet' : home; for (const b of chips.querySelectorAll('button')) { const is = b.dataset.world === on; if (is !== (b.getAttribute('aria-current') === 'true')) { b.setAttribute('aria-current', String(is)); if (is) { const a = chips.getBoundingClientRect(), c = b.getBoundingClientRect(), x = c.left - a.left + chips.scrollLeft, span = on === key && family ? family.getBoundingClientRect().right - c.left : c.width; chips.scrollTo({ left: span > a.width - 90 ? x - 74 : x - (a.width - span) / 2 }); centre(); } } } };

  // ---- words around the picture
  let acts = '', seeing = ''; function refresh() {
    const home = view.sky ? view.sky.target : view.focus, whole = home === 'sun' && wide && !view.sky, b = stage.chosen(home), g = b.guest, w = b.info, many = swapped(), free = loose && !view.sky && !whole; $('name').textContent = whole || free ? 'Solar system' : w.name; $('leave').hidden = whole || free; labels.whole = whole; strip();
    $('toggle').classList.toggle('on', clock.playing); $('toggle').setAttribute('aria-label', clock.playing ? 'Pause' : 'Play'); if (!spanWords) $('speed').textContent = clock.playing ? clock.words : 'Paused'; $('now').hidden = clock.live; $('slower').disabled = clock.speed <= -10; $('faster').disabled = clock.speed >= 10;
    const dark = eclipse && Math.abs(clock.t - eclipse.t) < .14 && !view.sky && home === 'earth' && !many.length, close = whole || view.sky ? null : near(home), visible = inSight(home), sky = view.sky, how = seeing = mood(), key = [home, whole, free, sky && [sky.naked, sky.place.name, how].join(), b.under, !$('card').hidden && !picked, dark, many.join(), close, visible, options.film].join(); if (key !== acts) {
      acts = key; const pills = [];
      if (sky) {
        if (how && (how !== 'below' || !sky.naked)) pills.push(el('button', { type: 'button', class: 'lens', text: sky.naked ? 'Telescope' : 'Naked eye', onclick: () => { asking++; note(null); view.telescope(sky.naked); if (view.sky.target === 'sun' && !view.sky.naked && stage.ground?.now.clear > .003) note('Shown through a dark filter made for the Sun. Never look at the real Sun through a telescope without one.', 9000); refresh(); wake(60); } }));
        if (how === 'below' || how === 'low' || how === 'daylight') pills.push(el('button', { type: 'button', text: how === 'daylight' ? 'Jump to nightfall' : 'Jump to when it is up', onclick: waitForIt })); pills.push(el('button', { type: 'button', text: `From ${sky.place.name}`, onclick: () => panels.stand.open() }));
      }
      if (!whole) pills.push(el('button', { type: 'button', text: 'Facts', 'aria-pressed': String(!$('card').hidden && !picked), onclick: () => { if ($('card').hidden || picked) facts(home); else card.close(); } }));
      if (sky) pills.splice(-1, 0, el('button', { type: 'button', text: 'Leave Earth', onclick: () => { view.leaveSky(); visit(home); } })); else if (!whole && visible) pills.push(el('button', { type: 'button', text: 'See from Earth', onclick: () => fromEarth(home, b.visitor ? { fov: Math.max(3, Math.min(62, stage.missions.breadth(b) * 2.7)) } : {}) }));
      if (dark) pills.push(el('button', { type: 'button', text: 'See it from the ground', onclick: async () => fromEarth('sun', { at: await eclipsePlace(eclipse.t, eclipse.place) }) }));
      if (w.under && !view.sky && !whole) pills.push(el('button', { type: 'button', 'aria-pressed': String(!!b.under), text: w.under.off, onclick: () => { stage.setUnder(home, !b.under); if (b.under) note(w.under.note, 8000); refresh(); wake(60); } }));
      if (g?.key === 'gargantua' && !whole) pills.push(el('button', { type: 'button', 'aria-pressed': String(options.film), text: 'As in the film', onclick: () => { setOption('film', !options.film); note(options.film ? 'As in the film: it spins more slowly, and its light is even all round.' : 'As it would really look: gas coming towards you is brighter and bluer, and gas going away is dimmer and redder.', 8000); refresh(); } }));
      if (close !== null) pills.push(el('button', { type: 'button', text: close ? 'Compare sizes' : 'Go closer', onclick: () => { if (near(home)) visit(home); else visit(home, { range: view.framing(home, true) - b.R }); } }));
      if (b.type === 'craft') pills.push(el('button', { type: 'button', text: 'See its path', onclick: () => path(home) }));
      if (free) pills.length = 0;
      if (many.length && whole) pills.push(el('button', { type: 'button', text: 'Put everything back', onclick: () => { const had = !!stage.guests.sun; note(null); dress([]); visit('system', {}, { anew: had }); } }));                    // swapping itself is a matter of the card of facts
      $('acts').replaceChildren(...pills); mind();
    }
  }
  /** Where it stands in the sky, and how much the telescope magnifies. */
  const skyWords = () => {
    const s = view.sky; if (s.high === undefined) return `Seen from ${s.place.name}`; const how = mood(), dir = wind(s.towards); if (how === 'below') return `Below the horizon in ${s.place.name}, towards the ${dir}`;
    return `${s.high > 85 ? 'Almost straight up' : `${how === 'low' ? 'Very low' : `${Math.round(s.high)}° up`} in the ${dir}`}${how === 'daylight' ? ', hidden by daylight' : ''}${s.naked || view.scoped < .5 ? Math.abs(((s.lon / 15 + new Date().getTimezoneOffset() / 60 + 36) % 24) - 12) < 2.6 ? '' : `. It is ${timeOfDay(civilJD(clock.t), s.lon, stage.ground?.now.sunHigh ?? 0)} there` : `, magnified ${s.near < 10 ? s.near.toFixed(1) : (Math.round(s.near / (s.near < 300 ? 1 : 10)) * (s.near < 300 ? 1 : 10)).toLocaleString('en-AU')} times`}`;
  };
  let lastWords = ''; const words = () => {
    const c = clockWords(clock.t), slow = Math.abs(clock.rate) * 86400 <= 60, home = view.sky ? view.sky.target : view.focus, whole = home === 'sun' && wide && !view.sky, b = stage.chosen(home), g = b.guest, many = swapped(), squeezed = stage.squeezed;
    $('day').textContent = c.day; $('hour').textContent = slow ? c.hour.replace(/^(\d\d:\d\d)/, `$1:${c.seconds}`) : c.hour;
    let line = whole ? (many.length === 1 ? `${guestOf(many[0][1]).name} in ${the(nameOf(many[0][0]))}’s place. ` : many.length ? `${many.length} worlds swapped. ` : '') + (squeezed || options.enlarged ? `${[squeezed && 'Distances squeezed', options.enlarged && (squeezed ? 'sizes enlarged' : 'Sizes enlarged')].filter(Boolean).join(', ')}` : 'Real distances and sizes') : view.sky ? skyWords() : loose ? `Near ${the(nameOf(home))}` : g ? `In ${the(nameOf(home))}’s place, ${g.type === 'hole' ? 'with a shadow ' : ''}${widthWords(b.mean / b.own.mean)}` : b.type === 'craft' ? whereCraft(b, stage) : whereabouts(home, clock.t, n => stage.guests[n]); if (!view.sky && b.paused && !whole) line += '. Daily spin held still at this speed'; if (line !== lastWords) { $('where').textContent = glue(line); lastWords = line; }
  };

  /** Where a rocket is above the ground: latitude, longitude and height. Nothing once it is on its way. */
  const climbing = e => { if (clock.t < Math.max(e.t, stage.missions?.of[e.craft]?.flight.from ?? 0) && e.t - clock.t < .02) return { lat: e.place[0], lon: e.place[1], high: 0 }; const v = stage.missions?.climb(e, clock.t); if (!v) return null; const p = toLatLon('earth', clock.t, v), high = Math.hypot(...v) - view.body('earth').mean; return high > 2600 ? null : { lat: p[0], lon: p[1], high }; };

  /** Keep a storm in the middle of the view while time runs. */
  const follow2 = i => { const s = stage.storms.state(i, uOf(clock.t)); if (!s) return; if (!clock.playing || Math.abs(clock.speed) < 4) { clock.jump(clock.t, 5, true); ruler.fit(); } visit('earth', { frame: 'ground', lat: s.lat * RAD, lon: s.lon * RAD, range: Math.min(view.range, 4600), heading: 0, tilt: 0 }); chase = i; };

  /** Step back until the whole journey of a spacecraft fits, with its path marked. */
  const path = id => {
    const { focus, far, n, at } = stage.missions.path(id), b = stage.missions.of[id], all = view.above(view.welcome(focus), n, at), size = Math.sin(Math.atan(view.half)); if (focus === 'sun') visit('system', { ...all, range: Math.max(.25 * all.range, Math.min(view.farthest, far * 1.12 / size)) }); else visit(focus, { ...all, range: Math.min(.3 * AU, Math.max(view.framing(focus), far * 1.25 / size)) });
    stage.missions.marked = id; note(`The line shows where ${the(b.info.name)} has been.`, 6000);
  };
  /** All spacecraft for the list: those in flight first, the best known first. */
  function roster() {
    const m = stage.missions; if (!m) return null; const y = t => clockWords(t).day.match(/\d{4}$/)[0], from = b => whereCraft(b, stage);
    return m.fleet.filter(b => !b.visitor).map(b => { const now = b.flight.flying(clock.t), a = y(b.c.launch), z = b.flight.to === Infinity || b.c.planned ? null : y(b.flight.to); return { id: b.name, name: b.info.name, hue: b.info.colour, now, rank: b.c.rank, at: b.c.launch, words: now ? `${b.info.kind}. ${from(b)}` : `${b.info.kind}. ${z === a ? a : z ? `${a} to ${z}` : `Lifts off in ${a}`}` }; }).sort((p, q) => q.now - p.now || (p.now ? q.rank - p.rank || p.at - q.at : p.at - q.at));
  }

  /** Comets and asteroids: what each one is doing on this date, or when it is worth seeing. */
  function strays() {
    const m = stage.missions; if (!m?.wild) return null; const when = t => { const c = clockWords(t); return c.day; };
    return m.fleet.filter(b => b.visitor).map(b => { const here = b.flight.flying(clock.t), now = here && m.awake(b), next = flightsOf(b.name).find(e => e.t > clock.t), best = flightsOf(b.name).reduce((p, e) => Math.abs(e.t - b.c.best) < Math.abs((p?.t ?? 1e9) - b.c.best) ? e : p, null)?.t ?? b.c.best; return { id: b.name, name: b.info.name, hue: b.info.colour, sort: b.c.sort, now, rank: b.c.rank, words: `${now ? whereCraft(b, stage) : `Takes you to ${when(best)}`}${next && b.c.sort !== 'dwarf' ? `. Next: ${when(next.t)}` : ''}` }; }).sort((p, q) => q.now - p.now || q.rank - p.rank);
  }

  /** Fly along with a satellite, a little above it. */
  const ride = c => { const s = stage.craft.below(c, uOf(clock.t)); if (Math.abs(clock.speed) > 2) { clock.jump(clock.t, s.high > 5000 ? 3 : 2, true); ruler.fit(); } visit('earth', { frame: 'ground', lat: s.lat * RAD, lon: s.lon * RAD, range: s.high * 1.9 + 900, heading: 0, tilt: s.high < 3000 ? .34 : 0 }); chase = c; stage.marked = c.id; };

  // ---- a place's story
  /** Famous places with sharper maps of their own. */
  const closeUp = (world, name, lat, lon, kind) => stage.places?.[world]?.find(q => q.name === name || kind === 'landing' && lon > q.rect[0] && lon < q.rect[2] && lat > q.rect[1] && lat < q.rect[3]), goClose = (q, lat, lon) => {
    const [W, S, E, N] = q.rect; if (!(lon > W && lon < E && lat > S && lat < N)) { lat = (S + N) / 2; lon = (W + E) / 2; } const R = view.body(q.world).R, wide = (E - W) * RAD * R * Math.cos(lat * RAD), la = view.latFrom(q.world, lat * RAD);
    visit(q.world, { frame: 'ground', lat: la, lon: lon * RAD, range: Math.max(view.closest(q.world, lat, lon) * 2.2, .17 * wide), heading: 0, tilt: 1.12 }); if (!stage.how.land && !stage.reaches(stage.bodies[q.world])) note('For the close-up, choose High or Best under Graphics & sound.', 9000);
    else { const b = stage.bodies[q.world], d = [Math.cos(la) * Math.cos(lon * RAD), Math.cos(la) * Math.sin(lon * RAD), Math.sin(la)], M = b.M, up = [0, 1, 2].reduce((t, i) => t + (M[i] * d[0] + M[3 + i] * d[1] + M[6 + i] * d[2]) * b.sun[i], 0); if (up < .05) note('It is night there now. Let time run to see it in daylight.', 9000); }
  };
  const spot = $('spot'); function closeSpot() { if (spot.hidden) return; spot.hidden = true; covered(); } function openSpot(c) {
    const [text, lat, lon, size, kind, origin] = c.place.row, parts = []; if (kind && kind !== 'city' && kind !== 'capital' && kind !== 'unseen') parts.push(kind[0].toUpperCase() + kind.slice(1) + (size > 1 && c.place.world !== 'earth' ? `, ${size >= 100 ? Math.round(size).toLocaleString('en-AU') : Math.round(size * 10) / 10} km across` : '')); else if (kind === 'city') parts.push('City');
    if (lat !== null && lon !== null && kind !== 'storm') parts.push(kind === 'pole' ? `90° ${lat < 0 ? 'S' : 'N'}` : `${Math.abs(lat).toFixed(1)}° ${lat < 0 ? 'S' : 'N'}, ${Math.abs(lon).toFixed(1)}° ${lon < 0 ? 'W' : 'E'}`); spot.replaceChildren(el('h2', { text })); if (parts.length) spot.append(el('p', { text: parts.join('. ') })); if (origin) spot.append(el('p', { text: origin })); if (c.place.tell) { spot.replaceChildren(el('h2', { text }), ...c.place.tell().map(s => el('p', { text: glue(s) }))); if (c.place.storm !== undefined) spot.append(el('button', { type: 'button', class: 'pill', text: 'Follow this storm', onclick: () => { closeSpot(); follow2(c.place.storm); } })); if (c.place.craft) spot.append(el('button', { type: 'button', class: 'pill', text: 'Fly along', onclick: () => { closeSpot(); ride(c.place.craft); } })); const berth = c.place.craft && stage.missions?.fleet.find(b => b.sat === c.place.craft); if (berth) spot.append(el('button', { type: 'button', class: 'pill', text: 'See it up close', onclick: () => { closeSpot(); aboard(berth.name); } })); } const sharp = c.place.world && lat !== null && closeUp(c.place.world, text, lat, lon, kind); if (sharp) spot.append(el('button', { type: 'button', class: 'pill', text: 'See it up close', onclick: () => { closeSpot(); goClose(sharp, lat, lon); } })); spot.hidden = false; const r = spot.getBoundingClientRect(), t = view.inset[0], b = Math.max(view.inset[2], roomy() ? 0 : $('card').offsetHeight);
    spot.style.left = `${Math.max(16, Math.min(innerWidth - r.width - 16, c.x - r.width / 2))}px`; spot.style.top = `${c.y + r.height + 26 < innerHeight - b ? Math.max(t, c.y + 18) : Math.max(t, c.y - r.height - 18)}px`; covered();
  }

  // ---- fingers, mouse and keys on the picture, handled the way Google Earth does
  const fingers = new Map(), keys = new Set(), ARROWS = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }, ZOOMS = { '+': 1, '=': 1, PageUp: 1, '-': -1, _: -1, PageDown: -1 }, push = [0, 0]; let start = null, going = false, several = false, gesture = null, duo = [], lastTap = { at: -1e9 }, lastRight = 0, leaning = false, handed = null, later = 0, pace = [];
  const hands = () => duo.map(id => fingers.get(id)), pair = () => { const [a, b] = hands(); return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x) }; };
  /** Two fingers begin something new. Any others, or a palm that rests on the glass, are left out of it. */
  const paired = (...ids) => { duo = ids; gesture = pair(); pace = []; for (const f of fingers.values()) { f.x0 = f.x; f.y0 = f.y; f.fresh = false; } several = true; view.grab(gesture.x, gesture.y); };
  /** Fingers that were still zooming when they let go: the view eases to a stop. */
  const paced = (k, at) => { pace.push([at, Math.log(k)]); while (at - pace[0][0] > 100) pace.shift(); }, coast = (now, at) => { const n = pace.length, dt = n > 2 ? (pace[n - 1][0] - pace[0][0]) / 1000 : 0; if (dt && now - pace[n - 1][0] < Math.max(50, 2500 * dt / (n - 1))) view.coast(pace.slice(1).reduce((sum, q) => sum + q[1], 0) / Math.max(.016, dt), at); pace = []; };
  /** The world under a point of the screen, by its name or its disc. */
  const worldAt = (x, y, reach = 22, names = true) => { const all = view.sky || !stage.missions ? stage.order : [...stage.order, ...stage.missions.here]; let small = null, off = 1e9; for (const b of all) { if (b.seen < .4 || b.z <= 0 || b.hid || b.px > 40 || b.name === stage.cam?.skip) continue; const d = Math.hypot(b.x - x, b.y - y); if (d <= Math.max(b.px, 4) + 1 && d < off) { off = d; small = b.name; } } if (small) return small;                    // right on a small disc: that one, whatever name is close by
    const c = names && labels.hit(x, y); if (c?.world) return c.world; let best = null, near = 1e9; for (const b of stage.order) { if (b.seen < .4 || b.z <= 0 || b.name === stage.cam?.skip) continue; const d = Math.hypot(b.x - x, b.y - y) - b.px * (b.type === 'hole' ? b.outer : 1), rank = d >= 0 ? d : b.type === 'hole' || b.holds ? 5 : b.dist * 1e-12; if (d < reach && rank < near) { near = rank; best = b.name; } } if (!view.sky && stage.missions?.on) for (const b of stage.missions.here) { if (b.seen < .4 || b.hid || b.z <= 0) continue; const d = Math.hypot(b.x - x, b.y - y) - b.px, rank = Math.max(d, 0) + .5; if (d < reach && rank < near && (d < 12 || !best)) { near = rank; best = b.name; } } return best; };        // a giant is the backdrop for the worlds in front of it or inside it
  /** Zoom, towards the pointer if there is one. Zooming in on another world makes that the one the camera circles. */
  const zoom = (k, at = null) => {
    if (handed && at) { if (Math.hypot(at.x - handed.x, at.y - handed.y) < 14) at = null; else handed = null; }                      // it has just been handed over: stay with that world until the pointer moves
    if (k < 1 && at && !view.sky && !view.flight && handOver(at.x, at.y, 28)) { handed = at; at = null; if (view.flight) { wake(); return; } } closeSpot(); view.zoomBy(k, at); wake();
  };
  /** Pointing at another world while zooming in? Then the camera goes on to circle that one. */
  const handOver = (x, y, reach) => { const f = stage.bodies[view.focus], w = worldAt(x, y, reach, Math.hypot(f.x - x, f.y - y) > f.px); if (!w || w === view.focus) return false; unchase(); labels.mark = null; if (!view.takeOver(w)) visit(w); return true; };
  const soon = e => e.pointerType === 'mouse' ? 480 : 330, twoTaps = e => e.timeStamp - lastTap.at < soon(e) && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 36;
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); closeSpot(); wake();
    if (fingers.size === 1) { start = { x: e.clientX, y: e.clientY }; going = several = false; pace = []; gesture = e.pointerType === 'touch' && twoTaps(e) ? { mode: 'slide' } : null; view.grab(e.clientX, e.clientY); canvas.classList.add('held'); } else if (fingers.size === 2) paired(...fingers.keys());
  });
  canvas.addEventListener('pointermove', e => {
    const f = fingers.get(e.pointerId), x = e.clientX, y = e.clientY; if (!f) { if (e.pointerType === 'mouse') { const c = labels.hit(x, y), w = c?.place ? null : worldAt(x, y, 6); canvas.style.cursor = c?.place || w && w !== (view.sky ? view.sky.target : wide ? '' : view.focus) ? 'pointer' : ''; } return; }
    const dx = x - f.x, dy = y - f.y; f.x = x; f.y = y; wake();
    if (fingers.size === 1) {
      if (!going) { if (Math.hypot(x - start.x, y - start.y) < (several ? 12 : e.pointerType === 'mouse' ? 3 : 6) || several && e.timeStamp - start.at < 130) return; going = true; if (several) view.grab(x, y); }                    // a trembling hand still taps, and the last finger of two doesn't drag the view along as it lifts
      if (gesture?.mode === 'slide') { const k = closer(dy / SLIDE); view.zoomBy(k, null, true); paced(k, e.timeStamp); return; }      // tap twice, hold and slide: zooming with one thumb
      if (e.buttons & 6 || e.ctrlKey || e.shiftKey) { view.twist(-twist(dx, innerWidth)); view.lean(-lean(dy, innerHeight)); } else { unchase(); view.drag(dx, dy, x, y, e.timeStamp); } return;
    }
    if (!duo.includes(e.pointerId)) { f.far = (f.far ?? 0) + Math.hypot(dx, dy); const idle = duo.find(id => e.timeStamp - (fingers.get(id).at ?? 0) > 120); if (f.far > 10 && idle !== undefined) paired(...duo.filter(id => id !== idle), e.pointerId); return; }                    // the two that move are the ones that count
    f.at = e.timeStamp; f.far = 0; f.fresh = true; if (!gesture) return; if (hands().every(q => q.fresh)) both(e.timeStamp); else later ||= requestAnimationFrame(() => both());
  });
  /** What two fingers are doing. Each reports its own move, so this waits for the second one: judged by one finger alone, a quick slide of both looks like a pinch. */
  const both = (at = performance.now()) => {
    cancelAnimationFrame(later); later = 0; if (fingers.size < 2 || !gesture) return; for (const q of hands()) q.fresh = false; const p = pair(); wake();
    if (!gesture.mode) {                           // wait until it is clear what the two fingers are doing: sliding up or down together leans the view, anything else zooms and turns it
      const [a, b] = hands().map(q => [q.x - q.x0, q.y - q.y0]), far = Math.max(Math.hypot(...a), Math.hypot(...b)), near = Math.min(Math.hypot(...a), Math.hypot(...b)); if (far < 8 || (near < 4 && far < 16)) return;
      const upright = ([x, y]) => Math.abs(y) > 1.2 * Math.abs(x); gesture.mode = upright(a) && upright(b) && a[1] * b[1] > 0 && Math.min(Math.abs(a[1]), Math.abs(b[1])) > .4 * Math.max(Math.abs(a[1]), Math.abs(b[1])) ? 'lean' : 'zoom'; gesture.turned = 0; if (gesture.mode === 'lean') { Object.assign(gesture, p); return; }
    }
    if (gesture.mode === 'lean') view.lean(-lean(p.y - gesture.y, innerHeight));
    else {
      const turn = Math.atan2(Math.sin(p.a - gesture.a), Math.cos(p.a - gesture.a)); let k = gesture.d / Math.max(p.d, 1); if (view.wide > .9 && !view.sky) k **= 1.15;                  // between the planets there is a lot of empty space to cross
      if (k < 1 && !gesture.handed && !view.flight && !view.sky) gesture.handed = handOver(p.x, p.y, 34); gesture.turned += turn; view.pinch(gesture, p, k, Math.abs(gesture.turned) > .16 ? turn : 0); paced(k, at);
    }
    Object.assign(gesture, p);
  };
  const lift = e => {
    if (later) both(); if (!fingers.has(e.pointerId)) return; const was = gesture; fingers.delete(e.pointerId); if (fingers.size > 1) { if (duo.includes(e.pointerId)) paired(...[...duo.filter(id => fingers.has(id)), ...[...fingers.keys()].filter(id => !duo.includes(id))].slice(0, 2)); return; }
    if (fingers.size) { gesture = null; going = false; [start] = [...fingers.values()].map(f => ({ x: f.x, y: f.y, at: e.timeStamp })); view.grab(start.x, start.y); if (was?.mode === 'zoom') { coast(e.timeStamp, view.sky || view.wide > .9 ? null : { x: was.x, y: was.y }); if (Math.abs(was.turned) > .16) view.settle(); } return; }
    gesture = null; canvas.classList.remove('held'); if (was?.mode === 'slide' && going) { coast(e.timeStamp); return; }
    if (going || several || e.type !== 'pointerup') { if (going) view.fling(e.timeStamp); return; } if (e.button === 2) { const n = e.timeStamp; if (n - lastRight < 380) zoom(closer(-1), { x: e.clientX, y: e.clientY }); lastRight = n; return; } tap(e);
  };
  canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift); canvas.addEventListener('contextmenu', e => e.preventDefault());
  // A click of the wheel, a slide on a touchpad or a pinch on it, which arrives as the wheel with Ctrl held down.
  canvas.addEventListener('wheel', e => {
    e.preventDefault(); const d = e.deltaY * [1, 34, 400][e.deltaMode]; if (d) zoom(closer(-Math.sign(d) * levels(Math.abs(d), e.ctrlKey)), { x: e.clientX, y: e.clientY });
  }, { passive: false });
  // The view fills the window, so its outline runs round the whole page. Only whoever comes to it with the Tab key gets to see that, not whoever clicked it and then pressed any key.
  let tabbing = false; addEventListener('keydown', e => { tabbing = e.key === 'Tab'; }, true); addEventListener('pointerdown', () => { tabbing = false; canvas.classList.remove('tabbed'); }, true); canvas.addEventListener('focus', () => canvas.classList.toggle('tabbed', tabbing));
  let pinched = 1; for (const kind of ['gesturestart', 'gesturechange']) canvas.addEventListener(kind, e => { e.preventDefault(); if (fingers.size) return; if (kind === 'gesturechange' && e.scale > 0) zoom(pinched / e.scale, { x: e.clientX, y: e.clientY }); pinched = e.scale; });           // pinching on a touchpad in Safari
  addEventListener('keydown', e => {
    const k = e.key, on = e.target.closest?.bind(e.target) ?? (() => null); if (e.ctrlKey || e.metaKey || e.altKey || on('dialog, input, select, #ruler') || document.querySelector('dialog[open]')) return;
    if (ARROWS[k]) { if (!keys.size && !push[0] && !push[1]) view.loosen(); keys.add(k); if (leaning !== e.shiftKey) { leaning = e.shiftKey; push.fill(0); } } else if (ZOOMS[k]) { if (e.repeat) steady = ZOOMS[k] > 0 ? closing : opening; else { steady = null; zoom(closer(ZOOMS[k] > 0 ? 1 : -1)); } } else if (/^[nru]$/i.test(k)) view.level(); else if (/^m$/i.test(k) && !e.repeat) mute(); else if (k === 'Escape') { if (panels.layers.shown) panels.layers.show(false); else if (!$('card').hidden) card.close(); else letGo(); } else if (k === ' ' && !on('button')) $('toggle').click(); else return; e.preventDefault(); wake();
  });
  addEventListener('keyup', e => { keys.delete(e.key); if (ZOOMS[e.key] && (steady === closing || steady === opening)) steady = null; if (e.key === 'Shift' && leaning) { leaning = false; push.fill(0); } }); addEventListener('blur', () => { keys.clear(); steady = null; });
  // a button or slider that was clicked lets go of the keyboard again, so that the space bar pauses and the arrows turn the view. Whoever moves through the page with the Tab key keeps their place.
  addEventListener('click', e => { const a = document.activeElement; if (e.detail && a?.matches('button, input[type=range], input[type=checkbox], #ruler') && !a.closest('dialog')) a.blur(); });
  /** The arrow keys push the view along. It starts and stops softly. */
  const pushing = dt => {
    let x = 0, y = 0; for (const k of keys) { x += ARROWS[k][0]; y += ARROWS[k][1]; } const k = 1 - Math.exp(-Math.min(dt, .034) * 9); push[0] += (x - push[0]) * k; push[1] += (y - push[1]) * k; wake(2); if (!keys.size && Math.hypot(...push) < .015) { push.fill(0); return; }
    if (leaning) { view.twist(-push[0] * dt * feel.turn); view.lean(push[1] * dt * .75 * feel.turn); } else { unchase(); view.drag(push[0] * dt * 340, push[1] * dt * 340); }
  };
  /** A tap selects what is under it and shows its facts, or the story of a place. Two taps go there; on the ground of the world the camera circles they zoom in. */
  let reading = 0; canvas.addEventListener('pointerdown', () => clearTimeout(reading)); function tap(e) {
    const x = e.clientX, y = e.clientY, twice = twoTaps(e), { name: before } = lastTap, c = labels.hit(x, y); lastTap = { at: twice ? -1e9 : e.timeStamp, x, y, name: null }; if (twice && before) { travel(before); return; }
    if (c?.place && !twice) { openSpot(c); return; } const name = worldAt(x, y), here = view.sky ? view.sky.target : view.focus; if (loose && !twice && name === here && !view.sky) { sound.play('tap', { gain: .5 }); hold(name); return; } if (name && !c?.place && (name !== here || (name === 'sun' && wide && !view.sky))) { if (!twice) lastTap.name = name; sound.play('tap', { gain: .5 }); facts(name); return; }
    if (twice) { if (!view.flight && !view.sky) zoom(closer(1), { x, y }); return; } if (picked) { card.close(); return; }
    if (name && $('card').hidden && !view.flight && stage.bodies[name].px < .42 * Math.min(innerWidth, innerHeight)) reading = setTimeout(() => facts(name), soon(e) + 10);                    // wait whether a second tap follows
  }

  // ---- layout
  /** Facts and layers lie on top of the picture: opening them must not move it. Only the bars at the top and at the bottom count as taken. */
  function layout() {
    const W = innerWidth, H = innerHeight, dock = $('dock').offsetHeight, head = $('head').offsetHeight, wideScreen = W >= 720, side = $('layers').classList.contains('out') ? 0 : $('layers').offsetWidth + (roomy() ? 20 : 0), root = document.documentElement.style; root.setProperty('--dock', `${dock}px`); root.setProperty('--head', `${head}px`); root.setProperty('--side', `${roomy() ? side : 0}px`);
    view.resize(W, H, wideScreen ? [Math.min(head, 90), 0, dock - 12, 0] : [head, 0, dock - 14, 0], wideScreen ? 16 : head); picture.resize(W, H, devicePixelRatio || 1); ruler.resize(); wake(4); mind();
  }
  /** Names on the picture keep out from under the title, the buttons and what is open. */
  function mind() {
    labels.at = 0; labels.avoid = [$('name'), $('where'), $('fps'), $('tools'), $('cut'), ...$('head').querySelectorAll('button')].map(n => n.getBoundingClientRect()).filter(q => q.width).map(q => [q.left - 6, q.top - 4, q.right + 6, q.bottom + 4]);
    for (const n of [$('card'), $('layers')]) if (n.offsetWidth && !n.classList.contains('out')) labels.avoid.push([n.offsetLeft - 6, n.offsetTop - 6, n.offsetLeft + n.offsetWidth + 6, n.offsetTop + n.offsetHeight + 6]);                    // where they will be: layers still slide in
  }
  addEventListener('resize', layout); const sizes = new ResizeObserver(layout); sizes.observe($('dock')); sizes.observe($('head'));

  // ---- the loop
  let last = performance.now(), ticked = last, movedAt = last, fetching = false, lastDraw = 0, lastWordsAt = 0, drew = false, beat = 1000 / 60; const beats = [];
  /** How many times a second the picture is brought up to date. When nothing changes it isn't drawn again, and that counts as being on time. */
  const meter = $('fps'); let ticks = 0, metered = last; const count = ms => { ticks++; const gone = ms - metered; if (gone < 500) return; if (gone < 2500 && !meter.hidden) meter.textContent = `${Math.round(ticks * 1000 / gone)} FPS`; ticks = 0; metered = ms; };
  /** A ring round whatever is selected. */
  let ringed = null; const ring = $('ring'), encircle = () => {
    const s = view.sky, b = picked ? stage.bodies[picked] : s?.naked && !s.move && s.high > -.2 && s.target !== 'sun' && s.target !== 'moon' ? stage.bodies[s.target] : null, on = !!b && b.z > 0 && b.seen > .2 && !b.hid && b.px < .4 * Math.min(innerWidth, innerHeight); if (ringed !== (on ? b : null)) { if (ringed) ringed.ringed = false; ringed = on ? b : null; if (ringed) ringed.ringed = true; } ring.hidden = !on; if (!on) { if (b?.type === 'craft' && !b.here) card.close(); return; }
    const r = Math.max(13, b.px * (b.outer > 1 ? b.outer : 1) + 7); ring.style.width = ring.style.height = `${(2 * r).toFixed(1)}px`; ring.style.transform = `translate(${(b.x - r).toFixed(1)}px, ${(b.y - r).toFixed(1)}px)`;
  };
  /** The round edge of what a telescope shows. */
  const glass = $('eyepiece'); let shut = 0; const eyepiece = cam => { const k = view.scoped; if (!k && !shut) return; shut = k; glass.hidden = !k; if (!k) return; const r = Math.min(...view.room) / 2 * (1.55 - .57 * k); glass.style.opacity = k.toFixed(3); for (const [n, v] of [['x', cam.width / 2 + cam.shift[0]], ['y', cam.height / 2 + cam.shift[1]], ['r', r]]) glass.style.setProperty(`--${n}`, `${v.toFixed(1)}px`); };
  function frame(ms) {
    requestAnimationFrame(frame); const busy = fingers.size || keys.size || push[0] || push[1] || steady || ruler.busy || view.busy, cap = graphics.how.rate && !busy ? 1000 / graphics.how.rate : 0,                    // as many pictures as the screen can show
      gap = ms - ticked; ticked = ms; if (cap && ms - last < cap - 4) return; const real = Math.max(0, (ms - last) / 1000), dt = Math.min(.1, real), late = gap > beat * 1.5; last = ms; const before = clock.t; count(ms);
    // while something moves: fewer dots as soon as pictures take too long, more when there is time to spare. A pause without drawing tells how often this screen can show a new picture
    if (drew === 'moving' && !picture.steady && !document.hidden) { const then = picture.pace(real * 1000, Math.max(cap, beat, 1000 / 60), tiles.busy, ms); if (then === null && !tiles.busy && graphics.ease()) note(`The graphics have eased off to ${SAID[graphics.level][0]}, to keep movement smooth.`); } else if (!drew && gap > 1.5 && gap < 60) { beats.push(gap); if (beats.length > 14) beat = beats.splice(0).sort((a, b) => a - b)[7]; } const rested = drew; drew = false;

    if (waiting && !view.flight) waiting = false; if (!waiting) clock.step(Math.min(.5, real)); if (!ready(clock.t)) { const to = clock.t; clock.t = before; if (!fetching) { fetching = true; clock.held = true; note('Loading that century…', 0); loadCentury(to).then(() => { clock.t = to; note(null); }, () => note('That century did not load. Check your connection and try again.')).finally(() => { fetching = false; clock.held = false; wake(); }); } if (!ready(before)) return; }
    ruler.update(dt); const running = Math.abs(clock.rate) * 86400 > 1.5; if (running || clock.t !== before && Math.abs(clock.t - before) * 86400 > .5) wake(2);
    if (dirty <= 0 && (picture.whole || ms - movedAt <= 160) && !(still && still < STILL) && ms - lastDraw < (stage.aurora?.mesh?.visible || stage.nature?.mesh?.visible || stage.elsewhere?.worlds.get(view.focus)?.mesh.visible ? 80 : 240) && !view.moved && !view.flight) return;
    if (busy || running || stage.gassy || view.moved || view.flight) movedAt = ms; const sharp = ms - movedAt > 160; if (sharp && (rested || late)) return; lastDraw = ms; dirty--; drew = sharp ? 'resting' : 'moving';                    // at rest every dot is drawn, and the graphics chip gets time for that

    if (chase !== null && view.focus === 'earth' && !view.sky) { const s = chase.launch ? climbing(chase.launch) : typeof chase === 'object' ? stage.craft.up(chase, uOf(clock.t)) ? stage.craft.below(chase, uOf(clock.t)) : null : stage.storms.state(chase, uOf(clock.t)); if (s) view.hold(s.lat * RAD, s.lon * RAD, s.high); else unchase(); }
    if (steady) { steady(dt); wake(2); }
    if (keys.size || push[0] || push[1]) pushing(dt);
    picture.fit(sharp); stage.keepClouds = typeof chase === 'number'; stage.locate(clock.t, clock.rate, dt, view.wide); { const f = stage.bodies[view.focus]; if (f.type === 'craft' && !f.here && !view.sky) adrift(f); } const cam = view.update(dt), moving = view.moved || view.flight; if (view.moved) { wake(8); movedAt = ms; } view.moved = 0;
    if (!view.flight && !view.sky) { const line = stage.guests.sun ? Math.max(.36 * AU, Math.sqrt(view.framing('sun') * view.welcome('sun').range)) : .36 * AU, far = view.focus === 'sun' && view.range > (wide ? .83 : 1.17) * line, now = `${view.focus}/${far}/${near(view.focus)}`; if (now !== standing) { standing = now; wide = far; if (far) loose = false; if (!$('card').hidden && (!picked || picked === view.focus)) { if (!wide) { if (picked || card.name !== view.focus) facts(view.focus); } else if (!picked) card.close(); } refresh(); } }     // zooming can hand the camera from one world to another
    const aim = view.sky ? 1 : stage.exposeFor(view.focus) ** (1 - view.wide); exposure += (aim - exposure) * Math.min(1, dt * 2.6); if (picture.grade(dt, view.sky ? null : graphics.look, view.sky || view.wide > .5 ? null : moodOf(view.focus))) wake(2); if (Math.abs(aim - exposure) > .004) wake(3); stage.exposure = exposure;
    still = graphics.how.still && sharp && dirty <= 0 && !moving && !running && !(!stage.calm && clock.rate && stage.aurora?.mesh?.visible) ? still + 1 : 0; stage.nudge = still ? nudgeOf(still) : null; const n = still;
    stage.resting = sharp && !moving; stage.arrange(cam); stage.dress(ms); if (stage.restless || stage.gassy) wake(2); tiles.tick((small ? .6e6 : 1.1e6) * (stage.resting ? 2.2 : Math.min(3, Math.max(1, real * 60)))); if (tiles.busy || stage.nature?.now.some(e => e.kind !== 'eruption' && e.kind !== 'notable') && stage.nature.mesh?.visible) wake(2); picture.draw(stage.scene, n); labels.update(ms, cam, view.inset, moving || running); $('labels').hidden = false; encircle(); eyepiece(cam);
    ruler.draw(); if (ms - lastWordsAt > 120) { lastWordsAt = ms; words(); card.update(clock.t); $('compass').firstElementChild.style.rotate = `${-(view.sky ? view.sky.looking ?? 0 : view.heading)}rad`; if (view.sky && mood() !== seeing) refresh(); if (!steady) { const [near, away] = view.limits; for (const [id, end] of [['closer', near], ['further', away], ['finer', ruler.level > .999], ['wider', ruler.level < .001]]) $(id).disabled = end; } const live = clock.live; if ($('now').hidden !== live) refresh(); }
  }

  (graphics.oncount = on => { meter.hidden = !on; $('head').classList.toggle('counting', on); layout(); })(graphics.fps); if (graphics.choice === 'auto' && !graphics.settled) graphics.judge(picture.strength()); if (graphics.how.finest || graphics.how.far) stage.restyle(graphics.how); Object.assign(view, view.welcome('sun')); stage.locate(clock.t, 0, 0, 1); refresh(); layout(); Object.assign(view, view.welcome('sun')); const link = saved.view ? null : readLink(location.hash); if (saved.swaps?.length) await dress(saved.swaps); await crewed(saved.view?.focus); if (saved.view && stage.bodies[saved.view.focus]) Object.assign(view, saved.view), wide = saved.wide; else if (link) await follow(link, false); refresh(); words(); tick();
  await Promise.all(['mercury', 'venus_clouds', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'].map(n => tiles.need(`${n}/s.webp`, { wrap: true }).catch(() => {}))); tick();
  view.drift = link || calm ? 0 : .012; requestAnimationFrame(t => { last = ticked = metered = t; frame(t); requestAnimationFrame(() => { $('start').classList.add('gone'); setTimeout(() => $('start').remove(), 900); }); });
  loadEvents().then(() => ruler.draw(true), () => {}); globalThis.solar = { clock, sound, graphics, view, stage, picture, tiles, labels, visit, fromEarth, showEvent, options, setOption, wake, swapIn };
  window.claude?.hot?.snapshot?.(() => ({ t: clock.live ? null : clock.t, speed: clock.speed, playing: clock.playing, options, view: view.state(), wide, swaps: swapped() }));
}

const fail = e => { console.error(e); $('start-words').textContent = /WebGL/i.test(e.message) ? 'This device or browser cannot draw 3D graphics (WebGL 2).' : 'The simulation did not finish loading.'; say(/WebGL/i.test(e.message) ? 'Try another browser, or turn on graphics acceleration in its settings.' : 'Check your connection, then reload the page.'); };
const boot = data => start(data ?? {}).catch(fail);
if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data ?? {});
