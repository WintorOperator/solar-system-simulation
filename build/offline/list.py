# Lists every file of the page with its size and a short fingerprint of what is in it, for the version that opens without internet.
# offline.js and js/keep.js work from this list, so run this after every change to the page: python build/offline/list.py
import hashlib, json, os, re, subprocess, sys
P = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
if subprocess.run([sys.executable, '-I', P + '/build/sources.py']).returncode: sys.exit('Nothing was written: every file needs its source first. See "Rules for sources" in CLAUDE.md.')
AWAY = re.compile(r'^(build/|tests/|pictures/|preview/|offline\.|.*\.md$|\.|.*/\.)')                                                       # not part of the page
FIRST = re.compile(r'^(index\.html|style\.css|manifest\.json|icon.*|js/.*|data/.*|maps/[^/]+|maps/[^/]+/(c0|n0)\.webp|finest/index\.json)$')  # kept from the first visit on: enough to open and to see every world
files = {}
for folder, _, names in os.walk(P):
    for n in names:
        q = os.path.relpath(os.path.join(folder, n), P).replace(os.sep, '/')
        if AWAY.match(q): continue
        with open(os.path.join(P, q), 'rb') as f: d = f.read()
        files[q] = [len(d), hashlib.sha256(d).hexdigest()[:10]] + ([1] if FIRST.match(q) else [])
out = {'note': 'Written by build/offline/list.py. File: [bytes, fingerprint, 1 if it is kept from the first visit on].', 'files': dict(sorted(files.items()))}
with open(P + '/offline.json', 'w', encoding='utf-8') as f: json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
size = lambda t: sum(v[0] for k, v in files.items() if t(k, v)) / 1e6
print(f"{len(files)} files, {size(lambda k, v: 1):.0f} MB; first visit {size(lambda k, v: len(v) > 2):.1f} MB; without the finest maps {size(lambda k, v: not k.startswith('finest/')):.0f} MB")
