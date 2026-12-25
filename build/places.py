"""Close-ups of famous places: deeper levels of the same squares the maps are cut into, only where a place is.

Usage: python places.py fetch path/to/raw id ...      gets photo and heights for places on Earth
       python places.py cut path/to/raw .. id ...     cuts them (for the Moon and Mars, raw/<id>/photo.tif and dem.tif must be there already)

raw/<id>/photo.tif: grey (0-255), or red, green and blue reflecting power x 10,000, raw/<id>/dem.tif: metres. Both in plain longitude and latitude.
Written: places/<world>/c<level>-<column>-<row>.webp colours, n<level>-... lean of the ground, h-<id>.webp heights, places/index.json.
Photos only bring the detail: over some 12 km their colour is that of the maps of the whole world, so no seam shows, and the seasons work.
Earth: Copernicus Sentinel-2 photos (level 2A, light and shade on slopes already evened out; through Element 84's Earth Search), heights from Copernicus DEM GLO-30.
"""
import json, math, sys, urllib.request
from pathlib import Path
sys.dont_write_bytecode = True
import numpy as np, rasterio
from rasterio.warp import reproject, Resampling, transform_bounds
from rasterio.transform import from_bounds
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom

ROOT = Path(__file__).resolve().parent.parent; GUT = 8
KM = {"earth": 6378.137, "moon": 1737.4, "mars": 3396.19}; OWN = {"everest", "giza", "matterhorn", "fuji", "tycho", "copernicus", "apollo11"}      # better than the photos the page fetches, which are burnt out on snow and sand, or coarser
BASE = {"earth": (5, 5), "moon": (4, 4), "mars": (3, 4)}      # deepest colours and slopes of the whole world
# id: world, name as on the map, latitude, longitude, width and height in km, levels of colour and slopes, dates to look for photos
PLACES = {
 "canyon": ("earth", "Grand Canyon", 36.17, -112.22, 105, 62, 10, 9, "2023-05-15/2023-07-15"),
 "everest": ("earth", "Mount Everest", 27.96, 86.90, 76, 58, 10, 9, "2023-10-01/2023-11-20"),
 "fuji": ("earth", "Mount Fuji", 35.363, 138.73, 56, 56, 10, 9, "2023-04-01/2023-11-30"),
 "uluru": ("earth", "Uluru", -25.33, 130.90, 60, 36, 10, 9, "2023-09-01/2024-01-31"),
 "matterhorn": ("earth", "Matterhorn", 45.96, 7.74, 56, 40, 10, 9, "2023-06-15/2023-09-10"),
 "giza": ("earth", "Pyramids of Giza", 29.96, 31.16, 34, 28, 11, 10, "2023-05-01/2023-08-30"),
 "tycho": ("moon", "Tycho"), "copernicus": ("moon", "Copernicus"), "apollo11": ("moon", "Statio Tranquillitatis"),
 "marineris": ("mars", "Valles Marineris"), "olympus": ("mars", "Olympus Mons"), "gale": ("mars", "Gale"),
}
side = lambda L: 360 / (2 << L)                       # degrees along a square of level L: 1024 dots
lin = lambda v: np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4)
srgb = lambda v: np.where(v <= .0031308, v * 12.92, 1.055 * np.maximum(v, 0) ** (1 / 2.4) - .055)
ENV = dict(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif", GDAL_HTTP_MULTIRANGE="YES", GDAL_HTTP_MERGE_CONSECUTIVE_RANGES="YES", GDAL_HTTP_MAX_RETRY="4", GDAL_CACHEMAX=512)

def frame(p):
    w, _, la, lo, x, y = p[:6]; a, b = y / (2 * math.pi * KM[w] / 360) / 2, x / (2 * math.pi * KM[w] / 360 * math.cos(math.radians(la))) / 2; return lo - b, la - a, lo + b, la + a

def fetch(raw, id):
    p = PLACES[id]; W, S, E, N = frame(p); L, Ln, when = p[6:9]; m = .03; W, S, E, N = W - m, S - m, E + m, N + m; out = raw / id; out.mkdir(parents=True, exist_ok=True); d = side(L) / 1024
    nx, ny = round((E - W) / d), round((N - S) / d); t = from_bounds(W, S, E, N, nx, ny); a, b = when.split("/")
    ask = {"collections": ["sentinel-2-l2a"], "bbox": [W, S, E, N], "datetime": f"{a}T00:00:00Z/{b}T23:59:59Z", "query": {"eo:cloud_cover": {"lt": 6}}, "limit": 100}
    f = json.load(urllib.request.urlopen(urllib.request.Request("https://earth-search.aws.element84.com/v1/search", json.dumps(ask).encode(), {"Content-Type": "application/json", "User-Agent": "curl/8"}), timeout=60))["features"]
    f.sort(key=lambda q: q["properties"]["eo:cloud_cover"] * 2 - q["properties"].get("view:sun_elevation", 50) * .35 + q["properties"].get("s2:nodata_pixel_percentage", 0) * .05); got = np.zeros((3, ny, nx), np.float32); have = np.zeros((ny, nx), bool); used = []
    with rasterio.Env(**ENV):
        for q in f:
            if have.mean() > .9999 or len(used) > 9: break
            one = np.zeros((3, ny, nx), np.float32); off = 0 if q["properties"].get("earthsearch:boa_offset_applied", True) else -1000        # reflecting power x 10,000: the ready-made pictures burn out on sand and snow
            for k, band in enumerate(("red", "green", "blue")):
                with rasterio.open("/vsicurl/" + q["assets"][band]["href"]) as r: reproject(rasterio.band(r, 1), one[k], dst_transform=t, dst_crs="EPSG:4326", resampling=Resampling.average if d * 111320 > 14 else Resampling.cubic, src_nodata=0, dst_nodata=0, num_threads=4, warp_mem_limit=256)
            one = np.where(one > 0, np.maximum(one + off, 1), 0)
            new = (one.min(0) > 0) & ~have
            if new.mean() < .002: continue
            both = (one.min(0) > 0) & have
            if both.sum() > 5000: one *= np.clip([np.median(got[k][both]) / max(np.median(one[k][both]), 1) for k in range(3)], .6, 1.6)[:, None, None]
            got[:, new] = one[:, new]; have |= new; used.append([q["id"], round(q["properties"].get("view:sun_elevation", 0)), round(q["properties"].get("view:sun_azimuth", 0)), round(float(new.mean()), 3)])
        z = np.full((ny, nx), np.nan, np.float32)
        for la in range(math.floor(S), math.floor(N) + 1):
            for lo in range(math.floor(W), math.floor(E) + 1):
                name = f"Copernicus_DSM_COG_10_{'N' if la >= 0 else 'S'}{abs(la):02d}_00_{'E' if lo >= 0 else 'W'}{abs(lo):03d}_00_DEM"
                with rasterio.open(f"/vsicurl/https://copernicus-dem-30m.s3.amazonaws.com/{name}/{name}.tif") as r:
                    one = np.full((ny, nx), np.nan, np.float32); reproject(rasterio.band(r, 1), one, dst_transform=t, dst_crs="EPSG:4326", resampling=Resampling.bilinear, dst_nodata=np.nan, num_threads=4)
                z = np.where(np.isfinite(z), z, one)
    miss = ~np.isfinite(z); z[miss] = np.nanmedian(z)
    kind = dict(driver="GTiff", width=nx, height=ny, transform=t, crs="EPSG:4326", compress="deflate")
    with rasterio.open(out / "photo.tif", "w", count=3, dtype="uint16", **kind) as r: r.write(np.clip(got, 0, 65535).astype(np.uint16))
    with rasterio.open(out / "dem.tif", "w", count=1, dtype="float32", **kind) as r: r.write(z, 1)
    (out / "about.json").write_text(json.dumps({"sun": used[0][1:3], "photos": used})); print(id, nx, ny, f"covered {have.mean():.4f}, heights {z.min():.0f} to {z.max():.0f} m, holes {miss.mean():.4f}", used, flush=True)

def world(w, kind, L, W, S, E, N, nx, ny):
    """The site's own map of the whole world, read back from its squares, smoothly enlarged to this frame. Colours in linear light; slopes as steepness."""
    top = BASE[w][0 if kind == "c" else 1]; I = json.loads((ROOT / "maps/index.json").read_text())[w]; fine = json.loads((ROOT / "finest/index.json").read_text()).get(w, {}); n = 1024 * (2 << top); strips = (3 if I.get("wet") else 2) if kind == "n" else 1
    x0, x1, y0, y1 = (W + 180) / 360 * n, (E + 180) / 360 * n, (90 - N) / 360 * n, (90 - S) / 360 * n; a, b, c, d = math.floor(x0) - 4, math.ceil(x1) + 4, math.floor(y0) - 4, math.ceil(y1) + 4; out = np.zeros((d - c, b - a, strips if kind == "n" else 3), np.float32)
    folder = ROOT / ("finest" if fine.get(kind, -1) == top else "maps") / w
    for r in range(c // 1024, (d - 1) // 1024 + 1):
        for q in range(a // 1024, (b - 1) // 1024 + 1):
            if kind == "n": im = np.asarray(Image.open(folder / f"n{top}-{q // 4}-{r}.webp").convert("L")); im = np.stack([im[k * 1040:(k + 1) * 1040, (q % 4) * 1040:(q % 4 + 1) * 1040] for k in range(strips)], -1)
            else: im = np.asarray(Image.open(folder / f"c{top}-{q // 2}-{r // 2}.webp").convert("RGB"))[(r % 2) * 1040:(r % 2 + 1) * 1040, (q % 2) * 1040:(q % 2 + 1) * 1040]
            im = im[GUT:GUT + 1024, GUT:GUT + 1024]; X0, X1, Y0, Y1 = max(a, q * 1024), min(b, q * 1024 + 1024), max(c, r * 1024), min(d, r * 1024 + 1024); out[Y0 - c:Y1 - c, X0 - a:X1 - a] = im[Y0 - r * 1024:Y1 - r * 1024, X0 - q * 1024:X1 - q * 1024]
    out = lin(out / 255) if kind == "c" else np.concatenate([(out[..., :2] - 128) / 127 * I["slope"], out[..., 2:] / 255], -1); from scipy.ndimage import map_coordinates
    yy = (y0 + (np.arange(ny) + .5) / ny * (y1 - y0) - c - .5)[:, None].repeat(nx, 1); xx = (x0 + (np.arange(nx) + .5) / nx * (x1 - x0) - a - .5)[None].repeat(ny, 0)
    return np.stack([map_coordinates(out[..., k], [yy, xx], order=3 if kind == "c" else 1, mode="nearest") for k in range(out.shape[-1])], -1).astype(np.float32)

def bring(file, W, S, E, N, nx, ny, how):
    with rasterio.open(file) as r:
        a = np.full((r.count, ny, nx), np.nan, np.float32); t = from_bounds(W, S, E, N, nx, ny); src = r.read().astype(np.float32); have = r.bounds
        reproject(src, a, src_transform=r.transform, src_crs="EPSG:4326", dst_transform=t, dst_crs="EPSG:4326", resampling=how, dst_nodata=np.nan, num_threads=4)
    return a, have

def cut(raw, out, id):
    w, name = PLACES[id][:2]; folder = out / "places" / w; folder.mkdir(parents=True, exist_ok=True); info = json.loads((raw / id / "about.json").read_text())
    if len(PLACES[id]) > 2: rect = frame(PLACES[id]); Lc, Ln = PLACES[id][6:8]
    else:
        with rasterio.open(raw / id / "photo.tif") as r, rasterio.open(raw / id / "dem.tif") as d: rect = (max(r.bounds[0], d.bounds[0]), max(r.bounds[1], d.bounds[1]), min(r.bounds[2], d.bounds[2]), min(r.bounds[3], d.bounds[3])); Lc, Ln = [round(math.log2(360 / 2048 / abs(q.transform[0]))) for q in (r, d)]
    W, S, E, N = rect; mw, mh = E - W, N - S; edge = .10; report = {}; k = 2 * math.pi * KM[w] / 360 * 1000                  # metres in a degree
    def share(x, y):                                  # 1 inside, 0 at the rim
        f = lambda a: (lambda q: q * q * (3 - 2 * q))(np.clip(a / edge, 0, 1)); return f(np.minimum((x - W) / mw, (E - x) / mw)) * f(np.minimum((y - S) / mh, (N - y) / mh))
    # heights of the place as a whole
    n = 1024; hx, hy = (n, round(n * mh / (mw * math.cos(math.radians((N + S) / 2))))) if mh <= mw * math.cos(math.radians((N + S) / 2)) else (round(n * mw * math.cos(math.radians((N + S) / 2)) / mh), n); z, _ = bring(raw / id / "dem.tif", *rect, hx, hy, Resampling.average); z = z[0]; z[~np.isfinite(z)] = np.nanmedian(z)
    low = math.floor(z.min()); step = max(1, math.ceil((z.max() - low) / 6000)); v = np.round((z - low) / step).astype(np.uint16); Image.fromarray(np.stack([v >> 8, v & 255, v * 0], -1).astype(np.uint8)).save(out / f"places/h-{id}.webp", lossless=True, quality=100, method=6); size = (out / f"places/h-{id}.webp").stat().st_size
    smax = None; files = 0
    for kind, top in (("n", Ln), ("c", Lc)):
        L0 = BASE[w][0 if kind == "c" else 1] + 1; s = side(top); eps = 1e-9; c0, c1, r0, r1 = math.floor((W + 180) / s + eps), math.ceil((E + 180) / s - eps), math.floor((90 - N) / s + eps), math.ceil((90 - S) / s - eps); g = GUT * s / 1024
        FW, FE, FN, FS = -180 + c0 * s - g, -180 + c1 * s + g, 90 - r0 * s + g, 90 - r1 * s - g; nx, ny = (c1 - c0) * 1024 + 2 * GUT, (r1 - r0) * 1024 + 2 * GUT; dot = s / 1024
        x = FW + (np.arange(nx) + .5) * dot; y = FN - (np.arange(ny) + .5) * dot; A = share(x[None], y[:, None]).astype(np.float32); cos = np.cos(np.radians(y))[:, None].astype(np.float32); base = world(w, kind, top, FW, FS, FE, FN, nx, ny)
        def lean():
            q, _ = bring(raw / id / "dem.tif", FW, FS, FE, FN, nx, ny, Resampling.average if top < Ln else Resampling.bilinear); q = q[0]; bad = ~np.isfinite(q); q[bad] = np.nanmedian(q); gy, gx = np.gradient(q, dot * k); return -gx / cos, gy, bad           # as in the maps: leaning towards east and towards north
        gx, gy, bad = lean(); A[gaussian_filter(bad.astype(np.float32), 2) > .001] = 0
        if kind == "n":
            smax = float(np.clip(np.quantile(np.abs(np.stack([gx, gy]))[:, A > .5], .99999 if id == "giza" else .9995), .3, 2.5)); smax = round(smax, 2); a = base.copy(); a[..., 0] += (gx - a[..., 0]) * A; a[..., 1] += (gy - a[..., 1]) * A
        else:
            q, _ = bring(raw / id / "photo.tif", FW, FS, FE, FN, nx, ny, Resampling.average); hole = ~np.isfinite(q[0]); A[gaussian_filter(hole.astype(np.float32), 2) > .001] = 0; q = np.nan_to_num(q, nan=0) / (255 if q.shape[0] == 1 else 10000)
            m = (A > 0).astype(np.float32); sig = min(12e3, .12 * mh * k) / (dot * k); f = max(1, int(sig / 6))
            def soft(v): small = lambda t: t[:ny // f * f, :nx // f * f].reshape(ny // f, f, nx // f, f).mean((1, 3)); t = gaussian_filter(small(v * m), sig / f) / np.maximum(gaussian_filter(small(m), sig / f), 1e-3); return zoom(t, (ny / t.shape[0], nx / t.shape[1]), order=1)[:ny, :nx]
            a = base.copy()
            if len(q) == 3:
                gain = [np.clip(soft(base[..., c]) / np.maximum(soft(q[c]), 1e-3), .15, 4) for c in range(3)]; even = .2126 * gain[0] + .7152 * gain[1] + .0722 * gain[2]; snow = np.clip((q.min(0) - .28) / .2, 0, 1) * (np.ptp(q, axis=0) < .16)      # snow stays white, whatever the colour of the land around it
                for c in range(3): a[..., c] += (q[c] * (gain[c] + (np.maximum(even, .9) - gain[c]) * snow) - a[..., c]) * A
            else:                                     # a grey photo brings light and dark, the map the colour
                l = base @ np.array([.2126, .7152, .0722], np.float32); g1 = q[0]; hue = np.stack([soft(base[..., c]) for c in range(3)], -1) / np.maximum(soft(l), 1e-3)[..., None]; a += (hue * (g1 * np.clip(soft(l) / np.maximum(soft(g1), 1e-3), .02, 9))[..., None] - a) * A[..., None]
        for L in range(top, L0 - 1, -1):
            # the first pass covers the frame at the deepest level; coarser squares need a wider frame, filled with the map of the world
            s2 = side(L); C0, C1, R0, R1 = math.floor((W + 180) / s2 + eps), math.ceil((E + 180) / s2 - eps), math.floor((90 - N) / s2 + eps), math.ceil((90 - S) / s2 - eps); f = 2 ** (top - L); d2 = s2 / 1024; g = GUT * d2; NX, NY = (C1 - C0) * 1024 + 2 * GUT, (R1 - R0) * 1024 + 2 * GUT
            if L == top: b = a
            else:
                XW, YN = -180 + C0 * s2 - g, 90 - R0 * s2 + g; b = world(w, kind, L, XW, YN - NY * d2, XW + NX * d2, YN, NX, NY); ox, oy = round((FW + GUT * dot - XW) / d2), round((YN - FN + GUT * dot) / d2); t = a[GUT:-GUT, GUT:-GUT]; H, V = t.shape[0] // f, t.shape[1] // f; b[oy:oy + H, ox:ox + V] = t.reshape(H, f, V, f, -1).mean((1, 3))
            if kind == "c": im = np.clip(srgb(b) * 255 + .5, 0, 255).astype(np.uint8)
            else: im = np.concatenate([np.clip(b[..., :2] / smax * 127 + 128.5, 0, 255), np.clip(b[..., 2:] * 255 + .5, 0, 255)], -1).astype(np.uint8)
            for r in range(R1 - R0):
                for c in range(C1 - C0):
                    t = im[r * 1024:(r + 1) * 1024 + 2 * GUT, c * 1024:(c + 1) * 1024 + 2 * GUT]; p = folder / f"{kind}{L}-{C0 + c}-{R0 + r}.webp"
                    Image.fromarray(np.concatenate([t[..., i] for i in range(t.shape[-1])]) if kind == "n" else t).save(p, quality=76 if kind == "n" else 84, method=5); size += p.stat().st_size; files += 1
    index = out / "places/index.json"; all = json.loads(index.read_text()) if index.exists() else {}; all[id] = {"world": w, "name": name, "rect": [round(v, 5) for v in rect], "c": Lc, "n": Ln, "slope": smax, "h": [low / 1000, step / 1000, round(float(z.max()) / 1000, 3)], "edge": edge, **({"own": 1} if id in OWN else {}), "from": [v + 1 for v in BASE[w]]}
    index.write_text(json.dumps(all, separators=(",", ":"), sort_keys=True)); print(id, f"levels {Lc}/{Ln}, slope {smax}, {files + 1} files, {size / 1e6:.1f} MB", flush=True)

if __name__ == "__main__":
    job, raw = sys.argv[1], Path(sys.argv[2])
    if job == "fetch": [fetch(raw, i) for i in sys.argv[3:]]
    else: [cut(raw, Path(sys.argv[3]), i) for i in sys.argv[4:]]
