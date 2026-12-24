# Every spacecraft: which body rules where, then the shortest list of arcs that keeps to JPL's path. One file per craft in $WORK/stage4/flights/fit. Usage: python make.py voyager1 cassini … (the names are in spans.py).
import sys, os, json, time, traceback, datetime as D
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import arcs; from arcs import *; from spans import CRAFT; from scipy.interpolate import CubicHermiteSpline
os.makedirs(HERE + '/fit', exist_ok=True)
def tdb(s): d = D.datetime.fromisoformat(s.replace('Z', '')); u = (d - D.datetime(2000, 1, 1, 12)).total_seconds(); leap = 69.184 if u > 5.4e8 else 32.184 + next(n for y, n in ((2015.5, 36), (2012.5, 35), (2009, 34), (2006, 33), (1999, 32), (1997.5, 31), (1996, 30), (1994.5, 29), (1993.5, 28), (1992.5, 27), (1991, 26), (1990, 25), (1988, 24), (1985.5, 23), (1983.5, 22), (1982.5, 21), (1981.5, 20), (1980, 19), (1979, 18), (1978, 17), (1977, 16), (1976, 15), (1975, 14), (1974, 13), (1973, 12), (1972.5, 11), (1900, 10)) if 2000 + u / 31557600 >= y); return (u + leap) / 86400
SPAN = {n: (a, b) for n, _, a, b in json.load(open(HERE + '/spans.json'))}; MON = {m: i + 1 for i, m in enumerate('JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split())}
def when(s): d, c = s.split(); y, m, q = d.split('-'); h, mi, se = c.split(':'); return (D.datetime(int(y), MON[m], int(q)) - D.datetime(2000, 1, 1, 12)).total_seconds() / 86400 + (int(h) * 3600 + int(mi) * 60 + float(se)) / 86400
END = {'galileo': '2003-09-21T18:57:00', 'cassini': '2017-09-15T10:32:00', 'messenger': '2015-04-30T19:26:00', 'huygens': '2005-01-14T11:38:00', 'pathfinder': '1997-07-04T16:56:00', 'spirit': '2004-01-04T04:25:00', 'opportunity': '2004-01-25T04:54:00', 'curiosity': '2012-08-06T05:17:00', 'perseverance': '2021-02-18T20:43:00', 'rosetta': '2016-09-30T10:39:00', 'mariner2': '1962-12-31T00:00:00'}
WHOLE = {'webb': 'earth', 'huygens': 'saturn', 'artemis1': 'earth', 'artemis2': 'earth', 'apollo8b': 'earth', 'apollo10b': 'earth', 'apollo11b': 'earth', 'apollo12b': 'earth'}
def spells(name, P, a, b):
    """[(centre, from, to)] all through the flight"""
    if name in WHOLE: out = [(WHOLE[name], a, b)]
    else:
        L = b - a; mins = 1440 if L < 12000 else 5760; P.steps('sun', a, b, mins); X = P.data('sun'); X = X[(X[:, 0] >= a - 1e-6) & (X[:, 0] <= b + 1e-6)]
        if L >= 12000: P.steps('sun', a, a + 6000, 1440); X = P.data('sun'); X = X[(X[:, 0] >= a - 1e-6) & (X[:, 0] <= b + 1e-6)]
        path = CubicHermiteSpline(X[:, 0], X[:, 1:4], X[:, 4:7] * 86400); n = 24; t = (X[:-1, 0, None] + np.diff(X[:, 0])[:, None] * np.arange(n) / n).ravel(); t = np.append(t, b); x = path(t); sun = planet('sun', t); marks = []
        for c in ('mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'):
            y = planet(c, t) - sun; d = np.linalg.norm(x - y, axis=1); k = d < SOI[c]; e = np.flatnonzero(np.diff(k.astype(int))); s = [0] if k[0] else []; z = []
            def cross(i): return t[i] + (SOI[c] - d[i]) / (d[i + 1] - d[i]) * (t[i + 1] - t[i])
            for i in e: (s if k[i + 1] else z).append(cross(i))
            if k[0]: s[0] = a
            if k[-1]: z.append(b)
            marks += [(p, q, c) for p, q in zip(s, z)]
        marks.sort(); out = []; now = a
        for p, q, c in marks:
            if p > now + 1e-3: out.append(('sun', now, p))
            out.append((c, max(p, now), q)); now = q
        if now < b - 1e-3: out.append(('sun', now, b))
    full = []
    for c, p, q in out:                                                                          # passes close to our Moon get arcs of their own
        if c != 'earth' or name == 'webb': full.append((c, p, q)); continue
        P.steps('earth', p, q, 30 if q - p < 60 else 240); X = P.data('earth'); X = X[(X[:, 0] >= p - 1e-6) & (X[:, 0] <= q + 1e-6)]; f = CubicHermiteSpline(X[:, 0], X[:, 1:4], X[:, 4:7] * 86400); t = np.linspace(p, q, int((q - p) * 288) + 2); d = np.linalg.norm(f(t) - planet('moon', t) + planet('earth', t), axis=1); k = d < SOI['moon']; e = np.flatnonzero(np.diff(k.astype(int))); now = p; edges = [t[i] + (SOI['moon'] - d[i]) / (d[i + 1] - d[i]) * (t[i + 1] - t[i]) for i in e]; state = bool(k[0])
        for w in edges + [q]:
            if w > now + 1e-4: full.append(('moon' if state else 'earth', now, w))
            now, state = w, not state
    return full
BASE = {'sun': 2880, 'earth': 30, 'moon': 5, 'venus': 30, 'mercury': 20, 'mars': 30, 'jupiter': 90, 'saturn': 90, 'uranus': 60, 'neptune': 60, 'pluto': 60}
def make(name):
    T = time.time(); P = Path(name, CRAFT[name]); a, b = (when(x) for x in SPAN[name]); a += 3 / 86400; b -= 3 / 86400
    if name in END: b = min(b, tdb(END[name]))
    if name == 'webb': arcs.MOST['earth'] = 800
    if name == 'messenger': arcs.MOST['mercury'] = 150
    S = []; log = []
    if name == 'dawn':                                                                           # in orbit round Vesta and Ceres it simply shares their way round the Sun
        V, C = Path('vesta', '4;'), Path('ceres', '1;'); t = [tdb(x) for x in ('2011-07-16T00:00:00', '2012-09-05T06:00:00', '2015-03-06T12:00:00', '2050-01-01T00:00:00')]; jobs = []
        jobs = [(P, *s) for s in spells(name, P, a, t[0])] + [(V, 'sun', t[0], t[1]), (P, 'sun', t[1], t[2]), (C, 'sun', t[2], t[3])]
    else: jobs = [(P, *s) for s in spells(name, P, a, b)]
    for Q, c, p, q in jobs:
        L = q - p; base = BASE[c]
        if c == 'sun' and L > 9000: base = 5760
        if name == 'webb': base = 360
        if c not in ('sun',) and L > 300 and name != 'webb': base = {'jupiter': 120, 'saturn': 120, 'mercury': 30}.get(c, 120)
        N, k = segment(Q, c, p, q, base); S.append({'c': c, 'nodes': N.tolist()}); d = np.linalg.norm(N[:, 1:4], axis=1); log.append(f'{c} {p:.1f}–{q:.1f}: {len(N)} nodes from {k}, nearest node {d.min():,.0f}')
    json.dump({'name': name, 'spells': S}, open(f'{HERE}/fit/{name}.json', 'w')); n = sum(len(s['nodes']) for s in S); print(f'{name}: {n} nodes, {len(S)} spells, {time.time() - T:.0f} s\n   ' + '\n   '.join(log), flush=True)
if __name__ == '__main__':
    for n in sys.argv[1:]:
        try: make(n)
        except Exception: print(n, 'FAILED', traceback.format_exc()[-900:], flush=True)
