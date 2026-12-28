# Solar System Simulation: the plan

This file holds everything needed to build the project again from nothing: what was asked for, what was decided, where every number comes from, how each part works, and what went wrong on the way. It can be given to Claude as it is.

State of the project on 24 December 2026: everything that draws the solar system is finished, up to and including launches and missions, and the page opens without internet. The website is at https://wintoroperator.github.io/solar-system-simulation/. What comes next is under "Later".

## How to use this file

1. Start a new session with Claude in an empty folder or repository, and attach this file.
2. Say: "Build this project by following plan.md. Do one stage at a time. After each stage show me a page I can open, and a short list of what is done and what is next, with an estimate of when it will be ready."
3. Claude needs internet access to the addresses under "Where the data comes from", Python 3, Node, ffmpeg, a browser that can draw WebGL for tests, and about 40 GB of free disk for downloads. The downloads are never saved in the repository.

If only the page needs changing, skip the downloads. `data/`, `maps/` and `finest/` already hold the finished results, and `build/` holds the scripts that made them.

## The idea

An accurate, educational and beautiful 3D solar system that runs in a web browser, on a phone or a computer. A timeline drives everything. It opens at the present moment, and every world is where it really is, turned the right way and lit from the right side.

It is for families, curious people and anyone learning about space.

### Rules that come before everything else

- **Accuracy is paramount.** Positions, dates, names, sizes and events come from published records, never from memory or guesswork.
- **Say what isn't real.** Anything drawn, borrowed, estimated or made up is named in the About panel, in plain words.
- **Nothing invented on the ground.** Mountains and craters are never exaggerated, and no detail is added that wasn't measured. The one exception is the fine fluff on close-up clouds.
- **One wording for everyone.** No switch between a children's and a technical version. The text sits in between: short sentences, everyday words, real numbers.
- **It should look stunning** as well as be right.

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
- A link for donations, on Ko-fi. The address is a placeholder until the owner gives the final one. It stands in `index.html` (About), `README.md` and `.github/FUNDING.yml` (the Sponsor button on GitHub).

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

Beside it stands the **look**. Cinematic (the default) develops the picture like film: a longer exposure, deeper shadows, highlights that melt into white, slightly darker corners, and a colour mood for each world. Natural leaves the measured colours alone and only exposes them brighter than before. The worlds, their light and their shadows are the same in both. The view from the ground on Earth has neither: it stays matched to the human eye.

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
| `js/` | 42 modules: `time` `ephemeris` `events` `timeline` (when and where), `stage` `worlds` `globe` `land` `banks` `air` `ground` `shaders` `render` `graphics` (drawing), `view` `feel` `horizon` `labels` `panels` `link` `main` (handling), `weather` `storms` `nature` `aurora` `satellites` (Earth), `sunlife` `elsewhere` (Sun and other worlds), `flights` `missions` `models` `edges` `visitors` (spacecraft, comets and the far edge), `keep` (use without internet), `swaps` `hole` `portraits` (stand-ins), `sound` |
| `data/` | Orbits, spins, names, stars, spacecraft paths, events and records, 15 MB |
| `maps/` | Pictures of the worlds and the cloud films, 231 MB |
| `places/` | Close-ups of twelve famous places, for High and Best. `places/index.json` lists them |
| `finest/` | The biggest maps, 420 MB. Medium and High use them too. The page works without them |
| `audio/` | Three pieces of music and their credits, 11 MB |
| `offline.js`, `offline.json` | Opening without internet: the service worker, and the list of all files |
| `manifest.json`, `icon-192.png`, `icon-512.png` | What a phone needs to put the page among its apps |
| `CLAUDE.md`, `README.md`, `pictures/` | Rules for working on the project, and the introduction on GitHub with its pictures |
| `build/` | Python and Node scripts that made `data/`, `maps/` and `finest/`. Not needed to run the page |

### Without internet

The page keeps its own files on the device, so that it opens without a connection. This works on its own address, or on `localhost`. Inside another page's frame it switches itself off, and the switch and the paragraph about it disappear.

