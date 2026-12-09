// The key is stamped into the serial at mint time. Keep issued keys stable.
window.WikiSpecialPrints = (() => {
  const editions = new Map();
  const matches = new Map();
  function register(key, name, subjects = [], month = 0) {
    const definition = {key, name, month};
    editions.set(key, definition);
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
    return options.filter(edition => !edition.month || date.getMonth()+1 === edition.month);
  }
  const full = new Set(window.WikiEditions.full);
  for (const card of window.ODD_CARDS) {
    if (card.id === 'cube' || matches.has(card.id) || matches.has(card.article?.toLowerCase())) full.add(card.id);
  }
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
  return {pool, stamp, edition};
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
      if (['stone','wood','metal','sand','shale','wax','contour','chalk','china','diamond','inside'].includes(style))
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
