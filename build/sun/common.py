"""Shared helpers: paths, time, number code."""
import datetime as dt, json, os
S = os.environ['WORK']
DL = S + '/dl'
OUT = S + '/stage2/sun'
J2000 = dt.datetime(2000, 1, 1, 12)

def u(t, nd=4):
    r = round((t - J2000).total_seconds() / 86400.0, nd)
    return int(r) if r == int(r) else r

def encode(values):
    out = []
    for v in values:
        v = int(v)
        z = 2 * v if v >= 0 else -2 * v - 1
        while True:
            z, d = divmod(z, 46)
            c = 35 + d + (46 if z else 0)
            out.append('!' if c == 92 else chr(c))
            if not z:
                break
    return ''.join(out)

def decode(s):
    out, z, m = [], 0, 1
    for ch in s:
        c = 92 if ch == '!' else ord(ch)
        d = c - 35
        more = d >= 46
        if more:
            d -= 46
        z += d * m
        m *= 46
        if not more:
            out.append(z // 2 if z % 2 == 0 else -(z + 1) // 2)
            z, m = 0, 1
    return out

def dump(name, obj):
    with open(f'{OUT}/{name}', 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, allow_nan=False, separators=(',', ':'))
    print(name, os.path.getsize(f'{OUT}/{name}'), 'bytes')
