# Draws the page's icon: the Sun, three orbits and one coral planet. Usage: python build/icon/icon.py
import os, numpy as np
from PIL import Image, ImageDraw, ImageFilter
P = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); N = 2048; c = N / 2; tilt = np.radians(-24)
y, x = np.mgrid[0:N, 0:N] + .5; r = np.hypot(x - c, y - c) / N
light = np.exp(-(r / .115) ** 1.15) * .95                                                                       # the Sun's glow
sky = np.stack([light * v for v in (255, 214, 164)], -1); img = Image.fromarray(np.clip(sky, 0, 255).astype('uint8')).convert('RGBA')
def ring(a, b, width, colour, strength):
    layer = Image.new('RGBA', (N, N)); ImageDraw.Draw(layer).ellipse([c - a, c - b, c + a, c + b], outline=colour + (int(255 * strength),), width=width); return layer.rotate(-np.degrees(tilt), Image.BICUBIC)
for a, w, col, s in ((.20, 13, (222, 205, 180), .55), (.295, 14, (214, 208, 200), .6), (.39, 15, (168, 190, 214), .6)): img.alpha_composite(ring(a * N, a * N * .40, w, col, s))
def dot(a, angle, size, colour):
    u, v = a * N * np.cos(angle), a * N * .40 * np.sin(angle); X, Y = c + u * np.cos(tilt) - v * np.sin(tilt), c + u * np.sin(tilt) + v * np.cos(tilt); R = size * N
    layer = Image.new('RGBA', (N, N)); ImageDraw.Draw(layer).ellipse([X - R, Y - R, X + R, Y + R], fill=colour + (255,)); img.alpha_composite(layer)
sun = Image.new('RGBA', (N, N)); ImageDraw.Draw(sun).ellipse([c - .088 * N, c - .088 * N, c + .088 * N, c + .088 * N], fill=(255, 244, 226, 255)); img.alpha_composite(sun)
dot(.295, 1.05, .047, (255, 125, 97)); dot(.39, 3.75, .026, (178, 204, 232)); dot(.20, 5.6, .017, (232, 214, 184))
for n in (512, 192): img.convert('RGB').resize((n, n), Image.LANCZOS).quantize(200, dither=Image.Dither.FLOYDSTEINBERG).save(f'{P}/icon-{n}.png', optimize=True)
