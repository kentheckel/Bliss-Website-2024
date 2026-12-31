(() => {
  'use strict';

  const categories = window.OddCatalogCategories;
  const oldArticles = new Map(window.ODD_CARDS.map(card => [card.article.toLowerCase(), card]));
  const topicId = index => 'atlas-topic-' + index;
  const rows = window.OddCatalogChunks.flat();
  const topicSets = new Map();
  let nextNumber = window.ODD_CARDS.length+1;
  const cards = rows.map(row => {
    const [qid, title, category, origin, summary, filename, pageId, views, tier, saleValue] = row;
    let card;
    if (origin === 'Founder') {
      card = oldArticles.get(title.toLowerCase());
      if (!card) throw new Error('Unrecognized founding article: ' + title);
    } else {
      const set = topicId(category);
      if (!topicSets.has(set)) topicSets.set(set, {id:set,title:categories[category]});
      const url = pageId ? 'https://en.wikipedia.org/?curid=' + pageId :
        'https://en.wikipedia.org/wiki/' + encodeURIComponent(title.replaceAll(' ', '_'));
      card = {
        id:qid.toLowerCase(), title, article:title, set, source:'catalog', number:nextNumber++,
        rarity:'Tier ' + tier, url, desc:summary, readership:views,
        readershipPeriod:'June 2025 · 30-day snapshot', image:'assets/chart.svg'
      };
      window.ODD_CARDS.push(card);
    }
    card.atlas = {qid, tier, saleValue, filename, origin, category:categories[category]};
    return card;
  });
  const sourceShelves={"Health, medicine, and disease":"Science","Technology":"Technology","History":"History","Politics and economics":"Society","Arts":"Arts & Music","Animals":"Living World","Physical geography":"World Atlas","Social studies":"Society","Mathematics":"Mathematics","Sports, games and recreation":"Everyday Life","Philosophy and religion":"Faith & Ideas","Earth science":"Science","Culture":"Society","Countries and subdivisions":"World Atlas","Plants, fungi, and other organisms":"Living World","Physics":"Science","Astronomy":"Science","Everyday life":"Everyday Life","Chemistry":"Science","Cities":"World Atlas","Biology, biochemistry, anatomy, and physiology":"Living World","Miscellaneous":"General reference","Basics and measurement":"Science","Top 25 Report":"Chart issue","Entertainers, directors, producers, and screenwriters":"People","Sports figures":"People","Military personnel, revolutionaries, and activists":"People","Artists, musicians, and composers":"People","Politicians and leaders":"People","Writers and journalists":"People","Religious figures":"People","Philosophers, historians, and social scientists":"People","Scientists, inventors, and mathematicians":"People","Impossible Machines":"Odd Atlas","Captured in Time":"Odd Atlas","Midnight archive":"Odd Atlas","Midnight Ocean":"Odd Atlas","Off the Map":"Odd Atlas","Messages Across Time":"Odd Atlas"};
  for(const card of cards)card.atlas.shelf=sourceShelves[card.atlas.category] || card.atlas.category;
  window.ODD_SETS.push(...topicSets.values());
  const decks = window.OddDeckIndex.map(([title,shelf,indices]) =>
    ({title,shelf,cards:indices.map(index => cards[index])}));
  const shelves = new Map();
  for (const [id,title,shelf,indices,cost,seconds] of window.OddPackIndex) {
    const group = {id,title,family:shelf,atlas:true,sets:[],price:cost,cost,seconds,
      articles:indices.map(index=>cards[index]),art:'assets/pack-wikitcg.svg',
      description:indices.length + ' eligible articles. Seven different subjects per pack.'};
    if (!shelves.has(shelf)) shelves.set(shelf,[]);
    shelves.get(shelf).push(group);
    window.ODD_PACKS.push(group);
  }
  const byId = new Map(cards.map(card=>[card.id,card]));
  const sources = new Map();
  for(const group of shelves.values()) for(const pack of group) for(const card of pack.articles) {
    if(!sources.has(card.id))sources.set(card.id,[]);
    sources.get(card.id).push(pack);
  }
  const decksById = new Map();
  for(const deck of decks) for(const card of deck.cards) {
    if(!decksById.has(card.id)) decksById.set(card.id,[]);
    decksById.get(card.id).push(deck.title);
  }

  // Fetch only visible card faces. Commons file metadata supplies the author, license and credit link.
  const artCache = new Map(), requests = new Map();
  async function query(domain, parameters) {
    const url = new URL('https://' + domain + '/w/api.php');
    url.search = new URLSearchParams({action:'query',format:'json',formatversion:'2',origin:'*',...parameters});
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      const response = await fetch(url, {credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});
      if (!response.ok) throw new Error('Article image service unavailable');
      const data = await response.json();
      if (data.error) throw new Error('Article image lookup failed');
      return data.query?.pages?.[0];
    } finally {clearTimeout(timer);}
  }
  function plain(html) {
    // Template contents are inert, including embedded images in Wikimedia's credit markup.
    const template = document.createElement('template');
    template.innerHTML = String(html || '');
    return template.content.textContent.trim().replace(/\s+/g,' ');
  }
  function acceptsArt({license,src}={}) {
    const allowed = /^(?:Public domain(?: mark)?|PDM(?: 1\.0)?|CC0(?: 1\.0)?|CC[ -]BY(?:[ -]SA)?(?: \d+(?:\.\d+)?(?: [A-Z]{2,3})?)?)$/i;
    return allowed.test(license) && /^https:\/\/(?:upload|thumb)\.wikimedia\.org\/wikipedia\/commons\//.test(src);
  }
  async function commonsImage(file,requireArtist) {
    const page = await query('commons.wikimedia.org',{titles:'File:'+file,redirects:'1',prop:'imageinfo',iiprop:'url|extmetadata',iiurlwidth:'480',iiextmetadatafilter:'LicenseShortName|LicenseUrl|Artist|Credit'});
    const info = page?.imageinfo?.[0], meta = info?.extmetadata;
    const license = plain(meta?.LicenseShortName?.value);
    const src = info?.thumburl || info?.url;
    if (!acceptsArt({license,src})) return null;
    const title = page.title || 'File:' + file;
    const licenseUrl = meta.LicenseUrl?.value?.replace(/^http:/,'https:');
    const artist=plain(meta.Artist?.value);
    // A generic source credit cannot identify the author of a BY image.
    // Open Stacks uses a local illustration when these details are absent.
    if(requireArtist && /^CC[ -]BY/i.test(license) &&
      (!artist || /no machine-readable author|assumed \(based|unknown author|author unknown|anonymous|attributed to|author not given/i.test(artist) ||
       /^(?:unknown|anonymous|uncredited|own work|wikimedia commons|see (?:page|file)|not specified)\b/i.test(artist) ||
       !licenseUrl?.startsWith('https://creativecommons.org/licenses/')))return null;
    return {src,credit:artist||plain(meta.Credit?.value)||'Wikimedia Commons',
      license,licenseUrl:licenseUrl?.startsWith('https://creativecommons.org/') ? licenseUrl : '',
      url:'https://commons.wikimedia.org/wiki/'+encodeURIComponent(title.replaceAll(' ','_'))};
  }
  const originals = new Set([
    'q11660','q18756','q24871','q290','q9448', // Tier 10
    'q1215884','q19020','q8216','q79037','q8398' // Tier 9
  ]);
  const photos = {
    q355:['atlas/q355.webp','Facebook_icon.svg','ALFAA','Public domain','publicdomain/mark/1.0/'],
    q183337:['atlas/q183337.jpg','David_Attenborough_2019.jpg','Nick.Thirteen','CC BY-SA 4.0','licenses/by-sa/4.0/'],
    q202833:['cards/social-media.webp','Social_media_platter.svg','Gemdation','CC0','publicdomain/zero/1.0/'],
    q171344:['portraits/q171344.webp','The_Painter_and_His_Pug_by_William_Hogarth.jpg','William Hogarth, 1745 · Tate Britain'],
    q130777:['portraits/q130777.webp','Casimir_Malevich_photo.jpg','Unknown photographer, c. 1925']
  };
  function localArt(card) {
    if (originals.has(card.id)) return {
      src:'assets/atlas/'+card.id+'.svg',credit:'WikiTCG',license:'Original illustration'
    };
    if (!Object.hasOwn(photos,card.id)) return null;
    const [path,file,credit,license='Public domain',terms='publicdomain/mark/1.0/'] = photos[card.id];
    return {src:'assets/'+path,credit,license,licenseUrl:'https://creativecommons.org/'+terms,
      url:'https://commons.wikimedia.org/wiki/File:'+file};
  }
  function illustration(card) {
    return {src:window.OddAtlasIllustrations.draw(card),credit:'WikiTCG',license:'Category illustration',fallback:true};
  }
  async function findArt(card) {
    // Filenames are hints only. The same current license and host checks apply
    // to supplemental images as to the original catalog and Wikipedia results.
    if(card.folio && !card.atlas.filename)return null;
    const hints = card.folio ? [card.atlas.filename] : new Set([window.OddArtSupplements[card.id],card.atlas.filename].filter(Boolean));
    for (const hint of hints) {
      const known = await commonsImage(hint,card.folio);
      if (known) return known;
    }
    // Keep the pinned image selection. Do not substitute an unreviewed
    // lead image if a file has been removed or its license has changed.
    if(card.folio)return null;
    const page = await query('en.wikipedia.org',{titles:card.article,redirects:'1',prop:'pageimages',piprop:'name',pilicense:'free'});
    const file = page?.pageimage;
    if (!file || hints.has(file)) return null;
    return commonsImage(file);
  }
  async function art(card) {
    const local=localArt(card);
    if (local) return local;
    if (typeof navigator!=='undefined' && navigator.onLine===false) return illustration(card);
    if (artCache.has(card.id)) return artCache.get(card.id) || illustration(card);
    if (!requests.has(card.id)) requests.set(card.id,findArt(card).then(result=>{
      // Cache definitive misses, never a transient error or a large SVG data URL.
      artCache.set(card.id,result);return result;
    }).catch(()=>null).finally(()=>requests.delete(card.id)));
    return await requests.get(card.id) || illustration(card);
  }
  const artworkLayouts = new Map();
  function inspectArtwork(image) {
    // Sample the decoded pixels. Commons often serves SVGs as PNG thumbnails.
    const scale = Math.min(1, 128 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    const w = canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    const h = canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext('2d', {willReadFrequently:true});
    ctx.drawImage(image, 0, 0, w, h);
    const pixels = ctx.getImageData(0, 0, w, h).data;
    let left=w, right=-1, top=h, bottom=-1, clear=0, edgeLight=0, edges=0;
    for (let y=0; y<h; y++) for (let x=0; x<w; x++) {
      const i = (y*w+x)*4;
      if (pixels[i+3] < 24) { clear++; continue; }
      left=Math.min(left,x); right=Math.max(right,x);
      top=Math.min(top,y); bottom=Math.max(bottom,y);
      if (pixels[i+3] > 100 && (x===0 || y===0 || x===w-1 || y===h-1 ||
          pixels[i-1]<100 || pixels[i+7]<100 || pixels[i-w*4+3]<100 || pixels[i+w*4+3]<100)) {
        edgeLight += .213*pixels[i]+.715*pixels[i+1]+.072*pixels[i+2];
        edges++;
      }
    }
    if (right<left || clear < w*h*.01) return null;
    const inset = [[top,h],[w-1-right,w],[h-1-bottom,h],[left,w]]
      .map(([gap,size]) => (100*Math.max(0,gap-1)/size).toFixed(2)+'%').join(' ');
    return {tone:edgeLight / Math.max(1,edges)>165?'dark':'light', inset};
  }

  function fitArtwork(image) {
    const src = image.currentSrc || image.src;
    if (!src || !image.naturalWidth) return;
    let layout = artworkLayouts.get(src);
    if (layout === undefined) {
      try { layout = inspectArtwork(image); }
      catch { layout = /\.(?:png|svg|webp)(?:[?#]|$)/i.test(src) ? {tone:'light', inset:'0%'} : null; }
      artworkLayouts.set(src,layout);
    }
    if (layout) {
      image.dataset.cutout = image.dataset.atlasArtId==='q202833' ? 'light' : layout.tone;
      image.style.setProperty('--art-crop','inset('+layout.inset+')');
    } else {
      delete image.dataset.cutout;
      image.style.removeProperty('--art-crop');
    }
  }
  if (typeof document !== 'undefined') document.addEventListener('load', event => {
    const image = event.target;
    if (image.matches?.('img.ob-illustration:not([data-atlas-art-id]), .summary-row img:not([data-atlas-art-id])')) fitArtwork(image);
  }, true);

  // Let a slow or broken thumbnail finish offscreen. Keep the illustration
  // visible until a replacement has decoded, even if the metadata was fast.
  async function preload(result) {
    const probe=new Image();
    probe.referrerPolicy='no-referrer';
    const remote=result.src.startsWith('https://');
    if(remote)probe.crossOrigin='anonymous';
    probe.src=result.src;
    try { await probe.decode(); }
    catch(error) {
      if(!remote)throw error;
      // Some hosts allow display but not cross-origin canvas export.
      probe.removeAttribute('crossorigin');
      probe.src=result.src;
      await probe.decode();
    }
    return probe;
  }

  const attachments = new WeakMap();
  function attachImage(image, card) {
    if(card.source!=='catalog')return;
    if(image.dataset.atlasArtId!==card.id){
      image.alt='';
      delete image.dataset.fallback;
      delete image.dataset.ready;
    }
    image.dataset.atlasArtId=card.id;
    image.referrerPolicy='no-referrer';
    const current=()=>image.isConnected && attachments.get(image)===show;
    function display(result,probe) {
      if(!current())return;
      if(result.fallback && image.dataset.fallback==='true' && image.dataset.ready)return;
      image.onload = () => {
        if(!current())return;
        if(result.fallback){
          delete image.dataset.cutout;
          image.style.removeProperty('--art-crop');
          image.dataset.fallback='true';
        }else{
          delete image.dataset.fallback;
          fitArtwork(image);
        }
        if(image.naturalHeight>image.naturalWidth)image.dataset.portrait='true';
        else delete image.dataset.portrait;
        image.dataset.ready='true';
        image.alt=card.title;
        image.title=result.credit+' · '+result.license;
        image.dispatchEvent(new CustomEvent('atlas:art-loaded',{bubbles:true,detail:result}));
      };
      image.onerror = () => {
        if(!current())return;
        image.onload=null;image.onerror=null;
        delete image.dataset.ready;
        if(!result.fallback){
          artCache.delete(card.id);
          display(illustration(card));
        }else image.removeAttribute('src');
      };
      if(probe?.crossOrigin==='anonymous')image.crossOrigin='anonymous';
      else image.removeAttribute('crossorigin');
      image.src=result.src;
    }
    async function show() {
      const timer=setTimeout(()=>{if(current()&&!image.dataset.ready)display(illustration(card));},650);
      try {
        const result=await art(card);
        if(!current())return;
        const probe=result.fallback ? null : await preload(result);
        display(result,probe);
      } catch {
        artCache.delete(card.id);
        if(current())display(illustration(card));
      } finally {clearTimeout(timer);}
    }
    attachments.set(image,show);
    if (!window.IntersectionObserver) {queueMicrotask(show);return;}
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();show();}
      else if (!image.isConnected) observer.disconnect();
    },{rootMargin:'60px'});
    observer.observe(image);
  }
  window.addEventListener('online',()=>{
    for(const image of document.querySelectorAll('img[data-atlas-art-id][data-fallback]')) {
      const card=byId.get(image.dataset.atlasArtId);
      if(card) attachImage(image,card);
    }
  });
  window.OddWorldAtlas = {cards,byId,decks,shelves,sources,decksById,art,attachImage,artCache,acceptsArt,localArt,illustration};
  delete window.OddCatalogChunks;delete window.OddCatalogCategories;delete window.OddPackIndex;delete window.OddDeckIndex;
})();

