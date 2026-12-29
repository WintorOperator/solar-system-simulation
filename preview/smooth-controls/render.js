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

/** How many pictures are added up while nothing moves, and where in its dot each of them looks. */
export const STILL = 64;
const part = (i, b) => { let f = 1, r = 0; while (i) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
export const nudgeOf = n => [part(n, 2) - .5, part(n, 3) - .5, n % 1024];

export class Picture {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    r.autoClear = false; r.setClearColor(0, 1); r.sortObjects = true; r.info.autoReset = true;
    this.camera = new THREE.PerspectiveCamera(40, 1, 1, 10); this.camera.matrixAutoUpdate = false;
    this.exposure = 1; this.quality = 1; this.wanted = null; this.roof = 1; this.calm = 0; this.dots = 2; this.least = .75; this.samples = 4; this.size = [0, 0]; this.dpr = 1; this.levels = [];
    this.shrink = material(shrink, { from: { value: null }, texel: { value: new THREE.Vector2() }, cap: { value: 40 } });
    this.spread = material(spread, { from: { value: null }, under: { value: null }, texel: { value: new THREE.Vector2() }, mixIn: { value: .5 } });
    this.develop = material(develop, { scene: { value: null }, bloom: { value: null }, exposure: { value: 1 }, bloomMix: { value: .05 }, seed: { value: 0 } });
    this.gather = material(gather, { now: { value: null }, before: { value: null }, share: { value: 1 } }); this.sums = null;
    // how the picture is drawn never depends on the machine, only how finely
    this.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy()); this.exact = r.extensions.has('EXT_color_buffer_float'); this.exactSmooth = !this.exact || r.extensions.has('OES_texture_float_linear');
  }

  /** The drawing should fit an element of this size from the next picture on. Changing the size wipes the screen, so that waits until a new picture is about to be drawn: otherwise the screen would be black for a moment. */
  resize(width, height, screenDpr) { this.wanted = [width, height, screenDpr]; }
  /** Now is the time: called right before a picture is drawn. quality 1 = every screen pixel, up to `dots` for each one of the layout. */
  fit() {
    if (!this.wanted) return; const [width, height, screenDpr] = this.wanted; this.wanted = null;
    const dpr = Math.max(this.least, Math.min(screenDpr, this.dots) * this.quality), w = Math.max(2, Math.round(width * dpr)), h = Math.max(2, Math.round(height * dpr));
    if (w === this.size[0] && h === this.size[1] && this.samples === this.main?.samples) return;
    this.size = [w, h]; this.dpr = dpr; this.width = width; this.height = height;
    this.renderer.setPixelRatio(1); this.renderer.setSize(w, h, false);
    this.main?.dispose(); this.sums?.forEach(t => t.dispose()); this.sums = null; this.levels.forEach(l => { l.down.dispose(); l.up?.dispose(); });
    this.main = bright(w, h, { depthBuffer: true, samples: this.samples }); this.levels = [];
    for (let i = 1, a = w >> 1, b = h >> 1; i <= 6 && Math.min(a, b) >= 4; i++, a >>= 1, b >>= 1) this.levels.push({ down: bright(a, b), up: bright(a, b) });
  }

  /** How many milliseconds the graphics chip needs for a set piece of work: half a billion looks at a picture. Gives up early on a slow one. */
  strength() {
    const gl = this.renderer.getContext(), to = bright(1024, 1024), from = bright(512, 512), mat = material(toil, { from: { value: from.texture }, turn: { value: 0 } }); let spent = 0;
    const run = n => { const t = performance.now(); for (let i = 0; i < n; i++) { mat.uniforms.turn.value = i; pass(this.renderer, mat, to); } this.renderer.readRenderTargetPixels(to, 0, 0, 1, 1, new Uint16Array(4)); gl.finish(); return performance.now() - t; };
    try { run(1); const one = run(1); spent = one > 60 ? one * 8 : Math.min(run(8), run(8), run(8)); } catch { spent = 200; } to.dispose(); from.dispose(); mat.dispose(); return spent;
  }

  /** Keep movement smooth. mean: how long the last pictures took, slow and quick: the limits for that, in milliseconds. Fewer dots at once when they take too long; more again only after a while of calm, and not back to what was too much a moment ago. Returns whether anything changes, or null when there are no dots left to save. */
  pace(mean, slow, quick, busy) {
    if (mean > slow) { this.calm = 0; if (this.quality <= .5) return null; this.roof = this.quality; this.tired = performance.now(); this.quality = Math.max(.5, this.quality * .84); return true; }
    if (mean >= quick || busy) { this.calm = 0; return false; } if (this.quality >= 1 || ++this.calm < 4) return false; const top = performance.now() - (this.tired ?? -1e9) > 90000 ? 1 : this.roof * .93; if (this.quality >= top) return false; this.calm = 0; this.quality = Math.min(top, this.quality * 1.12); return true;
  }

  /** still: how many pictures in a row have shown the same thing. They are averaged, each moved by part of a dot, so the view keeps sharpening. */
  draw(scene, still = 0) {
    const r = this.renderer; r.setRenderTarget(this.main); r.clear(true, true, false); r.render(scene, this.camera); let seen = this.main.texture;
    if (still) { this.sums ??= [0, 1].map(() => bright(...this.size, { type: this.exact ? THREE.FloatType : THREE.HalfFloatType, minFilter: this.exactSmooth ? THREE.LinearFilter : THREE.NearestFilter, magFilter: this.exactSmooth ? THREE.LinearFilter : THREE.NearestFilter })); const u = this.gather.uniforms, [a, b] = this.sums; u.now.value = seen; u.before.value = a.texture; u.share.value = 1 / (still <= STILL ? still : 24); pass(r, this.gather, b); this.sums = [b, a]; seen = b.texture; }
    let from = seen, w = this.size[0], h = this.size[1];
    for (const l of this.levels) { this.shrink.uniforms.from.value = from; this.shrink.uniforms.texel.value.set(1 / w, 1 / h); pass(r, this.shrink, l.down); from = l.down.texture; w = l.down.width; h = l.down.height; }
    let wide = this.levels.at(-1).down;
    for (let i = this.levels.length - 2; i >= 0; i--) {
      const l = this.levels[i], u = this.spread.uniforms; u.from.value = wide.texture; u.under.value = l.down.texture; u.texel.value.set(1 / wide.width, 1 / wide.height); u.mixIn.value = .62; pass(r, this.spread, l.up); wide = l.up;
    }
    const u = this.develop.uniforms; u.scene.value = seen; u.bloom.value = wide.texture; u.exposure.value = this.exposure; u.seed.value = Math.random() * 100; pass(r, this.develop, null);
  }
}
