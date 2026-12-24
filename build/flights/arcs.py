# Turn a spacecraft's exact path into a short list of arcs: free fall round one body, with a smooth correction for everything else that pulls.
import sys, os, json, subprocess, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from horizons import Path, HERE, CODE; from kepler import arc, prop; from spans import CRAFT; from jplephem.spk import SPK
DL = HERE + '/../../dl/'; J = 2451545.0; E = np.radians(84381.448 / 3600); ROT = np.array([[1, 0, 0], [0, np.cos(E), np.sin(E)], [0, -np.sin(E), np.cos(E)]])
MU = {'sun': 132712440041.279, 'mercury': 22031.869, 'venus': 324858.592, 'earth': 398600.435507, 'moon': 4902.800118, 'mars': 42828.375816, 'jupiter': 126686531.9, 'saturn': 37931206.234, 'uranus': 5793951.256, 'neptune': 6835099.97, 'pluto': 869.61}
SOI = {'mercury': .112e6, 'venus': .616e6, 'earth': .925e6, 'moon': .0661e6, 'mars': .577e6, 'jupiter': 48.2e6, 'saturn': 54.6e6, 'uranus': 51.8e6, 'neptune': 86.8e6, 'pluto': .2e6}
RADIUS = {'sun': 695700, 'mercury': 2440, 'venus': 6052, 'earth': 6378, 'moon': 1737, 'mars': 3396, 'jupiter': 71492, 'saturn': 60268, 'uranus': 25559, 'neptune': 24764, 'pluto': 1188}
MOST = {'sun': 3000, 'earth': 200, 'moon': 25, 'mars': 200, 'venus': 200, 'mercury': 100, 'jupiter': 500, 'saturn': 400, 'uranus': 500, 'neptune': 500, 'pluto': 60}
MOONS = {'jupiter': ('jup365.bsp', 5, 599, {'io': (501, 1822), 'europa': (502, 1561), 'ganymede': (503, 2631), 'callisto': (504, 2410)}), 'saturn': (('sat441xl_part-1.bsp', 'sat441xl_part-2.bsp'), 6, 699, {'mimas': (601, 198), 'enceladus': (602, 252), 'tethys': (603, 531), 'dione': (604, 561), 'rhea': (605, 764), 'titan': (606, 2575), 'iapetus': (608, 735)}),
         'uranus': ('ura184_part-3.bsp', 7, 799, {'miranda': (705, 236), 'ariel': (701, 579), 'umbriel': (702, 585), 'titania': (703, 789), 'oberon': (704, 761)}), 'neptune': ('nep097.bsp', 8, 899, {'triton': (801, 1353)}), 'pluto': ('plu060.bsp', 9, 999, {'charon': (901, 606)})}
_de = SPK.open(DL + 'de440/de440.bsp'); _seg = {(s.center, s.target): s for s in _de.segments}; NAIF = {'sun': [(0, 10)], 'mercury': [(0, 1), (1, 199)], 'venus': [(0, 2), (2, 299)], 'earth': [(0, 3), (3, 399)], 'moon': [(0, 3), (3, 301)], 'mars': [(0, 4)], 'jupiter': [(0, 5)], 'saturn': [(0, 6)], 'uranus': [(0, 7)], 'neptune': [(0, 8)], 'pluto': [(0, 9)]}
def planet(n, t): return (ROT @ sum(np.asarray(_seg[p].compute(J, np.asarray(t, float)))[:3] for p in NAIF[n])).T
_sat = {}
def moon(p, m, t):
    f, bary, body, ms = MOONS[p]
    if p not in _sat: _sat[p] = [s for name in (f if isinstance(f, tuple) else (f,)) for s in SPK.open(DL + 'sats/' + name).segments]
    t = np.asarray(t, float)
    def one(target):
        out = np.full((3, t.size), np.nan)
        for s in _sat[p]:
            if s.target == target and s.center == bary:
                k = (t >= s.start_jd - J) & (t <= s.end_jd - J) & np.isnan(out[0])
                if k.any(): out[:, k] = np.asarray(s.compute(J, t[k]))[:3]
        return out
    return (ROT @ (one(ms[m][0]) - one(body))).T
