"""Describe the major moons' orbits as short series fitted to JPL's satellite ephemerides.

Usage: python moons.py path/to/sats ../data/moons.json

Moons go round far too often to store as polynomials for a thousand years, so each orbit is
broken into its natural frequencies (Laskar's method): a steady turning, plus a list of small
regular wobbles caused by the planet's shape, the Sun and the other moons. Amplitudes and
frequencies come from JPL's numerically integrated orbits, not from a textbook theory.

For each moon:  w = x + iy = exp(i phase(t)) * sum(C exp(i f t)),   z = Re(exp(i phase(t)) * sum(D exp(i g t)))
("drift" adds Chebyshev terms 1..9 in t/scale to the first few C and D)
in a fixed frame aligned with its average orbit, in km from the planet's centre, t in TDB days from J2000.
"""
import json, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
import scipy.fft as sfft
from jplephem.spk import SPK

J2000 = 2451545.0
E = np.radians(84381.448 / 3600)
ROT = np.array([[1, 0, 0], [0, np.cos(E), np.sin(E)], [0, -np.sin(E), np.cos(E)]])
day = lambda y: (y - 2000) * 365.25

MARS = (["mar099.bsp"], 4, 499)
JUP = (["jup365.bsp", "jup365_2200_2600.bsp"], 5, 599)
SAT = (["sat441xl_part-1.bsp", "sat441xl_part-2.bsp"], 6, 699)
URA = (["ura184_part-3.bsp"], 7, 799)
NEP = (["nep097.bsp"], 8, 899)
PLU = (["plu060.bsp"], 9, 999)
# name: (kernel set, NAIF id, first year, last year, most terms)
MOONS = {
    "phobos": (MARS, 401, 1600.1, 2599.9, 60), "deimos": (MARS, 402, 1600.1, 2599.9, 60),
    "io": (JUP, 501, 1600.2, 2599.9, 90), "europa": (JUP, 502, 1600.2, 2599.9, 90),
    "ganymede": (JUP, 503, 1600.2, 2599.9, 90), "callisto": (JUP, 504, 1600.2, 2599.9, 90),
    "mimas": (SAT, 601, 1545, 2655, 110), "enceladus": (SAT, 602, 1545, 2655, 90),
    "tethys": (SAT, 603, 1545, 2655, 90), "dione": (SAT, 604, 1545, 2655, 90),
    "rhea": (SAT, 605, 1545, 2655, 80), "titan": (SAT, 606, 1545, 2655, 110), "iapetus": (SAT, 608, 1545, 2655, 160),
    "miranda": (URA, 705, 1600.2, 2399.8, 80), "ariel": (URA, 701, 1600.2, 2399.8, 80),
    "umbriel": (URA, 702, 1600.2, 2399.8, 80), "titania": (URA, 703, 1600.2, 2399.8, 80), "oberon": (URA, 704, 1600.2, 2399.8, 80),
    "triton": (NEP, 801, 1600.2, 2399.8, 90), "charon": (PLU, 901, 1800.2, 2199.8, 40),
}


