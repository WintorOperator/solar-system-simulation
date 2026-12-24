"""Famous sights and great rivers of Earth, written by hand for names.py.

SIGHTS: name, latitude, east longitude, size in km (how much room the name may take), kind, story, how close you must be
(2 = middle distance, 3 = near, 4 = low orbit). RIVERS: name shown, name in Natural Earth, how close, story, and where to
look when several rivers share the name.
"""

SIGHTS = [
    # land shaped by water, ice and wind
    ("Great Barrier Reef", -18.3, 147.5, 1100, "reef", "The largest living structure on Earth: about 3,000 coral reefs along 2,300 km of coast.", 2),
    ("Sahara", 23.5, 9, 2600, "desert", "The largest hot desert on Earth: about 9 million square km, almost the size of the United States.", 2),
    ("Lake Baikal", 53.6, 108.1, 560, "lake", "The deepest lake on Earth, 1,642 m, and the oldest, at about 25 million years. It holds about a fifth of the world’s unfrozen fresh water.", 2),
    ("Grand Canyon", 36.2, -112.3, 330, "canyon", "Cut by the Colorado River: 446 km long and up to about 1.8 km deep.", 2),
    ("Amazon rainforest", -5.5, -63, 1900, "rainforest", "The largest rainforest on Earth: more than 5 million square km.", 2),
    ("Rub’ al Khali", 20, 50.5, 950, "desert", "The Empty Quarter of Arabia: the largest unbroken stretch of sand on Earth.", 2),
    ("Taklamakan Desert", 38.9, 82.5, 700, "desert", "A sea of sand ringed by high mountains, in the far west of China.", 2),
    ("Atacama Desert", -24, -69.3, 600, "desert", "The driest desert outside the polar regions.", 2),
    ("Namib Desert", -23.6, 15, 600, "desert", "Often called the oldest desert on Earth. Some of its dunes stand over 300 m high beside the Atlantic.", 2),
    ("Bodélé Depression", 16.8, 17.8, 260, "depression", "The dustiest place on Earth. Some of its dust crosses the Atlantic and feeds the Amazon rainforest.", 3),
    ("Eye of the Sahara", 21.12, -11.4, 60, "rock dome", "Also called the Richat Structure: a dome of rock worn into rings about 40 km across. Astronauts use it as a landmark.", 3),
    ("Salar de Uyuni", -20.13, -67.49, 150, "salt flat", "The largest salt flat on Earth: more than 10,000 square km, and almost perfectly level.", 3),
    ("Okavango Delta", -19.4, 22.9, 190, "delta", "A river that never reaches the sea: it spreads out and dries up in the Kalahari Desert.", 3),
    ("Nile Delta", 30.9, 31.1, 240, "delta", "Where the Nile meets the Mediterranean. Its green fields stand out against the desert.", 3),
    ("Ganges Delta", 22.8, 89.8, 350, "delta", "The largest river delta on Earth, shared by Bangladesh and India.", 3),
    ("Lena Delta", 72.9, 126.5, 300, "delta", "The largest delta in the Arctic. It is frozen for more than half the year.", 3),
    ("Bahama Banks", 24.2, -77.5, 420, "shallows", "Bright turquoise, because sunlight reaches white sand under only a few metres of water.", 3),
    ("Great Lakes", 44.6, -84.6, 900, "lakes", "Together they hold about a fifth of the fresh water on the surface of the Earth.", 2),
    ("Caspian Sea", 41.8, 50.7, 800, "salt lake", "The largest lake on Earth, about as big as Japan.", 2),
    ("Aral Sea", 45, 59.8, 300, "salt lake", "Once the fourth-largest lake on Earth. It has mostly dried up since the 1960s, after its rivers were diverted to water crops.", 2),
    ("Lake Chad", 13.1, 14.1, 150, "lake", "It shrank by about nine tenths between the 1960s and the 1980s.", 3),
    ("Dead Sea", 31.5, 35.5, 70, "salt lake", "Its shore is the lowest land on Earth, more than 430 m below sea level.", 3),
    ("Great Salt Lake", 41.1, -112.6, 120, "salt lake", "Several times saltier than the sea. A railway bank splits it into two colours.", 3),
    ("Kati Thanda–Lake Eyre", -28.5, 137.3, 150, "salt lake", "Australia’s largest lake, on the rare occasions it fills. Most years it is a crust of salt.", 3),
    ("Lake Titicaca", -15.8, -69.4, 190, "lake", "The largest freshwater lake in South America, about 3,800 m above the sea.", 3),
    ("Lake Vostok", -77.4, 105.5, 260, "buried lake", "A lake hidden under almost 4 km of ice. The coldest air ever measured at a weather station was here too: −89.2 °C, in 1983.", 3),
    ("Ross Ice Shelf", -81.3, -175, 900, "ice shelf", "The largest piece of floating ice on Earth, almost the size of Spain and several hundred metres thick.", 2),
    ("Greenland ice sheet", 74.5, -39.5, 1300, "ice sheet", "Ice more than 3 km thick in the middle covers about four fifths of Greenland.", 2),
    ("Bay of Fundy", 45, -65.8, 230, "bay", "The highest tides on Earth: up to about 16 m between low and high water.", 3),
    ("Sargasso Sea", 28, -60, 1300, "sea", "The only sea without a coast. Ocean currents mark its edges.", 2),
    ("Mariana Trench", 11.35, 142.2, 900, "ocean trench", "The deepest place in the ocean, almost 11 km down.", 2),
    ("Point Nemo", -48.88, -123.39, 400, "loneliest place", "The spot in the ocean farthest from any land, about 2,700 km. Old spacecraft are steered to fall near here.", 3),
    ("Death Valley", 36.4, -116.9, 200, "valley", "Holds the record for the hottest air ever measured: 56.7 °C, on 10 July 1913.", 3),
    ("Danakil Depression", 14.2, 40.4, 160, "low land", "One of the hottest and lowest places on Earth, more than 100 m below sea level.", 3),
    ("Mawsynram", 25.3, 91.58, 60, "wettest place", "Almost 12 m of rain falls here in an average year.", 4),
    ("Victoria Falls", -17.92, 25.86, 60, "waterfall", "The largest single sheet of falling water: about 1.7 km wide and 108 m high.", 4),
    ("Angel Falls", 5.97, -62.54, 60, "waterfall", "The highest waterfall on Earth, 979 m.", 4),
    ("Iguazú Falls", -25.69, -54.44, 60, "waterfall", "About 275 separate falls, on the border of Argentina and Brazil.", 4),
    ("Niagara Falls", 43.08, -79.07, 60, "waterfall", "On the border of Canada and the United States, about 50 m high.", 4),
    ("Uluru", -25.345, 131.036, 60, "rock", "A sandstone rock 348 m high, sacred to the Anangu people.", 4),
    ("North Pole", 90, 0, 500, "pole", "In the middle of the Arctic Ocean, on drifting sea ice about 4 km above the sea floor.", 2),
    ("South Pole", -90, 0, 500, "pole", "Roald Amundsen’s team was the first to arrive, on 14 December 1911.", 2),

    # mountains and volcanoes
    ("Himalayas", 28.7, 84, 1700, "mountain range", "The highest mountains on Earth, still being pushed up as India drives into Asia.", 2),
    ("Andes", -19.5, -67.5, 2200, "mountain range", "The longest mountain range on land, about 7,000 km.", 2),
    ("Mount Everest", 27.99, 86.93, 170, "mountain", "The highest mountain above sea level, 8,849 m.", 3),
    ("Aconcagua", -32.65, -70.01, 140, "mountain", "The highest mountain outside Asia, 6,961 m.", 3),
    ("Denali", 63.07, -151.01, 140, "mountain", "The highest mountain in North America, 6,190 m.", 3),
    ("Mount Kilimanjaro", -3.07, 37.35, 140, "mountain", "The highest mountain in Africa, 5,895 m. It is a volcano.", 3),
    ("Mount Elbrus", 43.35, 42.44, 130, "mountain", "The highest mountain in Europe, 5,642 m.", 3),
    ("Vinson Massif", -78.53, -85.62, 130, "mountain", "The highest mountain in Antarctica, 4,892 m.", 3),
    ("Mount Kosciuszko", -36.46, 148.26, 90, "mountain", "The highest mountain on the Australian mainland, 2,228 m.", 3),
    ("Great Rift Valley", -1, 36.3, 900, "valley", "Africa is slowly splitting apart along this valley.", 2),
    ("Hawaiian Islands", 20.7, -157.3, 600, "islands", "A chain of volcanoes, built one after another as the sea floor slid over a hot spot.", 2),
    ("Mauna Loa", 19.475, -155.605, 110, "volcano", "The largest active volcano on Earth.", 3),
    ("Yellowstone", 44.5, -110.6, 120, "national park", "The world’s first national park, from 1872. It sits on top of a giant volcano.", 3),
    ("Lake Toba", 2.6, 98.8, 100, "volcano", "The scar of a giant eruption about 74,000 years ago, now filled by a lake.", 3),
    ("Matterhorn", 45.976, 7.658, 45, "mountain", "Its steep pyramid on the border of Switzerland and Italy is 4,478 m high.", 4),
    ("Pyramids of Giza", 29.977, 31.133, 40, "pyramids", "Built about 4,500 years ago. The Great Pyramid was the tallest building on Earth for some 3,800 years.", 4),
    ("Mount Fuji", 35.361, 138.727, 80, "volcano", "The highest mountain in Japan, 3,776 m.", 3),
    ("Mount Etna", 37.75, 14.99, 80, "volcano", "The most active volcano in Europe.", 3),
    ("Vesuvius", 40.82, 14.43, 60, "volcano", "It buried the Roman towns of Pompeii and Herculaneum in AD 79.", 4),
    ("Krakatoa", -6.1, 105.42, 70, "volcano", "Its explosion in 1883 was heard about 4,800 km away.", 3),
    ("Tambora", -8.25, 118, 80, "volcano", "The largest eruption in recorded history, in 1815. The next year was called the year without a summer.", 3),
    ("Pinatubo", 15.14, 120.35, 60, "volcano", "Its eruption in 1991 cooled the whole planet by about half a degree for a year or two.", 4),
    ("Mount St. Helens", 46.2, -122.19, 60, "volcano", "It blew off its top 400 m in 1980.", 4),
    ("Ngorongoro Crater", -3.17, 35.58, 60, "volcano", "A collapsed volcano, now a natural bowl about 20 km across and full of wildlife.", 4),

    # struck from space
    ("Chicxulub crater", 21.3, -89.5, 260, "crater", "The asteroid that struck here 66 million years ago ended the age of the great dinosaurs. The crater is buried, so nothing shows.", 3),
    ("Manicouagan crater", 51.39, -68.7, 130, "crater", "A ring-shaped lake fills this crater, made by an asteroid about 214 million years ago.", 3),
    ("Vredefort crater", -27, 27.5, 200, "crater", "The largest impact crater known on Earth, about 2 billion years old. Only its worn-down middle is left.", 3),
    ("Popigai crater", 71.65, 111.18, 130, "crater", "An asteroid made this crater, about 100 km wide, some 35 million years ago.", 3),
    ("Tunguska", 60.9, 101.9, 120, "blast site", "In 1908 a small asteroid or comet exploded in the air here and flattened about 2,000 square km of forest.", 3),

    # people
    ("Suez Canal", 30.4, 32.35, 190, "canal", "193 km long. It has joined the Mediterranean and the Red Sea since 1869.", 3),
    ("Panama Canal", 9.1, -79.7, 100, "canal", "It has joined the Atlantic and the Pacific since 1914.", 3),
    ("Strait of Gibraltar", 35.95, -5.6, 90, "strait", "Only about 14 km wide where Europe and Africa come closest.", 3),
    ("Bering Strait", 65.9, -169, 190, "strait", "About 85 km of sea between Asia and North America.", 3),
    ("Great Wall of China", 40.43, 116.57, 90, "wall", "Despite the story, it is very hard to see from orbit with the naked eye: it is long, but only a few metres wide.", 4),
    ("Galápagos Islands", -0.6, -90.6, 260, "islands", "Charles Darwin called here in 1835. The animals helped him work out how species change.", 3),
]

