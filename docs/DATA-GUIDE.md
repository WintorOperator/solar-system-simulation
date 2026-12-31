# Data guide: how the files are built inside

What is inside every data file of this project, and how to turn it back into numbers and pictures, so that another program can read it. It was written with a later version in Unreal Engine in mind.

- **What the project is, where the numbers come from, how exact they are:** `docs/PLAN.md`, chapters "Where the data comes from" and "How accurate it is".
- **State:** 30 December 2026.
- **The pieces of Python work.** Copied out one after the other and run in the project's folder, they are a complete reader. They were taken out of this text and compared with the page's own code ("How this guide was checked", at the end). Numbers need only Python, satellites also the library `sgp4`, pictures also `numpy` and `Pillow`.

## What lies where

| File | What is in it | Made by, in `build/` | Read by, in `js/` |
|---|---|---|---|
| `data/clock.json` | How far steady time runs ahead of the clock on the wall | `clock.py` | `time` |
| `data/planets-1550.json` to `planets-2550.json` | Sun, Mercury, Venus, Earth, Moon, Mars: a century a file | `planets.py` | `ephemeris` |
| `data/planets-outer.json` | Jupiter to Pluto, all eleven centuries | `planets.py` | `ephemeris` |
| `data/moons.json` | 20 moons, all but our own | `moons.py` | `ephemeris` |
| `data/rotation.json` | Size, mass and spin of 31 worlds | `rotation.py` | `ephemeris` |
| `data/flights.json` | Paths of 40 spacecraft, and the words on their cards | `flights/` | `flights`, `missions` |
| `data/visitors.json` | The same for 21 comets and asteroids | `visitors/` | `flights`, `visitors` |
| `data/satellites.json`, `swarms.json` | 54 famous satellites, and 12,498 in four swarms | `sun/satellites.py` | `satellites` |
| `data/stars.json` | 25,791 stars | `extras.py` | `stage` |
| `data/rings.json`, `shapes.json`, `redspot.json` | Rings, the shape of Phobos, Jupiter's Great Red Spot | `extras.py` | `stage`, `globe` |
| `data/storms.json` | 13,350 tropical storms since 1842 | `earth/storms.py` | `storms` |
| `data/clouds.json` | Which cloud film shows which day | `clouds/` | `weather` |
| `data/spots.json`, `sunstorms.json`, `kp.json` | Sunspots, flares and solar storms, magnetic unrest | `sun/` | `sunlife`, `aurora` |
| `data/marsdust.json` | Dust in the air of Mars | `worlds/marsdust.py`, `marsdust_om.py` | `elsewhere` |
| `data/names.json`, `zones.json` | 11,181 place names, and the main city of each time zone | `names.py`, `earth/zones.py` | `labels`, `horizon` |
| `data/events/` | Everything with a date: eclipses, quakes, launches and more | `events.mjs`, `earth/`, `flights/`, `visitors/`, `worlds/` | `events` |
| `maps/` | Pictures and heights of the worlds, cloud films, the Milky Way (242 MB) | `maps.py`, `heights.py`, `extras.py`, `far.py`, `jupiter_years.py`, `clouds/`, `earth/tsunami.py` | `worlds`, `globe`, `land`, `weather` |
| `finest/` | The sharper levels of the same maps (463 MB) | `finest.py` | `worlds`, `globe` |
| `places/` | Close-ups of twelve famous places (38 MB) | `places.py` | `worlds`, `land` |
| `audio/` | Three pieces of music and their credits | | `sound` |
| `offline.json` | List of all files of the page: size and fingerprint | `offline/list.py` | `keep`, `offline.js` |

`build/gather.py` puts the records of the weather, the Sun, Mars and the other worlds in their final form.

## Rules that hold in all files

**Units.** Kilometres, days and degrees, unless a table says otherwise. `null` means "not known".

**Names of worlds** are English and in small letters: `sun mercury venus earth moon mars phobos deimos jupiter io europa ganymede callisto saturn mimas enceladus tethys dione rhea titan iapetus uranus miranda ariel umbriel titania oberon neptune triton pluto charon`.

**Directions in space.** One frame for everything, "J2000 ecliptic": x points to the March equinox, z to the north side of Earth's orbit, and y makes it a right-handed frame. Star positions given as right ascension and declination are turned into it by Earth's tilt of 84,381.448 arcseconds (`ecliptic` below).

**Places on a world.** Latitude is positive north of the equator, longitude is positive to the east and runs from −180 to 180. Maps begin at 180° west and at the north pole. North is the pole that the International Astronomical Union calls north.
Latitude is counted in two ways:

| Worlds | Latitude is | |
|---|---|---|
| Earth, Jupiter, Saturn, Uranus, Neptune | the tilt of the ground, as on all maps of Earth ("geodetic", "planetographic") | `LEVEL` in the code below |
| All others | the angle at the middle of the world ("planetocentric") | |

On Saturn the two differ by up to 6°, on Earth by up to 0.2°.

**Two clocks.** Both count days from noon on 1 January 2000 (Julian date 2,451,545.0), but they are not the same:

| | `t`: steady time | `u`: the clock on the wall |
|---|---|---|
| What it is | TDB, the time of the planets' orbits. It never stumbles | Universal time: UTC since 1972, Earth's own turning before that |
| Apart by | | 69 seconds behind `t` in 2026, 64 in 2000, 109 in 1600 |
| Used in | `planets-*`, `moons`, `rotation`, `flights`, `visitors`, `events/sky` | `storms`, `clouds`, `spots`, `sunstorms`, `kp`, `marsdust`, `satellites`, `swarms`, `events/earth`, `events/worlds`, `events/flights`, `events/visitors` |

`redspot.json` counts days so roughly that it does not matter there. A whole number of days is always noon, a half is midnight: 29 December 2026, 0:00, is 9858.5. Dates before 15 October 1582 are shown in the old Julian calendar (`u` = −152384 is noon on 15 October, −152385 noon on 4 October); the count itself never jumps.

**How well a date is known.** In the event lists the column "loose" says it: 0 to the minute, 1 the day, 2 only the month, 3 only the year. Where only the month or year is known, the time is the middle of it.

**Three ways of packing long lists of numbers:**

1. **Base64**: raw bytes written as text. The lowest byte always comes first.
2. **Number text**: whole numbers in base 46, made for lists of small steps up and down. Used for storms, sunspots and swarms; `numbers` below reads it. Each number z is first folded so that it has no sign (0, −1, 1, −2, 2 … become 0, 1, 2, 3, 4 …). Its digits follow, the smallest first. A digit d is the letter with code 35 + d, or 35 + 46 + d if more digits follow. The backslash (code 92) is written as `!`.
3. **One letter a value**: letter code minus a fixed number. Used for Kp and for the dust on Mars.

```python
import base64, bisect, json, math, struct

RAD = math.pi / 180
EPS = 84381.448 / 3600 * RAD                        # Earth's tilt at J2000
LEVEL = {'earth', 'jupiter', 'saturn', 'uranus', 'neptune'}

def load(path):
    with open(path, encoding='utf-8') as f: return json.load(f)

def ecliptic(v):                                    # from the axes of right ascension and declination to ours
    c, s = math.cos(EPS), math.sin(EPS)
    return [v[0], c * v[1] + s * v[2], c * v[2] - s * v[1]]

def numbers(text):                                  # number text back into whole numbers
    out, z, m = [], 0, 1
    for letter in text:
        d = (92 if letter == '!' else ord(letter)) - 35
        more = d >= 46
        z += (d - 46 if more else d) * m; m *= 46
        if not more: out.append(-(z + 1) // 2 if z % 2 else z // 2); z, m = 0, 1
    return out
```

To try it: `numbers("#$%&a'hc&!$")` is `[0, -1, 1, -2, 100, -3600, -29]`.

## The clock: `data/clock.json`

| Field | What |
|---|---|
| `years`, `deltaT` | 352 pairs: a year, and by how many seconds steady time was ahead of Earth's own turning. In between: a straight line. Before 1549 and after 2655 the last value holds |
| `leaps` | 28 pairs since 1972: the Julian date (UTC) of a leap second, and TAI − UTC in seconds from then on. Steady time is another 32.184 s ahead |
| `source` | Where it comes from |

Measured since 1973, from old eclipse records before that, a forecast after 2026. After 2028 the page no longer counts leap seconds and uses `deltaT` alone, as nobody knows them yet.

```python
CLOCK = load('data/clock.json')

def delta_t(t):                                     # seconds that steady time runs ahead of Earth's turning (UT1)
    y, Y, D = 2000 + t / 365.25, CLOCK['years'], CLOCK['deltaT']
    if y <= Y[0]: return D[0]
    if y >= Y[-1]: return D[-1]
    i = bisect.bisect_right(Y, y) - 1
    return D[i] + (D[i + 1] - D[i]) * (y - Y[i]) / (Y[i + 1] - Y[i])

def ahead(t):                                       # seconds that steady time runs ahead of the clock on the wall
    leaps = CLOCK['leaps']
    if 2451545 + t < leaps[0][0] or 2000 + t / 365.25 > 2028: return delta_t(t)
    total = leaps[0][1]
    for day, s in leaps:
        if 2451545 + t - (s + 32.184) / 86400 >= day - 1e-9: total = s
    return total + 32.184

def u_of(t): return t - ahead(t) / 86400
def t_of(u):
    t = u
    for _ in range(3): t = u + ahead(t) / 86400
    return t
```

## Sun, planets and our Moon: `data/planets-*.json`

NASA JPL's DE440, repacked. Each path is cut into stretches of equal length, and on each stretch every coordinate is a short polynomial (Chebyshev). They stay within 0.1 km of JPL's numbers for the Moon, 0.5 km for the Sun and for Earth with its Moon, 1 km for Mercury, Venus and Mars, 2 km for Jupiter and Saturn, and 3 km for Uranus, Neptune and Pluto.

- The file for a moment is the last of 1550, 1650 … 2550 that is not later than the year `2000 + t / 365.25`. Each file reaches 800 days further on both sides, except at 1550 and 2650.
- `planets-outer.json` serves all years.

| Field | What |
|---|---|
| `from`, `to` | First and last moment, `t` |
| `bodies` | `mercury`, `venus`, `emb`, `mars`, `sun`, `moon`, or `jupiter`, `saturn`, `uranus`, `neptune`, `pluto` |
| `start`, `seg`, `n` | Beginning of the first stretch (`t`), days in a stretch, number of stretches |
| `q` | Kilometres in one step of the stored whole numbers, for example 1/6 |
| `widths` | One number for each order of the polynomial: the bytes used for its coefficients. 0 means all of them are zero |
| `data` | Base64. Whole numbers with a sign, lowest byte first, in this order: for each order, for each axis (x, y, z), for each stretch |

| Body | Days in a stretch | Orders | One step | What is stored |
|---|---|---|---|---|
| Mercury | 50 | 26 | 1/6 km | from the solar system's centre of mass |
| Venus | 260 | 22 | 1/6 km | same |
| `emb` | 260 | 24 | 1/12 km | centre of mass of Earth and Moon, from the same point |
| Mars | 400 | 21 | 1/6 km | same |
| Sun | 260 | 25 | 1/12 km | same |
| Moon | 20 | 19 | 1/60 km | from the middle of the Earth |
| Jupiter, Saturn | 2790.2 | 23 | 1/3 km | centre of mass **of the planet with its moons** |
| Uranus, Neptune, Pluto | 2790.2 | 13, 10, 9 | 1/2 km | same |

```python
def unpack(path):                                   # {body: (start, days, stretches, coefficients [stretch][axis][order])}
    out = {}
    for name, b in load(path)['bodies'].items():
        raw, at, n = base64.b64decode(b['data']), 0, b['n']
        coef = [[[0.0] * len(b['widths']) for _ in range(3)] for _ in range(n)]
        for k, wide in enumerate(b['widths']):
            if not wide: continue
            for axis in range(3):
                for s in range(n):
                    coef[s][axis][k] = int.from_bytes(raw[at:at + wide], 'little', signed=True) * b['q']; at += wide
        out[name] = (b['start'], b['seg'], n, coef)
    return out

def on_path(body, t):                               # x, y, z in km
    start, days, n, coef = body
    s = min(n - 1, max(0, math.floor((t - start) / days)))
    x = 2 * (t - start - s * days) / days - 1       # from -1 to 1 along the stretch
    out = []
    for c in coef[s]:
        a, b, sum_ = 1.0, x, c[0] + c[1] * x        # the first coefficient counts in full, not by half
        for k in range(2, len(c)): a, b = b, 2 * x * b - a; sum_ += c[k] * b
        out.append(sum_)
    return out

FILES = {}
def century(t):
    y = max([c for c in range(1550, 2551, 100) if c <= 2000 + t / 365.25], default=1550)
    if y not in FILES: FILES[y] = unpack(f'data/planets-{y}.json')
    return FILES[y]
OUTER = unpack('data/planets-outer.json')
```

## The other moons: `data/moons.json`

They go round too often for polynomials over eleven centuries. Each orbit is a steady turning plus a list of small regular wobbles, fitted to JPL's own satellite files.

| Field, for each moon | What |
|---|---|
| `period`, `a` | Days for one orbit, mean distance in km. For words and labels only |
| `from`, `to` | Years covered by JPL's file. Outside them a place is an estimate, and the page says so |
| `phase` | Three numbers c0, c1, c2: the steady turning in radians, c0 + c1·t + c2·t² |
| `w`, `z` | The wobbles in the plane of the orbit, and across it. Each is `[speed in radians a day, a, b]`, a and b in km |
| `frame` | Nine numbers: the x, y and z axis of the orbit's plane, written in our frame |
| `drift` | Only for Saturn's moons. The first terms of `w` and `z` change slowly over the centuries: `scale` in days, then for each of these terms nine pairs of km for the Chebyshev polynomials 1 to 9 of `t / scale` |
| `error` | Distance from JPL's own places in km: `rms` and `max` over the whole time, `rmsNow` and `maxNow` near today |
| `range` | Smallest and largest distance from the planet, km |

```python
MOONS = load('data/moons.json')['moons']

def wobble(terms, slow, scale, t):                  # sum of (a + ib) times e to the power of (i speed t)
    x = y = 0.0
    for k, (speed, a, b) in enumerate(terms):
        if k < len(slow):
            p, q = 1.0, t / scale
            for da, db in slow[k]: a += da * q; b += db * q; p, q = q, 2 * t / scale * q - p
        c, s = math.cos(speed * t), math.sin(speed * t); x += a * c - b * s; y += a * s + b * c
    return x, y

def moon_from_planet(name, t):                      # km from the middle of its planet
    if name == 'moon': return on_path(century(t)['moon'], t)
    m = MOONS[name]; d = m.get('drift') or {'scale': 1, 'w': [], 'z': []}
    x, y = wobble(m['w'], d['w'], d['scale'], t); p, q = wobble(m['z'], d['z'], d['scale'], t)
    turn_ = m['phase'][0] + m['phase'][1] * t + m['phase'][2] * t * t; c, s = math.cos(turn_), math.sin(turn_)
    X, Y, Z, F = c * x - s * y, s * x + c * y, c * p - s * q, m['frame']
    return [F[i] * X + F[3 + i] * Y + F[6 + i] * Z for i in range(3)]
```

