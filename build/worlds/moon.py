import os
import csv,json,collections,datetime as dt
D=os.environ['WORK'] + '/dl/moon/'; O=os.environ['WORK'] + '/stage2/planets/moon.json'
def U(t): return round((t-dt.datetime(2000,1,1,12)).total_seconds()/86400,4)
def yd(y,d,h,m,s): return dt.datetime(y,1,1)+dt.timedelta(days=d-1,hours=h,minutes=m,seconds=s)
def rd(f): return list(csv.DictReader(open(D+f)))
P='https://pds-geosciences.wustl.edu/lunar/urn-nasa-pds-apollo_seismic_event_catalog/'
SRC=['[1] PDS Apollo seismic event catalogue, Nakamura et al. 1979 shallow moonquake locations: '+P+'data/nakamura_1979_sm_locations.csv',
 '[2] PDS, Nakamura 2005 deep moonquake locations: '+P+'data/nakamura_2005_dm_locations.csv',
 '[3] PDS, Nakamura event catalogue levent.1008 (events per nest counted here): '+P+'data/levent.1008weber.csv',
 '[4] PDS, Nakamura 1983 artificial impact times and positions: '+P+'data/nakamura_1983_ai_locations.csv',
 '[5] PDS, Lognonné et al. 2003 catalogue: '+P+'data/lognonne_2003_catalog.csv',
 '[6] PDS, Gagnepain-Beyneix et al. 2006 catalogue: '+P+'data/gagnepian_2006_catalog.csv',
 '[7] Moser et al. / Robinson et al. in Suggs et al. 2014: https://arxiv.org/abs/1404.6458',
 '[8] Madiedo et al. 2014, 11 September 2013 flash: https://arxiv.org/abs/1402.5490',
 '[9] Madiedo et al. 2019, eclipse flash: https://arxiv.org/abs/1905.04487',
 '[10] LROC, Apollo positions from LRO images: https://www.lroc.asu.edu/posts/938',
 '[11] NSSDCA Passive Seismic Experiment pages (deployment dates): https://nssdc.gsfc.nasa.gov/nmc/experiment/display.action?id=1969-099C-03 and 1971-008C-04, 1971-063C-01, 1972-031C-01',
 '[12] End of ALSEP operations, 30 September 1977: https://en.wikipedia.org/wiki/Apollo_Lunar_Surface_Experiments_Package']
def lon(x): return round((float(x)+180)%360-180,2)
sh=[]
for r in rd('nakamura_1979_sm_locations.csv'):
    t=yd(1900+int(r['Year'])%100,int(r['Day']),int(r['H']),int(r['M']),int(r['S']))
    sh.append([U(t),float(r['Lat']) if r['Lat'].strip() else None,lon(r['Long']) if r['Long'].strip() else None,float(r['Magnitude']) if r['Magnitude'].strip() else None,r['Comments'].strip()])
n=collections.Counter(int(x['N2']) for x in rd('levent.1008weber.csv') if x['T2'].strip()=='A' and x['N2'].strip())
deep=[];assumed=[];dropped=0
for r in rd('nakamura_2005_dm_locations.csv'):
    a=int(r['A'])
    if float(r['Lat_err'])>15 or float(r['Long_err'])>20 or n[a]==0: dropped+=1; continue
    deep.append(['A%d'%a,float(r['Lat']),lon(r['Long']),float(r['Depth']),n[a]])
    if r['Assumed'].strip()=='Y': assumed.append('A%d'%a)
imp=[];isrc=[]
def add(t,lat,lo,title,text,src): imp.append([U(t),lat,lo,title,text]); isrc.append(src)
def D10(date,sec):
    return dt.datetime.strptime(date,'%y%m%d%H%M')+dt.timedelta(seconds=float(sec))
names={'S-IVB':'rocket stage','LM':'lunar module'}
for r in rd('lognonne_2003_catalog.csv'):
    t=r['Type']
    if t.endswith('S-IVB') or t.endswith('LM'):
        no,kind=t.split()
        text=('The spent third stage of Apollo %s’s Saturn V was crashed into the Moon to make a known shake.'%no if kind=='S-IVB'
              else 'Apollo %s’s discarded ascent stage was crashed into the Moon to make a known shake.'%no)
        if t=='16 S-IVB': text+=' Its position is less certain.'
        src=[5] if t=='16 S-IVB' else [4,5]
        add(D10(r['Date'],r['Seconds']),float(r['Lat']),lon(r['Long']),'Apollo %s %s'%(no,names[kind]),text,src)
for r in rd('gagnepian_2006_catalog.csv'):
    if r['Type']=='M':
        t=D10(r['Date'],0)
        add(t,float(r['Lat']),lon(r['Long']),'Meteoroid impact, %d %s %d'%(t.day,t.strftime('%B'),t.year),'A large meteoroid struck the Moon and was picked up by the Apollo seismometers. Position worked out from the shaking.',[6,5])
for r in rd('nakamura_1983_ai_locations.csv'):
    if r['AI']=='17 LM': add(yd(1972,int(r['JD']),int(r['Hour']),int(r['Min']),float(r['Sec'])),float(r['Lat']),lon(r['Long']),'Apollo 17 lunar module','Apollo 17’s discarded ascent stage was crashed into the Moon to make a known shake.',[4])
add(dt.datetime(2013,3,17,3,50,54),20.71,-24.33,'Flash of 17 March 2013','A bright flash in Mare Imbrium seen from Earth. Lunar Reconnaissance Orbiter later found a new crater 18 m wide.',[7])
add(dt.datetime(2013,9,11,20,7,29),-17.2,-20.5,'Flash of 11 September 2013','A flash in Mare Nubium that glowed for over 8 seconds, recorded by telescopes in Spain.',[8])
add(dt.datetime(2019,1,21,4,41,38),-29.2,-67.5,'Flash during the eclipse','A meteoroid struck during the total lunar eclipse of 21 January 2019, near the crater Lagrange.',[9])
o=sorted(range(len(imp)),key=lambda i:imp[i][0]); imp=[imp[i] for i in o]; isrc=[isrc[i] for i in o]
off=U(dt.datetime(1977,9,30))
st=[[f'Apollo {a}',lat,lo,U(dt.datetime(*d)),off] for a,lat,lo,d in (('12',-3.0099,-23.4248,(1969,11,19)),('14',-3.6441,-17.4777,(1971,2,5)),('15',26.1341,3.6298,(1971,7,31)),('16',-8.9759,15.4986,(1972,4,21)))]
json.dump({"sources":SRC,"shallow":sh,"deep":deep,"impacts":imp,"stations":st,
 "src":{"shallow":[1],"deep":[2,3],"impacts":isrc,"stations":[10,11,12]},
 "deep_depth_assumed":assumed,
 "notes":"One shallow moonquake (day 149 of 1974 with no published position) has lat and lon null. Shallow moonquake magnitude is Nakamura’s amplitude scale (about 1 less than Richter), not a true body wave magnitude. East longitude positive, -180 to 180. Station and impact times are UT; meteoroid times are known to the minute. Switch-on and off times are dates at 00:00."},open(O,'w'),ensure_ascii=False,separators=(',',':'))
print('shallow',len(sh),'deep',len(deep),'dropped',dropped,'assumed',len(assumed),'impacts',len(imp),'stations',len(st))
for r in [x for x in sh if x[1] is not None]+deep: assert -90<=r[1]<=90 and -180<=r[2]<=180
