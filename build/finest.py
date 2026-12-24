"""The biggest maps, for the Best graphics level only. They are too large for the preview page, so they live in their own folder;
the page looks for finest/index.json and does without them if it is not there.

Usage: python finest.py path/to/downloads path/to/colours.json ../finest [job ...]

Relief at 32,768 dots round: the Moon every 333 m (SLDEM2015, and LOLA beyond 60 degrees), Mars every 651 m (MOLA), Earth every 1.2 km (ETOPO 2022).
Relief at 16,384 dots round: Mercury (MESSENGER) and Pluto (New Horizons); Charon at 8,192. Colours at 32,768: the Moon (LROC, 27,360 dots) and Earth (Blue Marble, 86,400 dots).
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

if __name__ == "__main__":
    for job in sys.argv[4:] or ["moon_relief", "mars_relief", "earth_relief", "small_relief", "moon_colour", "earth_colour"]: globals()[job]()
    index = {d.name: {k: max(int(f.name[1]) for f in d.glob(k + "*")) for k in "cn" if list(d.glob(k + "*"))} for d in sorted(OUT.iterdir()) if d.is_dir()}; (OUT / "index.json").write_text(json.dumps(index) + "\n"); print(index)
