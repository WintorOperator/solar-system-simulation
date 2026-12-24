"""Pack NASA JPL's DE440 ephemeris into small JSON files the page can load.

Usage: python planets.py path/to/de440.bsp ../data

DE440 holds Chebyshev polynomials good to well under a metre, in a 114 MB file. This script
re-fits them with longer segments and whole-number coefficients, keeping every position within
the tolerance below. Nothing here is a different theory: the numbers are DE440's own.

Positions are kilometres in the J2000 ecliptic frame, times are TDB days from J2000.
Planets, Pluto and the Sun are relative to the solar system barycentre. The Moon is relative
to the Earth, and "emb" is the Earth-Moon barycentre.
"""
import base64, json, sys
from pathlib import Path
import numpy as np
from numpy.polynomial import chebyshev as C
from jplephem.spk import SPK

J2000 = 2451545.0
OBLIQUITY = np.radians(84381.448 / 3600)
ROT = np.array([[1, 0, 0],
                [0, np.cos(OBLIQUITY), np.sin(OBLIQUITY)],
                [0, -np.sin(OBLIQUITY), np.cos(OBLIQUITY)]])

# body: (list of DE440 segment pairs with signs, tolerance in km)
INNER = {
    "mercury": ([(0, 1)], 1.0),
    "venus":   ([(0, 2)], 1.0),
    "emb":     ([(0, 3)], 0.5),
    "mars":    ([(0, 4)], 1.0),
    "sun":     ([(0, 10)], 0.5),
    "moon":    ([(3, 301), (3, 399)], 0.1),   # Moon minus Earth
}
OUTER = {
    "jupiter": ([(0, 5)], 2.0),
    "saturn":  ([(0, 6)], 2.0),
    "uranus":  ([(0, 7)], 3.0),
    "neptune": ([(0, 8)], 3.0),
    "pluto":   ([(0, 9)], 3.0),
}
# The timeline runs 1550 to 2650, the span of DE440. The file starts 1549-12-31, ends 2650-01-25.
FIRST, LAST = 1550, 2650
STEP = 100          # years per inner-planet file
MARGIN = 800        # days of overlap, so a trailing orbit of Mars never needs a second file


def year_day(y):
    """TDB days from J2000 at the start of Gregorian year y."""
    a = y - 1
    return 365 * a + a // 4 - a // 100 + a // 400 + 1721425.5 - J2000


class Source:
    def __init__(self, path):
        k = SPK.open(path)
        self.seg = {(s.center, s.target): s for s in k.segments}
        self.lo = max(s.start_jd for s in k.segments) - J2000
        self.hi = min(s.end_jd for s in k.segments) - J2000

    def __call__(self, pairs, t):
        t = np.asarray(t, float)
        p = self.seg[pairs[0]].compute(J2000, t)[:3]
        for extra in pairs[1:]:
            p = p - self.seg[extra].compute(J2000, t)[:3]
        return ROT @ p


def fit(f, a, seg, n, deg):
    """Chebyshev coefficients [segment, axis, order] for n segments of length seg from day a."""
    m = 2 * deg + 2
    x = np.cos(np.pi * (np.arange(m) + .5) / m)
    t = a + seg * (np.arange(n)[:, None] + (x + 1) / 2)
    y = f(t.ravel()).reshape(3, n, m)
    T = C.chebvander(x, deg)
    w = np.full(deg + 1, 2 / m); w[0] = 1 / m
    return np.einsum("anm,mk->nak", y, T) * w


def error(f, a, seg, c, q=None, samples=23):
    n, _, k = c.shape
    if q: c = np.round(c / q) * q
    x = np.linspace(-1, 1, samples)
    t = a + seg * (np.arange(n)[:, None] + (x + 1) / 2)
    y = f(t.ravel()).reshape(3, n, samples)
    z = np.einsum("nak,mk->anm", c, C.chebvander(x, k - 1))
    return np.sqrt(((y - z) ** 2).sum(0))


def width(v):
    m = int(np.abs(v).max()) if v.size else 0
    for b in (1, 2, 3, 4, 5):
        if m < 1 << (8 * b - 1): return b
    raise ValueError("coefficient too large")


def pack(c, q):
    k = np.round(c / q).astype(np.int64)
    out, widths = bytearray(), []
    for order in range(k.shape[2]):
        v = k[:, :, order].T.ravel()          # x for every segment, then y, then z
        b = width(v); widths.append(b)
        out += np.ascontiguousarray(v.astype("<i8").view("u1").reshape(-1, 8)[:, :b]).tobytes()
    return widths, bytes(out)


