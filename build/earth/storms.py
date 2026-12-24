#!/usr/bin/env python3
"""Build storms.json from the IBTrACS v04r01 "ALL" csv.
Usage: python -I build_storms.py [scratch_root] [--truth FILE]
Reads <root>/dl/ibtracs/ALL.csv and famous_storms.json next to this script."""
import csv, collections, datetime as dt, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
args = [a for a in sys.argv[1:]]
truth_path = None
if '--truth' in args:
    i = args.index('--truth'); truth_path = args[i+1]; del args[i:i+2]
ROOT = os.environ['WORK']; OUT = os.path.join(ROOT, 'stage2/earth')
J2000 = dt.datetime(2000, 1, 1, 12)
SOURCE = ('NOAA NCEI IBTrACS v04r01 (International Best Track Archive for Climate Stewardship), '
          'https://www.ncei.noaa.gov/products/international-best-track-archive')
# agency column, factor to a 1-minute wind (10-minute values / 0.88, CMA 2-minute / 0.96)
AGENCIES = [('TOKYO', 1/0.88), ('BOM', 1/0.88), ('REUNION', 1/0.88), ('NADI', 1/0.88),
            ('WELLINGTON', 1/0.88), ('NEWDELHI', 1/0.93), ('HKO', 1/0.88), ('CMA', 1/0.96),
            ('KMA', 1/0.88), ('MLC', 1.0), ('NEUMANN', 1.0), ('DS824', 1.0), ('TD9636', 1.0), ('TD9635', 1.0)]

def num(x, k):
    try:
        v = float(x.get(k, '').strip())
    except ValueError:
        return None
    return v if v > 0 else None

def wind(x):
    for k in ('USA_WIND', 'WMO_WIND'):
        v = num(x, k)
        if v: return v
    for a, f in AGENCIES:
        v = num(x, a + '_WIND')
        if v: return v * f
    return 0.0

def pres(x):
    for k in ['USA_PRES', 'WMO_PRES'] + [a + '_PRES' for a, _ in AGENCIES]:
        v = num(x, k)
        if v and 850 <= v <= 1050: return v
    return None

def r5(w): return int(w / 5 + 0.5)          # in units of 5 kt
def lon10(l):
    v = int(round(l * 10))
    v = (v + 1800) % 3600 - 1800
    return 1800 if v == -1800 else v

def nice(name):
    if name in ('UNNAMED', 'NOT_NAMED', 'NOT NAMED', ''): return ''
    def cap(w):
        w = w.capitalize()
        if w.startswith('Mc') and len(w) > 2: w = 'Mc' + w[2:].capitalize()
        if len(w) > 2 and w[1] in "'’": w = w[:2] + w[2:].capitalize()
        return w.replace("'", '’')
    parts = [p for p in name.split(':') if p]
    return ' / '.join(''.join(cap(t) if t not in '- ' else t for t in re.split(r'([- ])', p) if t) for p in parts)

def num46(v):
    z = 2*v if v >= 0 else -2*v - 1
    out = []
    while True:
        d, z = z % 46, z // 46
        c = chr(35 + (46 if z else 0) + d)
        out.append('!' if c == '\\' else c)
        if not z: return ''.join(out)

def load():
    r = csv.DictReader(open(os.path.join(ROOT, 'dl/ibtracs/ALL.csv'), newline=''))
    next(r)  # units line
    S = collections.OrderedDict()
    for x in r:
        if x['TRACK_TYPE'].startswith('spur'): continue
        S.setdefault(x['SID'], []).append(x)
    return S

def build():
    out = []; until = ''
    for sid, v in load().items():
        v.sort(key=lambda x: x['ISO_TIME'])
        until = max(until, v[-1]['ISO_TIME'][:10])
        pts = {}
        for x in v:
            t = dt.datetime.fromisoformat(x['ISO_TIME'])
            if t.hour % 6 == 0 and t.minute == 0 and t.second == 0:
                pts.setdefault(t, x)
        if not pts:                      # very short storm: one point at the nearest 6-hour time
            t = dt.datetime.fromisoformat(v[0]['ISO_TIME'])
            t0 = dt.datetime(t.year, t.month, t.day)
            pts[t0 + dt.timedelta(hours=6*int((t - t0).total_seconds()/21600 + 0.5))] = v[0]
        ts = sorted(pts)
        P = []; t = ts[0]; i = 0
        while t <= ts[-1]:
            if t in pts:
                x = pts[t]
                P.append((int(round(float(x['LAT'])*10)), lon10(float(x['LON'])), r5(wind(x))))
            else:                        # short gap: linear interpolation
                a = max(s for s in ts if s < t); b = min(s for s in ts if s > t)
                f = (t - a) / (b - a); A, B = pts[a], pts[b]
                la = float(A['LAT']) + f*(float(B['LAT']) - float(A['LAT']))
                dl = (float(B['LON']) - float(A['LON']) + 180) % 360 - 180
                wa, wb = wind(A), wind(B)
                P.append((int(round(la*10)), lon10(float(A['LON']) + f*dl), r5(wa + f*(wb-wa)) if wa and wb else 0))
            t += dt.timedelta(hours=6)
        code = []; prev = (0, 0, 0)
        for k, p in enumerate(P):
            dlat = p[0] - prev[0]
            dlon = p[1] - prev[1] if k == 0 else (p[1] - prev[1] + 1800) % 3600 - 1800
            code.append(num46(dlat) + num46(dlon) + num46(p[2] - prev[2]))
            prev = p
        u0 = round((ts[0] - J2000).total_seconds() / 86400, 5)
        wmax = max(r5(wind(x)) for x in v) * 5
        pr = [p for p in (pres(x) for x in v) if p]
        row = [nice(v[0]['NAME']), int(v[0]['SEASON']), v[0]['BASIN'], u0, len(P), wmax,
               int(round(min(pr))) if pr else 0, ''.join(code)]
        out.append((u0, sid, row, P))
    out.sort(key=lambda a: (a[0], a[1]))
    return out, until

def famous(rows, sids):
    spec = json.load(open(os.path.join(HERE, 'famous_storms.json'), encoding='utf-8'))
    idx = {s: i for i, s in enumerate(sids)}
    res = [[idx[s], title, text] for s, title, text in spec]
    res.sort()
    for _, title, text in res:
        assert len(text) <= 140, (title, len(text))
    assert len({r[0] for r in res}) == len(res)
    return res

if __name__ == '__main__':
    out, until = build()
    rows = [a[2] for a in out]; sids = [a[1] for a in out]
    doc = {'source': SOURCE, 'until': until, 'rows': rows}
    if os.path.exists(os.path.join(HERE, 'famous_storms.json')):
        doc['famous'] = famous(rows, sids)
    with open(os.path.join(OUT, 'storms.json'), 'w', encoding='utf-8') as f:
        json.dump(doc, f, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
    if truth_path:
        T = [[[round(r[3] + 0.25*k, 5), p[0]/10, p[1]/10, p[2]*5] for k, p in enumerate(P)] for _, _, r, P in out]
        json.dump(T, open(truth_path, 'w'), separators=(',', ':'))
    print(len(rows), sum(r[4] for r in rows), until, os.path.getsize(os.path.join(OUT, 'storms.json')))
