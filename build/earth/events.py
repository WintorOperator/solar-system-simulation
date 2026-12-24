#!/usr/bin/env python3
"""Build events.json. Usage: python -I build_events.py [scratch_root]
Reads <root>/dl/{usgsq,noaa,gvp,fireball}/ and the hand-checked curated_events.json next to this script."""
import csv, datetime as dt, glob, json, math, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.environ['WORK']; OUT = os.path.join(ROOT, 'stage2/earth')
DL = os.path.join(ROOT, 'dl')
C = json.load(open(os.path.join(HERE, 'curated_events.json'), encoding='utf-8'))

# ---------------------------------------------------------------- time
def jdn(y, m, d, julian=None):
    if julian is None: julian = (y, m, d) < (1582, 10, 15)
    a = (14 - m) // 12; yy = y + 4800 - a; mm = m + 12*a - 3
    n = d + (153*mm + 2)//5 + 365*yy + yy//4
    return n - 32083 if julian else n - yy//100 + yy//400 - 32045

def u_of(y, m=None, d=None, h=None, mi=0, s=0):
    """-> (u, p). Unknown parts give the middle of the known interval (h unknown: 12:00 UTC)."""
    if not m:
        u = (jdn(y, 1, 1) + jdn(y+1, 1, 1) - 1)/2 - 2451545; return round(u, 5), 3
    if not d:
        n = (y+1, 1) if m == 12 else (y, m+1)
        u = (jdn(y, m, 1) + jdn(*n, 1) - 1)/2 - 2451545; return round(u, 5), 2
    u = jdn(y, m, d) - 2451545
    if h is None: return round(float(u), 5), 1
    return round(u - 0.5 + (h + mi/60 + s/3600)/24, 5), 0

def u_iso(t):  # '2011-03-11T05:46:24Z' or 'YYYY-MM-DD HH:MM[:SS]' or 'YYYY-MM-DD' / 'YYYY-MM' / 'YYYY'
    q = [int(float(x)) for x in re.findall(r'\d+(?:\.\d+)?', t)]
    if len(q) <= 3: return u_of(*q)
    return u_of(q[0], q[1], q[2], q[3], q[4], q[5] if len(q) > 5 else 0)

def km(a, b, c, d):
    p = math.pi/180
    x = math.sin((c-a)*p/2)**2 + math.cos(a*p)*math.cos(c*p)*math.sin((d-b)*p/2)**2
    return 12742*math.asin(min(1, math.sqrt(x)))

def ll(lat, lon):
    return round(float(lat), 3), round((float(lon) + 180) % 360 - 180, 3)

def noaa(n):
    return [x for f in sorted(glob.glob(os.path.join(DL, 'noaa', n + '_*.json'))) for x in json.load(open(f)).get('items', [])]

# ---------------------------------------------------------------- place names
SMALL = {'of', 'the', 'and', 'de', 'del', 'da', 'to', 'off', 'near', 'in', 'on', 'el', 'la', 'al'}
DIRS = {'N': 'north', 'S': 'south', 'E': 'east', 'W': 'west', 'NE': 'north-east', 'NW': 'north-west',
        'SE': 'south-east', 'SW': 'south-west', 'CENTRAL': 'central', 'C': 'central'}
FULLC = {'USA': 'United States', 'UK': 'United Kingdom', 'UK TERRITORY': 'British territory', 'CHINA': 'China',
         'BOSNIA-HERZEGOVINA': 'Bosnia and Herzegovina', 'MYANMAR (BURMA)': 'Myanmar', 'USA TERRITORY': 'United States territory'}
USSTATE = {'AK': 'Alaska', 'CA': 'California', 'HI': 'Hawaii', 'WA': 'Washington', 'MO': 'Missouri', 'SC': 'South Carolina',
           'MT': 'Montana', 'NV': 'Nevada', 'ID': 'Idaho', 'PR': 'Puerto Rico', 'VI': 'Virgin Islands'}

def title(s):
    words = re.split(r'([ \-/(\[])', s.strip().lower())
    out = []
    for i, w in enumerate(words):
        if i and w in SMALL: out.append(w)
        else: out.append(w[:1].upper() + w[1:])
    return ''.join(out).replace("'", '’')

