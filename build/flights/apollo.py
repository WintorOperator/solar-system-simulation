# Usage: python apollo.py 8 10 11 …
# The nine Apollo flights to the Moon, rebuilt. Known: the state at the end of the burn that sent each ship to the Moon, the state on
# coming back to the top of the air, the times of the burns at the Moon, the heights there and the landing places (NASA SP-4029).
# Between those the ships fell freely, so each way is computed under the pull of Earth, Moon and Sun (JPL DE440), with the smallest change
# of speed at the Earth end that makes it meet the Moon at the right time, height and slant.
import sys, os, json, numpy as np, datetime as D
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arcs import *; from rise import orient, ground, rise, unit; from scipy.integrate import solve_ivp; from scipy.interpolate import CubicSpline; from scipy.optimize import least_squares
FT, NM = .3048e-3, 1.852; AIR = lambda d: 4.21317 + (d - D.datetime(1966, 1, 1)).total_seconds() / 86400 * .002592 if d < D.datetime(1972, 1, 1) else 10. if d < D.datetime(1972, 7, 1) else 11.
def T(s): d = D.datetime.strptime(s, '%Y-%m-%d %H:%M:%S'); return ((d - D.datetime(2000, 1, 1, 12)).total_seconds() + AIR(d) + 32.184) / 86400
#      lift-off, end of the burn for the Moon [height n mi, speed ft/s, geocentric latitude, longitude, path angle, heading]
M = {
 # The table prints 179.89 W for the entry of Apollo 8. That is 138 nautical miles short of the range the same table gives, and the way back then misses the Moon by 13,500 km. 177.6 E fits both.
 8: dict(go='1968-12-21 12:51:00', tli='1968-12-21 15:47:05', s=(187.221, 35505.41, 21.3460, -143.9242, 7.897, 67.494), loi=('1968-12-24 09:59:20', '1968-12-24 10:03:27'), site=(2.63, 34.03, '1968-12-24 18:51:00'), circ='1968-12-24 14:26:11', orbit=(168.5, 60.), tei=('1968-12-25 06:10:16', '1968-12-25 06:13:40', 60.2), ei=('1968-12-27 15:37:12', 20.83, 177.6, 36221.1, -6.50, 121.57), end=('1968-12-27 15:51:42', 8.10, -165.00)),
 10: dict(go='1969-05-18 16:49:00', tli='1969-05-18 19:28:20', s=(179.920, 35562.96, -13.5435, 159.9201, 7.379, 61.065), loi=('1969-05-21 20:44:54', '1969-05-21 20:50:50'), site=(.7333, 23.65, '1969-05-22 21:30:43'), circ='1969-05-22 01:14:15', orbit=(170., 60.2), tei=('1969-05-24 10:25:28', '1969-05-24 10:28:13', 56.5), ei=('1969-05-26 16:37:54', -23.60, 174.39, 36314., -6.54, 71.89), end=('1969-05-26 16:52:23', -15.07, -164.65)),
 11: dict(go='1969-07-16 13:32:00', tli='1969-07-16 16:22:13', s=(180.581, 35545.6, 9.9204, -164.8373, 7.367, 60.073), loi=('1969-07-19 17:21:50', '1969-07-19 17:27:47'), site=(.67408, 23.47297, '1969-07-20 20:17:39'), circ='1969-07-19 21:43:45', orbit=(169.7, 60.), tei=('1969-07-22 04:55:42', '1969-07-22 04:58:13', 52.4), ei=('1969-07-24 16:35:05', -3.19, 171.96, 36194.4, -6.48, 50.18), end=('1969-07-24 16:50:35', 13.30, -169.15)),
 12: dict(go='1969-11-14 16:22:00', tli='1969-11-14 19:15:13', s=(199.023, 35389.8, 16.0791, -154.2798, 8.584, 63.902), loi=('1969-11-18 03:47:23', '1969-11-18 03:53:15'), site=(-3.01239, -23.42157, '1969-11-19 06:54:36'), circ='1969-11-18 08:11:00', orbit=(168.8, 62.6), tei=('1969-11-21 20:49:16', '1969-11-21 20:51:27', 63.6), ei=('1969-11-24 20:44:19', -13.80, 173.52, 36116.6, -6.48, 98.16), end=('1969-11-24 20:58:25', -15.78, -165.15)),
 # Apollo 13: the table prints latitude -3.8635, but its own tilt (31.817) and node only fit -8.8635, and only then does the path meet the Moon.
 13: dict(go='1970-04-11 19:13:00', tli='1970-04-11 21:54:47', s=(182.445, 35538.4, -8.8635, 167.2074, 7.635, 59.318), near=('1970-04-15 00:21:35', 137.2), burn='1970-04-15 02:42:50', ei=('1970-04-17 17:53:45', -28.23, 173.44, 36210.6, -6.269, 77.21), end=('1970-04-17 18:07:41', -21.63, -165.37)),
 14: dict(go='1971-01-31 21:03:02', tli='1971-01-31 23:37:35', s=(179.544, 35511.6, -19.4388, 141.7312, 7.480, 65.583), loi=('1971-02-04 06:59:42', '1971-02-04 07:05:53'), site=(-3.64530, -17.47136, '1971-02-05 09:18:11'), circ='1971-02-05 06:14:50', orbit=(169., 58.1), doi=('1971-02-04 11:14:04', 58.8, 9.1), tei=('1971-02-07 01:39:04', '1971-02-07 01:41:33', 60.), ei=('1971-02-09 20:50:47', -36.36, 165.80, 36170.2, -6.370, 70.84), end=('1971-02-09 21:05:00', -27.02, -172.67)),
 15: dict(go='1971-07-26 13:34:00', tli='1971-07-26 16:30:03', s=(173.679, 35579.1, 24.8341, -142.1295, 7.430, 73.173), loi=('1971-07-29 20:05:46', '1971-07-29 20:12:25'), site=(26.13222, 3.63386, '1971-07-30 22:16:29'), circ='1971-07-30 19:13:01', orbit=(170.1, 57.7), doi=('1971-07-30 00:14:00', 58.5, 9.2), tei=('1971-08-04 21:22:45', '1971-08-04 21:25:06', 60.), ei=('1971-08-07 20:32:54', 14.23, -175.02, 36096.4, -6.51, 52.06), end=('1971-08-07 20:45:53', 26.13, -158.13)),
 16: dict(go='1972-04-16 17:54:00', tli='1972-04-16 20:33:28', s=(171.243, 35566.1, -11.9117, 162.4820, 7.461, 59.524), loi=('1972-04-19 20:22:27', '1972-04-19 20:28:42'), site=(-8.97301, 15.50019, '1972-04-21 02:23:35'), circ='1972-04-21 01:15:45', orbit=(170.3, 58.1), doi=('1972-04-20 00:27:57', 58.5, 10.9), tei=('1972-04-25 02:15:33', '1972-04-25 02:18:15', 52.2), ei=('1972-04-27 19:31:31', -19.87, -162.13, 36196.1, -6.55, 21.08), end=('1972-04-27 19:45:05', -.70, -156.22)),
 17: dict(go='1972-12-07 05:33:00', tli='1972-12-07 08:51:37', s=(169.401, 35555.3, 4.6824, -53.1190, 7.379, 118.110), loi=('1972-12-10 19:47:22', '1972-12-10 19:53:55'), site=(20.19080, 30.77168, '1972-12-11 19:54:58'), circ='1972-12-11 18:50:30', orbit=(170., 52.6), doi=('1972-12-11 00:04:48', 59., 14.5), tei=('1972-12-16 23:35:09', '1972-12-16 23:37:32', 62.1), ei=('1972-12-19 19:11:38', .71, -173.34, 36090.3, -6.49, 156.53), end=('1972-12-19 19:24:59', -17.88, -166.11)),
}
MID = {8: ('1968-12-21 23:51:00', 24.8), 10: ('1969-05-19 19:21:58', 49.2), 11: ('1969-07-17 16:17:00', 20.9), 12: ('1969-11-15 23:14:48', 61.8), 13: ('1970-04-13 01:53:51', 23.2), 14: ('1971-02-02 03:39:13', 71.1), 15: ('1971-07-27 18:14:22', 5.3), 16: ('1972-04-18 00:33:01', 12.5), 17: ('1972-12-08 17:03:00', 10.5)}
PAD = {10: (28.6272, -80.6208)}; PADA = (28.6084, -80.6043); mm = MU['moon']; RM = 1737.4
class Pull:
    def __init__(s, a, b): g = np.arange(a - .5, b + .5, .02); e = planet('earth', g); s.moon = CubicSpline(g, planet('moon', g) - e); s.sun = CubicSpline(g, planet('sun', g) - e); s.pole = orient('earth', [(a + b) / 2])[0][2]; s.moonpole = orient('moon', [(a + b) / 2])[0][2]
    def __call__(s, sec, y, t0):
        t = t0 + sec / 86400; x, v = y[:3], y[3:]; r = np.sqrt(x @ x); a = -MU['earth'] * x / r**3; z = x @ s.pole; k = 1.5 * 1.08262668e-3 * MU['earth'] * 6378.137**2 / r**5; a = a - k * ((1 - 5 * z * z / r**2) * x + 2 * z * s.pole)
        for m, q in ((mm, s.moon(t)), (MU['sun'], s.sun(t))): d = q - x; a = a + m * (d / (d @ d)**1.5 - q / (q @ q)**1.5)
        return np.concatenate([v, a])
    def many(s, t0, Y, t1):
        k = len(Y)
        def rate(sec, y):
            t = t0 + sec / 86400; y = y.reshape(k, 6); x, v = y[:, :3], y[:, 3:]; r = np.sqrt((x * x).sum(1))[:, None]; a = -MU['earth'] * x / r**3; z = (x @ s.pole)[:, None]; j = 1.5 * 1.08262668e-3 * MU['earth'] * 6378.137**2 / r**5; a = a - j * ((1 - 5 * z * z / r**2) * x + 2 * z * s.pole)
            for m, q in ((mm, s.moon(t)), (MU['sun'], s.sun(t))): d = q - x; a = a + m * (d / (d * d).sum(1)[:, None]**1.5 - q / (q @ q)**1.5)
            return np.concatenate([v, a], 1).ravel()
        return solve_ivp(rate, (0, (t1 - t0) * 86400), np.ravel(Y), method='DOP853', rtol=1e-9, atol=1e-6).y[:, -1].reshape(k, 6)
    def go(s, t0, y, t1, dense=False): return solve_ivp(s, (0, (t1 - t0) * 86400), y, args=(t0,), method='DOP853', rtol=1e-9, atol=1e-6, dense_output=dense)
