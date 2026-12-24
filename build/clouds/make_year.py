# Turns the year of satellite pictures (year.u8) into monthly films. Steps: refs (what clear sky looks like through the year), films (four at a time).
import sys, os, json, time, datetime as D, multiprocessing as mp
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from film import *
cv2.setNumThreads(1)
DAY0 = D.date(2025, 12, 23); N = 366 * 8; OUT = REPO + 'maps/clouds/'; CRF = int(os.environ.get('CRF', 55)); U0 = (DAY0 - D.date(2000, 1, 1)).days - .5
Y = np.memmap(HERE + 'year.u8', np.uint8, 'r', shape=(N, 1024, 2048))
NODES = list(range(0, 367, 15))                                    # clear sky is worked out for every 15th day, from the 41 days around it
def last():
    i = N - 1
    while not Y[i, 512].any(): i -= 1
    return i
def small(k):                                                      # every picture at the film's size, once
    A = np.memmap(HERE + 'small.u8', np.uint8, 'r+', shape=(N, H, W))
    for i in range(k * 183, min(N, k * 183 + 183)): A[i] = fit(np.asarray(Y[i]))
def ref(job):
    d, h = job; A = np.memmap(HERE + 'small.u8', np.uint8, 'r', shape=(N, H, W)); end = last() // 8; lo = max(0, min(d - 20, end - 40)); days = range(lo, min(end, lo + 40) + 1)
    T, s = clear_sky(np.stack([A[x * 8 + h] for x in days])); np.save(HERE + f'refs/{d}_{h}.npy', np.stack([T, s]).astype(np.float16))
def month(job):
    name, a, b = job; A = np.memmap(HERE + 'small.u8', np.uint8, 'r', shape=(N, H, W)); L = last(); R = {}
    def clear(i):
        d, h = (i / 8), i % 8; j = min(int(d // 15), len(NODES) - 2); f = min(1, (d - NODES[j]) / 15)
        q = [R.setdefault((NODES[k], h), None) for k in (j, j + 1)]
        for n, k in enumerate((j, j + 1)):
            if q[n] is None: q[n] = R[(NODES[k], h)] = np.load(HERE + f'refs/{NODES[k]}_{h}.npy').astype(np.float32)
        return q[0] * (1 - f) + q[1] * f
    S1 = {}
    def at(i):
        i = min(max(i, 0), L)
        if i not in S1:
            for k in [k for k in S1 if k < i - 6]: del S1[k]
            r = clear(i); S1[i] = poles(*sky(mend(lambda j: np.array(A[j]), i, L + 1), r[0], r[1]))
        return S1[i]
    path = OUT + name + '.webm'; e = encoder(path, CRF, 1, 1); n = 0; F = {}
    def flow(i):
        if i not in F:
            for k in [k for k in F if k < i - 2]: del F[k]
            F[i] = drift(at(i)[0], at(i + 1)[0]) if i + 1 <= L else (np.zeros((512, 1024), np.float32),) * 2
        return F[i]
    for i in range(a, b, 2):
        if i > L: break
        e.stdin.write(picture(*at(i), follow(flow(i), flow(i + 1))).tobytes()); n += 1
    e.stdin.close(); e.wait(); return {'file': 'clouds/' + name + '.webm', 'u0': U0 + a / 8, 'n': n, 'kB': round(os.path.getsize(path) / 1024)}
def months():
    out = []; d = DAY0; end = DAY0 + D.timedelta(days=366)
    while d < end:
        nxt = min(D.date(d.year + d.month // 12, d.month % 12 + 1, 1), end); out.append((f'{d:%Y-%m}', (d - DAY0).days * 8, (nxt - DAY0).days * 8)); d = nxt
    return sorted(out, key=lambda m: m[1] - m[2])
if __name__ == '__main__':
    t = time.time(); print('last picture', last(), 'of', N, flush=True)
    if not os.path.exists(HERE + 'small.done'):
        np.memmap(HERE + 'small.u8', np.uint8, 'w+', shape=(N, H, W)).flush()
        with mp.Pool(4) as p: p.map(small, range(16), 1)
        open(HERE + 'small.done', 'w').close()
    print('small', round(time.time() - t), flush=True); os.makedirs(HERE + 'refs', exist_ok=True); os.makedirs(OUT, exist_ok=True); poles(np.zeros((H, W), np.float32), np.zeros((H, W), np.float32)); land()
    with mp.Pool(4) as p: p.map(ref, [(d, h) for d in NODES for h in range(8) if not os.path.exists(HERE + f'refs/{d}_{h}.npy')], 1)
    print('clear sky', round(time.time() - t), flush=True)
    with mp.Pool(4) as p:
        films = []
        for f in p.imap_unordered(month, months(), 1): films.append(f); print(f, round(time.time() - t), flush=True)
    films.sort(key=lambda f: f['u0']); print('total MB', round(sum(f.pop('kB') for f in films) / 1024, 1)); json.dump({'size': [W, H, H + FH], 'films': films}, open(HERE + 'films.json', 'w'), separators=(',', ':'))
