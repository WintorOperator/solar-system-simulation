// The GLSL that draws everything.
//
// Inside a world's own shaders, distances are measured in that world's equatorial radii and directions in its own
// turning frame (x: longitude 0, z: north pole). Brightness is measured so that a sheet of white paper facing the
// Sun is exactly 1, wherever the world is; the exposure is applied at the very end.
//
// The small functions for random numbers that contain .1031 are after "Hash without Sine", shadertoy.com/view/4djSRW:
// Copyright (c) 2014 David Hoskins, under the MIT licence:
// Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction,
// including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
// NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

const PI = `
const float PI = 3.14159265359;
float lum(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
`;

// Every world gets its own thin slice of the depth buffer, sorted far to near, so a grain of a moon and a planet a
// billion kilometres behind it never fight over precision.
const PLACE = `
uniform vec2 reach;        // nearest and farthest distance of this world, km
uniform vec2 slice;        // its share of the depth range, 0 to 1
vec4 place(vec3 local) {
  vec4 c = projectionMatrix * (modelViewMatrix * vec4(local, 1.));
  float k = 1. / (reach.y - reach.x), A = (reach.y + reach.x) * k, B = -2. * reach.y * reach.x * k;
  c.z = (2. * slice.x - 1.) * c.w + (slice.y - slice.x) * ((A + 1.) * c.w + B);
  return c;
}
`;

// ---------------------------------------------------------------- air
// Gas and haze that thin out with height, plus an ozone layer. After Hillaire 2020, "A Scalable and Production
// Ready Sky and Atmosphere Rendering Technique": sunlight reaching any height and light scattered many times are
// worked out once into small tables; the last scattering towards the eye is added up along each line of sight.
const AIR = `
uniform vec3 airGas, airHaze, airSoak, airOzone;   // scattered by gas, by haze; soaked up by haze, by ozone (per radius)
uniform vec4 airShape;                             // fading heights of gas and haze; middle and half-width of the ozone layer
uniform float airHigh;                             // top of the air
uniform vec3 airLobes[6];                          // where haze sends the light, for each colour: the shares of three lobes, then how narrow they are
uniform sampler2D airSun, airMany;
uniform float airSunSize;
const vec2 SUN_TABLE = vec2(256., 64.), MANY_TABLE = vec2(32.);
const float SIDES = .74;                           // how much of a cloud faces a Sun at the horizon

void airAt(float h, out vec3 gas, out vec3 haze, out vec3 lost) {
  float m = exp(-h / airShape.y);
  gas = airGas * exp(-h / airShape.x); haze = airHaze * m;
  lost = gas + haze + airSoak * m + airOzone * max(0., 1. - abs(h - airShape.z) / airShape.w);
}
vec2 sunUv(float h, float mu) {
  float top = airHigh, H = sqrt(top * (2. + top)), rho = sqrt(max(0., h * (2. + h))), r = 1. + h;
  float d = max(0., -r * mu + sqrt(max(0., (top - h) * (2. + top + h) + r * r * mu * mu)));
  float lo = top - h, hi = rho + H;
  return (vec2((d - lo) / (hi - lo), rho / H) * (SUN_TABLE - 1.) + .5) / SUN_TABLE;
}
vec3 sunAt(float h, float mu) {                    // sunlight left after crossing the air down to height h
  h = clamp(h, 0., airHigh);
  float horizon = -sqrt(h * (2. + h)) / (1. + h);
  return smoothstep(-airSunSize, airSunSize, mu - horizon) * texture(airSun, sunUv(h, max(mu, horizon + 1e-4))).rgb;
}
/** Sunlight on the top of a cloud. A low Sun shines past level ground, but falls square on the sides of clouds. So they glow orange and pink while the land below is already dark, and the highest of them longest. much: how thick, and so how high, the cloud is; relief: how its slopes lean. */
vec3 onCloud(float h, float mu, float much, float relief) {
  float low = 1. - smoothstep(.04, .42, mu); h *= mix(1., mix(.3, 1.35, much), low);
  return sunAt(h, mu) * max(max((mu + .10) / 1.10, 0.) * relief, SIDES * low * mix(1., relief, .6));
}
/** How much a cloud gets of the light of the whole sky: more when the Sun is low, because its sides look into the bright sky along the horizon. That turns the gold of a low Sun into apricot and pink. */
float skyShare(float mu) { return .8 + .9 * (1. - smoothstep(.04, .42, mu)); }
vec3 manyAt(float h, float mu) {
  return texture(airMany, (vec2(mu * .5 + .5, clamp(h / airHigh, 0., 1.)) * (MANY_TABLE - 1.) + .5) / MANY_TABLE).rgb;
}
vec3 lobe(float mu, vec3 g) { vec3 g2 = g * g, x = max(1. + g2 - 2. * g * mu, vec3(1e-4)); return (1. - g2) / (x * sqrt(x)); }
vec3 hazeTo(float mu) { return .0795775 * (airLobes[0] * lobe(mu, airLobes[3]) + airLobes[1] * lobe(mu, airLobes[4]) + airLobes[2] * lobe(mu, airLobes[5])); }

// Light added by the air between distances a and b along a line of sight, and the share of light T that gets through.
#ifdef BEAMS
float beam(vec3 p, float h, float up);             // share of the sunlight that clouds let through to a spot in the air
vec3 dimmed;                                       // the light of the air that is missing because of that
#endif
vec3 airAlong(vec3 o, vec3 d, float a, float b, vec3 s, bool ground, int steps, out vec3 T) {
  T = vec3(1.); vec3 L = vec3(0.);
#ifdef BEAMS
  dimmed = vec3(0.);
#endif
  float mu = dot(d, s), gasPhase = .0596831 * (1. + mu * mu), t = a; vec3 hazePhase = hazeTo(mu);
  for (int i = 1; i <= steps; i++) {
    float x = float(i) / float(steps), k;
    if (ground) k = 1. - (1. - x) * (1. - x);                       // finer steps low down, where the air is thick
    else { float y = 2. * x - 1.; k = .5 + .5 * y * (.35 + .65 * abs(y)); }
    float next = a + (b - a) * k, dt = next - t; vec3 p = o + d * (t + .5 * dt); t = next;
    float r = length(p), h = max(0., r - 1.), up = dot(p, s) / r;
    vec3 gas, haze, lost; airAt(h, gas, haze, lost);
    vec3 direct = sunAt(h, up);
    vec3 S = direct * (gas * gasPhase + haze * hazePhase) + manyAt(h, up) * (gas + haze), through = exp(-lost * dt);
    L += T * (S - S * through) / max(lost, vec3(1e-6));
#ifdef BEAMS
    dimmed += T * direct * (1. - beam(p, h, up)) * (gas * gasPhase + haze * hazePhase) * (1. - through) / max(lost, vec3(1e-6)) * PI;
#endif
    T *= through;
  }
  return L * PI;
}
`;

const QUAD = `
out vec2 vUv;
void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }
`;

/** Fills the picture. vS: where to look, as sideways and upward tangents. */
const milkyVertex = `
out vec2 vS; uniform vec2 lens, shift;
void main() { vS = (position.xy - shift) * lens; gl_Position = vec4(position.xy, 0., 1.); }
`;

/** Table 1: how much sunlight survives down to each height, for each angle of the Sun. */
export const airSunTable = { vertex: QUAD, fragment: `
in vec2 vUv; out vec4 result;
${PI}${AIR}
void main() {
  vec2 uv = clamp((vUv * SUN_TABLE - .5) / (SUN_TABLE - 1.), 0., 1.);
  float top = airHigh, H = sqrt(top * (2. + top)), rho = H * uv.y, h = rho * rho / (sqrt(rho * rho + 1.) + 1.), r = 1. + h;
  float lo = top - h, d = lo + uv.x * (rho + H - lo), mu = d <= 0. ? 1. : clamp((H * H - rho * rho - d * d) / (2. * r * d), -1., 1.);
  vec3 depth = vec3(0.);
  for (int i = 0; i < 48; i++) {
    float t = d * (float(i) + .5) / 48., q = sqrt(max(0., r * r + t * t + 2. * r * mu * t));
    vec3 gas, haze, lost; airAt(max(0., (rho * rho + t * t + 2. * r * mu * t) / (q + 1.)), gas, haze, lost); depth += lost * d / 48.;
  }
  result = vec4(exp(-depth), 1.);
}` };

/** Table 2: light that has bounced around inside the air more than once. */
export const airManyTable = { vertex: QUAD, fragment: `
in vec2 vUv; out vec4 result;
uniform vec3 groundColour;
${PI}${AIR}
void main() {
  vec2 uv = clamp((vUv * MANY_TABLE - .5) / (MANY_TABLE - 1.), 0., 1.);
  float mu = uv.x * 2. - 1., h0 = max(uv.y * airHigh, 1e-6); vec3 o = vec3(0., 0., 1. + h0), s = vec3(sqrt(max(0., 1. - mu * mu)), 0., mu), light = vec3(0.), again = vec3(0.);
  for (int i = 0; i < 64; i++) {
    float c = 1. - (float(i / 8) + .5) / 4., f = (float(i % 8) + .5) * PI / 4.; vec3 d = vec3(sqrt(1. - c * c) * vec2(cos(f), sin(f)), c);
    float b = dot(o, d), up = b * b - h0 * (2. + h0), end = -b + sqrt(b * b + (airHigh - h0) * (2. + airHigh + h0)); bool hit = up > 0. && b < 0.;
    if (hit) end = -b - sqrt(up);
    vec3 T = vec3(1.); float dt = end / 20.;
    for (int j = 0; j < 20; j++) {
      vec3 p = o + d * (float(j) + .5) * dt; float r = length(p), h = max(0., r - 1.); vec3 gas, haze, lost; airAt(h, gas, haze, lost);
      vec3 all = gas + haze, through = exp(-lost * dt), part = T * (1. - through) / max(lost, vec3(1e-6));
      light += part * all * sunAt(h, dot(p, s) / r) * .0795775; again += part * all; T *= through;
    }
    if (hit) { vec3 p = normalize(o + d * end); float g = dot(p, s); light += T * sunAt(0., g) * max(g, 0.) * groundColour / PI; }
  }
  result = vec4(light / 64. / (1. - again / 64.), 1.);
}` };

/** Table 3: daylight from the whole sky falling on level ground. */
export const airDayTable = { vertex: QUAD, fragment: `
in vec2 vUv; out vec4 result;
${PI}${AIR}
void main() {
  float mu = clamp((vUv.x * 64. - .5) / 63., 0., 1.) * 1.4 - .4; vec3 o = vec3(0., 0., 1.00001), s = vec3(sqrt(max(0., 1. - mu * mu)), 0., mu), E = vec3(0.);
  for (int i = 0; i < 64; i++) {
    float c = sqrt((float(i / 8) + .5) / 8.), f = (float(i % 8) + .5) * PI / 4.; vec3 d = vec3(sqrt(1. - c * c) * vec2(cos(f), sin(f)), c), T;
    float b = dot(o, d), end = -b + sqrt(b * b + airHigh * (2. + airHigh)); E += airAlong(o, d, 0., end, s, false, 20, T);
  }
  result = vec4(E / 64., 1.);
}` };

// ---------------------------------------------------------------- shadows cast by other worlds
const SHADE = `
uniform int shades; uniform vec4 shade[4]; uniform float shadeAir[4];   // other worlds near the line to the Sun: place and radius
float covered(float r, float R, float d) {         // share of a disc of radius r hidden by a disc of radius R, centres d apart
  if (d >= r + R) return 0.;
  if (d <= R - r) return 1.;
  if (d <= r - R) return R * R / (r * r);
  float a = clamp((d * d + r * r - R * R) / (2. * d * r), -1., 1.), b = clamp((d * d + R * R - r * r) / (2. * d * R), -1., 1.);
  return (r * r * acos(a) + R * R * acos(b) - .5 * sqrt(max(0., (r + R - d) * (d + r - R) * (d + R - r) * (d + r + R)))) / (PI * r * r);
}
float sunlight(vec3 p, vec3 s, float size, out vec3 glow) {
  float lit = 1.; glow = vec3(0.);
  for (int i = 0; i < 4; i++) {
    if (i >= shades) break;
    vec3 d = shade[i].xyz - p; float L = length(d), R = shade[i].w / L, apart = length(d / L - s);
    if (dot(d, s) <= 0. || apart > R + size) continue;
    lit *= 1. - covered(size, R, apart);
    // sunlight bent through Earth's air: every sunset at once, falling on the eclipsed Moon
    if (shadeAir[i] > 0.) glow += shadeAir[i] * mix(vec3(.30, .045, .012), vec3(1., .36, .17), smoothstep(.15, 1., apart / R)) * (1. - smoothstep(R - size, R + size, apart));
  }
  return lit;
}
`;

const RINGSHADE = `
uniform sampler2D ringMap; uniform vec2 ringSpan;  // colour and see-through share; inner and outer edge
float throughRings(vec3 p, vec3 s) {               // sunlight left after crossing the rings
  float t = -p.z / s.z; if (t <= 0.) return 1.;
  float u = (length(p.xy + s.xy * t) - ringSpan.x) / (ringSpan.y - ringSpan.x); if (u <= 0. || u >= 1.) return 1.;
  return pow(texture(ringMap, vec2(u, .5)).a, 1. / max(abs(s.z), .03));
}
`;

/** Sunlight that the rings throw onto the cloud tops: forty pieces of ring, each as bright as it looks from here, without those that lie in the planet's shadow. */
const RINGLIGHT = `
uniform sampler2D ringLight; uniform float ringShine;
vec3 fromRings(vec3 p, vec3 n, vec3 s) {
  vec3 sum = vec3(0.), S = normalize(vec3(s.xy, s.z / squash)); float about = atan(p.y, p.x), wide = (ringSpan.y - ringSpan.x) / 5., sunUp = max(abs(s.z), .0008);
  for (int i = 0; i < 5; i++) {
    float u = (float(i) + .5) / 5., r = mix(ringSpan.x, ringSpan.y, u); vec4 c = textureLod(ringMap, vec2(u, .5), 9.5); vec3 way = textureLod(ringLight, vec2(u, .5), 9.5).rgb;
    for (int j = 0; j < 8; j++) {
      float a = about + (float(j) - 3.5) * .33; vec3 q = vec3(cos(a), sin(a), 0.) * r, d = q - p; float f = dot(d, d); d /= sqrt(f); float up = abs(d.z), face = dot(n, d); if (face <= 0. || up < .002) continue;
      float b = dot(q, S), lit = b < 0. ? smoothstep(-.03, .03, sqrt(max(0., dot(q, q) - b * b)) - 1.) : 1., turn = acos(clamp(-dot(s, d), -1., 1.));
      float bright = s.z * p.z > 0. ? mix(way.r, way.g * .75, smoothstep(.5, 2.4, turn)) * 2. * sunUp / (sunUp + up) : way.b * .55 * sunUp / (sunUp + up * .5) * mix(1., 1.6, smoothstep(1.2, 2.9, turn));
      sum += c.rgb * (bright * (1. - pow(c.a, 1. / up)) * lit * face * up * r * wide * .33 / f);
    }
  }
  return sum * ringShine / PI;
}
`;

// ---------------------------------------------------------------- clouds
/** Cloud cover from the film, with ragged edges added close up: the satellites saw how much of each 25 km was covered, not the shape of every cloud. */
const CLOUDS = `
float rough;                                               // how coarse the fluff may be, seen from here
vec2 ragged(vec3 d, float k) {                             // a tile of puffs and wisps laid over the six sides of a cube, blended where they meet
  vec3 a = abs(d), w = a * a; w *= w; w *= w * w; w /= w.x + w.y + w.z; vec2 s = vec2(0.);
  if (w.x > .02) s += w.x * textureLod(fluff, d.yz / a.x * k + .37, rough - log2(a.x)).rg;
  if (w.y > .02) s += w.y * textureLod(fluff, d.zx / a.y * k + .71, rough - log2(a.y)).rg;
  if (w.z > .02) s += w.z * textureLod(fluff, d.xy / a.z * k, rough - log2(a.z)).rg;
  return s;
}
vec2 smoothCover(vec2 p) {                                 // cubic, so close up the grid of the film does not show
  vec2 s = vec2(textureSize(weather, 0)), q = p * s - .5, i = floor(q), f = q - i, f2 = f * f, f3 = f2 * f;
  vec2 w0 = (1. - f) * (1. - f) * (1. - f) / 6., w1 = (4. - 6. * f2 + 3. * f3) / 6., w3 = f3 / 6., w2 = 1. - w0 - w1 - w3, g0 = w0 + w1, g1 = w2 + w3, a = (i - .5 + w1 / g0) / s, b = (i + 1.5 + w3 / g1) / s;
  return g0.y * (g0.x * textureLod(weather, a, 0.).rg + g1.x * textureLod(weather, vec2(b.x, a.y), 0.).rg) + g1.y * (g0.x * textureLod(weather, vec2(a.x, b.y), 0.).rg + g1.x * textureLod(weather, b, 0.).rg);
}
uniform int whirls; uniform vec4 whirlAt[6], whirlX[6], whirlY[6]; uniform sampler2D whirlMap;
float cutOut(float k, vec2 q, vec2 gx, vec2 gy) { return textureGrad(whirlMap, (vec2(mod(k, 3.), floor(k / 3.)) + clamp(q * .5 + .5, .002, .998)) / vec2(3., 2.), gx, gy).r; }
/** Recorded storms, laid over the typical clouds of dates without satellite film. */
float whirled(float c, vec3 d, vec3 gx, vec3 gy) {
  for (int i = 0; i < whirls; i++) {
    if (dot(d, whirlAt[i].xyz) < .93) continue; vec3 X = whirlX[i].xyz / whirlAt[i].w, Y = whirlY[i].xyz / whirlAt[i].w; vec2 q = vec2(dot(d, X), dot(d, Y)); float l = dot(q, q); if (l >= 1.) continue;
    vec2 k = vec2(1. / 6., .25), a = vec2(dot(gx, X), dot(gx, Y)) * k, b = vec2(dot(gy, X), dot(gy, Y)) * k; float n = whirlX[i].w, f = smoothstep(.3, .7, fract(n)), s = cutOut(floor(n), q, a, b); if (f > 0.) s = mix(s, cutOut(floor(n) + 1., q, a, b), f);
    c = mix(c, s, (1. - smoothstep(.22, .92, l)) * whirlY[i].w);
  }
  return c;
}
/** How thick the cloud is here, 0 to 1: about .4 is a solid low deck, 1 the top of a great storm. */
vec2 geoX, geoY;                                           // from this dot to the next one on the map
float cloudAt(vec2 geo, vec3 d, vec3 gx, vec3 gy) {
  if (fine <= 0.) return whirled(textureGrad(weather, geo, geoX, geoY).r, d, gx, gy);
  vec2 c = smoothCover(geo); if (fine < 1.) c = mix(textureGrad(weather, geo, geoX, geoY).rg, c, fine); if (whirls > 0) { c.x = whirled(c.x, d, gx, gy); c.y = max(c.y, smoothstep(.4, .8, c.x) * .6); } if (c.x < .004) return 0.;                    // clear sky
  vec2 r = ragged(d, 5.); float n = mix(r.x, r.y, smoothstep(.25, .6, c.y)), low = min(c.x, .45);
  float m = smoothstep(-.16, .30, low / .45 * 1.16 - .08 - n) * (.18 + .82 * low / .45) * .45;           // low cloud breaks into puffs
  return mix(c.x, m + (c.x - low) * (1. + (.5 - r.y) * .55), fine * .85);
}
float veil(float c) { c = 1. - c; return 1. - c * c * c; }   // how much of the ground it hides
`;