def meeting(y, t, P, inward):
    """hyperbola round the Moon from a state seen from Earth"""
    x = y[:3] - P.moon(t); v = y[3:] - P.moon(t, 1) / 86400; h = np.cross(x, v); e = np.cross(v, h) / mm - unit(x); E = np.linalg.norm(e); n = unit(h); p = e / E; q = np.cross(n, p); s = (p / E if inward else -p / E) + np.sqrt(1 - 1 / E**2) * q; a = 1 / (2 / np.linalg.norm(x) - v @ v / mm); rp = a * (1 - E)
    b = np.linalg.norm(h) * np.sqrt(-a / mm); B = b * np.cross(s, n); r = np.linalg.norm(x); F = np.arccosh(max(1, (1 - r / a) / E)) * np.sign(x @ v); tp = t - (E * np.sinh(F) - F) * np.sqrt((-a)**3 / mm) / 86400; return dict(s=s, n=n, rp=rp, B=B, tp=tp, vinf=np.sqrt(-mm / a), E=E, p=p)
def state(lat, lon, r, v, gamma, head, t, geodetic=None):
    R = orient('earth', [t])[0]; la, lo = np.radians([lat, lon]); x = ground(lat, lon, R, geodetic) if geodetic else np.array([np.cos(la) * np.cos(lo), np.cos(la) * np.sin(lo), np.sin(la)]) @ R * r; u = unit(x); east = unit(np.cross(R[2], u)); north = np.cross(u, east); g, c = np.radians([gamma, head]); return np.concatenate([x, v * (np.sin(g) * u + np.cos(g) * (np.cos(c) * north + np.sin(c) * east))])