def choose(f, lo, hi, tol):
    """Cheapest (segment length, degree) that stays inside the tolerance on a wide sample."""
    q, best = tol / 6, None
    rng = np.random.default_rng(1)
    for seg in [8, 10, 12, 16, 20, 24, 28, 32, 40, 44, 50, 64, 80, 100, 128, 160, 200, 260, 330, 400, 520, 650, 800, 1000, 1300, 1700, 2200, 2800]:
        a = lo + rng.uniform(0, seg)
        total = int((hi - a) / seg)
        blocks = [a + seg * i for i in np.linspace(0, max(0, total - 25), 8).astype(int)]
        for deg in range(6, 27):
            cs = [fit(f, b, seg, min(24, total), deg) for b in blocks]
            if max(error(f, b, seg, c, q).max() for b, c in zip(blocks, cs)) > tol * .9: continue
            cost = sum(width(np.round(np.concatenate(cs)[:, :, k] / q)) for k in range(deg + 1)) * 3 / seg
            if best is None or cost < best[0]: best = (cost, seg, deg)
            break
    return best[1], best[2], q


def build(src, bodies, lo, hi, plan):
    out, report = {}, {}
    for name, (pairs, tol) in bodies.items():
        f = lambda t, p=pairs: src(p, t)
        seg, deg, q = plan[name]
        a = max(lo, src.lo)
        n = int(np.ceil((min(hi, src.hi) - a) / seg - 1e-9))
        # keep every segment inside the file: slide the start back, or if the file is too short for that, shrink the segments
        if a + n * seg > src.hi: a = src.hi - n * seg
        if a < src.lo: a = src.lo; seg = (src.hi - src.lo) / n
        assert a <= max(lo, src.lo) + 1e-6 and a + n * seg >= min(hi, src.hi) - 1e-6, name
        c = np.concatenate([fit(f, a + i * seg, seg, min(400, n - i), deg) for i in range(0, n, 400)])
        e = np.concatenate([error(f, a + i * seg, seg, c[i:i + 400], q).ravel() for i in range(0, n, 400)])
        widths, raw = pack(c, q)
        out[name] = {"start": round(float(a), 6), "seg": seg, "n": n, "q": q, "widths": widths,
                     "data": base64.b64encode(raw).decode()}
        report[name] = (float(e.max()), float(np.sqrt((e ** 2).mean())), len(raw))
    return out, report


def write(path, lo, hi, bodies):
    path.write_text(json.dumps({"source": "NASA JPL DE440", "frame": "J2000 ecliptic", "unit": "km",
                                "time": "TDB days from J2000", "from": lo, "to": hi, "bodies": bodies}, indent=0))


if __name__ == "__main__":
    src, dest = Source(sys.argv[1]), Path(sys.argv[2])
    lo, hi = max(src.lo, year_day(FIRST)), min(src.hi, year_day(LAST) + 24)
    print(f"DE440 covers days {src.lo} to {src.hi}")
    plan = {}
    for name, (pairs, tol) in {**INNER, **OUTER}.items():
        plan[name] = choose(lambda t, p=pairs: src(p, t), src.lo, src.hi, tol)
        print(f"{name:8} segment {plan[name][0]:5} days, degree {plan[name][1]:2}, step {plan[name][2]:.4f} km", flush=True)
    worst = {}
    def note(rep):
        for k, (m, r, b) in rep.items():
            w = worst.setdefault(k, [0, [], 0]); w[0] = max(w[0], m); w[1].append(r); w[2] += b
    bodies, rep = build(src, OUTER, src.lo, src.hi, plan); note(rep)
    write(dest / "planets-outer.json", src.lo, src.hi, bodies)
    for y in range(FIRST, LAST, STEP):
        a, b = year_day(y), year_day(y + STEP)
        if y + STEP >= LAST: b = src.hi
        bodies, rep = build(src, INNER, max(src.lo, a - MARGIN), min(src.hi, b + MARGIN), plan); note(rep)
        write(dest / f"planets-{y}.json", a, b, bodies)
        print(y, "done", flush=True)
    print(f"{'body':8} {'worst km':>9} {'rms km':>9} {'bytes':>9}")
    for k, (m, r, b) in worst.items(): print(f"{k:8} {m:9.3f} {np.sqrt(np.mean(np.square(r))):9.3f} {b:9}")
