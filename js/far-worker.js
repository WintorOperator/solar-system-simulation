// Fetches and prepares the squares that far.js asks for. Runs beside the page.
const HOME = new URL('../', self.location.href).href, PHOTO = 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless/default/WGS84', HEIGHT = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
const get = async (url, more = {}, go = 0) => { try { const r = await fetch(url, { signal: AbortSignal.timeout(25000), ...more }); if (r.ok) return r; throw new Error(`${new URL(url).host}: ${r.status}`); } catch (e) { if (go > 1) throw e; await new Promise(f => setTimeout(f, 400 * 3 ** go)); return get(url, more, go + 1); } };
const picture = async url => createImageBitmap(await (await get(url, url.startsWith(HOME) ? {} : { credentials: 'omit', referrerPolicy: 'origin' })).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
const canvas = (w, h) => new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
/** Only a few things at a time are kept, the last ones used. */
const store = most => { const m = new Map(); return (key, make) => { let v = m.get(key); if (v) m.delete(key); else { v = make(); v.catch?.(() => m.delete(key)); } m.set(key, v); if (m.size > most) m.delete(m.keys().next().value); return v; }; };

// ---------------------------------------------------------------- photos
const LIN = Float32Array.from({ length: 256 }, (_, i) => (i /= 255) < .04045 ? i / 12.92 : ((i + .055) / 1.055) ** 2.4), FIT = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2 * 4);
const SHOW = Uint8Array.from({ length: 4097 }, (_, i) => Math.round(255 * ((i /= 4096) < .0031308 ? i * 12.92 : 1.055 * i ** (1 / 2.4) - .055))); let factors = null;

async function photo(L, c, r) {
  const g = canvas(1040, 1040), jobs = []; factors ??= picture(`${HOME}maps/earth/far.webp`).catch(e => { factors = null; throw e; });
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) jobs.push(picture(`${PHOTO}/${L + 2}/${r * 4 + j}/${c * 4 + i}.jpg`).then(m => { g.drawImage(m, 8 + i * 256, 8 + j * 256); m.close(); }));
  const [k] = await Promise.all([factors, ...jobs]), edge = g.canvas;
  g.drawImage(edge, 8, 8, 1, 1024, 0, 8, 8, 1024); g.drawImage(edge, 1031, 8, 1, 1024, 1032, 8, 8, 1024); g.drawImage(edge, 0, 8, 1040, 1, 0, 0, 1040, 8); g.drawImage(edge, 0, 1031, 1040, 1, 0, 1032, 1040, 8);
  // the factors that bring its colours to those of our map, over some 10 km; from close by, the photo keeps more of its own hue
  const S = 1040, n = 4096 / (2 << L), f = canvas(S, S), x = c * n - n / 128, y = r * n - n / 128, w = n * S / 1024; f.imageSmoothingQuality = 'high'; f.drawImage(k, x, y, w, w, 0, 0, S, S);
  const shot = g.getImageData(0, 0, S, S), d = shot.data, q = f.getImageData(0, 0, S, S).data, own = Math.min(.45, Math.max(0, (L - 6) * .15));
  const lon = (c + .5) * 360 / (2 << L) - 180, lat = 90 - (r + .5) * 180 / (1 << L), hot = lon > -20 && lon < 62 && lat > 11 && lat < 34.5 || lon > 112 && lon < 150 && lat > -35 && lat < -11;      // no snow in the Sahara, Arabia and the outback: what is white there is stone, salt or sand
  for (let i = 0; i < d.length; i += 4) {
    const R = LIN[d[i]], B = LIN[d[i + 2]]; let G = LIN[d[i + 1]]; if (R > .7 && B < .8 * R) G *= 1 - .24 * Math.min(1, (R - .7) * 4) * Math.min(1, (.8 - B / R) * 5);                  // bright sand is burnt out in the photos, which makes it yellow
    let a = FIT[q[i]], b = FIT[q[i + 1]], e = FIT[q[i + 2]]; const even = .2126 * a + .7152 * b + .0722 * e; a += (even - a) * own; b += (even - b) * own; e += (even - e) * own;
    const least = Math.min(R, G, B); if (least > .28 && !hot) { const snow = Math.min(1, (least - .28) * 5) * Math.min(1, Math.max(0, 2.5 - 8 * (1 - least / Math.max(R, G, B)))), to = Math.max(Math.min(even, .75), .66); a += (to - a) * snow; b += (to - b) * snow; e += (to - e) * snow; }                  // snow stays white, whatever the land around it
    d[i] = SHOW[Math.min(4096, R * a * 4096 | 0)]; d[i + 1] = SHOW[Math.min(4096, G * b * 4096 | 0)]; d[i + 2] = SHOW[Math.min(4096, B * e * 4096 | 0)];
  }
  g.putImageData(shot, 0, 0); return { image: edge.transferToImageBitmap() };
}