def aim(P, t0, y0, tp, rp, inward, site=None, like=None, free=5.):
    """the change of speed at t0 that gives a meeting at time tp and rp from the Moon's middle: as small as it can be while the orbit still passes over the landing place (site: its direction then) or keeps close to the plane "like" """
    te = tp - 900 / 86400 if inward else tp + 900 / 86400
    def look(z): y = y0.copy(); y[3:] += z / 1000; return meeting(P.go(t0, y, te).y[:, -1], te, P, inward)
    def f(z):
        m = look(z); out = [(m['rp'] - rp) / 2, (m['tp'] - tp) * 86400 / 5, *(z / free)]
        if site is not None: out.append(m['n'] @ site / .01)
        if like is not None: out += list((m['n'] - like) / .05)
        return np.array(out)
    best = None
    for start in ([0, 0, 0], [8, 0, 0], [-8, 0, 0], [0, 8, 0], [0, -8, 0], [0, 0, 8], [0, 0, -8], [25, 0, 0], [-25, 0, 0], [0, 25, 0], [0, -25, 0], [0, 0, 25], [0, 0, -25]):
        z = np.array(start, float) * (1 if inward else .6); weight = free; free = 60.; z = least_squares(f, z, x_scale=2., diff_step=1e-4, max_nfev=30).x; free = weight                 # first find any way there, then the gentlest one near it
        r = least_squares(f, z, x_scale=2., diff_step=1e-4, max_nfev=30); m = look(r.x)
        if abs(m['rp'] - rp) < 60 and m['n'] @ P.moonpole < 0 and (best is None or r.cost < best[0]): best = (r.cost, r.x, m)
        if best and best[0] < 12: break
    if best is None: raise RuntimeError('no way found')
    y = y0.copy(); y[3:] += best[1] / 1000; return y, best[1] / 1000, best[2]
