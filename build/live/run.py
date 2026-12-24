# Collects the live data. Usage: python build/live/run.py <folder>, where the folder holds what the last run left behind (the branch "live").
# The page reads index.json first. It names the newest files; their names change with what is in them, so an old copy can never pass for a new one.
import datetime as D, hashlib, json, os, shutil, sys, time, traceback
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import records as R
OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT + '/state', exist_ok=True); os.environ.setdefault('WORK', '/tmp/live-work'); t0 = time.time(); now = R.NOW()
old = R.saved(OUT + '/index.json', {}); new = {'made': f'{now:%Y-%m-%dT%H:%MZ}', 'files': dict(old.get('files', {})), 'done': dict(old.get('done', {}))}; bad = []
due = lambda k, hours: (now - D.datetime.strptime(new['done'].get(k, '2026-01-01T00:00Z'), '%Y-%m-%dT%H:%MZ')).total_seconds() > hours * 3600 - 900
def step(name, work, hours=0):
    if not due(name, hours): return
    print(name, flush=True)
    try: q = work(); bad.extend(q or []); new['done'][name] = new['made']
    except Exception as e: bad.append(f'{name}: {type(e).__name__} {str(e)[:120]}'); traceback.print_exc()
    print(f'  {time.time() - t0:.0f} s', flush=True)
def clouds():
    import clouds as C
    new['clouds'] = C.collect(OUT)
new['clouds'] = old.get('clouds')
step('sun', lambda: R.sun(OUT + '/state')); step('earth', lambda: R.earth(OUT + '/state', False)); step('storms', lambda: R.earth(OUT + '/state', True), 12)
step('satellites', lambda: R.satellites(OUT + '/state'), 22); step('swarms', lambda: R.swarms(OUT + '/state'), 24 * 6.5); step('clouds', clouds)
for name in ('sun', 'earth', 'satellites', 'swarms'):
    f = f'{OUT}/state/{name}.json'
    if os.path.exists(f): h = hashlib.sha256(open(f, 'rb').read()).hexdigest()[:8]; new['files'][name] = f'{name}-{h}.json'; shutil.copyfile(f, f"{OUT}/{new['files'][name]}")
stay = set(new['files'].values()) | set(old.get('files', {}).values()) | {'index.json', 'README.md'}                       # the last run's files stay for one more round, for pages that are just reading them
for f in os.listdir(OUT):
    if os.path.isfile(f'{OUT}/{f}') and f not in stay: os.remove(f'{OUT}/{f}')
new['trouble'] = bad; R.save(OUT + '/index.json', new)
with open(OUT + '/README.md', 'w', encoding='utf-8') as f: f.write('Fresh data for the solar system page, collected every three hours by `.github/workflows/live.yml`. This branch is rewritten each time and keeps no history.\n\nClouds: NOAA GMGSI. Northern lights: GFZ Potsdam (CC BY 4.0) and NOAA SWPC. Sunspots and flares: NOAA SWPC and the Heliophysics Event Knowledgebase. Clouds of gas: NASA DONKI. Earthquakes: US Geological Survey. Storm tracks: NOAA IBTrACS. Satellites: CelesTrak.\n')
print('done in', round(time.time() - t0), 's; trouble:', bad or 'none')
sys.stdout.flush(); os._exit(1 if len(bad) > 6 or not new['clouds'] else 0)                                # some library keeps threads alive that would hold up the end
