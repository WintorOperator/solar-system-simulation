# Changelog

Everything that has reached the website, the newest first. Put together on 31 December 2026 from the history of this repository, and kept up with every change since. What comes next is in `docs/PLAN.md`, "What comes next".

**How the numbers work.** The first number changes with a new foundation: 1 is today's engine, 2 will be the new one. The second changes when a feature goes live. The third is for repairs and small changes. All times are UTC.

**How each entry is laid out.** *New* is what a visitor notices at once. *Smaller* is worth knowing. *Put right* are repairs. *Known weak spot* is what is live and not good enough yet, with the step of the plan that deals with it.

| Version | Day | What it brought |
|---|---|---|
| 1.14.1 | 31 December 2026 | Two fingers up on a touchpad come closer |
| 1.14 | 31 December 2026 | A new sky, and Gran Turismo 7's way of fitting light into a screen |
| 1.13.2 | 30 December | Two repairs found by the new tests |
| 1.13.1 | 29 December | Repairs to solar storms, Mercury and Io, and every source credited |
| 1.13 | 28 December | The new camera, a film look, the feel of Google Maps, settings |
| 1.12 | 27 December | See-through panels, sharing, a new list of events |
| 1.11 | 27 December | The box of moons, true scale from the start, lighter clouds |
| 1.10 | 27 December | Fast close-ups, and FPS on show |
| 1.9 | 27 December | Turning without walls |
| 1.8 | 26 December | Facts read aloud |
| 1.7 | 26 December | Tidier panels |
| 1.6 | 25 December | Sharper Mars, Moon, Mercury, Venus, big moons and Pluto |
| 1.5 | 25 December | Sharper Earth |
| 1.4 | 24 December | Famous places up close, northern lights as eyes see them |
| 1.3 | 24 December | The view from the ground, with a telescope |
| 1.2 | 24 December | Select first, then travel; panels taken apart |
| 1.1 | 24 December | Comets and asteroids |
| 1.0 | 24 December | The website goes online |
| 0.1 to 0.8 | 23 and 24 December | Built in private: worlds, names, weather, controls, swaps, graphics settings, spacecraft, use without internet |

## 1.14.1 · 31 December 2026 · Zooming on a touchpad

**Smaller**
- Two fingers sliding up a touchpad come closer, sliding down go away. It was the other way round. The timeline follows the same rule. The wheel of a mouse and a pinch stay as they were.

**Behind the scenes:** four documents moved into the folder `docs` and got names in capitals.

## 1.14 · 31 December 2026 · A new sky

**New**
- **Evening sky from the ground.** Haze as NASA's AERONET network measured it on a clear day, instead of one formula. Evenings are golden instead of greenish.
- **A warm band of sunset on clouds,** seen from space, along the line between day and night.
- **Tone mapping of Gran Turismo 7** for the look Natural and for the view from the ground. Bright light keeps its colour.

**Put right**
- A streak of glare on the land below a low Sun, old haze on the light of the Sun, the stars and the land, and a sky that looked washed out towards the Sun.

**Known weak spot**
- The band of sunset is an effect laid on clouds, set by eye. The real band is strong from low orbit towards the Sun and faint from above; ours is the same from everywhere. Measured from above, against the weather satellite Himawari-9, clouds at sunset are 5 to 8 times too bright and nearly all of them orange, where the satellite shows about 2 spots in 100. The glow of the air above the sea is about half as strong as it should be. The sky is rebuilt in step 2 of the plan. Numbers: `docs/RESEARCH-NOTES.md`, chapter 22.

**Behind the scenes:** a test that compares the sky seen from the ground with rays of light followed one by one. Typically 9% off in brightness and 3% in colour, before 24 and 16%.

## 1.13.2 · 30 December 2026 · Two repairs

**Put right**
- The December solstice of 1582 was missing from the list of events, because that year changed its calendar.
- Dragging across a pole could swing the picture round by up to 26 degrees at once.