def arcs_of(c, t, X):
    D_ = np.column_stack([t, X]); return D_[fit(c, D_, allow(c, t, X[:, :3]))]
def dense(P, sol, t0, a, b):
    """samples: closer together where things happen fast"""
    s = [a]
    while s[-1] < b - 1e-9: y = sol((s[-1] - t0) * 86400); d = min(np.linalg.norm(y[:3]) - 6300, np.linalg.norm(y[:3] - P.moon(s[-1])) - 1650); s.append(min(b, s[-1] + max(20, min(3600, .04 * d / max(.5, np.linalg.norm(y[3:])))) / 86400))
    return np.array(s)
def split(P, sol, t0, a, b, rim=66100):
    """the way cut where the Moon takes over: [(centre, rows)]"""
    t = dense(P, sol, t0, a, b); Y = np.array([sol((x - t0) * 86400) for x in t]); f = lambda x: np.linalg.norm(sol((x - t0) * 86400)[:3] - P.moon(x)) - rim; d = np.array([f(x) for x in t]); k = np.flatnonzero(np.diff(np.sign(d))); cut = []
    from scipy.optimize import brentq
    for i in k: cut.append(brentq(f, t[i], t[i + 1], xtol=1e-9))
    out = []; ed = [a, *cut, b]
    for p, q in zip(ed[:-1], ed[1:]):
        tt = np.concatenate([[p], t[(t > p + 1e-7) & (t < q - 1e-7)], [q]]); YY = np.array([sol((x - t0) * 86400) for x in tt]); near = f((p + q) / 2) < 0
        if near: YY[:, :3] -= P.moon(tt); YY[:, 3:] -= P.moon(tt, 1) / 86400
        c = 'moon' if near else 'earth'; out.append([c, arcs_of(c, tt, YY)])
    return out
