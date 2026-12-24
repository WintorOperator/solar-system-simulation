"""Decoder for storms.json rows: [name, season, basin, u0, n, maxWindKt, minPressureHpa, code]"""
def track(row):
    u0, n, code = row[3], row[4], row[7]
    i = 0
    def nxt():
        nonlocal i
        z, mult = 0, 1
        while True:
            c = ord(code[i]); i += 1
            if c == 33: c = 92          # "!" stands for the backslash
            d = c - 35
            more = d >= 46
            if more: d -= 46
            z += d * mult
            mult *= 46
            if not more: break
        return -(z + 1) // 2 if z % 2 else z // 2
    lat = lon = w = 0
    out = []
    for k in range(n):
        lat += nxt(); lon += nxt(); w += nxt()
        if k > 0:
            if lon > 1800: lon -= 3600
            elif lon <= -1800: lon += 3600
        out.append([round(u0 + 0.25*k, 5), lat/10, lon/10, w*5])
    assert i == len(code)
    return out