**Behind the scenes:** eleven test programs that use the page like a visitor; they found both faults. Formulas and settings from other studios (`docs/RESEARCH-NOTES.md`), the first file for a version in Unreal Engine (`docs/UNREAL-HANDOVER.md`), and the rule that documents change together with the feature. The repository was set up anew, with its whole history and the original dates.

## 1.13.1 · 29 December 2026 · Repairs, and every source credited

**Put right**
- Clouds of gas from the Sun took too long to reach the Earth: 78 hours for March 1989 instead of 54.
- Mercury's mountains stood twice as high as they are.
- Four of Io's ten volcanoes stood in the wrong place.

**Smaller**
- About names every source with its licence. Two lists that may not be used in anything sold were replaced: the dates of the Sun's cycles, and an index of magnetic storms.

**Taken out**
- The link for donations, added in 1.12, because three sources allow only non-commercial use without asking.

**Behind the scenes:** how every data file is built inside (`docs/DATA-GUIDE.md`), eight rules for sources, and a program that stops a change whose source is missing (`build/sources.py`).

## 1.13 · 28 December 2026 · The new camera

**New**
- **Arriving.** The whole world is in view, larger than before, lit from the side so that craters and mountains show.
- **Two looks.** Cinematic develops the picture like film, with a mood for each world. Natural leaves the measured colours alone.
- **The feel of Google Maps.** Zooming, turning, gliding and tilting were measured on its globe. One difference: a flick has no top speed.
- **Settings** in a panel of their own, with sliders for the strength of zooming and turning, sound, and use without internet. Graphics has its own panel too.

**Smaller**
- Flights start and settle more softly and ride on an arc round both worlds.
- Space beside a sunlit world is black, as a camera would see it.
- A small sign tells when the page is offline.

**Known weak spot**
- Flights from one world to another still feel abrupt: the new world grows from a tenth to nearly full size within one second, after up to two seconds of empty space. Step A of the plan.

## 1.12 · 27 December 2026 · See-through panels, sharing, a new list of events

**New**
- **See-through panels.** The picture shows through facts, events, layers and the rest.
- **Sharing** from the bottom bar: a link that reopens the exact date, place and angle, with a button to copy it.
- **A new list of events.** A drop-down for the kinds, two dates, and arrows that move both.

**Smaller**
- Tilting goes from straight down to straight up. As many pictures a second as the screen can show.
- Swapping and putting back are on the card of facts, and a swap leaves the camera where it is.
- A link for donations (taken out again in 1.13.1).

**Put right**
- Every fifth full or new Moon was missing from the list.

## 1.11 · 27 December 2026 · The box of moons

**New**
- **A box in the row of worlds** shows which moons belong to a planet.
- **True distances and sizes** from the start. Squeezing them stays available under Layers.

**Smaller**
- Clouds close up need a fifth of the work. Every satellite has its name. One switch for all orbit trails. Swings come to rest softly.

**Put right**
- Comets shone through the worlds in front of them. The same swipe could turn the view either way. Sharp ground turned coarse again while the camera moved. Opening a panel moved the picture.

## 1.10 · 27 December 2026 · Fast close-ups

**New**
- **Zooming in close no longer stutters.** On the way down to the Alps a typical picture took 82 thousandths of a second of the processor's time, now 5.
- **Show FPS,** the number of pictures a second, in the corner.

## 1.9 · 27 December 2026 · Turning without walls

**New**
- **Endless turning** in every direction, over the poles too, at one even speed.

**Smaller**
- Close to the ground the camera keeps its height during a drag. Arrow keys, compass, timeline and pinches start and stop softly.

## 1.8 · 26 December 2026 · Facts read aloud

**New**
- A button on the card of facts reads it with the device's own voice.

**Behind the scenes:** from here on, new features wait on a preview until the owner has said yes.

## 1.7 · 26 December 2026 · Tidier panels

**Smaller**
- About folds into four headings. Text sizes, headings and corners are the same everywhere, and notes that said things twice are gone.

## 1.6 · 25 December 2026 · Sharper Mars, Moon, Mercury, Venus, big moons and Pluto

