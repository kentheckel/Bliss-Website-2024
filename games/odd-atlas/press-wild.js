// Nature plates are printed over the article image. Build the ornaments once, in
// 100-unit coordinates, without IDs that could collide on a crowded binder page.
window.WikiWildPrints = (() => {
  const repeat = (n, draw) => Array.from({length:n}, (_,i)=>draw(i)).join('');
  const path = (d,fill,stroke='none',width=.5) => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
  const line = (d,stroke,width) => path(d,'none',stroke,width);
  const dot = (x,y,r,fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
  const place = (x,y,angle,scale,art) => `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">${art}</g>`;
  const reflect = art => art + `<g transform="translate(100 0) scale(-1 1)">${art}</g>`;
  const opposite = art => art + place(100,100,180,1,art);
  const needles = line('M-2 6Q5 -4 27 -10','#efe2a8',.6) +
    repeat(10,i=>place(i*2.5,4-1.8*i+.05*i*i,-40+i*2,1,
      path('M0 0Q1 -6 8 -10Q6 -4 0 0M0 0Q4 3 12 2Q8 6 0 0',i%2?'#afd3a1':'#488a71'))) +
    [[4,-4],[10,-3],[6,1]].map(([x,y])=>dot(x,y,3.4,'#d0b174')+dot(x,y,3,'#323d61')+dot(x-1,y-1,.9,'#a3c2d2')).join('');
  // Keep each layer to one path even on the long garland.
  const petals = 'M-3 -7Q0 -13 3 -7Q9 -9 7 -3Q13 0 7 3Q9 9 3 7Q0 13 -3 7Q-9 9 -7 3Q-13 0 -7 -3Q-9 -9 -3 -7Z';
  const bloom = path(petals,'#cd4713','#ffe957') +
    place(0,0,22,.78,path(petals,'#ff8c16')) + place(0,0,0,.55,path(petals,'#ffcd33')) + dot(0,0,2,'#b73116');
  const frond = (hue,stem) => line('M0 6Q-4 -10 0 -24T1 -54',stem,1.1) +
    repeat(7,i=>place(i<3?-1:2,-7*i,i%2?25:-32,1-.05*i,
      path(i%2?'M0 0Q-8 -5 -7 -19C-7 -10 1 -13 0 0':'M0 0Q8 -5 7 -19C7 -10 -1 -13 0 0',hue,stem,.4)));
  const cell = ['#2174bf','#45d7c9','#ffdf50','#f37b25','#d03855'].map((c,i)=>place(1,2,i*4,1-.17*i,
    path('M-6 -8H36Q36 3 24 6Q11 6 12 18Q10 29 -8 27Z',c,'#11263d'))).join('');
  const wing = path('M0 -4Q-25 -19 -18 1Q-15 6 -11 4Q-16 9 -6 20Q-10 11 0 6Z','#b3deb8','#373537',1) +
    line('M0 1L-19 -4M0 1L-7 12M0 1L-11 4','#48736a')+
    dot(-12,-2,3,'#fee8b2')+dot(-12,-2,2,'#704343')+dot(-12,-2,1,'#21152d');
  const moth = place(20,86,-18,.92,wing+place(0,0,0,'-1 1',wing)+
    path('M0 -7Q4 1 0 11Q-4 1 0 -7','#ffefca')+line('M-5 -11L0 -6L5 -11','#feefba'));
  const ammonite = dot(0,0,12,'#c79a69')+repeat(27,i=>place(0,0,i*13.333,1,
    line('M0 -12Q3 -9 0 -5','#6f4631',1.1)))+path('M0 12A12 12 0 1 1 12 0A10 10 0 1 1 -8 0A7 7 0 1 1 6 0A5 5 0 1 1 -4 0A3 3 0 1 1 2 0A1 1 0 0 1 0 0','none','#533725',1.3);
  const fruit = dot(0,0,10,'#ffae29') + dot(.8,1,9,'#e35425') +
    path('M0 -8Q-11 -7 -11 -1Q-1 -1 0 -8M0 -8Q4 -15 13 -11Q10 -6 0 -8','#186447','#ffda81') +
    line('M-7 -2Q-7 -4 -4 -5','#ffe08d',2);
  const fan = 'M0 4Q-1 -8 -6 -15L-4 -24M-6 -15L-12 -20V-25M-4 -19L0 -23V-30M0 0L8 -11L7 -18L11 -24M8 -11L16 -14L18 -19M-2 -7L-11 -10L-15 -16';
  const coral = `<g stroke-linecap="round" stroke-linejoin="round">${line(fan,'#ffe8ab',3.6)}${line(fan,'#fe655e',2.6)}</g>`;
  const fir = path('M0 -22L-4 -12H-2L-6 -6H-4L-8 0H8L4 -6H6L2 -12H4Z','#102842');
  const plumage = path('M0 0C-32 -27 28 -39 0 0','#007f81','#add58a',.8)+
    path('M0 -4C-22 -26 21 -34 0 -4','#edb146')+dot(0,-16,5.7,'#38cef0')+
    dot(-1,-15,4,'#12265e')+line('M0 3V-8','#efe483');
  const drop = path('M0 -6Q-8 4 0 4Q8 4 0 -6','#26395e99','#b6edff',.45) +
    line('M-1 -1Q-3 1 -1 2','#efffff',1.2);
  const fish = path('M-10 -6L-5 -2Q3 -9 11 0Q5 8 -5 2L-10 6Z','#ffa01c','#feefbf',.8)+
    line('M-3 -3V3M4 -4Q2 0 4 4','#fff8cc',2)+dot(7,-1,.9,'#1b2130');
  const rose = repeat(5,i=>place(0,0,72*i,1,path('M0 0Q-11 -9 -3 -11Q5 -14 6 -4L0 0','#ad2544','#ffd5be',.65)))+
    path('M-6 -3C8 -15 11 10 -3 6Q-12 4 -4 -4Q4 -8 3 2Q-3 5 -3 0Q0 -3 0 1','#ec6e7c','#ffdfc3',1.2);
  const spray = path('M0 0Q-2 -17 19 -15Q14 1 0 0M0 0Q20 4 25 -8Q9 -10 0 0','#1a5a48','#94ad6f',.55)+
    line('M3 -2L16 -12M3 0L20 -6','#eff0cc')+rose;
  const glow = dot(0,0,5,'#d5ee3622')+dot(0,0,3,'#fff33844')+dot(0,0,1.4,'#fffd70')+dot(0,0,.65,'#ffffef');
  const grapes = path('M0 -9Q-9 -18 -15 -13L-12 -10L-17 -7L-11 -6L-12 0Q0 0 0 -9M0 -9Q8 -19 13 -11Q14 -6 10 -6Q7 -8 10 -9','#7a933a','#f9dc82',.9)+
    repeat(4,i=>repeat(4-i,j=>dot(-7.5+2.5*i+5*j,-6+i*4.3,2.9,'#f8cb82')+dot(-7.5+2.5*i+5*j,-6+i*4.3,2.35,'#661e4e')));
  const roots = path('M-3 2H28Q10 7 11 21T8 48Q6 56 14 67L21 72L25 105H23L18 74L9 69L11 100H8L5 75L0 91V110H-2Z','#182e32')+
    line('M3 46Q3 12 17 9M3 53Q-3 20 1 10M5 49Q2 72 16 82L18 105M7 63L34 76L38 105M9 56Q6 73 3 78L3 95','#182e32',1.6)+
    repeat(7,i=>dot(i*6,1,12-1.45*i,i%2?'#487844':'#264e3f'));

  return [
    ['juniper','Juniper Reserve','Blue berries and gilt needles curl around a forest-green distillery label.',
      ['Juniper berry','Juniper','Gin','Taiga','Spruce','Fir','Cedrus','Picea sitchensis','Longleaf pine','Gymnosperm','Podocarpus','Sciadopitys'],
      line('M3 50V20Q20 20 20 3H80Q80 20 97 20V80Q80 80 80 97H20Q20 80 3 80Z','#f7d892',.9) +
      opposite(place(8,12,8,1.45,needles))],
    ['glacier','Ice Core','Measured bands of blue glacial ice hold tiny pockets of air.',
      ['Aletsch Glacier','Greenland ice sheet','Glacial landform','Moraine','Ice age','Cryosphere','Ice shelf','Filchner–Ronne Ice Shelf','Iceberg','Lake Vostok','Antarctica','Permafrost','Greenland'],
      path('M0 0H100V9L72 14L54 9L46 14L31 6L0 22Z','#e7ffffbf')+
      line('M18 0L34 18L29 25L34 38M34 18L45 23M74 100L67 75L81 68L82 54','#edffff',.9)+
      path('M0 100V86L34 93L64 81L78 88L100 76V100Z','#0977a6aa')+
      reflect(repeat(25,i=>line('M0 '+(i*4)+'h'+(i%5?3:8),'#163f5b',.8)))+
      repeat(14,i=>dot(12+i*6,91+i%4,.6+i%3*.7,'#acf7ffbc'))],
    ['marigold','Sun Garland','Three layers of saffron petals hang from a festive garland.',
      ['Tagetes','Dahlia','Helianthus','Chrysanthemum','Asteraceae','Bellis perennis','Flower','Turmeric','Diwali','Saffron','Gardening','Honey bee'],
      line('M0 0Q50 25 100 0','#a52514',3)+
      repeat(11,i=>place(i*10,1+.42*i*(10-i),i*7,.84,bloom))+
      reflect(repeat(4,i=>place(0,17+10*i,0,.75-i*.1,bloom)))],
    ['tide','Tide Tables','Moon phases hang above the crests of a tidal prediction chart.',
      ['Tide','Sea level','Moon','Hydrography','Beach','Coast','Fjord','Harbor','Estuary','English Channel','Ocean current','Sea breeze','Sea'],
      path('M0 87Q12 72 25 87T50 87T75 87T100 87V100H0Z','#107685','#ffdb92',1)+
      line('M0 92Q12 77 25 92T50 92T75 92T100 92','#ebf3ce')+
      repeat(21,i=>line('M'+(i*5)+' 100v-'+(i%5?3:9),'#ffffff',.7))+
      repeat(7,i=>dot(17+i*11,7,3.8,'#122a40')+dot(17+i*11,7,3.3,'#fff3b9')+
        (i===3?'':dot(17+i*11+(i<3?1+2*i:2*i-13),7,3.2,'#122a40')))],
    ['kelp','Sea Canopy','Amber blades of giant kelp branch up toward the sunlight.',
      ['Kelp','Seaweed','Brown algae','Sea otter','Green algae','Algae','Chlorophyta','Golden algae','Sea','Pacific Ocean','Starfish','Seabird'],
      place(7,101,0,1.6,frond('#6d801f','#c5c147'))+place(12,104,19,.85,frond('#428a67','#b8d883'))+
      place(91,107,-7,1.18,frond('#86631e','#f3c44c'))+place(97,103,1,1.73,frond('#385342','#adcd75'))],
    ['thunder','Storm Warning','Doppler echoes curl around the edges of a weather radar map.',
      ['Thunderstorm','Cumulonimbus cloud','Weather forecasting','Storm','Weather front','Meteorology','Hail','Low-pressure area','Surface weather analysis','Tornado','Tropical cyclone','Radar'],
      opposite(cell)+repeat(3,i=>`<circle cx="50" cy="50" r="${19+i*15}" stroke="#e6fffb88" stroke-dasharray="2 2"/>`)+
      line('M50 0V12M50 88V100M0 50H12M88 50H100','#e7fcfc',1.2)],
    ['moth','Midnight Cabinet','A silk-green luna moth rests against a walnut specimen drawer.',
      ['Luna moth','Geometer moth','Moth','Butterfly','Swallowtail butterfly','Insect','Wing','Dragonfly','Damselfly','Beetle','Hercules beetle','Cricket (insect)'],
      opposite(path('M0 18V0H18Q16 16 0 18','#d19655','#fcd9a8')+dot(5,5,2.2,'#48221d')+line('M4 6L6 4','#fff1af'))+
      line('M3 3H97V97H3Z','#f7c884',.85)+moth],
    ['ember','Charred Edge','A glowing seam cuts through shattered scales of charcoal.',
      ['Combustion','Fireplace','Coal','Control of fire by early humans','Wildfire','Lava','Magma','Igneous rock','Firefighting','Firefighter','Stromboli','Mount Etna'],
      opposite(path('M0 0H100L72 5L54 2L38 12L27 5L14 10L6 30L12 43L4 51L8 68L0 95Z','#21181a','#ff862c',2)+
        line('M0 0L14 10L25 27L23 34M38 12L41 17L56 20M6 30L0 36M12 43L20 57L16 60L22 75','#ffc459',.9))],
    ['canyon','Painted Gorge','Terracotta cliffs fall away in layers to reveal a twisting blue river.',
      ['Grand Canyon','Canyon','Badlands National Park','Mesa','Valley','Cliff','Sandstone','Erosion','Meander','Sedimentary rock','Alluvial fan','Weathering'],
      path('M0 48L13 38L14 56L29 62L32 76L44 84H63L70 67L76 66L82 43L97 45L100 40V100H0Z','#dd8246')+
      path('M0 63L24 70L25 82L39 89H60L78 81L81 57H100V100H0Z','#aa4733')+
      path('M0 79L17 80L23 90L50 94L84 81L91 67L100 65V100H0Z','#632940')+
      path('M46 85Q70 85 46 91Q32 94 72 100H37Q27 95 43 90Q60 86 46 85','#8bdedc')+
      line('M0 55L14 49M0 74L25 79M81 60H100M83 48H99','#ffd196',1.4)],
    ['fossil','Quarry Proof','An ammonite spiral sits next to a black-and-ivory survey scale.',
      ['Ammonoidea','Fossil','Dinosaur','Triceratops','Tyrannosaurus','Deinonychus','Spinosaurus','Gallimimus','Brachiosaurus','Cretaceous','Jurassic','Mesozoic','Quarry'],
      place(14,85,12,1.18,ammonite)+repeat(10,i=>path('M'+(56+i*4)+' 91h4v5h-4Z',i%2?'#382421':'#fff9e7','#382421'))+
      reflect(line('M3 12V3H11M3 16V21','#f9e4bf',1.4))],
    ['orchard','Orchard Crate','A vintage fruit label with scalloped gold trim and fresh citrus.',
      ['Orange (fruit)','Cider apple','Apple','Pear','Plum','Peach','Cherry','Apricot','Mandarin orange','Mango','Grapefruit','Lemon','Pomegranate','Nutmeg'],
      reflect(repeat(11,i=>dot(0,i*10,4.6,'#ffd284')))+
      line('M4 3H96V97H4Z','#ffea8b',1.2)+
      reflect(place(12,88,-13,1.15,fruit)+place(28,95,38,.78,fruit))],
    ['coral','Reef Garden','Forks of vermilion fan coral grow from the corners of the reef.',
      ['Coral','Great Barrier Reef','Coral reef fish','Coral Sea','Atoll','Starfish','Sponge','Seahorse','Sea turtle','Caribbean Sea','Scuba diving','Oceania','David Attenborough'],
      place(8,100,13,1.4,coral)+place(26,105,21,.87,coral)+place(92,100,-15,1.75,coral)+place(84,103,-30,.85,coral)],
    ['avalanche','Ski Patrol','Bright hazard stripes run above a cascading bank of snow.',
      ['Avalanche','Alpine skiing','Slalom skiing','Snowboarding','Skiing','Cross-country skiing','Snow goggles','Ice climbing','Blizzard','Alps','International Ski and Snowboard Federation','Snow leopard'],
      path('M0 0H100V7H0Z','#e94b21')+repeat(10,i=>path('M'+i*10+' 0h5l-5 7h-5Z','#fff7ce'))+
      path('M0 46Q10 51 12 64Q24 60 30 73Q33 67 50 81L100 95V100H0Z','#b6e7f4')+
      path('M0 59Q11 64 13 78Q27 71 32 85Q45 81 74 100H0Z','#ffffff')+
      repeat(9,i=>dot(5+7*i,48+i*5-i%4*2,1+i%3,'#fff'))],
    ['aurora','Polar Silk','Pleated ribbons of jade and lilac light hang above a dark spruce forest.',
      ['Aurora','Solar wind','Arctic','Magnetic field','Iceland','Alaska','Norway','Finland','Sweden','Antarctic','Arctic Archipelago','Arctic Ocean'],
      repeat(6,i=>place(0,4*i,0,1,line('M0 2Q17 12 52 1T100 6',['#846aff','#9e71ec','#36cdeb','#37ebbf','#9efaaf','#70efaa'][i],3.6-0.54*i)))+
      repeat(21,i=>place(i*5,104,0,.5+(i*7%13)/22,fir))],
    ['lightning','Arc Flash','A lemon-yellow bolt splits a violet halftone field in two.',
      ['Lightning','Electric arc','Electricity','Electric field','Electric charge','Electric current','Electric power transmission','Nikola Tesla','Electric eel','Electrical grid','Electric potential','Electrical engineering'],
      opposite(path('M-4 -3H29L10 26L23 21L3 59L8 32L-3 37Z','#ffee3a','#211035',1.7)+
        line('M9 3L0 19M15 5L5 21','#fffce9',1.5))],
    ['sandstorm','Sirocco','Gold wind lines skim a procession of ochre dunes.',
      ['Sahara','Dust storm','Kalahari Desert','Gobi Desert','Taklamakan Desert','Syrian Desert','Arabian Desert','Atacama Desert','Great Victoria Desert','Chihuahuan Desert','Sand','Aeolian processes','Dune','Mirage'],
      repeat(4,i=>place(0,7*i,0,1,path(i%2?'M0 77Q36 91 71 69Q90 60 100 68V100H0Z':'M0 73Q19 59 43 76T100 81V100H0Z',['#ffd184','#e68a4c','#b25629','#71312a'][i],'#ffd797')))+
      repeat(4,i=>place(-i*3,i*3,0,1,line('M0 4Q14 3 25 7T55 6T95 5','#ffe9a9',.9)))],
    ['feather','Peacock Plumes','Teal and indigo eyespots flare at the tips of a gilt feather fan.',
      ['Feather','Bird-of-paradise','Lyrebird','Mandarin duck','Wood duck','Sunbird','River kingfisher','Great crested grebe','Bird','Songbird','Roseate spoonbill','American flamingo','Atlantic puffin','King eider'],
      reflect(repeat(4,i=>place(0,99+i*3,10+i*16,1-.08*i,plumage)))],
    ['rain','Monsoon Glass','Bright raindrops gather on a pane of blue streaked glass.',
      ['Rain','Monsoon','Water cycle','Drizzle','Precipitation','Freezing rain','Humidity','Weather forecasting','Acid rain','Rainbow','Flash flood','Tropical climate','Flood'],
      opposite(repeat(10,i=>place(i*10+5,4+i*7%15,12,.48+i%4*.23,drop))+
        repeat(5,i=>place(3+i%3*4,24+i*14,10,1-i*.1,drop)))],
    ['aquarium','Tropical Tank','Schools of striped fish wind through long columns of silver bubbles.',
      ['Seahorse','Fish','Coral reef fish','Jellyfish','Ocean sunfish','Aquarium','Oarfish','Anglerfish','Sawfish','Electric eel','Banded knifefish','Giant isopod','Paddlefish','Plaice'],
      reflect(repeat(9,i=>`<circle cx="${3+i*7%10}" cy="${7+i*11}" r="${1+i%4*.56}" stroke="#cdfbff" stroke-width=".7"/>`))+
      place(24,86,-8,1.2,fish)+place(44,91,-2,.65,fish)+place(82,14,5,'-1 1',fish)],
    ['rose','Rose Chintz','Hand-painted crimson roses climb the corners of a floral cotton print.',
      ['Rose','Rosaceae','Tulip','Camellia','Gardenia','Garden','Chrysanthemum','Rhododendron','Flower','Dahlia','Gardening','Iris (plant)','Lilium','Lavandula'],
      opposite(place(8,9,32,.89,spray)+place(5,30,100,.52,spray)+place(29,3,30,.49,rose))],
    ['firefly','Glow Meadow','Tiny points of lemon light flicker above a silhouette of meadow grass.',
      ['Firefly','Bioluminescence','Meadow','Night','Summer','Beetle','Lanternfish','Aequorea victoria','Anomalopidae','Light pollution','Euprymna scolopes','Atolla jellyfish'],
      repeat(41,i=>place(i*2.5,102,i*17%40-21,.4+i*7%17/20,path('M-1 0Q-4 -13 -10 -22Q-2 -18 2 0','#072523')))+
      `<g class="wp-glimmers">${repeat(22,i=>place(i*37%100,i%3?70+i*19%29:i*13%23,0,.48+i%5*.17,glow))}</g>`],
    ['salt','Salt Flats','White salt polygons fan out across an expanse of pale turquoise brine.',
      ['Salt','Salt (chemistry)','Sodium chloride','Desalination','Cellini Salt Cellar','Food preservation','Lake Van','Lake Urmia','Lake Eyre','Qinghai Lake','Atacama Desert','Magnesium sulfate','Chloride'],
      path('M0 79H100V100H0Z','#76d7d4')+line('M0 79H100M0 82H100M0 89Q18 84 24 87L33 91L56 86L71 89L91 86L100 89M0 100L12 87L17 82M33 91L30 101M56 86L53 82M71 89L66 100M92 86L97 99M36 82L32 79M76 82L70 79','#fffef4',1.6)],
    ['vine','Vineyard Gold','Clusters of garnet grapes hang from curling gold tendrils.',
      ['Wine','Hedera','Passiflora edulis','Vanilla','Cucumber','Watermelon','Pea','Pumpkin','Cucurbita','Cucurbitaceae','Calabash','Honeydew (melon)','Black pepper','Bean'],
      reflect(line('M5 96Q-2 77 6 55T5 14Q19 -3 50 5M5 60Q17 46 11 43Q6 40 9 48','#ebbd6f',1.1)+place(12,14,-12,.9,grapes))],
    ['alpine','Summit Badge','A row of snowcaps rises from the stitched hem of a climbing badge.',
      ['Mount Everest','Himalayas','Alps','Aoraki / Mount Cook','Mount Elbrus','Mount Kailash','Gannett Peak','Alpine tundra','Pikes Peak','Rocky Mountains','Mount Kilimanjaro','Mount Fuji','Mount Rainier','Mount Kenya'],
      path('M0 92L22 64L35 78L47 73L57 83L73 52L100 90V100H0Z','#1a4a68','#f3f1c8',1.3)+
      path('M10 80L22 64L35 78L24 75L22 82L18 73ZM63 72L73 52L90 76L76 68L73 80L70 65Z','#ffffe8')+
      `<path d="M3 3H97V97H3Z" stroke="#ffffd7" stroke-width=".9" stroke-dasharray="2 1"/>`],
    ['mangrove','Tidal Roots','Stilt roots and their reflections frame a quiet channel through the trees.',
      ['Mangrove','Swamp','Marsh','Estuary','Saltwater crocodile','Amazon River','Rio Negro (Amazon)','Spanish moss','Great blue heron','Tropical climate','Bay of Bengal','Jungle'],
      path('M0 70H100V100H0Z','#28a29666')+
      repeat(10,i=>line('M'+(i*43%77)+' '+(72+i*2.8)+'h'+(i%3*6+7),'#f0f6bf',.6))+
      reflect(roots)]
  ];
})();
