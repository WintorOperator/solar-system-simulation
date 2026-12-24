"""Place names for every world, all in names.json.

Usage: python names.py path/to/nomenclature_zips path/to/natural_earth ../data

Sources: the International Astronomical Union's official gazetteer, kept by the USGS (planetarynames.wr.usgs.gov,
public domain), and Natural Earth (public domain) for Earth.
Each row: [name, latitude, east longitude, size in km, kind, where the name comes from]
Rows are sorted biggest first; the page shows more of them as you get closer.
Earth rows have two more columns: how close you must be (1 = from afar ... 4 = low orbit), and 1 for a famous sight.
"""
import json, re, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import numpy as np
import shapefile

src, ne, out = map(Path, sys.argv[1:4]); out.mkdir(parents=True, exist_ok=True)
WORLDS = "mercury venus moon mars phobos deimos io europa ganymede callisto mimas enceladus tethys dione rhea titan iapetus miranda ariel umbriel titania oberon triton pluto charon".split()
KIND = {"Crater": "crater", "Satellite Feature": None, "Albedo Feature": "marking", "Landing site name": "landing site", "Mare": "sea of lava", "Oceanus": "sea of lava",
        "Lacus": "lake", "Mons": "mountain", "Vallis": "valley", "Planitia": "plain", "Vastitas": "plain", "Planum": "plateau", "Patera": "crater-like basin", "Tholus": "domed mountain",
        "Chasma": "canyon", "Fossa": "trench", "Rupes": "cliff", "Dorsum": "ridge", "Corona": "ring structure", "Tessera": "rugged highland", "Terra": "highland", "Regio": "region",
        "Linea": "line", "Macula": "dark spot", "Facula": "bright spot", "Sulcus": "grooves", "Catena": "crater chain", "Sinus": "bay", "Palus": "marsh", "Promontorium": "headland",
        "Rima": "rille", "Eruptive center": "volcano", "Fluctus": "lava flow", "Mensa": "mesa", "Labyrinthus": "maze of valleys", "Chaos": "broken terrain", "Undae": "dunes",
        "Cavus": "hollow", "Large ringed feature": "ringed basin", "Ring": "ring", "Flumen": "river", "Insula": "island", "Fretum": "strait", "Farrum": "pancake dome", "Scopulus": "scarp",
        "Collis": "hills", "Lingula": "tongue of land", "Plume": "plume", "Astrum": "radial pattern", "Lenticula": "small dark spot", "Lobus": "lobe", "Saxum": "boulder", "Virga": "streak",
        "Arcus": "arc", "Flexus": "curved ridge", "Unda": "dunes", "Serpens": "winding ridge", "Lacuna": "dry lake", "Tesserae": "rugged highland",
        "Astronaut-named features": "crater", "Statio": "landing site", "Labes": "landslide"}

# Famous sights: name, latitude, longitude, size in km, kind, story, how close (2 = mid distance ... 4 = low orbit)
from sights import SIGHTS, RIVERS, NOT_CAPITALS, CAPITAL_NOTES, NEW_CAPITALS, NESTS

def write(name, rows):
    rows.sort(key=lambda r: -r[3])
    if name == "moon": rows += NESTS
    file = out / "names.json"; all_names = json.loads(file.read_text()) if file.exists() else {}; all_names[name] = rows          # one file for every world
    file.write_text("{" + ",\n".join(f"{json.dumps(w)}:[\n" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in all_names[w]) + "]" for w in sorted(all_names)) + "}\n")
    print(f"{name:10} {len(rows):5} names, biggest: {', '.join(r[0] for r in rows[:4])}")

