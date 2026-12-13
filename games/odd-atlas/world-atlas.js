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
  async function commonsImage(file) {
    const page = await query('commons.wikimedia.org',{titles:'File:'+file,redirects:'1',prop:'imageinfo',iiprop:'url|extmetadata',iiurlwidth:'480',iiextmetadatafilter:'LicenseShortName|LicenseUrl|Artist|Credit'});
    const info = page?.imageinfo?.[0], meta = info?.extmetadata;
    const license = plain(meta?.LicenseShortName?.value);
    const allowed = /^(?:Public domain(?: mark)?|PDM(?: 1\.0)?|CC0(?: 1\.0)?|CC[ -]BY(?:[ -]SA)?(?: \d+(?:\.\d+)?(?: [A-Z]{2,3})?)?)$/i;
    if (!info || !allowed.test(license)) return null;
    const src = info.thumburl || info.url;
    if (!src || !/^https:\/\/(?:upload|thumb)\.wikimedia\.org\/wikipedia\/commons\//.test(src)) return null;
    const title = page.title || 'File:' + file;
    const licenseUrl = meta.LicenseUrl?.value?.replace(/^http:/,'https:');
    return {src,credit:plain(meta.Artist?.value)||plain(meta.Credit?.value)||'Wikimedia Commons',
      license,licenseUrl:licenseUrl?.startsWith('https://creativecommons.org/') ? licenseUrl : '',
      url:'https://commons.wikimedia.org/wiki/'+encodeURIComponent(title.replaceAll(' ','_'))};
  }
  async function findArt(card) {
    if (card.id === 'q202833') return {
      src:'assets/cards/social-media.webp', credit:'Gemdation', license:'CC0',
      licenseUrl:'https://creativecommons.org/publicdomain/zero/1.0/',
      url:'https://commons.wikimedia.org/wiki/File:Social_media_platter.svg'
    };
    const titles={q171344:['The_Painter_and_His_Pug_by_William_Hogarth.jpg','William Hogarth, 1745 · Tate Britain'],q130777:['Casimir_Malevich_photo.jpg','Unknown photographer, c. 1925']};
    if(titles[card.id]){
      const [name,credit]=titles[card.id];
      return {src:'assets/portraits/'+card.id+'.webp',credit,license:'Public domain',licenseUrl:'https://creativecommons.org/publicdomain/mark/1.0/',url:'https://commons.wikimedia.org/wiki/File:'+name};
    }
    const hint = card.atlas.filename;
    if (hint) {
      const known = await commonsImage(hint);
      if (known) return known;
    }
    const page = await query('en.wikipedia.org',{titles:card.article,redirects:'1',prop:'pageimages',piprop:'name',pilicense:'free'});
    const file = page?.pageimage;
    if (!file || file === hint) return null;
    return commonsImage(file);
  }
  function art(card) {
    if (artCache.has(card.id)) return Promise.resolve(artCache.get(card.id));
    if (!requests.has(card.id)) requests.set(card.id,findArt(card).then(result=>{
      artCache.set(card.id,result);return result;
    }).catch(()=>null).finally(()=>requests.delete(card.id)));
    return requests.get(card.id);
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

  function attachImage(image, card) {
    if(card.source!=='catalog')return;
    image.dataset.atlasArtId=card.id;
    image.alt='';
    const print = image.parentElement?.classList.contains('ob-art');
    const original = image.getAttribute('src');
    const show = async () => {
      const result = await art(card);
      if (!result || !image.isConnected) return;
      image.onload = () => {
        fitArtwork(image);
        image.dataset.ready='true';
        image.alt=card.title;
        if(image.naturalHeight>image.naturalWidth)image.dataset.portrait='true';
        image.title=result.credit+' · '+result.license;
        image.dispatchEvent(new CustomEvent('atlas:art-loaded',{bubbles:true,detail:result}));
      };
      image.onerror = () => {
        if (image.crossOrigin === 'anonymous') {
          image.removeAttribute('crossorigin');
          image.src=result.src;
          return;
        }
        image.onload=null;image.onerror=null;delete image.dataset.ready;
        delete image.dataset.cutout;
        image.alt='';image.removeAttribute('title');
        if (!print && original) image.src=original;
        else image.removeAttribute('src');
      };
      image.crossOrigin='anonymous';
      image.referrerPolicy='no-referrer';
      image.src=result.src;
    };
    if (!window.IntersectionObserver) {queueMicrotask(show);return;}
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();show();}
      else if (!image.isConnected) observer.disconnect();
    },{rootMargin:'60px'});
    observer.observe(image);
  }
  window.addEventListener('online',()=>{
    for(const image of document.querySelectorAll('img[data-atlas-art-id]:not([data-ready])')) {
      const card=byId.get(image.dataset.atlasArtId);
      if(card) attachImage(image,card);
    }
  });
  window.OddWorldAtlas = {cards,byId,decks,shelves,sources,decksById,art,attachImage,artCache};
  delete window.OddCatalogChunks;delete window.OddCatalogCategories;delete window.OddPackIndex;delete window.OddDeckIndex;
})();

