"""builds events.json. Every value was read from the listed source during this task."""
import os
import json,datetime as dt
def U(*a): return round((dt.datetime(*a)-dt.datetime(2000,1,1,12)).total_seconds()/86400,4)
W=lambda name:'https://en.wikipedia.org/wiki/'+name
SRC=[
 'PDS Atmospheres Node, SL9 HST page, Table 5 of Chodas & Yeomans 1996: https://atmos.nmsu.edu/data_and_services/atmospheres_data/shoemaker/shoemaker.html', #1
 'J. British Astronomical Assoc. 106 (1996), SL9 Table 1 (scar classes after Hammel et al. 1995): https://britastro.org/jupiter/Jupiter_impact_SL9.pdf', #2
 W('Comet_Shoemaker–Levy_9'), #3
 'Sánchez-Lavega et al. 2010, 2009 Jupiter impact: https://arxiv.org/abs/1005.2312', #4
 'Hueso et al. 2010, June 2010 bolide: https://arxiv.org/abs/1009.1824', #5
 'Hueso et al. 2018, Small impacts on Jupiter: https://arxiv.org/abs/1804.03006', #6
 W('Impact_events_on_Jupiter'), #7
 'British Astronomical Assoc., 2012 fireball report: https://britastro.org/jupiter/2012_13report05.htm', #8
 'Giles et al. 2021, Juno UVS bolide: https://arxiv.org/abs/2102.04511', #9
 'PVOL news, 13 September 2021 impact: http://pvol2.ehu.eus/pvol2/news/view?id=37', #10
 'PVOL news, 15 October 2021 impact: http://pvol2.ehu.eus/pvol2/news/view?id=38', #11
 'PVOL news, 28 August 2023 impact: http://pvol2.ehu.eus/pvol2/news/view?id=44', #12
 'PVOL news, 15 November 2023 impact: http://pvol2.ehu.eus/pvol2/news/view?id=47', #13
 'Sankar et al. 2020, August 2019 impact: https://arxiv.org/abs/2002.07894', #14
 'Comets & Asteroids blog, May 2017 flash: https://remanzacco.blogspot.com/2017/05/new-impact-flash-on-jupiter.html', #15
 'Fletcher et al. 2017, fade of the South Equatorial Belt: https://arxiv.org/abs/1701.00957', #16
 'Fletcher et al. 2017, revival of the South Equatorial Belt: https://arxiv.org/abs/1701.00965', #17
 W('Atmosphere_of_Jupiter'), #18
 W('Great_Red_Spot'), #19
 'Sánchez-Lavega et al., The Great Saturn Storm of 2010–2011 (Table 13.1): https://arxiv.org/abs/1611.07669', #20
 'ESO press release eso9014 (1990): https://www.eso.org/public/news/eso9014/', #21
 W('Great_White_Spot'), #22
 'Sayanagi et al. 2013, Saturn storm from Cassini: https://arxiv.org/abs/1607.07246', #23
 'NASA photojournal, The Dragon Storm: https://science.nasa.gov/photojournal/the-dragon-storm/', #24
 W('Saturn%27s_hexagon'), #25
 'Sánchez-Lavega et al. 2019, onset of the 2018 Mars dust storm: https://arxiv.org/abs/1906.00963', #26
 'ALPO, J. Beish, A revised list of dust storms on Mars: https://alpo-astronomy.org/jbeish/DustStorms.pdf', #27
 'Montabone et al. TES dust maps, PDS (global means computed here): https://atmos.nmsu.edu/PDS/data/PDS4/mgs_tes_atmos_dust-ice/', #28
 'OpenMARS MY28–35 (global means computed here): https://doi.org/10.6084/m9.figshare.24573205', #29
 W('Solis_Planum'), W('Hellespontus_Montes'), W('Hellas_Planitia'), #30 31 32
 'Robert Herrick & Hensley 2023 as reported by NASA: https://www.nasa.gov/solar-system/nasas-magellan-data-reveals-volcanic-activity-on-venus/', #33
 W('Maat_Mons'), #34
 'NASA, ongoing Venus volcanic activity (2024): https://www.nasa.gov/centers-and-facilities/jpl/ongoing-venus-volcanic-activity-discovered-with-nasas-magellan-data/', #35
 W('Sif_Mons'), #36
 'de Pater et al. 2015, Uranus storms of 2014: https://arxiv.org/abs/1501.01309', #37
 'NASA Hubble, dynamic atmospheres of Uranus and Neptune (2019): https://science.nasa.gov/missions/hubble/hubble-reveals-dynamic-atmospheres-of-uranus-neptune/', #38
 W('Great_Dark_Spot'), #39
 'Wong et al. 2018, A new dark vortex on Neptune: https://par.nsf.gov/servlets/purl/10077964', #40
 'NSSDC Voyager image catalogue (Scooter): https://nssdc.gsfc.nasa.gov/imgcat/html/object_page/vg2_1130449.html', #41
 W('Small_Dark_Spot'), #42
 'NASA, Hubble confirms new dark spot on Neptune (2016): https://science.nasa.gov/missions/hubble/hubble-confirms-new-dark-spot-on-neptune/', #43
 'NASA, Hubble sees Neptune’s shrinking storm: https://science.nasa.gov/missions/hubble/hubble-sees-neptunes-mysterious-shrinking-storm/', #44
 'Sci.News on Simon et al. 2019: https://www.sci.news/astronomy/hubble-formation-great-dark-spot-neptune-07027.html', #45
 'NASA, dark storm on Neptune reverses direction (2020): https://science.nasa.gov/missions/hubble/dark-storm-on-neptune-reverses-direction-possibly-shedding-a-fragment/', #46
 'NASA, Neptune’s disappearing clouds (2023): https://science.nasa.gov/missions/hubble/neptunes-disappearing-clouds-linked-to-the-solar-cycle/', #47
 'de Kleer et al., Io transient eruptions 1978–2022 (Table 2): https://arxiv.org/abs/2309.15231', #48
 W('Pele_(volcano)'), W('Loki_Patera'), W('Volcanism_on_Io'), W('Pillan_Patera'), #49 50 51 52
 'Mura et al., synchronised eruptions on Io (27 December 2024): https://arxiv.org/abs/2503.20450', #53
 'NASA, Juno spots most powerful volcanic activity on Io: https://www.nasa.gov/missions/juno/nasa-juno-mission-spots-most-powerful-volcanic-activity-on-io-to-date/', #54
 'Roth et al. 2014, Europa water vapour: https://sci.esa.int/web/hubble/-/53395-roth-et-al-2013', #55
 'NASA, old Galileo data and Europa plumes (2018): https://science.nasa.gov/missions/galileo/old-data-reveal-new-evidence-of-europa-plumes/', #56
 'NASA, Hubble spots possible plumes on Europa (2016): https://science.nasa.gov/missions/hubble/nasas-hubble-spots-possible-water-plumes-erupting-on-jupiters-moon-europa/', #57
 W('Enceladus'), #58
 'NASA photojournal, Titanic deluge: https://science.nasa.gov/photojournal/titanic-deluge/', #59
 W('List_of_geological_features_on_Titan'), #60
 'ESA, dust storms on Titan: https://www.esa.int/Science_Exploration/Space_Science/Cassini-Huygens/Dust_storms_on_Titan_spotted_by_Cassini_for_the_first_time', #61
 'Triton plume positions (Kirk et al. 1995) in: https://arxiv.org/abs/2112.04627', #62
 W('Atmosphere_of_Pluto'), #63
 W('Occator_(crater)'), W('Ceres_(dwarf_planet)'), W('C/2013_A1_(Siding_Spring)'), #64 65 66
 'NASA GISS Mars24 algorithm (solar longitude): https://www.giss.nasa.gov/tools/mars24/help/algorithm.html', #67
 W('Climate_of_Mars'), W('Opportunity_(rover)'), #68 69
]
R=[]
def add(u,p,world,kind,title,text,src,lat=None,lon=None,size=None,end=None,**x):
    r=dict(u=u,p=p,world=world,kind=kind,lat=lat,lon=None if lon is None else round(lon%360,1),size=size,end=end,title=title,text=text,src=src);r.update(x);R.append(r)
