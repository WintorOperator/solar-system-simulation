// The far edges of the Sun's realm. The heliopause is where the wind from the Sun gives way to the thin gas between the stars:
// the two Voyagers crossed it 122 and 119 times as far out as Earth. Nobody knows its whole shape, so only the side they
// went through is drawn, and it fades away towards the back. The Oort cloud has never been seen: its size comes from the paths
// of comets that fall in from there. Its dots are scattered at random.
import * as THREE from 'three';
import { AU } from '../../js/ephemeris.js';
import { material } from '../../js/render.js';

const RAD = Math.PI / 180, smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const LIGHT = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };
/** The way the Sun moves through the gas between the stars (ecliptic longitude 255.7°, latitude 5.1°): McComas and others 2015. */
const NOSE = [Math.cos(5.1 * RAD) * Math.cos(255.7 * RAD), Math.cos(5.1 * RAD) * Math.sin(255.7 * RAD), Math.sin(5.1 * RAD)], EDGE = 120.5, NEAR = 2000, FAR = 100000;

const shell = {
  vertex: `
uniform vec3 eye, nose; uniform float radius; out vec3 vN, vV; out float vFront;
void main() { vN = position; vec3 p = position * radius - eye; vV = p; vFront = dot(position, nose); vec4 c = projectionMatrix * vec4(mat3(viewMatrix) * p, 1.); c.z = 0.; gl_Position = c; }`,
  fragment: `
in vec3 vN, vV; in float vFront; out vec4 result; uniform vec3 hue; uniform float level;
void main() { float rim = 1. - abs(dot(normalize(vN), normalize(vV))), a = (.05 + .95 * pow(rim, 3.2)) * smoothstep(-.55, .45, vFront); result = vec4(hue * a * level, 0.); }` };
const cloud = {
  vertex: `
uniform vec3 eye; uniform float dpr, level, near, far, squeeze1; in vec4 seed; out float vA; out float vR;
void main() { float r = near * pow(far / near, seed.w), k = r * pow(log(1. + r / .3) / log(1. + 1. / .3) / r, squeeze1); vec4 c = projectionMatrix * vec4(mat3(viewMatrix) * (position * k * ${AU.toFixed(1)} - eye), 1.); c.z = 0.; gl_Position = c; vR = (.8 + seed.x * .5) * dpr; vA = level * (.25 + .75 * seed.y); gl_PointSize = vR * 2. + 1.; }`,
  fragment: `
in float vA, vR; out vec4 result; void main() { float r = length(gl_PointCoord - .5) * (vR * 2. + 1.); result = vec4(vec3(.78, .86, 1.) * vA * (1. - smoothstep(vR * .4, vR, r)), 0.); }` };

export class Edges {
  constructor(stage) {
    this.stage = stage; const v3 = () => ({ value: new THREE.Vector3() }); this.u = { eye: v3(), nose: { value: new THREE.Vector3(...NOSE) }, radius: { value: 1 }, hue: { value: new THREE.Color('#9fc4d8') }, level: { value: 0 } };
    this.shell = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 48), material(shell, this.u, { ...LIGHT, side: THREE.DoubleSide })); this.c = { eye: v3(), dpr: { value: 1 }, level: { value: 0 }, near: { value: NEAR }, far: { value: FAR }, squeeze1: { value: 1 } };
    // a set of dots that is the same on every visit; the inner part of the cloud is thought to be flattened towards the plane of the planets
    let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, n = 5200, P = new Float32Array(n * 3), Q = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const w = rnd(), flat = 1 - .75 * (1 - smooth(.25, .65, w)), z = (rnd() * 2 - 1) * flat, a = rnd() * 2 * Math.PI, c = Math.sqrt(1 - z * z); P.set([c * Math.cos(a), c * Math.sin(a), z], i * 3); Q.set([rnd(), rnd(), rnd(), w], i * 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('seed', new THREE.BufferAttribute(Q, 4)); this.dots = new THREE.Points(g, material(cloud, this.c, LIGHT)); for (const [m, order] of [[this.shell, -780], [this.dots, -790]]) { m.frustumCulled = false; m.renderOrder = order; m.visible = false; stage.scene.add(m); }
  }
  dress(ex, dpr) {
    const { stage } = this, { cam } = stage, sun = stage.bodies.sun, F = stage.bodies[cam.focus].shown, eye = [0, 1, 2].map(i => F[i] + cam.C[i] - sun.shown[i]), far = Math.hypot(...eye), R = this.radius = EDGE * AU * stage.pull(EDGE * AU), there = !cam.sky && !stage.pitted && !sun.guest;
    const wide = far > R ? cam.f * R / Math.sqrt(far * far - R * R) / Math.min(cam.width, cam.height) * 2 : 9, on = there && stage.options.edge !== false ? (1 - smooth(1, 1.35, wide)) * .5 : 0;                    // it shows once all of it fits into the picture
    this.shell.visible = on > .004; if (this.shell.visible) { this.u.eye.value.set(...eye); this.u.radius.value = R; this.u.level.value = on / ex; } this.level = on;
    const cloudy = there && stage.options.oort ? smooth(.5, 2.4, far / R) : 0; this.dots.visible = cloudy > .004; if (this.dots.visible) { this.c.eye.value.set(...eye); this.c.level.value = .5 * cloudy / ex; this.c.dpr.value = dpr; this.c.squeeze1.value = stage.amount; } this.cloudy = cloudy;
  }
  /** Where to put their names: a point on each, relative to the camera (km). */
  marks() {
    const { stage } = this, { cam } = stage, sun = stage.bodies.sun, F = stage.bodies[cam.focus].shown, from = sun.shown.map((v, i) => v - F[i] - cam.C[i]), out = [], up = k => cam.up.map((v, i) => from[i] + v * k); if (this.level > .06) out.push({ id: 'edge', text: 'Edge of the Sun’s bubble', at: up(this.radius), tell: ['The heliopause: here the wind of particles from the Sun is stopped by the thin gas between the stars.', 'Voyager 1 crossed it on 25 August 2012 and Voyager 2 on 5 November 2018, about 120 times as far from the Sun as Earth is. They are still the only craft to have done so.', 'Only its distance on that side has been measured. The rest of its shape is not known, and it moves in and out with the Sun’s activity.'] });
    if (this.cloudy > .3) out.push({ id: 'oort', text: 'Oort cloud', at: up((stage.amount > 0 ? 7.4 : 45000) * AU), tell: ['A swarm of icy bodies that surrounds the solar system, from about 2,000 to 100,000 times Earth’s distance from the Sun. Long comets fall in from there.', 'Nobody has seen it yet. Its size is worked out from the paths of those comets, and the dots here are scattered at random.', 'At its present speed Voyager 1 needs about 500 years to reach its inner edge.'] }); return out;
  }
}
