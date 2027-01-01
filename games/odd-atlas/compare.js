(() => {
  'use strict';
  const cards=new Map(window.ODD_CARDS.map(card=>[card.id,card]));
  const fmt=n=>n.toLocaleString();
  const float=n=>(n/1e6).toFixed(6);
  const key=card=>OACampaignCollection.subjectKey(card);
  const tabs=[
    ['missing','I need','Cards they own that you’re missing.'],
    ['wanted','Matches','Your cards they’re missing or have on their wishlist.'],
    ['better','Floats','Their prints in better condition than your best copy of the same edition.'],
    ['last','Binders','One empty pocket left. A print can fill one binder at a time.'],
    ['full','Full Art','Full Art editions missing from your collection.']
  ];
  function add(map,id,item){
    if(!map.has(id))map.set(id,[]);
    map.get(id).push(item);
  }
  function held(state){
    const copies=[];
    for(const [subject,group] of Object.entries(state.collection)){
      for(const [finish,serials] of Object.entries(group.serials||{})){
        serials.forEach((serial,i)=>copies.push({subject,finish,serial,grade:group.prints?.[finish]?.[i]}));
      }
    }
    return copies;
  }
  // Subject counts collapse duplicate articles. Condition compares identical
  // editions. A binder pocket has its own eligibility rules, including swaps.
  function index(copies,marks=new Map()){
    const subjects=new Map(),editions=new Map(),byId=new Map(),styles=new Set(),seen=new Set();
    for(const copy of copies){
      const card=cards.get(copy.subject);
      if(!card||!copy.serial||seen.has(copy.serial)||!Number.isInteger(copy.grade))continue;
      seen.add(copy.serial);
      const article=key(card),finish=card.campaignFinish||copy.finish;
      const label=OddBinder.editionLabel({kind:copy.finish,grade:copy.grade,serial:copy.serial,card});
      const style=label.replace(/Misprint № [a-zA-Z0-9]+$/,'Misprint');
      const edition=JSON.stringify([card.id,copy.finish,style]);
      const marked=marks.get(copy.serial);
      const trade=!!marked&&marked.subject===copy.subject&&marked.finish===copy.finish&&marked.grade===copy.grade;
      const item={card,copy,label,style,trade,full:finish==='Full Art'};
      if(item.full)styles.add(style);
      add(subjects,article,item);add(editions,edition,item);add(byId,card.id,item);
    }
    return {subjects,editions,byId,styles};
  }
  function compare(profile,state=OddEngine.state){
    if(profile?.relation!=='friend'||!Array.isArray(profile.collection))return null;
    const mine=index(held(state));
    const theirs=index(profile.collection,new Map((profile.forTrade||[]).map(c=>[c.serial,c])));
    const wishes=new Set((profile.wishlist||[]).filter(id=>cards.has(id)).map(id=>key(cards.get(id))));
    const filing=WikiFiling.index(state);
    const groups={missing:[],wanted:[],better:[],last:[],full:[]};
    const grade=(a,b)=>a.copy.grade-b.copy.grade;
    const firstTrade=(a,b)=>Number(b.trade)-Number(a.trade)||grade(a,b);
    for(const deck of [...OddCatalogBrowser.collectingDecks(),...OACampaignCollection.rewardDecks]){
      if(!deck.cards.length||filing.count(deck)!==deck.cards.length-1)continue;
      const pocket=deck.cards.find(card=>!filing.slot(deck,card));
      if(!pocket)continue;
      const matches=WikiFiling.subjects(deck,pocket).flatMap(id=>theirs.byId.get(id)||[])
        .filter(item=>!deck.edition||WikiFiling.accepts(deck,pocket,item.copy));
      if(!matches.length)continue;
      for(const item of matches){
        (item.binders??=[]).push(deck.title);
      }
      groups.last.push({matches:matches.sort(firstTrade),deck,pocket});
    }
    for(const [article,matches] of theirs.subjects){
      if(mine.subjects.has(article))continue;
      // Two copies of the same article can have different edition stamps.
      matches.sort((a,b)=>Number(!!b.binders)-Number(!!a.binders)||firstTrade(a,b));
      groups.missing.push({matches,last:!!matches[0].binders});
    }
    for(const [article,matches] of mine.subjects){
      const wished=wishes.has(article);
      if(!wished&&theirs.subjects.has(article))continue;
      // Put unfiled copies first. Sharing one never commits a transfer.
      for(const m of matches){
        const home=filing.bySerial.get(m.copy.serial);
        if(home)m.protection='Filed in '+home.deck.title;
        else if(state.story.excludePrintStars!==false&&state.story.printStars?.[m.copy.serial])m.protection='Protected favorite';
        else if(!OddExchange.price(m.card,m.copy.finish))m.protection='Collection only';
      }
      matches.sort((a,b)=>Number(!!a.protection)-Number(!!b.protection)||grade(a,b));
      groups.wanted.push({matches,wished});
    }
    for(const [edition,matches] of theirs.editions){
      const own=mine.editions.get(edition);
      if(own){
        const best=own.reduce((a,b)=>grade(a,b)<=0?a:b);
        const better=matches.filter(item=>grade(item,best)<0).sort(grade);
        if(better.length)groups.better.push({matches:better,best});
      }else if(matches[0].full){
        groups.full.push({matches:matches.sort(firstTrade),novel:!mine.styles.has(matches[0].style)});
      }
    }
    const prioritize=flag=>(a,b)=>Number(!!b[flag])-Number(!!a[flag])||
      Number(b.matches[0].trade)-Number(a.matches[0].trade)||a.matches[0].card.title.localeCompare(b.matches[0].card.title);
    groups.missing.sort(prioritize('last'));
    groups.wanted.sort(prioritize('wished'));
    groups.full.sort(prioritize('novel'));
    groups.better.sort((a,b)=>grade(a.matches[0],b.matches[0]));
    return groups;
  }

  function el(tag,text,cls){
    const n=document.createElement(tag);
    if(text!=null)n.textContent=text;
    if(cls)n.className=cls;
    return n;
  }
  function button(text,action,cls='wf-btn'){
    const b=el('button',text,cls);b.type='button';b.onclick=action;return b;
  }
  function findLabel(copy){
    if(window.WikiMonthly?.isSerial(copy.serial))return 'Monthly challenges';
    return OddCatalogBrowser.earnedOnly(cards.get(copy.subject))?'How to earn':'Find this edition';
  }
  // Match the edition without passing anyone's identity or exact serial to
  // the market. Some treatments, including Black & White, have no stamp.
  function findPrint(copy,backLabel='Back to comparison'){
    const {subject,finish,grade,serial}=copy,card=cards.get(subject);
    if(!card)return;
    if(window.WikiMonthly?.isSerial(serial))return OddCounter.open('monthly',null,null,backLabel);
    const rule=OddBinder.editionLabel({card,kind:finish,grade,serial}).replace(/Misprint № [a-zA-Z0-9]+$/,'Misprint');
    const request={label:'Shared collection',rule,grade,back:'‹ '+backLabel};
    if(serial[20]==='z')request.stamp=serial.slice(21);
    else request.treatment=WikiPrintTreatment(subject,finish,grade,serial);
    const target={...card,finish,request};
    const edition=finish==='Full Art'&&WikiSpecialPrints.edition(serial);
    if(edition){
      target.editionKeys=[edition.key];
      target.editionLabel=edition.name;
    }
    return OddCatalogBrowser.showCardRoutes(target,OddEngine,id=>{
      // A collector can also be visited through a seller over the shop.
      // Reopen that shared dialog on top of the comparison.
      document.querySelector('#guide-dialog[open]')?.close();
      WikiOpenShop(id);
    });
  }
  function open(profile){
    let groups=compare(profile);
    if(!groups)return;
    const owner=window.OddAccount?.storageKey;
    const dialog=el('dialog',null,'wf-room wc-room');
    const header=el('header',null,'wf-head'),close=button('×',()=>dialog.close(),'wf-btn wf-close');
    const identity=el('div',null,'wc-identity');
    const name=profile.name||'Collector';
    const avatar=el('span',Array.from(name)[0].toUpperCase(),'wc-avatar');
    avatar.setAttribute('aria-hidden','true');
    if(/^data:image\/jpeg;base64,/.test(profile.avatar)){
      const image=el('img');image.src=profile.avatar;image.alt='';avatar.replaceChildren(image);
    }
    identity.append(el('h2','Compare collections'),el('p','You & '+name,'wc-name'));
    close.setAttribute('aria-label','Close');header.append(avatar,identity,close);
    dialog.setAttribute('aria-label','Compare collections');dialog.setAttribute('closedby','any');
    const body=el('div',null,'wf-content');
    const nav=el('nav',null,'wc-filters'),explain=el('p',null,'wf-note'),tools=el('div',null,'wc-tools');
    nav.setAttribute('aria-label','Collection comparisons');
    const query=el('input',null,'wf-input');query.type='search';query.placeholder='Card, edition or binder';
    query.setAttribute('aria-label','Search comparison');
    const trade=button('For trade',()=>{onlyTrade=!onlyTrade;refresh();});
    const styles=button('New styles only',()=>{onlyStyles=!onlyStyles;refresh();});
    const wishlist=button('Wishlist only',()=>{onlyWishes=!onlyWishes;refresh();});
    const overview=el('div',null,'wc-counts'),status=el('span',null,'wf-tag'),grid=el('div',null,'wc-grid');
    const clear=button('Clear filters',reset,'wc-clear');
    status.setAttribute('role','status');overview.append(status,clear);
    const opportunity=button('',()=>select('last'),'wc-lead');
    tools.append(query,trade,styles,wishlist);
    body.append(opportunity,explain,tools,overview,grid);dialog.append(header,nav,body);
    let active=groups.missing.length?'missing':groups.last.length?'last':tabs.find(t=>groups[t[0]].length)?.[0]||'missing';
    let onlyTrade=false,onlyStyles=false,onlyWishes=false,limit=16;
    const selection=new Map();
    function refresh(){limit=16;render();body.scrollTop=0;}
    function reset(){onlyTrade=onlyStyles=onlyWishes=false;query.value='';refresh();}
    function select(id){active=id;reset();}
    for(const [id,title] of tabs){
      const b=button('',()=>{if(active!==id)select(id);},'wc-filter');
      b.dataset.id=id;b.append(el('b'),el('span',title));nav.append(b);
    }

    function update(next=profile){
      if(!dialog.open)return;
      if(window.OddAccount?.storageKey!==owner){dialog.close();return;}
      profile=next;groups=compare(profile);
      if(!groups){dialog.close();return;}
      const y=body.scrollTop;
      render();
      body.scrollTop=y;
    }
    function manage(copy){
      // The inspector normally falls back to another copy of a subject.
      // A match must always open the specific print the player chose.
      const group=OddEngine.state.collection[copy.subject];
      const i=group?.serials?.[copy.finish]?.indexOf(copy.serial)??-1;
      if(i<0||group.prints?.[copy.finish]?.[i]!==copy.grade){update();return;}
      OddBinder.inspect(copy.subject,OddEngine,copy.finish,{serial:copy.serial,onDismiss(){
        update();
        if(dialog.open)grid.querySelector('[data-manage-print="'+CSS.escape(copy.serial)+'"]')?.focus({preventScroll:true});
      }});
    }
    function row(group,matches){
      const cell=el('article',null,'wc-row'),spec=el('div',null,'wc-spec');
      const details=el('div',null,'wc-details');
      const pick=el('select',null,'wc-pick');
      // Filing and protection changes can reorder copies within a group.
      const first=group.matches[0];
      const slot=JSON.stringify([active,group.deck?.rewardKey||group.deck?.title||
        (active==='wanted'||active==='missing'?key(first.card):[first.card.id,first.copy.finish,first.style])]);
      if(matches.length>1){
        pick.setAttribute('aria-label','Choose exact print');
        for(const [i,m] of matches.entries())pick.append(new Option((m.trade?'For trade · ':'')+
          m.label+' · '+float(m.copy.grade)+' · '+m.copy.serial.slice(-8),String(i)));
        const index=matches.findIndex(m=>m.copy.serial===selection.get(slot));
        if(index>=0)pick.selectedIndex=index;
        pick.onchange=()=>{
          const item=matches[pick.selectedIndex];
          selection.set(slot,item.copy.serial);
          draw(item);
        };
      }
      function draw(item){
        const {card,copy,label}=item;
        function inspect(){
          selection.set(slot,copy.serial);
          if(active==='wanted')manage(copy);
          else WikiFriends.inspect(profile,copy,update);
        }
        const art=button('',inspect,'wc-art');
        art.setAttribute('aria-label','Inspect '+card.title+' · '+label+' · '+float(copy.grade));
        const face=OddBinder.cardFace(copy.subject,copy.finish,{condition:copy.grade,serial:copy.serial,compact:true,interactive:false});
        art.append(face);
        const text=el('div',null,'wc-caption');
        if(group.wished)text.append(el('span','On their wishlist','wc-tag'));
        if(!group.deck&&item.binders?.length)text.append(el('span','Finishes '+item.binders[0],'wc-tag'));
        if(group.novel)text.append(el('span','New style','wc-tag'));
        if(group.deck)text.append(el('span','Finishes '+group.deck.title,'wc-tag'));
        text.append(button(card.title,inspect,'wc-title'),el('span',label,'wf-sub'),
          el('span',(group.best?'Theirs ':'Float ')+float(copy.grade),'wc-grade'));
        if(group.best){
          const mine=group.best.copy;
          text.append(button('Yours '+float(mine.grade),()=>WikiShare.open(mine),'wc-best'));
        }
        if(group.pocket&&group.pocket.id!==copy.subject)text.append(el('span','Fits the '+group.pocket.title+' pocket','wf-sub'));
        if(item.protection)text.append(el('span',item.protection,'wf-sub'));
        const action=el('div',null,'wc-foot');
        if(item.trade){
          if(window.WikiPrivateTrades)action.append(button('Offer a trade',()=>WikiPrivateTrades.open(profile,copy),'wf-btn wf-key'));
          else action.append(el('span','For trade','wc-tag'));
        }
        if(active==='wanted'){
          const managePrint=button('Manage my print',inspect,'wf-btn wf-key');
          managePrint.dataset.managePrint=copy.serial;
          action.append(managePrint,button('Share my print',()=>WikiShare.open(copy)));
        }else action.append(button(findLabel(copy),()=>findPrint(copy)));
        details.replaceChildren(text,action);
        spec.replaceChildren(art,details);
      }
      draw(matches[pick.selectedIndex]||matches[0]);cell.append(spec);
      if(matches.length>1)cell.append(pick);
      return cell;
    }

    function render(){
      for(const b of nav.children){
        const id=b.dataset.id;
        const n=groups[id].length;
        b.firstChild.textContent=fmt(n);
        b.firstChild.classList.toggle('wc-large',n>=1000);
        b.firstChild.classList.toggle('wc-zero',n===0);
        b.setAttribute('aria-pressed',String(id===active));
      }
      opportunity.hidden=active!=='missing'||!groups.last.length;
      if(!opportunity.hidden){
        const n=groups.last.length;
        opportunity.replaceChildren(el('span','✦'),el('strong',fmt(n)+(n===1?' binder is':' binders are')+' one print away'),el('span','›'));
      }
      query.placeholder=active==='last'?'Search binders or cards':'Card, edition or serial';
      explain.textContent=tabs.find(t=>t[0]===active)[2];
      trade.hidden=active==='wanted';trade.setAttribute('aria-pressed',String(onlyTrade));
      styles.hidden=active!=='full';styles.setAttribute('aria-pressed',String(onlyStyles));
      wishlist.hidden=active!=='wanted';wishlist.setAttribute('aria-pressed',String(onlyWishes));
      if(onlyStyles)explain.textContent='Full Art styles you don’t have on any card.';
      const q=query.value.trim().toLowerCase();
      clear.hidden=!(q||onlyStyles||onlyWishes||onlyTrade);
      const rows=[];
      for(const group of groups[active]){
        if((onlyStyles&&!group.novel)||(onlyWishes&&!group.wished))continue;
        const binder=group.deck&&(group.deck.title+' '+group.pocket.title).toLowerCase().includes(q);
        const matches=group.matches.filter(m=>(!onlyTrade||m.trade)&&(!q||binder||
          [m.card.title,m.label,m.copy.serial].join(' ').toLowerCase().includes(q)));
        if(matches.length)rows.push({group,matches});
      }
      const unit=active==='last'?'binder':active==='full'||active==='better'?'edition':'article';
      status.textContent=fmt(rows.length)+' '+unit+(rows.length===1?'':'s');
      grid.replaceChildren();
      if(!rows.length){
        const empty=el('div',null,'wc-empty');
        empty.append(el('strong',clear.hidden?'No matches here yet':'No matching cards'));
        if(!clear.hidden)empty.append(el('p','Clear filters to see all matches in this section.','wf-note'));
        else {
          const other=tabs.find(([id])=>groups[id].length);
          if(other)empty.append(button('View '+other[1],()=>select(other[0])));
        }
        grid.append(empty);
      }
      let offset=0;
      const more=button('Show more',()=>page(true));
      function page(focus){
        more.remove();
        const start=offset;
        if(focus)limit+=16;
        for(const {group,matches} of rows.slice(offset,limit)){
          grid.append(row(group,matches));offset++;
        }
        if(offset<rows.length)grid.append(more);
        if(focus)grid.children[start]?.querySelector('button')?.focus();
      }
      page(false);
    }
    query.oninput=refresh;render();
    const life=new AbortController();
    for(const name of ['atlas:trade','atlas:restored','atlas:filing']){
      window.addEventListener(name,()=>update(),{signal:life.signal});
    }
    dialog.addEventListener('close',()=>{life.abort();dialog.remove();},{once:true});
    document.body.append(dialog);dialog.showModal();
    return dialog;
  }
  window.WikiCompare={open,compare,findLabel,findPrint};
})();
