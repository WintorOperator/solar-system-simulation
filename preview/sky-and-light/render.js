// The drawing machinery: one bright-range picture with smooth edges, a little lens glow, then "developed" for the screen.
import * as THREE from 'three';
import { shrink, spread, develop, toil, gather } from '../../js/shaders.js';

export const material = (source, uniforms, options = {}) => new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3, vertexShader: source.vertex, fragmentShader: source.fragment, uniforms, transparent: true, blending: THREE.NoBlending, depthTest: false, depthWrite: false, ...options });

const triangle = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
export const fullScreen = mat => { const m = new THREE.Mesh(triangle, mat); m.frustumCulled = false; return m; };

/** Run a full-screen shader into a texture (or the screen, when target is null). */
const passScene = new THREE.Scene(), passCamera = new THREE.Camera(), passMesh = fullScreen(null); passScene.add(passMesh);
export function pass(renderer, mat, target) {
  passMesh.material = mat; renderer.setRenderTarget(target); renderer.render(passScene, passCamera);
}

export const bright = (w, h, extra = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...extra });

const NEUTRAL = [[.95, 1, 1.07], [1.02, 1, .97]];
/** How many pictures are added up while nothing moves, and where in its dot each of them looks. */
export const STILL = 64;
const part = (i, b) => { let f = 1, r = 0; while (i) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
export const nudgeOf = n => [part(n, 2) - .5, part(n, 3) - .5, n % 1024];

export class Picture {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    r.autoClear = false; r.setClearColor(0, 1); r.sortObjects = true; r.info.autoReset = true;
    this.camera = new THREE.PerspectiveCamera(40, 1, 1, 10); this.camera.matrixAutoUpdate = false;
    this.exposure = 1; this.quality = 1; this.wanted = null; this.dots = 2; this.least = .75; this.samples = 4; this.room = [0, 0]; this.size = [0, 0]; this.full = this.dpr = 1; this.levels = []; this.rest();
    this.shrink = material(shrink, { from: { value: null }, texel: { value: new THREE.Vector2() }, part: { value: new THREE.Vector4() }, cap: { value: 40 } });
    this.spread = material(spread, { from: { value: null }, under: { value: null }, texel: { value: new THREE.Vector2() }, part: { value: new THREE.Vector4() }, underPart: { value: new THREE.Vector4() }, mixIn: { value: .5 } });
    this.develop = material(develop, { scene: { value: null }, bloom: { value: null }, exposure: { value: 1 }, bloomMix: { value: .05 }, film: { value: 0 }, gain: { value: 2.3 }, stop: { value: 1 }, dusk: { value: new THREE.Vector3(1, 1, 1) }, noon: { value: new THREE.Vector3(1, 1, 1) }, seed: { value: 0 }, part: { value: new THREE.Vector4() }, bloomPart: { value: new THREE.Vector4() } });
    this.gather = material(gather, { now: { value: null }, before: { value: null }, share: { value: 1 } }); this.sums = null;
    // how the picture is drawn never depends on the machine, only how finely
    this.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy()); this.exact = r.extensions.has('EXT_color_buffer_float'); this.exactSmooth = !this.exact || r.extensions.has('OES_texture_float_linear');
  }

  /** The drawing should fit an element of this size from the next picture on. Changing the size wipes the screen, so that waits until a new picture is about to be drawn: otherwise the screen would be black for a moment. */
  resize(width, height, screenDpr) { this.wanted = [width, height, screenDpr]; }
  /** Now is the time: called right before a picture is drawn. There is room for every screen pixel, up to `dots` for each one of the layout. While something moves, a picture that would take too long only uses a corner of that room, and the last step stretches it over the screen: such a change costs nothing, so it can come at any moment. sharp: nothing moves, so take all of it. */
  fit(sharp = false) {
    if (this.wanted) {
      const [width, height, screenDpr] = this.wanted, full = Math.min(screenDpr, this.dots), w = Math.max(2, Math.round(width * full)), h = Math.max(2, Math.round(height * full)); this.wanted = null; this.full = full; this.width = width; this.height = height;
      if (w !== this.room[0] || h !== this.room[1] || this.samples !== this.main?.samples) {
        this.room = [w, h]; this.size = [0, 0]; this.renderer.setPixelRatio(1); this.renderer.setSize(w, h, false);
        this.main?.dispose(); this.sums?.forEach(t => t.dispose()); this.sums = null; this.levels.forEach(l => { l.down.dispose(); l.up?.dispose(); });
        this.main = bright(w, h, { depthBuffer: true, samples: this.samples }); this.levels = [];
        for (let i = 1, a = w >> 1, b = h >> 1; i <= 6 && Math.min(a, b) >= 4; i++, a >>= 1, b >>= 1) this.levels.push({ down: bright(a, b), up: bright(a, b) });
      }
    }
    const { full, room: [W, H] } = this, dpr = sharp ? full : Math.min(full, Math.max(this.least, full * this.quality)), w = Math.min(W, Math.max(2, Math.round(this.width * dpr))), h = Math.min(H, Math.max(2, Math.round(this.height * dpr))); if (w === this.size[0] && h === this.size[1]) return;
    this.size = [w, h]; this.dpr = dpr; this.main.viewport.set(0, 0, w, h); this.levels.forEach((l, i) => { for (const t of [l.down, l.up]) t.viewport.set(0, 0, Math.max(1, w >> i + 1), Math.max(1, h >> i + 1)); });
  }

  /** How many milliseconds the graphics chip needs for a set piece of work: half a billion looks at a picture. Gives up early on a slow one. */
  strength() {
    const gl = this.renderer.getContext(), to = bright(1024, 1024), from = bright(512, 512), mat = material(toil, { from: { value: from.texture }, turn: { value: 0 } }); let spent = 0;
    const run = n => { const t = performance.now(); for (let i = 0; i < n; i++) { mat.uniforms.turn.value = i; pass(this.renderer, mat, to); } this.renderer.readRenderTargetPixels(to, 0, 0, 1, 1, new Uint16Array(4)); gl.finish(); return performance.now() - t; };
    try { run(1); const one = run(1); spent = one > 60 ? one * 8 : Math.min(run(8), run(8), run(8)); } catch { spent = 200; } to.dispose(); from.dispose(); mat.dispose(); return spent;
  }

  /** Was the last picture drawn with every dot? */
  get whole() { return this.size[0] === this.room[0] && this.size[1] === this.room[1]; }
  /** Start timing afresh, with every dot. */
  rest() { this.times = []; this.skip = 0; this.good = 0; this.wait = 5e3; this.roof = 1; this.held = this.tried = this.stuck = 0; this.was = null; }

  /** Keep movement smooth. took: how long the last picture was on screen, one of a row in which something moves; beat: how long it should be there, both in milliseconds. After a few slow ones the next are drawn with fewer dots, and after many good ones with more again, but not at once with as many as were too much a moment ago. Hands back null when fewer dots do not help any more. */
  pace(took, beat, busy, now) {
    if (this.skip > 0) { this.skip--; return false; } const t = this.times; t.push(Math.min(took, 250)); if (t.length > 8) t.shift(); if (took > beat * 1.15) this.good = 0; else this.good++;
    if (t.length === 8) {
      const mean = (t.reduce((a, b) => a + b, 0) - Math.max(...t)) / 7;                    // one long wait, such as for a new map, does not count
      if (mean > beat * 1.2) {
        this.stuck += mean * 8; const floor = Math.max(.5, Math.min(1, this.least / this.full)), first = this.was ??= { mean, quality: this.quality, top: this.quality }; if (mean > first.mean * 1.1) Object.assign(first, { mean, quality: this.quality }); const idle = this.quality < first.quality * .76 && mean > first.mean * .9; if (now - this.tried < 1500) { this.roof = Math.min(this.roof, this.quality * .97); this.held = now + this.wait; this.wait = Math.min(6e4, this.wait * 2); }
        if (idle) { this.quality = first.top; this.was = null; this.held = now + 1e4; this.deaf = now + 1e4; }                    // it is not the dots that take so long
        else if (this.quality > floor && !(now < this.deaf)) this.quality = Math.max(floor, this.quality * Math.min(.92, Math.max(.8, Math.sqrt(beat / mean)))); this.times = []; this.skip = 2; this.good = 0; if (this.stuck > 6e3) { this.stuck = 0; return null; } return true;
      }
      this.stuck = Math.max(0, this.stuck - mean * .5);
    }
    if (this.good < 45 || busy || this.quality >= 1) return false; this.was = null; if (now > this.held) this.roof = 1; if (this.quality >= this.roof) return false; this.good = 0; this.tried = now; this.quality = Math.min(1, this.roof, this.quality * 1.09); return true;
  }

  /** How the picture is developed: 'cinematic', 'natural', or null for what bare eyes and telescopes on the ground see. mood: the tints of shadows and of light on film. Goes over softly, and returns whether it still does. */
  grade(dt, look, mood = null) {
    const u = this.develop.uniforms, k = this.graded ? 1 - Math.exp(-dt * 2.2) : 1, [dusk, noon, stop = 1] = look === 'cinematic' ? mood ?? NEUTRAL : NEUTRAL; let left = 0; this.graded = true; const to = (o, key, goal) => { const d = goal - o[key]; o[key] = Math.abs(d) < .003 ? goal : o[key] + d * k; left = Math.max(left, Math.abs(goal - o[key])); };
    to(u.film, 'value', look === 'cinematic' ? 1 : 0); to(u.gain, 'value', look === 'natural' ? 2.9 : 2.3); to(u.stop, 'value', stop); ['x', 'y', 'z'].forEach((a, i) => { to(u.dusk.value, a, dusk[i]); to(u.noon.value, a, noon[i]); }); return left > 0;
  }

  /** still: how many pictures in a row have shown the same thing. They are averaged, each moved by part of a dot, so the view keeps sharpening. */
  draw(scene, still = 0) {
    const r = this.renderer; r.setRenderTarget(this.main); r.clear(true, true, false); r.render(scene, this.camera); let seen = this.main.texture;
    if (still && this.whole) { this.sums ??= [0, 1].map(() => bright(...this.size, { type: this.exact ? THREE.FloatType : THREE.HalfFloatType, minFilter: this.exactSmooth ? THREE.LinearFilter : THREE.NearestFilter, magFilter: this.exactSmooth ? THREE.LinearFilter : THREE.NearestFilter })); const u = this.gather.uniforms, [a, b] = this.sums; u.now.value = seen; u.before.value = a.texture; u.share.value = 1 / (still <= STILL ? still : 24); b.viewport.set(0, 0, ...this.size); pass(r, this.gather, b); this.sums = [b, a]; seen = b.texture; }
    const [w, h] = this.size, part = (u, x, a, b) => u.set(a / x.width, b / x.height, (a - .5) / x.width, (b - .5) / x.height), at = i => [Math.max(1, w >> i), Math.max(1, h >> i)]; let from = this.main, light = seen;                    // part: which share of a picture is in use, and where that ends. The glow keeps its width when there are fewer dots
    const down = this.shrink.uniforms, up = this.spread.uniforms, u = this.develop.uniforms; this.levels.forEach((l, i) => { const [a, b] = at(i); part(down.part.value, from, a, b); down.from.value = light; down.texel.value.set(a / from.width ** 2, b / from.height ** 2); pass(r, this.shrink, l.down); from = l.down; light = from.texture; });
    let wide = this.levels.at(-1).down; up.mixIn.value = .62;
    for (let i = this.levels.length - 2; i >= 0; i--) {
      const l = this.levels[i], [a, b] = at(i + 2); part(up.part.value, wide, a, b); part(up.underPart.value, l.down, ...at(i + 1)); up.from.value = wide.texture; up.under.value = l.down.texture; up.texel.value.set(a / wide.width ** 2, b / wide.height ** 2); pass(r, this.spread, l.up); wide = l.up;
    }
    part(u.part.value, this.main, w, h); part(u.bloomPart.value, wide, ...at(1)); u.scene.value = seen; u.bloom.value = wide.texture; u.exposure.value = this.exposure; u.seed.value = Math.random() * 100; pass(r, this.develop, null);
  }
}
