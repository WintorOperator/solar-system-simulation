"""Stops a change when a file has no source, or a source has no proof that it may be used. build/offline/list.py runs this first and writes nothing if it fails.

python build/sources.py             checks, and says what is missing and what to do
python build/sources.py --credits   copies today's credits (About, "Where it all comes from") into every preview; an entry marked <li data-own> in a preview stays

It reads the table "The exact sentences" in data-guide.md: | **name as in About** | `files` `addresses` | "the sentence", [page](link) | day it was read |
A sentence cell that starts with **Open.** passes, but is named every time.
"""
import fnmatch, html, os, re, sys
P = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
def read(p):
    with open(os.path.join(P, p), encoding='utf-8') as f: return f.read()
every = sorted(os.path.relpath(os.path.join(d, n), P).replace(os.sep, '/') for d, _, names in os.walk(P) for n in names if '/.git' not in d.replace(os.sep, '/') and '__pycache__' not in d)
KIND = re.compile(r'\.(webp|jpe?g|png|gif|svg|avif|tiff?|exr|hdr|ktx2?|mp3|ogg|wav|m4a|flac|mp4|webm|woff2?|ttf|otf|glb|gltf|usdz?|obj|fbx|bin|json|csv|txt|xml|wasm|zip|gz)$', re.I)  # what can come from somebody else
FOLDERS = ('data/', 'maps/', 'finest/', 'places/', 'audio/', 'pictures/')
pages = ['index.html'] + [f for f in every if re.fullmatch(r'preview/([\w-]+/)?index\.html', f)]
CREDITS = re.compile(r'(Where it all comes from.*?<ul>)(.*?)(\n?\s*</ul>)', re.S); ENTRY = re.compile(r'\n?\s*<li( data-own)?>.*?</li>', re.S); title = lambda li: (re.search(r'<b>(.*?)</b>', li) or [li, li])[1]

if '--credits' in sys.argv:
    today = [m[0] for m in ENTRY.finditer(CREDITS.search(read('index.html'))[2])]
    for page in pages[1:]:
        old = read(page); own = {title(m[0]): m[0] for m in ENTRY.finditer(CREDITS.search(old)[2]) if m[1]}
        new = [own.pop(title(li), li) for li in today] + list(own.values()); s = CREDITS.sub(lambda m: m[1] + ''.join(new) + m[3], old, count=1)
        if s != old: open(os.path.join(P, page), 'w', encoding='utf-8').write(s)
        print(page, 'has', len(new), 'credits' + ('' if s != old else ', as before'))

guide = read('data-guide.md'); part = lambda name: re.search(r'\n## ' + re.escape(name) + r'\n(.*?)(?=\n## |\Z)', guide, re.S)[1]
wrong, still, table = [], [], []
for line in part('The exact sentences').split('\n'):
    if not line.startswith('| ') or line.startswith('| Name') or re.match(r'\| ?-', line): continue
    cells = [c.strip() for c in line.strip()[1:-1].split('|')]
    if len(cells) != 4: wrong.append(f'This line of the table needs four cells: {line[:80]}'); continue
    name, files, sentence, day = cells; names, patterns = re.findall(r'\*\*(.+?)\*\*', name), re.findall(r'`([^`]+)`', files); table.append((names, patterns)); plain = re.sub(r'\*\*', '', name)
    if not names: continue                                                                                                               # made here, or facts only
    if not re.search(r'\]\(https?://', sentence): wrong.append(f'{plain}: no link to the page with the terms')
    if not re.search(r'20\d\d-\d\d-\d\d', day): wrong.append(f'{plain}: no day on which the terms were read')
    if sentence.startswith('**Open.**'): still.append(plain)
    elif not re.search(r'"[^"]{4,}"', sentence): wrong.append(f'{plain}: the exact sentence that allows commercial use is missing')
known = [p for _, ps in table for p in ps]; has = lambda what: any(fnmatch.fnmatchcase(what, p) for p in known)

for f in every:                                                                                                                          # every file has its source
    if (f.startswith(FOLDERS) or KIND.search(f)) and not has(f): wrong.append(f'{f}: no source. Add it to "The exact sentences" in data-guide.md, or take the file out')
for p in known:                                                                                                                          # and nothing in the table is out of date
    if '/' in p and not fnmatch.filter(every, p): wrong.append(f'{p}: stands in the table, but there is no such file')
where = re.findall(r'`([^`]+)`', part('Which file comes from where'))
for f in every:
    if f.startswith('data/') and not any(fnmatch.fnmatchcase(f[5:], w) for w in where): wrong.append(f'{f}: missing in "Which file comes from where" in data-guide.md')

shown = {p: re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', read(p)))) for p in pages}; words = part('Credits, word for word')      # everyone is named
for names, patterns in table:
    only = [p for p in pages if patterns and all(q.startswith('preview/') and os.path.dirname(q) == os.path.dirname(p) for q in patterns)]; alone = patterns and all(q.startswith('preview/') for q in patterns)
    for n in names:
        for p in (only if alone else pages):
            if n not in shown[p]: wrong.append(f'{n}: not named under About in {p}' + (' (python build/sources.py --credits brings the previews up to date)' if p != 'index.html' else ''))
        if not alone and n not in words: wrong.append(f'{n}: missing in "Credits, word for word" in data-guide.md')

for f in every:                                                                                                                          # borrowed code keeps its notice, and no address is called that nobody has read the terms of
    if f in pages: code = re.sub(r'<a\s[^>]*>', '', read(f))
    elif re.search(r'\.(js|mjs|css)$', f) and not f.startswith('build/'): code = read(f)
    else: continue
    for host in sorted(set(re.findall(r'https?://([\w.-]+)', code))):
        if not has(host): wrong.append(f'{f}: calls {host}, which is not in "The exact sentences"')
    if '.1031' in code and not ('David Hoskins' in code and 'Permission is hereby granted' in code): wrong.append(f'{f}: uses David Hoskins\' function without his notice')
    for who in re.findall(r'Copyright (?:\(c\)|©) (?:\d{4}(?:-\d{4})? )?([A-Z][\w.]+ [A-Z][\w.]+)', code):
        if not any(who in n or n in who for names, _ in table for n in names): wrong.append(f'{f}: has code by {who}, who is not in "The exact sentences"')

if still: print(f'Sources: {len(still)} still open: ' + '; '.join(still))
if wrong: print(f'\nSources: {len(wrong)} thing{"s" * (len(wrong) > 1)} missing'); print('\n'.join('- ' + w for w in wrong[:40]) + (f'\n… and {len(wrong) - 40} more' if len(wrong) > 40 else '')); sys.exit(1)
print(f'Sources: {sum(1 for f in every if f.startswith(FOLDERS) or KIND.search(f))} files, {sum(len(n) for n, _ in table)} names, nothing missing')
