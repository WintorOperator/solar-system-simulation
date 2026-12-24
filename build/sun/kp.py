import sys, os, datetime as dt
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

chars, t0, n = [], None, 0
for line in open(DL + '/gfz/Kp_ap_since_1932.txt'):
    if line.startswith('#'):
        continue
    p = line.split()
    t = dt.datetime(int(p[0]), int(p[1]), int(p[2]), int(float(p[3])))
    if t0 is None:
        t0 = t
    i = int((t - t0).total_seconds() // 10800)
    chars += ['~'] * (i - len(chars))
    kp = float(p[7])
    chars.append('~' if kp < 0 else chr(48 + round(3 * kp)))
    last = t
dump('kp.json', {'source': ('Kp index, GFZ Helmholtz Centre for Geosciences, CC BY 4.0. Matzka et al. (2021), '
                            'https://doi.org/10.5880/Kp.0001. Recent values are preliminary.'),
                 'from': u(t0), 'kp': ''.join(chars)})
print('intervals', len(chars), 'missing', chars.count('~'), 'last interval starts', last)
for a, b in (('1989-03-13', '1989-03-14'), ('2024-05-10', '2024-05-11')):
    for d in (a, b):
        i = (dt.datetime.fromisoformat(d) - t0).days * 8
        print(d, [round((ord(c) - 48) / 3, 2) for c in chars[i:i + 8]])