## Where any world is

Two corrections are easy to forget:

- **Earth** is not stored itself. It is `emb` minus the Moon's distance divided by 82.3005682214972154 (Earth weighs 81.3005682214972154 times as much as the Moon).
- **Jupiter to Pluto** are stored together with their moons. The planet itself lies a little off that point: by up to about 2,100 km for Pluto, which moves around it as Charon does. Take off, for each moon, its distance times its share of the mass.

```python
ROT = load('data/rotation.json')
FAMILY = {'earth': ['moon'], 'mars': ['phobos', 'deimos'], 'jupiter': ['io', 'europa', 'ganymede', 'callisto'],
          'saturn': ['mimas', 'enceladus', 'tethys', 'dione', 'rhea', 'titan', 'iapetus'],
          'uranus': ['miranda', 'ariel', 'umbriel', 'titania', 'oberon'], 'neptune': ['triton'], 'pluto': ['charon']}
PARENT = {m: p for p, moons in FAMILY.items() for m in moons}
SYSTEM = {'jupiter': '5', 'saturn': '6', 'uranus': '7', 'neptune': '8', 'pluto': '9'}

def position(name, t):                              # km from the solar system's centre of mass
    if name in PARENT: return [a + b for a, b in zip(position(PARENT[name], t), moon_from_planet(name, t))]
    if name == 'earth':
        return [a - b / 82.3005682214972154 for a, b in zip(on_path(century(t)['emb'], t), moon_from_planet('moon', t))]
    if name not in SYSTEM: return on_path(century(t)[name], t)
    out = on_path(OUTER[name], t)
    for m in FAMILY[name]:
        share = ROT['bodies'][m]['gm'] / ROT['gm'][SYSTEM[name]]
        out = [a - b * share for a, b in zip(out, moon_from_planet(m, t))]
    return out
```

These are the places where things are, not where they are seen. Light needs time: for a picture from Earth, take the place a little earlier (distance / 299,792.458 seconds).

## Size, mass and spin: `data/rotation.json`

From NASA's `pck00011` and `gm_de440` (the figures of the International Astronomical Union).

| Field | What |
|---|---|
| `bodies`, for each world: `id` | JPL's number of the world. Its hundreds are the planet's number |
| `radii` | Half-axes in km: towards longitude 0, towards 90° east, towards the pole |
| `gm` | Mass times the constant of gravity, km³/s² |
| `ra`, `dec` | Right ascension and declination of the north pole in degrees, as a polynomial in centuries of `t` (36,525 days) |
| `pm` | Angle of longitude 0 in degrees: value at J2000, degrees a day, degrees a day² |
| `fix` | A small correction to `pm`, polynomial in centuries, so that a moon keeps the same face to its planet over all eleven centuries |
| `nra`, `ndec`, `npm` | Wobbles: factors in degrees for the sine, cosine and sine of the angles in `angles` |
| `angles`, by planet number | Polynomials in centuries, degrees |
| `gm` at the top | Mass of whole systems (`"5"` is Jupiter with its moons) and of single planets |

**Earth** has values there too, but they are too rough. It needs precession (IAU 2006), four terms of nutation, and the angle of its turning from the clock.

`turn` gives nine numbers: the world's own x, y and z axis, written in our frame. Longitude 0 on the equator lies on x, 90° east on y, the north pole on z. The Sun's longitudes are those of Carrington.

```python
def poly(c, x): return sum(v * x ** k for k, v in enumerate(c))

def turn(name, t):
    if name == 'earth': return earth_turn(t)
    b, T = ROT['bodies'][name], t / 36525; angles = ROT['angles'].get(str(b['id'] // 100), [])
    wave = lambda key, f: sum(k * f(poly(a, T) * RAD) for k, a in zip(b.get(key) or [], angles) if k)
    ra = (poly(b['ra'], T) + wave('nra', math.sin)) * RAD; dec = (poly(b['dec'], T) + wave('ndec', math.cos)) * RAD
    w = (poly(b['pm'], t) + poly(b.get('fix') or [0], T) + wave('npm', math.sin)) * RAD
    pole = [math.cos(dec) * math.cos(ra), math.cos(dec) * math.sin(ra), math.sin(dec)]
    node = [-math.sin(ra), math.cos(ra), 0]                                  # where the equator rises through Earth's
    side = [pole[1] * node[2] - pole[2] * node[1], pole[2] * node[0] - pole[0] * node[2], pole[0] * node[1] - pole[1] * node[0]]
    x = [math.cos(w) * n + math.sin(w) * s for n, s in zip(node, side)]
    y = [math.cos(w) * s - math.sin(w) * n for n, s in zip(node, side)]
    return ecliptic(x) + ecliptic(y) + ecliptic(pole)

def earth_turn(t):
    T, sec = t / 36525, RAD / 3600
    zeta = poly([2.650545, 2306.083227, .2988499, .01801828, -5.971e-6, -3.173e-7], T) * sec
    z = poly([-2.650545, 2306.077181, 1.0927348, .01826837, -2.8596e-5, -2.904e-7], T) * sec
    theta = poly([0, 2004.191903, -.4294934, -.04182264, -7.089e-6, -1.274e-7], T) * sec
    om, sun, moon = (125.04452 - 1934.136261 * T) * RAD, (280.4665 + 36000.7698 * T) * RAD, (218.3165 + 481267.8813 * T) * RAD
    dpsi = (-17.2 * math.sin(om) - 1.32 * math.sin(2 * sun) - .23 * math.sin(2 * moon) + .21 * math.sin(2 * om)) * sec
    deps = (9.2 * math.cos(om) + .57 * math.cos(2 * sun) + .1 * math.cos(2 * moon) - .09 * math.cos(2 * om)) * sec
    eps = poly([84381.406, -46.836769, -.0001831, .0020034], T) * sec
    day = t - delta_t(t) / 86400                                             # UT1
    era = 2 * math.pi * (.779057273264 + .00273781191135448 * day + math.fmod(day, 1))
    gst = era + poly([.014506, 4612.156534, 1.3915817], T) * sec + dpsi * math.cos(eps)
    M = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
    def spin(i, j, a):                                                       # turn rows i and j by the angle a
        c, s = math.cos(a), math.sin(a)
        M[i], M[j] = [c * p + s * q for p, q in zip(M[i], M[j])], [c * q - s * p for p, q in zip(M[i], M[j])]
    spin(0, 1, -zeta); spin(2, 0, theta); spin(0, 1, -z); spin(1, 2, eps); spin(0, 1, -dpsi); spin(1, 2, -eps - deps); spin(0, 1, gst)
    return ecliptic(M[0]) + ecliptic(M[1]) + ecliptic(M[2])

def ground(name, lat, lon, high=0):                 # a point on a world, km from its middle, along its own axes
    a, b, c = ROT['bodies'][name]['radii']; la, lo = lat * RAD, lon * RAD
    x, y, z = math.cos(la) * math.cos(lo), math.cos(la) * math.sin(lo), math.sin(la)
    if name in LEVEL:
        k = (c / a) ** 2; n = a / math.sqrt(x * x + y * y + k * z * z)
        return [(n + high) * x, (n + high) * y, (n * k + high) * z]
    r = 1 / math.sqrt((x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2) + high
    return [r * x, r * y, r * z]

def to_space(M, p): return [M[i] * p[0] + M[3 + i] * p[1] + M[6 + i] * p[2] for i in range(3)]        # own axes to our frame
def to_ground(M, p): return [sum(M[3 * k + i] * p[i] for i in range(3)) for k in range(3)]            # and back
```

Three worlds are not drawn with these axes alone:

- **Jupiter's** cloud map is carried along by the Great Red Spot (see below). Its longitudes in the event lists are System III, which is what `turn` gives.
- **The clouds of Venus** race round once in about 4.4 days, against 243 for the ground.
- **Phobos** has a measured shape instead of three half-axes: `data/shapes.json`.

## Spacecraft, comets and asteroids: `data/flights.json`, `data/visitors.json`

JPL's own paths, shortened to 10,978 and 1,629 points. Between two points a craft falls freely round one body, and a small smooth correction brings it exactly to the next point. It never strays from JPL's path by more than 0.2% of the distance to the nearest ground, or 15 km (8 near the Moon) if that is more; far out between the planets by 3,000 km at most.

| Field | What |
|---|---|
| `note` | Where it comes from |
| `sizes` | How far each spacecraft model of `js/models.js` reaches from its middle, in metres |
| `craft` | One entry for each craft, see below |
| `times` | Base64: 64-bit numbers, one for each point, `t` |
| `states` | Base64: 32-bit numbers, six for each point: x, y, z in km, then the speeds in km/s, from the middle of the body that rules there |

The points of all craft follow each other in the order of `craft`.

| Field of a craft | What |
|---|---|
| `id`, `name`, `kind`, `about`, `facts`, `end` | Its short name in links, and the words on its card |
| `spells` | `[[body, number of points] …]`: which body rules, and for how many of the points |
| `launch` | Lift-off, `t` |
| `known` | From here on the path is on record. Before it, the climb is drawn from the launch pad, not measured |
| `best` | A good moment to visit it, `t` |
| `model` | Which model it wears. Some change on the way: `[[model, until this t] … [model, null]]` |
| `planned` | After this `t` the path is a plan |
| `beyond` | `true`: it flies on after its last point |
| `rebuilt` | `true`: an Apollo flight, worked out from the tables in NASA SP-4029 |
| `rank`, `hue` | How important it is when there is little room (1 to 5), and its colour |
| `side` | Webb only: from which side to look at first, in degrees from the Sun |
| Only comets and asteroids: `sort` | `comet`, `asteroid`, `dwarf` or `star` (a visitor from another star) |
| `size` | Half its longest side in **metres** |
| `spin` | Right ascension and declination of its pole, its angle at J2000, and degrees a day. Where it is missing, the turning is made up |
| `tail` | Length of the dust tail and of the gas tail when 1 AU from the Sun, and at what distance from the Sun they appear, all in AU. Typical values, not measured day by day |
| `near` | Days on which it passes close to Earth. `always: true` marks Ceres and Vesta, which are always shown |

```python
SUN = 132712440041.279                              # its mass times the constant of gravity, km3/s2

def series(z):
    if z > .01: q = math.sqrt(z); return (1 - math.cos(q)) / z, (q - math.sin(q)) / (q * z)
    if z < -.01: q = math.sqrt(-z); return (math.cosh(q) - 1) / -z, (math.sinh(q) - q) / (-z * q)
    return .5 - z / 24 + z * z / 720 - z ** 3 / 40320, 1 / 6 - z / 120 + z * z / 5040 - z ** 3 / 362880

def fall(S, mu, s):                                 # free fall for s seconds. S: x, y, z in km, then km/s
    r0, q = math.hypot(*S[:3]), math.sqrt(mu); rv = sum(S[i] * S[i + 3] for i in range(3)) / q
    a = 2 / r0 - sum(v * v for v in S[3:]) / mu; x = q * s * a if a > 0 else q * s / r0
    if a < -1e-14 and s:
        sign = math.copysign(1, s); far = math.sqrt(-1 / a)
        w = -2 * mu * a * s / (rv * q + sign * math.sqrt(-mu / a) * (1 - r0 * a))
        if abs(q * s / r0) >= .3 * far and w > 0: x = sign * far * math.log(w)
    for _ in range(60):                             # Kepler's equation in the form that serves every kind of orbit
        z = a * x * x; C, B = series(z)
        F = rv * x * x * C + (1 - a * r0) * x ** 3 * B + r0 * x - q * s
        d = rv * x * (1 - z * B) + (1 - a * r0) * x * x * C + r0
        e = rv * (1 - z * C) + (1 - a * r0) * x * (1 - z * B)
        step = 5 * F / (d + math.copysign(math.sqrt(abs(16 * d * d - 20 * F * e)), d)); x -= step
        if abs(step) < 1e-9 * (1 + abs(x)): break
    C, B = series(a * x * x); f, g = 1 - x * x * C / r0, s - x ** 3 * B / q
    p = [f * S[i] + g * S[i + 3] for i in range(3)]; r = math.hypot(*p)
    u, v = q / (r * r0) * x * (a * x * x * B - 1), 1 - x * x * C / r
    return p + [u * S[i] + v * S[i + 3] for i in range(3)]

def paths(file):                                    # {id: (its words, [(body, times, states) ...])}
    d = load(file); raw = base64.b64decode(d['times']); n = len(raw) // 8
    T = struct.unpack(f'<{n}d', raw); V = struct.unpack(f'<{6 * n}f', base64.b64decode(d['states'])); at, out = 0, {}
    for c in d['craft']:
        spells = []
        for body, k in c['spells']: spells.append((body, T[at:at + k], [V[6 * i:6 * i + 6] for i in range(at, at + k)])); at += k
        out[c['id']] = (c, spells)
    return out

def craft_at(spells, t):                            # (body, [x, y, z, speeds]) from the middle of that body
    body, T, S = next((s for s in spells if t < s[1][-1]), spells[-1])
    mu = SUN if body == 'sun' else ROT['bodies'][body]['gm']
    if t >= T[-1]: return body, fall(S[-1], mu, (t - T[-1]) * 86400)         # after the last point: free fall
    i = max(0, bisect.bisect_right(T, t) - 1); whole, s = (T[i + 1] - T[i]) * 86400, (t - T[i]) * 86400
    end, now, k = fall(S[i], mu, whole), fall(S[i], mu, s), s / whole
    gap = [b - a for a, b in zip(end, S[i + 1])]                             # what free fall alone would miss
    p, q, p1, q1 = k * k * (3 - 2 * k), (k - 1) * k * k * whole, 6 * k * (1 - k) / whole, k * (3 * k - 2)
    return body, [now[j] + p * gap[j] + q * gap[j + 3] for j in range(3)] + [now[j + 3] + p1 * gap[j] + q1 * gap[j + 3] for j in range(3)]
```

The place in the solar system is `position(body, t)` plus the first three numbers.

## Satellites round Earth: `data/satellites.json`, `data/swarms.json`

