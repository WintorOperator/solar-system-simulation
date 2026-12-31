// Small round portraits, for the strip of worlds along the bottom and the list of stand-ins.
import { source } from '../../js/worlds.js';
import { faceOf, glareOf } from '../../js/swaps.js';
import { el } from '../../js/panels.js';

let sheet = null;                                  // the small maps of all worlds, read as data so that every browser lets the page use their pixels
/** A world from here, wrapped from its own map; or 'system' for the whole solar system. */
export function portrait(name, index) {
  const c = el('canvas', { width: 80, height: 80, 'aria-hidden': 'true' }), g = c.getContext('2d');
  if (name === 'system') { g.strokeStyle = '#a9a59c'; g.lineWidth = 2; for (const [r, a] of [[13, 1.9], [24, -.5], [35, 2.6]]) { g.beginPath(); g.ellipse(40, 40, r, r * .62, 0, 0, 7); g.stroke(); g.fillStyle = '#f3f0ea'; g.beginPath(); g.arc(40 + r * Math.cos(a), 40 + r * .62 * Math.sin(a), 4, 0, 7); g.fill(); } g.fillStyle = '#ffd98f'; g.beginPath(); g.arc(40, 40, 6, 0, 7); g.fill(); return c; }
  if (name === 'sun') { const s = g.createRadialGradient(40, 40, 4, 40, 40, 38); s.addColorStop(0, '#fffaf0'); s.addColorStop(.62, '#ffe9bd'); s.addColorStop(.74, '#ffbe62'); s.addColorStop(1, 'rgba(255,150,50,0)'); g.fillStyle = s; g.fillRect(0, 0, 80, 80); return c; }
  const at = source(`${name === 'venus' ? 'venus_clouds' : name === 'titan' ? 'titan_haze' : name}/s.webp`, index), draw = img => {
    const m = el('canvas', { width: 256, height: 128 }), q = m.getContext('2d', { willReadFrequently: true }); const [x0, y0, w0, h0] = at.corner; q.drawImage(img, x0, y0, w0, h0, 0, 0, 256, 128); const s = q.getImageData(0, 0, 256, 128).data, ring = name === 'saturn', R = ring ? 23 : 37, o = g.createImageData(80, 80), tip = ring ? .34 : .16; let top = 1; for (let i = 0; i < s.length; i += 4 * 37) top = Math.max(top, s[i], s[i + 1], s[i + 2]); const lift = Math.min(3.4, 235 / top);
    for (let y = 0; y < 80; y++) for (let x = 0; x < 80; x++) { const X = (x - 39.5) / R, Y = (39.5 - y) / R, r2 = X * X + Y * Y; if (r2 > 1.05) continue; const Z = Math.sqrt(Math.max(0, 1 - r2)), y2 = Y * Math.cos(tip) + Z * Math.sin(tip), z2 = Z * Math.cos(tip) - Y * Math.sin(tip), u = Math.floor(((Math.atan2(X, z2) / Math.PI / 2 + .5) % 1) * 256), v = Math.min(127, Math.floor(Math.acos(Math.max(-1, Math.min(1, y2))) / Math.PI * 128)), k = (v * 256 + u) * 4, light = Math.max(.05, Math.min(1, (-X * .45 + Y * .35 + Z * .85) * 1.12)) * lift, i = (y * 80 + x) * 4; for (let j = 0; j < 3; j++) o.data[i + j] = Math.min(255, s[k + j] * light); o.data[i + 3] = 255 * Math.min(1, Math.max(0, (1 - Math.sqrt(r2)) * R + .5)); }
    g.putImageData(o, 0, 0); if (ring) { const arc = (a, b) => { g.lineWidth = 5; g.strokeStyle = '#d9c79c'; g.beginPath(); g.ellipse(40, 40, 36, 11.5, -.12, a, b); g.stroke(); g.lineWidth = 2; g.strokeStyle = '#a08f6d'; g.beginPath(); g.ellipse(40, 40, 30.5, 9, -.12, a, b); g.stroke(); }; g.globalCompositeOperation = 'destination-over'; arc(Math.PI, Math.PI * 2); g.globalCompositeOperation = 'source-over'; arc(0, Math.PI); }
  }; (sheet ??= fetch(`maps/${at.file}`).then(r => r.blob()).then(b => createImageBitmap(b))).then(draw).catch(() => { sheet = null; }); return c;
}

