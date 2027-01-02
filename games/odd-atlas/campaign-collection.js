(() => {
  'use strict';
  // Print IDs persist forever. The underlying subject is separately keyed by its English page and Wikidata ID.
  // Each row carries chapter, trigger, canonical article, page ID, QID, and an original field note.
  const printRows = [
    [1, "clear", "Pull switch", 2174177, "Q7259393", "A pull on a hanging cord operates an electrical switch."],
    [2, "clear", "Carbon paper", 267441, "Q1748670", "A coated sheet transfers a pressure mark to the page underneath."],
    [3, "clear", "Penny Black", 193260, "Q107701", "The first adhesive postage stamp used for public post bore a portrait of Queen Victoria."],
    [3, "discovery", "Penny Red", 240756, "Q2636946", "The red successor to the Penny Black used another colour for its printed design."],
    [4, "clear", "Catchword", 2083320, "Q899632", "Printers placed a word at the foot of a page to echo the first word on the next one."],
    [5, "clear", "Camera obscura", 48193, "Q183998", "A small opening can project an inverted image onto the opposite wall."],
    [6, "clear", "Cyanotype", 262723, "Q372532", "Exposure to light produces the characteristic blue of a cyanotype print."],
    [6, "discovery", "Anna Atkins", 3329579, "Q264269", "Anna Atkins used cyanotypes to document botanical specimens."],
    [7, "clear", "Sliding puzzle", 2397657, "Q1067889", "Moving one piece changes the empty space available to every other piece."],
    [8, "clear", "Jacquard machine", 16225, "Q1369967", "Punched cards control which threads lift in a Jacquard loom."],
    [9, "clear", "Tally stick", 30872676, "Q933008", "Notches preserve a count; matching halves can witness the same transaction."],
    [9, "discovery", "Wax tablet", 2437567, "Q1428312", "A stylus can inscribe a wax surface that can later be smoothed for reuse."],
    [10, "clear", "Thaumatrope", 1064372, "Q279956", "A spinning two-sided disc brings two pictures together in one impression."],
    [11, "clear", "Palimpsest", 23333, "Q274076", "A reused manuscript may still carry marks left by its earlier text."],
    [12, "clear", "Chirograph", 8796005, "Q1067768", "Parties could authenticate a document by matching its divided parts."],
    [12, "discovery", "Indenture", 536807, "Q17366057", "Matching copies of an agreement could be separated by an irregular cut."],
    [13, "clear", "Tube map", 30268, "Q2014543", "The diagram of London's Underground emphasizes connections between stations."],
    [14, "clear", "Tabula Peutingeriana", 2127650, "Q12767", "A long strip of parchment preserves a schematic of roads across the Roman world."],
    [15, "clear", "Compass rose", 316410, "Q640047", "The points on a compass rose show bearings around a common center."],
    [15, "discovery", "Portolan chart", 5167318, "Q266680", "A network of lines across a portolan chart supports reading maritime courses."],
    [16, "clear", "Tower Bridge", 60646, "Q83125", "Tower Bridge raises two bascules to let river traffic through."],
    [17, "clear", "Seven Bridges of Königsberg", 192753, "Q33100", "An old walking challenge helped inspire the mathematical study of networks."],
    [18, "clear", "Stereoscope", 370753, "Q11723296", "Paired pictures offer slightly different viewpoints to the two eyes."],
    [18, "discovery", "Charles Wheatstone", 79836, "Q156942", "Wheatstone demonstrated the impression of depth produced by different views in each eye."],
    [19, "clear", "Casiquiare canal", 6276, "Q331455", "A natural waterway connects the Orinoco and Amazon river systems."],
    [20, "clear", "T and O map", 1420643, "Q1061420", "A circular medieval world map can divide three lands with a T-shaped design."],
    [21, "clear", "Falkirk Wheel", 424379, "Q99327", "A rotating boat lift connects two Scottish canals."],
    [21, "discovery", "Archimedes' principle", 333420, "Q181404", "The buoyant force on an object equals the weight of the fluid it displaces."],
    [22, "clear", "Variable gauge", 4721358, "Q1133339", "Some railway wheelsets can change spacing to run on different track gauges."],
    [23, "clear", "Möbius strip", 37817, "Q226843", "Following one face of this twisted strip leads onto what once looked like its other face."],
    [24, "clear", "Passing loop", 1742657, "Q784159", "A passing loop lets trains on a single line pass one another."],
    [24, "discovery", "Single-track railway", 3010919, "Q1326900", "Trains travelling in opposite directions may share a single track at different times."],
    [25, "clear", "Leap second", 18472, "Q194230", "An extra second brings civil time into closer alignment with Earth's rotation."],
    [26, "clear", "Shepard tone", 55757, "Q1191396", "Overlapping tones can create an impression of endlessly rising or falling pitch."],
    [27, "clear", "Winter Triangle", 241298, "Q505816", "Three bright stars mark out a familiar winter figure in the northern sky."],
    [27, "discovery", "Procyon", 25006, "Q13034", "Procyon is the brightest star in Canis Minor."],
    [28, "clear", "Phonautograph", 540641, "Q959646", "A vibrating stylus left visible traces of sound on a moving surface."],
    [29, "clear", "Earthrise", 7743380, "Q843864", "A photograph taken from lunar orbit shows Earth rising above the Moon's horizon."],
    [30, "clear", "Tidal locking", 60162, "Q109144", "The Moon rotates once per orbit, keeping nearly the same face toward Earth."],
    [30, "discovery", "Libration", 314494, "Q218673", "Apparent rocking reveals lunar regions beyond the half visible at any one time."],
    [31, "clear", "Change ringing", 159280, "Q461406", "Bells ring in sequences whose order changes from one row to the next."],
    [32, "clear", "Analemma", 82379, "Q484737", "The Sun's position at the same clock time traces a figure eight over the year."],
    [33, "clear", "Voyager Golden Record", 144386, "Q156315", "The Voyager spacecraft carry records with sounds, images and playback instructions."],
    [33, "discovery", "Hydrogen line", 612479, "Q1406191", "A transition in neutral atomic hydrogen produces radiation near 21 centimetres."],
    [34, "clear", "PSR B1919+21", 1000060, "Q1319958", "Regular pulses from this source helped establish the existence of pulsars."],
    [35, "clear", "Binary star", 52713, "Q50053", "Two stars in a binary system orbit a shared center of mass."],
    [36, "clear", "Phonograph cylinder", 125659, "Q691783", "A groove wound around a cylinder can store a recording."],
    [36, "discovery", "Sound recording and reproduction", 2417230, "Q20077126", "Recording captures a changing signal; reproduction converts a stored representation back into sound."],
  ];
  const companionRows = [
    {"title": "Gyotaku", "pageid": 3076489, "qid": "Q580890", "views": 3149, "image": "gyotaku.webp", "artist": "DigiPub / J.G. Wang", "lic": "CC BY-SA 2.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0", "creditUrl": "https://commons.wikimedia.org/wiki/File:Yuta.jpg", "note": "Japanese fish printing records a fish’s outline and the texture of its scales.", "key": "1"},
    {"title": "Brass rubbing", "pageid": 235247, "qid": "Q899425", "views": 809, "image": "brass-rubbing.webp", "artist": "Yahoo12445678", "lic": "CC BY-SA 3.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0", "creditUrl": "https://commons.wikimedia.org/wiki/File:Palmes_Otley.jpg", "note": "A sheet laid over engraved brass can take an impression of the raised surface.", "key": "2"},
    {"title": "Stanhope (optical bijou)", "pageid": 23406183, "qid": "Q7598858", "views": 529, "image": "stanhope-optical-bijou.webp", "artist": "Khu'hamgaba Kitap", "lic": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0", "creditUrl": "https://commons.wikimedia.org/wiki/File:Stanhope_Diagram.png", "note": "A tiny lens in a souvenir reveals a miniature photograph.", "key": "3"},
    {"title": "Uranium glass", "pageid": 984355, "qid": "Q221163", "views": 14164, "image": "uranium-glass.webp", "artist": "Raimond Spekking", "lic": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0", "creditUrl": "https://commons.wikimedia.org/wiki/File:Glass_flacon_under_UV_light-1393.jpg", "note": "Ultraviolet light makes many examples of this glass glow green.", "key": "4"},
    {"title": "Leading lights", "pageid": 491886, "qid": "Q1930418", "views": 354, "image": "leading-lights.webp", "artist": "Charles W. Bash", "lic": "CC BY-SA 3.0", "licenseUrl": "http://creativecommons.org/licenses/by-sa/3.0/", "creditUrl": "https://commons.wikimedia.org/wiki/File:NantucketRangeLites.jpg", "note": "Two navigational marks form a line that indicates a safe course.", "key": "5"},
    {"title": "Tactile paving", "pageid": 6726259, "qid": "Q884259", "views": 2901, "image": "tactile-paving.webp", "artist": "The original uploader was J.smith at English Wikipedia.", "lic": "CC BY-SA 2.5", "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.5", "creditUrl": "https://commons.wikimedia.org/wiki/File:Truncated_domes.jpg", "note": "A textured walking surface conveys information through touch.", "key": "6"},
    {"title": "Two Ocean Pass", "pageid": 5055644, "qid": "Q7859140", "views": 1480, "image": "two-ocean-pass.webp", "artist": "United States Geological Survey", "lic": "Public domain", "licenseUrl": "", "creditUrl": "https://commons.wikimedia.org/wiki/File:Two_Ocean_Pass_USGS_Topo.png", "note": "At this Wyoming divide, water can take routes toward two different oceans.", "key": "7"},
    {"title": "Tärendö River", "pageid": 2969885, "qid": "Q2096369", "views": 41, "image": "tarendo-river.webp", "artist": "Mestos", "lic": "CC BY-SA 3.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0", "creditUrl": "https://commons.wikimedia.org/wiki/File:T%C3%A4r%C3%A4n%C3%B6nv%C3%A4yl%C3%A4,_Norrbotten.jpg", "note": "This river branches from the Torne River and carries water toward the Kalix River.", "key": "8"},
    {"title": "Greenwich Time Signal", "pageid": 241074, "qid": "Q16678666", "views": 2812, "note": "The six BBC pips mark the hour; the final pip is longer than the five before it.", "image": "greenwich-time-signal.svg", "key": "9"},
    {"title": "Speaking clock", "pageid": 615209, "qid": "Q185863", "views": 2989, "image": "speaking-clock.webp", "artist": "ETC Corp", "lic": "CC BY 3.0", "licenseUrl": "https://creativecommons.org/licenses/by/3.0", "creditUrl": "https://commons.wikimedia.org/wiki/File:1937TimeVoice.jpg", "note": "A telephone service speaks the current time to its caller.", "key": "10"},
    {"title": "Moonbow", "pageid": 206464, "qid": "Q717216", "views": 4868, "image": "moonbow.webp", "artist": "Arne-kaiser", "lic": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0", "creditUrl": "https://commons.wikimedia.org/wiki/File:Moonbow,_Kula,_Hawaii..jpg", "note": "Moonlight can make a rainbow in airborne water droplets.", "key": "11"},
    {"title": "Belt of Venus", "pageid": 3983697, "qid": "Q1577599", "views": 2474, "image": "belt-of-venus.webp", "artist": "George7378", "lic": "CC BY-SA 3.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0", "creditUrl": "https://commons.wikimedia.org/wiki/File:Belt_of_venus_from_plane.jpg", "note": "The warm arch near the twilight horizon sits above the rising shadow of Earth.", "key": "12"},
  ];
  const decks = [
    ['Marks Left Behind', [2,3,4,9,11,12], [3,12]],
    ['The Demonstration Bench', [1,5,6,7,8,10], [6,9]],
    ['Ways to Draw a World', [13,14,15,18,20,23], [15,18]],
    ['When Routes Divide', [16,17,19,21,22,24], [21,24]],
    ['The Listening Room', [26,28,31,33,34,36], [33,36]],
    ['Measured Against the Sky', [25,27,29,30,32,35], [27,30]]
  ];
  const chapterRoute = n => '#story/campaign/' + n;
  const binderRoute = '#binder/campaign';
  const archiveSet='oa-story-archive', companionSet='oa-field-companions';
  const editionId = (n, type) => 'oa-' + (type === 'clear' ? 'c' : 'd') + String(n).padStart(2, '0');
  const actFor = n => Math.ceil(n / 12);
  const allCards = window.ODD_CARDS;
  const originalCards = allCards.slice();
  const keyFor = s => String(s || '').normalize('NFKC').replaceAll('_',' ').trim().toLowerCase();
  const byTitle = new Map(originalCards.map(c=>[keyFor(c.article), c]));
  const byQid = new Map(originalCards.filter(c=>c.qid || c.atlas?.qid).map(c=>[keyFor(c.qid || c.atlas.qid), c]));
  const cards = new Map(originalCards.map(c=>[c.id, c]));
  const prints = new Map();
  const companions = [];
  const standardMetadata = new Map();
  const articleAliases = new Map();
  const game = () => window.OddEngine;
  const wiki = title => 'https://en.wikipedia.org/wiki/' + encodeURIComponent(title.replaceAll(' ', '_'));
  const getStandard = (title, qid) => byQid.get(keyFor(qid)) || byTitle.get(keyFor(title));
  const receiptKey = id => 'niGrant-' + id;
  const wrapperKey = act => 'niWrapper' + act;
  const reserve = [
    ['origami','paperclip','lighthouse','lavalamp'],
    ['funicular','aerialtramway','astrolabe','lighthouse'],
    ['theremin','orrery','pulsar','aurora']
  ];
  const tiers = [['Common',2000],['Uncommon',5000],['Notable',10000],['Rare',20000],['Scarce',40000],['Epic',100000],['Mythic',Infinity]];
  const standardSell = [1,2,3,4,6,8,12];
  function add(card) { allCards.push(card); cards.set(card.id,card); }
  window.ODD_SETS.push({id:archiveSet,title:'Story Archive',description:'Protected editions earned in the campaign.'},
    {id:companionSet,title:'Field Companions',description:'Article prints found inside earned act packs.'});
  for (const [n,type,title,pageId,qid,note] of printRows) {
    const original=getStandard(title,qid);
    const id=editionId(n,type);
    const finish=type==='discovery' ? 'Holographic' : n%12===0 ? 'Full Art' : 'Illustrator';
    const card={id,canonicalId:original?.id || qid.toLowerCase(),qid,pageId,article:title,title,number:'S'+id.slice(3).toUpperCase(),
      campaignFinish:finish,campaignChapter:n,campaignTrigger:type,set:archiveSet,source:'story',rarity:'Exclusive',finish:'Archive',
      url:wiki(title),image:'campaign-art/'+type+'-'+String(n).padStart(2,'0')+'.svg',desc:note,printLead:note};
    add(card); prints.set(id,card); articleAliases.set(keyFor(title),qid.toLowerCase());
  }
  for (const entry of companionRows) {
    const known=getStandard(entry.title,entry.qid);
    const tier=tiers.findIndex(([,max])=>entry.views<max)+1;
    let card=known;
    if (!card) {
      card={id:entry.qid.toLowerCase(),canonicalId:entry.qid.toLowerCase(),qid:entry.qid,pageId:entry.pageid,
        title:entry.title,article:entry.title,number:'FC'+String(entry.key).padStart(2,'0'),
        set:companionSet,source:'campaign-companion',campaignCompanion:true,campaignAct:Math.ceil(Number(entry.key)/4),rarity:tiers[tier-1][0],finish:'Standard',
        campaignValue:standardSell[tier-1],readership:entry.views,readershipPeriod:'November 2026 • English Wikipedia',
        image:'campaign-art/'+entry.image,url:wiki(entry.title),printLead:entry.note,desc:entry.note};
      add(card);
    }
    companions.push(card);
    standardMetadata.set(card.id,{...entry,tier,card});
    articleAliases.set(keyFor(entry.title),entry.qid.toLowerCase());
  }

  // Exact edition ownership is used for story seats; the subject key is used for ordinary seats and unique subject counts.
  function subjectKey(card) {
    return keyFor(card.qid || card.atlas?.qid || articleAliases.get(keyFor(card.article)) || card.article || card.id);
  }
  function subjectCount(list, owns) {
    const found=new Set();
    for (const card of list) if (!owns || owns(card.id)) found.add(subjectKey(card));
    return found.size;
  }
  const finishName=f=>f==='Illustrator' ? 'Illustrator Edition' : f;
  const summary=(card,isNew)=>({id:card.id,title:card.title,finish:finishName(card.campaignFinish),isNew,
    cents:card.campaignTrigger==='discovery' ? 0 : card.campaignChapter%12===0 ? 100 : 10,
    packAct:card.campaignTrigger==='clear' && card.campaignChapter%12===0 ? actFor(card.campaignChapter) : null});
  function findPrint(n,type) {
    if (!Number.isInteger(n) || n<1 || n>36 || !['clear','discovery'].includes(type)) return null;
    return prints.get(editionId(n,type)) || null;
  }
  function getReward(n,type) {
    const card=findPrint(n,type);
    return card && game()?.state.story[receiptKey(card.id)] ? summary(card,false) : null;
  }
  function rollIndex(n) {
    if (window.crypto?.getRandomValues) return Math.floor(window.crypto.getRandomValues(new Uint32Array(1))[0]/4294967296*n);
    return Math.floor(Math.random()*n);
  }
  function ordinary(card) {
    return !!card && !card.campaignFinish && !['story','mastery'].includes(card.source) &&
      !card.chartEdition && !(Number(card.atlas?.tier)>7);
  }
  function choosePack(act) {
    const fixed=companions.slice((act-1)*4,act*4), head=prints.get(editionId(act*12,'clear'));
    const used=new Set([...fixed,head].map(subjectKey));
    const first=[];
    for (let n=12*(act-1)+1;n<12*act;n++) {
      const storyCard=prints.get(editionId(n,'clear'));
      const base=getStandard(storyCard.article,storyCard.qid);
      if (ordinary(base) && !used.has(subjectKey(base))) first.push(base);
    }
    const bonus=[];
    function drawFrom(pool) {
      const eligible=pool.filter(ordinary).slice();
      while (bonus.length<2 && eligible.length) {
        const [candidate]=eligible.splice(rollIndex(eligible.length),1);
        if (used.has(subjectKey(candidate))) continue;
        used.add(subjectKey(candidate));bonus.push(candidate);
      }
    }
    drawFrom(first);drawFrom(reserve[act-1].map(id=>cards.get(id)));
    if (bonus.length!==2 || new Set([...fixed,head,...bonus].map(subjectKey)).size!==7) return null;
    const pulls=[...fixed,...bonus];
    for(let i=pulls.length-1;i>0;i--){const j=rollIndex(i+1);[pulls[i],pulls[j]]=[pulls[j],pulls[i]];}
    pulls.push(head);
    return {ticket:'oa-story-act-'+act,act,packType:'oa-campaign-'+act,index:0,torn:false,extracted:false,faceUp:false,
      edge:null,direction:null,filed:false,cards:pulls.map(card=>({id:card.id,finish:card===head?'Archive':'Standard',
        // A grading-enabled engine persists this exact condition when the six ordinary copies are filed.
        condition:rollIndex(1000000),isNew:!game().owned(card.id),isNewFinish:!game().state.collection[card.id]?.[card===head?'Archive':'Standard']}))};
  }
  function grant(n,type,update) {
    const card=findPrint(n,type);
    if (!card) return false;
    return game().campaignTransaction((state,credit)=>{
      const key=receiptKey(card.id);
      if (state.story[key]) {
        if (typeof update==='function') update(state);
        return summary(card,false);
      }
      const result=summary(card,true);
      const wrapper=result.packAct && choosePack(result.packAct);
      if (result.packAct && !wrapper) return false;
      // These four mutations are one native collection snapshot. Re-entering the same scene never produces another physical copy.
      if (!state.collection[card.id]?.Archive) credit(card.id,'Archive');
      state.story[key]=true;
      if(wrapper){
        const head=wrapper.cards.find(p=>p.id===card.id&&p.finish==='Archive');
        if(head){head.condition=state.collection[card.id].prints.Archive[0];head.serial=state.collection[card.id].serials.Archive[0];}
        state.story[wrapperKey(result.packAct)]=wrapper;
      }
      state.wallet.cents=Math.min(Number.MAX_SAFE_INTEGER,state.wallet.cents+result.cents);
      if (typeof update==='function') update(state);
      return result;
    });
  }
  function getPack(act) {return Number.isInteger(act)&&act>=1&&act<=3 ? game().state.story[wrapperKey(act)] || null : null;}
  function advancePack(act,operation,position,edge='top',direction='right') {
    return game().campaignTransaction(state=>{
      const p=state.story[wrapperKey(act)];
      if (!p || p.filed || p.index!==position) return false;
      if (operation==='tear' && !p.torn && ['top','bottom'].includes(edge) && ['left','right'].includes(direction)) Object.assign(p,{torn:true,edge,direction});
      else if (operation==='extract' && p.torn && !p.extracted) p.extracted=true;
      else if (operation==='flip' && p.extracted && !p.faceUp) p.faceUp=true;
      else if (operation==='next' && p.faceUp && p.index<6) p.index++;
      else return false;
      return p;
    });
  }
  function pullSerial(pack,index){
    const pull=pack.cards[index];
    if(pull.serial)return pull.serial;
    if(pull.finish==='Archive')return game().state.collection[pull.id]?.serials?.Archive?.[0];
    return 'arc'+pack.act+String(index)+String(pull.condition||0).padStart(7,'0')+String(pull.id).replace(/[^a-z0-9]/gi,'').toLowerCase().slice(-18);
  }
  function filePack(act) {
    return game().campaignTransaction((state,credit)=>{
      const p=state.story[wrapperKey(act)];
      if (!p || p.filed || !p.faceUp || p.index!==6 || p.cards.length!==7) return false;
      const headId=editionId(act*12,'clear');
      if (!state.story[receiptKey(headId)] || !p.cards.some(c=>c.id===headId && c.finish==='Archive')) return false;
      const standard=p.cards.filter(c=>c.id!==headId);
      if (standard.length!==6 || standard.some(pull=>!ordinary(cards.get(pull.id)) || pull.finish!=='Standard')) return false;
      for (const pull of standard) {
        credit(pull.id,'Standard',pull.condition,false,pullSerial(p,p.cards.indexOf(pull)));
      }
      const filedCards=p.cards.map(pull=>cards.get(pull.id));
      if(window.OddExchange.onFile) window.OddExchange.onFile(state.wallet,p.packType,filedCards);
      else {
        const d=window.OddExchange.roll(state.wallet);
        d.packs++;if(!d.wraps.includes(p.packType))d.wraps.push(p.packType);
        for(const card of filedCards)if(!d.sets.includes(card.set))d.sets.push(card.set);
      }
      state.packsOpened=Math.min(Number.MAX_SAFE_INTEGER,state.packsOpened+1);p.filed=true;
      return p;
    });
  }
  function el(tag,cls='',text) {
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(text!==undefined)node.textContent=text;
    return node;
  }
  function button(label,click,cls='oc-control') {
    const b=el('button',cls,label);b.type='button';b.onclick=click;return b;
  }
  function link(label,href,newTab=false) {
    const a=el('a','oc-link',label);a.href=href;
    if(newTab){a.target='_blank';a.rel='noopener noreferrer';}return a;
  }
  function artwork(card) {
    const img=el('img','oc-art');img.alt='';img.decoding='async';img.draggable=false;
    if(card.source==='catalog')window.OddWorldAtlas.attachImage(img,card);
    else if(card.image)img.src=card.image;
    return img;
  }
  function cardFace(card,opts={}) {
    const face=el('div','ob-card oc-card'+(opts.compact?' oc-compact':''));
    face.dataset.subject=card.id;face.dataset.edition=card.campaignFinish;face.dataset.finish=card.campaignFinish;
    const head=el('div','oc-face-head');
    head.append(el('span','','WikiTCG'),el('span','',card.number));
    const foot=el('div','oc-face-foot');foot.append(el('span','','Story Archive'),el('span','',finishName(card.campaignFinish)));
    const details=el('div','oc-face-body');
    details.append(el('div','oc-face-title ob-card-name',card.title),el('p','oc-face-note',card.printLead));
    const condition=opts.condition??game()?.state.collection[card.id]?.prints?.Archive?.[0];
    const style=window.WikiPrintTreatment(card.id,card.campaignFinish,condition);
    if(style && card.campaignFinish==='Full Art'){
      face.dataset.treatment=style;
      foot.lastElementChild.textContent+=' · '+style;
    }
    if(Number.isInteger(condition))foot.prepend(el('span','ob-float',(condition/1000000).toFixed(6)));
    const panel=el('div','oc-art-panel');
    panel.append(artwork(card));
    face.append(head,panel,details,foot);window.OddBinder?.applyWear(face,card.id,condition);return face;
  }
  function creditLine(card) {
    const p=el('p','oc-credit'),m=standardMetadata.get(card.id);
    if(card.campaignFinish){p.textContent='Original WikiTCG illustration.';return p;}
    if(!m)return null;
    if(!m.creditUrl){p.textContent='Original WikiTCG signal diagram.';return p;}
    p.append(document.createTextNode(m.artist+' · '),link(m.lic,m.licenseUrl || m.creditUrl,true),document.createTextNode(' · '),
      link('Original file',m.creditUrl,true),document.createTextNode(' · Resized for card display.'));
    return p;
  }
  function approvedPreview(cardId,pack) {
    const p=pack && getPack(pack.act);
    return !!p && !p.filed && p.faceUp && p.ticket===pack.ticket && p.cards[p.index]?.id===cardId;
  }
  function inspect(id,api,requestedFinish,opts={}) {
    const card=cards.get(id);
    if(!card || (!game().owned(id) && !approvedPreview(id,opts.campaignPack))) return false;
    if(!card.campaignFinish && !standardMetadata.has(id) && game().owned(id))
      return window.OddBinder.inspect(id,api || game(),requestedFinish,opts);
    const dlg=el('dialog','oc-dialog');
    dlg.setAttribute('aria-label',card.title);
    const close=button('Close',()=>dlg.close());
    const shown=opts.campaignPack?.cards[opts.campaignPack.index];
    const pull=shown?.id===id?shown:null;
    const finish=card.campaignFinish?'Archive':pull?.finish||requestedFinish||'Standard';
    const holding=game().state.collection[id];
    const grades=holding?.prints?.[finish]||[], serials=holding?.serials?.[finish]||[];
    const index=opts.serial?serials.indexOf(opts.serial):opts.condition!=null?grades.indexOf(opts.condition):0;
    const serial=pull?pull.serial:opts.serial||serials[index];
    const condition=pull?pull.condition:opts.condition??grades[index];
    const hero=window.WikiInspectCard.stage({subject:id,finish,grade:condition,serial});
    hero.classList.add('oc-hero');
    const details=el('div','oc-dialog-copy');
    const m=standardMetadata.get(id);
    details.append(el('p','oc-label',card.campaignFinish?'Story Archive · '+finishName(card.campaignFinish):m?'Field companion':'Standard pack printing'),
      el('h2','',card.title),el('p','',card.desc));
    if(m && !card.campaignFinish) details.append(el('p','oc-note',m.views.toLocaleString('en-US')+' English Wikipedia views · November 2026 · '+tiers[m.tier-1][0]+'.'));
    if(card.campaignFinish)details.append(el('p','oc-note',(card.campaignTrigger==='discovery'?'Found during':'Earned by completing')+' chapter '+card.campaignChapter+'. This protected printing stays in your collection.'));
    details.append(window.WikiMarketHistory.prices(card,finish,serial));
    window.WikiMarket.rankList(details,grades,id,finish);
    details.append(link('Read on Wikipedia ↗',card.url,true));
    if(card.campaignFinish) {
      const scene=link('Revisit chapter '+card.campaignChapter,chapterRoute(card.campaignChapter));
      scene.addEventListener('click',()=>dlg.close());details.append(scene);
    }
    const credits=creditLine(card);
    if(credits)details.append(credits);
    else if(card.source==='catalog' && window.OddWorldAtlas?.art) {
      const line=el('p','oc-credit');
      hero.addEventListener('atlas:art-loaded',({detail:asset})=>{
        line.textContent=asset.credit+' · ';
        if(asset.url)line.append(link(asset.license,asset.licenseUrl || asset.url,true),' · ',link('Original file',asset.url,true));
        else line.append(asset.license);
        details.append(line);
      });
    }
    const panel=el('div','oc-dialog-panel');panel.append(hero,details);
    dlg.append(close,panel);document.body.append(dlg);
    const previous=document.activeElement;
    dlg.addEventListener('close',()=>{dlg.remove();if(previous?.isConnected)previous.focus();},{once:true});
    dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close();});
    if(game().owned(id))game().inspected(id);
    dlg.showModal();return true;
  }
  // Notebook display and sale protection must accept the same substitutes.
  const ordinaryBySubject=new Map();
  for(const card of originalCards)if(ordinary(card)){
    const key=subjectKey(card);
    if(!ordinaryBySubject.has(key))ordinaryBySubject.set(key,[]);
    ordinaryBySubject.get(key).push(card);
  }
  function companionOptions(card) {
    return [card,...(ordinaryBySubject.get(subjectKey(card))||[]).filter(c=>c.id!==card.id)];
  }
  function companionPrint(card, owns=game().owned) {
    return companionOptions(card).find(c=>owns(c.id));
  }
  function deckSeats(i) {
    const [,clears,finds]=decks[i];
    const slots=clears.map(n=>prints.get(editionId(n,'clear'))).concat(finds.map(n=>prints.get(editionId(n,'discovery'))));
    return window.OddCatalogBrowser.revisedCards('campaign:'+i,slots.concat(companions.slice(i*2,i*2+2)),cards);
  }
  const rewardDecks=decks.map(([title],i)=>{
    const cards=deckSeats(i);
    return {title,cards,campaign:true,rewardKey:'campaign:'+i,isComplete:()=>deckProgress(i)===cards.length};
  });
  function deckProgress(i,filing=window.WikiFiling.index(game().state)) {
    return filing.count(rewardDecks[i]);
  }
  let activePackCleanup=null;
  function closePackView() {if(activePackCleanup){activePackCleanup();activePackCleanup=null;}}
  function renderPack(host,act) {
    closePackView();const pack=getPack(act);
    if(!pack){render(host);return;}
    const wrap=el('section','oc-collection oc-wrapper'),heading=el('h1','','Act '+act+' pack');
    wrap.append(button('← Story collection',()=>render(host)),heading);
    const art=window.WikiWrappers.cover('campaign-'+act);
    if(pack.filed){
      wrap.append(el('p','oc-note','Seven cards filed. The finale printing was already in your binder.'));
      const list=el('div','oc-list');
      pack.cards.forEach((pull,i)=>{
        const card=cards.get(pull.id),serial=pullSerial(pack,i);
        const held=game().state.collection[pull.id]?.serials?.[pull.finish]?.includes(serial);
        const item=button(card.title+(held?'':' · No longer held'),()=>window.OddBinder.inspect(pull.id,game(),pull.finish,{serial,condition:pull.condition}));
        item.disabled=!held;
        list.append(item);
      });
      wrap.append(list);host.replaceChildren(wrap);return;
    }
    const note=el('p','oc-note', 'Your finale printing is already filed. The other six cards file together after the final reveal.');
    const surface=el('div','oc-pack-surface');
    wrap.append(note,surface);host.replaceChildren(wrap);
    function withSerials(current){
      return {...current,cards:current.cards.map((pull,i)=>({...pull,serial:pullSerial(current,i)}))};
    }
    let visible=withSerials(pack);
    const change=(op,edge,dir)=>{
      const result=advancePack(act,op,visible.index,edge,dir);
      if(result)visible=withSerials(result);return result?visible:result;
    };
    if(!visible.torn){
      activePackCleanup=window.OddTear.mount(surface,{seed:visible.ticket,art,title:'Act '+act+' Archive',
        onTear(edge,dir){if(change('tear',edge,dir))renderPack(host,act);}});
    } else {
      activePackCleanup=window.OddStack.mount(surface,{pack:visible,art,cardFace:window.OddBinder.cardFace,
        onExtract:()=>change('extract'),onFlip:()=>change('flip'),onNext:()=>change('next'),
        onRead:(id,finish)=>inspect(id,game(),finish,{campaignPack:visible}),
        onFile:()=>{if(filePack(act))renderPack(host,act);}});
    }
  }
  function render(host,api=game()) {
    closePackView();
    const state=game().state,main=el('section','oc-collection'),header=el('header','oc-heading');
    const filing=window.WikiFiling.index(state);
    const expanded=[...host.querySelectorAll('.oc-deck')].map(group=>group.open);
    header.append(link('← Collection binder','#binder'),el('h1','','Story collection'));
    const progress=decks.map((_,i)=>deckProgress(i,filing));
    const earned=rewardDecks.map((deck,i)=>!!state.wallet.deckHonors?.[deck.rewardKey] || progress[i]===deck.cards.length);
    const complete=earned.filter(Boolean).length;
    header.append(el('p','oc-subtitle',complete+' of 6 story binders completed'),
      el('p','oc-note','Earn chapter rewards, open an act pack and find the remaining cards in booster packs. A copy fits one binder at a time. Moving it keeps rewards you’ve earned.'));
    main.append(header);
    const shelf=el('div','oc-shelf');
    for(let a=1;a<=3;a++){
      const p=getPack(a);if(!p)continue;
      shelf.append(button(p.filed?'View filed Act '+a+' pack':(p.torn?'Resume':'Open')+' Act '+a+' pack',()=>renderPack(host,a),'oc-pack-button'));
    }
    if(shelf.children.length)main.append(shelf);
    if(complete===6){
      const unlocked=el('aside','oc-title-display');
      unlocked.append(el('strong','','Night Staff'),el('p','','You’ve completed all six story binders.'));
      const choice=state.story.niStaffDisplay!=='night';
      unlocked.dataset.display=choice?'day':'night';
      unlocked.append(button('Display '+(choice?'night':'day')+' side',()=>{
        game().campaignTransaction(s=>{s.story.niStaffDisplay=choice?'night':'day';return true;});
        render(host);
      }));main.append(unlocked);
    }
    const sections=el('div','oc-decks');
    let next=1;
    while(next<36 && state.story['niCleared'+next])next++;
    function chapterSeat(chapter,label) {
      const target=Math.min(next,chapter);
      const verb=target<chapter?'Continue at ':state.story['niCleared'+chapter]?'Revisit ':'Play ';
      const seat=link('',chapterRoute(target));
      seat.className='oc-seat unopened';
      seat.append(el('span','',label),el('strong','',verb+'chapter '+target));
      return seat;
    }
    function seatFor(deck,c){
      const print=filing.slot(deck,c);
      if(print){
        const {subject,finish,serial,grade}=print;
        const seat=button('',()=>window.OddBinder.inspect(subject,api,finish,{serial,condition:grade}),'oc-seat acquired');
        seat.dataset.serial=serial;
        seat.append(artwork(cards.get(subject)),el('span','',c.title),el('small','',cards.get(subject).campaignFinish||finish));
        return seat;
      }
      const copies=filing.candidates(deck,c);
      const find=()=>window.OddCatalogBrowser.showCardRoutes(c,api,window.WikiOpenShop,deck,()=>{
        if(location.hash!==binderRoute)location.hash=binderRoute;
        else render(host,api);
      });
      if(copies.length){
        const homes=copies.map(p=>filing.bySerial.get(p.serial)?.deck).filter(Boolean);
        const loose=homes.length<copies.length;
        const review=()=>window.WikiFilingDialog.open({deck,card:c});
        const seat=button('',c.campaignFinish||c.campaignCompanion?review:find,'oc-seat unopened');
        seat.append(el('span','',c.title));
        if(!loose)seat.append(el('small','',homes.length===1?'Filed in '+homes[0].title:homes.length+' copies filed'));
        seat.append(el('strong','',loose?'File a copy':'Review move'));
        return seat;
      }
      // Keep chapter and companion titles under wraps until the reward is revealed.
      if(c.campaignFinish){
        const n=c.campaignChapter;
        return chapterSeat(n,'Chapter '+n+(c.campaignTrigger==='discovery'?' discovery':' reward'));
      }
      if(c.campaignCompanion){
        const act=c.campaignAct, pack=getPack(act);
        if(!pack)return chapterSeat(act*12,'Act '+act+' companion · chapter '+act*12);
        if(!pack.filed){
          const seat=button('',()=>renderPack(host,act),'oc-seat unopened');
          seat.append(el('span','','Field companion'),el('strong','',(pack.torn?'Resume':'Open')+' Act '+act+' pack'));
          return seat;
        }
      }
      const seat=button('',find,'oc-seat unopened');
      seat.append(el('span','',c.title),el('strong','',c.campaignCompanion?'Find a copy':'Find packs'));
      return seat;
    }
    decks.forEach(([name],i)=>{
      const act=(i>>1)+1;
      const deck=rewardDecks[i];
      const unlock=12*(act-1);
      const opened=act===1 || !!state.story['niCleared'+unlock] || !!getPack(act) || progress[i]>0 || earned[i];
      const group=el('details','oc-deck');group.open=expanded[i]??(opened && i===0);
      const summary=el('summary','');
      summary.append(el('span','oc-label','Act '+act),el('strong','',opened?name:'Sealed binder'),el('span','oc-counter',progress[i]+' / '+deck.cards.length));
      group.append(summary);
      if(opened){
        group.append(el('p','oc-deck-prize',earned[i]?'Reward earned':game().deckRewardLabel(deck)));
        const seats=el('div','oc-seats');
        for(const c of deck.cards)seats.append(seatFor(deck,c));
        group.append(seats);
      } else {
        const note=el('p','oc-deck-prize','Complete chapter '+unlock+' to open this binder. ');
        note.append(link('Continue at chapter '+next,chapterRoute(next)));
        group.append(note);
      }
      sections.append(group);
    });
    main.append(sections,link('Continue story mode','#story/campaign'));
    host.replaceChildren(main);
  }
  window.addEventListener('atlas:filing',()=>{
    const host=document.querySelector('.oc-collection .oc-decks')?.closest('.oc-collection')?.parentElement;
    if(host)render(host);
  });
  window.addEventListener('hashchange',()=>{if(location.hash!==binderRoute)closePackView();});
  window.OACampaignCollection={chapterRoute,creditLine,subjectKey,companionPrint,companionOptions,grant,getReward,getPack,advancePack,filePack,render,renderPack,inspect,cardFace,subjectCount,deckProgress,rewardDecks,
    // These do not expose the title of any unrevealed print in the player-facing UI.
    hasPrint:id=>prints.has(id),closePackView};
})();