- After the first visit, 26 MB are kept: the code, all records and the smallest map of every world. From then on every map that was seen is kept too.
- The switch "Keep everything on this device" under Settings fetches the rest: 267 MB, or 457 MB on Best, with a running count. It carries on after a break and stops when the device is full. Switching it off frees the room.
- `offline.json` lists every file with its size and a fingerprint of what is in it. **Run `python build/offline/list.py` after every change to the page**, or visitors keep the old version for use without internet.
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
- **Air** follows Hillaire 2020, with three small tables per world (sunlight left at each height, light scattered many times, daylight from the whole sky). Earth, Mars, Venus, Titan and Pluto have it. It gives blue days, orange sunsets and a glowing edge.
- **Eclipses and ring shadows** are worked out exactly: for each spot, how much of the Sun's disc is covered.
- **Raised ground** (High and Best): relief maps say how steep the ground is, and a small measured map (1024 × 512) says how high it is. The graphics chip combines both into heights, once for the world and again, finer, for each patch in view. The same heights decide where sunlight reaches, how much sky each spot sees, and how much light the slopes around it throw back. Shadows have soft edges that match the Sun's real width in that sky.
- **Clouds close up** (Best): the line of sight is followed down through the cloud, and from each step another towards the Sun. Tops stand as high as their temperature says. This happens in a picture of its own (`js/banks.js`) with half as many dots each way and never more than 900,000, which is then laid over the ground together with the clouds' shadows and the sunbeams between them.
- **Sharpening at rest** (Best): up to 64 pictures, each shifted by part of a dot, are averaged.
- **Finishing** (`develop` in `js/shaders.js`, chosen by `grade()` in `js/render.js`): lens glow from six ever smaller copies of the picture, then one of two ways to develop it. Natural: 5% glow, 1.3 times the exposure, a touch more contrast, and highlights rolled off so that colours stay true. Cinematic: 8.5% glow, 1.5 times the exposure, more contrast, and the world's mood from `MOOD` in `js/graphics.js`: what tints its shadows, what tints its light, and how much less light a very bright one needs. Going from one to the other takes about two seconds.
- **Black space.** Beside a sunlit world the Milky Way is drawn at a third of its strength, because no camera would catch it there (`faintly` in `js/stage.js`). Far out it comes back.

### Sharp Earth, Mars, Moon, Mercury and Venus, fetched while zooming in

- `js/far.js` asks, `js/far-worker.js` fetches and prepares, several at a time beside the page. These are deeper levels of the same squares: colours from level 6 to 11 (9.5 m a dot), heights from 6 to 10. Medium, High and Best use them. `FAR` in `js/far.js` lists the levels for each world.
- Mars: the Context Camera mosaic beta01 of the Murray Lab, by way of Esri (`OnMars/CTX`), free for all purposes with credit. Level L is their zoom L + 1, four squares of 512 dots to one of ours, down to 5 m a dot. About 3% is missing, in strips. It is evened out round grey 131, so its contrast has to be made much stronger.
- The Moon: the LRO Wide Angle Camera mosaic from NASA's Moon Trek, zoom L + 2, down to 83 m a dot. It was taken in low sunlight. Only what is finer than our own map (level 6 there, 333 m) is taken from it. That leaves out the big shadows, which would otherwise point the wrong way.
- Mercury: the MESSENGER map of 166 m from the same service, zoom L + 2, down to 234 m a dot, treated like the Moon.
- Venus, only under the clouds: Magellan's left-looking radar map of 75 m from the US Geological Survey's map server, which draws any part on request, so one request is one of our squares. About 8% is missing. Our own map of Venus is the radar's brightness to the power of 3.3, and the fetched squares have to follow the same rule, or everything bright gets a glow.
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

- Closest approach depends on how sharp the maps are, about 100 km above the Moon on Best. It goes by the maps a world will get, not by what has loaded: links to close-ups once opened too far away because of that.
- It moves round the spot it looks at up to 80 degrees close to the ground, less from farther out, and not at all from beyond about 12 radii. Whatever is leant beyond that turns the camera itself (`pitch` in `js/view.js`), up to straight up.
- One wheel click changes the distance by a factor of 1.75. Touchpads and pinches are followed directly.
- Zooming in: a world within 28 px of the pointer, or 34 px of the middle of two fingers, takes over. Zooming out: a planet gives way to the Sun at 1.3 times its distance from the Sun, a moon to its planet at 2.6 times the size of its orbit.
- Flights use the smooth path of van Wijk and Nuij 2003.
- **Framing and flights.** `framing()` gives the distance at which a world is whole, `welcome()` the place to look from. `inset` is what the bars take; `top` is less on a wide screen, because its middle has no title. Flights run in `#fly()`: `glide()` is the zoom and pan, `rounded()` gives a swing round the same world its own time, `away()` is the pace, and `turning()` finds the turn from the first attitude to the last. `speed` remembers the motion that a new flight takes over.
- **Turning.** Every drag, glide and key ends in `#roll(right, up)` in `view.js`: a real rotation, so it has no end and no special places. Sideways goes about the upright axis (`#upright`): the world's own pole; for a world with rings straight up from the planets' plane, as it is first shown; or the upright of the screen after the picture was twisted by hand. Within about 24 degrees of a pole that hands over smoothly to rolling freely (`#firm`), closer still to the pole when near the ground. `#follow` turns pixels into angles: exact up to .65 of the disc's radius, and the same speed from there on, off the globe too.
- **Over rugged ground** (`#level`, `#sight`) the height of the camera is frozen during a drag. A moment after it ends, the spot it looks at is found anew along the line of sight, without moving the camera.
- What starts or stops by itself does so softly: arrow keys, the compass, the end of a pinch, the timeline. On Low, which draws 30 pictures a second to save battery, the limit is lifted while anything moves by hand.

