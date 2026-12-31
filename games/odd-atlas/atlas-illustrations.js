// Original symbolic illustrations for article cards. Each design belongs to a
// subject area, so a missing photograph never becomes a made-up likeness.
(() => {
  'use strict';

  const subjects = {
    'Health, medicine, and disease':'remedy', Technology:'clockwork',
    'Entertainers, directors, producers, and screenwriters':'film',
    'Sports figures':'cup', History:'vase', 'Politics and economics':'temple',
    'Military personnel, revolutionaries, and activists':'quill',
    Arts:'lyre', Animals:'butterfly', 'Physical geography':'globe',
    'Social studies':'book', Mathematics:'pi', 'Sports, games and recreation':'cup',
    'Philosophy and religion':'lamp', 'Earth science':'globe',
    'Artists, musicians, and composers':'lyre', Culture:'book',
    'Countries and subdivisions':'globe', 'Plants, fungi, and other organisms':'sprig',
    Physics:'atom', 'Politicians and leaders':'temple', Astronomy:'saturn',
    'Everyday life':'vase', 'Writers and journalists':'quill', Chemistry:'flask',
    'Religious figures':'lamp', 'Philosophers, historians, and social scientists':'book',
    Cities:'city', 'Biology, biochemistry, anatomy, and physiology':'sprig',
    'Scientists, inventors, and mathematicians':'geometry',
    'Impossible Machines':'clockwork', 'Captured in Time':'film', 'Midnight archive':'book',
    'Midnight Ocean':'shell', 'Off the Map':'globe', 'Basics and measurement':'geometry',
    'Messages Across Time':'quill', 'Top 25 Report':'quill',
    'Living World':'sprig', 'World Atlas':'globe', 'Arts & Music':'lyre',
    'Faith & Ideas':'lamp', Science:'atom', Society:'temple', People:'quill',
    'Flight Hardware':'saturn', 'Steam and Steel':'clockwork', 'Bridges Worth Crossing':'city',
    'Puzzle Drawer':'dice', 'Deep Sea Encounters':'shell', 'Fossil Hall':'shell',
    'After the Eruption':'globe', 'The Spice Cabinet':'sprig', 'The Orchestra Pit':'lyre',
    'The Night Sky':'saturn', 'At the Arcade':'arcade', 'On the Ice Sheet':'cup',
    'Film Before Sound':'film', 'Around the Board':'dice', 'Island Hopping':'globe',
    'From the Darkroom':'film', 'The Gem Case':'geometry', 'Birds on the Water':'shell',
    'World of Type':'quill', 'Moonwalkers and Crews':'saturn', 'The Billion-Dollar Aisle':'temple',
    'Rogues’ Gallery':'mask', 'The Face You Know':'film', 'One Name':'record',
    'A Century of Dictatorship':'quill', 'Who’s Under There?':'mask', 'Alter Egos':'mask',
    'The Heist Museum':'temple', 'Six Degrees of Movies':'film', 'Before They Were Famous':'film',
    'Women of Science':'atom', 'Queens & Empresses':'temple', 'Women of Rock':'record',
    'Female Sporting Legends':'cup', 'Women Behind the Camera':'film', 'Unsung Inventors':'clockwork',
    'Inventors & Scientists':'atom', 'Lives in Science':'atom', 'Sporting Lives':'cup',
    'The Filmmakers':'film', 'Jazz Players':'record', 'The Jazz Room':'record',
    'Jazz & the Jazz Age':'record', 'Expeditions':'globe', 'Artists at Work':'lyre',
    'Business Leaders':'temple', 'Portrait Archive':'quill', 'Cabinet Editions':'clockwork',
    'The Weird Desk':'quill'
  };
  // These expansions use one category for several different subjects. A
  // card's original fixed pack is shared by all copies, regardless of finish.
  const packSubjects = {
    'cabinet-finger-tricks':'geometry', 'cabinet-blue-line-supply':'cup',
    'cabinet-night-shift':'lamp', 'cabinet-circuit-surplus':'clockwork',
    'cabinet-upload-studio':'film', 'cabinet-dial-up-folklore':'mask',
    'cabinet-the-feed':'quill', 'cabinet-porcelain-borough':'city',
    'cabinet-statehouse-colors':'globe', 'cabinet-port-of-colors':'globe',
    'cabinet-form-function':'geometry', 'cabinet-afterglow-atelier':'lamp',
    'weird-swear-jar':'vase', 'weird-spare-parts':'remedy', 'weird-incident-report':'quill',
    'weird-animals-on-payroll':'butterfly', 'weird-questionable-buffet':'vase',
    'weird-beaded-curtain-video':'film'
  };

  function subjectFor(card) {
    const {category, shelf} = card.atlas || {};
    const title = card.article || card.title || '';
    const description = card.desc || '';
    if (category==='Cabinet Editions' || category==='The Weird Desk') {
      const packs = window.OddWorldAtlas?.sources?.get(card.id) || [];
      for (const pack of packs) if (packSubjects[pack.id]) return packSubjects[pack.id];
    }
    if (/\b(video game|arcade game|game console|computer game)\b/i.test(title)) return 'arcade';
    if (/\b(chess|tabletop|board game|card game|playing cards?|poker|backgammon)\b|^(dice|Go \(game\))$/i.test(title)) return 'dice';
    if (/\b(comics?|superhero|supervillain|costume|masquerade)\b|^mask$/i.test(title)) return 'mask';
    if (/\b(film|cinema|television|movie|animation|TV series)\b/i.test(title)) return 'film';
    if (/\b(music|musician|pop rock|jazz|hip hop|hip-hop|band|singer|song|album|vinyl record|karaoke)\b/i.test(title)) return 'record';
    if (category==='Arts' && /\b(theatre|theater)\b/i.test(title)) return 'mask';
    if (category==='Mathematics' && /\b(geometry|angle|triangle|polygon|circle|sphere|polyhedron|cube|cylinder|ellipse|parabola)\b/i.test(title)) return 'geometry';
    if (/^(\d+( \(number\))?|pi|π|infinity|mathematics|algebra|calculus)$/i.test(title)) return 'pi';
    if (category==='Sports, games and recreation' && /\b(video game|computer game)\b/i.test(description.slice(0,140))) return 'arcade';
    if (category==='Sports, games and recreation' && /\b(board game|tabletop|card game)\b/i.test(description)) return 'dice';
    if (category==='Arts' || category==='Artists, musicians, and composers') {
      if (/\b(comics?|superhero|supervillain)\b/i.test(description)) return 'mask';
      if (/\b(film|cinema|television|movie|cartoon|animation)\b/i.test(description)) return 'film';
      if (/\b(singer|guitarist|songwriter|rapper|jazz|band|album|music genre)\b/i.test(description)) return 'record';
    }
    if (/\b(novel|book|poetry|literature|dictionary)\b/i.test(title)) return 'book';
    if (/\b(orbit|outer space|galaxy|solar system|spacecraft)\b/i.test(title)) return 'saturn';
    if (/\b(ocean|sea|seashell|mollusc|coral|reef|marine)\b/i.test(title)) return 'shell';
    return subjects[category] || subjects[shelf] || 'book';
  }

  const palettes = [
    // Key ink, horizon, midtone, accent
    ['#0c2432','#427481','#629691','#d56a3f'],
    ['#162c27','#577461','#93a467','#c55534'],
    ['#1e233e','#586488','#6b9caa','#ce5940'],
    ['#352233','#865367','#b48577','#bb4834'],
    ['#162834','#31627a','#509692','#be4d28'],
    ['#2f2923','#956041','#c19760','#287675']
  ];
  const paper = '#ffedbd', gold = '#edae53', brass = 'url(#gold)', hatch = 'url(#lines)';
  const repeat = (count, draw) => Array.from({length:count}, (_, i) => draw(i)).join('');
  const paint = (fill, stroke, width) => ' fill="'+fill+'"'+
    (stroke==='none'?'':' stroke="'+stroke+'" stroke-width="'+width+'"');
  const path = (d, fill='none', stroke='none', width=3) =>
    '<path d="'+d+'"'+paint(fill,stroke,width)+'/>';
  const circle = (x,y,r, fill='none', stroke='none', width=3) =>
    '<circle cx="'+x+'" cy="'+y+'" r="'+r+'"'+paint(fill,stroke,width)+'/>';
  const transform = (op, content) => '<g transform="'+op+'">'+content+'</g>';
  const mirror = content => content+transform('scale(-1 1)',content);
  const rotate = (angle, content) => transform('rotate('+angle+')',content);
  const star = (x,y,size,color) => transform('translate('+x+' '+y+') scale('+size+')',
    path('M0 -1Q.08 -.08 .75 0Q.08 .08 0 1Q-.08 .08 -.75 0Q-.08 -.08 0 -1Z', color));

  // Keep the emblem inside the central square for narrow prints and thumbnails.
  function emblem(subject, [ink,,tone,red], variant) {
    const cut = (d, fill=brass) => path(d,fill,ink,5);
    const line = (d, color=ink, width=3) => path(d,'none',color,width);
    const medallion = (x,y,r, fill) => circle(x,y,r,fill,ink,4);
    const flash = star(0,0,25,paper);
    switch (subject) {
      case 'arcade':
        return cut('M-81 -110H61L88 -91V102L66 117H-65V36L-87 24V9L-66 -15V-79H-81Z',tone)+
          cut('M61 -110L88 -91V102L66 117V32L81 19L58 -10V-78H61Z',red)+
          cut('M-81 -110H61V-79H-81ZM-87 9H81V26H-87Z')+
          cut('M-57 -72H49V-15H-57Z',ink)+
          circle(19,-53,15,gold)+path('M-53 -22L-24 -52L-6 -33L8 -47L43 -22Z',tone)+
          line('M-77 5L-65 -11H58L73 5',ink,3)+
          line('M-42 0V-20',ink,6)+medallion(-42,-19,10,red)+
          circle(26,-2,6,ink)+circle(45,-2,6,ink)+
          line('M-60 -95H-25M5 -95H40',red,5)+star(-10,-95,12,ink)+
          cut('M-59 33H59V107H-59Z',ink)+cut('M-18 46H18V81H-18Z',red)+
          line('M-7 55V69M7 55V69',gold,5)+line('M-34 91H34',tone,4);
      case 'dice': {
        const pips = (x,y) => circle(x,y,10,ink);
        return rotate(variant%31-15,
          cut('M0 -122L106 -61V61L0 122L-106 61V-61Z',paper)+
          cut('M-106 -61L0 0V122L-106 61Z',gold)+
          cut('M106 -61L0 0V122L106 61Z',tone)+
          transform('matrix(1 .57 0 1 -53 30)',pips(-23,-28)+pips(23,28))+
          transform('matrix(1 -.57 0 1 53 30)',pips(-23,28)+pips(0,0)+pips(23,-28))+
          transform('translate(0 -61) scale(1 .59)',medallion(0,0,22,red))+
          line('M-93 -38V51L-19 94',paper,4));
      }
      case 'mask':
        return rotate(variant%25-12,
          mirror(cut('M8 -30C56 -99 124 -26 139 -104Q153 -20 90 -10L59 29Z',tone))+
          cut('M-95 -91Q0 -50 95 -91C102 30 49 110 0 115C-49 110 -102 30 -95 -91Z',brass)+
          path('M0 -66Q36 -67 90 -86Q93 60 0 111Z',red)+
          mirror(line('M18 -29Q56 -56 76 -33',ink,6)+
            cut('M16 -11Q46 -27 71 -14Q43 22 16 -11Z',ink)+
            line('M32 14Q54 31 65 10',paper,4)+circle(51,27,4,ink))+
          line('M0 -8L-9 28H6',ink,5)+
          cut('M-41 45Q0 66 41 45Q0 105 -41 45Z',ink)+
          path('M-24 54Q0 61 24 54Q0 71 -24 54Z',paper)+
          medallion(0,-63,22,ink)+star(0,-63,17,gold));
      case 'pi':
        return medallion(0,0,116,tone)+circle(0,0,106,ink)+
          line('M-99 0H99M0 -99V99',tone,2)+
          repeat(24,i=>rotate(i*15,line('M0 -98V-91',paper,2)))+
          cut('M-77 -16Q-69 -57 -34 -57H76L71 -35H41Q31 54 69 26Q70 70 38 64Q3 61 16 -35H-14Q-16 34 -33 56Q-46 74 -60 57Q-68 46 -50 28Q-39 13 -35 -35Q-60 -36 -66 -14Z')+
          line('M-52 -47H57',paper,3)+medallion(0,-115,9,red)+medallion(0,115,9,red);
      case 'record':
        return rotate(variant%25-12,
          cut('M-119 -87H119V87H-119Z',red)+cut('M-111 -79H111V79H-111Z',brass)+
          medallion(-25,0,82,ink)+repeat(5,i=>circle(-25,0,38+i*9,'none',tone,1.5))+
          path('M-25 0L-103 -19Q-98 -40 -83 -52ZM-25 0L52 19Q48 39 35 51Z',tone)+
          medallion(-25,0,28,red)+circle(-25,0,17,paper)+circle(-25,0,6,ink)+
          medallion(81,-48,20,tone)+line('M81 -48V21L49 47',ink,12)+
          line('M81 -48V21L49 47',paper,5)+cut('M55 31L69 47L40 66L29 52Z',red)+
          circle(91,58,8,ink)+line('M-106 62H-88',ink,6));
      case 'clockwork': {
        const gear = (x,y,scale,angle) => transform('translate('+x+' '+y+') scale('+scale+')',
          rotate(angle, repeat(12, i=>rotate(i*30,cut('M-14 -69L-11 -98H11L14 -69',gold)))+
          medallion(0,0,79,brass)+medallion(0,0,63,ink)+
          repeat(6, i=>rotate(i*60,path('M-10 0L-6 -66H6L10 0Z',gold)))+
          medallion(0,0,31,red)+medallion(0,0,16,paper)+circle(0,0,7,ink)));
        return gear(-31,-26,1,variant%30)+gear(73,62,.59,19-variant%30);
      }
      case 'film':
        return line('M-141 49Q-87 139 7 111T142 88',ink,29)+
          '<path d="M-141 49Q-87 139 7 111T142 88" fill="none" stroke="'+red+'" stroke-width="14" stroke-dasharray="12 18"/>'+
          rotate(variant%60,medallion(-5,-15,100,brass)+circle(-5,-15,93,'none',ink,2)+
          transform('translate(-5 -15)',repeat(5,i=>rotate(i*72,
            medallion(0,-57,26,ink)+path('M-20 -48Q-7 -24 17 -44Q-5 -32 -20 -48',tone)))+
            medallion(0,0,19,red)+medallion(0,0,8,ink)));
      case 'cup':
        return mirror(cut('M64 -78H135Q130 6 37 15L45 -4Q104 -18 112 -57H62Z'))+
          cut('M-89 -96H89Q83 1 23 19Q1 62 56 76H-56Q-1 62 -23 19Q-83 1 -89 -96Z')+
          cut('M-96 -103H96V-87H-96ZM-21 30H21V42H-21ZM-59 76H59L71 106H-71Z',red)+
          line('M-66 -69Q-60 -16 -26 1',paper,9)+medallion(0,-39,31,ink)+
          transform('translate(0 -39)',flash)+line('M-45 90H45',gold,6);
      case 'vase':
        return mirror(cut('M31 -87Q130 -112 74 6L60 -20Q97 -87 36 -68Z',red))+
          cut('M-48 -110H48L31 -65C123 -29 64 47 29 89L49 108H-49L-29 89C-64 47 -123 -29 -31 -65Z',red)+
          cut('M-71 -31Q0 -10 71 -31L68 18Q0 39 -68 18Z',ink)+
          line('M-38 -96H38M-28 -72H28M-55 41Q0 61 55 41M-30 89H30',gold,7)+
          line('M-56 -1L-43 -11L-28 7L-16 -6L0 10L16 -6L28 7L43 -11L56 -1',paper,6)+
          line('M-29 -54Q-47 -45 -49 -37',paper,6);
      case 'temple':
        return repeat(5, i=>transform('translate('+(i*44-88)+' 0)',
          cut('M-10 -29H10L15 86H-15ZM-17 -43H17V-26H-17Z')+line('M-5 -18V70',paper,3)))+
          cut('M-132 -47L0 -119L132 -47V-37H-132Z')+cut('M-90 -56L0 -100L90 -56Z',red)+
          circle(0,-73,10,paper)+cut('M-114 79H114V93H127V108H-127V93H-114Z')+
          line('M-114 93H114');
      case 'lyre':
        return repeat(7,i=>line('M'+(i*15-45)+' -66V72',ink,4))+
          cut('M-90 -75H90V-61H-90Z')+cut('M-42 75H42L76 110H-76Z',red)+
          mirror(cut('M0 93C-146 93 -47 -48 -98 -85Q-118 -126 -69 -108C-27 -48 -116 54 0 54Z')+
            medallion(-87,-94,16,red)+circle(-87,-94,5,paper))+medallion(0,77,15,ink);
      case 'butterfly':
        return mirror(
          cut('M8 0C47 -29 125 -57 95 49C87 82 60 84 61 112C53 87 16 93 8 0Z',tone)+
          cut('M3 22C8 -52 99 -117 142 -102C125 -29 157 25 62 23Z',red)+
          line('M7 13Q58 -55 132 -92M9 13Q57 -20 125 -33M9 13L103 12M8 11Q72 25 66 77')+
          medallion(66,-40,20,ink)+circle(68,-43,11,gold)+medallion(60,45,15,red)+
          circle(61,43,6,paper)+line('M5 -22Q15 -60 42 -66')+circle(42,-66,5,ink)+
          repeat(5,i=>circle(116-i*2,-70+i*16,4,paper)))+
          cut('M0 -28Q-19 -15 0 67Q19 -15 0 -28Z',ink)+medallion(0,-25,9,ink);
      case 'globe':
        return cut('M-61 112H61L14 92V20H-14V92Z')+
          transform('translate(0 -18) rotate('+(variant%25+14)+')',
            line('M0 -110A110 110 0 0 0 0 110A110 110 0 0 0 80 75M0 -118V110',ink,10)+
            line('M0 -110A110 110 0 0 0 0 110',gold,4)+medallion(0,0,91,tone)+
            path('M-76 -42L-47 -66L-13 -50L-35 -16L-48 -7L-29 3L-21 39L-48 66L-58 21L-77 -3ZM0 -23L28 -60L62 -59L82 -27L51 -9L51 15L33 1L16 42L4 53L-11 5L10 -8Z',paper)+
            mirror(line('M0 -90C62 -90 62 90 0 90',ink,2))+
            line('M0 -90V90M-90 0H90M-76 -47Q0 -18 76 -47M-76 47Q0 18 76 47',ink,2));
      case 'shell':
        return rotate(variant%41-20,
          transform('translate(0 77)',repeat(11,i=>rotate(i*10-50,
            cut('M0 0Q-41 -174 0 -182Q41 -174 0 0Z',i%2?red:gold))))+
          cut('M-50 102L0 57L50 102Z')+medallion(0,76,13,ink));
      case 'sprig': case 'remedy': {
        const leaf = cut('M0 0Q3 -67 83 -71Q68 0 0 0Z',tone)+line('M0 0L64 -55M32 -28L36 -51M32 -28L57 -29');
        const stem = line('M0 114V-89',ink,6)+
          repeat(4,i=>transform('translate(0 '+(84-i*41)+') scale('+(i%2?1:-1)+' 1)',leaf));
        const flower = transform('translate(0 -82)',repeat(8,i=>rotate(i*45,
          cut('M0 0Q-30 -39 0 -41Q30 -39 0 0Z',red)))+medallion(0,0,16,gold));
        const mortar = cut('M22 21L92 -66Q118 -85 119 -45L60 24Z')+
          cut('M-101 8H101Q94 67 40 84L60 108H-60L-40 84Q-94 67 -101 8Z')+
          cut('M-107 0H107V19H-107Z',red)+line('M-72 36Q0 56 72 36',ink,6);
        return subject==='remedy'?rotate(-22,stem+flower)+mortar:rotate(variant%23-11,stem+flower);
      }
      case 'geometry':
        return rotate(variant%31-15,
          medallion(0,0,105,tone)+cut('M0 -105L91 53H-91Z',ink)+
          line('M0 -105V0L91 53M0 0L-91 53M-52 -90L52 90M-52 90L52 -90',paper,2)+
          circle(0,0,52,'none',gold,5)+repeat(3,i=>rotate(120*i,medallion(0,-105,11,red)))+flash);
      case 'atom':
        return rotate(variant%60,medallion(0,0,35,red)+circle(-9,-10,10,paper)+
          repeat(3,i=>rotate(60*i,line('M-109 0A109 42 0 1 0 109 0A109 42 0 1 0 -109 0Z',ink,6)+
          medallion(i%2?109:-109,0,14,tone))));
      case 'flask':
        return cut('M-26 -102H26V-35L100 90Q104 107 85 107H-85Q-104 107 -100 90L-26 -35Z',paper)+
          cut('M-37 -106H37V-89H-37Z')+
          cut('M-49 22Q-24 4 0 19T49 22L89 95H-89Z',tone)+
          repeat(6,i=>medallion((variant*(i+1)%43)-21,78-i*26,6+i%3*2,i%2?red:gold))+
          line('M-62 76L-43 43',paper,8);
      case 'saturn': {
        const planet = 'M-79 0A79 79 0 1 1 79 0A79 79 0 1 1 -79 0Z';
        return rotate(-15-variant%19,medallion(0,0,79,red)+path(planet,hatch)+
          line('M-68 -32Q0 1 68 -32M-41 58Q0 75 41 58',gold,10)+
          cut('M-77 -19C-245 18 -71 60 90 27Q201 0 77 -19L79 -3Q170 5 0 15Q-170 5 -79 -3Z',brass)+
          medallion(-100,-61,11,tone)+medallion(89,75,18,brass));
      }
      case 'city':
        return repeat(7,i=>{
          const h = 76+((variant*(i+1)+i*29)%72)+(i===3?48:0);
          return transform('translate('+(i*34-102)+' '+(85-h)+')',
            cut('M-18 0L0 -22L18 0V'+h+'H-18Z',i%2?tone:ink)+
            repeat(Math.floor(h/20),j=>line('M-9 '+(j*20+9)+'h5m8 0h5',j%3?gold:paper,7)));
        })+line('M-137 90H137M-118 102H118',ink,6);
      case 'lamp':
        return cut('M0 -122C3 -83 -55 -72 -29 -29Q0 -1 29 -29C58 -66 12 -79 0 -122Z',red)+
          path('M0 -71Q-30 -30 0 -28Q30 -30 0 -71',paper)+line('M0 -26V4',ink,6)+
          cut('M-102 -5H102Q91 45 23 57L14 80L67 107H-67L-14 80L-23 57Q-91 45 -102 -5Z')+
          cut('M-113 -9H113V7H-113Z',tone)+line('M-54 26Q0 50 54 26');
      case 'quill':
        return cut('M-91 39H-8L15 65V109H-114V65Z',tone)+cut('M-90 30H-9V47H-90Z')+
          cut('M-47 22Q-31 -91 53 -97L40 -72L66 -102L112 -115L90 -52L55 -36L80 -38Q48 16 -47 22Z',paper)+
          line('M-54 38Q-10 -24 88 -95',ink,6)+line('M13 -37L32 -78M-16 -6L-10 -44M31 -11L-16 -6')+
          line('M-92 70V92',paper,7);
      default:
        return mirror(cut('M0 -45Q58 -89 132 -61V91Q53 59 0 96Z',red)+
          cut('M0 -63Q55 -102 119 -77V73Q48 49 0 90Z',paper)+
          repeat(6,i=>line('M19 '+(i*19-44)+'q34 -19 81 -10',i===0?red:ink,i===0?7:2)))+
          cut('M49 -90L69 -92V-26L59 -36L49 -26Z',red);
    }
  }

  function draw(card) {
    // Derive only geometry and palette from the identifier. No article data is
    // inserted into the XML, including titles containing quotes or markup.
    let seed = 17;
    for (const c of String(card.atlas?.qid || card.id)) seed = (seed*31+c.charCodeAt(0))>>>0;
    const pick = n => {
      seed = (Math.imul(seed,1664525)+1013904223)>>>0;
      return Math.floor(seed/4294967296*n);
    };
    pick(1); // Spread consecutive catalog numbers over different palettes.
    const palette = palettes[pick(palettes.length)];
    const [ink,sky,tone,red] = palette;
    const definitions = '<defs>'+
      '<linearGradient id="sky" x2="0" y2="1"><stop stop-color="'+ink+'"/><stop offset=".63" stop-color="'+sky+'"/><stop offset="1" stop-color="'+ink+'"/></linearGradient>'+
      '<linearGradient id="gold" x2=".87" y2=".32"><stop stop-color="'+gold+'"/><stop offset=".4" stop-color="'+paper+'"/><stop offset="1" stop-color="'+gold+'"/></linearGradient>'+
      '<pattern id="lines" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><path d="M0 0V5" stroke="'+ink+'" stroke-opacity=".32" stroke-width="2"/></pattern>'+
      '</defs>';
    const skyField = path('M-300 -200H300V200H-300Z','url(#sky)')+
      path(repeat(24,()=>'M'+(pick(572)-286)+' '+(pick(232)-189)+'h1'),'none',paper,3)+
      repeat(6,i=>star((i%2?1:-1)*(167+pick(100)),pick(140)-155,6+pick(12),i%2?gold:paper));
    const sun = circle(0,0,177,'none',gold,1)+circle(0,0,163,'none',paper,2)+
      '<circle r="170" fill="none" stroke="'+gold+'" stroke-width="6" stroke-dasharray="1 8"/>'+
      repeat(8,i=>rotate(i*45,star(0,-170,16,paper)))+
      circle(0,0,149,brass,ink,5)+circle(0,0,147,hatch)+circle(0,0,136,paper,ink,2)+
      '<circle r="114" fill="none" stroke="'+gold+'" stroke-width="40" opacity=".32" stroke-dasharray="1 '+(pick(4)+3)+'"/>';
    const coast = (base, height, fill) => path('M-300 200'+repeat(17,i=>{
      const edge = Math.abs(8-i)/8;
      return 'L'+(i*38-300)+' '+Math.round(base-edge*(height+pick(56)));
    })+'V200Z',fill,ink,2);
    const horizon = coast(162,110,tone)+coast(181,83,ink)+
      path('M-300 150H300V200H-300Z',sky,ink,2)+
      path(repeat(16,i=>'M'+(pick(500)-260)+' '+(154+i*3)+'h'+(24+pick(105))),'none',ink,2)+
      path(repeat(6,i=>'M'+(pick(100)-90)+' '+(153+i*7)+'h'+(24+pick(74))),'none',gold,2)+
      coast(224,70,ink);
    const frame = mirror(path('M-287 -139V-187H-239M-287 139V187H-239','none',gold,2)+
      star(-272,-172,11,paper)+star(-272,172,11,paper));
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600" viewBox="-300 -200 600 400" stroke-linejoin="round" stroke-linecap="round">'+
      definitions+skyField+sun+horizon+emblem(subjectFor(card),palette,pick(1000))+frame+'</svg>';
    return 'data:image/svg+xml,'+encodeURIComponent(svg);
  }
  window.OddAtlasIllustrations = {draw};
})();
