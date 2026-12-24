import sys, os, csv, json, math, re, datetime as dt
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

C = DL + '/celestrak'
MU, RE, J2 = 398600.4418, 6378.137, 1.08262668e-3
cat = {int(r['NORAD_CAT_ID']): r for r in csv.DictReader(open(C + '/satcat.csv'))}
MADE = dt.datetime(2026, 12, 23)          # common moment for the swarms

def day_u(s):
    return u(dt.datetime.fromisoformat(s) + dt.timedelta(hours=12)) if s else None

# id, name, kind, size in metres (Wikipedia article infobox or text) or None, sentence
NOW = [
 (25544, 'International Space Station', 'station', 109, 'A home and laboratory in orbit, with crews living aboard since 2000.'),
 (48274, 'Tiangong', 'station', 55.6, 'China’s space station. Its first module, Tianhe, was launched in 2021.'),
 (20580, 'Hubble Space Telescope', 'telescope', 13.2, 'A telescope above the air that has sent back sharp views of the universe since 1990.'),
 (25867, 'Chandra X-ray Observatory', 'telescope', 19.5, 'NASA’s telescope for X-rays from hot gas, exploded stars and black holes.'),
 (25989, 'XMM-Newton', 'telescope', 16.2, 'Europe’s large X-ray telescope, on a long looping orbit.'),
 (33053, 'Fermi Gamma-ray Space Telescope', 'telescope', None, 'Watches the sky in gamma rays, the most energetic kind of light.'),
 (43435, 'TESS', 'telescope', 3.7, 'Hunts for planets passing in front of other stars.'),
 (36395, 'Solar Dynamics Observatory', 'science', None, 'Takes detailed pictures of the Sun day and night.'),
 (25994, 'Terra', 'earth', None, 'Has studied Earth’s land, seas, ice and air since 1999.'),
 (27424, 'Aqua', 'earth', 16.7, 'Studies water on Earth, in the oceans, clouds, ice and soil.'),
 (28376, 'Aura', 'earth', 17.4, 'Measures the ozone layer and other gases in the air.'),
 (43013, 'NOAA-20', 'weather', 4.2, 'A weather satellite that passes close to both poles.'),
 (54234, 'NOAA-21', 'weather', None, 'One of the newest American weather satellites in polar orbit.'),
 (39084, 'Landsat 8', 'earth', None, 'Photographs the land, continuing a record that began in 1972.'),
 (49260, 'Landsat 9', 'earth', 4.6, 'The newest Landsat, mapping fields, forests, cities and ice.'),
 (66315, 'Sentinel-1D', 'earth', 3.9, 'A European radar satellite that sees the ground through cloud and darkness.'),
 (42063, 'Sentinel-2B', 'earth', 3.4, 'Takes colour pictures of the land for Europe’s Copernicus programme.'),
 (43437, 'Sentinel-3B', 'earth', 3.7, 'Measures the colour, height and temperature of the sea.'),
 (46984, 'Sentinel-6 Michael Freilich', 'earth', 5.13, 'Uses radar to measure how fast the sea is rising.'),
 (41240, 'Jason-3', 'earth', None, 'Measures the height of the ocean surface.'),
 (42969, 'Sentinel-5P', 'earth', 5.63, 'Maps air pollution around the world.'),
 (54754, 'SWOT', 'earth', 14.9, 'Surveys the height of rivers, lakes and oceans.'),
 (43613, 'ICESat-2', 'earth', 3.8, 'Uses a laser to measure the height of ice, forests and land.'),
 (36508, 'CryoSat-2', 'earth', 4.6, 'Measures how thick the polar ice is.'),
 (43476, 'GRACE-FO 1', 'science', 3.1, 'One of a pair that weighs moving water and ice by sensing Earth’s gravity.'),
 (39574, 'GPM Core Observatory', 'weather', None, 'Measures rain and snow around the world.'),
 (58928, 'PACE', 'earth', 3.2, 'Studies tiny ocean life, clouds and particles in the air.'),
 (59908, 'EarthCARE', 'earth', 19, 'A European and Japanese satellite that studies clouds and dust.'),
 (51850, 'GOES-18', 'weather', 6.1, 'Watches the weather over the Pacific and western America.'),
 (60133, 'GOES-19', 'weather', None, 'Watches the Americas and the Atlantic, including hurricanes.'),
 (41836, 'Himawari-9', 'weather', None, 'Japan’s weather satellite over Asia and the western Pacific.'),
 (54743, 'Meteosat-12', 'weather', None, 'A new generation European weather satellite over Africa and Europe.'),
 (42915, 'TDRS-13', 'communication', None, 'A NASA relay that passes messages between spacecraft and the ground.'),
 (8820, 'LAGEOS 1', 'science', 0.6, 'A ball covered in mirrors, used to measure Earth with lasers.'),
 (5, 'Vanguard 1', 'first', 0.91, 'Launched in 1958, it is the oldest satellite still in orbit.'),
 (340, 'Telstar 1', 'first', 0.88, 'It relayed the first live television across the Atlantic. It is now silent.'),
 (27386, 'Envisat', 'earth', 26, 'A very large European Earth watcher, silent since 2012 but still in orbit.'),
]
# id, name, kind, size, sentence, orbit (inclination, perigee km, apogee km) from the Wikipedia article
PAST = [
 (2, 'Sputnik 1', 'first', 0.58, 'The first artificial satellite, a polished metal ball that sent out radio beeps.', (65.1, 215, 939)),
 (3, 'Sputnik 2', 'first', 4, 'Carried the dog Laika, the first animal to orbit Earth.', (65.33, 212, 1659)),
 (4, 'Explorer 1', 'first', 2.03, 'America’s first satellite. It helped to discover the radiation belts.', (33.24, 358, 2550)),
 (103, 'Vostok 1', 'first', 2.3, 'Carried Yuri Gagarin once around Earth, the first human in space.', (64.95, 181, 327)),
 (49, 'Echo 1', 'communication', 30.48, 'A huge shiny balloon that bounced radio signals back to the ground.', (47.2, 1524, 1684)),
 (6633, 'Skylab', 'station', 25.1, 'America’s first space station.', (50.0, 434, 442)),
 (5160, 'Salyut 1', 'station', 20, 'The first space station, launched by the Soviet Union.', (51.6, 200, 222)),
 (13138, 'Salyut 7', 'station', 16, 'A Soviet station, once rescued by cosmonauts after it lost power.', (51.6, 219, 278)),
 (16609, 'Mir', 'station', 31, 'A Russian station built module by module and lived in for many years.', (51.6, 354, 374)),
 (21225, 'Compton Gamma Ray Observatory', 'telescope', None, 'A large NASA telescope that mapped the sky in gamma rays.', (28.46, 362, 457)),
 (21701, 'UARS', 'science', None, 'Studied the upper air and the ozone layer.', (56.98, 574, 575)),
 (20638, 'ROSAT', 'telescope', None, 'A German X-ray telescope that surveyed the whole sky.', (53.0, 580, 580)),
 (37820, 'Tiangong-1', 'station', 10.4, 'China’s first space laboratory.', (42.77, 335, 362)),
 (34602, 'GOCE', 'earth', 5.3, 'A sleek European satellite that mapped Earth’s gravity from very low down.', (96.7, 255, 255)),
 (6126, 'Landsat 1', 'earth', None, 'The first Landsat, which began the long photographic record of the land.', (99.1, 902, 917)),
 (28485, 'Swift', 'telescope', 5.6, 'Caught sudden bursts of gamma rays. It fell back to Earth in 2026.', (20.6, 585, 604)),
 (37849, 'Suomi NPP', 'weather', 4.2, 'An American weather satellite, steered down over the Pacific in 2026.', (98.79, 834, 834)),
]