/** The sign for spacecraft: a dish, a body and a long arm. */
export function emblem() {
  const c = el('canvas', { width: 80, height: 80, 'aria-hidden': 'true' }), g = c.getContext('2d'); g.translate(40, 40); g.rotate(-.62); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#a9a59c'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-34, 7); g.lineTo(34, 7); g.moveTo(0, -4); g.lineTo(0, -21); g.moveTo(-9, -8); g.lineTo(0, -21); g.lineTo(9, -8); g.stroke();
  g.fillStyle = '#f3f0ea'; g.beginPath(); g.moveTo(-23, -12); g.quadraticCurveTo(0, 14, 23, -12); g.quadraticCurveTo(0, -4, -23, -12); g.fill(); g.fillStyle = '#cfcabf'; g.fillRect(-8, 1, 16, 13); g.fillStyle = '#ff7d61'; g.beginPath(); g.arc(0, -22, 3.2, 0, 7); g.fill(); return c;
}

/** A small drawing of a comet, for the button that opens the list of comets and asteroids. */
export function wanderer() {
  const c = el('canvas', { width: 80, height: 80, 'aria-hidden': 'true' }), g = c.getContext('2d'), tail = (x, y, w, hue) => { const s = g.createLinearGradient(26, 54, x, y), dx = x - 26, dy = y - 54, l = Math.hypot(dx, dy); s.addColorStop(0, hue); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.beginPath(); g.moveTo(26 - dy / l * 7, 54 + dx / l * 7); g.lineTo(x - dy / l * w, y + dx / l * w); g.lineTo(x + dy / l * w, y - dx / l * w); g.lineTo(26 + dy / l * 7, 54 - dx / l * 7); g.fill(); };
  tail(74, 22, 15, 'rgba(243,240,234,.75)'); tail(58, 6, 5, 'rgba(150,185,255,.8)'); const h = g.createRadialGradient(26, 54, 1, 26, 54, 14); h.addColorStop(0, '#ffffff'); h.addColorStop(.45, '#f3f0ea'); h.addColorStop(1, 'rgba(243,240,234,0)'); g.fillStyle = h; g.beginPath(); g.arc(26, 54, 14, 0, 7); g.fill(); return c;
}

// ---- stand-ins that have no map: drawn from the same colours that the 3D view uses
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), screen = c => `rgb(${c.map(v => Math.round(255 * Math.min(1, v) ** (1 / 2.2))).join()})`, WHITE = [1, 1, 1];
const speck = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
/** Soft random patches between 0 and 1. */
function patchy(x, y, z) {
  let sum = 0; for (const [size, much] of [[1, .55], [2.1, .29], [4.3, .16]]) { const p = [x * size, y * size, z * size], i = p.map(Math.floor), f = p.map((v, j) => { const k = v - i[j]; return k * k * (3 - 2 * k); }); let v = 0; for (let c = 0; c < 8; c++) v += speck(i[0] + (c & 1), i[1] + (c >> 1 & 1), i[2] + (c >> 2)) * (c & 1 ? f[0] : 1 - f[0]) * (c >> 1 & 1 ? f[1] : 1 - f[1]) * (c >> 2 ? f[2] : 1 - f[2]); sum += v * much; } return sum;
}

