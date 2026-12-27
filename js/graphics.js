// How finely everything is drawn: five settings, and the choice between them. Dates, places, sizes and names are the same on all of them.
export const LEVELS = ['auto', 'low', 'medium', 'high', 'best'];

/** What each level draws.
 *  dots: most screen dots per layout dot; least: fewest of them while something moves, on a slow device; samples: smoothing of edges; rate: most pictures a second; air, shell: steps along each line of sight through air, down to the ground and past it (more than 6 down to the ground make no difference that can be seen)
 *  maps: deepest colour map; plain: clouds without shape or shadow; land: points along each side of a patch of raised ground; grid: its mesh; work: how much of it to work out per picture, in looks at a map
 *  glow: light thrown back by slopes; near: light from planets and rings on night sides; thick: clouds with real depth; still: keeps sharpening while nothing moves; finest: the biggest maps, where they are installed; far: sharp squares of Earth from elsewhere, and its biggest maps of our own */
export const HOW = {
  low: { dots: 1, least: .5, samples: 2, rate: 30, air: 5, shell: 7, maps: 2, plain: true, land: 0, grid: 32 },
  medium: { dots: 2, least: .6, samples: 4, rate: 0, air: 6, shell: 14, maps: 3, land: 0, grid: 32, far: true },
  high: { dots: 2, least: .6, samples: 4, rate: 0, air: 6, shell: 20, maps: 3, land: 512, grid: 64, work: 1e7, near: true, far: true },
  best: { dots: 2, least: .7, samples: 4, rate: 0, air: 6, shell: 28, maps: 3, land: 1024, grid: 112, work: 4e7, near: true, glow: true, thick: true, still: true, finest: true, far: true },
};

export const SAID = {
  auto: ['Automatic', 'Picks what suits this device, and eases off if movement gets jerky.'],
  low: ['Low', 'A softer picture and smaller downloads, to save battery.'],
  medium: ['Medium', 'Full sharpness, sunlight scattered in the air, and clouds that shade the ground.'],
  high: ['High', 'Mountains and craters stand up and cast shadows. Planets and rings light up the night beside them.'],
  best: ['Best', 'For a desktop with a good graphics card: the finest ground, light thrown back by sunlit slopes, clouds with real depth, and a picture that keeps sharpening while you hold still.'],
};

/** Goes up when drawing has become much faster or slower, so that Automatic measures every device once more. */
const TRIED = 2;
const KEY = 'solar-graphics', keep = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private window */ } }, kept = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };

export class Graphics {
  /** apply: called with what to draw whenever that changes. touch: a phone or tablet. measure: times the graphics chip. */
  constructor(apply, touch, measure) {
    Object.assign(this, { apply, touch, measure }); const was = kept(); this.choice = LEVELS.includes(was.choice) ? was.choice : 'auto'; this.found = was.tried === TRIED && HOW[was.found] ? was.found : null; this.settled = !!this.found; this.fps = was.fps === true;
    this.level = this.choice === 'auto' ? this.found ?? 'medium' : this.choice;
  }
  get how() { return HOW[this.level]; }
  choose(choice) { this.choice = choice; if (choice === 'auto') { this.found = null; this.settled = false; this.judge(this.measure()); } else this.#go(choice); this.#save(); }
  /** Show how many pictures a second there are? */
  count(on) { this.fps = on; this.#save(); this.oncount?.(on); }
  #save() { keep({ choice: this.choice, found: this.found, tried: TRIED, ...(this.fps ? { fps: true } : {}) }); }
  #go(level) { if (level === this.level) return; this.level = level; this.apply(this.how); }

  /** Automatic: ms is how long the graphics chip needed for the set piece of work in render.js. A strong desktop card takes 2 to 8, a good laptop or phone 10 to 60, an old phone several hundred. */
  judge(ms) {
    if (this.choice !== 'auto' || this.settled) return; this.settled = true; this.found = ms > 260 ? 'low' : ms > (this.touch ? 45 : 60) ? 'medium' : ms > 9 || this.touch ? 'high' : 'best'; this.#save(); this.#go(this.found);
  }
  /** Movement got jerky even with fewer dots: one level down. */
  ease() { if (this.choice !== 'auto' || this.level === 'low') return false; this.found = LEVELS[LEVELS.indexOf(this.level) - 1]; this.settled = true; this.#save(); this.#go(this.found); return true; }
}
