# The first and last moment for which JPL Horizons knows each spacecraft, written to $WORK/stage4/flights/spans.json. Run this first.
import os, re, sys, urllib.parse, urllib.request, concurrent.futures as cf, json
CRAFT = {'mariner2': -2, 'pioneer10': -23, 'pioneer11': -24, 'voyager1': -31, 'voyager2': -32, 'galileo': -77, 'ulysses': -55, 'cassini': -82, 'huygens': -150, 'rosetta': -226, 'messenger': -236, 'newhorizons': -98,
         'dawn': -203, 'juno': -61, 'pathfinder': -530, 'spirit': -254, 'opportunity': -253, 'curiosity': -76, 'perseverance': -168, 'osirisrex': -64, 'hayabusa2': -37, 'parker': -96, 'solarorbiter': -144, 'bepicolombo': -121,
         'webb': -170, 'lucy': -49, 'psyche': -255, 'juice': -28, 'clipper': -159, 'artemis1': -1023, 'artemis2': -1024, 'apollo8b': -399080, 'apollo10b': -399100, 'apollo11b': -399110, 'apollo12b': -399120}
def ask(cmd, start, stop, step='1d', center='500@10', more=''):
    q = {'format': 'text', 'COMMAND': f"'{cmd}'", 'OBJ_DATA': "'NO'", 'MAKE_EPHEM': "'YES'", 'EPHEM_TYPE': "'VECTORS'", 'CENTER': f"'{center}'", 'START_TIME': f"'{start}'", 'STOP_TIME': f"'{stop}'", 'STEP_SIZE': f"'{step}'", 'REF_PLANE': "'ECLIPTIC'", 'OUT_UNITS': "'KM-S'", 'VEC_TABLE': "'2'", 'CSV_FORMAT': "'YES'"}
    for _ in range(4):
        try: return urllib.request.urlopen('https://ssd.jpl.nasa.gov/api/horizons.api?' + urllib.parse.urlencode(q), timeout=90).read().decode(errors='replace')
        except Exception as e: err = e
    return 'ERROR ' + str(err)
def span(item):
    n, c = item; a = ask(c, '1950-01-01', '1950-01-02'); b = ask(c, '2150-01-01', '2150-01-02'); f = lambda t, w: (re.findall(w + r' (?:to )?A\.D\. (\S+ \S+)', t) or [t[-160:].replace('\n', ' ')])[0]
    return n, c, f(a, 'prior'), f(b, 'after')
if __name__ == '__main__':
    with cf.ThreadPoolExecutor(5) as p: r = list(p.map(span, CRAFT.items()))
    out = os.environ['WORK'] + '/stage4/flights'; os.makedirs(out, exist_ok=True); json.dump(r, open(out + '/spans.json', 'w')); [print(*x) for x in r]
