// What each world is called, how it is drawn, and the facts on its card.
// Numbers come from NASA's planetary fact sheets, NASA's solar system pages and JPL's satellite list (December 2026);
// sizes, gravity, mass and orbits are worked out from the same JPL data that moves the simulation.

const c = (slot, folder, kind = 'c', extra = {}) => ({ slot, folder, kind, colour: kind === 'c', ...extra });

/*
  ground   'air' (sunlit through an atmosphere), 'cloudtops' (giant planets) or 'dust' (airless)
  level    true when the map counts latitude from the local horizon (Earth, giants) instead of the centre
  p        geometric albedo, for its brightness as a point of light
  expose   how a camera would be set for this world
  icon     smallest radius on screen, in pixels, when sizes are enlarged
*/
export const WORLDS = {
  sun: { name: 'Sun', kind: 'Star', colour: '#ffe2b0', icon: 13, expose: 1,
    about: 'An ordinary star, seen from close up. It holds 99.8% of all the mass in the solar system. Hydrogen fusing into helium in its core has kept it shining for 4.6 billion years.',
    facts: [['Surface', '5,500 °C'], ['Core', '15.7 million °C'], ['Spin', '25 days at the equator, about 36 near the poles'], ['Made of', '91% hydrogen, 9% helium, counted by atoms']] },

  mercury: { name: 'Mercury', kind: 'Planet', colour: '#c0b4a6', icon: 5, p: .142, ground: 'dust', expose: 2.7, layers: [c('map', 'mercury'), c('slopes', 'mercury', 'n')],
    about: 'The smallest planet and the closest to the Sun. It turns so slowly that one day, from sunrise to sunrise, lasts two of its years.',
    facts: [['Day', '176 Earth days, sunrise to sunrise'], ['Tilt', '0.03°'], ['Temperature', '−180 °C at night to 430 °C by day'], ['Air', 'Almost none'], ['Moons', 'None']], solarDay: 175.94 },

  venus: { name: 'Venus', kind: 'Planet', colour: '#ecd3a2', icon: 6.5, p: .689, ground: 'air', expose: .95, layers: [c('map', 'venus_clouds')],
    under: { label: 'Clouds', off: 'Under the clouds', note: 'Radar map from NASA’s Magellan. Bright means rough ground, and the colours are the usual ones for these maps, not what an eye would see.', ground: 'dust', expose: 1.25, layers: [c('map', 'venus'), c('slopes', 'venus', 'n')] },
    about: 'Almost Earth’s twin in size, but wrapped in clouds of sulphuric acid above a crushing carbon dioxide atmosphere. It is the hottest planet, and it spins backwards.',
    facts: [['Day', '117 Earth days, sunrise to sunrise'], ['Spin', 'Backwards, once in 243 days'], ['Temperature', '464 °C, day and night'], ['Air', '96.5% carbon dioxide, 3.5% nitrogen, at 92 times Earth’s pressure'], ['Moons', 'None']], solarDay: 116.75 },

  earth: { name: 'Earth', kind: 'Planet', colour: '#86b9ec', icon: 6.8, p: .434, ground: 'air', level: true, clear: .36, expose: 1.25,
    layers: [c('map', 'earth'), c('slopes', 'earth', 'n', { coarser: 1 }), c('clouds', 'earth_clouds', 'c', { weight: .8, colour: false, single: true }), c('lamps', 'earth_night', 'c', { weight: .5, night: true, colour: false, single: true })],
    about: 'Our home, and the only place known to have life. Oceans cover 71% of it.',
    facts: [['Day', '24 hours'], ['Spin', 'Once in 23 h 56 min against the stars'], ['Tilt', '23.4°, which gives us seasons'], ['Temperature', '15 °C on average'], ['Air', '78% nitrogen, 21% oxygen'], ['Moons', '1']], solarDay: 1 },
  moon: { name: 'Moon', kind: 'Earth’s moon', colour: '#cfcfd4', icon: 3.4, p: .12, ground: 'dust', expose: 2.9, layers: [c('map', 'moon'), c('slopes', 'moon', 'n')],
    about: 'It always shows us nearly the same face. Twelve people walked on it between 1969 and 1972.',
    facts: [['Day', '29.5 Earth days, sunrise to sunrise'], ['Temperature', '−178 °C at night to 117 °C by day, at the equator'], ['Air', 'None to speak of']], solarDay: 29.53 },

  mars: { name: 'Mars', kind: 'Planet', colour: '#e58a5e', icon: 5.8, p: .17, ground: 'air', clear: .55, expose: 2.1, layers: [c('map', 'mars'), c('slopes', 'mars', 'n')],
    about: 'A cold desert coloured by rust. It has the tallest volcano known, Olympus Mons, and a canyon system as long as the United States is wide.',
    facts: [['Day', '24 h 40 min'], ['Tilt', '25.2°'], ['Temperature', '−59 °C on average'], ['Air', '95% carbon dioxide, at 0.6% of Earth’s pressure'], ['Moons', '2']], solarDay: 1.0275 },
  phobos: { name: 'Phobos', kind: 'Moon of Mars', colour: '#b7a99a', icon: 2.6, p: .071, ground: 'dust', expose: 5.2, layers: [c('map', 'phobos')], lumpy: true,
    about: 'A small, lumpy moon that circles Mars three times a day. It is slowly spiralling in. In about 50 million years it will hit Mars or break up into a ring.', facts: [] },
  deimos: { name: 'Deimos', kind: 'Moon of Mars', colour: '#b9aea2', icon: 2.6, p: .068, ground: 'dust', expose: 5.6, layers: [c('map', 'deimos')],
    about: 'The smaller, outer moon of Mars. A thick layer of dust has softened its craters.', facts: [] },

  jupiter: { name: 'Jupiter', kind: 'Planet', colour: '#e0bd98', icon: 10, p: .538, ground: 'cloudtops', limb: .95, level: true, expose: .84, layers: [c('map', 'jupiter')],
    about: 'The giant of the family, more than twice as massive as all the other planets together. Its Great Red Spot is a storm wider than Earth.',
    facts: [['Day', '9 h 56 min'], ['Tilt', '3.1°'], ['Temperature', '−108 °C where the pressure equals Earth’s'], ['Made of', '90% hydrogen, 10% helium'], ['Known moons', '115']], solarDay: .41358 },
  io: { name: 'Io', kind: 'Moon of Jupiter', colour: '#ecd984', icon: 3.4, p: .63, ground: 'dust', expose: .98, layers: [c('map', 'io')],
    about: 'The most volcanically active world known. Jupiter’s pull keeps flexing it, and the heat drives hundreds of volcanoes.', facts: [['Temperature', '−155 °C on average, away from the volcanoes']] },
  europa: { name: 'Europa', kind: 'Moon of Jupiter', colour: '#ded6c8', icon: 3.4, p: .67, ground: 'dust', expose: .98, layers: [c('map', 'europa')],
    about: 'A cracked shell of ice that very likely hides a salty ocean, with more water than all of Earth’s.', facts: [['Temperature', '−170 °C on average']] },
  ganymede: { name: 'Ganymede', kind: 'Moon of Jupiter', colour: '#c4b8a8', icon: 3.6, p: .43, ground: 'dust', expose: 1.4, layers: [c('map', 'ganymede')],
    about: 'The largest moon of all, bigger than Mercury, and the only one known to make its own magnetic field.', facts: [['Temperature', '−160 °C on average']] },
  callisto: { name: 'Callisto', kind: 'Moon of Jupiter', colour: '#a89a8a', icon: 3.6, p: .17, ground: 'dust', expose: 2.5, layers: [c('map', 'callisto')],
    about: 'One of the most heavily cratered surfaces known. It has barely changed for four billion years.', facts: [['Temperature', '−155 °C on average']] },

  saturn: { name: 'Saturn', kind: 'Planet', colour: '#e9d6a4', icon: 9, p: .499, ground: 'cloudtops', limb: .93, level: true, expose: .98, layers: [c('map', 'saturn')], ringOuter: 2.33,
    about: 'Its rings of ice are some 280,000 km across, yet in most places only about ten metres thick. The planet itself is less dense than water.',
    facts: [['Day', 'About 10 h 34 min'], ['Tilt', '26.7°'], ['Temperature', '−139 °C where the pressure equals Earth’s'], ['Made of', '96% hydrogen, 3% helium'], ['Known moons', '293']], solarDay: .444 },
  mimas: { name: 'Mimas', kind: 'Moon of Saturn', colour: '#cfcfcd', icon: 3, p: .962, ground: 'dust', expose: .74, layers: [c('map', 'mimas')],
    about: 'A small icy moon with one giant crater, Herschel, a third of its own width.', facts: [] },
  enceladus: { name: 'Enceladus', kind: 'Moon of Saturn', colour: '#eef3f6', icon: 3, p: 1.375, ground: 'dust', expose: .62, layers: [c('map', 'enceladus')],
    about: 'The most reflective world in the solar system. Jets of water from an ocean under its ice spray out near the south pole and feed Saturn’s faint E ring.', facts: [] },
  tethys: { name: 'Tethys', kind: 'Moon of Saturn', colour: '#dcdcda', icon: 3, p: 1.229, ground: 'dust', expose: .66, layers: [c('map', 'tethys')],
    about: 'Mostly water ice. A canyon called Ithaca Chasma runs nearly three-quarters of the way around it.', facts: [] },
  dione: { name: 'Dione', kind: 'Moon of Saturn', colour: '#d6d5d2', icon: 3, p: .998, ground: 'dust', expose: .76, layers: [c('map', 'dione')],
    about: 'Its bright streaks puzzled astronomers until Cassini showed them to be cliffs of ice, some of them hundreds of metres high.', facts: [] },
  rhea: { name: 'Rhea', kind: 'Moon of Saturn', colour: '#d3d0ca', icon: 3.2, p: .949, ground: 'dust', expose: .78, layers: [c('map', 'rhea')],
    about: 'Saturn’s second-largest moon: a frozen, heavily cratered ball of roughly three-quarters ice and one-quarter rock.', facts: [] },
  titan: { name: 'Titan', kind: 'Moon of Saturn', colour: '#e8b568', icon: 3.8, p: .22, ground: 'air', expose: 2.1, layers: [c('map', 'titan_haze')],
    under: { label: 'Haze', off: 'Under the haze', note: 'Cassini’s infrared map. Infrared light passes through the haze, and the patchwork in the north is in the original map.', ground: 'dust', expose: 1.7, layers: [c('map', 'titan')] },
    about: 'The only moon with a thick atmosphere. It is also the only other place known to have rivers, lakes and seas, filled with liquid methane and ethane.', facts: [['Temperature', '−180 °C on average'], ['Air', 'Mostly nitrogen, denser than Earth’s']] },
  iapetus: { name: 'Iapetus', kind: 'Moon of Saturn', colour: '#b8a48c', icon: 3, p: .28, ground: 'dust', expose: 1.35, layers: [c('map', 'iapetus')],
    about: 'A two-faced moon: one side is dark as coal, the other bright as snow. A chain of mountains about 10 km high runs along its equator.', facts: [] },

  uranus: { name: 'Uranus', kind: 'Planet', colour: '#a9dfe4', icon: 7.6, p: .488, ground: 'cloudtops', limb: .90, level: true, expose: 1.2, layers: [c('map', 'uranus')], ringOuter: 2.01,
    about: 'A pale ice giant tipped on its side, perhaps by a giant collision long ago. Each pole gets 42 years of sunlight, then 42 years of darkness.',
    facts: [['Day', '17 h 15 min'], ['Tilt', '97.8°'], ['Temperature', '−197 °C where the pressure equals Earth’s'], ['Made of', '83% hydrogen, 15% helium, 2% methane'], ['Known moons', '29']], solarDay: .71833 },
  miranda: { name: 'Miranda', kind: 'Moon of Uranus', colour: '#c9c9c9', icon: 3, p: .32, ground: 'dust', expose: 1.7, layers: [c('map', 'miranda')], half: true,
    about: 'A jumble of mismatched landscapes. Its cliff Verona Rupes may be the tallest known, with a drop of up to 20 km.', facts: [] },
  ariel: { name: 'Ariel', kind: 'Moon of Uranus', colour: '#cdc9c4', icon: 3, p: .39, ground: 'dust', expose: 1.5, layers: [c('map', 'ariel')], half: true,
    about: 'The brightest of Uranus’s large moons, with the youngest surface, cut by long valleys.', facts: [] },
  umbriel: { name: 'Umbriel', kind: 'Moon of Uranus', colour: '#a3a19f', icon: 3, p: .21, ground: 'dust', expose: 2.4, layers: [c('map', 'umbriel')], half: true,
    about: 'The darkest of Uranus’s large moons, with one puzzling bright ring on the floor of a crater called Wunda.', facts: [] },
  titania: { name: 'Titania', kind: 'Moon of Uranus', colour: '#c4bbb2', icon: 3, p: .27, ground: 'dust', expose: 1.9, layers: [c('map', 'titania')], half: true,
    about: 'The largest moon of Uranus, crossed by huge canyons.', facts: [] },
  oberon: { name: 'Oberon', kind: 'Moon of Uranus', colour: '#b9aca3', icon: 3, p: .23, ground: 'dust', expose: 2.1, layers: [c('map', 'oberon')], half: true,
    about: 'The outermost of Uranus’s large moons, old and heavily cratered.', facts: [] },

  neptune: { name: 'Neptune', kind: 'Planet', colour: '#8fb0ee', icon: 7.6, p: .442, ground: 'cloudtops', limb: .90, level: true, expose: 1.3, layers: [c('map', 'neptune')], ringOuter: 2.55,
    about: 'The farthest planet: dark, cold and swept by the fastest winds of any planet around the Sun, over 2,000 km/h. It was found by mathematics before anyone knowingly saw it.',
    facts: [['Day', '16 h 7 min'], ['Tilt', '28.3°'], ['Temperature', '−201 °C where the pressure equals Earth’s'], ['Made of', '80% hydrogen, 19% helium, 1.5% methane'], ['Known moons', '16']], solarDay: .67125 },
  triton: { name: 'Triton', kind: 'Moon of Neptune', colour: '#e3cfc4', icon: 3.4, p: .72, ground: 'dust', expose: .95, layers: [c('map', 'triton')],
    about: 'The only large moon that circles its planet backwards, so it was probably captured. Voyager 2 saw geysers of nitrogen erupting from it.', facts: [] },

  pluto: { name: 'Pluto', kind: 'Dwarf planet', colour: '#d3bda4', icon: 4.6, p: .52, ground: 'dust', haze: true, expose: 1.05, layers: [c('map', 'pluto'), c('slopes', 'pluto', 'n')],
    about: 'It has mountains of water ice and a heart-shaped plain of frozen nitrogen. Its orbit is so stretched that it was closer to the Sun than Neptune from 1979 to 1999.',
    facts: [['Day', '6.4 Earth days'], ['Tilt', '119.5°, so it spins backwards'], ['Temperature', '−247 to −233 °C'], ['Air', 'A trace of nitrogen'], ['Moons', '5']], solarDay: 6.387 },
  charon: { name: 'Charon', kind: 'Moon of Pluto', colour: '#bfb6ae', icon: 3.4, p: .38, ground: 'dust', expose: 1.5, layers: [c('map', 'charon'), c('slopes', 'charon', 'n')],
    about: 'Half as wide as Pluto. The two are locked face to face, each always showing the other the same side.', facts: [] },
};