| Field of a row in `satellites.json` | What |
|---|---|
| `id`, `name`, `what`, `kind` | Catalogue number, words, and `station`, `telescope`, `weather`, `earth`, `science`, `communication` or `first` |
| `up`, `down` | Day of launch, and of falling back to Earth or `null` (`u`, noon of that day) |
| `size` | Metres across, or `null` |
| `tle` | The two lines that satellite trackers use, or `null` for satellites that are gone |
| `orbit` | `i`: tilt in degrees, `a` and `b`: lowest and highest point in km above the equator's radius of 6,378.137 km |

Places from `tle` are good for about two weeks on either side of the day they were measured, in December 2026. Further away, height and tilt still hold, but not the place along the orbit. Of past satellites (`tle` is `null`) only tilt and heights are on record: the page makes up where on the orbit they were, and says so.

`swarms.json` holds `made` (the day all orbits were brought to, `u` = 9852.5) and `groups`: Starlink (11,137), OneWeb (683), Navigation (128), Geostationary (550). `rows` is number text, eight numbers for each satellite: day of launch (`u`), tilt × 100, node × 100, eccentricity × 100,000, argument of the lowest point × 100, mean anomaly × 100, laps a day × 100,000, kind. Angles are in degrees. The kind counts only for navigation: 0 GPS, 1 Galileo, 2 GLONASS, 3 BeiDou.

```python
def drift(i, node, w, e, M, laps, days):            # an orbit that only drifts the way Earth's bulge makes it. Angles in radians
    RE, MU, J2, TAU = 6378.137, 398600.4418, 1.08262668e-3, 2 * math.pi; n = laps * TAU
    a = (MU / (n / 86400) ** 2) ** (1 / 3); k = 1.5 * J2 * (RE / (a * (1 - e * e))) ** 2 * n
    m = math.fmod(M + n * days, TAU); node -= k * math.cos(i) * days; w += k * (2 - 2.5 * math.sin(i) ** 2) * days; E = m
    for _ in range(6): E -= (E - e * math.sin(E) - m) / (1 - e * math.cos(E))
    x, y = a * (math.cos(E) - e), a * math.sqrt(1 - e * e) * math.sin(E)
    p, q = x * math.cos(w) - y * math.sin(w), x * math.sin(w) + y * math.cos(w)
    return [p * math.cos(node) - q * math.cos(i) * math.sin(node), p * math.sin(node) + q * math.cos(i) * math.cos(node), q * math.sin(i)]

def satellite(row, u):                              # km from Earth's middle. x points to the equinox of the day, z to Earth's pole
    from sgp4.api import Satrec
    s = Satrec.twoline2rv(*row['tle']); days = u - (s.jdsatepoch - 2451545 + s.jdsatepochF)
    if abs(days) < 45:
        fault, place, speed = s.sgp4_tsince(days * 1440)
        if not fault: return list(place)
    return drift(s.inclo, s.nodeo, s.argpo, s.ecco, s.mo, s.no_kozai * 1440 / (2 * math.pi), days)      # height and tilt hold, the place along the orbit is an estimate

def with_earth(p, u):                               # the same place along Earth's own axes, as `ground` counts them
    T = u / 36525; s = 67310.54841 + (876600 * 3600 + 8640184.812866) * T + .093104 * T * T - 6.2e-6 * T ** 3
    g = s % 86400 / 240 * RAD; return [p[0] * math.cos(g) + p[1] * math.sin(g), p[1] * math.cos(g) - p[0] * math.sin(g), p[2]]

def swarms():                                       # yields (group, eight numbers)
    for g in load('data/swarms.json')['groups']:
        v = numbers(g['rows'])
        for k in range(0, len(v), 8): yield g['name'], v[k:k + 8]
```

## Stars and the Milky Way: `data/stars.json`, `maps/sky.webp`

Every star brighter than magnitude 7.5, the brightest first.

| Field | What |
|---|---|
| `count` | 25,791 |
| `position` | Base64: three 16-bit numbers with a sign for each star. Divided by 32,767: the direction in our frame |
| `motion` | The same kind. Times 1.1e-9: how much the direction changes in a year. Multiply by the years since 2000 and add |
| `magnitude` | One byte: value / 25 − 1.5 |
| `colour` | One byte: value / 100 − 0.4 is the colour index B−V. A star without one has 0.6 |
| `names` | `[number of the star, name, distance in light years]` for 265 bright stars |

```python
STARS = load('data/stars.json'); STARS = {k: base64.b64decode(v) if isinstance(v, str) else v for k, v in STARS.items()}

def star(i, t=0):                                   # direction, magnitude, B-V
    p, m = struct.unpack_from('<3h', STARS['position'], 6 * i), struct.unpack_from('<3h', STARS['motion'], 6 * i)
    v = [a / 32767 + b * 1.1e-9 * t / 365.25 for a, b in zip(p, m)]; l = math.hypot(*v)
    return [x / l for x in v], STARS['magnitude'][i] / 25 - 1.5, STARS['colour'][i] / 100 - .4
```

`maps/sky.webp` is the Milky Way without its bright stars, 4,096 × 2,048 dots, on the grid of right ascension and declination, **not** in our frame. Right ascension 0 is in the middle and grows to the left, north is up: across `(0.5 − ra / 360)` of the width (add 1 if below 0), down `(90 − dec) / 180` of the height. Only the differences in brightness mean something.

## Rings, Phobos and the Great Red Spot

**`data/rings.json`.** Saturn has `inner` and `outer` (74,510 and 140,390 km from its middle) and `count` = 4,096 cells of equal width in between. Each list is base64, a byte a cell, 255 = 1:

| Field | What |
|---|---|
| `colour` | Red, green, blue for each cell: the hue only, the strongest of the three is 255. Plain numbers, not sRGB |
| `back` | Brightness of the sunlit side, with the Sun behind you |
| `forward` | Brightness of the sunlit side, looking towards the Sun |
| `unlit` | Brightness of the side the Sun does not reach |
| `clear` | How much light passes straight through. 255: nothing there |

The three brightnesses only compare one part of the rings with another. How they become light, with the heights of the Sun and of the eye above the rings, is in `ring` in `js/shaders.js`. Uranus and Neptune have `rings`, a list of `[name, distance in km, width in km, optical depth]`, and `albedo` 0.015. A ring lets through e to the power of −depth of the light.

**`data/shapes.json`**, `phobos`: `radius` in **metres** from its middle, `width` 144 times `height` 72 cells of 2.5°. The first row is the most northern (middle at 88.75°), the first cell of a row the most western (middle at −178.75°).

**`data/redspot.json`.** `track` lists ten measured places of the spot: day and east longitude (System III), running on instead of jumping at 180°. Between them take a straight line; outside, the page goes on at the usual drift of about a third of a degree a day. `latitude` is −22.5. `maps` names, for each of the ten, the folder in `maps/` with Jupiter as Hubble saw it then. In all of them the spot lies at 38.2° east, so real longitude = map longitude − 38.2 + the spot's longitude that day.

## Weather on Earth

**`data/storms.json`.** `until` is the last day. Each entry of `rows`, from the oldest to the newest:

| Column | What |
|---|---|
| 0, 1 | Name (may be empty), season |
| 2 | Ocean: `NA`, `EP`, `WP`, `NI`, `SI`, `SP`, `SA` (North Atlantic, East and West Pacific, North and South Indian, South Pacific, South Atlantic) |
| 3, 4 | First day (`u`), number of points. They are 6 hours apart |
| 5, 6 | Strongest wind in knots (1-minute mean), lowest pressure in hectopascals. 0: not known |
| 7 | Number text, three for each point: change in latitude × 10, in longitude × 10, in wind / 5. Each counts from the point before, the first from 0 |

Longitudes run on past 180° instead of jumping. A wind of 0 was not recorded. `famous` lists 49 storms as `[row, title, sentence]`.

```python
def storm(row):                                     # [(u, latitude, longitude, wind in knots) ...]
    v, la, lo, w, out = numbers(row[7]), 0, 0, 0, []
    for k in range(row[4]): la += v[3 * k]; lo += v[3 * k + 1]; w += v[3 * k + 2]; out.append((row[3] + k / 4, la / 10, lo / 10, w * 5))
    return out
```

**`data/clouds.json` and the films in `maps/clouds/`.** Real clouds from weather satellites, four pictures a day, at 0, 6, 12 and 18 hours.

- `films`: one a month, from 23 December 2025 to 23 December 2026, 0:00. `u0` is the day of the first picture, `n` the number of pictures.
- `runs`: 36 famous stretches of one to eight days since 1988, several in one file. `at` is the number of the first picture in that file.
- `size`: 1536, 768 and 960 dots: width, height of the cloud picture, height of the whole frame.
- The films are VP9 in WebM, grey, 4 frames a second. Every fourth frame is complete by itself, so each day can be opened alone.

One frame, from the top:

| Rows | Columns | What |
|---|---|---|
| 0 to 767 | all | Share of the sky covered, 0 to 1. The whole Earth, from 180° west and the north pole |
| 768 to 959 | 0 to 383 | How far clouds move **east** until the next picture |
| | 384 to 767 | The same, **north** |
| | 768 to 1151 | Height of the cloud tops |
| | 1152 to 1343, 1344 to 1535 | A black and a white patch |

The four small pictures show the whole Earth as well, at a quarter of the size. **The greys are not 0 to 255:** black comes out as about 16 and white as 235, and some players stretch them. So measure the two patches first.

```python
def cloud_frame(grey):                              # grey: the frame as a numpy array, 960 x 1536
    grey = grey.astype(float); black, white = grey[784:944, 1168:1328].mean(), grey[784:944, 1360:1520].mean()
    f = (grey - black) / (white - black)
    return {'cover': f[:768].clip(0, 1), 'east km': (f[768:, :384] * 255 - 128) * 8, 'north km': (f[768:, 384:768] * 255 - 128) * 8,
            'tops km': f[768:, 768:1152].clip(0, 1) * 17}
```

`ffmpeg -i maps/clouds/2026-01.webm -pix_fmt gray frames/%04d.png` turns a film into such frames.

**`maps/clouds/storms.webp`.** Six real hurricanes, three beside each other in two rows, 768 dots each and 2,300 km wide, north up, share of the sky covered from 0 to 255. The page places them where the record has a storm and there is no film: at winds of 30, 62, 82, 102, 122 and 145 knots, and mixed in between. South of the equator they are mirrored.

**`maps/tsunami.webp`.** How many hours 24 great tsunamis took to reach each part of the sea. Five by five small maps of 512 × 256 dots, greys only and without loss. Map number k is column k mod 5, row k div 5. It belongs to entry k of `waves` in `data/events/earth.json` (`[u, latitude, longitude]` of the start).

- Hours = grey / 8. 254 means 31.75 hours or more. Land holds the value of the nearest sea.
- The world is 504 dots wide with 4 spare on each side: column = 4 + (longitude + 180) / 360 × 504.
- The 25th map is the share of water, 0 to 255.

## The Sun and the northern lights

**`data/spots.json`.** Every group of sunspots seen since 1874, one entry of `rows` for each time it crossed the side facing us: `[first day (u), latitude × 10, Carrington longitude × 10, number text]`. The text has three numbers for each day: area in millionths of the Sun's visible half, change in latitude × 10, change in longitude × 10, both since the day before (0 on the first day). An area of 0: no spots that day. `cycles` lists the 25 cycles of the Sun: `[number, day of the minimum, day of the maximum, highest sunspot number]`. The numbers are on the scale used before July 2015, which reads about a third lower than today's.

**`data/sunstorms.json`:**

| List | Columns |
|---|---|
| `flares` | Peak (`u`), class such as `X2.9`, latitude, longitude, number of the active region (0: not known), minutes from start to peak, minutes from peak to end |
| `cmes` | First seen (`u`), speed in km/s, latitude, longitude, 1 if it left from the side facing Earth, class of its flare, arrival at Earth (`u`) |
| `storms` | Time (`u`): the middle of the first three hours at the highest Kp, before 1932 the recorded day. Then highest Kp, hours from the Sun to Earth, title, sentence, departure from the Sun (`u`). `null`: not known |

Longitudes of flares and clouds are **as seen from Earth**: 0 is the middle of the Sun's face, west (right) is positive. Add the Carrington longitude that faces Earth at that moment (`to_ground(turn('sun', t), Earth − Sun)`) to get a place on the Sun's own grid.

**`data/kp.json`.** Kp, the measure of unrest in Earth's magnetic field, for every three hours since 1 January 1932. `from` is the start of the first three hours (`u`). One letter each: (letter code − 48) / 3. `~` would mean not recorded, but there are no gaps.

```python
def spot(row):                                      # [(u, latitude, Carrington longitude, area) ...]
    v, la, lo, out = numbers(row[3]), row[1], row[2], []
    for k in range(len(v) // 3): la += v[3 * k + 1]; lo += v[3 * k + 2]; out.append((row[0] + k, la / 10, lo / 10, v[3 * k]))
    return out

def kp(d, u):                                       # d: the file. The value of the three hours around u
    n = ord(d['kp'][math.floor((u - d['from']) * 8)]) - 48
    return n / 3 if 0 <= n <= 27 else None
```

## Dust on Mars: `data/marsdust.json`

How much dust is in the air, as optical depth (absorption at 9.3 µm, brought to the same pressure of 610 pascals everywhere). 0.1 is an ordinary day. In the great storm of 2018 the mean of the whole planet was 1. The world is cut into 18 rows of 10° (the first is 90° to 80° north) and 24 columns of 15° (the first begins at 180° west): 432 letters for each moment, row after row. A letter is (code − 35) / 40; it ends at 2.0.

| Field | What |
|---|---|
| `runs` | Two records, one map every `step` = 5 days from `from` (`u`): March 1999 to September 2004, measured by Mars Global Surveyor, and January 2006 to February 2021, from a weather model fed with measurements |
| `typical` | A usual Mars year without the great storms, in `steps` = 60 parts, each valid for its middle |
| `year`, `ref` | Days in a Mars year, and a day on which one began (18 June 2015, `u`) |

```python
def dust(d, u):                                     # 432 values, the nearest map in time
    for r in d['runs']:
        k = round((u - r['from']) / r['step'])
        if 0 <= k < len(r['rows']) // 432: text = r['rows']; break
    else: text, k = d['typical'], int((u - d['ref']) / d['year'] % 1 * d['steps'])
    return [(ord(c) - 35) / 40 for c in text[432 * k:432 * k + 432]]
```

## Names and time zones