### The view from the ground

- `horizon.js` holds the numbers: where a spot on the ground is, how high and in which direction things stand, when they rise and set, when they can next be seen well, and which city to watch an event from. `ground.js` draws the sky and the land. `view.js` turns the eyes and the telescope.
- Heights and directions agree with JPL Horizons to within 0.012° for everything above the horizon (checked for the Sun, the Moon and four planets, from four cities on four dates). The air lifts what stands low by up to half a degree (Sæmundsson 1986) and squashes a setting Sun.
- **Sky:** the whole dome is worked out into a picture of 256 × 128 dots whenever the Sun or the Moon has moved, with the same air as the globe seen from space. Deep twilight comes from measurements, because light that has been scattered many times is missing from the sums. Moonlight lights the sky as well, about 400,000 times weaker than sunlight.
- **Eyes:** a moonless night is some ten million times darker than day. The picture opens up as eyes do, but not all the way, so night still looks like night. In the telescope the eye settles on what it looks at: beside a bright Moon the sky turns black. How many stars show follows from the brightness of the sky.
- **Eclipses:** for each spot in the air it is worked out how much of the Sun the Moon hides there, so the sky darkens towards the shadow and a ring of light stays along the horizon.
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

- Sunspot groups are placed from daily records. The arrangement of spots inside a group is drawn. The page also holds 1,385 flares (since 1976), 1,036 clouds of gas and 39 famous storms. Outside the records, the same part of another 11-year cycle is borrowed.
- Close up the gas boils in cells about 1,000 km wide, their real size and speed on the page's clock, with arches over large groups. Nothing on the page moves on its own time: when the owner watched in real time, sped-up movement looked wrong.
- Clouds of gas leave at their recorded speed, are dragged towards the speed of the solar wind, and reach Earth at the recorded hour, where they set off auroras.
- Auroras: two ovals round the magnetic poles (IGRF), sized by the Kp index. Faint on most nights, bright and wide only in magnetic storms.
  - Brightness follows the classes observers use, from about 2 thousand rayleighs on a quiet night to more than 100 in a great storm. It is shown the way eyes used to the dark see it: 1 thousand looks like the Milky Way, and each tenfold step looks about four times as bright.
  - Eyes see no colour in faint light, so quiet nights are almost grey. Green comes with livelier nights, red and purple edges only with great storms. Photos look brighter and greener.
  - The curtains are drawn, because nobody records their shapes. They are thin folded sheets, added up exactly along each line of sight, so that they stay sharp with few steps.
  - They sway, ripple and shimmer on the page's clock, at the speed of real ones: folds drift at some hundred metres a second, rays run along at a few kilometres a second, faster in storms. When time runs faster they speed up too, to 40 times at most. For people who ask their device for calm movement they hold still.

### Keeping it fast

Everything here serves one aim: the closer you come, the less may be wasted, and no single picture may have much more to do than the others.

