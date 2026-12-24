import h5py, numpy as np, io, os, sys, time, urllib.request, datetime as dt, concurrent.futures as cf, multiprocessing as mp
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from runs import RUNS
B = 'https://noaa-cdr-gridsat-b1-pds.s3.amazonaws.com/data/'; OUT = os.environ['WORK'] + '/stage2/clouds/gs/'; W, H = 1536, 768; os.makedirs(OUT, exist_ok=True)
def web(u, rng=None, n=4):
    for k in range(n):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers={'Range': f'bytes={rng[0]}-{rng[1]}'} if rng else {}), timeout=60)
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
        except Exception as e: err = e
        time.sleep(1 + 2 * k)
    raise err
class R(io.RawIOBase):
    """a file on the web, read piece by piece"""
    def __init__(s, u, block=1 << 20):
        r = web(u, (0, block - 1)); s.u, s.p, s.b, s.c = u, 0, block, {0: r.read()}; s.size = int(r.headers['Content-Range'].split('/')[1])
    def seekable(s): return True
    def readable(s): return True
    def tell(s): return s.p
    def seek(s, o, w=0): s.p = o if w == 0 else s.p + o if w == 1 else s.size + o; return s.p
    def readinto(s, buf):
        n = min(len(buf), s.size - s.p); o = 0
        while o < n:
            k, a = divmod(s.p, s.b)
            if k not in s.c: s.c[k] = web(s.u, (k * s.b, min(s.size, (k + 1) * s.b) - 1)).read()
            d = s.c[k][a:a + n - o]; buf[o:o + len(d)] = d; o += len(d); s.p += len(d)
        return n
def bins(m, edges, axis):
    c = np.concatenate([np.zeros_like(np.take(m, [0], axis), dtype=np.float64), np.cumsum(m, axis, dtype=np.float64)], axis); q = np.clip(edges, 0, m.shape[axis]); lo = np.minimum(np.floor(q).astype(int), m.shape[axis] - 1); sh = [1, 1]; sh[axis] = -1; t = (q - lo).reshape(sh)
    return np.diff(np.take(c, lo, axis) * (1 - t) + np.take(c, lo + 1, axis) * t, axis=axis)
def grid(raw):
    ok = raw > -6000; T = np.where(ok, raw * .01 + 200, 0); c = np.where(T >= 242, 2 * (330 - T), 418 - T) * ok; ex = (np.arange(W + 1) * 360 / W + .035) / .07; ey = (90 - np.arange(H + 1) * 180 / H + 70.035) / .07        # row 0 of the file is 70 degrees south
    def both(m): a = bins(bins(m.astype(np.float32), ex, 1), ey[::-1], 0); return a[::-1]
    A, K = both(c), both(ok); return np.where(K > .35 * (180 / H / .07) ** 2, np.clip(np.rint(A / np.maximum(K, 1e-6)), 1, 254), 0).astype(np.uint8)
def one(job):
    name, day, i, n = job; t = dt.datetime.fromisoformat(day) + dt.timedelta(hours=3 * i)
    for shift in (0,):
        u = B + f'{t:%Y}/GRIDSAT-B1.{t:%Y.%m.%d.%H}.v02r01.nc'
        try:
            if web(u, (0, 0)) is None: return f'{name} {t} none'
            f = h5py.File(R(u), 'r'); np.memmap(OUT + name + '.u8', np.uint8, 'r+', shape=(n, H, W))[i] = grid(f['irwin_cdr'][0]); return None
        except Exception as e: return f'{name} {t} {type(e).__name__} {str(e)[:80]}'
def work(jobs):
    with cf.ThreadPoolExecutor(6) as ex: return [r for r in ex.map(one, jobs) if r]
if __name__ == '__main__':
    t = time.time(); jobs = []
    for name, day, days in RUNS:
        n = days * 8 + 1
        if os.path.exists(OUT + name + '.done'): continue
        np.memmap(OUT + name + '.u8', np.uint8, 'w+', shape=(n, H, W)).flush(); jobs.append([(name, day, i, n) for i in range(n)])
    with mp.Pool(3) as p:
        for k, bad in enumerate(p.imap(work, jobs), 1): open(OUT + jobs[k - 1][0][0] + '.done', 'w').close(); print(jobs[k - 1][0][0], len(jobs[k - 1]), bad, round(time.time() - t), flush=True)
    print('done', round(time.time() - t))
