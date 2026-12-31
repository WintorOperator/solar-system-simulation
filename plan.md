# Solar System Simulation: the plan

This file holds everything needed to build the project again from nothing: what was asked for, what was decided, where every number comes from, how each part works, and what went wrong on the way. It can be given to Claude as it is.

State of the project on 31 December 2026: version 1.14 is live at https://wintoroperator.github.io/solar-system-simulation/. The solar system, its events, missions, sharp close-ups, the view from the ground, controls that feel like Google Maps and a new camera are finished, the page opens without internet, every source is traced and credited, and eleven programs test it all. The whole way from the first day to the last step stands under "The whole way, from start to finish", what is built under "What it does" and "How it is built", what the makers of three games taught us under "What other studios taught us", and how to move all this to another engine under "If it is rebuilt in Unreal Engine 5".

## Right now

For whoever goes on with the work: what is half finished, and the very next step. Kept up to date as `CLAUDE.md` says ("The documents move along").

**As of 31 December 2026: no code is half finished. All development is on hold until the owner has agreed to the new order.**

- **Being worked on:** the plan itself. The review the owner asked for is done: the history is in `CHANGELOG.md`, the owner's 13 steps are the new order under "What comes next".
- **Last finished:** version 1.14, the evening sky. The owner has since called it not good enough; it is rebuilt in step 4, not patched now.
- **Very next step:** the owner's answer to the order and to the new layout of the two pages (both described to them on 31 December). Then the two pages are rewritten. Then step 1, the camera, after a yes of its own.

While something is being built, this stands here instead: the feature and its branch; what is done; what is still missing; what was tried and did not work; the very next step.

## Open feedback from the owner, 31 December 2026

Kept in the owner's own words, until every point is dealt with. **Nothing is developed before the plan and the two pages are reviewed and the new order is agreed.**

**A. The sky is "not good enough".** "Why does the sunset band only show on the clouds? Shouldn't it also show on the land and in the air? Also why does it seem exaggerated? It seems as though you are adding this sunset band as an afterthought after I mentioned it was missing."

"I want you to rework or build the entire sky and atmosphere system once we rebuild this with the new engine. The new engine will use simulated mathematics and physics calculations that accurately simulate physics, lighting, scattering and anything relevant so that this 'SIMULATION' is as accurate as possible and the sunrise/sunset band should appear as a result of light and atmosphere being simulated. Once an accurate foundation has been build only then should may we add creative liberty with the art direction."

**B. References, for every feature.** "The simulation should handle most of the heavy lifting in terms of accuracy but if you're trying to replicate something by eye that would be impossible to replicate e.g. too performance heavy then use reference, IMPORTANT USE REFERENCES. Research papers and source imagery of real life photography, videos from a multitude of sources and compare to your results until yours matches, this goes for every feature we add to this project."

**C. The order of work.** "What is with our order of operations? It's illogical. Like why are we editing the sky & atmosphere now instead of implementing a new engine first? Foundations, first then dependencies and then features on top of them. I think the order and content of the Plan & Artifacts is wrong and potentially outdated and constant working on things I never approved and then walking them back is causing a lot of problems with this project."

**D. The order the owner proposes** ("let me know if you agree"; "do some research"):

1. **Camera controls.** Rotation and zoom feel "amazing" and are done. Left: the camera's path from one object to another, which feels "abrupt and jarring and detracts from what should feel like a premium experience".
2. **New engine** with better graphics, performance, scalability and feature support: HDR displays, HDR tone mapping, eye adaptation. A better graphics menu with a multitude of settings. "A good base to work on" that is futureproof until the move to Unreal Engine. A thorough benchmark mode.
3. **Lighting.** Global illumination, shadows and reflections, in better quality; look into ray tracing.
4. **Sky and atmosphere,** rebuilt with proper simulation of light, how it gets through and scatters, "so that it illuminates the surrounding atmosphere, fog, clouds, land etc."
5. **Volumetric clouds, fog, light shafts** that build on 4.
6. **Visual effects.** Look hard at all of them and improve them: the poor comet tails, solar flares, black holes (the disc could move), eruptions and so on.
7. **Surface shaders.** Look hard at the moving ones, such as the Sun's surface and the Earth's water. Beautiful and fast waves, and tsunamis made from them with historical data if possible.
8. **PBR environments.** Surfaces of planets, moons, comets and asteroids closer to photographs, with high-resolution, physically based materials.
9. **High-quality spacecraft.** Models and PBR materials from accurate sources and references.
10. **Buildings.** 3D shapes of major cities, in the game files or streamed.
11. **City lights.** A high-resolution map of light on the night side of the Earth.
12. **Better weather and natural events, and live weather.** Better effects and better data, on the Earth and on other worlds where there is data: volumetric clouds, thunderstorms, aurora, hurricanes, rain, wind, snow, eruptions, earthquakes, tsunamis. Historical weather up to December 2026 as the base, then updated from time to time, for example every month. How live and future weather work beside it, without conflict, has to be planned.
13. **Polish of the panels.** A solid base that could use better looks, more intuitive places and handling.

**E. What the owner asked for before any development:** review `plan.md`, the two pages and these proposals; lay out every major feature, built and planned, in order of time; smaller noteworthy changes too, perhaps in a section of their own; perhaps a changelog with versions, made from the history in Git and kept up from then on; say how the two pages will be restructured, so that they flow logically "in terms of presentation, urgency, importance and chronology".

**What has been done with it** (31 December 2026):

| Point | State |
|---|---|
| A. Sky | Answered with measurements: `research-notes.md`, chapter 22. The owner is right on both counts. Rebuilt in step 4 |
| B. References | A rule now: "How every step goes" below, and `CLAUDE.md` |
| C. Order | The old order is gone. Foundations first is a rule in `CLAUDE.md` |
| D. The 13 steps | They are the plan now, in the owner's order. Every open point of the old plan has its place in one of them. One change is suggested, not made: 4 before 3 |
| E. Review and changelog | `CHANGELOG.md` holds every version since the first day. The two pages wait for the owner's answer |

## How to use this file

1. Start a new session with Claude in an empty folder or repository, and attach this file.
2. Say: "Build this project by following plan.md. Do one version of CHANGELOG.md at a time, the oldest first. After each one show me a page I can open, and a short list of what is done and what is next, with an estimate of when it will be ready."
3. Claude needs internet access to the addresses under "Where the data comes from", Python 3, Node, ffmpeg, a browser that can draw WebGL for tests, and about 40 GB of free disk for downloads. The downloads are never saved in the repository.

**To go on with this project** instead of building it anew: start a chat with only this repository chosen. Claude Code then reads `CLAUDE.md` and `.claude/settings.json` by itself; added later, the settings are not read. Whatever a new chat has to know stands in the documents here, because it does not see older chats.

If only the page needs changing, skip the downloads. `data/`, `maps/` and `finest/` already hold the finished results, and `build/` holds the scripts that made them. What is inside each file, number by number, is in `data-guide.md`.

## The idea

An accurate, educational and beautiful 3D solar system that runs in a web browser, on a phone or a computer. A timeline drives everything. It opens at the present moment, and every world is where it really is, turned the right way and lit from the right side.

It is for families, curious people and anyone learning about space.

### Rules that come before everything else

- **Accuracy is paramount.** Positions, dates, names, sizes and events come from published records, never from memory or guesswork.
- **Say what isn't real.** Anything drawn, borrowed, estimated or made up is named in the About panel, in plain words.
- **Nothing invented on the ground.** Mountains and craters are never exaggerated, and no detail is added that wasn't measured. The one exception is the fine fluff on close-up clouds.
- **One wording for everyone.** No switch between a children's and a technical version. The text sits in between: short sentences, everyday words, real numbers.
- **It should look stunning** as well as be right.

## The whole way, from start to finish

In order of time. What is behind us stands in full in `CHANGELOG.md`, version by version. What is ahead is the order the owner laid down on 31 December 2026: **foundations first, then what depends on them, then features on top.** The next chapter describes every step.

| | When | What |
|---|---|---|
| Behind us | 23 to 24 December 2026, versions 0.1 to 0.8 | Built in private: worlds, orbits, timeline, facts, music, names, weather and events, controls, swaps and black holes, graphics settings, spacecraft, use without internet |
| | 24 December, 1.0 to 1.4 | The website. Comets and asteroids. Select first, then travel. The view from the ground. Famous places up close |
| | 25 December, 1.5 and 1.6 | Sharper Earth, Mars, Moon, Mercury, Venus, big moons and Pluto |
| | 26 December, 1.7 and 1.8 | Tidier panels. Facts read aloud |
| | 27 December, 1.9 to 1.12 | Turning without walls. Fast close-ups. The box of moons. See-through panels, sharing, a new list of events |
| | 28 December, 1.13 | The new camera, the feel of Google Maps, settings |
| | 29 and 30 December, 1.13.1 and 1.13.2 | Repairs. Every source traced. Documents and tests |
| | 31 December, 1.14 | A new sky. Not good enough: it is rebuilt in step 4 |
| **Ahead of us** | Next, 1.15 | **1.** Camera: flights from one world to another |
| Foundation | then 2.0 | **2.** New engine, HDR, eyes that adapt, graphics menu, benchmark, speed |
| Light and air | | **3.** Lighting: shadows, bounced light, reflections · **4.** Sky and atmosphere · **5.** Clouds, fog, light shafts |
| What moves in it | | **6.** Visual effects · **7.** Moving surfaces: the Sun, the sea, tsunamis |
| What stands in it | | **8.** Ground of worlds · **9.** Spacecraft · **10.** Buildings · **11.** City lights |
| What happens in it | | **12.** Weather and natural events, history and live |
| How one uses it | | **13.** Polish of the panels |
| Later | | **14.** Learning: tours, a slow first fly-in · **15.** Flying a ship, landing, walking · **16.** The version in Unreal Engine |

**One change Claude suggests, not answered yet:** step 4 before step 3, sky before lighting. The sky is a lamp itself. With the Sun 60° high it gives 11% of the light on level ground, at 20° 24%, at 5° 69% and at sunset 99% (worked out for this plan: `research-notes.md`, chapter 22). Shadows, bounced light and reflections all have to know that lamp; done first, they would be set once without it and once more with it. Airless worlds don't mind either order. Until the owner has answered, the numbers stay as they gave them.

**One thing that could come early:** the cloud pictures end on 22 December 2026, so the Earth of today has no clouds, and every visitor sees that first. Bringing them up to date each month is a small job with data, not with graphics, and does not depend on the engine. The owner decided on 26 December that it belongs to the weather plan (step 12); whether it may come sooner has not been asked.

## What comes next

The owner reads the same list as a page with pictures, "Solar System Future Plans"; when one of the two changes, change the other as well. What is done moves to `CHANGELOG.md` and to their other page, "Solar System Finished Features". **Agreeing to the order was not a yes to building a step.** Each step gets its own yes.

### How every step goes

The owner's rule of 31 December 2026: the simulation does the heavy lifting, references settle the rest, art comes last.

1. **References.** Papers, measured data, photographs and films, from several sources for each effect. They go into `research-notes.md` with their links, before any code. From them comes the measure: what has to come out, in numbers wherever there are numbers.
2. **The owner's yes** to building this step: what will be built, what it is held against, how long it takes.
3. **The simulation.** Light, movement and matter from their equations, in real units. Where the right way is too slow, a quick one takes its place and is held against the slow one. A number set by eye is marked as such in the code and here, with the reason.
4. **Side by side.** Same place, same moment, same brightness, beside each reference, until it matches. The result goes into `tests/` as a check, so that it stays right.
5. **Art direction, only now,** as a layer of its own that the look Natural leaves out.
6. **Preview, benchmark, the owner's yes, merge.** Tests on phone and desktop sizes. Then `CHANGELOG.md`, the documents and the owner's two pages in the same commit. A short message says what is done, what is next and when it should be ready.

### The steps

Times are Claude's own working time, estimated from earlier features (1 to 3 hours each with tests) and with the work on references added. All together 60 to 100 hours.

| Step | What | Builds on | Time | State |
|---|---|---|---|---|
| 1 | Camera: flights between worlds | nothing | 2–3 h | Waits for a yes |
| 2 | New engine, HDR, graphics menu, benchmark, speed | a test page first | 10–18 h | Waits for a yes |
| 3 | Lighting: shadows, bounced light, reflections | 2 (and better on 4) | 4–6 h | Waits for a yes |
| 4 | Sky and atmosphere, rebuilt | 2 | 4–6 h | Waits for a yes |
| 5 | Clouds, fog, light shafts | 4 | 5–8 h | Waits for a yes |
| 6 | Visual effects | 5 | 5–8 h | Waits for a yes |
| 7 | Moving surfaces: Sun, sea, tsunamis | 3, 4 | 5–8 h | Waits for a yes |
| 8 | Ground of worlds, comets and asteroids | 3 | 5–8 h | Waits for a yes |
| 9 | Spacecraft | 3 | 4–7 h | Waits for a yes |
| 10 | Buildings | 3, 8 | 4–7 h | To be planned together first |
| 11 | City lights | 2, 10 | 3–5 h | To be planned together first |
| 12 | Weather and natural events, history and live | 5, 6, 7 | 6–12 h | **To be planned together first. Live weather is not approved** |
| 13 | Polish of the panels | all before it | 3–5 h | Waits for a yes |

**1. Camera: flights from one world to another.** Zooming and turning are done and stay as they are. What is left feels "abrupt and jarring" (the owner).
- *Today, measured:* every flight between planets is squeezed into 5.2 seconds, two to four times the pace that testers liked in the study our path comes from. For up to 2 seconds neither world is more than a dot. Then the new world grows from a tenth to nearly full size within one second (`research-notes.md`, chapter 23).
- *Held against:* flights in Google Earth, NASA's Eyes on the Solar System and OpenSpace, measured the way Google Maps was, and the study itself (.90 units a second).
- *Parts:* time that follows the length of the way; a path on which something always carries the eye; an arrival that slows down long before the world fills the picture; light and exposure that change along the way; maps of the new world fetched before the camera gets there.
- *Done when:* no flight has more than half a second without anything to look at, the new world takes at least three seconds from a tenth to full size (both to be settled after measuring the references), a drag still takes over at once, and the owner calls it smooth.
- It is worked out on the processor (`js/view.js`), so it moves to the new engine unchanged.

