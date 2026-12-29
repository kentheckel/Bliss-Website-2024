// The key is stamped into the serial at mint time. Keep issued keys stable.
window.WikiSpecialPrints = (() => {
  const editions = new Map();
  const matches = new Map();
  function register(key, name, subjects = [], month = 0) {
    const definition = {key, name, month};
    editions.set(key, definition);
    addSubjects(definition, subjects);
    return definition;
  }
  function addSubjects(definition, subjects) {
    for (const subject of subjects) {
      const id = subject.toLowerCase();
      if (!matches.has(id)) matches.set(id, new Set());
      matches.get(id).add(definition);
    }
  }

  register('stone','Carved Stone',['moai','sailingstones','ammonite','Granite','Basalt','Marble']);
  register('diamond','Diamond',['Diamond']);
  register('sand','Sandstone',['Sandstone','Great Sphinx of Giza','Petra']);
  register('wood','Woodcut',['greatwave','Woodcut','Woodblock printing','jacquard']);
  register('amber','Amber',['amber','Mosquito','Ant','firefly']);
  register('shale','Fossil Impression',['ammonite','Fern','Shale','Trilobite']);
  register('blueprint','Blueprint',['orrery','funicular','Ferris wheel','Tower Bridge']);
  register('inside','Cutaway',['nautilus','Submarine','Apple','ammonite']);
  register('window','Die-Cut',['discoball','voyager','pennyblack']);
  register('clear','Transparent',['Glass','Quartz','bubblewrap']);
  register('ice','Ice',['curling','Glacier','Iceberg','Snowflake']);
  register('metal','Metal',['paperclip','astrolabe','voyager','Aluminium','Steel']);
  register('glass','Stained Glass',['Stained glass','Chartres Cathedral','Rose window','discoball']);
  register('thread','Embroidered',['jacquard','Embroidery','Bayeux Tapestry','luna']);
  register('sign','Street Sign',['U.S. Route 66','Route 66','Traffic sign','funicular']);
  register('article','Article View',['nautilus','astrolabe','origami','aurora','moai']);
  register('lights','Christmas Lights',['Christmas tree','lighthouse','discoball'],12);
  register('smoke','Cursed',['jackalope','deadletter','Ghost','Curse']);
  register('glow','Bioluminescent',['firefly','Anglerfish','Bioluminescence']);
  register('popup','Pop-Up',['Tower Bridge','origami','hotair']);
  register('contour','Topographic',['sailingstones','Mount Everest','Grand Canyon','Topographic map']);
  register('xray','X-Ray',['coelacanth','nautilus','X-ray','Radiography']);
  register('china','Porcelain',['Porcelain','Pottery','Teapot','fortunecookie']);
  register('mosaic','Mosaic',['Mosaic','discoball','greatwave']);
  register('enamel','Enamel Pin',['luna','firefly','lighthouse','Vitreous enamel']);
  register('chalk','Chalkboard',['chladni','harmonograph','Pythagorean theorem','Pi']);
  register('playing','Playing Card',['jackalope','Playing card','Tarot','Joker (playing card)']);
  register('punch','Punch Card',['jacquard','Punched card','Analytical engine']);
  register('lens','Lenticular',['zoetrope','stereoscope','thaumatrope','Lenticular printing']);
  register('wax','Wax Seal',['deadletter','letterlocking','pennyblack','Sealing wax']);
  // Existing catalog treatments also participate in the Cube's wildcard.
  const keyForName = name => {
    const slug = name.toLowerCase().replace(/[^a-z0-9]/g,'');
    if (slug.length <= 15) return slug;
    let hash=2166136261;
    for (const ch of name) hash=Math.imul(hash^ch.charCodeAt(0),16777619);
    return 'p'+(hash>>>0).toString(36);
  };
  for (const name of new Set([...window.WikiEditions.names, ...window.ODD_CARDS.map(c=>c.featurePrint).filter(Boolean)])) {
    if (![...editions.values()].some(edition => edition.name === name)) register(keyForName(name), name);
  }
  function pool(card, date = new Date()) {
    const options = card.id === 'cube' ? [...editions.values()] :
      [...new Set([...(matches.get(card.id)||[]), ...(matches.get(card.article?.toLowerCase())||[])])];
    return options.filter(edition => !edition.challengeOnly && (!edition.group || !card.campaignFinish) &&
      (!edition.month || date.getMonth()+1 === edition.month));
  }
  const full = new Set(window.WikiEditions.full);
  function includeMatchedCards() {
    for (const card of window.ODD_CARDS) {
      if (card.id === 'cube' || matches.has(card.id) || matches.has(card.article?.toLowerCase())) full.add(card.id);
    }
  }
  // Preserve the printed FA numbers of previously eligible cards before adding stock.
  includeMatchedCards();
  addSubjects(editions.get('wood'), ['Hokusai', 'Wood carving', 'Woodworking', 'Wood', 'Carpentry', 'Bentwood', 'Plywood']);
  addSubjects(editions.get('stone'), ['Rosetta Stone', 'Olmec colossal heads', 'Great Pyramid of Giza', 'Sculpture', 'Acropolis of Athens']);

  // The first subject is the gallery specimen. Only exact article titles or founding
  // card IDs qualify, so namesakes (e.g. Jade Goody or Hugo Weaving) stay out.
  const series = new Map();
  function collection(group, rows) {
    const specimens = rows.map(([key, name, detail, subjects]) => {
      const edition = register(key, name, subjects);
      edition.group = group;
      return {edition, detail, subject: subjects[0]};
    });
    series.set(group, [...(series.get(group) || []), ...specimens]);
  }
  collection('Materials', [
    ['obsidian', 'Obsidian Glass', 'Glossy black volcanic glass with sharp, shell-shaped fractures.', ['Igneous rock', 'Lava', 'Stone Age', 'Aztecs', 'Maya civilization']],
    ['jade', 'Carved Jade', 'Cloudy green stone edged with a polished, bevelled seal.', ['Jade', 'Jadeite', 'Nephrite', 'Olmecs', 'Maya civilization', 'Māori people']],
    ['carpet', 'Tufted Carpet', 'A diamond medallion woven in burgundy and ochre, with a fringed edge.', ['jacquard', 'Carpet', 'Weaving', 'Loom', 'Textile', 'Textile manufacturing', 'Wool', 'Tapestry']],
    ['claytablet', 'Clay Tablet', 'Wedge marks pressed into a rounded slab of terracotta.', ['Cuneiform', 'Epic of Gilgamesh', 'Mesopotamia', 'Babylonia', 'Sumerian language', 'Clay']],
    ['herbarium', 'Pressed Herbarium', 'A paper specimen mount held by two narrow strips of tape.', ['Fern', 'Ginkgo biloba', 'Flower', 'Lichen', 'Lavandula', 'Carl Linnaeus', 'Saffron']],
    ['nacre', 'Mother-of-Pearl', 'Pearlescent shell with rippling bands of rose and pale green.', ['nautilus', 'Oyster', 'Mussel', 'Pearl', 'Mollusca']],
    ['circuit', 'Circuit Board', 'Green solder mask, paired copper traces and gold contact fingers.', ['Printed circuit board', 'Integrated circuit', 'Microprocessor', 'Circuit design', 'Raspberry Pi', 'Arduino', 'Transistor']]
  ]);
  collection('Paper & print', [
    ['endpaper', 'Marbled Endpaper', 'Combed waves of ink inside a clothbound spine.', ['Book', 'Book of Kells', 'Paper', 'History of paper', 'Oxford English Dictionary', 'A Dictionary of the English Language']],
    ['letterpress', 'Letterpress Proof', 'A two-ink proof sheet with crop marks and a registration target.', ['Typography', 'Johannes Gutenberg', 'Printing', 'Garamond', 'Paper']],
    ['checkout', 'Library Checkout Slip', 'Ruled lending paper with a crooked DUE DATE stamp.', ['Library of Congress', 'Library', 'History of libraries', 'New York Public Library', 'Shanghai Library', 'Vatican Library']],
    ['railticket', 'Railway Ticket', 'A punched pasteboard ticket with a detachable numbered stub.', ['funicular', 'Steam locomotive', 'Train', 'Train station', 'Rack railway', 'Flying Scotsman (railway service)', 'Trans-Siberian Railway']],
    ['contact', 'Contact Sheet', 'Four numbered photographic exposures within a film rebate.', ['camera', 'Photographic film', 'Photography', 'Photographic developer', 'Photographic plate', 'History of photography', 'Single-lens reflex camera']],
    ['cel', 'Animation Cel', 'A transparent cel laid over a blue pencil grid, with a punched peg bar.', ['Animation', 'Walt Disney', 'Hayao Miyazaki', 'Cartoon', 'The Walt Disney Company']],
    ['starchart', 'Star Chart', 'A midnight observing chart edged with a graduated right ascension scale.', ['Celestial navigation', 'Astronomy', 'History of astronomy', 'Orion (constellation)', 'Cassiopeia (constellation)', 'Cygnus (constellation)', 'Sirius']]
  ]);
  collection('Animated', [
    ['terminal', 'Digital Terminal', 'A phosphor terminal types the article title at its command prompt.', ['MS-DOS', 'Unix', 'Unix-like', 'Computer programming', 'C (programming language)', 'Programming language']],
    ['vinyl', 'Spinning Record', 'A grooved disc turns beneath a stationary stylus.', ['voyager', 'Phonograph record', 'Phonograph']],
    ['radar', 'Radar Sweep', 'A green sweep circles a fixed range grid and reveals a returning echo.', ['Radar', 'Parabolic antenna', 'Meteorology', 'Antenna (radio)']],
    ['scope', 'Oscilloscope', 'A luminous waveform scrolls across the instrument grid.', ['theremin', 'Oscilloscope', 'Synthesizer', 'Electronic musical instrument', 'Electronic music', 'Wave interference']],
    ['flapboard', 'Split-Flap Board', 'The station board flips between arrivals and departures.', ['Train station', 'Airport', 'Trans-Siberian Railway', 'Korea Train Express', 'London Underground']],
    ['crt', 'CRT Broadcast', 'A rolling scan line passes over a rounded television screen.', ['Cathode-ray tube', 'Television', 'Broadcasting', 'BBC', 'Satellite television', 'Video game console']],
    ['handheld', 'Pocket LCD', 'A pixel sprite hops across a four-shade handheld display.', ['Game Boy', 'Nintendo', 'Tetris', 'Liquid-crystal display', 'Calculator']],
    ['seismo', 'Seismograph', 'A pen trace travels across a roll of pink graph paper.', ['Earthquake', '1755 Lisbon earthquake', '1935 Shinchiku-Taichū earthquake', 'Seismic tomography', 'Earthquake forecasting']],
    ['beacon', 'Lighthouse Beacon', 'A warm beam sweeps out from the lantern over a dark sea.', ['lighthouse', 'Lighthouse', 'Lighthouse of Alexandria', 'Augustin-Jean Fresnel', 'Beacon']],
    ['flipbook', 'Flipbook', 'A bouncing ink dot moves through hand-drawn poses on a stack of pages.', ['Flip book', 'Praxinoscope', 'thaumatrope', 'Chronophotography', 'Eadweard Muybridge', 'Zoopraxiscope', 'Stop motion']]
  ]);
  collection('Foundry', [
    ['guitarcut','Guitar Silhouette','Solve The Lost Guitar in the Archives. One per collection, never in boosters.',['Guitar']],
    ['applecut','Orchard Die-Cut','A lacquered apple with gold seeds. Try pulling Apple from The Orchard.',['Apple']],
    ['prismfoil','Prismatic Glaze','Shifting rainbow reflections in an iridescent ceramic glaze.',['Porcelain','Opal','Iridescence','Stained glass']]
  ]);
  editions.get('guitarcut').challengeOnly=true;
  includeMatchedCards(); // Preserve the numbering of all previously issued Full Art subjects.
  collection('Foundry', [
    ['maple','Curly Maple','A ripple of varnished wood on the violin family. Look for bowed strings in String Theory.',['Violin','Viola','Cello','Double bass']],
  ]);
  includeMatchedCards();
  window.WikiEditions.full = [...full];
  window.WikiEditions.illustrators.push('cube');

  function stamp(serial, card, finish, date = new Date()) {
    if (finish !== 'Full Art' || card.featurePrint || Math.random() >= .78) return serial;
    const choices = pool(card,date);
    if (!choices.length) return serial;
    const cursed = date.getMonth() === 9 && choices.find(edition => edition.key === 'smoke');
    const chosen = cursed && Math.random() < .25 ? cursed : choices[Math.floor(Math.random()*choices.length)];
    return serial + 'z' + chosen.key;
  }
  function edition(serial) {
    return typeof serial === 'string' && serial[20] === 'z' ? editions.get(serial.slice(21)) : undefined;
  }
  return {pool, stamp, edition, series, byKey: key => editions.get(key)};
})();

