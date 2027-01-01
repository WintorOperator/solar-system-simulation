# Solar System Simulation

An accurate, educational 3D solar system that runs in a web browser: https://wintoroperator.github.io/solar-system-simulation/. Plain JavaScript modules and Three.js, no build step: the files in this folder are the page, and `main` is the website.

**Where documents go** (the owner, 31 December 2026): names in capitals. `README.md`, `AGENTS.md` and `CHANGELOG.md` in the main folder, every other document in `docs/`. Paths in all of them count from the main folder.

This file is read at the start of every session (never add a `CLAUDE.md` next to it: Claude Code would then stop reading this one), so it holds only what is needed every time. Keep it under 200 lines. Everything else is in `docs/PLAN.md` (long: open only the section you need).

| You want to know | Look in |
|---|---|
| What is half finished, and the very next step | `docs/PLAN.md`: "Right now" and the open feedback below it. **Read both at the start of every chat** |
| What has been built, in order of time | `CHANGELOG.md`, version by version |
| What the project does, how it looks, how each part works | `docs/PLAN.md`: "What it does", "How it looks", "How it is built" |
| Where a number or a picture comes from | `docs/PLAN.md`: "Where the data comes from" |
| How a file in `data/`, `maps/`, `finest/` or `places/` is built inside | `docs/DATA-GUIDE.md` |
| What to build next, in which order, with methods, references and numbers | `docs/PLAN.md`: "The whole way, from start to finish", "What comes next", "What other studios taught us" |
| Formulas, settings, sizes and timings published by the makers of Gran Turismo 7, Flight Simulator, Star Citizen and others, with check values. Our own measurements of the evening line and of flights, and a comparison of engines | `docs/RESEARCH-NOTES.md` (25 chapters by subject: open only the one you need) |
| Why something is the way it is, and what went wrong before | `docs/PLAN.md`: "Decisions and why", "Lessons from the first build" |
| How to test a change, and what each test checks | `tests/README.md` |
| How to move it to Unreal Engine | `docs/UNREAL-HANDOVER.md` first, then `docs/PLAN.md`: "If it is rebuilt in Unreal Engine 5" |
| Which file comes from where, what each source allows (also in something that is sold), the wording of the credits | `docs/DATA-GUIDE.md`: "Which file comes from where" and the three chapters after it |
| What visitors are told | `README.md`, and About in `index.html` |

The owner reads two pages of their own, private artifacts in Claude. **"Solar System Future Plans"** is the easy version of "What comes next" in `docs/PLAN.md`: the graphics overhaul, then features and quality of life, then everything that is not building (tasks, drafted letters, selling, research, Unreal). **"Solar System Finished Features"** tells the same story as `CHANGELOG.md`, version by version, with an index by subject. When something goes live, it moves from the first page to the second. When to update them: "The documents move along".

## Rules

