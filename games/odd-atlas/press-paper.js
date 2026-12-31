// Twenty-five illustrated editions inspired by printed ephemera.
// Plates use a shared 100-unit art window and leave the subject visible in the middle.
window.WikiPaperPrints = (() => {
  const repeat = (n, draw) => Array.from({length:n}, (_,i)=>draw(i)).join('');
  const label = (x,y,size,words,ink='currentColor',font='monospace') =>
    `<text x="${x}" y="${y}" fill="${ink}" font-family="${font}" font-size="${size}" text-anchor="middle" font-weight="bold">${words}</text>`;
  const star = 'M0 -5Q.4 -.6 4 0Q.4 .6 0 5Q-.4 .6 -4 0Q-.4 -.6 0 -5Z';
  const corner = (d, color) => repeat(4,i=>
    `<path transform="rotate(${90*i} 50 50)" d="${d}" stroke="${color}" stroke-width=".8"/>`);
  const rose = repeat(8,i=>
    `<g transform="rotate(${45*i}) scale(${i%2 ? .58 : 1})"><path d="M0 -15L3 0H-3Z" fill="#ad432b"/><path d="M0 -15V0H-3Z" fill="#fcf1c9"/></g>`);
  return [
    ['telegram','Night Wire','A winged lightning bolt heads a yellow cablegram with a Morse tape edge.',
      ['Telegraphy','Samuel Morse','Communication','History of communication','Alexander Graham Bell','Guglielmo Marconi','Text messaging','Electrical cable','Radio wave','Signal processing','Radio broadcasting','Email'],
      `<path fill="#302835" d="M0 0H100V13H0Z"/>
      <path fill="#ffcc55" d="M16 2H9l4 4H5l4 4H2l3 2h13l-4 -4h7l-4 -4h6Z"/>
      ${label(59,9,5.9,'N I G H T · W I R E','#ffdb71')}
      <path d="M0 96H100" stroke="#f7cf67" stroke-width="8"/>
      <path d="M2 96H98" stroke="#302835" stroke-width="2" stroke-dasharray="2 2 6 2 2 2 2 5 6 2 6 5"/>`],

    ['stencil','Paste-Up','Black spray, fluorescent orange slashes and torn pasteboard turn the image into street art.',
      ['Graffiti','Mural','Pop art','Advertising','Modern art','Street light','Andy Warhol','Contemporary art','Paint','Visual arts','Design','Abstract art','Dada','Urban design'],
      `<path fill="#ff5827" d="M0 5L40 0H2ZM0 25L38 1l-11 1L0 15ZM64 100l36-25v10L80 99ZM84 100l16-11v9Z"/>
      <path stroke="#161621" stroke-width="4" d="M4 65V93H33M63 7H94V35" stroke-dasharray="18 2 11 2"/>
      <path stroke="#151823" stroke-width="1.4" d="M3 62H13M8 57V67M85 38H95M90 33V43"/>
      <path d="M0 100V79l5 5 1-2 6 13 11-1 2 2 24 4Z" fill="#e9e2c8"/>
      ${repeat(31,i=>`<circle cx="${73+i*13%27}" cy="${i*i%20}" r="${.24+i%5*.19}" fill="#101213"/>`)}`],

    ['postage','First Day Cover','A blue cancellation curls across the perforated stamp on an envelope.',
      ['Penny Black','Postage stamp','Mail','Courier','Letterlocking','Message in a bottle','Pigeon post','Balloon mail','Winkie (pigeon)','Passenger pigeon','Elizabeth II','United Kingdom'],
      `<g stroke="#f9ecd3" stroke-width="3"><rect x="2" y="2" width="96" height="96"/><rect width="100" height="100" stroke-width="9" stroke-dasharray="2 2"/></g>
      <g transform="rotate(-13 79 20)" stroke="#172a54" stroke-width="1.1">
        <circle cx="79" cy="20" r="16" fill="#fbf4d3" fill-opacity=".74"/><circle cx="79" cy="20" r="13"/>
        <path d="M64 16H94M64 24H94${repeat(4,i=>'M29 '+(13+i*4)+'q8 -4 17 0t17 0')}"/>
        <g stroke="none">${label(79,21.8,5,'DAY 01','#172a54')}${label(79,14,3.6,'POST','#172a54')}${label(79,29,4,'◆','#172a54')}</g>
      </g>
      <rect x="3" y="81" width="21" height="16" fill="#983c30"/>${label(13.5,93,10,'1d','#fff1d3','Georgia')}`],

    ['diner','Blue Plate','A turquoise lunch counter with a checkerboard trim and a red enamel sign.',
      ['Hamburger','Sandwich','Bacon','Restaurant','Pizza','Ice cream','Cream soda','Coca-Cola','Pie','McDonald\'s','Egg','Cheese','Soft drink','Toast sandwich','Maple syrup'],
      `<rect width="100" height="8" y="92" fill="#fff4d9"/>
      <path d="M0 94H100M4 98H100" stroke="#183a41" stroke-width="4" stroke-dasharray="4 4"/>
      <path d="M0 9H100M0 12H100" stroke="#fff4d9"/>
      <path d="M16 12Q19 4 50 4T84 12Q81 20 50 20T16 12" fill="#bd382a" stroke="#fff8d9" stroke-width="1.5"/>
      <g transform="skewX(-12)">${label(52,15,8.8,'Blue Plate','#fff8d9','Georgia')}</g>`],

    ['graphite','Studio Study','A yellow pencil rests on a wirebound sketch in soft graphite.',
      ['Drawing','Graphite','Leonardo da Vinci','Michelangelo','Portrait','Brush','Vincent van Gogh','Technical drawing','Claude Monet','Landscape painting','William Blake','David (Michelangelo)'],
      `<path d="M0 0H100V10H0Z" fill="#ede8da"/>
      <path d="${repeat(11,i=>'M'+(5+i*9)+' 6q5 -12 -1 -4')}" stroke="#48433b" stroke-linecap="round" stroke-width="1.6"/>
      <path d="${repeat(15,i=>'M0 '+(59+i*3)+'l'+(5+i)+' -8')}" stroke="#333235" opacity=".7" stroke-width=".6"/>
      <g transform="translate(0 -5) rotate(-13 82 86)"><path fill="#f6b921" d="M47 82H108V90H47Z"/><path fill="#b96b24" d="M47 88H108V90H47Z"/><path fill="#eed09d" d="M35 86L47 82V90Z"/><path fill="#303133" d="M35 86L40 84.4V87.6Z"/>${label(86,87.8,4,'2B','#403422')}</g>`],

    ['blueprint','Elevation Plan','Drafting arrows and a white truss cross a sheet of cyan graph paper.',
      ['Golden Gate Bridge','Architectural drawing','Architecture','Skyscraper','Eiffel Tower','Empire State Building','Brooklyn Bridge','Civil engineering','Hoover Dam','Guggenheim Museum Bilbao','Tower Bridge','Sydney Harbour Bridge','Clifton Suspension Bridge','Forth Bridge','Engineering'],
      `<path d="M0 83H100V100H0Z" fill="#173f61"/>
      <path d="M0 86H100M0 97H100M0 86l${'5 11 5 -11 '.repeat(10)}" stroke="#a5fbfa" stroke-width=".7"/>
      <path d="M6 15V3M94 15V3M6 7H94M12 5L6 7L12 9M88 5L94 7L88 9" stroke="#f1ffff" stroke-width="1.1"/>
      <rect x="37" y="2" width="26" height="10" fill="#143753"/>${label(50,9,5,'1 / 250','#daffff')}`],

    ['cinema','Silent Matinée','A black and ivory intertitle with ornamental corners recalls the silent screen.',
      ['The Circus (1928 film)','Silent film','Metropolis (1927 film)','The General (1926 film)','Wings (1927 film)','The Last Laugh (1924 film)','Charlie Chaplin','Buster Keaton','The Great Train Robbery (1903 film)','The Kid (1921 film)','The Freshman (1925 film)','The Cabinet of Dr. Caligari','The Crowd (1928 film)','Clint Eastwood','Angelina Jolie','Avatar (2009 film)','Nicolas Cage','Johnny Depp','Harrison Ford','Sean Penn','Arnold Schwarzenegger'],
      `<rect x="2.5" y="2.5" width="95" height="95" stroke="#100f0d" stroke-width="7"/>
      ${corner('M3 46V3H46M6 32V17Q6 7 15 7C23 7 22 13 18 13C12 13 12 6 26 6H32M7 7Q18 22 7 22C3 22 5 17 10 16M50 1L46 3L50 5L54 3Z','#f6e5bd')}
      <path fill="#161613" stroke="#f6e5bd" d="M26 97l7-9H67l7 9Z"/>${label(50,95,5,'ACT  I','#f6e5bd','Georgia')}`],

    ['limelight','Opening Night','Gold bulbs ring an Art Deco marquee under crossing spotlights.',
      ['Broadway theatre','West End theatre','Stage (theatre)','Opera house','Ballet','Musical theatre','Stage lighting','Performing arts','Improvisational theatre','Stagecraft','Concert','Dance','Jazz dance','Opera','Theatre music','Brad Pitt','Meryl Streep','Robert De Niro','Marilyn Monroe','Steven Spielberg','Tom Hanks','Anne Hathaway','William Shakespeare'],
      `<path d="M0 0L35 100H85ZM100 0L65 100H15Z" fill="#fff1b5" opacity=".22"/>
      <rect x="3" y="3" width="94" height="94" rx="4" stroke="#ae4422" stroke-width="7"/>
      <rect x="3" y="3" width="94" height="94" rx="4" stroke="#fff0a0" stroke-dasharray=".01 6" stroke-linecap="round" stroke-width="3.3"/>
      <path fill="#2e0b34" stroke="#f4bc54" d="M18 0H82V7H77V10H71V13H29V10H23V7H18Z"/>
      ${label(50,9,5.8,'P R E M I E R E','#ffde80','Georgia')}`],

    ['confetti','Ticker Parade','Spirals of cut paper dance between falling pieces of colored foil.',
      ['Carnival','Party','Birthday','New Year',"New Year's Day",'Festival','Chinese New Year','Diwali','Fireworks','Holiday','Harvest festival','Carnival of Ivrea','Academy Awards'],
      `<path stroke="#ffbe39" stroke-width="2" d="M0 5c23 -2 22 15 12 10S22 0 41 10M100 76c-20 -6 -25 21 -12 11S90 76 62 98"/>
      ${repeat(52,i=>`<path transform="rotate(${90*(i%4)} 50 50) translate(${i*47%100} ${i*7%18}) rotate(${i*71})" d="M-1 -3H1V3H-1Z" fill="${['#ff4139','#ffce2c','#60eddb','#fffbd8','#fa8eed'][i%5]}"/>`)}`],

    ['origami','Crane Fold','Coral and white paper cranes perch on folded corners.',
      ['Origami','Crane (bird)','Paper','History of paper','Japan','Culture of Japan','Paper lantern','Swan','Kite','Tangram','Polygon','Regular polyhedron','Triangle','Tetrahedron','Dodecahedron'],
      `<path fill="#f9efdb" d="M0 58L46 100H0ZM66 0H100V32Z"/><path fill="#b33532" d="M100 0V29L84 15Z"/>
      <g transform="translate(1 65)">
        <path d="M0 11L7 6L16 19L12 1L26 18L42 8L30 24L16 30L7 11Z" fill="#e34e35"/>
        <path d="M7 6L7 11L16 30L16 19ZM16 30L26 18L30 24Z" fill="#862239"/>
        <path d="M12 1L20 23L16 30Z" fill="#ff8f58"/>
      </g>`],

    ['matchbook','Strike Anywhere','A row of red match heads lines a stippled striker strip on a folding cover.',
      ['Candle','Phosphorus','Combustion','Fireplace','Camping','Wildfire','Oil lamp','Kerosene lamp','Gas lighting','Lamplighter','Lantern','Coal','Gasoline'],
      `<path fill="#f1c780" d="M0 88H100V100H0Z"/>
      <path d="M4 86H100" stroke="#ffdd94" stroke-width="12" stroke-dasharray="3 5"/>
      <path d="M5.5 80H100" stroke="#ce3926" stroke-width="6" stroke-dasharray=".01 8" stroke-linecap="round"/>
      <path d="M3 94H97" stroke="#361f25" stroke-width="8"/>
      <path d="M3 92H97M4 94H97M3 96H97" stroke="#ffceb3" stroke-dasharray="1 1.5"/>`],

    ['ink','Ink Wash','A loose brush circle, dark spatters and a vermilion chop on rice paper.',
      ['Calligraphy','Ink','Japanese writing system','Chinese literature','Japanese literature','History of writing','Pen','Hokusai','Watercolor painting','Writing','Poetics','Persian art','Arabic alphabet','Brush'],
      `<g stroke="#1a2020"><path d="M79 17C53 -11 -4 26 10 65C27 119 105 90 91 41" stroke-width="5" opacity=".78"/>
      <path d="M66 10C34 0 1 28 4 59S44 111 74 91M75 17C50 -2 13 12 10 49M35 92Q76 104 92 65" stroke-width="1.2"/></g>
      <path d="M8 71H22V90H8Z" fill="#b02b24"/>
      <path d="M10 74H14V87H10V78H13M16 87V74H20V80H17M18 83H20V87" stroke="#f8efcf" stroke-width="1.1"/>
      <path stroke="#232628" stroke-width="2" stroke-linecap="round" d="M85 21h0M80 17h0M88 25h0M89 18h0M95 38h0M32 95h0"/>`],

    ['receipt','Thermal Roll','A black barcode and faint pink end-of-roll stripe run across thermal paper.',
      ['Barcode','Retail','Supermarket','Shopping mall','Accounting','Sales','Sales tax','United States dollar','E-commerce','Walmart','Amazon (company)','Zara (retailer)','Market (economics)','Goods','Business'],
      `<path fill="#fffdf4" d="M0 0H100V8H0ZM0 81H100V100H0Z"/>
      <path stroke="#202122" stroke-width="11" d="M12 89H88" stroke-dasharray=".8 1 1 2 2 1 .4 1 .6 .6 1 1.8 2.4 .8"/>
      ${label(50,99,3.5,'0  40031   78106  2')}${label(50,5.5,4.3,'* * *  THANK YOU  * * *')}
      <path fill="#ef4c5c" opacity=".45" d="M90 0H97V100H90Z"/>`],

    ['typewriter','Evening Extra','A breaking story on a two-column broadsheet, stamped with a scarlet EXTRA.',
      ['Typewriter','News','The New York Times','News media','Photojournalism','Ernest Hemingway','George Orwell','John Steinbeck','Mark Twain','Meet the Press','Ida Tarbell','Walter Cronkite','Michael Hastings (journalist)','Jack Kerouac','Political cartoon','John F. Kennedy','Franklin D. Roosevelt','Barack Obama','Winston Churchill','World War I','World War II','Vietnam War','George W. Bush'],
      `<path d="M0 0H100V18H0ZM0 87H100V100H0Z" fill="#f3e7cf"/>
      ${label(50,10,10,'Evening Atlas','#232327','Georgia')}
      <path d="M0 1H100M0 12H100M0 17H100M0 89H100M50 90V100" stroke="#383332" stroke-width=".65"/>
      ${label(50,16,3.5,'CITY DESK    •    FINAL EDITION    •    5¢')}
      <path d="${repeat(5,i=>'M1 '+(91+i*2)+'h'+(46-i%3*3)+'M52 '+(91+i*2)+'h'+(44+i%2*3))}" stroke="#605c53" stroke-width=".9" stroke-dasharray="5 .5 7 .5 3 .5 6 .5"/>
      <g transform="rotate(-12 79 84)">
        <rect x="62" y="79" width="35" height="11" fill="#af251e"/>${label(79.5,87,8.4,'EXTRA','#fff7df','Georgia')}
      </g>`],

    ['subway','Transfer Map','Three intersecting lines meet at a white interchange on a pocket transit map.',
      ['New York City Subway','London Underground','Copenhagen Metro','Amsterdam Metro','Mumbai Metro','Nagoya Municipal Subway','Rapid transit','Monorail','Tram','Rail transport','Train station','Shanghai maglev train','Train','Bus','Dresden Suspension Railway'],
      `<g stroke-width="4.5">
        <path d="M-2 5H45L62 22H80L102 0" stroke="#eb3929"/>
        <path d="M5 -2V63L31 89H74L86 101" stroke="#0e9e7b"/>
        <path d="M93 -2V68L72 89H-2" stroke="#f8bf19"/></g>
      <path d="M6 5H46M62 22H80M5 27V66M93 14V72M31 89H73" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-dasharray=".01 13"/>
      ${[[5,5],[93,9],[31,89],[72,89]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3.5" fill="white" stroke="#181925" stroke-width="1.3"/>`).join('')}`],

    ['polaroid','Instant Souvenir','Amber tape holds a tilted instant print with a handwritten blue X.',
      ['Instant camera','Camera','Digital photography','Flash (photography)','Shutter (photography)','Photography','Portrait','Fine-art photography','Twin-lens reflex camera','Single-lens reflex camera','Camera lens','Photographic film','Tripod (photography)','Focus (optics)','Camera obscura','Ansel Adams','Instagram','Facebook'],
      `<path stroke="#fffef3" stroke-width="6" d="M0 0H100V100H0Z"/>
      <path fill="#fffef3" d="M0 86H100V100H0Z"/>
      <path fill="#dfbd7b" opacity=".82" d="M0 15L20 0H36L2 25L3 22L0 23ZM75 0L100 15V5L92 0Z"/>
      <path stroke="#264890" stroke-width="1.2" stroke-linecap="round" d="M79 88Q90 97 95 96M93 88C90 91 85 94 78 97M4 95Q28 91 38 94T64 93"/>
      <path stroke="#172833" d="M5 5h3M5 80h3M92 5h3M92 80h3"/>`],

    ['ticket','Admit One','A punched admission stub with a torn edge and a vertical red serial.',
      ['Concert','Movie theater','Film festival','Cannes Film Festival','Opera house','Theatre of ancient Greece','Zoo','Circus','Ballet','Las Vegas','Amusement park','Broadway theatre','Boxing','Olympic Games','Muhammad Ali','Dwayne Johnson','Ariana Grande','Miley Cyrus','The Beatles'],
      `<path fill="#ffd991" d="M83 0H100V100H83Z"/><path stroke="#351927" stroke-width="1.2" d="M83 0V100" stroke-dasharray="2 1.8"/>
      <g transform="rotate(90 92 50)">${label(78,52,6.8,'ADMIT ONE','#341623')}${label(119,52,5.5,'Nº 0271','#ba322a')}</g>
      <path fill="#261320" d="M0 42A8 8 0 0 1 0 58ZM100 42A8 8 0 0 0 100 58Z"/>
      <path stroke="#ffd991" stroke-width="1.2" d="M2 39V8L8 2H80V98H8L2 92V61"/>`],

    ['halftone','Sunday Funnies','Yellow bursts and pools of cyan dots spill in from the edge of a comic panel.',
      ['Comics','Political cartoon','Cartoon','Punch (magazine)','Mad (magazine)','Pop art','Manga','Magazine','Printing','Time (magazine)','Cartoon Network','Andy Warhol','Comic Sans','Animation'],
      `<path fill="#ffd532" stroke="#181333" stroke-width="1" d="M-1 1L32 0L16 6L28 15L12 11L17 26L6 17L0 42ZM101 100H63L84 93L68 86L87 88L77 68L93 84L100 66Z"/>
      <path stroke="#00cfdd" d="M61 2H100M73 8H100M85 14H100M93 20H100M0 80H8M0 86H14M0 92H27M0 98H40" stroke-width="4" stroke-linecap="round" stroke-dasharray=".1 6"/>
      <path stroke="#241634" stroke-width="1.2" d="M17 63L0 80M22 63L0 92M85 23L100 16M81 21L98 8"/>`],

    ['wax','Candle Dips','Warm ivory wax pools in a curling gold rim and cools into rounded drips.',
      ['Wax','Candle','Honey bee','Bee','Western honey bee','Honey','Amber','Sculpture','Modelling clay','Butter sculpture','Bronze','Clay'],
      `<path fill="#aa572e" d="M0 0H100V17Q91 13 91 30C91 39 83 39 84 28Q86 7 79 16T65 13Q58 6 38 15C26 21 28 9 21 12Q16 16 16 33C16 43 7 42 8 32Q12 14 0 16Z"/>
      <path fill="#ffdfa1" d="M0 0H100V13Q90 11 89 30C89 36 85 36 86 28Q88 3 78 13T65 10Q61 5 39 12C28 17 26 8 20 10Q14 14 14 32C14 40 9 39 10 32Q14 11 0 13Z"/>
      <path stroke="#fff8d0" stroke-width="1.6" stroke-linecap="round" d="M12 29L14 16M88 28Q89 14 91 13M26 8Q33 13 39 10"/>
      <path d="M8 46Q1 59 8 59Q15 59 8 46" fill="#ffdf9f"/>`],

    ['scoreboard','Overtime','Amber digits glow on a black arena clock above a red and blue score ribbon.',
      ['Ice hockey','Basketball','American football','Cricket','Association football','National Basketball Association','Major League Baseball','National Hockey League','Tennis','National Football League','Premier League','Table tennis','Softball','Rugby football','Australian rules football','Baseball bat','UEFA Champions League','LeBron James','Cristiano Ronaldo','Michael Jordan','Lionel Messi','Diego Maradona','Zinedine Zidane','Ronaldo (Brazilian footballer)'],
      `<rect width="100" height="19" fill="#141a23"/>
      ${label(16,11,6,'HOME','#fff2db')}${label(84,11,6,'AWAY','#fff2db')}
      <path stroke="#eb3425" stroke-width="2" d="M0 16H32"/><path stroke="#4facff" stroke-width="2" d="M68 16H100"/>
      <path stroke="#ffb336" stroke-width="1.9" d="M33 4H39V15H33ZM45 4V15M53 4H59V15H53ZM63 4H69V15H63Z"/>
      <path stroke="#ffb336" stroke-width="1.8" d="M48 7H50M48 12H50"/>
      <path fill="#141a23" d="M0 100V93H32L39 86H61L68 93H100V100Z"/>${label(50,96,7,'OT','#ffa931')}`],

    ['library','Ex Libris','Gold leaf curls around a green bookplate with an open book at its foot.',
      ['Library of Congress','Library','Shanghai Library','Russian State Library','Library of Alexandria','Vatican Library','National Library of China','New York Public Library','Book','Book of Kells','Literature','History of literature','Novel','Oxford English Dictionary','Wikipedia','Odyssey'],
      `<rect x="2.5" y="2.5" width="95" height="95" rx="8" stroke="#123d32" stroke-width="8"/>
      ${corner('M3 45V17Q3 3 17 3H50M4 8C34 0 9 18 4 8C5 21 13 24 12 11M9 23Q2 30 9 34Q14 31 9 23M22 8Q29 16 35 8Q28 4 22 8','#ffdc87')}
      <path fill="#123d32" stroke="#ffdc87" d="M26 1H74L68 12H32Z"/>${label(50,9,5,'EX LIBRIS','#ffdc87','Georgia')}
      <path fill="#123d32" stroke="#ffdc87" stroke-width="1.3" d="M36 85Q45 84 50 88Q55 84 64 85V96Q55 95 50 99Q45 95 36 96ZM50 88V99M39 88L47 90M53 90L61 88M39 92L47 94M53 94L61 92"/>`],

    ['espresso','Coffee Break','A dark cup ring, roasted beans and splashes of cream mark a napkin.',
      ['Coffee','Caffeine','Cup','Hot chocolate','Cream','Chocolate','Cinnamon','Cake','Biscuit','Sugar','Vanilla','Hazelnut','Tea','Coffee table','Soy milk'],
      `<g stroke="#5e2713" opacity=".72">
        <circle cx="32" cy="46" r="42" stroke-width="2" stroke-dasharray="94 4 32 1 120 4"/>
        <circle cx="32" cy="46" r="39.5"/><path d="M9 85Q30 94 50 87" stroke-width="1.3"/>
      </g>
      <g fill="#e6bf7d"><circle cx="71" cy="6" r="3"/><circle cx="80" cy="14" r="2"/><circle cx="87" cy="5" r="1.4"/><circle cx="77" cy="10" r=".9"/></g>
      ${repeat(3,i=>`<g transform="translate(${[77,92,89][i]} ${[91,90,77][i]}) rotate(${[-34,42,10][i]})"><ellipse rx="5" ry="7" fill="#472414" stroke="#f0c58d"/><path d="M0 -7C-5 0 6 0 0 7" stroke="#c18a5c" stroke-width="1.3"/></g>`)}`],

    ['paperclip','Copy Desk','A bent silver clip fastens a coral index tab to a piece of ruled stationery.',
      ['Paper clip','Office','Scissors','Paper','Pen','Printer (computing)','Typewriter','Image scanner','Writing','Courier (typeface)','Typography','Letterlocking'],
      `<path d="M0 0H100V7H0ZM0 86H100V100H0Z" fill="#fff9e9"/>
      <path stroke="#7798bf" stroke-width=".55" d="M0 90H100M0 96H100M0 4H100"/><path stroke="#f18588" stroke-width=".8" d="M14 0V100M16 0V100"/>
      <g transform="rotate(9 22 8)"><rect x="4" y="-4" width="37" height="17" fill="#eb5a49"/>${label(26,8,5,'COPY','#fffde4')}</g>
      <g transform="rotate(19 10 14)">${['#232f45','#a8bccc','#eff5ff'].map((ink,i)=>`<path d="M3 6V27A6 6 0 0 0 15 27V2A4.5 4.5 0 0 0 6 2V24A2.8 2.8 0 0 0 11.6 24V5" stroke="${ink}" stroke-width="${[2.8,1.9,.7][i]}" stroke-linecap="round"/>`).join('')}</g>
      <path d="M81 100L100 81V100Z" fill="#c2c2b8"/><path d="M81 100V81H100Z" fill="#fffdf5"/>`],

    ['carousel','Painted Pony','A striped fairground canopy bows above candy poles and gilded stars.',
      ['Arabian horse','Amusement park','Horse','Friesian horse','Andalusian horse','Circus','Rodeo','Wheel','Toy','Music box','Stuffed toy','Teddy bear','Reindeer','Zebra','Horse racing'],
      `<path stroke="#f4c966" stroke-width="4" d="M4 0V93M96 0V93"/>
      <path d="${repeat(11,i=>'M2 '+(i*7+13)+'l4 -3M94 '+(i*7+13)+'l4 -3')}" stroke="#a14e2a" stroke-width="2"/>
      ${repeat(8,i=>`<path d="M${12.5*i} 0h12.5v12q-6.25 9 -12.5 0Z" fill="${i%2?'#ffefca':'#b12833'}" stroke="#ecb848" stroke-width=".85"/>`)}
      <path d="M0 100V92Q50 84 100 92V100Z" fill="#ad2432" stroke="#ffd466" stroke-width="1.7"/>
      ${repeat(7,i=>`<path transform="translate(${8+i*14} 95)" d="${star}" fill="#ffe5a1"/>`)}`],

    ['compass','Portolan Chart','A red compass rose and fine rhumb lines mark a parchment chart.',
      ['Compass','Navigation','Celestial navigation','Map','Cartography','Magnetic field','Prince Henry the Navigator','Hanno the Navigator','Lunar distance (navigation)','Sail','North Pole','Exploration','Pacific Ocean','Atlantic Ocean','Ship','Voyager 1','Cape Verde','Strait of Hormuz','Australia','Argentina'],
      `<path d="M19 81L100 0M19 81L53 0M19 81L100 48M19 81V0M0 81H100M19 81L0 36M0 73L65 100" stroke="#aa5032" stroke-width=".6" opacity=".65"/>
      <g transform="translate(19 81)">
        <circle r="16" fill="#1e494a" stroke="#edd49e"/><circle r="12" stroke="#e5c492" stroke-width="2" stroke-dasharray="1 2"/>${rose}<circle r="2" fill="#f4bb64"/>
      </g>
      <path d="M16 66L19 59L22 66Z" fill="#b13d23"/>${label(19,58,6,'N','#243c3a','Georgia')}
      <path d="M67 6H96M67 8H96M67 5V10M96 5V10" stroke="#795039" stroke-width=".75"/>
      <path d="M69 6.8H95" stroke="#faf0cd" stroke-width="1.8" stroke-dasharray="2 2"/>`]
  ];
})();
