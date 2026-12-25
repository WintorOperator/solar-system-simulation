"""The biggest maps, for the Best graphics level only. They are too large for the preview page, so they live in their own folder;
the page looks for finest/index.json and does without them if it is not there.

Usage: python finest.py path/to/downloads path/to/colours.json ../finest [job ...]

Relief at 32,768 dots round: the Moon every 333 m (SLDEM2015, and LOLA beyond 60 degrees), Mars every 651 m (MOLA), Earth every 1.2 km (ETOPO 2022).
Relief at 16,384 dots round: Mercury (MESSENGER) and Pluto (New Horizons); Charon at 8,192. Colours at 32,768: the Moon (LROC, 27,360 dots) and Earth (Blue Marble, 86,400 dots).
Earth again at 65,536 dots round, every 611 m: colours from Blue Marble, relief from ETOPO 2022 at 15 arc seconds (jobs earth_colour5, earth_relief5). Mars at 65,536 dots round, every 325 m: relief from HRSC and MOLA (job mars_relief5).
The big moons and Pluto at 16,384 dots round: colours (job big_moons).
"""
import sys, json, time
from pathlib import Path
sys.argv = [sys.argv[0], *sys.argv[1:4], *sys.argv[4:]]; sys.path.insert(0, str(Path(__file__).parent)); sys.dont_write_bytecode = True
import numpy as np, rasterio
from rasterio.enums import Resampling
from rasterio.windows import Window
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
from maps import DL, OUT, GUT, SLOPES, strips, write, water_mask, left_edge, banded, earth_tone, to_lin, fill, ice_plain