def country_name(c):
    c = (c or '').strip()
    return FULLC.get(c, title(c))

def place(loc, country, area=None):
    cty = country_name(country)
    loc = re.sub(r'\s+', ' ', (loc or '').strip()).strip(' :,;')
    parts = [p.strip() for p in loc.split(':') if p.strip()]
    if parts and (parts[0] == (country or '').strip() or len(parts) > 1):
        if parts[0] == (country or '').strip() or parts[0] in FULLC: parts = parts[1:]
    if not parts: return cty
    state = None
    m = re.search(r',\s*([A-Z]{2})$', parts[-1])
    if m and m.group(1) in USSTATE:
        state = USSTATE[m.group(1)]; parts[-1] = parts[-1][:m.start()]
    if (country or '') == 'USA' and area in USSTATE: state = USSTATE[area]
    first = re.split(r'[,;]', parts[0])[0].strip()
    last = parts[-1]
    m = re.match(r'^(OFF )?(THE )?(N|S|E|W|NE|NW|SE|SW|CENTRAL|C)\.?( COAST)?$', last)
    if m and len(parts) > 1:
        base = title(first); d = DIRS[m.group(3)]
        txt = (f'Off the {d} coast of {base}' if m.group(1) else f'{d.title()} coast of {base}' if m.group(4) else f'{d.title()} {base}')
    else:
        m = re.match(r'^(N|S|E|W|NE|NW|SE|SW|C)\.? +(.*)$', first)
        txt = f'{DIRS[m.group(1)].title()} {title(m.group(2))}' if m else title(first)
    tail = state or cty
    if tail and tail.lower() not in txt.lower(): txt = f'{txt}, {tail}'
    return txt

def usgs_place(p):
    p = re.sub(r'^\d+ km [NSEW]+ of ', 'Near ', p or '').replace("'", '’')
    p = re.sub(r'^\d{4} (.*?)(,? Earthquake)', r'\1', p)
    p = p.replace(' - ', ', ')
    return p[:1].upper() + p[1:]


DIRW = {'N': 'Northern', 'S': 'Southern', 'E': 'Eastern', 'W': 'Western', 'Ne': 'North-eastern', 'Nw': 'North-western',
        'Se': 'South-eastern', 'Sw': 'South-western', 'N.': 'Northern', 'Central': 'Central', 'Northern': 'Northern',
        'Southern': 'Southern', 'Southeastern': 'South-eastern', 'Northeastern': 'North-eastern'}

def clean(s):
    """Make a catalogue place name readable."""
    for a, b in C.get('place_replace', []):
        s = s.replace(a, b)
    s = re.sub(r'\s*[\[(][^\])]*[\])]', '', s)
    m = re.match(r'^(N|S|E|W|Ne|Nw|Se|Sw|N\.|Central|Northern|Southern|Southeastern), (.+)$', s)
    if m: s = f'{DIRW[m.group(1)]} {m.group(2)}'
    s = re.sub(r'^Northeastern Coast, ', 'North-east coast of the ', s)
    s = re.sub(r'^Coast, ', 'Coast of ', s)
    s = re.sub(r'^Off Shore, ', 'Off the coast of ', s)
    s = re.sub(r'^Off Coast, ', 'Off the coast of ', s)
    s = re.sub(r'^Off Coast of ', 'Off the coast of ', s)
    s = re.sub(r'^Off Coast North Island', 'Off the coast of the North Island', s)
    s = re.sub(r'^(Off|Near) (Central|North|Northeast|East|South|Southeast|West|Sw|Nw|E|S) Coast (of )?',
               lambda m: f"{m.group(1)} the {({'Sw':'south-west','Nw':'north-west','E':'east','S':'south','Northeast':'north-east','Southeast':'south-east'}).get(m.group(2), m.group(2).lower())} coast of ", s)
    return s