/** Slope maps are plain greys one below the other: towards east, towards north, and on Earth water. */
export const strips = entry => entry?.wet ? 3 : 2;

/** Which picture file a tile is in, and where: tiles share files, and so do the small maps of all worlds. */
export function source(path, index) {
  if (path.startsWith('far/')) return { file: path, corner: null, far: true }; if (path.startsWith('places/')) return { file: `../${path}`, corner: null };      // fetched from elsewhere, or a close-up of a famous place
  const more = /^(.+)\/([cn])(\d+)-/.exec(path), known = more && index[more[1]];
  if (known && +more[3] > (known[more[2]] ?? 0) && known.best) return { ...pieces(path, index), file: `../finest/${pieces(path, index).file}` }; return pieces(path, index);
}
function pieces(path, index) {
  const EDGE = 1040, STEP = 1024;
  const small = /^(.+)\/s\.webp$/.exec(path); if (small) { const k = index[small[1]].small; return { file: 'small.webp', corner: [k % 4 * 512, (k >> 2) * 256, 512, 256] }; }
  const whole = /^(.+)\/c0(\.\w+)$/.exec(path); if (whole && index[whole[1]]?.one) return { file: `${whole[1]}/c1${whole[2]}`, corner: [8, 8, 4 * STEP, 2 * STEP], size: [2 * STEP, STEP] };      // no file of its own: shrink the next one
  const m = /^(.+)(\/[cn])([1-9])-(\d+)-(\d+)(\.\w+)$/.exec(path); if (!m) return { file: path, corner: null }; const [, world, kind, level, c, r, end] = m, start = world + kind;
  if (kind === '/n') return { file: `${start}${level}-${c >> 2}-${r}${end}`, corner: [(c & 3) * EDGE, 0, EDGE, EDGE * strips(index[world])] };
  if (level < 3) return { file: level < 2 ? `${start}1${end}` : `${start}2-${c >> 2}-${r >> 1}${end}`, corner: [(c & 3) * STEP, (r & 1) * STEP, EDGE, EDGE] };
  return { file: `${start}${level}-${c >> 1}-${r >> 1}${end}`, corner: [(c & 1) * EDGE, (r & 1) * EDGE, EDGE, EDGE] };
}

