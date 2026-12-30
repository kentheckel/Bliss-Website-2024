(() => {
  'use strict';
  const make=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
  const btn=(label,fn)=>{const b=make('button',label);b.type='button';b.className='btn btn-line';b.onclick=fn;return b;};
  window.OddDecks={open(api) {
    const dialog=document.createElement('dialog');dialog.className='guide-dlg decks-dlg';dialog.setAttribute('aria-label','Your custom binders');
    document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    let active=-1;
    const library=()=>(Array.isArray(api.state.story.decks)?api.state.story.decks:[]).filter(d=>d && typeof d.name==='string' && Array.isArray(d.cards));
    const available=window.ODD_CARDS.filter(c=>api.owned(c.id));
    function show() {
      const decks=library(),deck=decks[active],top=make('div');top.className='dialog-top';
      top.append(make('span','Collection binder'),btn('Close',()=>dialog.close()));
      const body=make('section');body.className='guide-inner';dialog.replaceChildren(top,body);
      if(!deck) {
        body.append(make('h2','Custom binders'));
        if(!decks.length)body.append(make('p','Give a binder a name and pick the articles you want to keep together.'));
        const covers=make('div');covers.className='personal-deck-grid';
        decks.forEach((d,i)=>{
          const b=btn(d.name+' · '+d.cards.length+' cards',()=>{active=i;show();});
          b.prepend(window.WikiDeckGallery.cover(window.OddWorldAtlas.byId.get(d.cards[0])||available.find(c=>c.id===d.cards[0]),d.name));
          covers.append(b);
        });body.append(covers);
        const form=make('form');const label=make('label','New binder name');const input=make('input');input.maxLength=48;input.required=true;input.placeholder='e.g. Things that fly';label.append(input);
        const create=make('button','Create binder');create.className='btn btn-light';form.append(label,create);
        form.onsubmit=e=>{e.preventDefault();const name=input.value.trim();if(!name)return;decks.push({name,cards:[]});api.state.story.decks=decks;api.save();active=decks.length-1;show();};
        body.append(form);return;
      }
      body.append(btn('Custom binders',()=>{active=-1;show();}),make('h2',deck.name));
      const count=make('p');body.append(count);
      const update=()=>{count.textContent=deck.cards.length+' cards in this binder';};
      update();
      if(!available.length)body.append(make('p','File a pack to choose your first cards.'));
      const grid=make('div');grid.className='deck-grid';
      let limit=0, query='';
      const search=make('input');search.type='search';search.placeholder='Search owned articles';search.setAttribute('aria-label','Search owned articles');
      const more=btn('Show more cards',()=>appendPage());
      function appendPage() {
        const matching=available.filter(card=>card.title.toLocaleLowerCase().includes(query));
        for(const card of matching.slice(limit,limit+40)){
        const b=make('button');b.type='button';const img=make('img');img.src='./'+card.image;img.alt='';img.loading='lazy';if(card.source==='catalog')window.OddWorldAtlas.attachImage(img,card);b.append(img,make('span',card.title));
        b.setAttribute('aria-pressed',String(deck.cards.includes(card.id)));
        b.onclick=()=>{const i=deck.cards.indexOf(card.id);if(i<0)deck.cards.push(card.id);else deck.cards.splice(i,1);api.save();b.setAttribute('aria-pressed',String(i<0));update();};
        grid.append(b);
      }
        limit+=40;more.hidden=limit>=matching.length;
      }
      search.oninput=()=>{query=search.value.trim().toLocaleLowerCase();limit=0;grid.replaceChildren();appendPage();};
      appendPage();body.append(search,grid,more);
    }
    show();dialog.showModal();
  }};
})();

