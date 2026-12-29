// Air for the worlds that have it. Numbers are per kilometre at the ground; heights in km.
import * as THREE from 'three';
import { airSunTable, airManyTable, airDayTable } from '../../js/shaders.js';
import { material, pass, bright } from '../../js/render.js';

// Where haze sends the light, for red, green and blue: three lobes, first their shares, then how narrow each is (forwards, forwards, back). Worked out with Mie's equations from
// the sizes of the particles on a clear day, as measured at NASA Goddard (AERONET; Dubovik and others 2002, table 1, optical depth .10 at 440 nm), and fitted to within a few per cent.
// A third of what haze scatters goes on nearly straight ahead, and light from the next line of sight takes its place. That part counts as not scattered at all (the delta-Eddington rule), or twilight comes out too dark: the haze itself is .03066, .03829, .05356.
// One lobe for all colours, as games mostly have it, is three times too bright 10 degrees from the Sun and turns evenings green. That measured haze cures it is known from "Realistic Real-time Sky Dome Rendering in Gran Turismo 7" (GDC 2023).
const HAZE = [[.1372, .1068, .0735], [.8415, .8814, .9211], [.0212, .0118, .0053], [.9569, .9624, .9697], [.5466, .5718, .6154], [-.6358, -.6933, -.7623]];
const single = g => [[1, 1, 1], [0, 0, 0], [0, 0, 0], [g, g, g], [0, 0, 0], [0, 0, 0]];

const AIRS = {
  // Earth: layers after Bruneton & Neyret 2008 and Hillaire 2020, and the haze of a clear day as it was measured (see HAZE). Gas and ozone are averaged over what each screen colour
  // really covers (sunlight x eye response), which keeps land seen through air from turning purple.
  earth: { radius: 6371, top: 100, gas: [.0071, .01376, .0331], haze: [.02078, .02499, .03252], soak: [.00150, .00169, .00201], ozone: [.002614, .001672, 0], heights: [8, 1.5, 25, 15], lobes: HAZE, ground: [.1, .1, .12] },
  // Mars: thin carbon dioxide full of rusty dust, on a clear day (optical depth about 0.2, darker in blue)
  mars: { radius: 3389.5, top: 80, gas: [.00002, .00005, .00013], haze: [.0165, .0160, .0133], soak: [.0005, .0011, .0040], ozone: [0, 0, 0], heights: [11, 11, 40, 1], forward: .70, ground: [.24, .14, .07] },
  // Venus: haze above the cloud tops
  venus: { radius: 6120, top: 45, gas: [.0002, .0005, .0011], haze: [.045, .043, .037], soak: [.0004, .0012, .006], ozone: [0, 0, 0], heights: [5, 4.4, 40, 1], forward: .72, ground: [.75, .68, .58] },
  // Titan: deep orange smog under a thin bluish layer
  titan: { radius: 2575, top: 620, gas: [.00006, .00011, .00019], haze: [.0060, .0048, .0026], soak: [.0002, .0016, .0052], ozone: [0, 0, 0], heights: [95, 52, 200, 1], forward: .55, ground: [.28, .21, .11] },
  // Pluto: faint blue haze, bright only when the Sun is behind it (New Horizons)
  pluto: { radius: 1188.3, top: 220, gas: [.0000016, .0000026, .000005], haze: [.00013, .00017, .00022], soak: [0, 0, 0], ozone: [0, 0, 0], heights: [60, 48, 100, 1], forward: .84, ground: [.5, .45, .35] },
};
export const hasAir = name => name in AIRS;
export const airTop = name => AIRS[name] ? AIRS[name].top / AIRS[name].radius : 0;

/** Uniforms describing one world's air, tables included. Made once, on the first visit. */
export function makeAir(renderer, name, sunSize) {
  const a = AIRS[name], R = a.radius, v = (c, k = R) => ({ value: new THREE.Vector3(...c.map(x => x * k)) });
  const u = {
    airGas: v(a.gas), airHaze: v(a.haze), airSoak: v(a.soak), airOzone: v(a.ozone), airShape: { value: new THREE.Vector4(...a.heights.map(x => x / R)) },
    airHigh: { value: a.top / R }, airLobes: { value: (a.lobes ?? single(a.forward)).map(x => new THREE.Vector3(...x)) }, airSunSize: { value: sunSize }, airSun: { value: null }, airMany: { value: null }, airDay: { value: null } };
  const old = renderer.getRenderTarget(), run = (source, w, h, extra = {}) => { const t = bright(w, h), m = material(source, { ...u, ...extra }); pass(renderer, m, t); m.dispose(); return t.texture; };
  u.airSun.value = run(airSunTable, 256, 64);
  u.airMany.value = run(airManyTable, 32, 32, { groundColour: v(a.ground, 1) });
  u.airDay.value = run(airDayTable, 64, 1);
  renderer.setRenderTarget(old);
  return u;
}