def spinning(site, t): return unit(ground_moon(*site, t))
def ground_moon(lat, lon, t): la, lo = np.radians([lat, lon]); return np.array([np.cos(la) * np.cos(lo), np.cos(la) * np.sin(lo), np.sin(la)]) @ orient('moon', [t])[0]
def orbiting(m, A, B, t1, t2, n1, n2, r2):
    """round the Moon from the burn that caught it to the burn that let it go. A, B: directions of the nearest points at both ends"""
    ap, pe = (RM + x * NM for x in m['orbit']); parts = [(t1, (ap + pe) / 2, (ap - pe) / (ap + pe), 0.)]
    if 'doi' in m: a2, p2 = (RM + x * NM for x in m['doi'][1:]); parts.append((T(m['doi'][0]), (a2 + p2) / 2, (a2 - p2) / (a2 + p2), np.pi))
    parts.append((T(m['circ']), (r2 + RM + 60 * NM) / 2, 0., 0.)); from math import tau
    def run(eps, t):
        th = 0.; r = 0.
        for i, (a0, a, e, M0) in enumerate(parts):
            end = parts[i + 1][0] if i + 1 < len(parts) else 1e9; s = (min(t, end) - a0) * 86400
            if s < 0: break
            w = np.sqrt(mm / a**3) * (1 + eps); Mn = M0 + w * s; E = Mn
            for _ in range(30): E = E - (E - e * np.sin(E) - Mn) / (1 - e * np.cos(E))
            nu = lambda E, Mn: 2 * np.arctan2(np.sqrt(1 + e) * np.sin(E / 2), np.sqrt(1 - e) * np.cos(E / 2)); turns = lambda E: nu(E, 0) + tau * np.round((E - nu(E, 0)) / tau); base = turns(E) - (turns(M0) if e else M0); r = a * (1 - e * np.cos(E)); th0 = th; now = th0 + base
            if t <= end: return now, r
            th = now
        return th, r
    turn = lambda t: np.clip((t - T(m['site'][2])) / (t2 - T(m['site'][2])), 0, 1)
    def frame(t):
        k = turn(t); n = unit(n1 * (1 - k) + n2 * k); p = unit(A - n * (A @ n)); return n, p, np.cross(n, p)
    n, p, q = frame(t2); goal = np.arctan2(B @ q, B @ p); free = run(0, t2)[0]; laps = round((free - goal) / tau); eps = 0.
    for _ in range(12): eps += (goal + tau * laps - run(eps, t2)[0]) / run(eps, t2)[0]
    def pos(t): th, r = run(eps, t); n, p, q = frame(t); return r * (np.cos(th) * p + np.sin(th) * q)
    ts = np.arange(t1, t2, 1200 / 86400); ts = ts[1:-1] if t2 - ts[-1] < .004 else ts[1:]; h = 4 / 86400; return np.array([[t, *pos(t), *((pos(t + h) - pos(t - h)) / (2 * h * 86400))] for t in ts]), laps + goal / tau, eps
