"""Collect each world's size and spin from NASA/NAIF's pck00011.tpc (the IAU 2015 rotation report).

Usage: python rotation.py path/to/pck00011.tpc path/to/gm_de440.tpc path/to/sats ../data/moons.json ../data/rotation.json

Angles are in degrees. For a body:
  ra  = ra0 + ra1 T + ra2 T^2 + sum(nra[i] sin(angle_i))      (dec uses cos, pm uses sin)
  pm  = pm0 + pm1 d + pm2 d^2 + ...                           d = TDB days, T = d/36525, from J2000
  angle_i = a0 + a1 T (+ a2 T^2 ...) from the parent planet's list
"fix" is an extra turn in degrees, [c0, c1 T, c2 T^2], that keeps a tidally locked moon facing its planet over
the whole timeline. The IAU formulas are tuned to recent decades and drift by a few degrees over centuries;
the correction is measured against the same JPL orbits the moons follow here.
"""
import json, sys
from pathlib import Path
import numpy as np
import spiceypy as sp

E = np.radians(84381.448 / 3600)
ECL = np.array([[1, 0, 0], [0, np.cos(E), np.sin(E)], [0, -np.sin(E), np.cos(E)]])
IDS = {"sun": 10, "mercury": 199, "venus": 299, "earth": 399, "moon": 301, "mars": 499, "phobos": 401, "deimos": 402,
       "jupiter": 599, "io": 501, "europa": 502, "ganymede": 503, "callisto": 504,
       "saturn": 699, "mimas": 601, "enceladus": 602, "tethys": 603, "dione": 604, "rhea": 605, "titan": 606, "iapetus": 608,
       "uranus": 799, "ariel": 701, "umbriel": 702, "titania": 703, "oberon": 704, "miranda": 705,
       "neptune": 899, "triton": 801, "pluto": 999, "charon": 901}


def pool(name):
    try: return [float(v) for v in sp.gdpool(name, 0, 200)]
    except sp.utils.exceptions.SpiceyError: return []


def trim(v):
    while v and v[-1] == 0: v = v[:-1]
    return v


def angles(system, T):
    a = pool(f"BODY{system}_NUT_PREC_ANGLES")
    if not a: return np.zeros((0, np.size(T)))
    deg = int((pool(f"BODY{system}_MAX_PHASE_DEGREE") or [1])[0]) + 1
    a = np.array(a).reshape(-1, deg)
    return sum(a[:, [k]] * np.asarray(T)[None] ** k for k in range(deg))


def matrix(b, d, system):
    """Body-fixed axes in the J2000 ecliptic frame, shape (n, 3, 3), rows = x, y, z axes."""
    T = d / 36525; A = np.radians(angles(system, T))
    poly = lambda c, x: sum(q * x ** k for k, q in enumerate(c))
    s = lambda c, f: (np.array(c)[:, None] * f(A[:len(c)])).sum(0) if c else 0
    ra = np.radians(poly(b["ra"], T) + s(b.get("nra"), np.sin)); de = np.radians(poly(b["dec"], T) + s(b.get("ndec"), np.cos))
    w = np.radians(poly(b["pm"], d) + s(b.get("npm"), np.sin) + poly(b.get("fix", [0]), T))
    z = np.stack([np.cos(de) * np.cos(ra), np.cos(de) * np.sin(ra), np.sin(de)], -1)
    q = np.stack([-np.sin(ra), np.cos(ra), 0 * ra], -1); m = np.cross(z, q)
    x = np.cos(w)[:, None] * q + np.sin(w)[:, None] * m
    return np.stack([x, np.cross(z, x), z], 1) @ ECL.T


