"""How to bring the colours of the photos that are fetched while zooming in (Sentinel-2 cloudless 2016 by EOX) to those of our own map.

Usage: python far.py path/to/a/new/folder path/to/repository

Writes maps/earth/shore.webp: 1024 x 512 cells, white where there is land or a coast within some 40 km, so that no photos of the open sea are fetched.
Writes maps/earth/far.webp: 4096 x 2048 dots, one for every 10 km, each the square root of a quarter of the factor for red, green and blue light.
The photos then keep their detail, while their colours over some 10 km are those of our map, so that no edge shows and the seasons still work.
"""
import sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import binary_dilation, gaussian_filter

RAW, REPO = Path(sys.argv[1]), Path(sys.argv[2]); W, H, Z = 4096, 2048, 3
def lin(a): a = np.asarray(a, np.float32) / 255; return np.where(a < .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).astype(np.float32)
def square(k):
    r, c = k; f = RAW / f"s2cloudless-{Z}-{r}-{c}.jpg"
    for i in range(5):
        if f.exists(): break
        try: f.write_bytes(urllib.request.urlopen(f"https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless/default/WGS84/{Z}/{r}/{c}.jpg", timeout=20).read())
        except OSError: time.sleep(1 + i)
    return k, np.asarray(Image.open(f).convert("RGB"))

if __name__ == "__main__":
    RAW.mkdir(parents=True, exist_ok=True); photo = np.empty((H, W, 3), np.uint8)
    with ThreadPoolExecutor(6) as pool:
        for (r, c), a in pool.map(square, [(r, c) for r in range(8) for c in range(16)]): photo[r * 256:(r + 1) * 256, c * 256:(c + 1) * 256] = a
    ours = Image.open(REPO / "maps/earth/c1.webp").convert("RGB"); print("ours", ours.size); w = ours.width - ours.width % 1024; ours = ours.crop((8, 8, 8 + w, 8 + w // 2)).resize((W, H), Image.BOX)
    soft = lambda a: np.stack([gaussian_filter(a[..., k], 1.1, mode=("nearest", "wrap")) for k in range(3)], -1)
    k = np.clip(soft(lin(ours)) / np.maximum(soft(lin(photo)), 2e-3), .1, 4); print("factors", np.percentile(k, (1, 25, 50, 75, 99), axis=(0, 1)).round(2).tolist())
    wet = np.zeros((H, W), np.uint8)
    for r in range(2):
        a = np.asarray(Image.open(REPO / f"maps/earth/n1-0-{r}.webp").convert("L"))
        for c in range(4): wet[r * 1024:(r + 1) * 1024, c * 1024:(c + 1) * 1024] = a[2088:3112, c * 1040 + 8:c * 1040 + 1032]
    dry = (wet < 235).reshape(512, 4, 1024, 4).any((1, 3)); dry = binary_dilation(np.pad(dry, ((0, 0), (2, 2)), mode="wrap"), np.ones((3, 3)))[:, 2:-2]
    Image.fromarray((dry * 255).astype(np.uint8)).save(REPO / "maps/earth/shore.webp", lossless=True); print("cells with something to see", dry.mean().round(3))
    out = REPO / "maps/earth/far.webp"; Image.fromarray((np.sqrt(k / 4) * 255 + .5).astype(np.uint8)).save(out, quality=88, method=6); print(out.stat().st_size // 1024, "KB")