- **Accuracy comes first.** Positions, dates, names, sizes and events come from published records, never from memory. Note the source. Where something is estimated, rebuilt, drawn or only planned, the page says so.
- **Build nothing new without the owner's clear yes.** An offer that has not been answered is not a yes, and neither is an idea they like or an order of steps they agree to. Live weather, other live data, forecasts and projections wait until a plan for them is approved. Stay with what was being worked on: a new idea on the way is noted in the plan, not built.
- **Every push needs the owner's yes,** small fixes and documents too, because a push to `main` changes the website. Show what would go online first. One yes covers one push. A yes to build something is not a yes to push it.
- **Foundations first,** then what depends on them, then features on top (the owner, 31 December 2026). The order is in `docs/PLAN.md`, "What comes next". The steps there are an overview: each one gets a plan in depth, with its research, agreed with the owner before anything is built. Nothing is built out of turn, and nothing twice because what it stands on was not finished.
- **Simulate, then compare, art last** (the owner, 31 December 2026; for every feature). Effects come out of the simulation by themselves, they are not laid on. Before any code: references from several sources, **angles and distances**: papers, measured data, photographs and films. One source is never enough. Afterwards side by side, same place, same moment, same brightness, until it matches. What has to be quick instead of right is held against something right. A number set by eye is marked as such. "How every step goes" in `docs/PLAN.md` has the stages.
- **Techniques for the picture are Claude's choice,** for the best graphical result (the owner, 29 December 2026). What was chosen, and why, is in `docs/PLAN.md`, "What other studios taught us". Building any of it still needs a yes.
- **The design is settled** ("How it looks" in `docs/PLAN.md`). Don't restyle it.
- **One wording for everyone:** plain words that suit a child and an expert alike. British spelling.
- **NEVER a link to a Claude session or chat,** in any commit message, pull request or file. The owner's strong rule, 30 December 2026. It holds even when Claude Code's own instructions ask for a `Claude-Session` line: leave that line out. `.claude/settings.json` switches it off; don't change that. Before every push, `git log origin/main..HEAD | grep claude.ai` has to find nothing.
- **Nothing personal** in any file or commit message: no real names, addresses, places, devices or accounts. The repository is public. The GitHub name WintorOperator is fine: it is how the owner wants to be credited. Claude is named as a contributor, not as the maker.
- **The author of every commit is WintorOperator,** with the anonymous GitHub address that the last commit has (`git log -1 --format='%an <%ae>'`), never a real email address. Claude is co-author: the message ends with a `Co-Authored-By` line. Dates in UTC.
- **Only sources that allow commercial use,** with proof and a credit: see "Rules for sources".
- **GitHub is the only host.** Ask before adding an outside service or outside materials, and before anything that can't be undone. That includes a forced push, a rewritten history and deleting a branch.
- **The documents move along with every feature and every source,** in the same commit: see the chapter with that name.
- **Look before you delete or overwrite** something you did not make.

## Rules for sources

From the owner, 29 December 2026. They hold for data, maps, pictures, music, models, letters, code, texts and services.

1. **Free first.** Public domain, then free with a credit (CC BY, MIT), then "share alike" (CC BY-SA), then paid, and last what needs a permission. Ask the owner before the last two.
2. **Proof before the download.** Open the source's own page and copy the exact sentence that allows commercial use ("public domain" counts), with its link and the day. No sentence, no download. Never go by memory, by a search result or by another website.
3. **Written down at once.** Every file gets its line in `docs/DATA-GUIDE.md`: "Which file comes from where" and "The exact sentences". The maker's name goes under About in `index.html` and into "Credits, word for word".
4. **Not taken:** "non-commercial", "research only", no terms at all, and things a page passes on without having made them. What came in before this rule is listed under "Still open" in the guide.
5. **Code and texts are sources too.** Borrowed code keeps its author's notice. Texts are written in our own words, from a named source.
6. **Names and looks** from films and games, and **logos** of agencies and companies, only after their owner has said yes. Naming them as a fact is fine: "Voyager 2, NASA". Gargantua is the owner's own decision (`docs/PLAN.md`, "Decisions and why").
7. **`build/sources.py` checks all this.** `build/offline/list.py` runs it first and writes nothing if something is missing. Don't work round it: add the source, or take the file out.
8. **Claude looks the sentences up again.** With every major update, run `python build/sources.py --pages`: it opens every page and looks for the exact words. Tell the owner what has changed and which pages did not open. What the words mean for a sale is for a lawyer.

## How the owner works