RIVERS = [
    ("Amazon", "Amazonas", 2, "It carries more water than any other river: about a fifth of all the river water that reaches the sea."),
    ("Nile", "Nile", 2, "About 6,650 km long, and often called the longest river on Earth."),
    ("Yangtze", "Yangtze", 2, "The longest river in Asia, about 6,300 km."),
    ("Mississippi", "Mississippi", 2, "Together with the Missouri it makes the longest river system in North America."),
    ("Yellow River", "Huang", 2, "Named after the yellow silt it carries."),
    ("Congo River", "Congo", 2, "The deepest river known, more than 220 m in places."),
    ("Mekong", "Mekong", 2, "It runs through six countries, from the Tibetan Plateau to Vietnam."),
    ("Ganges", "Ganges", 2, "Hundreds of millions of people depend on its water."),
    ("Volga", "Volga", 2, "The longest river in Europe, about 3,500 km."),
    ("Murray", "Murray", 2, "The longest river in Australia, about 2,500 km."),
    ("Zambezi", "Zambezi", 2, "Victoria Falls is on this river."),
    ("Colorado", "Colorado", 3, "It cut the Grand Canyon. So much of its water is used that it rarely reaches the sea.", (-112, 36.5)),
    ("Danube", "Danube", 3, "It touches ten countries, more than any other river."),
    ("Lena", "Lena", 2, "It freezes over every winter."), ("Yenisei", "Yenisey", 2, "It freezes over every winter."), ("Ob", "Ob", 2, "It freezes over every winter."),
    ("Paraná", "Paraná", 2, "", (-59.6, -29.5)), ("Niger River", "Niger", 2, "", (2.2, 13.8)), ("Amur", "Amur", 2, ""), ("Mackenzie", "Mackenzie", 2, ""), ("Indus", "Indus", 2, ""), ("Brahmaputra", "Brahmaputra", 3, ""),
    ("Yukon", "Yukon", 3, ""), ("Orinoco", "Orinoco", 3, ""), ("Missouri", "Missouri", 3, ""), ("Rio Grande", "Rio Grande", 3, "", (-103, 31)), ("Columbia River", "Columbia", 3, ""), ("Ohio", "Ohio", 3, ""),
    ("Rhine", "Rhine", 3, ""), ("Dnieper", "Dnieper", 3, ""), ("Ural", "Ural", 3, ""), ("Don", "Don", 4, "", (42, 50)), ("Loire", "Loire", 4, ""), ("Seine", "Seine", 4, ""), ("Elbe", "Elbe", 4, ""), ("Vistula", "Vistula", 4, ""),
    ("Euphrates", "Euphrates", 3, ""), ("Tigris", "Tigris", 3, ""), ("Amu Darya", "Amu Darya", 3, ""), ("Syr Darya", "Syr Darya", 3, ""), ("Irtysh", "Irtysh", 3, ""), ("Angara", "Angara", 3, ""), ("Kolyma", "Kolyma", 3, ""), ("Irrawaddy", "Ayeyarwady", 3, ""), ("Salween", "Salween", 3, "", (97.8, 20.5)), ("Godavari", "Godävari", 4, ""), ("Krishna", "Krishna", 4, ""),
    ("Blue Nile", "Blue Nile", 3, ""), ("White Nile", "White Nile", 3, ""), ("Orange River", "Orange", 3, ""), ("Limpopo", "Limpopo", 4, ""), ("Senegal River", "Sénégal", 3, ""), ("Okavango", "Okavango", 4, "", (20.5, -17.9)),
    ("Madeira River", "Madeira", 3, ""), ("Rio Negro", "Negro", 3, "", (-64, 0)), ("Tocantins", "Tocantins", 3, ""), ("São Francisco", "São Francisco", 3, ""), ("Uruguay River", "Uruguay", 4, ""), ("Magdalena", "Magdalena", 4, ""),
    ("Darling", "Darling", 3, ""), ("Arkansas", "Arkansas", 4, ""), ("Fraser", "Fraser", 4, ""), ("Peace", "Peace", 4, "", (-116, 57)),
]