def cut(a, folder, kind, level, q, slope=0):
    """One level of tiles, packed as maps.py packs them."""
    folder.mkdir(parents=True, exist_ok=True); p = np.pad(a, ((GUT, GUT), (0, 0), (0, 0)), mode="edge"); p = np.concatenate([p[:, -GUT:], p, p[:, :GUT]], 1); n = 2 << level
    tile = lambda c, r: p[r * 1024:(r + 1) * 1024 + 2 * GUT, c * 1024:(c + 1) * 1024 + 2 * GUT]
    def one(c, r):
        im = np.concatenate([strips(tile(4 * c + i, r), slope) for i in range(4)], 1) if slope else np.concatenate([np.concatenate([tile(2 * c + i, 2 * r + j) for i in (0, 1)], 1) for j in (0, 1)])
        write(im, folder / f"{kind}{level}-{c}-{r}", q)
    with ThreadPoolExecutor(3) as pool: list(pool.map(lambda k: one(*k), [(c, r) for r in range(n // 2 if slope else n // 4) for c in range(n // 4 if slope else n // 2)]))
    f = list(folder.glob(f"{kind}{level}-*")); print(f"{folder.name} {kind}{level}: {len(f)} files, {sum(x.stat().st_size for x in f) / 1e6:.1f} MB, {time.strftime('%H:%M:%S')}", flush=True)

def lean(z, R, smax, wet=None):
    """Heights in metres, one row of the map at a time, to the lean of the ground."""
    H, W = z.shape; lat = np.pi / 2 - (np.arange(H) + .5) / H * np.pi; m = np.pi * R / H; k = 127 / smax / (2 * m); out = np.full((H, W, 3 if wet is not None else 2), 128, np.uint8)
    for y in range(0, H, 512):
        a, b = max(0, y - 1), min(H, y + 513); s = z[a:b].astype(np.float32); n = min(512, H - y); o = y - a
        up = s[np.maximum(np.arange(n) + o - 1, 0)]; dn = s[np.minimum(np.arange(n) + o + 1, len(s) - 1)]; mid = s[o:o + n]
        out[y:y + n, :, 1] = np.clip((dn - up) * k + 128, 0, 255); out[y:y + n, :, 0] = np.clip((np.roll(mid, -1, 1) - np.roll(mid, 1, 1)) * -k / np.maximum(np.cos(lat[y:y + n]), .03).astype(np.float32)[:, None] + 128, 0, 255)
    if wet is not None: out[..., 2] = wet
    return out

def heights(file, W, unit=1., left=None, floor=None):
    with rasterio.open(DL / file) as d:
        left = left_edge(d) if left is None else left; z = d.read(1, out_shape=(W // 2, W), resampling=Resampling.average if d.width >= W else Resampling.cubic).astype(np.float32); bad = ~np.isfinite(z) | (z < -30000) | ((z == d.nodata) if d.nodata is not None else False)
    if bad.any(): z = fill(np.where(bad, 0, z), bad)
    z = np.roll(z * unit, int(round((left + 180) / 360 * W)), 1); return np.maximum(z, floor) if floor is not None else z

def moon_relief():
    W, H = 32768, 16384; z = heights("usgs/Lunar_LRO_LOLA_DEM_Global_128ppd_v04.cub", W, .5)
    with rasterio.open(DL / "sldem/sldem2015_128_60s_60n_000_360.jp2") as d: fine = d.read(1, out_shape=(round(H * 120 / 180), W), resampling=Resampling.average).astype(np.float32) * .5
    y0 = round(H * 30 / 180); h = fine.shape[0]; best = max((float(np.corrcoef(np.roll(fine, k, 1)[2000:9000:37, ::53].ravel(), z[y0 + 2000:y0 + 9000:37, ::53].ravel())[0, 1]), k) for k in (0, W // 2)); print("SLDEM against LOLA", best, flush=True); fine = np.roll(fine, best[1], 1)
    edge = np.clip(np.minimum(np.arange(h), h - 1 - np.arange(h)) / 180., 0, 1)[:, None].astype(np.float32); z[y0:y0 + h] = z[y0:y0 + h] * (1 - edge) + fine * edge; cut(lean(z, 1737400, .6), OUT / "moon", "n", 4, 58, 2)
def mars_relief():
    z = heights(SLOPES["mars"]["file"], 32768); a = lean(z, 3389500, .45); cut(a, OUT / "mars", "n", 4, 58, 2); half = z.reshape(8192, 2, 16384, 2).mean((1, 3)); cut(lean(half, 3389500, .45), OUT / "mars", "n", 3, 66, 2)
def earth_relief():
    z = heights("finest/etopo30s.tif", 32768, left=-180, floor=0); cut(lean(z, 6371000, .35, water_mask(32768)), OUT / "earth", "n", 4, 58, 3); half = z.reshape(8192, 2, 16384, 2).mean((1, 3)); cut(lean(half, 6371000, .35, water_mask(16384)), OUT / "earth", "n", 3, 66, 3)
def small_relief():
    for name, W, levels in (("mercury", 16384, (3, 2)), ("pluto", 16384, (3,)), ("charon", 8192, (2,))):
        s = SLOPES[name]; z = heights(s["file"], W, .5 if name == "mercury" else 1.); z = ice_plain(z, -180.) if name == "pluto" else z
        for level in levels: cut(lean(z, s["R"], s["smax"]), OUT / name, "n", level, 62, 2); z = z.reshape(z.shape[0] // 2, 2, z.shape[1] // 2, 2).mean((1, 3))
def moon_colour():
    W = 32768
    with rasterio.open(DL / "finest/lroc27k.tif") as d: a = d.read(out_shape=(3, W // 2, W), resampling=Resampling.cubic).transpose(1, 2, 0)
    def tone(a): a = a.astype(np.float32) / 65535; return np.where(a < .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).astype(np.float32)
    out, gain = banded("moon", a, tone, top=.95); print("moon gain", gain, flush=True); cut(out, OUT / "moon", "c", 4, 76)
def earth_colour():
    out = np.empty((16384, 32768, 3), np.uint8)
    for c, col in enumerate("ABCD"):
        for r in (1, 2):
            a = np.asarray(Image.open(DL / f"finest/earth_{col}{r}.jpg").resize((8192, 8192), Image.LANCZOS))
            for y in range(0, 8192, 512): out[(r - 1) * 8192 + y:(r - 1) * 8192 + y + 512, c * 8192:(c + 1) * 8192] = earth_tone(to_lin[a[y:y + 512]])
    cut(out, OUT / "earth", "c", 4, 74)

def block(a, folder, kind, level, c0, r0, q, slope=0):
    """Tiles from one part of the map that comes with its own border of GUT dots. c0, r0: its first tile."""
    folder.mkdir(parents=True, exist_ok=True); nx, ny = (a.shape[1] - 2 * GUT) // 1024, (a.shape[0] - 2 * GUT) // 1024; tile = lambda c, r: a[r * 1024:(r + 1) * 1024 + 2 * GUT, c * 1024:(c + 1) * 1024 + 2 * GUT]
    def one(k):
        c, r = k
        if slope: write(np.concatenate([strips(tile(c + i, r), slope) for i in range(4)], 1), folder / f"{kind}{level}-{(c0 + c) // 4}-{r0 + r}", q)
        else: write(np.concatenate([np.concatenate([tile(c + i, r + j) for i in (0, 1)], 1) for j in (0, 1)]), folder / f"{kind}{level}-{(c0 + c) // 2}-{(r0 + r) // 2}", q)
    with ThreadPoolExecutor(3) as pool: list(pool.map(one, [(c, r) for r in range(0, ny, 1 if slope else 2) for c in range(0, nx, 4 if slope else 2)]))
    f = list(folder.glob(f"{kind}{level}-*")); print(f"{folder.name} {kind}{level}: {len(f)} files, {sum(x.stat().st_size for x in f) / 1e6:.1f} MB, {time.strftime('%H:%M:%S')}", flush=True)
def earth_colour5():
    """Every 611 m, straight from Blue Marble's 463 m."""
    S = 16384; Image.MAX_IMAGE_PIXELS = None; strip = {}
    def piece(c, r):                                                                         # one of the eight pictures, shrunk
        im = Image.open(DL / f"finest/earth_{'ABCD'[c]}{r + 1}.jpg"); return np.asarray(im.resize((S, S), Image.LANCZOS))
    def side(c, r, right):                                                                   # the border the next picture lends
        im = Image.open(DL / f"finest/earth_{'ABCD'[c]}{r + 1}.jpg"); w = im.width; k = 256; m = im.crop((w - k, 0, w, w) if right else (0, 0, k, w)).resize((round(k * S / w), S), Image.LANCZOS); a = np.asarray(m); return a[:, -GUT:] if right else a[:, :GUT]
    for r in range(2):
        for c in range(4):
            a = np.empty((S + 2 * GUT, S + 2 * GUT, 3), np.uint8); a[GUT:-GUT, GUT:-GUT] = piece(c, r); a[GUT:-GUT, :GUT] = side((c + 3) % 4, r, True); a[GUT:-GUT, -GUT:] = side((c + 1) % 4, r, False); a[:GUT] = a[GUT]; a[-GUT:] = a[-GUT - 1]
            im = Image.open(DL / f"finest/earth_{'ABCD'[c]}{2 - r}.jpg"); w = im.width; k = 256; m = np.asarray(im.crop((0, 0, w, k) if r == 0 else (0, w - k, w, w)).resize((S, round(k * S / w)), Image.LANCZOS)); 
            if r == 0: a[-GUT:, GUT:-GUT] = m[:GUT]
            else: a[:GUT, GUT:-GUT] = m[-GUT:]
            for y in range(0, a.shape[0], 512): a[y:y + 512] = earth_tone(to_lin[a[y:y + 512]])
            block(a, OUT / "earth", "c", 5, c * 16, r * 16, 74)
def earth_relief5():
    """The same grid from ETOPO's 15 arc seconds (464 m), read over the network one square of 15 degrees at a time."""
    N = 65536; wet = water_mask(32768); B = 8192; site = "/vsicurl/https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/15s/15s_surface_elev_gtif/ETOPO_2022_v1_15s_{}_surface.tif"
    import tempfile; z = np.memmap(Path(tempfile.mkdtemp(dir=DL / "finest")) / "z.dat", np.int16, "w+", shape=(N // 2, N)); z[:] = 0
    def load(k):
        la, lo = k; name = f"{'N' if la >= 0 else 'S'}{abs(la):02d}{'E' if lo >= 0 else 'W'}{abs(lo):03d}"
        for go in range(6):
            try:
                with rasterio.open(site.format(name)) as d: a = d.read(1)
                break
            except Exception as e:
                if go == 5: raise
                time.sleep(3 * 2 ** go)
        x0, x1, y0, y1 = [v * N / 360 for v in (lo + 180, lo + 195, 90 - la, 105 - la)]; X = np.arange(round(x0), round(x1)); Y = np.arange(round(y0), round(y1)); f = a.shape[1] / (N / 24)      # each dot from where it lies, not from a stretched square
        im = Image.fromarray(np.maximum(a, 0).astype(np.float32)); z[Y[0]:Y[-1] + 1, X[0]:X[-1] + 1] = np.asarray(im.resize((len(X), len(Y)), Image.BOX if f > 2 else Image.BICUBIC, box=((X[0] - x0) * f, (Y[0] - y0) * f, (X[-1] + 1 - x0) * f if (X[-1] + 1 - x0) * f <= a.shape[1] else a.shape[1], min(a.shape[0], (Y[-1] + 1 - y0) * f)), reducing_gap=None) if (X[0] >= x0 and Y[0] >= y0) else im.resize((len(X), len(Y)), Image.BICUBIC)); print(".", end="", flush=True)
    with ThreadPoolExecutor(6) as pool: list(pool.map(load, [(la, lo) for la in range(90, -90, -15) for lo in range(-180, 180, 15)]))
    print("\nheights in", time.strftime("%H:%M:%S"), float(z[::16, ::16].max()), flush=True); m = np.pi * 6371000 / (N // 2); k = 127 / .35 / (2 * m); lat = np.pi / 2 - (np.arange(N // 2) + .5) / (N // 2) * np.pi
    for r in range(0, N // 2, B):
        for c in range(0, N, B):
            g = GUT + 1; ys = np.clip(np.arange(r - g, r + B + g), 0, N // 2 - 1); xs = np.arange(c - g, c + B + g) % N; t = np.asarray(z[ys[0]:ys[-1] + 1])[np.ix_(ys - ys[0], xs)].astype(np.float32); out = np.empty((B + 2 * GUT, B + 2 * GUT, 3), np.uint8)
            out[..., 1] = np.clip((t[2:, 1:-1] - t[:-2, 1:-1]) * k + 128, 0, 255); out[..., 0] = np.clip((t[1:-1, 2:] - t[1:-1, :-2]) * -k / np.maximum(np.cos(lat[ys[1:-1]]), .03).astype(np.float32)[:, None] + 128, 0, 255)
            w = wet[np.ix_(ys[1:-1] // 2, xs[1:-1] // 2)]; out[..., 2] = np.asarray(Image.fromarray(w).resize((w.shape[1] // 2, w.shape[0] // 2), Image.BOX).resize((w.shape[1], w.shape[0]), Image.BICUBIC)); block(out, OUT / "earth", "n", 5, c // 1024, r // 1024, 56, 3)
    p = Path(z.filename); del z; p.unlink(); p.parent.rmdir()

def mars_relief5():
    """Every 325 m, from the 200 m blend of HRSC and MOLA (ESA/DLR/FU Berlin, NASA, USGS), read over the network in bands."""
    N = 65536; H = N // 2; B = 8192; url = "/vsicurl/https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Mars/HRSC_MOLA_Blend/Mars_HRSC_MOLA_BlendDEM_Global_200mp_v2.tif"; z = np.empty((H, N), np.int16); step = 256
    def band(y):
        for go in range(6):
            try:
                with rasterio.open(url) as d: k = d.height / H; a = d.read(1, window=Window(0, int(y * k) - (y > 0) * 2, d.width, int(step * k) + 5), boundless=False).astype(np.float32); top = int(y * k) - (y > 0) * 2; f = d.width / N
                break
            except Exception as e:
                if go == 5: raise
                time.sleep(3 * 2 ** go)
        a[a < -30000] = 0; z[y:y + step] = np.round(np.asarray(Image.fromarray(a).resize((N, step), Image.BOX, box=(0, y * k - top, a.shape[1], min(a.shape[0], (y + step) * k - top))))); print(".", end="", flush=True)
    with ThreadPoolExecutor(6) as pool: list(pool.map(band, range(0, H, step)))
    print("\nheights in", time.strftime("%H:%M:%S"), z[::16, ::16].min(), z[::16, ::16].max(), flush=True); m = np.pi * 3389500 / H; k = 127 / .45 / (2 * m); lat = np.pi / 2 - (np.arange(H) + .5) / H * np.pi
    for r in range(0, H, B):
        for c in range(0, N, B):
            g = GUT + 1; ys = np.clip(np.arange(r - g, r + B + g), 0, H - 1); xs = np.arange(c - g, c + B + g) % N; t = z[ys[0]:ys[-1] + 1][np.ix_(ys - ys[0], xs)].astype(np.float32); out = np.empty((B + 2 * GUT, B + 2 * GUT, 2), np.uint8)
            out[..., 1] = np.clip((t[2:, 1:-1] - t[:-2, 1:-1]) * k + 128, 0, 255); out[..., 0] = np.clip((t[1:-1, 2:] - t[1:-1, :-2]) * -k / np.maximum(np.cos(lat[ys[1:-1]]), .03).astype(np.float32)[:, None] + 128, 0, 255); block(out, OUT / "mars", "n", 5, c // 1024, r // 1024, 36, 2)

def big_moons():
    """Io, Europa, Ganymede, Callisto, Triton and Pluto at 16,384 dots round, 0.5 to 1 km a dot. Tones and colours come from the recipe in maps.py at half that size,
    detail from the original: the recipe itself at full size needs more memory than most computers have."""
    import maps, tempfile; from scipy.ndimage import gaussian_filter1d; INDEX = json.loads((OUT.parent / "maps/index.json").read_text()); W, H = 16384, 8192; w3 = np.array([.2126, .7152, .0722], np.float32)
    FILES = {"io": "Io_GalileoSSI-Voyager_Global_Mosaic_ClrMerge_1km", "europa": "Europa_Voyager_GalileoSSI_global_mosaic_500m", "ganymede": "Ganymede_1km", "callisto": "Callisto_Voyager_GalileoSSI_global_mosaic_1km", "triton": "Triton_Voyager2_ClrMosaic_GlobalFill_600m", "pluto": "Pluto_NewHorizons_Global_Mosaic_300m_Jul2017_8bit"}
    for name, file in FILES.items():
        a, gain = getattr(maps, name)(W // 2); k = gain / INDEX[name]["gain"]                         # the same scale of brightness as the coarser maps
        with rasterio.open(DL / f"usgs/{file}.tif") as d: b = min(d.count, 3); left = maps.left_edge(d); g = np.asarray(d.read(list(range(1, b + 1)), out_shape=(b, H, W), resampling=Resampling.average if d.width > W else Resampling.cubic))
        g = (g.transpose(1, 2, 0) @ w3 if b == 3 else g[0]).astype(np.uint8); g = np.roll(g, int(round((left + 180) / 360 * W)), 1); half = np.asarray(Image.fromarray(g).resize((W // 2, H // 2), Image.BOX))
        # how bright our map is where the original has this grey: detail gets the same contrast
        L = to_lin[a[::4, ::4]] @ w3; q = half[::4, ::4]; good = q > 4; F = np.array([np.median(L[good & (np.abs(q.astype(int) - v) <= 2)]) if (good & (np.abs(q.astype(int) - v) <= 2)).sum() > 40 else np.nan for v in range(256)]); ok = np.isfinite(F); F = gaussian_filter1d(np.maximum.accumulate(np.interp(range(256), np.where(ok)[0], F[ok])), 4) + .004
        if name in ("io", "ganymede", "triton"): F = to_lin[np.arange(256)] + .004                    # these keep the greys of the original
        out = np.empty((H, W, 3), np.uint8); S = 512
        for y in range(0, H, S):
            y0, y1 = max(0, y // 2 - 4), min(H // 2, (y + S) // 2 + 4); up = lambda m: np.asarray(Image.fromarray(np.concatenate([m[y0:y1, -4:], m[y0:y1], m[y0:y1, :4]], 1)).resize((W + 16, (y1 - y0) * 2), Image.BICUBIC))[y - y0 * 2:y - y0 * 2 + S, 8:-8]
            src, soft = g[y:y + S], up(half); r = np.where((src > 4) & (soft > 4), np.clip(F[src] / F[soft], .4, 2.2), 1).astype(np.float32); out[y:y + S] = np.clip(maps.to_srgb((to_lin[up(a)] * (r * k)[..., None]).astype(np.float32)) * 255 + .5, 0, 255)
        del g, half, a; (OUT / name).mkdir(exist_ok=True); cut(out, OUT / name, "c", 3, 80)
        if INDEX[name]["c"] < 2:                                                                      # and the step between
            with tempfile.TemporaryDirectory() as t: maps.pyramid(np.asarray(Image.fromarray(out).resize((W // 2, H // 2), Image.BOX)), Path(t), "c", 2); [(OUT / name / f.name).write_bytes(f.read_bytes()) for f in Path(t).glob("c2*")]
        print(name, "gain", gain, INDEX[name]["gain"], flush=True)

if __name__ == "__main__":
    for job in sys.argv[4:] or ["moon_relief", "mars_relief", "earth_relief", "small_relief", "moon_colour", "earth_colour", "earth_colour5", "earth_relief5", "mars_relief5", "big_moons"]: globals()[job]()
    index = {d.name: {k: max(int(f.name[1]) for f in d.glob(k + "*")) for k in "cn" if list(d.glob(k + "*"))} for d in sorted(OUT.iterdir()) if d.is_dir()}; (OUT / "index.json").write_text(json.dumps(index) + "\n"); print(index)
