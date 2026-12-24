# Gather the paths and the words into the two files the page reads: data/visitors.json and data/events/visitors.json. Usage: WORK=… python pack.py
import base64, datetime as D, json, os, sys, numpy as np
ME = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ME); from words import B, E
HERE = os.environ['WORK'] + '/stage4/flights/fit/'; P = ME + '/../../data/'; J = D.datetime(2000, 1, 1, 12); day = lambda s: (D.datetime.fromisoformat(s if 'T' in s else s + 'T12:00') - J).total_seconds() / 86400; craft, rows = [], []
for id, w in B.items():
    f = json.load(open(HERE + id + '.json')); spells = [[s['c'], np.array(s['nodes'], float)] for s in f['spells']]; N = np.vstack([n for _, n in spells]); d = np.diff(N[:, 0]); assert (d >= -2e-5).all(), id
    c = dict(id=id, name=w['name'], sort=w['sort'], kind=w['kind'], rank=w['rank'], hue=w['hue'], model=w['shape'], launch=round(N[0, 0], 5), known=round(N[0, 0], 5), best=round(day(w['best']), 4), about=w['about'], facts=w['facts'], size=w['size'], spells=[[c, len(n)] for c, n in spells])
    for k in ('spin', 'tail', 'always', 'end'):
        if w[k]: c[k] = w[k]
    if w['near']: c['near'] = [round(day(s), 1) for s in w['near']]
    craft.append(c); rows.append(N)
R = np.vstack(rows); enc = lambda a: base64.b64encode(a.tobytes()).decode()
json.dump(dict(note='Paths of comets and asteroids from NASA JPL Horizons (December 2026), shortened. Written by build/visitors.', sizes={}, craft=craft, times=enc(R[:, 0].astype('<f8')), states=enc(R[:, 1:7].astype('<f4'))), open(P + 'visitors.json', 'w'), ensure_ascii=False, separators=(',', ':'))
ev = sorted([[round(day(t), 5), 'visit', loose, id, B[id]['name'], title, text, None, None, None, '', None, None, weight] for t, loose, id, title, text, weight in E], key=lambda r: r[0])
json.dump({'note': 'Moments of comets and asteroids, in the same form as flights.json.', 'rows': ev}, open(P + 'events/visitors.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(craft), 'bodies,', len(R), 'points,', os.path.getsize(P + 'visitors.json') // 1024, 'kB;', len(ev), 'events; long:', [r[5] for r in ev if len(r[6]) > 210 or len(r[5]) > 52])
