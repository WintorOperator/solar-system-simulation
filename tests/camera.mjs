// The camera without a screen: the page's own camera code, the real places and shapes of the worlds, and a hand that drags. Millions of moves in a few seconds.
// All parts:  node tests/camera.mjs        One of them:  node tests/camera.mjs grip        What there is:  node tests/camera.mjs --list
// Another version of the code:  node tests/camera.mjs --code main
import { modules, option, readJSON, test } from './base.mjs';

const RAD = Math.PI / 180;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(...a);
const unit = a => a.map(v => v / len(a));
const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) / RAD;
const degrees = v => `${v.toFixed(1)}°`;

// The camera asks for the time to know how fast a hand was. Here it gets a clock that only moves when the test says so.
let clock = 1000;
const tick = (ms = 16) => (clock += ms);

let code = null;
/** A camera over a world, as large as a window on a computer. */
const studio = async ({ W = 1280, H = 800, inset = [70, 0, 110, 0] } = {}) => {
  globalThis.matchMedia ??= () => ({ matches: false });
  Object.defineProperty(globalThis, 'performance', { value: { now: () => clock }, configurable: true });
  if (!code) {
    const load = modules(option('code'));
    code = { ...(await load('ephemeris')), ...(await load('view')), time: await load('time') };
    code.time.setClock(readJSON('data/clock.json'));
    await code.loadBasics('data/', async file => readJSON(file));
    await code.loadCentury(9850.5, async file => readJSON(file));
  }
  const E = code;
  const t = 9850.5; // 20 December 2026
  const bodies = {};
  const rings = { saturn: 2.33, uranus: 2, jupiter: 1, neptune: 1 };
  for (const name of ['sun', ...E.PLANETS, 'moon', 'titan', 'io', 'phobos']) {
    const sun = name === 'sun';
    const radii = E.radii(name);
    const at = E.position(name, t);
    const M = sun ? new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1]) : E.orientation(name, t);
    const R = (radii[0] * radii[1] * radii[2]) ** (1 / 3);
    const info = { layers: [{ folder: 'x' }] };
    bodies[name] = {
      name,
      as: name,
      type: sun ? 'star' : 'world',
      R,
      radii,
      M,
      at,
      shown: at,
      outer: rings[name] ?? 1,
      info,
      sun: sun ? [1, 0, 0] : unit(at.map(v => -v)),
      E: 1,
    };
  }
  const far = bodies.jupiter.at.map(v => v * 1.2);
  const M = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  bodies.probe = {
    name: 'probe',
    as: 'probe',
    type: 'craft',
    ruler: 'sun',
    R: 0.003,
    radii: [0.003, 0.003, 0.003],
    M,
    at: far,
    shown: far,
    outer: 1,
    info: {},
    sun: unit(far.map(v => -v)),
    c: {},
  };
  const missions = { look: () => ({ lat: 12 * RAD, lon: 0.5 }) };
  const stage = {
    bodies,
    index: { x: { c: 3 } },
    missions,
    options: {},
    guests: {},
    squeezed: true,
    how: {},
    reaches: () => false,
    raised: () => false,
    places: {},
    chosen: n => bodies[n],
  };
  const V = new E.View(stage);
  V.resize(W, H, inset);
  V.closest = () => 0.5;
  for (let i = 0; i < 90; i++) V.update(0.016);

  const fresh = {
    spin: null,
    goal: null,
    flight: null,
    swing: null,
    held: null,
    straighten: 0,
    drift: 0,
    poise: null,
    high: null,
    landed: false,
    lift: 0,
    tread: 0,
    quiet: 0,
    tilt: 0,
    frame: 'space',
  };
  /** Look at a world, straight away. disc: how large it is drawn, as a radius in dots. The angles in degrees. */
  const look = (name, { lat, lon, heading, tilt = 0, disc, range, frame } = {}) => {
    Object.assign(V, fresh, V.welcome(name));
    if (lat !== undefined) V.lat = lat * RAD;
    if (lon !== undefined) V.lon = lon * RAD;
    if (heading !== undefined) V.heading = heading * RAD;
    V.tilt = tilt * RAD;
    if (disc) V.range = bodies[name].R * (Math.sqrt(1 + (V.f / disc) ** 2) - 1);
    if (range) V.range = range;
    if (frame) V.frame = frame;
    for (let i = 0; i < 3; i++) V.update(0.016);
  };
  const cam = () => {
    const p = V.pose(V);
    return { ...p, c: unit(p.C) };
  };
  /** The spot of smooth ground under a dot of the screen, and the dot over a spot. */
  const spot = (x, y) => {
    const p = cam();
    const { M, radii } = bodies[V.focus];
    const own = v => [0, 3, 6].map((k, i) => (M[k] * v[0] + M[k + 1] * v[1] + M[k + 2] * v[2]) / radii[i]);
    const X = x - W / 2 - V.shift[0];
    const Y = H / 2 + V.shift[1] - y;
    const d = unit([0, 1, 2].map(i => p.right[i] * X + p.up[i] * Y - p.back[i] * V.f));
    const [A, B] = [own(p.C), own(d)];
    const [aa, b] = [dot(B, B), dot(A, B)];
    const q = b * b - aa * (dot(A, A) - 1);
    return q < 0 || b > 0 ? null : p.C.map((v, i) => v + (d[i] * (-b - Math.sqrt(q))) / aa);
  };
  const pixel = g => {
    const p = cam();
    const v = g.map((q, i) => q - p.C[i]);
    const z = -dot(v, p.back);
    return z > 0 ? [W / 2 + V.shift[0] + (dot(v, p.right) / z) * V.f, H / 2 + V.shift[1] - (dot(v, p.up) / z) * V.f] : null;
  };
  const middle = () => {
    const p = cam();
    const z = dot(p.C, p.back);
    return [W / 2 + V.shift[0] - (dot(p.C, p.right) / z) * V.f, H / 2 + V.shift[1] + (dot(p.C, p.up) / z) * V.f];
  };
  const disc = () => {
    const { R } = bodies[V.focus];
    return (R / Math.sqrt(dot(cam().C, cam().C) - R * R)) * V.f;
  };
  return { V, W, H, bodies, look, cam, spot, pixel, middle, disc };
};

