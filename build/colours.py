"""Turn measured reflectance spectra into the colours a person would see in sunlight.

Usage: python colours.py path/to/CatalogofSolarSystemObjects.zip path/to/1995low.tab colours.json

Sources: Karkoschka 1998 full-disc spectra of the giant planets and Titan (NASA PDS, ESO-J/S/N/U-SPECTROPHOTOMETER-4-V2.0);
Madden & Kaltenegger 2018, "A Catalog of Spectra, Albedos, and Colors of Solar System Bodies" (Zenodo 3930987,
CC BY 4.0), used only where its spectrum covers blue light; published B-V colours for the rest. Each value is linear-light sRGB, where 1,1,1 is a perfect white reflector.
The Sun counts as white, as it does to an adapted eye.
"""
import io, json, sys, zipfile
import numpy as np

lam = np.arange(380, 751, 1.0)
g = lambda x, m, a, b: np.exp(-.5 * ((x - m) * np.where(x < m, a, b)) ** 2)
# CIE 1931 observer, analytic fit of Wyman, Sloan & Shirley 2013
X = 1.056 * g(lam, 599.8, .0264, .0323) + .362 * g(lam, 442, .0624, .0374) - .065 * g(lam, 501.1, .049, .0382)
Y = .821 * g(lam, 568.8, .0213, .0247) + .286 * g(lam, 530.9, .0613, .0322)
Z = 1.217 * g(lam, 437, .0845, .0278) + .681 * g(lam, 459, .0385, .0725)
sun = lam ** -5 / (np.exp(1.4387769e7 / (lam * 5772)) - 1)
M = np.array([[3.2404542, -1.5371385, -.4985314], [-.969266, 1.8760108, .041556], [.0556434, -.2040259, 1.0572252]])
white = M @ np.array([(sun * c).sum() for c in (X, Y, Z)])
PICK = {"mars": "Mars_McCord1971", "io": "Io_Fanale1974", "europa": "Europa_Spencer1999trailing", "ganymede": "Ganymede_Spencer1999leading",
        "callisto": "Callisto_Spencer1999leading", "enceladus": "Enceladus_VIMS", "pluto": "Pluto_LorenziProtopapa"}
# visual geometric albedo and B-V colour (the Sun is 0.65), NASA/JPL fact sheets and Mallama et al. 2017
BV = {"mercury": (.142, .93), "venus": (.689, .82), "moon": (.12, .92), "phobos": (.071, .82), "deimos": (.068, .82), "mimas": (.962, .66),
      "tethys": (1.229, .73), "dione": (.998, .71), "rhea": (.949, .78), "iapetus": (.3, .72), "miranda": (.32, .70), "ariel": (.39, .65),
      "umbriel": (.21, .68), "titania": (.27, .70), "oberon": (.23, .68), "triton": (.76, .72), "charon": (.41, .71)}
out = {}


def add(name, w, r, note):
    o = np.argsort(w); R = np.interp(lam, w[o], r[o])
    rgb = M @ np.array([(sun * R * c).sum() for c in (X, Y, Z)]) / white
    save(name, rgb, (sun * R * Y).sum() / (sun * Y).sum(), note)


def save(name, rgb, lum, note):
    out[name] = {"rgb": [round(float(v), 4) for v in rgb], "albedo": round(float(lum), 4), "from": note}
    s = np.clip(rgb / rgb.max(), 0, 1); s = np.where(s < .0031308, 12.92 * s, 1.055 * s ** (1 / 2.4) - .055)
    print(f"{name:10} linear {np.round(rgb, 3)}  visual albedo {lum:.3f}  #{''.join('%02x' % int(round(v * 255)) for v in s)}  {note}")


k = np.loadtxt(sys.argv[2])
for i, name in enumerate(("jupiter", "saturn", "uranus", "neptune", "titan")): add(name, k[:, 0], k[:, 3 + i], "Karkoschka")
with zipfile.ZipFile(sys.argv[1]) as z:
    for name, f in PICK.items():
        a = np.loadtxt(io.BytesIO(z.read(f"CatalogofSolarSystemObjects/Albedos/{f}_Albedo.txt")), comments="#", ndmin=2)
        add(name, a[:, 0] * 1000, a[:, 1], "Madden & Kaltenegger")
for name, (p, bv) in BV.items():
    slope = 10 ** (.4 * (bv - .65))          # reflectance at 550 nm over 440 nm, carried on as a straight line
    add(name, np.array([380., 440, 550, 760]), p * np.array([(1 - 1.55 * (1 - 1 / slope)), 1 / slope, 1, 1 + 1.3 * (1 - 1 / slope)]), "B-V")
json.dump(out, open(sys.argv[3], "w"))
