"""Last step for the records behind Earth's weather, natural events, the Sun, satellites and the other worlds.

Usage: WORK=path/to/work python gather.py [../data]

WORK holds dl/ (downloads, one folder per source) and stage2/ (what the scripts in clouds/, earth/, sun/ and worlds/ wrote there).
Run those first, each with WORK set:
  sun/kp.py, sun/spots.py, sun/storms.py, sun/satellites.py     auroras, sunspots, flares and storm clouds, satellites
  earth/storms.py, earth/events.py, earth/tsunami.py            tropical storms, quakes and eruptions, tsunami travel times
  worlds/events.py, worlds/moon.py, worlds/marsdust.py, worlds/marsdust_om.py
  clouds/fetch_year.py, clouds/make_year.py, clouds/fetch_gs.py, clouds/make_runs.py, clouds/whirls.py      the cloud films;
                                                                these write maps/clouds/ and data/clouds.json themselves
Times in the files are days since 2000-01-01 12:00 UTC.
"""
import json, os, shutil, sys
import numpy as np
from jplephem.spk import SPK

WORK = os.environ['WORK'] + '/'; IN = WORK + 'stage2/'; OUT = (sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.abspath(__file__)) + '/../data').rstrip('/') + '/'
os.makedirs(OUT + 'events', exist_ok=True); read = lambda f: json.load(open(IN + f))
def write(name, d): json.dump(d, open(OUT + name, 'w'), ensure_ascii=False, separators=(',', ':'))

for a, b in (('earth/storms.json', 'storms.json'), ('sun/spots.json', 'spots.json'), ('sun/storms.json', 'sunstorms.json'), ('sun/kp.json', 'kp.json'), ('sun/satellites.json', 'satellites.json')): shutil.copy(IN + a, OUT + b)
earth = read('earth/events.json'); earth.pop('sources', None); earth['waves'] = read('earth/tsunami.json'); write('events/earth.json', earth)
swarms = [(n, read(f'sun/swarm-{f}.json')) for n, f in (('Starlink', 'starlink'), ('OneWeb', 'oneweb'), ('Navigation', 'navigation'), ('Geostationary', 'geo'))]
write('swarms.json', {'made': swarms[-1][1]['made'], 'groups': [{'name': n, 'rows': d['rows']} for n, d in swarms]})

# ---- dust on Mars: two sets of measurements, and a typical year for all other dates
A, B = read('planets/marsdust.json'), read('planets/marsdust_openmars.json'); YEAR, SPRING, STEPS = 686.9725, 5647.0, 60           # a Mars year began on 18 June 2015
def grid(d): v = np.frombuffer(d['rows'].encode('latin1'), np.uint8).astype(float) - 35; v = v.reshape(-1, 18, 24); return d['from'] + np.arange(len(v)) * d['step'], v
calm = lambda t: ~np.any([(t > a) & (t < b) for a, b in ((536, 700), (2730, 2900), (6715, 6900))], 0)                             # without the global storms of 2001, 2007 and 2018
t, v = (np.concatenate(q) for q in zip(*[(t[calm(t)], v[calm(t)]) for t, v in (grid(A), grid(B))])); phase = ((t - SPRING) / YEAR) % 1; typical = []
for k in range(STEPS): d = np.abs((phase - (k + .5) / STEPS + .5) % 1 - .5); w = np.exp(-.5 * (d / .012) ** 2); typical.append((v * w[:, None, None]).sum(0) / w.sum())
write('marsdust.json', {'year': YEAR, 'ref': SPRING, 'typical': ''.join(chr(35 + int(x)) for x in np.clip(np.round(typical), 0, 80).ravel()), 'steps': STEPS, 'runs': [{'from': d['from'], 'step': 5, 'rows': d['rows']} for d in (A, B)]})

# ---- events on other worlds, and moonquakes. The light of what happened on Jupiter took a while to reach its watchers: those are moved back to when they really happened
kernel, moon, rows = SPK.open(WORK + 'dl/de440/de440.bsp'), read('planets/moon.json'), []
for r in read('planets/events.json')['rows']:
    if r['world'] == 'ceres': continue
    note, u, late = r.get('note') or '', r['u'], None; scar = int(note.split('Scar class ')[1][0]) if 'Scar class' in note else None
    if r['world'] == 'jupiter' and r['p'] == 0 and ('as seen from Earth' in note or 'ecorded on Earth' in note):
        seen = u + 2451545 + 64 / 86400; here = kernel[0, 3].compute(seen); then = seen
        for _ in range(4): then = seen - np.linalg.norm(kernel[0, 5].compute(then) - here) / 299792.458 / 86400
        late = round((seen - then) * 1440); u = round(u - (seen - then), 5)
    rows.append([u, r['world'], r['kind'], r['p'], r['lat'], None if r['lon'] is None else round((r['lon'] + 180) % 360 - 180, 2), r['size'], r['end'], r['title'], r['text'], scar, late])
rows += [[u, 'moon', 'quake', 0, la, lo, m, None, 'Shallow moonquake', '', None, None] for u, la, lo, m, n in moon['shallow']] + [[u, 'moon', 'hit', 0, la, lo, None, None, n, text, None, None] for u, la, lo, n, text in moon['impacts']]
rows.sort(key=lambda r: r[0]); write('events/worlds.json', {'rows': rows}); print(len(rows), 'events on other worlds')