**New**
- **Photos that arrive while zooming in:** Mars down to 5 metres a dot, the Moon to about 80, Mercury to 230, and a radar map of the ground under Venus' clouds with a dot every 75 metres.
- **Hills of Mars** measured every 325 metres.
- **Io, Europa, Ganymede, Callisto, Triton and Pluto** as sharp as their photos allow, 0.5 to 1 km a dot.

## 1.5 · 25 December 2026 · Sharper Earth

**New**
- **A map of the whole Earth with a dot every 600 metres,** twice as sharp as before.
- **Photos with a dot every 10 metres** and finer hills, fetched while zooming in.

## 1.4 · 24 December 2026 · Famous places up close

**New**
- **Twelve places with maps of their own:** the Grand Canyon, Everest, Fuji, Uluru, the Matterhorn and Giza; Tycho, Copernicus and the landing place of Apollo 11; Valles Marineris, Olympus Mons and Gale.
- **Northern and southern lights as eyes see them:** faint and nearly grey on quiet nights, coloured curtains in great storms.

**Smaller**
- Northern lights, the gas of the Sun and the disc round Gargantua move at their real speed on the page's clock.

**Put right**
- Links to a spot on the ground opened from about 900 km up.

## 1.3 · 24 December 2026 · The view from the ground

**New**
- **See from Earth.** Stand in the main city of your time zone, or any other, under the sky of that moment. Things rise and set.
- **Telescope** with a round eyepiece, and a button that jumps to when something can be seen. Eclipses are watched from where they show.

**Put right**
- Cities that share a name are all on the map again, such as Los Angeles, Sydney and Vancouver.

## 1.2 · 24 December 2026 · Select first, then travel

**New**
- **One tap selects** a world and shows its facts. Two taps, or Fly there, go to it.
- **One panel became three:** a loudspeaker that mutes everything, Graphics & sound, and Layers at the side.

**Put right**
- The screen went black for a split second now and then. A sideways drag could throw the view up or down.

**Taken out**
- Live weather, live earthquakes and other live data. They were online from 03:53 to 05:14 that morning and came out again, because the owner had not approved them. Step 11 of the plan.

## 1.1 · 24 December 2026 · Comets and asteroids

**New**
- **21 visitors on NASA's paths:** ten comets with tails of dust and gas, three objects from other stars, six asteroids that pass close to the Earth, and Ceres and Vesta.

**Known weak spot**
- Close up the tails are flat ribbons. Step 5 of the plan.

## 1.0 · 24 December 2026 · The website goes online

Everything from 0.1 to 0.8, at https://wintoroperator.github.io/solar-system-simulation/, served from this repository.

## 0.1 to 0.8 · 23 and 24 December 2026 · Built in private

The first request was made late on 22 December 2026, 23:41.

| Version | When | What it brought |
|---|---|---|
| 0.1 | 23 December, 02:56 | The Sun, eight planets, Pluto and 21 moons in their real places, with photo maps, rings, eclipse shadows, 25,791 stars, a timeline from 1550 to 2650, cards of facts, music and sound effects. The owner chose the design from five |
| 0.2 | 23 December, 03:40 | Place names that appear in tiers: continents, then countries, then cities |
| 0.3 | 23 December, 05:58 | Satellite clouds for one year and 36 famous stretches, 13,350 tropical storms, earthquakes, tsunamis, eruptions, meteors, the Sun's spots, flares and storms, northern lights, 54 famous satellites, and weather on other worlds |
| 0.4 | 23 December, 08:32 | Controls after Google Earth: the ground follows the finger, zooming goes to the pointer, compass, plus and minus |
| 0.5 | 23 December, 09:49 | Swaps: any world replaced by another, a star, a far-off planet or a black hole, Gargantua among them |
| 0.6 | 23 December, 14:20 | Graphics settings: Automatic, Low, Medium, High and Best, with raised ground, cast shadows, clouds with depth and a boiling Sun |
| 0.7 | 24 December, 01:53 | 40 spacecraft on their real paths, 193 moments of spaceflight, the space stations and Hubble up close, the edge of the Sun's bubble and the Oort cloud |
| 0.8 | 24 December, 02:22 | The page opens without internet |