(() => {
  const node=(tag,content,cls)=>{const el=document.createElement(tag);if(content!=null)el.textContent=content;if(cls)el.className=cls;return el;};
  const studio=new Set(window.WikiEditions.illustrators);
  const images={'People':'camera','Science':'astrolabe','Technology':'jacquard','History':'palimpsest','Arts & Music':'greatwave','Living World':'nautilus','World Atlas':'planisphere','Odd Atlas':'curiositycabinet','Mathematics':'spirograph','Society':'pennyblack','Geography':'planisphere','Field guides':'ammonite','Physical sciences':'orrery','Biological and health sciences':'axolotl','Philosophy and religion':'labyrinth','Arts':'greatwave','Society and social sciences':'pennyblack','Faith & Ideas':'labyrinth','Everyday Life':'origami'};
  function cover(card,name='',shelf=''){
    const frame=node('span',null,'deck-cover');frame.setAttribute('aria-hidden','true');
    const title=card?.article||name;
    frame.style.setProperty('--deck-hue',String([...title].reduce((a,c)=>(Math.imul(31,a)+c.charCodeAt(0))>>>0,3)%360));
    frame.append(node('span',title.split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase(),'deck-initial'));
    const img=node('img');img.alt='';img.loading='lazy';img.decoding='async';
    const portrait=shelf && window.WikiPortraitCovers.get(name);
    if(portrait)img.src=portrait;
    else if(studio.has(card?.id))img.src='assets/illustrator/'+card.id+'.webp';
    else if(card?.id==='q171344'||card?.id==='q130777')img.src='assets/portraits/'+card.id+'.webp';
    else if(card && card.source!=='catalog')img.src=card.image;
    else if(shelf)img.src='assets/cards/'+(images[shelf]||'cardcatalog')+'.webp';
    img.addEventListener('load',()=>{frame.classList.add('has-image');});
    frame.append(img);
    if(!portrait&&card?.source==='catalog'&&!studio.has(card.id)&&!['q171344','q130777'].includes(card.id)&&(card.atlas.filename||!shelf))window.OddWorldAtlas.attachImage(img,card);
    return frame;
  }
  // Each volume has a small foil die on its spine. Art is independent of
  // the card image service so the shelf stays recognizable while offline.
  const dies={
    wood:['#794525','#ffdb93','M31 7Q7 9 10 29T33 53Q57 52 52 28T31 7 M30 13Q13 15 16 30T33 47Q48 45 46 28T30 13 M30 20Q21 20 22 31T33 40Q42 38 40 29T30 20 M51 18 35 30'],
    animated:['#4b345f','#ffce9c','M7 15H57V49H7Z M8 22H56M8 42H56 M27 26V38L39 32Z M16 15V22M26 15V22M38 15V22M48 15V22 M16 42V49M26 42V49M38 42V49M48 42V49'],
    ice:['#195975','#c1f6fd','M32 6V58M10 19 54 45M10 45 54 19 M25 12 32 19 39 12 M25 52 32 45 39 52 M12 28 21 25 19 16 M12 36 21 39 19 48 M52 28 43 25 45 16 M52 36 43 39 45 48'],
    stone:['#57504c','#ffe6bb','M10 52H54M14 47H50 M18 42V25 M25 42V25 M39 42V25 M46 42V25 M10 20 32 9 54 20Z M31 42V25'],
    gems:['#413477','#eed5ff','M7 25 19 12H45L57 25 32 54Z M7 25H57 M32 54 21 25 32 12 43 25Z M19 12 21 25M45 12 43 25'],
    cloth:['#653042','#ffc69d','M13 11H51V20H13Z M13 44H51V53H13Z M18 20V44 M46 20V44 M18 26 46 20 M18 32 46 26 M18 38 46 32 M18 44 46 38'],
    garden:['#1d5141','#d6e899','M13 53 45 16 M19 46C3 19 36 18 51 8Q54 52 19 46 M26 37 27 25 M33 30 44 30'],
    metal:['#164f55','#ffbb83','M17 17H47V47H17Z M24 24H40V40H24Z M23 9V17M32 9V17M41 9V17 M23 47V55M32 47V55M41 47V55 M9 23H17M9 32H17M9 41H17 M47 23H55M47 32H55M47 41H55'],
    print:['#314564','#fbe5b8','M15 10H49V54H15Z M21 17H43M22 24H30V36H22Z M36 24H43M36 30H43M36 36H43M22 43H43M22 48H35'],
    bound:['#69362d','#ffd493','M32 18Q20 11 8 14V46Q22 43 32 50Q42 43 56 46V14Q44 11 32 18V50 M15 22 25 24 M15 29 25 31 M39 24 49 22 M39 31 49 29'],
    kiln:['#783929','#ffe9af','M31 54Q9 53 14 30L21 35Q18 21 33 7Q33 24 46 31L49 23Q60 53 31 54Z M31 54Q19 48 32 32Q46 47 31 54'],
    charts:['#203659','#f8d989','M32 6 37 27 58 32 37 37 32 58 27 37 6 32 27 27Z M15 15 24 24M49 15 40 24 M15 49 24 40M49 49 40 40']
  };
  function editionCover(deck){
    const [base,foil,path]=dies[deck.id],cover=node('span',null,'deck-cover edition-die');
    cover.style.setProperty('--cloth',base);
    cover.style.setProperty('--foil',foil);
    cover.setAttribute('aria-hidden','true');
    cover.innerHTML='<svg viewBox="0 0 80 80" fill="none" stroke="currentColor"><circle cx="40" cy="40" r="35"/><circle cx="40" cy="40" r="38" stroke-dasharray="1 3"/><path transform="translate(8 8)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" d="'+path+'"/></svg>';
    return cover;
  }
  function editionDoor(filing){
    const books=window.OddCatalogBrowser.collectingDecks().filter(d=>d.edition);
    const complete=books.filter(d=>filing.count(d)===d.cards.length).length;
    const link=node('a',null,'edition-door'),fan=node('span',null,'edition-fan'),text=node('span');
    link.href='#binder/discover/editions';
    for(const d of books.slice(0,3))fan.append(editionCover(d));
    text.append(node('strong','Edition binders'),node('small',complete+' / '+books.length+' complete · Up to $10,000'));
    link.append(fan,text,node('span','›'));
    return link;
  }
  function fullArtGallery() {
    const dialog=node('dialog',null,'full-art-gallery');
    dialog.setAttribute('aria-label','Full Art gallery');
    const head=node('header'), close=node('button','Close','btn btn-line');
    close.type='button';close.onclick=()=>dialog.close();
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    head.append(node('h2','Full Art gallery'),close);
    const plates=['greatwave','nautilus','luna','q2191516','q74363','q30535'];
    const styles=['','Gilded','Black & White'];
    const cards=new Map(window.ODD_CARDS.map(card=>[card.id,card]));
    const choice=node('select');
    const specimens = window.WikiSpecialPrints.series;
    const cardsByArticle = new Map(window.ODD_CARDS.filter(card=>!card.campaignFinish).map(card=>[card.article,card]));
    for (const group of specimens.keys()) choice.add(new Option(group, group));
    choice.add(new Option('Featured prints',''));
    for(const id of plates)choice.add(new Option(cards.get(id).title,id));
    const filter=node('label','Compare prints');filter.append(choice);
    const grid=node('div',null,'full-art-grid');
    function show(){
      grid.replaceChildren();
      const group=specimens.get(choice.value);
      const ids=choice.value?styles.map(()=>choice.value):plates;
      const previews=group?group.map(({edition,subject})=>{
        const card=cards.get(subject)||cardsByArticle.get(subject);
        return {subject:card.id,finish:'Full Art',preview:true,previewEdition:edition};
      }):ids.map((id,index)=>{
        const style=styles[index%styles.length];
        // A sample is an ordinary, reproducible print rendered without minting a copy.
        let grade=273501+index*73661;
        while(window.WikiPrintTreatment(id,'Full Art',grade)!==style)grade++;
        return {subject:id,finish:'Full Art',preview:true,grade};
      });
      previews.forEach((copy,index)=>{
        const {subject,finish,grade,previewEdition}=copy;
        const face=window.OddBinder.cardFace(subject,finish,{condition:grade,previewEdition,interactive:false});
        const fig=node('figure'),caption=node('figcaption');
        fig.append(window.WikiInspectCard.trigger(face,previews,copy,'Full Art gallery'),caption);
        if(previewEdition)caption.append(node('strong',previewEdition.name),node('span',group[index].detail));
        else{
          caption.textContent=styles[index%styles.length]||'Original color';
          fig.append(window.WikiMarketHistory.prices(cards.get(subject),finish));
        }
        grid.append(fig);
      });
    }
    choice.onchange=show;
    dialog.append(head,node('p','Tap any sample to turn it in 3D. Choose a named card to compare its finishes.'),filter,grid);
    document.body.append(dialog);show();dialog.showModal();
  }
  // Two catalogs use different capitalization for the same shelf.
  const shelfOf=deck=>deck.shelf==='Everyday life'?'Everyday Life':deck.shelf;
  const keyOf=deck=>deck.binder?deck.id:deck.rewardKey;
  function jacket(deck){
    if(deck.edition)return editionCover(deck);
    const card=deck.cards.find(c=>studio.has(c.id))||deck.cards.find(c=>c.image&&!c.source)||
      deck.cards.find(c=>c.atlas?.filename)||deck.cards[0];
    return cover(card,deck.title,deck.shelf);
  }

  const sorts=[
    ['closest','Fewest left'],['percent','Most complete'],['reward','Highest reward'],
    ['value','Highest value'],['name','Name A–Z']
  ];
  const sortKey=(window.OddAccount?.storageKey||'odd-atlas')+'.other-set-sort';
  const mine={sort:'newest',limit:24};
  const browse={sort:'closest',limit:24,shelf:'',query:'',onlyNew:false};
  try{
    const stored=localStorage.getItem(sortKey);
    if(sorts.some(([id])=>id===stored))browse.sort=stored;
  }catch{}

  function render(root,api,filing,discover){
    const view=discover?browse:mine;
    const catalog=window.OddCatalogBrowser.collectingDecks();
    const pins=new Map(api.state.pinnedSets.map((key,i)=>[key,i+1]));
    const entries=[];
    for(const deck of catalog){
      const key=keyOf(deck),order=pins.get(key)||0;
      if(!discover&&!order)continue;
      const amount=filing.count(deck),left=deck.cards.length-amount;
      const paid=api.state.wallet.deckHonors?.[deck.rewardKey]?.cents||0;
      entries.push({deck,key,order,amount,left,percent:amount/deck.cards.length,
        reward:Math.max(0,window.OddEngine.deckPrize(deck)-paid)});
    }
    if(!discover&&!entries.length){
      const empty=node('section',null,'binder-welcome');
      const sample=node('span',null,'binder-samples');
      for(const d of catalog.slice(0,3))sample.append(jacket(d));
      const find=node('a','Discover binders','btn btn-light');find.href='#binder/discover';
      empty.append(sample,node('h2','Pin your first binder'),node('p','Choose a binder in Discover to track it here and in the Pack Room. Any cards you’ve already filed will still be there.'),find);
      root.append(empty);
      return;
    }
    const shelf=node('select'),filter=node('input'),fresh=node('input');
    const sort=node('select'),bar=node('div',null,'binder-sort'),count=node('span',null,'binder-count');
    count.setAttribute('role','status');
    sort.setAttribute('aria-label',discover?'Sort binders':'Sort pinned binders');
    if(!discover)sort.add(new Option('Recently pinned','newest'));
    for(const [value,label] of sorts)sort.add(new Option(label,value));
    sort.value=view.sort;
    const door=discover?editionDoor(filing):null;
    if(discover){
      const tools=node('div',null,'deck-tools');
      filter.type='search';filter.placeholder='Binder or card';filter.value=view.query;
      filter.setAttribute('aria-label','Search binders, cards or finishes');
      shelf.setAttribute('aria-label','Binder category');shelf.add(new Option('All topics',''));
      for(const name of [...new Set(catalog.map(shelfOf))].sort())
        shelf.add(new Option(name==='Edition binders'?'Editions':name==='Binder sets'?'Originals':name,name));
      if(location.hash==='#binder/discover/editions'){
        view.shelf='Edition binders';view.query=filter.value='';view.onlyNew=false;
        history.replaceState(history.state,'','#binder/discover');
      }
      shelf.value=view.shelf;
      fresh.type='checkbox';fresh.checked=view.onlyNew;
      const label=node('label');label.append(fresh,'Unpinned only');
      tools.append(filter,shelf);
      root.append(tools,door);
      bar.append(label);
    }
    const hint=node('p','Value totals the catalog prices of one Standard copy of each eligible card.','ob-value-hint');
    const grid=node('div',null,'binder-grid');
    grid.setAttribute('aria-label',discover?'Discover binders':'Pinned binders');
    const more=node('button','Show more binders','btn btn-line');more.type='button';
    bar.prepend(count);bar.append(sort);
    root.append(bar,hint,grid,more);
    function tile(row,q){
      const {deck,key,order,amount,left,value}=row;
      const tile=node('article',null,'binder-tile');
      tile.dataset.obSet=key;
      const open=node('a',null,'binder-open');
      open.href=(discover?'#binder/discover/':'#binder/')+encodeURIComponent(key);
      const art=node('span',null,'binder-art');
      art.append(jacket(deck));
      const category=deck.edition?'Full Art only':deck.shelf==='Binder sets'?'Originals':shelfOf(deck);
      const meta=node('span',category,'binder-category');
      const title=node('strong',deck.title);
      const progress=node('progress');progress.max=deck.cards.length;progress.value=amount;
      progress.setAttribute('aria-label',deck.title+' collected');
      const numbers=node('span',null,'binder-numbers');
      numbers.append(node('span',amount+' / '+deck.cards.length),node('span',left?left===1||view.sort==='closest'?left+' left':Math.floor(row.percent*100)+'%':'Complete'));
      open.append(art,meta,title);
      if(q&&!deck.title.toLowerCase().includes(q)){
        const match=deck.cards.find(c=>matches(c,q));
        if(match)open.append(node('small','Includes '+(match.editionLabel||match.article||match.title),'binder-match'));
      }
      open.append(numbers,progress);
      const footer=node('div',null,'binder-tile-foot');
      const reward=view.sort==='value'?window.OddExchange.cash(value)+' value':window.OddEngine.deckRewardParts(deck)[0];
      footer.append(node('span',reward));
      if(discover){
        const pin=node('button',order?'Pinned':'＋ Pin','binder-quick-pin');
        pin.type='button';pin.setAttribute('aria-label',(order?'Unpin ':'Pin ')+deck.title);
        pin.setAttribute('aria-pressed',String(!!order));
        pin.onclick=()=>{
          const next=tile.nextElementSibling||tile.previousElementSibling;
          if(!window.OddEngine.setPinned(key,!order)){api.toast('Could not save this change.');return;}
          api.toast(deck.title+(order?' unpinned.':' pinned to My Binders.'));
          // Filing can change progress on more than one checklist. Refresh from the saved state.
          renderShelf(next?.dataset.obSet);
        };
        footer.append(pin);
      }
      tile.append(open,footer);
      function renderShelf(nextKey){
        const y=tile.getBoundingClientRect().top;
        root.replaceChildren();
        render(root,api,window.WikiFiling.index(api.state),discover);
        const find=id=>id&&root.querySelector('[data-ob-set="'+CSS.escape(id)+'"]');
        const target=find(key)||find(nextKey);
        if(target){
          const host=root.closest('#main');
          const delta=target.getBoundingClientRect().top-y;
          if(getComputedStyle(host).overflowY==='auto')host.scrollTop+=delta;
          else window.scrollBy(0,delta);
        }
        (target?.querySelector('.binder-quick-pin')||root.querySelector('input'))?.focus({preventScroll:true});
      }
      return tile;
    }
    const matches=(card,q)=>[card.article,card.title,card.editionLabel].some(v=>v?.toLowerCase().includes(q));
    function update(){
      const q=filter.value.trim().toLowerCase();
      const found=entries.filter(({deck,order})=>(!fresh.checked||!order)&&(!shelf.value||shelfOf(deck)===shelf.value)&&
        (!q||deck.title.toLowerCase().includes(q)||deck.cards.some(card=>matches(card,q))));
      if(door)door.hidden=!!(q||shelf.value||fresh.checked);
      hint.hidden=view.sort!=='value';
      if(!hint.hidden)for(const row of found)row.value??=row.deck.cards.reduce((sum,c)=>sum+
        (c.source==='story'||c.source==='mastery'||c.campaignFinish?0:window.OddExchange.price(c,'Standard')),0);
      found.sort((a,b)=>{
        const byName=a.deck.title.localeCompare(b.deck.title);
        if(view.sort==='name')return byName;
        if(view.sort==='newest')return b.order-a.order;
        if(view.sort==='closest')return Number(!a.left)-Number(!b.left)||a.left-b.left||b.percent-a.percent||byName;
        return b[view.sort]-a[view.sort]||a.left-b.left||byName;
      });
      count.textContent=found.length+(discover?(found.length===1?' binder':' binders'):' pinned');
      grid.replaceChildren(...found.slice(0,view.limit).map(row=>tile(row,q)));
      more.hidden=view.limit>=found.length;
      if(!found.length){
        const empty=node('div',null,'binder-no-results');
        const reset=node('button','Clear filters','btn btn-line');reset.type='button';
        reset.onclick=()=>{filter.value=shelf.value='';fresh.checked=false;change();filter.focus();};
        empty.append(node('p','No binders match these filters.'),reset);grid.append(empty);
      }
    }
    function change(){
      Object.assign(view,{query:filter.value,shelf:shelf.value,onlyNew:fresh.checked,sort:sort.value,limit:24});
      update();
    }
    filter.oninput=shelf.onchange=fresh.onchange=change;
    sort.onchange=()=>{
      if(discover)try{localStorage.setItem(sortKey,sort.value);}catch{}
      change();
    };
    more.onclick=()=>{
      const offset=view.limit;view.limit+=24;update();
      grid.children[offset]?.querySelector('a')?.focus();
    };
    update();
  }
  window.WikiDeckGallery={render,cover,fullArtGallery,jacket,keyOf,editionCover};
})();