def onpage(m, t):
    """where the page itself puts a moon"""
    r = subprocess.run(['node', CODE + '/pagemoon.mjs', m], input=json.dumps([round(float(x), 7) for x in t]), capture_output=True, text=True); return np.array(json.loads(r.stdout))
def settle(c, rows):
    """near a moon, shift the path by the page's own small error in that moon's place, so that the meeting looks as it was"""
    if c not in MOONS or not len(rows): return rows
    rows = rows.copy(); t = rows[:, 0]; add = np.zeros((len(t), 3)); addv = np.zeros((len(t), 3))
    for m, (_, R) in MOONS[c][3].items():
        D = 25000. if m != 'titan' else 45000.; x = moon(c, m, t); d = np.linalg.norm(rows[:, 1:4] - x, axis=1); k = np.where(d < 6 * D)[0]
        if not len(k): continue
        h = 60 / 86400; sh = []
        for dt in (-h, 0, h):
            tt = t[k] + dt; y = moon(c, m, tt); p = rows[k, 1:4] + rows[k, 4:7] * dt * 86400; dd = np.linalg.norm(p - y, axis=1); sh.append((onpage(m, tt) - y) / (1 + (dd / D)**4)[:, None])
        add[k] += sh[1]; addv[k] += (sh[2] - sh[0]) / 120
    rows[:, 1:4] += add; rows[:, 4:7] += addv; return rows
def close(c, t, x):
    """distance to the nearest surface, and the time it takes to go that far"""
    best = np.linalg.norm(x, axis=1) - RADIUS[c]
    if c in MOONS:
        for m, (_, R) in MOONS[c][3].items(): best = np.minimum(best, np.linalg.norm(x - moon(c, m, t), axis=1) - R)
    if c == 'earth': best = np.minimum(best, np.linalg.norm(x - (planet('moon', t) - planet('earth', t)), axis=1) - 1737)
    return np.maximum(best, 1)
def allow(c, t, x):
    lo = 8. if c == 'moon' else 15.; return np.clip(.002 * close(c, t, x), lo, MOST[c])
def fit(c, D, tol):
    """longest arcs that stay within tol at every known moment. Returns the indexes of their ends"""
    mu = MU[c]; n = len(D); ends = [0]; i = 0
    def good(i, j):
        if j - i < 2: return True
        k = np.arange(i + 1, j) if j - i < 90 else np.unique(np.linspace(i + 1, j - 1, 90).astype(int)); return bool((np.linalg.norm(arc(D[i], D[j], mu, D[k, 0]) - D[k, 1:4], axis=1) < tol[k]).all())
    step = 8
    while i < n - 1:
        lo, hi = i + 1, min(n - 1, i + step)
        while good(i, hi) and hi < n - 1: lo = hi; hi = min(n - 1, i + (hi - i) * 2)
        if hi == n - 1 and good(i, hi): lo = hi
        while hi - lo > 1:
            m = (lo + hi) // 2
            if good(i, m): lo = m
            else: hi = m
        step = max(4, lo - i); i = lo; ends.append(i)
    return ends
def spread(c, D, i, j, n):
    """n moments spread evenly over what happens on an arc, not over its time"""
    t = np.linspace(D[i, 0], D[j, 0], 160); x = arc(D[i], D[j], MU[c], t); v = np.linalg.norm(np.gradient(x, t * 86400, axis=0), axis=1); w = v / close(c, t, x) + 1e-9 + 6 / ((D[j, 0] - D[i, 0]) * 86400); s = np.concatenate([[0], np.cumsum((w[1:] + w[:-1]) / 2)]); return np.interp((np.arange(n) + 1) / (n + 1) * s[-1], s, t)
def segment(P, c, a, b, base):
    P.steps(c, a, b, base); P.at(c, [a, b])
    for r in range(12):
        D = P.data(c); D = settle(c, D[(D[:, 0] > a - 1e-5) & (D[:, 0] < b + 1e-5)]); tol = allow(c, D[:, 0], D[:, 1:4]); ends = fit(c, D, tol); more = []
        for i, j in zip(ends[:-1], ends[1:]):
            if j - i < 7 and (D[j, 0] - D[i, 0]) * 86400 > 40: more += list(spread(c, D, i, j, 7))
        if len(more) < 3: break
        P.at(c, more)
    return D[ends], len(D)