let names = null;
/** Every world's place names, from one file: { world: [[name, latitude, longitude, size in km, kind, story], ...] }. */
export const placeNames = () => names ??= fetch('data/names.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { names = null; throw e; });

const VOYAGER = 'Voyager 2, in 1986, is the only spacecraft to have been here, and this side was in the dark. It is drawn plain.';

/** Features that have no fixed address in the official name lists: cloud bands, storms, rings, and ground nobody has seen. */
export const FEATURES = {
  jupiter: {
    bands: [['North Polar Region', 62], ['North Temperate Belt', 28], ['North Tropical Zone', 21], ['North Equatorial Belt', 13], ['Equatorial Zone', 1], ['South Equatorial Belt', -13], ['South Temperate Belt', -32], ['South Polar Region', -62]],
    storms: [['Great Red Spot', 'redspot', 14000, 'A storm wider than Earth, spinning right round in a few days. It has been watched since at least 1831.']] },
  saturn: {
    bands: [['Equatorial Zone', 2], ['North Equatorial Belt', 22], ['South Equatorial Belt', -22]],
    storms: [['North polar hexagon', [89.9, 0], 29000, 'A jet stream that flows in a six-sided loop around the north pole. Each side is longer than Earth is wide.']],
    rings: [['C ring', 83000], ['B ring', 105000], ['Cassini Division', 119850], ['A ring', 129000], ['Encke Gap', 133589], ['F ring', 140180]] },
  uranus: { rings: [['Epsilon ring', 51149], ['Alpha ring', 44718], ['Beta ring', 45661]] },
  neptune: { rings: [['Adams ring', 62933], ['Le Verrier ring', 53200], ['Galle ring', 41900]] },
  miranda: { unseen: [80, 0, VOYAGER] }, ariel: { unseen: [80, 0, VOYAGER] }, umbriel: { unseen: [80, 0, VOYAGER] }, titania: { unseen: [80, 0, VOYAGER] }, oberon: { unseen: [80, 0, VOYAGER] },
  triton: { unseen: [74, 170, 'Voyager 2, in 1989, is the only spacecraft to have been here, and this part was in the dark. It is drawn plain.'] },
  pluto: { unseen: [-72, 0, 'New Horizons flew past in 2015, when this part was in a winter night that lasts for decades. It is drawn plain.'] },
  charon: { unseen: [-72, 0, 'New Horizons flew past in 2015, when this part was in a winter night that lasts for decades. It is drawn plain.'] },
};
