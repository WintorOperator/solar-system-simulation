// Air for the worlds that have it. Numbers are per kilometre at the ground; heights in km.
import * as THREE from 'three';
import { airSunTable, airManyTable, airDayTable } from '../../js/shaders.js';
import { material, pass, bright } from '../../js/render.js';

const AIRS = {
  // Earth: layers after Bruneton & Neyret 2008 and Hillaire 2020. Gas and ozone are averaged over what each screen colour
  // really covers (sunlight x eye response), which keeps land seen through air from turning purple.
  earth: { radius: 6371, top: 100, gas: [.0071, .01376, .0331], haze: [.003996, .003996, .003996], soak: [.0044, .0044, .0044], ozone: [.002614, .001672, 0], heights: [8, 1.2, 25, 15], forward: .8, ground: [.1, .1, .12] },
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
    airLimit: { value: new THREE.Vector2(a.top / R, a.forward) }, airSunSize: { value: sunSize }, airSun: { value: null }, airMany: { value: null }, airDay: { value: null } };
  const old = renderer.getRenderTarget(), run = (source, w, h, extra = {}) => { const t = bright(w, h), m = material(source, { ...u, ...extra }); pass(renderer, m, t); m.dispose(); return t.texture; };
  u.airSun.value = run(airSunTable, 256, 64);
  u.airMany.value = run(airManyTable, 32, 32, { groundColour: v(a.ground, 1) });
  u.airDay.value = run(airDayTable, 64, 1);
  renderer.setRenderTarget(old);
  return u;
}
