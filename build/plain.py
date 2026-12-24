"""One correction to Pluto's measured heights, used by maps.py, heights.py and finest.py."""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, label, binary_dilation, binary_opening

def ice_plain(z, left=0.):
    """Pluto's great ice plain, Sputnik Planitia, looks smooth in the photographs, while the height map wobbles there by 100 to 200 m from point to point: that is measuring noise, so it is smoothed away. The mountains of ice along its edge stay. left: longitude of the first column"""
    H, W = 2048, 4096; km = np.pi * 1188.3 / H; none = ~np.isfinite(z) | (z < -20000); turn = int(round(left / 360 * W)); box = lambda a: np.roll(np.asarray(Image.fromarray(a.astype(np.float32)).resize((W, H), Image.BOX)), turn, 1)
    g = box(~none); a = box(np.where(none, 0, z)); soft = lambda r: G(a, r / km, mode=("nearest", "wrap")) / np.maximum(G(g, r / km, mode=("nearest", "wrap")), 1e-3); disc = lambda r: np.hypot(*np.mgrid[-int(r / km + 1):int(r / km + 2), -int(r / km + 1):int(r / km + 2)]) <= r / km
    near, wide = soft(1.6), lambda ok: G(np.where(ok, a, 0), 25 / km, mode=("nearest", "wrap")) / np.maximum(G(np.where(ok, g, 0), 25 / km, mode=("nearest", "wrap")), 1e-3)
    lat, lon = np.meshgrid(90 - (np.arange(H) + .5) * 180 / H, (np.arange(W) + .5) * 360 / W, indexing="ij"); here = (lat > -22) & (lat < 52) & (lon > 148) & (lon < 198) & (g > .99)
    level = wide(here & (near < -850)); level = wide(here & (np.abs(near - level) < 250)); low = here & (level > -1900) & (level < -850)                                       # how high the plain itself lies, mountains left out
    lab, n = label(low & (np.abs(near - level) > 260)); real = np.bincount(lab.ravel(), minlength=n + 1) * km * km > 40; real[0] = False                # blocks of ice, not specks of noise
    lab, _ = label(binary_opening(low & ~binary_dilation(real[lab], disc(2)), disc(5))); one = (lab == lab[int(65 / 180 * H), int(175 / 360 * W)]).astype(np.float32); m = np.clip((G(one, 2 / km) - .4) / .5, 0, 1); m = m * m * (3 - 2 * m)
    def back(a): p = np.roll(a, -turn, 1); k = z.shape[1] / W; p = np.concatenate([p[:, -8:], p, p[:, :8]], 1).astype(np.float32); return np.asarray(Image.fromarray(p).resize((z.shape[1], z.shape[0]), Image.BICUBIC, box=(8, 0, 8 + W, H)))
    m, flat = np.clip(back(m), 0, 1), back(G(a * one, 14 / km, mode=("nearest", "wrap")) / np.maximum(G(one, 14 / km, mode=("nearest", "wrap")), 1e-3)); return np.where(none, z, z * (1 - m) + flat * m).astype(np.float32)