def orbit(m, d):
    ph = sum(c * d ** k for k, c in enumerate(m["phase"]))
    def total(k):
        f = np.array(m[k]).reshape(-1, 3); s = np.exp(1j * np.outer(d, f[:, 0])) @ (f[:, 1] + 1j * f[:, 2])
        if "drift" in m:
            T = np.polynomial.chebyshev.chebvander(d / m["drift"]["scale"], len(m["drift"][k][0]))[:, 1:]
            for j, c in enumerate(m["drift"][k]): s = s + np.exp(1j * f[j, 0] * d) * (T @ (np.array(c) @ [1, 1j]))
        return np.exp(1j * ph) * s
    w = total("w"); z = total("z").real
    return np.stack([w.real, w.imag, z], -1) @ np.array(m["frame"]).reshape(3, 3)


if __name__ == "__main__":
    pck, gm, sats, moons, dest = map(Path, sys.argv[1:6])
    sp.furnsh(str(pck)); sp.furnsh(str(gm))
    moons = json.loads(moons.read_text())["moons"] if moons.exists() else {}
    out = {}
    for name, i in IDS.items():
        b = {"id": i, "radii": pool(f"BODY{i}_RADII"), "gm": pool(f"BODY{i}_GM")[0] if pool(f"BODY{i}_GM") else None,
             "ra": trim(pool(f"BODY{i}_POLE_RA")), "dec": trim(pool(f"BODY{i}_POLE_DEC")), "pm": trim(pool(f"BODY{i}_PM"))}
        for k, v in (("nra", "RA"), ("ndec", "DEC"), ("npm", "PM")):
            c = trim(pool(f"BODY{i}_NUT_PREC_{v}"))
            if c: b[k] = c
        out[name] = b
    print(f"{'moon':10} {'mean turn off':>14} | drift of the planet-facing side, degrees at 1650, 1850, 2025, 2200, 2400 | after")
    for name, m in moons.items():
        b = out[name]; system = b["id"] // 100
        d = np.linspace((m["from"] - 2000) * 365.25 + 50, (m["to"] - 2000) * 365.25 - 50, 40000)
        def facing(d):
            r = np.einsum("nij,nj->ni", matrix(b, d, system), -orbit(m, d))
            return np.degrees(np.arctan2(r[:, 1], r[:, 0]))
        v = facing(d); T = d / 36525
        mean = np.degrees(np.angle(np.exp(1j * np.radians(v)).mean()))
        c = np.polynomial.polynomial.polyfit(T, np.degrees(np.unwrap(np.radians(v))), 2)
        near = lambda y: round(float(np.polynomial.polynomial.polyval((y - 2000) / 100, c)), 2)
        base = facing(np.linspace(6000, 12000, 20000)); base = float(np.degrees(np.angle(np.exp(1j * np.radians(base)).mean())))
        # keep the IAU's present-day value; remove only the drift away from it
        fix = [float(c[0] - base - 0), float(c[1]), float(c[2])]
        now = 0.26; fix[0] = -(fix[1] * now + fix[2] * now * now)
        if max(abs(near(y) - near(2026)) for y in (1650, 2400)) > .05: b["fix"] = [round(q, 6) for q in fix]
        after = facing(d); s = after.std()
        print(f"{name:10} {mean:14.3f} | {[near(y) for y in (1650, 1850, 2025, 2200, 2400)]} | now {base:.3f}, wobble {s:.2f}")
    ang = {}
    for k in range(1, 10):
        a = pool(f"BODY{k}_NUT_PREC_ANGLES")
        if a: ang[k] = np.array(a).reshape(-1, int((pool(f"BODY{k}_MAX_PHASE_DEGREE") or [1])[0]) + 1).tolist()
    gms = {str(k): pool(f"BODY{k}_GM")[0] for k in (*range(1, 11), 199, 299, 399, 499, 599, 699, 799, 899, 999)}
    dest.write_text(json.dumps({"source": "NAIF pck00011.tpc (IAU WGCCRE 2015) and gm_de440.tpc", "angles": ang, "gm": gms, "bodies": out}, separators=(",", ":")).replace("},\"", "},\n\""))
    print(dest, dest.stat().st_size, "bytes")
