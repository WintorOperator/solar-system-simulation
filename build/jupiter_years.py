"""Jupiter as Hubble saw it each year from 2015 (OPAL programme), in the same colours as the main map of December 2025.

    python jupiter_years.py <downloads> <colours.json> <maps folder>

The three filters used every year are turned into colour with a matrix fitted on the 2025 maps, where five filters were taken.
Every map is turned so that the Great Red Spot lies at the same place, 38.2 degrees east; the page then carries it along."""
import json, re, sys
from pathlib import Path
here = Path(__file__).parent; exec((here / "maps.py").read_text().split('\nif __name__ == "__main__":')[0].replace("COL[name][\"albedo\"] if name in COL", "COL[\"jupiter\"][\"albedo\"] if True"))
from scipy.ndimage import binary_dilation, gaussian_filter
F, W, SPOT = DL / "opalfull", 4096, 38.2
YEARS = [("2015a", "2015_all_v2", "f631n"), ("2016b", "2016_all_v2", "f631n"), ("2017a", "2017_all_v3", "f631n"), ("2019a", "2019_all_v2", "f631n"), ("2020a", "2020_all_v2", "f631n"), ("2021a", "2021_all_v2", "f631n"), ("2022b", "2022_all_v1", "f631n"), ("2024a", "2024_all_v1", "f658n"), ("2024d", "2024-2_all_v1", "f631n")]
name = lambda y, f: f"hlsp_opal_hst_wfc3-uvis_jupiter-{y}_{f}_v1_globalmap.fits"
def layers(folder, year, filters, factor): return np.stack([fits(folder / name(year, f)) * factor[f] for f in filters], -1)
five = layers(DL / "opalfits", "2025b", HUBBLE, {f: k for f, (_, k) in HUBBLE.items()}); lat = 90 - (np.arange(five.shape[0]) + .5) / five.shape[0] * 180; use = (five.min(-1) > .08) & (np.abs(lat) < 65)[:, None]; true = five @ eye([w for w, _ in HUBBLE.values()]).T
def matrix(red): k = [list(HUBBLE).index(f) for f in ("f395n", "f502n", red)]; return np.linalg.lstsq(five[use][::7][:, k], true[use][::7], rcond=None)[0].astype(np.float32)
def spot(blue, lat):                                                # the Great Red Spot is the darkest wide patch in violet light at its latitude
    from scipy.ndimage import uniform_filter1d
    band = blue[(lat < -18) & (lat > -27)].mean(0); n = len(band); s = uniform_filter1d(band, round(n * 14 / 360), mode="wrap"); return (np.argmin(s) + .5) / n * 360
index = {}
for year, note, red in [("2025b", None, "f631n")] + YEARS:
    filters = ("f395n", "f502n", red)
    if note: text = (DL / f"opalyears/hlsp_opal_hst_wfc3-uvis_jupiter-{note}_readme.txt").read_text(errors="replace"); factor = {f: float(re.search(f.upper() + r"\s+[\d.]+\s+(0?\.\d+)", text)[1]) for f in filters}; f = layers(F, year, filters, factor)
    else: f = five[..., [0, 2, 3]]; factor = {}
    bad = binary_dilation(f.min(-1) < .08, iterations=6); tint = np.log(np.maximum(f, .02)); tint = tint - np.median(np.where(bad[..., None], np.nan, tint), 1, keepdims=True) if not bad.any() else tint - np.nanmedian(np.where(bad[..., None], np.nan, tint), 1, keepdims=True)
    odd = np.maximum(np.abs(tint[..., 0] - tint[..., 2]), np.abs(tint[..., 1] - tint[..., 2])); moon = gaussian_filter(np.nan_to_num(odd), 2) > .42; moon &= (np.abs(lat) < 78)[:, None]; moon[(lat < -14) & (lat > -30)] = False      # a moon passing in front moves between filters and leaves blobs of false colour
    moon = binary_dilation(moon, iterations=14)
    for y in np.where(moon.any(1))[0]:                              # bridge them along the row
        x = np.arange(f.shape[1]); ok = ~moon[y]
        for c in range(3): f[y, ~ok, c] = np.interp(x[~ok], x[ok], f[y, ok, c], period=f.shape[1])
    a = np.clip(f @ matrix(red), 0, None).astype(np.float32); at = spot(np.where(bad, np.nanmean(f[..., 0]), f[..., 0]), 90 - (np.arange(f.shape[0]) + .5) / f.shape[0] * 180)
    a = np.stack([np.asarray(Image.fromarray(a[..., c]).resize((W, W // 2), Image.BICUBIC if W > a.shape[1] else Image.BOX)) for c in range(3)], -1); bad = np.asarray(Image.fromarray(bad.astype(np.uint8) * 255).resize((W, W // 2), Image.BILINEAR)) > 2
    roll = round(((SPOT + 180) - at) / 360 * W); a = np.roll(a, roll, 1); bad = np.roll(bad, roll, 1)
    H = W // 2; la = 90 - (np.arange(H) + .5) / H * 180; bad |= (np.abs(la) > 79)[:, None]; row = (~bad).sum(1); band = np.stack([(a[..., c] * ~bad).sum(1) / np.maximum(row, 1) for c in range(3)], -1)
    for half in (slice(0, H // 2), slice(H - 1, H // 2 - 1, -1)): ok = np.where(row[half] > W * .85)[0][0]; b = band[half]; b[:ok] = b[ok] * np.linspace(.86, 1, ok)[:, None]; band[half] = b
    m = np.clip((79 - np.abs(la)) / 3, 0, 1)[:, None, None] * (~bad)[..., None]; a = np.where(bad[..., None], band[:, None], a) * m + band[:, None] * (1 - m)
    print(year, "spot at", round(at, 1), "moon pixels", int(moon.sum()), "average colour", mean(a).round(3), factor, flush=True)
    if year == "2025b": continue
    img, gain = finish("jupiter", a.astype(np.float32), top=.9, match=False); key = "jupiter" + (year[:4] if year != "2024d" else "2024b"); (OUT / key).mkdir(exist_ok=True); p = np.pad(img, ((GUT, GUT), (0, 0), (0, 0)), mode="edge"); write(np.concatenate([p[:, -GUT:], p, p[:, :GUT]], 1), OUT / key / "c1"); index[key] = {"c": 1, "gain": gain, "one": 1}
full = json.load(open(OUT / "index.json"))
for k in index: index[k]["small"] = full["jupiter"]["small"]       # from afar nobody can tell the years apart
full |= index; (OUT / "index.json").write_text(json.dumps(full, separators=(",", ":")).replace("},", "},\n")); print(index)