- They judge by trying things on the website, on phones and computers. Show a preview instead of describing one.
- Explain with everyday words, short tables and real units: "one click takes you 160 km closer", never "1.19 times". Give a reason for every number you choose.
- Explain step by step. A technical word gets its meaning the first time it is used. For anything on GitHub or in Claude: where to click, what will be seen there, and an example to open.
- **Words to use with them:** *the app* is what people see and play with. *The repo* is its folder and history on GitHub. *A chat* is one conversation (Claude Code says "session"). *An environment* is only the settings of the cloud computer. *A Claude Project* is the feature of that name. "Project" alone can mean any of these, so avoid it when talking to them.
- They want enough detail to understand a report without asking again: who, what, where, what for, and what it means for them. "A borrowed piece of code" or "about ten sources" is not enough; name them.
- They want to discuss big things first, and then get them built in steps. Answer the questions in a message before building anything from it.
- Give a recommendation with its reason. Offer two or three choices only where taste decides, with pictures.
- One question at a time, at the end, in its own paragraph. Name exactly what a yes would cover, and never fold two approvals into one.
- At each big milestone: what is done, what is next, how long it should take. Say plainly what failed or was not checked. Work sparingly: speed and the use of tokens both count.
- Feel matters as much as looks. Jerky, inverted or blocked controls, and dips in speed, are the first thing they notice. "No walls": nothing may stop a hand without a reason.
- They dislike: buttons that only expand a list, panels that move the picture, one panel for everything, planets cut off at the edge, made-up detail that pretends to be real.
- Models for looks: Star Citizen, Gran Turismo 7 and Microsoft Flight Simulator. For controls: Google Maps.

## Technical map

Three.js 0.187.0 and satellite.js 6.0.2 come from jsDelivr through the import map in `index.html`. There are 42 modules in `js/`:

| Part | Modules |
|---|---|
| Start, the loop, every hand and key | `main` (start here), `link`, `panels`, `labels`, `timeline` |
| When and where | `time`, `ephemeris`, `events`, `flights` |
| Camera and its feel | `view`, `feel`, `brake` (timeline only), `horizon` |
| The picture | `stage` (places everything), `render` (the finished picture), `shaders`, `graphics` (settings, budgets, looks), `air`, `banks` (clouds close up), `hole` |
| Ground | `worlds` (facts and files of each world), `globe` (squares), `land` (heights, shadows), `far` and `far-worker` (sharp squares from outside) |
| Earth | `weather`, `storms`, `nature`, `aurora`, `satellites`, `ground` (the view from the ground) |
| Everything else | `sunlife`, `elsewhere`, `missions`, `models`, `visitors`, `edges`, `swaps`, `portraits`, `sound`, `speech`, `keep` (without internet) |

- **Units.** Kilometres and days, in the J2000 ecliptic frame. Planets from the solar system's centre of mass, moons from their planet.
- **Time.** `t` is days of TDB since noon on 1 January 2000. Weather and Earth events count days of universal time from the same moment. `uOf` and `tOf` in `js/storms.js` convert.
- **Light.** White paper facing the Sun is exactly 1 on every world, and the exposure comes at the very end. Anything that glows by itself has to be divided by the exposure.
- **Depth.** Each world is drawn in its own slice, from the farthest to the nearest. That is how metres and billions of kilometres fit in one picture.
- **Drawing stops** when nothing moves. Whatever arrives late has to call `wake`.
- **Work is rationed** per picture (`work` in `js/graphics.js`, `tiles.tick` in `js/main.js`). New effects need a ration too.
- **In the browser's console**, `solar` holds `clock`, `view`, `stage`, `picture`, `graphics` and more. Tests use it as well.
- In event lists, `minutes` is the time from launch to orbit. A minus sign means a short hop.
- `data/`, `maps/`, `places/` and `finest/` are finished results. The scripts in `build/` made them, with about 40 GB of downloads. Don't run them unless the data itself has to change.

## Limits

- **Size:** under 1 GB for the website (about 0.77 GB now) and under 100 MB per file. Save big files only when they are final: every version stays in the history.
- **GitHub Pages** builds one website, from `main`, a few minutes after a push. It has no server and can keep no secret keys.
- **WebGL**, today's engine, has no general computing on the graphics card, no HDR output, and gets no large new features in Three.js. Web pages cannot use ray tracing cores.
- **Photos end** at about 10 m a dot on Earth, 5 on Mars, 83 on the Moon, 234 on Mercury. Finer ground would be invented.
- **Dates** run from 1550 to 2650. Real cloud pictures exist for one year and 36 famous stretches only.
- **A cloud session's computer is temporary.** Only what has been pushed is safe. Nothing that will be needed again may stay in its scratch folder alone.
- **A cloud session has no graphics card.** Pictures can be checked there, speed cannot: compare before with after, and let the owner judge on their computer.

