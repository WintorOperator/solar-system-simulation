// Real spacecraft, built in code at their true size in metres. Nothing is built until build(key) is asked for a craft.
// Sizes and layouts follow NASA, ESA and JAXA fact sheets, the NSSDCA catalogue, NASA's 3D models and the missions' SPICE frame files.
// Draw with an ordinary front-side material: thin films are two faces back to back.
import * as THREE from 'three';

// Paints: red, green and blue reflectance in linear light, then shine (0 matt paint or fabric, .35 crinkled foil, .6 solar cells, 1 bare polished metal).
const white = [.8,.8,.77,0], pale = [.52,.52,.5,0], grey = [.2,.2,.21,0], dark = [.035,.035,.04,0], cork = [.42,.25,.12,0], cells = [.007,.011,.042,.6], cellLine = [.17,.19,.26,.6], mirrorLine = [.5,.5,.52,1];
const gold = [.7,.4,.09,.35], amber = [.45,.21,.045,.35], black = [.03,.029,.03,.35], silver = [.52,.52,.54,.35], metal = [.58,.58,.6,1], mirror = [.95,.66,.2,1];

// ----- the workbench: every builder below adds triangles to the craft in hand -----
let positions, normals, paints, place, reach, counted;
const ORIGIN = [0,0,0], ONE = new THREE.Vector3(1,1,1), AHEAD = new THREE.Vector3(0,0,1), LEFT_RIGHT = new THREE.Matrix4().makeScale(-1,1,1), DEGREE = Math.PI/180, spot = new THREE.Vector3();

// One triangle, its corners anticlockwise when seen from outside; flat unless each corner brings its own normal.
const triangle = (a, b, c, paint, ...leans) => {
  const [p, q] = [b, c].map(corner => corner.map((part, i) => part - a[i])), facing = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]; if (Math.hypot(...facing) < 1e-9) return;
  const corners = [a, b, c].map((corner, i) => [corner, leans[i] || facing]); if (place.determinant() < 0) corners.reverse(); // a mirrored part would otherwise be inside out
  for (const [corner, lean] of corners) {
  spot.set(...corner).applyMatrix4(place); positions.push(spot.x, spot.y, spot.z); if (counted) reach = Math.max(reach, spot.length());
  spot.set(...lean).transformDirection(place); normals.push(spot.x, spot.y, spot.z); paints.push(...paint);
  }
};
const face = (corners, paint) => { for (let i = 2; i < corners.length; i++) triangle(corners[0], corners[i - 1], corners[i], paint); };

// Where the next parts go: moved and perhaps turned (degrees about x, y, z), pointed along a line, repeated around the z axis, for side 1 and -1, or mirrored left and right.
const within = (matrix, draw) => { const before = place; place = before.clone().multiply(matrix); draw(); place = before; };
const at = (move, turn, draw) => draw ? within(new THREE.Matrix4().compose(new THREE.Vector3(...move), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn.map(angle => angle * DEGREE))), ONE), draw) : at(move, ORIGIN, turn);
const aimed = (from, to, draw) => { const start = new THREE.Vector3(...from), way = new THREE.Vector3(...to).sub(start), length = way.length(); within(new THREE.Matrix4().compose(start, new THREE.Quaternion().setFromUnitVectors(AHEAD, way.normalize()), ONE), () => draw(length)); };
const around = (count, draw, first = 0) => { for (let i = 0; i < count; i++) at(ORIGIN, [0,0,first + 360*i/count], () => draw(i)); };
const both = draw => { draw(1); draw(-1); }, twice = draw => { draw(); within(LEFT_RIGHT, draw); };
const beyond = draw => { counted = false; draw(); counted = true; }; // very long thin booms do not count towards the craft's radius

