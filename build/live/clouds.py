# Live clouds. NOAA's newest infrared pictures of the whole Earth (GMGSI, one every hour) become short films, one for each day with a picture every
# three hours, made in the same way as the stored year (build/clouds). clear/ holds what clear sky looks like through the year; land.png where land is.
import sys, os, re, io, glob, time, datetime as D
os.environ.setdefault('WORK', '/tmp'); ME = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(ME, '..', 'clouds'))
import numpy as np, cv2, film
from film import W, H, FH, kelvin, fit, mend, sky, poles, drift, picture, encoder
from fetch_year import grid, get, B
Z = D.timezone.utc; FIRST = D.datetime(2026, 12, 23, tzinfo=Z); SLOT = D.timedelta(hours=3); PER = 8                # the stored year ends where this begins
film._land = cv2.imread(ME + '/land.png', 0).astype(np.float32) / 255; film.STILL = None
at = lambda i: FIRST + SLOT * i
_clear = {}
def clear(t):
    """clear sky on this day of the year at this hour: temperature, and how much it varies"""
    y = t.year - (0 if (t.month, t.day) >= (12, 23) else 1); d = min((t - D.datetime(y, 12, 23, tzinfo=Z)).total_seconds() / 86400, 360); j = int(d // 15); f = d / 15 - j; q = []
    for n in (j, min(j + 1, 24)):
        k = (n, t.hour // 3)
        if k not in _clear: m = cv2.imread(f'{ME}/clear/{n * 15:03d}-{k[1]}.webp', 0).astype(np.float32); _clear[k] = np.stack([m[:H] * 145 / 255 + 190, cv2.resize(m[H:, :W // 2], (W, H), interpolation=cv2.INTER_LINEAR) / 10])
        q.append(_clear[k])
    return q[0] * (1 - f) + q[1] * f
def listed(day):
    """the pictures on offer for one day: hour → file"""
    ks = re.findall('<Key>([^<]+)</Key>', get(f'{B}?list-type=2&prefix=GMGSI_LW/{day:%Y/%m/%d}/').decode()); return {int(k.split('/')[4]): k for k in ks if 'COMPLIR' in k}
def carry(m, v):
    """the picture three hours on, if everything keeps drifting the way it did"""
    a, top = m; y, x = np.mgrid[0:H, 0:W].astype(np.float32); la = 90 - (y + .5) * 180 / H; deg = 360 / W * 111.32; e, n = (cv2.resize(q, (W, H), interpolation=cv2.INTER_LINEAR) for q in v); X = x - e / (deg * np.maximum(np.cos(np.radians(la)), .15)); Y = y + n / deg
    go = lambda q: cv2.remap(cv2.copyMakeBorder(q.astype(np.float32), 0, 0, 64, 64, cv2.BORDER_WRAP), X.astype(np.float32) + 64, Y.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); return go(a), go(top)

def collect(out, now=None):
    """out: folder with what was collected before. Returns the entry for index.json."""
    now = now or D.datetime.now(Z); keep = out + '/state/sky/'; os.makedirs(keep, exist_ok=True); os.makedirs(out + '/clouds', exist_ok=True); days = {}; t0 = time.time()
    name = lambda i: f'{keep}{at(i):%Y%m%d%H}.png'; full = lambda d: f'clouds/{at(d * PER):%Y-%m-%d}.webm'; last = int((now - D.timedelta(minutes=30) - FIRST) / SLOT)
    def fetch(i):
        if os.path.exists(name(i)): return True
        t = at(i); day = days.setdefault(t.date(), None) or listed(t); days[t.date()] = day
        for h in (t.hour, t.hour + 1, t.hour - 1):              # the hour itself, or a neighbour if it is missing
            if h in day:
                try: cv2.imwrite(name(i), fit(grid(get(B + day[h])))); return True
                except Exception as e: print('  picture', day[h], str(e)[:80])
        return False
    todo = [d for d in range(last // PER + 1) if not os.path.exists(f'{out}/{full(d)}')]; start = max(0, todo[0] * PER - 2); have = [i for i in range(start, last + 1) if fetch(i)]
    if not have: raise RuntimeError('no pictures')
    last = have[-1]; C = {i: cv2.imread(name(i), 0) for i in have}; none = np.zeros((H, W), np.uint8); S = {}; V = {}
    def seen(i):
        if i not in S: r = clear(at(i)); S[i] = poles(*sky(mend(lambda j: C.get(j + start, none).copy(), i - start, last - start + 1), r[0], r[1]))
        return S[i]
    def flow(i):
        if i not in V: V[i] = drift(seen(i)[0], seen(i + 1)[0]) if i + 1 <= last else flow(i - 1) if i > start else (np.zeros((512, 1024), np.float32),) * 2
        return V[i]
    for d in todo:
        a = d * PER; done = last >= a + PER; end = a + PER if done else last + 2                                       # the last film ends with one picture that is only carried on
        if not done:
            for old in glob.glob(f'{out}/{full(d)[:-5]}T*.webm'): os.remove(old)
        path = f'{out}/{full(d)}' if done else f'{out}/{full(d)[:-5]}T{at(last):%H}.webm'; e = encoder(path, 55, 1, 4, PER)
        for i in range(a, end):
            f = picture(*seen(i), flow(i)) if i <= last else picture(*carry(seen(last), flow(last)), None); e.stdin.write(f.tobytes())
        e.stdin.close(); e.wait()
        if done:
            for old in glob.glob(f'{out}/{full(d)[:-5]}T*.webm'): os.remove(old)
        print(f'  {os.path.basename(path)} {os.path.getsize(path) // 1024} kB, {end - a} pictures, {time.time() - t0:.0f} s')
    for f in sorted(glob.glob(keep + '*.png'))[:-14]: os.remove(f)
    parts = [full(d) for d in range(last // PER + 1) if os.path.exists(f'{out}/{full(d)}')] + sorted(os.path.relpath(f, out).replace(os.sep, '/') for f in glob.glob(f'{out}/clouds/*T*.webm')); first = D.datetime.strptime(parts[0][7:17], '%Y-%m-%d').replace(tzinfo=Z)
    n = int((at(last) - first) / SLOT) + 1; return {'size': [W, H, H + FH], 'from': (first - D.datetime(2000, 1, 1, 12, tzinfo=Z)).total_seconds() / 86400, 'per': PER, 'seen': n, 'n': n + 1, 'parts': parts, 'last': f'{at(last):%Y-%m-%dT%H:%MZ}'}
if __name__ == '__main__':
    import json; print(json.dumps(collect(sys.argv[1])))
