// Sound for the solar system: streamed music, and effects made with the Web Audio API.
// Nothing is audible until unlock() is called from a tap or key press.

const KEY = 'solar-sound';
const TRACKS = [['lightless-dawn.mp3', 'Lightless Dawn'], ['dreams-become-real.mp3', 'Dreams Become Real'], ['frozen-star.mp3', 'Frozen Star']];    // all by Kevin MacLeod
const MUSIC_LEVEL = 0.35;                     // music sits low in the background
const EFFECT_LEVEL = 0.6;
const FADE = 5;                               // seconds of fade between tracks
const DUCKING = ['storm', 'impact', 'launch', 'eruption'];

// ---------- Effects (work on any BaseAudioContext) ----------

/** Two seconds of white noise, shared by every effect. */
export function makeNoise(ctx) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

// An envelope or sweep is a list of [seconds, value] points joined by straight lines.
function follow(param, points, t) {
  param.setValueAtTime(points[0][1], t + points[0][0]);
  for (const [at, value] of points.slice(1)) param.linearRampToValueAtTime(value, t + at);
}

// The building blocks: filtered noise and a simple tone, both ending in silence.
function kit(ctx, out, noise, t) {
  const sources = [];
  function start(source, chain, env, offset) {
    const amp = ctx.createGain();
    amp.gain.value = 0;
    follow(amp.gain, env, t);
    const nodes = [source, ...chain, amp];
    nodes.reduce((a, b) => a.connect(b)).connect(out);
    source.start(t + env[0][0], offset);
    source.stop(t + env[env.length - 1][0] + 0.02);
    sources.push({ source, nodes });
  }
  return {
    sources,
    noise(type, freq, env, q = 0.7) {
      const source = ctx.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.Q.value = q;
      follow(filter.frequency, freq, t);
      start(source, [filter], env, Math.random() * noise.duration);
    },
    tone(freq, env, type = 'sine') {
      const source = ctx.createOscillator();
      source.type = type;
      follow(source.frequency, freq, t);
      start(source, [], env, 0);
    },
  };
}

// Random short pops between two times, used for crackle.
function pops(k, from, to, count, freq, level) {
  for (let i = 0; i < count; i++) {
    const at = from + Math.random() * (to - from);
    const f = freq * (0.6 + Math.random());
    k.noise('bandpass', [[at, f]], [[at, 0], [at + 0.008, level * (0.4 + Math.random())], [at + 0.07, 0]], 2);
  }
}