unknown = {}
for w in WORLDS:
    r = shapefile.Reader(str(src / f"{w.upper()}.zip"), encoding="utf-8", encodingErrors="replace"); rows = []
    for rec, shp in zip(r.iterRecords(), r.iterShapes()):
        d = rec.as_dict(); t = d["type"].split(",")[0].strip()
        if not str(d["approval"]).startswith("Adopted") or t == "Satellite Feature": continue
        kind = KIND.get(t)
        if kind is None: unknown[t] = unknown.get(t, 0) + 1; kind = t.lower()
        lat = float(d["center_lat"]); lon = (float(d["center_lon"]) + 540) % 360 - 180
        gx = (shp.points[0][0] + 540) % 360 - 180
        if abs((lon - gx + 180) % 360 - 180) > .05: lon = gx       # the map geometry is always east-positive
        if w == "titan" and t in ("Mare", "Lacus", "Sinus", "Fretum"): kind = {"Mare": "methane sea", "Lacus": "methane lake", "Sinus": "methane bay", "Fretum": "methane strait"}[t]
        size = float(d["diameter"] or 0) or {"landing site": 60, "volcano": 40, "crater": .5}.get(kind, 10)
        o = re.sub(r"\s+", " ", str(d["origin"] or "")).strip().rstrip(".")
        rows.append([d["name"].strip(), round(lat, 2), round(lon, 2), round(size, 1), kind, o])
    write(w, rows)
print("kinds without a plain name:", unknown)

# Earth ----------------------------------------------------------------------------------------------
def load(n): return json.load(open(ne / f"{n}.geojson"))["features"]
def centre(g):
    """Middle of the largest part of a shape, and its size in km."""
    best = None
    for poly in (g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]):
        p = np.array([c[:2] for c in poly[0]]); x, y = p[:, 0], p[:, 1]; k = np.cos(np.radians(y.mean())); x1, y1 = np.roll(x, -1), np.roll(y, -1)
        cr = x * y1 - x1 * y; a = cr.sum() / 2
        if abs(a) < 1e-9: continue
        if best is None or abs(a) * k > best[0]: best = (abs(a) * k, ((x + x1) * cr).sum() / 6 / a, ((y + y1) * cr).sum() / 6 / a)
    return best[2], best[1], float(np.sqrt(best[0]) * 111.2)

PLAIN = {"Russian Federation": "Russia", "Czech Republic": "Czechia", "Côte d'Ivoire": "Côte d’Ivoire", "Ivory Coast": "Côte d’Ivoire", "Dem. Rep. Korea": "North Korea", "Republic of Korea": "South Korea", "Brunei Darussalam": "Brunei", "Lao PDR": "Laos", "The Gambia": "Gambia", "Turkey": "Türkiye",
         "Kingdom of eSwatini": "Eswatini", "eSwatini": "Eswatini", "Falkland Islands / Malvinas": "Falkland Islands (Malvinas)", "East Timor": "Timor-Leste", "Cape Verde": "Cabo Verde", "Guinea Bissau": "Guinea-Bissau", "Congo (Kinshasa)": "Democratic Republic of the Congo", "Congo (Brazzaville)": "Republic of the Congo", "The Bahamas": "Bahamas",
         "Honshü": "Honshu", "Ryükyü Islands": "Ryukyu Islands", "Gora Elbrus": "Mount Elbrus", "Cerro Aconcagua": "Aconcagua", "Kailash": "Mount Kailash", "Garagum Desert": "Karakum Desert", "Qizilqum Desert": "Kyzylkum Desert", "Plateau Of Tibet": "Tibetan Plateau", "Planalto Do Mato Grosso": "Mato Grosso Plateau", "Alti-Planicie Mexicana": "Mexican Plateau",
         "Planalto Central": "Brazilian Plateau", "Península Ibérica": "Iberian Peninsula", "Pen. De Yucatán": "Yucatán Peninsula", "Péninsule D’Ungava": "Ungava Peninsula", "Bahía de Campeche": "Bay of Campeche", "Golfo de California": "Gulf of California", "Korea": "Korean Peninsula", "Les Laurentides": "Laurentian Highlands", "Istmo de Tehuantepec": "Isthmus of Tehuantepec",
         "Is. de Panamá": "Isthmus of Panama", "The North Western Passages": "Northwest Passage", "Prince ALbert Sound": "Prince Albert Sound", "Kangertittivaq": "Scoresby Sound", "Bol’shezemel’skaya Tundra": "Bolshezemelskaya Tundra", "Chaîne Annamitique": "Annamite Range", "Quilian Mountains": "Qilian Mountains", "Kjølen Mountains": "Scandinavian Mountains",
         "Caucasus Mts.": "Caucasus", "Caatingas": "Caatinga", "Karakoram Ra.": "Karakoram", "Arvalli Ra.": "Aravalli Range", "S. Nevada": "Sierra Nevada", "S. Andaman": "South Andaman", "N. Andaman": "North Andaman", "î. d’Anticosti": "Anticosti Island", "N.I. Volcanic Plateau": "North Island Volcanic Plateau", "Archipel Des Tuamotu": "Tuamotu Islands", "Îles De La Société": "Society Islands", "Ilhas De Cabo Verde": "Cabo Verde Islands", "Archipel Des Comores": "Comoro Islands", "Îles Tubuaï": "Austral Islands", "Island Of Newfoundland": "Newfoundland", "Is. Revillagigedo": "Revillagigedo Islands", "Sarïr Kalanshiyu ar Ramli al Kabi": "Sarir Kalanshiyu"}
