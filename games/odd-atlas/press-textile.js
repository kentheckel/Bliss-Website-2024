// Materials bench. Each plate is a static overlay in a 100 × 100 art window.
// Build repeated details once per edition, independent of the copy or subject.
window.WikiTextilePrints = (() => {
  const repeat = (n, draw) => Array.from({length:n}, (_, i) => draw(i)).join('');
  const rotate = (degrees, art) => '<g transform="rotate('+degrees+' 50 50)">'+art+'</g>';
  const corners = art => repeat(4, i => rotate(i*90, art));
  const opposite = art => art+rotate(180,art);
  const sides = art => art+'<g transform="translate(100 0) scale(-1 1)">'+art+'</g>';
  const path = (d, fill, stroke='none', width=.5) =>
    '<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'"/>';
  const line = (d, stroke, width=.5) => path(d,'none',stroke,width);
  const dot = (x,y,r,fill) => '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'"/>';
  const at = (x,y,art) => '<g transform="translate('+x+' '+y+')">'+art+'</g>';

  const button = (x,y,colour) => at(x,y,dot(.5,1,5,'#443430')+dot(0,0,5,colour)+dot(0,0,3.8,'#fff4d8')+
    dot(-1,0,.7,'#393333')+dot(1,0,.7,'#393333')+line('M-1 0H1',colour,.7));
  const star = (x,y,s) => at(x,y,'<path transform="scale('+s+')" fill="#fffde2" d="M0-5Q0 0 4 0Q0 0 0 5Q0 0-4 0Q0 0 0-5"/>');
  const rosette = at(83,78,
    path('M-9 6L-13 23-6 19-3 24 1 10M9 6L13 23 6 19 3 24-1 10','#2946a0','#fae5af')+
    repeat(12,i=>'<path transform="rotate('+30*i+')" fill="#467ccc" stroke="#163672" d="M0 0-3-10 0-13 3-10Z"/>')+
    dot(0,0,9,'#f9e1ac')+dot(0,0,7.7,'#ac6234')+dot(0,0,7,'#ffda7d')+
    path('M0-5 1.5-2 5-1.5 2.5 1 3 4.5 0 2.6-3 4.5-2.5 1-5-1.5-1.5-2Z','#a66321'));
  const quilt = path('M0 0H20V20H0Z','#ffedc6')+
    repeat(4,i=>'<path transform="rotate('+i*90+' 10 10)" d="M10 10 3 7 7 7 7 0 13 7 17 3Z" fill="'+(i%2?'#284870':'#ce5243')+'"/>')+
    '<path d="M1 1H19V19H1Z" stroke="#553624" stroke-dasharray="1 1" stroke-width=".6"/>';
  const blossoms = repeat(8,i=>'<path transform="rotate('+i*45+')" d="M0 0Q-3-4 0-6Q3-4 0 0Z" fill="#f0f8f5" stroke="#174695" stroke-width=".45"/>')+
    dot(0,0,1,'#174695');
  const pearl = dot(0,.5,2.65,'#504463')+dot(0,0,2.55,'#c5aaba')+dot(-.25,-.4,2.1,'#f9edd7')+dot(-.9,-1.1,.95,'white');
  const note = repeat(8,i=>'<ellipse rx="12" ry="5" transform="rotate('+22.5*i+')" stroke="#438e74" stroke-width=".38"/>')+
    dot(0,0,6,'#185249')+dot(0,0,5,'#f2d790')+path('M0-4 2.7 0 0 4-2.7 0Z','#185249');
  const pip = (x,y)=>dot(x,y,.98,'#221b27');
  function domino(x, angle, a, b) {
    const pips = n => (n%2?pip(0,0):'')+(n>1?pip(-2,-2)+pip(2,2):'')+
      (n>3?pip(-2,2)+pip(2,-2):'')+(n===6?pip(-2,0)+pip(2,0):'');
    return '<g transform="translate('+x+' 89) rotate('+angle+')">'+
      '<rect x="-5" y="-10" width="10" height="20" rx="1.5" fill="#ffedc5" stroke="#201b2a"/>'+
      line('M-4 0H4','#211628')+at(0,-5,pips(a))+at(0,5,pips(b))+'</g>';
  }
  const lamp = path('M0-10 6-5H4L3 3H-3L-4-5H-6Z','#1b2132','#f7bc6d')+
    path('M-3-4H3L2 2H-2Z','#ffce78')+line('M0 3V30','#171f2e',2)+dot(0,-1,1.7,'#fffee0');
  const gem = path('M-6-6H6L9-2V3L5 7H-5L-9 3V-2Z','#497bee','#efce8e',1.2)+
    path('M-6-6-2-2-9 3M6-6 9 3 3-1M-5 7 0 3 5 7','#101b5d')+
    path('M-5-3H5L3 4H-3Z','#173caa','#a1dfff')+star(-4,-3,.75);
  const rope = 'M-3 18C8 18 21 12 15 5S-1 16 6 20C13 26 11 0 29 0H73Q79 0 84 5';
  const spectrum = ['#f55456','#ff9f42','#ffe876','#69edab','#4cdaff','#9891fe','#ed88fa'];

  return [
    ['thimble','Tailor’s Card','A threaded needle and two spare buttons sit on a stitched pattern.',
      ['Sewing','Thread (yarn)','Sewing machine','Embroidery','Button','Dress','Skirt','Trousers','Clothing','jacquard','Textile','Spindle (textiles)'],
      '<path d="M4 4H96V96H4Z" stroke="#fff9dd" stroke-dasharray="2 1" stroke-width=".7"/>'+
      line('M0 10C18 27 4 1 26 7S37 16 46 7','#ba2446',1.2)+
      path('M43 7L85 14 43 9Q40 8 43 7Z','#fff','#48646a')+button(79,90,'#ca3d43')+button(90,85,'#348678')],

    ['velvet','Velvet Club','A gilt fan and tiny stars catch the light in a plum supper club.',
      ['Jazz','Duke Ellington','Jazz dance','Cabaret (musical)','The Jazz Singer','Theatre music','Ballroom dance','Musical theatre','West End theatre','Stage lighting',"Catherine O'Hara",'Tim Curry','Emily Blunt','Stanley Tucci','Zendaya'],
      sides(path('M0 0H27Q4 16 5 43L0 61Z','#351234','#efc889',.8)+
        line('M4 36Q5 9 20 0M3 21Q6 6 12 0','#bb6938',.65)+star(7,7,.9))+
      at(50,99,repeat(7,i=>'<path d="M0 0L-2.7-14Q0-17 2.7-14Z" fill="#c9874a" stroke="#fde6a6" stroke-width=".5" transform="rotate('+(i-3)*23+')"/>')+dot(0,0,6,'#47203a'))],

    ['obsidian','Magma Fault','Glowing lava splits a plate of cooled basalt.',
      ['Lava','Magma','Basalt','Igneous rock','Rock (geology)','Katla (volcano)','Mount St. Helens','Yellowstone National Park','Jeju Island','Canary Islands','Aleutian Islands','Iceland'],
      opposite(path('M0 0H64L51 5 44 3 30 11 23 10 7 24 9 39 0 45Z','#1a1425','#ff4829',2.5)+
        line('M0 45 9 39 7 24 23 10 30 11 44 3 51 5 64 0M9 22 5 11 10 8 7 0M23 10 15 6 23 0M5 11 0 9','#ffdc79',.9)+
        line('M9 38 16 30 18 35 15 44M33 9 35 15 43 17','#ff7b33',.85))],

    ['ribbon','Prize Rosette','A pleated blue ribbon carries a die-stamped gold star.',
      ['Olympic Games','Summer Olympic Games','Winter Olympic Games','Ancient Olympic Games','Olympic weightlifting','Gymnastics','Sport of athletics','Academy Awards','Nobel Prize','Usain Bolt','Primetime Emmy Awards','Dolly Parton'],
      sides(path('M0 0H5V100H0Z','#2c4f91')+line('M2 0V100','#f3d88b',.8))+
      line('M7 1H93M7 99H93','#fce6aa',1)+rosette],

    ['quilt','Barn Quilt','Eight-point stars meet along a running stitch in a patchwork of indigo and red.',
      ['Quilting','Cotton','Weaving','Yarn','Loom','Linen','Textile manufacturing','Tapestry','Knitting','Wool','Flax','Cotton gin','Handicraft'],
      corners(quilt+path('M20 0H80L70 9 60 0 50 9 40 0 30 9Z','#e3aa56','#fff0ca')+
        '<path d="M21 3H79" stroke="#57373a" stroke-width=".65" stroke-dasharray="2 1"/>')],

    ['marble','Carrara Plinth','Fluted columns hold a pale stone lintel with an engraved key pattern.',
      ['David (Michelangelo)','Marble','Pietà (Michelangelo)','Michelangelo','Moses (Michelangelo)','Gian Lorenzo Bernini','Sculpture','Auguste Rodin','Roman art','Ancient Greek architecture','Ancient Roman architecture','Acropolis of Athens'],
      sides(path('M0 0H12V10H10V89H12V100H0Z','#f1ebde','#8e7f6e')+
        line('M3 12V88M6 12V88M9 12V88M0 8H11M0 92H11','#c4b7a6',1.4))+
      opposite(path('M0 0H100V7H0Z','#e9e2d5','#a49583')+
        repeat(10,i=>at(i*10,0,line('M0 5V1H7V5H3V3H5M7 5H10','#75624e',.85))))],

    ['rivet','Hangar Skin','Slotted fasteners pin brushed metal panels above a black and yellow safety stripe.',
      ['Rivet','Steel','Stainless steel','Steelmaking','Rolling (metalworking)','Airplane','Fixed-wing aircraft','Jet aircraft','Aircraft engine','Steam locomotive','Forth Bridge','Eiffel Tower','Sydney Harbour Bridge'],
      corners(path('M0 0H34L22 8H8V23L0 32Z','#94a3a9','#273444',.8)+
        repeat(3,i=>at(5+8*i,4,dot(0,0,2.2,'#2a3440')+dot(-.3,-.4,1.7,'#e8e8df')+line('M-1 1 1-1','#303346',.7))))+
      path('M24 94H80V100H24Z','#ffc34a')+repeat(7,i=>at(24+8*i,94,path('M0 6L4 0H8L4 6Z','#172033')))],

    ['mosaic','Zellige Court','Teal and saffron stars interlock around a tiled courtyard.',
      ['Alhambra','Morocco','Andalusia','Islamic art','Islamic architecture','Mosaic','Tessellation','Symmetry','Polygon','Azul (board game)','History of Morocco','Hagia Sophia'],
      corners(at(8,8,repeat(8,i=>'<path transform="rotate('+45*i+')" d="M0 0-4-6 0-11 4-6Z" fill="'+(i%2?'#306b76':'#e2a446')+'" stroke="#fff5d8" stroke-width=".55"/>')+dot(0,0,3,'#e9e5cb'))+
        repeat(8,i=>at(22+i*8,3,path('M-4 0 0-4 4 0 0 4Z',i%2?'#144d64':'#e2a446','#fff8d9'))))],

    ['honeycomb','Apiary Label','A striped honey bee seals a cut-paper label in warm amber.',
      ['Honey bee','Bee','Western honey bee','Honey','Beehive','Bumblebee','Africanized bee','Pollination','Pollen','Wax','Flower','Honeyguide'],
      sides(path('M0 4Q14 4 14 0H50V5H20Q19 12 5 12V88Q20 88 20 95H50V100H14Q14 96 0 96Z','#f4b54d','#4a2711',.8))+
      at(50,89,dot(0,0,12,'#613215')+dot(0,0,10.7,'#fab843')+
        path('M0 0C-16-1-5-14 0-2 5-14 16-1 0 0Z','#fff6d2','#512913',.6)+
        path('M0 8Q-8-2 0-4Q8-2 0 8Z','#37200d')+line('M-3 0H3M-2.5 3H2.5','#faba4c',1.5)+dot(0,-4,2.3,'#2e1e13'))],

    ['pearl','Pearl Strand','Two loops of blushing pearls hang from a pair of shell clasps.',
      ['Pearl','Oyster','Mussel','Mollusca','Nautilus','Ammonoidea','Gemstone','Moonstone (gemstone)','Aquamarine (gem)','Art Nouveau'],
      opposite(repeat(19,i=>at(5*i+5,(98-(i-9)**2)/6,pearl))+
        path('M0 0H13L3 12H0Z','#ffdfa4','#644859')+star(4,4,1))],

    ['bamboo','Reed Basket','Overlapping cane strips wrap a wash of bamboo leaves.',
      ['Bamboo','Giant panda','Pan flute','Paper lantern','Scaffolding','Chinese architecture','Pagoda','Tea','Garden','Koi','Music of China','Calligraphy'],
      opposite(path('M1 0Q11 25 7 61L4 61Q8 24 0 6Z','#234a31')+
        path('M6 23Q13 8 30 6Q19 17 6 23M6 23Q27 14 43 23Q26 26 6 23M6 23Q24 25 22 40Q8 32 6 23M6 44Q16 31 21 33Q16 43 6 44','#345634')+
        line('M3 22H9M4 45H9','#e9ce82',1.3))],

    ['cobalt','Pigment Proof','A brushload of cobalt trails into a sequence of mixing swatches.',
      ['Cobalt','Paint','Dye','Oil painting','Blue','Dyeing','Ink','Lapis lazuli','Watercolor painting','Biological pigment','Color theory','cyanotype'],
      path('M0 4L56 0 25 4 38 5 19 7 54 8 12 12 23 15 0 18Z','#1847c2')+
      line('M3 20 25 17M38 10 60 8M55 5 73 3','#3568cd',.8)+dot(8,29,2,'#1a40bd')+dot(13,25,1,'#1742c8')+
      repeat(7,i=>at(26+10*i,88,path('M0 0H9V9H0Z',['#0a205c','#133993','#1158c0','#5091e4','#8ebff1','#c2dfff','#f9f5e3'][i],'#ebe8df')))],

    ['vault','Vault Note','A fine guilloché and paired gold medallions frame a banknote engraving.',
      ['Coin','Currency','Coin grading','Bank teller','Green Vault','Dresden Green Vault burglary','New York Stock Exchange','World Bank Group','United States dollar','Australian dollar','Silver','Lock and key','Accounting','Gold rush'],
      opposite(path('M0 0H100V4H21Q18 18 4 21V100H0Z','#c7dfb6','#355d47')+
        repeat(5,i=>line('M20 '+(2*i)+'Q43 '+(12-2*i)+' 54 4T98 '+i,'#256c52',.38))+at(10,10,note))],

    ['domino','Double Six','A hand of ivory tiles fans out over green baize.',
      ['Dominoes','Board game','Game','Mahjong','Backgammon','Go (game)','Checkers','Royal Game of Ur','Gambling','Poker','Casino','Carom billiards'],
      repeat(7,i=>domino(14+12*i,(i-3)*5,6-i,6))+
      path('M31 0H69V10H31Z','#15181e','#e6bd6d')+
      repeat(6,i=>dot(35+i*6,5,1.6,'#f4ead4'))],

    ['cobblestone','Old Town','An arch of sandstone blocks and two burning lamps enclose the old square.',
      ['Prague','Charles Bridge','Town square','Town','Village','Road','Street light','Rome','Paris','Florence','Madrid','Vienna','Christmas market','London'],
      path('M0 60V0H100V60Q90 6 50 7Q10 6 0 60Z','#273249')+
      repeat(13,i=>'<path d="M-6 9-7-3H7L6 9Z" transform="rotate('+(i-6)*14+' 50 50) translate(50 0)" fill="'+['#daa779','#bd9579','#d8be9d'][i%3]+'" stroke="#273249"/>')+
      sides(at(7,74,lamp))],

    ['porcelain','Willow Ware','Cobalt blossoms, a footbridge and willows decorate the rim of a white plate.',
      ['Porcelain','Plate (dishware)','Pottery','Ming dynasty','Ceramic art','Ceramic','Clay','Cup','Coffee','Dinner','Chinese cuisine','National Palace Museum'],
      opposite(line('M1 95Q1 1 95 1M5 95Q5 5 95 5','#144490',.8)+at(16,14,blossoms)+at(7,30,blossoms))+
      path('M8 100Q50 61 92 100H84Q50 70 16 100Z','#174695','#ecf2ef')+
      line('M11 94Q50 59 89 94M31 81V86M50 75V81M69 81V86M24 91H9M32 95H13M80 2Q69 18 73 28M82 1Q77 18 80 38M87 2Q83 22 89 31','#154a9d',1)],

    ['lace','Chantilly Collar','Ivory scallops and openwork flowers lie over a midnight mesh.',
      ['Lace','Marie Antoinette','Rococo','Queen Victoria','Elizabeth I','Mary, Queen of Scots','Catherine de\' Medici','Anne, Queen of Great Britain','Jane Austen','Marriage','Fashion','Coco Chanel'],
      opposite(repeat(8,i=>at(i*12.5,0,
        path('M0 0Q6 24 12.5 0Z','#f9edd3','#fffbed')+
        line('M3 1Q6 16 9 1M6 0V8','#7c6772',.72)+dot(6.25,12,1.3,'#fff9dc')))+
        '<path d="M0 2V100" stroke="#fcf3da" stroke-width="8" stroke-dasharray=".8 1.3"/>')],

    ['lacquer','Walnut Veneer','Bookmatched walnut grain meets four maple bow-tie inlays.',
      ['Walnut','Mahogany','Woodworking','Cabinetry','Furniture','Bentwood','Plywood','Table (furniture)','Wood carving','Piano','Player piano','Violin','Guitar','Oak','Wood'],
      corners(path('M0 0H34L30 5 35 10H16L10 16V35L5 30 0 34Z','#60351c')+
        line('M1 1H31M1 1V31M2 8H15L8 15V29','#f2cf85',.85)+
        path('M3 4L12 7 21 4V11L12 8 3 11Z','#f5d9a7','#422415',.7))],

    ['copper','Copper Coil','Copper windings span a pair of brass terminals on a black insulating strip.',
      ['Inductor','Copper','Electrical wiring','Electrical cable','Electric current','Electricity','Electrical engineering','Electrical network','Electric field','Electrical grid','Electric power transmission','Electric battery','Electric power distribution','Electrical resistance and conductance'],
      opposite(path('M0 0H100V11H0Z','#231b21')+
        repeat(20,i=>at(15+i*3.6,0,path('M0 0H3L1 11H-2Z','#c86a3d')+line('M1 1 0 7','#ffc281',1.3)))+
        sides(dot(7,5.5,4.2,'#cc843d')+dot(7,5.5,3,'#ffd585')+line('M5 6 9 5','#612913',1.2)))],

    ['leather','Rawhide Stitch','Double rows of red lacing bite into a curved panel of ivory hide.',
      ['Leather','Glove','Softball','Major League Baseball','Cricket','Cricket World Cup','History of cricket','American football','Rugby union','Rugby football','Basketball','Ball','Boxing','Kickboxing'],
      sides(path('M0 0Q42 50 0 100Z','#f3ebd1','#793528',.8)+
        repeat(15,i=>at(2+.36*i*(14-i),5+6.4*i,path('M-4-2 0 0-4 2M4-2 0 0 4 2','none','#ab2e24',1.8))))],

    ['sapphire','Crown Setting','Octagonal jewels rest in a polished gold bezel.',
      ['Sapphire','Ruby','Amethyst','Topaz','Emerald','Diamond','Sunstone','Crystal','Crystallography','Quartz','Opal','Amber','Lapis lazuli','Cleopatra'],
      opposite(path('M0 0H100V4H69L56 13H44L31 4H0Z','#b78342','#ffeda8',.85)+
        at(50,7,gem)+repeat(6,i=>dot((i<3?5:60)+i%3*14+(i>=3?7:0),3,1.3,'white')))],

    ['glass','Bevel Mirror','A silvered edge reflects the picture through four angled panes.',
      ['Mirror','Glass','Glasses','Lens','Telescope','Fresnel lens','Camera lens','Optical microscope','Transparency and translucency','Anti-reflective coating','Gloss (optics)','Reflection (physics)','Hourglass'],
      corners(path('M0 0H100L91 9H9Z','#d2fff968','#fafafa',.65)+
        path('M16 0H44L27 9H9ZM54 0H60L43 9H38Z','#f5fafa99')+line('M9 10H90','#29485d',.5))+
      path('M72 0H100L0 80V64ZM100 8V14L0 94V91Z','#e2fffe27')],

    ['rope','Sailmaker','Twisted flax rope is knotted at every corner of the sailcloth.',
      ['Rope','Knot','Knot theory','Sail','Sailing (sport)','Fishing vessel','Maritime history','Ship','Boat','Tug of war','Rock climbing','Climbing','Ice climbing','Endurance (1912 ship)'],
      corners(at(0,3,line(rope,'#432a1e',5.6)+line(rope,'#f3dab3',4.3)+
        '<path d="'+rope+'" stroke="#aa7552" stroke-width="3.7" stroke-dasharray="1 2"/>'))],

    ['sequin','Disco Fringe','Overlapping paillettes flash pink, silver and lilac beneath the lights.',
      ['Disco ball','Disco','Dance','Carnival','Belly dance','ABBA','Madonna','Pop music','Performing arts','Modern dance','Hip-hop dance','David Bowie','Michael Jackson'],
      repeat(2,j=>repeat(13,i=>at(8*i+2+j*4,7-j*7,
        dot(0,0,4.7,'#3c1a57')+dot(0,-.35,4.45,['#df67b5','#8d97ed','#ffb07f','#e1cded'][(i+j*2)%4])+
        dot(0,-2.5,.77,'#4b255f')+path('M-4 0L4-1Q-2 8-4 0','#fff8'))))+
      star(16,14,1.9)+star(83,11,1.2)+star(78,85,2.2)+star(87,79,1)+star(10,90,1.5)],

    ['prism','Split Beam','A single white ray splits into seven bands through a triangular prism.',
      ['Rainbow','Refraction','Optics','Light','Refractive index','Diffraction','Diffraction grating','Visible spectrum','Color vision','Wavelength','Spectroscopy','Spectrometer','Electromagnetic spectrum','Color','Photon','Primary color'],
      line('M0 76 25 84','#fff',1.7)+
      path('M10 96 31 66 51 96Z','#d3f9ff49','#fff',1.3)+
      line('M20 82 41 81','#e6faff',1)+
      repeat(7,i=>path('M41 '+(79+i*.65)+'L100 '+(63+i*4.4)+'v4.6L41 '+(79.8+i*.65)+'Z',spectrum[i]))]
  ];
})();
