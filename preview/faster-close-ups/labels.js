// Names on the picture: worlds, places on them, and bright stars. The most important names are placed first and
// anything that would overlap waits until there is room.
import { FEATURES, WORLDS, placeNames } from '../../js/worlds.js';
import { the, start } from '../../js/swaps.js';
import { AU } from '../../js/ephemeris.js';
import { uOf } from '../../js/storms.js';
import { calendar, MONTHS } from '../../js/time.js';

const SVG = 'http://www.w3.org/2000/svg', RAD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const WATER = new Set(['ocean', 'sea', 'gulf', 'bay', 'lake', 'strait', 'sound', 'channel', 'fjord', 'reef', 'methane sea', 'methane lake', 'methane bay', 'methane strait', 'river', 'lakes', 'salt lake', 'buried lake', 'ocean trench', 'shallows', 'canal', 'loneliest place']);
const POINTS = [['N', 0], ['E', 90], ['S', 180], ['W', 270], ['NE', 45], ['SE', 135], ['SW', 225], ['NW', 315]];
const DOTS = new Set(['city', 'capital', 'landing site', 'volcano', 'plume', 'mountain', 'moonquake nest']), VAGUE = ['', 'The exact hour is not known.', 'The exact day is not known.', 'Only the year is known.'];
// how much each kind of place matters when space is short, and the fewest pixels it needs to be worth naming
const WEIGHT = { ocean: 1.6, continent: 2.2, country: 1.25, sea: 1.1, city: 1.05, desert: .9, 'mountain range': .95, islands: .7, island: .9, region: .7, peninsula: .6, plateau: .55, coast: .35, basin: .5, 'sea of lava': 1.7, 'ringed basin': 1.5, volcano: 1.8, 'landing site': 3, crater: .85, 'ring structure': .8, marking: .6, 'crater chain': .5, scarp: .6, plume: 2, mountain: 1.1 };
// On Earth the names come in four steps: continents and oceans from afar, then countries, great mountains, deserts, rivers and
// famous sights, then more capitals and cities, then everything. Each step gives every group its turn, in these shares.
const STEPS = [11000, 4500, 1800], GROUP = kind => kind === 'country' || kind === 'continent' ? 'land' : kind === 'city' || kind === 'capital' ? 'city' : kind === 'river' ? 'river' : WATER.has(kind) ? 'water' : 'nature';
const SHARE = [null, { land: 1, water: 1 }, { land: 1, nature: 1, water: .6, river: .45, city: .6 }, { land: .7, nature: 1, water: .6, river: .5, city: 1 }, { land: .4, nature: 1, water: .6, river: .5, city: 1.2 }];
const measure = document.createElement('canvas').getContext('2d'), FONT = { place: 'italic 500 15px Newsreader, Georgia, serif', large: 'italic 500 18px Newsreader, Georgia, serif', land: '500 16px Newsreader, Georgia, serif', city: '500 13px "Hanken Grotesk", sans-serif', world: '500 13.500px "Hanken Grotesk", sans-serif' };
const day = u => { const c = calendar(u + 2451545); return `${c.day} ${MONTHS[c.month - 1]} ${c.year}`; };
/** A stand-in that also has its own place on the page says whose place it has taken. */
const titleOf = w => w.guest && w.as ? `${w.info.name} (${the(WORLDS[w.name].name)}’s place)` : w.info.name, beside = w => Math.max(w.ringed ? 18 : 0, w.px * (w.type === 'hole' ? w.outer : w.outer > 1.6 ? 1.6 : 1) + 7);
const widths = new Map(), widthOf = (text, font) => { const k = font + text; let w = widths.get(k); if (w === undefined) { measure.font = FONT[font]; w = measure.measureText(text).width; widths.set(k, w); } return w; };

export class Labels {
  constructor(root, stage) { Object.assign(this, { root, stage }); this.live = new Map(); this.places = new Map(); this.waiting = new Set(); this.chosen = []; this.at = 0; this.avoid = []; this.show = { worlds: true, places: true, stars: false }; this.mark = null; this.whole = true; this.outlines = [0, 1].map(() => { const g = document.createElementNS(SVG, 'g'); for (const c of ['under', 'over']) { const o = document.createElementNS(SVG, 'circle'); o.setAttribute('class', c); g.append(o); } return g; }); const s = document.createElementNS(SVG, 'svg'); s.id = 'outlines'; s.append(...this.outlines); root.before(s); }