/** Clouds with real depth: the line of sight is followed down through them, and from each spot another towards the Sun. How high the tops stand comes from the film, where colder means higher; only the fluff on them is made up. */
const BANKS = `
uniform float deep, km, turnOf;                     // deep: how much of this to show; turnOf: which of the pictures being added up this is
float grit() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy + turnOf * vec2(5.588238, 3.1716), vec2(.06711056, .00583715)))); }
float topOf(float c) { return 1.2 + 2.2 * smoothstep(.04, .42, c) + 16. * max(c - .42, 0.); }           // km
vec2 fluffAt(vec3 d, float k, float lod) { vec3 a = abs(d); vec2 q = a.x > a.y && a.x > a.z ? d.yz / a.x + 2.37 : a.y > a.z ? d.zx / a.y + 5.71 : d.xy / a.z; return textureLod(fluff, q * k, lod).rg; }
vec2 coverAt(vec2 g) { vec2 z = vec2(textureSize(weather, 0)), q = g * z - .5, i = floor(q), f = q - i; f = f * f * (3. - 2. * f); return textureLod(weather, (i + f + .5) / z, 0.).rg; }
/** How much light one kilometre of cloud soaks up here. */
float thickAt(vec2 g, vec3 d, float up, float lod, bool all) {
  vec2 c = coverAt(g); if (whirls > 0) { c.x = whirled(c.x, d, vec3(0.), vec3(0.)); c.y = max(c.y, smoothstep(.4, .8, c.x) * .6); } if (c.x < .02) return 0.;
  vec2 r = fluffAt(d, 5., lod); float n = mix(r.x, r.y, smoothstep(.25, .6, c.y)), low = min(c.x, .45), m = smoothstep(-.16, .30, low / .45 * 1.16 - .08 - n) * (.18 + .82 * low / .45) * .45, k = mix(c.x, m + (c.x - low) * (1. + (.5 - r.y) * .55), .85), top = topOf(mix(k, c.x, .85 * smoothstep(.42, .75, c.x)));                 // the anvils of great storms are smooth on top
  if (all) { float q = .55 * fluffAt(d + up * .0004, 43., lod + 3.1).r + .45 * fluffAt(d.yzx - up * .0003, 19.7, lod + 2.).r; top -= (.25 + .95 * smoothstep(1., 4., top) * (1. - .55 * smoothstep(6., 11., top))) * (.35 + 1.5 * q - .6 * r.x); }           // smaller puffs on the tops
  if (up > top) return 0.; return -3. * log(1. - min(k, .96)) / max(top - .7, .5) * smoothstep(0., .45, top - up) * smoothstep(.55, .95, up) * 1.2;
}
vec3 banks(vec3 n, vec3 v, vec3 s, float nv, float height, vec3 east, vec3 north, float lod, out float hides, out float dims) {
  vec2 toMap = vec2(1. / (max(length(n.xy), .02) * 2. * PI), -1. / PI); float flat1 = sqrt(max(0., 1. - nv * nv)); vec3 side = (v - n * nv) / max(flat1, 1e-4), sideS = s - n * height; hides = dims = 0.;
  // no need to look higher than the highest clouds along the way
  float hi = 0.; for (int i = 0; i < 4; i++) { float H = 13. / km * float(i) / 3., t = -nv + sqrt(nv * nv + H * (2. + H)); vec3 w = side * atan(t * flat1, 1. + t * nv); hi = max(hi, coverAt(vGeo + vec2(dot(w, east), dot(w, north)) * toMap).r); }
  vec3 sum = vec3(0.); float T = 1., day = smoothstep(-.12, .02, height); if (hi < .02) return sum; float H1 = min(13., topOf(hi) + 1.) / km, H0 = .5 / km, t1 = -nv + sqrt(nv * nv + H1 * (2. + H1)), t0 = -nv + sqrt(nv * nv + H0 * (2. + H0)), dt = (t1 - t0) / float(BANKSTEPS), jog = grit();
  vec3 sky = dayAt(height); float ahead = max(-dot(v, s), 0.), rim = 1. + .8 * ahead * ahead * ahead * ahead;
  float t = t1 - jog * dt, h = dt, sunny = 0.; bool inside = false; int turn = 0;
  for (int i = 0; i < BANKSTEPS + 12; i++) {
    if (t < t0 || T < .02) break; float up; vec3 w, d; vec2 g;
    #define ALONG(t) up = (sqrt(1. + (t) * (2. * nv + (t))) - 1.) * km; w = side * atan((t) * flat1, 1. + (t) * nv); g = vGeo + vec2(dot(w, east), dot(w, north)) * toMap; d = normalize(n + w);
    ALONG(t) float k = thickAt(g, d, up, lod, true); if (k <= 0.) { inside = false; h = dt; t -= h; continue; }
    if (!inside) { float a = min(t + h, t1), b = t; for (int j = 0; j < 3; j++) { float m = .5 * (a + b); ALONG(m) if (thickAt(g, d, up, lod, true) > 0.) b = m; else a = m; } inside = true; turn = 0; h = dt * .28; t = b - h * jog; ALONG(t) k = max(thickAt(g, d, up, lod, true), .05); }          // where exactly the cloud begins, and shorter steps from there
    if (height > -.12 && turn++ % 2 == 0) { float soak = 0., far = .35; for (int j = 0; j < 5; j++) {          // the way to the Sun, for every second step
       float L = far * (j == 0 ? 1. : 1.5), u2 = up + L * height + L * L / (2. * km); if (u2 > 13.) break; vec3 w2 = w + sideS * L / km; soak += thickAt(vGeo + vec2(dot(w2, east), dot(w2, north)) * toMap, normalize(n + w2), u2, lod + 1., j < 1) * far * (j == 0 ? 1. : 1.1); far *= 2.1; }
      sunny = .34 * exp(-1.5 * soak) + .46 * exp(-.35 * soak) + .36 * exp(-.08 * soak); } float step1 = 1. - exp(-k * h * km);                           // the last two parts: light that has been passed on from droplet to droplet
    vec3 glow1 = sunAt(up / km, height) * max((height + .10) / 1.10, SIDES * (1. - smoothstep(.04, .42, height))) * sunny * rim + sky * (.45 + .45 * min(up / 6., 1.)) * skyShare(height) / .8; sum += T * step1 * glow1 * .92; T *= 1. - step1; t -= h;
  }
  hides = 1. - T;
  if (height > .01) { float soak = 0.; for (int j = 0; j < 7; j++) { float u2 = .7 + (H1 * km - .7) * (float(j) + jog) / 7., L = (sqrt(height * height * km * km + 2. * km * u2) - height * km) / km; vec3 w2 = sideS * L; soak += thickAt(vGeo + vec2(dot(w2, east), dot(w2, north)) * toMap, normalize(n + w2), u2, lod + 1., false) * (H1 * km - .7) / 7. / max(height, .08); } dims = 1. - exp(-soak); }
  return sum;
}
float beam(vec3 p, float h, float up) {
  float at = h * km; if (at > 9. || deep <= 0. || film < .5) return 1.; vec3 u = normalize(p); vec3 S = normalize(sun * vec3(1., 1., 1. / squash)); u = normalize(u + (S - u * up) * max(4. - at, 0.) / km / max(up, .05)); vec2 g = vec2(atan(u.y, u.x) / (2. * PI) + .5, .5 - atan(u.z / squash, length(u.xy)) / PI);
  return 1. - deep * cloudsOn * .9 * veil(textureLod(weather, g, 1.).r) * (1. - smoothstep(5., 9., at));
}
`;

/** Joins two pictures of the film into the sky of a moment between them. */
export const reel = {
  vertex: `void main() { gl_Position = vec4(position, 1.); }`,
  fragment: `
uniform sampler2D a, b; uniform float part, drifting, tall; uniform vec2 size; out vec4 result;
${PI}
void main() {
  vec2 p = gl_FragCoord.xy / size, k = vec2(1., size.y / tall), strip = vec2(size.x / 4., tall - size.y);
  float lo = texture(a, vec2(.8125, .9)).r, hi = max(texture(a, vec2(.9375, .9)).r, lo + .5), scale = 1. / (hi - lo);      // the black and white patches: some players stretch the greys
  vec2 q = (clamp(p * strip, vec2(.5), strip - .5) + vec2(0., size.y)) / vec2(size.x, tall);
  vec2 km = ((vec2(texture(a, q).r, texture(a, q + vec2(.25, 0.)).r) - lo) * scale * 255. - 128.) * 8. * drifting;
  vec2 go = vec2(km.x / (40075. * max(cos((.5 - p.y) * PI), .12)), -km.y / 20038.), lim = vec2(1e9, 1. - .5 / size.y);
  float A = (texture(a, min(p - go * part, lim) * k).r - lo) * scale, B = (texture(b, min(p + go * (1. - part), lim) * k).r - lo) * scale;
  float tops = (mix(texture(a, q + vec2(.5, 0.)).r, texture(b, q + vec2(.5, 0.)).r, part) - lo) * scale;
  result = vec4(clamp(mix(A, B, part), 0., 1.), clamp(tops, 0., 1.), 0., 1.);
}` };

/** A tile that repeats without a seam: red, gaps between puffs of cumulus; green, gaps between wisps of high cloud. */
export const fluff = {
  vertex: `void main() { gl_Position = vec4(position, 1.); }`,
  fragment: `
out vec4 result;
vec2 dice(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
float bumps(vec2 p, float n) { p *= n; vec2 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6. - 15.) + 10.); vec2 o = vec2(1., 0.);
  #define G(q) dot(dice(mod(i + q, n)) * 2. - 1., f - q)
  return mix(mix(G(o.yy), G(o.xy), u.x), mix(G(o.yx), G(o.xx), u.x), u.y); }
float puffs(vec2 p, float n) { p *= n; vec2 i = floor(p), f = p - i; float d = 1e9; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y), q = o + dice(mod(i + o, n)) - f; d = min(d, dot(q, q)); } return min(sqrt(d), 1.); }
void main() {
  vec2 p = gl_FragCoord.xy / 512., w = vec2(bumps(p, 5.), bumps(p + .31, 5.)) * .06 + vec2(bumps(p, 13.), bumps(p + .57, 13.)) * .025;
  float a = puffs(p + w, 9.) * .50 + puffs(p + w * .7, 21.) * .30 + puffs(p + w * .4, 47.) * .20 + bumps(p, 4.) * .42 + bumps(p, 90.) * .10;
  vec2 q = p + w * 1.6; float b = bumps(q, 5.) + bumps(q, 11.) * .6 + bumps(q, 23.) * .4 + bumps(q, 51.) * .28 + bumps(q, 107.) * .2;
  result = vec4(clamp((a - .43) * 1.9 + .5, 0., 1.), clamp(b * .62 + .5, 0., 1.), 0., 1.);
}` };

// ---------------------------------------------------------------- the ground, seen through any air
export const surface = {
  vertex: `
uniform vec4 geoRect;                              // place on the whole map, 0 to 1: of the corner, and how wide and high
out vec3 vP, vN; out vec2 vUv, vGeo;
#ifdef LAND
uniform sampler2D hills; uniform vec4 fineSize, rise; uniform float landOn, km;        // rise: roughly how high the four corners are, until the real heights are there
#endif
${PLACE}
void main() {
  vP = position; vN = normal; vUv = uv; vGeo = geoRect.xy + uv * geoRect.zw;
#ifdef LAND
  float h = mix(mix(rise.x, rise.y, uv.x), mix(rise.z, rise.w, uv.x), uv.y); if (landOn > 0.) h = mix(h, textureLod(hills, (uv * fineSize.x + fineSize.y) / (fineSize.x + 2. * fineSize.y), 0.).r, landOn);
  vP += normal * h / km;
#endif
  gl_Position = place(vP);
}
`,
  fragment: `
in vec3 vP, vN; in vec2 vUv, vGeo; out vec4 result;
uniform sampler2D map, mapOld; uniform vec4 mapRect, mapOldRect; uniform float mapFade;
uniform float gain, sunSize, squash; uniform vec3 eye, sun, tint; uniform vec4 shine;
#ifdef KEEN
uniform float keen;                                // finer maps while pictures are being added up
#else
const float keen = 0.;
#endif
uniform vec3 shineHue; uniform float fill;
#ifdef SLOPES
uniform sampler2D slopes; uniform vec4 slopesRect; uniform float slopeMax;
#endif
#ifdef LAND
uniform sampler2D litMap, glowMap; uniform vec4 fineSize; uniform float landOn, trust, bounce;    // trust: how fresh the shadows are; bounce: turns a surface's brightness on screen into the share of light it reflects
#endif
#ifdef EARTH
uniform sampler2D july, monthA, monthB, clouds, lamps, weather, fluff; uniform vec4 cloudsRect, lampsRect; uniform float seasons, monthMix, cloudsOn, lampsOn, cloudHeight, film, fine, detail; uniform vec2 patchSpan;     // detail: 0 for our own maps, 1 for sharp photos
#endif
${PI}${SHADE}
#ifdef EARTH
${CLOUDS}
#endif
#ifdef RINGS
${RINGSHADE}
#endif
#ifdef RINGLIGHT
${RINGLIGHT}
#endif
#ifdef BELT
uniform float belt;
#endif
#ifdef DUSTY
uniform sampler2D dustMap, fluff; uniform float dusty;
/** Dust in the air here (its optical depth), smoothed over the 15 by 10 degree cells of the record. */
float dustAt(vec2 at) {
  vec2 n = vec2(24., 18.), q = at * n - .5, i = floor(q), f = q - i, f2 = f * f, f3 = f2 * f, w0 = (1. - f) * (1. - f) * (1. - f) / 6., w1 = (4. - 6. * f2 + 3. * f3) / 6., w3 = f3 / 6., w2 = 1. - w0 - w1 - w3, g0 = w0 + w1, g1 = w2 + w3, a = (i - .5 + w1 / g0) / n, b = (i + 1.5 + w3 / g1) / n;
  return (g0.y * (g0.x * textureLod(dustMap, a, 0.).r + g1.x * textureLod(dustMap, vec2(b.x, a.y), 0.).r) + g1.y * (g0.x * textureLod(dustMap, vec2(a.x, b.y), 0.).r + g1.x * textureLod(dustMap, b, 0.).r)) * 255. / 40.;
}
#endif
#ifdef AIR
uniform sampler2D airDay;
${AIR}
vec3 dayAt(float mu) { return texture(airDay, vec2((clamp((mu + .4) / 1.4, 0., 1.) * 63. + .5) / 64., .5)).rgb; }
#endif

void main() {
  vec3 p = vP, n = normalize(vN), v = normalize(eye - p), s = sun, east = normalize(vec3(-n.y, n.x + 1e-6, 0.)), north = cross(n, east), m = n;
  vec3 colour = texture(map, mapRect.xy + vUv * mapRect.zw, keen).rgb;
  if (mapFade < 1.) colour = mix(texture(mapOld, mapOldRect.xy + vUv * mapOldRect.zw, keen).rgb, colour, mapFade);
  float water = 0.;
#ifdef SLOPES
  vec2 lies = slopesRect.xy + vUv * slopesRect.zw; vec3 slope = vec3(0.); lies.y = clamp(lies.y, .0005, .9995);      // greys, one below the other
  for (int i = 0; i < SLOPES; i++) slope[i] = texture(slopes, vec2(lies.x, (lies.y + float(i)) / float(SLOPES)), keen).r;
  vec2 tilt = (slope.rg * 255. - 128.) / 127. * slopeMax; m = normalize(n + east * tilt.x + north * tilt.y); water = slope.b;
#endif
#ifdef EARTH
  // the year's snow and plants come from monthly maps; fine detail from the sharper July one
  if (seasons > 0.) {
    vec3 base = texture(july, vGeo).rgb, now = mix(texture(monthA, vGeo).rgb, texture(monthB, vGeo).rgb, monthMix);
    float white = smoothstep(.22, .42, min(colour.r, min(colour.g, colour.b)));                   // snow on a peak too small for those maps stays as white as it is
    vec3 year = max(now + (colour - base) * clamp(now / max(base, .01), .4, 1.6), 0.);
    if (detail > 0.) {                               // snow that the month adds lies in some spots and not in others: bare and bright ones first, dark woods last
      float was = dot(base, vec3(.2126, .7152, .0722)), is = dot(now, vec3(.2126, .7152, .0722)), more = clamp((is - was) / max(.62 - was, .1), 0., 1.) * smoothstep(.05, .14, min(now.r, min(now.g, now.b))), here = dot(colour, vec3(.2126, .7152, .0722)) / max(was, .012), line = mix(2.1, .12, sqrt(more));
      vec3 bare = colour * clamp(mix(now, base, smoothstep(.0, .12, more)) / max(base, .01), .5, 1.6); year = mix(year, mix(bare, vec3(.60, .63, .67), smoothstep(line - .22, line + .22, here) * smoothstep(.02, .10, more)), detail);
    }
    colour = mix(year, colour, white);
  }
#endif
#if defined(EARTH) && defined(SLOPES)
  water *= smoothstep(-.004, .004, colour.b - colour.r) * (1. - smoothstep(.10, .30, colour.r));       // the photos know the shore better than the map of water does
#endif
  vec3 albedo = colour * gain * tint, glow, light;
#ifdef BELT
  if (belt > 0.) { float up1 = degrees(asin(clamp(n.z, -1., 1.))); albedo = mix(albedo, vec3(.86, .81, .69) * gain * tint, .82 * belt * smoothstep(-21.5, -18.5, up1) * (1. - smoothstep(-8.5, -6., up1))); }      // the South Equatorial Belt turned pale in 2009 and 2010
#endif
  float height = dot(n, s), lit = sunlight(p, s, sunSize, glow), nv = max(dot(n, v), .02);
#ifdef RINGS
  lit *= throughRings(p, s);
#endif

  float past = 1., fresh = 0., open = 1., back = 0.;             // sunlight past the mountains, share of the sky in view, light from the slopes around
#ifdef LAND
  if (landOn > 0.) { fresh = landOn * trust; past = texture(litMap, (vUv * fineSize.z + 2.) / (fineSize.z + 4.)).r; vec2 q = texture(glowMap, (vUv * fineSize.w + 2.) / (fineSize.w + 4.)).rg; open = mix(1., q.r, landOn); back = q.g * fresh; }
#endif

#if defined(DUST)
  // Airless ground: dust hides its own shadows, so a full Moon looks flat rather than round (McEwen's lunar-Lambert law)
  float day = mix(smoothstep(-.035, .012 + sunSize, height), past, fresh), mu0 = max(dot(m, s), 0.) * day, mu = max(dot(m, v), .03), a = degrees(acos(clamp(dot(s, v), -1., 1.)));
  float flatness = clamp(1. + a * (-.019 + a * (.000242 - a * 1.46e-6)), 0., 1.);
  light = vec3(mix(mu0, 2. * mu0 / max(mu0 + mu, 1e-3), flatness)) * lit + glow * max(height, 0.) + shineHue * max(dot(m, shine.xyz), 0.) * shine.w;   // shine: light from the planet next door
#ifdef LAND
  light += albedo * bounce * back * lit;
#endif
  result = vec4(albedo * (light + fill * nv), 1.);

#elif defined(CLOUDTOPS)
  // Giant planets: brightness fades towards the edge of the disc (Minnaert's law, k measured by Hubble)
  float mu0 = .5 * (height + sqrt(height * height + .0004));
  light = vec3(pow(mu0, LIMB) * pow(nv, LIMB - 1.)) * lit;
#ifdef RINGLIGHT
  if (height < .4) light += fromRings(p, n, s) * (1. - smoothstep(.1, .4, height));
#endif
  result = vec4(albedo * (light + fill * nv), 1.);

#else
  vec3 toBall = vec3(1., 1., 1. / squash), o = eye * toBall, q = p * toBall; q *= max(1., 1.00001 / length(q));
  vec3 sb = normalize(s * toBall);
  float mu0 = max(dot(m, s), 0.) * mix(smoothstep(-.03, .02, height), past, fresh);
  vec3 direct = sunAt(max(length(q) - 1.00001, 0.), height), sky = dayAt(height) * open;
  light = (direct * mu0 + sky) * lit;
#ifdef LAND
  light += direct * albedo * bounce * back * lit;
#endif
  vec3 seen = albedo * (light + fill * nv), cloud = vec3(0.); float cover = 0.;
  #ifdef DUSTY
  if (dusty > 0.) {                                      // dust storms: more dust than on a clear day hides the ground behind a butterscotch veil
    float much = max(dustAt(vGeo) - .16, 0.) * dusty; if (much > 0.) { vec2 w = vGeo * vec2(9., 4.5); float puffs = textureLod(fluff, w, 2.5).g * .6 + textureLod(fluff, w * 3.1 + .2, 1.5).r * .4; much *= mix(1., .45 + 1.1 * puffs, exp(-much * .8)); seen = mix(seen, vec3(.40, .245, .125) * (direct * (.12 + .88 * mu0) + sky) * lit * step(-.2, height) * smoothstep(-.12, .1, height) * gain / 1.6351, 1. - exp(-2.1 * much / max(nv, .28))); }
  }
  #endif
  #ifdef EARTH
  // sunlight glinting off wind-ruffled sea (GGX, average slopes for a 7 m/s breeze)
  if (water > .01 && height > -.05) {
    vec3 h = normalize(s + v); float nh = max(dot(n, h), 0.), a2 = .045, k = nh * nh * (a2 - 1.) + 1., l = max(height, .001);
    float D = a2 / (PI * k * k), F = .02 + .98 * pow(1. - max(dot(h, v), 0.), 5.), V = .5 / (l * sqrt(nv * nv * (1. - a2) + a2) + nv * sqrt(l * l * (1. - a2) + a2));
    seen += water * (direct * PI * D * F * V * l + sky * (.02 + .5 * pow(1. - nv, 5.))) * lit;
  }
  if (cloudsOn > 0.) {
    // one cloud layer: slide the picture to where the line of sight and the sunbeam cross it
    vec2 toUv = vec2(1. / (max(length(n.xy), .02) * 2. * PI), -1. / PI) / patchSpan;
    vec3 a = v * cloudHeight / max(nv, .12), b = s * cloudHeight / max(height, .10);
    vec2 da = vec2(dot(a, east), dot(a, north)) * toUv, db = vec2(dot(b, east), dot(b, north)) * toUv;
    float over = 0., beside = 0., relief = 1., thick = .5;
    if (film < 1.) {                                         // the still map of one typical day
      cover = smoothstep(.05, .80, texture(clouds, cloudsRect.xy + (vUv + da) * cloudsRect.zw).r); thick = cover;
#ifndef PLAIN
      over = smoothstep(.05, .80, texture(clouds, cloudsRect.xy + (vUv + db) * cloudsRect.zw).r);
      beside = smoothstep(.05, .80, texture(clouds, cloudsRect.xy + (vUv + da + db * 1.7) * cloudsRect.zw).r); relief = clamp(1. + (cover - beside) * .55, .55, 1.25);
#endif
    }
    vec3 gx = dFdx(n), gy = dFdy(n); geoX = dFdx(vGeo); geoY = dFdy(vGeo); rough = .5 * log2(max(dot(gx, gx), dot(gy, gy)) * 6.5536e6 + 1e-9);          // 5 tiles of 512 dots
    if (film < 1. && whirls > 0) { cover = veil(whirled(1. - pow(1. - cover, 1. / 3.), normalize(n + a), gx, gy)); over = veil(whirled(1. - pow(1. - over, 1. / 3.), normalize(n + b), gx, gy)); }
#ifdef PLAIN
    if (film > 0.) cover = mix(cover, veil(cloudAt(vGeo + da * patchSpan, normalize(n + a), gx, gy)), film);
#else
    if (film > 0.) {                                         // the moving film
      vec3 along = s - n * height; float flat1 = length(along), reachOut = mix(.0055, .0012, fine); along *= reachOut / max(flat1, .001); vec2 dc = vec2(dot(along, east), dot(along, north)) * toUv;
      float c0 = cloudAt(vGeo + da * patchSpan, normalize(n + a), gx, gy), c1 = c0, c2 = c0;                    // the cloud in view, how it leans, and the one that shades the ground: by night only the first
      if (height > -.12) { if (c0 > 0.) c1 = cloudAt(vGeo + (da + dc) * patchSpan, normalize(n + a + along), gx, gy); c2 = cloudAt(vGeo + db * patchSpan, normalize(n + b), gx, gy); }
      cover = mix(cover, veil(c0), film); over = mix(over, veil(c2), film); thick = mix(thick, clamp(c0, 0., 1.), film);
      if (fine > 0.) { vec2 g = vGeo + da * patchSpan, e = dc * patchSpan * 5.; c1 -= .8 * (textureLod(weather, g - e * .5, 0.).r - textureLod(weather, g + e * .5, 0.).r); }      // the slopes of whole storms as well as of single puffs
      float face = (c0 - c1) * mix(1.6, .85, fine) * flat1 / max(height, .16);          // cloud tops lean into the Sun or away from it
      relief = mix(relief, clamp(1. + face, .42, 1.40) * (.70 + .30 * smoothstep(.2, 1., c0)), film);
    }
#endif
    vec3 top = (onCloud(cloudHeight, height, thick, relief) + dayAt(height) * skyShare(height)) * lit;
    cloud = top * mix(.66, .88, cover);
    cover *= cloudsOn; over *= cloudsOn;
    seen *= 1. - .62 * over;
  }
  if (lampsOn > 0.) {
    float lamp = pow(texture(lamps, lampsRect.xy + vUv * lampsRect.zw).r, 2.2), dark = 1. - smoothstep(-.10, .03, height);
    seen += lampsOn * dark * (1. - .88 * cover) * lamp * vec3(1.15, .80, .46) * (.5 + 1.3 * lamp);
  }
  #endif
  // the air between the eye and the ground
  vec3 d = q - o; float far = length(d), T0; d /= far;
  float b = dot(o, d), top = airHigh; vec3 side = o - d * b; float reachIn = (1. + top) * (1. + top) - dot(side, side);
  vec3 T, L = airAlong(o, d, max(0., -b - sqrt(max(0., reachIn))), far, sb, true, STEPS, T);
  L *= mix(.04, 1., lit) * mix(CLEAR, 1., pow(1. - nv, 3.)); T = pow(T, vec3(mix(CLEAR, 1., 1. - nv)));   // haze thinned below us, as in astronauts' photos
  float hide = cover * .97;                                  // cloud tops stand above the thickest air
  result = vec4(mix(seen * T + L, cloud * pow(T, vec3(.42)) + L * (1. - pow(T, vec3(.45))) / max(1. - T, vec3(1e-4)), hide), 1.);
#endif
}` };

