import sys, os, re, html, datetime as dt
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import flares, sci

D = dt.datetime
H = dt.timedelta
flare_rows, flare_events, stats = flares.build()
print('flares', len(flare_rows), stats)

def page_cells(path, tag):
    s = open(path, encoding='latin-1').read()
    for row in re.findall(r'<tr.*?(?=<tr|</table|$)', s, re.S | re.I):
        yield [' '.join(html.unescape(re.sub(r'<[^>]*>', '', c)).split()) for c in re.split(tag, row, flags=re.I)[1:]]

# Richardson and Cane: LASCO CME time -> disturbance time at Earth
icme = []
for c in page_cells(DL + '/icme/icmetable2.htm', r'<td[^>]*>'):
    if len(c) < 15:
        continue
    a = re.match(r'(\d{4}/\d\d/\d\d \d{4})', c[0])
    if not a:
        continue
    day, lasco = None, []          # (time, is a halo); later entries may omit the date
    for m in re.finditer(r'(\d{4}/\d\d/\d\d)?\s*\b(\d{4})\b(?!/)\s*(H?)', c[-1]):
        day = m[1] or day
        if day:
            lasco.append((D.strptime(f'{day} {m[2]}', '%Y/%m/%d %H%M'), m[3] == 'H'))
    icme.append((D.strptime(a[1], '%Y/%m/%d %H%M'), lasco))

# science-scale class for the flare the CME catalogue names
allsci = sorted((sci.when(e['start']), e['c'] if 'c' in e else e['cls'], e['flux'])
                for e in [dict(x, c=x['cls']) for x in sci.events()] if 'start' in e and e['flux'] > 0)
import bisect
starts = [x[0] for x in allsci]

def science_class(cls, onset):
    m = re.fullmatch(r'([ABCMX])(\d+\.?\d*)', cls)
    if not m:
        return ''
    f = flares.LET[m[1]] * float(m[2])
    scaled = f / 0.7 if onset is None or onset < D(2017, 7, 1) else f
    if onset is not None:
        near_list = [r for r, e in zip(flare_rows, flare_events)
                     if e['start'] and min(abs((e['start'] - onset).total_seconds()), abs((e['t'] - onset).total_seconds())) <= 1200
                     and (0.6 < e['f'] / scaled < 1.6 or (m[1] == 'X' and e['f'] >= 1e-4))]
        if near_list:
            return max(near_list, key=lambda r: flares.flux_of(r[1]))[1]
        i = bisect.bisect_left(starts, onset - H(minutes=20))
        best = None
        while i < len(starts) and starts[i] <= onset + H(minutes=20):
            if 0.6 < allsci[i][2] / scaled < 1.6:
                d = abs((starts[i] - onset).total_seconds())
                if best is None or d < best[0]:
                    best = (d, allsci[i][1])
            i += 1
        if best:
            return best[1]
    if scaled >= 1e-4 * 0.9995:
        return 'X%.1f' % (scaled / 1e-4)
    k = 'M' if scaled >= 9.95e-6 else 'C' if scaled >= 9.95e-7 else 'B'
    return '%s%.1f' % (k, scaled / flares.LET[k])

# SOHO/LASCO full-halo CMEs
def num(s):
    m = re.match(r'\s*(\d+)', s)
    return int(m[1]) if m else None

cmes, cme_times = [], []
for c in page_cells(DL + '/cdaw/halo.html', r'<t[dh][^>]*>'):
    if len(c) < 10 or not re.match(r'\d{4}/\d\d/\d\d$', c[0]):
        continue
    t = D.strptime(c[0] + ' ' + c[1], '%Y/%m/%d %H:%M:%S')
    speed = num(c[3]) or num(c[2])
    loc = re.fullmatch(r'([NS])(\d\d)([EW])(\d{2,3})', c[6].strip())
    lat = lon = None
    front = 0
    if loc:
        lat = int(loc[2]) * (1 if loc[1] == 'N' else -1)
        lon = int(loc[4]) * (1 if loc[3] == 'W' else -1)
        front = 1 if abs(lon) <= 90 else 0
    onset = None
    m = re.match(r'(\d\d):(\d\d)', c[8])
    if m:
        onset = D(t.year, t.month, t.day, int(m[1]), int(m[2]))
        if onset > t + H(hours=2):
            onset -= H(days=1)
    arr = None
    match = [(abs((l - t).total_seconds()), a) for a, ls in icme for l, _ in ls if abs((l - t).total_seconds()) <= 5400]
    if match:
        arr = min(match)[1]
    cmes.append([u(t), speed, lat, lon, front, science_class(c[7].strip(), onset), None if arr is None else u(arr)])
    cme_times.append(t)
