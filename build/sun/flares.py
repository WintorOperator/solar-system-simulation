"""Flare list on the science (true flux) scale."""
import glob, json, math, re, datetime as dt
from common import *
import sci

H = dt.timedelta
LET = {'A': 1e-8, 'B': 1e-7, 'C': 1e-6, 'M': 1e-5, 'X': 1e-4}

def flux_of(c):
    m = re.fullmatch(r'([ABCMX])(\d+\.?\d*)', (c or '').strip())
    return LET[m[1]] * float(m[2]) if m else 1e-12

def cls_of(f):
    if f >= 1e-4 * 0.9995:
        return 'X%.1f' % (f / 1e-4 + 1e-6)
    return 'M%.1f' % (f / 1e-5 + 1e-6)

def priority(sat, t):
    y = t.year
    if t >= dt.datetime(2025, 4, 7):
        order = [19, 18, 16]
    elif y >= 2017:
        order = [16, 18, 19, 15, 17, 14, 13]
    elif y >= 2010:
        order = [15, 14, 13]
    elif t >= dt.datetime(2003, 6, 1):
        order = [12, 10, 11, 8]
    else:
        order = [8, 10, 9, 12]
    return order.index(sat) if sat in order else 9

def science():
    ev = []
    for e in sci.events():
        if not (e['flux'] > 2e-5) or math.isnan(e['flux']):
            continue
        t = sci.when(e['peak'])
        ev.append({'t': t, 'f': e['flux'], 'c': e['cls'], 'sat': e['sat'],
                   'start': sci.when(e['start']) if 'start' in e else None,
                   'end': sci.when(e['end']) if 'end' in e else None})
    ev.sort(key=lambda e: (priority(e['sat'], e['t']), e['t']))
    buckets, out = {}, []
    for e in ev:
        h = int((e['t'] - J2000).total_seconds() // 3600)
        if any(abs((o['t'] - e['t']).total_seconds()) <= 480 for k in (h - 1, h, h + 1) for o in buckets.get(k, [])):
            continue
        buckets.setdefault(h, []).append(e)
        out.append(e)
    return sorted(out, key=lambda e: e['t'])

def clock(day, s):
    s = s.strip()
    if not re.fullmatch(r'\d{4}', s):
        return None
    return day + H(hours=int(s[:2]), minutes=int(s[2:]))

def reports():
    out = []
    files = sorted(glob.glob(DL + '/goes_rep/goes-xrs-report_*.txt'))
    files = [f for f in files if not f.endswith(('_2015.txt', 'input-ytd.txt'))]
    for fn in files:
        for line in open(fn, encoding='latin-1'):
            if not line.startswith('31777') or len(line) < 63:
                continue
            letter = line[59]
            mag = line[60:63].strip()
            if letter not in 'MX' or not mag.isdigit():
                continue
            yy = int(line[5:7])
            try:
                day = dt.datetime(1900 + yy if yy >= 70 else 2000 + yy, int(line[7:9]), int(line[9:11]))
            except ValueError:
                continue
            start, end, peak = (clock(day, line[a:a + 4]) for a in (13, 18, 23))
            t = peak or start
            if t is None:
                continue
            if start and t < start:
                t += H(days=1)
            if start and end and end < start:
                end += H(days=1)
            loc = re.fullmatch(r'([NS])(\d\d)([EW])(\d\d)', line[28:34])
            lat = lon = None
            if loc:
                lat = int(loc[2]) * (1 if loc[1] == 'N' else -1)
                lon = int(loc[4]) * (1 if loc[3] == 'W' else -1)
            reg = line[80:85].strip()
            reg = int(reg) if reg.isdigit() else 0
            if 0 < reg < 5000 and dt.datetime(2002, 6, 15) < day:
                reg += 10000
            # before 1980 (and in part of 1980) the files give whole classes (X15 = X15), later tenths
            op = LET[letter] * (int(mag) if day.year < 1980 or int(mag) < 10 else int(mag) / 10)
            # operational fluxes of GOES 1-15 carry SWPC's 0.7 factor
            out.append({'t': t, 'start': start, 'end': end, 'op': op,
                        'lat': lat, 'lon': lon, 'reg': reg})
    return out

def hek():
    out = []
    for fn in sorted(glob.glob(DL + '/hek/fl*.json')):
        for x in json.load(open(fn))['result']:
            p = dt.datetime.fromisoformat
            out.append({'t': p(x['event_peaktime']), 'start': p(x['event_starttime']), 'end': p(x['event_endtime']),
                        'cls': x['fl_goescls'], 'lat': x['hgs_y'], 'lon': x['hgs_x'],
                        'reg': int(x.get('ar_noaanum') or 0), 'frm': x['frm_name']})
    # a few SWPC entries carry a wrong class: trust the class SSW Latest Events gives for that peak
    ssw = {}
    for h in out:
        if h['frm'] != 'SWPC':
            ssw.setdefault(h['t'], []).append(flux_of(h['cls']))
    return [h for h in out if h['frm'] != 'SWPC' or h['t'] not in ssw
            or any(0.8 < flux_of(h['cls']) / f < 1.25 for f in ssw[h['t']])]

def near(lst, t, secs):
    c = [x for x in lst if abs((x['t'] - t).total_seconds()) <= secs]
    return sorted(c, key=lambda x: abs((x['t'] - t).total_seconds()))

def build():
    sc, rp, hk = science(), reports(), hek()
    split = dt.datetime(2017, 7, 1)          # the NOAA report files stop in June 2017
    stats = dict(report_science=0, report_scaled=0, science_only=0, hek_only=0, no_end=0, no_start=0)
    ev = []
    used = set()
    for r in rp:
        if r['t'] >= split:
            continue
        true = r['op'] / 0.7
        m = [s for s in near(sc, r['t'], 420) if 0.6 < s['f'] / true < 1.7 and id(s) not in used]
        e = dict(r)
        if m:
            s = m[0]; used.add(id(s))
            e.update(t=s['t'], f=s['f'], c=s['c'], start=s['start'] or r['start'], end=s['end'] or r['end'])
            stats['report_science'] += 1
        else:
            e.update(f=true, c=cls_of(true))
            stats['report_scaled'] += 1
        ev.append(e)
    for s in sc:
        if id(s) in used or near(ev, s['t'], 900):
            continue
        # a cut-off detection on the way up to a larger flare is not a flare of its own
        if s['end'] is None and any(e['start'] and e['start'] <= s['t'] <= e['t'] and e['f'] > s['f'] for e in ev):
            continue
        ev.append(dict(s, lat=None, lon=None, reg=0))
        stats['science_only'] += 1
    # flares reported by SWPC (HEK) that the science summaries lack or only list by an earlier, smaller peak
    swpc = [h for h in hk if h['frm'] == 'SWPC' and h['t'] >= split]
    added = stats['added'] = []
    for h in swpc:
        f = flux_of(h['cls'])
        m = near(ev, h['t'], 900)
        if f < 5e-5 or any(e['f'] >= 0.9 * f for e in m):
            continue
        new = {'t': h['t'], 'start': h['start'], 'end': h['end'], 'f': f, 'c': h['cls'],
               'lat': None, 'lon': None, 'reg': 0}
        same = [e for e in m if not near(swpc, e['t'], 240)]
        if same:
            ev.remove(same[0])
            stats['hek_replaced'] = stats.get('hek_replaced', 0) + 1
        ev.append(new)
        stats['hek_only'] += 1
        added.append((str(h['t']), h['cls'], bool(same)))
    for e in ev:
        m = near(hk, e['t'], 480)
        m = [h for h in m if 0.6 < flux_of(h['cls']) / e['f'] < 1.6 or 0.6 < flux_of(h['cls']) / 0.7 / e['f'] < 1.6]
        if e['lat'] is None:
            for h in m:
                if (h['lat'], h['lon']) != (0, 0):
                    e['lat'], e['lon'] = round(h['lat']), round(h['lon'])
                    break
        if not e['reg']:
            for h in sorted(m, key=lambda h: h['frm'] != 'SWPC'):
                if h['reg']:
                    n = h['reg']
                    e['reg'] = n + 10000 if n < 5000 and e['t'] > dt.datetime(2002, 6, 15) else n
                    break
        if e['end'] is None and m:
            e['end'] = m[0]['end']
    # the report files list some flares twice (two satellites, or repeated rows): keep the larger
    merged = []
    for e in sorted(ev, key=lambda e: e['t']):
        o = merged[-1] if merged else None
        if o and (e['t'] - o['t']).total_seconds() <= 240 and (e['reg'] == o['reg'] or not e['reg'] or not o['reg']):
            big, small = (e, o) if e['f'] > o['f'] else (o, e)
            if big['lat'] is None:
                big['lat'], big['lon'] = small['lat'], small['lon']
            big['reg'] = big['reg'] or small['reg']
            merged[-1] = big
            stats['merged'] = stats.get('merged', 0) + 1
        else:
            merged.append(e)
    ev = merged
    keep = []
    for e in sorted(ev, key=lambda e: e['t']):
        x = e['f'] >= 0.9995e-4
        if not (x or (e['t'].year >= 1996 and e['f'] >= 4.995e-5)):
            continue
        keep.append(e)
    rows = []
    for e in keep:
        rise = (e['t'] - e['start']).total_seconds() / 60 if e['start'] else None
        fall = (e['end'] - e['t']).total_seconds() / 60 if e['end'] else None
        stats['no_start'] += rise is None
        stats['no_end'] += fall is None
        rows.append([u(e['t'], 5), e['c'], e['lat'], e['lon'], e['reg'],
                     None if rise is None else max(0, round(rise)), None if fall is None else max(0, round(fall))])
    return rows, keep, stats