- **Squares of ground** (`js/globe.js`): every square that is complete, with colours, hills and shadows, is shown at once. Where one is still missing, the nearest complete one above it fills in, but only that part of it, and the new one fades in over it. Before, a square stayed until all four of its quarters were ready, so one new quarter at the edge of the view turned sharp ground coarse again: 251 times in one short move over the Grand Canyon, by up to 8 levels. Now it never does. The maps of the squares above are kept, so what fills in is only a little coarser. After a sudden jump, coarser squares at every third level come first, as stepping stones, and the ground sharpens in a few steps. At most two new ones are made per picture while moving, the nearest first. Meshes are used again for one square after another, and all squares share their triangles. Where triangles would be tiny, every second or fourth point is enough, because each dot on an edge between two triangles is coloured in twice.
- **Heights and shadows** (`js/land.js`) are worked out in steps with a fixed budget per picture (`work` in `js/graphics.js`): 10 million looks at a map on High, 40 million on Best, four times that at rest. On the first visit to a world its ground shows before any heights are ready. Its corners then come from one small map, or there would be cliffs between squares, and all of it rises at the same moment.
- **Clouds and air** cost nothing where they can't be seen. Clouds that fade away end at exactly 0. The rim of air is drawn after the ground, only where it stands out past it. Six steps through the air down to the ground are within 1 of 255 of six hundred. 3D clouds are a program of their own, made in the background when somebody keeps clouds on close up or follows a storm. Drawn for every dot of the screen, they were 10 to 20 times the work of everything else and drove a strong desktop card to its limit. In a picture of their own, with the way to the Sun looked up at every second step, a view of Earth takes a fifth to a sixth of that, and less still on large screens. It is only drawn again when something has changed.
- **Fast screens:** every picture the screen can show is drawn. A browser never shows more than that. For one day screens of 200 a second or more got only every second one, to spare the graphics card; the owner saw 120 FPS and wanted it unlocked.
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

### Links

Everything sits after the `#`. For example, `#earth-t20270802100700-n2650-e3310-d5200-g` is 2 August 2027, 10:07 UTC, 5,200 km above 26.5° N 33.1° E. The full list of letters is at the top of `js/link.js`.

## Where the data comes from

Everything here is free to use. Credits that a licence asks for are in the About panel.

| What | Source |
|---|---|
| Planets, Sun, Moon | JPL DE440: `naif.jpl.nasa.gov/pub/naif/generic_kernels/spk/planets/de440.bsp` |
| Moons | JPL, same site, `spk/satellites/`: `mar099`, `jup365` (and `jup365_2200_2600`), `sat441xl` parts 1 and 2, `ura184` part 3, `nep097`, `plu060` |
| Spin, sizes, masses | `pck00011.tpc` and `gm_de440.tpc`, same site, `pck/` |
| Clock drift | Tables packaged with the Python library Skyfield |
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
| Saturn's ring brightness | Björn Jónsson: `bjj.mmedia.is/data/s_rings` |
| Cloud pictures | NOAA on Amazon's open data: `noaa-gmgsi-pds`, `noaa-cdr-gridsat-b1-pds`, `noaa-goes16` |
| Tropical storms | IBTrACS v04r01, `www.ncei.noaa.gov` |
| Quakes | US Geological Survey, `earthquake.usgs.gov/fdsnws/event/1/` |
| Historic quakes, tsunamis, eruptions | NOAA NCEI `www.ngdc.noaa.gov/hazel`, and the Smithsonian Global Volcanism Program |
| Meteors in the air | NASA/JPL fireball list, `ssd-api.jpl.nasa.gov/fireball.api` |
| Meteor showers | International Meteor Organization calendars |
| Sunspots | Royal Greenwich Observatory, US Air Force and NOAA, gathered at `solarcyclescience.com`, and SILSO, Brussels |
| Solar flares | NOAA GOES X-ray lists. Classes before 1995 are rescaled to today's scale |
| Clouds of gas from the Sun | CDAW catalogue. Arrivals at Earth by Richardson and Cane |
| Kp index | GFZ Potsdam, CC BY 4.0: `kp.gfz.de` |
| Satellites | CelesTrak |
| Spacecraft paths | JPL Horizons, `ssd.jpl.nasa.gov/api/horizons_file.api`, asked in December 2026 |
| Apollo flights | NASA SP-4029, "Apollo by the Numbers" by Richard Orloff |
| Launches, flybys and landings | NASA and its archives, Jonathan McDowell's launch catalogue (`planet4589.org`) and Wikipedia. Each source is in `build/flights/moments.json` |
| Spacecraft shapes | Built in code from published sizes and pictures. No finished models are used |
| Edge of the Sun's bubble | Where Voyager 1 and 2 crossed it (2012 and 2018), and IBEX |
| Mars dust | Montabone's daily maps from Mars Global Surveyor, and OpenMARS (Holmes and others), CC BY 4.0 |
| Moonquakes | Nakamura's Apollo catalogue, NASA PDS |
| Far-off planets | NASA Exoplanet Archive |
| Stories of events | Partly Wikipedia, CC BY-SA 4.0 |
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
| Black holes against rays followed exactly | sky within about 0.05°, and the edge of the shadow right in 134 to 139 of 140 directions |