/** Clouds with real depth in a picture of their own: what they add in red, green and blue, and how much of the ground they take away. jog: which part of its dot each line of sight goes through. */
export const banksPass = { vertex: QUAD, fragment: `
in vec2 vUv; out vec4 result; uniform vec3 eye, sun, right, up, back; uniform vec2 lens, shift, jog; uniform float squash, sunSize, cloudHeight, cloudsOn, film, fine; uniform sampler2D weather, fluff, airDay;
vec2 vGeo;
${PI}${SHADE}${CLOUDS}${AIR}
vec3 dayAt(float mu) { return texture(airDay, vec2((clamp((mu + .4) / 1.4, 0., 1.) * 63. + .5) / 64., .5)).rgb; }
${BANKS}
void main() {
  vec2 at = (vUv * 2. - 1. + jog - shift) * lens; vec3 d = normalize(right * at.x + up * at.y - back), toBall = vec3(1., 1., 1. / squash), o = eye * toBall, e = d * toBall; float a0 = dot(e, e), b0 = dot(o, e), in0 = b0 * b0 - a0 * (dot(o, o) - 1.);
  bool misses = in0 <= 0. || b0 >= 0.; vec3 p = eye + d * (-b0 - sqrt(max(in0, 0.))) / a0, n = normalize(vec3(p.xy, p.z / (squash * squash))); vGeo = vec2(atan(n.y, n.x) / (2. * PI) + .5, .5 - asin(clamp(n.z, -1., 1.)) / PI);
  vec3 gx = dFdx(n), gy = dFdy(n); geoX = dFdx(vGeo); geoY = dFdy(vGeo); geoX.x -= round(geoX.x); geoY.x -= round(geoY.x); rough = .5 * log2(max(dot(gx, gx), dot(gy, gy)) * 6.5536e6 + 1e-9) - .6; float lod = log2(max(length(abs(gx) + abs(gy)) * .7 * 5. * float(textureSize(fluff, 0).x), 1e-3)) - .6; if (misses) { result = vec4(0.); return; }
  vec3 v = -d, s = sun, east = normalize(vec3(-n.y, n.x + 1e-6, 0.)), north = cross(n, east), glow, sb = normalize(s * toBall); float height = dot(n, s), nv = max(dot(n, v), .02), lit = sunlight(p, s, sunSize, glow);
  // the flat layer that these clouds grow out of on the way down
  vec2 toUv = vec2(1. / (max(length(n.xy), .02) * 2. * PI), -1. / PI); vec3 a = v * cloudHeight / max(nv, .12), b = s * cloudHeight / max(height, .10); vec2 da = vec2(dot(a, east), dot(a, north)) * toUv, db = vec2(dot(b, east), dot(b, north)) * toUv;
  vec3 along = s - n * height; float flat1 = length(along); along *= mix(.0055, .0012, fine) / max(flat1, .001); vec2 dc = vec2(dot(along, east), dot(along, north)) * toUv;
  float c0 = cloudAt(vGeo + da, normalize(n + a), gx, gy), c1 = c0, c2 = c0; if (height > -.12) { if (c0 > 0.) c1 = cloudAt(vGeo + da + dc, normalize(n + a + along), gx, gy); if (deep < 1.) c2 = cloudAt(vGeo + db, normalize(n + b), gx, gy); }
  if (fine > 0.) { vec2 g = vGeo + da, q = dc * 5.; c1 -= .8 * (textureLod(weather, g - q * .5, 0.).r - textureLod(weather, g + q * .5, 0.).r); }
  float cover = veil(c0), over = veil(c2), relief = clamp(1. + (c0 - c1) * mix(1.6, .85, fine) * flat1 / max(height, .16), .42, 1.40) * (.70 + .30 * smoothstep(.2, 1., c0));
  vec3 cloud = (onCloud(cloudHeight, height, clamp(c0, 0., 1.), relief) + dayAt(height) * skyShare(height)) * lit * mix(.66, .88, cover);
  float hides, dims; vec3 bank = banks(n, v, s, nv, height, east, north, lod, hides, dims) * lit * mix(1., relief, .75); cloud = mix(cloud * cover, bank, deep) / max(mix(cover, hides, deep), 1e-3); cover = mix(cover, hides, deep) * cloudsOn; over = mix(over, dims, deep) * cloudsOn;
  // the air in front of them, and the sunbeams between them
  vec3 q = p * toBall; q *= max(1., 1.00001 / length(q)); vec3 w = q - o; float far = length(w); w /= far; float bb = dot(o, w); vec3 side = o - w * bb; float reachIn = (1. + airHigh) * (1. + airHigh) - dot(side, side);
  vec3 T, L = airAlong(o, w, max(0., -bb - sqrt(max(0., reachIn))), far, sb, true, BEAMSTEPS, T); float thin = mix(.04, 1., lit) * mix(CLEAR, 1., pow(1. - nv, 3.)); L *= thin; dimmed *= thin; T = pow(T, vec3(mix(CLEAR, 1., 1. - nv)));
  float hide = cover * .97; vec3 lost = max(1. - T, vec3(1e-4)); cloud = cloud * pow(T, vec3(.42)) + (L - dimmed) * (1. - pow(T, vec3(.45))) / lost;
  result = vec4((.62 * over * L - dimmed) * (1. - hide) + cloud * hide, 1. - (1. - .62 * over) * (1. - hide));
}` };
/** Lays them over the ground. */
export const banksOver = { vertex: QUAD, fragment: `
in vec2 vUv; out vec4 result; uniform sampler2D sheet; uniform vec4 part; uniform vec2 jog;
void main() { result = texture(sheet, clamp((vUv - jog * .5) * part.xy, vec2(0.), part.zw)); }` };

/** The glow of air standing up past the edge of the ground. */
export const shell = {
  vertex: `
out vec3 vP;
${PLACE}
void main() { vP = position; gl_Position = place(position); }
`,
  fragment: `
in vec3 vP; out vec4 result;
uniform vec3 eye, sun; uniform float squash, airGlow;
${PI}${AIR}
void main() {
  vec3 toBall = vec3(1., 1., 1. / squash), o = eye * toBall, d = normalize(vP * toBall - o), s = normalize(sun * toBall);
  float b = dot(o, d), top = 1. + airHigh; vec3 side = o - d * b; float c = dot(side, side), out2 = top * top - c, in2 = 1. - c;
  if (out2 <= 0. || (in2 > .006 && b < 0.)) discard;                 // a little below the mean surface is let through: low plains leave the line of sight open there, and elsewhere the ground covers it
  float a = max(0., -b - sqrt(out2)), e = -b + sqrt(out2); if (e <= a) discard;
  vec3 T, L = airAlong(o, d, a, e, s, false, STEPS, T);
  result = vec4(L * airGlow, 1. - lum(T));
}` };

// ---------------------------------------------------------------- the sky from the ground
// Directions here are east, north and straight up. The whole dome is worked out into a small picture, finest near the
// horizon, and looked up from there. The same sums give blue days, orange evenings, moonlit nights and the dark of an eclipse.
const DOME = `
const float DIP = .6;                              // the picture starts this far below the horizon, in degrees
vec2 domeUv(vec3 d) { float al = asin(clamp(d.z, -1., 1.)) * 180. / PI; return vec2(atan(d.x, d.y) / (2. * PI), sqrt(clamp((al + DIP) / (90. + DIP), 0., 1.)) * 127. / 128. + .5 / 128.); }
`;
export const skyDome = { vertex: QUAD, fragment: `
in vec2 vUv; out vec4 result;
uniform vec3 toSun, toMoon, moonAt; uniform float moonShine, moonSize, sunSize, veiled, tall, gain, late;       // moonAt: from the middle of the Earth, in Earth radii. veiled: 1 while the Moon hides part of the Sun
${PI}${DOME}${AIR}
${SHADE.slice(SHADE.indexOf('float covered'), SHADE.indexOf('float sunlight'))}
void main() {
  float az = (vUv.x) * 2. * PI, k = clamp((vUv.y * 128. - .5) / 127., 0., 1.), al = max(k * k * (90. + DIP) - DIP, 0.) * PI / 180.; vec3 d = vec3(sin(az) * cos(al), cos(az) * cos(al), sin(al)), o = vec3(0., 0., 1. + tall);
  float b = dot(o, d), top = 1. + airHigh, end = -b + sqrt(b * b - dot(o, o) + top * top), mu = dot(d, toSun), mm = dot(d, toMoon);
  float gasSun = .0596831 * (1. + mu * mu), gasMoon = .0596831 * (1. + mm * mm), t = 0.; vec3 hazeSun = hazeTo(mu), hazeMoon = hazeTo(mm), T = vec3(1.), L = vec3(0.);
  for (int i = 1; i <= 48; i++) {
    float x = float(i) / 48., next = end * x * x, dt = next - t; vec3 p = o + d * (t + .5 * dt); t = next; float r = length(p), h = max(0., r - 1.), up = dot(p, toSun) / r, lit = 1.;
    if (veiled > 0.) { vec3 m = moonAt - p; float far = length(m); lit = 1. - covered(sunSize, moonSize / far, length(m / far - toSun)); }
    vec3 gas, haze, lost; airAt(h, gas, haze, lost); vec3 all = gas + haze, S = sunAt(h, up) * lit * (gas * gasSun + haze * hazeSun) + manyAt(h, up) * max(lit, 6e-4) * all;
    if (moonShine > 0.) { float um = dot(p, toMoon) / r; S += moonShine * (sunAt(h, um) * (gas * gasMoon + haze * hazeMoon) + manyAt(h, um) * all); }
    vec3 through = exp(-lost * dt); L += T * (S - S * through) / max(lost, vec3(1e-6)); T *= through;
  }
  // deep twilight is light scattered so many times that the sums above miss it: this much comes from measurements
  L += late * vec3(.42, .94, 2.9) * (1. + 2.2 * exp(-al * 4.) * pow(.5 + .5 * dot(normalize(d.xy + 1e-6), normalize(toSun.xy + 1e-6)), 2.));
  float c = cos(al) / 1.0141;                      // on the darkest night the air itself still glows a little, from a layer 90 km up
  result = vec4(min((L * PI + vec3(.66, .84, 1.16) * 5e-9 / sqrt(1. - c * c) * T) * gain, 6e4), 1.);          // as bright as eyes will see it: the numbers in the picture cannot get as small as a night sky
}` };
/** The line where the land ends: low hills, the same every time you come back to a place. Heights in radians. */
const HILLS = `
uniform float seed, dot1;                          // dot1: the angle one dot of the picture covers
float rough(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1., 0.), vec2(127.1, 311.7)), dot(i + vec2(0., 1.), vec2(127.1, 311.7)), dot(i + vec2(1., 1.), vec2(127.1, 311.7))) + seed) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
float hills(float az, float base, float tallest, float wide, float shift) {
  vec2 q = vec2(sin(az), cos(az)) * wide + shift; float h = 0., a = .5, w = 1. / wide;
  for (int i = 0; i < 12; i++) { if (w < dot1 * 1.5) break; h += a * rough(q); q = q * 2.03 + 7.7; a *= i < 3 ? .46 : .36; w *= .5; }
  return base + tallest * h * h;
}
vec2 ridges(float az, float al) { return al > .064 ? vec2(-1.) : al < -.0032 ? vec2(1.) : vec2(hills(az, .0010, .062, 2.3, 3.), hills(az, -.0030, .034, 5.1, 11.)); }      // the farther row and the nearer one; only worked out where they can be
`;
export const skyVeil = { vertex: milkyVertex, fragment: `
in vec2 vS; out vec4 result;
uniform mat3 turn; uniform float tall;
${PI}${AIR}${HILLS}
void main() {
  vec3 d = normalize(turn * vec3(vS, -1.)); float al = asin(clamp(d.z, -1., 1.)), az = atan(d.x, d.y), edge; vec2 h = ridges(az, al); edge = max(h.x, h.y);
  vec3 straight = exp(-vec3(.00988, .01330, .02104) * 1.5 / sqrt(d.z * d.z + 1.78e-4) * step(0., d.z));      // the part that haze sends nearly straight on counts as let through in the table, but it is no longer part of the disc
  result = vec4(texture(airSun, sunUv(tall, max(d.z, 0.))).rgb * straight * clamp((al - edge) / dot1 + .5, 0., 1.), 1.);
}` };
export const skyGlow = { vertex: milkyVertex, fragment: `
in vec2 vS; out vec4 result;
uniform mat3 turn; uniform sampler2D dome; uniform float dark; uniform vec3 daylight;         // daylight: what falls on level ground, as eyes see it
${PI}${DOME}${HILLS}
void main() {
  vec3 d = normalize(turn * vec3(vS, -1.)); float al = asin(clamp(d.z, -1., 1.)), az = atan(d.x, d.y); vec2 h = ridges(az, al); float near = h.y, sky = clamp((al - max(h.x, h.y)) / dot1 + .5, 0., 1.);
  vec3 air = textureLod(dome, domeUv(d), 0.).rgb, L = air * sky; vec2 flat1 = d.xy / max(length(d.xy), 1e-4), over = vec2(-flat1.y, flat1.x) * .6;
  vec3 low = textureLod(dome, domeUv(vec3(flat1, .012)), 0.).rgb, beside = .5 * (textureLod(dome, domeUv(normalize(vec3(flat1 + over, .012))), 0.).rgb + textureLod(dome, domeUv(normalize(vec3(flat1 - over, .012))), 0.).rgb);
  float glare = dot(low, vec3(.2126, .7152, .0722)) / max(1.5 * dot(beside, vec3(.2126, .7152, .0722)), 1e-9); low /= sqrt(1. + glare * glare);      // hills shade the air in front of them, so the glare round a low Sun ends where the land begins
  if (sky < 1.) {                                  // drawn, not measured: two rows of hills and a plain, paler the farther off they are
    float plain = smoothstep(0., -.16, al), n = al > -1.4 ? rough(vec2(az * 26., al * 90.)) * .5 + rough(vec2(az * 90., al * 330.)) * .5 : .5; vec3 back = vec3(.075, .088, .062) * daylight, front = vec3(.082, .088, .052) * daylight * (.88 + .24 * n * (1. - plain)) * mix(1., .55, plain);
    float isNear = clamp((near - al) / dot1 + .5, 0., 1.); L += mix(mix(back, low, .34), mix(front, low, .07 * (1. - plain)), isNear) * (1. - sky);
  }
  result = vec4(L * dark, 0.);
}` };

// ---------------------------------------------------------------- raised ground
/** Eight tiles of a relief map laid side by side: lean towards east, lean towards north, water. */
export const landJoin = { vertex: QUAD, fragment: `
in vec2 vUv; out vec4 result; uniform sampler2D from; uniform float strips;
void main() { vec2 p = (vUv * 1024. + 8.) / 1040.; float k = 1. / strips; result = vec4(textureLod(from, vec2(p.x, p.y * k), 0.).r, textureLod(from, vec2(p.x, (p.y + 1.) * k), 0.).r, strips > 2.5 ? textureLod(from, vec2(p.x, (p.y + 2.) * k), 0.).r : 0., 1.); }` };

/** One more picture for the average of those drawn while nothing moves. */
export const gather = { vertex: QUAD, fragment: `
in vec2 vUv; out vec4 result; uniform sampler2D now, before; uniform float share;
void main() { ivec2 p = ivec2(gl_FragCoord.xy); vec4 a = texelFetch(now, p, 0); if (any(isnan(a)) || any(isinf(a))) a = vec4(0., 0., 0., 1.); result = share >= 1. ? a : mix(texelFetch(before, p, 0), a, share); }` };

/** A set piece of work, to find out how strong the graphics chip is. */
export const toil = { vertex: QUAD, fragment: `
in vec2 vUv; out vec4 result; uniform sampler2D from; uniform float turn;
void main() { vec2 p = vUv; vec4 c = vec4(0.); for (int i = 0; i < 64; i++) { vec4 q = textureLod(from, p, 0.); p = fract(p * 1.37 + q.xy + vec2(.113, .271) + turn * .01); c += q + sin(p.x * 9.) * .01; } result = c; }` };