# ---------------------------------------------------------------- earthquakes
def quakes():
    U = []
    for f in sorted(glob.glob(os.path.join(DL, 'usgsq', 'm*.csv'))):
        for r in csv.DictReader(open(f, newline='', encoding='utf-8')):
            if r['type'] != 'earthquake' or not r['mag']: continue
            U.append(dict(id=r['id'], u=u_iso(r['time'])[0], lat=float(r['latitude']), lon=float(r['longitude']),
                          mag=float(r['mag']), depth=float(r['depth']) if r['depth'] else None, place=r['place']))
    U = list({x['id']: x for x in U}.values())
    N = []
    for x in noaa('earthquakes'):
        if x['year'] < 1550: continue
        dth = x.get('deathsTotal', x.get('deaths'))
        big = (dth or 0) >= 1000 or x.get('deathsAmountOrderTotal', x.get('deathsAmountOrder')) == 4
        mag = x.get('eqMagnitude')
        h = x.get('hour') if x.get('minute') is not None and x['year'] >= 1900 else None
        u, p = u_of(x['year'], x.get('month'), x.get('day'), h, x.get('minute') or 0, x.get('second') or 0)
        N.append(dict(u=u, p=p, lat=x.get('latitude'), lon=x.get('longitude'), mag=mag, depth=x.get('eqDepth'),
                      deaths=dth, big=big, ts=1 if x.get('tsunamiEventId') else 0, year=x['year'],
                      place=place(x.get('locationName'), x.get('country'), x.get('area')), raw=x))
    def match(n):
        win = 1.6 if n['p'] <= 1 else 16
        best = None
        for q in U:
            dtime = abs(q['u'] - n['u'])
            if dtime > win: continue
            d = km(q['lat'], q['lon'], n['lat'], n['lon']) if n['lat'] is not None else 0
            if d > 500: continue
            if n['mag'] and abs(q['mag'] - n['mag']) > 1.3: continue
            score = dtime*400 + d - q['mag']*100
            if best is None or score < best[0]: best = (score, q)
        return best[1] if best else None
    rows, used = [], set()
    # NOAA events that qualify (largest death toll first, so it claims the USGS main shock)
    for n in sorted(N, key=lambda n: (-(n['deaths'] or 0), -(n['mag'] or 0))):
        q = match(n) if n['year'] >= 1900 else None
        if q and q['id'] in used: q = None if n['big'] else q
        if n['year'] < 1900:
            if not (n['big'] or (n['mag'] or 0) >= 7.5): continue
        else:
            if not (n['big'] or (q and q['mag'] >= 7.5 and q['id'] not in used)): continue
        if n['lat'] is None and not q: SKIPPED.append(('quake without position', n['year'], n['place'])); continue
        mag = q['mag'] if q else n['mag']
        if mag is None: mag = None
        if q: used.add(q['id']); u, p = q['u'], 0; lat, lon = q['lat'], q['lon']
        else: u, p = n['u'], n['p']; lat, lon = n['lat'], n['lon']
        depth = q['depth'] if q and q['depth'] is not None else n['depth']
        lat, lon = ll(lat, lon)
        rows.append([u, 'quake', p, lat, lon, round(mag, 1) if mag is not None else None,
                     round(depth) if depth is not None else None, n['deaths'], n['place'], n['ts']])
    for q in U:
        if q['mag'] >= 7.5 and q['id'] not in used:
            lat, lon = ll(q['lat'], q['lon'])
            rows.append([q['u'], 'quake', 0, lat, lon, round(q['mag'], 1),
                         round(q['depth']) if q['depth'] is not None else None, None, usgs_place(q['place']), 0])
    # tsunami flag for events known only from USGS
    T = [t for t in noaa('tsunamis/events'.split('/')[0]) if t['year'] >= 1900 and t.get('eventValidity', 0) >= 3
         and t.get('causeCode') in (1, 3) and t.get('latitude') is not None]
    for r in rows:
        if r[9]: continue
        for t in T:
            tu = u_of(t['year'], t.get('month'), t.get('day'))[0]
            if abs(tu - r[0]) <= 1.6 and km(r[3], r[4], t['latitude'], t['longitude']) < 300: r[9] = 1; break
    for r in rows:
        for o in C['quake_overrides']:
            if (r[5] or 0) >= o.get('minmag', 0) and abs(r[0] - u_iso(o['date'])[0]) <= 1.6 and km(r[3], r[4], o['lat'], o['lon']) < o.get('km', 400):
                if 'place' in o: r[8] = o['place']
                if 'deaths' in o: r[7] = o['deaths']
                if 'mag' in o and r[5] is None: r[5] = o['mag']
    for r in rows: r[8] = clean(r[8])
    drop = [u_iso(d)[0] for d in C.get('quake_drop', [])]
    return [r for r in rows if not (r[0] in drop and r[7] is None)]

