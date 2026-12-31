// The view from the ground: the air overhead and the land around, for someone standing on Earth. The light in the sky is worked
// out from the heights of the Sun and the Moon, eclipses included. The land is drawn: low hills, not those of the real place.
//
// Brightness: 1 is white paper in full sunlight, as everywhere. A moonless night is some hundred million times darker than day,
// and eyes make up for most of that, not for all: `gain` does the same.
import * as THREE from 'three';
import { AU } from '../../js/ephemeris.js';
import { makeAir } from '../../js/air.js';
import { material, fullScreen, pass, bright } from '../../js/render.js';
import { skyDome, skyVeil, skyGlow } from '../../js/shaders.js';
import { covered } from '../../js/horizon.js';

const RAD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const RE = 6371, NIGHT = 6e-9;
/** Straight lines between points [x, y]. */
const along = (list, x) => { let i = 1; while (i < list.length - 1 && x > list[i][0]) i++; const [a, b] = [list[i - 1], list[i]]; return a[1] + (b[1] - a[1]) * clamp((x - a[0]) / (b[0] - a[0]), 0, 1); };
// How bright a clear sky is on average, by the height of the Sun in degrees: powers of ten, added up from the very picture of the sky drawn here
const SKY = [[-20, -10], [-18, -8.8], [-16, -7.77], [-14, -7.08], [-12, -6.33], [-10, -5.64], [-9, -5.17], [-8, -4.75], [-7, -4.41], [-6, -4.05], [-5, -3.53], [-4, -3.13], [-3, -2.8], [-2, -2.5], [-1, -2.2], [0, -1.965], [1, -1.79], [3, -1.555], [6, -1.37], [10, -1.26], [15, -1.19], [25, -1.136], [40, -1.11], [90, -1.1]];
const LATE = [[-20, -10], [-18, -9.4], [-16, -8.4], [-14, -7.8], [-12, -7.32], [-10, -6.76], [-9, -6.5], [-7, -6.5], [-6, -10]];
// The faintest star that eyes can make out, by the brightness of the sky: powers of ten of candela per square metre, and magnitudes
const FAINTEST = [[-3.65, 6.7], [-3, 5.9], [-2, 4.5], [-1.2, 3.6], [-.57, 2.9], [.55, 1.1], [1.8, -1.2], [2.6, -2.8], [3.5, -4.4]];
/** How much sunlight gets through the air from this height (degrees): red, green, blue. The haze is the one of the sky (HAZE in air.js), all it scatters and soaks up. */
const through = high => { const s = Math.sin(Math.max(high, 0) * RAD), X = most => 1 / Math.sqrt(s * s + 1 / (most * most)); return [[.0071, .03216, .002614], [.01376, .03998, .001672], [.0331, .05557, 0]].map(([gas, haze, ozone]) => Math.exp(-(gas * 8 * X(38) + haze * 1.5 * X(75) + ozone * 15 * X(11.3)))); };