const LEAN = `
uniform sampler2D lean; uniform vec4 leanRect; uniform float strips, lod;            // strips: greys one below the other, or 0 for the joined picture
vec3 leanAt(vec2 uv) {
  vec2 p = leanRect.xy + uv * leanRect.zw; if (strips < .5) return textureLod(lean, p, lod).rgb; p.y = clamp(p.y, .0005, .9995);
  return vec3(textureLod(lean, vec2(p.x, p.y / strips), lod).r, textureLod(lean, vec2(p.x, (p.y + 1.) / strips), lod).r, strips > 2.5 ? textureLod(lean, vec2(p.x, (p.y + 2.) / strips), lod).r : 0.);
}
`;
const NEAR = `
uniform sampler2D near; uniform vec4 nearRect; uniform float nearEdge;     // heights of a famous place: west, south, east, north; how far in from its rim they take over
float mixNear(float h, vec2 at) {
  if (nearEdge <= 0.) return h; at.x = mod(at.x + 3. * PI, 2. * PI) - PI; vec2 q = vec2(at.x - nearRect.x, nearRect.w - at.y) / (nearRect.zw - nearRect.xy); if (q.x <= 0. || q.y <= 0. || q.x >= 1. || q.y >= 1.) return h;
  vec2 e = smoothstep(vec2(0.), vec2(nearEdge), min(q, 1. - q)); return mix(h, textureLod(near, q, 0.).r, e.x * e.y);
}
`;
/** How much the ground rises from each point to the next one, towards east and towards south, km. */
export const landClimb = { vertex: QUAD, fragment: `
out vec4 result; uniform sampler2D lean; uniform vec4 leanRect, span; uniform vec2 size; uniform float strips, lod, km, most;
void main() {
  vec2 uv = gl_FragCoord.xy / size, p = leanRect.xy + uv * leanRect.zw, t; if (strips < .5) t = textureLod(lean, p, lod).rg; else { p.y = clamp(p.y, .0005, .9995); t = vec2(textureLod(lean, vec2(p.x, p.y / strips), lod).r, textureLod(lean, vec2(p.x, (p.y + 1.) / strips), lod).r); }
  t = (t * 255. - 128.) / 127. * most; result = vec4(vec2(-t.x * span.z / size.x * max(cos(span.y - uv.y * span.w), .02), t.y * span.w / size.y) * km, 0., 1.);
}` };
/** What those slopes add when a point takes the average of what its four neighbours say. It stays the same from round to round. */
export const landPush = { vertex: QUAD, fragment: `
out vec4 result; uniform sampler2D climb; uniform float around;
void main() {
  ivec2 i = ivec2(gl_FragCoord.xy), s = textureSize(climb, 0), top = s - 1; bool turn = around > .5; vec2 g = texelFetch(climb, i, 0).rg; float b = 0.;
  if (turn || i.x > 0) b += texelFetch(climb, ivec2((i.x + s.x - 1) % s.x, i.y), 0).r + g.x;
  if (turn || i.x < top.x) b -= texelFetch(climb, ivec2((i.x + 1) % s.x, i.y), 0).r + g.x;
  if (i.y > 0) b += texelFetch(climb, i - ivec2(0, 1), 0).g + g.y;
  if (i.y < top.y) b -= texelFetch(climb, i + ivec2(0, 1), 0).g + g.y;
  result = vec4(b * .125, 0., 0., 1.);
}` };
/** One step of fitting heights to slopes: each point moves to the average of where its four neighbours say it should be. */
export const landSettle = { vertex: QUAD, fragment: `
out vec4 result; uniform sampler2D from, start, push; uniform vec4 startAs, span; uniform vec2 size; uniform float around, mode;
${PI}${NEAR}
ivec2 within(ivec2 p, ivec2 s, bool turn) { return ivec2(turn ? (p.x + s.x) % s.x : clamp(p.x, 0, s.x - 1), clamp(p.y, 0, s.y - 1)); }
float at(ivec2 p) { return texelFetch(from, within(p, textureSize(from, 0), around > .5), 0).r; }
float base(ivec2 p) { vec2 c = floor(texelFetch(start, within(p, textureSize(start, 0), true), 0).rg * 255. + .5); return startAs.x + startAs.y * (c.r * 256. + c.g); }
float smoothly(vec2 p) {                             // the map of the whole world, smoothed so that its grid does not show
  vec2 s = vec2(textureSize(start, 0)), q = p * s - .5, i = floor(q), f = q - i, f2 = f * f, f3 = f2 * f, w0 = (1. - f) * (1. - f) * (1. - f) / 6., w1 = (4. - 6. * f2 + 3. * f3) / 6., w3 = f3 / 6., w2 = 1. - w0 - w1 - w3, g0 = w0 + w1, g1 = w2 + w3, a = (i - .5 + w1 / g0) / s, b = (i + 1.5 + w3 / g1) / s;
  return g0.y * (g0.x * textureLod(start, a, 0.).r + g1.x * textureLod(start, vec2(b.x, a.y), 0.).r) + g1.y * (g0.x * textureLod(start, vec2(a.x, b.y), 0.).r + g1.x * textureLod(start, b, 0.).r);
}
void main() {
  ivec2 i = ivec2(gl_FragCoord.xy); vec2 px = gl_FragCoord.xy; float h;
  if (mode > 1.5) {
    vec2 uv = px / size, q = vec2((span.x + uv.x * span.z) / (2. * PI) + .5, .5 - (span.y - uv.y * span.w) / PI);
    if (startAs.z > .5) { vec2 p = q * vec2(textureSize(start, 0)) - .5, f = fract(p); ivec2 c = ivec2(floor(p)); h = mix(mix(base(c), base(c + ivec2(1, 0)), f.x), mix(base(c + ivec2(0, 1)), base(c + 1), f.x), f.y); } else h = mixNear(smoothly(q), vec2(span.x + uv.x * span.z, span.y - uv.y * span.w));
  } else if (mode > .5) { ivec2 c = i / 2, s = (i & 1) * 2 - 1; h = (9. * at(c) + 3. * at(c + ivec2(s.x, 0)) + 3. * at(c + ivec2(0, s.y)) + at(c + s)) / 16.; }
  else h = .25 * (at(i - ivec2(1, 0)) + at(i + ivec2(1, 0)) + at(i - ivec2(0, 1)) + at(i + ivec2(0, 1))) + texelFetch(push, i, 0).r;
  result = vec4(h, 0., 0., 1.);
}` };

/** Measured heights as they are, smoothed between their dots. */
export const landCopy = { vertex: QUAD, fragment: `
out vec4 result; uniform sampler2D from; uniform vec4 rect; uniform vec2 size;
void main() {
  vec2 s = vec2(textureSize(from, 0)), q = (rect.xy + gl_FragCoord.xy / size * rect.zw) * s - .5, i = floor(q), f = q - i, f2 = f * f, f3 = f2 * f, w0 = (1. - f) * (1. - f) * (1. - f) / 6., w1 = (4. - 6. * f2 + 3. * f3) / 6., w3 = f3 / 6., w2 = 1. - w0 - w1 - w3, g0 = w0 + w1, g1 = w2 + w3, a = (i - .5 + w1 / g0) / s, b = (i + 1.5 + w3 / g1) / s;
  result = vec4(g0.y * (g0.x * textureLod(from, a, 0.).r + g1.x * textureLod(from, vec2(b.x, a.y), 0.).r) + g1.y * (g0.x * textureLod(from, vec2(a.x, b.y), 0.).r + g1.x * textureLod(from, b, 0.).r), 0., 0., 1.);
}` };

/** Heights packed into two bytes, in metres above -20 km, for the camera to read. */
export const landTell = { vertex: QUAD, fragment: `
out vec4 result; uniform sampler2D from; uniform float edge;
void main() { vec2 uv = edge + floor(gl_FragCoord.xy) / 47. * (1. - 2. * edge); float h = clamp(floor((textureLod(from, uv, 0.).r + 20.) * 1000. + .5), 0., 65535.), a = floor(h / 256.); result = vec4(a, h - a * 256., 0., 255.) / 255.; }` };

/** Puts the finished heights away; the sea is level. */
export const landKeep = { vertex: QUAD, fragment: `
out vec4 result; uniform sampler2D from; uniform vec2 size; uniform float wet;
${LEAN}
void main() { float h = texelFetch(from, ivec2(gl_FragCoord.xy), 0).r; if (wet > .5) h = max(h, 0.) * (1. - smoothstep(.3, .7, leanAt(gl_FragCoord.xy / size).b) * (1. - smoothstep(.03, .08, h))); result = vec4(h, 0., 0., 1.); }` };

const LANDS = `
uniform sampler2D land, fine; uniform vec4 fineSpan, span; uniform vec2 size; uniform vec3 sun; uniform float km, polar, stretch, high, sunSize, first, rim;
${NEAR}
float heightAt(vec2 at) {                          // height above the smooth ball, in its radii, at this longitude and latitude
  vec2 f = vec2(mod(at.x - fineSpan.x, 2. * PI), fineSpan.y - at.y) / fineSpan.zw;
  return (f.x < 1. && f.y > 0. && f.y < 1. ? textureLod(fine, f, 0.).r : mixNear(textureLod(land, vec2(at.x / (2. * PI) + .5, .5 - at.y / PI), 0.).r, at)) / km;
}
vec3 upAt(vec2 at) { float k = cos(at.y); return normalize(vec3(k * cos(at.x), k * sin(at.x), sin(at.y) * stretch)); }
`;
/** How much of the Sun's disc shows from each point: the line towards the Sun is followed until it hits ground or clears the highest peak. */
export const landLight = { vertex: QUAD, fragment: `
out vec4 result;
${PI}${LANDS}
void main() {
  vec2 uv = (gl_FragCoord.xy - rim) / (size - 2. * rim), at = vec2(span.x + uv.x * span.z, clamp(span.y - uv.y * span.w, -1.5707, 1.5707)); vec3 up = upAt(at), s = normalize(sun * vec3(1., 1., 1. / polar)); float most = 2.;
  if (dot(up, s) < -sqrt(2. * high) - sunSize) { result = vec4(0.); return; }
  float t = first, here = heightAt(at); vec3 east = normalize(vec3(-up.y, up.x + 1e-6, 0.)), S = vec3(dot(sun, east), dot(sun, cross(up, east)), dot(sun, up)), p = up * (1. + here);
  vec2 f0 = vec2(mod(at.x - fineSpan.x, 2. * PI), fineSpan.y - at.y) / fineSpan.zw, way = vec2(S.x / max(cos(at.y), .01), S.y);
  for (int i = 0; i < 150; i++) {
    if (t < .012) {                                  // close by, all is measured from this very spot: from the middle of the world, single metres would be lost in rounding
      vec2 f = f0 + vec2(way.x, -way.y) * t / fineSpan.zw; float over = here + t * S.z + .5 * t * t * (1. - S.z * S.z); if (over > high && S.z > 0.) break;
      float gap = over - (f.x > 0. && f.x < 1. && f.y > 0. && f.y < 1. ? textureLod(fine, f, 0.).r / km : heightAt(at + way * t)); most = min(most, gap / (t * sunSize)); if (most < -1.) break; t += max(gap * .5, first * .7 + t * .018); continue;
    }
    vec3 x = p + s * t; float r = length(x), h = r - 1.; if (h > high && dot(x, s) > 0.) break;
    float gap = h - heightAt(vec2(atan(x.y, x.x), atan(x.z / stretch, length(x.xy)))); most = min(most, gap / (t * sunSize)); if (most < -1.) break; t += max(gap * .5, first * .7 + t * .018);
  }
  result = vec4(smoothstep(-1., 1., most), 0., 0., 1.);
}` };

/** How much sky each point sees, and the sunlight that comes back from the slopes around it. */
export const landGlow = { vertex: QUAD, fragment: `
out vec4 result; uniform sampler2D sunMap;
${PI}${LANDS}
void main() {
  vec2 uv = (gl_FragCoord.xy - rim) / (size - 2. * rim), at = vec2(span.x + uv.x * span.z, clamp(span.y - uv.y * span.w, -1.5707, 1.5707)), full = vec2(textureSize(sunMap, 0));
  vec3 up = upAt(at), east = normalize(vec3(-up.y, up.x + 1e-6, 0.)), north = cross(up, east), S = vec3(dot(sun, east), dot(sun, north), dot(sun, up)); float round1 = 1. / max(cos(at.y), .02), here = heightAt(at), open = 0., back = 0., e = first * 1.5;
  vec2 g = vec2(heightAt(at + vec2(e * round1, 0.)) - heightAt(at - vec2(e * round1, 0.)), heightAt(at + vec2(0., e)) - heightAt(at - vec2(0., e))) / (2. * e);
  for (int i = 0; i < WAYS; i++) {
    float a = (float(i) + .5) * 2. * PI / float(WAYS), t = first * 1.6, last = here, lastT = 0.; vec2 d = vec2(cos(a), sin(a)); float own = atan(dot(g, d)), hidden = 0.;
    for (int j = 0; j < REACH; j++) {
      vec2 q = at + vec2(d.x * round1, d.y) * t; float h = heightAt(q) - .5 * t * t, lift = sin(max(atan((h - here) / t) - own, 0.)); lift *= lift;
      if (lift > hidden) {
        float slope = (h - last) / (t - lastT), facing = max(S.z - slope * dot(S.xy, d), 0.) / sqrt(1. + slope * slope); vec2 k = vec2(mod(q.x - span.x + PI, 2. * PI) - PI, span.y - q.y) / span.zw;
        if (k.x > 0. && k.x < 1. && k.y > 0. && k.y < 1.) facing *= textureLod(sunMap, (k * (full - 2. * rim) + rim) / full, 0.).r; back += (lift - hidden) * facing; hidden = lift;
      }
      last = h; lastT = t; t *= 1.8;
    }
    open += 1. - hidden;
  }
  result = vec4(open / float(WAYS), back / float(WAYS), 0., 1.);
}` };

// ---------------------------------------------------------------- tracks of storms
const TRACK = `
in vec2 info; out vec2 vInfo; out float vUp;            // day and wind; how far this side of the horizon
uniform vec3 eye; uniform float squash;
${PLACE}
void at() { vInfo = info; vec3 k = vec3(1., 1., 1. / squash), p = position * k, e = eye * k; vUp = dot(normalize(e - p), normalize(p)); gl_Position = place(position); if (vUp <= 0.) gl_Position = vec4(2., 2., 2., 1.); }
`, TRACKTINT = `
in vec2 vInfo; in float vUp; out vec4 result; uniform float now, level;
vec3 tint(float w) { return mix(mix(vec3(.80, .78, .73), vec3(1., .50, .24), smoothstep(40., 100., w)), vec3(1., .13, .10), smoothstep(105., 150., w)); }
float gone() { return (vInfo.x <= now ? 1. : .38) * smoothstep(.0, .12, vUp); }
`;
/** One dot for every six hours, paler ahead of the date shown, warmer the stronger the wind. */
export const trackDots = {
  vertex: `uniform float size; ${TRACK} void main() { at(); gl_PointSize = size * (.75 + .5 * smoothstep(60., 140., info.y)) + 2.; }`,
  fragment: `uniform float size; ${TRACKTINT}
void main() { float s = size * (.75 + .5 * smoothstep(60., 140., vInfo.y)), r = length(gl_PointCoord - .5) * (s + 2.), a = clamp(s * .5 - r + .5, 0., 1.) * gone() * .92; if (a <= 0.) discard; result = vec4(tint(vInfo.y) * a * level, a); }` };
export const trackLine = { vertex: `${TRACK} void main() { at(); }`, fragment: `${TRACKTINT} void main() { float a = gone() * .5; result = vec4(tint(vInfo.y) * a * level, a); }` };

// ---------------------------------------------------------------- earthquakes, eruptions, tsunamis, fireballs
/** Rings, glows, ash and sea waves painted on the ground. */
export const marks = {
  vertex: `
out vec3 vP;
${PLACE}
void main() { vP = position; gl_Position = place(position); }
`,
  fragment: `
in vec3 vP; out vec4 result;
uniform vec3 eye, sun; uniform float squash, level, grain; uniform int count; uniform vec4 spotAt[MOST], spotLook[MOST], wave; uniform sampler2D fluff, waves;
${PI}
vec4 sum = vec4(0.);                                     // colour already multiplied by its cover
void over(vec3 c, float a) { sum = sum * (1. - a) + vec4(c * a, a); }
float bell(float x) { return exp(-x * x); }
float hoursTo(vec2 tile, vec2 p) {                         // travel time, smoothed over the steps of the stored map
  vec2 n = vec2(512., 256.), q = clamp(p * n, vec2(2.), n - 2.) - .5, i = floor(q), f = q - i, f2 = f * f, f3 = f2 * f, w0 = (1. - f) * (1. - f) * (1. - f) / 6., w1 = (4. - 6. * f2 + 3. * f3) / 6., w3 = f3 / 6., w2 = 1. - w0 - w1 - w3, g0 = w0 + w1, g1 = w2 + w3, a = (i - .5 + w1 / g0) / n, b = (i + 1.5 + w3 / g1) / n;
  #define S(u, v) textureLod(waves, (tile + vec2(u, v)) / 5., 0.).r
  return (g0.y * (g0.x * S(a.x, a.y) + g1.x * S(b.x, a.y)) + g1.y * (g0.x * S(a.x, b.y) + g1.x * S(b.x, b.y))) * 255. / 8.;
}
float sheet(vec2 tile, vec2 p) { return textureLod(waves, (tile + clamp(p, vec2(.5 / 512., .5 / 256.), 1. - vec2(.5 / 512., .5 / 256.))) / 5., 0.).r; }
void main() {
  vec3 k = vec3(1., 1., 1. / squash), o = eye * k, d = normalize(vP * k - o), s = normalize(sun * k); float b = dot(o, d), h = b * b - dot(o, o) + 1.; if (h <= 0. || b >= 0.) discard;
  float t = -b - sqrt(h); vec3 g = normalize(o + d * t); float dot0 = t * grain * 1.1, dot1 = t * grain * (1. + .6 / max(-dot(d, g), .15)) * .7, sunny = clamp(dot(g, s) * 1.15 + .06, 0., 1.);       // dot0: about one dot of the screen, as an angle on the globe; dot1: the same, wider where the ground slopes away
  vec2 map = vec2(((atan(g.y, g.x) / (2. * PI) + .5) * 504. + 4.) / 512., acos(clamp(g.z, -1., 1.)) / PI);
  if (wave.w > 0.) {                                     // a tsunami whose journey was worked out from the depth of the sea
    float T = hoursTo(wave.xy, map), x = wave.z - T, wet = smoothstep(.35, .65, sheet(vec2(4.), map)), w = max(fwidth(T), .004);
    float hours = (1. - smoothstep(.6, 1.6, abs(fract(T + .5) - .5) / w)) * step(0., x) * .22, front = bell(x / (w * 1.4 + .03)), train = x > 0. ? exp(-x * .9) * pow(.5 + .5 * cos(x * 2. * PI / .42), 2.) * (1. - smoothstep(.1, .42, w)) : 0.;
    over(vec3(.72, .90, 1.), clamp(max(front * .95, max(train * .55, hours)), 0., 1.) * wet * wave.w);
  }
  for (int i = 0; i < count; i++) {
    vec3 C = spotAt[i].xyz; vec4 q = spotLook[i]; float ang = length(g - C); ang = 2. * asin(min(ang * .5, 1.));
    if (spotAt[i].w < .5) {                              // earthquake
      if (q.w > 0. && q.w < 3.1) over(vec3(1., .86, .74), bell((ang - q.w) / (dot1 * 1.3 + .0016)) * .55 * (1. - q.w / 3.1));
      if (ang < q.x * 1.2 + dot1 * 8.) { for (int j = 0; j < 3; j++) { float f = fract(q.z + float(j) / 3.); over(vec3(1., .235, .12), bell((ang - q.x * pow(f, .75)) / (q.x * .02 + dot1 * 1.1)) * (1. - f) * (1. - f) * q.y); } over(vec3(1., .235, .12), (1. - smoothstep(dot1 * 3.2, dot1 * 4.2, ang)) * q.y); }
    } else if (spotAt[i].w < 1.5) {                      // eruption
      if (q.x > 0. && q.w > 0. && ang < q.x * 2.4) {
        vec3 E = normalize(vec3(-C.y, C.x, 1e-6)), N = cross(C, E); vec2 a = vec2(dot(g, E), dot(g, N)) / q.x, w = a * .22 + C.xy * 7.; a.x -= .45; a.x *= .62;
        float n = textureLod(fluff, w - vec2(q.z * .02, 0.), 2.).g * .7 + textureLod(fluff, w * 2.7, 1.).r * .3; over(vec3(.30, .27, .245) * (.02 + sunny * (.75 + .5 * n)), (1. - smoothstep(.45, 1., length(a) + (n - .5) * 1.1)) * q.w);
      }
      float r = clamp(dot0 * 4.5, .0016, .028), beat = .85 + .15 * sin(q.z * 90. + C.x * 40.); sum.rgb += (vec3(1., .42, .10) * 2.6 * bell(ang / r) + vec3(1., .17, .03) * .55 * bell(ang / (r * 3.6))) * q.y * beat;
    } else if (spotAt[i].w < 2.5) {                      // tsunami at the speed of a wave over 4 km of water
      float x = q.x - ang; if (ang < q.x + .02 && ang < .5) over(vec3(.72, .90, 1.), max(bell(x / (dot1 * 1.3 + .002)), x > 0. ? exp(-x * 14.) * pow(.5 + .5 * cos(x * 90.), 2.) * .5 : 0.) * (1. - smoothstep(.2, .5, ang)) * q.y * smoothstep(.35, .65, sheet(vec2(4.), map)));
    }
#ifdef ELSEWHERE
    else if (spotAt[i].w > 3.5) {
      vec3 E = normalize(vec3(-C.y, C.x, 1e-6)), N = cross(C, E); vec2 a = vec2(dot(g, E), dot(g, N)) / q.x; vec3 light = vec3(.03 + sunny);
      if (spotAt[i].w < 4.5) {                           // the dark scar of an impact on Jupiter: a streak, a thin ring and a crescent thrown to the south-east
        a.x /= q.z; if (ang < q.x * q.z * 1.7) { float l = length(a), n = textureLod(fluff, a * .16 + C.xy * 5., 1.5).g; vec2 way = a / max(l, .001);
          float dark = max(max(.95 * bell(l / .24), .34 * bell((l - .50) / .045)), .80 * bell((l - .86) / .20) * smoothstep(.05, .75, dot(way, vec2(.62, -.78)))) * (.55 + .9 * n); over(vec3(.20, .135, .09) * light, clamp(dark * q.y, 0., .92)); }
      } else if (spotAt[i].w < 5.5) {                    // a great white storm: a bright head, and a churning tail to its east that grows right round the planet
        float turn = mod(atan(C.x * g.y - C.y * g.x, dot(C.xy, g.xy)) + 2. * PI + .7, 2. * PI) - .7, up1 = (asin(clamp(g.z, -1., 1.)) - asin(clamp(C.z, -1., 1.))) / q.x, wide = length(C.xy), x = turn * wide / q.x;
        if (abs(up1) < 3. && turn < q.z + .7) {
          vec2 w = vec2(turn * wide * 1.15, up1 * q.x * 2.9) + q.w; float n = textureLod(fluff, w, 2.2).g * .62 + textureLod(fluff, w * 2.7 + .3, 2.).g * .38, a1, reach = q.z * wide / q.x;
          if (q.z > .3) {
            float along = x / max(reach, 1.), swirl = up1 + .5 * sin(x * .8 + q.w * 9.) * smoothstep(1., 4., x) + (n - .5) * 1.5;
            a1 = max(bell(length(vec2(x / 1.7, up1)) * 1.15) * (.8 + .4 * n), x > 0. ? bell(swirl / (.72 + .5 * smoothstep(0., .5, along))) * (1. - smoothstep(.72, 1., along)) * mix(.95, .5, along) * (.30 + .75 * smoothstep(.34, .62, n)) : 0.);
          } else a1 = bell(length(vec2(x / 2.4, up1 * 1.3 + (n - .5) * 1.4 * smoothstep(0., 2., abs(x))))) * (.35 + .95 * smoothstep(.30, .66, n));      // a passing patch of cloud
          over(vec3(1., .97, .90) * light * .97, clamp(a1 * q.y, 0., .95));
        }
      } else if (spotAt[i].w < 6.5) {                    // a dark oval, with white clouds pushed up along its edge
        if (ang < q.x * 2.4) { float l = length(vec2(a.x, a.y / q.z)), n = textureLod(fluff, a * vec2(.12, .3) + C.xy * 3., 1.).g; over(vec3(.045, .10, .30) * light, (1. - smoothstep(.55, 1.12, l)) * q.y);
          float rim = bell((l - 1.10) / .13) * smoothstep(.1, .8, q.w * a.y / q.z / max(l, .01)) * smoothstep(.30, .62, n + .12 * cos(a.x * 3.)); over(vec3(.94, .97, 1.) * light, clamp(rim * .9 * step(.01, abs(q.w)) * q.y, 0., .9)); }
      } else { float r = max(dot1 * 3.2, q.x), beat = .9 + .1 * sin(q.z * 30. + C.x * 50.); sum.rgb += (vec3(1., .50, .16) * 1.9 * bell(ang / r) + vec3(1., .20, .04) * .42 * bell(ang / (r * 3.4))) * q.y * beat * mix(1., .22, sunny); }      // lava glowing on Io, plainest at night
    }
#endif
    else { float r = max(dot1 * 4., .0008); sum.rgb += (vec3(1., .96, .86) * 9. * bell(ang / r) + vec3(1., .72, .45) * 1.1 * exp(-ang / max(q.x, r * 1.5))) * q.y * mix(1., pow(1. - q.z, 3.), step(.999, q.y)); }      // a fireball
  }
  if (sum.a <= .001 && dot(sum.rgb, vec3(1.)) <= .001) discard; result = vec4(sum.rgb * level, sum.a);
}` };

