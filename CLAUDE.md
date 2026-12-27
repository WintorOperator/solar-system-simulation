# Solar System Simulation

An accurate, educational 3D solar system that runs in a web browser. Plain JavaScript modules and Three.js, no build step: the files in this folder are the page.

`plan.md` is the full description: what was asked for, how it should look, where every number comes from, how each part works, and what went wrong before. Read the section you need before changing that part, and correct it when a change makes it wrong.

## Rules

- **Accuracy comes first.** Positions, dates, names, sizes and events come from published records, never from memory. Note the source. Where something is estimated, rebuilt, drawn or only planned, the page says so.
- **One wording for everyone:** plain words that suit a child and an expert alike. British spelling.
- **The design is settled.** It is described under "How it looks" in `plan.md`. Don't restyle it.
- **Build nothing new without the owner's clear yes.** An offer that has not been answered is not a yes, and neither is an idea they like. Live weather, other live data, forecasts and future projections wait until they have approved a plan for them.
- **Nothing personal** in any file or commit message. The project is meant to be public.
- **Size:** under 1 GB altogether and under 100 MB per file, the limits of GitHub Pages and GitHub. Save big files only when they are final, because every version stays in the history.
- **GitHub is the only host.** Ask the owner before adding an outside service, and before anything that can't be undone.
- Finish each big step with a short message: what is done, what is next, and how long that should take.

## Try it

Run `python -m http.server 8000` in this folder and open `http://localhost:8000`. The page needs a server; opening `index.html` as a file does not work.

- Use it like a visitor at 360, 412 and 1280 pixels wide: tap, drag, pinch, wheel, dates, events, links, and every graphics setting. "Testing" in `plan.md` says how to draw it on a computer without a graphics card.
- `node --check` finds no mistakes in these files under their own names. Check a copy whose name ends in `.mjs`.

## After every change

1. Run `python build/offline/list.py`. It writes `offline.json`. Without it, visitors keep the old version for use without internet.
2. Look at what changed, on a phone-sized and a desktop-sized window.
3. Update `plan.md`, and `README.md` if visitors would notice the difference.
4. Small fixes: commit to `main`. The website follows a few minutes later. New features and major changes: see below.

## New features and major changes

The owner looks at these on a website of their own before they reach the real one.

1. Get a yes to build it, then work on a branch named after it, and push that branch.
2. Put a preview online at `/preview/name-of-the-branch/`: on `main`, run `python build/preview.py name-of-the-branch`. GitHub Pages builds one website per project, from `main`, so the preview is a folder in `main` that holds only what the branch changes and borrows the rest. It can show changes to `index.html`, `style.css` and `js/`. New maps or records need more than that.
3. Check that the real page's own files have not changed, test both, and send the owner both links.
   **A performance analysis is part of every major update.** Compare the branch with `main`: the processor's time per picture (typical and slowest) and the work for the graphics chip, in the views the update touches, while zooming onto Earth, the Moon and Mars, and in the whole solar system, on High and on Best. Look at the time to start and the size of downloads too. Tell the owner what got slower or faster, and which parts of the project could be made faster. "Testing" and "Keeping it fast" in `plan.md` say how.
4. After their yes, merge the branch into `main`. After a no, leave `main` as it is. Then tell them the branch can go.
5. **The preview stays up until the owner says to take it down.** A yes to merging is not a yes to that. Every branch has its own address, so a new preview never takes the place of another.

## Easy to get wrong

- Time inside the page, `t`, is days of TDB since noon on 1 January 2000. Weather and Earth events count days of universal time from the same moment. `uOf` and `tOf` in `js/storms.js` convert.
- White paper facing the Sun is exactly 1 on every world, and the exposure comes at the very end. Anything that glows by itself has to be divided by the exposure.
- In event lists, `minutes` is the time from launch to orbit. A minus sign means a short hop.
- Lines are long on purpose. A comment placed before code on the same line switches that code off.
