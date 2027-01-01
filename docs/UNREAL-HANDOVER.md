# Handover: this solar system in Unreal Engine

**Give this file to the new project first.** It says what to build first, how to tell that it is right, what Unreal does by itself, and where everything lies. It was written for Claude and for the owner, on 30 December 2026, for Unreal Engine 5.9 (released on 10 December 2026).

Nothing of this has been tried in Unreal yet. What is marked **(docs)** was read in Epic's documentation for 5.9 on that day; the links are at the end. What is marked *ours* is worked out or advised here. The chapter "Not checked" says what to try before relying on it.

## The first message

Copy these files into the new project's folder `Docs/`: `docs/UNREAL-HANDOVER.md`, `docs/PLAN.md`, `docs/DATA-GUIDE.md`, `docs/RESEARCH-NOTES.md`, `AGENTS.md`, and from `tests/` the files `README.md`, `nasa.json` and `orbits.mjs`. Copy `.claude/settings.json` to the same place in the new project: it keeps links to chats out of the commits. Start the chat in the new project's own folder (in the cloud: with only its repository chosen), or that file is not read. Then paste:

> Read Docs/UNREAL-HANDOVER.md completely, then the chapters "Rules", "Rules for sources", "How the owner works", "The documents move along" and "What went wrong before" in Docs/AGENTS.md. They hold here too. Don't build anything yet. Tell me in everyday words what you understood, what step 1 is and how we will both see that it is right, and ask me the first of the open decisions.

## What it is to become

