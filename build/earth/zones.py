"""The main city of every time zone, in data/zones.json: where the view from Earth starts for a visitor from that zone.

Usage: python zones.py /usr/share/zoneinfo ../../data

Source: the IANA time zone database (public domain), as every Linux computer has it: zone.tab for the places, tzdata.zi for
the older names that some browsers still use. Each entry: zone: [latitude, longitude], or the name of the zone it now means.
"""
import json, re, sys
from pathlib import Path

src, out = map(Path, sys.argv[1:3])
def degrees(s):                                    # +DDMM or +DDMMSS, +DDDMM or +DDDMMSS
    sign, d = (-1 if s[0] == "-" else 1), s[1:]; n = 2 if len(d) in (4, 6) else 3
    return round(sign * (int(d[:n]) + int(d[n:n + 2]) / 60 + (int(d[n + 2:]) / 3600 if len(d) > n + 2 else 0)), 2)

zones = {}
for line in (src / "zone.tab").read_text().splitlines():
    if line and line[0] != "#": _, at, name = line.split("\t")[:3]; la, lo = re.match(r"([+-]\d+)([+-]\d+)", at).groups(); zones[name] = [degrees(la), degrees(lo)]
older = {}
for line in (src / "tzdata.zi").read_text().splitlines():
    if line.startswith("L "): _, now, old = line.split(); older[old] = now
for old, now in older.items():
    while now in older and now not in zones: now = older[now]
    if old not in zones and now in zones and "/" in old and not old.startswith("Etc/"): zones[old] = now
(out / "zones.json").write_text(json.dumps(dict(sorted(zones.items())), separators=(",", ":"), ensure_ascii=False))
print(len(zones), "zones,", (out / "zones.json").stat().st_size, "bytes")
