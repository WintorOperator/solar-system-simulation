# From the pad to the first known point: a climb, a wait in low orbit and a burn, all in the plane the craft left in. Drawn from the lift-off time and place, not measured.
import sys, os, json, subprocess, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arcs import CODE, MU; from kepler import prop
RE = 6378.137; mu = MU['earth']; unit = lambda v: v / np.linalg.norm(v)
def orient(world, t): return np.array(json.loads(subprocess.run(['node', CODE + '/orient.mjs', world], input=json.dumps([float(x) for x in t]), capture_output=True, text=True).stdout)).reshape(-1, 3, 3)
def ground(lat, lon, M, h=0., f=1 / 298.257): la, lo = np.radians([lat, lon]); N = RE / np.sqrt(1 - f * (2 - f) * np.sin(la)**2); return np.array([(N + h) * np.cos(la) * np.cos(lo), (N + h) * np.cos(la) * np.sin(lo), (N * (1 - f)**2 + h) * np.sin(la)]) @ M
def perigee(x, v):
    h = np.cross(x, v); e = np.cross(v, h) / mu - unit(x); E = np.linalg.norm(e); p = h @ h / mu; a = p / (1 - E * E); r = np.linalg.norm(x); c = np.clip((p / r - 1) / E, -1, 1); nu = np.arccos(c) * (1 if x @ v > 0 else -1)
    if E > 1: F = 2 * np.arctanh(np.sqrt((E - 1) / (E + 1)) * np.tan(nu / 2)); t = (E * np.sinh(F) - F) * np.sqrt((-a)**3 / mu)
    else: F = 2 * np.arctan(np.sqrt((1 - E) / (1 + E)) * np.tan(nu / 2)); t = (F - E * np.sin(F)) * np.sqrt(a**3 / mu)
    return p / (1 + E), t                                                                        # how low, and how many seconds ago
def rise(T0, lat, lon, t1, x1, v1, minutes=10., high=185., burn=300., say=None):
    """rows [t, x, v] from lift-off (T0) up to but not including t1"""
    x1, v1 = np.asarray(x1), np.asarray(v1); n = unit(np.cross(x1, v1)); M = orient('earth', [T0])[0]; pad = ground(lat, lon, M); spin = np.array([0, 0, 7.292115e-5]) @ M; A = np.arcsin(unit(pad) @ n); P = unit(pad - n * (pad @ n)); Q = np.cross(n, P); ang = lambda x: np.arctan2(x @ Q, x @ P) % (2 * np.pi)
    total = (t1 - T0) * 86400; low, ago = perigee(x1, v1); W = np.sqrt(mu / (RE + high)**3); v0 = np.cross(spin, pad) @ Q / np.linalg.norm(pad); Ta = minutes * 60
    # the burn ends on the known path, a little after its lowest point
    want = max(low + 60, RE + high + 60); s = np.linspace(-min(total - 60, max(ago, 0) + 200), 0, 4000); X, V = prop(x1, v1, mu, s); r = np.linalg.norm(X, axis=1); k = len(s) - 1
    while k > 0 and r[k] > want and r[k - 1] < r[k]: k -= 1
    c = total + s[k]; xc, vc = X[k], V[k]; rc = r[k]; thc = ang(xc); wc = np.linalg.norm(np.cross(xc, vc)) / rc**2; vr = xc @ vc / rc; direct = c - burn < Ta + 60
    if not direct:
        pa = v0 * Ta + (W - v0) * Ta / 2.15; pb = (W + wc) / 2 * burn; best = min(((thc + 2 * np.pi * j - pa - pb) / (c - burn - Ta) for j in range(0, 40)), key=lambda w: abs(w - W)); w = best
        def th(t): return np.where(t < Ta, v0 * t + (w - v0) * Ta / 2.15 * (np.clip(t, 0, Ta) / Ta)**2.15, np.where(t < c - burn, v0 * Ta + (w - v0) * Ta / 2.15 + w * (t - Ta), thc - (wc * (c - t) + (w - wc) * (c - t)**2 / (2 * burn))))
        up = lambda t: high * (1 - (1 - np.clip(t / Ta, 0, 1))**2) * (1 - np.exp(-np.clip(t / Ta, 0, 1) / .05))
        def rad(t): u = np.clip((t - c + burn) / burn, 0, 1); d = rc - RE - high; q = 3 * u * u - 2 * u**3; return np.where(t < c - burn, RE + up(t), RE + high + d * q + (u**3 - u * u) * burn * vr)
        if say is not None: say.append(f'coast {(c - burn - Ta) / 60:.0f} min at {w / W:.3f} of the natural rate')
        # the turning of the known path may start a whole number of turns later
        turns = round((th(np.array([c - burn - 1e-6]))[()] * 1. - th(np.array([c - burn + 1e-6]))[()]).item() / (2 * np.pi)); th0 = th; th = lambda t: np.where(t < c - burn, th0(t), th0(t) + 2 * np.pi * turns)
    else:
        T = c; q5 = np.linalg.solve(np.array([[T**3, T**4, T**5], [3 * T**2, 4 * T**3, 5 * T**4], [6 * T, 12 * T**2, 20 * T**3]]), np.array([thc - v0 * T - .5 * 2 * (W * .8 - v0) / T * 0, wc - v0, 0])); th = lambda t: v0 * t + q5[0] * t**3 + q5[1] * t**4 + q5[2] * t**5
        R5 = np.linalg.solve(np.array([[T**2, T**3], [2 * T, 3 * T**2]]), np.array([rc - RE, vr])); rad = lambda t: RE + R5[0] * t**2 + R5[1] * t**3
        if say is not None: say.append(f'direct climb of {c / 60:.0f} min, turning {np.degrees(thc):.0f} degrees')
    off = lambda t: A * (1 - np.clip(t / Ta, 0, 1))**2; r0 = np.linalg.norm(pad)
    def pos(t): t = np.atleast_1d(np.asarray(t, float)); a, b, q = th(t), off(t), rad(t) + (r0 - RE) * (1 - np.clip(t / Ta, 0, 1)); return (q * np.cos(b))[:, None] * (np.cos(a)[:, None] * P + np.sin(a)[:, None] * Q) + (q * np.sin(b))[:, None] * n
    ts = sorted(set(np.round(np.concatenate([np.linspace(0, Ta, 11), np.arange(Ta, max(Ta, c - burn), 540), np.linspace(max(Ta, c - burn), c, 6) if not direct else np.linspace(Ta, c, 8) if c > Ta else [c]]), 3))); ts = [t for t in ts if t < c - 1]; h = .5
    x = pos(ts); v = (pos(np.array(ts) + h) - pos(np.maximum(np.array(ts) - h, 0))) / (np.array(ts) + h - np.maximum(np.array(ts) - h, 0))[:, None]; v[0] = np.cross(spin, pad); rows = np.column_stack([T0 + np.array(ts) / 86400, x, v]); return np.vstack([rows, [T0 + c / 86400, *xc, *vc]])