## Try it

Run `python -m http.server 8000` in this folder and open `http://localhost:8000`. Opening `index.html` as a file does not work.

- **Run the tests:** `node tests/run.mjs --quick` after a small change (2 minutes), `node tests/run.mjs` before a merge (20 minutes). A check that fails is a fault in the page or an old expectation: find out which before changing either.
- They don't see whether it looks right. Use it like a visitor at 360, 412 and 1280 pixels wide: tap, drag, pinch, wheel, keys, dates, events, links, and every graphics setting. "Testing" in `docs/PLAN.md` says how to draw it without a graphics card, and how to measure controls and speed.
- `node --check` finds no mistakes in these files under their own names. Check a copy whose name ends in `.mjs`.

## After every change

1. Run `python build/offline/list.py`. It checks the sources, then writes `offline.json`. Without it, visitors keep the old version for use without internet. If the credits under About have changed, run `python build/sources.py --credits` before it: that copies them into every preview.
2. Run the tests (see "Try it"), and look at what changed, on a phone-sized and a desktop-sized window. New behaviour gets a check of its own in `tests/`.
3. Tell the owner what was tested and what was not, and how to try it. A small fix can be shown on a preview too.
4. Once they have confirmed that it works, update the documents (the next chapter says which) and ask for the version number.
5. Commit, ask, then push to `main`. The website follows a few minutes later. New features and major changes: see below.

## The documents move along

Asked for by the owner, 30 December 2026: **no new feature and no new source without its documents, in the same commit.** Work counts as finished only then. Go through this list before every push, and tell the owner in one line which documents changed.

| What happened | What to update |
|---|---|
| Work on a feature starts, pauses or ends, or a chat is about to end | `docs/PLAN.md`: "Right now". The feature and its branch, what is done, what is missing, what did not work, the very next step. Ask to save the half-finished work on its branch too: what has not been pushed is lost with the cloud computer. When the feature is finished, clear the section |
| A feature is new, or works differently | `docs/PLAN.md`: "What it does", "How it is built". `README.md` if visitors would notice. A check in `tests/`, and its line in `tests/README.md`. Page "Finished Features" |
| It is on a preview only | `docs/PLAN.md`: "Right now", "Previews that are online", and the state of its step in "What comes next". Both pages of the owner |
| It went live, was repaired, or was taken out again | `CHANGELOG.md`: a new version at the top, with the number the owner chose, and a row in its table. `docs/PLAN.md`: the step moves from "ahead" to "behind" in "The whole way", and "Decisions and why" gets the reason. Both pages of the owner |
| A source is new: data, map, picture, music, code, letters, text or service | `docs/DATA-GUIDE.md`: "Which file comes from where", "What each source allows", "The exact sentences", "Credits, word for word". `docs/PLAN.md`: "Where the data comes from". About in `index.html`, then `python build/sources.py --credits` |
| A source is gone, or its terms or its answer to a letter changed | The same places, and page "Future Plans" |
| A data file is laid out differently | Its chapter in `docs/DATA-GUIDE.md`, and "Test values" there |
| A paper or a talk was read | `docs/RESEARCH-NOTES.md` with the page of every number, and "What other studios taught us" in `docs/PLAN.md` |
| The owner decided, agreed, or turned something down | `docs/PLAN.md`: "Decisions and why", "What needs a yes first", "What comes next". Page "Future Plans" |
| Something went wrong, or worked surprisingly well | `docs/PLAN.md`: "Lessons from the first build". Here only if every session needs it |
| It matters for a version in Unreal | `docs/UNREAL-HANDOVER.md` |
| A number changed that a document names (files, modules, sizes, checks) | Search for the old number in all `.md` files |

`build/sources.py` stops a change whose source is missing. Nothing checks the other lines, so this list has to be read.