cmes.sort(key=lambda r: r[0])
print('cmes', len(cmes), 'paired', sum(r[6] is not None for r in cmes), 'last', max(cme_times), 'no speed', sum(r[1] is None for r in cmes))

# ---------------- great storms ----------------
dst = {}
for f in sorted(__import__('glob').glob(DL + '/ngdc_dst/dst19*.txt')):
    for line in open(f):
        if line.startswith('DST'):
            day = D(1900 + int(line[3:5]), int(line[5:7]), int(line[8:10]))
            base = int(line[16:20].strip() or 0) * 100
            for i in range(24):
                v = int(line[20 + 4 * i:24 + 4 * i])
                if v != 9999:
                    dst[day + H(hours=i)] = base + v
for line in open(DL + '/omni/omni2_all_years.dat'):
    p = line.split()
    if int(p[0]) >= 1963 and int(p[40]) != 99999:
        dst[D(int(p[0]), 1, 1) + H(days=int(p[1]) - 1, hours=int(p[2]))] = int(p[40])

kp = []
for line in open(DL + '/gfz/Kp_ap_since_1932.txt'):
    if line[0] != '#':
        p = line.split()
        kp.append((D(int(p[0]), int(p[1]), int(p[2]), int(float(p[3]))), float(p[7])))
kpmap = dict(kp)

def merged9():
    g = []
    for t, k in kp:
        if k >= 9:
            if g and (t - g[-1][-1]).total_seconds() <= 48 * 3600:
                g[-1].append(t)
            else:
                g.append([t])
    return g

def around(first, last):
    a, b = first - H(hours=24), last + H(hours=36)
    ks = []
    t = D(a.year, a.month, a.day)
    while t <= b:
        if t in kpmap and t >= a:
            ks.append((kpmap[t], t))
        t += H(hours=3)
    ds = [(v, t) for t, v in dst.items() if a <= t <= b]
    return ks, ds

def num_kp(k):
    r = round(k, 2)
    return int(r) if r == int(r) else r

def day_title(t):
    return f'{t.day} {t:%B %Y}'

# departure from the Sun: flare or CME time (UTC)
def departure(peak):
    c = [(a, ls) for a, ls in icme if ls and -6 * 3600 <= (peak - a).total_seconds() <= 48 * 3600]
    if not c:
        return None
    ls = max(c)[1]
    return next((l for l, halo in ls if halo), ls[0][0])

PLAIN = 'The Kp index reached 9, the top of its scale.'
# date of the storm (UTC) -> title, sentence, departure from the Sun
STORY = {
    '1940-03-24': ('March 1940 storm', 'A very great storm that badly disturbed communications in the United States.', None),
    '1957-09-04': ('September 1957 storm', 'A great storm during the most active solar cycle yet recorded.', None),
    '1958-02-11': ('February 1958 storm', 'One of the deepest storms of the space age, measured by the Dst index.', None),
    '1959-07-15': ('July 1959 storm', 'One of the deepest storms of the space age, measured by the Dst index.', None),
    '1967-05-25': ('May 1967 storm', 'Polar radars were blinded, and the US military checked for attack until the Sun proved to be the cause.', None),
    '1972-08-04': ('August 1972 storm', 'Its cloud reached Earth in 14.6 hours, a record, and it set off sea mines off North Vietnam.', D(1972, 8, 4, 6, 19)),
    '1989-03-13': ('March 1989 Quebec blackout', 'The storm cut power across Quebec for nine hours, and auroras reached Texas and Florida.', D(1989, 3, 10, 19, 12)),
    '2000-07-15': ('Bastille Day storm, 2000', 'A huge flare on France’s national day sent a cloud straight at Earth.', D(2000, 7, 14, 10, 24)),
    '2003-10-29': ('Halloween storms, 2003', 'Weeks of huge flares, a power cut in Sweden, and auroras as far south as Texas.', D(2003, 10, 28, 11, 10)),
    '2024-05-11': ('May 2024 great aurora', 'Auroras were seen very far from the poles, even in the Florida Keys, Puerto Rico and Hawaii.', None),
}
storms = []
for g in merged9():
    ks, ds = around(g[0], g[-1])
    low = min(ds) if ds else None
    peak = low[1] if low else g[0] + H(minutes=90)
    key = g[0].strftime('%Y-%m-%d')
    if key in STORY:
        title, text, dep = STORY[key]
    else:
        title, text, dep = day_title(g[0]) + ' storm', PLAIN, None
    if dep is None and g[0].year >= 1996:
        dep = departure(peak)
    storms.append([u(peak), num_kp(max(k for k, _ in ks)), low[0] if low else None, title, text,
                   None if dep is None else u(dep)])

