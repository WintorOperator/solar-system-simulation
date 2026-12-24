"""Tabulate how Earth's irregular spin drifts against steady atomic time (delta T = TT - UT1), 1549-2651.

Usage: python clock.py ../data/clock.json      (needs the skyfield package, which bundles the source tables)

Sources, as packaged by Skyfield: Stephenson, Morrison & Hohenkerk 2020 (Table S15) before 1973, the IERS
daily series from 1973, and the same authors' long-term parabola joined smoothly for the future.
Civil clocks: leap seconds are listed separately, so 1972-now follows real UTC.
"""
import json, sys
from pathlib import Path
import numpy as np
from skyfield.api import load

ts = load.timescale(builtin=True)
years = list(range(1549, 1973, 4)) + [round(1973 + k / 2, 1) for k in range(0, 2 * (2028 - 1973))] + list(range(2028, 2060, 2)) + list(range(2060, 2656, 5))
jd = lambda y: 2451545.0 + (y - 2000) * 365.25
t = ts.tt_jd(np.array([jd(y) for y in years]))
dt = t.delta_t
leaps = [[2441317.5, 10]] + [[float(d), int(s)] for d, s in zip(ts.leap_dates, ts.leap_offsets)]   # [Julian date, TAI - UTC]
Path(sys.argv[1]).write_text(json.dumps({
    "source": "Stephenson, Morrison & Hohenkerk 2020; IERS; via Skyfield",
    "years": years, "deltaT": [round(float(v), 2) for v in dt], "leaps": leaps}, separators=(",", ":")))
for y in (1550, 1600, 1700, 1800, 1900, 1950, 1973, 2000, 2020, 2026.5, 2030, 2050, 2100, 2200, 2400, 2650):
    print(y, round(float(ts.tt_jd(jd(y)).delta_t), 2))
print("last leap second", leaps[-1], "| rows", len(years))
