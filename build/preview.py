"""Puts a branch on show beside the real page, at /preview/name-of-the-branch/, before it is merged. Its code is copied whole, so that it keeps working when the real page moves on. Maps, records and music are borrowed from the real page.

Usage, on main: python build/preview.py name-of-the-branch

Every branch has its own address, so previews never get in each other's way, and each stays up until the owner says to take it down. Running this again for the same branch brings its preview up to date. (The one straight at /preview/, of reading aloud, was made before that.)

It can show changes to index.html, style.css and the modules in js/. A branch that changes maps, records or js/far-worker.js needs more than this.
"""
import re, shutil, subprocess, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent; BRANCH = sys.argv[1]
if not re.fullmatch(r"[\w-]+", BRANCH): sys.exit("The name of the branch may only have letters, digits, - and _")
HERE = f"preview/{BRANCH}"; OUT = ROOT / HERE
git = lambda *a: subprocess.run(["git", "-C", str(ROOT), *a], capture_output=True, check=True).stdout.decode()
base = git("merge-base", "HEAD", BRANCH).strip(); changed = [f for f in git("diff", "--name-only", base, BRANCH).split("\n") if f and not f.startswith(("build/", "preview/", "tests/")) and not f.endswith(".md") and f != "offline.json"]
odd = [f for f in changed if f not in ("index.html", "style.css") and not re.fullmatch(r"js/[\w-]+\.js", f) or f == "js/far-worker.js"]
if odd: sys.exit(f"This cannot show changes to {', '.join(odd)}")
show = lambda f: git("show", f"{BRANCH}:{f}"); shutil.rmtree(OUT, ignore_errors=True); OUT.mkdir(parents=True); modules = [f for f in git("ls-tree", "--name-only", BRANCH, "js/").split() if f != "js/far-worker.js"]
for f in modules: (OUT / Path(f).name).write_text(re.sub(r"""((?:from|import)\s*\(?\s*['"])\./""", r"\1../../js/", show(f)).replace("import.meta.url", f"new URL('../../{f}', import.meta.url).href"), encoding="utf-8")
(OUT / "style.css").write_text(show("style.css"), encoding="utf-8"); page = show("index.html")
def swap(a, b):
    global page
    assert page.count(a) == 1, a; page = page.replace(a, b)
swap('<meta charset="utf-8">\n', f'<meta charset="utf-8">\n<base href="../../">\n<!-- A preview of the branch {BRANCH}, made by build/preview.py -->\n<meta name="robots" content="noindex">\n'); swap("<title>", "<title>Preview: "); swap('href="style.css"', f'href="{HERE}/style.css"')
swap('"imports": { ', '"imports": { ' + "".join(f'"./{f}": "./{HERE}/{Path(f).name}", ' for f in modules)); page = page.replace('src="js/main.js"', f'src="{HERE}/main.js"') if "js/main.js" in modules else page
(OUT / "index.html").write_text(page, encoding="utf-8"); print("preview of", BRANCH, "with", ", ".join(changed), "| now run: python build/sources.py --credits")
