# Tests

Small programs that use the page the way a visitor does: they tap, drag, pinch, type dates and open links, and then check that the right thing happened. Two of them need no page at all: they check the orbits against NASA's numbers and the camera with millions of random moves.

They are not part of the website. Visitors never load them, and they change nothing: not the page, not its files, not anything online.

## How to start them

| What | Command | Takes |
|---|---|---|
| The most telling ones, after a small change | `node tests/run.mjs --quick` | 2 minutes |
| Everything, before a merge | `node tests/run.mjs` | 20 minutes |
| Some of them | `node tests/run.mjs hands panels` | 1 to 7 minutes each |
| One part of one | `node tests/visitor.mjs swaps` | about a minute |
| Which parts there are | `node tests/visitor.mjs --list` | |

Needed: Node 22 or newer, curl, and Playwright with its browser (`npm install -g playwright`, then `npx playwright install chromium`). A cloud session of Claude Code has all three. No server has to be started, each test brings its own. The times are from a computer with four processor cores and no graphics card.

## What the result says

- `ok` and `FAIL` start every check, followed by what was found: `ok   one wheel click | 1.189 times closer, there 1.189`.
- `KNOWN` marks a fault that has been found and written down, but not put right. It doesn't count as a failure. Once it is put right, the test says so: then turn `known(` into `say(` in that place.
- The last line counts: `277 checks, none failed`.

**A check that fails is either a fault in the page or an old expectation.** Find out which before changing either. Old expectations are changed only when the page does what the owner wants today.

## What is tested

| File | Parts | What it makes sure of |
|---|---|---|
| `orbits.mjs` | `places` `turning` `flybys` `eclipses` `lists` | 31 worlds stand where NASA's own software puts them, on 24 dates from 1550 to 2650; the directions of poles; 13 flybys against NASA's own chronicle; 88 eclipses to the second, and none missing among 5,259; Moon phases, seasons, leap seconds, the calendar change of 1582 |
| `camera.mjs` | `walls` `grip` `mountains` `random` | A world turns without end in every direction, the ground stays under the finger, also over mountains, and 1.7 million random moves give no impossible number and no wall |
| `hands.mjs` | `drag` `wheel` `handover` `needle` `keys` `soft` `lookup` `timeline` `glass` | Mouse, touchpad, keys and fingers: every way to move, on a computer and on a phone; nothing starts or stops with a jolt |
| `feel.mjs` | `maps` `tilt` `flights` | The same moves as on Google Maps give the same result (measured there on 28 December 2026); leaning is even from straight down to straight up; flights start and settle softly |
| `visitor.mjs` | `moves` `dates` `switches` `events` `follow` `spacecraft` `launches` `selecting` `comets` `stations` `fingers` `names` `links` `swaps` `telescope` `sky` `places` | Everything there is to do on the page, one thing after the other |
| `panels.mjs` | `settings` `buttons` `events` `popups` `fps` `letgo` | Every panel, button and popup is there, fits the screen, and does what it says |
| `worlds.mjs` | `arrive` `look` `stay` `clouds` `air` | All worlds are whole and lit from the side on six sizes of screen; a swap never moves the camera; clouds only where there are pictures of them; the sky above the ground is as bright and as colourful as rays of light followed one by one make it |
| `ground.mjs` | `earth` `moon` `mars` `steady` `roam` | No gap in the ground while zooming, leaning and sweeping (every dot is looked at); sharp ground stays sharp; nothing is drawn with a map that was thrown away |
| `offline.mjs` | `first` `everything` `update` | One visit is enough to open the page without internet; keeping everything survives a cut; a new version arrives whole |
| `previews.mjs` | one for the website and one for each preview | Each starts, draws, and names today's sources |
| `speed.mjs` | `start` `views` `zoom` `drawing` | The work per picture. See below |

`base.mjs` is what they share, `run.mjs` starts them all. `nasa.json` holds NASA's numbers, `sky.json` the true sky, and `sky.py` is the program that worked it out (Python with numpy, about 80 seconds).

## Options

They go behind the name: `node tests/hands.mjs drag --size 412x892`. All of them also work with `run.mjs`.

| Option | What it does |
|---|---|
| `--size 412x892` | Size of the window. Below 720 px wide it is a phone with fingers |
| `--graphics best` | Graphics setting: low, medium, high, best |
| `--page preview/camera-look/` | Tests a preview instead of the website |
| `--code main` | Takes the `js` folder from a branch, a commit or a folder instead of today's files |
| `--against main` | For `speed.mjs`: measures both versions and says which one is slower |
| `--pictures some/folder` | Keeps pictures of what was tested. Choose a folder outside the project |
| `--moment 2030-06-01T12:00:00Z` | When the page thinks it is. Without it, always 10:00 on 28 December 2026, so that the sky is the same every day |
| `--outside yes` | Lets the page ask the photo services. Without it no other website is asked, except once for Three.js, satellite.js and the letters |
| `--screen yes` | Shows the browser and uses the computer's own graphics card |
| `--site https://…` | Tests a website that is online |
| `--lanes 2` | For `run.mjs`: how many run at the same time |

The visitor in the tests sits in London, at a computer set to British English.

## Speed

`speed.mjs` is part of every major update: `node tests/speed.mjs --against main --graphics high`, and again with `best`. Let nothing else run meanwhile.

A computer without a graphics card can't say how many pictures a second a visitor gets. It can say how long the page's own work takes per picture, how much it hands to the graphics chip, and whether a version is slower than another. How fast it feels is judged by the owner, on a real computer and a real phone.

## What they don't see

- Whether something looks good or right. Look at pictures: `--pictures`.
- How it sounds, how fast it feels, and how it behaves in other browsers than Chromium.
- The sharp photos from other websites, unless started with `--outside yes`.

## Adding one

A test is a file like the others: a list of parts, each with `what` it checks, the `sizes` of the window, `how` the page is opened, and `run`, which gets the page and says `say('what should be so', whether it is, 'what was found')`. Add its name to the list at the top of `run.mjs`.

Then break the page on purpose and see that the test notices. A test that can't fail is worth nothing. Seven broken copies were tried on 30 December 2026 (dragging inverted, a click of the wheel a third too strong, a jolt at every 25th move, one square of ground missing, Mars 5 km off, a button renamed, a program that doesn't start), and each was caught.

## Where the numbers come from

- **Places and directions of the worlds:** worked out in December 2026 with NASA's SPICE toolkit from JPL's orbit files (DE440 and those of the moons).
- **Eclipses:** "Eclipse Predictions by Fred Espenak (NASA's GSFC)", from the Five Millennium Catalogs of Solar and Lunar Eclipses by Fred Espenak and Jean Meeus.
- **Flybys:** "Beyond Earth: A Chronicle of Deep Space Exploration" by Asif Siddiqi, NASA SP-2018-4041.
- **Google Maps:** measured on its globe on 28 December 2026.