  /** Keep names out from under a message on the screen. */
  mind(list) { this.over = list.map(q => [q.left - 4, q.top - 4, q.right + 4, q.bottom + 4]); this.at = 0; }

  async #load(w) {
    const name = w.as, high = !!w.globe?.land?.low;
    if (this.waiting.has(name)) return; this.waiting.add(name);
    try {
      const rows = (await placeNames())[name] ?? [], n = rows.length, p = new Float32Array(n * 3);
      rows.forEach((row, i) => { const q = w.spot(row[1], row[2]); p[i * 3] = q[0]; p[i * 3 + 1] = q[1]; p[i * 3 + 2] = q[2]; }); this.places.set(name, { rows, p, high }); this.at = 0; this.waiting.delete(name);
    } catch { setTimeout(() => this.waiting.delete(name), 8000); }
  }

  /** Decide which names to show. Runs a few times a second; positions follow every frame. */
  #choose(cam) {
    const { stage, show } = this, W = cam.width, H = cam.height, [t, r, b, l] = this.inset, picks = [], taken = [...this.avoid, ...(this.over ?? [])].map(q => q.slice()), old = new Set(this.chosen.map(c => c.id)), most = W < 640 ? 15 : 34;
    const fits = box => { for (const q of taken) if (box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1]) return false; return true; };
    const inside = (x, y) => x > l + 4 && x < W - r - 4 && y > t - 6 && y < H - b - 4;
    const ship = stage.missions?.of[cam.focus]; if (ship?.px > 20 && ship.z > 0) taken.push([ship.x - ship.px * .8, ship.y - ship.px * .7, ship.x + ship.px * .8, ship.y + ship.px * .7]);                    // no names of craters across a spacecraft
    const add = (c, w, h, centred) => { const p = c.where(); if (!p || !inside(p[0], p[1])) return false; const y = p[1] - h / 2 + (c.dy ?? 0), was = this.sides?.get(c.id);
      for (const tidy of c.dots ? [true, false] : [false]) for (const lift of c.dots ? [was?.lift ?? 0, 0, -12, 12] : [0]) for (const left of centred ? [false] : was?.left ? [true, false] : [false, true]) { const x = centred ? p[0] - w / 2 : left ? p[0] - c.dx - w - 3 : p[0] + c.dx - 3, box = [x - 4, y + lift - 2, x + w + 8, y + lift + h + 2]; if (x < l + 5 || x + w > W - r - 5 || !fits(box) || tidy && c.dots.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > 1 && q[0] > box[0] - 1 && q[0] < box[2] - 3 && q[1] > box[1] && q[1] < box[3])) continue; taken.push(box); picks.push({ ...c, centred, left, lift, dy: (c.dy ?? 0) + lift, box }); return true; } return false; };
    const drawn = stage.drawn ?? [];

    // the size of what was swapped out
    for (const { b, R, text, i } of this.#compared(cam)) { const r = () => this.#ringOf(b, R), small = r() < 2.5, words = small ? `${text} is smaller than this dot` : text; add({ id: `size-${i}-${small}`, text: words, cls: 'world', dx: 8, where: () => { const k = Math.max(2.5, r()) * Math.SQRT1_2 * (i ? -1 : 1); return [b.x + k, b.y - k]; } }, widthOf(words, 'world'), 15, false); }
    // from the ground: the points of the compass, just below the horizon
    if (cam.sky?.fov > 12) for (const [text, az] of POINTS) add({ id: 'to-' + text, text, cls: 'compass' + (text.length > 1 ? ' minor' : ''), dx: 0, dy: 17, where: () => { const s = stage.cam.sky, a = az * RAD; return s && this.#ahead([0, 1, 2].map(i => s.north[i] * Math.cos(a) + s.east[i] * Math.sin(a))); } }, widthOf(text, 'world') + 2, 15, true);
    // worlds: the bigger family members first
    if (show.worlds || cam.sky) {
      const list = stage.order.filter(b => b.seen > .5 && b.z > 0 && b.px < (b.name === cam.focus ? 24 : 120) && b.name !== cam.skip && !(cam.sky && (b.px > 26 || b.name !== cam.sky.target && stage.eyes && stage.eyes.shows(b.type === 'star' ? -20 : stage.magnitude(b), b.name) < .3))); list.sort((p, q) => (q.name === this.picked) - (p.name === this.picked) || (q.name === cam.focus) - (p.name === cam.focus) || (!!p.parent - !!q.parent) || q.info.icon - p.info.icon);
      for (const w of list) {
        if (drawn.some(o => o !== w && o !== w.within && o.dist < w.dist && Math.hypot(o.x - w.x, o.y - w.y) < o.px * .98)) continue; const text = titleOf(w), k = widthOf(text, 'world');
        add({ id: `w-${w.name}-${w.guest?.key ?? ''}`, text, cls: w.parent && !w.guest ? 'moon' : 'world', world: w.name, dx: beside(w), where: () => [w.x, w.y], follow: w }, k, 15, false);
      }
    }
    // spacecraft: the one in the middle first, then the best known
    if (stage.missions?.on && !cam.sky) this.#fleet(stage.missions, cam, add, W < 640 ? 8 : 16);
    if (this.mark && !cam.sky) { const w = stage.bodies[this.mark.world]; if (w.px > 80 && w.shape && !w.guest) { const [la, lo] = this.mark.place, p = w.spot(la, lo); add({ id: 'mark', text: this.mark.text, cls: 'event', dx: 9, where: () => this.#onGlobe(w, p, .02) }, widthOf(this.mark.text, 'city'), 15, false); } }                    // the place an event happened at comes before everything else
    if (stage.edges && !cam.sky && !stage.guests.sun) for (const m of stage.edges.marks()) add({ id: m.id, text: m.text, cls: 'place', dx: 0, dy: -12, where: () => { const q = stage.edges.marks().find(k => k.id === m.id); return q ? this.#ahead(q.at) : null; }, place: { world: 'sun', row: [m.text, null, null, 0, 'edge', ''], tell: () => m.tell } }, widthOf(m.text, 'place'), 16, true);
    // where craft have landed
    this.landed = this.mark ? [[...this.mark.place, this.mark.world]] : []; if (stage.missions?.on && !cam.sky && show.places) for (const w of drawn) if (w.px > 105 && w.type === 'world' && !w.guest && w.shape && !(w.info.under && !w.under && w.name !== 'titan')) this.#landed(stage.missions, w, add, W < 640 ? 7 : 14);
    // spots and flares on the Sun, and the clouds they throw off. Stand-ins have no history of their own
    const { sun, earth } = stage.bodies; if (!cam.sky && stage.sunlife && !sun.guest && sun.px > 70 && drawn.includes(sun)) this.#onSun(sun, add, W < 640 ? 4 : 7);
    if (!cam.sky && stage.sunlife && !sun.guest) this.#clouds(add);
    // what is happening on Earth
    if (!cam.sky && !earth.guest && earth.px > 60 && drawn.includes(earth)) this.#happenings(earth, add, W < 640 ? 5 : 9);
    if (!cam.sky && stage.elsewhere) for (const w of drawn) if (w.px > 80 && w.shape && !w.guest && stage.elsewhere.now[w.name]?.length && !(w.info.under && !w.under)) this.#afar(w, add, W < 640 ? 5 : 9);
    this.bare = []; if (!cam.sky && stage.craft?.here.length && !earth.guest && drawn.includes(earth)) this.#craft(earth, add);
    // places on whichever worlds are close
    if (show.places && !cam.sky) for (const w of drawn) if (w.px > 105 && w.type === 'world') { if (!FEATURES[w.as]?.bands && w.as !== 'uranus' && w.as !== 'neptune' && (w.under || !w.info.under)) { const d = this.places.get(w.as); if (w.shape && (!d || d.high !== !!w.globe?.land?.low)) this.#load(w); if (d) this.#features(w, d, cam, add, old, Math.round(clamp(w.px * w.px / 2400, 4, most))); } if (FEATURES[w.as]) this.#specials(w, FEATURES[w.as], cam, add); }
    if (show.stars || cam.sky) this.#stars(cam, add, cam.sky ? 12 : W < 640 ? 14 : 30);
    this.chosen = picks; this.sides = new Map(picks.map(c => [c.id, c]));
  }

  /** What to draw to scale beside or inside the stand-in in the middle of the picture: the world it replaced, and an orbit if it is as big as that. */
  #compared(cam) {
    const b = this.stage.bodies[cam.focus]; if (!b.guest || cam.sky || this.whole) return []; const list = [{ b, R: b.own.R, text: start(the(b.own.info.name)), i: 0 }];
    if (b.R > .8 * AU && b.type === 'hole') list.push({ b, ...(b.R > 60 * AU ? { R: 30.07 * AU, text: 'Neptune’s orbit' } : { R: AU, text: 'Earth’s orbit' }), i: 1 }); return list;
  }
  /** Radius on the screen of a ball of R km at a body's place. */
  #ringOf(b, R) { return b.dist > R * 1.001 ? this.stage.cam.f * R / Math.sqrt(b.dist * b.dist - R * R) : 1e5; }
  #outline(cam) {
    const list = this.#compared(cam); this.outlines.forEach((g, i) => {
      const c = list[i], r = c ? this.#ringOf(c.b, c.R) : 0, on = c && c.b.z > 0 && r < .75 * Math.max(cam.width, cam.height); g.style.display = on ? '' : 'none'; if (!on) return; g.setAttribute('class', r < 2.5 ? 'dot' : i ? 'orbit' : '');
      for (const o of g.children) { o.setAttribute('cx', c.b.x.toFixed(1)); o.setAttribute('cy', c.b.y.toFixed(1)); o.setAttribute('r', Math.max(2.5, r).toFixed(1)); }
    });
  }

  /** Screen place of a point in a world's own radii, or null when it is round the far side. */
  #onGlobe(w, p, low = .12) {
    const M = w.M, k = w.R * w.E, e = w.uniforms.eye.value, vx = e.x - p[0], vy = e.y - p[1], vz = e.z - p[2], d = Math.hypot(vx, vy, vz); if ((vx * p[0] + vy * p[1] + vz * p[2]) / d / Math.hypot(p[0], p[1], p[2]) < low) return null;
    return this.stage.project(w, [(M[0] * p[0] + M[3] * p[1] + M[6] * p[2]) * k, (M[1] * p[0] + M[4] * p[1] + M[7] * p[2]) * k, (M[2] * p[0] + M[5] * p[1] + M[8] * p[2]) * k]);
  }

  /** A satellite's place on the screen, or nothing when Earth is in the way. p: Earth radii, turning with the ground. */
  #inSpace(w, p) {
    const e = w.uniforms.eye.value, d = [p[0] - e.x, p[1] - e.y, p[2] - e.z], a = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, b = e.x * d[0] + e.y * d[1] + e.z * d[2], c = e.x ** 2 + e.y ** 2 + e.z ** 2 - 1, h = b * b - a * c; if (h > 0 && b < 0 && -b - Math.sqrt(h) < a) return null;
    const M = w.M, k = w.R * w.E, v = p.map(x => x * k); return this.stage.project(w, [M[0] * v[0] + M[3] * v[1] + M[6] * v[2], M[1] * v[0] + M[4] * v[1] + M[7] * v[2], M[2] * v[0] + M[5] * v[1] + M[8] * v[2]]);
  }
  /** Every satellite that is drawn gets its name, the best known first. Where there is no room for one, pointing at the dot or tapping it brings it up. */
  #craft(w, add) {
    const { stage } = this, { craft } = stage; if (Math.abs(stage.rate) > .3) return; const rank = c => c.id === stage.marked ? 99 : c.id === this.wanted ? 98 : c.rank, dots = craft.here.map(h => this.#inSpace(w, h.p)).filter(Boolean);
    for (const { c } of [...craft.here].sort((a, b) => rank(b.c) - rank(a.c))) {
      const here = () => { const q = craft.here.find(h => h.c === c); return q && this.#inSpace(w, q.p); }, tag = { id: 'craft-' + c.id, craft: c.id, text: c.name, cls: 'craft', dx: 9, dots, where: here, place: { world: 'earth', row: [c.name, 0, 0, 0, 'craft', ''], craft: c, tell: () => craft.tell(c, uOf(stage.t), day) } };
      if (!add(tag, widthOf(c.name, 'city'), 15, false)) this.bare.push(tag);
    }
  }

  #fleet(missions, cam, add, most) {
    let n = 0; const list = missions.here.filter(b => b.seen > .5 && !b.hid && b.z > 0 && (!missions.marked || b.name === missions.marked || b.name === cam.focus) && b.px < (b.name === cam.focus ? 24 : 90)).sort((a, b) => (b.name === this.picked) - (a.name === this.picked) || (b.name === cam.focus) - (a.name === cam.focus) || (b.name === missions.marked) - (a.name === missions.marked) || b.c.rank - a.c.rank);
    for (const b of list) { if (n >= most) break; if (add({ id: 'm-' + b.name, text: b.info.name, cls: 'craft', world: b.name, dx: beside(b), where: () => b.hid || b.z <= 0 ? null : [b.x, b.y], follow: b }, widthOf(b.info.name, 'city'), 15, false)) n++; }
    for (const q of missions.rising) if (q.seen > .3 && !q.hid) add({ id: 'up-' + q.r.t, text: q.r.mission, cls: 'event', dx: 10, where: () => q.hid || q.z <= 0 ? null : [q.x, q.y] }, widthOf(q.r.mission, 'city'), 15, false);
  }

  /** Screen place of a point relative to the camera (km). */
  #ahead(v) { const { cam } = this.stage, d = q => v[0] * q[0] + v[1] * q[1] + v[2] * q[2], far = -d(cam.back); return far <= 0 ? null : [cam.width / 2 + cam.shift[0] + cam.f * d(cam.right) / far, cam.height / 2 + cam.shift[1] - cam.f * d(cam.up) / far]; }

  /** Landing sites, from the day of the landing on. */
  #landed(missions, w, add, most) {
    let n = 0; for (const e of missions.landings(w.name, this.stage.t)) {
      if (n >= most) break; const [la, lo] = e.place, p = w.spot(la, lo), text = missions.of[e.craft]?.info.name ?? e.mission; this.landed.push([la, lo, w.name]); if (this.mark?.world === w.name && Math.hypot(this.mark.place[0] - la, this.mark.place[1] - lo) < 1) continue;
      if (add({ id: `l-${w.name}-${e.t}`, text, cls: 'dot', dx: 9, where: () => this.#onGlobe(w, p, .05), place: { world: w.name, row: [text, la, lo, 0, 'landing', ''], tell: () => [`${e.title}, ${day(uOf(e.t))}${e.site ? `. ${e.site}` : ''}.`, e.detail + '.'] } }, widthOf(text, 'city'), 15, false)) n++;
    }
  }

  #onSun(b, add, most) {
    const { sunlife: life } = this.stage, at = (la, lo) => { const c = Math.cos(la * RAD); return [c * Math.cos(lo * RAD), c * Math.sin(lo * RAD), Math.sin(la * RAD)]; };
    for (const { f, lat, lon } of life.burning.slice(0, 2)) { const p = at(lat, lon), title = life.flareTitle(f); add({ id: 'flare-' + f[0], text: title, cls: 'event', dx: 12 + Math.min(110, .06 * b.px), where: () => this.#onGlobe(b, p, .12), place: { world: 'sun', row: [title, lat, lon, 0, 'flare', ''], tell: () => life.tellFlare(f) } }, widthOf(title, 'city'), 15, false); }
    for (const g of life.groups.slice(0, most)) { if (g.area < 60) break; const p = at(g.lat, g.lon), title = 'Sunspots'; add({ id: 'spots-' + g.i, text: title, cls: 'place', dx: 8 + Math.min(60, .8 * g.area ** .33 * RAD * b.px), where: () => this.#onGlobe(b, p, .12), place: { world: 'sun', row: [title, g.lat, g.lon, 0, 'spots', ''], tell: () => life.tellSpot(life.groups.find(q => q.i === g.i) ?? g) } }, widthOf(title, 'place'), 16, false); }
  }

  #clouds(add) {
    const { stage } = this, { cam, sunlife: life } = stage, sun = stage.bodies.sun; let n = 0;
    for (const e of life.clouds) { if (n > 1 || e.fade < .15) continue; const title = life.cloudTitle(e.c), here = () => { const now = life.clouds.find(q => q.c === e.c); if (!now) return null; const [x, y, z] = now.at, d = v => x * v[0] + y * v[1] + z * v[2], far = -d(cam.back); if (far <= 0) return null; const X = cam.width / 2 + cam.shift[0] + cam.f * d(cam.right) / far, Y = cam.height / 2 + cam.shift[1] - cam.f * d(cam.up) / far; return Math.hypot(X - sun.x, Y - sun.y) > sun.px + 14 ? [X, Y] : null; }; if (add({ id: 'cloud-' + e.c[0], text: title, cls: 'event', dx: 8, where: here, place: { world: 'sun', row: [title, 0, 0, 0, 'cloud', ''], tell: () => life.tellCloud(e.c) } }, widthOf(title, 'city'), 15, false)) n++; }
  }

  /** Storms, earthquakes, eruptions and the like, at the date shown. */
  #happenings(w, add, most) {
    const { stage } = this, { storms, nature } = stage, near = []; if (!w.shape) return; let n = 0;
    for (const e of nature?.now ?? []) { if (n >= most) break; const [, , , la, lo] = e.r; if (la === null || la === undefined || e.said.weight < 1) continue; const p = w.spot(la, lo), title = e.said.title; if (add({ id: `n-${e.r[0]}-${la}`, text: title, cls: 'event', dx: 10, where: () => this.#onGlobe(w, p, .05), place: { world: 'earth', row: [title, la, lo, 0, 'event', ''], tell: () => [e.said.detail + '.', ...(e.said.loose ? [VAGUE[e.said.loose]] : [])] } }, widthOf(title, 'city'), 15, false)) n++; }
    if (Math.abs(stage.rate) < 2.5) for (const s of [...(storms?.here ?? [])].sort((a, b) => b.wind - a.wind).slice(0, most)) {
      if (s.shown < .1) continue; const title = storms.title(s.i, s.wind), here = () => { const q = storms.state(s.i, uOf(stage.t)); return q && this.#onGlobe(w, w.spot(q.lat, q.lon), .05); };
      add({ id: 's-' + s.i, text: title, cls: 'event storm', dx: 13, where: here, place: { world: 'earth', row: [title, s.lat, s.lon, 0, 'storm', ''], storm: s.i, tell: () => storms.tell(s.i, uOf(stage.t)) } }, widthOf(title, 'city'), 15, false);
    }
  }

  /** The same for the other worlds and the Moon. */
  #afar(w, add, most) {
    const { elsewhere } = this.stage; let n = 0;
    for (const { r, said, lat, lon, what } of elsewhere.now[w.name]) {
      if (n >= most) break; if (lat === null || lon === null || Math.abs(lat) > 85 && what !== 'plume' && what !== 'seasonal cap') continue; const p = w.spot(lat, lon), text = said.label, how = what === 'dust storm' && elsewhere.dust?.how;
      if (add({ id: `e-${w.name}-${r.u}-${r[5]}`, text, cls: 'event', dx: 10, where: () => this.#onGlobe(w, w.name === 'jupiter' ? w.spot(lat, elsewhere.lonAt('jupiter', r[6], this.stage.t)) : p, .05), place: { world: w.name, row: [text, lat, lon, 0, 'event', ''], tell: () => [said.detail + '.', ...(r[6] === null ? ['Its longitude was not recorded, so it is drawn at a likely spot.'] : []), ...(how === 'measured' ? ['The dust you see is as spacecraft measured it.'] : how === 'borrowed' ? ['No spacecraft mapped the dust that year. Its spread is borrowed from the great storm of 2001.'] : []), ...(said.loose ? [VAGUE[said.loose]] : [])] } }, widthOf(text, 'city'), 15, false)) n++;
    }
  }

  #features(w, { rows, p }, cam, add, old, most) {
    const e = w.uniforms.eye.value, ex = e.x, ey = e.y, ez = e.z, scale = cam.f / w.R, cap = Math.min(cam.width, cam.height) * .95, found = [], need = 24;
    const across = Math.min(cam.width, cam.height) / cam.f * (Math.hypot(ex, ey, ez) - 1) * w.R, step = w.as === 'earth' ? 1 + STEPS.filter(km => across < km).length : 0;   // km of ground across the view
    for (let i = 0; i < rows.length; i++) {
      const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], vx = ex - x, vy = ey - y, vz = ez - z, d2 = vx * vx + vy * vy + vz * vz, up = vx * x + vy * y + vz * z; if (up <= 0) continue; const d = Math.sqrt(d2), c = up / d / Math.hypot(x, y, z); if (c < .2) continue;
      const kind = rows[i][4]; if (kind === 'landing site' && this.landed.some(q => q[2] === w.name && Math.hypot(q[0] - rows[i][1], q[1] - rows[i][2]) < 1)) continue; const px = Math.max(rows[i][3], kind === 'landing site' ? 60 : 0) * scale / d, famous = step && rows[i][7]; if (step && rows[i][6] > step) continue;
      const ok = kind === 'city' || kind === 'capital' ? px > 9 : famous && px < cap ? px > 7 : px > need && px < cap * (kind === 'ocean' || kind === 'continent' ? 2 : 1.1); if (!ok) continue;
      const id = `p-${w.name}-${w.as}-${i}`, big = Math.min(px, cap * .5) * (WEIGHT[kind] ?? .7) * (.45 + .55 * c) * (old.has(id) ? 1.3 : 1) * (famous ? 2.5 : 1); found.push([big, i, id, kind, px]);
    }
    found.sort((a, b) => b[0] - a[0]); let n = 0;
    if (step) { const turn = {}; for (const f of found) { const g = GROUP(f[3]); turn[g] = (turn[g] ?? 0) + 1; f[0] = turn[g] / SHARE[step][g]; } found.sort((a, b) => a[0] - b[0]); }
    for (const [, i, id, kind, px] of found.slice(0, 220)) {
      if (n >= most) break; if (across < 250 && w.globe?.land?.far) { const s = w.spot(rows[i][1], rows[i][2]); for (let k = 0; k < 3; k++) p[i * 3 + k] = s[k]; }      // up close, on the finer heights that have come in since
      const text = rows[i][0], q = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]], dots = DOTS.has(kind) || (step && rows[i][7] && px < 46), land = kind === 'country' || kind === 'continent', large = kind === 'continent' || (!dots && !land && px > 230), cls = dots ? kind === 'city' ? 'city' : kind === 'capital' ? 'city capital' : 'dot' : land ? 'land' + (large ? ' large' : '') : (WATER.has(kind) ? 'water' : 'place') + (large ? ' large' : ''), font = dots ? 'city' : large ? 'large' : land ? 'land' : 'place';
      if (add({ id, text, cls, dx: dots ? 9 : 0, where: () => this.#onGlobe(w, q), place: { world: w.name, as: w.as, row: rows[i] } }, widthOf(text, font), large ? 19 : 16, !dots)) n++;
    }
  }

  #specials(w, f, cam, add) {
    const { stage } = this, e = w.uniforms.eye.value, d = Math.hypot(e.x, e.y, e.z), mid = Math.atan2(e.y, e.x), polar = Math.abs(e.z) / d > .9;
    for (const [text, where, size, about] of f.storms ?? []) {
      const at = where === 'redspot' ? [stage.redspot.latitude, 38.2] : where, p = w.spot(at[0], at[1]), est = where === 'redspot' && (stage.t < stage.redspot.track[0][0] - 200 || stage.t > stage.redspot.track.at(-1)[0] + 730);
      add({ id: 's-' + text, text, cls: 'place', dx: 0, dy: 0, where: () => this.#onGlobe(w, p, .16), place: { world: w.name, row: [text, at[0], at[1], size, 'storm', about + (est ? ' Its position on this date is an estimate: Hubble tracked it from 2015 to 2025.' : '')], hideAt: where === 'redspot' } }, widthOf(text, 'place'), 16, true);
    }
    if (f.unseen) { const [la, lo, about] = f.unseen, p = w.spot(la, lo), text = 'Not mapped yet'; add({ id: 'u-' + w.name, text, cls: 'place', dx: 0, where: () => this.#onGlobe(w, p, .22), place: { world: w.name, row: [text, null, null, 0, 'unseen', about] } }, widthOf(text, 'place'), 16, true); }
    // cloud bands wrap the whole planet, so their names sit left of the middle of the side we see
    if (!polar) for (const [text, lat] of f.bands ?? []) add({ id: 'b-' + text, text, cls: 'place', dx: 0, where: () => { const e2 = w.uniforms.eye.value, m = Math.atan2(e2.y, e2.x), q = w.spot(lat, m / RAD - 33); return this.#onGlobe(w, q, .2); }, place: { world: w.name, row: [text, lat, null, 0, 'cloud band', ''] } }, widthOf(text, 'place'), 16, true);
    if (w.rings && Math.abs(e.z) / d > .035) for (const [text, r] of f.rings ?? []) {
      const k = r / w.R, wide = (w.as === 'saturn' ? 4200 : 1300) * cam.f / w.R / d; if (wide < 13) continue;
      add({ id: 'r-' + text, text, cls: 'place', dx: 6, where: () => { const e2 = w.uniforms.eye.value, a = Math.atan2(e2.y, e2.x) - 1.22, M = w.M, x = Math.cos(a) * k * w.R * w.E, y = Math.sin(a) * k * w.R * w.E; return stage.project(w, [M[0] * x + M[3] * y, M[1] * x + M[4] * y, M[2] * x + M[5] * y]); }, place: { world: w.name, row: [text, null, null, 0, 'ring', ''] } }, widthOf(text, 'place'), 16, false);
    }
  }

  #stars(cam, add, most) {
    const { stage } = this, P = stage.starPlaces, { back } = cam; let n = 0;
    for (const [i, name] of stage.starNames) {
      if (n >= most) break; const x = P[i * 3] / 32767, y = P[i * 3 + 1] / 32767, z = P[i * 3 + 2] / 32767, depth = -(x * back[0] + y * back[1] + z * back[2]); if (depth < .1) continue;
      if (cam.sky && (x * cam.sky.up[0] + y * cam.sky.up[1] + z * cam.sky.up[2] < .012 || stage.eyes?.shows(stage.starMag[i] / 25 - 1.5) < .5)) continue; const where = () => { const c = this.stage.cam, q = -(x * c.back[0] + y * c.back[1] + z * c.back[2]); return q <= 0 ? null : this.#bent([c.width / 2 + c.shift[0] + c.f * (x * c.right[0] + y * c.right[1] + z * c.right[2]) / q, c.height / 2 + c.shift[1] - c.f * (x * c.up[0] + y * c.up[1] + z * c.up[2]) / q]); }, p = where(); if (!p) continue;
      if ((stage.drawn ?? []).some(o => Math.hypot(o.x - p[0], o.y - p[1]) < o.px)) continue; if (add({ id: 'star-' + i, text: name, cls: 'star', dx: 7, where, star: name }, widthOf(name, 'city'), 14, false)) n++;
    }
  }

  /** A black hole pushes the stars behind it outwards on the picture. Close to one the names would be lost, so they go. */
  #bent(p) {
    const h = this.stage.pit; if (!h) return p; const { f } = this.stage.cam, ring = 4 * h.guest.mass * h.E / h.dist; if (ring > .03) return null; const x = p[0] - h.x, y = p[1] - h.y, r = Math.hypot(x, y) / f, k = .5 + Math.sqrt(.25 + ring / (r * r)); return [h.x + x * k, h.y + y * k];
  }

  update(now, cam, inset, moving) {
    this.inset = inset; if (now - this.at > (moving ? 160 : 420)) { this.#choose(cam); this.at = now; }
    this.#outline(cam); const keep = new Set();
    for (const c of this.chosen) {
      const p = c.where(); if (!p) continue; let s = this.live.get(c.id);
      if (!s) { s = document.createElement('span'); s.textContent = c.text; s.className = c.cls; this.root.append(s); this.live.set(c.id, s); s.offsetWidth; } if (s.dataset.cls !== c.cls) { s.className = c.cls; s.dataset.cls = c.cls; } keep.add(c.id); s.leaving = 0; s.style.opacity = c.follow ? clamp(c.follow.seen, 0, 1) : 1;
      const dx = c.follow ? beside(c.follow) : c.dx, x = p[0] + (c.centred ? 0 : c.left ? -dx : dx), y = p[1] + (c.dy ?? 0); c.x = p[0]; c.y = p[1]; s.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(${c.centred ? '-50%' : c.left ? '-100%' : '0'}, -50%)`;
      const w = c.box[2] - c.box[0], h = c.box[3] - c.box[1]; c.hit = [x - (c.centred ? w / 2 : c.left ? w : 4), y - h / 2, x + (c.centred ? w / 2 : c.left ? 4 : w), y + h / 2];
    }
    for (const [id, s] of this.live) if (!keep.has(id)) { if (!s.leaving) { s.leaving = now; s.style.opacity = 0; } else if (now - s.leaving > 320) { s.remove(); this.live.delete(id); } }
  }

  /** What is under a tap: a satellite's own dot first, then a name, then a dot close by. A dot that had no room for its name gets one now. */
  hit(x, y) {
    let best = null, near = 14, dot = null, off = 12; for (const c of [...this.chosen, ...this.bare ?? []]) if (c.craft !== undefined) { const p = c.where(), d = p ? Math.hypot(p[0] - x, p[1] - y) : 99; if (d < off) { off = d; dot = c; } }
    if (off > 5) for (const c of this.chosen) { if (!c.hit) continue; const d = Math.hypot(Math.max(c.hit[0] - x, 0, x - c.hit[2]), Math.max(c.hit[1] - y, 0, y - c.hit[3])); if (d < near) { near = d; best = c; } }
    if (dot && (!best || off < near)) best = dot; if (best?.craft !== undefined && this.bare?.includes(best) && this.wanted !== best.craft) { this.wanted = best.craft; this.at = 0; } return best;
  }
}