// ---------------------------------------------------------------- northern and southern lights
/** Glowing curtains between 95 and 350 km up, added together along each line of sight: green oxygen low down, red high up. */
export const aurora = {
  vertex: `
out vec3 vP;
${PLACE}
void main() { vP = position; gl_Position = place(position); }
`,
  fragment: `
in vec3 vP; out vec4 result;
uniform vec3 eye, sun, north, south, night; uniform float squash, open, power, storm, clock, arcs; uniform vec2 band; uniform sampler2D fluff;
${PI}
const float TOP = 1.055, KM = 6378.137, THIN = .085;   // THIN: how thick a curtain is, as a share of the gap to the next
float noise(vec2 p, float lod) { return textureLod(fluff, p, lod).g - .5; }
// Curtains hang wherever this number is whole. It grows from the pole side of the ring to the other, and folds as it goes round.
float folds(float w, float turn) { return (w - band.x) / (band.y - band.x) * arcs + noise(vec2(turn * 2. + clock * .00006, w * 1.7 + clock * .00005), 4.8) * 5.2 + noise(vec2(turn * 9. + clock * .0006, w * 1.6 - clock * .00008), 3.) * .75 + noise(vec2(turn * 41. - clock * .005, clock * .0015), 2.) * .16; }
float passed(float g) { float n = floor(g + .5); return n + .5 * tanh((g - n) / THIN) / tanh(.5 / THIN); }      // how much curtain lies before this point: thin ones are never missed, however long the steps
void main() {
  vec3 toBall = vec3(1., 1., 1. / squash), o = eye * toBall, d = normalize(vP * toBall - o), s = normalize(sun * toBall); float b = dot(o, d); vec3 side = o - d * b; float c = dot(side, side), high = TOP * TOP - c; if (high <= 0.) discard;
  float a = max(0., -b - sqrt(high)), e = -b + sqrt(high); if (c < 1. && b < 0.) e = -b - sqrt(1. - c);
  vec3 p0 = normalize(o + d * a), p1 = normalize(o + d * e), mid = normalize(p0 + p1); vec3 pole = dot(mid, north) > 0. ? north : south;
  if (acos(clamp(dot(mid, pole), -1., 1.)) > band.y + .06 + acos(clamp(dot(p0, p1), -1., 1.)) * .5 || min(dot(p0, s), dot(p1, s)) > .1) discard;
  vec3 e1 = normalize(night - pole * dot(night, pole)), e2 = cross(pole, e1); float G = 0., R = 0., V = 0., was = 0.; int N = c > 1. && e - a > .11 ? 40 : e - a > .11 ? 30 : 22; float shift = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), t = a; bool fresh = true;
  for (int i = 0; i <= N; i++) {                    // from among the lights, steps start short and grow; from outside they are all the same
    float u = clamp((float(i) + shift) / float(N), 0., 1.), t1 = a + (e - a) * (a > 0. ? u : u * u), step1 = t1 - t; t = t1; vec3 q = o + d * t1; float rq = length(q); if (rq < 1.0125) { fresh = true; continue; } q /= rq;
    float w = acos(clamp(dot(q, pole), -1., 1.)), x = (w - band.x) / (band.y - band.x); if (x < -.35 || x > 1.3) { fresh = true; continue; }
    float turn = atan(dot(q, e2), dot(q, e1)) / (2. * PI), g = folds(w, turn), from = was, jump = g - from; bool first = fresh; was = g; fresh = false; if (first) continue;
    // light from the curtains crossed on this stretch comes from the very spot where they were crossed
    float sheet, at = .5, which = floor(max(g, from) + .5); if (abs(jump) < .004) { float z = g - floor(g + .5), k = 1. / cosh(z / THIN); sheet = .5 / THIN * k * k; } else { sheet = (passed(g) - passed(from)) / jump; at = clamp((which - from) / jump, 0., 1.); }
    vec3 p = o + d * (t1 - step1 * (1. - at)); float r = length(p), h = (r - 1.) * KM; if (h < 90.) continue; p /= r;
    float dark = 1. - smoothstep(-.12, .06, dot(p, s)); if (dark <= 0.) continue;
    float spread = smoothstep(-.3, .12, x) * (1. - smoothstep(.55, 1.25, x)), midnight = .55 + .45 * cos(turn * 2. * PI), lively = 0., rays = .6; if (spread < .01) continue;
    if (sheet > .01) { lively = smoothstep(-.10, .24, noise(vec2(turn * 3. + which * .377 - clock * .0002, which * .219 + clock * .002), 4.4)); if (lively > .02) rays = mix(.6, .35 + 1.3 * smoothstep(-.22, .3, noise(vec2(turn * 67. + clock * .0125, w * 3.), clamp(log2(step1 * KM / 9.), 1., 4.)) * .72 + .72 * noise(vec2(turn * 53. - clock * .01, w * 3. + clock * .003), clamp(log2(step1 * KM / 9.), 1., 4.))), smoothstep(.02, .3, lively)); }
    float glow = spread * dark * midnight * (.02 + .42 * sheet * (.05 + .95 * lively * lively) * rays) * step1 * KM / 52.;
    G += glow * smoothstep(95., 107., h) * exp(-max(h - 107., 0.) / (30. + 22. * rays)); R += glow * smoothstep(150., 230., h) * exp(-max(h - 230., 0.) / 60.) * (.03 + .30 * storm * storm); V += glow * smoothstep(90., 96., h) * exp(-max(h - 96., 0.) / 7.) * storm;
  }
  // brightness in thousands of rayleighs, weighed the way eyes used to the dark weigh colours: green counts most
  vec3 K = vec3(R, G, V) * power; float Y = K.y + .16 * K.x + .25 * K.z; if (Y < .004) discard;
  vec3 hue = (K.y * vec3(.12, 1.18, .42) + K.x * vec3(.80, .06, .13) + K.z * vec3(.55, .13, .85)) / Y; hue /= max(lum(hue), .001); hue = mix(hue, vec3(1.), .12); hue *= min(1., 2.6 / max(hue.r, max(hue.g, hue.b)));
  float seen = .017 * (pow(1. + Y, .6) - 1.), colour = smoothstep(.45, 2.1, log(1. + Y + .3 * K.x) / 2.302585);        // the Milky Way is about 1. Below 3 or so eyes see no colour
  result = vec4(mix(vec3(.93, 1.01, .98), hue, colour) * seen * open, 0.);
}` };

// ---------------------------------------------------------------- rings
export const ring = {
  vertex: `
out vec3 vP;
${PLACE}
void main() { vP = position; gl_Position = place(position); }
`,
  fragment: `
in vec3 vP; out vec4 result;
uniform sampler2D ringMap, ringLight; uniform vec2 ringSpan; uniform vec3 eye, sun; uniform float squash, sunSize, ringGain;
${PI}${SHADE}
void main() {
  float r = length(vP.xy), u = (r - ringSpan.x) / (ringSpan.y - ringSpan.x); if (u <= 0. || u >= 1.) discard;
  vec4 c = texture(ringMap, vec2(u, .5)); vec3 way = texture(ringLight, vec2(u, .5)).rgb, v = normalize(eye - vP), glow;
  float up = max(abs(v.z), .012), sunUp = max(abs(sun.z), .0008), turn = acos(clamp(dot(sun, v), -1., 1.));
  float cover = 1. - pow(c.a, 1. / up), bright;
  // sunlit face: brightest looking along the sunbeams; far face: only what filters through the gaps
  if (sun.z * v.z > 0.) bright = mix(way.r, way.g * .75, smoothstep(.5, 2.4, turn)) * 2. * sunUp / (sunUp + up) * (1. + .35 * exp(-turn * 9.));
  else bright = way.b * .55 * sunUp / (sunUp + up * .5) * mix(1., 1.6, smoothstep(1.2, 2.9, turn));
  // the planet's shadow falls across the rings
  vec3 s = normalize(vec3(sun.xy, sun.z / squash)); float b = dot(vP, s); float gap = sqrt(max(0., dot(vP, vP) - b * b)) - 1.;
  float lit = b < 0. ? smoothstep(-.0015 - sunSize * -b, .0015 + sunSize * -b, gap) : 1.;
  lit *= sunlight(vP, sun, sunSize, glow);
  result = vec4(c.rgb * bright * ringGain * lit, cover);
}` };

// ---------------------------------------------------------------- the Sun's face
const SUNLIGHT = `
uniform vec4 tint;                                 // the colour of the dark filter the Sun is seen through close up; w: contrast
vec3 sunlight(float m) {                           // measured darkening towards the edge, in red, green and blue light (Neckel 2005)
  const vec3 w = vec3(.610, .550, .465); vec3 i = 1. / w, j = i * i * i * i * i;
  return tint.rgb * pow(max(vec3(1e-4), (.75267 - .265577 * i) + m * ((.93874 + .265577 * i - .004095 * j) + m * ((-1.89287 + .012582 * j) + m * ((2.42234 - .017117 * j) + m * ((-1.71150 + .011977 * j) + m * (.49062 - .003347 * j)))))), vec3(tint.w));
}
float hash1(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
float wave1(float x, float seed) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(hash1(i + seed), hash1(i + 1. + seed), f); }
float round1(float a, float n, float seed) { float x = a * n / 6.2831853, i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(hash1(mod(i, n) + seed), hash1(mod(i + 1., n) + seed), f); }     // noise around a circle
float grain2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float n = i.x + i.y * 57.; return mix(mix(hash1(n), hash1(n + 1.), f.x), mix(hash1(n + 57.), hash1(n + 58.), f.x), f.y); }
`;
const ONSUN = `
in vec4 at, look; out vec2 vQ; out vec3 vN; flat out vec4 vLook; flat out float vSize;
${PLACE}
void main() {                                      // a patch laid on the Sun: at = where and how large, in Sun radii
  vec3 E = normalize(vec3(-at.y, at.x, 0.)), N = cross(at.xyz, E); vQ = position.xy * EDGE; vLook = look; vSize = at.w; vN = normalize(at.xyz + (E * vQ.x + N * vQ.y) * at.w); gl_Position = place(vN);
}
`;

/** A sheet of granules, the tops of columns of hot gas, that repeats without a seam. Red: granules; green: the wide net they drift into. */
export const granules = { vertex: QUAD, fragment: `
in vec2 vUv; out vec4 result;
vec2 dice(vec2 p, float n) { p = mod(p, n); vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float soft(vec2 p, float n) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(dice(i, n).x, dice(i + vec2(1, 0), n).x, f.x), mix(dice(i + vec2(0, 1), n).x, dice(i + 1., n).x, f.x), f.y); }
vec3 cells(vec2 p, float n) {                       // distance to the nearest edge between cells, to the middle of the cell, and a number for the cell
  vec2 i = floor(p), f = fract(p), best = vec2(0.), at = vec2(0.); float d = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), r = g + .08 + .84 * dice(i + g, n) - f; float e = dot(r, r); if (e < d) { d = e; best = r; at = i + g; } }
  float edge = 9.; for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 g = vec2(x, y), r = g + .08 + .84 * dice(i + g, n) - f, s = r - best; if (dot(s, s) > 1e-4) edge = min(edge, dot(.5 * (r + best), normalize(s))); }
  return vec3(edge, sqrt(d), dice(at + 17., n).y);
}
void main() {
  vec2 p = vUv * 44.; p += .42 * (vec2(soft(vUv * 88., 88.), soft(vUv * 88. + 31., 88.)) - .5) + .16 * (vec2(soft(vUv * 220., 220.), soft(vUv * 220. + 7., 220.)) - .5);
  vec3 c = cells(p, 44.), w = cells(vUv * 7. + .5 * (vec2(soft(vUv * 14., 14.), soft(vUv * 14. + 5., 14.)) - .5), 7.); float lane = smoothstep(.0, .17, c.x);
  float g = mix(.10, .60 + .26 * (c.z - .5) + .12 * (soft(vUv * 176., 176.) - .5) + .10 * (1. - smoothstep(.1, .5, c.y)) - .05, lane); if (c.z > .86) g -= .16 * (1. - smoothstep(.02, .10, abs(c.y - .16)));            // some large cells split in the middle
  result = vec4(g, 1. - smoothstep(.0, .16, w.x) * .75, 0., 1.);
}` };

/** Sunspots: a dark heart with a paler fringe of fine threads. Laid over the Sun by keeping whichever is darker. */
export const sunSpots = {
  vertex: ONSUN.replace('EDGE', '1.35'),
  fragment: `
in vec2 vQ; in vec3 vN; flat in vec4 vLook; flat in float vSize; out vec4 result;
uniform vec3 eye; uniform float level, detail, time;
${SUNLIGHT}
void main() {
  vec3 n = normalize(vN); float m = dot(n, normalize(eye - n)); if (m <= .01) discard;
  float d = length(vQ), a = atan(vQ.y, vQ.x) + 3.14159265, s = vLook.x, fine = 1. / max(length(fwidth(vQ)), 1e-5);     // fine: pixels across the spot's radius
  float rim = 1. + .30 * (round1(a, 5., s) - .5) + .16 * (round1(a, 13., s + 9.) - .5) + .10 * (round1(a, 47., s + 23.) - .5), heart = .47 * (1. + .55 * (round1(a, 4., s + 31.) - .5) + .30 * (round1(a, 11., s + 43.) - .5));
  float soft = clamp(1.5 / max(fine, 1.), .02, .5), out1 = 1. - smoothstep(rim - .06 - soft, rim + .03 + soft * .5, d); if (out1 <= 0.) discard;
#ifdef CLEARED
  result = vec4(sunlight(m) * level, 1.) * out1 * vLook.y; return;               // first the boiling gas is wiped away where a spot will be
#endif
  float swirl = a + .35 * (wave1(d * 3., s) - .5), out2 = d * 3.1 - time * .5, k = floor(out2), f2 = fract(out2), thread = mix(round1(swirl, 90., s + k * 7.) * .6 + round1(swirl, 170., s + 3. + k * 5.) * .4, round1(swirl, 90., s + (k + 1.) * 7.) * .6 + round1(swirl, 170., s + 3. + (k + 1.) * 5.) * .4, smoothstep(.0, 1., f2));      // the threads stream slowly outwards
  float inner = 1. - smoothstep(heart - .05 - soft * .5, heart + .06 + soft * .5, d), bridge = hash1(s + 5.) > .72 ? 1. - smoothstep(.03, .10, abs(vQ.x * cos(s) + vQ.y * sin(s) + .12 * sin(d * 7. + s))) : 0.;
  vec3 fringe = vec3(.66, .56, .44) * (1. + (thread - .5) * .62 * smoothstep(10., 40., fine)), dark = vec3(.105, .055, .025) * (1. + .5 * (grain2(vQ * 9. + s) - .5)); dark = mix(dark, fringe * .92, bridge * .75);
  vec3 f = mix(vec3(1.), mix(fringe, dark, inner), out1); f = mix(mix(vec3(1.), vec3(.22, .13, .07), 1. - smoothstep(rim * .55, rim * .95, d)), f, vLook.y);           // tiny pores have no fringe
  result = vec4(sunlight(m) * f * level, 1.);
}` };

/** Arches of glowing gas that stand over the spots, held up by their magnetism: from one foot to the other, with the gas running down both legs. */
export const sunLoops = {
  vertex: `
in vec4 foot1, foot2, mood; out vec2 vAt; out vec3 vN; flat out vec4 vMood; uniform vec3 eye; uniform float dot1;        // foot1.w: height, foot2.w: width, mood: seed, brightness, lean
${PLACE}
vec3 arch(float s) { vec3 M = .5 * (foot1.xyz + foot2.xyz), c = .5 * (foot2.xyz - foot1.xyz), up = normalize(M), side = normalize(cross(c, up)); float a = s * 3.14159265; return M - c * cos(a) * (1. + .12 * sin(a) * sin(mood.x)) + (up * cos(mood.z) + side * sin(mood.z)) * foot1.w * sin(a); }
void main() {
  float s = position.x; vec3 q = arch(s), along = arch(min(1., s + .01)) - arch(max(0., s - .01)), across = normalize(cross(along, eye - q)); float w = max(foot2.w, length(eye - q) * dot1 * .7);
  vAt = vec2(s, position.y); vN = q; vMood = vec4(mood.xy, foot2.w / w, length(foot2.xyz - foot1.xyz)); gl_Position = place(q + across * position.y * w);
}
`,
  fragment: `
in vec2 vAt; in vec3 vN; flat in vec4 vMood; out vec4 result; uniform vec3 eye; uniform float level, time, show;
${PI}
${SUNLIGHT}
void main() {
  vec3 q = vN; vec3 d = normalize(q - eye); float b = dot(eye, d), h = b * b - dot(eye, eye) + 1.; float far = length(q - eye); bool face = h > 0. && b < 0.; if (face && -b - sqrt(h) < far - .0004) discard;           // behind the Sun
  float s = vAt.x, half1 = abs(s - .5) * 2., run = (1. - half1) * 7. + time * 1.6, seed = vMood.x;                 // blobs of cooling gas rain down both legs
  float beads = .35 + .9 * pow(wave1(run + seed, seed), 2.) + .35 * wave1(run * 3.1 + seed, seed + 5.), thread = exp(-vAt.y * vAt.y * 4.5), core = exp(-vAt.y * vAt.y * 28.); float ends = smoothstep(0., .05, s) * (1. - smoothstep(.95, 1., s));
  result = vec4((vec3(1., .34, .20) * thread * .55 + vec3(1., .72, .46) * core * .55) * beads * ends * vMood.y * vMood.z * show * level * (face ? .30 : 2.4) * smoothstep(.03, .14, far), 0.);           // against the bright face they hardly show
}` };