# ---------------------------------------------------------------- eruptions
def vname(n):
    if n in C['volcano_names']: return C['volcano_names'][n]
    if ', ' in n:
        a, b = n.split(', ', 1); n = f'{b} {a}'
    return n.replace("'", '’')

def eruptions():
    V = {r['Volcano_Number']: r for r in csv.DictReader(open(os.path.join(DL, 'gvp', 'Volcanoes.csv'), newline='', encoding='utf-8-sig'))}
    E = list(csv.DictReader(open(os.path.join(DL, 'gvp', 'Eruptions.csv'), newline='', encoding='utf-8-sig')))
    NV = noaa('volcanoes')
    def I(x):
        try: return int(float(x))
        except (ValueError, TypeError): return 0
    def when(r, pre):
        y, m, d = I(r[pre+'DateYear']), I(r[pre+'DateMonth']), I(r[pre+'DateDay'])
        if not y: return None
        u, p = u_of(y, m or None, (d or None) if m else None)
        du, yu = I(r.get(pre+'DateDayUncertainty')), I(r.get(pre+'DateYearUncertainty'))
        mod = (r.get(pre+'DateDayModifier') or '') + (r.get(pre+'DateYearModifier') or '')
        if yu >= 1 or du > 200: p = 3
        elif du > 20 or (mod.strip() and p < 2): p = max(p, 2)
        return u, p
    rows, famous_used = [], set()
    for r in E:
        if r['Activity_Type'] != 'Confirmed Eruption' or not r['StartDateYear'] or I(r['StartDateYear']) < 1550: continue
        y = I(r['StartDateYear'])
        vei = I(r['ExplosivityIndexMax']) if r['ExplosivityIndexMax'] not in ('', None) else None
        fam = None
        for i, f in enumerate(C['eruption_famous']):
            if f['number'] == r['Volcano_Number'] and f['start'] == f"{y}-{I(r['StartDateMonth']):02d}-{I(r['StartDateDay']):02d}":
                fam = f; famous_used.add(i)
        if not fam and not (vei is not None and (vei >= 4 or (vei == 3 and y >= 1900))): continue
        u, p = when(r, 'Start')
        end = when(r, 'End')
        v = V[r['Volcano_Number']]
        lat, lon = float(v['Latitude']), float(v['Longitude'])
        name = vname(v['Volcano_Name']); country = C['country_names'].get(v['Country'], v['Country'])
        endy = I(r['EndDateYear']) or y
        deaths = None
        for n in NV:
            if y <= n['year'] <= endy and n.get('latitude') is not None and km(lat, lon, n['latitude'], n['longitude']) < 30:
                d = n.get('deathsTotal', n.get('deaths'))
                if d: deaths = max(deaths or 0, d)
        uend = end[0] if end and end[0] >= u else None
        if (I(r['EndDateYear']) >= 2026): uend = None          # still going when the catalogue was read
        if fam:
            if 'u' in fam: u, p = u_iso(fam['u'])[0], fam['p']
            name = fam.get('name', name); deaths = fam.get('deaths', deaths)
            lat, lon = fam.get('lat', lat), fam.get('lon', lon)
            if 'end' in fam: uend = u_iso(fam['end'])[0] if fam['end'] else None
            if 'vei' in fam: vei = fam['vei']
        lat, lon = ll(lat, lon)
        rows.append([u, 'eruption', p, lat, lon, vei, name, country, uend, deaths])
    for i, f in enumerate(C['eruption_famous']):
        assert i in famous_used, ('famous eruption not found in GVP', f)
    for f in C['eruption_manual']:
        u = u_iso(f['u'])[0]; lat, lon = ll(f['lat'], f['lon'])
        rows.append([u, 'eruption', f['p'], lat, lon, f['vei'], f['name'], f['country'],
                     u_iso(f['end'])[0] if f.get('end') else None, f.get('deaths')])
    return rows