MACRON = str.maketrans("äïü", "aiu"); KEEP = {"Lützow-Holm Bay", "Aïr Mountains", "Lüliang Mountains"}      # Natural Earth writes some long vowels with two dots
def plain(name, kind):
    """The usual English name, spelled out."""
    if name in PLAIN: return PLAIN[name]
    name = re.sub(r"\s+", " ", name); name = PLAIN.get(name, name)
    for a, b in ((r"\bMts ?\.", "Mountains"), (r"\bPen\.", "Peninsula"), (r"\bIs\.$", "Islands"), (r"\bI\.$", "Island"), (r"\bCord\.", "Cordillera"), (r"\bPlat\.", "Plateau"), (r" Ra\.$", " Range"), (r"\bArch\.", "Archipelago"), (r"^S\. (?=d|D|P)", "Serra "), (r"^I\. (.+)$", r"\1 Island"), (r" (Of|De|Des|Do|Da|Du) ", lambda m: m.group(0).lower())): name = re.sub(a, b, name)
    return name if kind in ("city", "capital", "country") or name in KEEP else name.translate(MACRON)
DROP = {("India", "peninsula"), ("Canadian Shield", "tundra"), ("Muztag Feng", "mountain"), ("Cero Raya", "mountain"), ("Labrador", "island"), ("Yucatan Channel", "channel"), ("Drake Passage", "channel"), ("Entre Rios", "wetland"), ("Greenland", "country"), ("Falkland Islands", "islands"), ("Somaliland", "country"), ("Northern Cyprus", "country"),
        ("Desierto de Atacama", "desert"), ("Archipiélago de Colon", "islands"), ("Archipiélago de Colón", "islands"), ("Salar de Uyuni", "desert"), ("Bodélé Depression", "depression"), ("Polar Plateau", "plateau"), ("Amazon Basin", "basin"), ("Selvas", "foothills"), ("Brazilian Plateau", "plateau"), ("Côte d’Ivoire", "coast"), ("Columbia River", "sea")}