## Where it lives, and the limits there

- **Repository:** everything, including `build/` and `finest/`. GitHub allows 100 MB per file, and a GitHub Pages website may be up to 1 GB. The project is about 770 MB. Keep it under 1 GB in total, and save big files only once, when they are final, because every version stays in the history.
- **GitHub Pages** serves a project from a folder below the address, so every path in the page is relative.

## Stages

Each stage ends with a page that works, a test on phone and desktop sizes, a save to GitHub, an updated preview, and a short message with what is done, what is next and when it should be ready.

1. **The solar system.** Done. Orbits, spins, maps, light, rings, eclipses, stars, timeline, controls, names, facts, links, sound.
2. **Weather and events.** Done. Clouds, storms, quakes, eruptions, tsunamis, meteors, auroras, solar storms, satellites, and weather on other worlds.
3. **Swaps.** Done. Stand-ins for any world, and black holes.
4. **Graphics settings.** Done. Five settings, raised ground, close-up clouds, boiling Sun.
5. **Launches and missions.** Done. Forty spacecraft, 193 moments of spaceflight, the stations close up, the edge of the Sun's bubble and the Oort cloud.
6. **Use without internet.** Done, and ready for the website.
7. **Papers.** Done. This file, `CLAUDE.md` with the rules for working on the project, and `README.md` for visitors on GitHub.
8. **Website.** A public repository, and GitHub Pages serving its `main` branch from the top folder. Pages is switched on by hand under Settings, Pages: "Deploy from a branch", `main`, `/ (root)`, Save. Every push to `main` then brings the website up to date. New features and major changes are first shown at `/preview/`, as `CLAUDE.md` says. No accounts at other hosts are wanted.

9. **Comets and asteroids.** Done.
10. **The view from the ground.** Done.
11. **Famous places up close.** Done.
12. **Sharper Earth.** Our own map at 600 metres a dot, and photos and heights fetched while zooming in. Done.
13. **Sharper Mars and Moon.** Photos fetched while zooming in, and hills of Mars every 325 m. Done.
14. **Sharper Mercury and Venus.** Photos of Mercury and a radar map of Venus fetched while zooming in. Done.
15. **Sharper big moons and Pluto.** Io, Europa, Ganymede, Callisto, Triton and Pluto at 16,384 dots round, 0.5 to 1 km a dot, in `finest/`. Done. Their photos allow no more, except in a few small areas.

16. **Facts read aloud.** Done. Read aloud on the card of facts uses the device's own voice (`js/speech.js`), sentence by sentence, because some browsers fall silent after 15 seconds. Units are written out before they are spoken, the music goes far down meanwhile, and closing the card, muting or leaving the page stops it. Browsers inside other apps may have no voice: then there is no button, or the card says so.
17. **Controls without walls.** Done. Turning is endless and even, close-ups fly level over mountains, and every gesture and key was measured and smoothed.
18. **Fast close-ups.** Zooming onto Earth, the Moon, Mars and the others no longer stutters: see "Keeping it fast". A switch shows FPS. On the way down to the Alps on High the processor needed 82 ms for a typical picture and up to 217 before, and 5 and up to 27 after. Drawing Earth from 1,500 km takes a sixth of the work on High, and a fortieth on Best.
19. **The new camera.** Step 1 of the graphics plan. Whole worlds, larger, with light from the side; a film look beside the natural one; black space; softer flights. The camera turns two to four times more gently between worlds than before.

### Later

