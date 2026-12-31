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
    return options.filter(edition => !edition.challengeOnly && (!edition.photo || edition.photo.id === card.id) && (!edition.group || !card.campaignFinish) &&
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
    const specimens = rows.map(([key, name, detail, subjects, plate]) => {
      // New plates use the seed word as a permanent serial suffix, independent
      // of the display name. Older prints retain their original (unprefixed) keys.
      const edition = register(plate ? 'wp'+key : key, name, subjects);
      edition.group = group;
      if (plate) Object.assign(edition, {word:key, plate});
      return {edition, detail, subject:subjects[0], subjects:plate ? subjects : undefined};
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
  collection('Die-cut curiosities', [
    ['guitarcut','Guitar Silhouette','The Archives’ Foundry challenge awards a die-cut guitar once per collection. No pack can roll it.',['Guitar']],
    ['applecut','Orchard Die-Cut','An apple-shaped red lacquer print with a leaf and gold embossing. Rare Full Art treatment.',['Apple']],
    ['prismfoil','Prismatic Glaze','Shifting rainbow reflections in an iridescent ceramic glaze.',['Porcelain','Opal','opal','Iridescence','Stained glass']]
  ]);
  editions.get('guitarcut').challengeOnly=true;
  // Mark eligibility after all previous FA numbers have been assigned.
  includeMatchedCards();
  // Keep all previous FA plate numbers stable. New stock is appended in catalog order.
  addSubjects(editions.get('wood'), [
    'Tree', 'Oak', 'Birch', 'Beech', 'Mahogany', 'Walnut', 'Willow', 'Longleaf pine',
    'Cabinetry', 'Furniture', 'Canoe', 'Cello', 'Violin', 'Lute', 'Hockey stick'
  ]);
  addSubjects(editions.get('ice'), [
    'Ice', 'Sea ice', 'Ice shelf', 'Greenland ice sheet', 'Filchner–Ronne Ice Shelf',
    'Permafrost', 'Aletsch Glacier', 'Ice age', 'Antarctica', 'Arctic Ocean', 'North Pole',
    'Icebreaker', 'Ice climbing', 'Ice skating', 'Figure skating', 'Speed skating', 'Bobsleigh',
    'Ice hockey', 'Pond hockey', 'Ice hockey rink', 'Ice resurfacer', 'Hockey puck'
  ]);
  addSubjects(editions.get('glass'), ['Tiffany lamp', 'Oil lamp', 'Fairy lamp', 'Glass', 'Glasses']);
  addSubjects(editions.get('contour'), ['Map', 'Map projection', 'Cartography', 'Himalayas', 'K2', 'Appalachian Mountains']);
  collection('Materials', [
    ['patina', 'Verdigris Copper', 'A riveted copper plate with islands of turquoise patina on the exposed metal.', ['Statue of Liberty', 'Copper', 'Bronze', 'Brass', 'Corrosion', 'Bell', 'Coin', 'The Little Mermaid (statue)']],
    ['leather', 'Tooled Leather', 'Chestnut hide with a scalloped gold tooling pattern and a saddle-stitched border.', ['Leather', 'Boot', 'Handbag', 'Equestrianism', 'Horse racing', 'Boxing', 'American football', 'Rugby football']],
    ['geode', 'Amethyst Geode', 'A broken ring of violet crystal points set in bands of pale agate.', ['Amethyst', 'Quartz', 'Mineralogy', 'Crystal', 'Crystallization', 'Gemstone', 'Igneous rock', 'Sedimentary rock']],
    ['honeycomb', 'Beeswax Comb', 'A sheet of translucent wax with hexagonal cells and pools of golden honey.', ['Western honey bee', 'Bee', 'Honey bee', 'Africanized bee', 'Beehive', 'Beekeeping', 'Honey', 'Wax']],
    ['bamboo', 'Bamboo Slats', 'Split bamboo bound with red cord, with the grain running down each slat.', ['Bamboo', 'Giant panda', 'Pan flute', 'Flute', 'Scaffolding', 'Paper lantern', 'History of paper']],
    ['kintsugi', 'Kintsugi', 'Fine seams of gold join the fragments of a midnight-blue ceramic plate.', ['Ceramic art', 'Pottery', 'Porcelain', 'Ceramic', 'Tea', 'Culture of Japan', 'Japan']],
    ['denim', 'Indigo Denim', 'Faded diagonal twill cut into a pocket with brass rivets and a red tab.', ['Indigo', 'Cotton', 'Trousers', 'Clothing', 'Weaving', 'Dyeing', 'Sewing machine', 'Textile manufacturing']],
    ['papyrus', 'Papyrus', 'Cross-laid reeds, a ragged cut edge and narrow painted bands of lapis and ochre.', ['Papyrus', 'Ancient Egyptian literature', 'Egyptian hieroglyphs', 'Demotic Egyptian script', 'Ancient Egypt', 'Nile', 'Library of Alexandria', 'Dead Sea Scrolls']],
    ['opalglass', 'Opal Doublet', 'A polished oval with flecks of spectral color over a dark backing.', ['Opal', 'Australia', 'New South Wales', 'Light', 'Diffraction', 'Diffraction grating', 'Refraction']],
    ['velvet', 'Theatre Velvet', 'Pleated crimson drapes with gold fringe frame the print like a stage.', ['Stage (theatre)', 'Stagecraft', 'Opera house', 'Opera', 'Ballet', 'Broadway theatre', 'West End theatre', 'Musical theatre', 'Movie theater']]
  ]);
  collection('Animated', [
    ['eclipse', 'Total Eclipse', 'A dark moon crosses a saffron sun, leaving a thin ring of fire at totality.', ['Solar eclipse', 'Eclipse', 'Solar eclipse of April 8, 2024', 'Sun', 'Moon']],
    ['snowglobe', 'Snow Globe', 'Two layers of snow drift through a glass dome above a bank of fresh powder.', ['Snow globe', 'Snowman', 'Winter', 'Snow leopard', 'Polar bear', 'Penguin']],
    ['emberfall', 'Ember Drift', 'Sparks rise in the hot air above a glowing bed of coals.', ['Fireplace', 'Control of fire by early humans', 'Combustion', 'Coal', 'Wildfire', 'Camping']],
    ['porthole', 'Diving Bell', 'A trail of bubbles rises behind a riveted brass porthole.', ['Diving bell', 'Underwater diving', 'Scuba diving', 'Coral reef fish', 'Oceanography', 'Sea turtle']],
    ['tidepool', 'High Tide', 'Two rolling banks of foam cross a print in shades of indigo and turquoise.', ['greatwave', 'Tide', 'Surfing', 'Coast', 'Bondi Beach', 'Ocean current']],
    ['meteors', 'Meteor Shower', 'Twin streaks of starlight race across a violet sky.', ['Meteor shower', 'Meteoroid', 'Meteorite', "Halley's Comet", 'Asteroid belt']],
    ['pendulum', 'Pendulum Clock', 'A polished brass bob swings beneath a fan of engraved tick marks.', ['Pendulum', 'Clock', 'Clockwork', 'Christiaan Huygens', 'Clock tower']],
    ['fireworks', 'Fireworks', 'Peony bursts of gold and pink unfurl in turn against midnight blue.', ['Fireworks', 'New Year', "New Year's Day", 'Chinese New Year', 'Diwali', 'Gunpowder']],
    ['airpost', 'Air Mail', 'A folded paper plane follows a dashed route across a striped air letter.', ['balloonmail', 'pigeonpost', 'Mail', 'Postage stamp', 'Airplane']],
    ['fireflies', 'Firefly Jar', 'Two swarms of tiny golden lights drift and blink inside a glass jar.', ['firefly', 'Bioluminescence', 'Beetle', 'Swamp', 'Summer', 'Night']]
  ]);
  includeMatchedCards();
  // Append after the original plate run to preserve every issued FA number.
  for (const [group, rows] of [
    ['Paper Trail', window.WikiPaperPrints],
    ['Handcrafted', window.WikiTextilePrints],
    ['Into the Wild', window.WikiWildPrints],
    ['After Hours', window.WikiSkyPrints]
  ]) {
    if (rows) collection(group, rows);
  }
  includeMatchedCards();
  // Photographs are prints of their article subject, never Cube wildcards.
  const views=(window.WikiArticlePhotos||[]).filter(photo=>photo.key);
  if (views.length) {
    // The first 412 prints were numbered in catalog order. Keep that run
    // intact, then number new subjects in the order prints are appended.
    // Sibling views share a Full Art number and have individual serial keys.
    const firstRun=new Set(views.slice(0,412).map(photo=>photo.id));
    for(const card of window.ODD_CARDS)if(firstRun.has(card.id))full.add(card.id);
    const group='From the article';
    series.set(group,views.map(photo=>{
      full.add(photo.id);
      const edition=register(photo.key,photo.name,[photo.id]);
      // Later collections stamp v2q…, v3q…, etc. into permanent serials.
      const collection=Number(/^v(\d+)q/.exec(photo.key)?.[1]||1);
      Object.assign(edition,{group,photo,collection});
      return {edition,subject:photo.id,detail:photo.caption};
    }));
  }
  window.WikiEditions.full = [...full];
  window.WikiEditions.illustrators.push('cube');

  // Retain the serial on trades. These prints never roll in retail boosters,
  // including the Cube wildcard, and add no requirements to regular binders.
  for(const [key,name] of Object.entries({
    splinter:'The Splinter', wrongback:'Wrong Back', invisible:'Invisible Ink', reply:'The Reply', twelve:'Last Twelve',
    struck:'Double Struck', deleted:'Deleted Article', salt:'Salt Damage',
    half:'The Other Half', restored:'Reunited', hammer:'Under the Hammer', masterkey:'The Master Key'
  }))Object.assign(register(key,name),{challengeOnly:true,night:true});

  const pressRate = .78;
  // Only a special Cube can take the focused roll. Its overall rarity stays the same.
  function stamp(serial, card, finish, date = new Date(), focus) {
    if (finish !== 'Full Art' || card.featurePrint || Math.random() >= pressRate) return serial;
    let choices = pool(card,date);
    if (card.id === 'cube' && focus && Math.random() < .5) {
      const focused = choices.filter(item => focus.includes(item.key));
      if (focused.length) choices = focused;
    }
    if (!choices.length) return serial;
    const cursed = date.getMonth() === 9 && choices.find(edition => edition.key === 'smoke');
    const chosen = cursed && Math.random() < .25 ? cursed : choices[Math.floor(Math.random()*choices.length)];
    return serial + 'z' + chosen.key;
  }
  function edition(serial) {
    // Keep dated awards outside every stamp pool, even the Cube wildcard.
    if (window.WikiMonthly?.isSerial(serial)) return WikiMonthly.edition(serial.slice(-6));
    return typeof serial === 'string' && serial[20] === 'z' ? editions.get(serial.slice(21)) : undefined;
  }
  function binders() {
    // Use the real stamp pool, including the Cube's wildcard, never color words in a title.
    // The three complete runs include the Cube. The themed books use native subjects only.
    const stock = new Map();
    for (const card of window.ODD_CARDS) {
      if (card.featurePrint || card.campaignFinish || card.campaignCompanion ||
          card.source === 'story' || card.source === 'mastery' || !full.has(card.id)) continue;
      for (const press of pool(card)) {
        if (press.month) continue;
        if (!stock.has(press.key)) stock.set(press.key, []);
        stock.get(press.key).push(card);
      }
    }
    const animated = series.get('Animated').map(row => row.edition.key);
    function book(id, title, dollars, keys, description, wildcard = false) {
      const pockets = new Map();
      for (const key of keys) {
        for (const card of stock.get(key) || []) {
          if (card.id === 'cube' && !wildcard) continue;
          if (!pockets.has(card.id)) pockets.set(card.id, {...card, editionKeys:[]});
          pockets.get(card.id).editionKeys.push(key);
        }
      }
      const cards = [...pockets.values()];
      for (const card of cards) {
        card.editionLabel = card.editionKeys.length === animated.length ? 'Any Animated' :
          card.editionKeys.map(key => editions.get(key).name).join(' or ');
      }
      return {id, rewardKey:'edition:'+id, title, shelf:'Edition binders', edition:true,
        cards, originalSize:cards.length, prizeCents:dollars*100, description};
    }
    return [
      book('wood', 'All Woodcuts', 2500, ['wood'], 'Every Woodcut, from a sheet of Plywood to a carved Rubik’s Cube.', true),
      book('animated', 'All Animated', 10000, animated, 'One print of every subject in the Animated gallery. The Cube can wear any Animated finish.', true),
      book('ice', 'All Ice', 2500, ['ice'], 'Every Ice print, from the Greenland ice sheet to the pond hockey rink.', true),
      book('stone', 'Carved in Time', 1000, ['stone','sand','shale','claytablet'], 'Piece together fossils, clay tablets and monuments carved in stone.'),
      book('gems', 'The Jewel Box', 1250, ['geode','jade','opalglass','diamond'], 'Split a geode, polish an opal and find the lone Diamond.'),
      book('cloth', 'From Loom to Stage', 1000, ['thread','denim','velvet'], 'Follow a thread from embroidered silk to blue denim and theatre velvet.'),
      book('garden', 'The Field Cabinet', 1250, ['honeycomb','bamboo','herbarium'], 'Gather wax cells, bamboo slats and pressed plants for a field collection.'),
      book('metal', 'The Foundry', 1000, ['patina','metal','blueprint','circuit'], 'Trace inventions from blueprints and weathered copper to printed circuits.'),
      book('print', 'The Print Room', 750, ['checkout','letterpress','contact','wax'], 'Proof sheets, film negatives, lending slips and letters sealed in wax.'),
      book('bound', 'The Bookbindery', 1000, ['papyrus','endpaper','leather'], 'Start with papyrus and finish with marbled pages bound in tooled leather.'),
      book('kiln', 'Fire & Glass', 1250, ['kintsugi','glass','obsidian','enamel'], 'Collect volcanic glass, enamel pins, stained windows and gold-mended ceramics.'),
      book('charts', 'The Grand Tour', 1000, ['railticket','contour','starchart'], 'Take a railway ticket, cross the mountains and find your way by the stars.')
    ];
  }
  return {pool, stamp, edition, series, binders, pressRate, byKey:key=>editions.get(key) ||
    (key?.startsWith('month') ? window.WikiMonthly?.edition(key.slice(5)) : undefined)};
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
      if (['stone','wood','metal','sand','shale','wax','contour','chalk','china','diamond','inside','obsidian','jade','carpet','claytablet','nacre','circuit','patina','leather','geode','honeycomb','bamboo','kintsugi','denim','papyrus','opalglass','velvet'].includes(style))
        fill=['var(--tile-light,#ccb591)','var(--tile-mid,#947657)','var(--tile-dark,#70573f)'][index];
      if (['blueprint','xray','clear'].includes(style)) fill='none';
      if (style === 'inside' && index !== 0 && [1,2,4,5].includes(i)) {
        return '<circle cx="'+(x+11)+'" cy="'+(y+11)+'" r="8" fill="#282530" stroke="#d8ba84"/><path d="M'+x+' '+(y+11)+'h22" stroke="#aeb9b9" stroke-width="5"/>';
      }
      const fracture=style==='glass'?'<path d="M'+x+' '+(y+11)+'l11 -10 3 22 8 -6" fill="none" stroke="#28232b" stroke-width="1.4"/>':'';
      const stitches=style==='thread'?'<path d="M'+(x+2)+' '+(y+18)+'l16 -16m-10 19 13 -13" stroke="#fff8" stroke-width=".9"/>':'';
      return '<rect x="'+x+'" y="'+y+'" width="21.6" height="21.6" rx="2.1" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1.4"/>'+fracture+stitches;
    }).join('');
    return '<g transform="'+transform+'">'+tiles+'</g>';
  });
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 195" aria-hidden="true">'+parts.join('')+'</svg>';
};
