# Famous days before the year of film: their own satellite pictures (GridSat-B1), made into film the same way as the year.
import sys, os, json, time, datetime as D, multiprocessing as mp
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from film import *
from runs import RUNS
cv2.setNumThreads(1)
DAY0 = D.date(2025, 12, 23); N = 366 * 8; OUT = REPO + 'maps/clouds/'; NODES = list(range(0, 367, 15)); CRF = 44; YL = 2921
runs = [(n, D.date.fromisoformat(d), k) for n, d, k in RUNS]
def files(most=26):
    out = [[]]
    for r in runs:
        if sum(x[2] for x in out[-1]) + r[2] > most: out.append([])
        out[-1].append(r)
    return out
def season(d):                                                     # the same day of the year in the year of film
    k = [x for x in (DAY0 + D.timedelta(days=i) for i in range(366)) if (x.month, x.day) == (d.month, min(d.day, 28) if d.month == 2 else d.day)][0]; return (k - DAY0).days
def job(a):
    number, group = a; Y = np.memmap(HERE + 'small.u8', np.uint8, 'r', shape=(N, H, W)); path = OUT + f'days-{number}.webm'; e = encoder(path, CRF, 1, 1); info = []; at0 = 0; sea = (land() < .02) & (np.abs(lat)[:, None] < 50)
    for name, first, days in group:
        G = np.memmap(HERE + f'gs/{name}.u8', np.uint8, 'r', shape=(days * 8 + 1, H, W)); base = season(first) * 8; n = len(G); R = {}
        def node(j, h):
            if (j, h) not in R: R[(j, h)] = np.load(HERE + f'refs/{NODES[j]}_{h}.npy').astype(np.float32)
            return R[(j, h)]
        def clear(i):
            d, h = min((base + i) / 8, 366), (base + i) % 8; j = min(int(d // 15), len(NODES) - 2); f = min(1, (d - NODES[j]) / 15); return node(j, h) * (1 - f) + node(j + 1, h) * f
        def warm(get):                                             # the warmest each spot of sea gets, compared with clear sky
            m = np.full((H, W), -99, np.float32)
            for i in range(0, n, 2): c = get(i); m = np.maximum(m, np.where(c > 0, kelvin[c] - clear(i)[0], -99))
            v = m[sea & (m > -60)]; return float(np.percentile(v, 75)) if len(v) > 5000 else 0.
        shift = warm(lambda i: np.asarray(G[i])) - warm(lambda i: np.asarray(Y[min(base + i, YL)])); S1 = {}; F = {}
        def at(i):
            i = min(max(i, 0), n - 1)
            if i not in S1:
                for k in [k for k in S1 if k < i - 6]: del S1[k]
                r = clear(i); c = mend(lambda j: np.array(G[j]), i, n); c = np.where(c == 0, 0, np.maximum(cv2.medianBlur(c, 3), 1)); lost = (c == 0) & (np.abs(lat)[:, None] < EDGE); a, top = sky(c, r[0] + shift, r[1])
                if lost.any():
                    y = mend(lambda j: np.array(Y[min(max(j, 0), YL)]), min(base + i, YL), YL + 1); b, tb = sky(y, r[0], r[1]); w = cv2.GaussianBlur(cv2.dilate(lost.astype(np.float32), np.ones((15, 15))), (0, 0), 6); w = np.maximum(w, lost); a = a * (1 - w) + b * w; top = top * (1 - w) + tb * w
                S1[i] = poles(a, top)
            return S1[i]
        def flow(i):
            if i not in F:
                for k in [k for k in F if k < i - 2]: del F[k]
                F[i] = drift(at(i)[0], at(i + 1)[0]) if i + 1 < n else (np.zeros((512, 1024), np.float32),) * 2
            return F[i]
        for i in range(0, days * 8, 2): e.stdin.write(picture(*at(i), follow(flow(i), flow(i + 1))).tobytes())
        hole = float(np.mean([(np.asarray(G[i])[np.abs(lat) < 60] == 0).mean() for i in range(0, n, 4)])); info.append({'name': name, 'file': f'clouds/days-{number}.webm', 'at': at0, 'u0': (first - D.date(2000, 1, 1)).days - .5, 'n': days * 4, 'shift': round(shift, 2), 'hole': round(hole, 3)}); at0 += days * 4; print(info[-1], flush=True)
    e.stdin.close(); e.wait(); print(path, round(os.path.getsize(path) / 1024), 'kB', flush=True); return info
if __name__ == '__main__':
    t = time.time(); land(); poles(np.zeros((H, W), np.float32), np.zeros((H, W), np.float32)); g = files(); print(len(g), 'files', flush=True)
    with mp.Pool(4) as p: r = [x for q in p.map(job, list(enumerate(g, 1)), 1) for x in q]
    json.dump(r, open(HERE + 'runs.json', 'w')); y = json.load(open(HERE + 'films.json')); y['runs'] = [{k: x[k] for k in ('file', 'at', 'u0', 'n')} for x in sorted(r, key=lambda x: x['u0'])]; json.dump(y, open(REPO + 'data/clouds.json', 'w'), separators=(',', ':')); print('done', round(time.time() - t), 's', flush=True)
