(() => {
  'use strict';
  const make=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
  const btn=(label,fn)=>{const b=make('button',label);b.type='button';b.className='btn btn-line';b.onclick=fn;return b;};
  window.OddDecks={open(api) {
    const dialog=document.createElement('dialog');dialog.className='guide-dlg decks-dlg';dialog.setAttribute('aria-label','Your decks');
    document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    let active=-1;
    const library=()=>(Array.isArray(api.state.story.decks)?api.state.story.decks:[]).filter(d=>d && typeof d.name==='string' && Array.isArray(d.cards));
    const available=window.ODD_CARDS.filter(c=>api.owned(c.id));
    function show() {
      const decks=library(),deck=decks[active],top=make('div');top.className='dialog-top';
      top.append(make('span','Collection binder'),btn('Close',()=>dialog.close()));
      const body=make('section');body.className='guide-inner';dialog.replaceChildren(top,body);
      if(!deck) {
        body.append(make('h2','Custom decks'));
        if(!decks.length)body.append(make('p','Give a deck a name and pick the articles you want to keep together.'));
        const covers=make('div');covers.className='personal-deck-grid';
        decks.forEach((d,i)=>{
          const b=btn(d.name+' · '+d.cards.length+' cards',()=>{active=i;show();});
          b.prepend(window.WikiDeckGallery.cover(window.OddWorldAtlas.byId.get(d.cards[0])||available.find(c=>c.id===d.cards[0]),d.name));
          covers.append(b);
        });body.append(covers);
        const form=make('form');const label=make('label','New deck name');const input=make('input');input.maxLength=48;input.required=true;input.placeholder='e.g. Things that fly';label.append(input);
        const create=make('button','Create deck');create.className='btn btn-light';form.append(label,create);
        form.onsubmit=e=>{e.preventDefault();const name=input.value.trim();if(!name)return;decks.push({name,cards:[]});api.state.story.decks=decks;api.save();active=decks.length-1;show();};
        body.append(form);return;
      }
      body.append(btn('All decks',()=>{active=-1;show();}),make('h2',deck.name));
      const count=make('p');body.append(count);
      const update=()=>{count.textContent=deck.cards.length+' cards in this deck';};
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
    if(studio.has(card?.id))img.src='assets/illustrator/'+card.id+'.webp';
    else if(card?.id==='q171344'||card?.id==='q130777')img.src='assets/portraits/'+card.id+'.webp';
    else if(card && card.source!=='catalog')img.src=card.image;
    else if(shelf)img.src='assets/cards/'+(images[shelf]||'cardcatalog')+'.webp';
    img.addEventListener('load',()=>{frame.classList.add('has-image');});
    frame.append(img);
    if(card?.source==='catalog'&&!studio.has(card.id)&&!['q171344','q130777'].includes(card.id)&&(card.atlas.filename||!shelf))window.OddWorldAtlas.attachImage(img,card);
    return frame;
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
      if (specimens.has(choice.value)) {
        for (const {edition, detail, subject} of specimens.get(choice.value)) {
          const card = cards.get(subject) || cardsByArticle.get(subject);
          const figure = node('figure');
          const face = window.OddBinder.cardFace(card.id, 'Full Art', {previewEdition:edition, interactive:false});
          const caption = node('figcaption');
          caption.append(node('strong', edition.name), node('span', detail));
          figure.append(face, caption);
          grid.append(figure);
        }
        return;
      }
      const ids=choice.value?styles.map(()=>choice.value):plates;
      ids.forEach((id,index)=>{
        const style=styles[index%styles.length];
        // A sample is an ordinary, reproducible print rendered without minting a copy.
        let grade=273501+index*73661;
        while(window.WikiPrintTreatment(id,'Full Art',grade)!==style)grade++;
        const fig=node('figure'),face=window.OddBinder.cardFace(id,'Full Art',{condition:grade,interactive:false});
        fig.append(face,node('figcaption',style||'Original color'),window.WikiMarketHistory.prices(cards.get(id),'Full Art'));grid.append(fig);
      });
    }
    choice.onchange=show;
    dialog.append(head,node('p','Preview each edition on a subject that can pull it. Choose a named card to compare its finishes.'),filter,grid);
    document.body.append(dialog);show();dialog.showModal();
  }
  function render(root,api){
    const world=window.OddWorldAtlas;
    const owned=new Set(Object.keys(api.state.collection).filter(api.owned));
    for(const c of window.ODD_CARDS)if(c.canonicalId&&owned.has(c.id))owned.add(c.canonicalId);
    const entries=window.OddCatalogBrowser.collectingDecks().map(deck=>({deck,held:deck.cards.reduce((n,c)=>n+Number(deck.binder?api.owned(c.id):owned.has(c.id)),0)}));
    const filter=node('input');filter.type='search';filter.placeholder='Search decks or card names';filter.setAttribute('aria-label',filter.placeholder);
    const shelf=node('select');shelf.setAttribute('aria-label','Deck shelf');shelf.add(new Option('All shelves',''));
    [...new Set(entries.map(e=>e.deck.shelf))].sort().forEach(s=>shelf.add(new Option(s,s)));
    const custom=node('button','Custom decks','btn btn-line');custom.type='button';custom.onclick=()=>window.OddDecks.open(api);
    const mySets=node('a','My Sets','btn btn-light');mySets.href='#binder';
    const gallery=node('button','Full Art gallery','btn btn-light');gallery.type='button';gallery.onclick=fullArtGallery;
    const actions=node('div',null,'full-art-actions');const pocket=node('button','Pocket Series','btn btn-light');pocket.type='button';
    pocket.onclick=()=>{filter.value='';shelf.value='Pocket Series';limit=20;update();};
    const famous=node('button','Famous Faces','btn btn-light');famous.type='button';
    famous.onclick=()=>{filter.value='';shelf.value='Famous Faces';limit=20;update();};
    const cabinet=node('button','Cabinet Editions','btn btn-light');cabinet.type='button';
    cabinet.onclick=()=>{filter.value='';shelf.value='Cabinet Editions';limit=24;update();};
    const weird=node('button','The Weird Desk','btn btn-light');weird.type='button';
    weird.onclick=()=>{filter.value='';shelf.value='The Weird Desk';limit=24;update();};
    actions.append(mySets,weird,cabinet,famous,pocket,gallery,custom);
    const head=node('div',null,'pagehead');head.append(node('h1','Collecting decks'),actions);
    const banner=node('div',null,'deck-banner');
    for(const [id,label,title] of [['q74363','Seahorse','Coastal Waters'],['q30535','Peregrine falcon','Birds of Prey'],['q2191516','Pangolin','Mammal Diversity']]){
      const card=world.byId.get(id);
      const related=world.decks.filter(d=>d.title===title);
      if(!related.length)continue;
      const deck=related[0],b=node('button');b.type='button';b.onclick=()=>{location.hash='decks/'+encodeURIComponent(deck.rewardKey);};
      b.append(cover(card),node('small',label+' · Illustrator'),node('strong',deck.title));banner.append(b);
    }
    const tools=node('div',null,'deck-tools');tools.append(filter,shelf);
    const count=node('p',null,'deck-count');count.setAttribute('role','status');
    const grid=node('div',null,'deck-gallery'),more=node('button','Show more decks','btn btn-line');more.type='button';
    let limit=18;
    function update(){
      const q=filter.value.trim().toLowerCase();
      const featured=new Set(['Screen Actors','Film Directors','Jazz Players','Artists at Work','Lives in Science','Inventors at Work','The Writers’ Desk','Expeditions','Company Founders','Sporting Lives']);
      const found=entries.filter(({deck:d})=>(!shelf.value||d.shelf===shelf.value)&&(d.title.toLowerCase().includes(q)||d.cards.some(c=>c.article.toLowerCase().includes(q)))).sort((a,b)=>Number(b.held>0)-Number(a.held>0)||Number(featured.has(b.deck.title))-Number(featured.has(a.deck.title))||a.deck.title.localeCompare(b.deck.title));
      count.textContent=found.length+' collecting decks';grid.replaceChildren();
      for(const {deck,held} of found.slice(0,limit)){
        const b=node('button',null,'deck-box');b.type='button';b.onclick=()=>{location.hash='decks/'+encodeURIComponent(deck.rewardKey);};
        const matched=q&&!deck.title.toLowerCase().includes(q)?deck.cards.find(c=>c.article.toLowerCase().includes(q)):null;
        const c=matched||deck.cards.find(c=>studio.has(c.id))||deck.cards.find(c=>c.source!=='catalog')||deck.cards.find(c=>c.atlas?.filename)||deck.cards[0];
        const progress=node('progress');progress.max=deck.cards.length;progress.value=held;progress.setAttribute('aria-label',deck.title+' collected');
        b.append(cover(c,deck.title,deck.shelf),node('small',deck.shelf),node('strong',deck.title),node('span',held+' / '+deck.cards.length+' collected'),progress,
          node('span',window.OddEngine.deckRewardLabel(deck),'deck-prize'));
        if(api.state.pinnedSets.includes(deck.binder?deck.id:deck.rewardKey))b.append(node('small','Pinned in My Sets','deck-pin-label'));
        if(matched)b.append(node('small','Includes '+matched.article));grid.append(b);
      }
      more.hidden=limit>=found.length;if(!found.length)grid.append(node('p','No decks match this search.'));
    }
    filter.oninput=shelf.onchange=()=>{limit=18;update();};more.onclick=()=>{limit+=18;update();};
    root.replaceChildren(head,banner,tools,count,grid,more);update();
  }
  window.WikiDeckGallery={render,cover};
})();