export class Ground {
  constructor(renderer, scene, lens, shift, add) {
    this.renderer = renderer; this.dome = bright(256, 128, { wrapS: THREE.RepeatWrapping }); this.drawn = '';
    const u = this.uniforms = { lens, shift, turn: { value: new THREE.Matrix3() }, airSun: { value: null }, airMany: { value: null }, tall: { value: .0017 / RE }, seed: { value: 0 }, dot1: { value: .001 }, dark: { value: 1 }, gain: { value: 1 }, daylight: { value: new THREE.Vector3() }, dome: { value: this.dome.texture },
      toSun: { value: new THREE.Vector3() }, toMoon: { value: new THREE.Vector3() }, moonAt: { value: new THREE.Vector3() }, moonShine: { value: 0 }, moonSize: { value: 0 }, sunSize: { value: .00465 }, veiled: { value: 0 }, late: { value: 0 } };
    this.sums = null; this.veil = fullScreen(material(skyVeil, u, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor })); this.glow = fullScreen(material(skyGlow, u, add));
    this.veil.renderOrder = 94000; this.glow.renderOrder = 94001; scene.add(this.veil, this.glow);
  }
  hide() { this.veil.visible = this.glow.visible = false; }

  /** Get the sky ready for this camera. When years rush past, the light stays as it was, so that the seasons don't make it flicker.
   * Returns what eyes can see under it: gain (how far they have opened), limit (faintest star), faint and tails (how much is left of the Milky Way, and of the tail of a comet), dark (0 behind a solar filter), tint and through (sunlight after the air), shows(magnitude). */
  update(stage, cam, dpr) {
    const { bodies } = stage, { up, east, north, lat, lon, near } = cam.sky, u = this.uniforms, earth = bodies.earth, sun = bodies.sun, moon = bodies.moon, flat = v => [dot(v, east), dot(v, north), dot(v, up)];
    const from = b => [0, 1, 2].map(i => b.at[i] - earth.at[i] - cam.C[i]), way = v => { const l = Math.hypot(...v); return [flat(v).map(x => x / l), l]; }, mv = from(moon), rush = Math.abs(stage.rate) > 100 && !!this.last, now = [...way(from(sun)), ...way(mv)], [s, sd, m, md] = this.last = rush ? this.last : now, sunHigh = Math.asin(clamp(s[2], -1, 1)) / RAD, moonHigh = Math.asin(clamp(m[2], -1, 1)) / RAD;
    const rs = 695700 / sd, rm = Math.min(1, moon.R / md), apart = Math.hypot(s[0] - m[0], s[1] - m[1], s[2] - m[2]), clear = sun.guest || rush ? 1 : 1 - covered(rs, rm, apart), shine = moonHigh > -3 && sunHigh < 2 && moon.type === 'world' ? 10 ** (-.4 * (stage.magnitude(moon, mv, md) + 26.74)) * (moon.light ?? 1) : 0;
    if (!earth.air) earth.air = makeAir(this.renderer, 'earth', rs); if (!this.sums) { this.sums = material(skyDome, { ...earth.air, ...u, airSun: earth.air.airSun, airMany: earth.air.airMany }); u.airSun.value = earth.air.airSun.value; for (const x of [this.veil, this.glow]) Object.assign(x.material.uniforms, { airGas: earth.air.airGas, airHaze: earth.air.airHaze, airSoak: earth.air.airSoak, airOzone: earth.air.airOzone, airShape: earth.air.airShape, airHigh: earth.air.airHigh, airLobes: earth.air.airLobes, airSunSize: earth.air.airSunSize, airSun: earth.air.airSun }); }
    const light = 10 ** along(SKY, sunHigh) * Math.max(clear, 5e-4) + 10 ** along(SKY, moonHigh) * shine + NIGHT, scope = cam.sky.scope ?? 0, seen = bodies[cam.sky.target], facing = s[0] * -dot(cam.back, east) + s[1] * -dot(cam.back, north) + s[2] * -dot(cam.back, up), dazzled = sun.type === 'star' ? smooth(.55, .98, facing) * smooth(0, 20, sunHigh) * Math.sqrt(clear) : 0, open = .66 * light ** -.76 * (1 - .32 * dazzled);      // eyes that look towards the Sun close a little, so the sky beside it keeps its blue
    // through a telescope the eye settles on what it is looking at: beside a bright Moon the sky turns black
    const gain = seen.type === 'world' && scope ? Math.exp(Math.log(open) * (1 - scope) + Math.log(Math.min(open, stage.exposeFor(seen.name) * (seen.sunFar / AU) ** 2)) * scope) : open;
    const key = [...s, ...m].map(x => x.toFixed(4)).join() + clear.toFixed(5) + shine.toExponential(2) + gain.toPrecision(3); if (key !== this.drawn) {
      this.drawn = key; u.gain.value = gain; u.late.value = sunHigh < -6 ? 10 ** along(LATE, sunHigh) : 0; u.toSun.value.set(...s); u.toMoon.value.set(...m); u.moonAt.value.set(...m.map(x => x * md / RE)); u.moonAt.value.z += 1; u.moonShine.value = shine; u.moonSize.value = moon.R / RE; u.sunSize.value = rs; u.veiled.value = clear < 1 || apart < rs + rm + .06 && sunHigh > -4 && !sun.guest ? 1 : 0;
      const old = this.renderer.getRenderTarget(); pass(this.renderer, this.sums, this.dome); this.renderer.setRenderTarget(old);
    }
    const bare = Math.log10(light * 4e4), wide = cam.sky.naked ? 1 : Math.max(1, near), limit = along(FAINTEST, bare) + Math.min(9, 5 * Math.log10(wide));
    const T = through(sunHigh), most = Math.max(...T), filter = sun.type === 'star' ? (cam.sky.target === 'sun' ? scope : smooth(22, 85, sun.px)) * smooth(.002, .006, clear) * smooth(-.9, -.3, sunHigh) : 0, dark = 1 - filter, sunny = Math.max(0, s[2]) * clear;
    const { right, up: top, back } = cam, rows = [east, north, up].flatMap(a => [dot(a, right), dot(a, top), dot(a, back)]); u.turn.value.set(...rows); u.dot1.value = 1 / (cam.f * dpr); u.seed.value = ((lat * 12.9898 + lon * 78.233) % 10 + 10) % 10; u.dark.value = dark; u.daylight.value.set(...T.map((t, i) => (t * sunny + light * [.72, .95, 1.3][i]) * gain));
    this.veil.visible = this.glow.visible = true; this.now = { sunHigh, moonHigh, clear, light, gain, eyes: along(FAINTEST, bare) };
    return { gain, filter, rush, naked: 1 - scope, boost: high => 1 + (1 / clamp(dot(through(high), [.2126, .7152, .0722]), .3, 1) - 1) * scope, limit: filter > .5 ? -99 : limit, dark, faint: dark * smooth(4.4, 6.6, along(FAINTEST, bare)), tails: dark * smooth(.6, 4.6, along(FAINTEST, bare)), tint: T.map(t => t / most * Math.min(1, most * 1.6)), through: clamp(most, .1, 1), shows: (mag, name) => name === 'moon' ? Math.min(1, open / 60) * dark : dark * (1 - smooth(limit - .7, limit + 1, mag)) };
  }
}