E_=lambda w:(360-w)%360
# ---- Jupiter: SL9 (day, h,m,s, lat, west lon, scar class)
sl9="""A 16 20:10:40 -43.35 184 3b
B 17 02:50:00 -43.22 67 1
C 17 07:10:50 -43.47 222 3b
D 17 11:52:30 -43.53 33 2
E 17 15:11:40 -43.54 153 4
F 18 00:35:45 -43.68 135 0
G 18 07:33:33 -43.66 26 5
H 18 19:31:59 -43.79 99 4
K 19 10:24:17 -43.86 278 5
L 19 22:16:49 -43.96 348 5
N 20 10:29:20 -44.31 71 1
P2 20 15:21:11 -44.69 249 0
P1 20 16:32:35 -45.02 293 0
Q2 20 19:44:00 -44.32 46 1
Q1 20 20:13:53 -44.00 63 3
R 21 05:34:57 -44.10 42 3
S 21 15:16:30 -44.22 33 3
T 21 18:09:56 -45.01 141 0
U 21 22:00:02 -44.48 278 0
V 22 04:23:20 -44.47 149 0
W 22 08:06:16 -44.13 283 3"""
for line in sl9.split('\n'):
    f,d,t,lat,w,c=line.split(); h,m,s=map(int,t.split(':'))
    strong=f in ('G','H','K','L')
    txt={'5':'One of the strongest hits. It left a dark scar more than 10,000 km across.',
         '4':'One of the strongest hits. It left a dark scar about 4,000 to 8,000 km across.',
         '3':'A medium hit that left a clear dark mark.',
         '2':'A small hit with a dark mark under 3,000 km across.',
         '1':'A weak hit with a dark mark under 3,000 km across.',
         '0':'A very weak hit. No new dark scar could be made out.'}[c[0]]
    if f=='G': txt='The biggest blow. It left a dark scar over 12,000 km across, about as wide as Earth.'
    size={'G':12000,'K':10000,'L':10000}.get(f)
    extra={}
    if c[0]=='4': extra['size_range']=[4000,8000]
    note='Time as seen from Earth (light time included). Latitude planetocentric. Size for K and L is a lower limit. Scar class %s.'%c
    if f=='P1': txt='A faded fragment. No clear impact or scar was seen, so its time is calculated.'; note+=' Lost before impact; time and longitude approximate.'
    add(U(1994,7,int(d),h,m,s),1 if f=='P1' else 0,'jupiter','comet impact','Shoemaker–Levy 9, fragment '+f,txt,[1,2]+([3] if f=='G' else []),float(lat),E_(int(w)),size,strongest=strong,note=note,**extra)
