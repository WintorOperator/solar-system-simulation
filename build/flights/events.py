# The checked list of spaceflight events (moments.json, each with its sources), in the short form the page reads.
# Usage: python events.py ../../data/events/flights.json
import json, os, datetime as dt, sys
E = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/moments.json', encoding='utf-8')); Z = dt.datetime(2000, 1, 1, 12, tzinfo=dt.timezone.utc); rows = []; KINDS = {'launch', 'flyby', 'arrival', 'landing', 'crew', 'end', 'milestone'}
WORLDS = set('sun mercury venus earth moon mars phobos deimos jupiter io europa ganymede callisto saturn mimas enceladus tethys dione rhea titan iapetus uranus miranda ariel umbriel titania oberon neptune triton pluto charon'.split())
# put right after comparing with NASA's own tables (SP-4029: 93.21 and 243.65 pounds) and pictures
FIX = {'Apollo 14 brings back 43 kg of Moon rock': ('Apollo 14 brings back 42 kg of Moon rock', None), 'Apollo 17 ends the Apollo Moon flights': (None, 'The crew bring back 110 kg of samples, the most of any flight. Twelve people have now walked on the Moon'),
       'The Eagle leaves the Moon': (None, 'After more than 21 hours on the ground, Armstrong and Aldrin fly up to join Collins in orbit. They bring about 22 kg of rock and dust'),
       'Parker makes the closest pass of the Sun': (None, 'It races past 6.2 million km from the Sun’s surface. Its speed, about 690,000 km/h, is the highest any craft has reached'),
       'New Horizons flies past Pluto': (None, 'After nine years it passes 12,500 km above the ground. The pictures show a bright heart. Its left half is a plain of nitrogen ice about 1,000 km wide')}
for e in E:
    if e['title'] in FIX: a, b = FIX[e['title']]; e['title'] = a or e['title']; e['detail'] = b or e['detail']
num = lambda x, n: None if x is None else round(x, n)
for e in E:
    if e['mission'] == 'Freedom 7' and e['kind'] == 'launch': e['minutes'] = -15.4                       # up and straight down again
    t = dt.datetime.fromisoformat(e['utc'].replace('Z', '+00:00')); t = t if t.tzinfo else t.replace(tzinfo=dt.timezone.utc); assert e['kind'] in KINDS, e; assert e['world'] is None or e['world'] in WORLDS, e['world']; d = e['detail'].strip().rstrip('.')
    if len(e['title']) > 52 or len(d) > 195: print('long', len(e['title']), len(d), e['title'], file=sys.stderr)
    rows.append([round((t - Z).total_seconds() / 86400, 6), e['kind'], 1 if e['sure'] else 0, e['craft'], e['mission'], e['title'], d, e['world'], num(e['lat'], 4), num(e['lon'], 4), e.get('site') or '', num(e.get('incl'), 1), num(e.get('minutes'), 1), e['weight']])
rows.sort(key=lambda r: r[0]); assert len({(r[0], r[5]) for r in rows}) == len(rows)
json.dump({'note': 'Launches, flybys, landings and other moments of spaceflight, from NASA and its archives, Jonathan McDowell’s launch catalogue (planet4589.org) and Wikipedia. [days since 2000-01-01 12:00 UTC, kind, 1 if only the day is known, craft, mission, title, detail, world, latitude, longitude, place, orbit tilt, minutes to orbit (below zero: minutes of a flight that went straight up and down), weight 1 to 3]', 'rows': rows}, open(sys.argv[1], 'w'), ensure_ascii=False, separators=(',', ':')); print(len(rows), 'events')
