# Solar System Simulation

An accurate 3D solar system in your browser. Choose any moment from 1550 to 2650 and see where everything is: the planets and their moons, spacecraft on their journeys, eclipses, storms and rockets lifting off.

**[Open the simulation](https://wintoroperator.github.io/solar-system-simulation/)**

[![The whole solar system on 24 December 2026, with the timeline below](pictures/system.jpg)](https://wintoroperator.github.io/solar-system-simulation/)

It runs on phones and computers, with nothing to install.

| | | |
|---|---|---|
| ![Saturn, its rings and their shadows](pictures/saturn.jpg) | ![The International Space Station above the Earth](pictures/station.jpg) | ![The black hole Gargantua in the Sun's place](pictures/gargantua.jpg) |
| Saturn and the shadow of its rings | The International Space Station | Gargantua in the Sun's place |

## What you can do

- **Travel in time.** It opens at this very moment. Play, pause, speed up, run backwards, or jump to an eclipse, a landing or a hurricane.
- **Fly to 31 worlds** and down to their mountains and craters, with 11,000 place names to find on the way.
- **Follow 40 spacecraft,** from Mariner 2 to Artemis II, and ride along with the International Space Station and Hubble.
- **Zoom in anywhere on Earth, the Moon, Mars, Mercury and Venus,** down to streets, dunes, small craters and lava flows, on sharp maps that arrive as you go.
- **Come down to famous places.** The Grand Canyon, Everest, the pyramids, Tycho, the Apollo 11 landing site and Olympus Mons, from measured heights and sharp photos.
- **Look up from the ground.** Stand in any city under the real stars, watch things rise and set, and see an eclipse darken the sky. Then pick up the telescope.
- **Meet comets and asteroids.** Halley's comet on every visit since 1607, visitors from other stars, and Apophis skimming past Earth in 2029.
- **Watch the weather.** Real clouds from satellite pictures, every recorded tropical storm since 1842, quakes, eruptions, solar storms and the northern lights they caused.
- **Compare sizes.** Put a black hole, a giant star or another planet in any world's place.
- **Have the facts read aloud,** in your device's own voice.
- **Share a view.** A link brings others to the same moment and the same spot.
- **Use it without internet.** It opens offline after your first visit. A switch under Settings keeps everything on your device.

## How accurate it is

- The planets follow DE440, the orbit data NASA's Jet Propulsion Laboratory uses to fly spacecraft. On 24 test dates from 1550 to 2650 the Sun, the planets and our Moon were within 2 km of NASA's own figures, and Pluto was within 5 km.
- Of the 5,261 eclipses NASA lists for these years, 5,259 are here, timed to within 19 seconds.
- Mountains and craters have their measured heights and are never exaggerated.
- Not everything can be known or shown as it is. The page says what is estimated, rebuilt or drawn, under **About**.

## Run it yourself

Download the files, start a small web server in the folder, for example with `python -m http.server 8000`, and open `http://localhost:8000`. There is nothing to build.

| Folder | What is in it |
|---|---|
| `js/`, `index.html`, `style.css` | The page |
| `data/`, `maps/`, `finest/`, `audio/` | Records, maps, the largest maps, and music |
| `build/` | The scripts that made the data and the maps from their sources |
| `tests/` | Programs that use the page like a visitor, and compare the orbits with NASA's numbers |
| `docs/PLAN.md` | How it all works, where every number comes from, what comes next, and how to build it again |
| `CHANGELOG.md` | What was added, changed and repaired, version by version |
| `docs/DATA-GUIDE.md` | How the data and map files are built inside, for anyone who wants to read them with another program |
| `docs/RESEARCH-NOTES.md` | What other studios have published about skies, clouds, light, materials and ground: formulas, settings and timings, each with its source |
| `docs/UNREAL-HANDOVER.md` | The first thing to read if this is ever rebuilt in Unreal Engine |
| `CLAUDE.md` | Working rules for Claude, which helps to build it |

## Sources and thanks

This rests on the work of many people who share their data freely: NASA and its Jet Propulsion Laboratory, the US Geological Survey, NOAA, ESA, JAXA, the International Astronomical Union, the Smithsonian's Global Volcanism Program, GFZ Potsdam, the Royal Greenwich Observatory, CelesTrak, Natural Earth, Solar System Scope, Wikipedia and more. The full list is on the page, under **About**.

Black holes are drawn with the equations published by the makers of *Interstellar*: Oliver James, Eugénie von Tunzelmann, Paul Franklin and Kip Thorne, [*Gravitational lensing by spinning black holes in astrophysics, and in the movie Interstellar*](https://arxiv.org/abs/1502.03808).

Music: "Lightless Dawn", "Dreams Become Real" and "Frozen Star" by Kevin MacLeod ([incompetech.com](https://incompetech.com)), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), made smaller and evened out in volume. Drawn with [three.js](https://threejs.org).

## Terms

Data, pictures and music stay under the terms of their sources. The star list in `data/stars.json` comes from the HYG list by David Nash and is shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), the finest height maps of Mars under CC BY-SA 3.0 IGO. The texts are our own words; some of their facts come from Wikipedia. What each source allows is listed in [docs/DATA-GUIDE.md](docs/DATA-GUIDE.md#what-each-source-allows). The code has no open licence yet, so please ask before reusing it.

Built by [WintorOperator](https://github.com/WintorOperator). Contributor: [Claude](https://claude.com/claude-code).
