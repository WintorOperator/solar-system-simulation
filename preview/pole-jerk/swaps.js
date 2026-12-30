// Stand-ins: worlds from here, stars, far-off planets and black holes that can take the place of any world on the page.
// Only size is compared. Each one comes in at its measured size, while orbits and sunlight stay as they were.
//
// Sizes and temperatures, with their sources:
//   Gargantua     100 million Suns (Kip Thorne, The Science of Interstellar); disc from 9.26 to 18.70 GM/c2, 4,500 K (James and others 2015)
//   Cygnus X-1    21.2 Suns, 2,220 parsecs (Miller-Jones and others 2021); spin above 0.9985 (Zhao and others 2021)
//   Sagittarius A* 4.30 million Suns (GRAVITY Collaboration 2022)      M87* 6.5 billion Suns (Event Horizon Telescope 2019)
//   Betelgeuse    764 Suns wide (Joyce and others 2020)                VY Canis Majoris 1,420 Suns, 3,490 K (Wittkowski and others 2012)
//   Rigel         78.9 Suns, 12,100 K (Moravveji and others 2012)      Arcturus 25.4 Suns, 4,286 K (Ramirez and Allende Prieto 2011)
//   Sirius A, B   1.7144 and 0.0081 Suns (Bond and others 2017)        Proxima 0.141 Suns, 3,042 K (Demory and others 2009)
//   J0030+0451    12.7 km (Riley and others 2019)                      TRAPPIST-1 0.1192 Suns, 2,566 K (Agol and others 2021)
//   Luhman 16 B   about as wide as Jupiter (Crossfield and others 2014) other far-off planets: NASA Exoplanet Archive, December 2026
import { WORLDS } from '../../js/worlds.js';
import { PLANETS, MOONS_OF, radii } from '../../js/ephemeris.js';

export const RSUN = 695700, MASS = 1.476625, SHADOW = Math.sqrt(27);       // the Sun's radius, and GM/c2 for one Sun, in km; radius of a black hole's shadow in GM/c2
const JUPITER = 71492, EARTH = 6378.1, ball = R => [R, R, R];

/** Colour of a star's face through a dark filter, by its temperature. */
const FACES = [[2400, 1.55, .40, .09], [3500, 1.62, .55, .13], [4300, 1.62, .66, .15], [5772, 1.62, .76, .17], [7500, 1.35, 1.02, .66], [9900, .92, 1.03, 1.24], [12100, .80, 1, 1.40], [26000, .68, .95, 1.56], [1e6, .62, .92, 1.60]];

/** Colour of its light when nothing dims it, mostly washed out to white. */
const GLARES = [[2400, 1, .62, .34], [3500, 1, .74, .47], [4300, 1, .79, .55], [5772, 1, .86, .66], [7500, 1, .95, .90], [9900, .80, .89, 1], [12100, .74, .85, 1], [26000, .66, .80, 1], [1e6, .62, .77, 1]];
const between = (table, T) => { let i = 0; while (i < table.length - 2 && T > table[i + 1][0]) i++; const [a, ...p] = table[i], [b, ...q] = table[i + 1], k = Math.min(1, Math.max(0, Math.log(T / a) / Math.log(b / a))); return p.map((v, j) => v + (q[j] - v) * k); };
export const faceOf = T => between(FACES, T), glareOf = T => between(GLARES, T);

const star = (key, name, kind, suns, T, more) => ({ key, name, group: 'stars', type: 'star', radii: ball(suns * RSUN), T, coarse: 1, crisp: 1, days: 25, ...more, info: { name, kind, colour: '#ffffff', icon: 13, expose: 1, p: .3, ...more.info, about: more.about, facts: more.facts } });
const hole = (key, name, kind, suns, more) => ({ key, name, group: 'holes', type: 'hole', mass: suns * MASS, radii: ball(suns * MASS * SHADOW), ...more, info: { name, kind, colour: '#ffd9a0', icon: 12, expose: 1, p: .3, ringOuter: more.disc ? more.disc[1] / SHADOW : 1, ...more.info, about: more.about, facts: more.facts } });
const far = (key, name, kind, R, look, more) => ({ key, name, group: 'far', type: 'planet', radii: ball(R), look, ...more, info: { name, kind, colour: more.colour, icon: 7, p: .3, expose: more.expose ?? 1.1, about: more.about, facts: more.facts } });