**`data/names.json`.** For 26 worlds a list of `[name, latitude, longitude, size in km, kind, story]`, the largest first. `size` decides from how far away a name is shown. Earth has two more columns: from how close it is shown (1 from afar to 4 from a low orbit), and 1 for a famous sight. The kinds are plain English (`crater`, `mountain`, `city`). The giant planets have no solid ground and so no list: the names of their cloud bands, storms and rings are in `FEATURES` in `js/worlds.js`.

**`data/zones.json`.** `"Europe/Berlin": [latitude, longitude]` for 418 time zones. 100 older names point to the name that is used now.

## Events: `data/events/`

All lists are in order of time. The second column says what a row is.

**`sky.json`** is a bare list of 6,200 rows and counts in `t`. They were found with the page's own astronomy (`build/events.mjs`).

| Second column | Then |
|---|---|
| `solar` | `T`, `A`, `H` or `P` (total, ring-shaped, both, partial), magnitude, latitude and longitude of the deepest point, seconds of darkness or ring there |
| `lunar` | `T`, `P` or `N` (total, partial, only the half-shadow), magnitude, minutes of the total or partial phase |
| `transit` | `mercury` or `venus`, hours in front of the Sun, smallest distance from its middle in arcminutes |
| `pair` | Two planets, how far apart in arcminutes, distance from the Sun in degrees |
| `gathering` | Mercury to Saturn all within so many degrees, distance from the Sun |
| `rings` | Earth crosses the plane of Saturn's rings: 1 to the north, −1 to the south |

**`earth.json`** holds `rows` (2,030), `waves` (see the tsunami maps) and `showers`. After `[u, kind, loose, latitude, longitude …` come:

| Kind | Then |
|---|---|
| `quake` | Magnitude, depth in km, deaths, place, 1 if it set off a tsunami |
| `eruption` | Size on the scale of eruptions (VEI, 0 to 8), volcano, country, end (`u`), deaths |
| `tsunami` | Highest wave in metres, deaths, place, `earthquake`, `volcano` or `landslide` |
| `fireball` | Energy in kilotons of TNT, height in km, speed in km/s, name |
| `notable` | Title, sentence, end (`u`), `flood`, `fire`, `heat` and so on |
| `meteors` | Title, sentence (a meteor storm; no place) |

`showers` lists ten yearly showers of shooting stars: name, the Sun's ecliptic longitude at the peak, meteors an hour, right ascension and declination they seem to come from, where the dust is from, speed in km/s, the Sun's longitude at the first and last night. The page does not use this list yet.

**`flights.json`** and **`visitors.json`** (193 and 31 rows) have the same 14 columns: day (`u`), kind (`launch`, `flyby`, `arrival`, `landing`, `crew`, `end`, `milestone` or `visit`), loose, `id` of the craft or `null`, mission, title, sentence, world, latitude, longitude, launch site, tilt of the orbit, minutes from launch to orbit (below zero: a hop straight up and down, its length), weight 1 to 3.

**`worlds.json`** (145 rows) has 12: day (`u`), world, what (`dust storm`, `eruption`, `quake`, `comet impact` …), loose, latitude, longitude, size in km (for a `quake` its magnitude), end (`u`), title, sentence, size class of the scar that a comet left on Jupiter (0 to 5), minutes until its light reached Earth. The time is when it happened there.

Seasons and phases of the Moon are in no file. The page works them out (`js/events.js`).

## Maps: `maps/` and `finest/`

Every map covers the whole world: 360° from left to right, 180° from top to bottom, starting at 180° west and the north pole. It comes in levels, each twice as sharp as the one before. From level 1 on, a map is cut into squares of 1,024 dots.

| Level | Dots round the world | Squares, across × down | One square covers | One dot on Earth's equator |
|---|---|---|---|---|
| 0 | 2,048 | not cut | everything | 20 km |
| 1 | 4,096 | 4 × 2 | 90° | 9.8 km |
| 2 | 8,192 | 8 × 4 | 45° | 4.9 km |
| 3 | 16,384 | 16 × 8 | 22.5° | 2.4 km |
| 4 | 32,768 | 32 × 16 | 11.25° | 1.2 km |
| 5 | 65,536 | 64 × 32 | 5.625° | 611 m |

**The border.** Each square has 8 dots more on every side, copied from its neighbours, so that no seam shows when it is drawn slightly blurred. A square is therefore 1,040 dots wide and high. At the poles the outermost row is repeated.

**Several squares share a file.** `c` files hold colours, `n` files slopes. C and R in a name count files, c and r count squares from the left and from the top:

| File | Size in dots | Squares in it | Square c, r begins at |
|---|---|---|---|
| `c0.webp` | 2,048 × 1,024 | the whole map, no border | |
| `c1.webp` | 4,112 × 2,064 | all 8, one border round all of them | c × 1,024, r × 1,024 |
| `c2-C-R.webp` | 4,112 × 2,064 | 4 × 2, one border round all | (c mod 4) × 1,024, (r mod 2) × 1,024 |
| `c3-C-R.webp` and up | 2,080 × 2,080 | 2 × 2, each with its own border | (c mod 2) × 1,040, (r mod 2) × 1,040 |
| `n0.webp` | 2,048 × 2,048 | the whole map, no border | |
| `n1-C-R.webp` and up | 4,160 × 2,080 | 4 in a row, each with its own border | (c mod 4) × 1,040, 0 |

In `n` files the parts lie **below each other**: first the slope towards the east, then towards the north, and for Earth alone a third part, where white is water (its files are half as high again). The folders of Jupiter's earlier years hold only `c1.webp`.

**`maps/index.json`** has a line for every folder:

| Field | What |
|---|---|
| `c`, `n` | Deepest level of colours and of slopes in `maps/` |
| `gain` | The factor from the picture to real brightness, see below |
| `slope` | The steepest slope that fits into the `n` files (as rise over distance) |
| `h` | Heights in `h.webp`: lowest point in km, km for one step, and a little above the highest point in km |
| `wet` | 1: the `n` files have the third part, water |
| `small` | Place on `maps/small.webp`, which shows all worlds at 512 × 256 dots, four beside each other: column `small` mod 4, row `small` div 4 |
| `one` | 1: only `c1.webp` exists |

`finest/index.json` gives the deepest levels of the worlds that go on in `finest/`. That folder holds only the levels `maps/` does not have, under the same names.

```python
INDEX, FINEST = load('maps/index.json'), load('finest/index.json')

def square(world, kind, L, c=0, r=0):               # file, and the box in it: left, top, width, height
    high = (3 if INDEX[world].get('wet') else 2) if kind == 'n' else 1
    folder = f"{'maps' if L <= INDEX[world][kind] else 'finest'}/{world}"
    if L == 0: return f'{folder}/{kind}0.webp', (0, 0, 2048, 1024 * high)
    if kind == 'n': return f'{folder}/n{L}-{c // 4}-{r}.webp', (c % 4 * 1040, 0, 1040, 1040 * high)
    if L == 1: return f'{folder}/c1.webp', (c * 1024, r * 1024, 1040, 1040)
    if L == 2: return f'{folder}/c2-{c // 4}-{r // 2}.webp', (c % 4 * 1024, r % 2 * 1024, 1040, 1040)
    return f'{folder}/c{L}-{c // 2}-{r // 2}.webp', (c % 2 * 1040, r % 2 * 1040, 1040, 1040)

def dot(lat, lon, L):                               # which square, and where in it, border included. The middle of the first dot is at 0.5
    wide = 2048 << L; x, y = (lon + 180) / 360 * wide, (90 - lat) / 360 * wide
    c, r = min(int(x) // 1024, (2 << L) - 1), min(int(y) // 1024, (1 << L) - 1)
    return c, r, x - c * 1024 + 8, y - r * 1024 + 8
```

(At level 0 there are no squares and no border: use x and y as they are.)

**Colours.** The pictures are sRGB. For real light: undo the sRGB curve (`linear` below), then multiply by `gain`. The result is how much light the ground reflects. The mean over a world is its geometric albedo, worked out from the same measured spectra as the colours (`build/colours.py`); light and dark within it come from the photos. For Io and Enceladus the spectra give less (0.50 and 0.90) than the albedo in `js/worlds.js` (0.63 and 1.38), which only sets how bright they look as a point of light.

**Slopes.** Greys, not colours: lean = (grey − 128) / 127 × `slope`, once towards the east and once towards the north. It is the lean of the **straight-up direction**, so it is positive where the ground falls towards the east or north. The direction straight up from the ground is `up + east × lean_e + north × lean_n`, brought to length 1.

**Heights.** `h.webp` exists for Mercury, Venus, Earth, Moon, Mars, Pluto and Charon: 1,024 × 512 dots, kept without loss, no border. Height in km = `h[0]` + `h[1]` × (256 × red + green). Earth's sea floor is 0. The page gets finer heights by laying the slopes over them (`js/land.js`).

```python
def linear(v): v /= 255; return v / 12.92 if v < .04045 else ((v + .055) / 1.055) ** 2.4
def lean(v, slope): return (v - 128) / 127 * slope

def heights(file, h):                               # a numpy array of km, for maps/<world>/h.webp and places/h-<id>.webp
    import numpy as np; from PIL import Image
    a = np.asarray(Image.open(file).convert('RGB')).astype(float); return h[0] + h[1] * (256 * a[..., 0] + a[..., 1])
```

**How far each world goes** (`finest/` included; metres for one dot on the equator):

| World | Colours | Slopes | | World | Colours | Slopes |
|---|---|---|---|---|---|---|
| Mercury | 2: 1,872 | 3: 936 | | Mimas | 1: 319 | |
| Venus, radar | 2: 4,642 | 1: 9,283 | | Enceladus | 2: 197 | |
| Earth | 5: 611 | 5: 611 | | Tethys, Dione, Rhea | 2: 413, 432, 587 | |
| Moon | 4: 333 | 4: 333 | | Titan, infrared | 1: 3,950 | |
| Mars | 3: 1,302 | 5: 326 | | Iapetus | 2: 572 | |
| Phobos | 1: 20 | | | Miranda to Oberon | 0: 738 to 2,420 | |
| Deimos | 0: 24 | | | Triton | 3: 519 | |
| Io, Europa | 3: 702, 599 | | | Pluto | 3: 456 | 3: 456 |
| Ganymede, Callisto | 3: 1,009, 924 | | | Charon | 1: 930 | 2: 465 |
| Jupiter, Saturn | 1: 109,667, 92,450 | | | Uranus, Neptune | 0 | |

**Folders that are not a world's name:** `venus_clouds` and `titan_haze` are what an eye sees from space; `venus` and `titan` are the ground below, by radar and infrared. `jupiter2015` to `jupiter2024b` are Jupiter in other years. `earth_night` (lamps) and `earth_clouds` (a still picture for browsers that cannot play the films) are plain greys, not sRGB.

**More in `maps/earth/`:**

| File | What |
|---|---|
| `m01.webp` to `m12.webp` | The ground in each month, 2,048 × 1,024. July has none: it is `c0.webp`. A month stands for its middle. The page takes month ÷ July and multiplies the sharp July map by it |
| `far.webp` | Factors that bring the photos fetched from outside to the colours of our map: factor = 4 × (value / 255)², for red, green and blue light, 4,096 × 2,048 |
| `shore.webp` | White where there is land or a coast within some 40 km, 1,024 × 512 |

**Which parts were never photographed** and are filled in with a plain tone: the north of Uranus' five moons, the north of Triton, the far south of Pluto and Charon, part of Deimos. `FEATURES` in `js/worlds.js` has the places.

## Famous places: `places/`

Twelve places with deeper levels of the same squares, only where the place is. Here every square is a file of its own: `places/earth/c8-300-85.webp` (1,040 × 1,040) and `n8-300-85.webp` (1,040 × 2,080, on Earth 3,120), counted as above at that level.

| Field in `places/index.json` | What |
|---|---|
| `world`, `name` | |
| `rect` | West, south, east, north, in degrees |
| `from` | First level of colours and of slopes that only the place has |
| `c`, `n` | Deepest level of colours and slopes |
| `slope` | The steepest slope, for the `n` files of this place |
| `h` | As in the maps, for `places/h-<name>.webp`. That picture covers `rect` exactly and has no border |
| `edge` | 0.1: over a tenth of its width and height the place blends into the map around it. The squares have this in them already, the heights do not |
| `own` | 1: better than the photos that the page can fetch there |

The deepest level is 11: 10 m a dot at Giza, 2.6 m where Apollo 11 landed.

## Sharp squares fetched from outside

They are in no folder. The page asks these services while you zoom in, for squares of level L, column c, row r as above. `js/far-worker.js` prepares them.

| World | Address of one piece | Pieces for one square | Levels |
|---|---|---|---|
| Earth, photo | `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless/default/WGS84/{L+2}/{row}/{column}.jpg` | 4 × 4 of 256 dots, from column 4c, row 4r | 6 to 11 |
| Mars | `https://astro.arcgis.com/arcgis/rest/services/OnMars/CTX/MapServer/tile/{L+1}/{row}/{column}` | 2 × 2 of 512 | 4 to 11 |
| Moon | `https://trek.nasa.gov/tiles/Moon/EQ/LRO_WAC_Mosaic_Global_303ppd_v02/1.0.0/default/default028mm/{L+2}/{row}/{column}.jpg` | 4 × 4 of 256 | 5 to 6 |
| Mercury | `https://trek.nasa.gov/tiles/Mercury/EQ/Mercury_MESSENGER_MDIS_Basemap_BDR_Mosaic_Global_166m/1.0.0/default/default028mm/{L+2}/{row}/{column}.jpg` | 4 × 4 of 256 | 3 to 5 |
| Venus, radar | `https://planetarymaps.usgs.gov/cgi-bin/mapserv?map=/maps/venus/venus_simp_cyl.map&service=WMS&version=1.1.1&request=GetMap&layers=MAGELLAN&styles=&srs=EPSG:4326&format=image/jpeg&width=1024&height=1024&bbox={west},{south},{east},{north}` | 1 | 3 to 8 |
| Earth, heights | `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png` | Web Mercator squares of 256 dots, z = L + 2 | 6 to 10 |

- Heights in metres: red × 256 + green + blue / 256 − 32,768. Unpack the PNG yourself or with a library that does not touch colours: one wrong bit is a cliff.
- The photos of Mars and Mercury are grey, those of the Moon have the light from one side. The page takes only their fine detail and keeps the colours of its own maps.

## Sound and the list of files

- `audio/credits.json`: for each piece `file`, `title`, `artist`, `license`, `licenseUrl`, `source` and `changes`.
- `offline.json`: `files` lists every file of the page as `[bytes, fingerprint, 1 if it is kept from the first visit on]`. The fingerprint is the first ten digits of its SHA-256. Good for checking that a copy is complete.

## What is in the code, not in a file