# other notable storms since 1932 (Kp below 9)
for start, title, text in [
        (D(1938, 1, 25, 18), 'Fátima storm, January 1938', 'Red auroras lit the sky over much of Europe, and many people thought a great fire was burning.'),
        (D(2003, 11, 20, 15), '20 November 2003 storm', 'The deepest storm of solar cycle 23, measured by the Dst index.'),
        (D(2024, 10, 10, 21), 'October 2024 aurora', 'A fast cloud from a large flare brought bright auroras far from the poles again.'),
        (D(2025, 11, 12, 0), 'November 2025 aurora', 'The deepest storm of 2025, with auroras seen as far south as Florida.'),
        (D(2026, 1, 19, 21), 'January 2026 storm', 'The deepest storm of 2026, after a cloud that crossed from the Sun in about 25 hours.')]:
    ks, ds = around(start, start)
    low = min(ds) if ds else None
    peak = low[1] if low else start + H(minutes=90)
    dep = departure(peak) if start.year >= 1996 else None
    storms.append([u(peak), num_kp(max(k for k, _ in ks)), low[0] if low else None, title, text,
                   None if dep is None else u(dep)])

# before 1932: published dates and estimates (proleptic Gregorian dates)
def old(when, dstv, title, text, dep=None):
    storms.append([u(when), None, dstv, title, text, None if dep is None else u(dep)])

old(D(1582, 3, 18, 12), None, 'Great aurora of March 1582', 'Auroras were seen unusually far south. The date was 8 March in the old calendar.')
old(D(1621, 9, 12, 12), None, 'Great aurora of 1621', 'Seen across France, it was described by the astronomer Pierre Gassendi.')
old(D(1716, 3, 17, 12), None, 'Great aurora of March 1716', 'A great display over Europe led Edmond Halley to write a famous account of auroras.')
old(D(1730, 2, 15, 12), None, 'Great storm of February 1730', 'Old records of the aurora suggest a storm at least as strong as that of March 1989.')
old(D(1770, 9, 17, 12), None, 'Great aurora of September 1770', 'Skies glowed red over China and Japan, far from the poles, night after night.')
old(D(1859, 9, 2, 6), None, 'Carrington Event, 1859', 'The most famous storm of all: auroras reached the tropics and telegraph wires sparked.', D(1859, 9, 1, 11, 18))
old(D(1870, 10, 24, 18), None, 'Great aurora of October 1870', 'Auroras were seen from cities as far south as Cairo and Baghdad.')
old(D(1872, 2, 4, 18), -834, 'Great storm of February 1872', 'Among the strongest known. Its Dst is an estimate from old records.')
old(D(1882, 11, 17, 18), None, 'Great aurora of November 1882', 'Telegraphs failed, and watchers in England saw a strange beam of light cross the sky.')
old(D(1909, 9, 25, 12), -595, 'Great storm of September 1909', 'A storm about as strong as that of March 1989. Its Dst is an estimate.')
old(D(1921, 5, 15, 12), -907, 'New York Railroad Storm, 1921', 'Telegraphs failed and fires broke out. The Dst is an estimate, give or take 132.')
storms.sort(key=lambda r: r[0])
for s in storms:
    assert len(s[4]) <= 150, s[4]
print('storms', len(storms))

obj = {
    'sources': [
        'Flares: NOAA NCEI GOES XRS science-quality flare summaries (GOES 8 to 19) and NOAA XRS reports 1975 to 2017; SWPC entries and positions from the Heliophysics Event Knowledgebase (lmsal.com/hek).',
        'Flare classes are on the present-day science scale (true flux). Where no science-quality value exists, the old operational value is divided by 0.7.',
        'CMEs: SOHO/LASCO halo CME catalogue, CDAW Data Center, NASA and The Catholic University of America, with the Naval Research Laboratory. SOHO is a project of ESA and NASA.',
        'Arrivals: Richardson and Cane, Near-Earth interplanetary coronal mass ejections list.',
        'Kp: GFZ Helmholtz Centre for Geosciences, CC BY 4.0. Dst: World Data Center for Geomagnetism, Kyoto (via NOAA NCEI 1957 to 1962 and NASA OMNI from 1963, recent values provisional).',
        'Older storms and stories: Wikipedia, List of solar storms and related articles, CC BY-SA; Hayakawa and others on 1582, 1730, 1770 and 1872; arXiv 1507.05191 on 1716; Popular Science Monthly volume 24 (1884) on 1621. News and agency reports on 2024 to 2026.',
    ],
    'flares': flare_rows, 'cmes': cmes, 'storms': storms,
}
dump('storms.json', obj)