MAJOR = {"Rocky Mountains", "Alps", "Ural Mountains", "Atlas Mountains", "Great Dividing Range", "Appalachian Mountains", "Tian Shan", "Altai Mountains", "Ethiopian Highlands", "Transantarctic Mountains", "Caucasus", "Zagros Mountains", "Hindu Kush", "Kunlun Mountains"}
FAR = {"mountain range": (9999, 260), "desert": (460, 170), "sea": (600, 260), "gulf": (600, 260), "bay": (600, 260), "island": (420, 130), "islands": (1500, 250), "lake": (150, 90), "country": (330, 0), "region": (1300, 350), "plateau": (9999, 330), "basin": (900, 330), "coast": (9999, 9999), "peninsula": (700, 220)}   # from this size on, shown from mid distance, from nearby
def longest(g):
    """How far a shape stretches, in km."""
    p = np.array([c[:2] for poly in (g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]) for c in poly[0]]); p = p[:: max(1, len(p) // 200)]; k = np.cos(np.radians(p[:, 1].mean()))
    d = p[:, None] - p[None]; return float(np.sqrt((d[..., 0] * k) ** 2 + d[..., 1] ** 2).max() * 111.2)

rows, seen = [], set()
def add(name, lat, lon, km, kind, note="", tier=None, famous=0):
    name = plain(name, kind); key = (name.lower(), kind)
    if name in MAJOR or name == "Tibetan Plateau": km, tier = max(km, 700), 2
    town = kind in ("city", "capital")                                  # two cities may share a name, if they are far apart: there is a Sydney in Canada, too
    if not name or (any(r[0] == name and r[4] in ("city", "capital") and abs(r[1] - lat) < 3 and abs((r[2] - lon + 180) % 360 - 180) < 4 for r in rows) if town else key in seen) or (name, kind) in DROP or any(q[0] == key[0] for q in seen if kind in ("island", "islands", "lake", "region", "sea") and q[1] != "city"): return      # one name, one label
    if tier is None: mid, near = FAR.get(kind, (900, 330)); tier = 2 if km >= mid else 3 if km >= near else 4
    seen.add(key); rows.append([name, round(lat, 2), round(lon, 2), round(km, 1), kind, note, tier, famous])

for sight in SIGHTS: add(*sight[:5], sight[5], tier=sight[6], famous=1)

for n, la, lo, km in [("Africa", 7, 20, 6500), ("Asia", 48, 92, 7500), ("Europe", 52, 18, 4200), ("North America", 47, -101, 6200), ("South America", -13, -58, 5500), ("Australia", -25, 134, 3900), ("Antarctica", -82, 60, 5000),
                      ("Pacific Ocean", 5, -150, 12000), ("South Pacific Ocean", -32, -128, 7000), ("Atlantic Ocean", 30, -42, 6500), ("South Atlantic Ocean", -28, -14, 5200), ("Indian Ocean", -22, 80, 6500), ("Southern Ocean", -61, 120, 4800), ("Arctic Ocean", 86, -160, 4000)]:
    add(n, la, lo, km, "ocean" if "Ocean" in n else "continent", tier=1)
for f in load("ne_110m_admin_0_countries"):
    p = f["properties"]; area = centre(f["geometry"])[2]
    if p["NAME_LONG"] in ("Australia", "Antarctica"): continue
    add(p["NAME_LONG"], p["LABEL_Y"], p["LABEL_X"], max(250, area * (.55 if p.get("LABELRANK", 5) < 4 else .42)), "country")
title = lambda s: re.sub(r"’([A-Z])\b", lambda m: "’" + m.group(1).lower(), s.title()) if s.isupper() else s
for f in load("ne_10m_geography_marine_polys"):
    p = f["properties"]; k = p["featurecla"]
    if k == "ocean" or not p["name"] or p["scalerank"] > 7: continue
    la, lo, km = centre(f["geometry"]); add(title(p["name"]), la, lo, km * .7, {"sea": "sea", "bay": "bay", "gulf": "gulf", "strait": "strait", "channel": "channel", "fjord": "fjord", "sound": "sound", "reef": "reef"}.get(k, "sea"))
for f in load("ne_10m_geography_regions_polys"):
    p = f["properties"]; k = p["FEATURECLA"]
    if k in ("Continent", "Dragons-be-here") or not p["NAME"] or p["SCALERANK"] > 6: continue
    la, lo, km = centre(f["geometry"])
    if k == "Range/mtn": km = max(km, .4 * longest(f["geometry"]))
    kind = {"Range/mtn": "mountain range", "Desert": "desert", "Plateau": "plateau", "Basin": "basin", "Plain": "plain", "Peninsula": "peninsula", "Pen/cape": "peninsula", "Island": "island", "Island group": "islands", "Lowland": "lowland", "Delta": "delta", "Valley": "valley", "Depression": "depression", "Tundra": "tundra", "Wetlands": "wetland", "Geoarea": "region", "Isthmus": "isthmus", "Coast": "coast", "Foothills": "foothills", "Lake": "lake"}.get(k, "region")
    add(title(p["NAME"]), la, lo, km * .55, kind)
for f in load("ne_10m_lakes"):
    p = f["properties"]
    if p["name"] and p["scalerank"] <= 1: la, lo, km = centre(f["geometry"]); add(p["name"], la, lo, km * .7, "lake")
for f in load("ne_10m_geography_regions_elevation_points"):
    p = f["properties"]; e = p.get("elevation") or 0
    if p["name"] and p["scalerank"] <= 2 and p["featurecla"] in ("mountain", "spot elevation"): add(p["name"], f["geometry"]["coordinates"][1], f["geometry"]["coordinates"][0], 60 + max(0, e) / 90, "mountain", f"{e:,} m high", tier=3)
lines = {}
for f in load("ne_50m_rivers_lake_centerlines"):
    g = f["geometry"]; n = re.sub(r"\s+", " ", f["properties"].get("name_en") or f["properties"].get("name") or "")
    for line in (g["coordinates"] if g["type"] == "MultiLineString" else [g["coordinates"]]): lines.setdefault(n, []).append(np.array([c[:2] for c in line]))
def stretch(q): d = np.diff(q, axis=0); return np.concatenate([[0], np.cumsum(np.hypot(d[:, 0] * np.cos(np.radians(q[:-1, 1])), d[:, 1]) * 111.2)])
for shown, source, tier, note, *near in RIVERS:                 # the name goes halfway along the longest stretch
    all_lines = [q for q in lines[source] if not near or np.hypot(*(q - near[0]).T).min() < 9]
    if near: q = min(all_lines, key=lambda q: np.hypot(*(q - near[0]).T).min()); k = int(np.argmin(np.hypot(*(q - near[0]).T)))
    else: q = max(all_lines, key=lambda q: stretch(q)[-1]); d = stretch(q); k = int(np.searchsorted(d, d[-1] / 2))
    add(shown, q[k][1], q[k][0], min(900, .28 * sum(stretch(x)[-1] for x in all_lines)), "river", note, tier=tier)
big = {r[0] for r in rows if r[4] == "country" and r[3] >= 330}
for name, lat, lon, note in NEW_CAPITALS: add(name, lat, lon, 110, "capital", note, tier=3)
for f in sorted(load("ne_10m_populated_places_simple"), key=lambda f: f["properties"]["featurecla"] != "Admin-0 capital"):
    p = f["properties"]; n, rank, land, name = p["pop_max"] or 0, p["scalerank"], plain(p["adm0name"], "country").replace("United States of America", "United States"), {"Bogota": "Bogotá", "København": "Copenhagen", "Nur-Sultan": "Astana", "Melekeok": "Ngerulmud"}.get(p["name"], p["name"])
    capital = p["featurecla"] == "Admin-0 capital" and name not in NOT_CAPITALS
    if rank > 4 and not capital: continue
    the = "the " + land if re.match(r"(United|Republic|Democratic|Central African|Dominican|Czech Rep|Netherlands|Philippines|Bahamas|Maldives|Comoros|Marshall|Federated|Vatican)", land) else land
    add(name, p["latitude"], p["longitude"], {0: 330, 1: 250, 2: 185, 3: 140, 4: 105}.get(rank, 90) * (1 + min(n, 3e7) / 6e7), "capital" if capital else "city", CAPITAL_NOTES.get(name) or (f"Capital of {the}" if capital else NOT_CAPITALS.get(name) or land), tier=(2 if rank <= 2 and land in big else 3) if capital else 3 if rank <= 1 else 4)
write("earth", rows)