// ----- shapes -----
// A box of size [x, y, z] around its middle; one paint, or six for +x, -x, +y, -y, +z, -z (null leaves that side open).
const box = (size, paint, middle = ORIGIN) => {
  for (let axis = 0; axis < 3; axis++) both(sign => {
  const u = (axis + 1) % 3, v = (axis + 2) % 3, coat = Array.isArray(paint[4]) || paint[4] === null ? paint[axis * 2 + (sign > 0 ? 0 : 1)] : paint; if (!coat) return;
  const corners = [[-1,-1],[1,-1],[1,1],[-1,1]].map(([a, b]) => { const corner = [...middle]; corner[axis] += sign * size[axis] / 2; corner[u] += a * size[u] / 2; corner[v] += b * size[v] / 2; return corner; }); face(sign > 0 ? corners : corners.reverse(), coat);
  });
};
// A shape turned on a lathe about +z. The profile lists [radius, height, paint] from the bottom up the outside (the outside lies to the right of the way it runs); a paint holds until the next one named.
const lathe = (profile, paint, sides = 20, flat = false, first = 0, sweep = 360) => {
  const slopes = profile.slice(1).map(([radius, height], i) => { const across = radius - profile[i][0], up = height - profile[i][1], length = Math.hypot(across, up) || 1; return [up/length, -across/length]; });
  const blend = (one, other) => other && one[0] * other[0] + one[1] * other[1] > .8 ? [one[0] + other[0], one[1] + other[1]] : one; // round off shallow bends, keep sharp edges
  let coat = paint;
  slopes.forEach((slope, i) => {
  coat = profile[i][2] || coat; const leans = [blend(slope, slopes[i - 1]), blend(slope, slopes[i + 1])];
  for (let side = 0; side < sides; side++) {
    const corner = (end, step) => { const turn = (first + sweep * (side + step) / sides) * DEGREE, x = Math.cos(turn), y = Math.sin(turn), [radius, height] = profile[i + end],[out, up] = leans[end]; return [[radius*x, radius*y, height], flat ? undefined : [out*x, out*y, up]]; };
    const [a, b, c, d] = [corner(0,0), corner(0,1), corner(1,1), corner(1,0)]; for (const [p, q, r] of [[a, b, c],[a, c, d]]) triangle(p[0], q[0], r[0], coat, p[1], q[1], r[1]);
  }
  });
};
// A flat-sided drum: `width` is across the flats, and the middle of the first side faces +x.
const prism = (sides, width, bottom, top, paint, topPaint = paint, bottomPaint = paint) => { const corner = width / 2 / Math.cos(Math.PI / sides); lathe([[0,bottom,bottomPaint],[corner,bottom,paint],[corner,top,topPaint],[0,top]], paint, sides, true, -180 / sides); };
// A round bar, cylinder or cone between two points; nobody sees the ends of the thin ones, so those stay open.
const tube = (from, to, radius, paint = grey, endRadius = radius) => aimed(from, to, length => lathe(radius < .05 ? [[radius,0],[endRadius,length]] : [[0,0],[radius,0],[endRadius,length],[0,length]], paint, radius < .05 ? 5 : radius < .11 ? 8 : 14));
const pipe = (points, radius, paint) => points.slice(1).forEach((to, i) => tube(points[i], to, radius, paint));
const ball = (radius, middle, paint) => at(middle, () => lathe([...Array(9).keys()].map(i => [radius * Math.sin(Math.PI * i / 8), -radius * Math.cos(Math.PI * i / 8)]), paint, 14));
// Any flat outline in x-y (anticlockwise), given a thickness.
const plate = (outline, bottom, top, paint, topPaint = paint, bottomPaint = paint) => {
  for (const corners of THREE.ShapeUtils.triangulateShape(outline.map(point => new THREE.Vector2(...point)), [])) { const [a, b, c] = corners.map(i => outline[i]); triangle([...a, top],[...b, top],[...c, top], topPaint); triangle([...c, bottom],[...b, bottom],[...a, bottom], bottomPaint); }
  outline.forEach((from, i) => { const to = outline[(i + 1) % outline.length]; face([[...from, bottom],[...to, bottom],[...to, top],[...from, top]], paint); });
};
// A dish: a real shell with a hollow front, a rim and a back, opening along +z from its deepest point.
const dish = (width, depth, front = white, back = front, sides = 32, rings = 5) => {
  const curve = [...Array(rings + 1).keys()].map(i => [width/2*i/rings, depth * (i / rings) ** 2]), thick = width * .009;
  lathe([...curve.map(([radius, height]) => [radius, height - thick]), ...curve.reverse().map(([radius, height]) => [radius, height, front])], back, sides);
};
// Straight struts that lean from one ring to another.
const struts = (count, radius, bottom, topRadius, top, paint, bar = .02, first = 90) => around(count, () => tube([radius,0,bottom],[topRadius,0,top], bar, paint), first);
// A dish with a horn in its middle and a small second reflector held up in front by struts.
const antenna = (middle, width, depth, height, front = white, back = front, legs = 3, first = 90) => at(middle, () => { dish(width, depth, front, back, 36,6); tube([0,0,0],[0,0,height*.4], width*.055, pale, width * .035); struts(legs, width*.28, depth*.3, width*.05, height, pale, width*.007, first); lathe([[0,height - .03],[width*.08,height],[width*.08,height + .03],[0,height + .06]], pale, 16); });
// The deep-space dishes of Lockheed Martin fly under a cone-shaped blanket, so from the front they look like a low tent.
const tentedDish = width => lathe([[0,-.04],[width/4,.03],[width/2,.22],[width/2,.25],[width*.06,.62],[0,.64]], silver, 30);
// A rocket engine's bell, open at the mouth and dark inside; and the short round grid of an ion engine.
const bell = (from, to, throat, mouth, paint = grey) => aimed(from, to, length => lathe([[0,0],[throat,0],[throat + (mouth - throat) * .62,length*.45],[mouth,length],[mouth*.95,length,dark],[throat*.7,length*.1],[0,length*.1]], paint, 18));
const ionEngine = (radius, height) => lathe([[radius,0],[radius,height],[radius*.84,height],[radius*.78,height*.3,dark],[0,height*.3]], metal, 14);
// A radioisotope power source: a dark drum with cooling fins.
const finned = (from, to, core, tip, fins, paint = dark) => { tube(from, to, core, paint); aimed(from, to, length => around(fins, () => box([tip - core,.012,length - .04], grey, [(tip + core) / 2,0,length/2]))); };
// An open lattice boom: long bars with zigzag braces.
const lattice = (from, to, width, bays, paint = pale, corners = 3, bar = .014) => aimed(from, to, length => {
  const rod = (a, b) => aimed(a, b, long => lathe([[bar,0],[bar,long]], paint, 3)), post = (i, z) => [width / 2 * Math.cos((i + .25) * 2 * Math.PI / corners), width / 2 * Math.sin((i + .25) * 2 * Math.PI / corners), z];
  for (let i = 0; i < corners; i++) { rod(post(i, 0), post(i, length)); for (let bay = 0; bay < bays; bay++) rod(post(i + bay % 2, length * bay / bays), post(i + 1 - bay % 2, length * (bay + 1) / bays)); }
});
// A flat solar panel in x-y: dark cells in front (+z) between thin light lines, a plain back. Cells and lines share one plane without overlapping, so nothing flickers from afar.
const panel = (width, height, columns, rows, { back = pale, line = cellLine, gap = .035 } = {}) => {
  box([width,height,.03],[back,back,back,back,null,back]);
  const strip = (left, low, right, high, paint) => face([[left,low,.015],[right,low,.015],[right,high,.015],[left,high,.015]], paint), edge = (i, count, size, side) => Math.max(-size / 2, Math.min(size / 2, i * size / count - size / 2 + side * gap / 2));
  for (let i = 0; i <= columns; i++) {
  const before = edge(i, columns, width, -1), left = edge(i, columns, width, 1), right = edge(i + 1, columns, width, -1); strip(before, -height/2, left, height/2, line);
  if (i < columns) for (let j = 0; j <= rows; j++) { const low = edge(j, rows, height, 1); strip(left, edge(j, rows, height, -1), right, low, line); if (j < rows) strip(left, low, right, edge(j + 1, rows, height, -1), cells); }
  }
};
// A wing: panels one after another along +x, held by a yoke that forks from the hinge to the first panel. A cross has two more panels beside the middle one.
const wing = (hinge, start, count, length, height, columns, rows, look, cross) => {
  both(side => tube([hinge,0,0],[start,side*height*.32,0],.045)); const add = (i, up) => at([start + (i + .5) * (length + .04),up * (height + .04),0], () => panel(length, height, columns, rows, look));
  for (let i = 0; i < count; i++) add(i, 0); if (cross) both(side => add(1, side));
};
// A round folding solar array: ten triangular leaves of cells on copper-coloured film.
const fan = width => around(10, () => {
  const slope = Math.tan(18 * DEGREE), far = width / 2 * Math.cos(18 * DEGREE), film = [.5,.2,.045,0], side = (radius, sign, inset) => [radius,sign * (radius * slope - inset),.012], band = (low, high, paint, inset = .08) => face([side(low, -1, inset), side(high, -1, inset), side(high, 1, inset), side(low, 1, inset)], paint);
  band(0,.45, white, 0); [.45,1.5,2.5,far - .05].forEach((low, i, rings) => { band(low, low + .05, film); if (i < 3) band(low + .05, rings[i + 1], cells); });
  both(sign => { const spar = [side(.45, sign, .08), side(far, sign, .08), side(far, sign, 0), side(.45, sign, 0)]; face(sign > 0 ? spar : spar.reverse(), film); }); face([[0,0,-.012],[far,far*slope,-.012],[far,-far*slope,-.012]],[.42,.36,.26,0]); face([[far,-far*slope,-.012],[far,far*slope,-.012],side(far, 1,0),side(far, -1,0)], film);
}, 18);
// A pressurised module between two points, tapered at both ends.
const module = (from, to, radius, paint = silver, taper = .6, neck = .8) => aimed(from, to, length => lathe([[0,0],[neck,0],[radius,taper],[radius,length - taper],[neck,length],[0,length]], paint, 16));