/** A flare: two bright ribbons that move apart, wrapped in a glow. */
export const sunFlares = {
  vertex: ONSUN.replace('EDGE', '1.'),
  fragment: `
in vec2 vQ; in vec3 vN; flat in vec4 vLook; flat in float vSize; out vec4 result;
uniform vec3 eye; uniform float level, detail;
${SUNLIGHT}
void main() {
  vec3 n = normalize(vN); float m = dot(n, normalize(eye - n)); if (m <= 0.) discard; vec2 p = vQ * 5.; p = mat2(.94, .34 * vLook.w, -.34 * vLook.w, .94) * p; float s = vLook.x, x = p.x;
  float bend = .20 * sin(x * 1.7 + s) + .09 * sin(x * 4.3 + s * 2.) + .035 * sin(x * 11. + s * 3.), gap = .13 + .36 * vLook.z, ends = 1. - smoothstep(.75, 1.25, abs(x)), up = p.y - gap - bend, down = p.y + gap - bend * .75;
  float beads = .45 + 1.1 * pow(wave1(x * 13. + 40., s), 2.), ribbon = ends * ((exp(-pow(up / .045, 2.)) + .30 * exp(-pow(up / .13, 2.))) * beads + (exp(-pow(down / .040, 2.)) + .30 * exp(-pow(down / .12, 2.))) * (1.5 - beads * .6));
  float lean = x + p.y * .22 + .05 * sin(p.y * 6. + s), loops = ends * (1. - smoothstep(gap - .05, gap + .06, abs(p.y - bend))) * pow(.5 + .5 * sin(lean * 46. + 5. * wave1(lean * 7. + 30., s + 6.)), 5.) * (.25 + .75 * wave1(lean * 9. + 50., s + 8.)) * smoothstep(.05, .5, vLook.z);          // arches of glowing gas that join the two ribbons
  float glow = exp(-dot(p, p) * 1.1) * .16 + exp(-length(p) * 1.3) * .08 * (1. - smoothstep(3., 5., length(p)));
  result = vec4((vec3(1., .95, .86) * ribbon * 2.6 + vec3(1., .80, .52) * loops * .9 + vec3(1., .66, .34) * glow * 2.) * vLook.y * level * smoothstep(0., .12, m), 0.);
}` };

/** Gas thrown off by a storm: a thin, uneven bubble, brightest where the eye looks along its skin. */
export const stormCloud = {
  vertex: `
in vec3 dir, out1; out vec3 vV, vN, vDir;
void main() { vec3 p = mat3(viewMatrix) * position; vV = p; vN = mat3(viewMatrix) * out1; vDir = dir; vec4 c = projectionMatrix * vec4(p, 1.); c.z = 0.; gl_Position = c; }
`,
  fragment: `
in vec3 vV, vN, vDir; out vec4 result;
uniform vec3 axis; uniform float level, seed; uniform int hiders; uniform vec4 hider[8]; uniform float hiderFar[8];
float hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
void main() {
  float far = length(vV); vec3 d = vV / far, q = normalize(vDir);
  for (int i = 0; i < 8; i++) { if (i >= hiders) break; if (far > hiderFar[i] && dot(d, hider[i].xyz) > 0. && length(cross(d, hider[i].xyz)) < hider[i].w) discard; }
  float edge = 1. - abs(dot(normalize(vN), d)), lead = dot(q, axis), rays = noise(vec3(q - axis * lead) * 9. + seed), knots = noise(q * 5. + seed * 2.) * .6 + noise(q * 13. + seed) * .4;
  float skin = (.05 + pow(edge, 2.6)) * (.45 + .75 * smoothstep(-.7, .9, lead)) * (.35 + .8 * knots) * (.6 + .8 * rays * (1. - smoothstep(0., .9, lead))) * smoothstep(0., .16, 1. - edge);
  result = vec4(mix(vec3(1., .62, .42), vec3(1., .86, .74), smoothstep(.3, 1., edge)) * skin * level, 0.);
}` };

export const sunFace = {
  vertex: `
out vec3 vP;
${PLACE}
void main() { vP = position; gl_Position = place(position); }
`,
  fragment: `
in vec3 vP; out vec4 result;
uniform vec3 eye; uniform float level, detail, time, coarse, grain1;            // grain1: one dot of the screen, as an angle; coarse: size of the bubbles of gas, beside those on the Sun
${PI}
${SUNLIGHT}
uniform sampler2D grains;
vec2 patch1(vec2 uv, float now) {                    // gas wells up for minutes, then gives way to new cells: two sheets take turns
  float a = floor(now), f = now - a, b = floor(now + .5), g = now + .5 - b; vec2 p = texture(grains, uv + vec2(.37, .61) * a).rg, q = texture(grains, uv.yx + vec2(.53, .29) * b + .5).rg; return mix(q, p, smoothstep(.25, .75, 1. - abs(2. * f - 1.)));
}
vec2 cells(vec3 n, vec3 w, float k, float now) {     // the sheets of cells, wrapped round the ball from three sides
  vec2 g = vec2(0.); if (w.x > .02) g += w.x * patch1(n.yz * k, now); if (w.y > .02) g += w.y * patch1(n.zx * k + .3, now + .33); if (w.z > .02) g += w.z * patch1(n.xy * k + .7, now + .66); return g;
}
vec2 toss(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float wisps(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(toss(i).x, toss(i + vec2(1., 0.)).x, f.x), mix(toss(i + vec2(0., 1.)).x, toss(i + 1.).x, f.x), f.y); }
/** Close up: columns of hot gas that well up, spread and sink again. Each swells from nothing, pushes its neighbours aside and fades back into the dark lanes. x: brightness, y: how deep in a lane. */
vec2 boil(vec2 p, float t, float sharp) {
  p += .34 * (vec2(wisps(p * 1.3 + 9.), wisps(p * 1.3 + 71.)) - .5) + sharp * .13 * (vec2(wisps(p * 4.7 + 23.), wisps(p * 4.7 + 57.)) - .5); vec2 i = floor(p), f = p - i, to = vec2(0.), who = vec2(0.); float a = 9., b = 9., life = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(x, y), h = toss(i + o); float at = t * (.7 + .6 * h.y) + h.x * 9., turn = floor(at), age = at - turn; vec2 g = toss(i + o + turn * 17.), d = o + .5 + (g - .5) * .8 - f; float big = smoothstep(0., .25, age) * (1. - smoothstep(.70, 1., age)), k = sqrt(dot(d, d)) + .42 * (1. - big) + .20 * g.y;
    if (k < a) { b = a; a = k; to = d; who = g; life = age; } else if (k < b) b = k;
  }
  float gap = b - a, mid = .52 * smoothstep(-.03, .30, gap) + .48 * smoothstep(.0, 1., gap), r = length(to), q = fract(t * 2.3), z = fract(q + .5);         // the threads inside a column stream outwards: two copies grow and take turns
  float stream = mix(wisps((to * (9. - 5. * z)) + who * 40.), wisps((to * (9. - 5. * q)) + who * 40. + 19.), abs(2. * z - 1.)); mid *= 1. - .30 * smoothstep(.55, .9, life) * (1. - smoothstep(.0, .34, r)) * step(.55, who.x);           // a big one goes dark in the middle and breaks up
  return vec2(mix(.26, 1.16 + .28 * (who.x - .5) + .14 * (1. - life), mid) + (stream - .5) * .24 * sharp * (.4 + .6 * mid), 1. - smoothstep(.0, .2, gap));
}
vec2 boiling(vec3 n, float t, float sharp) {          // laid over the six sides of a cube
  vec3 a = abs(n), w = pow(a / max(a.x, max(a.y, a.z)), vec3(28.)); w /= w.x + w.y + w.z; vec2 g = vec2(0.); const float k = 640.;          // columns 1,000 km wide
  if (w.x > .02) g += w.x * boil(atan(n.yz / a.x) * k + 300., t, sharp); if (w.y > .02) g += w.y * boil(atan(n.zx / a.y) * k + 1700., t, sharp); if (w.z > .02) g += w.z * boil(atan(n.xy / a.z) * k + 2900., t, sharp); return g;
}
void main() {
  vec3 n = normalize(vP), v = normalize(eye - vP), w = pow(abs(n), vec3(8.)); float m = clamp(dot(n, v), 0., 1.), now = time * .9, k = 17.4 / coarse; w /= w.x + w.y + w.z; vec2 g = cells(n, w, k, now);
  if (coarse > 4.) {                                 // in a giant the gas rises in a few huge, uneven bubbles, with smaller ones in between
    vec3 bent = n + .07 * vec3(g.y, texture(grains, n.yz * .4).g, texture(grains, n.zx * .4 + .3).g); float big = cells(bent, w, k * .13, now * .4).x, mid = cells(n, w, k * .42, now * .7 + .2).x, patches = texture(grains, n.xy * .21 + n.z * .13).g + texture(grains, n.yz * .17 + .4).g - 1.25;
    float glow = 1. + detail * (.55 * (big - .5) + .26 * (mid - .5) + .14 * (g.x - .5) + .16 * patches); result = vec4(sunlight(m) * pow(vec3(max(glow, .1)), vec3(1., 1.4, 1.9)) * level, 1.); return;      // cooler gas is redder
  }
  float wide = texture(grains, n.xy * 1.9 + n.z).g + texture(grains, n.yz * 2.3 + .4).g - 1., grain = 1. + detail * ((g.x - .5) * .72 * (.35 + .65 * m) + (g.y - .5) * .08 + wide * .07);
  grain += detail * (1. - smoothstep(.05, .75, m)) * smoothstep(.02, .10, m) * smoothstep(.62, .95, g.y * .55 + (wide * .5 + .5) * .5) * .16;                      // bright veins between the big cells, seen near the edge
  float dot1 = length(eye - vP) * grain1, close = 1. - smoothstep(.00032, .00080, dot1);          // dot1: one dot of the screen, in radii
  if (close > 0. && coarse < 1.5) { vec2 b = boiling(n, time * .62, 1. - smoothstep(.00004, .00016, dot1)); float net = smoothstep(.55, .95, 1. - g.y), spark = b.y * net * smoothstep(.45, .8, wisps(n.xy * 900. + n.z * 1300. + time * .3)); grain = mix(grain, 1. + detail * ((b.x - .96) * .80 + wide * .07 + spark * .40 + (g.y - .5) * .05), close); }
  result = vec4(sunlight(m) * mix(vec3(grain), pow(vec3(max(grain, .05)), vec3(.92, 1.22, 1.6)), close) * level, 1.);               // sinking gas is cooler, so redder
}` };

/** Planets of other stars. Their size is known, their looks are not: gas in bands (0), rock and water under clouds (1), haze (2), glowing clouds (3) and lava (4). */
export const strange = { vertex: sunFace.vertex, fragment: `
in vec3 vP; out vec4 result;
uniform vec3 eye, sun, hueA, hueB, hueC, ember; uniform vec4 form; uniform float level, fill, hot, seed, time;     // form: kind, bands, share of land, share of cloud; ember: its own glow; hot: how much of that stays on the day side
${PI}
float dice3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float soft3(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); vec2 o = vec2(0., 1.);
  return mix(mix(mix(dice3(i), dice3(i + o.yxx), f.x), mix(dice3(i + o.xyx), dice3(i + o.yyx), f.x), f.y), mix(mix(dice3(i + o.xxy), dice3(i + o.yxy), f.x), mix(dice3(i + o.xyy), dice3(i + 1.), f.x), f.y), f.z);
}
float grain;                                       // the finest detail worth adding, in radii
float many(vec3 p, float size) { float s = 0., k = .5, all = 0.; for (int i = 0; i < 8; i++) { float seen = 1. - smoothstep(.25, .9, grain * size); if (seen <= 0.) break; s += k * mix(.5, soft3(p), seen); all += k; k *= .52; p = p * 2.03 + 17.1; size *= 2.03; } return all > 0. ? s / all : .5; }
void main() {
  vec3 n = normalize(vP), v = normalize(eye - vP), s = vec3(seed, seed * .37, seed * 1.71); grain = length(fwidth(n)); float mu0 = dot(n, sun), mu = clamp(dot(n, v), 0., 1.), kind = form.x, fire = 0.; vec3 c;
  float drift = many(n * 2.6 + s, 2.6), wind = many(vec3(n.xy * 3.4, n.z * 13.) + s + drift * 1.5, 13.), belt = many(vec3(3., 7., n.z * form.y + (drift - .5) * .42) + s, form.y);
  if (kind < .5 || kind > 2.5 && kind < 3.5) {
    float b = smoothstep(.36, .64, belt * .62 + wind * .38); c = mix(hueB, hueA, b); c = mix(c, hueC, .7 * smoothstep(.58, .72, wind * .6 + belt * .4)); fire = kind > 1. ? pow(1. - smoothstep(.34, .66, belt * .45 + wind * .55), 1.5) * 1.5 + .06 : .72 + .5 * (wind - .5) + .3 * (1. - b);
  } else if (kind < 1.5) {
    float h = many(n * 1.7 + s, 1.7) * .72 + many(n * 6.1 + s, 6.1) * .28, dry = smoothstep(-.012, .02, h - .5 - (.5 - form.z) * .34), cloud = smoothstep(.0, .20, many(vec3(n.xy * 2.1, n.z * 4.6) + s * 2. + drift * 1.6, 4.6) - .5 - (.5 - form.w) * .42);
    c = mix(hueA, hueB * (.62 + .76 * many(n * 11. + s, 11.)), dry); vec3 half1 = normalize(sun + v); c += (1. - dry) * .5 * pow(max(dot(n, half1), 0.), 60.) * step(0., mu0); c = mix(c, hueC, cloud * .92);
  } else if (kind < 2.5) c = mix(hueB, hueA, .5 + 1.1 * (belt - .5) + .5 * (wind - .5));
  else {                                           // a dark crust, cracked over molten rock, and a lake of it where the star stands overhead
    float a = many(n * 3.1 + s, 3.1), b = many(n * 8.3 + s * 3., 8.3), crack = pow(1. - abs(2. * a - 1.), 14.) * .8 + pow(1. - abs(2. * b - 1.), 18.) * .5, lake = smoothstep(.62, .86, mu0 + .34 * (a - .5) + .20 * (b - .5)); c = mix(hueB, hueA, b) * (1. - lake); fire = crack * .5 + lake * (.62 + .5 * wind);
  }
  float lit = max(mu0, 0.) * smoothstep(-.02, .05, mu0), rim = pow(1. - mu, 3.); c *= pow(max(lit, 1e-4), .9) * pow(max(mu, .02), -.1) + fill * (.35 + .65 * mu); if (kind > 1.5 && kind < 2.5 || kind > .5 && kind < 1.5) c += hueC * rim * lit * .5;
  result = vec4((c + ember * fire * mix(1., smoothstep(-.30, .85, mu0), hot) * pow(max(mu, .02), .35)) * level, 1.);
}` };

/** Light spilling around the Sun inside an eye or a lens, and the corona when the disc is hidden. */
export const glare = {
  vertex: `
uniform vec3 at; uniform vec2 size; out vec2 vQ;
void main() { vQ = position.xy; gl_Position = vec4(at.xy + position.xy * size, 0., 1.); }
`,
  fragment: `
in vec2 vQ; out vec4 result;
uniform float strength, disc, corona, reachPx, spin, part;  // disc: radius of the Sun's face in units of this sprite; part: how much of it shows
uniform vec3 veil, hue;                               // whatever stands in front of it: place and radius; colour of its light
${PI}
float hash(float x) { return fract(sin(x * 127.1) * 43758.5453); }
float noise(float x) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(hash(i), hash(i + 1.), f); }
void main() {
  float r = length(vQ); if (r >= 1.) discard;
  // when little of the Sun is left, the glare gathers at the last bright sliver (the "diamond ring")
  float left = sqrt(part), face = disc * reachPx * left; vec2 spark = veil.z > 0. ? -veil.xy / max(length(veil.xy), 1e-4) * disc * (1. - left) : vec2(0.);
  float edge = 1. - smoothstep(.45, 1., r), q = max(0., length(vQ - spark) * reachPx - face) / (7. + face * .55);
  vec3 c = strength * edge * (hue * .62 / (1. + 1.7 * q + q * q) + mix(hue, vec3(1., .98, .97), .45) * .030 / (1. + .3 * q));
  if (corona > 0.) {
    float R = r / disc, a = atan(vQ.y, vQ.x) + spin;
    float rays = .45 + .75 * noise(a * 2.6 + 3.) + .5 * noise(a * 9.) + .22 * noise(a * 27.);
    float stream = mix(1., rays, smoothstep(1., 1.7, R));
    float K = .0532 * pow(R, -2.5) + 1.425 * pow(R, -7.) + 2.565 * pow(R, -17.);                  // Baumbach's law
    float open = smoothstep(-.6, .6, (length(vQ - veil.xy) - veil.z) * reachPx) * smoothstep(.97, .99, R);
    c += corona * edge * open * (vec3(.93, .96, 1.) * K * stream + vec3(1., .22, .20) * (1. - smoothstep(0., .018, abs(R - 1.006))) * .5 * noise(a * 40.));  // with a thin rim of pink chromosphere
  }
  result = vec4(c, 0.);
}` };

// ---------------------------------------------------------------- sky
export const milkyWay = {
  vertex: milkyVertex,
  fragment: `
in vec2 vS; out vec4 result;
uniform sampler2D sky; uniform mat3 turn; uniform float level;     // camera axes to the sky's own (equatorial) axes
${PI}
void main() {
  vec3 d = normalize(turn * vec3(vS, -1.)); vec2 uv = vec2(fract(.5 - atan(d.y, d.x) / (2. * PI)), acos(clamp(d.z, -1., 1.)) / PI);
  vec3 c = textureLod(sky, uv, 0.).rgb; c = max(c - .0035, 0.);
  result = vec4(c * pow(max(lum(c), 1e-5) / .1, .35) * level, 1.);   // deepen the dark lanes a little
}` };

export const stars = {
  vertex: `
in vec3 motion; in float mag, ci; uniform mat3 view; uniform float years, level, dpr, limit; uniform vec2 lens, shift; out vec3 vC; out float vR;
vec3 warmth(float bv) {                            // colour of a star from its measured B-V, for eyes that call sunlight white
  float t = 4600. * (1. / (.92 * bv + 1.7) + 1. / (.92 * bv + .62)), k = clamp((t - 5772.) / 5772., -.5, 1.2);
  return k < 0. ? vec3(1., 1. + k * .75, max(.12, 1. + k * 1.65)) : vec3(1. / (1. + k * .62), 1. / (1. + k * .30), 1.);
}
void main() {
  vec3 d = view * normalize(position + motion * years); float m = mag / 25. - 1.5, flux = exp2(-1.3288 * m) * (1. - smoothstep(limit - .4, limit + .4, m));
  if (d.z > -.05 || flux <= 0.) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; return; }
  gl_Position = vec4(d.xy / -d.z / lens + shift, 0., 1.);
  float amp = flux * 12.; vR = (1.1 + .58 * log2(1. + amp * .6)) * dpr; gl_PointSize = vR * 2. + 1.;
  vC = warmth(ci / 100. - .4) * level * amp / (1. + amp * .30);
}`,
  fragment: `
in vec3 vC; in float vR; out vec4 result;
void main() { float r = length(gl_PointCoord - .5) * (vR * 2. + 1.), s = vR * .33; result = vec4(vC * (exp(-r * r / (2. * s * s)) + .035 * (1. - smoothstep(0., vR, r))), 0.); }
` };

/** Worlds that something huge has swallowed, marked on top of it. */
export const ghosts = { fragment: `
in vec3 vC; in float vR; out vec4 result;
void main() { float r = length(gl_PointCoord - .5) * (vR * 2. + 1.), a = clamp(vR - r, 0., 1.); if (a <= .01) discard; float rim = clamp(r - vR + 2.2, 0., 1.); result = vec4(mix(vC, vec3(0.), rim * .8) * a, a); }` };

/** Worlds too far away to show a disc: points of light as bright as they would really look. */
export const dots = {
  vertex: `
in vec4 tint; uniform float dpr; out vec3 vC; out float vR;
void main() { gl_Position = vec4(position.xy, 0., 1.); vR = position.z * dpr; gl_PointSize = vR * 2. + 1.; vC = tint.rgb * tint.a; }`,
  fragment: stars.fragment };
ghosts.vertex = dots.vertex;

// ---------------------------------------------------------------- orbit trails
export const trail = {
  vertex: `
in vec4 a, b;                                      // both ends of a segment, km from the camera; w: brightness
uniform vec2 screen; uniform float width, nearest; centroid out float vSide, vGlow; centroid out vec3 vV;
void main() {
  vec3 p = mat3(viewMatrix) * a.xyz, q = mat3(viewMatrix) * b.xyz; float n = -nearest;
  if (p.z > n && q.z > n) { gl_Position = vec4(2., 2., 2., 1.); return; }
  if (p.z > n) p = mix(q, p, (q.z - n) / (q.z - p.z)); else if (q.z > n) q = mix(p, q, (p.z - n) / (p.z - q.z));
  vec4 P = projectionMatrix * vec4(p, 1.), Q = projectionMatrix * vec4(q, 1.);
  vec2 s = (Q.xy / Q.w - P.xy / P.w) * screen; float L = length(s); vec2 dir = L > 1e-3 ? s / L : vec2(1., 0.);
  bool first = position.x < .5; vec4 c = first ? P : Q; vSide = position.y * (width * .5 + 1.); vGlow = first ? a.w : b.w; vV = first ? p : q;
  c.xy += (vec2(-dir.y, dir.x) * vSide + dir * (first ? -.25 : .25)) * 2. / screen * c.w; c.z = 0.; gl_Position = c;
}`,
  fragment: `
centroid in float vSide, vGlow; centroid in vec3 vV; out vec4 result;
uniform vec3 colour; uniform float width, alpha; uniform int hiders; uniform vec4 hider[8];   // worlds that can stand in front: direction, sine of angular radius
uniform float hiderFar[8], hiderGhost[8];              // their distance, and how much of a line still shows inside them
void main() {
  float far = length(vV), a = clamp(alpha * vGlow, 0., 1.) * clamp(width * .5 + .5 - abs(vSide), 0., 1.); vec3 d = vV / far;
  for (int i = 0; i < 8; i++) {
    if (i >= hiders) break; float along = dot(d, hider[i].xyz), off = length(cross(d, hider[i].xyz)); if (along <= 0. || off >= hider[i].w) continue;
    float deep = sqrt(hider[i].w * hider[i].w - off * off); if (far > (along - deep) * hiderFar[i]) a *= far < (along + deep) * hiderFar[i] ? hiderGhost[i] : 0.;
  }
  if (a <= .002) discard; result = vec4(colour * a, a);
}` };

