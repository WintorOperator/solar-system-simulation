# Usage: node sizes.mjs, then python pack.py. Gather all flights into the file the page reads, data/flights.json: the words, and the paths as short lists of points.
import sys, os, json, base64, datetime as D, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from words import C, NOW; from rise import rise; from arcs import MU, planet, HERE
P = os.path.dirname(os.path.abspath(__file__)) + '/../../'; LEAP = [(1972, 1, 10), (1972, 7, 11), (1973, 1, 12), (1974, 1, 13), (1975, 1, 14), (1976, 1, 15), (1977, 1, 16), (1978, 1, 17), (1979, 1, 18), (1980, 1, 19), (1981, 7, 20), (1982, 7, 21), (1983, 7, 22), (1985, 7, 23), (1988, 1, 24), (1990, 1, 25), (1991, 1, 26), (1992, 7, 27), (1993, 7, 28), (1994, 7, 29), (1996, 1, 30), (1997, 7, 31), (1999, 1, 32), (2006, 1, 33), (2009, 1, 34), (2012, 7, 35), (2015, 7, 36), (2017, 1, 37)]
def T(s):
    d = D.datetime.strptime(s if len(s) > 10 else s + ' 00:00:00', '%Y-%m-%d %H:%M:%S'); a = [q[2] for q in LEAP if d >= D.datetime(q[0], q[1], 1)]
    if a: lag = a[-1]
    elif d >= D.datetime(1966, 1, 1): lag = 4.21317 + (d - D.datetime(1966, 1, 1)).total_seconds() / 86400 * .002592
    else: lag = 1.845858 + (d - D.datetime(1962, 1, 1)).total_seconds() / 86400 * .0011232
    return ((d - D.datetime(2000, 1, 1, 12)).total_seconds() + lag + 32.184) / 86400
SAY = {}
def build(id):
    w = C[id]; f = json.load(open(f'{HERE}/fit/{id}.json')); spells = [[s['c'], np.array(s['nodes'], float)] for s in f['spells']]; say = []; T0 = T(w['launch']); c, N = spells[0]; first = N[0, 0]
    if id == 'mariner2': N = N[np.linalg.norm(N[:, 1:4], axis=1) > 30000]; spells[0][1] = N; first = N[0, 0]                         # its recorded path is not good enough close to Earth
    elif id == 'pathfinder':                       # nothing on record for its first two months: a free fall joins Earth to the first known point
        from kepler import prop; e = planet('earth', np.array([T0]))[0] - planet('sun', np.array([T0]))[0]; X, V = prop(N[0, 1:4], N[0, 4:7], MU['sun'], np.array([(T0 - first) * 86400])); say.append(f'misses Earth by {np.linalg.norm(X[0] - e):.0f} km'); spells[0][1] = np.vstack([[T0, *e, *V[0]], N])
    elif not id.startswith('apollo') and w['site']:
        x, v = N[0, 1:4], N[0, 4:7]
        if c == 'sun': e = planet('earth', np.array([first - 1e-4, first, first + 1e-4])); x = x + planet('sun', np.array([first]))[0] - e[1]; v = N[0, 4:7] - ((e[2] - e[0]) - (planet('sun', np.array([first + 1e-4]))[0] - planet('sun', np.array([first - 1e-4]))[0])) / (2e-4 * 86400)
        gap = (first - T0) * 1440; far = np.linalg.norm(x)
        if gap > 3 and far < 3e6:
            up = rise(T0, *w['site'], first, x, v, minutes=9.5, high=185 if id not in ('galileo', 'ulysses') else 300, burn=420, say=say)
            if c == 'earth': spells[0][1] = np.vstack([up[:-1] if up[-1][0] > first - 2e-5 else up, N])
            else: spells.insert(0, ['earth', up])
        say.append(f'gap {gap:.0f} min, {far:.0f} km')
    first = f.get('drawn', first); SAY[id] = ' | '.join(say); model = w['model'] if isinstance(w['model'], str) else [[m, None if t is None else round(T(t), 5)] for m, t in w['model']]
    out = dict(id=id, name=w['name'], kind=w['kind'], rank=w['rank'], hue=w['hue'], model=model, launch=round(T0, 6), known=round(float(first), 6), best=round(T(w['best']), 5), about=w['about'], facts=w['facts'])
    if w['end']: out['end'] = w['end']
    if w['planned']: out['planned'] = round(T(NOW), 3)
    if w['beyond']: out['beyond'] = True
    if w['side']: out['side'] = w['side']
    if id.startswith('apollo'): out['rebuilt'] = True
    out['spells'] = [[c, len(N)] for c, N in spells]; return out, np.vstack([N for _, N in spells])
if __name__ == '__main__':
    craft, rows = [], []
    for id in C:
        try: a, b = build(id)
        except FileNotFoundError: print('missing', id); continue
        d = np.diff(b[:, 0]); assert (d >= -2e-5).all(), (id, d.min()); craft.append(a); rows.append(b)
    R = np.vstack(rows); enc = lambda a: base64.b64encode(a.tobytes()).decode(); out = dict(note='Paths of spacecraft from NASA JPL Horizons (December 2026), shortened. Apollo flights are rebuilt from the tables in NASA SP-4029. Written by build/flights.', sizes=json.load(open(HERE + '/sizes.json')), craft=craft, times=enc(R[:, 0].astype('<f8')), states=enc(R[:, 1:7].astype('<f4')))
    json.dump(out, open(P + 'data/flights.json', 'w'), ensure_ascii=False, separators=(',', ':')); print(len(craft), 'craft', len(R), 'points', os.path.getsize(P + 'data/flights.json'), 'bytes')
    for id in SAY: print(id, SAY[id])