// ----- craft, or parts of them, that are used more than once -----
// The Huygens probe: heat shield +z, back cover behind.
const huygens = (cover, shield) => lathe([[0,-.62],[.34,-.62],[.34,-.5],[.72,-.46],[1.02,-.05],[1.27,.02,gold],[1.35,.1,shield],[1.33,.14],[.95,.37],[.62,.54],[.32,.64],[0,.67]], cover, 36);
const cassini = withProbe => { // dish +z, Huygens +x, magnetometer boom +y
  antenna([0,0,1.6],4,.72,1.33); tube([0,0,2.95],[0,0,3.32],.12, white, .06); lathe([[1.02,1.36],[1.15,1.78]], white, 24); prism(12,1.95,.95,1.38, amber, silver); around(12, bay => { if (bay % 3) box([.02,.34,.28], white, [.98,0,1.17]); });
  lathe([[0,-2.6],[.7,-2.6],[1.02,-2.45],[1.02,-1.95],[.72,-1.65],[.72,.2],[.95,.95]], gold, 24);
  around(3, () => { tube([.95,0,-2.2],[1.25,0,-2.2],.16); finned([1.25,0,-2.2],[2.38,0,-2.36],.155,.21,8); }, 90); twice(() => bell([.24,0,-2.6],[.24,0,-3.25],.06,.2, pale)); // three power sources, two engines
  box([.55,.95,.75], black, [-1.15,-.25,.55]); tube([-1.27,-.65,.7],[-1.27,-1.3,.7],.13, pale); // cameras and spectrometers
  if (withProbe) at([1.3,0,-1.05],[0,90,0], () => huygens(gold, gold)); else at([.72,0,-1.05],[0,90,0], () => lathe([[.95,0],[1,0],[1,.12],[.95,.12],[.95,0]], pale, 28)); // the ring that held the probe stays behind
  both(side => tube([.5,side*.5,-1.05],[withProbe ? 1.2 : .78,side*.97,-1.05],.04)); tube([0,.85,1.17],[0,1.4,1.17],.22, black); beyond(() => { tube([0,1.4,1.17],[0,11,1.17],.17, gold, .14); box([.2,.2,.3], pale, [0,11.1,1.17]); for (const [x, y, z] of [[-9.1,2.8,3],[9.1,2.8,3],[.1,5.2,-8.5]]) tube([x*.08,.95,.75],[x*1.08,.95 + y,.75 + z],.014, metal); }); // 11 m boom, three 10 m radio antennas
};
const apolloShip = () => { // Apollo's mother ship: nose +z, zero where the capsule meets the service module
  const hull = [.5,.5,.52,1], ports = (turn, out, up, outline) => at(ORIGIN, [0,0,turn], () => at([out,0,up],[0,57.2,0], () => plate(outline, 0,.02, metal, dark))); lathe([[0,.02],[1.88,.04],[1.955,.16],[1.9,.32],[.66,2.24],[.42,2.4],[.42,2.86],[.34,2.9],[0,2.9]], hull, 40); struts(3,.3,2.9,.06,3.1, metal); tube([0,0,2.9],[0,0,3.22],.045, metal);
  for (const turn of [0,58,-58]) ports(turn, 1.3,1.26,[[-.13,-.13],[.13,-.13],[.13,.13],[-.13,.13]]); for (const turn of [27,-27]) ports(turn, 1.02,1.7,[[-.16,-.12],[.14,0],[-.16,.12]]);
  lathe([[0,-4.45],[1.93,-4.45,silver],[1.955,-4.42],[1.955,-.92,white],[1.955,-.02],[1.88,0]], grey, 40); for (const first of [20,200]) lathe([[1.972,-4.2],[1.972,-2.15]], white, 16, false, first, 130);
  around(4, () => { box([.1,.52,.72], pale, [2,0,-1.55]); for (const [y, z] of [[0,1],[0,-1],[1,0],[-1,0]]) tube([2.1,y*.13,-1.55 + z*.13],[2.16,y*.36,-1.55 + z*.36],.035, grey, .085); }, 7);
  aimed([0,0,-4.5],[0,0,-7.72], length => lathe([[.36,0],[.62,.55],[.92,1.45],[1.1,2.35],[1.19,length],[1.15,length],[1.05,2.3,dark],[.4,.4],[0,.4]], grey, 32));
  tube([1.55,-1.1,-4.5],[2.5,-1.8,-4.9],.035, pale); at([2.6,-1.88,-4.9],[0,60,0], () => { box([.3,.3,.12], pale); both(x => both(y => at([x*.42,y*.42,.05], () => { dish(.79,.13, white, pale, 16,2); tube([0,0,0],[0,0,.3],.02); }))); for (const turn of [45,-45]) at(ORIGIN, [0,0,turn], () => box([1.2,.06,.04], pale)); });
};
// Apollo's lunar module, legs still folded as it flew to the Moon: top +z, front +x, zero at the joint between its two stages.
const lunarModule = () => {
  const skin = [.36,.36,.37,.35]; prism(8,4.2,-1.65,0, gold, dark); around(4, () => box([.03,1.1,1.2], dark, [2.11,0,-.82]), 45); bell([0,0,-1.6],[0,0,-2.45],.35,.76);
  around(4, () => { tube([2.28,0,-.15],[2.02,0,-2.3],.085, gold, .07); both(side => { tube([2.1,side*.75,-.25],[2.25,0,-.35],.04, dark); tube([2.1,side*.75,-1.5],[2.06,0,-1.75],.04, dark); }); at([1.98,0,-2.42], () => lathe([[0,-.07],[.3,-.05],[.47,.08],[.44,.09],[.12,0],[0,.12]], gold, 18)); });
  at([.35,0,1.32],[0,90,0], () => lathe([[0,0],[1.17,0],[1.17,1.25],[.98,1.5],[0,1.5]], skin)); box([1.35,2.2,2.45],[skin,skin,black,black,skin,dark],[-.25,0,1.4]); box([.95,2.55,1.75],[skin,black,skin,skin,skin,dark],[-1.4,0,1.3]); box([.35,.92,1.05], black, [1.83,0,.78]);
  both(side => { ball(.7,[-.15,side*1.35,.85], skin); at([1.862,side*.52,1.8],[90,0,90], () => plate(side > 0 ? [[.3,-.3],[.3,.26],[-.32,.26]] : [[.32,.26],[-.3,.26],[-.3,-.3]],0,.02, metal, dark)); for (const x of [.95,-1.25]) { tube([x,side*1.2,1.55],[x*1.1,side*1.72,1.55],.05); for (const [out, up] of [[0,1],[0,-1],[1,0]]) tube([x*1.1,side * (1.72 + .08 * out),1.55 + .08*up],[x*1.1,side * (1.72 + .28 * out),1.55 + .28*up],.03, grey, .075); } });
  lathe([[.5,2.6],[.44,2.72],[.41,3.02],[.36,3.04],[.34,2.75,dark],[0,2.75]], pale); at([1.45,0,2.55],[0,70,0], () => dish(.6,.1, white, grey, 16,2)); 
};

