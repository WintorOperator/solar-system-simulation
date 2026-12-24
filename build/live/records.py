# Live records: the magnetic index behind the northern lights, sunspots, flares and clouds of gas from the Sun, earthquakes, storm tracks and the paths of
# satellites. Each part continues where the stored records end, in the same form, so that the page can put one behind the other.
import csv, datetime as D, io, json, math, os, re, sys, time, urllib.request
os.environ.setdefault('WORK', '/tmp'); ME = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(ME, '..', '..'); sys.path.insert(0, os.path.join(ME, '..', 'sun'))
from common import encode, u
CUT = D.datetime(2026, 12, 1); START = D.datetime(2026, 12, 23); STORMS = D.datetime(2026, 11, 1)      # Sun: stored rows from CUT on are replaced; quakes begin at START; storms that formed after STORMS are replaced
NOW = lambda: D.datetime.now(D.timezone.utc).replace(tzinfo=None)
def web(url, n=3, wait=60):
    for k in range(n):
        try: return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (solar-system-simulation)'}), timeout=wait).read()
        except Exception:
            if k == n - 1: raise
            time.sleep(3 * (k + 1))
def saved(path, other):
    try:
        with open(path, encoding='utf-8') as f: return json.load(f)
    except (OSError, ValueError): return other
def save(path, x):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path + '.new', 'w', encoding='utf-8') as f: json.dump(x, f, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
    os.replace(path + '.new', path)

# ---- the Sun and the northern lights
def kp(old):
    s = list(old.get('kp', {}).get('kp', ''))
    for line in web('https://kp.gfz.de/app/files/Kp_ap_nowcast.txt').decode().splitlines():
        if not line or line[0] == '#': continue
        p = line.split(); i = int((D.datetime(int(p[0]), int(p[1]), int(p[2]), int(float(p[3]))) - CUT).total_seconds() // 10800); v = float(p[7])
        if i < 0 or v < 0: continue
        s += ['~'] * (i + 1 - len(s)); s[i] = chr(48 + round(3 * v))
    return {'from': u(CUT), 'kp': ''.join(s)}
def soon():
    """NOAA's prediction for the next three days"""
    rows = [x for x in json.loads(web('https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json')) if x['observed'] != 'observed']; t0 = D.datetime.fromisoformat(rows[0]['time_tag']); return {'from': u(t0), 'kp': ''.join(chr(48 + round(3 * float(x['kp']))) for x in rows)}
wrap = lambda d: (d + 1800) % 3600 - 1800
def spots(state):
    """daily positions and sizes of sunspot groups. state: what was seen so far, day → group → [latitude, longitude on the Sun, area, east or west]"""
    for x in json.loads(web('https://services.swpc.noaa.gov/json/solar_regions.json')):
        if x.get('carrington_longitude') is None or x.get('latitude') is None: continue
        m = re.match(r'[NS]\d+([EW])(\d+)', x.get('location') or ''); state.setdefault(x['observed_date'], {})[str(10000 + x['region'])] = [float(x['latitude']), float(x['carrington_longitude']), float(x['area'] or 0), (1 if m[1] == 'W' else -1) * int(m[2]) if m else None]
    days = sorted(state); last = D.date.fromisoformat(days[-1]) + D.timedelta(days=1); groups = {}                      # a report describes the Sun at the end of its day
    for d in days:
        for g, v in state[d].items(): groups.setdefault(g, []).append((D.date.fromisoformat(d) + D.timedelta(days=1), v))
    rows = []
    for g, list_ in groups.items():
        runs = [[list_[0]]]
        for q in list_[1:]:
            if (q[0] - runs[-1][0][0]).days > 15 or (q[0] - runs[-1][-1][0]).days > 6: runs.append([])
            runs[-1].append(q)
        for r in runs:
            if max(v[2] for _, v in r) * 1.4 < 25: continue
            while round(r[0][1][2]) == 0: r = r[1:]
            on = r[-1][0] == last and r[-1][1][2] > 0
            while round(r[-1][1][2]) == 0: r = r[:-1]
            d0 = r[0][0]
            if d0 < CUT.date(): continue
            at = {(d - d0).days: (round(v[2] * 1.4), round(v[0] * 10), round(v[1] * 10)) for d, v in r}; n = max(at) + 1; seq = []
            for i in range(n):
                if i in at: seq.append(at[i]); continue
                a, b = max(j for j in at if j < i), min(j for j in at if j > i); f = (i - a) / (b - a); A, Q = at[a], at[b]; seq.append((round(A[0] + (Q[0] - A[0]) * f) if b - a == 2 else 0, round(A[1] + (Q[1] - A[1]) * f), round(A[2] + wrap(Q[2] - A[2]) * f) % 3600))
            if on: seq += [seq[-1]] * 2                                                                             # still there: it stays until the next report
            code = []; p = seq[0]
            for a, la, lo in seq: code += [a, la - p[1], wrap(lo - p[2])]; p = (a, la, lo)
            rows.append([u(D.datetime(d0.year, d0.month, d0.day)), seq[0][1], seq[0][2] % 3600, encode(code)])
    rows.sort(); return {'from': u(CUT), 'until': u(D.datetime(last.year, last.month, last.day)) + 2, 'rows': rows}
def flares(old, regions):
    t1 = NOW(); t0 = max(CUT, t1 - D.timedelta(days=9)); f = lambda t: t.strftime('%Y-%m-%dT%H:%M:%S'); size = lambda c: {'C': 1, 'M': 10, 'X': 100}.get(c[:1], 0) * float(c[1:] or 0) if c else 0
    q = json.loads(web(f'https://www.lmsal.com/hek/her?cosec=2&cmd=search&type=column&event_type=fl&event_starttime={f(t0)}&event_endtime={f(t1)}&event_coordsys=helioprojective&x1=-1200&x2=1200&y1=-1200&y2=1200&result_limit=500&return=event_starttime,event_peaktime,event_endtime,fl_goescls,hgs_x,hgs_y,ar_noaanum,frm_name'))['result']; T = D.datetime.fromisoformat; rows = {r[0]: r for r in old}
    for x in q:
        if x['frm_name'] != 'SWPC' or size(x['fl_goescls']) < 10: continue
        t, a, b = T(x['event_peaktime']), T(x['event_starttime']), T(x['event_endtime']); la = lo = None; reg = int(x['ar_noaanum'] or 0)
        for y in sorted(q, key=lambda y: abs((T(y['event_peaktime']) - t).total_seconds())):
            if abs((T(y['event_peaktime']) - t).total_seconds()) < 480 and (y['hgs_x'] or y['hgs_y']): la, lo = round(y['hgs_y']), round(y['hgs_x']); break
        if la is None and reg:
            v = regions.get(f'{t:%Y-%m-%d}', {}).get(str(reg + (10000 if reg < 5000 else 0))); la, lo = (round(v[0]), v[3]) if v and v[3] is not None else (None, None)
        for k in [k for k in rows if abs(k - u(t, 5)) < .004]: del rows[k]
        rows[u(t, 5)] = [u(t, 5), x['fl_goescls'], la, lo, reg + 10000 if 0 < reg < 5000 else reg, round((t - a).total_seconds() / 60), round((b - t).total_seconds() / 60)]
    return [rows[k] for k in sorted(rows)]
def cmes(old):
    """clouds of gas that left towards Earth. The last number: 1 if the arrival is only NASA's prediction"""
    t1 = NOW(); rows = {r[0]: r for r in old}; T = lambda s: D.datetime.strptime(s, '%Y-%m-%dT%H:%MZ')
    for x in json.loads(web(f'https://api.nasa.gov/DONKI/CME?startDate={max(CUT, t1 - D.timedelta(days=12)) if old else CUT:%Y-%m-%d}&endDate={t1:%Y-%m-%d}&api_key=DEMO_KEY')):
        best = [a for a in x.get('cmeAnalyses') or [] if a.get('isMostAccurate')]
        if not best: continue
        a = best[-1]; come = [e['estimatedShockArrivalTime'] for e in a.get('enlilList') or [] if e.get('estimatedShockArrivalTime')]; k = u(T(x['startTime'])); rows.pop(k, None)
        if a.get('latitude') is None or a.get('longitude') is None or not a.get('speed') or not (come or a['speed'] >= 900 and abs(a['longitude']) <= 90): continue
        rows[k] = [k, round(a['speed']), round(a['latitude']), round(a['longitude']), 1 if abs(a['longitude']) <= 90 else 0, '', u(T(come[-1])) if come else None, 1 if come else 0]
    return [rows[k] for k in sorted(rows)]
def great(k):
    """magnetic storms of strength 8 and more, for the list of events"""
    out = []; v = [(i, (ord(c) - 48) / 3) for i, c in enumerate(k['kp']) if c != '~' and ord(c) - 48 >= 23]
    for i, s in v:
        if out and i - out[-1][0] <= 12: out[-1] = (i, out[-1][1] if out[-1][1][1] >= s else (i, s)); continue
        out.append((i, (i, s)))
    r = []
    for _, (i, s) in out: t = CUT + D.timedelta(hours=3 * i + 1.5); r.append([u(t), round(s, 2), None, f'Solar storm of {t.day} {t:%B %Y}', f'The Kp index, which measures magnetic storms from 0 to 9, reached {s:.0f}' + ('' if abs(s - round(s)) < .1 else ' or a little ' + ('less' if s < round(s) else 'more')) + '.', None])
    return r
def sun(out):
    old = saved(out + '/sun.json', {}); state = saved(out + '/regions.json', {}); new = dict(old); bad = []
    def part(name, work):
        try: new[name] = work()
        except Exception as e: bad.append(f'{name}: {type(e).__name__} {str(e)[:90]}')
    part('kp', lambda: kp(old)); part('soon', soon); part('spots', lambda: spots(state)); part('flares', lambda: flares(old.get('flares', []), state)); part('cmes', lambda: cmes(old.get('cmes', [])))
    if 'kp' in new: new['storms'] = great(new['kp'])
    save(out + '/sun.json', new); save(out + '/regions.json', state); return bad

# ---- the Earth
def quakes(old):
    rows = {r[0]: r for r in old}; t0 = max(START, NOW() - D.timedelta(days=40)); text = web(f'https://earthquake.usgs.gov/fdsnws/event/1/query?format=csv&starttime={t0:%Y-%m-%d}&minmagnitude=5&eventtype=earthquake&orderby=time-asc').decode(); a = u(t0)
    for k in [k for k in rows if k >= a]: del rows[k]                                                              # magnitudes and places are improved for weeks
    for x in csv.DictReader(io.StringIO(text)): t = u(D.datetime.fromisoformat(x['time'].rstrip('Z')), 5); rows[t] = [t, 'quake', 0, round(float(x['latitude']), 3), round(float(x['longitude']), 3), round(float(x['mag']), 1), round(float(x['depth'] or 10)), None, x['place'][:1].upper() + x['place'][1:], 0]
    return [rows[k] for k in sorted(rows)]
def passes(old):
    """small asteroids that come closer than the Moon, from a few days ago to two months ahead: [time, name, distance km, smallest and largest likely size m]"""
    q = json.loads(web(f'https://ssd-api.jpl.nasa.gov/cad.api?date-min={max(START, NOW() - D.timedelta(days=60)):%Y-%m-%d}&date-max={NOW() + D.timedelta(days=60):%Y-%m-%d}&dist-max=1LD&sort=date')); F = q.get('fields', []); a = u(max(START, NOW() - D.timedelta(days=60))); rows = [r for r in old if r[0] < a]
    for r in q.get('data') or []:
        x = dict(zip(F, r)); wide = [1329000 / math.sqrt(p) * 10 ** (-float(x['h']) / 5) for p in (.25, .05)] if x.get('h') else [None, None]; rows.append([u(D.datetime.strptime(x['cd'], '%Y-%b-%d %H:%M')), x['des'], round(float(x['dist']) * 149597870.7), *[None if w is None else round(w) for w in wide]])
    return rows
def storms():
    import importlib.util as I
    q = I.spec_from_file_location('tracks', os.path.join(ME, '..', 'earth', 'storms.py')); S = I.module_from_spec(q); q.loader.exec_module(S); os.makedirs(S.ROOT + '/dl/ibtracs', exist_ok=True)
    with open(S.ROOT + '/dl/ibtracs/ALL.csv', 'wb') as f: f.write(web('https://www.ncei.noaa.gov/data/international-best-track-archive-for-climate-stewardship-ibtracs/v04r01/access/csv/ibtracs.last3years.list.v04r01.csv', wait=180))
    rows, until = S.build(); a = u(STORMS); return {'from': a, 'until': until, 'rows': [r[2] for r in rows if r[0] >= a]}
def earth(out, daily):
    old = saved(out + '/earth.json', {}); new = dict(old); bad = []
    try: new['quakes'] = {'from': u(START), 'rows': quakes(old.get('quakes', {}).get('rows', []))}
    except Exception as e: bad.append(f'quakes: {type(e).__name__} {str(e)[:90]}')
    try: new['passes'] = passes(old.get('passes', []))
    except Exception as e: bad.append(f'passes: {type(e).__name__} {str(e)[:90]}')
    if daily or 'storms' not in old:
        try: new['storms'] = storms()
        except Exception as e: bad.append(f'storms: {type(e).__name__} {str(e)[:90]}')
    save(out + '/earth.json', new); return bad

# ---- satellites
def satellites(out):
    """fresh paths once a day. Older ones are kept every few days, so that past dates stay right as well"""
    old = saved(out + '/satellites.json', {'sets': {}}); sets = old['sets']; want = {r['id'] for r in json.load(open(ROOT + '/data/satellites.json', encoding='utf-8'))['rows'] if r['tle']}; have = {}; bad = []
    def take(text):
        L = [l.rstrip() for l in text.decode().splitlines()]
        for a, b in zip(L, L[1:]):
            if a.startswith('1 ') and b.startswith('2 ') and int(a[2:7]) in want: have[int(a[2:7])] = [a, b]
    base = 'https://celestrak.org/NORAD/elements/gp.php?FORMAT=tle&'
    for g in ('stations', 'science', 'weather', 'resource'):
        try: take(web(base + 'GROUP=' + g)); time.sleep(2)
        except Exception as e: bad.append(f'satellites {g}: {str(e)[:60]}')
    for i in sorted(want - set(have)):
        try: take(web(base + f'CATNR={i}', 2)); time.sleep(1.5)
        except Exception as e: bad.append(f'satellite {i}: {str(e)[:60]}')
    day = lambda a: (D.datetime(2000 + int(a[18:20]), 1, 1) + D.timedelta(days=float(a[20:32]) - 1) - D.datetime(2000, 1, 1, 12)).total_seconds() / 86400
    for i, s in have.items():
        q = sets.setdefault(str(i), []); step = 4 if i in (25544, 48274, 20580) else 12
        if len(q) >= 2 and day(q[-1][0]) - day(q[-2][0]) < step: q[-1] = s                                          # the newest replaces the last one until that has stood long enough
        elif not q or day(s[0]) > day(q[-1][0]): q.append(s)
    save(out + '/satellites.json', {'made': f'{NOW():%Y-%m-%dT%H:%MZ}', 'sets': sets}); print(f'  {len(have)} of {len(want)} satellites'); return bad
def swarms(out):
    """the thousands of satellites of the great networks, once a week"""
    MU, RE, J2 = 398600.4418, 6378.137, 1.08262668e-3; made = NOW().replace(hour=0, minute=0, second=0, microsecond=0); launch = {}; gone = set(); groups = []
    for r in csv.DictReader(io.StringIO(web('https://celestrak.org/pub/satcat.csv', wait=180).decode())):
        launch.setdefault(r['OBJECT_ID'][:8], r['LAUNCH_DATE'])
        if r['DECAY_DATE']: gone.add(int(r['NORAD_CAT_ID']))
    names = [g['name'] for g in json.load(open(ROOT + '/data/swarms.json', encoding='utf-8'))['groups']]; key = lambda n: 'starlink' if n.startswith('Star') else 'oneweb' if n.startswith('One') else 'geo' if n.startswith('Geo') else 'gnss'
    for name in names:
        time.sleep(2); rows = []
        for x in json.loads(web(f'https://celestrak.org/NORAD/elements/gp.php?GROUP={key(name)}&FORMAT=json', wait=180)):
            date = launch.get(x['OBJECT_ID'][:8]); o = x['OBJECT_NAME']; kind = 0
            if not date or x['NORAD_CAT_ID'] in gone: continue
            if key(name) == 'gnss':
                kind = 0 if o.startswith('GPS') else 1 if o.startswith('GSAT0') else 2 if o.startswith('COSMOS') else 3 if o.startswith('BEIDOU') else None
                if kind is None: continue
            n, e, c = x['MEAN_MOTION'], x['ECCENTRICITY'], math.cos(math.radians(x['INCLINATION'])); d = (made - D.datetime.fromisoformat(x['EPOCH'])).total_seconds() / 86400; a = (MU / (n * 2 * math.pi / 86400) ** 2) ** (1 / 3); k = n * 360 * J2 * (RE / (a * (1 - e * e))) ** 2
            rows.append([round((D.datetime.fromisoformat(date) - D.datetime(2000, 1, 1)).days), round(x['INCLINATION'] * 100), round((x['RA_OF_ASC_NODE'] - 1.5 * k * c * d) % 360 * 100) % 36000, round(e * 1e5), round((x['ARG_OF_PERICENTER'] + .75 * k * (5 * c * c - 1) * d) % 360 * 100) % 36000, round((x['MEAN_ANOMALY'] + n * 360 * d) % 360 * 100) % 36000, round(n * 1e5), kind])
        if not rows: raise RuntimeError(f'{name}: no satellites')
        rows.sort(); groups.append({'name': name, 'rows': encode([v for r in rows for v in r])}); print(f'  {name} {len(rows)}')
    save(out + '/swarms.json', {'made': u(made), 'groups': groups})