const RECIPES = {
  storm(k) {
    k.noise('lowpass', [[0, 70], [2, 220], [5, 60]], [[0, 0], [1.4, 1.5], [3, 1.1], [5, 0]]);
    k.tone([[0, 48], [5, 38]], [[0, 0], [1.2, 0.18], [5, 0]]);
    pops(k, 0.8, 4.2, 36, 3200, 0.2);
    for (const f of [1480, 2217, 2960]) {      // shimmer
      k.tone([[0, f], [5, f * 1.04]], [[0, 0], [1.5, 0.012], [2.2, 0.004], [2.9, 0.014], [3.6, 0.004], [5, 0]]);
    }
  },
  impact(k) {
    k.tone([[0, 90], [0.5, 36], [3, 30]], [[0, 0], [0.03, 0.6], [0.6, 0.25], [3, 0]]);
    k.tone([[0, 180], [0.3, 70]], [[0, 0], [0.02, 0.18], [0.5, 0]], 'triangle');
    k.noise('lowpass', [[0, 600], [0.5, 180], [5, 50]], [[0, 0], [0.04, 0.9], [0.6, 1.2], [1.4, 0.6], [2, 0.8], [5, 0]]);
  },
  quake(k) {
    k.noise('lowpass', [[0, 120], [3.5, 90]],
      [[0, 0], [0.5, 1.6], [0.8, 0.8], [1.2, 1.7], [1.6, 0.9], [2.1, 1.4], [3.5, 0]]);
    k.tone([[0, 42], [3.5, 34]], [[0, 0], [0.6, 0.2], [3.5, 0]]);
    k.noise('bandpass', [[0, 260]], [[0, 0], [0.7, 0.25], [3.5, 0]], 1.5);
  },
  eruption(k) {
    k.tone([[0, 70], [1, 36]], [[0, 0], [0.08, 0.35], [1.6, 0]]);
    k.noise('lowpass', [[0, 150], [0.4, 500], [4, 80]], [[0, 0], [0.3, 0.9], [1.5, 0.7], [4, 0]]);
    k.noise('bandpass', [[0, 900], [4, 500]], [[0, 0], [0.5, 0.12], [4, 0]], 0.8);
    pops(k, 0.3, 3, 22, 1400, 0.22);
  },
  launch(k) {
    k.noise('lowpass', [[0, 80], [3, 450], [6, 120]], [[0, 0], [2.8, 1.1], [3.8, 0.9], [6, 0]]);
    k.noise('bandpass', [[0, 200], [3, 700], [6, 1100]], [[0, 0], [3, 0.18], [6, 0]], 0.8);
    k.tone([[0, 38], [6, 62]], [[0, 0], [3, 0.14], [6, 0]]);
  },
  eclipse(k) {
    for (const [f, level] of [[110, 0.14], [165, 0.08], [220.6, 0.05]]) {
      k.tone([[0, f]], [[0, 0], [2.2, level], [5, 0]]);
    }
    k.tone([[0, 1760]], [[0, 0], [1, 0], [2.6, 0.025], [5, 0]]);
    k.tone([[0, 2637]], [[0, 0], [1.6, 0], [3, 0.01], [5, 0]]);
  },
  arrive(k) {
    k.noise('bandpass', [[0, 180], [0.7, 520], [1.5, 160]], [[0, 0], [0.7, 0.6], [1.5, 0]], 1);
    k.tone([[0, 90], [1.5, 60]], [[0, 0], [0.6, 0.13], [1.5, 0]]);
  },
  tap(k) {
    k.tone([[0, 1500], [0.05, 900]], [[0, 0], [0.004, 0.16], [0.02, 0.045], [0.05, 0]]);
  },
  jump(k) {
    k.noise('bandpass', [[0, 300], [0.55, 1600], [1, 500]], [[0, 0], [0.5, 0.45], [1, 0]], 2);
    k.tone([[0, 220], [0.6, 440], [1, 330]], [[0, 0], [0.4, 0.08], [1, 0]]);
  },
};

const LENGTHS = { storm: 5, impact: 5, quake: 3.5, eruption: 4, launch: 6, eclipse: 5, arrive: 1.5, tap: 0.05, jump: 1 };
export const EFFECT_NAMES = Object.keys(RECIPES);

/** Schedules one effect into `destination` and returns its length in seconds (0 if unknown). */
export function buildEffect(ctx, name, destination, noise, { gain = 1, pan = 0, when = ctx.currentTime } = {}) {
  if (!Object.hasOwn(RECIPES, name)) return 0;
  const out = ctx.createGain();
  out.gain.value = Math.min(Math.max(gain, 0), 1.5) || 0;
  const panner = ctx.createStereoPanner?.();
  if (panner) {
    panner.pan.value = Math.min(Math.max(pan, -1), 1) || 0;
    out.connect(panner).connect(destination);
  } else out.connect(destination);

  const k = kit(ctx, out, noise, when);
  RECIPES[name](k);
  // Free the nodes once each source has finished.
  let left = k.sources.length;
  for (const { source, nodes } of k.sources) {
    source.onended = () => {
      nodes.forEach((n) => n.disconnect());
      if (--left === 0) { out.disconnect(); panner?.disconnect(); }
    };
  }
  return LENGTHS[name];
}

/** A gentle limiter so that stacked sounds never clip. */
export function makeLimiter(ctx) {
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.knee.value = 6;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.005;
  limiter.release.value = 0.25;
  limiter.connect(ctx.destination);
  return limiter;
}

// ---------- The player ----------

/** The pieces in random order; not starting with the one just heard. */
function shuffled(last = -1) {
  const order = TRACKS.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  if (order[0] === last) order.push(order.shift());
  return order;
}