const LIST = [
  hole('gargantua', 'Gargantua', 'Black hole from the film Interstellar', 1e8, { spin: .999, disc: [9.26, 18.7], heat: 4500,
    about: 'The black hole in the film Interstellar, drawn with the equations its makers published. The disc is one flat ring of glowing gas. You see its far side above and below the shadow because the hole bends light right round itself.',
    facts: [['Mass', '100 million Suns'], ['Disc', '5.5 billion km across, at 4,200 °C'], ['Spin', 'Almost as fast as a black hole can. The film’s pictures slowed it to 60%'], ['Bright side', 'Gas coming towards you looks brighter and bluer. The film left this out, because it makes the picture lopsided'], ['Gas', 'Circles at a speed that’s easy to watch. The inner edge really takes about a day to go round'], ['Real?', 'No, but holes this heavy exist']] }),
  hole('cygnusx1', 'Cygnus X-1', 'Black hole, 7,200 light years away', 21.2, { spin: .998,
    about: 'The first black hole that astronomers agreed on, found by the X-rays of gas that it pulls off a giant star. It is what remains of a star that collapsed.',
    facts: [['Mass', '21 Suns'], ['Spin', 'More than 99% of the limit'], ['Not drawn', 'Its hot gas, which shines mostly in X-rays']] }),
  hole('sagittarius', 'Sagittarius A*', 'Black hole at the centre of our galaxy', 4.3e6, { spin: .9,
    about: 'The heart of the Milky Way. Astronomers weighed it by following stars that race around it, and photographed its shadow with radio telescopes in 2017.',
    facts: [['Mass', '4.3 million Suns'], ['Distance', 'About 27,000 light years'], ['Spin', 'Not known. Drawn at 90% of the limit'], ['Not drawn', 'Its thin, hot gas, which shines mostly in radio waves']] }),
  hole('m87', 'M87*', 'Black hole at the centre of galaxy M87', 6.5e9, { spin: .9,
    about: 'The first black hole ever photographed, in 2017, by radio telescopes spread across the Earth. The whole solar system out to Pluto would fit inside its shadow many times over.',
    facts: [['Mass', '6.5 billion Suns'], ['Distance', 'About 55 million light years'], ['Spin', 'Not known. Drawn at 90% of the limit'], ['Not drawn', 'Its hot gas and the jet that it shoots into space']] }),

  star('betelgeuse', 'Betelgeuse', 'Red supergiant in Orion', 764, 3600, { coarse: 27, crisp: 1.7, days: 13000, info: { icon: 17, colour: '#ffb080' },
    about: 'The red shoulder of Orion. It is a huge, thin star near the end of its life, and it will explode some time in the next hundred thousand years or so. Its surface boils in a few enormous bubbles.',
    facts: [['Mass', '16 to 19 Suns'], ['Surface', 'About 3,300 °C'], ['Distance', 'About 550 light years'], ['Size', 'Uncertain by about a tenth, and it swells and shrinks']] }),
  star('vycma', 'VY Canis Majoris', 'Red supergiant, one of the largest stars known', 1420, 3490, { coarse: 50, crisp: 1.8, days: 13000, info: { icon: 18, colour: '#ffa574' },
    about: 'One of the largest stars that anyone has measured. It is so swollen that it is losing its outer layers to space, wrapped in dust that is not drawn here.',
    facts: [['Mass', 'About 17 Suns'], ['Surface', '3,200 °C'], ['Distance', 'About 3,900 light years']] }),
  star('rigel', 'Rigel', 'Blue supergiant in Orion', 78.9, 12100, { crisp: .12, days: 60, info: { icon: 15, colour: '#b9d0ff' },
    about: 'The bright blue foot of Orion. It is twice as hot as the Sun and far wider, so it gives off about 120,000 times as much light.',
    facts: [['Surface', '11,800 °C'], ['Distance', 'About 860 light years']] }),
  star('arcturus', 'Arcturus', 'Orange giant', 25.4, 4286, { coarse: 17, crisp: 1.5, days: 900, info: { icon: 15, colour: '#ffcf9a' },
    about: 'What the Sun will become. Arcturus weighs about as much as the Sun, but has run out of hydrogen in its core and swollen up.',
    facts: [['Mass', '1.1 Suns'], ['Surface', '4,000 °C'], ['Age', 'About 7 billion years'], ['Distance', '37 light years']] }),
  star('sirius', 'Sirius A', 'Brightest star in the night sky', 1.7144, 9845, { crisp: .15, days: 5.5, info: { icon: 13, colour: '#cfdcff' },
    about: 'The brightest star in the night sky, because it is both bright and near. A white dwarf, Sirius B, circles it every 50 years.',
    facts: [['Mass', '2.1 Suns'], ['Surface', '9,600 °C'], ['Distance', '8.6 light years']] }),
  star('proxima', 'Proxima Centauri', 'Red dwarf, the nearest star after the Sun', .141, 3042, { coarse: .6, days: 90, info: { icon: 9, colour: '#ffb58a' },
    about: 'The nearest star to the Sun, yet too dim to see without a telescope. Most stars are small red dwarfs like this one.',
    facts: [['Mass', '0.12 Suns'], ['Surface', '2,800 °C'], ['Distance', '4.2 light years']] }),
  star('trappist1', 'TRAPPIST-1', 'Very small red dwarf with seven planets', .1192, 2566, { coarse: .6, days: 3.3, info: { icon: 8, colour: '#ff9d6a' },
    about: 'Hardly wider than Jupiter, but about 90 times as heavy. Seven planets about the size of Earth circle it, all closer in than Mercury is to the Sun.',
    facts: [['Mass', '0.09 Suns'], ['Surface', '2,300 °C'], ['Distance', '41 light years']] }),
  star('siriusb', 'Sirius B', 'White dwarf', .008098, 25369, { crisp: 0, days: .02, info: { icon: 6, colour: '#c3d6ff' },
    about: 'The core of a dead star, with as much matter as the Sun packed into a ball smaller than Earth. A teaspoon of it would weigh many tonnes.',
    facts: [['Mass', '1.02 Suns'], ['Surface', '25,100 °C'], ['Distance', '8.6 light years']] }),
  star('neutronstar', 'A neutron star', 'PSR J0030+0451, a pulsar', 12.71 / RSUN, 1e6, { crisp: 0, days: .003, info: { icon: 4, colour: '#cfe0ff' },
    about: 'More matter than the Sun, crushed into a ball about as wide as a city. It is one of the few whose size has been measured, by an X-ray telescope on the International Space Station.',
    facts: [['Mass', '1.3 to 1.4 Suns'], ['Spin', '205 times a second, drawn far slower'], ['Distance', 'About 1,060 light years'], ['Look', 'Drawn plain. Its hot spots shine in X-rays']] }),

  far('wasp17b', 'WASP-17 b', 'Gas giant round another star', 1.87 * JUPITER, { kind: 0, a: [.40, .33, .28], b: [.17, .12, .10], c: [.62, .52, .42], bands: 5, ember: [.60, .10, .015], hot: .25 }, { colour: '#c9a184',
    about: 'One of the widest planets known, puffed up by the heat of its star. It weighs less than Jupiter but could hold more than six of them.',
    facts: [['Mass', '0.78 Jupiters'], ['Year', '3.7 days'], ['Temperature', 'About 1,500 °C'], ['Distance', 'About 1,320 light years']] }),
  far('kelt9b', 'KELT-9 b', 'The hottest planet known', 1.936 * JUPITER, { kind: 0, a: [.30, .22, .17], b: [.18, .12, .09], c: [.40, .30, .22], bands: 3, ember: [2.6, 1.25, .48], hot: 1 }, { colour: '#ffcf9a', expose: .8,
    about: 'A planet as hot as many stars. Its day side glows by its own heat, and its gas is boiling away into space.',
    facts: [['Mass', '2.9 Jupiters'], ['Year', '1.5 days'], ['Temperature', 'About 3,600 °C'], ['Distance', 'About 670 light years']] }),
  far('hd189733b', 'HD 189733 b', 'Deep blue gas giant', 1.13 * JUPITER, { kind: 0, a: [.05, .11, .36], b: [.03, .06, .22], c: [.20, .30, .55], bands: 6, ember: [.10, .012, .001], hot: .3 }, { colour: '#4f79d8', expose: 1.9,
    about: 'The first far-off planet whose colour was measured, by the Hubble telescope: a deep blue. It is no ocean world. The blue probably comes from haze that may be made of glass.',
    facts: [['Mass', '1.13 Jupiters'], ['Year', '2.2 days'], ['Temperature', 'About 940 °C'], ['Distance', '64 light years']] }),
  far('luhman16b', 'Luhman 16 B', 'Brown dwarf, too small to be a star', JUPITER, { kind: 3, a: [.035, .016, .014], b: [.012, .006, .006], c: [.05, .022, .018], bands: 7, ember: [.62, .15, .07], hot: 0 }, { colour: '#c4614a', expose: 1.5,
    about: 'Neither star nor planet. It has many times Jupiter’s mass but is no wider, and glows dimly with the heat it was born with. In 2014 it became the first object of its kind with a map of its clouds.',
    facts: [['Day', '4.9 hours'], ['Temperature', 'About 1,000 °C'], ['Clouds', 'Hot dust and droplets of iron'], ['Distance', '6.5 light years']] }),
  far('k218b', 'K2-18 b', 'Small planet with a thick atmosphere', 2.37 * EARTH, { kind: 2, a: [.34, .52, .62], b: [.24, .42, .56], c: [.66, .76, .80], bands: 4, ember: [0, 0, 0], hot: 0 }, { colour: '#a9cfe0', expose: 1.05,
    about: 'Bigger than Earth and smaller than Neptune, a kind of planet that the solar system does not have. Its star warms it about as much as the Sun warms Earth.',
    facts: [['Mass', '8.9 Earths'], ['Year', '33 days'], ['Temperature', 'About 11 °C, without counting its air'], ['Distance', '124 light years']] }),
  far('kepler22b', 'Kepler-22 b', 'Planet where water could be liquid', 2.1 * EARTH, { kind: 1, a: [.020, .060, .13], b: [.10, .13, .10], c: [.78, .80, .82], bands: 3, ember: [0, 0, 0], hot: 0, land: .30, cover: .52 }, { colour: '#8fb6d6', expose: 1.25,
    about: 'The first planet that NASA’s Kepler telescope found at the right distance from a star like the Sun for water to be liquid. Nobody knows if it has any.',
    facts: [['Mass', 'Less than 9.1 Earths'], ['Year', '290 days'], ['Temperature', 'About 6 °C, without counting its air'], ['Distance', 'About 635 light years']] }),
  far('trappist1e', 'TRAPPIST-1 e', 'Rocky planet about the size of Earth', .92 * EARTH, { kind: 1, a: [.028, .050, .085], b: [.23, .17, .13], c: [.72, .70, .68], bands: 3, ember: [0, 0, 0], hot: 0, land: .52, cover: .40 }, { colour: '#c9b39c', expose: 1.3,
    about: 'One of seven small planets round the same red dwarf, and among the best places to look for life beyond the solar system.',
    facts: [['Mass', '0.69 Earths'], ['Year', '6.1 days'], ['Temperature', 'About −23 °C, without counting its air'], ['Distance', '41 light years']] }),
  far('55cancrie', '55 Cancri e', 'Lava world', 1.875 * EARTH, { kind: 4, a: [.055, .045, .042], b: [.020, .016, .015], c: [.10, .08, .07], bands: 0, ember: [2.2, .42, .05], hot: .8 }, { colour: '#e06a3c', expose: 1.3,
    about: 'So close to its star that rock melts. One side always faces the star and is probably an ocean of lava.',
    facts: [['Mass', '8 Earths'], ['Year', '17 h 41 min'], ['Temperature', 'About 1,700 °C'], ['Distance', '41 light years']] }),
];

