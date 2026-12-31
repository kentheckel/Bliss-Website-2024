// Each rule selects one section or a family of related sections from the
// Wikipedians' Level 5 outline. First matching rule wins, once per article.
const volumes=[
  ['Animals','Wild Neighbors','Animals',[
    ['Fur and Feathers',/^Vertebrates \/ (Mammals|Birds)/],
    ['Cold Blooded',/^Vertebrates \/ (Amphibians|Fishes|Reptiles)/],
    ['Shell Collectors',/^Mollusks|^Cnidarians|^Echinoderms/],
    ['Jointed Legs',/^Arthropods/],
    ['Breeds and Hybrids',/^Animal breeds/]
  ]],
  ['Plants','The Herbarium','Plants, fungi, and other organisms',[
    ['In Bloom',/^Plants \/ Flowering/],['Beyond Flowers',/^Plants/],
    ['Fungi and Lichens',/^Fungi/],['Under the Microscope',/^Other eukaryotes|^Prokaryotes/]
  ]],
  ['Agriculture','Cultivation and Care','Technology',[
    ['Fields and Farms',/^Agriculture/],['Applied Biology',/^Biotechnology/],['Medical Instruments',/^Medical technology/]
  ]],
  ['Biology','Life Sciences','Biology, biochemistry, anatomy, and physiology',[
    ['Anatomy Lab',/^Anatomy/],['Inside a Cell',/^Cell biology|^Biochemistry/],
    ['The Inheritance File',/^Genetics|^Evolutionary/],['Life Processes',/^Biological processes|^Biology basics/],
    ['Webs of Life',/^Ecology|^Zoology/]
  ]],
  ['Astronomy','The Deep Sky','Astronomy',[
    ['Celestial Objects',/^Astronomical objects/],['Beyond the Milky Way',/^Galactic|^Physical cosmology/],
    ['Planetary Orbits',/^Celestial mechanics|^Planetary/],['The Observer’s Chart',/^Celestial sphere|^Observational/],
    ['Stellar Life',/^Stellar|^Astronomy basics/]
  ]],
  ['Basics and measurement','The Calibration Room','Basics and measurement',[
    ['Units and Scales',/^Measurement/],['Scientific Principles',/^Science basics/],['Research Methods',/^Research methods/]
  ]],
  ['Chemistry','The Reagent Shelf','Chemistry',[
    ['Carbon Compounds',/^Organic compounds/],['Salts and Ions',/^Salts/],['Chemical Principles',/^Theory|^Basics/],
    ['The Separation Lab',/^Separation|^Analysis|^Reactions/],['Elements and Molecules',/^Chemical elements|^Molecular/]
  ]],
  ['Earth science','Earth in Motion','Earth science',[
    ['Rock Record',/^Geology/],['Weather Station',/^Air/],['The Water Cycle',/^Water/],
    ['Shaping the Land',/^Geomorphology/],['Earth Systems',/^Earth science/]
  ]],
  ['Physics','The Physics Bench','Physics',[
    ['Mechanical Laws',/^Mechanics/],['Electric Fields',/^Electromagnetism/],['Subatomic World',/^Particle|^Nuclear/],
    ['Light and Waves',/^Color|^Waves|^Atomic/],['Matter and Energy',/^Condensed|^Physics basics/]
  ]],
  ['Cities','City Limits','Cities',[
    ['Cities of Asia',/^Asia/],['Cities of Africa',/^Africa/],['Europe and Russia',/^Europe/],
    ['Across the Americas',/^Americas/],['Pacific Cities',/^Oceania/],['Urban Planning',/^Urban/]
  ]],
  ['Physical','Land and Water','Physical geography',[
    ['Island Maps',/^Islands|^Peninsulas/],['World Waters',/^Bodies of water|^Other hydrological/],
    ['Peaks and Volcanoes',/^Mountain|^Land relief/],['Protected Landscapes',/^Parks|^Vegetation/]
  ]],
  ['Regions and countries','Borderlines','Countries and subdivisions',[
    ['Regions of Africa',/in Africa/],['Regions of Asia',/in Asia/],['European Regions',/in Europe/],
    ['North American Regions',/in North America/],['South American Regions',/in South America/],
    ['Oceania and Antarctica',/in Oceania|in Antarctica/]
  ]],
  ['Technology','Industrial Design','Technology',[
    ['Energy Supply',/^Energy/],['Factory Floor',/^Industry/],['The Tool Wall',/^Machinery/],['Public Works',/^Infrastructure/]
  ]],
  ['Transportation','In Transit','Technology',[
    ['Roads and Rails',/^Ground/],['Transit Networks',/^Specific/],['Flight Log',/^Aviation/],['Ships at Sea',/^Maritime/]
  ]],
  ['Computing and communication','Signals and Systems','Technology',[
    ['Electronics Lab',/^Electronics/],['Telecom and Print',/^Media/],
    ['The Software Library',/software|Software/],['Hardware and Memory',/hardware|architecture|Data storage/],
    ['Networks and Computing',/^Computing/]
  ]],
  ['Culture','Cultural Exchange','Culture',[
    ['Newsroom',/^Journalism/],['Language Families',/^Language/],['Cultural Traditions',/^Culture|^Ethnology/],
    ['How We Communicate',/^Communication/],['School Days',/^Education/]
  ]],
  ['Social studies','Human Behavior','Social studies',[
    ['Social Life',/^Society/],['Inside the Mind',/^Psychology/],['The Sociologist',/^Sociology|^Basics/]
  ]],
  ['Everyday life','Daily Rituals','Everyday life',[
    ['The Kitchen Table',/^Cooking/],['The Wardrobe',/^Clothing/],['Family Ties',/^Family|^Stages of life/],
    ['Around the House',/^Household|^Home living/]
  ]],
  ['Politics and economics','Public Affairs','Politics and economics',[
    ['Company Directory',/^Companies/],['Case Law',/^Law/],['In Government',/^Politics/],
    ['The Economy',/^Business/],['Organizations',/^Organizations/],['Military History',/^War and military/]
  ]],
  ['Philosophy and religion','Worldviews','Philosophy and religion',[
    ['Abrahamic Religions',/^Abrahamic/],['Eastern Religions',/^Eastern/],['Myths and Legends',/^Mythology/],
    ['The Philosophy Shelf',/^Philosophy/],['Spiritual Traditions',/^Religion|^Other religions/]
  ]],
  ['Audiovisual arts','The Arts District','Arts',[
    ['Listening Booth',/^Music/],['The Visual Arts',/^Visual/],['Built Forms',/^Architecture/],
    ['Cultural Landmarks',/^Cultural venues/],['On the Stage',/^Performing/]
  ]],
  ['Artists, musicians, and composers','Creative Lives','Artists, musicians, and composers',[
    ['Sculptors and Painters',/Sculptors|Painters|Non-Western art$/],
    ['Designers and Architects',/Designers|Architects/],['The Image Makers',/^Visual artists/],
    ['Concert Hall',/art music|Religious music|Musical theatre/],['Recording Artists',/^Musicians/]
  ]],
  ['Entertainers, directors, producers, and screenwriters','Curtain Call','Entertainers, directors, producers, and screenwriters',[
    ['Dancers and Actors',/Dancers|Stage actors|Film actors/],['On Television',/Television/],
    ['Comedy and Variety',/^Entertainers/],['The Director’s Chair',/directors \/ (Film directors|Theatre directors|Cinematographers|Animation)/],
    ['Production Credits',/^Filmmakers/]
  ]],
  ['Writers and journalists','Bylines','Writers and journalists',[
    ['Poets and Lyricists',/Poets|Librettists/],['Prose and Comics',/Prose|Comics/],['Playwrights',/Playwrights/],
    ['Broadcast and Sports',/Broadcast|Sports journalists/],['The Editorial Desk',/^Journalists/]
  ]],
  ['Politicians and leaders','Seats of Power','Politicians and leaders',[
    ['Ancient Leaders',/^Ancient/],['Postclassical Rulers',/^Post-classical/],['Early Modern Leaders',/^Early modern/],
    ['Modern Statespeople',/^Modern/],['Contemporary Leaders',/^Contemporary/]
  ]],
  ['Religious figures','Spiritual Lives','Religious figures',[
    ['Christian Lives',/Christianity/],['Figures in Islam',/Islam/],['Jewish Lives',/Judaism/],['Dharmic Teachers',/^Dharmic/]
  ]],
  ['Scientists, inventors, and mathematicians','The Discovery Makers','Scientists, inventors, and mathematicians',[
    ['Physicists and Chemists',/^Physics|^Chemistry/],['Biologists and Physicians',/^Biology|^Medicine/],
    ['Early Scientists',/^Pre-modern/],['Minds in Mathematics',/^Mathematicians|^Computer/],
    ['Engineers and Astronomers',/^Astronomy|^Inventors/]
  ]],
  ['Sports figures','Sporting Careers','Sports figures',[
    ['Teams and Leagues',/^Team sports/],['Behind the Sidelines',/^Sports business/],
    ['Skates, Clubs and Engines',/Figure skating|Golf|Motor racing|Outdoor sports/],['Individual Champions',/^Individual sports/]
  ]],
  ['Sports, games and recreation','Playbook','Sports, games and recreation',[
    ['On the Field',/^Sports \//],['Games People Play',/^Games/],['Clubs and Competitions',/^Sports organizations/],
    ['Leisure Time',/^Entertainment/]
  ]],
  ['History','Turning Points','History',[
    ['Antiquity and Prehistory',/^Prehistory|^Ancient/],['Medieval Worlds',/^Post-classical/],['Early Modern World',/^Early modern/],
    ['The Industrial Age',/^Modern/],['Since 1945',/^Contemporary/],['Historic Sites',/^Historical cities/]
  ]],
  ['Health','Public Health','Health, medicine, and disease',[
    ['Medical Practice',/^Medical procedures/],['Health and Fitness',/^Health and fitness/],
    ['Medical Reference',/^Medical basics/],['The Pharmacy',/^Drugs/]
  ]],
  ['Philosophers, historians, political and social scientists','A History of Ideas','Philosophers, historians, and social scientists',[
    ['Lives in Philosophy',/^Philosophers/],['Writing History',/^Historians/],['Mapping Humanity',/Anthropologists|Human geographers|Sociologists|Linguists/],
    ['Public Thinkers',/Economists|Political scientists|Jurists/],['Scholars and Critics',/^Social scientists/]
  ]],
  ['Mathematics','Mathematical Tools','Mathematics',[
    ['Lines and Shapes',/^Geometry/],['Numbers and Variables',/^Algebra|^Number theory/],
    ['Rates of Change',/^Calculus|^Functions/],['The Building Blocks',/^Foundations|^Basics/],
    ['Applied Problems',/^Applied|^Discrete/]
  ]]
];

export default volumes;
