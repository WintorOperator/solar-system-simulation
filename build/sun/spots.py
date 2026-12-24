import sys, os, re, glob, json, datetime as dt
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

FACTOR = 1.4          # recommended by solarcyclescience.com for USAF/NOAA areas after 1976
MINAREA = int(os.environ.get('MINAREA', '25'))

obs = {}              # (date, group) -> [time, area, lat, lon]
have = set()          # dates with any record that is not a "missing day"

def add(date, t, group, area, lat, lon):
    key = (date, group)
    if key not in obs or area > obs[key][1]:
        obs[key] = [t, area, lat, lon]

for fn in sorted(glob.glob(DL + '/rgo/g[0-9]*.txt')):
    for line in open(fn, encoding='latin-1'):
        if len(line) < 60:
            continue
        date = dt.date(int(line[0:4]), int(line[4:6]), int(line[6:8]))
        frac = float(line[8:12])
        grp = line[12:20].strip()
        if not grp or int(grp) == 0:
            continue
        have.add(date)
        area = float(line[39:44] or 0)
        if date.year >= 1977:
            area *= FACTOR
        lon, lat = float(line[57:62]), float(line[63:68])
        t = dt.datetime(date.year, date.month, date.day) + dt.timedelta(days=frac)
        add(date, t, int(grp), area, lat, lon)
last_file = max(have)

# NOAA Solar Region Summaries for the days after the last yearly file
def srs(path):
    txt = open(path, encoding='latin-1').read()
    m = re.search(r':Issued:\s+(\d{4} \w{3} \d{1,2})', txt)
    date = dt.datetime.strptime(m.group(1), '%Y %b %d').date()
    sec = txt.split('I.  Regions with Sunspots')[1].split('IA.')[0]
    rows = []
    for line in sec.splitlines():
        m = re.match(r'\s*(\d{4})\s+([NS])(\d\d)([EW])(\d\d)\s+(\d{1,3})\s+(\d{1,4})\s', line)
        if m:
            n, ns, la, ew, _, lo, a = m.groups()
            rows.append((10000 + int(n), float(la) * (1 if ns == 'N' else -1), float(lo), float(a)))
    return date, rows

files = sorted(glob.glob(DL + '/srs/*SRS.txt')) + [DL + '/swpc/srs.txt']
for path in files:
    date, rows = srs(path)
    if date <= last_file:
        continue
    have.add(date)
    for n, lat, lon, a in rows:
        add(date, dt.datetime(date.year, date.month, date.day), n, a * FACTOR, lat, lon)
# days for which only the SWPC 30-day JSON has data
for x in json.load(open(DL + '/swpc/solar_regions.json')):
    date = dt.date.fromisoformat(x['observed_date']) + dt.timedelta(days=1)
    if date > last_file and date not in have and x['area']:
        obs_key = (date, 10000 + x['region'])
        add(date, dt.datetime(date.year, date.month, date.day), obs_key[1], x['area'] * FACTOR,
            float(x['latitude']), float(x['carrington_longitude']))
have |= {d for d, _ in obs}

byg = {}
for (date, g), v in obs.items():
    byg.setdefault(g, []).append((date, v))
passages = []
for g, lst in byg.items():
    lst.sort()
    cur = [lst[0]]
    for item in lst[1:]:
        # a new disk passage if the number is seen again more than 13 days after the first day,
        # or after more than 6 days without it
        if (item[0] - cur[0][0]).days > 15 or (item[0] - cur[-1][0]).days > 6:
            passages.append((g, cur))
            cur = []
        cur.append(item)
    passages.append((g, cur))

def wrap(d):
    return (d + 1800) % 3600 - 1800

out, kept = [], []
for g, lst in passages:
    if max(v[1] for _, v in lst) < MINAREA:
        continue
    while round(lst[0][1][1]) == 0:      # leading and trailing days with no measurable area add nothing
        lst = lst[1:]
    while round(lst[-1][1][1]) == 0:
        lst = lst[:-1]
    d0 = lst[0][0]
    days = {(d - d0).days: (round(v[1]), round(v[2] * 10), round(v[3] * 10)) for d, v in lst}
    n = max(days) + 1
    seq = []
    for i in range(n):
        if i in days:
            seq.append(days[i])
            continue
        a = max(j for j in days if j < i)
        b = min(j for j in days if j > i)
        f = (i - a) / (b - a)
        A, B = days[a], days[b]
        # one missing day, or days with no observations at all: interpolate the area;
        # otherwise the group showed no spots that day
        missing = (b - a == 2) or (d0 + dt.timedelta(days=i)) not in have
        area = round(A[0] + (B[0] - A[0]) * f) if missing else 0
        seq.append((area, round(A[1] + (B[1] - A[1]) * f), round(A[2] + wrap(B[2] - A[2]) * f) % 3600))
    code = []
    prev = seq[0]
    for a, la, lo in seq:
        code += [a, la - prev[1], wrap(lo - prev[2])]
        prev = (a, la, lo)
    t0 = lst[0][1][0]
    out.append([u(t0), seq[0][1], seq[0][2] % 3600, encode(code)])
    kept.append((g, d0, seq))
order = sorted(range(len(out)), key=lambda i: (out[i][0], out[i][1], out[i][2]))
out = [out[i] for i in order]
kept = [kept[i] for i in order]

# cycles (SILSO)
ms = []
for line in open(DL + '/silso/SN_ms.csv'):
    p = line.split(';')
    v = float(p[3])
    if v >= 0:
        ms.append((int(p[0]), int(p[1]), v))
tab = []
for line in open(DL + '/silso/TableCyclesMiMa.txt'):
    p = line.split()
    if p and p[0].isdigit() and 1 <= int(p[0]) <= 25:
        tab.append(p)
def mid(y, m):
    return u(dt.datetime(int(y), int(m), 15, 12))
cycles = []
for p in tab:
    n = int(p[0])
    if len(p) >= 7 and n < 25:
        cycles.append([n, mid(p[1], p[2]), mid(p[4], p[5]), float(p[6])])
    else:  # cycle 25: maximum taken from the smoothed monthly series
        best = max((x for x in ms if (x[0], x[1]) >= (int(p[1]), int(p[2]))), key=lambda x: x[2])
        cycles.append([n, mid(p[1], p[2]), mid(best[0], best[1]), best[2]])
        print('cycle 25 max', best)

last = max(d for d, _ in obs)
last_obs = max(have)
obj = {
    'source': ('Royal Observatory Greenwich and USAF/NOAA daily sunspot group files (D. Hathaway, '
               f'solarcyclescience.com) to {last_file.isoformat()}, then NOAA SWPC Solar Region Summaries. '
               f'USAF/NOAA areas after 1976 multiplied by {FACTOR}. Solar cycles from SILSO, Royal Observatory of Belgium, Brussels.'),
    'from': min(r[0] for r in out),
    'until': u(dt.datetime(last_obs.year, last_obs.month, last_obs.day)),
    'rows': out,
    'cycles': cycles,
}
dump('spots.json', obj)
print('rows', len(out), 'of passages', len(passages), 'days', sum(len(k[2]) for k in kept), 'last file', last_file, 'last', last_obs)
json.dump([[g, str(d), s] for g, d, s in kept], open(S + '/stage2/sun/_spots_check.json', 'w'))