// ---------------------------------------------------------------- spacecraft
// Painted metal, crinkled foil and solar cells in raw sunlight. Everything here is in metres, in the craft's own frame.
export const vessel = {
  vertex: `
in vec4 paint; uniform vec3 eye; out vec3 vN, vV, vX; out vec4 vP;
${PLACE}
void main() { gl_Position = place(position); vN = normal; vV = eye - position; vX = position; vP = paint; }`,
  fragment: `
in vec3 vN, vV, vX; in vec4 vP; out vec4 result;
uniform vec3 sun, globeHue; uniform vec4 globe;       // the planet beside it: direction and sine of its angular radius, and its brightness
uniform float light, fill, size; uniform mat3 turn; uniform sampler2D shade;
const float PI = 3.14159265;
float hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float bumps(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
/** Its own shadow: does the Sun reach this spot? */
float reached(vec3 n) {
  vec3 s = turn * (vX + n * size * .004) / size; vec2 at = s.xy * .5 + .5, step1 = 1. / vec2(textureSize(shade, 0)), f = fract(at / step1 - .5); if (any(greaterThan(abs(s.xy), vec2(.995)))) return 1.; float z = (1. - s.z) * .5 - .0012, sum = 0.;
  for (int i = -1; i <= 2; i++) for (int j = -1; j <= 2; j++) { float w = (i == -1 ? 1. - f.x : i == 2 ? f.x : 1.) * (j == -1 ? 1. - f.y : j == 2 ? f.y : 1.); sum += w * step(z, texelFetch(shade, clamp(ivec2(floor(at / step1 - .5)) + ivec2(i, j), ivec2(0), textureSize(shade, 0) - 1), 0).r); } return sum / 9.;
}
/** Mirror-like shine of a rough surface (GGX), for a light that lays 1 on white paper. */
vec3 gloss(vec3 n, vec3 v, vec3 l, vec3 tint, float rough) {
  vec3 h = normalize(v + l); float a = rough * rough, a2 = a * a, nh = max(dot(n, h), 0.), nl = max(dot(n, l), 0.), nv = max(dot(n, v), .02), d = nh * nh * (a2 - 1.) + 1., k = a * .5;
  return (tint + (1. - tint) * pow(1. - max(dot(v, h), 0.), 5.)) * min(a2 / (d * d) * .25 / ((nl * (1. - k) + k) * (nv * (1. - k) + k)) * nl, 24.);
}
void main() {
  vec3 v = normalize(vV), flatN = normalize(vN), n = dot(flatN, v) < 0. ? -flatN : flatN, base = vP.rgb; float soil = step(.05, vP.w) * (1. - step(.2, vP.w)), foil = step(.2, vP.w) * (1. - step(.5, vP.w)), cell = step(.5, vP.w) * (1. - step(.8, vP.w)), metal = step(.8, vP.w), dotSize = length(fwidth(vX));
  if (foil > 0.) { vec3 q = vX * 7., e = vec3(.35, 0., 0.); float big = 1. - smoothstep(.012, .06, dotSize), small = 1. - smoothstep(.004, .02, dotSize); vec3 g = (vec3(bumps(q + e.xyy), bumps(q + e.yxy), bumps(q + e.yyx)) - bumps(q)) * 1.5 * big; q = vX * 23. + 5.; g += (vec3(bumps(q + e.xyy), bumps(q + e.yxy), bumps(q + e.yyx)) - bumps(q)) * 1.1 * small; n = normalize(n + g - n * dot(g, n)); }
  // the ground of an asteroid: grain at every scale that can be seen from here
  if (soil > 0.) { vec3 q = vX / size, g = vec3(0.), e = vec3(.35, 0., 0.); float s = 7., much = .55, dust = 0.; for (int i = 0; i < 7; i++) { float see = 1. - smoothstep(.12, .5, dotSize / size * s); if (see <= 0.) break; vec3 p = q * s + float(i) * 3.7; float b = bumps(p); g += (vec3(bumps(p + e.xyy), bumps(p + e.yxy), bumps(p + e.yyx)) - b) * much * see; dust += (b - .5) * see * .10; s *= 2.6; much *= .86; } n = normalize(n - (g - n * dot(g, n)) * 1.25); base *= 1. + dust; }
  float rough = mix(mix(mix(.8 + .2 * soil, mix(.5, .36, 1. - smoothstep(.012, .06, dotSize)), foil), .16, cell), .24, metal), shine = foil * .7 + metal * .94; vec3 tint = mix(vec3(.04), base, shine), body = base * (1. - shine);
  float direct = max(dot(n, sun), 0.); float open = light * (direct > 0. ? reached(dot(flatN, v) < 0. ? -flatN : flatN) : 0.) * smoothstep(-.02, .1, dot(dot(flatN, v) < 0. ? -flatN : flatN, sun));
  vec3 colour = (body * direct + gloss(n, v, sun, tint, rough)) * open;
  // light from the planet beside it, and its picture in the shiny parts
  if (globe.w > 0.) { float c = dot(n, globe.xyz), wide = globe.w * globe.w; colour += body * globeHue * wide * clamp((c + globe.w * .6) / (1. + globe.w * .6), 0., 1.); vec3 r = reflect(-v, n); float away = acos(clamp(dot(r, globe.xyz), -1., 1.)), rim = asin(min(globe.w, 1.)), soft = .06 + rough * .8; colour += tint * globeHue * (1. - smoothstep(rim - soft, rim + soft, away)) * min(1., rim / soft); }
  // a faint lamp beside the camera, so that the side in shadow keeps its shape
  colour += (body + tint * .75) * fill * (.25 + .75 * dot(n, v)) * (.75 + .25 * dot(n, sun));
  result = vec4(colour, 1.);
}` };
/** The same craft seen from the Sun, for its shadow. */
export const vesselShade = {
  vertex: `
uniform mat3 turn; uniform float size;
void main() { vec3 p = turn * position / size; gl_Position = vec4(p.xy, -p.z, 1.); }`,
  fragment: `
out vec4 result; void main() { result = vec4(1.); }` };

// ---------------------------------------------------------------- satellites
// Places in Earth radii, turning with the ground. Hidden when Earth stands in front, dimmer in its shadow.
const CRAFT = `
uniform vec3 eye, sun; uniform float squash, size, level;
bool behind(vec3 p) { vec3 k = vec3(1., 1., 1. / squash), o = eye * k, d = p * k - o; float a = dot(d, d), b = dot(o, d), c = dot(o, o) - .9995, h = b * b - a * c; return h > 0. && b < 0. && (-b - sqrt(h)) < a * .99999; }
float lit(vec3 p) { float s = dot(p, sun); return s > 0. ? 1. : mix(.34, 1., smoothstep(.985, 1.01, length(p - s * sun))); }
vec4 flat0(vec3 p) { vec4 c = projectionMatrix * (modelViewMatrix * vec4(p, 1.)); c.z = 0.; return c; }
`;
export const craftDots = {
  vertex: `
in vec2 look; out vec2 vLook; flat out float vPx;
${CRAFT}
void main() { gl_Position = behind(position) ? vec4(2., 2., 2., 1.) : flat0(position); vLook = vec2(lit(position), look.y); vPx = look.x * size * 2. + 3.; gl_PointSize = vPx; }`,
  fragment: `
in vec2 vLook; flat in float vPx; out vec4 result; uniform float level;
void main() { float d = length(gl_PointCoord - .5) * vPx, r = vPx * .5 - 1.5, a = clamp(r + .5 - d, 0., 1.), ring = vLook.y < .9 ? smoothstep(r - 1.6, r - .6, d) : 1.; a *= max(ring, .25); if (a <= .01) discard; result = vec4(vec3(1., .97, .92) * vLook.x * 1.25 * level * a, a); }` };
export const craftTrails = {
  vertex: `
in float glow; out float vGlow;
${CRAFT}
void main() { gl_Position = flat0(position); vGlow = behind(position) ? 0. : glow * (.35 + .65 * lit(position)); }`,
  fragment: `in float vGlow; out vec4 result; uniform float level; void main() { if (vGlow <= .004) discard; result = vec4(vec3(1., .90, .78) * vGlow * level * .8, vGlow * .8); }` };
/** Thousands at once: each orbit is worked out here from its shape and a clock. */
export const swarmDots = {
  vertex: `
in vec4 orbit, pace, more; out vec3 vC; flat out float vPx;  // orbit: tilt, node, lowest point, place on it; pace: how fast the last three change a day, size; more: roundness, launch day, group
uniform float since, turn, day;
${CRAFT}
void main() {
  float M = orbit.w + pace.z * since, e = more.x, w = orbit.z + pace.y * since, N = orbit.y + pace.x * since - turn, th = w + M + 2. * e * sin(M) + 1.25 * e * e * sin(2. * M), r = pace.w * (1. - e * cos(M)), c = cos(th), s = sin(th), ci = cos(orbit.x);
  vec3 p = r * vec3(c * cos(N) - s * ci * sin(N), c * sin(N) + s * ci * cos(N), s * sin(orbit.x)); vec3 tint = more.z < .5 ? vec3(.80, .88, 1.) : more.z < 1.5 ? vec3(1., .74, .55) : more.z < 2.5 ? vec3(.70, 1., .72) : vec3(1., .90, .55);
  gl_Position = day < more.y || behind(p) ? vec4(2., 2., 2., 1.) : flat0(p); vC = tint * mix(.55, 1., lit(p)) * (more.z < 1.5 ? .62 : 1.); vPx = (more.z < 1.5 ? 1.7 : 2.6) * size + 1.; gl_PointSize = vPx;
}`,
  fragment: `in vec3 vC; flat in float vPx; out vec4 result; uniform float level; void main() { float a = clamp(vPx * .5 - length(gl_PointCoord - .5) * vPx, 0., 1.); if (a <= .01) discard; result = vec4(vC * a * level, 0.); }` };

// ---------------------------------------------------------------- lens and film
export const shrink = { vertex: QUAD, fragment: `
in vec2 vUv; out vec4 result; uniform sampler2D from; uniform vec2 texel; uniform vec4 part; uniform float cap;
vec3 at(float x, float y) { vec3 c = texture(from, min(vUv * part.xy + vec2(x, y) * texel, part.zw)).rgb; return mix(vec3(0.), min(c, cap), greaterThan(c, vec3(0.))); }          // a dot that is not a number would spread, and turn a large part of the picture black
void main() {
  result = vec4((at(0., 0.) * 4. + (at(-1., -1.) + at(1., -1.) + at(-1., 1.) + at(1., 1.)) * 2. + at(-2., 0.) + at(2., 0.) + at(0., -2.) + at(0., 2.)) / 16., 1.);
}` };
export const spread = { vertex: QUAD, fragment: `
in vec2 vUv; out vec4 result; uniform sampler2D from, under; uniform vec2 texel; uniform vec4 part, underPart; uniform float mixIn;
vec3 at(float x, float y) { return texture(from, min(vUv * part.xy + vec2(x, y) * texel, part.zw)).rgb; }
void main() {
  vec3 wide = (at(0., 0.) * 4. + (at(-1., 0.) + at(1., 0.) + at(0., -1.) + at(0., 1.)) * 2. + at(-1., -1.) + at(1., -1.) + at(-1., 1.) + at(1., 1.)) / 16.;
  result = vec4(mix(texture(under, min(vUv * underPart.xy, underPart.zw)).rgb, wide, mixIn), 1.);
}` };
// The tone mapping of Gran Turismo 7: how light of any brightness fits on a screen while colours stay true. From the makers' talk "Driving Toward Reality" (SIGGRAPH 2025), rewritten for shaders.
// GT7 Tone Mapping, Copyright (c) 2025 Polyphony Digital Inc., under the MIT licence:
// Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction,
// including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished
// to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS
// PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO
// EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH
// THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
// 1 in the picture is 100 nits, and white on an ordinary screen (PEAK) is 250. For HDR screens only PEAK changes.
const GT7 = `
const float PEAK = 2.5, PEAK_I = 0.602559;          // PEAK_I: the brightness of PEAK as toI() gives it
const mat3 WIDE = mat3(.627404, .069097, .016391, .329283, .919540, .088013, .043313, .011362, .895595), SCREEN = mat3(1.660491, -.124550, -.018151, -.587641, 1.132900, -.100579, -.072850, -.008349, 1.118730);        // to the wide colours of BT.2020, and back
vec3 pq(vec3 v) { vec3 y = pow(max(v, 0.) / 100., vec3(.1593017578125)); return pow((.8359375 + 18.8515625 * y) / (1. + 18.6875 * y), vec3(78.84375)); }
vec3 unpq(vec3 n) { vec3 p = pow(clamp(n, 0., 1.), vec3(1. / 78.84375)), l = max(p - .8359375, 0.) / (18.8515625 - 18.6875 * p); return pow(l, vec3(1. / .1593017578125)) * 100.; }
vec3 toI(vec3 c) { vec3 q = pq(vec3(dot(c, vec3(1688., 2146., 262.)), dot(c, vec3(683., 2951., 462.)), dot(c, vec3(99., 309., 3688.))) / 4096.); return vec3(.5 * (q.x + q.y), dot(q, vec3(6610., -13613., 7003.)) / 4096., dot(q, vec3(17933., -17390., -543.)) / 4096.); }        // brightness and two colours, as eyes tell them apart (ICtCp)
float brightOf(vec3 c) { vec2 y = pow(max(vec2(dot(c, vec3(1688., 2146., 262.)), dot(c, vec3(683., 2951., 462.))) / 409600., 0.), vec2(.1593017578125)); y = pow((.8359375 + 18.8515625 * y) / (1. + 18.6875 * y), vec2(78.84375)); return .5 * (y.x + y.y); }        // only the first of the three
vec3 fromI(vec3 i) { vec3 q = unpq(vec3(i.x + .00860904 * i.y + .11103 * i.z, i.x - .00860904 * i.y - .11103 * i.z, i.x + .560031 * i.y - .320627 * i.z)); return max(vec3(dot(q, vec3(3.43661, -2.50645, .0698454)), dot(q, vec3(-.79133, 1.9836, -.192271)), dot(q, vec3(-.0259499, -.0989137, 1.12486))), 0.); }
float curve(float x) {                             // a soft toe, a straight middle, a shoulder that never quite reaches the peak
  const float A = .25, M = .538, L = .444, TOE = 1.28, K = (L - 1.) / (A - 1.);
  if (x < L * PEAK) { float w = smoothstep(0., M, x); return (1. - w) * M * pow(max(x, 0.) / M, TOE) + w * x; }
  return PEAK * L + PEAK * K - PEAK * K * exp(L / K) * exp(-x / (K * PEAK));
}
vec3 gt7(vec3 c) {                                 // each colour on its own, mixed with one that keeps the hue and only fades to white where it is brighter than the screen
  if (max(c.r, max(c.g, c.b)) <= 0.) return vec3(0.);
  c = max(WIDE * c, 0.); vec3 u = toI(c), each = vec3(curve(c.r), curve(c.g), curve(c.b)); float k = 1. - smoothstep(.98, 1.16, u.x / PEAK_I);
  return clamp(SCREEN * min(mix(each, fromI(vec3(brightOf(each), u.yz * k)), .6), vec3(PEAK)) / PEAK, 0., 1.);
}
`;
export const develop = { vertex: QUAD, fragment: `
in vec2 vUv; out vec4 result; uniform sampler2D scene, bloom; uniform float exposure, bloomMix, film, gain, stop, seed; uniform vec3 dusk, noon; uniform vec4 part, bloomPart;
${PI}${GT7}
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec3 seen = texture(scene, min(vUv * part.xy, part.zw)).rgb, glow = texture(bloom, min(vUv * bloomPart.xy, bloomPart.zw)).rgb, c = vec3(0.), shot = c;
  if (film < 1.) c = gt7(max(mix(seen, glow, bloomMix) * exposure * gain, vec3(0.)));
  if (film > 0.) {                                                                   // a film camera: a longer exposure, deeper shadows, a mood in shadows and light, and highlights that melt into white
    shot = max(mix(seen, glow, bloomMix * 1.7) * exposure * 1.5 * stop, vec3(0.)); shot *= pow(max(lum(shot), 1e-6) / .30, .28);
    float l = lum(shot), warm = smoothstep(.20, .65, (shot.r - shot.b) / max(shot.r, 1e-5)); shot = max(mix(vec3(l), shot, 1.10), vec3(0.)) * mix(mix(dusk, noon, warm), noon, smoothstep(.02, .75, l));          // a cool tint in the shadows, but not over the glow of a sunset
    float peak = max(shot.r, max(shot.g, shot.b)), top = 1. - exp(-peak * 1.32 - peak * peak * .2); shot = mix(shot * top / max(peak, 1e-5), 1. - exp(-shot * 1.32 - shot * shot * .2), .45);
    vec2 q = vUv - .5; shot *= 1. - .26 * smoothstep(.20, .85, dot(q, q) * 1.6);
  }
  c = mix(c, shot, film);
  c = mix(12.92 * c, 1.055 * pow(max(c, 1e-6), vec3(1. / 2.4)) - .055, step(.0031308, c));
  result = vec4(c + (hash(gl_FragCoord.xy + seed) - .5) / 255., 1.);
}` };

// ---------------------------------------------------------------- fountains of gas, dust and ice
/** Upright cards standing on the ground, always side-on to the eye. The grains shine most when the Sun is behind them. */
export const plumes = {
  vertex: `
in vec4 foot, form; in vec2 kind;                  // foot: where it rises, and how high (radii); form: straight up, and how wide; kind: 0 umbrella, 1 jet; strength
out vec2 vAt; out float vLight, vKind;
uniform vec3 eye, sun;
${PLACE}
void main() {
  vec3 up = form.xyz, side = normalize(cross(up, eye - foot.xyz)), p = foot.xyz + up * (position.y * foot.w) + side * (position.x * form.w), q = foot.xyz + up * foot.w * .5, v = normalize(eye - p);
  float along = dot(q, sun), miss = length(q - sun * along), lit = along > 0. ? 1. : smoothstep(.97, 1.02, miss), behind = max(dot(-v, sun), 0.);
  vAt = position.xy; vKind = kind.x; vLight = lit * (.20 + 1.5 * pow(behind, 5.)) * kind.y; gl_Position = place(p);
}
`,
  fragment: `
in vec2 vAt; in float vLight, vKind; out vec4 result; uniform float level; uniform vec3 hue;
void main() {
  float x = vAt.x, y = vAt.y, a;
  if (vKind > .5) a = exp(-pow(x / (.07 + .42 * y), 2.)) * pow(1. - y, 1.7) / (.35 + 1.6 * y) * .55;
  else {                                           // grains fly up the middle and rain down all round
    float e = 1. - x * x - y; if (e <= 0.) discard; a = (.85 * exp(-pow(x / (.05 + .30 * y), 2.)) * (1. - .55 * y) + .75 * exp(-e * 9.) + .22 * (1. - y)) * smoothstep(0., .05, e) * (1. - smoothstep(.72, 1., abs(x)));
  }
  if (a * vLight < .002) discard; result = vec4(hue * a * vLight * level, 0.);
}` };