# ---------------------------------------------------------------- tsunamis
CAUSE = {1: 'earthquake', 2: 'earthquake', 3: 'earthquake', 4: 'volcano', 5: 'volcano', 6: 'volcano', 7: 'volcano', 8: 'landslide'}

def tsunamis():
    rows = []
    for x in noaa('tsunamis'):
        if x['year'] < 1550: continue
        val, dth, h = x.get('eventValidity'), x.get('deaths'), x.get('maxWaterHeight')
        if not (val == 4 or (val == 3 and (x.get('deathsTotal') or dth or 0) >= 100)): continue
        if not ((h or 0) >= 10 or (dth or 0) >= 500): continue
        hh = x.get('hour') if x.get('minute') is not None and x['year'] >= 1900 else None
        u, p = u_of(x['year'], x.get('month'), x.get('day'), hh, x.get('minute') or 0, x.get('second') or 0)
        if x.get('latitude') is None: SKIPPED.append(('tsunami without position', x['year'], x.get('locationName'))); continue
        lat, lon = ll(x['latitude'], x['longitude'])
        cause = CAUSE.get(x.get('causeCode'), 'unknown')
        pl = place(x.get('locationName'), x.get('country'), x.get('area'))
        o = C['tsunami_overrides'].get(str(x['id']))
        if o:
            pl = o.get('place', pl); cause = o.get('cause', cause)
        rows.append([u, 'tsunami', p, lat, lon, round(h, 1) if h else None, dth, clean(pl), cause, x['id']])
    return rows

# ---------------------------------------------------------------- fireballs, notable, meteors
def fireballs():
    d = json.load(open(os.path.join(DL, 'fireball', 'fireball.json')))
    rows = []
    for r in d['data']:
        r = dict(zip(d['fields'], r))
        if not r['impact-e'] or float(r['impact-e']) < 1 or r['lat'] is None or r['lon'] is None: continue
        u = u_iso(r['date'])[0]
        lat = float(r['lat']) * (1 if r['lat-dir'] == 'N' else -1)
        lon = float(r['lon']) * (1 if r['lon-dir'] == 'E' else -1)
        lat, lon = ll(lat, lon)
        rows.append([u, 'fireball', 0, lat, lon, float(r['impact-e']), float(r['alt']) if r['alt'] else None,
                     float(r['vel']) if r['vel'] else None, C['fireball_names'].get(r['date'][:10], '')])
    for f in C['fireball_manual']:
        lat, lon = ll(f['lat'], f['lon'])
        rows.append([u_iso(f['date'])[0], 'fireball', f.get('p', u_iso(f['date'])[1]), lat, lon, f.get('energy'),
                     f.get('alt'), f.get('vel'), f['name']])
    return rows

def notables():
    rows = []
    for n in C['notable']:
        u, p = u_iso(n['date'])
        lat, lon = ll(n['lat'], n['lon']) if n.get('lat') is not None else (None, None)
        assert len(n['text']) <= 150, (n['title'], len(n['text']))
        rows.append([u, 'notable', n.get('p', p), lat, lon, n['title'], n['text'],
                     u_iso(n['end'])[0] if n.get('end') else None, n['type']])
    for m in C['meteors']:
        rows.append([u_iso(m['date'])[0], 'meteors', 1, None, None, m['title'], m['text']])
    return rows

SKIPPED = []
def build():
    ts = tsunamis()
    ids = [r.pop() for r in ts]
    rows = quakes() + eruptions() + ts + fireballs() + notables()
    rows.sort(key=lambda r: (r[0], r[1]))
    doc = {'sources': C['sources'], 'rows': rows, 'showers': C['showers']}
    with open(os.path.join(OUT, 'events.json'), 'w', encoding='utf-8') as f:
        json.dump(doc, f, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
    return doc, ids

if __name__ == '__main__':
    doc, ids = build()
    import collections
    print(len(doc['rows']), collections.Counter(r[1] for r in doc['rows']), os.path.getsize(os.path.join(OUT, 'events.json')))
    for s in SKIPPED: print(s)