// ----- the list -----
// aim says where a craft's own +z axis points: 'earth' (its dish), 'sun' (its heat shield or solar cells) or 'along' (its nose, the way it flies).
export const MODELS = {
  voyager: { aim: 'earth', draw() { // science boom +y, power boom and long magnetometer boom -y
  antenna([0,0,.55],3.66,.68,1.34, white, white, 3,78); struts(3,1,.75,.2,1.86, pale, .025,42); tube([0,0,1.9],[0,0,2.24],.12, pale); lathe([[.62,.24],[.92,.7]], white, 24);
  prism(10,1.78,-.235,.235, black); ball(.355,[0,0,-.2], black); around(5, () => box([.02,.4,.34], pale, [.9,0,0]), 36); at([-.9,0,0],[0,-90,0], () => lathe([[.153,0],[.153,.025],[0,.025]], mirror)); // the Golden Record, 30 cm across
  
  lattice([0,.85,.3],[0,3.3,.62],.26,7, grey); box([.3,.3,.32], black, [0,1.9,.72]); box([.26,.26,.34], gold, [0,3,.86]);
  tube([0,3.3,.62],[0,3.72,.35],.07); box([.55,.5,.42], black, [0,3.8,.1]); tube([.38,3.85,-.62],[.38,3.85,.45],.125, pale); at([-.3,3.95,-.18],[180,0,0], () => dish(.52,.08, gold, grey, 16,2)); // steerable platform with the cameras
  lattice([0,-.85,-.05],[0,-2.55,-.1],.34,4, grey); for (const far of [2.6,3.15,3.7]) finned([0,-far,-.1],[0,-far - .51,-.11],.12,.203,6); tube([0,-.95,.12],[0,-1.65,.62],.14);
  beyond(() => { lattice([0,-1.5,.5],[0,-11.9,8.3],.23,26, amber, 3,.011); for (const [y, z] of [[-6.7,4.55],[-11.95,8.35]]) box([.14,.14,.14], white, [0,y,z]); both(side => tube([side*.25,-.95,-.05],[side*7.32,-5.35,-5.58],.012, metal)); });
  } },
  pioneer: { aim: 'earth', draw() { // magnetometer boom -y, the two power booms at 120 degrees to it
  at([0,0,.1], () => dish(2.74,.46, white, white, 40,6)); struts(3,.62,.2,.1,1.38, metal, .014); lathe([[0,1.28],[.11,1.28],[.11,1.42],[.05,1.48],[.17,1.8,grey],[.15,1.8],[.04,1.52],[0,1.52]], pale, 16);
  struts(3,.66,-.05,1.22,.42, gold, .018,30); prism(6,1.25,-.3,.06, gold); at([0,-.98,0], () => prism(6,.78,-.28,.04, gold)); lathe([[0,-.34],[.24,-.34,dark],[.3,-.34,metal],[.42,-.34,white],[.42,-.3]], white, 24); lathe([[.3,.06],[.38,.12]], white);
  at([.55,.35,.09],[0,0,30], () => at(ORIGIN, [0,-40,0], () => box([.152,.23,.05], mirror))); // the engraved plaque, on an antenna strut
  both(side => { const out = (far, up = -.12) => [side*.866*far,far/2,up]; lattice(out(.6), out(2.42), .28,6, pale, 3,.012); for (const far of [2.44,2.74]) finned(out(far), out(far + .26), .09,.254,6, pale); });
  tube([0,0,-.3],[0,0,-.88],.02, pale); tube([0,0,-.88],[0,0,-1.06],.05, white, .09); beyond(() => { tube([0,-1.35,-.12],[0,-6.5,-.12],.02, metal); box([.12,.2,.12], gold, [0,-6.6,-.12]); });
  } },
  mariner2: { aim: 'sun', draw() { // mast and cells face the Sun; the dish hangs underneath and looks back at Earth
  prism(6,1.04,-.18,.18, silver, white); around(6, side => box([.1,.44,.3], side % 2 ? gold : white, [.54,0,0])); bell([0,0,-.18],[0,0,-.42],.05,.11);
  const corner = (i, share) => { const wide = .565 - .41 * share, turn = (45 + 90 * i) * DEGREE; return [wide * Math.cos(turn), wide * Math.sin(turn), .18 + 1.95*share]; };
  for (let i = 0; i < 4; i++) { tube(corner(i, 0), corner(i, 1), .018, metal); tube(corner(i, 0), corner(i + 1,.33), .01, metal); tube(corner(i + 1,.33), corner(i, .62), .01, metal); for (const share of [.33,.62,.85]) tube(corner(i, share), corner(i + 1, share), .012, metal); }
  lathe([[0,2.13],[.2,2.13],[.2,2.17],[.13,2.19],[.13,2.72],[.19,2.84],[.19,2.88],[0,2.88]], gold, 14); at([-.3,0,.72],[0,-90,0], () => dish(.48,.09, white, pale, 18,3));
  twice(() => both(end => tube([.5,end*.2,.1],[.72,end*.28,0],.018, metal))); at([1.61,0,0], () => panel(1.83,.76,6,2)); at([-1.455,0,0], () => panel(1.52,.76,5,2)); box([.31,.76,.012], white, [-2.37,0,0]); // the short panel carries a dacron sail to balance the push of sunlight
  tube([0,-.5,-.12],[0,-.78,-.55],.03, metal); at([0,-.86,-.52],[150,0,0], () => antenna(ORIGIN, 1.22,.22,.48, silver, pale, 4));
  } },
  galileo: { aim: 'earth', draw() { // as it really flew: some ribs of the umbrella antenna stuck to the mast, the far side sprung half open
  lathe([[0,1.7],[2.25,1.8],[2.28,1.84,black],[0,1.88]], amber, 36); tube([0,0,1.86],[0,0,4.15],.1, black); prism(8,1.65,4.15,4.19, black, silver);
  const mesh = [.5,.36,.13,.35], rib = (i, share) => { const turn = i * 20 * DEGREE, tilt = (78 - 40 * (.5 - .5 * Math.cos(turn)) ** .8) * DEGREE, along = 2.2*share, rise = .71*share*share, radius = .2 + along * Math.cos(tilt) - rise * Math.sin(tilt); return [radius * Math.cos(turn), radius * Math.sin(turn), 1.92 + along * Math.sin(tilt) + rise * Math.cos(tilt)]; };
  for (let i = 0; i < 18; i++) for (let step = 0; step < 1; step += .25) { const web = [rib(i, step), rib(i + 1, step), rib(i + 1, step + .25), rib(i, step + .25)]; tube(web[0], web[3],.016, metal); face(web, mesh); face(web.reverse(), mesh); }
  prism(8,1.95,.15,1.05, black); lathe([[.45,1.05],[.45,1.72]], black); around(4, () => { box([.02,.5,.55], silver, [.985,0,.6]); ball(.4,[.88,0,-.3], gold); }, 45);
  lathe([[0,-2.32,cork],[.22,-2.27],[.625,-1.9],[.6,-1.8,gold],[.42,-1.46,black],[.82,-1.45],[.82,-.75],[.5,-.45],[.5,.15]], gold, 24); // the entry probe hangs at the bottom until 1995
  twice(() => { lattice([.9,0,-.2],[2.2,0,-.25],.3,3, grey); box([.36,.4,.42], gold, [2.35,0,-.25]); lattice([.85,-.45,.55],[2.2,-.85,.72],.28,3, amber); lattice([2.2,-.85,.72],[4,-1.55,-.5],.28,5, amber); finned([4.05,-1.57,-.53],[4.95,-1.92,-1.14],.15,.21,8); at([4,-1.55,.05],[0,40,0], () => box([1,.85,.02], gold)); });
  box([1.1,.3,.45], black, [-1.35,0,-1.4]); tube([-1.75,.28,-2.25],[-1.75,.28,-1.25],.13, pale); pipe([[.8,0,-1.3],[1.75,0,-1.6],[1.75,0,-2.35]],.04, grey); at([1.75,0,-2.35],[180,0,0], () => dish(1.1,.2, silver, pale, 24,3)); // cameras, and the dish that listened to the probe
  lattice([0,.95,.45],[0,3,.45],.42,4, amber); box([.32,.36,.34], black, [.02,2,.8]); beyond(() => { lattice([0,3,.45],[0,11,.45],.26,20, amber); box([.14,.16,.14], white, [0,11,.45]); });
  } },
  ulysses: { aim: 'earth', draw() { // power source -y, sensor boom +y, wire antennas along x and -z
  plate([[-1.25,1],[-1.25,.1],[-.78,-.75],[.78,-.75],[1.25,.1],[1.25,1]],-.45,.45, gold, gold, amber); box([2.9,.3,.42], gold, [0,.25,-.1]); 
  antenna([0,-.05,.55],1.65,.27,.72, pale); lathe([[.3,.44],[.3,.57]], grey); tube([0,-.75,0],[0,-.95,0],.3, grey, .24); finned([0,-.95,0],[0,-2.08,0],.155,.211,8);
  beyond(() => { pipe([[.85,1,.1],[0,3.35,.1],[.35,6.5,.1]],.03, metal); for (const [x, y] of [[.02,3.4],[.13,4.6],[.35,6.5]]) box([.16,.2,.16], silver, [x,y,.1]); both(side => tube([side*1.3,.25,0],[side*36,.25,0],.012, metal)); tube([0,0,-.45],[0,0,-7.95],.01, metal); });
  } },
  cassini: { aim: 'earth', draw: () => cassini(true) },
  cassinialone: { aim: 'earth', draw: () => cassini(false) },
  huygens: { aim: 'along', draw() { huygens(silver, cork); around(3, () => box([.16,.22,.1], pale, [.86,0,-.3]), 30); around(3, () => tube([.5,0,-.47],[.5,0,-.72],.018), 90); } },
  rosetta: { aim: 'sun', draw() { // cells and dish face the same way, the instrument deck is +y, the lander rides behind
  box([2.1,2.8,2],[black,black,silver,black,black,amber]); twice(() => { box([.03,1.5,1.4], pale, [1.065,.3,-.1]); tube([1.05,0,0],[1.35,0,0],.07); wing(1.3,2.3,5,2.7,2.25,3,3, { back: dark }); }); tube([0,-1.3,.9],[0,-1.95,1.05],.06); antenna([0,-2.15,1.05],2.2,.38,.8, pale); 
  tube([-.45,1.4,.3],[-.45,1.85,.3],.2, black); tube([0,1.4,.2],[0,1.95,.2],.13, white);
  at([0,.1,-1.42], () => { prism(8,1,-.35,.42, cells, amber, amber); around(3, () => tube([.4,0,-.2],[.85,0,.2],.02, metal)); });
  } },
  messenger: { aim: 'sun', draw() { // behind a curved sunshade of white ceramic cloth; y is up
  at([0,0,-.25],[-90,0,0], () => lathe([[1.22,-1.25],[1.25,-1.25],[1.25,1.25],[1.22,1.25],[1.22,-1.25]], white, 8, true, 212,116)); box([1.42,1.6,1],[black,black,gold,gold,black,amber],[0,-.05,-.2]); bell([0,.75,.12],[0,1.25,.12],.06,.17); at([0,-.85,-.2],[90,0,0], () => lathe([[.56,0],[.56,.2],[.52,.2],[.52,0]], metal, 24));
  twice(() => { both(end => { tube([.7,end*.8,.1],[.98,end*.9,.5],.02); }); ball(.34,[.42,.78,-.2], gold); box([.04,.7,.6], pale, [.73,-.35,-.2]); tube([.71,-.1,-.15],[1.55,-.1,-.15],.035, metal); at([2.31,-.1,-.15], () => panel(1.52,1.72,1,9, { back: dark, line: [.75,.75,.76,1], gap: .12 })); }); // rows of small mirrors between the cells keep the panels cool
  beyond(() => { tube([0,-.3,-.7],[0,-.3,-4.2],.025, metal); tube([0,-.3,-4.2],[0,-.3,-4.5],.1, white, .16); });
  } },
  newhorizons: { aim: 'earth', draw() { // a body like a grand piano, power source -y
  plate([[-1.3,1.02],[-1.3,.52],[-.42,-.78],[.42,-.78],[1.12,.52],[1.12,1.02]],-.35,.34, gold, gold, amber); lathe([[.62,.33],[.6,.4],[.66,.46]], gold, 24); antenna([0,0,.44],2.1,.4,1, white, gold); tube([0,0,1.46],[0,0,1.9],.04, white); at([0,-.78,0],[90,0,0], () => lathe([[.52,0],[.3,.42],[.36,.42],[.36,.45],[0,.45]], gold, 4, true, 45)); finned([0,-1.23,0],[0,-2.32,0],.15,.215,8);
  for (const x of [-.75,.35]) box([.34,.02,.42], silver, [x,1.03,0]); tube([1.1,.78,0],[1.45,.78,0],.13, gold); tube([1.45,.78,0],[1.5,.78,0],.16); box([.32,.42,.42], gold, [-1.42,.72,0]); tube([-1.02,.85,.4],[-1.17,1.1,.5],.09, dark, .11);
  } },
  dawn: { aim: 'sun', draw() { // instrument deck +y, three ion engines underneath
  box([1.27,1.45,1.3],[silver,silver,black,black,black,black]); at([0,-.72,0],[90,0,0], () => lathe([[.52,0],[.52,.33],[.46,.33],[.46,.05,dark],[0,.05]], pale, 24)); antenna([0,.3,.74],1.52,.24,.5, metal, grey, 3,30); tube([0,.3,.6],[0,.3,.76],.16); for (const z of [.78,0,-.78]) bell([0,-.72,z*.9],[0,-1.08,z*1.18],.13,.17, metal); both(side => box([.5,.25,.3], black, [0,-.62,side*.72]));
  twice(() => { tube([.18,.72,.35],[.18,1.12,.38],.09, white, .1); tube([.63,0,0],[1.45,0,0],.04, pale); wing(1.4,1.55,5,1.62,2.27,3,4); }); box([.42,.3,.38], pale, [-.28,.87,-.32]);
  } },
  juno: { aim: 'earth', draw() { // spins about the dish axis, which stays pointed near Earth and the Sun
  prism(6,3,-1.35,.35, silver, silver, grey); around(3, () => { box([.02,1.1,1], pale, [1.51,0,-.5]); }, 60); box([.84,.84,.62], silver, [0,0,.66]); lathe([[.4,.96],[.55,1.18]], grey); antenna([0,0,1.12],2.5,.42,.95,[.62,.56,.44,0], pale, 3,30); bell([0,0,-1.35],[0,0,-1.72],.1,.24); around(4, () => { tube([1,1,.35],[1,1,1.05],.03); box([.16,.16,.16], pale, [1,1,1.1]); }); // the box under the dish is the radiation vault
  around(3, arm => {
    both(side => tube([1.48,side*.9,0],[1.62,side*.8,0],.04)); at([2.62,0,0], () => panel(2,2.2,3,3)); for (let i = 0; i < (arm ? 3 : 2); i++) at([4.8 + i*2.29,0,0], () => panel(2.24,2.65,3,3)); if (arm) return;
    both(side => pipe([[8.24,side*1.1,0],[9.74,side*.5,0],[10.14,side*.6,0],[11.64,side*.2,0]],.055, pale)); box([.3,1.15,.14], silver, [10.1,0,0]); box([.3,.45,.2], silver, [11.75,0,0]); // one wing ends in the magnetometer boom
  });
  beyond(() => twice(() => tube([.35,-1.35,-1.3],[1.9,-2.5,-3.2],.014, metal))); // the two radio-wave whips
  } },
  marscruise: { aim: 'sun', draw() { // the cruise stage's solar ring faces the Sun, the heat shield is at -z; sized as for Curiosity and Perseverance
  lathe([[0,-1.5],[.385,-1.43],[2.17,-.785],[2.25,-.7,amber],[2.22,-.62,white],[1.62,.06],[1.1,.66],[.95,.8],[0,.8]], cork, 48); lathe([[1.02,1.12],[1.02,.72],[2.02,.72],[2.02,1.12]], white, 24); // blunt heat shield, sloping white shell, then the ring
  const sector = (first, last, paint) => { const edge = (radius, turn) => [radius * Math.cos(turn * DEGREE), radius * Math.sin(turn * DEGREE), 1.12]; face([edge(1.02, first), edge(2.02, first), edge(2.02, last), edge(1.02, last)], paint); }; around(24, () => { sector(0,13.8, cells); sector(13.8,15, cellLine); });
  around(12, side => { if (side % 6 !== 2) box([.03,.92,.52], white, [2.08,0,.9]); else { box([.24,.5,.3], gold, [2.06,0,.92]); both(end => tube([2.1,end*.1,.92],[2.32,end*.22,.92 + end*.06],.05)); } }); // radiators round the rim, thrusters at two sides
  lathe([[.8,.8],[.8,1.46],[.86,1.46],[.86,1.5],[.74,1.5],[.74,.85,dark],[0,.85]], gold, 32); twice(() => ball(.24,[1.45,.4,.6], gold)); tube([.3,.1,.85],[.3,.1,1.62],.09, white);
  } },
  osirisrex: { aim: 'sun', draw() { // instrument deck +y with the capsule that brought the sample home, 81 cm across
  box([2.43,1.45,2.1], silver, [0,.1,-.15]); box([2,.16,1.7], amber, [0,.9,-.2]); tube([0,.1,.85],[0,.1,1.02],.4); at([0,.1,1], () => tentedDish(2.1)); at([0,.98,-.05],[-90,0,0], () => lathe([[.25,0],[.405,.2],[.4,.25,white],[.22,.46],[0,.5]], cork, 28)); at([0,-.62,-.15],[90,0,0], () => { lathe([[.75,0],[.7,.22],[0,.22]], amber); around(4, () => bell([.28,0,.2],[.28,0,.52],.04,.12), 45); });
  tube([-.8,1,-.8],[-.8,1.5,-.8],.15, silver); pipe([[.15,.95,-1],[.15,1.55,-1.55],[.15,2.65,-1.95],[.15,3,-1.95]],.042, pale); at([.15,3,-1.95],[-90,0,0], () => lathe([[0,0],[.16,0],[.16,.08],[0,.08]], metal));
  twice(() => { tube([1.2,-.45,.75],[1.45,-.45,.85],.07); at([2.22,.45,.85], () => panel(1.72,2.45,3,5, { back: dark })); });
  } },
  hayabusa2: { aim: 'sun', draw() { // each wing is three panels side by side, so from the front the craft looks like a letter H
  box([1.6,1,1.25],[gold,gold,gold,gold,silver,gold]); twice(() => { at([.4,0,.62], () => lathe([[.1,0],[.1,.05],[.38,.06],[.38,.1],[0,.1]], white, 24)); tube([.8,0,.45],[1.08,0,.45],.05); for (const row of [-1,0,1]) at([2.02,row*1.41,.45], () => panel(1.92,1.38,4,2, { back: dark })); }); 
  at([0,.5,.05],[-90,0,0], () => { box([.62,.62,.08], pale, [0,0,.04]); around(4, () => at([.16,.16,.08], () => ionEngine(.12,.12))); }); at([0,-.5,.05],[90,0,0], () => lathe([[.21,0],[.2,.1],[.08,.19],[0,.2]], cork)); // four ion engines, and the return capsule on the other side
  at([-.45,0,-.62],[180,0,0], () => lathe([[.12,0],[.12,.2],[.075,.24],[.075,.82],[.1,.98],[.09,.98],[.06,.8,dark],[0,.8]], gold, 14)); box([.3,.28,.16], black, [.42,.2,-.7]); // the horn that touched the asteroid
  } },
  parker: { aim: 'sun', draw() { // everything hides behind the white heat shield
  plate([...Array(24).keys()].map(i => [Math.max(-1.08, Math.min(1.08,1.17 * Math.cos((i + .5) * 15 * DEGREE))), 1.17 * Math.sin((i + .5) * 15 * DEGREE)]), 2.15,2.264, grey, white, dark); struts(6,.92,2.15,.52,.92, pale, .025,30); lathe([[.44,.9],[.74,2.02],[0,2.02]], silver);
  around(4, () => { const radiator = [[.56,-.36,.98],[.56,.36,.98],[.92,.6,2.02],[.92,-.6,2.02]]; face(radiator, black); face(radiator.reverse(), silver); }, 45); prism(6,1,-.87,.92, black, silver, silver); around(3, () => box([.02,.4,.9], pale, [.505,0,-.05]), 60); // black radiators cool the water that cools the solar cells
  twice(() => { tube([.5,0,.74],[1.2,0,.7],.035, metal); at([1.75,0,.6],[0,10,0], () => panel(1.12,.69,6,3, { back: silver })); }); at([.05,-.6,.15],[90,0,0], () => dish(.6,.1, white, pale, 20,3)); tube([.05,-.45,.15],[.05,-.6,.15],.05); 
  tube([-.95,.52,1.9],[-1.16,.62,2.12],.02, metal); tube([-1.16,.62,2.08],[-1.16,.62,2.3],.07, metal); // this cup looks past the shield straight at the Sun
  beyond(() => { for (const turn of [34,130,214,310]) at([0,0,1.98],[0,0,turn], () => tube([1.05,0,0],[3.25,0,0],.012, metal)); pipe([[0,0,-.87],[0,.42,-2.5],[0,.4,-4.35]],.022, metal); for (const far of [-2.9,-3.5,-4.35]) box([.1,.1,.16], pale, [0,.41,far]); });
  } },
  solarorbiter: { aim: 'sun', draw() { // a black heat shield with doors for the telescopes behind it
  box([3.1,2.4,.05],[black,black,black,black,dark,amber],[0,0,1.52]); box([2.95,2.25,.16], amber, [0,0,1.25]); for (const [x, y, radius] of [[-.75,.65,.13],[-.25,.7,.09],[.3,.65,.11],[.8,.6,.08],[-.6,.15,.07]]) at([x,y,1.546], () => lathe([[radius,0],[radius,.012],[0,.012]], metal, 14)); box([2,1.9,2.26],[amber,amber,black,black,black,silver],[0,0,.05]); 
  twice(() => { both(end => tube([1.2,end*.9,1.3],[1.2,end*.9,1.5],.03, metal)); box([.03,1.5,.8], white, [1.02,0,-.45]); tube([1,0,.2],[1.35,0,.2],.06); at([0,0,.2], () => wing(1.3,2.62,3,2.08,1.2,4,3, { back: silver, gap: .07, line: mirrorLine })); }); tube([0,-.95,-.6],[0,-1.55,-.85],.05); at([0,-1.62,-.95],[155,0,0], () => antenna(ORIGIN, 1.1,.18,.42, grey));
  beyond(() => { tube([0,.5,-1.05],[0,.5,-5.45],.035, black); for (const [far, size] of [[-2.6,.16],[-3.6,.2],[-4.4,.16],[-5.45,.28]]) box([size,size,size], amber, [0,.5,far]); for (const turn of [90,215,-35]) at([0,0,.75],[0,0,turn], () => tube([.95,0,0],[7.5,0,0],.019, metal)); }); // 4.4 m instrument boom, three 6.5 m antennas
  } },
  bepicolombo: { aim: 'sun', draw() { // the stack stands along y: Mio in its sunshield, the Mercury orbiter, then the transfer module with ion engines
  const upright = (height, draw) => at([0,height,0],[-90,0,0], draw); upright(-1.95, () => plate([[-1.25,-1],[-.85,-1.25],[.85,-1.25],[1.25,-1],[1.25,1],[.85,1.25],[-.85,1.25],[-1.25,1]],-.95,.95, white)); at([0,-2.9,0],[90,0,0], () => { lathe([[.95,0],[.95,.03],[0,.03]], pale, 24); around(4, () => at([.28,.28,.03], () => ionEngine(.17,.18))); });
  for (const x of [-.95,.95]) both(end => tube([x,-1.05,end*.95],[x*.9,-.78,end*.8],.035, metal)); box([2,1.65,1.8], white, [0,.02,0]); box([3.5,1.62,.1],[white,white,white,white,white,pale],[0,.02,-1]); for (let i = 0; i < 6; i++) box([3.3,.04,.05], metal, [0,-.65 + i*.27,-1.07]); // the wide radiator faces away from the Sun
  upright(.95, () => { lathe([[0,-.02],[.98,-.02],[1.42,2.15],[1.39,2.15],[.95,.05],[0,.05]], white, 32); prism(8,1.72,.22,1.05, cells, silver, pale); tube([0,0,1.05],[0,0,1.45],.05, metal); around(6, () => tube([.75,.2,-.14],[.9,0,0],.03, metal)); });
  const look = { gap: .08, line: mirrorLine }; twice(() => { tube([1.2,-1.95,0],[1.6,-1.95,0],.08, white); at([0,-1.95,0], () => wing(1.55,3,5,2.36,1.8,3,2, look)); }); at([0,-.15,.9],[0,-90,0], () => wing(0,.6,3,2.1,1.1,5,2, look));
  tube([1,.5,.4],[1.55,.95,.5],.05, white); at([1.62,1.02,.5],[0,60,0], () => { dish(1,.16, white, white, 24,3); tube([0,0,0],[0,0,.36],.05, white); }); tube([-1,.75,.3],[-3.4,1.85,.6],.03, white); box([.14,.14,.14], white, [-3.4,1.85,.6]);
  } },
  webb: { aim: 'sun', draw() { // five films shade the telescope, which looks along +y and leans a little away from the Sun
  for (let layer = 0; layer < 5; layer++) { const size = 1 - .012 * layer, middle = .3 - .13*layer, edge = .78 - .33 * layer; twice(() => both(end => { const film = [[0,0,middle],[7.08*size,0,edge],[.85,end*10.6*size,(middle + edge) / 2],[0,end*10.6*size,middle]]; if (end < 0) film.reverse(); face(film, layer ? silver : [.52,.4,.47,.35]); face(film.reverse(), silver); })); }
  twice(() => { both(end => tube([.95,end*1.4,1],[.95,end*10.4,.62],.08)); tube([1.4,0,.95],[7.05,0,.85],.07); tube([7.08,0,-.6],[7.08,0,.86],.06); box([1.45,2.3,.04], pale, [2.3,0,1.05]); }); for (const y of [-10.4,-7,7,10.4]) tube([-.95,y,.7],[.95,y,.7],.06); both(end => box([1.9,.1,1.4], grey, [0,end*10.6,.05])); at([0,-10.6,.4],[-45,0,0], () => box([1.9,1.2,.05], silver, [0,-.6,0])); // their frame, and the trim flap
  box([2.9,2.9,1.25],[black,black,silver,silver,silver,black],[0,0,1.62]); lathe([[1.3,2.24],[1.3,2.34],[1.22,2.34],[1.22,2.24]], metal, 28); for (let i = 0; i < 5; i++) at([0,-2.15 - i*1.08,1.95], () => panel(2.1,1.05,4,2, { back: silver })); tube([0,-1.4,1.95],[0,-1.7,1.95],.06); at([-.9,-1.1,2.3], () => dish(.6,.1, white, pale, 18,3)); lathe([[1.3,-2],[.75,-1.55],[.75,-.2]], black);
  at([0,1.55,-4.25],[-98,0,0], () => { // in here z is the way the telescope looks and y points away from the sunshield
    for (let column = -2; column <= 2; column++) for (let row = 0; row < 5 - Math.abs(column); row++) { const x = column * 1.147, y = (row - (4 - Math.abs(column)) / 2) * 1.325, far = Math.hypot(x, y); if (far > .1) at([x,y,far*far/31.8],[y/15.9/DEGREE,-x/15.9/DEGREE,30], () => prism(6,1.315,-.06,0, dark, mirror)); } // eighteen gold hexagons on one shallow curve
    plate([[-2.7,-1.5],[-1.5,-3.1],[1.5,-3.1],[2.7,-1.5],[2.7,1.5],[1.5,3.1],[-1.5,3.1],[-2.7,1.5]],-.42,-.1, black); plate([[-2.1,-3],[2.1,-3],[2.1,1],[1,2.6],[-1,2.6],[-2.1,1]],-2.75,-.42, black, black, silver);
    lathe([[.62,.02],[.5,1.45],[.44,1.45],[.4,.1,dark],[0,.1]], black); lathe([[0,7.17,mirror],[.37,7.17,black],[.46,7.12],[.46,7.45],[0,7.45]], black); for (const [x, y] of [[0,3.28],[-2.05,-2.55],[2.05,-2.55]]) tube([x,y,.1],[x*.13,y*.13,7.2],.07, black, .05);
  });
  } },
  lucy: { aim: 'sun', draw() { // round arrays and dish face the Sun; the cameras on top (+y) look the other way
  box([1.32,2.55,1.3], silver); at([0,.42,.72], () => tentedDish(2)); tube([0,.42,.6],[0,.42,.74],.35); at([0,-1.27,0],[90,0,0], () => lathe([[.62,0],[.62,.14],[.55,.14],[.55,.03,dark],[0,.03]], metal, 26)); bell([0,-1.3,0],[0,-1.62,0],.06,.16);
  tube([0,1.27,-.25],[0,1.55,-.25],.14); box([1.35,.16,.55], silver, [0,1.62,-.3]); tube([.42,1.88,.28],[.42,1.88,-.8],.16, silver); box([.34,.34,.42], silver, [-.05,1.88,-.32]); box([.48,.48,.52], silver, [-.52,1.94,-.3]); for (const [x, z] of [[.42,-.8],[-.05,-.53],[-.52,-.56]]) tube([x,1.88,z + .02],[x,1.88,z - .01],.12, dark);
  twice(() => { tube([.64,-.5,.05],[.8,-.5,.05],.1); tube([.8,-.5,.05],[4.27,-.5,.05],.05, pale); at([4.27,-.5,0], () => fan(7.3)); });
  } },
  psyche: { aim: 'sun', draw() { // instrument deck +y, four Hall thrusters behind
  box([2.4,2.2,3.1],[silver,silver,black,black,silver,pale],[0,0,-.45]); antenna([0,0,1.28],2,.34,.78, white, white, 4); lathe([[.45,1.1],[.55,1.36]], grey); twice(() => { box([.03,1.7,2.2], white, [1.215,0,-.5]); tube([1.2,0,0],[1.5,0,0],.08); wing(1.45,3.2,3,3.02,2.42,4,3, {}, true); both(side => at([.9,side*.8,-2],[180,0,0], () => ionEngine(.15,.16))); });
  both(side => tube([side*.6,1.1,-1.7],[side*.6,3.1,-2.1],.03, metal)); box([.24,.3,.24], silver, [.6,3.1,-2.12]);
  } },
  juice: { aim: 'sun', draw() { // instrument deck +y
  const blanket = [.24,.24,.26,.35]; box([2.4,3.4,2.3],[blanket,blanket,black,blanket,blanket,blanket]); lathe([[.6,1.12],[.75,1.32]], grey); antenna([0,.05,1.22],2.5,.44,.96, white, pale, 4,45); twice(() => { tube([1.2,0,0],[1.5,0,0],.09); wing(1.45,3,3,3.47,2.47,5,4, {}, true); });
  bell([0,-1.7,0],[0,-2.15,0],.07,.2); tube([.5,1.7,-.5],[.5,2.25,-.5],.18, black); 
  beyond(() => { tube([-.95,1.7,0],[-.95,1.95,0],.05); tube([-.95,1.95,-8],[-.95,1.95,8],.018, metal); tube([.6,-1.7,1.1],[.6,-10.1,7.4],.035, black); for (const share of [.62,.82,1]) box([.16,.16,.16], silver, [.6,-1.7 - 8.4*share,1.1 + 6.3*share]); twice(() => both(end => tube([1.2,end*1.6,-1.1],[2.6,end*3.4,-3.1],.012, metal))); }); // 16 m radar antenna, 10.6 m magnetometer boom, four plasma probes
  } },
  clipper: { aim: 'sun', draw() { // the body stands along y: a round propulsion section with the electronics vault on top
  at(ORIGIN, [-90,0,0], () => lathe([[0,-2.35],[.62,-2.35],[.76,-2.2],[.76,.65]], silver, 24)); box([1.55,1.55,1.5],[silver,silver,black,silver,silver,silver],[0,1.42,0]); bell([0,-2.35,0],[0,-2.62,0],.06,.14); tube([0,.05,.7],[0,.05,1.07],.42, grey, .5); antenna([0,.05,1.05],3.1,.55,1.08, white, pale);
  box([.5,.55,.55], black, [-.42,1.55,-1]); box([.42,.4,.5], gold, [.35,1.85,-.98]); tube([.4,1.2,-.75],[.4,1.2,-1.45],.15, black); 
  twice(() => { box([.03,1.1,1.1], white, [.79,1.42,0]); tube([.76,-.7,0],[1.1,-.7,0],.1); at([0,-.7,0], () => wing(1.05,2.27,5,2.55,4.1,3,5, { back: dark })); });
  beyond(() => { twice(() => { tube([8.8,1.38,-8.8],[8.8,1.38,8.8],.018, metal); for (const x of [3.5,6.1]) tube([x,-2.76,-1.38],[x,-2.76,1.38],.015, metal); }); lattice([0,-2.05,.6],[0,-5,8.6],.22,16); box([.2,.2,.2], silver, [0,-5,8.6]); box([.2,.2,.2], silver, [0,-3.6,4.7]); }); // ice radar antennas on the wings, 8.5 m magnetometer boom
  } },
  orion: { aim: 'along', draw() { // capsule in front, European service module behind; the cells face aft because Orion cruises tail to the Sun
  const tiles = [.4,.45,.49,.35], port = (turn, out, up, outline, paint, glass) => at(ORIGIN, [0,0,turn], () => at([out,0,up],[0,57.5,0], () => plate(outline, 0,.02, paint, glass))); lathe([[0,.62],[1.3,.74],[2.4,1.05],[2.51,1.18,tiles],[2.46,1.32],[.98,3.62],[.86,3.74],[.6,3.8,pale],[.6,3.98],[.48,3.98],[.46,3.7,dark],[0,3.7]], cork, 48);
  for (const turn of [68,88,112,132]) port(turn, 1.745,2.47,[[-.17,-.13],[.13,-.17],[.13,.17],[-.17,.13]], metal, dark); port(20,1.93,2.18,[[-.42,-.36],[.42,-.36],[.42,.36],[-.42,.36]], grey, pale);
  lathe([[2.05,-.42],[2.5,-.36],[2.55,-.3],[2.55,.98],[2,1]], white, 48); lathe([[0,-3.02],[1.95,-3.02],[2.05,-2.92],[2.05,-2.62,gold],[2.09,-2.6],[2.09,-2.48],[2.05,-2.46,white],[2.05,-.42]], pale, 40); bell([0,0,-3],[0,0,-4.15],.24,.58, pale); around(8, () => bell([1.35,0,-3],[1.42,0,-3.32],.05,.13), 22.5);
  around(6, () => { box([.18,.34,.42], white, [2.12,0,-.78]); both(side => tube([2.14,side*.12,-.78],[2.34,side*.12,-.78],.035, grey, .06)); }); around(4, () => { tube([1.95,0,-2.75],[2.25,0,-2.75],.09); at([0,0,-2.75],[180,0,0], () => wing(2.2,3.05,3,2.11,2,3,5)); }, 45);
  } },
  apollo: { aim: 'along', draw() { at([0,0,-.35], apolloShip); at([0,0,5.57],[180,0,0], lunarModule); } },
  apolloalone: { aim: 'along', draw: () => at([0,0,2.2], apolloShip) },
  iss: { aim: 'along', draw() { // forward +z, away from Earth +y, port side +x; the truss lies across
  const up = 4.7, look = { back: [.4,.2,.07,.2], gap: .16, line: [.24,.17,.12,.6] }; lattice([-44,up,0],[44,up,0],4,14, pale, 4,.09);
  twice(() => {
    box([8,1.7,1.9], pale, [5,up,0]); box([9,1.4,1.6], silver, [14,up,0]); tube([26.5,up,0],[28.6,up,0],1.6, metal); lattice([44,up,0],[54,up,0],3.2,3, pale, 4,.09); box([10.6,.5,.6], pale, [13.2,up - .4,-2.1]); for (const x of [9.6,13.2,16.8]) box([3.2,.16,22.8], white, [x,up - .4,-13.8]);
    for (const x of [33.2,48.4]) { box([6.5,1.9,2.6],[silver,silver,gold,silver,gold,gold],[x,up,0]); box([3.3,12.8,.16], white, [x,up - 7.8,-1.6]); both(end => at([x,up,end*2],[-90,0,end < 0 ? 0 : 180], () => { for (const y of [.3,33.9]) box([10.6,.35,.35], pale, [0,y,0]); tube([0,0,0],[0,34,0],.32, pale); both(side => at([side*2.98,17.1,0], () => panel(4.6,33.2,2,6, look))); })); } // eight wings of 35 by 12 m
  });
  module([0,0,-4.3],[0,0,4.3],2.15); module([0,0,4.3],[0,0,11.5],2.2); lathe([[1,11.5],[.75,13.5],[.8,13.9],[.62,13.9],[.6,12,dark],[0,12]], pale); module([0,0,-9.8],[0,0,-4.3],2.25); lathe([[.85,-11.7],[1.15,-9.8]], dark); // Destiny, Harmony with a docking port, Unity
  module([-2,0,8.9],[-9.1,0,8.9],2.25); module([2,0,8.9],[13.4,0,8.9],2.2); module([6.2,2,8.9],[6.2,6.2,8.9],2.2); box([5.6,1.6,4.9], white, [16.2,-.5,8.9]); for (const z of [7.2,8.9,10.6]) box([1.5,1,1], gold, [17.2,.8,z]); // Columbus; Kibo with its store room and porch
  module([2,0,-7.1],[9,0,-7.1],2.24); module([6.4,0,-5.2],[6.4,0,1.6],2.25); lathe([[0,-13.4],[1.4,-13.2],[1.6,-12.2],[1.5,-10],[.75,-9.4]], white); at([5.2,-2.1,-7.1],[90,0,0], () => lathe([[1.5,0],[1.45,.7,dark],[.72,1.35],[0,1.4]], white, 6, true)); module([-2,0,-7.1],[-5.6,0,-7.1],2); module([-5.6,0,-7.1],[-8.2,0,-7.1],1.05, white, .3,.6); // Tranquility with the cupola, Leonardo, Quest airlock
  module([0,0,-24.4],[0,0,-11.7],2.05, pale, 1.2); ball(1.35,[0,0,-25.5], white); module([0,0,-30.2],[0,0,-26.4],1.48, white); module([0,0,-37.6],[0,0,-30],2.08, white, 1); module([0,-2,-13.6],[0,-8,-13.6],1.15, white); module([0,1.2,-25.5],[0,5.4,-25.5],1.25, white); twice(() => { box([.5,2.6,1], pale, [2.2,0,-20.6]); at([0,0,-32.6],[-90,0,0], () => wing(2,3,4,2.9,3.3,3,3, { gap: .08 })); at([0,-11.6,-25.5],[-90,0,0], () => wing(2,3.4,4,2.8,2.4,3,2, { gap: .08 })); }); // Zarya, Zvezda, Rassvet, Poisk
  at([0,-1.2,-25.5],[90,0,0], () => { lathe([[.7,0],[.8,.6],[1.45,1.2],[1.45,5.2],[2.1,6],[2.1,12.4],[.8,13]], white); ball(1.65,[0,0,14.4], white); }); pipe([[-1.6,2,2.4],[-3.4,7.2,5.4],[-7.6,4.6,10.4]],.19, white); // Nauka with Prichal below it; the robotic arm
  } },
  hubble: { aim: 'sun', draw() { // the telescope looks along +y; the open door shades its mouth
  at(ORIGIN, [-90,0,0], () => {
    lathe([[0,-6.15],[.95,-6.15,metal],[.95,-6.3],[1.05,-6.3],[1.05,-6.15],[2.13,-6.15],[2.13,-2.12],[2.16,-2.1],[2.16,-2.02,silver],[2.13,-2],[2.13,-.55],[2.05,-.45],[1.56,-.42],[1.56,3.55,metal],[1.6,3.57],[1.6,3.68],[1.56,3.7,silver],[1.56,7.08,metal],[1.6,7.1],[1.6,7.18],[1.5,7.18],[1.48,6.9,dark],[1.45,3],[.35,2.9],[.3,4.4],[.28,4.4],[.26,2.8],[0,2.8]],[.36,.36,.38,.35],40);
    around(12, bay => { box([.02,.82,1.15], bay % 3 ? pale : metal, [2.12,0,-1.28]); if (bay % 2) box([.02,.9,3.2], bay % 4 === 1 ? silver : grey, [2.12,0,-4.1]); }); 
  });
  at([0,7.2,1.6],[18,0,0], () => plate([[-1.5,0],[1.5,0],...[...Array(13).keys()].map(i => [1.56 * Math.cos(i * 15 * DEGREE), 1.62 + 1.56 * Math.sin(i * 15 * DEGREE)])],0,.06, silver, silver, dark));
  twice(() => { tube([1.55,.05,0],[5.75,.05,0],.1, pale); at([4.48,.05,.12], () => both(end => at([0,end*1.79,0], () => panel(2.5,3.5,2,5, { gap: .07 })))); }); both(end => { tube([0,.3,end*1.55],[0,.3,end*5.2],.05, pale); at([0,.3,end*5.2],[end > 0 ? 0 : 180,0,0], () => dish(1.3,.2, white, pale, 24,3)); });
  } },
  tiangong: { aim: 'along', draw() { // forward +z, away from Earth +y; the two laboratories sit across, their big wings 55 m from tip to tip
  const look = { back: [.42,.22,.08,.2], gap: .12, line: [.24,.17,.12,.6] }; ball(1.5, ORIGIN, white); lathe([[1.1,1],[.85,1.75],[.6,1.75],[.6,1.3,dark],[0,1.3]], pale); for (const turn of [90,-90]) at(ORIGIN, [turn,0,0], () => lathe([[1,1.05],[.75,1.7],[0,1.7]], pale));
  lathe([[0,-15.1],[.7,-15.1,white],[1.45,-14.6],[1.45,-13.7],[2.1,-13.3],[2.1,-7.6],[1.4,-6.6],[1.4,-6.45,metal],[1.47,-6.4],[1.47,-6.1],[1.4,-6.05,white],[1.4,-1.6],[1,-1.1]], grey, 28); around(3, () => box([.1,.7,4.2], pale, [2.12,0,-10.4]), 30);
  twice(() => {
    tube([1.4,0,-4.9],[2.6,0,-4.9],.22); at([8.9,0,-4.9],[-90,0,0], () => { tube([-6.3,0,0],[6.3,0,0],.14, pale); both(side => at([0,side*1.38,0], () => panel(12.6,2.45,10,2, look))); });
    aimed([1.4,0,0],[18.2,0,0], () => lathe([[.75,0,white],[1,.5],[2.1,1],[2.1,9.6],[1.45,10.3],[1.45,13.6],[1.75,13.9],[1.75,15.2],[1,15.4],[0,15.4]], grey, 26)); lattice([16.7,0,0],[18.9,0,0],1.3,2, pale, 4,.05); ball(.42,[19,0,0], grey);
    both(end => at([19,0,end*14.75],[-90,0,0], () => { tube([0,-14.4,0],[0,13.3,0],.16, pale); for (const y of [13.3,-13.3]) box([4.3,.3,.25], pale, [0,y,0]); both(side => at([side*1.12,0,0], () => panel(1.95,26.2,1,12, look))); }));
  });
  pipe([[.8,1.9,-8.2],[2.6,4.4,-5.6],[1.2,1.3,-1.2]],.15, white); 
  } },
};

// Builds one craft: its geometry (position in metres, normal, paint), the radius from the origin to its farthest main part, and the aim.
export function build(key) {
  positions = []; normals = []; paints = []; place = new THREE.Matrix4(); reach = 0; counted = true; MODELS[key].draw();
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3)); geometry.setAttribute('paint', new THREE.Float32BufferAttribute(paints, 4));
  positions = normals = paints = undefined; return { geometry, radius: reach, aim: MODELS[key].aim };
}