def fly(k):
    m = M[k]; t0 = T(m['tli']); he, v, la, lo, g, c = m['s']; la_ = np.radians(la); R = 6378.166 * (1 - np.sin(la_)**2 / 298.3); y0 = state(la, lo, R + he * NM, v * FT, g, c, t0); te, *e = m['ei']; te = T(te); ye = state(e[0], e[1], None, e[2] * FT, e[3], e[4], te, geodetic=121.92); P = Pull(t0, te); out = []; say = []; pole = orient('moon', [t0 + 3])[0][2]
    if k != 13:
        t1, t2 = (T(m['loi'][0]) + T(m['loi'][1])) / 2, (T(m['tei'][0]) + T(m['tei'][1])) / 2; when = T(m['site'][2]); S = ground_moon(*m['site'][:2], when); down = lambda n: n if n @ pole < 0 else -n; r1, r2 = RM + m['orbit'][1] * NM, RM + m['tei'][2] * NM
        tm = T(MID[k][0]); s0 = P.go(t0, y0, tm, True); ya, da, ma = aim(P, tm, s0.y[:, -1], t1, r1, True, site=S)
        lift = {11: '1969-07-21 17:54:00', 12: '1969-11-20 14:25:47', 14: '1971-02-06 18:48:42', 15: '1971-08-02 17:11:23', 16: '1972-04-24 01:25:47', 17: '1972-12-14 22:54:37'}.get(k); S2 = ground_moon(*m['site'][:2], T(lift)) if lift else None
        yb, db, mb = aim(P, te, ye, t2, r2, False, like=unit(ma['n'] - S2 * (ma['n'] @ S2)) if lift else ma['n']); A = ma['p']; B = mb['p']
        sa = P.go(tm, ya, t1, True); sb = P.go(te, yb, t2, True); out += split(P, s0.sol, t0, t0, tm); more = split(P, sa.sol, tm, tm, t1); out[-1][1] = np.vstack([out[-1][1][:-1], more[0][1]]); out += more[1:]; mid, laps, eps = orbiting(m, A, B, t1, t2, ma['n'], mb['n'], r2); ret = split(P, sb.sol, te, t2, te); out[-1][1] = np.vstack([out[-1][1], mid, ret[0][1]]); out += ret[1:]
        say.append(f"Apollo {k}: course burn {np.linalg.norm(da) * 1000:.1f} m/s (NASA {MID[k][1] * FT * 1000:.1f}), change at entry {np.linalg.norm(db) * 1000:.1f} m/s; height {ma['rp'] - RM:.0f}/{mb['rp'] - RM:.0f} km, time off {(ma['tp'] - t1) * 86400:.0f}/{(mb['tp'] - t2) * 86400:.0f} s; passes {np.degrees(np.arcsin(abs(ma['n'] @ S))):.1f} degrees from the landing place; tilt to the Moon's equator {np.degrees(np.arccos(ma['n'] @ pole)):.1f} and {np.degrees(np.arccos(mb['n'] @ pole)):.1f}; {laps:.2f} times round, pace off by {eps * 100:.2f} %; v_inf {ma['vinf']:.3f}/{mb['vinf']:.3f} km/s, plane turns by {np.degrees(np.arccos(np.clip(ma['n'] @ mb['n'], -1, 1))):.1f}")
    else:
        tn, tj = T(m['near'][0]), T(m['burn']); rn = RM + m['near'][1] * NM; ta, tb = T(MID[13][0]), T('1970-04-14 08:43:00'); s0 = P.go(t0, y0, ta, True); y1 = s0.y[:, -1]
        def way(z): a = y1.copy(); a[3:] += z[:3] / 1000; p = P.go(ta, a, tb); b = p.y[:, -1].copy(); b[3:] += z[3:6] / 1000; return a, b
        def misses(Z, full):
            """how far each try is from everything that is known"""
            A = np.tile(y1, (len(Z), 1)); A[:, 3:] += Z[:, :3] / 1000; B = P.many(ta, A, tb); B[:, 3:] += Z[:, 3:6] / 1000; N = P.many(tb, B, tn - 900 / 86400); out = []
            for z, n in zip(Z, N): w = meeting(n, tn - 900 / 86400, P, True); out.append([(w['rp'] - rn) / 2, (w['tp'] - tn) * 86400 / 5, (np.linalg.norm(z[:3]) - 7.1) / 1.5, (np.linalg.norm(z[3:6]) - 11.5) / 1.5])
            out = np.array(out)
            if not full: return np.hstack([out, Z[:, :6] / 30])
            E = np.tile(ye, (len(Z), 1)); E[:, 3:] += Z[:, 6:] / 1000; p, q = P.many(tb, B, tj), P.many(te, E, tj); return np.hstack([out, (p[:, :3] - q[:, :3]) / 3, (np.linalg.norm(p[:, 3:] - q[:, 3:], axis=1)[:, None] * 1000 - 262.3) / 4, Z[:, 6:] / 4])
        def solve(z, full, tries=30):
            lam = 1e-2; f = misses(z[None], full)[0]; c = f @ f
            for _ in range(tries):
                H = np.eye(len(z)) * 1e-3; J = ((misses(z + H, full) - f) / 1e-3).T; G = J.T @ J; step = np.array([-np.linalg.solve(G + l * np.diag(np.diag(G) + 1e-9), J.T @ f) for l in (lam * .1, lam, lam * 10, lam * 100, lam * 1e4)]); F = misses(z + step, full); C = (F * F).sum(1); k = np.nanargmin(C)
                if not C[k] < c * (1 - 1e-5): break
                lam = np.clip(lam * [.1, 1, 10, 100, 1e4][k], 1e-9, 1e6); z, f, c = z + step[k], F[k], C[k]
            return z, c
        best = None; rng = np.random.default_rng(3)
        for start in range(2):
            z, c = solve(rng.normal(0, 5, 6), False, 15); a, b = way(z); w = meeting(P.go(tb, b, tn - 900 / 86400).y[:, -1], tn - 900 / 86400, P, True)
            if abs(w['rp'] - rn) > 80 or w['n'] @ P.moonpole > 0: continue
            z, c = solve(np.concatenate([z, [0, 0, 0]]), True); print('  try', start, 'left over', round(c, 2), flush=True)
            if best is None or c < best[0]: best = (c, z)
            if best[0] < 8: break
        z = best[1]; a, b = way(z); w = meeting(P.go(tb, b, tn - 900 / 86400).y[:, -1], tn - 900 / 86400, P, True); e = ye.copy(); e[3:] += z[6:] / 1000; sa, sm, sb = P.go(ta, a, tb, True), P.go(tb, b, tj, True), P.go(te, e, tj, True); p, q = sm.y[:, -1], sb.y[:, -1]
        for sol, c, u, v in ((s0.sol, t0, t0, ta), (sa.sol, ta, ta, tb), (sm.sol, tb, tb, tj), (sb.sol, te, tj, te)):
            more = split(P, sol, c, u, v)
            if out: out[-1][1] = np.vstack([out[-1][1][:-1], more[0][1]]); out += more[1:]
            else: out += more
        t = np.linspace(tn - .05, tj + .2, 900); far = [np.linalg.norm((sm.sol if x < tj else sb.sol)((x - (tb if x < tj else te)) * 86400)[:3]) for x in t]
        say.append(f"Apollo 13: ways join within {np.linalg.norm(p[:3] - q[:3]):.1f} km, burns {np.linalg.norm(z[:3]):.1f}, {np.linalg.norm(z[3:6]):.1f} and {np.linalg.norm(p[3:] - q[3:]) * 1000:.0f} m/s (NASA 7.1, 11.5, 262), change at entry {np.linalg.norm(z[6:]):.1f} m/s, nearest {w['rp'] - RM:.0f} km up (NASA 254) at {(w['tp'] - tn) * 86400:.0f} s, tilt {np.degrees(np.arccos(w['n'] @ pole)):.1f}, farthest from Earth {max(far):.0f} km")
    # down through the air: drawn from the entry point to the place of splashdown
    tz, la, lo = m['end']; tz = T(tz); R = orient('earth', [te, tz]); x0 = out[-1][1][-1, 1:4]; x1 = ground(la, lo, R[1]); u0, u1 = unit(x0), unit(x1); w = np.arccos(u0 @ u1); L = (tz - te); prof = [(0, 121.9, 0), (.1, 58, .34), (.2, 56, .6), (.35, 48, .85), (.5, 28, .97), (.62, 8, .995), (1, .01, 1)]
    from scipy.interpolate import PchipInterpolator as Pc
    hs, fs = (Pc([p[0] for p in prof], [p[i] for p in prof]) for i in (1, 2)); path = lambda s: (np.linalg.norm(x1) + hs(s)) * (np.sin((1 - fs(s)) * w) * u0 + np.sin(fs(s) * w) * u1) / np.sin(w); fall_ = [[te + s * L, *path(s), *((path(min(1, s + .002)) - path(s - .002)) / ((min(1, s + .002) - s + .002) * L * 86400))] for s in (.05, .1, .15, .2, .28, .36, .45, .55, .65, .8, 1.)]; out[-1][1] = np.vstack([out[-1][1], fall_])
    # up from the pad
    first = out[0][1][0]; lat, lon = PAD.get(k, PADA); up = rise(T(m['go']), lat, lon, first[0], first[1:4], first[4:7], minutes=11.8, high=185, burn=345, say=say); out[0][1] = np.vstack([up[:-1], out[0][1]]) if up[-1][0] > first[0] - 2e-4 else np.vstack([up, out[0][1]])
    json.dump({'name': f'apollo{k}', 'drawn': first[0], 'spells': [{'c': c, 'nodes': N.tolist()} for c, N in out]}, open(f'{HERE}/fit/apollo{k}.json', 'w')); print(' | '.join(say)); print('   ', [(c, len(N), round(N[0, 0], 2)) for c, N in out], flush=True)
if __name__ == '__main__':
    import traceback
    for k in map(int, sys.argv[1:]):
        try: fly(k)
        except Exception: print(k, 'FAILED', traceback.format_exc()[-420:], flush=True)
