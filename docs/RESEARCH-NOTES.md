# Research notes: formulas and settings from other studios

What the makers of Gran Turismo 7, Microsoft Flight Simulator, Star Citizen, Unreal Engine's sky, OpenSpace and Gaia Sky have published about how they do it, written down so that nobody has to read some 1,900 slides again. With formulas, sizes, timings, and the page each number is on.

- **What was chosen from this, and why:** `docs/PLAN.md`, "What other studios taught us". This file holds the details behind that table.
- **How to use it in Unreal Engine:** `docs/UNREAL-HANDOVER.md`.
- **State:** 31 December 2026. Chapters 22 to 25 are our own measurements and searches.

**How to read it.** `(Sky 174)` means page 174 of the PDF named "Sky" in the list below. *Ours* marks what this project worked out, measured or concluded itself; everything else is the source's own statement in our words. Brightness is in **nits** (candela per square metre): a white page in an office has about 100, the Sun more than a billion. An **EV** or **step** is a factor of 2 in light. A **table** is a small picture that holds results worked out beforehand.

**What may be used.** Methods, formulas and numbers are facts. The slides themselves, their words, pictures and code belong to the studios and are not copied here. Free to copy is only the code under "Code that may be borrowed", each with its notice. Whether a method is patented was not looked up.

**What was checked on 30 December 2026** (*ours*): the numbers were compared with their pages once more; pages where a formula or a table is a picture were opened as pictures. The formulas were worked out again on a computer: brightness laws that have to add up to 1 do, sampling rules give the right spread, tables rise without jumps, and the tone mapping was compiled from its makers' own code. The results stand in each chapter as **check values**: whoever writes a formula anew should get the same.

## The sources

