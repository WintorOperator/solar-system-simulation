# Coarse measured heights for the worlds whose ground is raised: 1024 x 512 points each, in steps of 10 m, high byte in red and low byte in green.
# The page adds the detail itself, from the relief maps. usage: python heights.py <folder of downloads> <maps folder> [world ...]
# Sources: LOLA (Moon), MOLA (Mars), MESSENGER (Mercury), Magellan (Venus), ETOPO 2022 (Earth, land only), New Horizons (Pluto and Charon).
import sys, json, pathlib, numpy as np, rasterio
from rasterio.enums import Resampling
from PIL import Image
sys.path.insert(0, str(pathlib.Path(__file__).parent)); from plain import ice_plain
D, M = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]); STEP = 10
SOURCES = {'moon': ('nasa/ldem_64.tif', 1000, 0), 'mars': ('usgs/Mars_MGS_MOLA_DEM_mosaic_global_463m.tif', 1, 0), 'earth': ('earth/etopo60s.tif', 1, 0), 'mercury': ('usgs/Mercury_Messenger_USGS_DEM_Global_665m_v2.tif', .5, 1),
           'venus': ('usgs/Venus_Magellan_Topography_Global_4641m_v02.tif', 1, 0), 'pluto': ('usgs/Pluto_NewHorizons_Global_DEM_300m_Jul2017_16bit.tif', 1, 1), 'charon': ('usgs/Charon_NewHorizons_Global_DEM_300m_Jul2017_16bit.tif', 1, 0)}      # file, metres per unit, starts at 0 rather than 180 degrees
index = json.loads((M / 'index.json').read_text())
for name, (file, unit, turned) in SOURCES.items():
    if sys.argv[3:] and name not in sys.argv[3:]: continue
    r = rasterio.open(D / file); a = r.read(1, out_shape=(2048, 4096), resampling=Resampling.average).astype(np.float32); a = np.where((a == r.nodata) | (np.abs(a) > 32000), 0, a) * unit
    if name == 'earth': a = np.maximum(a, 0)
    if name == 'pluto': a = ice_plain(a)
    if turned: a = np.roll(a, 2048, 1)
    h = a.reshape(512, 4, 1024, 4).mean((1, 3)); low = float(np.floor(h.min() / STEP) * STEP); q = np.round((h - low) / STEP).astype(np.int32)
    out = M / name / 'h.webp'; Image.fromarray(np.dstack([q >> 8, q & 255, np.zeros_like(q)]).astype(np.uint8)).save(out, 'WEBP', lossless=True, quality=100, method=6)
    index[name]['h'] = [low / 1000, STEP / 1000, round(float(a.max()) / 1000 + .1, 1)]; print(f'{name:8} {h.min():.0f} to {h.max():.0f} m, {out.stat().st_size / 1e3:.0f} KB', flush=True)
(M / 'index.json').write_text('{' + ',\n'.join(f'{json.dumps(k)}:' + json.dumps(v, separators=(',', ':')) for k, v in index.items()) + '}\n')
