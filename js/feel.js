// How the picture answers to the hand. The measures were taken from the globe of Google Maps in December 2026, at several heights, speeds and window sizes.
// The visitor can make zooming and turning stronger or weaker: 1 is as measured, and the same at every height.

const KEY = 'solar-feel', RANGE = [.1, 2], kept = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } }, sane = v => v >= RANGE[0] && v <= RANGE[1] ? v : 1, was = kept();
export const feel = {
  zoom: sane(was.zoom), turn: sane(was.turn),
  set(what, v) { this[what] = sane(v); try { localStorage.setItem(KEY, JSON.stringify({ zoom: this.zoom, turn: this.turn })); } catch { /* private window */ } },
};

/** Zooming goes in levels: each one halves the distance. A wheel or touchpad moves by so many pixels at once: 400 make a level, but what goes beyond 100 at a time counts only a sixth. Pinching on a touchpad: 100 make a level. The speed of scrolling makes no difference of its own. */
export const levels = (px, pinch = false) => pinch ? Math.min(px, 100) / 100 : Math.min(px, 100) / 400 + Math.max(0, px - 100) / 2400;
/** The distance shrinks by this factor over so many levels, at the strength that the visitor chose. */
export const closer = n => 2 ** (-n * feel.zoom);
/** How fast a zoom eases in, per second: nearly all of it within a fifth of a second. */
export const EASE = 14;
/** Holding down a zoom button or key: levels a second. */
export const HOLD = 1.5;
/** Tap twice, hold and slide: pixels for a level. */
export const SLIDE = 128;

/** Leaning: a drag over the whole height of the window would be this many degrees. A drag across its whole width turns the picture once round. */
export const lean = (px, height) => px / height * 152 * Math.PI / 180 * feel.turn;
export const twist = (px, width) => px / width * 2 * Math.PI * feel.turn;

/** After letting go, the speed falls to a bit over a third every quarter of a second. Unlike the model, there is no top speed: a hard flick spins as fast as it was thrown.
 *  v: speed in pixels a second. After dt seconds: the speed that is left, and how far it went. */
const FADE = .25;
export const glide = (v, dt) => { const k = Math.exp(-dt / FADE), left = v * k; return left < 3 ? { v: 0, went: v * FADE } : { v: left, went: v * FADE * (1 - k) }; };
/** A hand that has nearly come to rest puts the globe down instead of throwing it. hand: its speed in pixels a second. Returns the share of the speed that is kept. */
export const thrown = hand => { const x = Math.min(1, Math.max(0, (hand - 200) / 90)); return x * x * (3 - 2 * x); };