| What | Where |
|---|---|
| Words and facts on the cards, albedo, cloud bands, rings with names, parts never photographed | `js/worlds.js` |
| Air of Earth, Venus, Mars, Titan and Pluto: how it scatters light, and how high it reaches | `js/air.js` |
| Models of the spacecraft, at true size in metres | `js/models.js` |
| Shapes of comets and asteroids | `js/visitors.js` |
| Other stars, far-off planets and black holes, for swapping | `js/swaps.js` |
| Edge of the Sun's bubble, Oort cloud | `js/edges.js` |
| Earth's magnetic pole from 1900 to 2025 | `js/aurora.js` |
| Io's volcanoes, the jets of Enceladus | `js/elsewhere.js` |
| ISS, Hubble and Tiangong as places to visit | `js/missions.js` |

## In Unreal Engine

- **Axes.** Unreal is left-handed, with z up, and counts in centimetres. Turn the sign of y, everywhere and in one place only: X = x, Y = −y, Z = z, times 100,000. Do the same to points on a world (`ground`). A turning then stays a turning: with the nine numbers of `turn` written as a table of three rows, change the sign of every number that has y on one side only (the 2nd, 4th, 6th and 8th).
- **Size of space.** Keep `t` and all places in double precision in your own code. Hand Unreal only what is near the camera, counted from the camera (`docs/PLAN.md`, "If it is rebuilt in Unreal Engine 5").
- **Text files.** Unreal reads JSON, and `FBase64::Decode` gives the raw bytes. Unpack once when the program starts, or turn everything into Unreal's own tables beforehand.
- **Pictures.** WebP is not on Unreal's list of picture formats ([Textures in Unreal Engine](https://dev.epicgames.com/documentation/unreal-engine/textures-in-unreal-engine)). Turn them into PNG first, without any change of colours. Leave sRGB on for `c` files of worlds, and off for slopes, heights, water, lamps, clouds and tsunamis.
- **Heights** become one 16-bit grey picture: 256 × red + green.
- **Maps as a whole.** The files here are squeezed for the internet, and slopes suffer most. For the final version, go back to the originals: the scripts in `build/` name them and turn every one the right way round. The files here are good for a first version and for comparing.
- **Films.** Unreal's Electra player lists VP9 in WebM, "using platform OS or additional plugin" ([Electra Media Player](https://dev.epicgames.com/documentation/en-us/unreal-engine/electra-media-player-in-unreal-engine)). But these films are measurements: turn them into pictures once, with the patches taken into account.

## Traps

1. `t` and `u` are about a minute apart. In that time the Moon moves 70 km round the Earth, and the Earth 2,000 km round the Sun.
2. Jupiter to Pluto are stored as centres of mass, and Earth together with the Moon.
3. The first coefficient of each polynomial counts in full. Many books halve it.
4. Longitudes of storms, sunspots and the Great Red Spot run on past 180° or 360°.
5. Flares count longitude from the middle of the Sun's face, sunspots on the Sun's own grid.
6. A slope is positive where the ground falls away, not where it rises.
7. Levels 1 and 2 have one border round the whole file, from level 3 on each square has its own.
8. `size` is metres for comets and satellites, kilometres for names and for events on other worlds.
9. Places of satellites and swarms mean little away from December 2026.
10. Colours are sRGB, but slopes, heights, water, lamps, clouds, ring colours and tsunami hours are plain numbers.

## Which file comes from where

Every file of the page, traced back from the scripts that made it (checked on 29 December 2026). The scripts are named in the first table of this guide. What each source allows comes next, the wording of the credits after that.

**`data/`**