- **Night city lights that fit their time.** To be planned again with the owner before the plan for live weather (their wish, 27 December 2026). What bothers them: the lights are inaccurate for the past, when cities were far less developed, and they are coarse close up. How it is now: one map of today's lights (`maps/earth_night`, about 5 km a dot at best), which is simply dimmed for earlier years and off before 1880, so every city of today is there from the start. To look into: yearly satellite pictures since 1992, maps of how cities and towns grew for the centuries before, when gas and electric light reached them, and sharper pictures of today.
- **Live data, live and forecast weather, and projections.** After the city lights, once a plan is approved (26 December 2026). Nothing of it is built before they have approved that plan. A first version was built without their approval and taken out again the same day. It can still be found in the history of the repository (commit `1802042` and before).
  - Part of that plan: **new cloud pictures every month**, as history. A scheduled GitHub Actions job early in each month fetches the month before from NOAA (`noaa-gmgsi-pds`, about 2 GB, not kept), makes one film of about 5 MB, checks it, commits it and updates the website. Free for a public repository. To solve first: `js/weather.js` expects the films to be exactly one year; commits made by such a job do not start a Pages build by themselves; and GitHub switches a schedule off after 60 days without any activity. About 57 MB a year, so there is room for about four years.
- **Measured shapes** for Ceres, Vesta, Eros, Bennu, Ryugu and comet 67P. Wanted. The archive that holds them refuses automatic downloads, so another source is needed.
- **Guided tours**, such as Apollo 11, Voyager 2, the comet that struck Jupiter, or the 2024 eclipse. After the live weather.
- **Northern and southern lights in the view from the ground.** Wanted, later.
- **A slow fly-in at the first visit.** Liked, to be discussed after that.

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
| Raised ground and heavy light only on High and Best | Phones stay smooth, and a good computer still gets a stunning picture |
| The finest maps in their own folder | They don't fit in the preview, and the page can do without them |
| GitHub Pages for the website | The owner wants one account for everything, and no Cloudflare or Netlify |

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

### Data

- Every map has its own starting longitude and direction. Check each against known landmarks, and check heights against colours. Charon's heights were half a turn off at first.
- Relief maps hold the lean of the ground, which points down the slope.
- Count what a list ought to hold. Every fifth full or new Moon was missing for days, because the mean new Moon was half a day off and the search looked too close around it. A year has 24 or 25.
- Cities far apart may share a name. Keeping only the first of each once left Los Angeles in Chile and Sydney in Canada.
- Pluto's great ice plain is flat, but its height map shows 100 to 200 m of noise there. Smooth the plain and keep the ice mountains.
- Under Venus' clouds light comes from all sides, so nothing casts a shadow.
- A coarse cloud film has no eye in its hurricanes. Say so.
- NASA's printed Apollo tables hold two misprints. Apollo 8's entry at 179.89° W is really 177.6° E, and the latitude where Apollo 13 left the Earth is −8.86°, not −3.86°. The paths only meet the Moon with the right numbers.
- Records on the cards get broken. In October 2026 Perseverance overtook Opportunity as the vehicle that has driven farthest on another world. Check such lines against the agencies' news before each release.
- Horizons numbers that took some finding: the upper stages of Apollo 8, 10, 11 and 12 are −399080, −399100, −399110 and −399120. The rest are in `build/flights/spans.py`.

### Code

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

### Testing

- Controls can be tested at full speed without a graphics card: put `solar.picture.draw = () => {}` in the page first. Measure what a hand would feel: does it go on, at an even speed, only the way it is dragged, and does the ground stay under the pointer? Old faults only showed in long drags, at the poles, on worlds with rings and over mountains.
- Speed without a graphics card: time the processor's work per picture during a zoom, and count how many looks at a map each picture asks of the graphics chip. Times of drawing in software only serve to compare before and after. Paint the ground white and count dots that aren't, to find gaps while moving.
- Use it as a person would: taps, drags, pinches, wheel, keys, dates, events and links, at 360, 412 and 1280 px wide, on every graphics setting.
- Look at pictures of every world, near and far, by day and by night, and on dates with famous events (28 August 2005 for Katrina, 24 October 2014 for sunspots, 2 August 2027 for a total eclipse).
- Compare numbers with JPL's own after every change to the astronomy.
- For use without internet: visit once, stop the server, open again. Then keep everything and stop the server halfway, change a file and its line in the list, and switch it off again.
- A computer without a graphics card can still draw the page, slowly, with Chromium's options `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`. Speed can only be judged on real phones and computers, and the sounds only by ear.

## What needs a yes first

The owner approved `CLAUDE.md`, `README.md`, the public repository and GitHub Pages on 24 December 2026, and photos from EOX and heights from Amazon's open data, and photos of Mars from Esri, of the Moon and Mercury from NASA, and the radar map of Venus from the US Geological Survey, on 25 December 2026. Still to be asked: live weather and other live data, forecasts and future projections, any other outside service, and removing anything that can't be brought back. No personal details go into any file, because a public repository can be read by anyone.