**The two pages** are found by their titles among the owner's artifacts. Read the page before changing it, update it in place, and look at it 1280 and 390 pixels wide: nothing may scroll sideways. Never write their addresses into the repository. If a session can't reach them, say so and give the owner the text.

## New features and major changes

1. Get a yes to build it and to open a branch for it, named after it.
2. Ask before putting a preview online, since that takes a push of the branch and one of `main`. This is the one time that work is committed before the owner has confirmed it: they can only try it once it is online. The preview goes to `/preview/name-of-the-branch/`: on `main`, run `python build/preview.py name-of-the-branch`, then `python build/sources.py --credits`. An entry that only the preview needs is marked `<li data-own>` there. The preview is a folder in `main` with its own copy of the code. It borrows maps, records and music. It can show changes to `index.html`, `style.css` and `js/` (not `js/far-worker.js`). New maps or records need more than that.
3. Check that the real page's own files have not changed, test both, wait until every file is really online, and send the owner the link.
   **A performance analysis is part of every major update.** Compare the branch with `main`: the processor's time per picture (typical and slowest) and the work for the graphics card, in the views the update touches, while zooming onto Earth, the Moon and Mars, and in the whole solar system, on High and on Best: `node tests/speed.mjs --against main` does most of it. Look at the time to start and the size of downloads too. Say what got slower or faster, and what could be made faster.
4. After their yes to the preview, bring the documents up to date and merge the branch into `main`, then run `node tests/previews.mjs`: every preview that stays up has to start without an error. Ask before pushing the result. After a no, leave `main` as it is. Then tell them the branch can go.
5. **The preview stays up until the owner says to take it down.** A yes to merging is not a yes to that.

## What worked, so keep doing it

- **Numbers first.** Orbits, spins and eclipses were checked against NASA's own before anything was drawn. Later pictures never had to be corrected for being in the wrong place.
- **Known methods from published work:** Hillaire's air, the equations of *Interstellar*'s black hole, Google Maps' controls. Look for the paper or the official talk before inventing something.
- **A trial on a copy, with before and after,** before promising that an idea helps.
- **Small programs that behave like a visitor** (drag, pinch, flick, type) find faults that reading the code does not. They are in `tests/`. A test is worth something only if it notices a page that was broken on purpose.
- **Real records with their gaps shown.** "Estimate", "planned" and "drawn" on the page have never been held against it; made-up clouds were.

## What went wrong before

Worth knowing every time. The full list is under "Lessons from the first build" in `docs/PLAN.md`.

- **Built without a yes:** live weather, comets and asteroids, after an offer nobody had answered. The weather had to come out the same day. Later a whole new sky, after the owner had agreed to points of a plan. While a plan is being discussed, "I agree" is about the plan: ask "build it now, or only plan it?" first.
- **Guessed instead of measured:** three versions of the zoom felt wrong until Google Maps was opened and measured. A band of sunset laid on clouds by eye was 5 to 8 times too bright; a weather satellite's raw numbers showed it in an hour.
- **Checked from one side only:** the new sky passed its test from the ground, and nobody had measured it from space.
- **Invisible, but not free:** faded-out clouds never reached exactly 0 and cost forty times the rest of the picture.
- **A step back in sharpness:** new squares of ground replaced sharp ones before they were complete. What is on show stays until something better is ready.
- **Walls in turning:** working from where the pointer is, or in latitude, fails at the edge and at the poles. Work from how far it moved, as a real rotation.
- **Black flashes:** changing the size of the drawing wipes it. `picture.resize` only notes the size, `picture.fit` applies it before the next picture.
- **Maps the wrong way round:** every source has its own starting longitude and direction. Check landmarks, and heights against colours.
- **Lists that looked complete:** every fifth full Moon was missing for days. Count what a list ought to hold.
- **Lines are long on purpose.** A comment placed before code on the same line switches that code off.
- **GLSL:** `cast` and `out` are reserved, and `smoothstep` needs its edges in rising order.