export class Sound {
  #base; #music = true; #effects = true; #muted = false;
  #ctx = null; #noise; #limiter; #effectBus;
  #audio = null; #fade; #duck; #order = shuffled(); #track = 0; #ending = false; #failures = 0; #pauseTimer = 0; #skipTimer = 0;
  #last = {}; #playing = []; #duckUntil = 0; #hushed = false;
  onchange = null;

  constructor({ base = 'audio/' } = {}) {
    this.#base = base;
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      this.#music = saved?.music !== false;
      this.#effects = saved?.effects !== false;
      this.#muted = saved?.muted === true;
    } catch { /* storage blocked or damaged: keep the defaults */ }
  }

  get music() { return this.#music; }
  /** Name of the piece whose turn it is. */
  get title() { return TRACKS[this.#order[this.#track]][1]; }
  get effects() { return this.#effects; }
  get muted() { return this.#muted; }
  /** Nothing to be heard: muted, or both kinds of sound switched off. */
  get silent() { return this.#muted || (!this.#music && !this.#effects); }

  /** All sound off at once, or back on as it was. */
  setMuted(on) {
    if (this.#muted === !!on) return;
    this.#muted = !!on;
    this.#changed();
    if (on) this.#stopMusic(0.25);
    else this.#startMusic(0.8);
    if (this.#ctx) this.#ramp(this.#effectBus.gain, this.#effects && !on ? EFFECT_LEVEL : 0, 0.15);
  }

  setMusic(on) {
    this.#music = !!on;
    if (on) this.setMuted(false);
    this.#changed();
    if (on) this.#startMusic();
    else this.#stopMusic();
  }

  /** On to the next piece, with a short fade. */
  skip() {
    if (!this.#ctx || !this.#audio || !this.#music) { this.#turn(); this.onchange?.(); return; }
    this.#ending = true;
    this.#ramp(this.#fade.gain, 0, 0.5);
    clearTimeout(this.#skipTimer);
    this.#skipTimer = setTimeout(() => this.#nextTrack(), 520);
  }

  setEffects(on) {
    this.#effects = !!on;
    if (on) this.setMuted(false);
    this.#changed();
    // Muting the bus also cuts off effects that are already playing.
    if (this.#ctx) this.#ramp(this.#effectBus.gain, on ? EFFECT_LEVEL : 0, 0.2);
  }

  unlock() {
    try {
      if (!this.#ctx) this.#setUp();
      if (document.hidden) return;
      this.#ctx.resume().catch(() => {});
      this.#startMusic();
    } catch { /* no audio here: the page carries on silently */ }
  }

  play(name, { gain = 1, pan = 0 } = {}) {
    const ctx = this.#ctx;
    if (!ctx || !this.#effects || this.#muted || document.hidden) return;
    try {
      const now = ctx.currentTime;
      this.#playing = this.#playing.filter((end) => end > now);
      if (this.#playing.length >= 4 || now - this.#last[name] < 0.4) return;
      const length = buildEffect(ctx, name, this.#effectBus, this.#noise, { gain, pan });
      if (!length) return;
      this.#last[name] = now;
      this.#playing.push(now + length);
      if (DUCKING.includes(name)) this.#dip(now + length);
    } catch { /* never let a sound break the page */ }
  }

  /** Music far down while a voice speaks. */
  hush(on) { this.#hushed = !!on; if (this.#audio) this.#ramp(this.#duck.gain, on ? 0.2 : 1, on ? 0.4 : 1.2); }

  #changed() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ music: this.#music, effects: this.#effects, muted: this.#muted }));
    } catch { /* not remembered */ }
    this.onchange?.();
    this.onswitch?.();
  }

  #setUp() {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.#noise = makeNoise(ctx);
    this.#limiter = makeLimiter(ctx);
    this.#effectBus = ctx.createGain();
    this.#effectBus.gain.value = this.#effects && !this.#muted ? EFFECT_LEVEL : 0;
    this.#effectBus.connect(this.#limiter);
    this.#ctx = ctx;
    document.addEventListener('visibilitychange', () => this.#visibility());
  }

  // Smoothly moves a volume to a new value, starting from wherever it is now.
  #ramp(param, value, seconds) {
    const now = this.#ctx.currentTime;
    const current = param.value;
    param.cancelScheduledValues(now);
    param.setValueAtTime(current, now);
    param.linearRampToValueAtTime(value, now + seconds);
  }

  // Lowers the music while a big effect plays, then brings it back.
  #dip(until) {
    if (!this.#audio || this.#hushed) return;
    this.#duckUntil = Math.max(this.#duckUntil, until);
    const gain = this.#duck.gain;
    this.#ramp(gain, 0.45, 0.3);
    gain.setValueAtTime(0.45, Math.max(this.#duckUntil - 1, this.#ctx.currentTime + 0.3));
    gain.linearRampToValueAtTime(1, this.#duckUntil + 1);
  }

  // The music streams through an <audio> element: fade -> duck -> level -> limiter.
  #setUpMusic() {
    const ctx = this.#ctx;
    const audio = new Audio();
    audio.preload = 'auto';
    const source = ctx.createMediaElementSource(audio);
    this.#fade = ctx.createGain();
    this.#fade.gain.value = 0;
    this.#duck = ctx.createGain();
    this.#duck.gain.value = this.#hushed ? 0.2 : 1;
    const level = ctx.createGain();
    level.gain.value = MUSIC_LEVEL;
    source.connect(this.#fade).connect(this.#duck).connect(level).connect(this.#limiter);

    audio.addEventListener('playing', () => { this.#failures = 0; });
    audio.addEventListener('timeupdate', () => {     // fade out near the end of a track
      const left = audio.duration - audio.currentTime;
      if (this.#music && !this.#ending && left < FADE) {
        this.#ending = true;
        this.#ramp(this.#fade.gain, 0, Math.max(left, 0.1));
      }
    });
    audio.addEventListener('ended', () => this.#nextTrack());
    audio.addEventListener('error', () => {          // skip a missing file, then give up
      if (++this.#failures < TRACKS.length) this.#nextTrack();
    });
    audio.src = this.#base + TRACKS[this.#order[this.#track]][0];
    this.#audio = audio;
  }

  /** Every piece once, in a new random order each time round, and never the same one twice in a row. */
  #turn() {
    if (++this.#track < this.#order.length) return;
    const last = this.#order.at(-1);
    this.#order = shuffled(last);
    this.#track = 0;
  }

  #nextTrack() {
    this.#turn();
    this.#ending = false;
    this.#fade.gain.cancelScheduledValues(0);
    this.#fade.gain.value = 0;
    this.#audio.src = this.#base + TRACKS[this.#order[this.#track]][0];
    this.onchange?.();
    this.#startMusic();
  }

  #startMusic(fade = FADE) {
    if (!this.#ctx || !this.#music || this.#muted || document.hidden) return;
    try {
      if (!this.#audio) this.#setUpMusic();
      clearTimeout(this.#pauseTimer);
      if (this.#failures >= TRACKS.length) return;
      this.#ctx.resume().catch(() => {});
      const audio = this.#audio;
      // Already playing at full volume (unlock() runs on many taps): leave it alone.
      if (!audio.paused && (this.#ending || this.#fade.gain.value > 0.99)) return;
      audio.play().then(() => {
        if (!this.#music || this.#muted) return audio.pause();
        this.#ending = false;
        this.#ramp(this.#fade.gain, 1, fade);
      }).catch(() => { /* blocked for now: the next tap tries again */ });
    } catch { /* music unavailable */ }
  }

  #stopMusic(fade = 1.5) {
    if (!this.#audio) return;
    this.#ending = false;
    this.#ramp(this.#fade.gain, 0, fade);
    clearTimeout(this.#pauseTimer);
    this.#pauseTimer = setTimeout(() => this.#audio.pause(), fade * 1000 + 100);
  }

  #visibility() {
    if (document.hidden) {
      this.#audio?.pause();
      this.#ctx.suspend().catch(() => {});
    } else {
      this.#ctx.resume().catch(() => {});
      this.#startMusic();
    }
  }
}
