// Clouds with real depth, seen from close by. Following each line of sight through them is far more work than everything else on Earth together, so they
// get a picture of their own with at most half as many dots each way, which is then laid over the ground. Clouds are soft: nobody can tell.
import * as THREE from 'three';
import { material, fullScreen, pass, bright } from '../../js/render.js';
import { banksPass, banksOver } from '../../js/shaders.js';

const MOST = 9e5, OVER = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };      // MOST: dots in that picture, however large the screen is
const v2 = () => ({ value: new THREE.Vector2() }), v3 = () => ({ value: new THREE.Vector3() }), v4 = () => ({ value: new THREE.Vector4() });

export class Banks {
  /** u: what the ground of this Earth is drawn with. defines: how its air is. */
  constructor(renderer, scene, u, { CLEAR }, { lens, shift }) {
    this.renderer = renderer; this.scene = scene; this.ready = false; this.key = ''; this.target = null; this.cloudsOn = { value: 0 };
    this.mat = material(banksPass, { ...u, cloudsOn: this.cloudsOn, lens, shift, right: v3(), up: v3(), back: v3(), jog: v2() }, { defines: { AIR: 1, CLEAR, BEAMS: 1, BEAMSTEPS: 12, BANKSTEPS: 16 } });
    this.over = fullScreen(material(banksOver, { sheet: { value: null }, part: v4(), jog: v2() }, OVER)); this.over.visible = false; scene.add(this.over);
  }
  /** Prepare the long program in the background. */
  prepare() {
    if (this.coming) return; this.#room(64, 64); const { renderer } = this, was = renderer.getRenderTarget(), trial = new THREE.Scene().add(fullScreen(this.mat)); renderer.setRenderTarget(this.target); this.coming = renderer.compileAsync(trial, new THREE.Camera()); renderer.setRenderTarget(was); return this.coming.catch(() => {}).then(() => { this.ready = true; });
  }
  #room(w, h) { if (this.target?.width === w && this.target.height === h) return; this.target?.dispose(); this.target = bright(w, h); this.key = ''; }

  /** Work the clouds out for this picture, unless nothing has changed. picture: how large the main one is; axes: the camera's right, up and back in the globe's own frame; nudge: where in its dot the main picture looks, and the how manieth it is; film: which cloud picture is on. */
  update(picture, axes, nudge, order, film) {
    const u = this.mat.uniforms, k = (W, H) => Math.min(.5, Math.sqrt(MOST / (W * H))), [W, H] = picture.room, full = k(W, H), [w0, h0] = picture.size, part = k(w0, h0), w = Math.max(2, Math.round(w0 * part)), h = Math.max(2, Math.round(h0 * part)); this.#room(Math.max(w, Math.ceil(W * full) + 1), Math.max(h, Math.ceil(H * full) + 1));
    this.over.visible = true; this.over.renderOrder = order; const key = [...axes.flat(), ...u.eye.value, ...u.sun.value, ...u.lens.value, ...u.shift.value, w, h, film, this.cloudsOn.value, u.deep.value, u.fine.value, u.film.value, nudge?.[2]].map(v => typeof v === 'number' ? v.toPrecision(9) : v).join(); const o = this.over.material.uniforms; if (key === this.key) return false; this.key = key;
    axes.forEach((v, i) => u[['right', 'up', 'back'][i]].value.set(...v)); const n = nudge ? nudge[2] * .7549 % 1 - .5 : 0, m = nudge ? nudge[2] * .5698 % 1 - .5 : 0; u.jog.value.set(2 * n / w, 2 * m / h);
    const { target } = this, was = this.renderer.getRenderTarget(); target.viewport.set(0, 0, w, h); pass(this.renderer, this.mat, target); this.renderer.setRenderTarget(was); o.sheet.value = target.texture; o.part.value.set(w / target.width, h / target.height, (w - .5) / target.width, (h - .5) / target.height); o.jog.value.set(n / w, m / h); return true;
  }
  hide() { this.over.visible = false; }
  dispose() { this.scene.remove(this.over); this.mat.dispose(); this.over.material.dispose(); this.target?.dispose(); }
}