def tle_of(i):
    path = f'{C}/tle/{i}.tle'
    if not os.path.exists(path):
        return None
    lines = [l.rstrip() for l in open(path) if l.startswith(('1 ', '2 '))]
    return lines if len(lines) == 2 else None

rows = []
for i, name, kind, size, what in NOW:
    r = cat[i]
    assert not r['DECAY_DATE'], name
    tle = tle_of(i)
    if tle:
        assert int(tle[0][2:7]) == i
        l2 = tle[1]
        inc, ecc, n = float(l2[8:16]), float('0.' + l2[26:33]), float(l2[52:63])
        a = (MU / (n * 2 * math.pi / 86400) ** 2) ** (1 / 3)
        orbit = {'i': round(inc, 2), 'a': round(a * (1 - ecc) - RE), 'b': round(a * (1 + ecc) - RE)}
    else:
        orbit = {'i': round(float(r['INCLINATION']), 2), 'a': int(r['PERIGEE']), 'b': int(r['APOGEE'])}
    rows.append({'id': i, 'name': name, 'what': what, 'up': day_u(r['LAUNCH_DATE']), 'down': None,
                 'size': size, 'kind': kind, 'tle': tle, 'orbit': orbit})
for i, name, kind, size, what, (inc, per, apo) in PAST:
    r = cat[i]
    print(' past', i, r['OBJECT_NAME'], r['LAUNCH_DATE'], r['DECAY_DATE'])
    rows.append({'id': i, 'name': name, 'what': what, 'up': day_u(r['LAUNCH_DATE']), 'down': day_u(r['DECAY_DATE']),
                 'size': size, 'kind': kind, 'tle': None, 'orbit': {'i': inc, 'a': per, 'b': apo}})
