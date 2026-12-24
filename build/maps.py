"""Turn NASA, USGS, NOAA and ESA/Hubble source images into the page's map tiles.

Usage: python maps.py path/to/downloads path/to/colours.json ../maps [world ...]

Every output map runs from 180 W to 180 E, north up, on the world's own latitude and longitude grid.
For each world:
  small.webp      512 x 256 of every world on one sheet, loaded at start; index.json says which place each world has
  c0.webp         2048 x 1024, loaded when you fly there
  c1.webp         4096 px wide map of 4 x 2 tiles;  c2-c-r.webp: 8192, 8 x 4 tiles in four files;  c3-c-r.webp: 16384, 16 x 8 tiles in 32
  n0, n1-c-r ...  the same sizes for surface slopes, as plain greys one below the other: towards east, towards north, and on Earth water.
                  Each file above level 0 holds four tiles in a row: n2-1-3.webp has columns 4 to 7 of row 3
Tiles are 1024 px plus an 8 px border copied from the neighbours, so no seams show. Files at levels 1 and 2 are plain
pieces of the map, four tiles by two (4112 x 2064 px with the border); at level 3 each file holds four separate tiles,
two by two (2080 px): c3-1-0.webp has columns 2 and 3 of rows 0 and 1. Fewer files, and neighbours arrive together.
Colours: each map keeps its own detail and contrast, but its average is matched to the world's measured colour
(colours.json, from spectra). "gain" in index.json turns a map back into true reflectance.
"""
import json, re, sys, warnings
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
import rasterio
from rasterio.enums import Resampling
from PIL import Image
from plain import ice_plain
warnings.filterwarnings("ignore"); Image.MAX_IMAGE_PIXELS = None

DL, COL, OUT = Path(sys.argv[1]), json.load(open(sys.argv[2])), Path(sys.argv[3])
GUT = 8
to_lin = np.array([(v / 12.92 if v < .04045 else ((v + .055) / 1.055) ** 2.4) for v in np.arange(256) / 255], np.float32)
def to_srgb(a):
    a = np.clip(a, 0, 1); return np.where(a < .0031308, 12.92 * a, 1.055 * np.power(a, 1 / 2.4, where=a > 0, out=np.zeros_like(a)) - .055)