An accurate, educational and beautiful solar system, as on [the website](https://wintoroperator.github.io/solar-system-simulation/), with better pictures, sharper ground, and later a ship to fly, land and walk. Accuracy comes before everything else: positions, dates, sizes and names come from published records, and whatever is drawn, estimated or planned is called so.

**Decided already by the owner, and still true there:**

- As many sharp photos as possible in the program's own files. No rented servers at first (`docs/PLAN.md`, "Photos").
- The haze as it was measured, Gran Turismo 7's tone mapping, spacecraft with better models and materials early on.
- Air stays true to scale. Distances and sizes are real unless someone switches them.
- The photo alone decides the colour of the ground, from orbit down to your feet.
- Gargantua keeps its name and its look from the film. What that needs from the studios is in `docs/DATA-GUIDE.md`.
- Sources: free ones first, with proof and credit. The eight rules are in `AGENTS.md`.
- One wording for children and experts, British spelling.
- **Nothing is built without a clear yes.** An unanswered offer is not one, and agreeing to a plan is not one either.

## Decisions before the first line

Ask one at a time, with the recommendation and its reason.

| # | Question | Recommendation | Why |
|---|---|---|---|
| 1 | Unreal 5.9 now, or wait for version 6? | 5.9 now, with everything that calculates in plain C++ | Epic has announced that 6 comes **without Blueprints and without today's Actors** (source under "What Epic asks for"). First public version planned for the end of 2027, the full one 12 to 18 months later. Orbits, data, formulas and measured numbers survive that if they don't depend on the engine |
| 2 | What to write in? | C++. Material graphs only for what is looked at and tuned | The same reason. And text can be compared, tested and mended by Claude, graphs hardly |
| 3 | The ground of whole worlds: own squares, or the plugin Cesium for Unreal? | Own squares, after a small trial of both | We know how they work (`js/globe.js`), they serve all 31 worlds, and need no account. Cesium is free code (Apache 2.0), has Moon and Mars, and can read tiles from the disk; its own online maps are free for evaluation only, then from 149 dollars a month |
| 4 | How many pictures a second are the goal? | To be measured in step 4, then decided | The website reaches 240 (4.2 ms a picture) on a fast computer. Full ray tracing will not |
| 5 | How does the owner see each step? | A short film and a test version to start by double click | A website preview is not possible there |
| 6 | Where are the files kept, and who may see them? | A private place that can hold very large files | GitHub refuses files over 100 MB without its extra for large files. Epic now offers a system of its own, Lore (docs). Bought or borrowed models may not lie open |

## What can be done where

Claude can work inside the editor only on the computer where the editor runs: the link listens on that computer's own address and nowhere else (docs). A session in the cloud cannot reach it.

| Work | Cloud session | On the owner's computer |
|---|---|---|
| Orbits, clock, events, formulas, and their tests | Yes, if they are plain C++ without anything from Unreal | |
| Turning maps and heights into Unreal's formats | Preparing them, yes | Importing |
| Materials, light, camera, panels, speed | | Yes |

**Setting up on the computer** (docs):

1. Epic Games Launcher → Unreal Engine 5.9. Visual Studio 2022 (17.14 or newer) or 2026 with C++. Epic recommends 32 GB of memory. Ray traced light wants an Nvidia RTX 2000 or newer, or comparable.
2. New project: Games, Blank, **C++**, Desktop, Maximum quality.
3. Edit → Plugins: "Unreal MCP" is on already. Tick "All Toolsets" and restart.
4. Open the panel **Unreal Assistant** and choose Claude Code. That is the easiest way: it needs no settings file. The other way, from a terminal, is described on Epic's page.
5. Test: select something and ask "What do I have selected?"

Epic calls all of this experimental. The link has no password: it must never be opened to the network.

## How to build it, so that it lasts

```
Source/SkyCore/       plain C++, no Unreal type anywhere: clock, orbits, spins, flights, events, formulas. Builds and tests by itself
Source/SolarSystem/   Unreal: placing, worlds, light, camera, timeline, panels
Data/                 data/ from here, unchanged
Tools/                scripts that turn maps into Unreal's assets, and check the sources
Content/              what the scripts and the editor make
Docs/                 the files from here, and a plan (with "Right now" at the top) and working rules of its own
```

- **One place converts.** `SkyCore` counts in kilometres and days, z to ecliptic north, right-handed, 64 bit. Unreal counts in centimetres, z up, left-handed (docs). One function does it: X = x, Y = −y, Z = z, times 100,000 (`docs/DATA-GUIDE.md`, "In Unreal Engine").
- **The camera's world is the middle.** Unreal's world ends at 88 million km (docs); the Earth alone is 150 million km from the Sun. So subtract first, in 64 bit, and hand over only the difference to the world or ship the camera is with (*ours*, after OpenSpace: `docs/RESEARCH-NOTES.md`, chapter 17).
- **What is too far is drawn nearer and smaller** (*ours*). Direction and size in the picture stay exact, and so does the order from near to far:

```
B = 5 million km        d: true distance
d <= B      as it is
d >  B      put it at  L = B * (1 + ln(d / B)),  and make it L / d as large
check:      Sun from Earth -> 22.0 million km;  Voyager 1 -> 47.7;  one light year -> 77.3
```

- **Every world lights itself.** Unreal's Sun is one light with one direction for everything. That is right for the camera's own planet and its moons, and wrong for every other planet in the picture. Those get their light in their own material, from their own direction to the Sun.
- **Only one world can have Unreal's air** at a time (docs: several atmospheres at once are "not currently supported"). It belongs to the world the camera is at. All others in the picture need ours: `js/air.js` and its tables, as a material.

## Build order

Each step ends with something to look at or a list of numbers, a short report, and a question. The next one starts after a yes. No times are given: nobody has tried it yet.

**1. The numbers.** Clock, 31 worlds, spins, spacecraft, comets, in `SkyCore`. Nothing is drawn.
- Read: `docs/DATA-GUIDE.md` from "Rules that hold in all files" to "Satellites round Earth"; `js/time.js`, `js/ephemeris.js`, `js/flights.js`.
- Right when: every number under "Test values" in `docs/DATA-GUIDE.md` comes out the same, and the errors are no larger than in `docs/PLAN.md`, "How accurate it is" (planets within 2 km between 1550 and 2650). NASA's own numbers for that are in `tests/nasa.json`: places and turning of 31 worlds on 24 dates, and 88 eclipses. `tests/orbits.mjs` shows how they are compared, and with which limits; its 70 checks can be rewritten in C++ line by line.
- Trap: `t` and `u` are about a minute apart. In that minute the Earth moves 2,000 km.

**2. Space.** Points and circles for all worlds in Unreal, in their true places and sizes.
- Right when: at five dates and views the points lie where the website shows them (every view there has a link that reopens it), and a cube of one metre on Neptune's moon Triton stands perfectly still with the camera two metres away. That is the hardest place there is, 4.5 billion km from the Sun.

**3. The Moon.** The first real world, because it has no air, no clouds and no water: whatever looks wrong is ground or light.
- Squares of map and height that sharpen on the way down. Lunar-Lambert for its light (`docs/PLAN.md`, "Drawing the worlds").
- Read: `docs/DATA-GUIDE.md`, "Maps"; `js/globe.js`, `js/land.js`. This is also the trial for decision 3.
- Right when: nothing jumps between 400,000 km and the ground, the full Moon is as bright as measured (geometric albedo .12), and Tycho and the Apollo 11 site look as they do on the website.
- Trap: what is on show stays until something better is complete.

**4. Light and picture.** Sun in lux, one rule for exposure, GT7's tone mapping, exact eclipse shadows. Numbers below.
- Right when: a white sheet facing the Sun looks the same on Mercury, Earth and Neptune, and the check values in `docs/RESEARCH-NOTES.md`, chapter 7, come out to three digits.
- Measure the time for a picture now, before anything is added.

**5. The camera.** The owner notices its feel before any picture. Every number is measured and written down: `docs/PLAN.md`, "Getting around" and "The camera"; `js/feel.js`, `js/view.js`.
- Right when: one wheel click takes away 16% of the distance, turning has no end and no wall, over the poles too, and flights start and settle softly.

**6. The Earth.** Air, sea, today's cloud film, night side.
- Right when: the table of sunlight in `docs/RESEARCH-NOTES.md`, chapter 1, comes out; the sunset from the ground is not green; the line between day and night matches the references in `docs/RESEARCH-NOTES.md`, chapter 22, from every distance: hardly any colour from far away and from straight above, a strong orange band from the height of the Space Station towards the Sun. **Do not carry over** the website's band of sunset on clouds (`SIDES`) nor its thinned air (`clear`): both were set by eye and are wrong.

**7. Time and what happens.** Timeline, events, cards, links to a moment. Panels after "How it looks" in `docs/PLAN.md`; its rules came from many rounds with the owner.

**8. Everything else in the sky.** The other worlds, rings, the Sun, stars, northern lights, black holes, swaps.

**9. Spacecraft and comets.** Models with real materials: NASA's measured values are in `docs/RESEARCH-NOTES.md`, chapter 10. Flight paths exist already.

**10. Clouds to fly through, weather, ground up close, landing, walking, a ship.** Each needs a plan made with the owner first.

## Numbers to set

**The Sun** (*ours*, from the solar spectrum measured by NASA's TSIS-1: 134,700 lux outside the air at the Earth's distance; divided by distance in astronomical units, squared). Source Angle is the Sun's width in that sky. EV100 is the exposure at which a white sheet facing the Sun counts as 290 nits for GT7's tone mapping, which is the website's look "Natural". For the view from the ground add 0.33.

| | Lux | Source Angle | EV100 |
|---|---|---|---|
| Mercury | 899,000 (618,000 to 1,424,000) | 1.38° | 16.6 |
| Venus | 257,000 | 0.74° | 14.8 |
| Earth, Moon | 134,700 | 0.53° | 13.9 |
| Mars | 58,000 | 0.35° | 12.6 |
| Jupiter | 4,980 | 0.10° | 9.1 |
| Saturn | 1,480 | 0.056° | 7.3 |
| Uranus | 366 | 0.028° | 5.3 |
| Neptune | 149 | 0.018° | 4.0 |
| Pluto | 86 | 0.0135° | 3.3 |

```
EV100 = log2(lux / pi / 2.9)          lux and angle change with the true distance, every day
```

Turn on "Extend default luminance range in Auto Exposure settings" in the project's rendering settings before the first light is placed. Changing it later breaks every exposure made until then (docs).

**Air** (Sky Atmosphere). Each kind has a scale and a colour in Unreal; the product is what counts. Values per kilometre, *ours*, from `js/air.js`, the Earth's haze included:

| | Earth | Mars | Venus, above its clouds | Titan | Pluto |
|---|---|---|---|---|---|
| Ground radius, km | 6,371 | 3,389.5 | 6,120 | 2,575 | 1,188.3 |
| Atmosphere height, km | 100 | 80 | 45 | 620 | 220 |
| Rayleigh scale | .0331 | .00013 | .0011 | .00019 | .000005 |
| its colour | .2145 .4157 1 | .154 .385 1 | .182 .455 1 | .316 .579 1 | .32 .52 1 |
| Rayleigh distribution, km | 8 | 11 | 5 | 95 | 60 |
| Mie scattering scale | .03252 | .0165 | .045 | .0060 | .00022 |
| its colour | .639 .769 1 | 1 .970 .806 | 1 .956 .822 | 1 .8 .433 | .591 .773 1 |
| Mie absorption scale | .00201 | .0040 | .006 | .0052 | 0 |
| its colour | .746 .841 1 | .125 .275 1 | .067 .2 1 | .038 .308 1 | |
| Mie distribution, km | 1.5 | 11 | 4.4 | 52 | 48 |
| **Mie anisotropy** | **.6** (see below) | .70 | .72 | .55 | .84 |
| Absorption (ozone) scale, colour | .002614; 1 .64 0; tip 25 km, width 15 | 0 | 0 | 0 | 0 |
| Ground albedo | .1 .1 .12 | .24 .14 .07 | .75 .68 .58 | .28 .21 .11 | .5 .45 .35 |

- **The Earth's haze.** Unreal has one number for the direction of haze, the same for all colours. Measured haze needs three lobes (`docs/RESEARCH-NOTES.md`, chapter 2). With the values above, .6 is within 30% of the measurement from 10° to 135° from the Sun; Unreal's usual .8 is up to three times off there (*ours*). It is too weak close to the Sun, half at 5°. That is good enough to begin with. The exact way is a change in the engine's own shader; Epic shares the engine's source on GitHub.
- **On the Sun's light:** Atmosphere Sun Light, and **Per Pixel Atmosphere Transmittance**, or the ground is lit as if one always stood on top of the planet (docs).
- **Away from the ground:** `r.SkyAtmosphere.FastSkyLUT 0` and `r.SkyAtmosphere.AerialPerspectiveLUT.FastApplyOnOpaque 0` for a clean passage into space (docs).

**Eyes that adapt.** Unreal's own exposure does the quick part (3 to 5 steps in a few seconds). The slow part is ours: move its lower and upper limit over minutes, 12 steps in all, as in `docs/RESEARCH-NOTES.md`, chapter 8. In fast time it has to settle at once.

**Tone mapping.** Unreal's own is ACES. A post-process material can stand in its place (blendable location "Replacing the Tonemapper", which Epic calls unfinished). GT7's code is free to use (MIT) and stands ready as a shader in `js/shaders.js`.

## What Unreal does by itself, and where it ends

All of this from the docs of 5.9.

| For | Unreal's part | Its limits | What we add |
|---|---|---|---|
| Size of space | 64 bit positions (Large World Coordinates, still called beta) | 88 million km. Materials work in 32 bit pieces: use "camera relative" positions in them | The camera's world as the middle, far things drawn nearer |
| Air | Sky Atmosphere, from the ground to space | One atmosphere at a time, one lobe for haze, the second light (Moon) without multiple scattering | Our values; our own air for all other worlds |
| Clouds | Volumetric Cloud, a layer round the whole planet, measured in km. `r.VolumetricRenderTarget.Mode 0` for flights from ground to space | One material makes all of it | Where clouds are, from our films. **Its sign is reversed: g below 0 is forwards** |
| Comet, ash, jets | Heterogeneous Volumes with sparse volume textures | Experimental | Shapes made after `docs/RESEARCH-NOTES.md`, chapter 5 |
| Ground up close | Nanite: very large numbers of triangles, with real relief from a material (Nanite Tessellation) | 16 million copies in a scene. Models are prepared for it on import | Squares of our own from orbit down to about 100 m (*ours*) |
| Landing sites | Mesh Terrain, any shape, overhangs and caves too; the older Landscape, a height for each spot | Mesh Terrain is experimental. A Landscape is flat, but 10 km from the middle of a site the real ground is 7.8 m lower on Earth and 29 m on the Moon (*ours*) | Shapes from measured heights, bent like the world |
| Stones and plants | PCG, spreading things by rules | | The rules: measured maps of rocks, dust and plants |
| Shadows | Virtual Shadow Maps, 16,384 dots, in slices that reach 40 km from the camera; the last one can be set farther | Not made for a mountain's shadow from orbit, nor for an eclipse 384,000 km away (*ours*) | Rays through our heights, and our exact formula for eclipses and rings |
| Bounced light | Lumen | 200 m round the camera, up to 800 m. 10 km with ray tracing cores and prepared far scenery | From orbit: light from ground and sky by formula, as now |
| Sea | Water, for rivers, lakes and seas together with a Landscape | So hardly for a globe (*ours*) | Waves in our own material |
| HDR screens | Output for 1,000 and 2,000 nits | Not in a window or a borderless one | GT7's curve for the true brightness of the screen |
| A sky with stars | Celestial Vault: stars, planets, Moon in real units | Beta, and only as seen from the Earth. Its star list is HYG, which is "share alike" | Nothing from it. Good for comparing: it puts the Sun at 120,000 lux and nights at EV −7 |
| Photos of real places | Gaussian Splats | Experimental | |
| The browser | A web version | Experimental, without Nanite, virtual shadows and ray tracing | This website stays what it is |

## Where everything is

| Subject | Numbers and files | How they are read | How it works today | Formulas from others |
|---|---|---|---|---|
| Clock, dates before 1582 | `data/clock.json` | `docs/DATA-GUIDE.md`, "The clock" | `js/time.js` | |
| Sun, planets, moons | `data/planets-*`, `moons` | "Sun, planets and our Moon", "The other moons" | `js/ephemeris.js` | |
| Size, spin, axes | `data/rotation.json` | "Size, mass and spin" | `js/ephemeris.js` | |
| 40 spacecraft, 21 comets and asteroids | `data/flights`, `visitors` | "Spacecraft, comets and asteroids" | `js/flights.js`, `missions.js` | |
| Satellites | `data/satellites`, `swarms` | "Satellites round Earth" | `js/satellites.js` | |
| Stars, Milky Way | `data/stars.json`, `maps/sky.webp` | "Stars and the Milky Way" | `js/stage.js` | Notes, 17 |
| Eclipses, launches, quakes, storms | `data/events/` | "Events" | `js/events.js` | |
| Weather, hurricanes | `data/storms`, `clouds`, `maps/` | "Weather on Earth" | `js/weather.js`, `storms.js` | Notes, 5 and 16 |
| Sun, solar storms, northern lights | `data/spots`, `sunstorms`, `kp` | "The Sun and the northern lights" | `js/sunlife.js`, `aurora.js` | |
| Maps and heights | `maps/`, `finest/`, `places/`; originals: `build/` | "Maps", "Famous places", "Sharp squares" | `js/worlds.js`, `globe.js`, `land.js` | Notes, 12 |
| Air, sunsets | | | `js/air.js`, `ground.js`; true values: `tests/sky.json` | Notes, 1 to 4 |
| Tone mapping, exposure | | | `js/shaders.js` (`GT7`), `render.js` (`grade`) | Notes, 6 to 9 |
| Black holes | | | `js/hole.js` | Notes, 18 |
| Materials for spacecraft | | | `js/models.js` | Notes, 10 |
| Camera and its feel | | | `js/view.js`, `feel.js` | `docs/PLAN.md`, "The camera" |
| Panels, words, design | | | `index.html`, `style.css` | `docs/PLAN.md`, "How it looks" |
| What each source allows | | "Which file comes from where" and three more | `build/sources.py` | |

For the final version go back to the original maps. The files here are squeezed for the internet; the scripts in `build/` name every original and turn it the right way round. Room for sharp photos: `docs/PLAN.md`, "Photos".

**Stays behind:** the rationing of work per picture, WebGL's detours, opening without internet, previews, and the list of files. They solve a browser's problems.

## Rules for the new project

Copy "Rules", "Rules for sources", "How the owner works", "The documents move along" (with the names of the new project's own files) and "What went wrong before" from `AGENTS.md` word for word into its own. Replace "Technical map", "Limits", "Try it" and "After every change" with this, and let it grow:

- Everything that calculates lives in `SkyCore`, has a test, and knows nothing of Unreal. Run all tests after every change.
- Kilometres and days inside, centimetres only behind the one function that converts.
- Never a Blueprint for logic. In the editor, look before changing, save after every step that works, and say which files changed.
- After every step: the same five views as pictures, next to those of the step before, and the time for a picture (processor and graphics card). Say what became slower.
- Epic's shop Fab, borrowed models and AI-made ones are sources too: licence sentence, link and day before the download, as everywhere.
- Check Epic's page for a function before using it. Names and settings change with every version, and what an AI remembers is often older.

## Traps

1. **Left-handed.** One forgotten sign mirrors a world. Compare a known coast after every change to the axes.
2. **Forward is a different sign** in clouds (g below 0) and in air (g above 0).
3. **Exposure compensation:** Epic's page gives a formula and a sentence that contradict each other about its sign. Try it once and write it down.
4. **Moonlight** and other second lights get no multiple scattering in the air, so moonlit skies come out too dark.
5. **Sky Atmosphere and lighting take the top of the planet for granted.** Turn the world so that the camera is above its +Z when it comes near the ground.
6. **Pictures:** WebP is not on Unreal's list. Colours are sRGB; heights, slopes, water, lamps and clouds are plain numbers and need sRGB switched off.
7. **A ready-made calendar** or star plugin will not know dates before 1582, leap seconds or delta T.
8. **Drop-in packs** ("complete planet system") hide their data and their sources. Ask where every map comes from first.

More, from the website: `docs/PLAN.md`, "Lessons from the first build", and `docs/DATA-GUIDE.md`, "Traps".

## What Epic asks for

From a search engine's extracts of Epic's own pages, on 30 December 2026. The pages themselves turn programs away, so open them before relying on this: [what changes with 5.9](https://www.unrealengine.com/news/whats-changing-in-the-unreal-engine-eula-with-5-9), [licence](https://www.unrealengine.com/license), [the way to version 6](https://www.unrealengine.com/news/an-update-on-blueprints-and-the-path-to-ue6).

- Using the engine is free. If something made with it is sold, Epic receives 5% of what a product earns beyond its first million US dollars, or 3.5% if it also comes out in Epic's own shop at the same time.
- Since 10 December 2026 the engine's source code may be passed on, changed versions included.
- Version 6: see decision 1.

## Helpers worth knowing

| What | For | Licence, read in the file itself |
|---|---|---|
| [Cesium for Unreal](https://github.com/CesiumGS/cesium-unreal) | Globes from map tiles, also from the disk. Version 2.33 repairs building for 5.9 | Apache 2.0 for the code. Its online maps have terms and [prices](https://cesium.com/platform/cesium-ion/pricing/) of their own |
| [MaxQ](https://github.com/Gamergenic1/MaxQ) | NASA's SPICE inside Unreal, to check our orbits against | MIT |
| [UnrealEngineSkyAtmosphere](https://github.com/sebh/UnrealEngineSkyAtmosphere) | Epic's air as a small program of its own, for the exact haze | MIT |

## Not checked

- Anything here in a running Unreal. No editor was at hand.
- Whether the scales of Sky Atmosphere are per kilometre. The docs don't say; the paper behind it counts so. A new Sky Atmosphere should show a Rayleigh scale of .0331: then it is.
- Whether the settings accept the values for Titan and Pluto, or stop at a limit.
- Whether models for Nanite can also be made while the program runs. If so, it could draw the squares from orbit as well.
- Whether a material in place of the tone mapper may write HDR. If not, the change belongs in the engine's own shader.
- Whether Volumetric Cloud keeps up at the speed of a camera that comes down from orbit.
- How far 5.9 is from 6 in what plain C++ may do there. Epic has said little about C++.
- MaxQ with 5.9.

## Pages read, all for version 5.9, on 30 December 2026

[Release notes](https://dev.epicgames.com/documentation/unreal-engine/unreal-engine-5-9-release-notes) · [Unreal MCP](https://dev.epicgames.com/documentation/unreal-engine/unreal-mcp-in-unreal-editor) · [Large World Coordinates](https://dev.epicgames.com/documentation/unreal-engine/large-world-coordinates-in-unreal-engine-5) and [in shaders](https://dev.epicgames.com/documentation/unreal-engine/large-world-coordinates-rendering-in-unreal-engine-5) · [Axes](https://dev.epicgames.com/documentation/unreal-engine/coordinate-system-and-spaces-in-unreal-engine) · [Sky Atmosphere](https://dev.epicgames.com/documentation/unreal-engine/sky-atmosphere-component-in-unreal-engine) and [its settings](https://dev.epicgames.com/documentation/unreal-engine/sky-atmosphere-component-properties-in-unreal-engine) · [Volumetric Cloud](https://dev.epicgames.com/documentation/unreal-engine/volumetric-cloud-component-in-unreal-engine) and [its settings](https://dev.epicgames.com/documentation/unreal-engine/volumetric-cloud-component-properties-in-unreal-engine) · [Units of light](https://dev.epicgames.com/documentation/unreal-engine/using-physical-lighting-units-in-unreal-engine) · [Exposure](https://dev.epicgames.com/documentation/unreal-engine/auto-exposure-in-unreal-engine) · [Tone mapping](https://dev.epicgames.com/documentation/unreal-engine/color-grading-and-the-filmic-tonemapper-in-unreal-engine) and [replacing it](https://dev.epicgames.com/documentation/unreal-engine/post-process-materials-in-unreal-engine) · [HDR](https://dev.epicgames.com/documentation/unreal-engine/high-dynamic-range-display-output-in-unreal-engine) · [Nanite](https://dev.epicgames.com/documentation/unreal-engine/nanite-virtualized-geometry-in-unreal-engine) · [Mesh Terrain](https://dev.epicgames.com/documentation/unreal-engine/mesh-terrain-in-unreal-engine) · [Virtual Shadow Maps](https://dev.epicgames.com/documentation/unreal-engine/virtual-shadow-maps-in-unreal-engine) · [Lumen](https://dev.epicgames.com/documentation/unreal-engine/lumen-technical-details-in-unreal-engine) · [Heterogeneous Volumes](https://dev.epicgames.com/documentation/unreal-engine/heterogeneous-volumes-in-unreal-engine) · [Water](https://dev.epicgames.com/documentation/unreal-engine/water-system-in-unreal-engine) · [Celestial Vault](https://dev.epicgames.com/documentation/unreal-engine/celestial-vault-plugin-for-unreal-engine) · [Computer needed](https://dev.epicgames.com/documentation/unreal-engine/hardware-and-software-specifications-for-unreal-engine)