export const GROUPS = [['holes', 'Black holes'], ['stars', 'Stars'], ['far', 'Far-off planets'], ['here', 'From here']];
const table = new Map(LIST.map(g => [g.key, g]));
/** The stand-in with this name, or null. */
export function guestOf(key) {
  if (table.has(key)) return table.get(key); if (!Object.hasOwn(WORLDS, key)) return null; const info = WORLDS[key], sun = key === 'sun';
  const g = { key, name: info.name, group: 'here', as: key, type: sun ? 'star' : 'world', radii: radii(key), info, ...(sun ? { T: 5772, coarse: 1, crisp: 1 } : {}) }; table.set(key, g); return g;
}
/** All stand-ins of a group for a place. */
export const choices = (group, place) => group === 'here' ? ['sun', ...PLANETS.flatMap(p => [p, ...(MOONS_OF[p] ?? [])])].filter(k => k !== place).map(guestOf) : LIST.filter(g => g.group === group);

export const meanRadius = r => Math.cbrt(r[0] * r[1] * r[2]);
/** Names as they stand in a sentence. */
export const the = name => name === 'Sun' || name === 'Moon' || name.startsWith('International ') || name.startsWith('Hubble ') ? `the ${name}` : name.replace(/^A /, 'a ');
export const start = s => s[0].toUpperCase() + s.slice(1), owner = s => `${the(s)}’s`;
const round = x => { const k = 10 ** Math.max(0, Math.floor(Math.log10(x)) - 1); return (Math.round(x / k) * k).toLocaleString('en-AU'); };
/** How wide one thing is beside another, in words. Without a name it leaves out what it is compared with. */
export function widthWords(ratio, name) {
  const as = name ? ` as ${the(name)}` : ''; if (ratio >= .97 && ratio <= 1.03) return `${name ? '' : 'just '}as wide${as}`; if (ratio >= 9.95) return `${round(ratio)} times as wide${as}`; if (ratio > 1.95 && ratio < 2.05) return `twice as wide${as}`; if (ratio >= 1.25) return `${ratio.toFixed(1).replace('.0', '')} times as wide${as}`;
  if (ratio > 1.03) return `${Math.round((ratio - 1) * 100)}% wider${name ? ` than ${the(name)}` : ''}`; if (ratio >= .1) return `${Math.round(ratio * 100)}% as wide${as}`; return `1/${round(1 / ratio)} of the width${name ? ` of ${the(name)}` : ''}`;
}