# Natural Earth's list of capitals, brought up to date
NOT_CAPITALS = {"Johannesburg": "South Africa", "Dar es Salaam": "Tanzania", "Yangon": "Myanmar", "Abidjan": "Côte d’Ivoire", "Bujumbura": "Burundi", "Malabo": "Capital of Equatorial Guinea until January 2026", "Hargeisa": "Somaliland", "Jerusalem": "Claimed as their capital by both Israel and the Palestinians"}
CAPITAL_NOTES = {"Pretoria": "Seat of government of South Africa", "Cape Town": "Home of South Africa’s parliament", "Bloemfontein": "Home of South Africa’s highest court of appeal", "La Paz": "Seat of government of Bolivia", "Cotonou": "Seat of government of Benin", "Colombo": "Capital of Sri Lanka, together with nearby Sri Jayawardenepura Kotte",
                 "Vatican City": "The smallest country on Earth, inside the city of Rome", "Singapore": "A city that is also a country", "Monaco": "A city that is also a country"}
NEW_CAPITALS = [("Dodoma", -6.17, 35.74, "Capital of Tanzania"), ("Gitega", -3.43, 29.93, "Capital of Burundi"), ("Porto-Novo", 6.5, 2.6, "Capital of Benin"), ("Ciudad de la Paz", 1.59, 10.82, "Capital of Equatorial Guinea since January 2026")]

# The twelve busiest nests of deep moonquakes (Nakamura 2005): name, latitude, longitude, depth in km, quakes recorded
_NESTS = [("A1", -15.7, -36.6, 870, 443), ("A8", -23.7, -35.5, 1090, 327), ("A10", -35.7, -40.3, 990, 230), ("A18", 23.3, 32.7, 920, 214), ("A6", 43.5, 55.5, 840, 178), ("A14", -29.6, -44.4, 930, 166),
          ("A20", 23.7, -31.4, 940, 153), ("A9", -6.0, -19.7, 1040, 148), ("A7", 25.0, 53.2, 890, 86), ("A44", 50.2, 60.2, 910, 86), ("A204", -28.4, -66.6, 930, 85), ("A25", 35.1, 59.8, 920, 72)]
NESTS = [[f"Moonquake nest {n}", la, lo, 150, "moonquake nest", f"{'The busiest nest' if n == 'A1' else 'A nest'} of deep moonquakes. {c} were recorded from here in the Apollo years, about {d} km down, roughly halfway to the Moon’s centre. Earth’s pull sets them off about once a month."] for n, la, lo, d, c in _NESTS]