// ---------------------------------------------------------------- black holes
// Rays of light round a spinning black hole, followed backwards from the camera. The paper behind the film Interstellar
// gives their motion in equations A.15. Split by Carter's constant q, the same motion can be written without square
// roots or poles: u = 1/r and the direction n (a unit vector) obey the smooth equations in rates() below, and the hole
// drags everything round by the angle chi. The parameter along the ray is the paper's zeta, stretched by 1/rho^2.
export const holeTable = { vertex: QUAD, fragment: `
precision highp sampler2D;
layout(location = 0) out vec4 near; layout(location = 1) out vec4 later; layout(location = 2) out vec4 away;      // the first two crossings of the disc, the third one, and the direction in the sky; a crossing is its direction from the hole, 1/r long
uniform vec2 size, spread; uniform sampler2D edge; uniform vec4 eyeAt, frame; uniform float spin, pace;             // pace: length of one step along the ray
const float IN = 48., TAU = 6.28318530718;
float A, B, C, K2, a2, k, bb;
void rates(vec2 u, vec3 n, float chi, vec3 m, out vec2 du, out vec3 dn, out vec3 dm, out float dc) {
  du = vec2(u.y, u.x * (A + u.x * (B + u.x * C))); dn = m; dm = -(K2 + 2. * a2 * n.z * n.z) * n; dm.z += a2 * n.z;
  dc = -spin * u.x * (2. - spin * bb * u.x) / (1. - 2. * u.x + spin * spin * u.x * u.x) / k;
}
float herm(float p, float dp, float q, float dq, float t) { float m = t * t, n = m * t; return (2. * n - 3. * m + 1.) * p + (n - 2. * m + t) * dp + (3. * m - 2. * n) * q + (n - m) * dq; }
float root(float p, float dp, float q, float dq) {   // where a smooth step from p to q passes through zero
  float lo = 0., hi = 1., t = p / (p - q), s = sign(p); for (int i = 0; i < 7; i++) { float v = herm(p, dp, q, dq, t); if (v * s > 0.) lo = t; else hi = t; float m = t * t, d = (6. * m - 6. * t) * (p - q) + (3. * m - 4. * t + 1.) * dp + (3. * m - 2. * t) * dq, next = t - v / (abs(d) > 1e-9 ? d : 1e-9); t = next > lo && next < hi ? next : .5 * (lo + hi); } return t;
}
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy); float i = float(at.x), psi = TAU * float(at.y) / size.y, rim = texelFetch(edge, ivec2(at.y, 0), 0).r, ang;
  if (i < IN) { float s = min(i / (IN - 1.), 1. - .15 / IN); ang = rim * (1. - (1. - s) * (1. - s)); } else ang = min(3.14159265, rim + spread.x * (exp(max(i - IN, .15) / (size.x - IN - 1.) * spread.y) - 1.));
  float r = eyeAt.x, s = eyeAt.y, c = eyeAt.z, al = frame.x, om = frame.y, po = frame.z, rho = frame.w, a = spin; vec3 N = vec3(-cos(ang), -sin(ang) * sin(psi), sin(ang) * cos(psi));   // look direction: outwards, south, east
  // the constants of the ray, equations A.9 to A.12, for a camera that hovers without falling round the hole
  float E = 1. / (al - om * po * N.z), b = -E * po * N.z, pt = -E * rho * N.y, q = pt * pt + c * c * (b * b / (s * s) - a * a), eta = (b - a) * (b - a) + q, K = q + b * b; bb = b; k = sqrt(K + a * a + 4.); float s2 = k * k;
  A = (a * a - b * b - q) / s2; B = 3. * eta / s2; C = -2. * a * a * q / s2; K2 = K / s2; a2 = a * a / s2;
  vec2 u = vec2(1. / r, -sqrt(r * r - 2. * r + a * a) * rho * E * N.x / (r * r) / k); vec3 n = vec3(s, 0., c), m = vec3(-pt * c, -b / s, pt * s) / k; float chi = 0., uh = 1. / (1. + sqrt(1. - a * a)), h = pace;
  vec2 hit[3]; int hits = 0; bool sky = false; vec3 far = vec3(0.);
  for (int step = 0; step < 520; step++) {
    vec2 u1, u2, u3, u4; vec3 n1, n2, n3, n4, m1, m2, m3, m4; float c1, c2, c3, c4;
    rates(u, n, chi, m, u1, n1, m1, c1); rates(u + .5 * h * u1, n + .5 * h * n1, chi, m + .5 * h * m1, u2, n2, m2, c2); rates(u + .5 * h * u2, n + .5 * h * n2, chi, m + .5 * h * m2, u3, n3, m3, c3); rates(u + h * u3, n + h * n3, chi, m + h * m3, u4, n4, m4, c4);
    vec2 U = u + h / 6. * (u1 + 2. * u2 + 2. * u3 + u4); vec3 n_ = n + h / 6. * (n1 + 2. * n2 + 2. * n3 + n4), m_ = m + h / 6. * (m1 + 2. * m2 + 2. * m3 + m4); float X = chi + h / 6. * (c1 + 2. * c2 + 2. * c3 + c4);
    float stop = 2.; if (U.x <= 0.) stop = root(u.x, h * u.y, U.x, h * U.y);
    if (n.z * n_.z < 0. && hits < 3) { float t = root(n.z, h * m.z, n_.z, h * m_.z); if (t < stop) { float x = herm(n.x, h * m.x, n_.x, h * m_.x, t), y = herm(n.y, h * m.y, n_.y, h * m_.y, t), g = mix(chi, X, t), cg = cos(g), sg = sin(g); vec2 d = normalize(vec2(cg * x - sg * y, sg * x + cg * y)); hit[hits] = max(0., herm(u.x, h * u.y, U.x, h * U.y, t)) * d; hits++; } }
    if (stop <= 1.) { float g = mix(chi, X, stop), cg = cos(g), sg = sin(g), x = herm(n.x, h * m.x, n_.x, h * m_.x, stop), y = herm(n.y, h * m.y, n_.y, h * m_.y, stop), z = herm(n.z, h * m.z, n_.z, h * m_.z, stop); far = normalize(vec3(cg * x - sg * y, sg * x + cg * y, z)); sky = true; break; }
    u = U; n = n_; m = m_; chi = X; if (u.x >= uh * .985) break;
  }
  if (!sky) { float cg = cos(chi), sg = sin(chi); far = vec3(cg * n.x - sg * n.y, sg * n.x + cg * n.y, n.z); } vec2 last = length(far.xy) > 1e-5 ? normalize(far.xy) : vec2(1., 0.);
  for (int j = 0; j < 3; j++) if (j >= hits) hit[j] = (sky ? 0. : uh) * last;
  near = vec4(hit[0], hit[1]); later = vec4(hit[2], 0., 1.); away = vec4(far, sky ? 1. : 0.);
}` };

/** Reading the table for a direction: d = outwards, south, east. */
const BENT = `
precision highp sampler2D;
uniform sampler2D near, later, skyward, edge; uniform vec2 size, spread; uniform float side, far, spin; uniform mat3 into, home; uniform vec4 camera;
const float IN = 48.; const mat3 EQUATOR = mat3(1., 0., 0., 0., .917482062, .397777156, 0., -.397777156, .917482062);      // from the plane of the planets to the star map's
ivec2 cell0, cell1; vec2 part; float ang, rim, turn;
void aim(vec3 d) { turn = atan(-d.y, d.z); ang = atan(length(d.yz), -d.x); float y = fract(turn / 6.28318530718) * size.y, f = floor(y); part.y = y - f; cell0.y = int(f) % int(size.y); cell1.y = (cell0.y + 1) % int(size.y); rim = mix(texelFetch(edge, ivec2(cell0.y, 0), 0).r, texelFetch(edge, ivec2(cell1.y, 0), 0).r, part.y); }
void reachOut(float a) { float x = IN + clamp(log(1. + max(a - rim, 0.) / spread.x) / spread.y, 0., 1.) * (size.x - IN - 1.), f = min(floor(x), size.x - 2.); part.x = x - f; cell0.x = int(f); cell1.x = cell0.x + 1; }
void reachIn(float a) { float x = (1. - sqrt(max(0., 1. - a / rim))) * (IN - 1.), f = min(floor(x), IN - 2.); part.x = x - f; cell0.x = int(f); cell1.x = cell0.x + 1; }
vec4 read(sampler2D t) { return mix(mix(texelFetch(t, cell0, 0), texelFetch(t, ivec2(cell1.x, cell0.y), 0), part.x), mix(texelFetch(t, ivec2(cell0.x, cell1.y), 0), texelFetch(t, cell1, 0), part.x), part.y); }
`;

/** The Milky Way, bent round the hole. */
export const holeSky = { vertex: milkyWay.vertex, fragment: `
in vec2 vS; out vec4 result; uniform sampler2D sky; uniform float level, pixel;
${PI}
${BENT}
void main() {
  aim(into * normalize(vec3(vS, -1.))); reachOut(max(ang, rim + .1 * pixel)); vec3 s = normalize(read(skyward).xyz), d = EQUATOR * (home * s), dx = dFdx(d), dy = dFdy(d);
  vec2 uv = vec2(fract(.5 - atan(d.y, d.x) / (2. * PI)), acos(clamp(d.z, -1., 1.)) / PI); float wide = float(textureSize(sky, 0).x), foot = max(max(length(dx), length(dy)), min(1.5, pixel / max(ang - rim, .3 * pixel))) * wide / (2. * PI);          // right at the rim the whole sky is squeezed into less than a pixel
  vec3 c = textureLod(sky, uv, clamp(log2(max(foot, 1e-4)), 0., 11.)).rgb; c = max(c - .0035, 0.); result = vec4(c * pow(max(lum(c), 1e-5) / .1, .35) * level * smoothstep(-.5, .5, (ang - rim) / pixel), 1.);
}` };

/** The stars, each moved to where its light arrives. Stars are points, so they do not stretch: they brighten or fade as the hole gathers or spreads their light. image 1: the second, fainter picture of each star on the far side of the hole. */
export const holeStars = {
  vertex: `
in vec3 motion; in float mag, ci; uniform float image, years, level, dpr, limit, high; uniform vec2 lens, shift; out vec3 vC; out float vR;
${PI}
${BENT}
vec3 warmth(float bv) {
  float t = 4600. * (1. / (.92 * bv + 1.7) + 1. / (.92 * bv + .62)), k = clamp((t - 5772.) / 5772., -.5, 1.2);
  return k < 0. ? vec3(1., 1. + k * .75, max(.12, 1. + k * 1.65)) : vec3(1. / (1. + k * .62), 1. / (1. + k * .30), 1.);
}
vec3 from(float a, float t) { turn = t; float y = fract(t / 6.28318530718) * size.y, f = floor(y); part.y = y - f; cell0.y = int(f) % int(size.y); cell1.y = (cell0.y + 1) % int(size.y); rim = mix(texelFetch(edge, ivec2(cell0.y, 0), 0).r, texelFetch(edge, ivec2(cell1.y, 0), 0).r, part.y); reachOut(a); return normalize(read(skyward).xyz); }
void main() {
  gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; vC = vec3(0.); vR = 1.; float m = mag / 25. - 1.5; if (m > limit + .4 + image) return;
  vec3 s = normalize(position + motion * years) * home;                                                // the star's true direction, in the table's frame
  float ct = high, st = sqrt(1. - ct * ct); vec3 R = vec3(st, 0., ct), T = vec3(ct, 0., -st); float away = acos(clamp(-dot(s, R), -1., 1.)), t = atan(-dot(s, T), s.y), e = 4. / far, w = sqrt(away * away + 4. * e), a = .5 * (image > .5 ? w - away : w + away); if (image > .5) t += PI;
  vec3 got = from(1., t); a = clamp(a, rim * 1.004, PI); bool found = false; float grown = 1.;
  for (int i = 0; i < 9; i++) {                       // home in on the direction in which this star is seen
    got = from(a, t); float da = max((a - rim) * .04, 2e-5), dt = .02; vec3 ga = (from(a + da, t) - got) / da; vec3 gt = (from(a, t + dt) - got) / dt, miss = s - got; from(a, t);
    float p = dot(ga, ga), q = dot(ga, gt), r = dot(gt, gt), det = p * r - q * q, x = dot(ga, miss), y = dot(gt, miss); grown = sin(a) / max(length(cross(ga, gt)), 1e-6); if (dot(miss, miss) < 1e-7) { found = true; break; } if (det < 1e-14) break;
    vec2 go = vec2(r * x - q * y, p * y - q * x) / det; a = clamp(a + clamp(go.x, -.5 * (a - rim) - 1e-4, .6 * (a - rim) + .02), rim * 1.0005, PI - 1e-4); t += clamp(go.y, -.6, .6);
  }
  if (!found) return; m -= 1.0857 * log(clamp(grown, 1e-4, 60.)); float flux = exp2(-1.3288 * m) * (1. - smoothstep(limit - .4, limit + .4, m)); if (flux <= 0.) return;
  vec3 d = transpose(into) * vec3(-cos(a), -sin(a) * sin(t), sin(a) * cos(t)); if (d.z > -.05) return;
  gl_Position = vec4(d.xy / -d.z / lens + shift, 0., 1.); float amp = flux * 12.; vR = (1.1 + .58 * log2(1. + amp * .6)) * dpr; gl_PointSize = vR * 2. + 1.; vC = warmth(ci / 100. - .4) * level * amp / (1. + amp * .30);
}`,
  fragment: stars.fragment };

/** A sheet of fine streaks that repeats without a seam. Red: long threads; green: finer ones; blue: broad patches. */
export const streaks = { vertex: QUAD, fragment: `
in vec2 vUv; out vec4 result;
vec2 dice(vec2 p, vec2 n) { p = mod(p, n); vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float soft(vec2 p, vec2 n) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(dice(i, n).x, dice(i + vec2(1, 0), n).x, f.x), mix(dice(i + vec2(0, 1), n).x, dice(i + 1., n).x, f.x), f.y); }
float many(vec2 n, float seed, float gain) { float s = 0., k = 1., all = 0.; for (int i = 0; i < 6; i++) { s += k * soft(vUv * n + seed * float(i + 1), n); all += k; k *= gain; n *= 2.; } return s / all; }
void main() { result = vec4(many(vec2(10., 3.), 3.7, .62), many(vec2(36., 9.), 11.3, .66), many(vec2(3., 4.), 23.1, .5), 1.); }` };

/** The disc of glowing gas and the shadow in front of the stars, drawn over the sky. */
export const holeDisc = { vertex: milkyWay.vertex, fragment: `
in vec2 vS; out vec4 result;
uniform vec2 span; uniform sampler2D glow, streaks, paths; uniform float heat, shifts, level, pixel, pathWidth; uniform vec4 turnAt; uniform int ways; uniform vec4 pathHue[9]; uniform float pathAt[9], pathGap[9];
${PI}
${BENT}
const float TAU = 6.28318530718;
vec3 light(float T) { float x = log(clamp(T, 710., 25500.) / 700.) / log(26000. / 700.) * 511., f = floor(x); vec3 c = mix(texelFetch(glow, ivec2(int(f), 0), 0).rgb, texelFetch(glow, ivec2(int(f) + 1, 0), 0).rgb, x - f); c *= c; return c * c; }
/** Threads of gas at ln(radius) and turn q, at one age of the pattern: each radius has gone round at its own speed, and wound the threads up. */
vec3 threads(vec2 q, vec2 dx, vec2 dy, float r, float age, float seed) {
  float w = pow(r, 1.5) + spin, turned = age / w / TAU, shear = age * 1.5 * pow(r, 1.5) / (w * w) / TAU; q.y -= turned; dx.y += shear * dx.x; dy.y += shear * dy.x; vec2 k = vec2(1.45, 1.); q = q * k + vec2(.37, .61) * seed; dx *= k; dy *= k;
  vec3 a = textureGrad(streaks, q, dx, dy).rgb, b = textureGrad(streaks, q * vec2(3., 2.) + .31, dx * vec2(3., 2.), dy * vec2(3., 2.)).rgb; return vec3(a.r, .5 * (a.g + b.r), a.b);
}
/** Glow and thickness of the gas at p, in masses, where a ray meets the disc. slope: how p changes from pixel to pixel; b: turn of the ray */
vec4 gas(vec2 p, vec4 slope, float b) {
  float r = length(p), wide = span.y - span.x; if (r < span.x * .7 || r > span.y * 1.4) return vec4(0.); float h = max(1e-3, .5 * length(vec2(dot(p, slope.xy), dot(p, slope.zw))) / r), part = clamp((min(r + h, span.y * 1.03) - max(r - h, span.x * .98)) / (2. * h), 0., 1.); if (part <= 0.) return vec4(0.);       // part: share of this pixel that the disc covers
  float thin = smoothstep(.25, 1.2, 2. * h / wide), x = log(r), phi = atan(p.y, p.x), rr = mix(clamp(r, span.x, span.y), .5 * (span.x + span.y), thin); vec2 q = vec2(x, phi / TAU), dx = vec2(dot(p, slope.xy), (p.x * slope.y - p.y * slope.x) / TAU) / (r * r), dy = vec2(dot(p, slope.zw), (p.x * slope.w - p.y * slope.z) / TAU) / (r * r);
  vec3 A = threads(q, dx, dy, r, turnAt.x, turnAt.z), B = threads(q, dx, dy, r, turnAt.y, turnAt.w); float wA = turnAt.x / 700.; wA = 1. - abs(2. * wA - 1.); vec3 t = (mix(B, A, wA) - .5) / sqrt(wA * wA + (1. - wA) * (1. - wA)) + .5;
  float w = mix((r - span.x) / wide, .35, thin), inner = smoothstep(-.02, .12 + .14 * t.r, w + .07 * (t.g - .5)), outer = 1. - smoothstep(.40 + .42 * t.r, 1.02 + .02 * t.b, w + .30 * (t.b - .5));
  float thread = smoothstep(.16, .86, t.r + .5 * (t.g - .5)), fine = smoothstep(.18, .82, t.g), lump = smoothstep(.15, .85, t.b), dense = inner * outer * (.16 + 1.05 * thread * (.55 + .75 * fine)) * (.45 + .95 * lump);
  float cover = 1. - exp(-dense * 2.6), shine = cover * (.42 + 1.15 * thread * fine + .5 * lump) * (1.7 - 1.05 * w), s15 = pow(1. / rr, 1.5);
  float g = (1. - camera.y * b) / camera.x * sqrt(max(1e-3, 1. - 3. / rr + 2. * spin * s15)) / ((1. + spin * s15) * (1. - b / (rr * sqrt(rr) + spin)));      // Doppler shift, slowed clocks and the camera's own, as one factor
  return vec4(light(shifts > 0. ? heat * mix(1., g, shifts) : heat) * shine * level, cover) * part;
}
/** The planets' paths, seen by light that takes the same bent way as the light of the disc. */
vec4 path(vec2 p, vec4 slope) {
  if (ways == 0) return vec4(0.); float r = length(p), phi = atan(p.y, p.x), x = fract(phi / TAU + 1.) * 256., f = floor(x), grade = max(length(vec2(dot(p, slope.xy), dot(p, slope.zw))) / r, 1e-6); vec4 sum = vec4(0.);
  for (int i = 0; i < 9; i++) { if (i >= ways) break; float way = mix(texelFetch(paths, ivec2(int(f) % 256, i), 0).r, texelFetch(paths, ivec2((int(f) + 1) % 256, i), 0).r, x - f), a = clamp(pathWidth * .5 + .5 - abs(r - way) / grade, 0., 1.) * (1. - smoothstep(.12, .4, grade / way)); if (a > 0.) { float age = fract((pathAt[i] - phi) / TAU + 1.); a *= pathHue[i].a * (.24 + .76 * pow(1. - age, 1.6)) * smoothstep(.9, 2.6, min(age, 1. - age) * TAU / max(pathGap[i], 1e-6)); sum = vec4(mix(sum.rgb, pathHue[i].rgb, a), max(sum.a, a)); } }
  return vec4(sum.rgb * sum.a, sum.a);
}
vec2 one, two, three;
vec2 spot(vec2 v) { float u = length(v); return v / max(u * max(u, 1.2e-4), 1e-20); }                                  // from 1/r to r, for rays that miss the plane a far-off place in the same direction
/** Two crossings from a table. Close to the hole they whirl round too fast to average, and an average that came out too short is none at all. */
vec4 meets(sampler2D t) {
  vec4 a = texelFetch(t, cell0, 0), b = texelFetch(t, ivec2(cell1.x, cell0.y), 0), c = texelFetch(t, ivec2(cell0.x, cell1.y), 0), d = texelFetch(t, cell1, 0), m = mix(mix(a, b, part.x), mix(c, d, part.x), part.y), A = a * a, B = b * b, C = c * c, D = d * d, M = m * m;
  vec2 least = min(min(A.xz + A.yw, B.xz + B.yw), min(C.xz + C.yw, D.xz + D.yw)), got = M.xz + M.yw; return m * vec4(vec2(got.x < .8 * least.x ? 0. : 1.), vec2(got.y < .8 * least.y ? 0. : 1.));
}
void rays(vec3 d) { aim(d); if (ang > rim) reachOut(ang); else reachIn(ang); mat2 h = mat2(home[0].xy, home[1].xy); vec4 n = meets(near); one = spot(h * n.xy); two = spot(h * n.zw); three = spot(h * meets(later).xy); }
void over(inout vec4 sum, vec4 c) { sum += (1. - sum.a) * c; }
void main() {
  vec3 v = vec3(vS, -1.), d = into * normalize(v); rays(d); vec4 s1 = vec4(dFdx(one), dFdy(one)), s2 = vec4(dFdx(two), dFdy(two)), s3 = vec4(dFdx(three), dFdy(three));
  bool close = ang < rim * 1.9 && ang > rim * .8; int many = abs(ang - rim) < max(.05 * rim, 2.5 * pixel) ? 13 : close ? 5 : 1; vec4 total = vec4(0.); if (close) { s2 *= .45; s3 *= .45; }          // the thinnest rings of light are finer than a pixel, so they are looked at more often
  for (int i = 0; i < 13; i++) {
    if (i >= many) break; if (close) rays(into * normalize(v + vec3((fract(vec2(.75487767, .56984029) * float(i) + .5) - .5) * pixel, 0.)));
    float b = -camera.z * d.z / (camera.x - camera.y * camera.z * d.z); vec4 sum = path(one, s1); over(sum, gas(one, s1, b)); over(sum, gas(two, s2, b)); if (close) over(sum, gas(three, s3, b));
    over(sum, vec4(0., 0., 0., 1. - smoothstep(-.5, .5, (ang - rim) / pixel))); total += sum;
  }
  result = total / float(many); if (result.a < .001) discard;
}` };
