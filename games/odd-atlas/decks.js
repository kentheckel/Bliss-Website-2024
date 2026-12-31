// The original custom binder saves contain article IDs, never physical prints.
// Keep their names, order and contents as reading lists, separate from filing.
(() => {
  'use strict';
  const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
  const btn=(label,fn,cls='btn btn-line')=>{const b=make('button',label,cls);b.type='button';b.onclick=fn;return b;};
  const byId=new Map(window.ODD_CARDS.map(card=>[card.id,card]));
  const count=n=>n+' article'+(n===1?'':'s');
  function open(api){
    const dialog=make('dialog',null,'guide-dlg decks-dlg');
    dialog.setAttribute('aria-label','Reading lists');
    const top=make('header',null,'dialog-top'),body=make('section',null,'guide-inner');
    const feedback=make('p',null,'reading-message');
    feedback.setAttribute('role','status');
    const close=btn('Close',()=>dialog.close());
    const back=btn('‹ All lists',()=>show());
    top.append(back,close);
    dialog.append(top,feedback,body);
    const lifetime=new AbortController();
    window.addEventListener('hashchange',close.onclick,{signal:lifetime.signal});
    dialog.onclose=()=>{lifetime.abort();dialog.remove();};
    document.body.append(dialog);
    function show(i=-1,adding=false){
      const lists=api.state.story.decks||[];
      const list=lists[i];
      const snapshot=JSON.stringify(lists);
      top.replaceChildren(list?back:make('span','My Cards'),close);
      const title=make('h2',list?list.name:'Reading lists');
      title.tabIndex=-1;
      body.replaceChildren(title);
      feedback.textContent='';
      if(dialog.open){dialog.scrollTop=0;title.focus({preventScroll:true});}
      // The active index may now point to a different list after a cloud
      // restore. Commit against exactly the library this collector reviewed.
      function save(edit,next=i,add=false){
        const ok=window.OddEngine.campaignTransaction(s=>{
          const current=s.story.decks??=[];
          if(!Array.isArray(current)||JSON.stringify(current)!==snapshot)return false;
          return edit(current);
        },true);
        if(ok){show(next,add);return;}
        feedback.replaceChildren('List not saved. Check for updates and try again. ',btn('Reload lists',()=>show()));
        feedback.scrollIntoView({block:'nearest'});
      }
      function nameForm(){
        const form=make('form'),label=make('label',list?'List name':'New list name'),input=make('input');
        input.type='text';input.required=true;input.maxLength=48;input.pattern='.*\\S.*';
        input.value=list?.name||'';input.placeholder='Things that fly';
        label.append(input);
        form.append(label,make('button',list?'Rename':'Create list','btn btn-light'));
        form.onsubmit=event=>{
          event.preventDefault();
          const name=input.value.trim();
          if(!name)return;
          if(list)save(rows=>{rows[i].name=name;return true;});
          else save(rows=>{rows.push({name,cards:[]});return true;},lists.length,true);
        };
        return form;
      }
      if(!list){
        body.append(make('p','Group articles from My Cards to revisit later. A list never moves or protects a print.'),nameForm());
        const covers=make('div',null,'personal-deck-grid');
        if(Array.isArray(lists))lists.forEach((d,j)=>{
          if(!d||typeof d.name!=='string'||!Array.isArray(d.cards))return;
          const b=btn(d.name,()=>show(j));
          b.prepend(window.WikiDeckGallery.cover(byId.get(d.cards[0]),d.name));
          b.append(make('small',count(d.cards.length)));
          covers.append(b);
        });
        body.append(covers);
        return;
      }
      const toolbar=make('div',null,'reading-actions');
      const toggle=btn(adding?'View list':'Add articles',()=>show(i,!adding),'btn btn-light');
      toolbar.append(make('span',count(list.cards.length)),toggle);
      const search=make('input');
      search.type='search';search.placeholder=adding?'Search My Cards':'Search this list';
      search.setAttribute('aria-label',search.placeholder);
      const grid=make('div',null,'reading-grid');
      const more=btn('Show more articles',()=>{limit+=40;paint();});
      const selected=new Set(list.cards);
      const ids=adding?Object.keys(api.state.collection).filter(id=>byId.has(id)&&api.owned(id)&&!selected.has(id))
        .sort((a,b)=>byId.get(a).title.localeCompare(byId.get(b).title)):list.cards;
      let limit=40;
      function paint(){
        const q=search.value.trim().toLocaleLowerCase();
        const filtered=q?ids.filter(id=>byId.get(id)?.title.toLocaleLowerCase().includes(q)):ids;
        grid.replaceChildren();
        for(const id of filtered.slice(0,limit)){
          const card=byId.get(id),name=card?.title||'Unavailable article';
          const row=make('div',null,'reading-row');
          const held=card&&api.owned(id);
          const preview=btn(null,()=>{
            if(api.owned(id))api.inspect(id);
            else {
              dialog.close();
              window.OddCatalogBrowser.showCardRoutes(card,api);
            }
          },'reading-article');
          preview.disabled=!card;
          const label=make('span',name);
          if(card)label.append(make('small',held?'Inspect card':'Find a copy'));
          preview.append(window.WikiDeckGallery.cover(card,name),label);
          const change=btn(adding?'Add':'Remove',()=>{
            const y=dialog.scrollTop,text=search.value;
            save(rows=>{
              const cards=rows[i].cards;
              if(adding){
                if(!api.owned(id)||cards.includes(id))return false;
                cards.push(id);
              }else cards.splice(cards.indexOf(id),1);
              return true;
            },i,adding);
            const field=body.querySelector('input[type=search]');
            if(field&&field!==search){
              field.value=text;
              field.dispatchEvent(new Event('input'));
              field.focus({preventScroll:true});dialog.scrollTop=y;
            }
          },'reading-change');
          change.setAttribute('aria-label',(adding?'Add ':'Remove ')+name);
          row.append(preview,change);grid.append(row);
        }
        more.hidden=filtered.length<=limit;
        if(!filtered.length)grid.append(make('p',q?'No articles match.':adding?'No other articles in My Cards.':'Add articles from My Cards to get started.'));
      }
      search.oninput=()=>{limit=40;paint();};
      body.append(toolbar,search,grid,more);
      paint();
      const edit=make('details'),remove=btn('Delete list',()=>{
        remove.replaceWith(make('p','Delete “'+list.name+'”? Your cards will stay in My Cards.'),
          btn('Keep list',()=>show(i)),btn('Confirm deletion',()=>save(rows=>{rows.splice(i,1);return true;},-1)));
      });
      edit.append(make('summary','Rename or delete list'),nameForm(),remove);
      body.append(edit);
    }
    show();dialog.showModal();
  }
  window.OddDecks={open};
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
    else if(shelf&&!card)img.src='assets/cards/'+(images[shelf]||'cardcatalog')+'.webp';
    img.addEventListener('load',()=>{frame.classList.add('has-image');});
    frame.append(img);
    if(!portrait&&card?.source==='catalog'&&!studio.has(card.id)&&!['q171344','q130777'].includes(card.id))window.OddWorldAtlas.attachImage(img,card);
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
    const remaining=books.filter(d=>!filing.completed(d));
    if(!remaining.length)return null;
    const complete=books.length-remaining.length;
    const link=node('a',null,'edition-door'),fan=node('span',null,'edition-fan'),text=node('span');
    link.href='#binder/discover/editions';
    for(const d of remaining.slice(0,3))fan.append(editionCover(d));
    text.append(node('strong','Edition binders'),node('small',complete+' / '+books.length+' complete · Up to $10,000'));
    link.append(fan,text,node('span','›'));
    return link;
  }
  function fullArtGallery(api,photoFilter='all') {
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
    const subjectCard=subject=>cards.get(subject)||cardsByArticle.get(subject);
    const priority=rows=>rows[0].edition.photo?2:rows[0].subjects?1:0;
    const groups=[...specimens].sort(([,a],[,b])=>priority(b)-priority(a));
    for (const [group,rows] of groups) choice.add(new Option(group+' · '+rows.length,group));
    choice.add(new Option('Featured prints',''));
    for(const id of plates)choice.add(new Option(cards.get(id).title,id));
    const filter=node('label','Compare prints');filter.append(choice);
    const grid=node('div',null,'full-art-grid');
    // Page the article photos before creating faces, image requests or inspector
    // copies. Keep the series order so the two Wright prints stay together.
    const pageSize=12;
    const tools=node('div',null,'photo-tools'),search=node('input',null,'photo-search');
    search.type='search';search.placeholder='Search cards, editions or captions';
    search.setAttribute('aria-label',search.placeholder);
    const count=node('span',null,'photo-count');
    count.setAttribute('role','status');
    const fold=text=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[’']/g,'');
    const photoIndex=new Map(),viewCounts=new Map();
    let latestCollection=1;
    for(const [,rows] of groups)if(rows[0].edition.photo){
      for(const row of rows){
        const card=subjectCard(row.subject);
        latestCollection=Math.max(latestCollection,row.edition.collection);
        viewCounts.set(row.subject,(viewCounts.get(row.subject)||0)+1);
        photoIndex.set(row,fold([card.title,card.article,row.edition.name,row.edition.photo.caption].join(' ')));
      }
    }
    let page=1;
    function turn(to){
      page=to;
      show();
      dialog.scrollTop=0;
      // Keep keyboard navigation at the top of the newly selected page.
      topPager.jump.focus({preventScroll:true});
    }
    function pager(position){
      const bar=node('nav',null,'photo-pager');
      bar.setAttribute('aria-label','Photo pages, '+position);
      const prev=node('button','Previous','photo-prev'),next=node('button','Next','photo-next');
      prev.type=next.type='button';
      prev.onclick=()=>turn(page-1);
      next.onclick=()=>turn(page+1);
      const jump=node('select',null,'photo-page');
      jump.setAttribute('aria-label','Photo page, '+position);
      jump.onchange=()=>turn(Number(jump.value));
      bar.append(prev,jump,next);
      function update(pages){
        bar.hidden=pages<=1;
        if(bar.hidden)return;
        if(jump.options.length!==pages){
          jump.replaceChildren();
          for(let i=1;i<=pages;i++)jump.add(new Option('Page '+i+' of '+pages,i));
        }
        jump.value=String(page);
        prev.disabled=page===1;
        next.disabled=page===pages;
      }
      return {bar,jump,update};
    }
    const topPager=pager('above prints'),bottomPager=pager('below prints');
    const clear=node('button','Clear search','photo-clear');
    clear.type='button';
    search.oninput=()=>{page=1;show();};
    clear.onclick=()=>{search.value='';search.oninput();search.focus();};
    const filters=node('div',null,'photo-filters');
    filters.setAttribute('role','group');
    filters.setAttribute('aria-label','Filter article prints');
    for(const [id,label] of [['all','All'],['new','New prints'],['pairs','Pairs'],['trios','Trios']]){
      const button=node('button',label);
      button.type='button';
      button.dataset.views=id;
      button.setAttribute('aria-pressed',String(id===photoFilter));
      button.onclick=()=>{
        photoFilter=id;
        for(const btn of filters.children)btn.setAttribute('aria-pressed',String(btn===button));
        page=1;show();
      };
      filters.append(button);
    }
    tools.append(search,filters,count,clear,topPager.bar);
    function photoPage(rows){
      const terms=fold(search.value).split(/\s+/).filter(Boolean);
      // Match a caption within a set and show the other views beside it.
      // Both two and three divide the page size, keeping each set together.
      const matches=row=>terms.every(term=>photoIndex.get(row).includes(term));
      const size=photoFilter==='pairs'?2:photoFilter==='trios'?3:0;
      const subjects=size?new Set(rows.filter(matches).map(row=>row.subject)):null;
      const found=rows.filter(row=>size
        ? viewCounts.get(row.subject)===size&&subjects.has(row.subject)
        : (photoFilter!=='new'||row.edition.collection===latestCollection)&&matches(row));
      const pages=Math.ceil(found.length/pageSize);
      topPager.update(pages);
      bottomPager.update(pages);
      const start=(page-1)*pageSize;
      const end=Math.min(start+pageSize,found.length);
      count.textContent=found.length?(start+1)+'–'+end+' of '+found.length+' photo edition'+(found.length===1?'':'s'):'No photo editions match.';
      clear.hidden=found.length!==0;
      return found.slice(start,end);
    }
    function packOdds(copy){
      const details=node('details',null,'print-odds');
      const list=node('ul');
      details.append(node('summary','Estimated pack odds'),list);
      function update(){
        if(!details.open||!copy.previewEdition)return;
        const card={...cards.get(copy.subject),editionKeys:[copy.previewEdition.key]};
        const options=window.OddCatalogBrowser.retailOptions(card,window.OddEngine);
        list.replaceChildren();
        for(const {pack,score,lock} of options){
          const pct=(100*score).toLocaleString(undefined,{maximumSignificantDigits:3});
          const row=node('li',pack.title+' · '+pct+'%');
          if(lock)row.append(node('small',lock));
          list.append(row);
        }
        if(!options.length)list.append(node('li','No eligible packs in the shop today.'));
      }
      details.ontoggle=update;
      return {details,update};
    }
    function show(){
      grid.replaceChildren();
      const series=specimens.get(choice.value);
      const photos=!!series?.[0]?.edition.photo;
      tools.hidden=!photos;
      if(!photos)bottomPager.bar.hidden=true;
      const group=photos?photoPage(series):series;
      const ids=choice.value?styles.map(()=>choice.value):plates;
      const previews=group?group.map(({edition,subject})=>{
        const card=subjectCard(subject);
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
        const fig=node('figure'),caption=node('figcaption');
        const find=node('button',null,'btn btn-line');
        find.type='button';
        let links;
        function renderPrint(){
          const face=window.OddBinder.cardFace(copy.subject,copy.finish,{condition:grade,previewEdition:copy.previewEdition,interactive:false});
          const trigger=window.WikiInspectCard.trigger(face,previews,copy,'Full Art gallery');
          if(fig.firstChild)fig.firstChild.replaceWith(trigger);
          else fig.append(trigger,caption,find);
          // Follow the current preview when comparing a photo or choosing a
          // new subject. Only a named edition has a specific stamp to find.
          const card=cards.get(copy.subject),edition=copy.previewEdition;
          const wanted=edition?{...card,editionKeys:[edition.key],editionLabel:edition.name}:card;
          find.textContent=edition?'Find this edition':'Find card · any finish';
          find.setAttribute('aria-label',find.textContent+' · '+card.title+(edition?' · '+edition.name:''));
          find.onclick=()=>window.OddCatalogBrowser.showCardRoutes(wanted,api,undefined,null,null,dialog);
          links?.remove();
          if(edition){
            links=window.OddCatalogBrowser.binderLinks(card,api,edition);
            fig.append(links);
          }
        }
        renderPrint();
        if(previewEdition){
          const {detail,subjects}=group[index];
          caption.append(node('strong',previewEdition.name),node('span',detail));
          if(previewEdition.photo){
            const compare=node('button','Show standard card','view-compare');
            compare.type='button';
            const odds=packOdds(copy);
            compare.onclick=()=>{
              const standard=!!copy.previewEdition;
              copy.finish=standard?'Standard':'Full Art';
              copy.previewEdition=standard?undefined:previewEdition;
              compare.textContent=standard?'Show photo edition':'Show standard card';
              odds.details.hidden=standard;
              if(!standard)odds.update();
              renderPrint();
            };
            caption.append(compare,odds.details);
          } else if (subjects) {
            const picker=node('select',null,'print-subject');
            picker.setAttribute('aria-label','Preview '+previewEdition.name+' on another card');
            for (const card of [...subjects.map(subjectCard),cards.get('cube')]) {
              picker.add(new Option(card.title,card.id));
            }
            // The inspector navigates the same ephemeral copies. No inventory writes.
            const odds=packOdds(copy);
            picker.onchange=()=>{copy.subject=picker.value;renderPrint();odds.update();};
            caption.append(picker,odds.details);
          }
        } else {
          caption.textContent=styles[index%styles.length]||'Original color';
          fig.append(window.WikiMarketHistory.prices(cards.get(subject),finish));
        }
        grid.append(fig);
      });
    }
    choice.onchange=show;
    dialog.append(head,node('p','Tap a print to see it in 3D. Compare article photos with the standard card or choose another series to try a design on different subjects.'),filter,tools,grid,bottomPager.bar);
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
    const catalog=window.OddCatalogBrowser.collectingDecks().filter(deck=>!filing.completed(deck));
    const pins=new Map(api.state.pinnedSets.map((key,i)=>[key,i+1]));
    const entries=[];
    for(const deck of catalog){
      const key=keyOf(deck),order=pins.get(key)||0;
      if(!discover&&!order)continue;
      const amount=filing.count(deck),left=deck.cards.length-amount;
      const ready=order?0:filing.readyOnPin(deck);
      entries.push({deck,key,order,amount,left,ready,percent:amount/deck.cards.length,
        reward:window.OddEngine.deckPrize(deck)});
    }
    if(!entries.length){
      const empty=node('section',null,'binder-welcome');
      if(!catalog.length){
        const completed=node('a','View completed binders','btn btn-light');completed.href='#binder/completed';
        empty.append(node('h2','All binders complete'),node('p','You’ve finished every binder in Discover.'),completed);
        root.append(empty);
        return;
      }
      const sample=node('span',null,'binder-samples');
      for(const d of catalog.slice(0,3))sample.append(jacket(d));
      const find=node('a','Discover binders','btn btn-light');find.href='#binder/discover';
      const title=pins.size?'All pinned binders complete':'Pin your first binder';
      const message=pins.size?'Find your finished binders in Completed or pin a new one to work on.':
        'Pin a binder to track it here and in the Pack Room. Each print fits one pocket at a time.';
      empty.append(sample,node('h2',title),node('p',message),find);
      root.append(empty);
      // Offer a small project without steering a collector away from the
      // binder that actually advanced on their first receipt.
      if(!Object.keys(api.state.wallet.deckHonors||{}).length){
        const deck=catalog.find(d=>d.rewardKey==='atlas:Collector favorites/Pocket Puzzles');
        const pack=window.OddMerch.editions.find(p=>p.id==='cabinet-finger-tricks');
        if(deck&&pack){
          const count=deck.cards.filter(card=>window.OddEngine.editionChance(pack.id,card)>0).length;
          const start=node('a',null,'binder-starter'),art=node('img'),text=node('span');
          start.href='#binder/'+encodeURIComponent(keyOf(deck));
          art.src=pack.art;art.alt='';
          text.append(node('strong','Try '+deck.title+' ›'),node('small',
            pack.title+' can supply '+count+' of '+deck.cards.length+' cards. See “Where to open” for free refills.'));
          start.append(art,text);
          root.append(start);
        }
      }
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
      if(shelf.selectedIndex<0)shelf.value=view.shelf='';
      fresh.type='checkbox';fresh.checked=view.onlyNew;
      const label=node('label');label.append(fresh,'Unpinned only');
      tools.append(filter,shelf);
      root.append(tools);
      if(door)root.append(door);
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
      numbers.append(node('span',amount+' / '+deck.cards.length),node('span',left===1||view.sort==='closest'?left+' left':Math.floor(row.percent*100)+'%'));
      open.append(art,meta,title);
      if(q&&!deck.title.toLowerCase().includes(q)){
        if(deck.volume?.toLowerCase().includes(q))open.append(node('small',deck.volume,'binder-match'));
        const match=deck.cards.find(c=>matches(c,q));
        if(match)open.append(node('small','Includes '+(match.editionLabel||match.article||match.title),'binder-match'));
      }
      if(row.ready)open.append(node('small',row.ready===left?'Pin to complete':'Pin to file '+row.ready+' now','binder-ready'));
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
        const host=root.closest('#main');
        // A new pin can finish a featured binder as well as remove its tile.
        window.OddBinder.render(host,api);
        const find=id=>id&&host.querySelector('[data-ob-set="'+CSS.escape(id)+'"]');
        const target=find(key)||find(nextKey);
        if(target){
          const delta=target.getBoundingClientRect().top-y;
          if(getComputedStyle(host).overflowY==='auto')host.scrollTop+=delta;
          else window.scrollBy(0,delta);
        }
        (target?.querySelector('.binder-quick-pin')||host.querySelector('.deck-tools input,.binder-welcome a'))?.focus({preventScroll:true});
      }
      return tile;
    }
    const matches=(card,q)=>[card.article,card.title,card.editionLabel].some(v=>v?.toLowerCase().includes(q));
    function update(){
      const q=filter.value.trim().toLowerCase();
      const found=entries.filter(({deck,order})=>(!fresh.checked||!order)&&(!shelf.value||shelfOf(deck)===shelf.value)&&
        (!q||deck.title.toLowerCase().includes(q)||deck.volume?.toLowerCase().includes(q)||deck.cards.some(card=>matches(card,q))));
      if(door)door.hidden=!!(q||shelf.value||fresh.checked);
      hint.hidden=view.sort!=='value';
      if(!hint.hidden)for(const row of found)row.value??=row.deck.cards.reduce((sum,c)=>sum+
        (c.source==='story'||c.source==='mastery'||c.campaignFinish?0:window.OddExchange.price(c,'Standard')),0);
      found.sort((a,b)=>{
        const byName=a.deck.title.localeCompare(b.deck.title);
        if(view.sort==='name')return byName;
        if(view.sort==='newest')return b.order-a.order;
        if(view.sort==='closest')return (a.left-a.ready)-(b.left-b.ready)||b.percent-a.percent||byName;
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