| Short | What | By |
|---|---|---|
| **Sky** | [Realistic Real-time Sky Dome Rendering in Gran Turismo 7](https://www.polyphony.co.jp/publications/#GDC2023-1), GDC 2023, 268 pages | Kentaro Suzuki and Kenichiro Yasutomi, Polyphony Digital |
| **Tone** | [Driving Toward Reality: Physically Based Tone Mapping and Perceptual Fidelity in Gran Turismo 7](https://blog.selfshadow.com/publications/s2025-shading-course/), SIGGRAPH 2025, 243 pages and code | Kenichiro Yasutomi, Kentaro Suzuki and Hajime Uchimura, Polyphony Digital |
| **Rays** | [Rendering Technologies behind Gran Turismo 7: VR, Ray Tracing and Sky Simulation](https://www.polyphony.co.jp/publications/#SIGGRAPH2023), SIGGRAPH 2023 | Kentaro Suzuki, Polyphony Digital |
| **Render** | [Rendering techniques of Gran Turismo 7](https://www.polyphony.co.jp/publications/#CEDEC2022-3), CEDEC 2022, Japanese | Kentaro Suzuki, Shuichi Takano and Kentaro Hirai, Polyphony Digital |
| **Ground** | [Real-time ray tracing and mesoscale materials](https://www.polyphony.co.jp/publications/#CEDEC_KYUSHU2002-2), CEDEC+KYUSHU 2022, Japanese | Kentaro Hirai and Shuichi Takano, Polyphony Digital |
| **Paint** | [Reproducing that car's material: BRDF fitting with a differentiable renderer](https://www.polyphony.co.jp/publications/#CEDEC2023-2), CEDEC 2023, Japanese | Hajime Uchimura, Polyphony Digital |
| **Facets** | [Introduction to microfacet BRDFs for physically based materials](https://www.polyphony.co.jp/publications/#CEDEC2023-1), CEDEC 2023, Japanese | 石山 浩平, Polyphony Digital, and 大垣 真二 |
| **HDR** | [Beyond HDR](https://www.polyphony.co.jp/publications/#CEDEC_2026), CEDEC 2026, Japanese | Polyphony Digital and Sony |
| **Sound** | [Gran Turismo 7: Sound Design of the Real Driving Simulator](https://www.polyphony.co.jp/publications/#GDC2024), GDC 2024 | Masao Kimura, Daisuke Takeuchi and Takashi Minagawa, Polyphony Digital |
| **USD** | [How USD was used in making Gran Turismo 7](https://www.polyphony.co.jp/publications/#CEDEC2022-2), CEDEC 2022, Japanese | Megumi Ando, Polyphony Digital |
| **Hills** | [Procedural content bootcamp, part 1: fewer polygons for terrain](https://www.polyphony.co.jp/publications/#CEDEC2022-4), CEDEC 2022, Japanese | 齋藤 彰, Polyphony Digital |
| **Culling** | [NeuralPVS](https://www.polyphony.co.jp/publications/#CEDEC_2025), CEDEC 2025, Japanese | 于 承中 and Hajime Uchimura, Polyphony Digital |
| **Earth** | [Designing the Terrain System of Flight Simulator: Representing the Earth](https://www.asobostudio.com/news/asobo-gdc-2022), GDC 2022, 100 pages | Lionel Fuentes, Asobo Studio |
| **FS docs** | [Microsoft Flight Simulator 2024, documentation for developers](https://docs.flightsimulator.com/msfs2024/) | Asobo Studio and Microsoft |
| **SC 2019-08** | Star Citizen's or Squadron 42's [monthly report](https://robertsspaceindustries.com/en/comm-link?text=Monthly%20Report) for that month. 151 of them from September 2018 to August 2026 were searched, and those of September and October 2026 read | Cloud Imperium |
| **Air** | [A Scalable and Production Ready Sky and Atmosphere Rendering Technique](https://sebh.github.io/publications/egsr2020.pdf), EGSR 2020 | Sébastien Hillaire, Epic Games |
| **Trees** | [Concurrent Binary Trees for Large-Scale Game Components](https://arxiv.org/abs/2407.02215), 2024 | Anis Benyoub and Jonathan Dupuy, Intel |
| **Gaia** | [Gaia Sky: Navigating the Gaia Catalog](https://vcg.iwr.uni-heidelberg.de/static/publications/Sagrista2019gaiaSky.pdf), IEEE 2019 | Antoni Sagristà and others, Heidelberg |
| **Open** | [OpenSpace: A System for Astrographics](https://par.nsf.gov/servlets/purl/10200184), IEEE 2019 | Alexander Bock and others |
| **Coatings** | [Solar Absorptance and Thermal Emittance of Some Common Spacecraft Thermal-Control Coatings](https://ntrs.nasa.gov/citations/19840015630), NASA RP-1121, 1984 | John H. Henninger, NASA Goddard |
| **Hole** | [Gravitational lensing by spinning black holes in astrophysics, and in the movie Interstellar](https://arxiv.org/abs/1502.03808), 2015 | Oliver James, Eugénie von Tunzelmann, Paul Franklin and Kip Thorne |

## 1. Air: from the ground to space

Epic's method is the one this project uses, and the one built into Unreal ("Sky Atmosphere"). Light is followed through three layers: gas, haze and ozone.

**What the Earth's air does, per metre at the ground** (Air, table 1), for red, green and blue:

| | Scatters, × 10⁻⁶ | Swallows, × 10⁻⁶ | Gets thinner with height h |
|---|---|---|---|
| Gas (Rayleigh) | 5.802, 13.558, 33.1 | 0 | exp(−h / 8 km) |
| Haze (Mie) | 3.996 | 4.40 | exp(−h / 1.2 km) |
| Ozone | 0 | 0.650, 1.881, 0.085 | max(0, 1 − \|h − 25 km\| / 15 km) |

Ground at 6,360 km from the middle, top of the air at 6,460 km. Ozone keeps the sky blue while the Sun is at the horizon.

**Tables, their size, and what they cost** (Air, table 2):

| Table | Size on a PC | Steps | Nvidia GTX 1080 | iPhone 6s |
|---|---|---|---|---|
| Sunlight left at each height | 256 × 64 | 40 | 0.01 ms | 0.53 ms |
| The whole sky from here | 200 × 100 (phone 96 × 50) | 30 (8) | 0.05 ms | 0.27 ms |
| Air in front of things | 32 × 32 × 32 over 32 km (phone 32 × 32 × 16) | 30 (8) | 0.04 ms | 0.11 ms |
| Light scattered many times | 32 × 32 | 20, in 64 directions | 0.07 ms | 0.12 ms |

All together 0.31 ms a picture at 1280 × 720. Seen from space the second table is mostly empty, so every dot follows its own ray instead: 0.5 ms in all. Shafts of light behind mountains need about 32 steps a dot, and raise it to 1.0 ms.

**Formulas worth copying:**

```
sky table, row for a height l above the horizon (radians), more rows near the horizon:
  v = 0.5 + 0.5 * sign(l) * sqrt(|l| / (pi/2))

table of light scattered many times:
  u = 0.5 + 0.5 * cos(angle of the Sun from straight up)      v = (h - ground) / (top - ground)
  many = second * 1 / (1 - f)      second: light after two scatterings; f: share that one more scattering passes on
  light added at a point = scatter * (reaches * shadow * phase + many) * sunlight
```

**Check values** (*ours*): of the sunlight that comes in, this much reaches the ground:

| Sun above the horizon | Way through the air | Red | Green | Blue |
|---|---|---|---|---|
| 90° | 100 km | .936 | .864 | .759 |
| 30° | 196 km | .876 | .747 | .577 |
| 5° | 706 km | .516 | .237 | .060 |
| 0° | 1,132 km | .069 | .0062 | .0000 |

**The five worlds here** (*ours*; `js/air.js`, per kilometre at the ground, red, green, blue). Earth's haze is the measured one of chapter 2; before, the website had the paper's:

| | Air ends at | Gas scatters | Haze scatters | Haze swallows | Down to 37% after (gas, haze) | Haze leans forward, g |
|---|---|---|---|---|---|---|
| Earth | 100 km | .0071 .01376 .0331 | .02078 .02499 .03252 | .0015 .00169 .00201 | 8 km, 1.5 km | three lobes |
| Mars | 80 km | .00002 .00005 .00013 | .0165 .0160 .0133 | .0005 .0011 .0040 | 11, 11 | .70 |
| Venus, above its clouds | 45 km | .0002 .0005 .0011 | .045 .043 .037 | .0004 .0012 .006 | 5, 4.4 | .72 |
| Titan | 620 km | .00006 .00011 .00019 | .0060 .0048 .0026 | .0002 .0016 .0052 | 95, 52 | .55 |
| Pluto | 220 km | .0000016 .0000026 .000005 | .00013 .00017 .00022 | 0 | 60, 48 | .84 |

The height after which 37% are left is called the scale height. Earth's gas and ozone (.002614 .001672 0) are averaged over what each screen colour covers, or land seen through air turns purple.

**What Star Citizen learned on the same way.** They began with ready-made tables and moved to following rays step by step, because fog and clouds can then be added to the same ray (SC 2019-08). Steps that grow with distance need fewer samples (SC 2020-02). Separate tables for gas and haze cured false colours, and a better layout of the tables cured a bright ring round the night side of planets (SC 2020-09). Ozone came in for blue skies and right twilight (SC 2020-09).

## 2. Haze as it was measured

The usual single formula for haze is wrong in two ways: its shape and its colour. This is what makes an ordinary game's sunset look false (Sky 13–16, 95, 102–109).

**The usual formulas** (Sky 64), as shares per unit of solid angle, θ being the angle by which light is turned:

```
gas            3/(16 pi) * (1 + cos^2)
Henyey-G.      (1 - g^2) / (4 pi (1 + g^2 - 2 g cos)^1.5)
Cornette-S.    3/(8 pi) * (1 - g^2)(1 + cos^2) / ((2 + g^2)(1 + g^2 - 2 g cos)^1.5)
```

For gas the formula is practically exact (Sky 75, 81). For haze no single lobe fits: near the Sun the error passes 16 times (Sky 95).

**What haze is made of** (Sky 84–100, 119–127):
- Two sizes of particles everywhere on Earth, after measurements of NASA's AERONET network. Small ones give a wide, weak, quite **blue** glow, and redden sunsets. Large ones give a sharp, white glow round the Sun.
- Sizes are spread evenly on a logarithmic scale round a mean radius. Sigma below is the geometric standard deviation.
- How strongly they bend and swallow light (complex refractive index): water-soluble 1.53 − 0.006i, mineral dust 1.53 − 0.0055i, sea salt 1.56 − 0.006i, water 1.33 − 0.0000001i, soot 1.53 − 0.43i. Lists: refractiveindex.info, Oxford's ARIA, OPAC through GEISA.
- With height, haze does not thin out by one simple rule, and small and large particles do so differently. They use a table per kind.

An example they fitted to one measurement, all of it water (Sky 126):

| | Mean radius, µm | Sigma | Weight |
|---|---|---|---|
| Small | 0.12 | 0.45 | 1 |
| Middle, three parts | 0.27, 0.71, 1.81 | 0.25, 0.22, 0.20 | 1, 0.74, 1 |
| Large | 4.0 | 0.55 | 1 |

**Ready to use: a clear day** (*ours*, `HAZE` in `js/air.js`). Worked out with Mie's equations from the particles Dubovik and others measured at NASA Goddard (2002, optical depth 0.10 at 440 nm), then fitted with three Henyey-Greenstein lobes, for red, green and blue:

| | Lobe 1, forward | Lobe 2, forward | Lobe 3, back |
|---|---|---|---|
| Share | .0930 .0697 .0446 | .8926 .9226 .9521 | .0144 .0077 .0032 |
| g | .9569 .9624 .9697 | .5466 .5718 .6154 | −.6358 −.6933 −.7623 |

It goes with scattering of .03066 .03829 .05356 per km at the ground, swallowing of .0015 .00169 .00201, and 1.5 km of scale height. Straight up that is an optical depth of .048 .060 .083.

**Two more traps:** the light of the Sun's own disc, of stars and on the land has to go through the same haze as the sky, all of it this time (.03216 .03998 .05557 per km, scattered and swallowed). And whoever paints distant land in the colour of the air above it gets a glaring streak below a low Sun: hills shade the air in front of them.

**A trap:** about a third of that light goes on nearly straight ahead (.32 .35 .39). If the method adds up light only along the line of sight, it is lost and twilight comes out too dark. Count it as not scattered at all (the delta-Eddington rule): scattering .02078 .02499 .03252, and shares .1372 .1068 .0735, .8415 .8814 .9211, .0212 .0118 .0053. Those are the values in the table of chapter 1.

**How well it works** (*ours*, 31 December 2026). `tests/sky.py` follows 40,000 rays of light for each of 76 directions through this very air, scattered up to 14 times, with the Sun 22, 8, 2 and 0° high. Hillaire's quick way with the values above is typically 9% off in brightness (worst tenth 25% and more, always near the Sun, always too dark) and 3% in red against green. With one lobe of g = 0.8 and grey haze it was 24 and 16%, and 10° above a low Sun it had only a seventh of the light. The numbers are in `tests/sky.json`.

**Check values** (*ours*): measured haze divided by one lobe with g = 0.8:

| Angle from the Sun | 0° | 1° | 5° | 10° | 20° | 45° | 90° | 135° | 180° |
|---|---|---|---|---|---|---|---|---|---|
| Red | 2.33 | 1.92 | .43 | .34 | .65 | 1.68 | 2.51 | 3.01 | 5.63 |
| Green | 2.33 | 1.81 | .38 | .36 | .70 | 1.69 | 2.39 | 2.71 | 4.85 |
| Blue | 2.36 | 1.64 | .37 | .42 | .80 | 1.65 | 2.14 | 2.30 | 3.90 |

So the usual formula is up to three times too bright 10° from the Sun, and two to five times too dark in the half of the sky opposite it.

**How GT7 makes its skies** (Sky 129–149): a program of its own that follows light in every wavelength, 20,000 lines, many computers at once. Sunlight outside the air after ASTM G173-03, the ground as measured spectra (sea, forest, desert, snow), air after the U.S. Standard Atmosphere of 1976, colours as eyes see them after CIE 2006. It was held against thousands of their own HDR photos from all over the world. They did not measure how much each improvement alone brings (Sky 148).

## 3. A ready-made sky for whoever stands on the ground

GT7 looks its sky up in tables made beforehand, because every circuit is near sea level: heights that differ by 300 m may be ignored (Sky 164). It is not made for flying. It costs next to nothing, so it suits phones and views from the ground.

- **One table per kind of weather**: directions × heights of the Sun. Clear and hazy 32 × 128 × 64, six grades of overcast 16 × 64 × 64, eight tables, 3.5 MiB (Sky 197–202). Format R11G11B10F; the smaller BC6H showed errors (Sky 166).
- **64 heights of the Sun**, 48 above the horizon and 16 down to 10° below it, then fading to a constant (Sky 172–177). Above the horizon they are spread by the length of the way through the air, which puts most of them near sunset:

```
d(i) = mix(way straight up, way along the horizon, i / 47)      the Sun's height is the one whose way is d(i)
```

- **Between the weathers** they mix by two numbers: haziness between clear and hazy, cloudiness between the grades of overcast (Sky 203–206). Clouds that turn the whole sky grey are part of these tables. Six grades were needed, because light changes fastest while the cover closes.

**Directions, more of them near the Sun and the horizon** (Sky 193). u and v run from 0 to 1. With the Sun high, the pole of the table is the Sun:

```
phi = u * pi
v <= .5       k = v / .5            w = .25 - .25 * (1 - k^2)
v <= .8       k = (v - .8) / .3     w = .25 + .25 * (1 - k^2)
otherwise     k = (v - .8) / .2     w = 1 - .5 * sqrt(1 - k^2)
edge  = pi/2 - atan(sin(pi/2 - phi) * tan(sun))             sun: the Sun's angle from straight up
theta = w <= .5 ? (w / .5) * edge : (w / .5 - 1) * (pi - edge) + edge      angle from the Sun
```

With the Sun low, the pole is straight up. The limit between the two is not given; their pictures show the second one at 3°, 1.5° and 0°:

```
K = min(.5, sun / pi)
v <= K        w = sqrt(K^2 - (v - K)^2)
otherwise     w = 1 - sqrt((1 - K)^2 - (v - K)^2)
theta = w * pi        phi = u^2 * pi + pi/2
```

**Check values** (*ours*): Sun high, v = .1 .25 .5 .65 .8 .9 gives w = .010 .063 .250 .438 .500 .567. Both rules rise from 0 to 1 without a jump.

## 4. Fog and distance

- Fog is the same air as the sky, stopped where something stands. Far away it has to end in exactly the colour of the sky (Sky 212).
- **Tables:** colour of the fog 32 × 32 × 64; light that is left 64 × 64, with u = (distance / farthest)^(1/3) and v = (angle / largest)^(1/2) (Sky 213–214).
- **Distance by a formula** instead of a third dimension (Sky 216). x is the distance and θ the angle, both from 0 to 1; a and p are fitted:

```
fog = table(direction) * (1 - exp(-a * theta^p * x)) / (1 - exp(-a * theta^p))
```

- **Two faults and their cure.** With the sky's own table, fog close by came out wrong, so fog has its own, for the low air under the clouds only (Sky 217–218). Under clouds it was too bright, so there is a second table without direct sunlight, mixed in by how much cloud stands in the way, kept in a coarse 3D grid. That gives shafts of light for free (Sky 219–222).
- **Star Citizen's ground fog** follows the same thinning with height as its air (SC 2019-09). In June 2026 they moved to a model of height above the local ground plus density: cheaper, seen farther, and it shades itself and the ground (SC 2026-06). Where gas clouds melted into the fog near the camera, a hard line stood for years at 600 m: plan that change from the start (SC 2024-02).

## 5. Clouds

### Seen from the ground: nearly free (GT7)

- **Shape:** the outline from a map, eaten away by noise (Sky 226–237; after Andrew Schneider's work for Guerrilla):

| What | Size | Covers | Notes |
|---|---|---|---|
| Map of cumulus | 256 × 256 | 240 × 240 km | From the weather, moved by the wind, finer in the middle |
| Large noise, Perlin and inverted Worley | 128³ | about 5 km | Its mean is zero, so more noise does not mean more cloud |
| The same noise again | | about 2 km | Filled a gap that could be seen |
| Small noise, Worley | 32³ | about 300 m | Several times larger than in nature, or it flickers |
| Drawn by hand: amount of cloud across, height up | 256 × 128 | | Four values: how high, share of large noise, share of middle noise, light from the sky |

- **Light kept apart from shape** (Sky 240–247): one picture of the whole sky from the middle of the world holds four values: how much shines through, distance, light from the Sun, light from the sky. It takes about six seconds to make, while its lighting changes with every picture. The old one stays on show and is faded over.
- **How a square picture covers half a sphere** (Sky 241), most dots near the horizon:

```
p = (u, v) - .5         phi = atan2(p.v, p.u)
R = .5 / cos(mod(phi + pi/4, pi/2) - pi/4)
theta = sqrt(length(p) / R) * pi/2          angle from straight up
```

- **Light scattered many times** is an approximation after Wrenninge and others 2013 (Sky 248). Shadows of far clouds come from a coarse 3D table filled first; without it light leaks through in the evening (Sky 249–252).
- **Cost** (Sky 255–258), a picture, averaged over a lap:

| | Size | One sample a dot spread over | Samples in the end | Without | With clouds |
|---|---|---|---|---|---|
| PlayStation 4 | 768² | 64 pictures | about 5 | 8.60 ms | 9.19 ms |
| PlayStation 5 | 1024² | 32 pictures | about 10 | 7.86 ms | 8.04 ms |

**Check value** (*ours*): the middle of the picture is straight up, all four edges are the horizon, half way out is 64° from straight up.

### Flown through: Star Citizen, in the order they did it

1. **One ray for everything.** Air, ground fog and clouds are added up along the same line of sight (SC 2019-08, 2020-08).
2. **Shape and light** (SC 2021-02): light scattered many times, light from the air around, lower brightness at the edges to bring out the shape, scattering that differs by colour. The right level of the noise is chosen at every step, and rays towards the Sun are shifted a little each time, both against flicker.
3. **The silver lining** comes from mixing forward and backward scattering well (SC 2021-08).
4. **Skipping empty space** was worked on for half a year with distance fields (SC 2021-02 to 2021-07).
5. **Clouds change the air around them** (SC 2021-09): clouds in shadow become whiter, and the ground under an overcast sky less hazy and blue.
6. **Working at lower resolution.** The hardest part: begun in 2020 and still going on in 2026 (SC 2020-03, 2026-10). What worked (SC 2026-08, 2026-09): how far old and new agree, instead of how fast things move, decides what may be kept; earlier results are held within the range of their neighbours; what blocks the view counts too. The helper picture shrank to a quarter by packing it. For thin air seen from far out, half and quarter size need their own filter (SC 2026-09).
7. **Cheaper steps** (SC 2026-10): fewer coefficients for shadows, stopping early once nearly nothing shines through and scaling up what was collected so far, leaving out the air where there is none.
8. **Light under a broken sky** (SC 2026-10): tables of skylight by **share of the sky that is covered**, and a map of that cover. One number, the typical width of a cloud, decides between a hazy even light (small clouds) and strong contrast between sun and shade (large ones). The same map is to steer the local temperature.

**Gas clouds in space** follow the same methods. A rough model is turned into a volume, made of smaller pieces because whole volumes need too much memory (SC 2019-02, 2019-04); a distance field over it tells the game where the surface is (SC 2019-01); they were to cost less than 2 ms on most graphics cards (SC 2019-06). They were redone with the shaping and light of the planet's clouds (SC 2025-03) and may be recoloured by density (SC 2026-06).

## 6. How bright things are

Measured on the spot by GT7's makers (Tone 32–38), in nits:

| By day | | At night or in a tunnel | |
|---|---|---|---|
| The Sun itself | more than 100,000,000 | Lamp in a tunnel, looked into | 20,000 |
| Top of a sunlit cloud | 34,000 | Red traffic light | 3,100 |
| Glacier in the Sun | 16,000 | Street lamp | 3,000 |
| Clear blue sky | 2,800 to 5,000 | Lamp over a footpath | 800 |
| Overcast sky, evening | 3,800 | Emergency exit sign | 130 |
| Paved road under it | 660 to 800 | Road under a lamp | 50 |
| Dark of a bush | 360 | White line in the dark; road in the dark | 25; 2 |
| Thatched roof | 220 to 350 | Pavement at night | 0.6 |
| Inside of a hut | 16 | City sky at night | 0.02 |

From a cloud's top to a city's night sky are about 21 steps (*ours*). Eyes judge contrast evenly only between about 2 and 200 nits (Tone 53). Below, noise in the eye hides it; above, the receptors saturate. Ordinary screens lie exactly in that range, which is why photographs on them look right (Tone 56).

## 7. Tone mapping: fitting light into a screen

GT7's makers want a **straight line for medium brightness**, above all else; only the darkest and brightest parts are bent (Tone 123, 129–137). Their first version bent red, green and blue each on its own. Strong colours then turned: brake lights went orange, and very bright colours ran towards cyan, magenta and yellow (Tone 169–171). The version for Gran Turismo 7 mixes that with one that keeps the hue.

**The curve** (Tone 146–147 and code), for one colour x, where 1 stands for 100 nits and P is the brightest the screen can show, in the same unit:

```
alpha = .25   mid = .538   linear = .444   toe = 1.28          k = (linear - 1) / (alpha - 1)
x < linear * P:   w = smoothstep(0, mid, x)      y = (1 - w) * mid * (x / mid)^toe + w * x
otherwise:        y = P * linear + P * k - P * k * exp(linear / k) * exp(-x / (k * P))
```

**All of it** (Tone 145–150), in the wide colours of BT.2020:

```
1. each    = curve(red), curve(green), curve(blue)
2. colour  = to ICtCp (one value for brightness, two for colour) of the picture; the same for "each"
3. fade    = 1 - smoothstep(.98, 1.16, brightness of the picture / brightness of P)
   kept    = from ICtCp of (brightness of "each", the picture's two colours * fade)
4. result  = min(.4 * each + .6 * kept, P)
```

- **Ordinary screens:** P = 2.5, that is 250 nits for white; divide the result by 2.5, then apply the sRGB curve. **HDR screens:** only P changes, from 2.5 to 100 (10,000 nits).
- 60% of the result keeps the hue; the rest is let turn on purpose, because a little of it looks like a camera (Tone 139, and the code). They tried mixing in ICtCp as well and liked red, green and blue better (Tone 150). Jzazbz works as an alternative to ICtCp and is more even in strong blues (Tone 142–144).
- **As a table:** 32³ with every axis bent by the fourth power shows less banding than 64³ evenly spaced (Tone 173–174).

**Check values** (*ours*, from the makers' own code). Colours in BT.2020, 1 = 100 nits. For ordinary screens the result is already divided by 2.5:

| In | Ordinary screen | HDR, 1,000 nits | HDR, 4,000 nits |
|---|---|---|---|
| .5 1.23 .75 | .1996 .4907 .2996 | .4998 1.2300 .7500 | .4998 1.2300 .7500 |
| 12.3 34.3 56.9 | 1 1 1 | 10 10 10 | 11.3542 30.0720 40 |
| 1504.7 64.51 .5 | 1 1 .7388 | 10 10 6.7067 | 40 40 23.8477 |

| Grey, nits in | 1 | 5 | 10 | 20 | 50 to 100 | 200 | 400 | 1,000 | 5,000 |
|---|---|---|---|---|---|---|---|---|---|
| Out, ordinary | 0.3 | 2.6 | 6.6 | 16.7 | the same | 181.7 | 250 | 250 | 250 |
| Out, HDR 1,000 | 0.3 | 2.6 | 6.6 | 16.7 | the same | 200 | 400 | 835 | 1,000 |
| Out, HDR 4,000 | 0.3 | 2.6 | 6.6 | 16.7 | the same | 200 | 400 | 1,000 | 3,742 |

**In this project** (*ours*): white paper in the Sun is 1. It goes in as 2.9 (290 nits) in the look "Natural", and as 2.3 in the view from the ground. Mars hardly changes; evenings gain most. It stands in `js/shaders.js` (`GT7`).

**Others, for comparison** (Tone 107–120): ACES 1.3 and 2.0 (film, heavy), AgX (Blender, soft and pale), Khronos PBR Neutral (for shops). GT7's makers say only that each has a character of its own (Tone 163).

## 8. Eyes that adapt, white balance and glare

**Two speeds** (Tone 195–209). What games solve with hand-made limits for every place is really an eye that is slow, or at its end. So they imitate it, with one set of values for the whole game (Tone 220):

| | Stands for | Range | Time |
|---|---|---|---|
| Quick | Pupil and nerves | 3 to 5 steps | a few seconds |
| Slow | Sensitivity of the receptors | 12 steps | tens of minutes |

The slow one sets the limits between which the quick one may move. By day the quick one always wants it darker and hits its limit, so noon stays a little glaring. At dusk the slow one lags behind and evenings look dark; dawn at the same height of the Sun looks brighter than dusk. Without any rule for it, a night stays dark and snow stays blinding.

How far light swings: noon to midnight about 16 steps, sun to storm 6, a tunnel up to 10 (Tone 189).

**What is measured** (Tone 210–211): never the picture alone, because it swings with every turn of the head. They mix five things with fixed shares: the picture, stored light around the camera, brightness of the sky, sunlight, and how much sky can be seen from here. Star Citizen came to the same: a meter for the light that **arrives**, not for what comes back, tells a white room in the dark from a dark room in the light (SC 2019-09).

**White balance** works the same way with the colour of light, towards daylight (D65), within the limits real cameras have. Colours are mixed as Yxy, weighted by brightness; a faint invented lamp steadies it at night (Tone 222).

**Glare** (Tone 182–187): the pattern light makes at a round opening (Fraunhofer diffraction). A bright scene means a small opening and wide glare, a dark one little. Built from several blurred copies of ever smaller size, for ten openings with 24 values each, set by hand. On HDR screens glare has to be narrower, since the screen itself can dazzle. For scale (*ours*): the first dark ring for green light, 1.22 × wavelength × F-number, lies at 2.7 µm for F4 and 14.8 µm for F22.

**The order of things** (Tone 223): picture in linear light → glare → tone mapping → colours of the screen. The next picture's exposure comes from this one, together with the four other meters.

## 9. HDR screens

From ten years of work and a trial screen that reaches more than 10,000 nits over its whole area (HDR 42, 77–92):

- **HDR is contrast, not a brighter picture** (HDR 8). The gain shows first in the dark parts: they no longer have to be crushed to make room (HDR 74).
- Keep the picture in 16 bit floating point all the way: at least 65,536 nits, 120 dB (HDR 82). Most televisions reach about 1,000 nits in 2026, the best mostly under 5,000; first ones promise 10,000 (HDR 83–84).
- On their very bright screen, automatic exposure, added contrast and effects were no longer needed, and tended to look wrong. Habits from ordinary screens have to be dropped (HDR 88).
- Great brightness in the middle of the picture tires and makes people look away. Near the edge it makes a scene feel real (HDR 91–92).
- Materials gain most: metal and polish look like themselves, and a full HD picture looks sharper than it is (HDR 87).
- **What a screen tells the game:** darkest value, brightest over the whole area, brightest in a small window (HDR 17–19, Tone 96). Screens report anything between 357 and 5,436 nits (Tone 96). Offer a page to set it, with the bright patch at 10% of the picture and a background of 1 nit rather than black, or televisions switch their backlight off (HDR 18).

## 10. Materials

### The model everybody uses

Diffuse part plus mirror-like part, after Disney's "principled" model of 2012 with GGX for the shine. Used by GT7 (Rays 60, Ground 12–17), Unreal, Blender and this project. With roughness from 0 to 1 and n, l, v, h for the normal, the light, the eye and the half-way direction:

```
a = max(.001, roughness^2)
D = a^2 / (pi * ((n.h)^2 * (a^2 - 1) + 1)^2)                      how many tiny mirrors point the right way
G = G1(l) * G1(v)      G1(x) = 2 (n.x) / ((n.x) + sqrt(a^2 + (1 - a^2) (n.x)^2))      how many are hidden
F = f0 + (1 - f0) * (1 - v.h)^5                                    more reflection at a flat angle
shine = D * F * G / (4 (n.l) (n.v))
one random direction:  phi = 2 pi r1    cos = sqrt((1 - r2) / (1 + (a^2 - 1) r2))    chance = D * (n.h) / (4 (v.h))
```

(Facets 60–65, 72, 103–109, 128; Ground 36; Paint 34.) It counts light that bounces once. Rough metal comes out too dark, and needs a correction for the rest (Facets 62). **Check** (*ours*): D × (n.h) over the half sphere gives 1 for a of .05, .25 and 1, and the sampling rule gives the same spread.

### Real paint

Two instruments: one exact in colour with few angles (X-Rite MA-T12), one with 32,400 directions but weak colour (Synopsys Mini-Diff V2). The first corrects the colours of the second (Paint 124–136). A renderer that can be run backwards (Mitsuba 3) then finds the four values that matter: base colour, metallic, roughness, clear coat. First the last three from brightness alone, then all with colour; simple squared error worked better than clever measures of colour (Paint 34, 149–155). About 20 seconds to a minute on a notebook (Paint 159).

What came out, as a feeling for the size of numbers (Paint 165–172):

| Sample | Metallic | Roughness | Clear coat | Base colour |
|---|---|---|---|---|
| Light blue metallic sample (`chm_light_blue` of the RGL-EPFL collection) | .87 | 0 | 1 | 149 164 176 |
| Pink acrylic felt (same collection) | .18 | .63 | 0 | 185 19 99 |
| Plain red car paint | .70 | .89 | .43 | 208 −99 −28 |
| Metallic red car paint | .85 | .55 | .57 | 129 −54 −8 |

Negative numbers: car paints are stronger than an ordinary screen can show. Work in a wide colour space, and only narrow it down at the end (Paint 170, Tone 23).

**Two layers with one ray** (Render 55–56): flakes below, clear coat on top, sampled in turns like the squares of a chessboard, swapped with every picture, and the gaps filled for each layer on its own.

### Spacecraft: measured by NASA

How much of the sunlight each surface takes in (Coatings, pages 7–16; every value here compared with the scanned page). **Base brightness = 1 − this value.** NASA's document, free to use.

| White paints | Takes in | Metals and foils | Takes in | Black, anodised, solar cells | Takes in |
|---|---|---|---|---|---|
| Z-93 | .17 | Silver, evaporated | .04 | Chemglaze Z306 | .96 |
| S-13G | .20 | Aluminium, evaporated | .08 | 3M Black Velvet | .97 |
| Goddard NS43-C | .20 | Aluminium, polished | .16 | Black anodised aluminium | .65 to .86 |
| Hughson A-276 | .26 | Gold, evaporated | .19 | Clear anodised aluminium | .27 to .35 |
| the same after 1,036 hours of Sun | .44 | Gold, plated | .23 | Gold anodised aluminium | .48 |
| Hughson Z-202 | .25 | Copper, polished | .30 | Blue anodised aluminium | .53 to .67 |
| the same after 1,000 hours | .40 | Stainless steel, polished | .42 | Solar cells | .75 to .91 |
| Tedlar, white plastic | .39 | Stainless steel, sandblasted | .58 | | |
| | | Titanium, evaporated | .52 | | |

| Films with metal behind | Takes in | | Takes in |
|---|---|---|---|
| Kapton on aluminium, 0.006 mm (0.25 mil) | .31 | Teflon on aluminium, 0.05 mm | .08 |
| 0.013 mm (0.5 mil) | .34 | Teflon on silver, 0.05 mm | .08 |
| 0.025 mm (1 mil) | .38 | Teflon on gold, 0.025 mm | .22 |
| 0.05 mm (2 mil) | .41 | Mylar on aluminium, 0.006 mm | .15 |
| 0.13 mm (5 mil) | .46 | Skylab's orange sunshade | .51, after 2,400 hours .65 |

What looks like gold on many probes is Kapton over aluminium: the film swallows blue, the metal shines. For the model (*ours*): metallic 1, a base colour strong in red and weak in blue with a mean of about .6, low roughness, crinkles. White paint darkens in sunlight, which the two pairs above show. From page 17 on the report has curves by wavelength, for exact colours.

### Aircraft in Flight Simulator, as a checklist

From the FS docs, "FlightSim material parameters" and "Airframe textures": pearl effect (shift, range, brightness of colour), decals with a separate share for colour, roughness, metal, occlusion, normal and glow, clear coat with its own roughness and bumps, varnish over carbon fibre, glass with thickness in millimetres, rainbow film with a smallest and largest thickness, fine scratches, wiper marks, raindrops, insects, ice with areas that are blown or melted free, rooms painted behind windows. Texture memory: 150 MB for a small aircraft, 600 MB for a large one. The whole body on one sheet of 2,048 dots, details as decals. Shape is better spent on geometry than on bump pictures, except rivets and grain.

### Bumps that disappear with distance

When bumps get smaller than a dot, their average normal gets shorter. Its length N (up to 1) says how much duller the surface has to look, or it sparkles and flickers ([Toksvig 2004](https://developer.download.nvidia.com/whitepapers/2006/Mipmapping_Normal_Maps.pdf), equation 6):

```
factor = N / (N + s (1 - N))        s: exponent of the older shine formula, about 2 / a^2 - 2        new s = factor * s
```

**Check** (*ours*): s = 100 becomes 50 at N = .99, 16 at .95 and 8 at .9.

### Star Citizen

One material with layers for all ships and shaders for wear (SC 2022-01, 2023-02); shared palettes that recolour any object instead of copies (SC 2019-07). Small detail is blended and scaled so that it follows the large shapes (SC 2019-04). Distant ground takes the colour of its plants, so that woods do not pop up on approach (SC 2019-09).

## 11. Rough ground at any distance

Gravel and grass look wrong with ordinary bump pictures: too dark far away, too little shade, highlights in the wrong place (Ground 62–64). Real relief in the shader (parallax mapping) was too slow, failed for grass and disappeared with distance (Ground 76).

**Their way** (Ground 78–95): build a real 3D model of a piece of ground. Measure on it, with light and eye at many angles, how the visible part changes. Put simple formulas for that into the shader:

1. **The flatter the view,** the more the normal leans towards the eye, the lower the roughness, and the less the corners are dark (ambient occlusion goes up). At a flat angle one sees only the tops. The curves are shown but not given as numbers; measure your own (Ground 85–89).
2. **Shade between the stones,** from the bump picture and a picture of the dark corners (AO):

```
light = clamp(dot(N, L) - alpha * (1 - AO) + .5,  0, 1)          alpha: strength, a constant
```

   Kept as straight as possible so that averaging over distance still gives the right result (Ground 95).
3. **Lean the normal for the diffuse part only.** Highlights keep the original one, and are weakened instead; otherwise they move to the wrong place (Render 190–191).
4. **Light from the side on grass:** lift the cosine, as if blades were small cylinders (Render 192–193).

**Check values** (*ours*, alpha = 1): N·L = 0, .25, .5, 1 gives .5 .75 1 1 for AO = 1, and 0 .15 .4 .9 for AO = .4. A flat piece facing sideways is therefore still half lit; multiply with the usual cosine.

For the Moon, sand and lava here: same method, with a model of our own to measure.

## 12. Ground from orbit to your feet

### Flight Simulator: real data, filled in by rules

- **Size of the task** (Earth 11): 510 million km², 2 million towns, 1.5 billion buildings, 37,000 airports, more than 2 petabytes of photos.
- **Squares:** a tree of squares in Mercator, as in Bing Maps (Earth 18). Not ideal, but nearly all data comes that way. At the equator (*ours*): level 13 is 4.9 km wide, 15 1.2 km, 19 76 m, 20 38 m with 15 cm a dot.
- **What is asked for** depends on the size on the screen and on the measured speed of the connection (Earth 20, 69). Hardware is served by one factor on that choice. What is drawn is the best that has arrived; a square may borrow its parent's picture.
- **Cutting:** a square may be replaced in part. For heights there are 15 ready-made sets of triangles, one for each way of leaving out quarters (Earth 21–24). Cracks are hidden by skirts whose length follows the slope (Earth 25).
- **Pieces with a state** (Earth 27–35): each square consists of pieces (heights, photo, water, plants ...). A piece is *asked for, being prepared, ready* or *failed*, knows its version and what it depends on. A change prepares a new version beside the old one, swaps it in when ready, and wakes whatever depends on it. This is what let them answer every new wish: palms on the Bahamas, trees that don't float, water that is flat.
- **Shapes instead of dots** (Earth 58–66): roads, lakes, runways and changed ground are lines and outlines, drawn into a picture for each square. The original data is never touched. From an outline the graphics card makes a picture of **distance to the edge**, which steers soft borders, foam, flow and flattening:

```
heights = mix(real heights, wanted heights, by distance to the edge)
inside of any outline: draw a fan of triangles into the stencil, +1 clockwise, -1 the other way; border: push each edge out, keep the smallest value
```

- **Drawn on the ground, packed at once** (Earth 57): runways and the like go into pictures packed on the graphics card as BC2 (alpha unchanged, good for flags) and BC3. Colours as YCoCg with brightness in green, or grey turns purple.
- **Fine ground** (Earth 84): the shader decides from the photo what the ground is (dirt, asphalt, grass) and adds matching detail near, in the middle and far. Grass takes the photo's colour.
- **Trees** (Earth 72–74): 23 million made, 6.3 million in view. Where they stand was learned from photos beforehand. Spread by a **Halton sequence**, which is even at any number, so density can be turned while drawing. Kind by climate rules, foot on the heights, **colour from the photo**, so they melt into it far away. One point per tree, drawn as pictures taken from all sides ([octahedral impostors](https://shaderbits.com/blog/octahedral-impostors)), one call per kind and square. Squares of level 13 and 15 only.

```
Halton: point i = (h(i, 2), h(i, 3))      h(i, b): write i in base b, mirror the digits behind the point (i = 6: 110 -> 0.011 = 3/8)
```

- **What to do on the graphics card and what beforehand** (Earth 68): rules that change often run live and apply to the whole Earth at once; what needs far more data or time is worked out before.
- **Which plants grow where** (FS docs, biomes): a rule is a name, plants per hectare, a list of kinds with their share and tint, and the ecoregions (846 of them, [RESOLVE 2017](https://ecoregions.appspot.com)) or one of 20 types of natural vegetation it applies to.

### Star Citizen: invented planets

- Planets follow maps of climate, and since 2024 of geology and soil for each spot. Things are scattered by physical rules, without a line between "small" and "large" (SC 2024-08).
- Ground made on the graphics card, with its finished mixture of materials **kept instead of mixed again** (SC 2024-06, 2024-08). Packing it while running came next (SC 2025-03). Things on it are placed by the graphics card too, with flat pictures far away (SC 2026-05).
- Positions of ground points are counted within each piece, for exactness and speed (SC 2022-11). Working out the solid ground for physics became 30 to 50% faster by doing two of its jobs side by side (SC 2018-11).
- Particles follow temperature, wind and moisture instead of painted maps, which had made them pop when squares changed (SC 2019-04).

### Triangles that grow finer smoothly (Intel)

Each edge of a coarse model carries a triangle that can be halved again and again, without cracks, entirely on the graphics card; a small tree keeps track of free memory. Whole planets from very coarse models, in less than 0.2 ms on a console (Trees, abstract).

### Simplifying hills (GT7)

Decide first where triangles may go: those that face away from every place a viewer can stand, and those hidden behind others. Test it from many such places and add up. Roads and their surroundings are untouchable, what can be seen gives way only reluctantly, and **ridges against the sky are untouchable too**, or mountains lose their outline (Hills 9–41).

## 13. Shadows

Three kinds together (Earth 79):

| For | How |
|---|---|
| The aircraft and what is near | Shadow maps in slices; the first one fits exactly round the aircraft |
| Mountains | Heights seen from above, 300 × 300 km, and a ray through them towards the Sun |
| Tiny things | A ray through the finished picture |

Star Citizen does the mountains the same way, with several such maps, one coarser than the other (SC 2019-10, 2019-11). Banding showed on ground under thin fog with a low Sun, until the values in the map were packed better (SC 2026-09).

## 14. Reflections and bounced light

**GT7 on a PlayStation 5** (Rays 56–91, Render 13–59, Ground 28–54), for replays and photos, not while racing:

1. Draw as always, without the reflected surroundings. Keep normal, roughness and strength of shine.
2. One ray for each dot of a picture of 1920 × 1080, a quarter of the final 3840 × 2160. Direction by the rule in chapter 10 with blue noise.
3. Where it hits, light the spot as in ordinary drawing. No second bounce: the light stored there already holds it.
4. Clean up in four stages: borrow from neighbours, weighted by how well their ray fits here; mix with earlier pictures (two ways of finding the old place: by movement for rough surfaces, by the length of the ray for smooth ones); blur along edges of brightness, normal and depth; then a second smoothing over time of its own, which "dramatically stabilized" the picture (Rays 88).
5. Enlarge with the depth as a guide, multiply by the strength of shine, add.

```
borrowed = sum(colour_i * w_i) / sum(w_i)          w_i = shine here for their ray / chance of their ray
old counts by  exp(-scale * |old - mean of now| / sqrt(spread of old))        thrown away if outside the range of now
```

Weak spots: see-through things are left out or drawn as a pattern of dots; flat pictures of plants become crossed boards (Render 50–52). Hits are stored first and lit later, sorted by material, or every one of them pays for the most complicated material in the scene (Render 54).

**Star Citizen's bounced light** (SC 2023-06 to 2024-08): probes across the screen, smoothed over time; for glass and particles a dense, coarse grid in the view plus a sparser, finer one in space; first for rough, later for glossy surfaces; fewer rays by spreading them over time and neighbours.

## 15. Water

- **Two layers** (SC 2019-02, 2023-02 to 2024-03): large waves everywhere, worked out at once for a repeating square (FFT), the same ones that ships float on; and ripples worked out only where something touched the water, at several scales. Such a patch starts with the touch, sleeps when calm, crosses its borders, and their number is limited.
- Light that shines through the crest makes waves look like water (SC 2020-04).
- Flight Simulator draws water on the triangles of the ground, with flow and foam from the slope of the distance to the shore, and a mask drawn by hand where photo and water should melt (Earth 61). Lakes have to be flattened, less strongly where real heights disagree, or shores jump as squares change (Earth 63).

Neither gives numbers for waves.

## 16. Weather as a description

Flight Simulator describes weather in a small file (FS docs, "Weather XML (WPR file) properties"). It is the model for `docs/PLAN.md`, steps 4 and 11:

| Part | Values |
|---|---|
| Whole | Pressure at sea level 50,000 to 130,000 Pa, temperature in kelvin, haze (1 is normal, more is less clear), rain, snow or hail with 0 to 100 mm an hour, snow on the ground 0 to 4 m, thunder 0 to 1, heights above ground or above the sea |
| Any number of cloud layers | Bottom and top in metres, density 0 to 1, scatter 0 to 1 |
| Any number of wind layers | Height in metres, direction in degrees, speed in knots, gusts (length, pause, speed, angle) |
| Storms, still marked as experimental | Place and radius of a cell, a fiercer core, a hurricane |

Their live weather comes from meteoblue: 250 million cells with 60 layers ([meteoblue](https://business.meteoblue.com/articles/microsoft-flight-simulator-partnership-meteoblue)). Animals are placed after the open database [GBIF](https://www.gbif.org) (Xbox Wire, September 2024).

## 17. Far and near in one picture

**How exact numbers are** (*ours*): the smallest step a number can take at that distance:

| Distance from zero | 32 bit | 64 bit |
|---|---|---|
| Radius of the Earth | 0.5 m | 1 millionth of a mm |
| Moon | 32 m | 0.00006 mm |
| Sun | 16 km | 0.03 mm |
| Neptune | 520 km | 1 mm |
| Voyager 1, 170 times the distance to the Sun | 2,100 km | 4 mm |
| 1 light year | 1 million km | 2 m |

So 64 bit is enough for the whole solar system down to a few millimetres, 32 bit not even for the Earth. Graphics cards work in 32 bit. All three therefore do the same: subtract in 64 bit first, and hand over only the difference to the camera.

- **Flight Simulator, "anchor space"** (Earth 70–71): zero is the camera, up is away from the Earth, the other two axes are carried on from the last picture. Depth stored the other way round (far = 0).
- **Gaia Sky** (Gaia, 3.2): the camera never moves, the universe does. The matrix for each object is worked out on the processor with as many digits as needed. A model at the distance of the Sun shook badly without it.
- **OpenSpace** (Open, 4.1 and 4.2.4): whatever is being looked at is zero. Speed of every movement grows with the distance to it, from metres a second to millions of light years a second. Close to a world the camera turns with it.
- **Stars** (Gaia, 3.1): sorted by true brightness, not by distance. The brightest fill the first box; when it is full, each of its eight parts takes the next ones. So bright stars are there from afar. Boxes appear by their angle, faded in over a small range. 601 million stars that way.
- **Time** as seconds since the year 2000 in 64 bit (Open, 4.2.4). By our sum that is good to about a ten-millionth of a second today, and so are the days since then that are used here.

**Flying close to the speed of light** (Gaia, equation 2), if it is ever wanted: directions crowd towards the front, cos θ' = (cos θ + β) / (1 + β cos θ), β being the share of light speed. Even at half of it the effect is small.

## 18. Black holes

`js/hole.js` and `BENT` in `js/shaders.js` hold the equations of the paper behind *Interstellar* (Hole): the camera's frame (A.2, A.3), what stays constant along each ray (b and q), the edge of the shadow (A.7, A.8), and how colour and brightness shift. The film followed bundles of rays for hours a picture; here the rays are followed on the graphics card and kept in a table of 464 × 512 (208 × 192 while moving), made again only when distance or height of the camera changes. The equations are free to use. The name Gargantua and the look of the film belong to the studios (`docs/DATA-GUIDE.md`).

## 19. Sound

- **Engines without recordings** (Sound 45–61): pulses at the exhaust in step with the crankshaft, a delay for each cylinder as the pipes have it, then echo and resonance in the exhaust system. Steered by revolutions and throttle alone. About 0.2 MB a sound, for 1 to 16 cylinders. Weak at copying one certain car, and heavy on the processor. For invented craft it fits well.
- **Three ways to place sound** (Sound 76): your own engine, music and buttons in ordinary channels, since the all-round format blurred them; most other sounds in third order Ambisonics; single exact ones, such as raindrops, as objects.
- **Echo from walls** with its own direction and change of pitch is there to make places feel real (Sound 77).

How sound is handled here: `docs/PLAN.md`, "Sound".

## 20. Speed and loading

- **A picture's time:** 16.7 ms at 60 a second, 8.3 at 120, 4.2 at 240. GT7's typical one takes 8 to 9 ms (Sky 258).
- **Work that need not be new in every picture** goes in the background and is faded over (clouds, chapter 5). Lighting stays live, results are double-buffered, tiles of 8 × 8 dots match how graphics cards work.
- **What cannot be seen:** GT7 works out beforehand what is visible from each spot of a track, and now keeps it in a tiny neural network. Gain: 0.1 to 0.3 ms on average on the processor (Culling 163–169). Not for a world where one can stand anywhere.
- **Streaming:** Flight Simulator 2024 loads nearly everything while flying. About 50 GB lie on the disk (GamesBeat, November 2024), with a store that is written over when full, and coarse versions until one comes close ([Xbox Wire](https://news.xbox.com/en-us/2024/09/19/microsoft-flight-simulator-2024-preview/), September 2024).
- **Star Citizen's advice, read between the lines** (*ours*): most reports of 2020 to 2023 are about moving everything to a new way of talking to the graphics card. Choosing the engine well at the start saves years.

## 21. Ways of working

- **No touching up.** GT7 puts measured light and measured materials in. If the result looks wrong, the method is mended, not the number (Tone 16). They held every sky against thousands of their own HDR photos (Render 119).
- **Fewer special cases, calmer look.** One set of values for exposure in the whole game replaced settings per place, and objects no longer had to be tuned against each other (Tone 220–221).
- **Making data again only where needed** (USD 27–36): every step is a program that gives the same result for the same input. Its fingerprint is that of its input, its settings and the program itself. If anyone has made it before, the result is fetched. Steps and what they depend on stand in a readable file.
- **Settings in layers** (USD 38–62, 91): defaults by the engineer, over them the track, over them the artist, all in USD, none of it overwriting the other. They moved over bit by bit, with the old way still working.
- **Real places first** (GT7's talks on making tracks, CEDEC 2022): measured by drone to 2 to 4 cm. Invented places get a real location, a purpose for each building, a rough count of cars and visitors.
- **Expect bad data** (Earth 13, 16): photos with clouds, missing pieces, different seasons side by side. A system for the Earth must bear wrong and changing data and let anything be replaced later.
- **Do not break other people's work** when the data underneath changes (Earth 15).

## 22. The line between day and night, seen from space

*Ours*, 31 December 2026, after the owner had asked why the band of sunset shows on clouds only and looks exaggerated. It is the measure for step 2 of `docs/PLAN.md`.

**What was compared.** The Japanese weather satellite Himawari-9 stands 35,786 km above 0° N 140.7° E and measures the light of the whole disc every ten minutes. Its raw numbers are reflectance: 1 is white paper facing the Sun, the same unit as in our picture. Three pictures (15 November 2026 at 09:00 and 21:00 UTC, 22 September 2026 at 09:00) against ours, from the same place at the same minute, on High, taken before any look is applied. Only dots with the satellite more than 45° above their horizon. The satellite's picture is averaged to 12 km; ours has a dot every 25 km.

| Sun above the horizon | Clouds, satellite: brightness, red/blue | Clouds, ours | Sea and air, satellite | Sea and air, ours |
|---|---|---|---|---|
| 20 to 25° | .374, 1.00 | .372, 1.02 | .053, .67 | .030, .59 |
| 12 to 15° | .193, .98 | .259, 1.01 | .032, .46 | .015, .40 |
| 8 to 10° | .114, .98 | .356, 1.21 | .023, .40 | .010, .32 |
| 4 to 6° | .059, .93 | .269, 1.66 | .014, .42 | .007, .35 |
| 2 to 3° | .035, 1.02 | .249, 2.30 | .009, .50 | .004, .46 |
| 1 to 2° | .026, .93 | .203, 2.87 | .006, .44 | .003, .34 |
| 0 to 1° | .019, .71 | .130, 4.12 | .003, .32 | .002, .34 |
| −1 to 0° | .013, .66 | .082, 6.71 | .002, .26 | .001, .33 |

Clouds: the brightest 5% of all dots. Sea and air: the darkest 5%. Red/blue: 1 is white, above 1.3 looks warm.

- **Seen from above, clouds near the evening line are 5 to 8 times too bright in our picture.** Of the brighter half of the dots with the Sun 0 to 6° high, 0 to 2% are warm on all three satellite pictures, and 99 to 100% in ours. By day, with the Sun above 20°, clouds are right.
- **The air above the sea glows about half as strongly as it should.**
- **The satellite does see warm light:** on the sides of high clouds that face the Sun, in small spots. At 2 km a dot the reddest hundredth reaches a red/blue of 1.5 to 1.7. The clouds as a whole turn grey, then bluish, and go dark.
- **Bare ground** (inland Australia, darker 40% of the dots) does not turn orange either: red/blue .61 with the Sun at 12°, .55 at 3°, .58 at 0.5°.

**Why.** The air is calculated (chapters 1 and 2), and that part is right. Two numbers on top of it were set by eye: `SIDES` = .74 in `js/shaders.js` treats every cloud as if three quarters of it faced a Sun at the horizon, tuned against one astronaut's photo; `clear` = .36 in `js/worlds.js` leaves only 36% of the air's glow straight below, so that the ground looks crisp. The check with `tests/sky.py` had only looked at the sky from the ground.

**Why level ground does not glow.** Light on level ground, worked out with the same air by following rays (`tests/sky.py`, 14 bounces):

| Sun above the horizon | Straight from the Sun | From the whole sky | Share of the sky | Red/blue of both together |
|---|---|---|---|---|
| 60° | .692 | .088 | 11% | 1.06 |
| 20° | .196 | .062 | 24% | 1.13 |
| 5° | .013 | .029 | 69% | .93 |
| 1° | .000 | .011 | 99% | .58 |

So at sunset nearly all light on level ground is the bluish light of the sky, and only what stands upright towards the Sun turns red. This is also why shadows, bounced light and reflections have to know the sky first.

**From close by it looks different,** and both have to come out of one calculation. From the Space Station, about 400 km up and looking along the horizon, the air itself glows: "Deep oranges and yellows are visible in the troposphere", then "pink to white", then blue (NASA, photo ISS023-E-057948). Looking down across the line: "The highest cloud tops have a reddish glow from the direct light of the setting sun while lower clouds are in twilight" (NASA, photo ISS027-E-012224).

**The band is real, and it depends on where one stands** (added the same day, after the owner had said: "That's just one source. Use multiple for reference and from different angles and distances. The sunset band does exist"). The table above looks almost straight down. The same satellite, the same evening, later:

| Himawari-9, 15 November 2026 | Sun | Line seen from | Bright dots, red/blue | Warm among the brighter half |
|---|---|---|---|---|
| 09:00 UTC | 1 to 2° above | above 45° | .93 | 2% |
| 13:00 UTC | 1 to 2° above | 14° above its horizon | 1.08 | 2% |
| 13:00 UTC | 1 to 2° below | 17° | 1.54 | 29% |
| 13:00 UTC | 2 to 4° below | 18° | 2.15 | 69% |

So looking along the line towards the Sun, through much more air, the band is there, just past the line, and it is dim: a camera set for the day does not show it, one set for the evening does.

| Seen from | Reference (NASA) | What it shows |
|---|---|---|
| The way to the Moon, tens of thousands of km | [art002e000190](https://images.nasa.gov/details/art002e000190), Artemis II, April 2026 | A soft grey edge into the dark, hardly any colour |
| The Moon, 400,000 km | [art002e009286](https://images.nasa.gov/details/art002e009286), Artemis II; [as17-152-23274](https://images.nasa.gov/details/as17-152-23274), Apollo 17 | A white and blue crescent |
| Space Station, towards the Sun | [iss068e068975](https://images.nasa.gov/details/iss068e068975), 2023; [iss071e439624](https://images.nasa.gov/details/iss071e439624), 2024 | **The band at its strongest:** wide, orange to brown, from the bright horizon into the dark |
| Space Station, across the line | [iss059e025207](https://images.nasa.gov/details/iss059e025207), 2019; [iss027e012224](https://images.nasa.gov/details/iss027e012224), 2011 | Clouds near the line glow orange, the sea beside them is dark blue |
| Space Station, straight down | [iss069e030924](https://images.nasa.gov/details/iss069e030924), 2023; [iss072e742575](https://images.nasa.gov/details/iss072e742575), 2025 | Pink and cream sides of clouds, long shadows, blue sea |
| Space Station, edge on | [iss023e057948](https://images.nasa.gov/details/iss023e057948), 2010; [iss074e0046371](https://images.nasa.gov/details/iss074e0046371), 2026 | The air in layers: orange, white, blue |
| Space Shuttle, towards the Sun | [sts093-708-037](https://images.nasa.gov/details/sts093-708-037), 1999 | Sea and low clouds red and gold in the glitter of the Sun |

Photographs are not measurements: exposure and white balance are unknown, so they say what is where and which colour comes next to which. Numbers come from the satellite and from the rays. Still missing: films of a whole orbit, photographs from aeroplanes and high balloons, and a second weather satellite.

**Clouds.** The owner also noticed how much sharper the real ones are. Himawari: 0.5 km a dot in red, 1 km in blue and green, 2 km at night. Our film: 1536 dots round the Earth, 26 km a dot at the equator. Its source, NOAA's GMGSI, has about 8 km.

**To do it again.** Free of restrictions, with credit to JMA and NOAA ([terms](https://registry.opendata.aws/noaa-himawari/): "NOAA has rights to distribute this data freely and openly to the public"; changed pictures may not be called original):

- `https://noaa-himawari9.s3.amazonaws.com/AHI-L1b-FLDK/2026/11/15/0900/HS_H09_20261115_0900_B01_FLDK_R10_S0110.DAT.bz2`, ten strips `S0110` to `S1010`; bands `B01` (blue, .47 µm) and `B02` (green, .51) in `R10` (1 km), `B03` (red, .64) in `R05` (0.5 km). About 280 MB for one moment.
- Each file starts with eleven blocks; byte 0 of a block is its number, bytes 1 and 2 its length (little-endian). From byte 3 on: block 2 holds bits, columns, lines (three 16-bit numbers); block 3 the longitude (double), CFAC, LFAC (32-bit), COFF, LOFF (float); block 5 band, wavelength, valid bits, mark for errors, mark for outside (`<HdHHH`), then as doubles gain, constant and c, then a time, and the newer gain and constant, which count if they are above 0; block 7 the strip's first line (16-bit, after two bytes). Then the picture as 16-bit numbers. Reflectance = (number × gain + constant) × c.
- To screen colours (linear sRGB): red = 1.1619 R + .1542 G − .2168 B, green = −.0271 R + .8749 G + .1295 B, blue = −.0202 R − .1103 G + 1.0634 B (Murata and others 2018, doi:10.2151/jmsj.2018-049, values for Himawari-9).
- Column and row to angles: x = (column − COFF) / (CFAC / 65536) degrees, the same for y; then against an ellipsoid of 6,378.137 and 6,356.752 km from 42,164 km away.
- Ours: the link `#earth-t20261115090500-n0-e14070-d35786-g-realdistances-realsizes`, then read `solar.picture.main` with `readRenderTargetPixels` (half floats).

## 23. Flights of the camera between worlds

*Ours*, 31 December 2026, for step A of `docs/PLAN.md`. The owner finds them "abrupt and jarring". The path follows van Wijk and Nuij, [Smooth and efficient zooming and panning](https://www.win.tue.nl/~vanwijk/zoompan.pdf) (2003): pull back, sweep across, close in. Its testers chose the pace they liked: **.90 units of the path a second** on average (spread .43), with a trade between zooming and panning of ρ = 1.42 (spread .47). Ours has ρ = 1.25 and stops at 5.2 seconds, however far the way (`time` in `#fly`, `js/view.js`):

| Flight, 1600 × 900 | Takes | Pace | At the testers' pace | Neither world larger than a dot | New world grows from 10 to 90% of its size in |
|---|---|---|---|---|---|
| Solar system to Earth | 4.3 s | 1.8 | 9 s | 1.2 s | 1.1 s |
| Earth to Moon | 3.5 s | 1.7 | 7 s | 0 | 1.0 s |
| Earth to Mars | 5.2 s | 2.7 | 15 s | 1.6 s | 1.1 s |
| Earth to Jupiter | 5.2 s | 2.7 | 15 s | 1.5 s | 1.1 s |
| Mars to Saturn | 5.2 s | 3.0 | 17 s | 1.7 s | 1.0 s |
| Earth to Pluto | 5.2 s | 3.8 | 22 s | 2.0 s | 1.0 s |
| Jupiter to Io | 3.0 s | 1.5 | 5 s | 0 | 1.0 s |

- **Three faults:** two to four times as fast as people like; up to two seconds in which there is nothing to look at; and the new world bursts into view within one second at the end.
- **What the maths alone does not settle.** The paper is about flat maps, where something is always in view. In space the middle of the way is empty, so 15 seconds of the same path would be dull. Something has to carry the eye: the orbit lines, the Sun, the new world as a growing point of light, an arc that shows both worlds.
- **To be measured before anything is built,** as was done with Google Maps for zooming: flights in Google Earth, in NASA's Eyes on the Solar System and in [OpenSpace](https://docs.openspaceproject.com/latest/using-openspace/navigation/camera-paths.html), whose makers note that some kinds of path "can cause fast rotations". OpenSpace is MIT and shows its code.

## 24. Engines for the web, December 2026

*Ours*, from the packages themselves and their makers' pages, 31 December 2026. For step 1 of `docs/PLAN.md`.

| | Three.js, new engine (`WebGPURenderer`) | Babylon.js 9 | PlayCanvas 2 |
|---|---|---|---|
| Version looked at | r188, 21 December 2026 | 9.40.0, 14 December 2026 | 2.25.0, 17 December 2026 |
| Licence | MIT | Apache 2.0, by Microsoft | MIT |
| HDR screens | Yes: `outputType: HalfFloatType` switches the canvas to `extended` | Yes: `canvasToneMapping` | Yes: `DISPLAYFORMAT_HDR` |
| Bounced light | Three ways: from the screen (`SSGINode`), from a grid of cubes (`VXGINode`), from a grid of probes (`LightProbeGrid`) | From the Sun's shadow map (`giRSM`), shadows from the surroundings | Not looked at |
| Reflections, contact shadows, smoothing in motion, upscaling | `SSRNode`, `SSSNode`, `GTAONode`, `TRAANode`, `TAAUNode`, `FSR1Node` | Reflections, smoothing in motion, FSR 1, soft shadows | Not looked at |
| Light shafts, fog | `GodraysNode`, examples with volumes | Volumetric lighting, new in 9.0 | Not looked at |
| Huge distances | Our own (`js/stage.js`), depth stored the other way round is built in | Built in: "Large World Rendering", the camera stays at the origin | Our own |
| Air of a planet | [three-geospatial](https://github.com/takram-design-engineering/three-geospatial) 0.19.1 (MIT), with a version for the new engine; its clouds (0.7.6) only for the old one | Its own add-on, same method as ours, marked `@experimental` | Our own |
| Browsers without WebGPU | Falls back to WebGL 2 by itself | WebGL 2 as well | WebGL 2 as well |
| What of ours stays | All of `js/` that calculates (23 of 42 modules, 59% of the code), and the way the other 19 build their scene. 55 shader programs are written again | The 23 modules. The 19 that draw are written again whole | The same |

- **Three.js about itself** ([manual](https://threejs.org/manual/pages/webgpurenderer)): the new renderer "is still in an experimental state although its maturity level has been greatly improved in the last years"; for the old one "there are no plans to add larger new features".
- **Reach** ([Can I use](https://caniuse.com/webgpu), use in November 2026): 86.7% of people have a browser with WebGPU, 1.7% one with parts of it. Off by default in Firefox.
- **HDR** reaches Chrome and Edge since version 129, and Safari 26. Everybody else sees the ordinary picture.
- **Ray tracing cores** cannot be used from a web page by any of them. Rays can be followed with ordinary computing, for single pictures or a few rays a dot. Three.js has a path tracer among its examples (`webgpu_renderer_pathtracer`): slow, but right, and so a reference to hold the fast light of step 3 against.
- **Conclusion:** Three.js's new engine. It keeps the most of what works, and brings bounced light, reflections and HDR. Babylon.js is the second choice, if the test page of step 1 fails.

## 25. Found for cities, night lights and weather

*Ours*, 31 December 2026, for steps 9 to 11 of `docs/PLAN.md`. Terms read on the makers' own pages where it says so. **Nothing was downloaded; the eight rules for sources still have to be gone through.**

| What | What it holds | Terms |
|---|---|---|
| [ERA5](https://cds.climate.copernicus.eu/datasets/reanalysis-era5-single-levels) (Copernicus, ECMWF) | The weather of every hour since 1940 for the whole Earth, 31 km apart: clouds, rain, snow, wind, waves. "Updated daily with a latency of about 5 days"; final after 2 to 3 months | CC BY, read. An account is needed |
| [Twentieth Century Reanalysis V3](https://gdex.ucar.edu/datasets/d131003/) (NOAA, CIRES, DOE) | The same idea from 1836 to 2015, coarser | CC BY 4.0, from a search result: read the page first |
| [Overture Maps, buildings](https://docs.overturemaps.org/guides/buildings/) | Outlines of the world's buildings, many with a height | ODbL (share alike for the data), read |
| [PLATEAU](https://www.mlit.go.jp/plateau/site-policy/) (Japan's ministry of land) | Tokyo and many other Japanese cities in 3D | Users may follow CC BY 4.0, read (in Japanese) |
| GlobalBuildingAtlas (TU Munich) | 2.7 billion buildings as simple blocks with heights | Page did not open: not known |
| [Black Marble](https://www.earthdata.nasa.gov/data/projects/black-marble) (NASA) | Night lights with a dot every 500 m, each night since 2012 | NASA, to be read |
| SDGSAT-1 (Chinese Academy of Sciences) | City lights with a dot every 10 to 40 m | Free "for scientific research": does not fit |

## Code that may be borrowed

Licences read in the files themselves on 30 December 2026. The notice stays with the code.

| Code | For | Licence |
|---|---|---|
| [GT7 tone mapping](https://blog.selfshadow.com/publications/s2025-shading-course/) (`gt7_tone_mapping.cpp`) | Chapter 7 | MIT, © 2025 Polyphony Digital Inc. |
| [UnrealEngineSkyAtmosphere](https://github.com/sebh/UnrealEngineSkyAtmosphere) | Chapter 1 | MIT, © 2020 Epic Games, Inc. |
| [precomputed_atmospheric_scattering](https://github.com/ebruneton/precomputed_atmospheric_scattering) | Chapter 1, the older and more exact way | BSD, © 2017 Eric Bruneton |
| [OpenSpace](https://github.com/OpenSpace/OpenSpace) | Chapter 17 | MIT |
| [Mitsuba 3](https://github.com/mitsuba-renderer/mitsuba3) | Chapter 10 | BSD, © 2017 Wenzel Jakob |
| [three-geospatial](https://github.com/takram-design-engineering/three-geospatial) | Air and clouds for Three.js | MIT, © 2024 Shota Matsuda |
| [Celeris WebGPU](https://github.com/plynett/plynett.github.io) | Tsunamis and surf | MIT, © 2023 plynett |
| [large_cbt](https://github.com/AnisB/large_cbt) | Chapter 12, Intel's triangles | **No licence found: follow the paper, don't copy the code.** `libcbt`, the older one by the same authors, is free (public domain or MIT) |

## Not settled

- Values the talks show only as a curve or not at all: how GT7's ground leans with the view (chapter 11), a and p of its fog (chapter 4), its 240 values for glare (chapter 8), the limit between its two sky layouts (chapter 3), shares of its five light meters (chapter 8).
- Star Citizen publishes reports, no papers. What stands here is what they say they did, not how it is written. Their talks at CitizenCon are videos and were not watched.
- "Continuous World Generation in No Man's Sky" (GDC 2017) is a video and was not watched. The papers behind OpenSpace's zero point (Dynamic Scene Graph, EuroVis 2017) and globes (Globe Browsing, IEEE 2018) were only looked at in OpenSpace's own summary.
- Waves need a source of their own before step 6: none of these gives a formula.