// ---------------------------------------------------------------- heights
/** Heights in metres of one square of the service. Unpacked here rather than by the browser, because one wrong bit would be a cliff. */
async function unpack(url) {
  const file = new Uint8Array(await (await get(url, { credentials: 'omit', referrerPolicy: 'origin' })).arrayBuffer()), v = new DataView(file.buffer), W = v.getUint32(16), H = v.getUint32(20), n = { 2: 3, 6: 4 }[file[25]], parts = []; if (!n || file[24] !== 8 || file[28]) throw new Error('unknown picture');
  for (let p = 8; p < file.length;) { const size = v.getUint32(p); if (v.getUint32(p + 4) === 0x49444154) parts.push(file.subarray(p + 8, p + 8 + size)); p += size + 12; }
  const raw = new Uint8Array(await new Response(new Blob(parts).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()), row = W * n, now = new Uint8Array(row), last = new Uint8Array(row), out = new Float32Array(W * H);
  for (let y = 0, p = 0; y < H; y++) {
    const how = raw[p++];
    for (let x = 0; x < row; x++) { const a = x >= n ? now[x - n] : 0, b = last[x]; let add = 0; if (how === 1) add = a; else if (how === 2) add = b; else if (how === 3) add = a + b >> 1; else if (how === 4) { const k = x >= n ? last[x - n] : 0, q = a + b - k, A = Math.abs(q - a), B = Math.abs(q - b), C = Math.abs(q - k); add = A <= B && A <= C ? a : B <= C ? b : k; } now[x] = raw[p++] + add; }
    for (let x = 0; x < W; x++) out[y * W + x] = now[x * n] * 256 + now[x * n + 1] + now[x * n + 2] / 256 - 32768; last.set(now);
  }
  return out;
}
const squares = store(140), waters = store(3);
/** Dry land below the sea: west, south, east, north. Everywhere else the sea floor is cut off at sea level. */
const LOW = [[35.2, 30.2, 35.9, 33.1], [-117.5, 35.5, -116.2, 37], [-116.3, 32.5, -115, 34], [26, 28.5, 29.5, 30.6], [39.9, 12.5, 41.5, 15], [88.3, 42.3, 90.5, 43.1], [136.5, -29.5, 138.5, -27.5], [42.2, 11.5, 42.6, 11.8]];

async function relief(L, c, r) {
  const N = 512, B = 8, M = N + 2 * B, z = L + 2, all = 256 << z, across = 2 << L, down = 1 << L, step = 360 / across / N, lon0 = c * 360 / across - 180, lat1 = 90 - r * 180 / down;
  // our squares count degrees, theirs are stretched towards the poles: where each of our rows lies on theirs
  const X = Float64Array.from({ length: M }, (_, i) => (lon0 + (i - B + .5) * step + 180) / 360 * all - .5), lats = Float64Array.from({ length: M }, (_, j) => Math.max(-85, Math.min(85, lat1 - (j - B + .5) * step))), Y = lats.map(a => (1 - Math.asinh(Math.tan(a * Math.PI / 180)) / Math.PI) / 2 * all - .5);
  const x0 = Math.floor(X[0]) >> 8, x1 = Math.floor(X[M - 1]) + 1 >> 8, y0 = Math.floor(Y[0]) >> 8, y1 = Math.floor(Y[M - 1]) + 1 >> 8, turn = 1 << z, got = new Map(), jobs = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = (x % turn + turn) % turn; jobs.push(squares(`${z}/${k}/${y}`, () => unpack(`${HEIGHT}/${z}/${k}/${y}.png`)).then(a => got.set(`${x}/${y}`, a))); }
  const wide = 5, up = L - wide, wc = c >> up, wr = r >> up, water = waters(`${wc >> 2}-${wr}`, () => picture(`${HOME}finest/earth/n5-${wc >> 2}-${wr}.webp`)).catch(() => null); await Promise.all(jobs);
  const W = (x1 - x0 + 1) * 256, H = (y1 - y0 + 1) * 256, big = new Float32Array(W * H); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const a = got.get(`${x}/${y}`); for (let j = 0; j < 256; j++) big.set(a.subarray(j * 256, j * 256 + 256), ((y - y0) * 256 + j) * W + (x - x0) * 256); }
  const deep = LOW.some(q => lon0 + 360 / across > q[0] && lon0 < q[2] && lat1 > q[1] && lat1 - 180 / down < q[3]), heights = new Float32Array(M * M); let low = 1e9, high = -1e9;
  for (let j = 0; j < M; j++) { const b = Y[j] - y0 * 256, y = Math.min(H - 2, Math.max(0, Math.floor(b))), g = b - y; for (let i = 0; i < M; i++) { const a = X[i] - x0 * 256, x = Math.min(W - 2, Math.max(0, Math.floor(a))), f = a - x, k = y * W + x; let h = (big[k] * (1 - f) + big[k + 1] * f) * (1 - g) + (big[k + W] * (1 - f) + big[k + W + 1] * f) * g; if (h < 0 && !(deep && LOW.some(q => lon0 + (i - B) * step > q[0] && lon0 + (i - B) * step < q[2] && lats[j] > q[1] && lats[j] < q[3]))) h = 0; h /= 1000; heights[j * M + i] = h; if (h < low) low = h; if (h > high) high = h; } }
  // how the ground leans, towards east and towards north, and where there is water: greys, one below the other
  const E = N + 8, lean = new Float32Array(E * E * 2), south = 6371 * step * Math.PI / 180 * 2; let most = .02; const seen = new Uint32Array(300);
  for (let j = 0; j < E; j++) { const east = south * Math.max(.05, Math.cos(lats[j + 4] * Math.PI / 180)); for (let i = 0; i < E; i++) { const k = (j + 4) * M + i + 4, a = (heights[k - 1] - heights[k + 1]) / east, b = (heights[k + M] - heights[k - M]) / south, o = (j * E + i) * 2; lean[o] = a; lean[o + 1] = b; seen[Math.min(299, Math.max(Math.abs(a), Math.abs(b)) * 100 | 0)]++; } }
  for (let i = 299, n = 0; i > 0; i--) if ((n += seen[i]) > E * E * .0002) { most = Math.max(.02, (i + 1) / 100); break; }
  const g = canvas(E, E * 3), sheet = await water; if (sheet) { const n = 1024 / (1 << up), e = n / 128, x = (wc & 3) * 1040 + 8 + (c - (wc << up)) * n - e, y = 2080 + 8 + (r - (wr << up)) * n - e; g.drawImage(sheet, x, y, n + 2 * e, n + 2 * e, 0, E * 2, E, E); }
  const out = g.getImageData(0, 0, E, E * 3), d = out.data, kind = 127 / most; for (let i = 0; i < E * E; i++) { d[i * 4] = Math.max(0, Math.min(255, lean[i * 2] * kind + 128.5)); d[(i + E * E) * 4] = Math.max(0, Math.min(255, lean[i * 2 + 1] * kind + 128.5)); d[i * 4 + 3] = d[(i + E * E) * 4 + 3] = d[(i + 2 * E * E) * 4 + 3] = 255; }
  g.putImageData(out, 0, 0); return { image: g.canvas.transferToImageBitmap(), heights, slope: most, low, high };
}

self.onmessage = async ({ data: { id, kind, L, c, r } }) => {
  try { const q = kind === 'c' ? await photo(L, c, r) : await relief(L, c, r); self.postMessage({ id, ...q }, [q.image, ...(q.heights ? [q.heights.buffer] : [])]); } catch (e) { self.postMessage({ id, error: e.message || 'no answer' }); }
};