class System:
    def __init__(self, folder, files, bary, planet):
        self.segs = [s for f in files for s in SPK.open(str(Path(folder) / f)).segments]
        self.bary, self.planet = bary, planet

    def _body(self, target, t):
        out = np.full((3, t.size), np.nan)
        for s in self.segs:
            if s.target != target or s.center != self.bary: continue
            k = (t >= s.start_jd - J2000) & (t <= s.end_jd - J2000) & np.isnan(out[0])
            if k.any(): out[:, k] = np.asarray(s.compute(J2000, t[k]))[:3]
        assert not np.isnan(out).any(), (target, t[np.isnan(out[0])][:3])
        return out

    def rel(self, moon, t):
        t = np.asarray(t, float)
        return np.concatenate([ROT @ (self._body(moon, c) - self._body(self.planet, c))
                               for c in np.array_split(t, max(1, t.size // 200000))], axis=1)


def peak(sig, win, t0, dt, taken, sep):
    """Strongest frequency (rad/day) in a windowed signal, away from those already taken, refined below one FFT bin."""
    n = sig.size; step = 2 * np.pi / (n * dt)
    s = np.abs(sfft.fft(sig * win, workers=1)); half = n // 2
    index = lambda f: int(round(f / step)) % n
    for f in taken:
        w = int(np.ceil(sep / step)); i = index(f)
        s[np.arange(i - w, i + w + 1) % n] = 0
    i = int(s.argmax()); a, b, c = s[i - 1], s[i], s[(i + 1) % n]
    w = (i if i <= half else i - n) * step + step * (.5 * (a - c) / (a - 2 * b + c) if a and c else 0)
    k = np.arange(n) * dt; h = step * .2; sw = sig * win
    amp = lambda w: abs(np.dot(sw, np.exp(-1j * w * k)))
    a, b, c = amp(w - h), amp(w), amp(w + h); d = a - 2 * b + c
    return w + (np.clip(.5 * (a - c) / d, -1, 1) * h if d < 0 else 0)


def solve(t, y, freqs, sep, mirror=None, rounds=3):
    """Least squares for amplitudes, nudging the frequencies too. mirror = carrier phase, for the real z signal.
    Lines are kept at least `sep` apart, so no two of them can fight with huge opposite amplitudes."""
    f = np.array(freqs); scale = np.abs(t).max()
    for r in range(rounds + 1):
        B = np.exp(1j * np.outer(t, f))
        if mirror is not None: B = B * np.exp(1j * mirror)[:, None]
        last = r == rounds
        A = B if last else np.hstack([B, 1j * (t / scale)[:, None] * B])
        if mirror is None:
            R = np.block([[A.real, -A.imag], [A.imag, A.real]]); Y = np.concatenate([y.real, y.imag])
        else:
            R = np.hstack([A.real, -A.imag]); Y = y
        lam = 1e-7 * (R ** 2).sum(0).mean()
        x = np.linalg.solve(R.T @ R + lam * np.eye(R.shape[1]), R.T @ Y)
        m = A.shape[1]; c = x[:m] + 1j * x[m:]; amp = c[:f.size]
        if last: return f, amp
        d = (c[f.size:] / np.where(np.abs(amp) > 0, amp, 1)).real / scale
        f = f + np.clip(d, -sep / 4, sep / 4)
        keep = []
        for i in np.argsort(-np.abs(amp)):
            if all(abs(f[i] - f[j]) >= sep * .9 for j in keep): keep.append(i)
        f = f[np.sort(keep)]


DRIFT = 9   # Saturn's moons: let the main terms drift, as polynomials of this degree in t / 2.2e5 days


def drifting(t, y, f, amp, mains, mirror=None):
    """Refit all amplitudes with the strongest few terms allowed to change slowly (the Sun's pull varies as Saturn's
    own orbit changes). Only used where JPL's file spans the whole timeline, so nothing is ever extrapolated."""
    top = np.argsort(-np.abs(amp))[:mains]; bin_ = 2 * np.pi / (t.max() - t.min())
    keep = [i for i in range(f.size) if i in top or all(abs(f[i] - f[j]) > bin_ * (DRIFT * .6) for j in top)]
    f = np.concatenate([f[top], f[[i for i in keep if i not in top]]])
    T = np.polynomial.chebyshev.chebvander(t / 2.2e5, DRIFT)
    B = np.exp(1j * np.outer(t, f))
    if mirror is not None: B = B * np.exp(1j * mirror)[:, None]
    A = np.hstack([B] + [B[:, [j]] * T[:, 1:] for j in range(mains)])
    R = np.block([[A.real, -A.imag], [A.imag, A.real]]) if mirror is None else np.hstack([A.real, -A.imag])
    Y = np.concatenate([y.real, y.imag]) if mirror is None else y
    x = np.linalg.solve(R.T @ R + 1e-9 * (R ** 2).sum(0).mean() * np.eye(R.shape[1]), R.T @ Y)
    m = A.shape[1]; c = x[:m] + 1j * x[m:]
    return f, c[:f.size], c[f.size:].reshape(mains, DRIFT)


def evaluate(t, f, c, step=100000, slow=None):
    if slow is not None:
        out = evaluate(t, f, c, step); T = np.polynomial.chebyshev.chebvander(t / 2.2e5, DRIFT)[:, 1:]
        for j, d in enumerate(slow): out = out + np.exp(1j * f[j] * t) * (T @ d)
        return out
    return np.concatenate([np.exp(1j * np.outer(q, f)) @ c for q in np.array_split(t, max(1, t.size // step))])


def fit(job):
    folder, name = job
    (files, bary, planet), naif, y0, y1, most = MOONS[name]
    s = System(folder, files, bary, planet)
    a, b = day(y0), day(y1)
    # Orbit normals trace a circle as the orbit precesses. Its axis makes the up-and-down motion one clean wobble.
    q = np.linspace(a, b, 20001)
    r, r2 = s.rel(naif, q), s.rel(naif, q + 1e-3)
    h = np.cross(r.T, (r2 - r).T); h /= np.linalg.norm(h, axis=1)[:, None]
    z = h.mean(0); sv = np.linalg.svd(h - z, full_matrices=False)
    if sv[1][2] < .3 * sv[1][1]: z = sv[2][2] * np.sign(sv[2][2] @ z)
    z /= np.linalg.norm(z)
    x = np.cross([0, 0, 1], z); x /= np.linalg.norm(x)
    F = np.array([x, np.cross(z, x), z])
    size = np.linalg.norm(r, axis=0).mean()
    rate = np.linalg.norm(np.cross(r.T, (r2 - r).T), axis=1).mean() / size ** 2 / 1e-3
    period = 2 * np.pi / rate
    # look for wobbles in at most this many samples, centred on the span; amplitudes always use the whole span
    n = min(int((b - a) / (period / 6.3)), 1_400_000); dt = period / 6.3
    t0 = (a + b) / 2 - dt * n / 2; t = t0 + dt * np.arange(n)
    p = F @ s.rel(naif, t); w = p[0] + 1j * p[1]
    g = np.linspace(a, b, 400001); dense = int(np.ceil((g[1] - g[0]) / (period / 5)))
    # carrier phase: a steady turning with a slight speeding up, unwrapped over the whole span
    ph = np.unwrap(np.angle(w)); u = t / 1e5; poly = np.polynomial.polynomial.polyfit(u, ph, 2)
    rng = np.random.default_rng(3); v = np.sort(rng.uniform(a, b, 24000)); P = F @ s.rel(naif, v)
    for grow in (1.5, 3, 8, 40):       # extend it outward from the centre without losing count of turns
        near = np.abs(v - (a + b) / 2) <= dt * n / 2 * grow
        off = np.angle((P[0] + 1j * P[1])[near] * np.exp(-1j * np.polynomial.polynomial.polyval(v[near] / 1e5, poly)))
        poly = poly + np.polynomial.polynomial.polyfit(v[near] / 1e5, off, 2)
    phase = lambda t: np.polynomial.polynomial.polyval(t / 1e5, poly)
    win = np.hanning(n); goal = max(3, size * 1e-5); sep = 1.6 * np.pi / (b - a)

    def series(full, mirror):
        """full(t) gives the signal in the turning frame."""
        sig = full(t); rest = sig.copy(); fs = np.zeros(0); y = P[2] if mirror else (P[0] + 1j * P[1]) * np.exp(-1j * phase(v))
        for size_ in (.25, .25, .25, .25):
            new = []
            for _ in range(max(4, int(most * size_))):
                f = peak(rest, win, t0, dt, [*fs, *new], max(sep, 1.2 * np.pi / (n * dt))); new.append(f)
                e = np.exp(1j * f * t); c = np.dot(rest * win, e.conj()) / win.sum(); rest = rest - c * e
                if mirror: rest = rest - np.conj(c * e * np.exp(1j * phase(t))) * np.exp(-1j * phase(t))
                if np.sqrt((np.abs(rest) ** 2).mean()) < goal * .5: break
            fs, c = solve(v, y, [*fs, *new], sep, mirror=phase(v) if mirror else None)
            model = evaluate(v, fs, c)
            off = (model * np.exp(1j * phase(v))).real - y if mirror else model - y
            if np.sqrt((np.abs(off) ** 2).mean()) < goal * .7 or fs.size >= most: break
            rest = evaluate(t, fs, c)
            if mirror: rest = 2 * (rest * np.exp(1j * phase(t))).real * np.exp(-1j * phase(t))
            rest = sig - rest
        k = np.abs(c) > goal * .1
        return solve(v, y, fs[k], sep, mirror=phase(v) if mirror else None, rounds=1)

    fw, cw = series(lambda t: w * np.exp(-1j * phase(t)), False)
    # a real signal times the carrier holds each wobble twice, at half strength: work with 2x and keep one side
    fz, cz = series(lambda t: 2 * p[2] * np.exp(-1j * phase(t)), True)
    sw = sz = None
    if planet == 699:
        fw, cw, sw = drifting(v, (P[0] + 1j * P[1]) * np.exp(-1j * phase(v)), fw, cw, 3)
        fz, cz, sz = drifting(v, P[2], fz, cz, 2, mirror=phase(v))
        k = np.abs(cw) > goal * .1; k[:3] = True; fw, cw = fw[k], cw[k]
        k = np.abs(cz) > goal * .1; k[:2] = True; fz, cz = fz[k], cz[k]
    # honest check: fresh times never used in the fit
    v2 = np.sort(np.random.default_rng(9).uniform(a, b, 40000)); truth = F @ s.rel(naif, v2)
    W = np.exp(1j * phase(v2)) * evaluate(v2, fw, cw, slow=sw); Z = (np.exp(1j * phase(v2)) * evaluate(v2, fz, cz, slow=sz)).real
    err = np.sqrt((W.real - truth[0]) ** 2 + (W.imag - truth[1]) ** 2 + (Z - truth[2]) ** 2)
    near = np.abs(v2 - day(2026)) < 365.25 * 75
    # beyond the span the series must stay believable: check it keeps the right distance from the planet
    far = np.linspace(day(1549.95), day(2650.1), 20000)
    size2 = np.sqrt(np.abs(evaluate(far, fw, cw, slow=sw)) ** 2 + (np.exp(1j * phase(far)) * evaluate(far, fz, cz, slow=sz)).real ** 2)
    order, oz = (np.argsort(-np.abs(cw)), np.argsort(-np.abs(cz))) if sw is None else (range(fw.size), range(fz.size))
    num = lambda q, d=2: round(float(q), d)
    return name, {
        "period": round(float(2 * np.pi / (poly[1] / 1e5)), 8), "a": round(float(size), 1), "from": y0, "to": y1,
        "frame": [round(float(q), 10) for q in F.ravel()],
        "phase": [float(f"{q:.14g}") for q in (poly[0] % (2 * np.pi), poly[1] / 1e5, poly[2] / 1e10)],
        "w": [[float(f"{fw[i]:.11g}"), num(cw[i].real), num(cw[i].imag)] for i in order],
        "z": [[float(f"{fz[i]:.11g}"), num(cz[i].real), num(cz[i].imag)] for i in oz],
        "error": {"rms": num(np.sqrt((err ** 2).mean()), 1), "max": num(err.max(), 1), "rmsNow": num(np.sqrt((err[near] ** 2).mean()), 1), "maxNow": num(err[near].max(), 1)},
        "range": [num(size2.min(), 0), num(size2.max(), 0)],
        **({} if sw is None else {"drift": {"scale": 2.2e5, "w": [[[num(q.real), num(q.imag)] for q in d] for d in sw], "z": [[[num(q.real), num(q.imag)] for q in d] for d in sz]}}),
    }


if __name__ == "__main__":
    folder, dest = sys.argv[1], Path(sys.argv[2])
    names = sys.argv[3:] or list(MOONS)
    done = {}
    print(f"{'moon':10} {'orbit km':>9} {'period d':>10} {'terms':>6} | whole span: rms, worst km | 1951-2101: rms, worst km", flush=True)
    with ProcessPoolExecutor(3) as pool:
        for name, d in pool.map(fit, [(folder, n) for n in names]):
            done[name] = d; e = d["error"]
            print(f"{name:10} {d['a']:9.0f} {d['period']:10.5f} {len(d['w']):3}+{len(d['z']):2} | {e['rms']:8.1f} {e['max']:8.1f}        | {e['rmsNow']:8.1f} {e['maxNow']:8.1f} | distance {d['range'][0]:.0f}-{d['range'][1]:.0f}", flush=True)
    dest.write_text(json.dumps({"source": "Fitted to NASA JPL satellite ephemerides MAR099, JUP365, SAT441, URA184, NEP097, PLU060",
                                "frame": "J2000 ecliptic", "unit": "km", "time": "TDB days from J2000", "moons": done}, separators=(",", ":")).replace('},"', '},\n"'))
    print(dest, dest.stat().st_size, "bytes")
