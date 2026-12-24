# States of a spacecraft from JPL Horizons at any list of moments, kept on disk. Times are TDB days from J2000, km and km/s in the J2000 ecliptic frame.
import os, re, time, uuid, urllib.request, numpy as np
HERE = os.environ['WORK'] + '/stage4/flights'; CODE = os.path.dirname(os.path.abspath(__file__)); J = 2451545.0
CENTER = {'sun': '500@10', 'mercury': '500@199', 'venus': '500@299', 'earth': '500@399', 'moon': '500@301', 'mars': '500@499', 'jupiter': '500@599', 'saturn': '500@699', 'uranus': '500@799', 'neptune': '500@899', 'pluto': '500@999'}
def post(lines):
    body = '!$$SOF\n' + '\n'.join(lines) + '\n!$$EOF\n'; b = uuid.uuid4().hex
    data = (f'--{b}\r\nContent-Disposition: form-data; name="format"\r\n\r\ntext\r\n--{b}\r\nContent-Disposition: form-data; name="input"; filename="q.txt"\r\nContent-Type: text/plain\r\n\r\n{body}\r\n--{b}--\r\n').encode()
    err = None
    for k in range(6):
        try:
            r = urllib.request.Request('https://ssd.jpl.nasa.gov/api/horizons_file.api', data=data, headers={'Content-Type': f'multipart/form-data; boundary={b}', 'User-Agent': 'solar-system-page/1.0'})
            return urllib.request.urlopen(r, timeout=240).read().decode(errors='replace')
        except Exception as e: err = e; time.sleep(3 + 5 * k)
    raise err
def parse(t):
    if '$$SOE' not in t: raise ValueError(t[-700:])
    rows = [l.split(',') for l in t.split('$$SOE')[1].split('$$EOE')[0].strip().split('\n')]
    return np.array([[float(r[0]) - J] + [float(v) for v in r[2:8]] for r in rows])
def common(cmd, center): return [f"COMMAND='{cmd}'", "OBJ_DATA='NO'", "MAKE_EPHEM='YES'", "EPHEM_TYPE='VECTORS'", f"CENTER='{CENTER[center]}'", "REF_PLANE='ECLIPTIC'", "OUT_UNITS='KM-S'", "VEC_TABLE='2'", "CSV_FORMAT='YES'", "TIME_TYPE='TDB'"]
class Path:
    """everything asked so far about one spacecraft, by centre"""
    def __init__(self, name, cmd): self.name, self.cmd, self.have = name, cmd, {}; os.makedirs(HERE + '/ref', exist_ok=True)
    def file(self, c): return f'{HERE}/ref/{self.name}-{c}.npy'
    def data(self, c):
        if c not in self.have: self.have[c] = np.load(self.file(c)) if os.path.exists(self.file(c)) else np.zeros((0, 7))
        return self.have[c]
    def _keep(self, c, rows):
        a = np.vstack([self.data(c), rows]); k = np.round(a[:, 0] * 86400 * 10).astype(np.int64); _, i = np.unique(k, return_index=True); self.have[c] = a[i]; np.save(self.file(c), self.have[c])
    def steps(self, c, t0, t1, minutes):
        """evenly spaced moments"""
        d = self.data(c); n = max(1, round((t1 - t0) * 1440 / minutes))
        have = d[(d[:, 0] > t0 - 1e-6) & (d[:, 0] < t1 + 1e-6)]
        if len(have) >= n * .98: return
        most = 80000
        for k in range(0, n, most):
            a, m = t0 + k * minutes / 1440, min(most, n - k); self._keep(c, parse(post(common(self.cmd, c) + [f"START_TIME='JD {a + J:.9f}'", f"STOP_TIME='JD {min(t1, a + m * minutes / 1440) + J:.9f}'", f"STEP_SIZE='{m}'"])))
    def at(self, c, times):
        """the moments given, whatever they are"""
        t = np.unique(np.round(np.asarray(times) * 86400).astype(np.int64)) / 86400; have = np.round(self.data(c)[:, 0] * 86400).astype(np.int64); t = t[~np.isin(np.round(t * 86400).astype(np.int64), have)]
        for k in range(0, len(t), 4000):
            q = t[k:k + 4000]; self._keep(c, parse(post(common(self.cmd, c) + ["TLIST_TYPE='JD'", 'TLIST='] + [f"'{x + J:.9f}'" for x in q])))
if __name__ == '__main__':
    p = Path('test', -31); t = time.time(); p.at('sun', np.linspace(-8000, -7000, 2500)); print(len(p.data('sun')), round(time.time() - t, 1), 's', p.data('sun')[:2])
    t = time.time(); p.steps('jupiter', -7610., -7600., 60); print(len(p.data('jupiter')), round(time.time() - t, 1), 's')