for r in rows:
    assert len(r['what']) <= 130, r['what']
dump('satellites.json', {'made': '2026-12-23',
     'source': 'Elements, launch and re-entry dates: CelesTrak (celestrak.org). Sizes and orbits of past satellites: Wikipedia, CC BY-SA.',
     'rows': rows})
iss = rows[0]
print('rows', len(rows), 'with tle', sum(bool(r['tle']) for r in rows), 'ISS', iss['orbit'])

# ---------------- swarms ----------------
# launch date of every international designator (launch number), from SATCAT
launch = {}
for r in cat.values():
    launch.setdefault(r['OBJECT_ID'][:8], r['LAUNCH_DATE'])

def swarm(file, group, name):
    out, skipped = [], 0
    for x in json.load(open(f'{C}/{name}.json')):
        rec = cat.get(x['NORAD_CAT_ID'])
        date = launch.get(x['OBJECT_ID'][:8]) or (rec and rec['LAUNCH_DATE'])
        if not date or (rec and rec['DECAY_DATE']):
            skipped += 1
            continue
        kind = 0
        if name == 'gnss':
            o = x['OBJECT_NAME']
            if o.startswith('GPS'):
                kind = 0
            elif o.startswith('GSAT0'):
                kind = 1
            elif o.startswith('COSMOS'):
                kind = 2
            elif o.startswith('BEIDOU'):
                kind = 3
            else:               # augmentation and regional systems are not part of the four
                skipped += 1
                continue
        n, e, inc = x['MEAN_MOTION'], x['ECCENTRICITY'], x['INCLINATION']
        days = (MADE - dt.datetime.fromisoformat(x['EPOCH'])).total_seconds() / 86400
        a = (MU / (n * 2 * math.pi / 86400) ** 2) ** (1 / 3)
        k = n * 360 * J2 * (RE / (a * (1 - e * e))) ** 2          # degrees a day
        ci = math.cos(math.radians(inc))
        node = (x['RA_OF_ASC_NODE'] - 1.5 * k * ci * days) % 360
        argp = (x['ARG_OF_PERICENTER'] + 0.75 * k * (5 * ci * ci - 1) * days) % 360
        M = (x['MEAN_ANOMALY'] + n * 360 * days) % 360
        lu = int(round((dt.datetime.fromisoformat(date) + dt.timedelta(hours=12) - J2000).total_seconds() / 86400))
        out.append([lu, round(inc * 100), round(node * 100) % 36000, round(e * 1e5), round(argp * 100) % 36000,
                    round(M * 100) % 36000, round(n * 1e5), kind])
    out.sort()
    flat = [v for r in out for v in r]
    code = encode(flat)
    assert decode(code) == flat
    dump(file, {'group': group, 'made': u(MADE), 'rows': code})
    import collections
    print(' ', group, 'satellites', len(out), 'skipped', skipped, dict(collections.Counter(r[7] for r in out)))
    json.dump(flat, open(f'{OUT}/_{name}_check.json', 'w'))

swarm('swarm-starlink.json', 'Starlink', 'starlink')
swarm('swarm-navigation.json', 'Navigation (GPS, Galileo, GLONASS, BeiDou)', 'gnss')
swarm('swarm-geo.json', 'Geostationary belt', 'geo')
swarm('swarm-oneweb.json', 'OneWeb', 'oneweb')