// Each face is a 3×3 tile grid in an isometric projection.
window.WikiCubeDrawing = function cubeDrawing(style) {
  const palette=['#e75245','#f5c744','#2d73b8','#3c9b73','#f08434','#f4e8c9'];
  const faces=['matrix(1 .52 -1 .52 100 16)','matrix(1 .52 0 1.1 28 53.44)','matrix(1 -.52 0 1.1 100 90.88)'];
  const colors=[[5,1,3,1,5,4,2,0,5],[0,2,0,4,0,5,4,3,1],[2,3,1,2,3,4,0,2,3]];
  const stroke = style==='blueprint' || style==='xray' ? '#dcf9ff' : 'currentColor';
  const parts = faces.map((transform,index)=>{
    const tiles=colors[index].map((color,i)=>{
      const x=(i%3)*24+1.2,y=Math.floor(i/3)*24+1.2;
      let fill=palette[color];
      if (['stone','wood','metal','sand','shale','wax','contour','chalk','china','diamond','inside','obsidian','jade','carpet','claytablet','nacre','circuit'].includes(style))
        fill=['var(--tile-light,#ccb591)','var(--tile-mid,#947657)','var(--tile-dark,#70573f)'][index];
      if (['blueprint','xray','clear'].includes(style)) fill='none';
      if (style === 'inside' && index !== 0 && [1,2,4,5].includes(i)) {
        return '<circle cx="'+(x+11)+'" cy="'+(y+11)+'" r="8" fill="#282530" stroke="#d8ba84"/><path d="M'+x+' '+(y+11)+'h22" stroke="#aeb9b9" stroke-width="5"/>';
      }
      const frozenSlice = style === 'ice' && (index === 0 || i < 3);
      const fracture=style==='glass'?'<path d="M'+x+' '+(y+11)+'l11 -10 3 22 8 -6" fill="none" stroke="#28232b" stroke-width="1.4"/>':'';
      const stitches=style==='thread'?'<path d="M'+(x+2)+' '+(y+18)+'l16 -16m-10 19 13 -13" stroke="#fff8" stroke-width=".9"/>':'';
      const tile = '<rect x="'+x+'" y="'+y+'" width="21.6" height="21.6" rx="2.1" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1.4"/>'+fracture+stitches;
      return frozenSlice ? '<g transform="translate(7 -3)">'+tile+'</g>' : tile;
    }).join('');
    return '<g transform="'+transform+'">'+tiles+'</g>';
  });
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 195" aria-hidden="true">'+parts.join('')+'</svg>';
};