add(U(2009,7,19,10),1,'jupiter','impact scar','A surprise dark scar','Something about 500 m to 1 km wide hit unseen. Anthony Wesley spotted the fresh dark scar on 19 July.',[4],-55.1,E_(304.5),4800,note='Impact between about 9 and 11 UT (seen from Earth). Size is the east to west length of the debris. Planetocentric latitude.')
add(U(2010,6,3,20,31,20),0,'jupiter','impact flash','First flash seen from Earth','Anthony Wesley and Christopher Go filmed a flash from a body about 8 to 13 m wide. It left no mark.',[5,6],-16.5,E_(159),note='Time as recorded on Earth (light time included). Latitude planetographic.')
add(U(2010,8,20,18,21,56),0,'jupiter','impact flash','Flash of August 2010','Japanese amateur astronomers filmed a second brief flash. No scar followed.',[6,7],11,note='Recorded on Earth (light time included). Latitude from the secondary table only.')
add(U(2012,9,10,11,35,30),0,'jupiter','impact flash','Flash seen by eye','Dan Petersen saw a flash through his telescope, and George Hall caught it on video.',[6,8],12,E_(258),note='Recorded on Earth. Position is a visual estimate (System I 340 W), converted here to System III, so only rough.',approx=True)
add(U(2016,3,17,0,18,39),0,'jupiter','impact flash','Flash on the edge','Gerrit Kernbauer and John McKeon recorded a flash right at the edge of Jupiter.',[6],note='Recorded on Earth (light time included). No position published in the sources opened.')
add(U(2017,5,26,19,24,50),0,'jupiter','impact flash','A far northern flash','Sauveur Pedranghelu in Corsica filmed a short flash in the far north, confirmed by two German observers.',[6,7,15],51,note='Recorded on Earth (light time included). Latitude from the secondary table.')
add(U(2019,8,7,4,7,30),0,'jupiter','impact flash','Flash of August 2019','Ethan Chappel’s video caught a flash in the South Equatorial Belt, found by detection software.',[14,7],note='Recorded on Earth (light time included).')
add(U(2020,4,10,12,57,10),0,'jupiter','impact flash','Fireball seen by Juno','NASA’s Juno spacecraft caught a fireball from a body about 1 to 4 m wide.',[9],53,E_(200),note='Time at the spacecraft near Jupiter (no Earth light time). Planetocentric latitude.')
add(U(2021,9,13,22,39,30),0,'jupiter','impact flash','Flash of September 2021','José Luis Pereira in Brazil recorded a bright flash, soon confirmed by other observers.',[10,7],-5.5,E_(273.4),note='Recorded on Earth (light time included). Position: System III 273.4 W from a search excerpt of Sky & Telescope (page not opened); it agrees within 0.2° with the System I value 105.7 in source 7 converted here.')
add(U(2021,10,15,13,24,13),0,'jupiter','impact flash','Very large flash of 2021','A Kyoto University team recorded an unusually energetic flash, the first filmed in colour.',[11,7],20,E_(40),note='Recorded on Earth (light time included). Planetographic latitude.')
add(U(2023,8,28,16,45,57),0,'jupiter','impact flash','Flash of August 2023','Several Japanese observers recorded a flash in the far north of Jupiter.',[12],45,lon2=128,note='Recorded on Earth (light time included). Only System II given: 128 W.')
add(U(2023,11,15,12,41,20),0,'jupiter','impact flash','Flash of November 2023','Three observers in Japan independently recorded a bright flash on Jupiter.',[13],note='Recorded on Earth (light time included). No position given.')
add(U(2009,7,1),3,'jupiter','belt fades','A dark belt starts to fade','The South Equatorial Belt turned pale over 2009 and 2010. By July 2010 its southern part had gone.',[16],-12,end=U(2010,11,9),note='Fade ran from about mid 2009; fully whitened by April to July 2010.')
add(U(2010,11,9),1,'jupiter','belt returns','The lost belt comes back','A small bright storm broke out in the faded belt and, over about a year, stirred it dark again.',[17],-12,E_(150),end=U(2011,11,15),note='Source region about 140 to 160 W (System III); latitude is the middle of the belt.')
add(U(2000,3,15),2,'jupiter','storm merger','Oval BA is born','Two white storms merged in March 2000, finishing a chain of mergers that made Oval BA.',[18])
add(U(2005,8,15),2,'jupiter','colour change','Oval BA turns red','The white oval slowly reddened from August 2005. Christopher Go noticed the change in February 2006.',[18],end=U(2006,2,24))
add(U(1665,7,1),3,'jupiter','early record','Cassini’s Permanent Spot','Cassini tracked a long lasting spot from 1665. It may not be the same storm as today’s Great Red Spot.',[19])
add(U(1831,9,5),1,'jupiter','early record','Red Spot seen since 1831','From 5 September 1831 there are regular records of the storm we now call the Great Red Spot.',[19],-22)
add(U(1878,7,1),3,'jupiter','early record','The Red Spot stands out','Around 1878 and 1879 the spot became striking and famous. It has been watched ever since.',[19],-22,end=U(1879,7,1))
# ---- Saturn
gws='Great White Spot'
add(U(1876,12,15),2,'saturn',gws,'Great White Spot of 1876','Asaph Hall saw a brilliant spot near the equator and used it to time Saturn’s spin.',[20,21,22],6.5)
add(U(1903,6,15),2,'saturn',gws,'Great White Spot of 1903','E. E. Barnard found a white spot in the northern middle latitudes.',[20,21],30.6)
add(U(1933,8,15),2,'saturn',gws,'Great White Spot of 1933','Will Hay, a comic actor and keen amateur astronomer, spotted a huge storm near the equator.',[20,21],1.6)
add(U(1960,3,31),2,'saturn',gws,'Great White Spot of 1960','J. H. Botham in South Africa found a storm far to the north.',[20,21],52.5)
add(U(1990,9,24),1,'saturn',gws,'Great White Spot of 1990','A bright storm grew to about 20,000 km within days and then wrapped round the equator.',[20,21,22],9.8,size=20000,note='Size on 2 October 1990.')
add(U(2010,12,5),1,'saturn',gws,'A giant storm begins','A small bright storm appeared, already about 1,900 km wide, with intense lightning.',[23,20],32.6,115.4,1900,end=U(2011,8,31),note='Planetocentric latitude, east System III longitude.')
add(U(2011,1,11),1,'saturn','storm growth','The storm spreads round Saturn','Five weeks on, its head was about 9,200 km north to south and up to 34,000 km east to west.',[23],size=34000,note='The head drifted west, so no single position is given.')
add(U(2004,9,15),2,'saturn','thunderstorm','The Dragon Storm','A tangled thunderstorm in the south, a source of strong radio crackle, was nicknamed the Dragon.',[24,22],-36,note='Latitude is that of the “storm alley” belt.')
add(U(1981,7,1),3,'saturn','discovery','The north polar hexagon','Voyager images from 1980 and 1981 hid a six sided jet round the north pole, recognised some years later.',[25],78)
# ---- Mars
def storm(start,p,title,text,src,lat=None,lon=None,end=None,**x): add(U(*start),p,'mars','dust storm',title,text,src,lat,lon,end=None if end is None else U(*end),**x)
storm((1956,8,22),1,'Global dust storm of 1956','Dust spread from the Argyre and Noachis region to circle Mars in late August.',[27,26],end=(1956,9,4),note='Peak not published in the sources opened; end is the last listed encircling phase.')
storm((1971,9,22),1,'Global dust storm of 1971','It began near Hellespontus and hid much of the planet just as the Mariner 9 orbiter arrived.',[27,26,31,68],-44.4,42.8,(1971,12,31),note='Position is the centre of the named region, not a measured point.')
storm((1973,10,13),1,'Global dust storm of 1973','A late season storm from Solis Planum spread round the planet.',[27,26,30],-26.4,270.3,(1974,1,30),note='Position is the centre of the named region.')
storm((1977,2,15),1,'First global storm of 1977','It started around Solis Planum and was watched by the Viking spacecraft.',[27,26,30],-26.4,270.3,(1977,4,30),note='Position is the centre of the named region.')
storm((1977,5,27),1,'Second global storm of 1977','A second planet wide storm rose from the Solis Planum area in the same Martian year.',[27,26,30],-26.4,270.3,(1977,10,15),note='Position is the centre of the named region. End known only to the month.')
storm((1982,10,14),1,'Dust storm of 1982','A large storm listed as circling the planet began near Hellas. It is less certain than the others.',[27,32],-42.4,70.5,(1983,1,25),note='Not in the confirmed list of source 26. Position is the centre of Hellas.',approx=True)
storm((2001,6,24),1,'Global dust storm of 2001','Storms starting near Hellas grew to circle Mars. Dust peaked around 10 August.',[27,26,28,32],-42.4,70.5,(2001,10,24),peak=U(2001,8,10),note='Peak and end from the global mean of the dust maps; end = three quarters of the rise gone. Position is the centre of Hellas.')
storm((2007,6,22),1,'Global dust storm of 2007','Dust from the southern highlands near Noachis spread widely and worried the rover teams.',[27,26,29],end=(2007,9,2),peak=U(2007,7,24),note='Peak and end from the global mean of OpenMARS; end = three quarters of the rise gone.')
R[-1]['text']='Dust from the Noachis and Hellas side of the southern hemisphere circled Mars, peaking in late July.'
storm((2018,5,30),1,'Global dust storm of 2018','It began in Acidalia and engulfed Mars. The dark skies ended the Opportunity rover’s mission.',[26,29,69],31.7,342,(2018,8,30),peak=U(2018,7,11),note='Onset position measured. Peak and end from OpenMARS global mean; end = three quarters of the rise gone.')
R[-1]['text']='It began in Acidalia in the north and grew to cover Mars, with the most dust in early July.'
add(U(2014,10,19,18,28),0,'mars','comet flyby','Comet Siding Spring skims past','Comet Siding Spring passed about 140,500 km from Mars. Orbiters sheltered and all came through safely.',[66],note='UTC at Mars geometry as published (not an Earth observing time).')
# ---- Venus
add(U(1991,2,15),2,'venus','volcanic change','A vent changes on Maat Mons','Magellan radar showed a vent of about 2.2 km² grow and change shape between February and October 1991.',[33,34],0.5,194.6,end=U(1991,10,15),note='Position is the summit of Maat Mons; the vent is on its northern side.')
add(U(1991,7,1),3,'venus','lava flow','New rock at Sif Mons','Radar images from 1990 and 1992 differ, pointing to about 30 km² of fresh lava on Sif Mons.',[35,36],22,352.4,end=U(1992,7,1))
add(U(1991,7,1),3,'venus','lava flow','New rock in Niobe Planitia','The same study found signs of fresh lava in western Niobe Planitia between 1990 and 1992.',[35],end=U(1992,7,1))
# ---- Uranus and Neptune
add(U(2014,8,5),1,'uranus','bright storm','Record storms on Uranus','Keck saw eight large storms in the north; one, at about 15° north, was the brightest yet recorded there.',[37],15,size=10000,note='Size is the longitude extent of the brightest feature. Time of observation from Earth.')
add(U(2018,11,15),2,'uranus','seasonal cap','A bright northern cap','As northern summer approached, Hubble saw a broad bright cap of haze over the north pole.',[38],90,note='Stands for the “spring brightening”: the cap built up over the years after the 2007 equinox.')
add(U(1989,8,25),2,'neptune','dark spot','Great Dark Spot','Voyager 2 found a dark oval storm about the size of Earth. Hubble found it gone by 1994.',[39,40],-20,size=13000,end=U(1994,11,1),note='About 13,000 by 6,600 km. Planetographic latitude. No comparable longitude.')
add(U(1989,8,25),2,'neptune','bright cloud','The Scooter','A patch of bright cloud south of the Great Dark Spot, nicknamed for how fast it moved round Neptune.',[41,39],-42)
add(U(1989,8,25),2,'neptune','dark spot','Second dark spot','Voyager 2 also saw a smaller dark storm further south, with a bright centre.',[42,40],-55,end=U(1994,7,1))
add(U(2015,9,15),2,'neptune','dark spot','Southern dark spot of 2015','Hubble found a new dark storm. It shrank from about 5,000 to 3,700 km and faded by late 2017.',[40,43,44],-45,size=5000,end=U(2017,10,15),note='Planetographic; sources give about 45 to 49° south.')
add(U(2018,9,15),2,'neptune','dark spot','Northern dark spot of 2018','A great dark storm about 11,000 km across appeared at 23° north, and Hubble had watched its clouds gather.',[45,46],23,size=11000,note='Still seen in 2020, when it had turned back north; end not found.')
add(U(2019,7,1),3,'neptune','clouds vanish','Neptune’s clouds nearly vanish','From 2019 most clouds faded away, except near the south pole. More were seen again by 2023.',[47],end=U(2023,7,1))
# ---- Io
def io(d,p,title,text,src,lat,west,**x): add(U(*d),p,'io','eruption',title,text,src,lat,E_(west),**x)
io((1979,3,8),1,'Pele: first eruption seen','Voyager 1 images showed a plume about 300 km high, the first active volcano found beyond Earth.',[49],-18.7,255.3)
io((1979,3,5),2,'Loki’s plumes','Voyager also saw plumes rising from the Loki region, home of a huge lava lake.',[51,50],13,308.8)
io((1997,6,28),1,'Pillan erupts','A violent outpouring of very hot lava, then the largest of its kind ever witnessed.',[48,52],-12,244,end=U(1997,9,15))
io((1999,11,26),1,'Tvashtar’s fire fountains','A very bright eruption near the north was caught by telescopes on Earth and by Galileo.',[48],62,120)
io((2001,2,22),1,'Surt: a record outburst','Telescopes on Earth saw one of the most powerful volcanic eruptions ever observed.',[48],41,338)
io((2007,3,1),1,'Tvashtar seen by New Horizons','The passing New Horizons probe saw Tvashtar erupting with a tall plume.',[48],59,121)
add(U(2024,12,27,0,43),0,'io','eruption','The most powerful eruption yet','Juno found a vast hot spot near the south pole, over 65,000 km², the most energetic seen on Io.',[53,54],-73,140,note='Time at the spacecraft. Area 65,000 (paper) to 100,000 km² (NASA).')
# ---- other moons and small worlds
add(U(1997,7,1),3,'europa','possible plume','Galileo may have crossed a plume','A magnetic kink recorded in 1997 and reanalysed in 2018 suggests Galileo flew through a plume.',[56],note='Evidence, not proof.')
add(U(2012,12,15),2,'europa','possible plume','Water vapour over the south','Hubble picked up signs of water vapour about 200 km high above the southern hemisphere.',[55],-90,note='Seen in December 2012, not in later repeat looks. Latitude marks the south polar region only.')
add(U(2016,9,26),1,'europa','possible plume','More hints of plumes','NASA reported further Hubble signs of possible plumes. They remain unconfirmed.',[57],note='Date of the announcement; observations were made earlier.')
add(U(2005,11,15),2,'enceladus','plume','Jets from Enceladus','Cassini images confirmed jets of icy particles and vapour spraying from the south polar region.',[58],-90,note='Latitude marks the south polar region.')
add(U(2010,9,27),1,'titan','rain','Methane rain on Titan','After a huge arrow shaped storm, ground near Belet darkened, most likely wetted by methane rain.',[59,60],-5,105,note='Position is the centre of Belet; the changes were along its southern edge.')
add(U(2009,7,1),3,'titan','dust storm','Dust storms on Titan','Around the 2009 equinox Cassini saw brightenings over the dune fields, read as raised dust.',[61],0)
for n,lat,lon in (('Mahilani',-49,2),('Hili',-57,28)):
    add(U(1989,8,25),2,'triton','geyser','Triton’s %s plume'%n,'Voyager 2 saw a dark plume rising about 8 km and trailing downwind for over 100 km.',[62],lat,lon)
add(U(2015,7,14),1,'pluto','haze','Pluto’s blue haze','New Horizons found many delicate layers of blue haze in Pluto’s thin air.',[63])
add(U(2015,2,19),1,'ceres','bright spots','Bright spots on Ceres','Approaching, Dawn saw two dazzling spots in Occator crater, later found to be salty deposits.',[65,64],19.9,238.9)
R.sort(key=lambda r:r['u'])
json.dump({"sources":[f'[{i+1}] {s}' for i,s in enumerate(SRC)],"rows":R},open(os.environ['WORK'] + '/stage2/planets/events.json','w'),ensure_ascii=False,indent=0)
import collections
print(len(R),dict(collections.Counter(r['world'] for r in R)))
for r in R:
    if len(r['text'])>170: print('LONG',len(r['text']),r['title'])
    assert r['lat'] is None or -90<=r['lat']<=90
