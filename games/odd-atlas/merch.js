// Retail editions and their historical sources. Previously issued stock keeps its original odds.
(function installMerch(window, subjects, features, additions) {
  'use strict';
  const editions = [];
  const editionFor = new Map();
  const membersFor = new Map();
  const physical = window.ODD_PACKS;
  const original = physical.filter(pack => !pack.atlas);
  const historic = physical.filter(pack => pack.atlas);
  const oldName = new Map(historic.map(pack => [pack, pack.title]));
  const named = new Map(historic.map(pack => [pack.title, pack]));
  const eligible = new Map();
  for (const pack of historic) {
    if (pack.title !== 'Top 25 • Issue One') {
      for (const card of pack.articles) eligible.set(card.article, card);
    }
  }
  const poolSets = new Map(historic.map(pack => [pack, new Set(pack.articles)]));
  const allPacks = new Map(physical.map(pack => [pack.id, pack]));
  const averageTier = cards => cards.reduce((sum, card) => sum + card.atlas.tier, 0) / cards.length;
  const tiers = new Map(historic.map(pack => [pack, averageTier(pack.articles)]));
  const slug = title => title.normalize('NFKD').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g,'');
  const sortedCost = (a, b) => a.cost - b.cost || a.seconds - b.seconds || a.id.localeCompare(b.id);
  function offerFor(cards, options) {
    const target = averageTier(cards);
    return [...options].sort((a, b) => Math.abs(tiers.get(a) - target) - Math.abs(tiers.get(b) - target) || sortedCost(a, b))[0];
  }
  function keep(edition, topic, title) {
    edition.title = title;
    edition.merchTopic = topic;
    edition.merchKey = slug(title);
    editionFor.set(edition, edition);
    membersFor.set(edition, []);
    editions.push(edition);
    return edition;
  }
  function register(topic, title, cards, history, possibleOffers) {
    const pool = new Set(cards);
    const match = history.filter(pack => pack.articles.length === pool.size && pack.articles.every(card => pool.has(card))).sort(sortedCost)[0];
    let edition = match;
    if (!edition) {
      const offer = offerFor(cards, possibleOffers);
      edition = {id:'merch-' + slug(title), family:topic, sets:[], atlas:true, price:offer.price,
        cost:offer.cost, seconds:offer.seconds, articles:cards, art:offer.art,
        description:cards.length + ' eligible articles. Seven different subjects per pack.'};
      physical.push(edition);
      allPacks.set(edition.id, edition);
    }
    keep(edition, topic, title);
    for (const pack of history) {
      editionFor.set(pack, edition);
      membersFor.get(edition).push(pack);
    }
  }
  for (const pack of original) {
    keep(pack, 'Original editions', pack.title);
    membersFor.get(pack).push(pack);
  }
  // Every historical focus belongs to one published parent pool. Keep its original
  // object and draw rules for previously mounted or sealed copies.
  const parents = subjects.map(([topic, title, names]) => ({
    topic, title, primary:names.map(name => named.get(name)), variants:[]
  }));
  const home = new Map();
  for (const group of parents) for (const base of group.primary) home.set(base, group);
  for (const old of historic) {
    if (home.has(old)) continue;
    const group = parents.find(candidate => candidate.primary.some(base => base.family === old.family &&
      old.articles.every(card => poolSets.get(base).has(card))));
    if (group) group.variants.push(old);
    else parents.push({topic:old.family, title:oldName.get(old), primary:[old], variants:[]});
  }
  const regularOffers = parents.flatMap(group => group.primary).filter(pack => oldName.get(pack) !== 'Top 25 • Issue One');
  for (const {topic, title, primary, variants} of parents) {
    const pool = new Set(primary.flatMap(pack => pack.articles));
    for (const article of additions[title] || []) pool.add(eligible.get(article));
    register(topic, title, [...pool], [...primary, ...variants], primary);
  }
  for (const [topic, title, names] of features) {
    const cards = names.map(name => eligible.get(name));
    register(topic, title, cards, [], regularOffers);
  }
  const roleThemes=[
    ['Arts & Music','Screen Actors','actor'], ['Arts & Music','Film Directors','filmmaker'],
    ['Arts & Music','Jazz Players','jazz'], ['Arts & Music','Artists at Work','artist'],
    ['People','Lives in Science','scientist'], ['People','Inventors at Work','inventor'],
    ['People','The Writers’ Desk','writer'], ['People','Expeditions','explorer'],
    ['Society','Company Founders','founder_business'], ['People','Sporting Lives','athlete']
  ];
  const memberships={"actor":["Q136209","Q255565","Q173158","Q882","Q62558","Q129429","Q103894","Q93957","Q236129","Q103876","Q56016","Q203819","Q4573","Q106529","Q873","Q94041","Q60068","Q272923","Q55407","Q159178","Q71243","Q16390","Q102462","Q4605","Q6368391","Q43252","Q80966","Q71206","Q347879","Q37001","Q204685","Q104000","Q19155","Q2737","Q241966","Q9570","Q95089","Q433717","Q182580","Q5443","Q55469","Q235103","Q148669","Q125106","Q28054","Q40475","Q4616"],"filmmaker":["Q882","Q56014","Q8006","Q51114","Q44131","Q853","Q2071","Q55260","Q72267","Q56094","Q51545","Q55407","Q55391","Q8873","Q51492","Q160726","Q72579","Q8877","Q51495","Q38222","Q19504","Q51547","Q41148","Q153527","Q7371","Q148669","Q7374","Q51525","Q55431","Q263148"],"jazz":["Q283221","Q93341","Q1779","Q936055","Q104358","Q1768","Q44122","Q110714","Q722599","Q93354","Q465087","Q4030","Q103767"],"artist":["Q102272","Q4724","Q34013","Q297","Q44054","Q200798","Q177692","Q296","Q435509","Q41508","Q34618","Q61071","Q151097","Q164351","Q183528","Q5582","Q5604","Q7836","Q157194","Q82840","Q41264","Q3350235","Q272566","Q5577","Q153965","Q42207","Q271884","Q364187","Q5603","Q159758","Q35548","Q154842","Q30755","Q40599","Q243240","Q5597","Q37693","Q84287","Q60809","Q25328","Q301","Q41406","Q174330","Q44323","Q5600","Q5432","Q160538","Q346988","Q156567","Q28931","Q152384","Q2280558","Q39931","Q33477","Q5589","Q5811","Q5912","Q83155","Q134165","Q104884","Q41554","Q37571","Q212499","Q171128","Q171344","Q238364","Q5599","Q153048"],"scientist":["Q190772","Q9123","Q1043","Q153243","Q187241","Q270085","Q155794","Q43476","Q192927","Q76564","Q93996","Q43027","Q39607","Q170267","Q65989","Q17455","Q76948","Q17714","Q213579","Q127234","Q131733","Q59736","Q83428","Q180619","Q8772","Q36620","Q5333","Q37970","Q997","Q39246","Q172840","Q937","Q48246","Q9095","Q8750","Q43393","Q56189","Q307","Q8753","Q360808","Q184366","Q159430","Q71029","Q169577","Q7186","Q7474","Q171969","Q698925","Q60024","Q6722","Q133747","Q75655","Q310794","Q191026","Q168401","Q122366","Q410","Q78496","Q58978","Q122972","Q60429","Q180217","Q7099","Q715644","Q8963","Q7259","Q41284","Q199654","Q81082","Q11359","Q208858","Q57065","Q93128","Q200101","Q122392","Q12998","Q216723","Q15451","Q187966","Q153224","Q44412","Q151911","Q131721","Q39599","Q132537","Q7251","Q29193","Q58575","Q14277","Q134661","Q206832","Q83163","Q9130","Q7604","Q57075","Q930603","Q1035","Q17457","Q80884","Q47285","Q8814","Q130975","Q1585","Q80956","Q7487","Q298933","Q192688","Q1290","Q538786","Q84296","Q7085","Q40904"],"inventor":["Q454589","Q133544","Q339865","Q133614","Q71004","Q170842","Q280930","Q20882","Q262367","Q9036","Q93182","Q8743","Q192145","Q36488","Q92765","Q75698"],"writer":["Q241248","Q186326","Q47152","Q435056","Q180626","Q767","Q5682","Q107000","Q37060","Q436699","Q79759","Q128460","Q36020","Q5879","Q80095","Q80596","Q72334","Q44403","Q34970","Q6711","Q93343","Q23434","Q160534","Q7724","Q4985","Q334818","Q38757","Q43444","Q271712","Q6882","Q272855","Q41166","Q316568","Q5679","Q892","Q83321","Q314212","Q1398","Q82925","Q535","Q41408","Q180903","Q49074","Q234908","Q39803","Q38337","Q318998","Q180377","Q2992591","Q44233","Q7071","Q10919666","Q44183","Q315362","Q83059","Q188093","Q1403","Q183492","Q45765","Q5686","Q41488","Q179695","Q229226","Q35064","Q42511","Q353935","Q129187","Q43293","Q909","Q134798","Q687","Q178698","Q31073","Q82409","Q47619","Q439204","Q81438","Q23114","Q5878","Q33977","Q40826","Q1402","Q219780","Q19526","Q4352055","Q44306","Q3335","Q82083","Q312458","Q276032","Q37327","Q35610","Q664640","Q39829","Q7245","Q34981","Q191023","Q216904","Q47484","Q173481","Q274334","Q311145","Q184440","Q83158","Q2916247","Q484292","Q493","Q312782","Q170509","Q5676","Q69339","Q43736","Q163366","Q39212","Q7176","Q131333","Q311480","Q155845","Q230299","Q25161","Q384293","Q7199","Q216466","Q9711","Q79025","Q103285","Q123078","Q47087","Q326403","Q38392","Q46706","Q170800","Q4441","Q501","Q18391","Q44519","Q862","Q93354","Q9204","Q1362457","Q41223","Q45546","Q34189","Q34743","Q81960","Q40909","Q33772","Q41502","Q6197","Q30875","Q163079","Q7198","Q302910"],"explorer":["Q7324","Q185974","Q201510","Q7322","Q7333","Q72292","Q296478","Q957543","Q47674","Q42188","Q7321","Q1615","Q2252","Q33817"],"founder_business":["Q57423","Q313721","Q20151","Q65103","Q53944","Q5284","Q19837","Q160278","Q47213","Q170419","Q484265","Q8768","Q223766"],"athlete":["Q555240","Q529207","Q732103","Q381138","Q273842","Q1426","Q229503","Q4886521","Q345004","Q1274732","Q363717","Q36159","Q1189","Q54684","Q358519","Q179051","Q48892","Q83905","Q1835","Q164546","Q52589","Q101942","Q9488","Q4261","Q22102","Q267636","Q167828","Q209518","Q31083","Q12897","Q106298476","Q9424","Q229046","Q1390562","Q482931","Q134183","Q731168","Q31082","Q213812","Q222086","Q17163","Q452291","Q216256","Q36107","Q316706","Q17515","Q231513","Q180748","Q738016","Q927916","Q105550","Q39562","Q52651","Q737645","Q173228","Q41421","Q553321","Q187247","Q271360","Q52620","Q209390","Q721948","Q3275904","Q53390","Q162043","Q615"]};
  const broadNames={'Jazz Players':'Jazz & the Jazz Age','Company Founders':'Business Leaders','Film Directors':'The Filmmakers'};
  for(const [topic,originalTitle,tag] of roleThemes){
    const title=broadNames[originalTitle]||originalTitle;
    const approved=new Set(memberships[tag]);
    const cards=[...eligible.values()].filter(c=>approved.has(c.atlas.qid));
    if(cards.length<7)continue;
    const cover=editions.find(e=>e.merchTopic===topic && e.atlas);
    register(topic,originalTitle,cards,[],regularOffers);
    editions[editions.length-1].title=title;
    editions[editions.length-1].reviewCoverId=cover?.id || 'atlas-313261869da19a50';
    const deck={title,shelf:topic,cards};
    window.OddWorldAtlas.decks.push(deck);
    for(const card of cards){
      const decks=window.OddWorldAtlas.decksById.get(card.id);
      if(decks)decks.push(title);else window.OddWorldAtlas.decksById.set(card.id,[title]);
    }
  }
  const refinedRoles={"Jazz Players":["Q93341","Q1779","Q104358","Q1768","Q44122","Q110714","Q4030","Q103767"],"Film Directors":["Q56014","Q8006","Q51114","Q44131","Q55260","Q56094","Q55391","Q51492","Q51495","Q153527","Q7371","Q7374","Q51525","Q55431"],"Company Founders":["Q53944","Q5284","Q19837","Q8768"]};
  const atlas=window.OddWorldAtlas;
  function addDeck(title,shelf,cards){
    atlas.decks.push({title,shelf,cards});
    for(const card of cards)atlas.decksById.get(card.id).push(title);
  }
  function addWrapper(topic,title,stockName,cards,coverId){
    const pool=cards.filter(card=>eligible.has(card.article));
    if(pool.length<7)return;
    register(topic,stockName,pool,[],regularOffers);
    const pack=editions[editions.length-1];
    pack.title=title;pack.reviewCoverId=coverId||pack.id;
  }
  for(const [title,ids] of Object.entries(refinedRoles)){
    const members=new Set(ids);
    const cards=atlas.cards.filter(card=>members.has(card.atlas.qid));
    const topic=title==='Company Founders'?'Society':'Arts & Music';
    addDeck(title,topic,cards);
    if(cards.length>=7)addWrapper(topic,title,title+' Select',cards);
  }
  const coast=['Jellyfish','Seahorse','Coral','Starfish','Sea urchin','Sea cucumber','Oyster','Scallop','Sea turtle','Crab','Shrimp','Lobster','Mussel','Stingray'];
  const coastCards=coast.map(name=>eligible.get(name));
  if(coastCards.some(card=>!card))throw Error('The Coastal Waters pool is incomplete');
  addDeck('Coastal Waters','Living World',coastCards);
  addWrapper('Living World','Coastal Waters','Coastal Waters',coastCards);
  for(const [title,deck] of [['Raptor Watch','Birds of Prey'],['Mammal Cabinet','Mammal Diversity']]){
    addWrapper('Living World',title,title,atlas.decks.find(d=>d.title===deck).cards);
  }
  // Historical wrappers can still be opened at their original odds.
  const surveyNames={"atlas-f84cca460dece51a":"Literature · Specific works · Volume 2 • Focus","atlas-515d2a542f6b936d":"Literature · Specific works · Volume 3 • Focus","atlas-efb21bf0cbb310da":"Anatomy and morphology · Animal · Volume 2 • Focus","atlas-3050ddc59b991831":"Health, medicine and disease · Morbidity · Volume 2 • Focus","atlas-e0934f253475a55e":"Health, medicine and disease · Morbidity · Volume 3 • Focus","atlas-0a544de1cda10e20":"Living World · Original Survey 1","atlas-1b41b67ca6b19107":"Living World · Original Survey 2","atlas-3a4176b351e6d5ad":"Living World · Original Survey 3","atlas-913ff30117e8beb4":"Living World · Original Survey 4","atlas-3459296d76712f0b":"Living World · Original Survey 5","atlas-81f5ab97da9f30ea":"Living World · Original Survey 6","atlas-6af27a36f545d3c5":"Living World · Original Survey 7","atlas-7aa29a3d9ca07cef":"Living World · Original Survey 8","atlas-b9704ce6c21e301e":"Living World · Original Survey 9","atlas-7db5ae5296849b29":"Living World · Original Survey 10","atlas-78c60e234c83fc79":"Living World · Original Survey 11","atlas-fc5e6686c62610ac":"Living World · Original Survey 12","atlas-7038fc9d1870dab7":"Living World · Original Survey 13","atlas-aa05f78950ca30ad":"Living World · Original Survey 14","atlas-b61bc5e459325ebf":"Organisms · Plants · Volume 2 • Focus","atlas-403bbb9eb59ca569":"Organisms · Plants · Volume 3 • Focus","atlas-8447b1580e959b7e":"Organisms · Plants · Volume 4 • Focus","atlas-5f9b69b85c754477":"Organisms · Plants · Volume 5 • Focus","atlas-98fc630cf89444b1":"Organisms · Plants · Volume 6 • Focus","atlas-1fb37a2fb3c0e469":"Sports and recreation · Sports · Volume 2 • Focus","atlas-5da2f74d3da2087a":"Sports and recreation · Sports · Volume 3 • Focus","atlas-3935aaab473ab7de":"Sports and recreation · Sports · Volume 4 • Focus","atlas-0cad27a64190879d":"Animals · Original Survey 1","atlas-f7af396beb3f2720":"Animals · Original Survey 2","atlas-e12c2e1a5aa52d8e":"Animals · Original Survey 3","atlas-9b9b0183af3744d2":"Artists, musicians, and composers · Original Survey 1","atlas-b57399bd232fe63d":"Artists, musicians, and composers · Original Survey 2","atlas-0e67175be29b9bc0":"Artists, musicians, and composers · Original Survey 3","atlas-2ead94acc312dd9b":"Arts · Original Survey 1","atlas-3eb12bb840d73701":"Arts · Original Survey 2","atlas-36b80f16c2fb8444":"Arts · Original Survey 3","atlas-e27e28d12875c947":"Arts · Original Survey 4","atlas-f5fde9c86dab9092":"Arts · Original Survey 5","atlas-80b9a70385e89456":"Biology, biochemistry, anatomy, and physiology · Original Survey 1","atlas-d688ebba80823b55":"Biology, biochemistry, anatomy, and physiology · Original Survey 2","atlas-ce7003064b6dab9f":"Cities · Original Survey 1","atlas-10bd0e47b3c0ef39":"Cities · Original Survey 2","atlas-7cfe4937f86e004e":"Cities · Original Survey 3","atlas-6bf92268a63b6a54":"Countries and subdivisions · Original Survey 1","atlas-b5eea7da7927f387":"Countries and subdivisions · Original Survey 2","atlas-b90aceb4e3f82116":"Culture · Original Survey 1","atlas-9fd6215c69276f49":"Culture · Original Survey 2","atlas-09945478c6c58259":"Earth science · Original Survey 1","atlas-95a254d353e65ad7":"Earth science · Original Survey 2","atlas-5e669d6c95534f9e":"Entertainers, directors, producers, and screenwriters · Original Survey 1","atlas-f694c02c0d886154":"Entertainers, directors, producers, and screenwriters · Original Survey 2","atlas-690cef48d6e22261":"Entertainers, directors, producers, and screenwriters · Original Survey 3","atlas-503dcd01e26d876c":"Everyday life · Original Survey 1","atlas-d02b475c83777dca":"Everyday life · Original Survey 2","atlas-8661a3875131b5f3":"Health, medicine, and disease · Original Survey 1","atlas-3ad60914216b5b78":"Health, medicine, and disease · Original Survey 2","atlas-a1d54488348599cc":"History · Original Survey 1","atlas-fd99d44cf92349f6":"History · Original Survey 2","atlas-54f1c900bb608b74":"History · Original Survey 3","atlas-425745dcaf2a9fbb":"History · Original Survey 4","atlas-229f01a2fc9f6d58":"Mathematics · Original Survey 1","atlas-4972e6c4ad831d62":"Mathematics · Original Survey 2","atlas-093d80c5999b7040":"Miscellaneous · Original Survey 1","atlas-d0d70accf57f4e58":"Miscellaneous · Original Survey 2","atlas-7e3ea6231851a324":"Philosophers, historians, and social scientists · Original Survey 1","atlas-5387c973b19a4da7":"Philosophers, historians, and social scientists · Original Survey 2","atlas-0114fd39c639f465":"Philosophy and religion · Original Survey 1","atlas-775c0ce1b6700637":"Philosophy and religion · Original Survey 2","atlas-8fcfd82e2dc9fd41":"Physical geography · Original Survey 1","atlas-1022c0b62db5ad7a":"Physical geography · Original Survey 2","atlas-d8f87d17c5dc4332":"Physical geography · Original Survey 3","atlas-d9aa126e485f6dff":"Politicians and leaders · Original Survey 1","atlas-bb483439a9fb72e2":"Politicians and leaders · Original Survey 2","atlas-56f12373f0940395":"Politicians and leaders · Original Survey 3","atlas-c0b36f0da875ad9c":"Politics and economics · Original Survey 1","atlas-49f162f5725dcf31":"Politics and economics · Original Survey 2","atlas-6c77a46c3f3345ad":"Politics and economics · Original Survey 3","atlas-e99654286f4829e8":"Scientists, inventors, and mathematicians · Original Survey 1","atlas-0a046957c321f7ce":"Scientists, inventors, and mathematicians · Original Survey 2","atlas-2cf6391efe676547":"Sports figures · Original Survey 1","atlas-f44f9dfd88122b95":"Sports figures · Original Survey 2","atlas-fefa455b8e4c19db":"Sports, games and recreation · Original Survey 1","atlas-b5788df32f8ee3ac":"Sports, games and recreation · Original Survey 2","atlas-8118e191dcf0cba8":"Technology · Original Survey 1","atlas-ad63b68d21940565":"Technology · Original Survey 2","atlas-7bd09856362b145f":"Technology · Original Survey 3","atlas-42fe81c838d6140a":"Technology · Original Survey 4","atlas-60508567dfdaee28":"Writers and journalists · Original Survey 1","atlas-eac1526c06c18b6c":"Writers and journalists · Original Survey 2","atlas-b1cb613370cfdc76":"Writers and journalists · Original Survey 3","atlas-8f394bde1a82b6d6":"Cities · Americas · Volume 2 • Focus","atlas-14713ce4daeb7d61":"Cities · Asia · Volume 2 • Focus","atlas-7c0703b55b560d4c":"Cities · Asia · Volume 3 • Focus","atlas-225a4ca0393a9a82":"Cities · Asia · Volume 4 • Focus","atlas-dfb330459fc43633":"Physical geography · Bodies of water · Volume 2 • Focus","atlas-11d3a7d0fa9ecd18":"Physical geography · Bodies of water · Volume 3 • Focus","atlas-22ac1f76e7303f35":"Physical geography · Bodies of water · Volume 4 • Focus","atlas-7262bc6ad0f4b69a":"Modern history · Europe · Volume 2 • Focus","atlas-e1464edb023245de":"Post-classical history · Europe · Volume 2 • Focus","atlas-e032eaea2a1e08f1":"Politicians and leaders · Early modern period · Volume 2 • Focus","atlas-c7525b5e9311c8a1":"Politicians and leaders · Modern · Volume 2 • Focus","atlas-2421639e41c2e3df":"Politicians and leaders · Modern · Volume 3 • Focus","atlas-aa232e15c5e5e4c4":"Politicians and leaders · Modern · Volume 4 • Focus","atlas-35c10c71dc9d409f":"Religious figures · Abrahamic religions · Volume 2 • Focus","atlas-89fc836500c310e0":"Writers · Modern · Volume 2 • Focus","atlas-2ab3fb7f036d9339":"Writers · Modern · Volume 3 • Focus","atlas-002f79dc74b3ed7a":"Writers · Modern · Volume 4 • Focus","atlas-81dc3db4e776f79c":"Chemistry · Chemical substances · Volume 2 • Focus","atlas-10b09d111d130f0b":"Chemistry · Chemical substances · Volume 3 • Focus","atlas-1f719f82ca467c35":"Chemistry · Chemical substances · Volume 4 • Focus","atlas-213e01d7ede6f311":"Chemistry · Chemical substances · Volume 5 • Focus","atlas-da84dcfce46c2cb3":"Earth science · Earth · Volume 2 • Focus","atlas-5d286cc94a7b001f":"Earth science · Earth · Volume 3 • Focus","atlas-7203b975bb9a7228":"Language · Specific languages · Volume 2 • Focus"};
  for(const pack of historic){
    if(surveyNames[pack.id] && !editions.includes(pack))pack.title=surveyNames[pack.id];
  }
  const spotlight=[
    ['Midnight Pelagic','Living World',['Jellyfish','Nautilus','Blue whale','Coelacanth','Seahorse','Stingray','Anglerfish','Whale shark','Sperm whale','Sea turtle']],
    ['Around the Sun','Physical sciences',['Saturn','Jupiter','Neptune','Earth','Mars','Venus','Mercury (planet)','Moon','Sun','Solar System']],
    ['Above the Skyline','Arts',['Eiffel Tower','Tokyo Skytree','Leaning Tower of Pisa','Empire State Building']]
  ];
  for(const [title,shelf,names] of spotlight){
    const cards=names.map(name=>window.OddWorldAtlas.cards.find(c=>c.article===name));
    if(cards.some(c=>!c))throw Error('Unknown featured subject');
    window.OddWorldAtlas.decks.push({title,shelf,cards});
    for(const card of cards)window.OddWorldAtlas.decksById.get(card.id).push(title);
  }
  // Keep prior binder sets fixed. New subjects also form one long-term archive.
  const archiveSet='pocket-series-archive', series='Pocket Series';
  const existing=new Map(atlas.cards.map(c=>[c.atlas.qid,c]));
  const byArticle=new Map(atlas.cards.map(c=>[c.article.toLowerCase(),c]));
  let nextNumber=Math.max(...window.ODD_CARDS.map(c=>Number(c.number)||0))+1;
  window.ODD_SETS.push({id:archiveSet,title:'Pocket Series Archive'});
  for(const [title,rows] of [...window.WikiPocketSeries,...window.WikiFamousDecks]){
    const grouping=window.WikiFamousGroups[title];
    const shelf=grouping?'Famous Faces':series;
    const cards=rows.map(([qid,article,page,desc,filename])=>{
      let card=existing.get(qid)||byArticle.get(article.toLowerCase());
      if(card)return card;
      card={id:qid.toLowerCase(),article,title:article,number:nextNumber++,set:archiveSet,
        source:'catalog',rarity:'Tier 4',desc,url:'https://en.wikipedia.org/?curid='+page,image:'assets/chart.svg',
        atlas:{qid,tier:4,saleValue:4,origin:series,category:title,shelf:series,filename}};
      existing.set(qid,card);byArticle.set(article.toLowerCase(),card);
      window.ODD_CARDS.push(card);atlas.cards.push(card);atlas.byId.set(card.id,card);
      return card;
    });
    register(shelf,title,cards,[],regularOffers);
    const pack=editions.at(-1);
    pack.pocketSeries=true;pack.cost=pack.price=75;pack.seconds=1800;
    pack.description='Seven different cards from the '+cards.length+' in '+title+'.';
    const groups=grouping?.groups.map(group=>group.map(qid=>existing.get(qid)||cards[rows.findIndex(row=>row[0]===qid)]));
    const bonus=title==='The Billion-Dollar Aisle'||title==='Rogues’ Gallery'?cards[0]:null;
    if(bonus)bonus.featurePrint=title==='Rogues’ Gallery'?'Double Exposure':'Register Receipt';
    if(title==='One Name')for(const c of cards.slice(0,5))c.featurePrint='Concert Poster';
    if(title==='A Century of Dictatorship')cards[0].featurePrint='Historical Record';
    for(const c of cards)if(c.featurePrint&&!window.WikiEditions.full.includes(c.id))window.WikiEditions.full.push(c.id);
    atlas.decks.push({title,shelf,cards,packId:pack.id,groups,clues:grouping?.clues,bonus});
    for(const card of cards){
      if(!atlas.decksById.has(card.id))atlas.decksById.set(card.id,[]);
      atlas.decksById.get(card.id).push(title);
      if(!atlas.sources.has(card.id))atlas.sources.set(card.id,[]);
      atlas.sources.get(card.id).push(pack);
    }
  }
  // Register article identities before resolving the fixed retail pools and their cross-pack decks.
  function registerSeries(series, shelf, setId, archive, prefix, extension) {
    window.ODD_SETS.push({id:setId, title:archive});
    for (const [qid, article, summary, filename, tier, views, label] of series.subjects) {
      const id = qid.toLowerCase();
      if (atlas.byId.has(id)) continue;
      const url = 'https://en.wikipedia.org/wiki/' + encodeURIComponent(article.replaceAll(' ', '_'));
      const card = {
        id, title:label || article, article, number:nextNumber++, set:setId, source:'catalog',
        desc:summary, url, image:'assets/chart.svg', rarity:'Tier ' + tier,
        atlas:{qid, tier, saleValue:4, filename, origin:shelf, category:shelf, shelf:shelf}
      };
      if (views !== null) {
        card.readership = views;
        card.readershipPeriod = 'December 2–7, 2026 · six-day snapshot';
      }
      window.ODD_CARDS.push(card);
      atlas.cards.push(card);
      atlas.byId.set(id,card);
    }
    const packs = [];
    for (const {slug, title, description, cost, seconds, ids} of series.packs) {
      const articles = ids.map(id => atlas.byId.get(id));
      const pack = {id:prefix + '-' + slug, family:shelf, sets:[], atlas:true, fixedPool:true,
        title, description, price:cost, cost, seconds, articles, art:'assets/packs/press/' + prefix + '-' + slug + extension};
      physical.push(pack);
      allPacks.set(pack.id,pack);
      keep(pack,shelf,title);
      packs.push(pack);
      for (const card of articles) {
        if (!atlas.sources.has(card.id)) atlas.sources.set(card.id,[]);
        atlas.sources.get(card.id).push(pack);
      }
    }
    atlas.shelves.set(shelf,packs);
    for (const [title, prizeCents, description, ids] of series.decks) {
      const cards = ids.map(id => atlas.byId.get(id));
      const members = new Set(cards);
      const wrappers = packs.filter(pack => pack.articles.some(card => members.has(card)));
      atlas.decks.push({title, shelf:shelf, prizeCents, description, cards, wrappers});
      for (const id of ids) {
        if (!atlas.decksById.has(id)) atlas.decksById.set(id,[]);
        atlas.decksById.get(id).push(title);
      }
    }
  }
  registerSeries(window.WikiCabinet, 'Cabinet Editions', 'cabinet-accessions', 'The Complete Cabinet Archive', 'cabinet', '.webp');
  registerSeries(window.WikiWeirdDesk, 'The Weird Desk', 'weird-desk-accessions', 'The Entire Incident File', 'weird', '.svg');
  // Preserve the pre-curation roster only to validate unfinished reveals.
  const shelfName='Women in History', archive='portrait-archive';
  const portraits=[], byName=new Map(editions.map(p=>[p.title,p]));
  const portraitRows=[
  [
    "Women of Science",
    "From the shape of DNA to the motion of galaxies.",
    [
      "Marie Curie",
      "Rosalind Franklin",
      "Ada Lovelace",
      "Lise Meitner",
      "Barbara McClintock",
      "Emmy Noether",
      "Dorothy Hodgkin",
      "Vera Rubin",
      "Rachel Carson",
      "Caroline Herschel",
      "Hypatia",
      "Margaret Mead",
      "Grace Hopper",
      "Marie Tharp",
      "Ada Yonath",
      "Chien-Shiung Wu",
      "Jocelyn Bell Burnell",
      "Tu Youyou",
      "Mary Anning",
      "Katherine Johnson",
      "Jane Goodall",
      "Henrietta Swan Leavitt"
    ],
    [
      "Dorothy Vaughan",
      "Inge Lehmann",
      "Inventors & Scientists",
      "Lives in Science"
    ]
  ],
  [
    "Women Who Changed the World",
    "Campaigners, thinkers and leaders who changed public life.",
    [
      "Rosa Parks",
      "Harriet Tubman",
      "Sojourner Truth",
      "Eleanor Roosevelt",
      "Malala Yousafzai",
      "Wangari Maathai",
      "Florence Nightingale",
      "Emmeline Pankhurst",
      "Susan B. Anthony",
      "Mary Wollstonecraft",
      "Simone de Beauvoir",
      "Frida Kahlo",
      "Anne Frank",
      "Maya Angelou",
      "Helen Keller",
      "Mother Teresa",
      "Clara Barton",
      "Ida B. Wells",
      "Harriet Beecher Stowe",
      "Jane Addams",
      "Rigoberta Menchú",
      "Audre Lorde",
      "Greta Thunberg",
      "Toni Morrison"
    ],
    [
      "Marie Curie",
      "Billie Jean King",
      "Women of Science",
      "Female Sporting Legends"
    ]
  ],
  [
    "Queens & Empresses",
    "Royal courts and sovereign power across centuries.",
    [
      "Cleopatra",
      "Hatshepsut",
      "Elizabeth I",
      "Queen Victoria",
      "Catherine the Great",
      "Wu Zetian",
      "Isabella I of Castile",
      "Maria Theresa",
      "Mary, Queen of Scots",
      "Elizabeth II",
      "Anne, Queen of Great Britain",
      "Mary I of England",
      "Eleanor of Aquitaine",
      "Empress Dowager Cixi",
      "Nefertiti",
      "Boudica",
      "Zenobia",
      "Liliʻuokalani",
      "Nzinga of Ndongo and Matamba",
      "Tamar of Georgia",
      "Empress Matilda"
    ],
    [
      "Christina, Queen of Sweden",
      "Artemisia I of Caria",
      "Rulers & Statespeople",
      "Commanders & Revolutionaries"
    ]
  ],
  [
    "Women of Rock",
    "Amplifiers, anthems and the artists behind them.",
    [
      "Sister Rosetta Tharpe",
      "Joan Jett",
      "Stevie Nicks",
      "Janis Joplin",
      "Tina Turner",
      "Patti Smith",
      "Debbie Harry",
      "Chrissie Hynde",
      "Ann Wilson",
      "Nancy Wilson (rock musician)",
      "Pat Benatar",
      "Suzi Quatro",
      "Kim Gordon",
      "PJ Harvey",
      "Shirley Manson",
      "Dolores O'Riordan",
      "Alanis Morissette",
      "Hayley Williams",
      "Courtney Love",
      "Kathleen Hanna",
      "Karen O",
      "St. Vincent (musician)",
      "Bonnie Raitt"
    ],
    [
      "Aretha Franklin",
      "Juliette Lewis",
      "Women Who Went First",
      "Stage & Screen Stars"
    ]
  ],
  [
    "Female Sporting Legends",
    "Champions from the track, court, slopes and pool.",
    [
      "Serena Williams",
      "Venus Williams",
      "Simone Biles",
      "Billie Jean King",
      "Martina Navratilova",
      "Steffi Graf",
      "Mia Hamm",
      "Marta (footballer)",
      "Wilma Rudolph",
      "Allyson Felix",
      "Florence Griffith Joyner",
      "Jackie Joyner-Kersee",
      "Katie Ledecky",
      "Nadia Comăneci",
      "Lindsey Vonn",
      "Mikaela Shiffrin",
      "Naomi Osaka",
      "Lisa Leslie",
      "Diana Taurasi",
      "Sue Bird",
      "Babe Didrikson Zaharias",
      "Chris Evert",
      "Cathy Freeman",
      "Yuna Kim",
      "Megan Rapinoe"
    ],
    [
      "Gertrude Ederle",
      "Althea Gibson",
      "Women Who Went First",
      "Sporting Greats"
    ]
  ],
  [
    "Women Behind the Camera",
    "Directors, cinematographers and editors who shaped the screen.",
    [
      "Alice Guy-Blaché",
      "Lois Weber",
      "Agnès Varda",
      "Kathryn Bigelow",
      "Jane Campion",
      "Sofia Coppola",
      "Greta Gerwig",
      "Ava DuVernay",
      "Chloé Zhao",
      "Mira Nair",
      "Patty Jenkins",
      "Lina Wertmüller",
      "Julie Dash",
      "Lulu Wang (filmmaker)",
      "Céline Sciamma",
      "Sarah Polley",
      "Lynne Ramsay",
      "Claire Denis",
      "Thelma Schoonmaker",
      "Rachel Morrison",
      "Autumn Durald Arkapaw",
      "Ida Lupino"
    ],
    [
      "Barbra Streisand",
      "Penny Marshall",
      "Stage & Screen Stars",
      "Film Directors"
    ]
  ],
  [
    "Unsung Inventors",
    "The makers behind everyday tools, new materials and computing breakthroughs.",
    [
      "Mary Anderson (inventor)",
      "Josephine Cochrane",
      "Margaret E. Knight",
      "Stephanie Kwolek",
      "Hedy Lamarr",
      "Patricia Bath",
      "Marie Van Brittan Brown",
      "Mary Kenner",
      "Melitta Bentz",
      "Marion Donovan",
      "Bette Nesmith Graham",
      "Ruth Handler",
      "Caresse Crosby",
      "Sarah E. Goode",
      "Maria Beasley",
      "Gladys West",
      "Radia Perlman",
      "Lynn Conway",
      "Erna Schneider Hoover",
      "Valerie Thomas",
      "Beulah Louise Henry"
    ],
    [
      "Grace Hopper",
      "Marian Croak",
      "Women of Science",
      "Inventors at Work"
    ]
  ],
  [
    "Women Who Went First",
    "Milestones in flight, exploration, government and the arts.",
    [
      "Amelia Earhart",
      "Valentina Tereshkova",
      "Sally Ride",
      "Mae Jemison",
      "Junko Tabei",
      "Jeannette Rankin",
      "Sandra Day O'Connor",
      "Shirley Chisholm",
      "Kamala Harris",
      "Vigdís Finnbogadóttir",
      "Sirimavo Bandaranaike",
      "Indira Gandhi",
      "Margaret Thatcher",
      "Ellen Johnson Sirleaf",
      "Elizabeth Blackwell",
      "Bessie Coleman",
      "Jacqueline Cochran",
      "Gertrude Ederle",
      "Hattie McDaniel",
      "Edith Wharton",
      "Selma Lagerlöf",
      "Gwendolyn Brooks",
      "Aretha Franklin",
      "Eileen Collins"
    ],
    [
      "Marie Curie",
      "Kathryn Bigelow",
      "Women of Science",
      "Women Behind the Camera"
    ]
  ]
];
  const lookup=new Map(atlas.cards.map(c=>[c.article,c]));
  window.ODD_SETS.push({id:archive,title:'Portrait Archive'});
  window.WikiPortraitCovers=new Map();
  for(const p of editions)if(p.atlas){
    p.previousArticles=p.articles;
    p.articles=p.articles.slice();
  }
  function subject(article,category){
    if(lookup.has(article))return lookup.get(article);
    const id='her'+slug(article).replaceAll('-','');
    if(atlas.byId.has(id))throw Error('Duplicate portrait '+article);
    const card={id,article,title:article,number:nextNumber++,set:archive,source:'catalog',
      desc:article+' · '+category,image:'assets/chart.svg',rarity:'Tier 4',
      url:'https://en.wikipedia.org/wiki/'+encodeURIComponent(article.replaceAll(' ','_')),
      atlas:{tier:4,saleValue:4,origin:'Portrait Archive',category,shelf:'Portrait Archive'}};
    window.ODD_CARDS.push(card);atlas.cards.push(card);atlas.byId.set(id,card);
    lookup.set(article,card);atlas.sources.set(id,[]);atlas.decksById.set(id,[]);
    return card;
  }
  function include(pack,card){
    if(!pack.articles.includes(card))pack.articles.push(card);
    if(!atlas.sources.has(card.id))atlas.sources.set(card.id,[]);
    if(!atlas.sources.get(card.id).includes(pack))atlas.sources.get(card.id).push(pack);
  }
  for(const [i,[title,description,names]] of portraitRows.entries()){
    let pack=byName.get(title);
    if(!pack){
      pack={id:'portrait-'+i,sets:[],family:shelfName,atlas:true,price:557,cost:557,seconds:600};
      physical.push(pack);allPacks.set(pack.id,pack);keep(pack,shelfName,title);byName.set(title,pack);
    }
    Object.assign(pack,{fixedPool:true,art:'assets/packs/press/her-'+i+'.webp',description,articles:[]});
    for(const name of names)include(pack,subject(name,title));
    portraits.push(pack);window.WikiPortraitCovers.set(title,pack.art);
  }
  atlas.shelves.set(shelfName,portraits);
  for(const [i,[title,description,names,[a,b,first,second]]] of portraitRows.entries()){
    const cards=portraits[i].articles.slice(), wrappers=[portraits[i],byName.get(first),byName.get(second)];
    for(const [j,name] of [a,b].entries()){
      const card=subject(name,title);
      include(wrappers[j+1],card);cards.push(card);
    }
    atlas.decks.push({title,shelf:shelfName,description,cards,wrappers});
  }
  for(const [title,roster] of [
    ['Inventors & Scientists','Chien-Shiung Wu|Jocelyn Bell Burnell|Tu Youyou|Mary Anning|Katherine Johnson|Jane Goodall|Henrietta Swan Leavitt|Sophie Germain|Mary Somerville'],
    ['Lives in Science','Chien-Shiung Wu|Jocelyn Bell Burnell|Tu Youyou|Katherine Johnson|Henrietta Swan Leavitt|Sofia Kovalevskaya|Maryam Mirzakhani|Cecilia Payne-Gaposchkin|Alice Ball'],
    ['Rulers & Statespeople','Elizabeth I|Wu Zetian|Isabella I of Castile|Maria Theresa|Liliʻuokalani|Nzinga of Ndongo and Matamba|Tamar of Georgia'],
    ['Musicians & Artists','Sister Rosetta Tharpe|Joan Jett|Stevie Nicks|Patti Smith|Debbie Harry|Chrissie Hynde|Suzi Quatro|Kim Gordon|PJ Harvey|Shirley Manson|Hayley Williams|Kathleen Hanna'],
    ['Sporting Greats','Serena Williams|Venus Williams|Simone Biles|Mia Hamm|Marta (footballer)|Wilma Rudolph|Allyson Felix|Katie Ledecky|Lindsey Vonn|Naomi Osaka|Lisa Leslie|Diana Taurasi|Sue Bird|Yuna Kim'],
    ['Sporting Lives','Simone Biles|Billie Jean King|Martina Navratilova|Mia Hamm|Allyson Felix|Florence Griffith Joyner|Jackie Joyner-Kersee|Nadia Comăneci|Mikaela Shiffrin|Chris Evert|Cathy Freeman|Althea Gibson|Alice Coachman|Fanny Blankers-Koen'],
    ['Court Champions','Venus Williams|Martina Navratilova|Naomi Osaka|Lisa Leslie|Diana Taurasi|Sue Bird|Chris Evert'],
    ['Legends of the Pitch','Mia Hamm|Marta (footballer)|Megan Rapinoe'],
    ['Behind the Camera','Alice Guy-Blaché|Lois Weber|Agnès Varda|Kathryn Bigelow|Jane Campion|Sofia Coppola|Greta Gerwig|Ava DuVernay|Chloé Zhao|Mira Nair|Thelma Schoonmaker|Rachel Morrison|Autumn Durald Arkapaw'],
    ['The Filmmakers','Alice Guy-Blaché|Lois Weber|Agnès Varda|Sofia Coppola|Greta Gerwig|Ava DuVernay|Chloé Zhao|Patty Jenkins|Lina Wertmüller|Julie Dash|Maya Deren'],
    ['Film Directors','Alice Guy-Blaché|Agnès Varda|Kathryn Bigelow|Jane Campion|Greta Gerwig|Ava DuVernay|Mira Nair|Lina Wertmüller'],
    ['Inventors at Work','Mary Anderson (inventor)|Josephine Cochrane|Margaret E. Knight|Stephanie Kwolek|Hedy Lamarr|Patricia Bath|Marie Van Brittan Brown|Mary Kenner|Melitta Bentz|Marion Donovan|Bette Nesmith Graham'],
    ['Explorers & Travelers','Amelia Earhart|Valentina Tereshkova|Sally Ride|Mae Jemison|Junko Tabei|Bessie Coleman|Jacqueline Cochran'],
    ['Writers & Reporters','Mary Wollstonecraft|Simone de Beauvoir|Anne Frank|Maya Angelou|Ida B. Wells|Harriet Beecher Stowe|Audre Lorde|Toni Morrison'],
    ['Jazz Players','Mary Lou Williams|Melba Liston|Shirley Horn|Nina Simone|John Coltrane|Dizzy Gillespie|Thelonious Monk|Sarah Vaughan'],
    ['The Jazz Room','Alice Coltrane|Esperanza Spalding|Herbie Hancock|Count Basie'],
    ['Jazz & the Jazz Age','Bessie Smith|Ma Rainey|Jelly Roll Morton'],
    ['The Writers’ Desk','Octavia E. Butler|Ursula K. Le Guin|Zora Neale Hurston|Chimamanda Ngozi Adichie'],
    ['Expeditions','Isabella Bird|Nellie Bly|Alexandra David-Néel'],
    ['Artists at Work',"Georgia O'Keeffe|Artemisia Gentileschi|Yayoi Kusama"],
    ['Business Leaders','Madam C. J. Walker|Anita Roddick|Sara Blakely']
  ])for(const name of roster.split('|'))include(byName.get(title),subject(name,title));
  const science=byName.get('Lives in Science');
  science.articles=science.articles.filter(c=>c.title!=='Chladni Figures');
  for(const p of editions)if(p.previousArticles && p.previousArticles.length!==p.articles.length && !p.fixedPool)
    p.description=p.articles.length+' possible subjects. Seven different cards per pack.';

  // Curator's first weekly issue. Reuses established article identities and rarity weights.
  for (const [id,title,topic,cost,seconds,description,names] of [
    ['weekly-string-theory','String Theory','Arts & Music',189,600,'A cabinet of real musical instruments: strings, reeds, brass and keys.',[
      'Guitar','Electric guitar','Bass guitar','Violin','Lute','Sitar','Harp','Piano','Synthesizer','Accordion','Saxophone','Trumpet','Clarinet','Trombone','Flute','Oboe','Cello','Double bass','Tuba','Drum','Musical instrument','String instrument','Percussion instrument']],
    ['weekly-orchard','The Orchard','Living World',279,1200,'An illustrated fruit stand, from apples to avocados.',[
      'Apple','Cherry','Pear','Orange (fruit)','Banana','Peach','Mango','Strawberry','Watermelon','Pomegranate','Coconut','Lemon','Plum','Apricot','Avocado']]
  ]) {
    const articles=names.map(name=>lookup.get(name));
    if(articles.some(c=>!c)||new Set(articles).size!==names.length)throw Error('Invalid weekly booster: '+id);
    const pack={id,title,family:topic,sets:[],atlas:true,fixedPool:true,weeklyIssue:true,price:cost,cost,seconds,description,articles,
      art:'assets/packs/press/'+id+'.svg'};
    physical.push(pack);allPacks.set(id,pack);keep(pack,topic,title);
    for(const card of articles)include(pack,card);
  }

  // A visitor carries a different case on Monday at 00:00 UTC. Every answer
  // is a real article in the prize pack. A return visit brings a second clue.
  const visits=[
    ['The instrument case',['weekly-string-theory','atlas-7cbbd18005e96b19','portrait-3'],[
      ['I have a keyboard, but I breathe through bellows. What am I?', 'Accordion','Piano','Synthesizer'],
      ['I look like a giant violin. A jazz player might pluck me standing up.', 'Double bass','Harp','Cello']
    ]],
    ['The orchard cart',['weekly-orchard','atlas-aed0cacdaeef2fb1','atlas-082b26444a40433b'],[
      ['Crack my crown open and you’ll find a crowd of ruby seeds.', 'Pomegranate','Cherry','Strawberry'],
      ['One big pit, buttery green flesh. Mash me into guacamole.', 'Avocado','Pear','Mango']
    ]],
    ['The observatory van',['atlas-9e39fe9a65d47826','merch-stars-galaxies','merch-moonwalkers-and-crews'],[
      ['My name sounds like a planet. I lifted Apollo crews toward the Moon.', 'Saturn V','Space Shuttle','Mir'],
      ['I launched inside a shuttle. Astronauts fixed my blurry vision in orbit.', 'Hubble Space Telescope','Space station','Space capsule']
    ]],
    ['The midnight dive',['atlas-ae63a8ffc9603997','merch-reef-open-ocean','merch-coastal-waters'],[
      ['My bite leaves round plugs missing from much larger animals. Who am I?', 'Cookiecutter shark','Lanternfish','Atolla jellyfish'],
      ['I’m a dark valley in the Pacific. Challenger Deep is my lowest point.', 'Mariana Trench','Weddell Sea','Elephant Island']
    ]]
  ];
  function visitor(day){
    const start=day-(day+3)%7;
    const issue=(start-Date.UTC(2026,11,28)/86400000)/7;
    const wrap=(n,len)=>(n%len+len)%len;
    const [title,ids,puzzles]=visits[wrap(issue,visits.length)];
    const [clue,answer,...others]=puzzles[wrap(Math.floor(issue/visits.length),puzzles.length)];
    const choices=others.slice();
    choices.splice(wrap(issue+1,choices.length+1),0,answer);
    return {start,title,clue,answer,choices,picks:ids.map(id=>allPacks.get(id))};
  }

  function resolve(pack) {
    const stored = typeof pack === 'string' ? allPacks.get(pack) : allPacks.get(pack?.id);
    return editionFor.get(stored) || null;
  }
  window.OddMerch = {
    editions, canonical:resolve, visitor,
    topic:pack => resolve(pack)?.merchTopic || '',
    members:pack => membersFor.get(resolve(pack)) || []
  };
})(window, [
  ["Arts & Music","Architecture & Landmarks",["Arts / Architecture","Arts / Cultural venues"]],
  ["Arts & Music","Fictional Characters",["Arts / Fictional characters"]],
  ["Arts & Music","Books That Shaped the World",["Arts / Literature"]],
  ["Arts & Music","Photography & Moving Images",["Arts / Modern visual arts"]],
  ["Arts & Music","Music Around the World",["Arts / Music"]],
  ["Arts & Music","Stage & Performance",["Arts / Performing arts"]],
  ["Arts & Music","The Art Museum",["Arts / Visual arts","Field guides / Arts"]],
  ["Living World","Inside the Body",["Biological and health sciences / Anatomy and morphology","Biological and health sciences / Biological processes and physiology","Field guides / Biology, biochemistry, anatomy, and physiology"]],
  ["Living World","Cells, Genes & Molecules",["Biological and health sciences / Biochemistry and molecular biology","Biological and health sciences / Cell biology"]],
  ["Living World","The Living World",["Biological and health sciences / Basics","Biological and health sciences / Organisms"]],
  ["Living World","Ecosystems",["Biological and health sciences / Ecology"]],
  ["Living World","Animal Kingdom",["Biological and health sciences / Zoology","Field guides / Animals"]],
  ["Living World","Botanical Cabinet",["Field guides / Plants, fungi, and other organisms"]],
  ["Science","Medicine & Health",["Biological and health sciences / Health, medicine and disease","Field guides / Health, medicine, and disease","Technology / Medical technology"]],
  ["Science","Stars & Galaxies",["Physical sciences / Astronomy","Field guides / Astronomy"]],
  ["Science","The Elements",["Physical sciences / Chemistry","Field guides / Chemistry"]],
  ["Science","Planet Earth",["Physical sciences / Earth science","Field guides / Earth science"]],
  ["Science","Forces of Nature",["Physical sciences / Physics","Field guides / Physics"]],
  ["Science","How We Measure",["Physical sciences / Measurement","Physical sciences / Basics","Field guides / Basics and measurement"]],
  ["Everyday Life","Fashion & Fabric",["Everyday life / Clothing and fashion","Technology / Textiles"]],
  ["Everyday Life","Food & Drink",["Everyday life / Cooking, food and drink"]],
  ["Everyday Life","Family & Growing Up",["Everyday life / Family and kinship","Everyday life / Stages of life"]],
  ["Everyday Life","Life at Home",["Everyday life / Household items","Field guides / Everyday life"]],
  ["Everyday Life","Gender & Sexuality",["Everyday life / Sexuality and gender"]],
  ["Everyday Life","Sports & Games",["Everyday life / Sports and recreation","Field guides / Sports, games and recreation"]],
  ["World Atlas","Cities of the World",["Geography / Cities","Field guides / Cities"]],
  ["World Atlas","Nations & Regions",["Geography / Countries","Geography / Regions and country subdivisions","Field guides / Countries and subdivisions"]],
  ["World Atlas","Wild Places",["Geography / Parks and preserves"]],
  ["World Atlas","Mountains, Rivers & Maps",["Geography / Physical geography","Geography / Basics","Field guides / Physical geography"]],
  ["History","Before Written History",["History / Prehistory"]],
  ["History","The Ancient World",["History / Ancient history","History / Historical cities"]],
  ["History","The Medieval World",["History / Post-classical history"]],
  ["History","The Early Modern World",["History / Early modern history"]],
  ["History","The Modern World",["History / Modern history"]],
  ["History","World Histories",["History / History by continent and region","History / History by country","Field guides / History"]],
  ["History","The Historian’s Desk",["History / Auxiliary historical sciences","History / History by subject matter"]],
  ["Mathematics","Numbers & Algebra",["Mathematics / Algebra","Mathematics / Basics"]],
  ["Mathematics","Infinity & Change",["Mathematics / Calculus and analysis"]],
  ["Mathematics","Patterns & Proofs",["Mathematics / Discrete mathematics","Mathematics / Other","Field guides / Mathematics"]],
  ["Mathematics","Shape & Space",["Mathematics / Geometry"]],
  ["Mathematics","Chance & Statistics",["Mathematics / Statistics and probability"]],
  ["People","Business Empires",["People / Businesspeople"]],
  ["People","Behind the Camera",["People / Directors, producers and screenwriters"]],
  ["People","Stage & Screen Stars",["People / Entertainers","Field guides / Entertainers, directors, producers, and screenwriters"]],
  ["People","Explorers & Travelers",["People / Explorers"]],
  ["People","Writers & Reporters",["People / Writers","People / Journalists","Field guides / Writers and journalists"]],
  ["People","Commanders & Revolutionaries",["People / Military leaders and theorists","Field guides / Military personnel, revolutionaries, and activists"]],
  ["People","Musicians & Artists",["People / Musicians and composers","People / Visual artists","Field guides / Artists, musicians, and composers"]],
  ["People","Thinkers & Historians",["People / Philosophers, historians, political and social scientists","Field guides / Philosophers, historians, and social scientists"]],
  ["People","Rulers & Statespeople",["People / Politicians and leaders","Field guides / Politicians and leaders"]],
  ["People","Lives of Faith",["People / Religious figures","Field guides / Religious figures"]],
  ["People","Inventors & Scientists",["People / Scientists, inventors and mathematicians","Field guides / Scientists, inventors, and mathematicians"]],
  ["People","Sporting Greats",["People / Sports figures","Field guides / Sports figures"]],
  ["People","Lives in the Headlines",["Field guides / Miscellaneous"]],
  ["Faith & Ideas","Abrahamic Traditions",["Philosophy and religion / Abrahamic religions"]],
  ["Faith & Ideas","Eastern Traditions",["Philosophy and religion / Eastern religions"]],
  ["Faith & Ideas","Gods & Legends",["Philosophy and religion / Mythology"]],
  ["Faith & Ideas","Belief & Ritual",["Philosophy and religion / Other religions","Philosophy and religion / Religion and spirituality"]],
  ["Faith & Ideas","Philosophy & Belief",["Philosophy and religion / Philosophy","Field guides / Philosophy and religion"]],
  ["Society","Money & Power",["Society and social sciences / Business and economics","Field guides / Politics and economics"]],
  ["Society","Cultures & Communities",["Society and social sciences / Culture","Society and social sciences / Ethnology","Field guides / Culture"]],
  ["Society","Classrooms & Learning",["Society and social sciences / Education"]],
  ["Society","Diplomacy & Government",["Society and social sciences / International organizations","Society and social sciences / Politics and government"]],
  ["Society","Languages of the World",["Society and social sciences / Language"]],
  ["Society","Courts & Codes",["Society and social sciences / Law"]],
  ["Society","Press & Broadcasting",["Society and social sciences / Mass media"]],
  ["Society","Mind & Behavior",["Society and social sciences / Psychology"]],
  ["Society","Society in Focus",["Society and social sciences / Society","Society and social sciences / Sociology","Field guides / Social studies"]],
  ["Society","War & Defense",["Society and social sciences / War and military","Technology / Military technology"]],
  ["Technology","Farms & Harvests",["Technology / Agriculture"]],
  ["Technology","Computers & Circuits",["Technology / Computing and information technology","Technology / Electronics"]],
  ["Technology","Engineering & Invention",["Technology / Engineering","Field guides / Technology"]],
  ["Technology","Machines & Industry",["Technology / Industry","Technology / Machinery and tools"]],
  ["Technology","Building a City",["Technology / Infrastructure"]],
  ["Technology","Signals & Screens",["Technology / Media and communication","Technology / Optical technology"]],
  ["Technology","Getting There",["Technology / Navigation and timekeeping","Technology / Transportation"]],
  ["Technology","Spaceflight",["Technology / Space"]],
  ["Oddities","Mechanical Wonders",["Impossible Machines"]],
  ["Oddities","Image & Sound Archives",["Captured in Time"]],
  ["Oddities","Midnight Archive",["Midnight Archive"]],
  ["Oddities","The Midnight Ocean",["Midnight Ocean"]],
  ["Oddities","Off the Map",["Off the Map"]],
  ["Oddities","Messages Across Time",["Messages Across Time"]],
  ["Top 25","Top 25 • Issue One",["Top 25 • Issue One"]]
], [
  ["Everyday Life","Game Night",["Crossword","Jigsaw puzzle","Chess","Go (game)","Scrabble","Mahjong","Rubik's Cube","Board game","Dominoes","Xiangqi","Shogi","Contract bridge","Pinball","Card game","Uno (card game)","Carom billiards","Poker","Blackjack","Puzzle"]],
  ["Everyday Life","On Thin Ice",["Ice hockey","Figure skating","Ice skating","Bandy","Speed skating","Curling","Luge","Bobsleigh","Winter Olympic Games","Wayne Gretzky","Tim Horton","National Hockey League","Bonnie Blair","Eric Heiden","Bobby Hull","Herb Brooks","Joel Quenneville","Ray Bourque","Ole Einar Bjørndalen","Marit Bjørgen","Ingemar Stenmark"]],
  ["Living World","Birdwatcher's Field Guide",["Peregrine falcon","Mallard","Shoebill","Lyrebird","Turaco","Grouse","Bustard","Bulbul","Sunbird","Wren","Passerine","Frigatebird","Honeyguide","Parrot","Tinamou","Bird","Rhea (bird)","River kingfisher","Golden eagle","Flamingo","Emu"]],
  ["Living World","From Pooch to Panther",["Retriever","Cat","Siamese cat","Fox","Lion","Tiger","Coyote","Leopard","Cheetah","Cougar","Lynx","Canidae","Felidae","Snow leopard"]],
  ["Living World","Reef & Open Ocean",["Anglerfish","Nurse shark","Seahorse","Sawfish","Eel","Whale shark","Great white shark","Stingray","Blue whale","Sperm whale","Hammerhead shark","Nautilus","Coelacanth","Lanternfish","Cookiecutter shark","Stoplight loosejaw","Atolla jellyfish"]],
  ["Arts & Music","Synths, Strings & Keys",["Electric guitar","Synthesizer","Piano","Flute","Clarinet","Trumpet","Trombone","Percussion instrument","Oboe","Cello","Bassoon","Accordion","Theremin","Saxophone","Bass guitar","Guitar","Double bass","Pipe organ","Tuba","Sitar","Harpsichord","Viola","Drum"]],
  ["Technology","Founding the Web",["World Wide Web","Internet","Web browser","HTML","YouTube","Google","Facebook","Social media","Blog","Computer network","E-commerce","Internet protocol suite","JavaScript","Email","Wikipedia","Social network"]],
  ["Arts & Music","How Movies Move",["Thaumatrope","Kinetoscope","Chronophotography","Shadow play","Stereoscope","Camera obscura","Phonograph cylinder","Animation","Film","Cinematography","Eadweard Muybridge","Television","History of film","Photography","Photographic film","Video camera","Silent film"]],
  ["People","Legends of the Pitch",["Mia Hamm","Pelé","Diego Maradona","Lionel Messi","Cristiano Ronaldo","Gianluigi Buffon","Zinedine Zidane","George Best","Lev Yashin","Didier Drogba","Ferenc Puskás","Eusébio","Johan Cruyff","Franz Beckenbauer","Michel Platini","Ronaldo (Brazilian footballer)","Alfredo Di Stéfano"]],
  ["Arts & Music","The Animation Studio",["Animation","Cartoon","Flip book","Thaumatrope","Hayao Miyazaki","Walt Disney","Matt Groening","Osamu Tezuka","Mickey Mouse","Donald Duck","Looney Tunes","The Walt Disney Company","Cartoon Network","The Simpsons"]],
  ["People","Women of Science",["Marie Curie","Rosalind Franklin","Ada Lovelace","Lise Meitner","Barbara McClintock","Emmy Noether","Dorothy Hodgkin","Vera Rubin","Rachel Carson","Caroline Herschel","Hypatia","Margaret Mead","Grace Hopper"]],
  ["People","Court Champions",["Tennis","Rafael Nadal","Serena Williams","Steffi Graf","Rod Laver","Billie Jean King","Stefan Edberg","Bill Tilden","Suzanne Lenglen","Maureen Connolly","LeBron James","Magic Johnson","Kareem Abdul-Jabbar","Wilt Chamberlain","Michael Jordan","Sergei Belov","Basketball","National Basketball Association","Table tennis","Badminton","Squash (sport)"]],
  ["World Atlas","Japan in Maps",["Tokyo","Osaka","Kyoto","Yokohama","Kobe","Nagoya","Sendai","Hiroshima","Sapporo","Kawasaki, Kanagawa","Fukuoka","Kitakyushu","Japan","Shikoku","Iwate Prefecture","Kyushu","Tokyo Skytree","University of Tokyo","Kyoto University"]],
  ["Arts & Music","The Jazz Room",["Jazz","Benny Goodman","Billie Holiday","Charlie Parker","Django Reinhardt","Duke Ellington","Ella Fitzgerald","George Gershwin","Louis Armstrong","Miles Davis","Scott Joplin","Saxophone","Trumpet","Double bass","Ragtime"]],
  ["People","Rulers of the Ancient World",["Akhenaten","Narmer","Thutmose I","Thutmose III","Tutankhamun","Cao Cao","Emperor Gaozu of Han","Emperor Wu of Han","Cleopatra","Ptolemy I Soter","Seleucus I Nicator","Ashoka","Chandragupta Maurya","Ashurbanipal","Cyrus the Great","Darius the Great","Nebuchadnezzar II","Sargon of Akkad","Xerxes I","Zenobia","Augustus","Caligula","Hadrian","Julius Caesar","Marcus Aurelius","Nero","Tiberius","Trajan","Alexander the Great","Philip II of Macedon"]],
  ["People","The Architect’s Studio",["Alvar Aalto","Andrea Palladio","Antoni Gaudí","Christopher Wren","Filippo Brunelleschi","Frank Lloyd Wright","Imhotep","Le Corbusier","Leon Battista Alberti","Louis Kahn","Louis Sullivan","Ludwig Mies van der Rohe","Mimar Sinan","Oscar Niemeyer","Philip Johnson","Vitruvius","Walter Gropius","Zaha Hadid"]]
], {
  "Business Empires": [
    "Abby Aldrich Rockefeller",
    "Earl Bakken",
    "Folorunso Alakija",
    "J. Paul Getty",
    "John Macarthur (wool pioneer)",
    "John Walker (grocer)",
    "Masaru Ibuka",
    "Milton S. Hershey",
    "N. R. Narayana Murthy",
    "Stephen Girard",
    "Thomas Lipton",
    "Ward Melville",
    "Wilhelm von Finck",
    "Ford Motor Company",
    "General Motors",
    "Toyota",
    "Volkswagen",
    "Alibaba Group",
    "Amazon (company)",
    "Apple Inc.",
    "General Electric",
    "IBM",
    "McDonald's",
    "Microsoft",
    "Samsung",
    "Walmart",
    "Nintendo",
    "The Walt Disney Company"
  ]
});

