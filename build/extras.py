"""Everything drawn from images or tables that is not a globe map.

Usage: python extras.py path/to/downloads path/to/colours.json ../maps ../data

  maps/earth/m01..m12.webp   the year's snow and plants, month by month (NASA Blue Marble); July is maps/earth/c0.webp
  maps/sky.webp              the Milky Way without its bright stars (NASA Deep Star Maps 2020), on the sky's own grid
  data/stars.json            naked-eye and binocular stars (HYG catalogue v4.1: Hipparcos, Yale and Gliese)
  data/rings.json            brightness and see-through profiles of the rings of Saturn, Uranus and Neptune
  data/shapes.json           Phobos's lumpy shape
  data/redspot.json          where Jupiter's Great Red Spot has been, measured on Hubble's yearly maps
"""
import base64, csv, json, os, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, str(Path(__file__).parent))
DL, MAPS, DATA = Path(sys.argv[1]), Path(sys.argv[3]), Path(sys.argv[4]); want = sys.argv[5:]
import maps as M                                                     # shares its colour helpers
b64 = lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
def job(f):
    if not want or f.__name__ in want: f()


@job
def months():
    out = MAPS / "earth"; out.mkdir(parents=True, exist_ok=True)
    for m in range(1, 13):
        if m == 7: continue
        a, _ = M.earth(8192, f"{m:02}")
        for _ in range(2):                                            # halve twice in linear light, as the July map was
            h, w = a.shape[:2]; a = (M.to_srgb(M.to_lin[a].reshape(h // 2, 2, w // 2, 2, 3).mean((1, 3))) * 255 + .5).astype(np.uint8)
        Image.fromarray(a).save(out / f"m{m:02}.webp", quality=80, method=5); print("month", m, os.path.getsize(out / f"m{m:02}.webp") // 1024, "KB", flush=True)


@job
def sky():
    import OpenEXR, Imath
    f = OpenEXR.InputFile(str(DL / "nasa/milkyway_2020_8k.exr")); w = f.header()["dataWindow"]; W, H = w.max.x + 1, w.max.y + 1
    a = np.stack([np.frombuffer(f.channel(c, Imath.PixelType(Imath.PixelType.FLOAT)), np.float32).reshape(H, W) for c in "RGB"], -1)
    a = a.reshape(H // 2, 2, W // 2, 2, 3).mean((1, 3)); top = np.percentile(a, 99.95); a = np.clip(a / top, 0, 1)
    print("sky", a.shape, "brightest kept", top, "median", np.median(a)); s = M.to_srgb(a.astype(np.float32))
    im = Image.fromarray((np.clip(s, 0, 1) * 255 + .5).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))      # smooth out the simulated grain
    MAPS.mkdir(exist_ok=True); im.save(MAPS / "sky.webp", quality=62, method=6); print("sky.webp", os.path.getsize(MAPS / "sky.webp") // 1024, "KB")


@job
def stars(limit=7.5):
    rows = []
    for r in csv.DictReader(open(DL / "stars/hyg.csv")):
        m = float(r["mag"])
        if m > limit or r["proper"] == "Sol": continue
        # HYG lists close pairs separately; each keeps its own brightness
        rows.append((m, float(r["ra"]) * 15, float(r["dec"]), float(r["pmra"] or 0), float(r["pmdec"] or 0), float(r["ci"] or .6), r["proper"], r["bayer"], r["con"], float(r["dist"] or 0)))
    rows.sort(); n = len(rows); e = np.radians(84381.448 / 3600)
    ra, de = np.radians([r[1] for r in rows]), np.radians([r[2] for r in rows])
    v = np.stack([np.cos(de) * np.cos(ra), np.cos(de) * np.sin(ra), np.sin(de)], 1)
    ea = np.stack([-np.sin(ra), np.cos(ra), 0 * ra], 1); no = np.stack([-np.sin(de) * np.cos(ra), -np.sin(de) * np.sin(ra), np.cos(de)], 1)
    pm = (ea * np.array([r[3] for r in rows])[:, None] + no * np.array([r[4] for r in rows])[:, None]) / 1000 / 3600 * np.pi / 180    # radians a year
    R = np.array([[1, 0, 0], [0, np.cos(e), np.sin(e)], [0, -np.sin(e), np.cos(e)]]); v, pm = v @ R.T, pm @ R.T
    q = np.round(v * 32767).astype("<i2"); p = np.clip(np.round(pm / 1.1e-9), -32767, 32767).astype("<i2")
    mag = np.clip(np.round((np.array([r[0] for r in rows]) + 1.5) * 25), 0, 255).astype(np.uint8); ci = np.clip(np.round((np.array([r[5] for r in rows]) + .4) * 100), 0, 255).astype(np.uint8)
    names = [[i, r[6], round(r[9] * 3.26156, 1)] for i, r in enumerate(rows) if r[6] and r[0] < 4.2]
    (DATA / "stars.json").write_text(json.dumps({"count": n, "position": b64(q), "motion": b64(p), "magnitude": b64(mag), "colour": b64(ci), "names": names}, ensure_ascii=False, separators=(",", ":")))
    print("stars", n, "named", len(names), (DATA / "stars.json").stat().st_size // 1024, "KB; fastest", max(np.linalg.norm(pm, axis=1)) * 180 / np.pi * 3600)


@job
def rings(N=4096):
    r = lambda f: np.loadtxt(DL / f"rings/{f}.txt"); back, fwd, unlit, clear, col = r("backscattered"), r("forwardscattered"), r("unlitside"), r("transparency"), r("sat_rings_color")
    n = min(map(len, (back, fwd, unlit, clear, col))); inner, outer = 74510, 140390
    def thin(a):
        a = a[:n].astype(float); x = np.linspace(0, n, N + 1); c = np.concatenate([np.zeros((1,) + a.shape[1:]), np.cumsum(a, 0)]); i = np.arange(n + 1)
        f = lambda q: np.stack([np.interp(q, i, c[:, k]) for k in range(c.shape[1])], 1) if c.ndim > 1 else np.interp(q, i, c)
        return (f(x[1:]) - f(x[:-1])) / (n / N)
    col = col / col.max(); lin = np.where(col < .04045, col / 12.92, ((col + .055) / 1.055) ** 2.4); lin = lin / np.maximum(lin.max(1, keepdims=True), 1e-3)
    lin[:, 2] = np.minimum(lin[:, 2], .93 * lin[:, :2].min(1)); lin = lin / lin.max(1, keepdims=True)      # the faint rings' blue cast is camera noise
    b8 = lambda a: np.clip(np.round(a * 255), 0, 255).astype(np.uint8)
    out = {"saturn": {"inner": inner, "outer": outer, "count": N, "colour": b64(b8(thin(lin))), "back": b64(b8(thin(back))), "forward": b64(b8(thin(fwd))), "unlit": b64(b8(thin(unlit))), "clear": b64(b8(thin(clear))),
                      "from": "Bj\u00f6rn J\u00f3nsson, from Voyager and Cassini"}}
    # narrow rings: name, radius km, width km, optical depth (NASA fact sheets)
    out["uranus"] = {"rings": [["6", 41837, 1.5, .3], ["5", 42234, 2, .5], ["4", 42571, 2, .3], ["Alpha", 44718, 7, .4], ["Beta", 45661, 8, .3], ["Eta", 47176, 1.6, .4], ["Gamma", 47627, 2.5, .5], ["Delta", 48300, 5, .5], ["Lambda", 50024, 2, .1], ["Epsilon", 51149, 58, 1.2]], "albedo": .015}
    out["neptune"] = {"rings": [["Galle", 41900, 2000, .0001], ["Le Verrier", 53200, 100, .01], ["Lassell", 55200, 4000, .0001], ["Arago", 57200, 90, .0002], ["Adams", 62933, 15, .05]], "albedo": .015}
    (DATA / "rings.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":"))); print("rings", n, "samples;", (DATA / "rings.json").stat().st_size // 1024, "KB; densest", 1 - clear.min())


@job
def shapes(W=144):
    import rasterio
    from rasterio.enums import Resampling
    with rasterio.open(DL / "usgs/Phobos_ME_HRSC_DEM_Global_2ppd.tif") as d:
        z = d.read(1).astype(np.float32); left = M.left_edge(d); print("phobos shape", z.shape, z.min(), z.max(), "left", left, d.nodata, d.scales, d.offsets, d.crs.to_wkt()[:200])
    H = W // 2; z = np.roll(z, int(round((left + 180) / 360 * z.shape[1])), 1); a = np.asarray(Image.fromarray(z).resize((W, H), Image.BOX))
    (DATA / "shapes.json").write_text(json.dumps({"phobos": {"width": W, "height": H, "radius": [round(11100 + float(v)) for v in a.ravel()], "unit": "m", "from": "ESA Mars Express HRSC shape model"}}, separators=(",", ":")))


@job
def redspot():
    MON = {m: i + 1 for i, m in enumerate("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split())}; import datetime
    when = {"2015a": (2015, 1, 19, 7.2), "2016a": (2016, 2, 9, 13.8), "2017a": (2017, 4, 3, 5.5), "2019a": (2019, 6, 26, 12.4), "2020a": (2020, 8, 25, 2), "2021a": (2021, 9, 4, 5), "2022b": (2022, 11, 12, 15),
            "2024a": (2024, 1, 6, .5), "2024c": (2024, 11, 19, 23.5), "2025b": (2025, 12, 11, 21)}
    out = []
    for k, (y, m, d, h) in when.items():
        f = next(p for p in (DL / "opalyears").glob(f"*jupiter-{k}_f395n-f502n*small.tif")); a = np.asarray(Image.open(f).convert("RGB")).astype(float); H, W = a.shape[:2]
        rows = slice(int(H * (90 + 18.5) / 180), int(H * (90 + 27) / 180)); red = np.clip((a[rows, :, 0] - a[rows, :, 2]) / (a[rows].max(-1) + 1) - .38, 0, None).sum(0)
        w = np.convolve(np.concatenate([red[-9:], red, red[:9]]), np.ones(19), "valid"); c = int(np.argmax(w)); i = np.arange(c - 12, c + 13); r = red[i % W]; x = (i * r).sum() / r.sum() + .5
        half = r > r.max() * .35; t = (datetime.datetime(y, m, d) + datetime.timedelta(hours=h) - datetime.datetime(2000, 1, 1, 12)).total_seconds() / 86400
        out.append([round(t, 2), round(x / W * 360 % 360, 1)]); print(k, out[-1], "width", round(half.sum() / W * 360, 1), "deg")
    for i in range(1, len(out)):                                       # unwrap: the spot always drifts west, about a third of a degree a day
        days = out[i][0] - out[i - 1][0]; best = min(range(-60, 60), key=lambda n: abs((out[i][1] + 360 * n - out[i - 1][1]) / days + .32)); out[i][1] = round(out[i][1] + 360 * best, 1)
        print("  drift", round((out[i][1] - out[i - 1][1]) / days, 4), "deg/day")
    (DATA / "redspot.json").write_text(json.dumps({"track": out, "latitude": -22.5, "from": "Measured on Hubble OPAL maps"}, separators=(",", ":")))
