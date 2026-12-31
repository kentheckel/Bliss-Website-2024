// After Hours. Each plate is a 100-unit square. Keep the subject visible through
// the centre, and put registration marks, controls and moving parts on the rim.
window.WikiSkyPrints = (() => {
  const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
  const group=(transform,inside)=>'<g transform="'+transform+'">'+inside+'</g>';
  const line=(d,c='currentColor',w=.65)=>'<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'"/>';
  const shape=(d,c)=>'<path d="'+d+'" fill="'+c+'"/>';
  const dot=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
  const ring=(x,y,r,c,w=.65)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" stroke="'+c+'" stroke-width="'+w+'"/>';
  const label=(x,y,text,c,size=4)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" font-family="monospace" font-weight="bold" font-size="'+size+'" fill="'+c+'">'+text+'</text>';
  const rotate=(a,svg)=>group('rotate('+a+' 50 50)',svg);
  const dial=(n,r,c)=>repeat(n,i=>rotate(i*360/n,line('M50 '+(50-r)+'v'+(i%5?2:4),c,i%5?.45:1)));
  const mirror=svg=>svg+group('translate(100 0) scale(-1 1)',svg);
  const corners=svg=>repeat(4,i=>rotate(90*i,svg));
  const bolts=c=>corners(dot(5,5,2,c)+line('M4 6l2 -2','#181829'));
  const gold='#ffd97c',white='#fff7e2',pink='#ff6688',mint='#57ffcc',night='#0a1020';
  const star=(x,y,s,c)=>group('translate('+x+' '+y+') scale('+s+')',shape('M0 -6Q0 0 4 0Q0 0 0 6Q0 0 -4 0Q0 0 0 -6',c));
  const spool=repeat(2,i=>group('translate('+(i?76:24)+' 82)',dot(0,0,9,night)+ring(0,0,7,white,2)+repeat(6,j=>group('rotate('+j*60+')',line('M0 -7v3',white,1.7)))));
  const skyline=repeat(20,i=>{
    const h=[13,19,9,11,6,4,8,6,2,5,8,6,7,4,12,9,18,14,23,8][i];
    return group('translate('+i*5+' '+(100-h)+')',shape('M0 0h5v25H0Z',night)+
      repeat(Math.floor(h/3),j=>line('M'+(i*j%3?1:3)+' '+(2+j*3)+'h1',j%2?pink:gold,1.3)));
  });
  return [
    ['eclipse','Solar Negative','A copper border frames seven phases of a solar eclipse.',
      ['Solar eclipse','Eclipse','Solar eclipse of April 8, 2024','Lunar eclipse','Sun','Moon','Light','Solar wind','Parker Solar Probe','Solar Orbiter','Solar System','Earth'],
      shape('M0 0H100V16H0ZM0 90H100V100H0Z',night)+
      repeat(7,i=>group('translate('+(8+i*14)+' 8)',dot(0,0,4.8,gold)+dot((i-3)*2,0,4.3,night)))+
      line('M1 16H99M1 90H99',gold)+label(50,97,'T O T A L I T Y',gold,4.6)],

    ['arcade','Coin Return','Candy-striped cabinet rails, arcade buttons and a red coin slot.',
      ['Arcade game','Asteroids (video game)','Centipede (video game)','Battlezone (1980 video game)','Defender (video game)','Joust (video game)','Pinball','Robotron: 2084','Tempest (video game)','Video game console','Game Boy','Nintendo'],
      mirror(shape('M0 0H24L6 18V82L22 100H0Z',pink)+line('M13 0L2 11V89L13 100',gold,2))+
      shape('M0 86H100V100H0Z',night)+dot(16,93,3,pink)+dot(25,93,3,gold)+
      shape('M70 88H86V98H70Z','#ff423e')+line('M75 93H81',night,2)+label(48,95,'1 CREDIT',mint,4.8)],

    ['static','Off Air','A television test pattern runs over a charcoal scan screen.',
      ['Television','Broadcasting','Broadcast delay','Cathode-ray tube','Satellite television','Radio broadcasting','Radio','Signal-to-noise ratio','Computer monitor','BBC','YouTube','Signal processing','David Attenborough'],
      ['#fffbd4','#f4ce45','#45e0e2','#42be76','#c450cb','#e43842','#4a59d5'].map((c,i)=>shape('M'+(i*14.28)+' 0h14.3V11h-14.3Z',c)).join('')+
      corners(line('M8 20V14H14',white,1.5))+shape('M28 88H72V98H28Z',night)+label(50,95,'OFF AIR',white,6)],

    ['lantern','Paper Festival','Vermilion lanterns hang from two lengths of gilded cord.',
      ['Paper lantern','Lantern','Candle','Fairy lamp','Lamplighter','Oil lamp','Kerosene lamp','Chinese New Year','Diwali','Chinese calendar','Electric light','Nightlight','China','Taiwan'],
      mirror(line('M10 0V31M8 23H12M8 25H12',gold,.85)+
        '<ellipse cx="10" cy="14" rx="8.5" ry="8" fill="#ef452b" stroke="#ffc354"/>'+
        line('M4 10H16M2 14H18M4 18H16',gold,.8)+line('M6 6H14M6 22H14','#482336',2))+
      mirror(line('M0 85Q17 100 50 97M0 81Q22 100 50 93',gold,1.1))+star(50,92,1.3,gold)],

    ['orbital','Mission Patch','A stitched flight badge circled by a tiny two-panel satellite.',
      ['Voyager 1','Satellite','Space Shuttle','Voyager 2','Natural satellite','Orbital mechanics','Spaceflight','Space station','Apollo 11','European Space Agency','Juno (spacecraft)','Space Race','Space capsule','Soviet Union','Russia'],
      ring(50,50,46,white,2)+ring(50,50,42,'#f36d39',2)+
      '<ellipse cx="50" cy="50" rx="54" ry="26" transform="rotate(-36 50 50)" stroke="#fffc" stroke-width=".75"/>'+
      group('translate(91 19) rotate(25)',line('M-9 0H9',white,4)+line('M0 -5V5',gold,6)+line('M-9 0H9','#2d4aba'))+
      repeat(3,i=>star(41+i*9,i===1?94:93,.67,gold))],

    ['cathedral','Rose Tracery','A pointed arch of pale limestone shelters a circular window of carved petals.',
      ['Chartres Cathedral','Cologne Cathedral','Milan Cathedral','Cathedral','Chapel','Church (building)',"Saint Bavo's Cathedral, Ghent",'Gothic art','Architecture','History of architecture','Baroque architecture','Renaissance architecture','France','Germany','Spain'],
      mirror(line('M5 100V52Q5 18 50 2M11 100V52Q11 22 50 6M2 52H14M2 56H14',gold,1.45))+
      group('translate(50 18)',dot(0,0,10,'#202432')+ring(0,0,10,gold)+repeat(8,i=>group('rotate('+i*45+')',ring(0,-5.5,2.8,gold)))+dot(0,0,2.3,gold))],

    ['cassette','Mix Tape','Twin toothed reels turn a striped tape case into a pocket stereo.',
      ['Magnetic tape','Sound recording and reproduction','Synth-pop','Music','Synthesizer','Electronic music','Pop music','Optical disc','Sound','Microphone','Radio','Piano roll','The Beatles','Dolly Parton','Michael Jackson','Madonna'],
      shape('M0 69H100V100H0Z','#182139')+line('M0 66H100','#ff8b57',2)+line('M0 69H100','#eb425a',2)+
      shape('M22 79H78V85H22Z','#596579')+spool+label(50,84,'SIDE A',white,5)+bolts('#abab9f')],

    ['circuit','Silicon Die','A black integrated circuit with gold leads and a tiny pin-one marker.',
      ['Artificial intelligence','Silicon','Computer hardware','Computer architecture','Integrated circuit','Computer','Personal computer','Electrical engineering','Electronics','Transistor','Microprocessor','IBM','Apple II','Supercomputer','Jensen Huang','Nvidia','Steve Jobs','ChatGPT','Google'],
      corners(repeat(12,i=>line('M'+(11.5+i*7)+' 0v9',gold,3.7)))+
      line('M9 9H91V91H9Z','#272536',3)+dot(15,15,2.8,white)+label(50,87,'IC  /  001',white)],

    ['radar','Flight Recorder','Orange casing, a black data strip and a two-tone flight path.',
      ['Radar','Flight','Airplane','Airport','Radio wave','Aerospace engineering','Radio-frequency engineering','Antenna (radio)','Satellite navigation','Navigation','Cavity magnetron','Parabolic antenna'],
      shape('M0 80H100V100H0Z',night)+line('M0 91L9 91 13 85 17 95 21 89 25 91H42L48 84 50 92 54 90H82L89 83 93 93H100',mint,1.1)+
      mirror(repeat(7,i=>line('M'+(i*6)+' 0l-5 8',white,2)))+label(50,7,'REC',white,5)],

    ['midnight','Night Shift','A gold crescent hangs over a clock in the last minute before midnight.',
      ['Night','The Starry Night','The Night Watch','Saturday Night Fever','Nightlight','Street light','Clock tower','Time zone','Moonlight tower','Lampshade','Searchlight','Disco ball'],
      dot(77,18,13,gold)+dot(72,15,12,'#151938')+star(67,16,.75,white)+star(86,38,.8,gold)+star(15,63,1.15,white)+
      shape('M20 90H80L75 100H25Z','#111328')+label(50,97,'2 3 : 5 9',gold,6)],

    ['vinyl','Jukebox Single','Concentric grooves meet a bright spindle adapter and a hand-cut label.',
      ['Voyager Golden Record','Phonograph','Phonograph record','Jazz','Rock and roll','Soul music','Rock music','Salsa music','Piano','Orchestra','Classical music','History of music','Pop music','Elvis Presley','John Lennon','Bob Dylan','Freddie Mercury'],
      repeat(7,i=>ring(50,50,42+i*1.28,i%3?'#655f68':'#a69fa5',.55))+
      shape('M36 0L43 8H57L64 0ZM33 100L39 90H61L67 100Z','#fd6346')+label(50,6,'45',night,5)+label(50,97,'RPM',night,5)],

    ['sundial','Brass Meridian','An engraved brass hour ring surrounds the photograph.',
      ['Time','Calendar','Time zone','Julian calendar','Chinese calendar','Islamic calendar','Astronomical unit','History of astronomy','Celestial navigation','Sun','Map projection','Astronomy'],
      dial(60,48,gold)+ring(50,50,48,gold)+label(50,10,'XII',gold,4)+label(50,93,'VI',gold,4)],

    ['comet','Ion Tail','Two fine trails trace opposite corners of a midnight blue frame.',
      ["Halley's Comet",'Rosetta (spacecraft)','Philae (spacecraft)','Deep Impact (spacecraft)','Oort cloud','Asteroid belt','Ceres (dwarf planet)','Meteoroid','Interplanetary medium','Meteor shower','Minor planet','Nebula','Crab Nebula'],
      line('M3 58Q3 3 58 3 M42 97Q97 97 97 42','#b2f9fc',.45)+
      star(7,89,.65,white)+star(92,9,.65,white)],

    ['telescope','Eyepiece','An engraved telescope barrel frames a view between fine sight lines.',
      ['Hubble Space Telescope','Telescope','Giant Magellan Telescope','Spitzer Space Telescope','Large Binocular Telescope','Radio telescope','Atacama Large Millimeter Array','Andromeda Galaxy','Horsehead Nebula','Orion (constellation)','Whirlpool Galaxy','Eagle Nebula','Pinwheel Galaxy','Spiral galaxy','Albert Einstein'],
      ring(50,50,47,'#1e2830',8)+ring(50,50,42,'#bec6bd',1)+
      corners(line('M50 2V12M48 6H52',white,.64))+dial(48,46,'#ffb878')],

    ['neon','Open Late','A bent pink tube spells OPEN inside an electric blue border.',
      ['Lava lamp','Neon','Las Vegas','Hong Kong','Taipei','Tokyo','Fluorescent lamp','Neon tetra','LED street light','Electric arc','Neon sign','Traffic light','Disco ball'],
      '<rect x="4" y="4" width="92" height="92" rx="10" stroke="#31f2fd" stroke-width="1.6"/>'+
      '<g transform="rotate(-8 66 81)"><rect x="41" y="72" width="50" height="18" rx="9" fill="#1d102b" stroke="#ff518e" stroke-width="2"/>'+
      label(66,84,'O P E N','#ffb3da',8)+'</g>'],

    ['skyline','City Lights','A cut-paper skyline glows with tiny windows against a peach dusk.',
      ['Chicago','Skyscraper','London','Paris','Singapore','Dubai','Hong Kong','Chongqing','Seattle','Sydney','San Francisco','Tokyo','São Paulo','Los Angeles','Mumbai','Istanbul','Taipei','Boston'],
      skyline+line('M82.5 82V72M92.5 77V64',night,1)+dot(92.5,64,1,pink)+dot(82.5,72,.7,pink)+
      line('M16 13H30M7 17H21M63 9H88','#ffd4a4',1.7)],

    ['pinball','Multiball','Chrome bumpers, twin flippers and a glint of steel sit inside a pinball cabinet.',
      ['Pinball','Marble (toy)','Carom billiards','Ball','Game','Puzzle','Arcade game','Dominoes','Game show','Board game','Mechanical engineering','Gravity railroad'],
      mirror(line('M2 61L13 78 30 85','#ff6d8d',3)+
        '<path d="M25 84L43 92" stroke="#ffe582" stroke-linecap="round" stroke-width="5"/>'+
        dot(18,19,8,pink)+ring(18,19,6,white,1.5)+star(18,19,.85,gold))+
      dot(56,78,5,'#7d8ca3')+dot(55,77,3.6,'#cceafa')+dot(54,76,1.8,white)],

    ['hourglass','Last Grain','A trickle of gilt sand falls between the turned posts of an hourglass.',
      ['Clockwork','Clock','Atomic clock','Time','Watch','Pendulum','Sand','Clock tower',"Rubik's Clock",'Glass','Quartz'],
      mirror(shape('M0 0H8V100H0ZM10 5L38 48 10 95H5V5Z','#34212ac7')+line('M9 4Q14 28 40 48Q20 70 9 96',gold,1.25))+
      line('M0 4H100M0 96H100',gold,4)+shape('M14 94L50 77 86 94Z','#fbbb65')+line('M50 66V79',gold,1)],

    ['wildfire','Lookout Badge','A forest lookout tower above crossed pines on an embroidered patrol patch.',
      ['Wildfire','Firefighter','Firefighting','Forestry','Deforestation','Tree','Camping','Mountain','Wood'],
      mirror(shape('M0 85L10 59 6 62 12 44 19 62 15 59 24 85Z','#253520')+line('M12 54V91','#e8aa58',.7))+
      shape('M0 82Q27 91 54 81T100 82V100H0Z','#2d412d')+label(38,95,'PATROL',gold,6)+
      line('M66 95L72 60H81L88 95M69 80L83 68M71 68L85 80M67 88L85 80M69 80L86 88',white,1.5)+
      shape('M68 62V52H85V62ZM65 52L77 44 88 52Z','#ed6933')+line('M70 56H83',gold,4)],

    ['magnet','Iron Filings','Tiny iron filings fan out between a pair of red and blue poles.',
      ['Magnetism','Magnetic field','Magnetic resonance imaging','Ferromagnetism','Electromagnet','Electromagnetism','Electromagnetic field','Magnetostatics','Electric current','Steel','Electric field','Stellar magnetic field','Magnetic tape'],
      '<g stroke-dasharray="2 1">'+mirror(repeat(7,i=>line('M4 50Q'+(35+i*6)+' '+(40-i*11)+' 95 50',night,.55)))+'</g>'+
      shape('M0 35H14V65H0Z','#cf2e3a')+shape('M86 35H100V65H86Z','#1c459b')+label(7,53,'N',white,9)+label(93,53,'S',white,9)],

    ['cloud','Silver Lining','A layer of scalloped clouds slips behind a golden sunburst.',
      ['Noctilucent cloud','Cirrus cloud','Cumulonimbus cloud','Cumulus cloud','Cloud','Weather forecasting','Meteorology','Atmosphere of Earth','Weather front','Surface weather analysis','Rain','Thunderstorm','Climate system','Storm'],
      dot(78,17,10,gold)+group('translate(78 17)',repeat(16,i=>group('rotate('+i*22.5+')',line('M0 12v5',gold,1.4))))+
      repeat(12,i=>dot(i*9,99-(i%5-2)**2*3,i%2?10:13,'#97c6e6'))+
      repeat(11,i=>dot(i*10,104-(i%5-2)**2*2,i%2?12:14,white))],

    ['mercury','Liquid Chrome','Reflective drops bead on the lip of a polished silver pool.',
      ['Mercury (element)','Liquid','Gallium','Silver','Mirror','Metal','Platinum','Alloy','Thermometer','Mercury-vapor lamp','Steel'],
      repeat(9,i=>{
        const x=[16,12,8,86,94,89,75,65,24][i], y=[19,33,55,15,23,75,85,91,82][i], r=[6,3,4,5,2,7,4,2,5][i];
        return group('translate('+x+' '+y+') scale('+r+')',dot(0,0,1,'#293347')+dot(-.1,-.15,.83,'#accfe0')+
          dot(-.33,-.41,.39,'white')+line('M-.7 .45Q0 .83 .64 .4','#eafaff',.17));
      })],

    ['labyrinth','Hedge Maze','Squared spiral hedges hide a tiny gold key at the garden entrance.',
      ['Maze','Labyrinth','Puzzle box','Sudoku','Knot theory','Knot','Greek mythology','Crete','Cave','Lechuguilla Cave','Chess','Map','Game theory'],
      corners(line('M2 45V2H45V8H8V39H14V14H39V20H21V28H28V24',night,4)+line('M2 45V2H45V8H8V39H14V14H39V20H21V28H28V24','#99c178',1.8))+
      ring(50,81,3,gold,1.8)+line('M50 84V97M50 91H54M50 95H55',gold,1.9)],

    ['amplifier','Valve Amp','A woven speaker grille meets brass corner caps and a bank of bakelite knobs.',
      ['Electric guitar','Guitar','Bass guitar','Heavy metal music','Rock music','Rock and roll','Gain (electronics)','Microphone','Synthesizer','Electrical wiring','Amplitude','Drum','Jazz','Sound'],
      corners(shape('M0 0H16V5Q5 5 5 16H0Z',gold))+bolts(night)+shape('M8 77H92V95H8Z','#d9ae62')+
      repeat(6,i=>group('translate('+(16+i*13.6)+' 86) rotate('+(i*57-60)+')',dot(0,0,5,night)+line('M0 -5V-1',white,1.4)))],

    ['moonlight','Lunar Almanac','A row of silver moons crowns a navy almanac edged in gilt.',
      ['Moon','Moon landing','Lunar eclipse','Ganymede (moon)','Triton (moon)','Europa (moon)','Io (moon)','Callisto (moon)','Dysnomia (moon)','A Trip to the Moon','Moonstone (gemstone)','Lunar distance','Moonlight tower','Apollo 11'],
      shape('M0 20Q50 -4 100 20V0H0Z','#0b1530')+
      repeat(5,i=>group('translate('+(10+i*20)+' '+(6+(2-i)**2*1.6)+')',dot(0,0,4,white)+(i===2?'':dot(i<2?-1.4*i-1:1.4*(4-i)+1,-.6,3.8,'#0b1530'))))+
      mirror(line('M0 85Q22 99 42 92M0 81Q22 99 46 96',gold,.7))+star(50,91,1.2,white)]
  ];
})();