/** Mountains that are easy to work out: ridges of three sizes, up to about 5 km high. */
const high = (lat, lon) => {
  const wave = (x, y, k, s) => Math.sin(x * k + s) * Math.cos(y * k * 1.13 + 2 * s) + 0.5 * Math.sin((x * 0.8 + y * 0.6) * k * 1.7 + 3 * s);
  const x = lon * 111.2 * Math.cos(lat * RAD);
  const y = lat * 111.2;
  return 3.2 + 0.8 * wave(x, y, (2 * Math.PI) / 22, 1) + 0.4 * wave(x, y, (2 * Math.PI) / 7, 2) + 0.14 * wave(x, y, (2 * Math.PI) / 2.1, 3);
};

export default await test(import.meta.url, {
  walls: {
    what: 'Can a world be turned as far as you like, in every direction, at an even speed?',
    async run({ say }) {
      const { V, look, middle, cam } = await studio({ W: 1440, H: 900 });
      const views = [
        ['earth', {}],
        ['saturn', {}],
        ['uranus', {}],
        ['probe', {}],
        ['sun', { disc: 200 }],
        ['sun', {}],
        ['earth', { disc: 60 }],
        ['earth', { disc: 420 }],
        ['earth', { heading: 35 }],
        ['earth', { lat: 60 }],
        ['earth', { lat: 80 }],
      ];
      for (const [world, o] of views) {
        const found = [];
        let ok = true;
        for (const [way, dx, dy] of [
          ['right', 40, 0],
          ['left', -40, 0],
          ['up', 0, -40],
          ['down', 0, 40],
        ]) {
          look(world, o);
          const [x, y] = middle();
          const from = y + (world === 'sun' && !o.disc ? 150 : 10); // beside the Sun, not on it
          V.grab(x, from);
          let was = cam();
          const speeds = [];
          for (let i = 1; i <= 60; i++) {
            tick();
            V.drag(dx, dy, x + dx * i, from + dy * i);
            const now = cam();
            speeds.push(Math.abs(Math.asin(Math.max(-1, Math.min(1, dot(now.c, dx ? was.right : unit(cross(was.c, was.right)))))) / RAD));
            was = now;
          }
          const slowest = Math.min(...speeds.slice(8));
          const fastest = Math.max(...speeds);
          if (slowest < 0.3 * fastest) ok = false;
          found.push(`${way} ${degrees(slowest)} to ${degrees(fastest)}`);
        }
        say(`${world} ${JSON.stringify(o)} turns on and on`, ok, `for every 40 px: ${found.join(', ')}`);
      }
    },
  },
  grip: {
    what: 'Does the ground stay under the finger, from the whole globe down to 9 km?',
    async run({ say }) {
      const { V, W, H, look, spot, pixel, middle, disc } = await studio({ W: 1440, H: 900 });
      // [name, view, how far the ground may slip in dots, how far the picture may turn round in one step of 10 dots]
      const views = [
        ['a small globe', { disc: 200 }, 40, 13],
        ['a large globe', { disc: 420 }, 36, 5],
        ['a globe, leaning', { range: 15000, tilt: 50 }, 16, 2],
        ['from 2,300 km', { range: 2300 }, 2, 1],
        ['from 900 km', { range: 900 }, 2, 1],
        ['from 90 km', { range: 90 }, 2, 1],
        ['from 9 km', { range: 9 }, 2, 1],
        ['from 900 km, leaning', { range: 900, tilt: 55 }, 4, 1],
        ['from 9 km, leaning', { range: 9, tilt: 64 }, 4, 1],
      ];
      for (const [name, o, slip, round] of views) {
        let worst = [0, ''];
        let turn = 0;
        for (const lat of [0, 35, 60, 75, 86, 89.9])
          for (const [way, dx, dy] of [
            ['sideways', 10, 0],
            ['upright', 0, 10],
            ['slanting', 7, 7],
          ]) {
            look('earth', { lat, lon: 40, heading: 0, ...o });
            const big = disc();
            const span = Math.min(150, big * 0.5);
            const inside = (v, size) => Math.min(size - 200, Math.max(200, v));
            const [mx, my] = big < 2000 ? middle().map((v, i) => inside(v, [W, H][i])) : [W / 2, H / 2];
            const [x, y] = [mx - (dx / 10) * span, my - (dy / 10) * span + (way === 'sideways' ? 30 : 0)];
            const g = spot(x, y);
            if (!g) continue;
            V.grab(x, y);
            let was = V.pose(V);
            for (let i = 1; i <= Math.round(span / 5); i++) {
              tick();
              V.drag(dx, dy, x + dx * i, y + dy * i);
              const p = pixel(g);
              const off = p ? Math.hypot(p[0] - x - dx * i, p[1] - y - dy * i) : 999;
              if (off > worst[0]) worst = [off, `${way} at ${lat}° north`];
              const now = V.pose(V);
              turn = Math.max(turn, Math.abs(Math.atan2(dot(now.right, was.up), dot(now.right, was.right)) / RAD));
              was = now;
            }
          }
        say(
          name,
          worst[0] <= slip && turn <= round,
          `slips ${worst[0].toFixed(0)} px at most${worst[1] ? ` (${worst[1]})` : ''}, the picture turns ${degrees(turn)} at most in a step of 10 px`,
        );
      }
    },
  },
  mountains: {
    what: 'Over rugged ground: is the very spot of mountain held, does the camera stay put afterwards, does zooming go to that spot?',
    async run({ say }) {
      const { V, W, H, look, bodies } = await studio({ W: 1440, H: 900 });
      const { M, radii } = bodies.earth;
      let there = 1;
      bodies.earth.globe = { land: { places: true, far: true, exact: (lat, lon) => [high(lat, lon) * there, 1] } };
      bodies.earth.info.level = false;
      const above = P => {
        const d = [0, 3, 6].map(k => M[k] * P[0] + M[k + 1] * P[1] + M[k + 2] * P[2]);
        const u = unit(d);
        return len(d) - 1 / Math.hypot(...u.map((v, i) => v / radii[i])) - high(Math.atan2(u[2], Math.hypot(u[0], u[1])) / RAD, Math.atan2(u[1], u[0]) / RAD) * there;
      };
      /** Where the line of sight through a dot meets the mountains. */
      const spot = (x, y) => {
        const p = V.pose(V);
        const X = x - W / 2 - V.shift[0];
        const Y = H / 2 + V.shift[1] - y;
        const d = unit([0, 1, 2].map(i => p.right[i] * X + p.up[i] * Y - p.back[i] * V.f));
        const at = s => p.C.map((v, i) => v + d[i] * s);
        let near = 0.01;
        while (above(at(near * 1.02)) > 0) near *= 1.02;
        let far = near * 1.02;
        for (let i = 0; i < 40; i++) {
          const half = (near + far) / 2;
          if (above(at(half)) > 0) near = half;
          else far = half;
        }
        return at(far);
      };
      const pixel = g => {
        const p = V.pose(V);
        const v = g.map((q, i) => q - p.C[i]);
        const z = -dot(v, p.back);
        return [W / 2 + V.shift[0] + (dot(v, p.right) / z) * V.f, H / 2 + V.shift[1] - (dot(v, p.up) / z) * V.f];
      };
      const over = (range, tilt) => {
        look('earth', { lat: 28, lon: 87, heading: 0, range, tilt, frame: 'ground' });
        for (let i = 0; i < 40; i++) V.update(0.016);
      };
      for (const [range, tilt] of [
        [60, 0],
        [30, 0],
        [30, 64],
        [12, 64],
        [5, 64],
        [2, 45],
      ]) {
        let slip = 0;
        let after = 0;
        for (const [dx, dy] of [
          [6, 0],
          [0, 5],
          [5, 4],
        ]) {
          over(range, tilt);
          const [x, y] = [W / 2 - 25 * dx, H / 2 + 40 - (dy ? 90 : 0)];
          const g = spot(x, y);
          V.grab(x, y);
          for (let i = 1; i <= 50; i++) {
            tick();
            V.drag(dx, dy, x + dx * i, y + dy * i);
            V.update(0.016);
            const p = pixel(g);
            slip = Math.max(slip, Math.hypot(p[0] - x - dx * i, p[1] - y - dy * i));
          }
          const a = V.pose(V);
          for (let i = 0; i < 60; i++) {
            tick();
            V.update(0.016);
          }
          const b = V.pose(V);
          after = Math.max(after, (len(a.C.map((v, i) => v - b.C[i])) / range) * V.f, Math.acos(Math.min(1, dot(a.back, b.back))) * V.f);
        }
        // straight ahead at 12 km a ridge comes between the camera and the spot, which costs some 30 px
        say(
          `${range} km up${tilt ? `, leaning by ${tilt}°` : ''}: the mountain stays under the finger`,
          slip < (range === 12 ? 40 : 3) && after < 0.5,
          `slips ${slip.toFixed(1)} px at most, and the picture moves ${after.toFixed(2)} px after letting go`,
        );
      }
      for (const [range, tilt] of [
        [60, 0],
        [12, 64],
      ]) {
        over(range, tilt);
        const [x, y] = [W / 2 + 160, H / 2 - 60];
        const g = spot(x, y);
        let slip = 0;
        V.zoomBy(0.57, { x, y });
        for (let i = 0; i < 60; i++) {
          tick();
          V.update(0.016);
          const p = pixel(g);
          slip = Math.max(slip, Math.hypot(p[0] - x, p[1] - y));
        }
        say(
          `zooming towards a mountainside from ${range} km goes to that very spot`,
          slip < 2,
          `it moves ${slip.toFixed(1)} px at most, ${range} to ${V.range.toFixed(1)} km`,
        );
      }
      there = 0; // the heights arrive a moment after the camera
      over(12, 64);
      there = 1;
      let was = len(V.pose(V).C);
      let most = 0;
      let all = 0;
      for (let i = 0; i < 60; i++) {
        V.update(0.016);
        const now = len(V.pose(V).C);
        most = Math.max(most, Math.abs(now - was));
        all += now - was;
        was = now;
      }
      say(
        'mountains that arrive late lift the camera gently',
        (most / 12) * V.f < 20,
        `${all.toFixed(1)} km up, at most ${((most / 12) * V.f).toFixed(0)} px in one picture`,
      );
    },
  },
  random: {
    what: 'Random hands: drags, flicks, pinches, twists, leans, wheels, keys, the compass and flights, in random views',
    async run({ say, known, tell }) {
      const scenes = +option('scenes', 2500);
      let moves = 0;
      let impossible = 0;
      let walls = 0;
      const lost = [];
      const jerks = [];
      for (const [W, H, seed] of [
        [390, 844, 3],
        [390, 844, 7],
        [1280, 800, 11],
      ]) {
        let state = +option('seed', seed);
        const chance = () => (state = (state * 1664525 + 1013904223) % 4294967296) / 4294967296;
        const pick = list => list[Math.floor(chance() * list.length)];
        const between = (a, b) => a + (b - a) * chance();
        const { V, bodies, look } = await studio({ W, H, inset: [70, 0, 150, 0] });
        for (const w of ['earth', 'mars']) bodies[w].globe = { land: { places: w === 'earth' || null, far: true, exact: (lat, lon) => [high(lat / 40, lon / 40), 1] } };
        const view = () => {
          const c = V.update(0);
          return { back: [...c.back], up: [...c.up] };
        };
        const good = () => ['lat', 'lon', 'heading', 'tilt', 'range', 'lift'].every(k => Number.isFinite(V[k])) && Math.abs(V.lat) <= Math.PI / 2 + 1e-9;
        const pass = (pictures, act = () => {}) => {
          for (let i = 0; i < pictures; i++) {
            tick();
            act(i);
            V.update(0.016);
            moves++;
          }
        };
        for (let scene = 0; scene < scenes; scene++) {
          const world = pick(['earth', 'earth', 'mars', 'saturn', 'uranus', 'jupiter', 'sun', 'moon', 'probe']);
          const { R } = bodies[world];
          const o = {
            lat: pick([0, 89.99, -89.99, between(-90, 90), between(80, 90)]),
            lon: between(-180, 180),
            heading: pick([0, 0, 180, between(-180, 180)]),
            tilt: pick([0, 0, between(0, 80)]),
          };
          if (world === 'sun') o.range = pick([R * between(1, 30), 14 * 1.496e8 * between(0.3, 3)]);
          else o.range = R * Math.exp(between(Math.log(world === 'probe' ? 0.6 : 2e-3), Math.log(20)));
          look(world, o);
          if (chance() < 0.5) V.poise = null;
          for (let i = 0; i < 6; i++) V.update(0.016);
          for (let gesture = 0; gesture < 8; gesture++) {
            const [x, y, way, v] = [between(20, W - 20), between(90, H - 160), between(0, 2 * Math.PI), between(1, 40)];
            const [dx, dy] = [v * Math.cos(way), v * Math.sin(way)];
            const what = pick(['drag', 'drag', 'drag', 'pinch', 'lean', 'wheel', 'keys', 'compass', 'fly']);
            if (what === 'drag') {
              V.grab(x, y);
              const steps = Math.floor(between(5, 40));
              let all = 0;
              let was = view();
              for (let i = 1; i <= steps; i++) {
                tick();
                V.drag(dx, dy, x + dx * i, y + dy * i);
                moves++;
                const now = view();
                const big = Math.max(192, (R * V.f) / V.range); // how large the world is drawn: the smaller, the further a dot may turn it
                const turned = Math.max(angle(was.back, now.back), angle(was.up, now.up));
                const allowed = (v * (6 / big + 3 / Math.min(big, 450))) / RAD + 2;
                all += turned;
                if (!good()) break;
                if (turned > allowed)
                  jerks.push({
                    much: turned / allowed,
                    words: `${turned.toFixed(0)}° for ${v.toFixed(0)} px at ${V.focus}, ${Math.round(V.range).toLocaleString('en-GB')} km up, ${Math.abs(V.lat / RAD).toFixed(1)}° from its equator`,
                  });
                was = now;
                if (chance() < 0.3) V.update(0.016);
              }
              if (steps > 20 && v > 10 && world !== 'sun' && all < (0.15 * v * steps) / Math.max(192, (R * V.f) / V.range) / RAD) walls++;
              V.fling();
              pass(20);
            } else if (what === 'pinch') {
              let [X, Y] = [x, y];
              V.grab(X, Y);
              pass(20, () => {
                const [nx, ny] = [X + between(-6, 6), Y + between(-6, 6)];
                V.pinch({ x: X, y: Y }, { x: nx, y: ny }, between(0.93, 1.07), chance() < 0.5 ? between(-0.05, 0.05) : 0);
                [X, Y] = [nx, ny];
              });
              V.coast(between(-5, 5), { x: X, y: Y });
              V.settle();
            } else if (what === 'lean')
              pass(15, () => {
                V.lean(between(-0.02, 0.06));
                V.twist(between(-0.05, 0.05));
              });
            else if (what === 'wheel')
              for (let i = 0; i < 4; i++) {
                V.zoomBy(pick([0.57, 1.75]), chance() < 0.7 ? { x, y } : null);
                pass(12);
              }
            else if (what === 'keys') {
              V.loosen();
              pass(25, () => V.drag(between(-7, 7), between(-7, 7)));
            } else if (what === 'compass') {
              V.level();
              V.spin = null;
              pass(150);
              if (!V.spin && Math.abs(V.lat / RAD) < 89.9 && (Math.abs(V.heading) > 1e-6 || V.tilt > 1e-6))
                lost.push(`compass at ${V.focus}: still turned by ${degrees(V.heading / RAD)}`);
            } else {
              V.fly({ focus: pick(['mars', 'moon', 'saturn']) });
              for (let i = 0; i < 60; i++) {
                tick();
                if (i % 3 === 0) V.drag(between(-9, 9), between(-9, 9), x, y);
                if (i === 20) V.zoomBy(0.6);
                V.update(0.05);
              }
              for (let i = 0; i < 80; i++) V.update(0.05);
              if (V.flight) lost.push(`flight to ${V.focus}`);
            }
            if (!good()) impossible++;
            if (!good() || what === 'fly') break;
          }
        }
      }
      const million = (jerks.length / moves) * 1e6;
      tell(`${(moves / 1e6).toFixed(1)} million moves in ${scenes * 3} random views`);
      say('no impossible numbers', !impossible, `${impossible}`);
      say('no walls: every long drag turns the world', !walls, `${walls}`);
      say('the compass brings it upright, and every flight lands', !lost.length, lost.length ? `${lost.length} did not: ${lost[0]}` : '');
      say('jerks are rare', million < 60, `${jerks.length}, or ${million.toFixed(0)} in a million moves`);
      const worst = jerks.sort((a, b) => b.much - a.much)[0];
      known(
        'the picture never turns further than the hand asks for',
        !jerks.length,
        worst && `at worst ${worst.words}. Found right over a pole, mostly with the camera leaning, when a drag crosses the pole`,
      );
    },
  },
});
