# Comets and asteroids: their paths from JPL Horizons, shortened in the same way as those of the spacecraft (build/flights). One file for each in $WORK/stage4/flights/fit.
# Usage: python make.py halley apophis …   Without names: all of them.
import sys, os, json, time, traceback, datetime as D, concurrent.futures as cf
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'flights'))
import arcs; from arcs import *; import make as M
arcs.MOST['sun'] = 15000                                                                       # a comet's path needs no better than this out in space

def day(s):
    """days from J2000 of a year or a date"""
    q = (s.split('-') + ['1', '1'])[:3]; a = D.date(int(q[0]), int(q[1]), int(q[2])); return (a - D.date(2000, 1, 1)).days - .5
# name → [(what to ask Horizons for, from, to)…]. Halley has a separate orbit for each return, joined where it is farthest from the Sun. Horizons goes back to December 1599
BODIES = {
 'halley': [('90000025;', '1600', '1645'), ('90000026;', '1645', '1721'), ('90000027;', '1721', '1797'), ('90000028;', '1797', '1873'), ('90000029;', '1873', '1948'), ('90000030;', '1948', '2170')],
 'encke': [('DES=2P;CAP;NOFRAG', '1980', '2060')], 'halebopp': [('DES=C/1995 O1;', '1975', '2045')], 'hyakutake': [('DES=C/1996 B2;', '1990', '2003')], 'neowise': [('DES=C/2020 F3;', '2016', '2027')], 'tsuchinshan': [('DES=C/2023 A3;', '2020', '2030')],
 'lemmon': [('DES=C/2025 A6;', '2021', '2032')], 'swifttuttle': [('DES=109P;CAP;NOFRAG', '1850', '2140')], 'tempeltuttle': [('DES=55P;CAP;NOFRAG', '1950', '2100')], 'churyumov': [('DES=67P;CAP;NOFRAG', '1990', '2045')],
 'oumuamua': [("DES=1I;", '2013', '2027')], 'borisov': [('DES=2I;', '2015', '2029')], 'atlas': [('DES=3I;', '2021', '2034')],
 'apophis': [('99942;', '2004', '2080')], 'wn5': [('153814;', '2010', '2050')], 'yr4': [('DES=2024 YR4;', '2020', '2045')], 'bennu': [('101955;', '1999', '2100')], 'ryugu': [('162173;', '1999', '2060')], 'eros': [('DES=433;', '1898', '2060')],
 'ceres': [('1;', '1801', '2200')], 'vesta': [('4;', '1807', '2200')],
}
FLY = {'apophis', 'wn5', 'yr4'}                                                                 # these pass so close that the Earth's pull has to be followed
def make(name):
    T = time.time(); S = []; log = []
    for k, (cmd, a, b) in enumerate(BODIES[name]):
        P = Path(f'{name}{k}', cmd); a, b = day(a), day(b); parts = M.spells(name, P, a, b) if name in FLY else [('sun', a, b)]; full = []
        for q in parts:                                                                         # only the encounters worth it: closer than two Moon distances
            if q[0] in ('sun',): full.append(q); continue
            P.steps(q[0], q[1], q[2], 60); X = P.data(q[0]); X = X[(X[:, 0] >= q[1] - 1e-6) & (X[:, 0] <= q[2] + 1e-6)]; d = np.linalg.norm(X[:, 1:4], axis=1).min(); full.append(q if q[0] in ('earth', 'moon') and d < 8e5 else ('sun', q[1], q[2]))
        join = []
        for q in full:
            if join and join[-1][0] == q[0] == 'sun': join[-1] = ('sun', join[-1][1], q[2])
            else: join.append(q)
        for c, p, q in join:
            step = {'sun': 2880 if q - p < 9000 else 5760 if q - p < 60000 else 7200, 'earth': 30, 'moon': 5}[c]; N, n = segment(P, c, p, q, step); S.append({'c': c, 'nodes': N.tolist()}); d = np.linalg.norm(N[:, 1:4], axis=1); log.append(f'{c} {p:.0f}–{q:.0f}: {len(N)} of {n}, nearest {d.min():,.0f}')
    json.dump({'name': name, 'spells': S}, open(f'{HERE}/fit/{name}.json', 'w')); return f'{name}: {sum(len(s["nodes"]) for s in S)} points, {time.time() - T:.0f} s | ' + ' | '.join(log)[:300]
if __name__ == '__main__':
    os.makedirs(HERE + '/fit', exist_ok=True); names = sys.argv[1:] or list(BODIES)
    with cf.ThreadPoolExecutor(3) as p:
        for f in cf.as_completed([p.submit(make, n) for n in names]):
            try: print(f.result(), flush=True)
            except Exception as e: print('FAILED', traceback.format_exc()[-500:], flush=True)