/** Any stand-in from swaps.js. */
export function portraitOf(guest, index) {
  if (guest.as) return portrait(guest.as, index); const c = el('canvas', { width: 80, height: 80, 'aria-hidden': 'true' }), g = c.getContext('2d');
  if (guest.type === 'star') {
    const f = faceOf(guest.T), top = Math.max(...f), hue = f.map(v => v / top), light = glareOf(guest.T), s = g.createRadialGradient(40, 40, 4, 40, 40, 38); s.addColorStop(0, screen(mix(light, WHITE, .6))); s.addColorStop(.62, screen(light)); s.addColorStop(.74, screen(hue)); s.addColorStop(1, screen(hue).replace(')', ',0)').replace('rgb', 'rgba')); g.fillStyle = s; g.fillRect(0, 0, 80, 80); return c;
  }
  if (guest.type === 'hole') {
    const ring = (rx, ry, a, b, wide, colour, y = 40) => { g.lineWidth = wide; g.strokeStyle = colour; g.beginPath(); g.ellipse(40, y, rx, ry, 0, a, b); g.stroke(); };
    if (guest.disc) { ring(21, 20, 0, 7, 6, '#c98f4e'); ring(21, 20, 0, 7, 2, '#ffe3b4'); g.fillStyle = '#000'; g.beginPath(); g.arc(40, 40, 15.500, 0, 7); g.fill(); ring(37, 4.500, 0, Math.PI, 5, '#d69b57', 41); ring(37, 4.500, 0, Math.PI, 1.800, '#fff0d2', 41); }
    else { for (const [r, a, b, k] of [[19, .3, 2.6, .95], [19, 3.4, 5.9, .8], [24, -.5, .9, .5], [24, 2.7, 4.2, .42], [30, 1.1, 1.9, .3], [30, 4.6, 5.3, .34]]) ring(r, r, a, b, 1.800, `rgba(226,232,246,${k})`); g.fillStyle = '#000'; g.beginPath(); g.arc(40, 40, 16.500, 0, 7); g.fill(); ring(16.500, 16.500, 0, 7, 1, 'rgba(255,255,255,.55)'); }
    return c;
  }
  const { kind, a, b, c: pale, bands, ember, hot, land = 0, cover = 0 } = guest.look, o = g.createImageData(80, 80), R = 37, lift = .8 / Math.max(...a, ...pale, .1);
  for (let y = 0; y < 80; y++) for (let x = 0; x < 80; x++) {
    const X = (x - 39.5) / R, Y = (39.5 - y) / R, r2 = X * X + Y * Y; if (r2 > 1.05) continue; const Z = Math.sqrt(Math.max(0, 1 - r2)), rough = patchy(X * 2 + 7, Y * 2 + 3, Z * 2 + 5), sun = Math.max(0, -X * .45 + Y * .35 + Z * .85); let q, glow = 0;
    if (kind === 1) q = mix(rough > 1 - land * 1.05 ? b : a, pale, Math.min(1, Math.max(0, (patchy(X * 2.6 + 1, Y * 4 + 9, Z * 2.6) - .74 + cover * .5) * 6))); else if (kind === 4) { q = mix(b, a, rough); glow = Math.max(0, 1 - Math.abs(rough - .5) * 14) * .8 + Math.max(0, sun - .6) * 1.6; } else { q = mix(mix(b, a, .5 + .5 * Math.sin((Y + .1 * rough) * bands * 3.1)), pale, Math.max(0, rough - .52) * 1.5); glow = kind === 3 ? .35 + 1.2 * Math.max(0, .62 - rough) : hot * sun * .6; }
    const i = (y * 80 + x) * 4, light = Math.min(1, sun * 1.12 + .04) * lift; for (let j = 0; j < 3; j++) o.data[i + j] = 255 * Math.min(1, q[j] * light + ember[j] * glow) ** (1 / 2.2); o.data[i + 3] = 255 * Math.min(1, Math.max(0, (1 - Math.sqrt(r2)) * R + .5));
  }
  g.putImageData(o, 0, 0); return c;
}