| File | Sources |
|---|---|
| `clock.json` | Morrison, Stephenson, Hohenkerk and Zawilski (2020) and the International Earth Rotation Service (IERS), both by way of the Python library Skyfield |
| `planets-*.json` | NASA JPL: DE440 |
| `moons.json` | NASA JPL: MAR099, JUP365, SAT441, URA184, NEP097, PLU060 |
| `rotation.json` | NASA NAIF: `pck00011.tpc` (the IAU's report of 2015), `gm_de440.tpc` |
| `flights.json` | NASA JPL Horizons. Apollo: Richard Orloff, "Apollo by the Numbers" (NASA SP-4029). Words and numbers on the cards: pages of NASA, ESA and JAXA, NASA's spacecraft catalogue (NSSDCA), Wikipedia |
| `visitors.json`, `events/visitors.json` | NASA JPL: Horizons, Small-Body Database, list of close approaches |
| `satellites.json` | Orbits and dates: US Space Force by way of CelesTrak. Sizes, and the orbits of satellites that are gone: Wikipedia |
| `swarms.json` | US Space Force by way of CelesTrak |
| `stars.json` | HYG list 4.1 by David Nash |
| `rings.json` | Saturn: Björn Jónsson, from Voyager and Cassini. Uranus and Neptune: NASA's ring fact sheets (NSSDCA) |
| `shapes.json` | Phobos: Mars Express HRSC (ESA/DLR/FU Berlin), by way of the US Geological Survey |
| `redspot.json` | Measured on Hubble's OPAL maps |
| `clouds.json`, `maps/clouds/` | NOAA: GMGSI (23 December 2025 to 2026), GridSat-B1 (since 1988), GOES-16 (the single hurricanes in `storms.webp`) |
| `storms.json` | NOAA: IBTrACS v04r01. Stories of 49 storms: `build/earth/famous_storms.json`, facts from NOAA and Wikipedia |
| `events/sky.json` | Worked out here from DE440. Checked against NASA's eclipse catalogues by Fred Espenak and Jean Meeus |
| `events/earth.json` | Quakes: US Geological Survey and NOAA. Tsunamis and deaths: NOAA. Eruptions: Smithsonian. Meteors: NASA JPL. Weather records: World Meteorological Organization. Ozone: NASA Ozone Watch. Showers: International Meteor Organization. Other landmarks: Wikipedia. By hand: `build/earth/curated_events.json` |
| `events/flights.json` | 193 moments, each with its own links in `build/flights/moments.json`: NASA (140), Wikipedia (173), Jonathan McDowell (51), JPL Horizons (24), NSSDCA (23), ESA, JAXA and a few others |
| `events/worlds.json` | 81 numbered sources, listed at the top of `build/worlds/events.py` and `moon.py`: about 25 papers, NASA, ESA, ESO, the British Astronomical Association, the observers' networks ALPO and PVOL, Wikipedia. Moonquakes: Yosio Nakamura and others (NASA PDS). Flashes on the Moon: Suggs, Madiedo and others |
| `names.json` | International Astronomical Union, kept by the US Geological Survey. Earth: Natural Earth. Sights of Earth: written by hand in `build/sights.py` |
| `zones.json` | IANA time zone database |
| `spots.json` | Royal Greenwich Observatory, US Air Force and NOAA, gathered by David Hathaway. Cycles: Hathaway (2015), and NOAA for number 25 |
| `sunstorms.json` | Flares: NOAA's GOES lists. Their places on the Sun: NOAA until 2017, and since 2002 the Heliophysics Events Knowledgebase of the Lockheed Martin Solar and Astrophysics Laboratory, where NOAA has none. Clouds of gas: CDAW catalogue. Arrivals: Richardson and Cane. Kp: GFZ. The file names the rest |
| `kp.json` | GFZ Potsdam |
| `marsdust.json` | Luca Montabone and others (Mars Global Surveyor, NASA PDS), OpenMARS (Holmes, Lewis and Patel). The Martian calendar: NASA GISS, Mars24 |

**`maps/` and `finest/`** (colours `c`, slopes `n`, heights `h`)

| World | Colours | Slopes and heights |
|---|---|---|
| Mercury | MESSENGER, basemap of 166 m | MESSENGER, 665 m |
| Venus | Clouds: Solar System Scope. Ground: Magellan, colour mosaic | Magellan, 4.6 km |
| Earth | Blue Marble 2004 by Reto Stöckli (NASA). Lights: Black Marble 2016 (NASA). Still clouds: Solar System Scope. `far.webp` and `shore.webp`: made from EOxCloudless 2016 | ETOPO 2022 (NOAA). `tsunami.webp` is worked out from it |
| Moon | Lunar Reconnaissance Orbiter, NASA's CGI Moon Kit | SLDEM2015, and LOLA near the poles |
| Mars | Viking, colour mosaic of 925 m | MOLA. Level 5: blend of HRSC and MOLA, 200 m |
| Phobos | Viking, mosaic by Philip Stooke | None |
| Deimos, moons of Uranus | NASA 3D Resources | None |
| Jupiter (2015 to 2025), Uranus, Neptune | Hubble, OPAL | None |
| Saturn | Solar System Scope | None |
| Io, Europa, Ganymede, Callisto | Voyager and Galileo, mosaics of the US Geological Survey | None |
| Mimas, Enceladus, Tethys, Dione, Rhea, Iapetus | Cassini, maps by Paul Schenk (NASA photojournal, PIA18434 to PIA18439) | None |
| Titan | Cassini, 4 km (PIA19658). `titan_haze`: drawn here, its colour after Karkoschka (1998) | None |
| Triton | Voyager 2, map by Paul Schenk | None |
| Pluto, Charon | New Horizons, 300 m | New Horizons, 300 m |
| `sky.webp` | Deep Star Maps 2020 (NASA), from ESA's Gaia, Hipparcos and Tycho | |

`small.webp` and `index.json` are made from these maps.

**`places/`**

| Place | Photos | Heights |
|---|---|---|
| Grand Canyon, Everest, Fuji, Giza, Matterhorn, Uluru | Copernicus Sentinel-2, 2023, found through Element 84's Earth Search | Copernicus DEM GLO-30 |
| Tycho, Copernicus | Kaguya, Multiband Imager (ISAS/JAXA) | US Geological Survey, from Kaguya's Terrain Camera. SLDEM2015 |
| Apollo 11 | Lunar Reconnaissance Orbiter, narrow camera (NASA PDS) | The same camera. Around it as above |
| Gale, Olympus Mons, Valles Marineris | Context Camera (Murray Lab). Broad light and dark: TES. Tiny gaps: Viking | HRSC and MOLA. Gale also from the Context Camera (US Geological Survey) |

**Everything else**

| File | Source |
|---|---|
| Sharp squares fetched while zooming in | See "Sharp squares fetched from outside" |
| `audio/` | Three pieces by Kevin MacLeod. The sound effects have no files: `js/sound.js` makes them |
| `pictures/`, `icon-*.png` | Pictures of this page, and an icon drawn by `build/icon/icon.py` |
| Letters | Newsreader and Hanken Grotesk, from Google Fonts |
| `js/`, `offline.js`, `style.css` | Written for this page. Borrowed: three.js, satellite.js and one small function (see "Code and letters") |

**Tables that sit in the code**

| What | Where | Sources |
|---|---|---|
| Facts on the cards of worlds | `js/worlds.js` | NASA's planetary fact sheets and pages, JPL |
| Colours of worlds | `build/colours.py` | Karkoschka (1998), Madden and Kaltenegger (2018), Mallama and others (2017). Colour vision of the eye: Wyman, Sloan and Shirley (2013) |
| Other stars, far-off planets, black holes | `js/swaps.js` | A paper for each, named at the top of the file. Planets: NASA Exoplanet Archive |
| Spacecraft models | `js/models.js` | Fact sheets and drawings by NASA, ESA and JAXA |
| Air | `js/air.js` | Bruneton and Neyret (2008), Hillaire (2020). Haze over the Earth: Dubovik and others (2002, AERONET) |
| View from the ground | `js/horizon.js`, `js/ground.js` | Sæmundsson (1986) for the bending of light |
| Earth's magnetic pole | `js/aurora.js` | IGRF-14 |
| Edge of the Sun's bubble | `js/edges.js` | Voyager 1 and 2 (NASA), McComas and others (2015) |
| Io's volcanoes | `js/elsewhere.js` | Places: the IAU's list. Heights: Wikipedia (Pele, Masubi) and Oregon State University's Volcano World (Prometheus); the rest typical |
| Dates of new Moons | `js/events.js` | Jean Meeus, "Astronomical Algorithms" |
| Flights of the camera | `js/view.js` | Method of van Wijk and Nuij (2003) |

The short texts on cards and events are our own words. They were compared with the articles behind them: see "How this guide was checked".

## What each source allows

Read on the sources' own pages on 29 December 2026. It is a careful reading, not legal advice. Everything may be used on this free page. The tables say what holds **if something made with it is sold**. New sources are taken only if they allow that. The exact sentence of each source stands in the next chapter. The words for the credits stand in the one after it, and in the About panel (`index.html`).

**Not without permission**

| Data | What the source says | Ways out |
|---|---|---|
| Eruptions in `events/earth.json` (679 of 681) | Smithsonian, Global Volcanism Program: free for personal, educational and other non-commercial purposes. Commercial use needs [written permission](https://volcano.si.edu/gvp_termsofuse.cfm) | A letter is drafted (December 2026), and the list stays until the answer. After a no: [NOAA's list](https://www.ngdc.noaa.gov/hazel/), free of conditions: 740 eruptions since 1550 that killed people, did damage, set off a tsunami or reached size 6. It does not know when an eruption ended, and lacks about 435 of ours, among them nine of size 5 |
| Clouds of gas from the Sun: `cmes` in `sunstorms.json` (1,036) | [CDAW](https://cdaw.gsfc.nasa.gov/CME_list/) asks for a credit. But [SOHO](https://soho.nascom.nasa.gov/data/summary/copyright.html), whose pictures it is made from, allows its data without asking only for "public education efforts and non-commercial purposes" | A letter to the makers is drafted. After a no: the 207 clouds that reached the Earth, from Richardson and Cane's list (CC0) |

**Allowed, but worth one question first**

| Data | What the source says | Ways out |
|---|---|---|
| `storms.json` | [IBTrACS](https://www.ncei.noaa.gov/products/international-best-track-archive), NOAA: open to all. For commercial use NOAA points to [Resolution 40](https://www.weather.gov/media/im/wmo_827_enCG-XII-Res40.pdf) of the weather agencies, under which a country may set conditions for its own data | Ask the IBTrACS team (IBTrACS.Team@noaa.gov, from [its handbook](https://www.ncei.noaa.gov/sites/default/files/2025-04/IBTrACS_version4r01_Technical_Details.pdf)); a letter is drafted. Or keep to the American tracks (columns `USA_…`): they are works of the US government, so there should be no conditions. That is half of all storms, 7 of 10 since 1960 |
| `clock.json` before 1973 | Table of Morrison, Stephenson and others (2020), taken from Skyfield, which passes it on under the MIT licence. The page of the UK Hydrographic Office did not open | The table of 2016 by the same authors is [CC BY](https://doi.org/10.1098/rspa.2016.0404) |

**Allowed, and the changed file stays free for everyone**

| Data | Licence | Without it |
|---|---|---|
| `stars.json` | [HYG list](https://www.astronexus.com/projects/hyg), CC BY-SA 4.0 | ESA's Gaia list, free with a credit, lacks the brightest stars |
| Slopes of Mars at level 5 (`finest/mars/n5-…`), the three places on Mars | [HRSC and MOLA](https://astrogeology.usgs.gov/search/map/mars_mgs_mola_mex_hrsc_blended_dem_global_200m), CC BY-SA 3.0 IGO | MOLA alone: 463 m a dot instead of 200 |

Name the maker and the licence, say that it was changed, and pass the changed file itself on under the same licence. That does not reach the program, or other files beside it, so keep these files separate.

**Allowed with the maker's name** (CC BY)

| Data | Source |
|---|---|
| Sharp photos of Earth | [EOxCloudless](https://cloudless.eox.at/license-non-commercial), the year 2016 only. Later years cost money in anything commercial |
| Jupiter, Uranus, Neptune | Hubble, [OPAL](https://archive.stsci.edu/hlsp/opal) |
| Saturn, clouds of Venus, still clouds of Earth | [Solar System Scope](https://www.solarsystemscope.com/textures/) |
| `kp.json` | [GFZ Potsdam](https://kp.gfz.de/en/) |
| Sunspots of 1874 to 1976 in `spots.json` | Royal Greenwich Observatory, by way of the [UK Solar System Data Centre](https://catalogue.ceda.ac.uk/uuid/cf7bbe0b427e497084a80dd313630c3f). The later ones by the US Air Force and NOAA are free |
| `cycles` in `spots.json` | [Hathaway 2015](https://doi.org/10.1007/lrsp-2015-4), and NOAA for cycle 25 |
| Launch dates and sites | [Jonathan McDowell](https://planet4589.org/space/gcat/) |
| Part of the dust on Mars | OpenMARS |
| Colours of worlds | [Madden and Kaltenegger](https://zenodo.org/records/3930987) |
| Music | [Kevin MacLeod](https://incompetech.com/music/royalty-free/faq.html). For a game the composer asks for a credits screen, and offers to clear titles for streaming. A licence without a credit can be bought |
| Equations of the black holes | [James and others 2015](https://iopscience.iop.org/article/10.1088/0264-9381/32/6/065001), CC BY 3.0. Not the pictures from the film |

**Allowed, on terms of their own**

| Data | Terms |
|---|---|
| NASA and JPL: pictures, maps, models, paths, fact sheets, fireballs, moonquakes, dust on Mars before 2005 | Free in general. Name NASA, and never let it look as if NASA supports the product. [Its logos are not free](https://www.nasa.gov/nasa-brand-center/images-and-media/) |
| Orbits of planets and moons (`naif.jpl.nasa.gov`) | ["Use of SPICE components in commercial products is allowed"](https://naif.jpl.nasa.gov/naif/rules.html) |
| Moon pictures by the LRO camera | Free from NASA's archive (PDS), where ours come from, and from NASA's own pages. Pictures from the [camera team's website](https://lroc.im-ldi.com/about/terms) need permission |
| Tycho and Copernicus (Kaguya) | [JAXA](https://www.isas.jaxa.jp/en/researchers/data-policy/): "either for commercial or non-commercial purposes". Name ISAS/JAXA and say that it was changed |
| Mars photos (CTX) | [Murray Lab](https://murray-lab.caltech.edu/CTX/): "free use … for all purposes". Name NASA/JPL/MSSS/The Murray Lab. [Esri's service](https://www.esri.com/en-us/legal/terms/web-site-service), which sends them, allows only noncommercial use without a licence: take copies from the lab instead |
| Famous places on Earth | [Sentinel data](https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice) and the [Copernicus height map](https://docs.sentinel-hub.com/api/latest/static/files/data/dem/resources/license/License-COPDEM-30.pdf): free, with the notices printed there |
| Fine heights of Earth (Terrain Tiles) | [Thirteen sources](https://github.com/tilezen/joerd/blob/master/docs/attribution.md), all of which allow it. Name them all |
| Satellites | US Space Force by way of CelesTrak: free to pass on if [cited](https://www.space-track.org/documentation) |
| Arrivals of clouds from the Sun | Richardson and Cane: [CC0](https://doi.org/10.7910/DVN/C2MHTH), free for everything. They ask to be named with this link |
| Far-off planets | [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu/docs/acknowledge.html): names no limits, and says nothing about commercial use. With the sentence it prescribes. A letter is drafted; the values of these seven planets can also come from the papers themselves |
| Places of 1,261 flares | 864 from NOAA's own files (1976 to 2017): free. 397 by way of the [Heliophysics Events Knowledgebase](https://www.lmsal.com/hek/), which the Lockheed Martin Solar and Astrophysics Laboratory runs with money from NASA: 50 written by NOAA, 330 by the laboratory's "SolarSoft Latest Events", 17 by the observers of its TRACE satellite. Its pages, its handbook and its paper name no terms. Only numbers were taken (day, class, place), and those are facts. The laboratory and NASA's SDO are named |
| Ring brightness of Saturn | [Björn Jónsson](https://bjj.mmedia.is/acknow.html): free, name him |
| Meteor showers in `events/earth.json` (not on show) | [International Meteor Organization](https://www.imo.net/about/using-imo-data/): any purpose, name them, ask before printing the whole calendar |

**Free of conditions** (a credit is asked for or good manners): the US Geological Survey (quakes, place names, and all its maps used here: each page says public domain or no constraints, some ask to name the authors, and [Callisto's](https://astrogeology.usgs.gov/search/map/callisto_galileo_voyager_global_mosaic_1km) says "public domain" too), NOAA (ETOPO 2022, cloud pictures, flares, magnetic field; for historic quakes and tsunamis see "Still open" in the next chapter), Natural Earth, the IANA time zones.

**Only facts:** dates, places and sizes that were read in papers, on Wikipedia (texts about storms, disasters and spaceflight, sizes of satellites), or on the pages of ESA, ESO, JAXA, the British Astronomical Association, ALPO, PVOL and others. Facts belong to nobody, so no licence is needed. The sources are named all the same, and no pictures or sentences were taken: see "Sources and texts" at the end of this guide.

**Code and letters:** three.js, satellite.js and Skyfield are under the MIT licence: keep its text with the code. So is the function for random numbers in `js/shaders.js`, "Hash without Sine" by David Hoskins (Shadertoy, 2014); its licence stands at the top of that file. It is used in seven places: the grains on the Sun, its surface close up, the clouds of gas it throws out, the looks of planets of other stars, crinkled foil on spacecraft, the streaks in the discs of black holes, and the faint noise that keeps every finished picture free of bands. The original page did not open; the licence was read in the shader library LYGIA, which carries the same function. The tone mapping of Gran Turismo 7 in the same file is Polyphony Digital's (2025), MIT as well, with its notice beside it. Everything else was written for this page, some of it after published formulas, which are free to use. Newsreader and Hanken Grotesk are under the SIL Open Font License: they may be sold with a program, not on their own.

**A link for donations** may count as income, so the one to Ko-fi was taken off on 29 December 2026. That matters for the sources that allow only non-commercial use without asking: the Smithsonian, SOHO and Esri. None of their pages says a word about donations.

**Before anything is sold,** besides the tables:

1. **Own copies of the sharp squares.** The page asks the servers of EOX, Esri, NASA, the US Geological Survey and Amazon for them. None of these promises to serve a product, though EOX writes: "Feel free to use the provided service endpoints (WMTS or WMS) directly in your application." All of the pictures may be copied, Earth's for 2016 only. Room needed, estimated from samples: Earth's land 260 GB (10 m a dot), Mars over 1,000 GB (5 m), Venus 15 GB (73 m), the Moon 4 GB (83 m), Mercury 1 GB (234 m). Packed again as WebP: Earth 144 GB at 10 m, 46 at 19 m, 13 at 38 m; Mars 322 GB at 5 m, 142 at 10 m, 25 at 20 m.
2. **No signs of agencies or companies** on models or in pictures: NASA, ESA, SpaceX and the like. NASA's need its approval: see step 8 in `docs/PLAN.md`. There are none on today's models.
3. **Gargantua** keeps its name and its look from the film (the owner, 29 December 2026). The equations are free. The film *Interstellar* belongs to Warner Bros. and Paramount, which have both been part of [one company, Skydance](https://cbsnews.com/news/paramount-warner-bros-discovery-deal-skydance), since 6 October 2026. A lawyer has to say whether the name and the reference need their permission; a letter to them is drafted, just in case. No pictures from the film, and its title not in advertising. "Swords of Gargantua" is a registered name of another game, so the word alone should not be the title.
4. **Copy protection** must not lock away files under Creative Commons; [their own answer](https://creativecommons.org/faq/) is a plain no. Packing them into another format is allowed. Steam's protection is [added by the developer](https://partner.steamgames.com/doc/features/drm), and only to the program file.
5. **A lawyer** should read this list. Until then there is a way without open questions: NOAA's eruptions instead of the Smithsonian's, only the storm tracks of US agencies, the clock table of 2016, MOLA alone for Mars, the flares without the 347 places that NOAA did not write, only the 207 clouds of gas that reached the Earth, quakes since 1900 from the US Geological Survey alone, no tsunamis, the black hole under a name of its own with no word about the film, and no signs of agencies. The star list can stay, as long as the shortened list is open to everyone, as it is here.

**Taken out for this reason on 29 December 2026:** the dates of the Sun's cycles by [SILSO](https://www.sidc.be/SILSO/datafiles) (CC BY-NC 4.0), and the storm index Dst by the [World Data Center in Kyoto](https://wdc.kugi.kyoto-u.ac.jp/wdc/Sec3.html) ("does not allow commercial applications").

**Looked up for later steps of `docs/PLAN.md`, not in use:** Poly Haven and ambientCG (CC0), OpenStreetMap (ODbL: a credit, and a changed database stays free), GHSL and the RESOLVE ecoregions (CC BY 4.0), Gran Turismo 7's tone mapping, Hillaire's sky, the clouds by takram, the sea of OceanDemo, the coast of Celeris and `three-mesh-bvh` (all MIT), `libcbt` for the ground (public domain or MIT). No licence was found for `large_cbt`, so its code must not be copied; the paper may be followed.

**Not opened:** the terms of the Smithsonian and of ESA's Gaia (known from a search engine's extracts), the page of the UK Hydrographic Office, NOAA's page about its lists of quakes and tsunamis (server fault), and `solarcyclescience.com`, which turns programs away. The sunspot records there lie on [NASA's own site](https://solarscience.msfc.nasa.gov/greenwch.shtml) too; the terms of their makers stand in the next chapter.

## The exact sentences

For every source: the words on its own page that allow commercial use, copied on the day in the last column. **No sentence, no download:** this holds for every new source. `build/sources.py` checks this table before every change goes online: each file and each outside address needs its line here, and each name in bold has to stand under About, in every preview, and in "Credits, word for word".

| Name | Files and addresses | The sentence, and where it stands | Read |
|---|---|---|---|
| **NASA** | `maps/earth/*` `maps/earth_night/*` `maps/moon/*` `maps/sky.webp` `finest/earth/*` `finest/moon/*` `data/flights.json` `data/rings.json` `data/marsdust.json` `trek.nasa.gov` | "NASA content – images, audio, video, and media files used in the rendition of 3-dimensional models, such as texture maps and polygon data in any format – generally are not subject to copyright in the United States." "If the NASA material is to be used for commercial purposes, including advertisements, it must not explicitly or implicitly convey NASA’s endorsement of commercial goods or services." [page](https://www.nasa.gov/nasa-brand-center/images-and-media/) For science data: "Unless the data file is marked with a restrictive notice or license, data that is provided from a NASA-led mission including observations, engineering, calibration, and auxiliary data are licensed as Creative Commons Zero. There are no restrictions on the usage of these data." [page](https://science.data.nasa.gov/about/license) | 2026-12-29 |
| **JPL** | `data/visitors.json` `data/events/visitors.json` `maps/mimas/*` `maps/enceladus/*` `maps/tethys/*` `maps/dione/*` `maps/rhea/*` `maps/iapetus/*` | "images and video on JPL public web sites (public sites ending with a jpl.nasa.gov address) may be used for any purpose without prior permission" [page](https://www.jpl.nasa.gov/jpl-image-use-policy). Numbers from Horizons and the lists of asteroids and fireballs: as for NASA. | 2026-12-29 |
| **DE440**, JPL | `data/planets-*.json` `data/moons.json` `data/rotation.json` `tests/nasa.json` | "Use of SPICE components in commercial products is allowed" "Redistribution of SPICE kernels distributed by NAIF is permitted as long as they have not been modified." [page](https://naif.jpl.nasa.gov/naif/rules.html). Ours are worked out from them. The 88 eclipses in `tests/nasa.json`, which only the tests use, are "Eclipse Predictions by Fred Espenak (NASA's GSFC)": "Permission is freely granted to reproduce this data when accompanied by an acknowledgment" [page](https://eclipse.gsfc.nasa.gov/LEcat5/LEcatalog.html). | 2026-12-30 |
| **US Geological Survey** | `maps/mercury/*` `maps/venus/*` `maps/mars/*` `maps/phobos/*` `maps/io/*` `maps/europa/*` `maps/ganymede/*` `maps/callisto/*` `maps/titan/*` `maps/triton/*` `maps/pluto/*` `maps/charon/*` `finest/mercury/*` `finest/mars/*` `finest/io/*` `finest/europa/*` `finest/ganymede/*` `finest/callisto/*` `finest/triton/*` `finest/pluto/*` `finest/charon/*` `data/names.json` `data/shapes.json` `planetarymaps.usgs.gov` | "USGS-authored or produced data and information are considered to be in the U.S. Public Domain" [page](https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits). Maps made by others say it on a page of their own. "public domain": [Venus](https://astrogeology.usgs.gov/search/map/venus_magellan_global_topography_4641m), [Mars](https://astrogeology.usgs.gov/search/map/mars_viking_global_color_mosaic_925m), [Phobos](https://astrogeology.usgs.gov/search/map/phobos_viking_global_mosaic_5m), [Io](https://astrogeology.usgs.gov/search/map/io_galileo_ssi_voyager_color_merged_global_mosaic_1km), [Ganymede](https://astrogeology.usgs.gov/search/map/ganymede_voyager_galileo_ssi_color_global_mosaic_1_4km), [Callisto](https://astrogeology.usgs.gov/search/map/callisto_galileo_voyager_global_mosaic_1km), [Triton](https://astrogeology.usgs.gov/search/map/triton_voyager_2_global_color_mosaic_600m). "CC0 (public domain)": [heights of Mars, MOLA](https://astrogeology.usgs.gov/search/map/mars_mgs_mola_dem_463m). Constraints "None": [Mercury](https://astrogeology.usgs.gov/search/map/mercury_messenger_mdis_global_basemap_bdr_166m), [Europa](https://astrogeology.usgs.gov/search/map/europa_voyager_galileo_ssi_global_mosaic_500m), [Titan](https://astrogeology.usgs.gov/search/map/titan_cassini_iss_global_mosaic_4005m), [Pluto](https://astrogeology.usgs.gov/search/map/pluto_new_horizons_lorri_mvic_global_mosaic_300m), [Charon](https://astrogeology.usgs.gov/search/map/charon_new_horizons_lorri_mvic_global_mosaic_300m). | 2026-12-29 |
| **ESA/DLR/FU Berlin** (HRSC) | `finest/mars/n5-*` `places/mars/*` `places/h-gale.webp` `places/h-olympus.webp` `places/h-marineris.webp` | "MOLA (CC0) and HRSC (CC BY-SA 3.0 IGO)" [page](https://astrogeology.usgs.gov/search/map/mars_mgs_mola_mex_hrsc_blended_dem_global_200m). The files made from it stay under the same licence. | 2026-12-29 |
| **Natural Earth** | `data/names.json` `maps/earth/*` | "No permission is needed to use Natural Earth." The makers invite "you to use them for personal, educational, and commercial purposes." [page](https://www.naturalearthdata.com/about/terms-of-use/) | 2026-12-29 |
| **EOX IT Services** | `tiles.maps.eox.at` `maps/earth/far.webp` `maps/earth/shore.webp` | "For the year 2016, EOxCloudless is licensed under the Creative Commons Attribution 4.0 International License." "Feel free to use the provided service endpoints (WMTS or WMS) directly in your application." [page](https://cloudless.eox.at/license-non-commercial). Later years: not commercially. | 2026-12-29 |
| **OPAL**, Hubble | `maps/jupiter*` `maps/uranus/*` `maps/neptune/*` `data/redspot.json` | "These HLSP data products are licensed for use under CC BY 4.0." [page](https://archive.stsci.edu/hlsp/opal) | 2026-12-29 |
| **Solar System Scope** | `maps/saturn/*` `maps/venus_clouds/*` `maps/earth_clouds/*` | "You may use, adapt, and share these textures for any purpose, even commercially." [page](https://www.solarsystemscope.com/textures/). CC BY 4.0. | 2026-12-29 |
| **NASA 3D Resources** | `maps/deimos/*` `maps/ariel/*` `maps/miranda/*` `maps/oberon/*` `maps/titania/*` `maps/umbriel/*` | "These assets are free and without copyright." [page](https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/README.md) | 2026-12-29 |
| **Murray Lab** | `places/mars/*` | "The Murray Lab/Caltech grants free use of the beta01 version of the mosaic for all purposes." [page](https://murray-lab.caltech.edu/CTX/beta01.html) This is the version in use. The newer one: "The Murray Lab/Caltech grants free use of the V01 version of the mosaic for all purposes." [page](https://murray-lab.caltech.edu/CTX/) | 2026-12-29 |
| **Arizona State University** (LRO camera) | `places/moon/*` `places/h-apollo11.webp` | "Data products available through the LROC Data Node of the PDS or through NASA PDS interfaces are in the public domain" [page](https://lroc.im-ldi.com/about/terms). Not so the pictures on the camera team's own website. | 2026-12-29 |
| **ISAS/JAXA** (Kaguya) | `places/moon/*` `places/h-tycho.webp` `places/h-copernicus.webp` | "In principle, open data can be used free of charge, either for commercial or non-commercial purposes." [page](https://www.isas.jaxa.jp/en/researchers/data-policy/) | 2026-12-29 |
| **Copernicus Sentinel** | `places/earth/*` | "EU law grants free access to Copernicus Sentinel Data and Service Information for the purpose of the following use": "(a) reproduction; (b) distribution; (c) communication to the public; (d) adaptation, modification and combination with other data and information" [page](https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice) | 2026-12-29 |
| **Copernicus WorldDEM-30** | `places/h-canyon.webp` `places/h-everest.webp` `places/h-fuji.webp` `places/h-giza.webp` `places/h-matterhorn.webp` `places/h-uluru.webp` | "The rights granted under this Licence are worldwide and without limitation in time." "The use rights granted under this licence are free of charge to the User." [page](https://docs.sentinel-hub.com/api/latest/static/files/data/dem/resources/license/License-COPDEM-30.pdf). With the notices printed there. | 2026-12-29 |
| **Terrain Tiles** | `s3.amazonaws.com` | "All 3DEP products available through The National Map are in the public domain and may be used without restriction." [page](https://raw.githubusercontent.com/tilezen/joerd/master/docs/attribution.md). This is one of thirteen sources. The page gives the words of each. | 2026-12-29 |
| **ETOPO 2022**, NOAA | `maps/earth/*` `finest/earth/*` `maps/tsunami.webp` | "NOAA waives any potential copyright and related rights in these data worldwide through the Creative Commons Zero 1.0 Universal Public Domain Dedication (CC0-1.0)." [page](https://www.ncei.noaa.gov/access/metadata/landing-page/bin/iso?id=gov.noaa.ngdc.mgg.dem:etopo_2022) | 2026-12-29 |
| **NOAA**: GMGSI, GridSat, GOES | `data/clouds.json` `maps/clouds/*` `data/sunstorms.json` | "NOAA data disseminated through NODD are open to the public and can be used as desired." [GMGSI](https://registry.opendata.aws/noaa-gmgsi/) [GridSat](https://registry.opendata.aws/noaa-cdr-atmospheric/) [GOES](https://registry.opendata.aws/noaa-goes/). The same words for all three. | 2026-12-29 |
| **IGRF** | `js/aurora.js` | "The information and software may be used freely by the public." [page](https://www.ncei.noaa.gov/products/international-geomagnetic-reference-field) | 2026-12-29 |
| **GFZ** | `data/kp.json` | "GFZ provides Kp and its derived indices and the figures on this website with the Creative Commons Attribution 4.0 International (CC BY 4.0) license." [page](https://kp.gfz.de/en/) | 2026-12-29 |
| **Royal Greenwich Observatory** (1874 to 1976), US Air Force and NOAA (since then) | `data/spots.json` | "Use of these data is covered by the following licence(s): http://creativecommons.org/licenses/by/4.0/" [Greenwich, at the UK Solar System Data Centre](https://catalogue.ceda.ac.uk/uuid/cf7bbe0b427e497084a80dd313630c3f) "in the public domain, unless specifically noted otherwise, and may be used without charge for any lawful purpose" [NOAA](https://www.weather.gov/disclaimer). Gathered by David Hathaway; NASA's page with the gathered files names no terms of its own | 2026-12-29 |
| **David Hathaway** | `data/spots.json` `build/sun/cycles.json` | Licence in the record of the paper: "cc by" [record](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=DOI:10.1007/lrsp-2015-4&resultType=core&format=json) | 2026-12-29 |
| **Jonathan McDowell** | `data/events/flights.json` `build/flights/moments.json` | "GCAT is released under the Creative Commons CC-BY licence." [page](https://planet4589.org/space/gcat/) | 2026-12-29 |
| **US Space Force** | `data/satellites.json` `data/swarms.json` | "USSPACECOM has provided express blanket approval for transfer/redistribution of basic SSA data and services accessed via www.Space-Track.org conditioned on appropriate citation." [page](https://www.space-track.org/documentation) | 2026-12-29 |
| **Ian Richardson and Hilary Cane** | `data/sunstorms.json` | Rights in the record of the data: "Creative Commons Zero v1.0 Universal" [record](https://api.datacite.org/dois/10.7910/DVN/C2MHTH) | 2026-12-29 |
| **OpenMARS** | `data/marsdust.json` | Licence in the record of the data: "CC BY 4.0" [record](https://api.figshare.com/v2/articles/24573205) | 2026-12-29 |
| Jack **Madden** and Lisa Kaltenegger | `build/colours.py` | Licence in the record of the data: "cc-by-4.0" [record](https://zenodo.org/api/records/3930987) | 2026-12-29 |
| **Björn Jónsson** | `data/rings.json` | "You do not need a special permission to use them but if you do then please mention their origin in your work" [page](https://bjj.mmedia.is/acknow.html) | 2026-12-29 |
| **International Meteor Organization** | `data/events/earth.json` | "we are happy for our data to be used widely, by observers, clubs, teachers, journalists, researchers and developers, including in commercial apps and services." [page](https://www.imo.net/about/using-imo-data/) | 2026-12-29 |
| **IANA time zone database** | `data/zones.json` | "Unless specified below, all files in the tz code and data (including this LICENSE file) are in the public domain." [page](https://data.iana.org/time-zones/tzdb/LICENSE) | 2026-12-29 |
| **David Nash** | `data/stars.json` | "The HYG database is licensed with the Creative Commons Attribution-ShareAlike 4.0 license." [page](https://www.astronexus.com/projects/hyg). The file made from it stays under the same licence. | 2026-12-29 |
| **Skyfield** | `data/clock.json` | "Permission is hereby granted, free of charge, to any person obtaining a copy" … "to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies" [page](https://raw.githubusercontent.com/skyfielders/python-skyfield/master/LICENSE). MIT. | 2026-12-29 |
| **three.js** and **satellite.js** | `cdn.jsdelivr.net` | "Permission is hereby granted, free of charge, to any person obtaining a copy" … "to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies" [three.js](https://raw.githubusercontent.com/mrdoob/three.js/dev/LICENSE) [satellite.js](https://raw.githubusercontent.com/shashwatak/satellite-js/develop/LICENSE.md). MIT, both. | 2026-12-29 |
| **David Hoskins** | `js/shaders.js` | "MIT License (MIT) Copyright 2014, David Hoskins" [page](https://raw.githubusercontent.com/patriciogonzalezvivo/lygia/main/generative/random.glsl). Read in the library LYGIA, because the original page did not open. | 2026-12-29 |
| **Newsreader** and **Hanken Grotesk** | `fonts.googleapis.com` `fonts.gstatic.com` | "The fonts, including any derivative works, can be bundled, embedded, redistributed and/or sold with any software" [Newsreader](https://raw.githubusercontent.com/google/fonts/main/ofl/newsreader/OFL.txt) [Hanken Grotesk](https://raw.githubusercontent.com/google/fonts/main/ofl/hankengrotesk/OFL.txt). SIL Open Font License, both. | 2026-12-29 |
| **Kevin MacLeod** | `audio/*` `incompetech.com` `creativecommons.org` | "Licensed under Creative Commons: By Attribution 4.0" [page](https://incompetech.com/music/royalty-free/faq.html) | 2026-12-29 |
| **Kip Thorne** and others | `js/hole.js` | "Content from this work may be used under the terms of the Creative Commons Attribution 3.0 licence." [page](https://iopscience.iop.org/article/10.1088/0264-9381/32/6/065001). The equations, not the pictures from the film. | 2026-12-29 |
| **Polyphony Digital** (tone mapping of Gran Turismo 7) | `js/shaders.js` | "Permission is hereby granted, free of charge, to any person obtaining a copy" … "to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies" [page](https://blog.selfshadow.com/publications/s2025-shading-course/pdi/supplemental/gt7_tone_mapping.cpp). MIT. | 2026-12-29 |

**Still open.** These have no such sentence. They came in before this rule. What to do before anything is sold stands in the chapter before this one.

| Name | Files and addresses | What is open | Read |
|---|---|---|---|
| **Global Volcanism Program**, Smithsonian | `data/events/earth.json` | **Open.** Commercial use only with written permission. The page turns programs away, so its words are known from a search engine only. A letter is drafted. [page](https://volcano.si.edu/gvp_termsofuse.cfm) | 2026-12-29 |
| **IBTrACS**, NOAA | `data/storms.json` | **Open.** "We also use the World Meteorological Organization's Resolution 40 policy as the guide for commercial use of IBTrACS data." A letter with the question is drafted. [page](https://www.ncei.noaa.gov/products/international-best-track-archive) | 2026-12-29 |
| **Heliophysics Events Knowledgebase** | `data/sunstorms.json` | **Open.** Names no terms. Only numbers were taken: day, class and place of 347 flares that NOAA did not place. A letter is drafted. [page](https://www.lmsal.com/hek/) | 2026-12-29 |
| **CDAW** | `data/sunstorms.json` | **Open.** Not without asking. The notice of SOHO, the spacecraft behind this catalogue: "The use of SOHO images or data for public education efforts and non-commercial purposes is strongly encouraged and requires no expressed authorization." [SOHO](https://soho.nascom.nasa.gov/data/summary/copyright.html) The catalogue itself asks for a credit: "If you use data from this catalog, we would an acknowledgment as follows" [page](https://cdaw.gsfc.nasa.gov/CME_list/). A letter is drafted | 2026-12-29 |
| **NASA Exoplanet Archive** | `js/swaps.js` | **Open.** Not a word about commercial use, only a wish: "Please include the following standard acknowledgment in any published material that makes use of the NASA Exoplanet Archive's services." [page](https://exoplanetarchive.ipac.caltech.edu/docs/acknowledge.html) A letter is drafted. It is about seven planets, whose values can also be taken from the papers themselves | 2026-12-29 |
| **National Centers for Environmental Information**, NOAA | `data/events/earth.json` | **Open.** Quakes and tsunamis. NOAA's record asks for a citation and says "Access to this dataset is unrestricted." [record](https://catalog.data.gov/harvest_record/69cdb650-714b-4c96-88c7-0fefdea055b3/raw), but nothing about commercial use. The label CC0 in the catalogue data.gov proves nothing: the hurricane tracks carry it too, although NOAA names conditions for them. A letter is drafted | 2026-12-29 |
| **Esri**, the service that sends the photos of Mars | `astro.arcgis.com` | **Open.** The photos are free (Murray Lab), the service is not for every use: "solely for your own internal purposes, or for your own noncommercial external purposes unless otherwise specified" [terms](https://www.esri.com/en-us/legal/terms/web-site-service). Noncommercial means there: at no charge, and without generating income. The page has had no link for donations since that day. A letter is drafted. Own copies of the photos do not need the service | 2026-12-29 |

**No licence needed**

| Name | Files and addresses | Why | Read |
|---|---|---|---|
| Facts, told in our own words | `data/events/worlds.json` `data/events/earth.json` `data/events/flights.json` `build/earth/famous_storms.json` `build/earth/curated_events.json` `build/flights/moments.json` | Dates, places and sizes belong to nobody. Where each was read stands in the files and scripts | |
| Numbers from a paper: haze of a clear day | `js/air.js` | Oleg Dubovik and others (2002), table 1, measured by NASA's network AERONET. Our values are worked out from five of its numbers with Mie's equations. [page](https://aeronet.gsfc.nasa.gov/) | 2026-12-29 |
| Made here | `tests/sky.json` `pictures/*` `icon-*.png` `manifest.json` `offline.json` `maps/index.json` `maps/small.webp` `maps/titan_haze/*` `finest/index.json` `places/index.json` `data/events/sky.json` | Worked out or drawn by this project | |
| Addresses that are not a source | `wintoroperator.github.io` `www.w3.org` `raw.githubusercontent.com` | This page itself, the name of a file format, and old copies that `js/keep.js` clears away | |

## Credits, word for word

Ready to copy into another project, for example onto the credits screen of a game. Where a source prescribes its wording, this is it. CC BY and CC BY-SA also want a link to the licence and a word on what was changed.

**Asked for by a licence**

- Sunspots 1874 to 1976: Royal Observatory Greenwich, "Royal Observatory Greenwich Photo-Heliographic Reports (1874-1976)", UK Solar System Data Centre, December 2026, https://catalogue.ceda.ac.uk/uuid/cf7bbe0b427e497084a80dd313630c3f. CC BY 4.0. Small groups left out, packed.
- EOxCloudless – https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 & 2017). CC BY 4.0. Colours changed.
- Contains modified Copernicus Sentinel data 2023.
- Produced using Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.
- Terrain Tiles by Mapzen: the long list in About (`index.html`), word for word.
- Hubble maps of Jupiter, Uranus and Neptune: OPAL programme, Amy Simon and others, NASA, ESA, STScI. https://doi.org/10.17909/T9G593. CC BY 4.0. Colours and projection changed.
- Textures of Saturn, the clouds of Venus and the clouds of Earth: Solar System Scope, https://www.solarsystemscope.com/textures. CC BY 4.0. Colours changed.
- Geomagnetic Kp index: GFZ Helmholtz Centre for Geosciences, J. Matzka and others (2021), https://doi.org/10.5880/Kp.0001. CC BY 4.0. Rounded and packed.
- Cycles of the Sun: David H. Hathaway, "The Solar Cycle", Living Reviews in Solar Physics 12, 4 (2015), https://doi.org/10.1007/lrsp-2015-4. CC BY 4.0. Two of its tables.
- Data from GCAT (J. McDowell, planet4589.org/space/gcat). CC BY 4.0. By Jonathan McDowell.
- Dust on Mars: OpenMARS, James Holmes, Stephen Lewis and Manish Patel, https://doi.org/10.6084/m9.figshare.24573205. CC BY 4.0. Averaged.
- Colours of worlds: Jack Madden and Lisa Kaltenegger, "A Catalog of Spectra, Albedos, and Colors of Solar System Bodies", https://doi.org/10.5281/zenodo.3930987. CC BY 4.0.
- Stars: HYG database by David Nash, https://www.astronexus.com/projects/hyg. CC BY-SA 4.0. Shortened; the shortened file is shared on the same terms.
- Heights of Mars: HRSC and MOLA blend, ESA/DLR/FU Berlin, NASA, US Geological Survey. CC BY-SA 3.0 IGO. Turned into slopes; these files are shared on the same terms.
- Facts for stories of events, and sizes of satellites: contributors of Wikipedia, https://en.wikipedia.org. CC BY-SA 4.0.
- "Lightless Dawn", "Dreams Become Real" and "Frozen Star" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License, http://creativecommons.org/licenses/by/4.0/. Made smaller and evened out in volume.
- Contains modified data from ISAS/JAXA (SELENE/Kaguya).
- three.js, © 2010–2026 three.js authors. satellite.js, © 2013 Shashwat Kandadai, UCSC Jack Baskin School of Engineering. "Hash without Sine", © 2014 David Hoskins. Tone mapping of Gran Turismo 7, © 2025 Polyphony Digital Inc. All four under the MIT licence, whose text has to go along with the code.
- Newsreader, © 2020 The Newsreader Project Authors. Hanken Grotesk, © 2021 The Hanken Grotesk Project Authors. SIL Open Font License 1.1.

**Asked for by the source, or good manners**

- NASA/JPL Solar System Dynamics, https://ssd.jpl.nasa.gov: orbits of planets (DE440) and moons, Horizons, Small-Body Database, fireballs. Data retrieved in December 2026.
- NASA/JPL-Caltech; NASA/Goddard Space Flight Center Scientific Visualization Studio (CGI Moon Kit and Deep Star Maps 2020, Ernie Wright; stars from ESA/Gaia/DPAC, Hipparcos and Tycho); NASA Earth Observatory (Blue Marble by Reto Stöckli, Black Marble); NASA Planetary Data System; NASA Space Science Data Coordinated Archive; NASA Ozone Watch; NASA GISS.
- US Geological Survey, Astrogeology Science Center: Mercury, Venus, Mars, Io, Europa, Ganymede, Callisto, Titan, Triton, Pluto, Charon, Phobos. Triton: Paul Schenk, Lunar and Planetary Institute. Phobos: Philip Stooke. Titan: NASA/JPL-Caltech/Space Science Institute.
- Saturn's icy moons: Paul Schenk, NASA/JPL-Caltech/Space Science Institute/Lunar and Planetary Institute. Deimos and the moons of Uranus: NASA 3D Resources.
- Mercury: NASA/Johns Hopkins University Applied Physics Laboratory/Carnegie Institution of Washington. Pluto and Charon: NASA/Johns Hopkins University Applied Physics Laboratory/Southwest Research Institute.
- Moon: NASA/GSFC/Arizona State University (LROC). NASA/GSFC/MIT (LOLA, SLDEM2015).
- Mars: NASA/JPL/MSSS/The Murray Lab (Context Camera), sent by Esri. NASA/JPL/GSFC (MOLA). NASA/JPL/ASU (TES). Luca Montabone and others, https://doi.org/10.17189/kwez-jq47.
- Rings of Saturn: Björn Jónsson, https://bjj.mmedia.is.
- NOAA National Centers for Environmental Information: ETOPO 2022, https://doi.org/10.25921/fd45-gt74. IBTrACS, https://doi.org/10.25921/82ty-9e16. GridSat-B1, https://doi.org/10.7289/V59P2ZKR. Earthquakes, https://doi.org/10.7289/V5TD9V7K. Tsunamis, https://doi.org/10.7289/V5PN93H7. Volcanic eruptions, https://doi.org/10.7289/V5JW8BSH. NOAA: GMGSI, GOES, flares and active regions of the Sun.
- US Geological Survey: earthquakes. Global Volcanism Program, Smithsonian Institution, compiled by E. Venzke: Volcanoes of the World.
- "This CME catalog is generated and maintained at the CDAW Data Center by NASA and The Catholic University of America in cooperation with the Naval Research Laboratory. SOHO is a project of international cooperation between ESA and NASA."
- Ian Richardson and Hilary Cane, "Near-Earth Interplanetary Coronal Mass Ejections Since January 1996", https://doi.org/10.7910/DVN/C2MHTH.
- Sunspots: Royal Greenwich Observatory, US Air Force and NOAA, gathered by David Hathaway. Places of flares: Heliophysics Events Knowledgebase, Lockheed Martin Solar and Astrophysics Laboratory (N. Hurlburt and others, 2012, https://doi.org/10.1007/s11207-010-9624-2). Courtesy of NASA/SDO and the AIA, EVE, and HMI science teams.
- "This research has made use of the NASA Exoplanet Archive, which is operated by the California Institute of Technology, under contract with the National Aeronautics and Space Administration under the Exoplanet Exploration Program."
- Satellites: US Space Force (space-track.org), by way of CelesTrak.
- Place names: Gazetteer of Planetary Nomenclature, International Astronomical Union. Made with Natural Earth.
- International Meteor Organization (IMO), www.imo.net. World Meteorological Organization. IANA time zone database.
- Clock: L. V. Morrison, F. R. Stephenson, C. Y. Hohenkerk and M. Zawilski, and the IERS, by way of Skyfield by Brandon Rhodes.
- Magnetic poles of the Earth: International Geomagnetic Reference Field (IGRF-14), International Association of Geomagnetism and Aeronomy.
- Black holes: Oliver James, Eugénie von Tunzelmann, Paul Franklin and Kip Thorne, Classical and Quantum Gravity 32, 065001 (2015).

## Test values

For checking a reader. Kilometres, in our frame.

| World, from the solar system's centre of mass | `t` = 0 | `t` = 9859 (29 December 2026) |
|---|---|---|
| Sun | −1,067,707, −418,275, 30,862 | −107,728, −730,177, 12,455 |
| Earth | −27,566,740, 144,279,022, 30,251 | −19,048,759, 145,157,342, 3,633 |
| Moon | −27,858,349, 144,004,042, 66,522 | −19,421,498, 145,212,917, −13,640 |
| Mars | 206,980,434, −2,425,328, −5,125,427 | −149,421,939, 194,756,120, 7,770,223 |
| Jupiter | 597,499,918, 439,186,405, −15,196,000 | −595,294,494, 530,877,048, 11,120,700 |
| Titan | 956,370,774, 983,204,850, −55,484,971 | 1,364,365,207, 335,395,493, −59,653,690 |
| Pluto | −1,478,398,631, −4,182,993,146, 875,246,339 | 3,022,302,847, −4,380,118,867, −405,531,483 |
| Charon | −1,478,405,470, −4,183,007,627, 875,235,041 | 3,022,313,295, −4,380,103,553, −405,525,143 |

| `turn`, `t` = 0 | x axis | y axis | z axis (north pole) |
|---|---|---|---|
| Earth | 0.176981, −0.903008, 0.391477 | 0.984214, 0.162389, −0.070370 | −0.000027, 0.397752, 0.917493 |
| Moon | 0.784227, 0.619871, 0.027337 | −0.620062, 0.784551, −0.001874 | −0.022609, −0.015481, 0.999625 |
| Mars | −0.706736, −0.634182, 0.313588 | 0.549062, −0.771188, −0.322179 | 0.446155, −0.055516, 0.893232 |
| Saturn | −0.980189, 0.197870, −0.008745 | −0.178668, −0.864289, 0.470194 | 0.085479, 0.462442, 0.882520 |
| Sun | −0.150658, 0.987347, 0.049474 | −0.980985, −0.155506, 0.116129 | 0.122353, −0.031038, 0.992001 |

| Call | Result |
|---|---|
| `u_of(9859)`, `t_of(9859)`, `delta_t(9859)` | 9858.9991993, 9859.0008007, 69.1005 s |
| `craft_at`, Voyager 1, `t` = −7600 | `jupiter`; −8,152,141.6, −1,626,894.5, 555,556.9 km; −11.5418, −3.5430, 0.8268 km/s |
| `craft_at`, Apollo 11, `t` = −11122 | `moon`; −181.9, 1,830.8, 78.7 km; 1.6170, 0.1631, −0.0580 km/s |
| `craft_at`, Halley's comet, `t` = −5045 | `sun`; −66,229,831.0, −108,753,487.3, −142,185.4 km; −43.5420, −2.6404, −11.4975 km/s |
| `satellite`, International Space Station, `u` = 9852 | −3,820.8, −3,076.9, 4,687.8 km |
| `star(0)`, Sirius, `t` = 0 | −0.1874, 0.7473, −0.6375; magnitude −1.42; B−V 0.01 |
| `storm`, row 11134, Katrina, at its strongest | `u` = 2066.25 (28 August 2005, 18:00), 26.3 north, 88.6 west, 150 knots |
| `kp`, 13 March 1989, the last three hours | 9 |
| `dust`, 10 July 2018, mean of the 432 numbers | 1.054 |
| `square('earth', 'c', 5, 60, 30)` | `finest/earth/c5-30-15.webp`, (0, 0, 1040, 1040) |
| `square('mars', 'n', 3, 5, 6)` | `finest/mars/n3-1-6.webp`, (1040, 0, 1040, 2080) |
| `dot(18.65, -133.8, 3)`, Olympus Mons | square 2, 3; dot 62.6, 183.2 |
| `heights`, Mercury, lowest point | −5.34 km, near 27.6 north, 57.1 east |

## How this guide was checked

On 29 December 2026 the pieces of Python were taken out of this text, run by themselves, and compared with what the page's own code makes of the same files:

| What | Compared | Largest difference |
|---|---|---|
| Places of all 31 worlds, 1551 to 2649 | 1,240 | 4 cm |
| How they are turned | 1,240 | 3 mm on the ground at the Earth's equator |
| Paths of 61 spacecraft, comets and asteroids | 1,530 | 2 cm |
| Satellites, near and far from the day they were measured | 216 | 15 cm |
| The clock, both ways | 45 | 0.02 ms |
| Points on the ground, tracks of storms, Kp, swarms, dust on Mars | 400 storms and samples of the rest | none |
| Which file holds which square | 560 squares | none |

What the text says about pictures and directions was tested on things that are known: the heights of Olympus Mons, Hellas, Maxwell Montes, Everest, Fuji and others; slopes against the lean of the measured heights on seven worlds; every level of every map against the level above it; the mean brightness of eleven worlds; the Cassini Division; when the tsunamis of 2004 and 2011 arrived at six coasts; the place of the great flare of 28 October 2003 inside its group of sunspots; the eclipse of 21 August 2017; whether the drift in the cloud films really carries one picture onto the next; and one square or more from each outside service.

This check also found a mistake in the project: the heights of Mercury were twice as large as they should be, because the original file counts in half metres. They were corrected on the same day.

**Sources and texts.** Also on 29 December 2026, every file was traced back through the script that made it, and each got its line in "Which file comes from where". The exact sentences were copied the same day and compared with the saved pages word for word: all 46 matched. Since then `build/sources.py` checks files, sentences, credits, notices and outside addresses before every change goes online. With `--pages` it also opens every page and looks for the words again; the first time it found all 65, on 57 of 62 pages. The other five did not open (JPL, Smithsonian, two of NOAA, AERONET). On 30 December it found all 72 sentences it could look for; five pages did not open (JPL, Smithsonian, NOAA's ETOPO 2022, the UK Solar System Data Centre, CDAW). It was tried with six faults made on purpose, and stopped at each. The 746 short texts of cards and events were compared with the articles behind them, word by word: 635 share not even five words in a row with them, and the longest match was twelve words. The six closest were reworded. Thirty texts about spaceflight rest only on pages of NASA, which are free. The three cards of the space stations and Hubble were compared the same way: the longest match was five words.