**2. New engine.** Today's, WebGL through Three.js, has no HDR output, no general computing on the graphics card, and gets no large new features. Recommended: **the new engine of Three.js** (`WebGPURenderer`), compared with Babylon.js and PlayCanvas in `research-notes.md`, chapter 24. It keeps the 23 modules that calculate and the way the other 19 build their scene; it brings bounced light, reflections, smoothing in motion, upscaling and HDR; and it falls back to WebGL 2 where WebGPU is missing. Its makers still call it experimental, so a test page comes first.
- **2a. Test page** (2–4 h). Real waves, a bright Sun in HDR, air, and a speed test started with one click, on a page of its own. It decides on the owner's computer. If it fails, Babylon.js 9 is tried. Computing, compressed maps, timing and the HDR switch have all answered in the test browser, so it can be built and checked in the cloud, only slowly.
- **2b. The same picture on the new engine.** About 55 shader programs are written again. Held against today's pictures, dot by dot, with two exceptions: the band of sunset on clouds and the thinned air (`SIDES` and `clear`, `research-notes.md`, chapter 22) are left behind.
- **2c. Light in real units, HDR, eyes that adapt.** One rule of exposure for all worlds. HDR for Chrome, Edge and Safari 26, on screens that can. Tone mapping stays GT7's; only its `PEAK` changes. Eyes adapt at two speeds, as in GT7: a quick part within seconds, a slow one over tens of minutes that sets the limits; in fast time it settles at once. It can be switched off, and rests in the view of the whole solar system. From GT7's makers: HDR is for contrast, not for a brighter picture; on very bright screens automatic exposure and film-like contrast do more harm than good; great brightness near the edge of the picture feels real, in the middle it tires.
- **2d. Laid out for what comes.** Positions near the camera are counted from the camera, in double precision on the processor, with depth stored the other way round; today each world has its own slice of depth instead. Every layer of a map square is a piece with its own state (asked for, being prepared, ready, failed), version and list of what it depends on; a new version is prepared beside the old one and swapped in when ready, so that city lights, seasons and buildings can change with the date without gaps. Ground from triangles that grow finer smoothly (Concurrent Binary Trees, under 0.2 ms in its makers' tests).
- **2e. Speed.** From 4,000 to 20 km, 688 MB of map pictures go to the graphics card, up to 13 MB within one picture; the ration was sized for 60 pictures a second. Tried on a copy: new squares per picture 6/5/2 → 2/2/1 (`js/globe.js`), map dots per picture × .25 while moving instead of up to 3 (`tiles.tick` in `js/main.js`), a quarter of the budget for heights (`land.serve` in `js/stage.js`): slowest tenth 11.4 → 7.8 ms, slowest hundredth 24.1 → 13.1 ms, typical 4.7 → 5.2 ms. Make the ration follow the measured time per picture. Compressed maps need a quarter to an eighth of the room. Sharpness follows the speed of the connection, as in Flight Simulator: squares one level coarser while it is slow, chosen by what is on the screen, how large it is there, and what arrives in time. Names cause bursts of up to 10 ms: work them out in small portions. What mountains hide is not drawn.
- **2f. Graphics menu.** A row for every effect, each with its measured cost on this computer, and presets that set all rows at once. Every later step adds its own row, and gets its share of the 4.2 ms that a picture has at 240 a second; what does not keep to its share runs at half size, or on Best only. The page of future plans has a mock-up to click.
- **2g. Benchmark.** One fixed flight, always the same: orbit, down through clouds to the ground, a city at night, Saturn's rings, a black hole. It shows average FPS, the slowest hundredth and thousandth, the time of each effect, memory and loading, keeps earlier results to compare with, and has a button that copies them.
- *Done when:* the picture is the same or better in every view of the tests, nothing is slower at the same quality, the benchmark runs on a phone and on a computer, and old browsers still open the page.
- About 88% of people have a browser with WebGPU. With no other new features meanwhile.

**3. Lighting.** (Claude suggests after 4, see above.)
- *Held against:* photographs from the surface of the Moon (Apollo: one lamp, no sky) and from orbit, and a picture of our own scenes followed ray by ray, slow but right (Three.js has a path tracer among its examples).
- *Shadows, three kinds together,* as in Flight Simulator: long ones by following the light across the height map (we have that), sharp ones near the camera, tiny ones worked out on the screen. The last two are missing. Eclipses and ring shadows are exact and stay.
- *Bounced light* from sky and ground, kept in a small grid round the camera and renewed bit by bit. Three ways to do it come with the engine; the benchmark decides.
- *Reflections:* what is on the screen first, then a picture of the sky.
- *Ray tracing:* a switch for strong graphics cards, a few rays a dot worked out with ordinary computing, for spacecraft and stones close by. Web pages cannot use the ray tracing cores of a graphics card; the first proposals date from October 2026.
- *Done when:* the fast light is within a few per cent of the slow one in ten chosen views.

**4. Sky and atmosphere, rebuilt.** One calculation for every view: from the ground, from an aeroplane, from the Space Station, from far away. The sunset has to come out of it by itself, on land, on the sea, on clouds and in the air.
- *Why:* the air is calculated today, but the evening on clouds and the clearness straight below were set by eye. Held against a weather satellite, clouds at sunset are 5 to 8 times too bright and the air above the sea half as bright as it should be (`research-notes.md`, chapter 22).
- *Held against, from far away:* raw measurements of Himawari-9, evening and morning, in three colours. *From orbit:* NASA's photos from the Space Station, along the horizon and down across the evening line. *From the ground:* `tests/sky.py`, rays followed one by one, and photographs of evenings. *All of them:* the table of light on level ground.
- *What stays:* the method (Hillaire 2020 with three tables), the measured haze, GT7's tone mapping, the values for Mars, Venus, Titan and Pluto.
- *What is new:* light on clouds from their real shape and height, not from one number; the full air in every direction; light of the sky that changes with cloud cover (the satellite pictures say how much of the sky is covered); several worlds with air in one picture; the other worlds held against photographs too (Curiosity's blue sunset on Mars, Huygens on Titan, New Horizons at Pluto).
- *Air stays true to scale:* about 50 km of it can be seen, 3 to 4 dots on a full HD screen with the whole Earth in view. Taller air could later be part of the Cinematic look, named as artistic.
- *Done when:* clouds, land, sea and air are within 20% in brightness and 10% in colour of the satellite, with the Sun from 25° above the horizon to 3° below it, and within 10% of the rays from the ground. These are aims, to be settled once the references are together.

**5. Clouds, fog, light shafts.** On top of 4.
- *Held against:* satellite pictures from above, photographs and time-lapse films from the ground and from aeroplanes, and the published clouds of Guerrilla (Nubis), GT7 and Star Citizen.
- *Three ways by distance:* from orbit today's film of real clouds, given height; in flight one ray that collects air, fog, cloud and rain together, at half size first, with the reuse of earlier pictures last; from the ground GT7's way, the whole sky worked out in the background over about six seconds, with shape and light kept apart (0.18 ms a picture on a PlayStation 5).
- *One description of weather,* as Flight Simulator writes it: layers of cloud with bottom, top, density and scatter, layers of wind, haze, rain and snow. From this step on it is the only one; history, hurricanes and live weather all use it.
- *Fog and shafts:* morning fog in valleys, dust over Mars, the haze of Titan, beams through gaps in the clouds.
- *Done when:* nobody notices where one way takes over from the other, clouds shade ground and air, and the evening line still passes the test of step 4.

**6. Visual effects.** Every one of them is looked at again. One method for all that glows or billows: a rough shape, fine detail carved in with noise, darker edges for depth, light scattered forwards and backwards (Star Citizen's gas clouds).
- *Comets:* the tail is a flat ribbon with a cut-off edge and covers half the screen close up. Wanted: a glowing cloud round the body, jets on the sunny side, two tails with depth. Held against photographs of Hale–Bopp and NEOWISE and Rosetta's pictures of comet 67P.
- *Sun:* flares and loops with depth, threads that move, eruptions that lift off the edge. Held against the films of NASA's Solar Dynamics Observatory.
- *Black holes:* a disc that turns and swirls. Held against published simulations and the pictures of the Event Horizon Telescope. Bent light stays as it is.
- *Eruptions:* ash clouds with the clouds of step 5, held against satellite films (Hunga Tonga 2022, by Himawari). The fountains of Io and Enceladus as real sprays, held against New Horizons, Juno and Cassini.
- *Launches, meteors, impacts:* exhaust, smoke and trails.
- The northern lights stay as they are.

**7. Moving surfaces.**
- *Sea:* waves from the wind (sums of many waves, worked out on the graphics card), foam, glitter that follows calm and windy patches. The same waves serve from the beach up to orbit: far away their shape turns into roughness. Near coasts the distance to the shore steers foam, flow and colour; lakes have to be flattened. Ripples only where something touches the water. Held against measured sizes of waves for each wind, photographs of glitter from orbit, and films.
- *Tsunamis,* from historical data: the open sea stays as it is (honest: under a metre), the drama at the coast needs a water simulation over real seabed (Celeris does it in a browser). Held against measured heights along the coast. Shown soberly.
- *Sun's surface:* cells of gas, spots and arches again, sharper. Held against the Inouye Solar Telescope and the Solar Dynamics Observatory.
- *Gas giants:* clouds that drift with the measured winds of each latitude. Lava on Io.

**8. Ground of worlds, comets and asteroids.** Photos end at 10 m a dot on Earth, 5 on Mars and 83 on the Moon; everything finer is invented and has to be named so in About.
- *Order:* the Moon and Mars first, then a decision about the Earth, then icy moons, asteroids and comets.
- *Held against:* photographs by Apollo, Curiosity, Perseverance and Huygens, and by Rosetta, OSIRIS-REx and Hayabusa2.
- *Method:* Flight Simulator's leads here, because people come down from orbit and land (the owner, 29 December 2026). The shader recognises from colour and slope what the ground is, and lays matching fine material over it at three distances. Measured maps join in: how rocky the Moon is, how dusty and how sandy Mars is (sources under "What other studios taught us"). Stones and plants are spread by a Halton sequence, one point each, tinted by the photo below, drawn as flat pictures taken from all sides when far away. GT7's formulas for rough ground make gravel look rough at any distance.
- *Material sets:* about 1 MB each at 1,024 dots, some 20 of them, plus calculated patterns. Asking for the yes to this step includes the NASA maps; collections such as Poly Haven are asked for separately.
- *Coarse squares keep the ridges of mountains,* or silhouettes melt.
- *Earth, if wanted:* the public map of 846 ecoregions (RESOLVE 2017, CC BY 4.0) says which plants belong where.
- *Measured shapes* for Ceres, Vesta, Eros, Bennu, Ryugu and comet 67P. The archive that holds them refuses automatic downloads, so another source is needed.

**9. Spacecraft.** The way of working has to serve invented ships as well (the owner, 29 December 2026: "apply this to our fictional upcoming spacecraft").
- *Held against:* photographs of each craft before launch and in space, NASA's table of coatings, published sizes.
- *Today:* 30 models built in code (`js/models.js`) serve 40 craft and three stations. A paint is a colour and one number for shine; only foil has crinkles. The other famous satellites are dots. Rockets have no body at all, only a light and a trail.
- *Shapes:* NASA gives away its own 3D models ([NASA 3D Resources](https://github.com/nasa/NASA-3D-Resources), generally free of copyright, NASA named as the source, no hint that NASA endorses the page). There are shapes for Voyager, Pioneer 10, Galileo, Ulysses, Cassini and Huygens, Rosetta, MESSENGER, Dawn, Juno, OSIRIS-REx, Parker Solar Probe, Webb, Hubble, the space station, Apollo's lunar module and Saturn V, and for many satellites (Terra, Aqua, Landsat 8, TDRS). Not found there: Mariner 2, New Horizons, Lucy, Psyche, Europa Clipper, Orion, BepiColombo, Solar Orbiter, JUICE, Hayabusa2 and Tiangong. Those stay our own work, refined.
- *Measured:* Juno 30,000 triangles, Dawn 32,000, Webb 99,000, Galileo 13,000, all without roughness or bumps. Only the newest space station has full materials (2.7 million triangles, 220 pictures, 96 MB), so it has to be cut down a lot. Shapes come from NASA where they are better, materials from us.
- *Materials:* base colour, metallic, roughness, clear coat, bumps and ambient occlusion for foil (crinkled gold, silver and black), solar cells under glass, white paint, bare metal, carbon fibre, engine bells. One small shared set for all craft, its values from NASA's table. Foil turns from bumps into roughness with distance. For invented ships the same set, plus flakes under clear coat, and wear in layers. Reflections of the planet beside them exist already. What was chosen, and why: the table of materials under "What other studios taught us".
- *NASA's logos:* only after approval by its merchandise and brand team (nasa-merchandise-&-brand-team@mail.nasa.gov, no other address; [rules](https://www.nasa.gov/nasa-brand-center/merchandise-approvals/)). It wants a PDF of at most 10 MB with pictures of the marked models. There is no fee, its e-mail is the approval, and changed models go there again. Logos never appear in advertising, on websites or on invented ships. So the models are built without them first, and markings are a layer that can be switched off.
- A script in `build/` turns the files into one small format of our own. The present models stay for Low and for far away. First preview: the space station, Hubble, Webb, Voyager, Cassini and Juno. Then the rest, then rockets.

**10. Buildings.** To be planned together first, best at once with 11: lit windows and street lamps come from the same data.
- *Two ways:* cities whose own 3D models are free (Tokyo and other Japanese cities from PLATEAU, more to be looked for), and simple blocks from outlines and heights everywhere else (Overture Maps). Sources and what is known of their terms: `research-notes.md`, chapter 25.
- *Room:* the website may hold 1 GB and has 0.77. So a few famous cities in the files, and the rest fetched in pieces, if a free service allows it. Google's 3D cities do not fit: paid, may not be stored, daylight baked in.
- *Facades* from three simple rules (cut in three, cut evenly, push out), which is how GT7's artists make theirs.
- *Held against:* photographs of each skyline, and heights of well-known buildings.

**11. City lights.** To be planned together first. What bothers the owner: the lights are inaccurate for the past, when cities were far less developed, and coarse close up. Today one map (`maps/earth_night`, about 5 km a dot) is dimmed for earlier years and off before 1880, so every city of today is there from the start.
- *From orbit:* NASA's night lights with a dot every 500 m, ten times finer. *Close up:* light along the streets of OpenStreetMap and from the buildings of step 10. *Through time:* built-up areas in five-year steps from 1975 (GHSL), a coarse reconstruction before that, with the arrival of gas and electric light, marked as an estimate.
- *Held against:* night photographs from the Space Station.

**12. Weather and natural events, history and live.** To be planned together first. Live weather, forecasts and projections are not built before the owner has approved that plan; a first version was built without approval and taken out again the same day (commit `af49cb7` and before).
- *What it is to have* (the owner, 31 December 2026): volumetric clouds, thunderstorms with lightning, aurora, hurricanes, rain, wind and snow, eruptions, earthquakes, tsunamis, on the Earth and on other worlds where there is data. History up to December 2026 first, then brought up to date regularly.
- *A first idea against conflicts, to be discussed:* every date shows the best that is known about it, and says which. Long ago: records and typical weather. Since 1940: a reconstruction of every hour's weather (ERA5, CC BY). On top of it, satellite pictures where there are any. The last days: the newest analysis, replaced by ERA5 about five days later. The next two weeks: forecast, marked as such. After that: climate, shown apart.
- *New cloud pictures every month,* as history. A scheduled GitHub Actions job early in each month fetches the month before from NOAA (`noaa-gmgsi-pds`, about 2 GB, not kept), makes one film of about 5 MB, checks it, commits it and updates the website. Free for a public repository. To solve first: `js/weather.js` expects the films to be exactly one year; commits made by such a job do not start a Pages build by themselves; and GitHub switches a schedule off after 60 days without any activity. About 57 MB a year, so there is room for about four years.
- *Forecast:* Flight Simulator's comes from meteoblue, 250 million cells with 60 layers. Free instead: NOAA's global model, a value about every 25 km, 504 MB a file, so a scheduled job would cut out small maps. It looks about two weeks ahead.
- *Hurricanes:* eye, wall, bands and turning, from the recorded track and wind. *Northern and southern lights* in the view from the ground, wanted since 26 December.
- The sign for being offline must then mention live weather too.

**13. Polish of the panels.** Last, because every step before it adds switches and rows. Better looks, more intuitive places and handling, on phones and computers. The design itself ("How it looks") was chosen by the owner, so a change to it is shown in pictures first. A lower card of facts on phones belongs here; it was offered and not answered.

### After the thirteen steps

- **14. Learning.** Guided tours, such as Apollo 11, Voyager 2, the comet that struck Jupiter, or the 2024 eclipse. A slow fly-in at the first visit: liked, to be discussed.
- **15. Ship, landing and walking.** Gets a plan of its own. Known so far: a separate space inside each ship (Star Citizen), ground that is solid to the touch, engine sounds. GT7 can calculate engine sounds instead of recording them, about 0.2 MB each. Step 2d lays the foundation.
- **16. The version in Unreal Engine.** "If it is rebuilt in Unreal Engine 5", below, and `unreal-handover.md`.

### Previews that are online

They stay until the owner says to take them down. Merged branches may be deleted by the owner on GitHub; the previews don't need them.

| Address | What it shows | Branch | On the website? |
|---|---|---|---|
| `/preview/sky-and-light/` | Evening sky, sunset band, GT7's tone mapping | `sky-and-light`, merged | Since 31 December 2026 |
| `/preview/pole-jerk/` | No more jerks above the poles | `pole-jerk`, merged | Since 30 December 2026 |
| `/preview/camera-look/` | The new camera, film look, Google Maps' feel, settings | `camera-look`, merged | Since 28 December 2026 |
| `/preview/share-and-glass/` | See-through panels, sharing, new list of events | `share-and-glass`, merged | Since 27 December 2026 |
| `/preview/family-box/` | The box of moons | `family-box`, merged | Since 27 December 2026 |
| `/preview/faster-close-ups/` | Smooth zooming, FPS | `faster-close-ups`, merged | Since 27 December 2026 |
| `/preview/smooth-controls/` | Turning without walls | `smooth-controls`, merged | Since 27 December 2026 |
| `/preview/` | Facts read aloud | `read-aloud`, merged | Since 26 December 2026 |

### Waiting for an answer from others

- **Eruptions from NOAA, only if the Smithsonian declines.** The owner asks the Smithsonian for written permission for commercial use. Until the answer its list stays. If it declines and the owner says so, NOAA's list takes its place; that is agreed already (29 December 2026). How: `eruptions()` in `build/earth/events.py` reads NOAA's `volcanoes` today for deaths only. Make it the list itself: 740 since 1550, without the 74 entries whose `eruption` is false. Keep the names, exact hours and hand-made entries from `curated_events.json`. NOAA lacks nine of size 5, to be looked up in open papers: Agua de Pau 1563, Melebingoy 1640, Sheveluch 1652, Shikotsu 1667 and 1739, Tangkoko 1680, Agung 1843, Ksudach 1907, Cerro Azul 1916. It has no end dates, so an eruption then stays marked for 3 days (`HOLD` in `js/nature.js`). Afterwards change About, `data-guide.md` and the numbers here.
- **Letters to sources.** Ten are drafted, on the owner's page "Solar System Future Plans". Seven are ready for the owner to send: Smithsonian (eruptions), NOAA (hurricane tracks), NOAA (old quakes and tsunamis), CDAW (clouds of gas), NASA Exoplanet Archive, Esri (service for the photos of Mars), Lockheed Martin's solar laboratory (places of 347 flares). The one to NASA about logos waits for pictures of new models; the one to the film studios waits for a lawyer; the one about NASA's sunspot page is no longer needed. No answer is known yet. What each answer changes: `data-guide.md`, "What each source allows" and "Still open".
- **A link for donations.** Off since 29 December 2026. Before it comes back: answers from the Smithsonian, from SOHO's catalogue CDAW and from Esri, and the final address from the owner.

### Offers that have not been answered

None of these is a yes: a copy of Three.js inside the project instead of loading it from jsDelivr (settled with step 2); a lower card of facts on phones (step 13); clouds borrowed from last year for the days after the last satellite picture (offered on 31 December 2026; the owner answered with a rebuilt sky instead).

## What it does

### Time

- Opens on the current date and time, and follows the real clock until someone changes it.
- Any date from 1550 to 2650, by dragging the timeline or typing a date.
- Play, pause, and ten speeds forwards and backwards: real time, 1 and 10 minutes, 1 and 6 hours, 1 day, 1 week, 1 month, 1 year and 5 years per second.
- A zoom slider for the timeline, from centuries down to minutes, with a minus and a plus button at its ends. Going faster may zoom the timeline out. Pausing never changes it.
- "Back to now" appears as soon as the page has left the present.
- Events can be browsed by kind and jumped to: eclipses, transits, close pairs, gatherings of planets, Saturn's rings edge-on, seasons, Moon phases, storms, quakes, eruptions, solar storms, spaceflight and events on other worlds.

### Worlds

- The Sun, eight planets, Pluto and 21 moons: 31 worlds. The moons are the Moon, Phobos, Deimos, Io, Europa, Ganymede, Callisto, Mimas, Enceladus, Tethys, Dione, Rhea, Titan, Iapetus, Miranda, Ariel, Umbriel, Titania, Oberon, Triton and Charon.
- Real photographic maps on every one, with materials that react to light as the real surfaces do (PBR).
- Saturn's rings from measured brightness profiles, with shadows both ways. Rings of Uranus and Neptune.
- Orbit trails, brightest where a world has just been. One switch for all of them, satellites too. 25,791 real stars that move over the centuries, and the Milky Way.
- Names of about 11,000 places, which appear as you come closer, the most important first. Tap one to read its story.
- A card of facts for every world.
- Distances can be squeezed or real, and sizes enlarged or real. It opens with both real, as the owner decided on 27 December 2026.

### Getting around, like Google Earth

- The ground follows your finger or the mouse. A sideways drag only turns the globe, and dragging up or down only tips it. It never turns the other way.
- **Arriving.** The camera stops where the whole world is in view, Saturn's rings included, as large as the space between the bars allows. The Sun stands well round to one side (56 to 76°), so mountains and craters throw shadows. Names and buttons keep their places.
- **The feel of Google Maps.** Zooming, turning, gliding and tilting follow its globe, measured in December 2026 (`js/feel.js`). The spot in the hand stays under the pointer at every height. There is one difference, asked for by the owner: no top speed for a flick. Two sliders under Settings make zooming and turning stronger or weaker, from 10% to 200%, and say in plain distances what a step does from here.
- **Flights** gather way gently, are fastest after two fifths, and take the longest over settling. The camera rides on an arc round both worlds and turns by the shortest way. Whatever was moving when a flight starts goes on and fades out, so there is no jolt.
- **Turning never comes to an end,** in any direction, over the poles too, and it keeps one even speed. Let go while moving, and it glides on and fades to rest without a jolt (`js/feel.js`). The timeline comes to rest like a limousine, with the brake eased off at the end (`js/brake.js`). It used to be cut off at 5 to 22 pixels a second, which felt like a jolt.
- Seen from straight above a pole, the globe simply rolls under the hand. It may lean after that, and straightens up by itself while it is turned further on.
- Over mountains the camera keeps its height during a drag, like an aeroplane, and the very slope you take hold of stays under the finger.
- Dragging and zooming also work while the camera is flying somewhere.
- Zooming goes towards the pointer, or to the spot between two fingers. Zooming goes in levels, each half as far away as the one before. Four clicks of the wheel make a level, and so does one press of + or −, or a double click. The speed of scrolling makes no difference of its own.
- The camera never leans by itself. Slide two fingers up or down together, or hold Shift and drag, or drag with the right mouse button, to lean it. It goes from looking straight down on the world, past the horizon, to looking straight up. There it stops at both ends: without them (tried for a day) people lose which way is up. Once the world it circles is out of sight, a drag looks around instead, and the sky follows the pointer.
- With one thumb: tap twice, keep the thumb down and slide, to zoom.
- Keys: arrows turn, with Shift they lean and twist. + and − (or Page Up and Page Down) zoom, one step a press or steadily while held. N puts north at the top, the space bar pauses, M mutes, Esc goes back. They work whatever was clicked last.
- The compass is always there. It brings the camera back to the world it circles, in the middle of the picture, with north at the top.
- Buttons for zooming in and out. A small × beside the name of the world lets go of it: name, facts and buttons go, and the camera stays where it is. A tap on the world selects it again. All, in the row at the bottom, or zooming far out leads to the whole solar system. Esc closes what is open, then lets go.
- Zooming in with the pointer on another world makes that the one the camera circles. Zooming far out hands a moon back to its planet, and a planet back to the Sun.
- One click or tap selects a world, a spacecraft or a comet: a ring marks it and its facts come up, but the camera stays where it is. Two clicks, or the button Fly there, go to it. On the ground of the world in the middle, two clicks zoom in. The pictures along the bottom and the lists go straight there.
- Flights pull back, sweep across and close in.
- **From the ground:** "See from Earth" puts you in the main city of your time zone, or anywhere else you pick from the list, under the sky of that moment: blue, orange or full of stars. Hills on the horizon and the points of the compass show which way you look. Drag to look around.
- First you see with bare eyes. "Telescope" zooms in, with a round eyepiece. If daylight or the horizon hides what you want to see, a button takes you to when it can be seen. Eclipses and planets meeting are shown from a place where they can be seen, and the sky goes dark in a total eclipse.
- Links that reopen an exact date, place and angle, from the share button at the right end of the bottom bar. A small window above it shows the link, with a button that copies it and then shows a tick. On a phone it can also be sent with an app.
- No link for donations. The one to Ko-fi was taken off on 29 December 2026 at the owner's wish (About, `README.md`, the Sponsor button on GitHub), because three sources allow only non-commercial use without asking. It is in the history of the files (commit `44f5c45`).

### Panels

- **Layers** slides in from the side and stays while you look around, so every change shows at once: distances and sizes, names and lines, everything about the Earth, and everything in space.
- **Graphics** holds the graphics slider, the choice of look (Cinematic or Natural) and a switch that shows FPS (pictures drawn per second) in the top left corner. **Settings** holds the two sensitivity sliders, music, sound effects and the switch for use without internet.
- **Offline** a small sign says so, and what cannot load. Its × puts it away until the next cut. Once there is live weather, the sign has to mention that too.
- **The loudspeaker** at the top right turns all sound off and on, and so does the M key.
- On a phone the facts and the layers take turns. On a computer they can be open side by side.

### Earth

- Moving clouds from real satellite pictures, for one full year and 36 famous stretches of weather since 1988. Dates without pictures have no clouds, unless "Always" is chosen.
- Clouds clear on the way down so the ground can be seen. A switch, "Clouds close up", keeps them.
- Every recorded tropical storm since 1842 (13,350 of them), with its track. Any storm can be followed.
- Quakes, tsunamis that cross the sea at their real speed, eruptions, meteors that exploded in the air, and meteor showers.
- Snow and plants that follow the month, city lights that fade in from 1880, and the Sun glinting off the sea.
- Northern and southern lights that follow the magnetic record since 1932.
- 54 famous satellites, on by default, which can be followed. Big swarms such as Starlink are off by default.
- Names in tiers: continents, oceans and countries first, then cities, rivers and sights.

### Other worlds

- Dust storms on Mars as spacecraft measured them. Comet scars and yearly changes on Jupiter. Great white storms on Saturn. Volcanoes on Io, jets on Enceladus, dark spots on Neptune, and moonquakes.
- The Sun with its recorded spots since 1874, flares, clouds of gas thrown into space, and gas that boils when seen close up.

### Spacecraft and launches

- Forty spacecraft fly their real paths: Mariner 2, Pioneer 10 and 11, Voyager 1 and 2, Galileo, Ulysses, Mars Pathfinder, Cassini, Huygens, Spirit, Opportunity, Rosetta, MESSENGER, New Horizons, Dawn, Juno, Curiosity, Hayabusa2, OSIRIS-REx, Parker Solar Probe, BepiColombo, Solar Orbiter, Perseverance, Lucy, James Webb, Artemis I and II, JUICE, Psyche, Europa Clipper, and Apollo 8 and 10 to 17.
- Each has a model at its true size, a card (where it is now, how fast it goes, what it did) and a list of the moments of its journey, to jump to. "See its path" steps back and marks everywhere it has been.
- The International Space Station, Hubble and Tiangong can be visited close up too. The camera goes round the Earth with them, with the ground always below.
- 193 moments of spaceflight on the timeline, from Sputnik 1 on: launches, flybys, landings, people in space, and ends. Each comes from checked sources.
- At a launch the camera follows the rocket up from its pad. At a landing it looks at the place where the craft came down. Time waits until the camera has arrived.
- The edge of the Sun's bubble, about 120 times as far as the Earth, which both Voyagers have crossed. The Oort cloud as a faint swarm of dots, off by default.

### Comets and asteroids

- 21 of them fly on JPL's paths: ten comets such as Halley's (every visit since 1607), three visitors from other stars, six asteroids whose paths come close to Earth's, and the two largest bodies between Mars and Jupiter, Ceres and Vesta.
- Near the Sun a comet grows two tails. Dust is curved and white, gas is straight and blue.
- The button Comets opens the list. Each one goes to the days when it is worth seeing, or stays at the present if it has a tail right now. "See from Earth" shows a comet with its tail among the stars.

### Swaps

- **Swap** is on the card of facts of every world, and nowhere else. Once something is swapped, the card also has **Put Neptune back**, with the name of the world that was there. In the view of the whole solar system, **Put everything back** stands at the top as soon as something is swapped.
- A swap never takes the camera or the selection along: they stay where they are. Only when the world in the middle is swapped is it framed anew, as the newcomer may be far bigger or smaller.

- Any world can be replaced by another world, a star, a far-off planet or a black hole, to compare sizes. A circle shows the size of what was there. Orbits and sunlight stay as they were.
- Black holes, including Gargantua from the film Interstellar, are drawn with the equations its makers published.

### Graphics settings

Dates, places, sizes and names are the same on all of them. A slider under Graphics chooses one, and the choice is remembered on that device.

Beside it stands the **look**. Cinematic (the default) develops the picture like film: a longer exposure, deeper shadows, highlights that melt into white, slightly darker corners, and a colour mood for each world. Natural leaves the measured colours alone and fits their brightness to the screen as Gran Turismo 7 does. The worlds, their light and their shadows are the same in both. The view from the ground on Earth has no look to choose: it stays matched to the human eye, on the same tone mapping.

| Setting | What it draws |
|---|---|
| Automatic (default) | Times the graphics chip once and picks the setting that suits it. Steps down if movement gets jerky |
| Low | One picture dot per layout dot, at most 30 pictures a second, smaller maps, flat clouds. Saves battery |
| Medium | Full sharpness, sunlight scattered in the air, clouds that shade the ground, sharp photos of Earth fetched up close |
| High | Raised ground on Mercury, Venus, Earth, the Moon, Mars, Pluto and Charon, with cast shadows. Planets light the night side of their moons, and Saturn's rings light Saturn |
| Best | The finest ground, light thrown back by sunlit slopes, soft shadow edges, clouds with real thickness, sunbeams through haze, and a picture that keeps sharpening while nothing moves |

### Sound

- Three quiet pieces by Kevin MacLeod in random order, never the same one twice in a row, and a separate switch for sound effects (eclipses, storms, quakes, eruptions, impacts, launches, flights and buttons). Nothing plays until the first tap.

## How it looks

The owner compared five designs and chose the first one, called "Today's look". The others (clear glass, smoked glass, tinted glass and bare sky) were turned down.

- Black space, warm white words, soft grey for small text, and coral as the only bright colour. Everything that opens (facts, layers, events, graphics, dates, messages) is a dark, see-through sheet: the picture behind it shows through, a little blurred and dimmed, so that words stay easy to read even over bright Venus. On Low there is no blur, to save work, and the sheets are darker.
- Colours: words `#f3f0ea`, small text `#aeaaa1`, faint text `#7d7a73`, lines `rgba(255,255,255,.13)`, round buttons `rgba(15,15,17,.74)`, sheets `rgba(15,15,18,.46)` over a blur of 9 px at 70 % brightness, small text on them `#c4c0b7`, accent `#ff7d61`.
- Letters: Newsreader (bookish) for names and dates, Hanken Grotesk for everything else. Both are free on Google Fonts.
- On a phone, panels slide up from the bottom. From 720 px wide they are a 370 px card at the side.
- **Events:** a drop-down says what to show. Any number of kinds can be ticked, and each says how many there are in the chosen time. Below it are two dates, with arrows that move both earlier or later by as much as lies between them, and a choice of lengths from a month to a century. The list scrolls by itself, so these stay in reach. It shows up to 400 events. A row of buttons ran off the side of the screen before.
- Top left: the name of the world, the ×, one line saying where it is, and the buttons for this world, such as Facts. Top right: Events, Layers, Graphics, Settings, About, and a loudspeaker that turns all sound off and on. On a phone these are a row of their own above the name. Right edge: compass, plus and minus. The button for sharing the view is at the right end of the bar at the bottom. Bottom: a strip of round portraits of the worlds, the timeline, the date, play, faster, slower, the speed and the zoom slider.
- **Moons in the row along the bottom** share a see-through box beside their planet. A soft, rounded tip of the box points at the planet, and words centred on its top edge say whose moons they are: "Saturn’s moons". Planets are drawn 44 dots wide there, moons 24. On a phone the words stay in the middle of the part that shows while the row is swiped. Neptune and Pluto have more moons than the one shown, so there it says "A moon of Neptune". The owner chose this from pictures.
- Nothing smaller than 13 px, buttons at least 44 px, no sideways scrolling from 360 px up, and calmer movement for people who ask their device for that.
- Avoid: purple gradients, neon, emoji as icons, capitals spread wide apart.

## How it is built

Plain JavaScript modules, no build step, so the files in the folder are the page. Three.js 0.187.0 and satellite.js 6.0.2 come from jsDelivr through an import map.

### Files

| Where | What |
|---|---|
| `index.html`, `style.css` | The page, the About text and the design |
| `js/` | 42 modules: `time` `ephemeris` `events` `timeline` (when and where), `stage` `worlds` `globe` `land` `far` `far-worker` `banks` `air` `ground` `shaders` `render` `graphics` (drawing), `view` `feel` `brake` `horizon` `labels` `panels` `link` `main` (handling), `weather` `storms` `nature` `aurora` `satellites` (Earth), `sunlife` `elsewhere` (Sun and other worlds), `flights` `missions` `models` `edges` `visitors` (spacecraft, comets and the far edge), `keep` (use without internet), `swaps` `hole` `portraits` (stand-ins), `sound` `speech` |
| `data/` | Orbits, spins, names, stars, spacecraft paths, events and records, 15 MB |
| `maps/` | Pictures of the worlds and the cloud films, 242 MB |
| `places/` | Close-ups of twelve famous places, for High and Best, 38 MB. `places/index.json` lists them |
| `finest/` | The biggest maps, 463 MB. Medium and High use them too. The page works without them |
| `audio/` | Three pieces of music and their credits, 11 MB |
| `offline.js`, `offline.json` | Opening without internet: the service worker, and the list of all files |
| `manifest.json`, `icon-192.png`, `icon-512.png` | What a phone needs to put the page among its apps |
| `data-guide.md` | How every file in `data/`, `maps/`, `finest/` and `places/` is built inside, with a tested reader in Python and test values. For any other program that is to use them |
| `research-notes.md` | Formulas, settings, sizes and timings from other studios, by subject, with the page of each and with values to check a new version against |
| `unreal-handover.md` | The first file for a new project in Unreal Engine: decisions, build order with tests, numbers to set, what Unreal does by itself, where everything is |
| `CHANGELOG.md` | Everything that went live, version by version, the newest first |
| `CLAUDE.md`, `README.md`, `pictures/` | Rules for working on the project, among them which document is updated when, and the introduction on GitHub with its pictures |
| `.claude/settings.json` | Tells Claude Code not to put links to chats into commits |
| `preview/` | Previews of features, each with its own copy of the code: see "Previews that are online" |
| `build/` | Python and Node scripts that made `data/`, `maps/` and `finest/`. Not needed to run the page |
| `tests/` | Eleven programs that use the page like a visitor, compare it with NASA's numbers and with Google Maps, and measure its speed. `tests/README.md` explains them |

### Without internet

The page keeps its own files on the device, so that it opens without a connection. This works on its own address, or on `localhost`. Inside another page's frame it switches itself off, and the switch and the paragraph about it disappear.

- After the first visit, 26 MB are kept: the code, all records and the smallest map of every world. From then on every map that was seen is kept too.
- The switch "Keep everything on this device" under Settings fetches the rest: 768 MB in all, or 305 MB on Low, which leaves out the finest maps, with a running count. It carries on after a break and stops when the device is full. Switching it off frees the room.
- `offline.json` lists every file with its size and a fingerprint of what is in it. **Run `python build/offline/list.py` after every change to the page**, or visitors keep the old version for use without internet. It runs `build/sources.py` first: if a file has no source, or a source no proof, nothing is written.
- Files are kept under name and fingerprint, and checked against it when they arrive. A new version is fetched completely before the page switches to it, so old and new never mix.
- `offline.js` hands the files out. Code and records come from the internet when there is one, so a new version shows at once. Maps, films and music come from the device when they are there. Music is asked for in parts, and has to be answered in parts.
- `js/keep.js` does the fetching, four files at a time.

### Units and frames

- Time inside the page is `t`, days of TDB since noon on 1 January 2000 (J2000). Weather and Earth events count days of universal time from the same moment.
- Places are in kilometres in the J2000 ecliptic frame: planets from the solar system's centre of mass, moons from their planet's centre.
- Brightness: a sheet of white paper facing the Sun is exactly 1 on every world. Each world has its own exposure, as if a camera were set for it, applied at the very end. Things that glow by themselves are divided by that exposure.
- Each world is drawn in its own slice of depth, from the farthest to the nearest, so that metres and billions of kilometres fit in one picture.

### Time

Civil clocks follow Earth's uneven spin. The gap (delta T) comes from Stephenson, Morrison and Hohenkerk 2020 before 1973, from the IERS after that, and from the same authors' long-term curve for the future. Leap seconds are listed one by one. Dates before 15 October 1582 use the Julian calendar.

### Where everything is

- **Sun, planets, Moon, Pluto:** JPL's DE440, refitted as shorter Chebyshev polynomials with whole-number coefficients, within 0.1 km for the Moon and 0.5 to 3 km for the rest. Inner worlds come in one file per century, loaded when needed. Outer planets fit in one file.
- **Other moons:** their JPL orbits are broken into natural frequencies (Laskar's method): a steady turning plus 40 to 160 small regular wobbles. Outside JPL's own span the page says "estimate".
- **Spin and tilt:** the IAU 2015 formulas, from NASA's `pck00011.tpc`. Moons that always face their planet get a small correction so that they still do in 1550 and 2650. Earth also gets IAU 2006 precession, the main nutation terms and its measured day length.
- **Eclipses and meetings** are found ahead of time with the page's own astronomy code, so they happen exactly where the page draws them. Shadows allow for the time light takes to travel. Earth's shadow is 1% larger because of its air (Danjon's rule).
- **Squeezed distances:** shown distance = AU × ln(1 + r / 0.3 AU) / ln(1 + 1 / 0.3). Earth stays at 1 AU. Squeezing and enlarging fade away as the camera comes close, and light and shadows are always worked out from the true places.

### Drawing the worlds

- **Globes** are cut into patches. Near the camera a patch splits into four, and fetches finer map tiles. Maps are 2048, 4096, 8192 and 16,384 dots round, and 32,768 in `finest/`, 65,536 for Earth. Tiles are 1024 dots plus a border of 8 copied from the neighbours, saved as WebP, several to a file to keep the number of files low.
- **Colours** are matched to measured spectra, so that each world has its true average colour and brightness.
- **Light on the ground:** McEwen's lunar-Lambert law for airless worlds, Minnaert's law for the giant planets, and a rough-mirror model (GGX) for the sea.
- **Air** follows Hillaire 2020, with three small tables per world (sunlight left at each height, light scattered many times, daylight from the whole sky). Earth, Mars, Venus, Titan and Pluto have it. It gives blue days, orange sunsets and a glowing edge. Earth's haze is that of a clear day as AERONET measured it (`HAZE` in `js/air.js`): it scatters blue more than red, and in three lobes instead of one. A third of what it scatters goes on nearly straight ahead and counts as not scattered. Straight below the camera only 36% of the air's glow is drawn (`clear` in `js/worlds.js`, `CLEAR` in the shaders), set by eye so that the ground looks crisp. Held against a satellite, the air above the sea now glows about half as strongly as it should. Drawn light on level ground stays at an even 70 to 76% of the measured curve from 10° above the horizon to 4.5° below it; the old haze went from 62 to 75%.
- **Sunset on clouds** (`onCloud` and `skyShare` in `js/shaders.js`). **Known to be wrong: 5 to 8 times too bright and far too orange** (`research-notes.md`, chapter 22); step 4 replaces it. How it works today: a low Sun shines past level ground but falls square on the sides of clouds. `SIDES` says how much of a cloud faces a Sun at the horizon (.74, an estimate, tuned against NASA's photo ISS002-E-7377). Thin clouds stand low and redden first, thick ones stand high and keep the light longest. More of the sky's blue light turns gold into apricot. By day nothing changes: 1 of 255 steps on average.
- **Eclipses and ring shadows** are worked out exactly: for each spot, how much of the Sun's disc is covered.
- **Raised ground** (High and Best): relief maps say how steep the ground is, and a small measured map (1024 × 512) says how high it is. The graphics chip combines both into heights, once for the world and again, finer, for each patch in view. The same heights decide where sunlight reaches, how much sky each spot sees, and how much light the slopes around it throw back. Shadows have soft edges that match the Sun's real width in that sky.
- **Clouds close up** (Best): the line of sight is followed down through the cloud, and from each step another towards the Sun. Tops stand as high as their temperature says. This happens in a picture of its own (`js/banks.js`) with half as many dots each way and never more than 900,000, which is then laid over the ground together with the clouds' shadows and the sunbeams between them.
- **Sharpening at rest** (Best): up to 64 pictures, each shifted by part of a dot, are averaged.
- **Finishing** (`develop` in `js/shaders.js`, chosen by `grade()` in `js/render.js`): lens glow from six ever smaller copies of the picture, then one of two ways to develop it. Natural: 5% glow, then the tone mapping of Gran Turismo 7 (`GT7` in `js/shaders.js`, MIT licence, checked against the makers' own program to two decimals). 1 in the picture is 290 nits there, and 230 in the view from the ground; an ordinary screen shows up to 250. For HDR screens only `PEAK` has to change. Cinematic: 8.5% glow, 1.5 times the exposure, more contrast, and the world's mood from `MOOD` in `js/graphics.js`: what tints its shadows, what tints its light, and how much less light a very bright one needs. The cool tint of shadows leaves warm light alone, or a sunset turns olive. Going from one to the other takes about two seconds.
- **Black space.** Beside a sunlit world the Milky Way is drawn at a third of its strength, because no camera would catch it there (`faintly` in `js/stage.js`). Far out it comes back.

### Sharp Earth, Mars, Moon, Mercury and Venus, fetched while zooming in

- `js/far.js` asks, `js/far-worker.js` fetches and prepares, several at a time beside the page. These are deeper levels of the same squares: colours from level 6 to 11 (9.5 m a dot), heights from 6 to 10. Medium, High and Best use them. `FAR` in `js/far.js` lists the levels for each world.
- Mars: the Context Camera mosaic beta01 of the Murray Lab, by way of Esri (`OnMars/CTX`), free for all purposes with credit. Level L is their zoom L + 1, four squares of 512 dots to one of ours, down to 5 m a dot. About 3% is missing, in strips. It is evened out round grey 131, so its contrast has to be made much stronger.
- The Moon: the LRO Wide Angle Camera mosaic from NASA's Moon Trek, zoom L + 2, down to 83 m a dot. It was taken in low sunlight. Only what is finer than our own map (level 6 there, 333 m) is taken from it. That leaves out the big shadows, which would otherwise point the wrong way.
- Mercury: the MESSENGER map of 166 m from the same service, zoom L + 2, down to 234 m a dot, treated like the Moon.
- Venus, only under the clouds: Magellan's left-looking radar map of 75 m from the US Geological Survey's map server, which draws any part on request, so one request is one of our squares. About 8% is missing. Our own map of Venus is the radar's brightness to the power of 3.3, and the fetched squares have to follow the same rule, or everything bright gets a glow.
- Io, Europa, Ganymede, Callisto, Triton and Pluto have 16,384 dots round in `finest/`, 0.5 to 1 km a dot. Their photos allow no more, except in a few small areas.
- Jupiter, Saturn, Uranus and Neptune stay as they are. The sharper map of Jupiter by Björn Jónsson joins Cassini and Juno pictures of other years, so its clouds would be the wrong ones.
- Heights of the other worlds can't be fetched in pieces: the files are stored in rows as long as the whole world. They are ours, 325 m and 333 m a dot. The camera reads back how high the drawn ground is (`landTell`), or it would fly into mountains.
- The famous places on the Moon keep their own photos, which are sharper. Those on Mars use the fetched photos and their own heights.
- Photos: EOX's Sentinel-2 cloudless of 2016 (`s2cloudless`, WGS84). Its squares line up with ours: level L is their zoom L + 2, 16 of theirs to one of ours. Use 2016 only: it is CC BY 4.0 and covers all land. 2017 covers only Europe, and the years after that may not be used commercially.
- Heights: Terrain Tiles on Amazon's open data (`terrarium`). They are stretched towards the poles, so each row is looked up. The worker unpacks the PNG files itself: some browsers change picture dots a little for privacy, and one wrong bit is a cliff of 256 m. Sea floor is cut off at sea level, except in the few boxes of dry land below it.
- `build/far.py` makes `maps/earth/far.webp`, factors for every 10 km that bring the photos to the colours of our map, and `shore.webp`, where there is land at all. Photos of the open sea and of Antarctica are painted in the source, so they are not fetched.
- Snow that a month adds comes from a coarse map. Spread evenly over a sharp photo it looks like milk, so the bare and bright spots turn white first.
- After four misses in a row the page asks nothing for half a minute. What has come in stays on show. If nothing comes for a minute and a half, it goes on with its own maps, and the camera keeps its distance. With the browser's data saver on, nothing is fetched.
- They are burnt out on snow and bright sand. So in the middle of Everest, Fuji, the Matterhorn and Giza (`own` in `places/index.json`) the places' own maps go first. The Grand Canyon and Uluru look better fetched: side by side the two met in a hard edge. Their own maps are for when the service is away or there is no internet.
- A middle level is fetched first, so that something sharper shows soon.

### Famous places up close

- `build/places.py` cuts them. They are deeper levels of the same squares the maps are cut into, only where a place is, so a patch simply goes on splitting. `places/index.json` says where each is, how deep its colours (`c`) and slopes (`n`) go, and how steep its slopes can be.
- Earth: Sentinel-2 photos of 2023 and Copernicus heights. Use the measured bands, not the ready-made pictures, which burn out on sand and snow. The photos (level 2A) already have the light and shade on slopes evened out. Doing that twice gives pale rims.
- The Moon: Kaguya and, where Apollo 11 landed, the Narrow Angle Camera. Mars: Context Camera, and heights blended from HRSC and MOLA (CC BY-SA, so ours are too).
- Colours over some 12 km are those of the map of the whole world, so no seam shows and the seasons still work. Snow is left out of that, or it turns green among forests. The rim of a place, a tenth of its width, blends into the map.
- Each place has one height map of its own (`h-<id>.webp`), 1024 dots across. The camera, the names and the shadows use it, and the finer heights start from it. Until a square's own heights are worked out it stands at its rough height, with long skirts, or holes would show.
- The camera stays above the ground, and rises by itself when it leaves a place.
- Shadows close by are worked out from the spot itself. Measured from the middle of the world, single metres are lost in rounding, and whole slopes went dark.
- Latitude: maps of Earth count it from the horizon, the camera from the centre of the Earth. That is up to 20 km of difference, so `latFrom` turns one into the other.

### The camera

- Closest approach depends on how sharp the maps are. On High and Best it is 3 km above the Earth, 4 above Mars, 27 above the Moon and 76 above Mercury, away from the famous places; on Low 890, 480, 240 and 610. It goes by the maps a world will get, not by what has loaded: links to close-ups once opened too far away because of that.
- It moves round the spot it looks at up to 80 degrees close to the ground, less from farther out, and not at all from beyond about 12 radii. Whatever is leant beyond that turns the camera itself (`pitch` in `js/view.js`), up to straight up.
- One wheel click takes away 16% of the distance (a factor of 1.19), + and − half of it. The measures are in `js/feel.js`. Pinches are followed directly.
- Zooming in: a world within 28 px of the pointer, or 34 px of the middle of two fingers, takes over. Zooming out: a planet gives way to the Sun at 1.3 times its distance from the Sun, a moon to its planet at 2.6 times the size of its orbit.
- Flights use the smooth path of van Wijk and Nuij 2003.
- **Framing and flights.** `framing()` gives the distance at which a world is whole, `welcome()` the place to look from. `inset` is what the bars take; `top` is less on a wide screen, because its middle has no title. Flights run in `#fly()`: `glide()` is the zoom and pan, `rounded()` gives a swing round the same world its own time, `away()` is the pace, and `turning()` finds the turn from the first attitude to the last. `speed` remembers the motion that a new flight takes over.
- **Turning.** Every drag, glide and key ends in `#roll(right, up)` in `view.js`: a real rotation, so it has no end and no special places. Sideways goes about the upright axis (`#upright`): the world's own pole; for a world with rings straight up from the planets' plane, as it is first shown; or the upright of the screen after the picture was twisted by hand. Within about 24 degrees of a pole that hands over smoothly to rolling freely (`#firm`), closer still to the pole when near the ground. `#follow` turns pixels into angles: exact up to .65 of the disc's radius, and the same speed from there on, off the globe too.
- **Over rugged ground** (`#level`, `#sight`) the height of the camera is frozen during a drag. A moment after it ends, the spot it looks at is found anew along the line of sight, without moving the camera.
- What starts or stops by itself does so softly: arrow keys, the compass, the end of a pinch, the timeline. On Low, which draws 30 pictures a second to save battery, the limit is lifted while anything moves by hand.

### The view from the ground

- `horizon.js` holds the numbers: where a spot on the ground is, how high and in which direction things stand, when they rise and set, when they can next be seen well, and which city to watch an event from. `ground.js` draws the sky and the land. `view.js` turns the eyes and the telescope.
- Heights and directions agree with JPL Horizons to within 0.012° for everything above the horizon (checked for the Sun, the Moon and four planets, from four cities on four dates). The air lifts what stands low by up to half a degree (Sæmundsson 1986) and squashes a setting Sun.
- **Sky** (checked against rays of light followed one by one, `tests/worlds.mjs air`): the whole dome is worked out into a picture of 256 × 128 dots whenever the Sun or the Moon has moved, with the same air as the globe seen from space. Deep twilight comes from measurements, because light that has been scattered many times is missing from the sums. Moonlight lights the sky as well, about 400,000 times weaker than sunlight.
- **Eyes:** a moonless night is some ten million times darker than day. The picture opens up as eyes do, but not all the way, so night still looks like night. In the telescope the eye settles on what it looks at: beside a bright Moon the sky turns black. How many stars show follows from the brightness of the sky.
- **Eclipses:** for each spot in the air it is worked out how much of the Sun the Moon hides there, so the sky darkens towards the shadow and a ring of light stays along the horizon.
- **Looking towards the Sun** closes the eyes a little: up to 32% less light when it stands 20° high or more, nothing at the horizon (`dazzled` in `js/ground.js`). So the sky beside it keeps its blue.
- **Land:** two rows of low hills and a plain, made up, the same every time you come back to a place.
- The first place is the main city of the browser's time zone (`data/zones.json`). Nobody is asked where they are, and nothing is sent. A chosen place is kept on the device only.
- Things stay where they are above the land while time runs, so they rise and set. The view only follows when what you watch is about to leave the picture. The telescope follows it all the time.
- From one day per second on, the time of day is held, and from one year per second on the light of the sky is held too. Without that, day and night would flicker, which can harm people with epilepsy.

### Earth's weather

- One year of NOAA's worldwide infrared pictures (GMGSI, 23 December 2025 to 22 December 2026), one every six hours, and 36 famous stretches from GridSat-B1.
- Clear sky is worked out for each place, hour and season from the 41 days around it. What is colder than that is cloud, and the colder, the higher.
- Each picture also stores how the clouds drift until the next one, measured by comparing the two. Between pictures the clouds are carried along that drift, so they move instead of fading.
- The films are VP9 in WebM files, 1536 × 960 dots: clouds on top, and below them drift east, drift north and height. The page decodes them with the browser's `VideoDecoder`.
- The film is too coarse for the eye of a hurricane. Recorded storms are sharpened with a real hurricane's picture of the same strength, sized to fit.

### Natural events on Earth

- 996 quakes: magnitude 7.5 and up, and weaker ones that were very deadly or famous.
- 681 eruptions: strength 4 and up on the volcanic scale (VEI), strength 3 since 1900, and famous ones.
- 148 tsunamis: waves of at least 10 m, or at least 500 deaths. The time each wave needed to reach every coast is worked out from the depth of the sea, at a speed of √(gravity × depth).
- 126 meteors that exploded in the air, 10 yearly meteor showers and 69 other events, such as floods, droughts, great fires, cold spells, volcanic smoke and weather records.
- Dates in old records are often known only to the day, month or year. The page keeps track of that and says so.

### The Sun and solar storms

- Sunspot groups are placed from daily records. The arrangement of spots inside a group is drawn. The page also holds 1,385 flares (since 1976), 1,036 clouds of gas and 39 famous storms. Each storm stands at the first three hours in which Kp was at its highest. Outside the records, the same part of another 11-year cycle is borrowed.
- Close up the gas boils in cells about 1,000 km wide, their real size and speed on the page's clock, with arches over large groups. Nothing on the page moves on its own time: when the owner watched in real time, sped-up movement looked wrong.
- Clouds of gas leave at their recorded speed, are dragged towards the speed of the solar wind, and reach Earth at the recorded hour, where they set off auroras.
- Auroras: two ovals round the magnetic poles (IGRF), sized by the Kp index. Faint on most nights, bright and wide only in magnetic storms.
  - Brightness follows the classes observers use, from about 2 thousand rayleighs on a quiet night to more than 100 in a great storm. It is shown the way eyes used to the dark see it: 1 thousand looks like the Milky Way, and each tenfold step looks about four times as bright.
  - Eyes see no colour in faint light, so quiet nights are almost grey. Green comes with livelier nights, red and purple edges only with great storms. Photos look brighter and greener.
  - The curtains are drawn, because nobody records their shapes. They are thin folded sheets, added up exactly along each line of sight, so that they stay sharp with few steps.
  - They sway, ripple and shimmer on the page's clock, at the speed of real ones: folds drift at some hundred metres a second, rays run along at a few kilometres a second, faster in storms. When time runs faster they speed up too, to 40 times at most. For people who ask their device for calm movement they hold still.

### Keeping it fast

Everything here serves one aim: the closer you come, the less may be wasted, and no single picture may have much more to do than the others. On the way down to the Alps on High the processor needed 82 ms for a typical picture and up to 217 before 27 December 2026, and 5 and up to 27 since.

- **Squares of ground** (`js/globe.js`): every square that is complete, with colours, hills and shadows, is shown at once. Where one is still missing, the nearest complete one above it fills in, but only that part of it, and the new one fades in over it. Before, a square stayed until all four of its quarters were ready, so one new quarter at the edge of the view turned sharp ground coarse again: 251 times in one short move over the Grand Canyon, by up to 8 levels. Now it never does. The maps of the squares above are kept, so what fills in is only a little coarser. After a sudden jump, coarser squares at every third level come first, as stepping stones, and the ground sharpens in a few steps. At most two new ones are made per picture while moving, the nearest first. Meshes are used again for one square after another, and all squares share their triangles. Where triangles would be tiny, every second or fourth point is enough, because each dot on an edge between two triangles is coloured in twice.
- **Heights and shadows** (`js/land.js`) are worked out in steps with a fixed budget per picture (`work` in `js/graphics.js`): 10 million looks at a map on High, 40 million on Best, four times that at rest. On the first visit to a world its ground shows before any heights are ready. Its corners then come from one small map, or there would be cliffs between squares, and all of it rises at the same moment.
- **Clouds and air** cost nothing where they can't be seen. Clouds that fade away end at exactly 0. The rim of air is drawn after the ground, only where it stands out past it. Six steps through the air down to the ground are within 1 of 255 of six hundred. 3D clouds are a program of their own, made in the background when somebody keeps clouds on close up or follows a storm. Drawn for every dot of the screen, they were 10 to 20 times the work of everything else and drove a strong desktop card to its limit. In a picture of their own, with the way to the Sun looked up at every second step, a view of Earth takes a fifth to a sixth of that, and less still on large screens. It is only drawn again when something has changed.
- **Fast screens:** every picture the screen can show is drawn. A browser never shows more than that. For one day screens of 200 a second or more got only every second one, to spare the graphics card; that was taken out again at the owner's wish.
- **Maps** go to the graphics chip in pieces, about a million dots per picture. What has been passed on the way is dropped.
- **Fewer dots while moving** (`Picture.fit` and `pace` in `js/render.js`): there is always room for every screen dot, but a picture may use only a corner of it, and the last step stretches it. That costs nothing, so it follows the device within a third of a second. If fewer dots don't help, it goes back. At rest every dot is drawn again.
- **FPS** counts how often per second the picture is brought up to date. At rest nothing is drawn again when nothing has changed, and that counts as being on time.

### Automatic graphics

The page gives the graphics chip a fixed piece of work, half a billion looks at a picture, and times it. Over 260 ms means Low. Over 60 ms (45 on a phone or tablet) means Medium. Over 9 ms, or any phone or tablet, means High. Anything faster means Best. If movement is still jerky after lowering the number of dots, it goes down one setting. After a change that makes drawing much faster or slower, raise `TRIED` in `js/graphics.js`, so that every device is measured once more.

### Black holes

- From "Gravitational lensing by spinning black holes in astrophysics, and in the movie Interstellar" (James, von Tunzelmann, Franklin and Thorne, 2015, arXiv 1502.03808): the camera's frame, the constants of each light ray, the edge of the shadow, and the shifts of colour and brightness.
- Rays are followed on the graphics chip and kept in a table: for every direction, where the ray ends up or where it meets the disc. The table is refreshed as the camera moves.
- Gargantua: 100 million Suns, spin 0.999, a disc from 9.26 to 18.70 GM/c², 4,500 K. "As in the film" uses a spin of 0.6 and leaves out the colour and brightness shifts, as the film did.
- Other black holes: Cygnus X-1 (21.2 Suns), Sagittarius A* (4.30 million) and M87* (6.5 billion).
- Stars: Betelgeuse, VY Canis Majoris, Rigel, Arcturus, Sirius A and B, Proxima, TRAPPIST-1 and a neutron star (PSR J0030+0451). Planets: WASP-17 b, KELT-9 b, HD 189733 b, Luhman 16 B, K2-18 b, Kepler-22 b, TRAPPIST-1 e and 55 Cancri e. The source of each size is at the top of `js/swaps.js`.

### Satellites

Famous ones use SGP4 from orbits measured on 23 December 2026. Far from that day, only the slow drift caused by Earth's bulge is kept, and the page says that the place along the orbit is an estimate. The swarms are worked out on the graphics chip.

### Spacecraft

- **Paths.** `build/flights` asks JPL Horizons for each craft's place and speed and keeps only as many points as needed: 10,978 in all. Between two points the craft falls freely round the body that rules there (the Sun, a planet or our Moon), and a small smooth correction brings it exactly to the next point. That keeps to JPL's path within 15 km close to a planet, within 0.2% of the height farther out, and never more than 3,000 km off between the planets.
- **To rebuild them:** set `WORK` to a folder for downloads, then run in `build/flights`: `spans.py`, `make.py` with the names of the craft, `apollo.py 8 10 11 12 13 14 15 16 17`, `sizes.mjs`, `pack.py`, and `events.py ../../data/events/flights.json`. `check.mjs` compares the flybys with published distances. The words on the cards are in `words.py`, and the moments with their sources in `moments.json`.
- **Apollo.** Horizons has no paths for the crewed ships. They are worked out from the tables in NASA's "Apollo by the Numbers" (SP-4029): the state after the burn for the Moon, the heights and times at the Moon, the landing places and the return into the air. Between those the ship falls freely under the pull of the Earth, the Moon and the Sun. The page says so on their cards.
- **Climbs to space** are drawn, not measured: they start at the real pad and time, head the right way, and join the known path. Launches without a recorded path go up into an orbit with the right tilt.
- **After the end of a path** a craft like Voyager coasts on under the Sun's pull alone, and the page calls its place an estimate. Stretches still to come (Europa Clipper, JUICE, Lucy, Psyche and others) are JPL's plans, and are marked as planned.
- **Which way they point:** dish to the Earth, shield or panels to the Sun, or nose along the way, whichever suits the craft. They cast shadows on themselves and catch light from the planet beside them.
- **While distances are squeezed,** a craft near a planet keeps its true distance from it, and is squeezed like everything else farther out.
- **The bubble** is a shell at 120.5 AU. Its shape is known only where the Voyagers went through it, so it is drawn round. The Oort cloud's dots are scattered at random between 2,000 and 100,000 AU, because nobody has seen one.

### Comets and asteroids

- **Paths:** `build/visitors/make.py` asks JPL Horizons and shortens the paths like those of the spacecraft: 1,629 points in all. Horizons goes back to December 1599. Halley has an orbit of its own for each return, joined where it is farthest from the Sun. Apophis, 2001 WN5 and 2024 YR4 pass so close that the Earth's pull is followed.
- **Words, sizes and events** are in `build/visitors/words.py`, `pack.py` writes the two data files. Sizes, discoveries and close passes come from JPL's Small-Body Database.
- **In the page** they are craft like the others (`missions.js`), and `js/visitors.js` gives them a body and a tail. Bodies are made from the measured size and proportions, with drawn hills and craters. Ceres, Vesta, Eros, Bennu, Ryugu and comet 67P turn as measured (IAU).
- **Tails:** the length grows as the comet nears the Sun, starting from a typical length for each comet. The gas tail points straight away from the Sun, swept back a little by the comet's own speed against the solar wind (400 km/s). The dust tail falls behind on its way round, as grains do that sunlight pushes with half the strength of the Sun's pull.
- To rebuild them: set `WORK`, then run `make.py` and `pack.py` in `build/visitors`.

### Reading aloud

The card of facts is read with the device's own voice (`js/speech.js`), sentence by sentence, because some browsers fall silent after 15 seconds. Units are written out before they are spoken, the music goes far down meanwhile, and closing the card, muting or leaving the page stops it. Browsers inside other apps may have no voice: then there is no button, or the card says so.

### Links

Everything sits after the `#`. For example, `#earth-t20270802100700-n2650-e3310-d5200-g` is 2 August 2027, 10:07 UTC, 5,200 km above 26.5° N 33.1° E. The full list of letters is at the top of `js/link.js`.

## Where the data comes from

Everything here may be used on this free page. What each source allows beyond that, also in something that is sold, is listed in `data-guide.md`: "Which file comes from where" (every single file), "What each source allows", "The exact sentences" (the proof, word for word) and "Credits, word for word". A new source goes into all four, and into About; `build/sources.py` checks that. New sources are taken only if they allow commercial use. Credits that a licence asks for are in the About panel.

| What | Source |
|---|---|
| Planets, Sun, Moon | JPL DE440: `naif.jpl.nasa.gov/pub/naif/generic_kernels/spk/planets/de440.bsp` |
| Moons | JPL, same site, `spk/satellites/`: `mar099`, `jup365` (and `jup365_2200_2600`), `sat441xl` parts 1 and 2, `ura184` part 3, `nep097`, `plu060` |
| Spin, sizes, masses | `pck00011.tpc` and `gm_de440.tpc`, same site, `pck/` |
| Clock drift | Morrison, Stephenson, Hohenkerk and Zawilski (2020), and the IERS, packaged with the Python library Skyfield |
| Facts on the cards | NASA's planetary fact sheets (NSSDCA), NASA's pages, JPL |
| Famous places on Earth | Copernicus Sentinel-2 photos of 2023 and the Copernicus height map GLO-30, found through Element 84's Earth Search |
| Famous places on the Moon and Mars | Kaguya (ISAS/JAXA), LRO's narrow camera, SLDEM2015; Context Camera (Murray Lab), HRSC and MOLA, TES |
| Eclipse checks | NASA's catalogues by Espenak and Meeus: `eclipse.gsfc.nasa.gov/5MCSE/5MKSEcatalog.txt` and `5MCLE/5MKLEcatalog.txt` |
| The Moon | Colour: LRO, `svs.gsfc.nasa.gov/4720`. Heights: SLDEM2015 (`pds-geosciences.wustl.edu`), and LOLA near the poles |
| Mercury, Venus, Mars, Io, Europa, Ganymede, Callisto, Titan, Triton, Pluto, Charon, Phobos | US Geological Survey global mosaics and height maps (`planetarymaps.usgs.gov/mosaic`, also at `asc-pds-services.s3.us-west-2.amazonaws.com/mosaic`): MESSENGER, Magellan, Viking, MOLA, Voyager, Galileo, Cassini, New Horizons, Mars Express |
| Saturn's icy moons | Paul Schenk's Cassini maps, NASA photojournal PIA18434 to PIA18439 |
| Uranus' moons, Deimos | NASA 3D Resources on GitHub |
| Jupiter, Uranus, Neptune | Hubble's yearly maps, OPAL programme: `archive.stsci.edu/hlsps/opal` |
| Saturn, clouds of Venus, still clouds of Earth | Solar System Scope, CC BY 4.0 |
| Earth's ground, seasons, night lights | NASA Blue Marble and Black Marble (`assets.science.nasa.gov`) |
| Earth's heights and sea depths | NOAA ETOPO 2022: `www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022` |
| Sharp photos and heights of Earth, fetched by the page | Sentinel-2 cloudless 2016 by EOX, CC BY 4.0: `tiles.maps.eox.at`. Terrain Tiles: `registry.opendata.aws/terrain-tiles` |
| Sharp photos of Mars and the Moon, fetched by the page | `astro.arcgis.com/arcgis/rest/services/OnMars/CTX/MapServer` and `trek.nasa.gov/tiles/Moon/EQ/LRO_WAC_Mosaic_Global_303ppd_v02` |
| Sharp Mercury and Venus, fetched by the page | `trek.nasa.gov/tiles/Mercury/EQ/Mercury_MESSENGER_MDIS_Basemap_BDR_Mosaic_Global_166m` and `planetarymaps.usgs.gov/cgi-bin/mapserv`, map `venus_simp_cyl`, layer `MAGELLAN` |
| Fine heights of Mars | HRSC and MOLA blend v2, 200 m, CC BY-SA 3.0 IGO, US Geological Survey |
| Coasts, countries, cities | Natural Earth |
| Place names elsewhere | IAU Gazetteer of Planetary Nomenclature: `planetarynames.wr.usgs.gov` |
| Stars | HYG 4.1 by David Nash, CC BY-SA 4.0 |
| Milky Way | NASA Deep Star Maps 2020: `svs.gsfc.nasa.gov/4851` |
| Colours | Karkoschka 1998 (NASA PDS), and Madden and Kaltenegger 2018, CC BY 4.0 (Zenodo 3930987) |
| Rings | Saturn: Björn Jónsson, `bjj.mmedia.is/data/s_rings`. Uranus and Neptune: NASA's ring fact sheets |
| Cloud pictures | NOAA on Amazon's open data: `noaa-gmgsi-pds`, `noaa-cdr-gridsat-b1-pds`, `noaa-goes16` |
| Tropical storms | IBTrACS v04r01, `www.ncei.noaa.gov` |
| Quakes | US Geological Survey, `earthquake.usgs.gov/fdsnws/event/1/` |
| Historic quakes, tsunamis, eruptions | NOAA NCEI `www.ngdc.noaa.gov/hazel`, and the Smithsonian Global Volcanism Program. The Smithsonian's list of eruptions is the one source that asks for written permission if something is sold; NOAA's own list is the free substitute |
| Meteors in the air | NASA/JPL fireball list, `ssd-api.jpl.nasa.gov/fireball.api` |
| Meteor showers | International Meteor Organization calendars |
| Sunspots | Royal Greenwich Observatory, US Air Force and NOAA, gathered at `solarcyclescience.com`. The dates of the Sun's cycles: David Hathaway, "The Solar Cycle" (2015), CC BY 4.0, and NOAA for cycle 25 (`build/sun/cycles.json`) |
| Solar flares | NOAA GOES X-ray lists. Places on the Sun: NOAA until 2017, and the Heliophysics Events Knowledgebase (Lockheed Martin Solar and Astrophysics Laboratory). Classes before 1995 are rescaled to today's scale |
| Clouds of gas from the Sun | CDAW catalogue. Arrivals at Earth by Richardson and Cane, for 1859, 1972 and 1989 from published studies, named in `data/sunstorms.json` |
| Kp index | GFZ Potsdam, CC BY 4.0: `kp.gfz.de` |
| Satellites | CelesTrak |
| Spacecraft paths | JPL Horizons, `ssd.jpl.nasa.gov/api/horizons_file.api`, asked in December 2026 |
| Apollo flights | NASA SP-4029, "Apollo by the Numbers" by Richard Orloff |
| Launches, flybys and landings | NASA and its archives, Jonathan McDowell's launch catalogue (`planet4589.org`) and Wikipedia. Each source is in `build/flights/moments.json` |
| Spacecraft shapes | Built in code from published sizes and pictures. No finished models are used |
| Edge of the Sun's bubble | Where Voyager 1 and 2 crossed it (2012 and 2018), and IBEX |
| Mars dust | Montabone's daily maps from Mars Global Surveyor, and OpenMARS (Holmes and others), CC BY 4.0 |
| Moonquakes, flashes on the Moon | Nakamura's Apollo catalogue, NASA PDS; papers by Suggs, Madiedo and others |
| Events on other worlds | 81 numbered sources in `build/worlds/events.py` and `moon.py`: papers, NASA, ESA, ESO, observers' networks, Wikipedia |
| Far-off planets | NASA Exoplanet Archive |
| Stories of events | Our own words. Facts partly from Wikipedia (CC BY-SA 4.0) |
| Music | Kevin MacLeod, `incompetech.com`, CC BY 4.0: "Lightless Dawn", "Dreams Become Real" and "Frozen Star" |

Known gaps: some deaths and magnitudes in old records are uncertain, and the page leaves out what isn't recorded. Two very small solar eclipses of NASA's list (1639 and 1935) are missing. Parts of the moons of Uranus, and of Triton, Pluto, Charon and Deimos, have never been photographed well enough, so they are plain.

## How accurate it is

Checked against NASA's own software (SPICE) on 24 dates from 1550 to 2650, against NASA's eclipse catalogues, and against JPL Horizons. A rebuilt version should do at least as well.

| What | Largest error found |
|---|---|
| Sun, planets, Moon | 2 km |
| Pluto | 5 km |
| Most big moons | under 400 km |
| Mimas and Iapetus | about 1,000 km and 3,000 km |
| Direction of the poles and turn of the Sun, planets, Moon, Triton and Pluto | under 0.001° |
| Solar eclipses | 2,609 of 2,611 found, within 6 seconds |
| Lunar eclipses | all 2,650 found, within 19 seconds |
| Space station and Hubble on 22 December 2026 | 2 km and 0.1 km |
| Flybys against published distances | Voyager 2 at Neptune and New Horizons at Pluto within 20 km, most others within 500 km |
| Asteroids passing Earth: Apophis 2029, 2001 WN5 2028, 2024 YR4 2032, Bennu 2060 | 2, 8, 10 and 0 km from JPL's distances, at the same minute |
| Comets passing Earth: Halley 1910 and 2134, Swift–Tuttle 2126 | 1,300, 5,200 and 7,800 km from JPL's distances of 14 to 23 million km |
| Parker Solar Probe's closest pass, 24 December 2024 | 6.17 million km from the Sun's surface at 190.8 km/s (NASA: 6.1 million km and 192 km/s) |
| Apollo flights against JPL's paths of their upper stages | 1 to 5 km after the burn for the Moon |
| Raised ground against the measured heights | typically 45 to 90 m |
| Sky seen from the ground, against rays of light followed one by one | typically 9% in brightness, 3% in colour |
| Evening line seen from space, against the weather satellite Himawari-9 | **Wrong:** clouds with a Sun below 6° are 5 to 8 times too bright and orange instead of grey, the air above the sea half as bright as measured. Step 4 |
| Black holes against rays followed exactly | sky within about 0.05°, and the edge of the shadow right in 134 to 139 of 140 directions |

## Where it lives, and the limits there

- **Repository:** everything, including `build/` and `finest/`. GitHub allows 100 MB per file, and a GitHub Pages website may be up to 1 GB. The project is about 770 MB. Keep it under 1 GB in total, and save big files only once, when they are final, because every version stays in the history. The repository was set up anew on 30 December 2026 with its whole history and the original dates; commits have had new numbers since then, so numbers noted elsewhere before that day lead nowhere. Address of the website and name of the repository stayed the same.
- **GitHub Pages** serves a project from a folder below the address, so every path in the page is relative. It is switched on by hand under Settings, Pages: "Deploy from a branch", `main`, `/ (root)`, Save. Every push to `main` then brings the website up to date. New features and major changes are first shown under `/preview/`, as `CLAUDE.md` says. No accounts at other hosts are wanted.

## What other studios taught us

Read in December 2026, for looks, speed, building worlds and design. Official pages: [Polyphony Digital](https://www.polyphony.co.jp/publications/) (Gran Turismo 7, all talks as free downloads), [Asobo's terrain talk](https://www.asobostudio.com/news/asobo-gdc-2022) and the [developer documentation](https://docs.flightsimulator.com/msfs2024/) (Microsoft Flight Simulator), and Cloud Imperium's [monthly reports](https://robertsspaceindustries.com/en/comm-link?text=Monthly%20Report) (Star Citizen, which has published no papers or slides that could be found).

Ranked by relevance and feasibility together. Feasibility is meant for this website; most of it is easier in Unreal. **The formulas, settings and timings behind each line are in `research-notes.md`.**

**Who decided.** On 29 December 2026 the owner agreed to the haze, the tone mapping, the sunset band, loading by connection speed, and better models and materials for spacecraft. On 31 December they put everything into a new order, and asked for a band of sunset that comes out of the simulation by itself. About the rest they had said: "For techniques I wasn't so sure of what techniques you use to produce the best graphical results is up to your discretion." So the choices without "the owner" below are Claude's. They settle **how** a step is built. **Whether and when** still needs a yes for each step.

**The numbers under "Step"** are those of the new order; 1.14 means live since that version, to be rebuilt or carried over.

**How the choices were made,** in this order: measurements before inventions; the best picture on a fast computer, with a cheaper version for phones; no effect that breaks an even 240 pictures a second there (4.2 ms for everything); and nothing that would be a dead end for Unreal.

| # | Technique | Source | Relevance | Feasibility | Step | Decision |
|---|---|---|---|---|---|---|
| 1 | Haze as it was measured, instead of one formula | GT7: Realistic Real-time Sky Dome Rendering, GDC 2023 | High | High, tried | 1.14, 4 | **Yes**, the owner |
| 2 | Tone mapping that keeps bright colours, for ordinary and HDR screens | GT7: Driving Toward Reality, SIGGRAPH 2025, code under MIT | High | High, tried | 1.14, 2 | **Yes**, the owner |
| 3 | Load only what is seen, by measured speed of the connection and time per picture | Flight Simulator: Designing the Terrain System, GDC 2022; Xbox Wire, September 2024 | High | High | 2 | **Yes**, the owner |
| 4 | Fine ground chosen from the photo's own colours | Flight Simulator: Designing the Terrain System, GDC 2022 | High | High | 8 | Yes, the heart of step 8 |
| 5 | Stones and plants spread evenly, tinted by the photo, flat pictures far away | Flight Simulator: Designing the Terrain System, GDC 2022 | High | High | 8 | Yes, their number from measured maps (13) |
| 6 | Positions counted from the camera | Flight Simulator: Designing the Terrain System, GDC 2022 | High, for landing | High | 2 | Yes, nothing stands still without it |
| 7 | Weather described in layers | Flight Simulator: documentation, weather file properties | High | High | 5, 12 | Yes, the only description of weather from step 5 on |
| 8 | Shore, foam and flow from the distance to the water's edge | Flight Simulator: Designing the Terrain System, GDC 2022 | High | High | 7 | Yes |
| 9 | Eyes that adapt at two speeds | GT7: Driving Toward Reality, SIGGRAPH 2025; Star Citizen: report September 2019 | High | High | 2 | Yes, GT7's way: its numbers are published |
| 10 | One ray for air, fog, clouds and rain | Star Citizen: monthly report August 2019 | High | Medium | 5 | Yes, in flight and close to clouds, at half size first |
| 11 | Two kinds of clouds: near free from the ground, full in flight | GT7: Sky Dome Rendering, GDC 2023; Star Citizen: report September 2026 | High | Medium | 5 | Yes, both, and today's film from orbit |
| 12 | A sky that knows its clouds | Star Citizen: reports October 2024 and October 2026 | High | Medium | 5, 12 | Yes, fed by the satellite pictures |
| 13 | Ground that follows rules (climate, slope, soil) | Star Citizen: CitizenCon 2024 and 2025; Flight Simulator: documentation, biomes | High | Medium | 8 | Yes, but with measured maps where Star Citizen invents them |
| 14 | Large waves everywhere, ripples only where touched | Star Citizen: reports February 2019 and February 2023 | High | Medium | 7 | Yes. Ripples come with ships |
| 15 | Gas clouds carved from a rough shape | Star Citizen: reports March 2025 and May 2026 | Medium | High | 6 | Yes, one method for comets, ash and jets |
| 16 | Three kinds of shadow together | Flight Simulator: Designing the Terrain System, GDC 2022 | Medium | High | 3 | Yes |
| 17 | Map squares made of pieces with state and version | Flight Simulator: Designing the Terrain System, GDC 2022 | Medium | High | 2, 11 | Yes, from the first day of the new engine |
| 18 | Rough ground at any distance | GT7: Ray tracing and mesoscale materials, CEDEC+KYUSHU 2022 | Medium | High | 8 | Yes, for all fine ground |
| 19 | One colour from orbit to ground | Star Citizen: report September 2019 | Medium | High | 8 | Yes, as a rule: the photo alone decides the colour |
| 20 | Buildings from three simple rules | GT7: design variations for buildings, CEDEC 2019 | Medium | High | 10 | Yes. That step is planned with the owner first |
| 21 | Ridges kept when ground is simplified | GT7: procedural bootcamp, CEDEC 2022 | Medium | Medium | 8 | Yes, as a rule for 23: an error against the sky counts more |
| 22 | Reflections from very few rays | GT7: Rendering Technologies, SIGGRAPH 2023; Star Citizen: report May 2023 | Low until there are ships | Medium | 3 | Later, with ships. Until then what is on the screen, then a picture of the sky |
| 23 | Triangles that grow finer smoothly, worked out on the graphics card | [Concurrent Binary Trees for Large-Scale Game Components](https://arxiv.org/abs/2407.02215), Intel, High-Performance Graphics 2024, with [code](https://github.com/AnisB/large_cbt) to look at, not to copy (it names no licence) | High | Medium, needs the new engine | 2, 8 | Yes. No jumps between levels, and made for whole planets |

**What the choices mean, where a line is not enough:**

- **Stones where stones were measured (4, 5, 13).** Star Citizen's planets follow five invented maps. Ours can follow measured ones. For the Moon, the share of ground covered by rocks from NASA's Diviner instrument, 128 dots a degree or about 240 m a dot, from 70° south to 70° north ([Bandfield and others 2011](https://doi.org/10.1029/2011JE003866), [PDS](https://pds-geosciences.wustl.edu/missions/lro/diviner.htm)). For Mars, how thickly dust covers the ground ([Ruff and Christensen 2002](https://www.mars.asu.edu/~ruff/DCI/dci.html), 3.5 km a dot), how well the ground holds its warmth, which tells sand from rock ([TES](https://www.mars.asu.edu/data/tes_ti/)), and rocks larger than 15 cm from Viking ([Arizona State University](https://www.mars.asu.edu/data)). For Earth, the 846 ecoregions. Finer than these maps, slope and height decide. Found, but not yet downloaded or checked. About says which part is measured and which is spread by rule.
- **The photo keeps the colour (19).** Fine material only brings differences from its own mean, so nothing changes colour on the way down, and the measured brightness of a whole world stays as it is. The rule for airless ground (lunar-Lambert) stays for everything wider than a dot of the photo; GT7's formulas (18) take over below that.
- **Three kinds of clouds by distance (10, 11).** From orbit today's film with relief, lit by the sky of step 4. In flight one ray at half size. Standing on the ground GT7's whole sky, worked out in the background. Reusing earlier pictures, which made one developer's clouds three times as fast, comes last and only if no bright edges stay: Cloud Imperium was still removing them in summer 2026.
- **Air stays true to scale, in both looks.** The owner found it thin and was not sure whether accuracy or beauty should win. The sky of step 4 brings the full glow back without making the air taller. If it still looks thin in Cinematic then, taller air is one number and gets asked.
- **Eyes that adapt (9)** can be switched off, and rest in the view of the whole solar system, where brightness is a matter of reading the picture.

**Ways of working worth copying.** GT7: measure the real thing first (tracks by laser and drone, car paints by their colour). Invented tracks get a real place, a purpose for every building and a check of what may be built there; do the same for landing sites. Every step of making data gives the same result for the same input and is remembered by a fingerprint, so only what changed is made again. Flight Simulator: real data plus rules fills the gaps; expect data that is missing, wrong or clouded, and plan for its replacement; never edit the source data, lay changes over it. The 2020 version had many single activities that rarely felt connected (so says a review on Xbox's own site), and the 2024 one ties them together with a career; keep that in mind for tours and missions here.

**Physically based materials.** Vehicles were agreed by the owner (step 9); how is Claude's choice, and so is everything about ground.

| For | What | Source | Decision |
|---|---|---|---|
| Vehicles | Paint samples measured with two instruments, then fitted to the Disney (principled) model with the open renderer Mitsuba 3, about 20 seconds each. Four values matter most: base colour, metallic, roughness, clear coat | GT7: reproducing a car's material with a differentiable renderer, CEDEC 2023 | The four values, for every part of every craft. We have no samples to measure, so the values come from NASA's own table of spacecraft coatings, with some curves by wavelength ([RP-1121](https://ntrs.nasa.gov/citations/19840015630), Henninger 1984; opened and checked): white and black paints, anodised aluminium, bare metals, gold, foils and Kapton films. Example: the white paint Z-93 takes in 17% of sunlight |
| Vehicles | Flakes below, clear coat on top: two reflections | GT7: rendering techniques, CEDEC 2022 | Two reflections for solar cells: dark cell below, glass on top. Flakes only for invented ships |
| Vehicles | One layered material with wear for all ships; shared colour palettes instead of copies | Star Citizen: reports January 2022, February 2023, July 2019 | One shared set for all craft, from the first six on. Wear only where photos show it, and on invented ships |
| Vehicles | A full list of values for aircraft: clear coat, decals, dirt, ice, thin-film glass | Flight Simulator: documentation, material parameters | The checklist. From it now: flags and markings as decals (agencies' logos only with their permission), the blue-violet film on solar cells, glowing engine bells |
| Vehicles | Far away, bumps turn into roughness ([Toksvig 2004](https://developer.download.nvidia.com/whitepapers/2006/Mipmapping_Normal_Maps.pdf)) | Nvidia | For crinkled foil: it glints from afar and does not flicker |
| Vehicles | Corners that light hardly reaches (ambient occlusion) | Usual practice | Worked out once for each model by the script that converts it |
| Ground | Measure a real 3D bump model once; then, with the angle of view, tilt the normal, lower the roughness and raise the ambient occlusion. Shadow = clamp(N·L − α(1 − AO) + .5). Parallax mapping failed for grass and far away | GT7: ray tracing and mesoscale materials, CEDEC+KYUSHU 2022 | Yes: Moon dust, sand, gravel, lava |
| Ground | Fine detail scaled and blended to fit the large shapes; finished mixtures kept instead of mixed again | Star Citizen: reports April 2019, August 2024 | Yes, both. The finished mixture is kept for each square of ground |
| Both | How the formulas work, from light waves to GGX | Polyphony: introduction to microfacet BRDFs, CEDEC 2023 | GGX for everything that shines, as today |

**Other space simulators.** They solve the same problem: huge distances and tiny details in one picture.

| Paper or talk | What to take from it |
|---|---|
| [OpenSpace: A System for Astrographics](https://par.nsf.gov/servlets/purl/10200184), IEEE 2019 | The closest relative. What is looked at becomes the origin of all positions; worlds are described in files, apart from the program; sessions are recorded and played back (for guided tours) |
| [Dynamic Scene Graph](https://diglib.eg.org/handle/10.1111/cgf13202), EuroVis 2017 | The method behind that origin |
| [Globe Browsing](https://doi.org/10.1109/TVCG.2017.2743958), IEEE 2018 | Many maps on one globe, changing with time |
| [Gaia Sky](https://vcg.iwr.uni-heidelberg.de/static/publications/Sagrista2019gaiaSky.pdf), IEEE 2019 | The camera stays at zero, the universe moves. Stars loaded by brightness and distance |
| [A Scalable and Production Ready Sky and Atmosphere](https://sebh.github.io/publications/egsr2020.pdf), Epic Games, EGSR 2020 | The air used here: Rayleigh (gas), Mie (haze) and ozone |
| [Continuous World Generation in No Man's Sky](https://gdcvault.com/play/1024265/), GDC 2017 | From space to the ground without a break, by a small team. A video, not watched |

**Doesn't fit.** GT7's learned culling (worked out for fixed race tracks), its ready-made sky pictures (they leave out height) and its VR techniques. Flight Simulator's 2.5 petabytes in Microsoft's cloud, its machine learning that finds trees and buildings, and its airflow simulation, until something flies here.

## If it is rebuilt in Unreal Engine 5

The owner may do that later. **The file to give the new project first is `unreal-handover.md`:** open decisions, build order with a test for each step, numbers to set, and where everything lies. This chapter says what carries over, what Unreal does by itself, and where it will hurt. Checked against Unreal Engine 5.9 in December 2026.

| Part | In Unreal |
|---|---|
| Orbits, spins, moons, clock (`data/planets-*`, `moons`, `rotation`, `clock`; `js/ephemeris.js`, `js/time.js`) | **Carry over.** Same files, same sums, written again in C++. Check against the table under "How accurate it is" before anything is drawn |
| Eclipses, events, storms, quakes, launches, words on the cards (`data/`) | **Carry over** as they are |
| Paths of spacecraft and comets (`data/flights.json`, `visitors.json`; `js/flights.js`) | **Carry over** |
| Maps and heights (`maps/`, `finest/`, `places/`) | **Carry over the sources and scripts** in `build/`, not the packed files. Unreal wants its own formats, and there is no limit of 1 GB |
| Exact shadows of eclipses and rings, black holes, northern lights, matched colours | **Carry over the formulas.** They become materials |
| Air | Built in (Sky Atmosphere, from the ground to space), but for one world at a time. Take over our values per world, with the measured haze. All other worlds in the picture need our own air |
| Clouds and fog | Built in (Volumetric Cloud). Ours only decides where clouds are |
| Ground, stones, shadows, bounce light, reflections, HDR, upscaling | Built in (Nanite, Virtual Shadow Maps, Lumen, hardware ray tracing) |
| Sharp ground while zooming in | Cesium for Unreal streams Earth, the Moon and Mars. Ask before opening an account |
| Feel of the controls | Carry over the measured numbers from "Getting around" and `js/feel.js` |
| Panels, timeline, look | Build again, after "How it looks" |

**Where it will hurt**
- **Version 6 is coming.** Epic has announced it without Blueprints and without today's Actors, first for trying at the end of 2027. So everything that calculates belongs in plain C++ that knows nothing of Unreal.
- **One atmosphere, one direction of sunlight.** Unreal has one of each for the whole picture. Right for the world the camera is at, wrong for every other planet in view: those need light and air in their own material.
- **Size of space.** Unreal's largest world is 88 million km. The Earth is 150 million km from the Sun. So positions stay in our own double precision, and the world is moved so that the camera is at its middle. Far worlds are drawn nearer and smaller, or in slices, as here.
- **Brightness.** Here white paper in the Sun is 1 on every world. Unreal works in real units (lux). Decide on one before the first planet, or every exposure has to be done twice.
- **Axes.** Unreal counts in centimetres, z up, left-handed. Here it is kilometres, z to ecliptic north, right-handed. Convert in one place only.
- **Time.** Dates before 1582, leap seconds and delta T are solved in `js/time.js`. Do not trust a ready-made calendar.
- **It is no longer a website.** People download it, and phones are out. The browser version of 5.9 is experimental and leaves out Nanite, virtual shadow maps and ray tracing.

**From GT7's makers, for a bigger team or many models:** keep models in USD, an open format that Unreal reads as well, and let later changes lie in layers over the original instead of altering it. They moved over in small parts and kept the old way working meanwhile.

**Order that worked here, and should again:** numbers first (orbits checked against NASA), then one world that looks right from near and far, then the camera and controls, then time and events, and only then more worlds and effects. Unreal has an experimental link (MCP) through which Claude can work in the editor on the owner's own computer.

**Photos (the owner, 29 December 2026):** as many as possible go into the program's own files. No rented servers at first. Room they need, land only for Earth, packed as WebP (estimated from 16 squares each):

| | Whole world | Sharper | Sharpest |
|---|---|---|---|
| Earth | 38 m a dot, 13 GB | 19 m, 46 GB | 10 m, 144 GB |
| Mars | 20 m, 25 GB | 10 m, 142 GB | 5 m, 322 GB |
| Moon, Mercury, Venus | all there is, about 20 GB | | |

Suggested: the first column, and full sharpness only where people land. A hundred areas of 100 × 100 km add 1 GB for Earth and 2 for Mars, about 60 GB in all, without heights. The files have to be unpacked while flying, as the web page does it: ready-made textures (half a byte a dot) need five to twelve times as much. The sharpest set could be a download of its own.

**Rules for sources there (the owner, 29 December 2026):** free ones first, paid ones later, those that need a permission last. For whoever collects them, above all an AI:

1. **Order.** Public domain (most of NASA, USGS and NOAA), then free with a credit (CC BY, MIT), then "share alike" (CC BY-SA), then paid, and last on request.
2. **Proof before the download.** Open the source's own page and copy the exact sentence that allows commercial use ("public domain" counts), with its link and the day. No such sentence, no download. Never go by memory, by a search result or by another website.
3. **One line for each file, at once:** maker, link, licence, that sentence, what was changed, the wording of the credit. Keep a copy of the licence page.
4. **Not taken:** "non-commercial", "research only", no terms at all, and things a page passes on without having made them.
5. **Code and texts are sources too.** Borrowed code keeps its author's notice. Texts are written in own words, from a named source.
6. **Names and looks** from films and games, and **logos** of agencies and companies, only after their owner has said yes. Naming them as a fact is fine: "Voyager 2, NASA".
7. **A small program checks** that every file has its line, before every change goes online (here: `build/sources.py`). The credits screen is made from the same list.
8. **The sentences are looked up again** with every major update: a program opens every page and searches for the exact words (here: `python build/sources.py --pages`). The owner hears what has changed.

**How to read our files there:** `data-guide.md` describes every one of them, with formulas, a reader in Python to translate, values to check it against, a chapter on Unreal's axes and picture formats, and what each source allows if the new project is sold.

## Decisions and why

| Decision | Why |
|---|---|
| DE440 for the planets | The most accurate orbits there are for these centuries, and accuracy comes first |
| Three.js in a web page | Runs on phones and computers without installing anything |
| Clouds only where satellites saw them | Clouds that aren't real were misleading. "Always" stays available for looks |
| Famous satellites on, swarms off | Thousands of dots would hide everything else |
| Long lists are shown in full | The owner finds a button that only expands a list annoying |
| Historic weather now, live and forecast weather later | Records can be saved with the page. Live data adds complexity and is to be discussed first |
| Music by Kevin MacLeod | Free to use with a credit, and it fits |
| Gargantua keeps its name and its look from the film | The owner's choice, 29 December 2026. What that needs if anything is sold: `data-guide.md`, "What each source allows" |
| Eight rules for sources, and a program that checks them | The owner had the rules written for a later project applied here too (29 December 2026). They stand in `CLAUDE.md`. Reason: about ten sources had been missing, and two lists were in use for five days before their licence was read |
| Only sources that allow commercial use | The owner's wish of 29 December 2026. The dates of the Sun's cycles (SILSO) and the storm index Dst (Kyoto) did not allow it and were replaced that day. The Smithsonian's eruptions stay while permission is asked for |
| Raised ground and heavy light only on High and Best | Phones stay smooth, and a good computer still gets a stunning picture |
| The finest maps in their own folder | The page can do without them, so Low never fetches them |
| GitHub Pages for the website | The owner wants one account for everything, and no Cloudflare or Netlify |
| Real distances and sizes at first | The owner's choice. Squeezing them stays available under Layers |
| Controls copied from the globe of Google Maps, but no top speed for a flick | Known to everyone, and measured instead of guessed. The top speed is the one thing the owner did not want |
| Cinematic is the look at first, Natural beside it | The owner wants film-like beauty; the measured colours stay one tap away |
| Planets are never cut off on arrival | The owner turned down a sketch in which they were |
| Techniques for the best picture are Claude's choice | The owner's words on 29 December 2026. The choices and their reasons are under "What other studios taught us" |
| Measured maps decide where stones, dust and sand lie | Star Citizen has to invent them, for real worlds they exist. Accuracy comes first |
| Air true to scale in both looks | Accuracy first. Taller air can still be asked for after step 4 |
| The owner's order of 13 steps: foundations, then what depends on them, then features | Asked for on 31 December 2026. The sky had been worked on before the engine it would have to be rebuilt on, and things had been built that nobody had approved |
| Simulate first, references for every feature, art last | The owner, 31 December 2026. "How every step goes" says how |
| The sky is rebuilt in step 4 instead of being patched now | The owner's wish. A patch on today's engine would be thrown away with it |
| A changelog with versions | The owner's idea, 31 December 2026. It takes the place of the list of stages that stood here |
| The owner is the author of every commit, Claude the co-author | The owner's wish, 30 December 2026. The website and `README.md` say "by WintorOperator" too |
| No links to chats in commits, pull requests or files | The owner's strong rule, 30 December 2026: the repository is public, the chats are not |
| Documents change in the same commit as the feature or source | Asked for by the owner, 30 December 2026. The list of what to update when is in `CLAUDE.md`, "The documents move along" |
| A new engine only after a test page on the owner's own computer | It costs the most of all steps, and only their graphics card can say whether it is worth it |
| Three.js's new engine is recommended over Babylon.js | It keeps the most of what works, and brings bounced light, reflections and HDR. Compared in `research-notes.md`, chapter 24 |

## Lessons from the first build

### What the owner noticed

- Live weather, comets and asteroids were built after an offer that had not been answered. The weather had to come out again, the comets were allowed to stay. Wait for a clear yes before building anything new.
- A click that flies off at once is too much. Select first, travel on a second click.
- One panel for everything is too much, too. Sound has to be one click away, layers beside the picture, and graphics on their own.
- Zooming that is too gentle feels broken. So does a camera that leans by itself while zooming in.
- **A drag that comes to a stop, wobbles or runs away breaks the spell.** Turning has to go on for ever in every direction. Sideways must never climb or sink, up and down must never drift.
- Pictures that come slower the closer you zoom in are jarring. Speed up close matters more than the last bit of sharpness while moving.
- A swipe must never invert. The same swipe has to turn the view the same way wherever it begins. For a while a swipe that began on the far half of the orbits turned the wide view the other way, to follow the half under the finger. That felt broken: "Rotation is also sometimes inverted."
- Opening facts, layers or any other panel never moves the picture. They lie on top of it, and only names keep clear of them. The picture used to slide into the space that was left; the owner did not want that. So on a phone a tall card can cover the world it is about.
- Every satellite that is drawn has a name, for as long as there is room. Where there is none, pointing at the dot or tapping it brings the name up. A limit on the number of names leaves dots that nobody can explain.
- Clouds that never move look wrong. Better none than made-up ones.
- A telescope that floats in black space is not immersive. It has to stand somewhere, under a sky.
- Auroras every single night look wrong, even if a faint ring is really there. Keep quiet nights faint, and as eyes see them, not cameras.
- Pausing must not change the zoom of the timeline.
- "1.2 times stronger" says nothing to anyone. "One click takes you 160 km closer" does. Explain steps, sizes and speeds in real units.
- Guessing a feeling took three rounds (zoom steps of 1.75, 1.2 and 1.09), and none felt right. Measuring an app the owner likes took one. Its step, 1.19, is almost the second guess: the feel lies in how a zoom eases in and a turn fades out, not in one number. Ask early which app feels right.
- Do not hide clever behaviour. Zooming used to speed up with fast scrolling; the owner had never been told, and it only made the wheel hard to learn.
- Settings the owner can turn themselves (sliders) settle questions of taste faster than new versions.
- Previews are for looking at, so a yes to merging is not a yes to taking them down.
- While a plan is being discussed, "I agree" and "let's do this first" are about the plan. A new sky was built on such words, and the owner had thought we were writing documents. Before the first line of code, ask: build it now, or only plan it?
- Explanations of GitHub, branches or cloud sessions in technical words don't help, and one word for several things ("project") confuses everybody. What worked: a table that sets the unknown beside something familiar, one example to open, and the exact place to click.

- **An effect set by eye shows.** The band of sunset was laid on clouds only, with a strength tuned against one photo. The owner saw at once that it was missing on land and in the air, looked exaggerated, and felt like an afterthought. A satellite's measurements proved them right. Let the simulation produce it, or leave it out.
- **Order matters.** Working on the sky before the engine it stands on meant doing it twice. Ask of every step: what does it stand on, and is that finished?

### Data

- Every map has its own starting longitude and direction. Check each against known landmarks, and check heights against colours. Charon's heights were half a turn off at first.
- Relief maps hold the lean of the ground, which points down the slope.
- A height file may count in half metres. It says so itself (`scales` in rasterio), but only if one asks. Mercury's hills and basins stood twice as high as they should until 29 December 2026, although the relief maps had the right scale. Compare the lowest and the highest point of every world with published ones, and heights with slopes.
- The hours a cloud from the Sun took were counted to the deepest point of the storm instead of to its arrival: 78 hours for March 1989 instead of 54. Two moments that lie close together need two columns.
- A list of sources written from memory has holes. Tracing every file back through its script found about ten that were missing, a borrowed function without its licence, and a table of Io's volcanoes without any source, with four of ten in the wrong place.
- A program that checks beats a rule that is only written down. `build/sources.py` found a stray file, five names missing in the ready-made credits, and two credits that a careless copy had just wiped out, all within its first minutes.
- Read the licence on the source's own page before using a list. "Free to download" can still mean "not for anything that is sold".
- Count what a list ought to hold. Every fifth full or new Moon was missing for days, because the mean new Moon was half a day off and the search looked too close around it. A year has 24 or 25.
- Cities far apart may share a name. Keeping only the first of each once left Los Angeles in Chile and Sydney in Canada.
- Pluto's great ice plain is flat, but its height map shows 100 to 200 m of noise there. Smooth the plain and keep the ice mountains.
- Under Venus' clouds light comes from all sides, so nothing casts a shadow.
- A coarse cloud film has no eye in its hurricanes. Say so.
- NASA's printed Apollo tables hold two misprints. Apollo 8's entry at 179.89° W is really 177.6° E, and the latitude where Apollo 13 left the Earth is −8.86°, not −3.86°. The paths only meet the Moon with the right numbers.
- Records on the cards get broken. In October 2026 Perseverance overtook Opportunity as the vehicle that has driven farthest on another world. Check such lines against the agencies' news before each release.
- Horizons numbers that took some finding: the upper stages of Apollo 8, 10, 11 and 12 are −399080, −399100, −399110 and −399120. The rest are in `build/flights/spans.py`.

### Code

- **A jerk right over a pole.** A drag across a pole could turn the picture by 13 to 26° at once: 13 to 30 times in a million random moves, also in slow drags when the picture was still straightening itself. Two causes in `js/view.js`: `#carry` pulled the held spot back under the finger, and `straighten` corrected angles that the hand had just made, both without a limit. Now the pull has a limit for turning (`WHIRL`), and a hand that drags ends the straightening, which fades out. Merged on 30 December 2026: none left in ten million random moves.
- A picture that has been handed to the graphics chip and closed reports a width of 0. Remember the width yourself.
- In GLSL, `cast` and `out` are reserved words, `smoothstep` needs its edges in rising order, and a uniform must have the same type in the vertex and the fragment part.
- Each of two fingers reports its own move. Wait for both before deciding whether they lean or pinch the view.
- Glows are added on top of the finished picture, so they shine through everything unless they are told what stands in front. A comet's glow and tails check the same list of worlds as the orbit lines (`trailShared` in `js/stage.js`).
- What nobody sees can still cost everything. Clouds that faded by a share of what was left never reached 0, so 3D clouds were worked out for every dot all the way down to the ground, forty times the work of the rest.
- A function that hands back a small list for every point of a mesh is slow: 13,000 lists per square. Fill the whole mesh in one go.
- Changing the size of the drawing wipes the screen. Done after a picture, it shows as a black flash, and it happened whenever the page changed its sharpness to keep movement smooth. `picture.resize` therefore only notes the new size, and `picture.fit` applies it right before the next picture. Since then sharpness changes without any change of size.
- Keeping the grabbed spot exactly under the pointer throws the view about near the edge of the globe and near the poles. So a sideways drag only turns the globe and an upright one only tips it.
- Working out a turn from where the pointer is, instead of how far it moved, runs into a wall past the edge of the globe. So does counting in latitude, at the poles.
- A camera whose height follows the ground under the middle of the picture bobs up and down over every ridge.
- A key that repeats must not repeat a step: 30 zoom steps a second went from 60,000 km to the ground in one second.
- A button keeps the keyboard after a click. Without letting go of it (`blur`), the space bar presses it again and the arrow keys do nothing.
- Mouse wheels with clicks send equal big steps, and touchpads send streams of small ones. Tell them apart.
- Long lines are fine, but a comment before code on the same line swallows the code.
- Flying to a launch takes the camera a few seconds. Hold the clock until it is there, or the rocket has gone.
- A trail drawn in space slides off its launch pad as the Earth turns. For the first hours, carry it round with the ground.
- Keep drawing only while something moves, to save battery. Anything that arrives late, such as a map tile, has to wake the page.
- A ration of work per picture has to follow the time a picture has. One made for 60 pictures a second is four times too big at 240, and shows as short dips.
- Glows, discs and rings belong to a world when the camera frames it. The black hole's disc was cut off until it was counted in.
- **What a commit message carries along.** Tools add lines of their own. Links to chats got into commit messages that way, unnoticed for days. Taking such lines out later means writing the whole history anew, and a new repository as well. Read one finished commit message as a stranger would before the first push.
- To move a repository with everything in it: push all branches to a new, empty one (same hash type, SHA-1), test its website there, then swap the names. Dates, authors and the website's address stay; deployments, Activity and settings don't come along.
- GitHub Pages sometimes answers 404 or 503 for a minute after a push, and once got stuck until the next one. Compare each file with the project before calling a preview ready.

### Testing

- **The tests are in `tests/`** since 30 December 2026: eleven programs, put together from about 30 that had been written beside the project. `node tests/run.mjs --quick` takes 2 minutes, everything 20. They bring their own server and browser, always see the sky of the same moment, and ask no other website.
- **A check from one side is no check of the other.** The new sky was held against rays of light as seen from the ground, and passed. Nobody had measured the view from space, where it was 5 to 8 times wrong. For everything that is drawn there is a measurement somewhere: weather satellites give theirs away in raw numbers.
- **Test the tests.** Seven copies of the page were broken on purpose, and each was caught. An old program had been testing an old copy of the camera for three days without anybody noticing, because it had the path of that copy written into it.
- **Previews can break by themselves.** Two of them, `family-box` and `smooth-controls`, did not start any more after the new camera was merged on 28 December: they borrowed the real page's newer code, which expected a panel they do not have. Found a day later, by chance. New previews carry all of their own code since then, and all of them are opened after a merge. Six older ones still borrowed most files; when the new sky was about to go live, the Earth of `camera-look` lost its air in the test. Since 31 December every one of them has its own copy of everything in `js/` except `far-worker.js`.
- Controls can be tested at full speed without a graphics card: put `solar.picture.draw = () => {}` in the page first. Measure what a hand would feel: does it go on, at an even speed, only the way it is dragged, and does the ground stay under the pointer? Old faults only showed in long drags, at the poles, on worlds with rings and over mountains.
- Speed without a graphics card: time the processor's work per picture during a zoom, and count how many looks at a map each picture asks of the graphics chip. Times of drawing in software only serve to compare before and after. Paint the ground white and count dots that aren't, to find gaps while moving.
- Use it as a person would: taps, drags, pinches, wheel, keys, dates, events and links, at 360, 412 and 1280 px wide, on every graphics setting.
- Look at pictures of every world, near and far, by day and by night, and on dates with famous events (28 August 2005 for Katrina, 24 October 2014 for sunspots, 2 August 2027 for a total eclipse).
- Compare numbers with JPL's own after every change to the astronomy.
- To measure another website's controls, use the real page: send wheel steps, drags and flicks of known size, and read the result from its address or from a film of the screen. Google Maps shows a flat map instead of its globe when it finds no graphics card.
- For use without internet: visit once, stop the server, open again. Then keep everything and stop the server halfway, change a file and its line in the list, and switch it off again.
- A computer without a graphics card can still draw the page, slowly, with Chromium's options `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`. Speed can only be judged on real phones and computers, and the sounds only by ear.

## What needs a yes first

**Approved so far:** `CLAUDE.md`, `README.md`, the public repository and GitHub Pages (24 December 2026). Photos from EOX, heights from Amazon's open data, photos of Mars from Esri, of the Moon and Mercury from NASA, and the radar map of Venus from the US Geological Survey (25 December 2026). The owner's own order of 13 steps, as a plan only (31 December 2026; it takes the place of the order of 28 December). `data-guide.md` (29 December 2026). The tests in the repository, the repair above the poles on the website, and the new authors and history of the repository (30 December 2026). What the owner said about sky, ground, spacecraft and streaming on 29 December 2026 was for the plan as well, not a yes to building. On the same day they left the choice of techniques to Claude: which method a step uses need not be asked any more, whether to build it does.

**Still to be asked, each on its own:** building any of the steps, merging a preview, taking a preview down, live weather and other live data, forecasts and future projections, any other outside service or account, materials from outside (such as Poly Haven or ambientCG), and removing anything that can't be brought back.

No personal details go into any file, because a public repository can be read by anyone.