def step(a, b, x): x = np.clip((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)
def ramp(x, *stops):
    xs = [s[0] for s in stops]; return np.stack([np.interp(x, xs, [s[1][c] for s in stops]) for c in range(3)], -1).astype(np.float32)


def left_edge(d):
    """East longitude of a map file's left edge, from its projection."""
    wkt = d.crs.to_wkt(); clon = re.findall(r'(?:Longitude of natural origin|central_meridian)",([-\d.]+)', wkt)
    R = float(re.findall(r'(?:SPHEROID|ELLIPSOID)\["[^"]*",([\d.]+)', wkt)[0]); return (float(clon[0]) if clon else 0) + np.degrees(d.transform.c / R)


def read(name, W, bands=None, left=None, dtype=np.float32, how=Resampling.average, keep8=False):
    """Read a map at W x W/2, rolled so that 180 W is the left edge. left = longitude of the file's own left edge."""
    with rasterio.open(DL / name) as d:
        bands = bands or list(range(1, min(d.count, 3) + 1))
        w = min(W, d.width); how = how if d.width > W * 1.01 else Resampling.bilinear
        a = d.read(bands, out_shape=(len(bands), w // 2, w), resampling=how)
        if left is None:                        # work it out from the projection
            left = left_edge(d)
    if w < W: a = np.stack([np.asarray(Image.fromarray(b if keep8 else b.astype(np.float32)).resize((W, W // 2), Image.BICUBIC)) for b in a])
    a = np.roll(a, int(round((left + 180) / 360 * W)), axis=2)
    a = a.astype(dtype).transpose(1, 2, 0)
    return a[..., 0] if a.shape[2] == 1 else a


def fill(a, bad):
    """Fill gaps smoothly from their surroundings (coarse-to-fine)."""
    if not bad.any(): return a
    a = a if a.ndim == 3 else a[..., None]; H, W, C = a.shape
    levels = [(np.where(bad[..., None], 0, a).astype(np.float32), (~bad).astype(np.float32)[..., None])]
    while levels[-1][0].shape[0] > 2:
        v, m = levels[-1]; h, w = v.shape[0] // 2 * 2, v.shape[1] // 2 * 2
        s = lambda q: q[:h, :w].reshape(h // 2, 2, w // 2, 2, -1).sum((1, 3))
        m2 = s(m); levels.append((s(v * m) / np.maximum(m2, 1e-6), np.minimum(m2, 1)))
    up = levels[-1][0] + (levels[-1][1] == 0) * levels[-1][0].mean((0, 1))
    for v, m in reversed(levels[:-1]):
        u = np.stack([np.asarray(Image.fromarray(up[..., c]).resize((v.shape[1], v.shape[0]), Image.BILINEAR)) for c in range(C)], -1)
        up = v * np.minimum(m, 1) + u * (1 - np.minimum(m, 1))
    return up if C > 1 else up[..., 0]


def inward(bad, px):
    """0 at the edge of a gap, rising gently to 1 once px pixels inside it, so filled areas have no visible outline."""
    from scipy.ndimage import distance_transform_edt
    k = max(1, bad.shape[1] // 2048); b = bad[::k, ::k]; n = b.shape[1] // 4; d = distance_transform_edt(np.pad(b, ((0, 0), (n, n)), mode="wrap"))[:, n:-n]
    return step(0, px / k, np.asarray(Image.fromarray(d.astype(np.float32)).resize(bad.shape[::-1], Image.BILINEAR)))


def weight(H): return np.cos((np.arange(H) + .5) / H * np.pi - np.pi / 2)[:, None]
def mean(a):
    w = weight(a.shape[0]); return (a[::4, ::4] * w[::4, :, None]).sum((0, 1)) / (w[::4].sum() * a[::4, ::4].shape[1])
def lum(a): return a @ np.array([.2126, .7152, .0722], np.float32)


def finish(name, a, keep=1.0, top=.92, albedo=None, match=True):
    """Match the average colour to measurement; scale so highlights use the full 8-bit range. keep = colour contrast."""
    target = np.array(COL[name]["rgb"], np.float32) if match and name in COL else mean(a)
    if keep < 1: g = lum(a)[..., None]; a = g + (a - g) * keep
    m = mean(a); a = a * (target / target.mean()) / (m / m.mean())
    hi = np.percentile(a[::8, ::8].max(-1), 99.8); a = a * (top / hi)
    p = albedo if albedo is not None else COL[name]["albedo"] if name in COL else .3
    gain = p / float(lum(mean(a)[None])[0])
    return (to_srgb(a) * 255 + .5).astype(np.uint8), round(gain, 4)


def banded(name, src, tone, keep=1.0, top=.92):
    """Like finish(), for maps too big to hold as floats: measure on a thinned copy, then convert strip by strip."""
    a = tone(src[::8, ::8]); target = np.array(COL[name]["rgb"], np.float32)
    def mute(a):
        if keep == 1: return a
        g = lum(a)[..., None]; return g + (a - g) * keep
    a = mute(a); w = weight(a.shape[0])[:, :, None]; m = (a * w).sum((0, 1)) / (w.sum() * a.shape[1])
    k = (target / target.mean()) / (m / m.mean()); k = (k * top / np.percentile((a * k).max(-1), 99.8)).astype(np.float32)
    out = np.empty(src.shape, np.uint8)
    for y in range(0, src.shape[0], 512): out[y:y + 512] = to_srgb(mute(tone(src[y:y + 512])) * k) * 255 + .5
    return out, round(COL[name]["albedo"] / float(lum((m * k)[None])[0]), 4)


# ---------------------------------------------------------------- one recipe per world
def mercury(W):
    g = to_lin[read("usgs/Mercury_BDR.tif", W, dtype=np.uint8)]; g = fill(g, g < .0008)
    return finish("mercury", ramp(g, (0, (0, 0, 0)), (.25, (.26, .25, .235)), (1, (1, 1, 1.02))))

def venus(W):               # radar map, tinted like the Venera landers' surroundings
    a = to_lin[read("usgs/Venus_Magellan_C3-MDIR_Colorized_Global_Mosaic_4641m.tif", W, dtype=np.uint8)]
    a = fill(a, a.max(-1) < .004); g = lum(a); g = g / np.percentile(g, 99)
    a = ramp(g, (0, (.03, .017, .008)), (.25, (.2, .105, .045)), (.6, (.55, .32, .15)), (1, (.95, .66, .38)), (2, (1.3, 1.1, .8)))
    return finish("venus_surface", a, albedo=.15)

def venus_clouds(W):
    a = to_lin[read("nasa/4k_venus_atmosphere.jpg", W, left=-180, dtype=np.uint8)]; g = lum(a); g = g / g.mean()
    return finish("venus", (1 + (g[..., None] - 1) * np.array([.10, .16, .30], np.float32)))   # contrast is mostly ultraviolet; faint to the eye

def moon(W):
    with rasterio.open(DL / "nasa/lroc_color_16bit_srgb_16k.tif") as d: a = d.read(out_shape=(3, W // 2, W)).transpose(1, 2, 0)
    def tone(a): a = a.astype(np.float32) / 65535; return np.where(a < .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).astype(np.float32)
    return banded("moon", a, tone, top=.95)

def mars(W):
    a = read("usgs/Mars_Viking_ClrMosaic_global_925m.tif", W, dtype=np.uint8, keep8=True)
    def tone(a):            # the Viking mosaic is contrast-stretched with a blue floor; rebuild it from measured dust, rock and ice reflectance
        a = to_lin[a]; r, b = a[..., 0], a[..., 2]; d = step(.015, .42, r); ice = step(.075, .32, b)
        R = .095 + .5 * r; g, bl = .68 - .20 * d, .44 - .225 * d
        R, g, bl = R + ice * (.62 * step(.2, .8, r) + .12), g + ice * (.94 - g), bl + ice * (.88 - bl)
        return np.stack([R, R * g, R * bl], -1).astype(np.float32)
    return banded("mars", a, tone, top=.93)

def phobos(W):
    g = to_lin[read("usgs/Phobos_Viking_Mosaic_40ppd_DLRcontrol.tif", W, dtype=np.uint8)]; g = fill(g, g < .001)
    return finish("phobos", np.repeat(g[..., None], 3, 2))

def deimos(W):
    from scipy.ndimage import binary_dilation, uniform_filter
    g = to_lin[read("nasa3d/Deimos.tif", W, bands=[1], left=-180, dtype=np.uint8)] + .25; H = W // 2
    for y in (int(H * .2227), int(H * .7773)):                                              # level the steps where the drawing's polar sheets meet the main one
        gap = uniform_filter((g[y + 3:y + 7].mean(0) - g[y - 6:y - 2].mean(0)), W // 40, mode="wrap") / 2; far = np.arange(H)[:, None] - y - .5
        g = g + np.where(far < 0, 1, -1) * gap[None] * np.exp(-(far / (H * .06)) ** 2)
    lat = np.linspace(90, -90, H)[:, None]; bad = binary_dilation((uniform_filter(g, W // 130, mode="wrap") > .69) & (lat > -8), iterations=W // 130)   # the plain, pale part is blank in this drawing
    f = fill(g, bad); f = f + (g[~bad].mean() - f) * inward(bad, W // 12) * bad
    return finish("deimos", np.repeat(f[..., None], 3, 2), top=.7)

def fits(path):
    """Read a plain FITS image as floats."""
    raw = path.read_bytes(); head, off = {}, 0
    while "END" not in head:
        for i in range(off, off + 2880, 80):
            c = raw[i:i + 80].decode("ascii", "replace"); key = c[:8].strip()
            if key == "END" or c[8:9] == "=": head[key] = c[10:].split("/")[0].strip()
        off += 2880
    w, h = int(head["NAXIS1"]), int(head["NAXIS2"]); return np.frombuffer(raw, {-32: ">f4", -64: ">f8", 16: ">i2"}[int(head["BITPIX"])], w * h, off).reshape(h, w).astype(np.float32)

# Hubble's calibrated filters (wavelength in nm, factor to true reflectance) from the OPAL notes for December 2025
HUBBLE = {"f395n": (395, .00365), "f467m": (467, .00376), "f502n": (502, .00386), "f631n": (631, .00383), "f658n": (658, .00460)}

def eye(waves):
    """Matrix from reflectance at these wavelengths (joined by straight lines) to linear sRGB in sunlight."""
    lam = np.arange(380, 751, 1.0); g = lambda x, m, a, b: np.exp(-.5 * ((x - m) * np.where(x < m, a, b)) ** 2)
    X = 1.056 * g(lam, 599.8, .0264, .0323) + .362 * g(lam, 442, .0624, .0374) - .065 * g(lam, 501.1, .049, .0382)
    Y = .821 * g(lam, 568.8, .0213, .0247) + .286 * g(lam, 530.9, .0613, .0322); Z = 1.217 * g(lam, 437, .0845, .0278) + .681 * g(lam, 459, .0385, .0725)
    sun = lam ** -5 / (np.exp(1.4387769e7 / (lam * 5772)) - 1); M = np.array([[3.2404542, -1.5371385, -.4985314], [-.969266, 1.8760108, .041556], [.0556434, -.2040259, 1.0572252]])
    hat = np.stack([np.interp(lam, waves, np.eye(len(waves))[i]) for i in range(len(waves))]); C = np.stack([X, Y, Z]) * sun
    return ((M @ (C @ hat.T)) / (M @ C.sum(1))[:, None]).astype(np.float32)

def jupiter(W):
    """True colour from Hubble's calibrated maps of 11-12 December 2025 (OPAL programme, rotation 2)."""
    f = np.stack([fits(DL / f"opalfits/hlsp_opal_hst_wfc3-uvis_jupiter-2025b_{n}_v1_globalmap.fits") * k for n, (_, k) in HUBBLE.items()], -1)
    a = np.clip(f @ eye([w for w, _ in HUBBLE.values()]).T, 0, None).astype(np.float32); bad = f.min(-1) < .08
    a = np.stack([np.asarray(Image.fromarray(a[..., c]).resize((W, W // 2), Image.BICUBIC if W > a.shape[1] else Image.BOX)) for c in range(3)], -1)
    bad = np.asarray(Image.fromarray(bad.astype(np.uint8) * 255).resize((W, W // 2), Image.BILINEAR)) > 2; a = np.roll(a, W // 2, 1); bad = np.roll(bad, W // 2, 1)
    H = W // 2; lat = 90 - (np.arange(H) + .5) / H * 180; bad |= (np.abs(lat) > 80.5)[:, None]
    row = (~bad).sum(1); band = np.stack([(a[..., c] * ~bad).sum(1) / np.maximum(row, 1) for c in range(3)], -1)
    for half in (slice(0, H // 2), slice(H - 1, H // 2 - 1, -1)):       # poles Hubble cannot see: carry the last band's colour in
        ok = np.where(row[half] > W * .9)[0][0]; b = band[half]; b[:ok] = b[ok] * np.linspace(.86, 1, ok)[:, None]; band[half] = b
    m = np.clip((82 - np.abs(lat)) / 3, 0, 1)[:, None, None] * (~bad)[..., None]
    a = np.where(bad[..., None], band[:, None], a) * m + band[:, None] * (1 - m); print("   Jupiter's average colour from Hubble", mean(a).round(3), "full-disc spectrum", COL["jupiter"]["rgb"])
    return finish("jupiter", a.astype(np.float32), top=.9, match=False)      # already calibrated

def io(W):
    a = to_lin[read("usgs/Io_GalileoSSI-Voyager_Global_Mosaic_ClrMerge_1km.tif", W, dtype=np.uint8)]
    return finish("io", fill(a, a.max(-1) < .001), keep=.8)

def icy(file, name, stops, left=None, floor=.0012, bands=None, soft=0):
    def make(W):
        g = to_lin[read(file, W, bands=bands, left=left, dtype=np.uint8)]; bad = g < floor
        if soft:                                    # shrink the edges of the mapped area, where the source is ragged
            from scipy.ndimage import binary_dilation, binary_opening
            bad = binary_opening(bad, iterations=max(1, W // 2048)); bad = binary_dilation(bad, iterations=max(1, W * soft // 4096))
        g = fill(g, bad); g = g / np.percentile(g[::8, ::8], 99.5)
        return finish(name, ramp(g, *stops))
    return make

europa = icy("usgs/Europa_Voyager_GalileoSSI_global_mosaic_500m.tif", "europa", [(0, (.10, .055, .03)), (.3, (.36, .27, .19)), (.6, (.68, .62, .52)), (1, (.95, .95, .92)), (2, (1.1, 1.1, 1.1))], soft=2)
callisto = icy("usgs/Callisto_Voyager_GalileoSSI_global_mosaic_1km.tif", "callisto", [(0, (.02, .017, .013)), (.3, (.24, .21, .17)), (1, (1, .98, .95)), (3, (1.6, 1.6, 1.6))], soft=3)

def ganymede(W):
    a = to_lin[read("usgs/Ganymede_Voyager_GalileoSSI_Global_ClrMosaic_1435m.tif", W, dtype=np.uint8)]
    from scipy.ndimage import binary_dilation
    return finish("ganymede", fill(a, binary_dilation(a.max(-1) < .002, iterations=max(1, W // 2048))), keep=.7)

def cassini(file, name, keep, contrast=1):
    def make(W):                                    # Paul Schenk's Cassini maps are ultraviolet-to-infrared: mute them to what an eye would see
        a = to_lin[read(file, W, left=0, dtype=np.uint8)]; a = fill(a, a.max(-1) < .001)
        if contrast != 1: m = mean(a); a = np.maximum(m * np.power(np.maximum(a, 1e-4) / m, contrast), 0).astype(np.float32)
        return finish(name, a, keep=keep)
    return make

dione = cassini("pj/PIA18434.jpg", "dione", .25, .8)
enceladus = cassini("pj/PIA18435.jpg", "enceladus", .35, .6)
iapetus = cassini("pj/PIA18436.jpg", "iapetus", .55)
mimas = cassini("pj/PIA18437.jpg", "mimas", .2, .75)
rhea = cassini("pj/PIA18438.jpg", "rhea", .25, .8)
tethys = cassini("pj/PIA18439.jpg", "tethys", .25, .8)

def saturn(W):
    a = to_lin[read("nasa/8k_saturn.jpg", W, left=-180, dtype=np.uint8)]
    return finish("saturn", a, keep=.9, top=.88)

def titan(W):               # surface, seen in infrared through the haze
    g = to_lin[read("usgs/Titan_ISS_P19658_Mosaic_Global_4km.tif", W, dtype=np.uint8)]; g = fill(g, g < .001); g = g / np.percentile(g, 99)
    return finish("titan_surface", ramp(g, (0, (.05, .035, .02)), (.4, (.36, .25, .13)), (1, (.9, .7, .42)), (2, (1.1, .95, .7))), albedo=.2)

def titan_haze(W):          # what an eye would see: nearly featureless orange, slightly darker towards the south, with a faint northern hood
    lat = np.linspace(90, -90, W // 2)[:, None]; g = 1 + .05 * np.tanh(lat / 25) - .10 * step(50, 72, lat)
    return finish("titan", np.repeat((g * np.ones((1, W)))[..., None], 3, 2).astype(np.float32) * np.array([1, .757, .41], np.float32), top=.8)

def uranus(W):              # pale, with a slightly brighter polar hood, from Hubble's 2026 map
    a = to_lin[read("opal/uranus-2026a.tif", 1024, left=0, dtype=np.uint8, how=Resampling.average)]; lat = 90 - (np.arange(512) + .5) / 512 * 180
    g = np.median(a, 1); ok = (lat > -2) & (lat < 88); prof = np.interp(lat[::-1], lat[ok][::-1], lum(g)[ok][::-1])[::-1]
    prof = prof / prof[ok].mean(); prof = 1 + (prof - 1) * .35; hood = step(35, 62, lat) * .10
    t = np.array(COL["uranus"]["rgb"]); a = prof[:, None] * t * (1 + hood[:, None] * np.array([1.6, .9, .7])); a = np.repeat(a[:, None], W, 1)
    a = np.stack([np.asarray(Image.fromarray(a[..., c].astype(np.float32)).resize((W, W // 2), Image.BICUBIC)) for c in range(3)], -1)
    return finish("uranus", a, top=.85)

def neptune(W):             # true colour is close to Uranus (Irwin et al. 2024); cloud detail from Hubble's 2026 map
    a = to_lin[read("opal/neptune-2026a.tif", 2048, left=0, dtype=np.uint8, how=Resampling.average)]; H = 1024; lat = 90 - (np.arange(H) + .5) / H * 180
    g = a[..., 0] * .4 + a[..., 1] * .6; good = (lat < 38)[:, None] & (g > .02)
    base = np.array([np.median(r[k]) if k.sum() > 200 else np.nan for r, k in zip(g, good)]); ok = np.isfinite(base); base = np.interp(np.arange(H), np.where(ok)[0], base[ok])
    d = np.where(good, g / base[:, None] - 1, 0); d = np.clip(d, -.12, .8) * np.clip((38 - lat) / 8, 0, 1)[:, None]
    band = 1 + .35 * (base / base.mean() - 1); t = np.array(COL["neptune"]["rgb"])
    a = (band[:, None] * (1 + .45 * d))[..., None] * t + np.maximum(d, 0)[..., None] * .10
    a = np.stack([np.asarray(Image.fromarray(a[..., c].astype(np.float32)).resize((W, W // 2), Image.BICUBIC)) for c in range(3)], -1)
    return finish("neptune", a, top=.85)

def uranian(name, bright=1.0):
    def make(W):            # Voyager 2 saw only the sunlit southern halves; the rest is filled with the average and labelled in the page
        g = to_lin[read(f"nasa3d/{name.title()}.tif", W, bands=[1], left=-180, dtype=np.uint8, how=Resampling.average)]
        from scipy.ndimage import binary_dilation, binary_opening
        good = binary_opening(g > .012, iterations=max(3, W // 220)); bad = binary_dilation(~good, iterations=max(2, W // 260))
        m = g[~bad].mean(); f = fill(g, bad); lat = np.linspace(90, -90, W // 2)[:, None]
        f = np.where(bad, f + (m - f) * inward(bad, W // 14), f)
        return finish(name, np.repeat(f[..., None], 3, 2), top=.85)
    return make

miranda, ariel, umbriel, titania, oberon = (uranian(n) for n in ("miranda", "ariel", "umbriel", "titania", "oberon"))

def triton(W):
    a = to_lin[read("usgs/Triton_Voyager2_ClrMosaic_GlobalFill_600m.tif", W, dtype=np.uint8)]
    from scipy.ndimage import binary_dilation
    bad = binary_dilation(a.max(-1) < .003, iterations=max(2, W // 500)); g = lum(a); g = g / g[~bad].mean()
    a = np.clip(a, 0, 1); f = fill(np.concatenate([a, g[..., None]], -1), bad); g = f[..., 3:]; c = f[..., :3] / np.maximum(lum(f[..., :3]), .01)[..., None]
    pink = np.array([1.06, .985, .94], np.float32); a = g * (pink + (np.clip(c, .5, 1.6) - 1) * .16)
    a = np.where(bad[..., None], a + (pink * .93 - a) * inward(bad, W // 9)[..., None], a)
    return finish("triton", a.astype(np.float32), top=.93)

def pluto(W):
    g = to_lin[read("usgs/Pluto_NewHorizons_Global_Mosaic_300m_Jul2017_8bit.tif", W, dtype=np.uint8)]; bad = g < .0012
    from scipy.ndimage import binary_dilation, binary_opening
    bad = binary_dilation(binary_opening(bad, iterations=max(1, W // 1024)), iterations=max(1, W // 600)); lat = np.linspace(90, -90, W // 2)[:, None]
    bad &= lat < -20; m = np.median(g[~bad][::50]); g = fill(g, bad); g = np.where(bad, g + (m * .8 - g) * inward(bad, W // 14), g)
    g = g / np.percentile(g[::8, ::8], 99.5)
    return finish("pluto", ramp(g, (0, (.045, .02, .01)), (.12, (.17, .085, .045)), (.35, (.46, .33, .22)), (.7, (.80, .70, .56)), (1, (1, .95, .86)), (2, (1.1, 1.05, 1))), top=.95)

def charon(W):
    g = to_lin[read("usgs/Charon_NewHorizons_Global_Mosaic_300m_Jul2017_8bit.tif", W, dtype=np.uint8)]; bad = g < .0012
    from scipy.ndimage import binary_dilation, binary_opening
    bad = binary_dilation(binary_opening(bad, iterations=max(1, W // 1024)), iterations=max(1, W // 600)); lat = np.linspace(90, -90, W // 2)[:, None]
    bad &= lat < -20; m = np.median(g[~bad][::50]); g = fill(g, bad); g = np.where(bad, g + (m - g) * inward(bad, W // 14), g)
    red = (step(55, 78, lat) * step(.8, .3, g / np.percentile(g, 95)))[..., None]            # the dark, reddish north pole
    return finish("charon", (g[..., None] * (1 + red * np.array([.18, -.08, -.26], np.float32))).astype(np.float32), top=.85)

def earth(W, month="07"):
    im = Image.open(DL / f"nasa/world.topo.bathy.2004{month}.3x21600x10800.jpg")
    a = np.asarray(im.resize((W, W // 2), Image.LANCZOS if W > 8000 else Image.BOX)); out = np.empty(a.shape, np.uint8)
    for y in range(0, a.shape[0], 512): out[y:y + 512] = earth_tone(to_lin[a[y:y + 512]])
    return out, 1.0

def earth_tone(a):
    # Blue Marble's sea colours are painted to show depth. Real open ocean reflects about 2% and the blue comes mostly from the air above it.
    r, g, b = a[..., 0], a[..., 1], a[..., 2]; sea = step(1.15, 2.2, b / np.maximum(r, .004)) * step(.0, .05, b - r + .02) * step(.35, .18, r)
    shallow = np.clip((g - .035) / .25, 0, 1); deep = np.array([.0035, .011, .030], np.float32)
    s = deep + shallow[..., None] * np.array([.02, .16, .17], np.float32); a = a * .92 * (1 - sea[..., None]) + s * sea[..., None]
    return to_srgb(a.astype(np.float32)) * 255 + .5

def earth_night(W):
    a = np.asarray(Image.open(DL / "nasa/BlackMarble_2016_3km.jpg").resize((W, W // 2), Image.BOX)).astype(np.float32) / 255
    g = a.max(-1) - .045; blue = a[..., 2] - a[..., 0]                                     # drop the faint moonlit land and ice, keep lamps
    g = np.where(blue > .015, 0, np.clip(g, 0, 1) * 1.05); return (np.repeat(np.clip(g, 0, 1)[..., None], 3, 2) * 255 + .5).astype(np.uint8), 1.0

def earth_clouds(W):
    g = read("nasa/8k_earth_clouds.jpg", W, bands=[1], left=-180, dtype=np.uint8); return np.repeat(g[..., None], 3, 2), 1.0


# ---------------------------------------------------------------- slopes from elevation
def slopes(name, W, file, R, left=None, smax=.5, clean=None, water=False):
    H = W // 2
    with rasterio.open(DL / file) as d:
        s = max(1, d.width // W); z = d.read(1, out_shape=(d.height // s, d.width // s), resampling=Resampling.average).astype(np.float32)
        nod = d.nodata
        if left is None:
            left = left_edge(d)
    if clean is not None: z = clean(z)
    bad = (z == nod) if nod is not None else np.zeros(z.shape, bool); bad |= ~np.isfinite(z)
    if bad.any(): z = fill(np.where(bad, 0, z), bad)
    if z.shape[1] != W: z = np.asarray(Image.fromarray(z).resize((W, H), Image.BOX if z.shape[1] > W else Image.BICUBIC))
    z = np.roll(z, int(round((left + 180) / 360 * W)), 1); sea = z <= 0
    if water: z = np.maximum(z, 0)
    lat = np.pi / 2 - (np.arange(H) + .5) / H * np.pi; m = np.pi * R / H                   # metres per pixel north-south
    out = np.full((H, W, 3), 128, np.uint8); c = 127 / smax / (2 * m)                        # stored as the tilt of the surface normal
    g = np.zeros_like(z); g[1:-1] = z[2:] - z[:-2]; out[..., 1] = np.clip(g * c + 128, 0, 255)
    g = np.roll(z, -1, 1) - np.roll(z, 1, 1); g *= -c / np.maximum(np.cos(lat), .03).astype(np.float32)[:, None]; out[..., 0] = np.clip(g + 128, 0, 255)
    if water: out[..., 2] = water_mask(W)
    return out, smax

def water_mask(W):
    """Sea and lakes, drawn from Natural Earth's 1:10m coastlines."""
    from PIL import ImageDraw
    S = 2 if W <= 8192 else 1; w, h = W * S, W * S // 2; im = Image.new("L", (w, h), 255); dr = ImageDraw.Draw(im)
    def paint(file, land, hole):
        for f in json.load(open(DL / "natearth" / file))["features"]:
            g = f["geometry"]
            if not g: continue
            for poly in (g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]):
                for i, ring in enumerate(poly): dr.polygon([((x + 180) / 360 * w, (90 - y) / 180 * h) for x, y in (c[:2] for c in ring)], fill=hole if i else land)
    paint("ne_10m_land.geojson", 0, 255); paint("ne_10m_antarctic_ice_shelves_polys.geojson", 0, 0); paint("ne_10m_minor_islands.geojson", 0, 255); paint("ne_10m_lakes.geojson", 255, 0)
    a = np.asarray(im.resize((W, W // 2), Image.BOX)).copy(); a[int(W // 2 * .95):] = 0    # the last degrees around the south pole
    return a


SLOPES = {
    "moon": dict(file="usgs/Lunar_LRO_LOLA_DEM_Global_128ppd_v04.cub", R=1737400, smax=.6, clean=lambda z: z * .5),
    "mars": dict(file="usgs/Mars_MGS_MOLA_DEM_mosaic_global_463m.tif", R=3389500, smax=.45),
    "mercury": dict(file="usgs/Mercury_Messenger_USGS_DEM_Global_665m_v2.tif", R=2439400, smax=.45, clean=lambda z: np.where(z < -30000, z, z * .5)),
    "venus": dict(file="usgs/Venus_Magellan_Topography_Global_4641m_v02.tif", R=6051800, smax=.12),
    "earth": dict(file="earth/etopo60s.tif", R=6371000, left=-180, smax=.35, water=True),
    "pluto": dict(file="usgs/Pluto_NewHorizons_Global_DEM_300m_Jul2017_16bit.tif", R=1188300, smax=.5, clean=ice_plain),
    "charon": dict(file="usgs/Charon_NewHorizons_Global_DEM_300m_Jul2017_16bit.tif", R=606000, smax=.6),
}
# world: (recipe, deepest colour level, deepest slope level)
WORLDS = {"mercury": (mercury, 2, 1), "venus": (venus, 2, 1), "venus_clouds": (venus_clouds, 0, None), "earth": (earth, 3, 2), "earth_night": (earth_night, 2, None),
          "earth_clouds": (earth_clouds, 1, None), "moon": (moon, 3, 3), "mars": (mars, 3, 2), "phobos": (phobos, 1, None), "deimos": (deimos, 0, None),
          "jupiter": (jupiter, 1, None), "io": (io, 2, None), "europa": (europa, 2, None), "ganymede": (ganymede, 2, None), "callisto": (callisto, 2, None),
          "saturn": (saturn, 1, None), "mimas": (mimas, 1, None), "enceladus": (enceladus, 2, None), "tethys": (tethys, 2, None), "dione": (dione, 2, None),
          "rhea": (rhea, 2, None), "titan": (titan, 1, None), "titan_haze": (titan_haze, 0, None), "iapetus": (iapetus, 2, None),
          "uranus": (uranus, 0, None), "miranda": (miranda, 0, None), "ariel": (ariel, 0, None), "umbriel": (umbriel, 0, None), "titania": (titania, 0, None), "oberon": (oberon, 0, None),
          "neptune": (neptune, 0, None), "triton": (triton, 1, None), "pluto": (pluto, 2, 2), "charon": (charon, 1, 1)}


def write(img, path, q=82): Image.fromarray(img).save(path.with_suffix(".webp"), quality=q, method=4)

def strips(a, n):
    """Slopes as plain greys, one below the other: towards east, towards north, and on Earth water. Packs tighter and truer than one colour picture."""
    return np.concatenate([a[..., k] for k in range(n)])

def pyramid(a, folder, kind, top, slope=0):
    """a is the map at its deepest level; write that level's tiles, then halve and repeat. slope: number of strips for slopes."""
    folder.mkdir(parents=True, exist_ok=True); jobs = []
    with ThreadPoolExecutor(4) as pool:
        for level in range(top, -1, -1):
            if level == 0: jobs.append(pool.submit(write, strips(a, slope) if slope else a, folder / f"{kind}0", 66 if slope else 82))
            else:
                p = np.pad(a, ((GUT, GUT), (0, 0), (0, 0)), mode="edge"); p = np.concatenate([p[:, -GUT:], p, p[:, :GUT]], 1); n = 2 << level
                tile = lambda c, r: p[r * 1024:(r + 1) * 1024 + 2 * GUT, c * 1024:(c + 1) * 1024 + 2 * GUT]
                if slope:                           # slopes: four tiles in a row, each with its strips
                    for r in range(n // 2):
                        for c in range(n // 4): jobs.append(pool.submit(write, np.concatenate([strips(tile(4 * c + i, r), slope) for i in range(4)], 1), folder / f"{kind}{level}-{c}-{r}", 72 if level == 3 else 66))
                elif level < 3:                     # a plain piece of the map, four tiles by two, with an 8 px margin
                    for r in range(level):
                        for c in range(level): jobs.append(pool.submit(write, p[r * 2048:(r + 1) * 2048 + 2 * GUT, c * 4096:(c + 1) * 4096 + 2 * GUT], folder / (f"{kind}1" if level == 1 else f"{kind}2-{c}-{r}")))
                else:
                    for r in range(n // 4):
                        for c in range(n // 2): jobs.append(pool.submit(write, np.concatenate([np.concatenate([tile(2 * c + i, 2 * r + j) for i in (0, 1)], 1) for j in (0, 1)]), folder / f"{kind}{level}-{c}-{r}"))
                for j in jobs: j.result()
                jobs = []
                del p; h, w = a.shape[:2]; half = np.empty((h // 2, w // 2, 3), np.uint8)          # halve in linear light, strip by strip
                for y in range(0, h, 512):
                    f = a[y:y + 512].reshape(-1, 2, w // 2, 2, 3)
                    half[y // 2:(y + 512) // 2] = f.astype(np.float32).mean((1, 3)) + .5 if slope else to_srgb(to_lin[f].mean((1, 3))) * 255 + .5
                a = half
        for j in jobs: j.result()

def small(index):
    """All worlds at 512 x 256 on one sheet, four across."""
    names = sorted(n for n in index if not index[n].get("one")); sheet = Image.new("RGB", (2048, 256 * -(-len(names) // 4)))
    for k, name in enumerate(names):
        index[name]["small"] = k; sheet.paste(Image.open(OUT / name / "c0.webp").convert("RGB").resize((512, 256), Image.BOX), (k % 4 * 512, k // 4 * 256))
    for name in index:
        if index[name].get("one"): index[name]["small"] = index["jupiter"]["small"]          # Jupiter's yearly maps have no small picture of their own
    sheet.save(OUT / "small.webp", quality=88, method=5)


if __name__ == "__main__":
    index = json.loads((OUT / "index.json").read_text()) if (OUT / "index.json").exists() else {}
    for name in sys.argv[4:] or list(WORLDS):
        make, top, slope = WORLDS[name]; a, gain = make(2048 << top if top else 2048); folder = OUT / name
        pyramid(a, folder, "c", top); index[name] = {"c": top, "gain": gain}
        if slope is not None:
            del a; a, smax = slopes(name, 2048 << slope if slope else 2048, **SLOPES[name]); wet = name == "earth"; pyramid(a, folder, "n", slope, slope=3 if wet else 2); index[name] |= {"n": slope, "slope": smax} | ({"wet": 1} if wet else {})
        size = sum(f.stat().st_size for f in folder.iterdir()); print(f"{name:13} {index[name]}  {len(list(folder.iterdir()))} files, {size / 1e6:.1f} MB", flush=True)
        OUT.mkdir(exist_ok=True); small(index); (OUT / "index.json").write_text(json.dumps(index, separators=(",", ":")).replace("},", "},\n"))
