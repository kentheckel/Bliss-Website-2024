(() => {
  'use strict';
  const cards=new Map(window.ODD_CARDS.map(card=>[card.id,card]));
  const fmt=n=>n.toLocaleString();
  const float=n=>(n/1e6).toFixed(6);
  const key=card=>OACampaignCollection.subjectKey(card);
  const tabs=[
    ['missing','I’m missing','Articles they own that you don’t. Each article counts once.'],
    ['wanted','My matches','Their wishlist first, then other articles they’re missing.'],
    ['better','Better floats','Their copies with a lower float than your best in the same edition.'],
    ['last','Finish binders','Each of these binders needs one more print. One copy can fill only one pocket.'],
    ['full','Full Art','Full Art editions you don’t own, matched by article and treatment.']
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
    const binderSubjects=new Set();
    for(const deck of [...OddCatalogBrowser.collectingDecks(),...OACampaignCollection.rewardDecks]){
      if(!deck.cards.length||filing.count(deck)!==deck.cards.length-1)continue;
      const pocket=deck.cards.find(card=>!filing.slot(deck,card));
      if(!pocket)continue;
      const matches=WikiFiling.subjects(deck,pocket).flatMap(id=>theirs.byId.get(id)||[]);
      if(!matches.length)continue;
      for(const item of matches)binderSubjects.add(key(item.card));
      groups.last.push({matches:matches.sort(firstTrade),deck,pocket});
    }
    for(const [article,matches] of theirs.subjects){
      if(!mine.subjects.has(article))groups.missing.push({matches:matches.sort(firstTrade),last:binderSubjects.has(article)});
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
  function open(profile){
    let groups=compare(profile);
    if(!groups)return;
    const dialog=el('dialog',null,'wf-room wc-room');
    const header=el('header',null,'wf-head'),close=button('×',()=>dialog.close(),'wf-btn wf-close');
    close.setAttribute('aria-label','Close');header.append(el('h2','Compare collections'),close);
    dialog.setAttribute('aria-label','Compare collections');dialog.setAttribute('closedby','any');
    const body=el('div',null,'wf-content'),name=el('p','You & '+profile.name,'wc-name');
    const nav=el('nav',null,'wc-filters'),explain=el('p',null,'wf-note'),tools=el('div',null,'wc-tools');
    nav.setAttribute('aria-label','Collection comparisons');
    const query=el('input',null,'wf-input');query.type='search';query.placeholder='Card, edition or binder';
    query.setAttribute('aria-label','Search comparison');
    const trade=button('For trade',()=>{onlyTrade=!onlyTrade;render();});
    const styles=button('New styles only',()=>{onlyStyles=!onlyStyles;render();});
    const wishlist=button('Wishlist only',()=>{onlyWishes=!onlyWishes;render();});
    const status=el('p',null,'wf-tag'),grid=el('div',null,'wc-grid');
    status.setAttribute('role','status');
    tools.append(query,trade,styles,wishlist);
    body.append(name,nav,explain,tools,status,grid);dialog.append(header,body);
    let active='missing',onlyTrade=false,onlyStyles=false,onlyWishes=false;
    for(const [id,title] of tabs){
      const b=button(title,()=>{
        if(active===id)return;
        active=id;onlyTrade=onlyStyles=onlyWishes=false;query.value='';render();body.scrollTop=0;
      },'wc-filter');
      b.dataset.id=id;b.append(el('b'));nav.append(b);
    }

    function inspect(item){
      if(active==='wanted'){WikiShare.open(item.copy);return;}
      WikiFriends.inspect(profile,item.copy,next=>{
        profile=next;groups=compare(profile);
        if(!groups){dialog.close();return;}
        render();
      });
    }
    function row(group,matches){
      const cell=el('article',null,'wc-row'),spec=el('div',null,'wc-spec');
      const details=el('div',null,'wc-details');
      const pick=el('select',null,'wc-pick');
      if(matches.length>1){
        pick.setAttribute('aria-label','Choose exact print');
        for(const [i,m] of matches.entries())pick.append(new Option((m.trade?'For trade · ':'')+
          m.label+' · '+float(m.copy.grade)+' · '+m.copy.serial.slice(-8),String(i)));
        pick.onchange=()=>draw(matches[pick.selectedIndex]);
      }
      function draw(item){
        const {card,copy,label}=item;
        const art=button('',()=>inspect(item),'wc-art');
        art.setAttribute('aria-label','Inspect '+card.title+' · '+label+' · '+float(copy.grade));
        const face=OddBinder.cardFace(copy.subject,copy.finish,{condition:copy.grade,serial:copy.serial,compact:true,interactive:false});
        face.inert=true;art.append(face);
        const text=el('div',null,'wc-caption');
        if(group.wished)text.append(el('span','On their wishlist','wc-tag'));
        if(group.last)text.append(el('span','Fills a last pocket','wc-tag'));
        if(group.novel)text.append(el('span','New style','wc-tag'));
        if(group.deck)text.append(el('span',group.deck.title,'wc-tag'));
        text.append(button(card.title,()=>inspect(item),'wc-title'),el('span',label,'wf-sub'),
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
        if(active==='wanted')action.append(button('Share my print',()=>WikiShare.open(copy),'wf-btn'));
        details.replaceChildren(text,action);
        spec.replaceChildren(art,details);
      }
      draw(matches[0]);cell.append(spec);
      if(matches.length>1)cell.append(pick);
      return cell;
    }

    function render(){
      for(const b of nav.children){
        const id=b.dataset.id;
        b.lastChild.textContent=fmt(groups[id].length);
        b.setAttribute('aria-pressed',String(id===active));
      }
      explain.textContent=tabs.find(t=>t[0]===active)[2];
      trade.hidden=active==='wanted';trade.setAttribute('aria-pressed',String(onlyTrade));
      styles.hidden=active!=='full';styles.setAttribute('aria-pressed',String(onlyStyles));
      wishlist.hidden=active!=='wanted';wishlist.setAttribute('aria-pressed',String(onlyWishes));
      if(onlyStyles)explain.textContent='Full Art treatments absent from your current collection across all articles.';
      const q=query.value.trim().toLowerCase();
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
      if(!rows.length)grid.append(el('p',q||onlyStyles||onlyTrade||onlyWishes?
        'No matches. Try clearing the filters.':'No matches in this comparison yet.','wf-note'));
      let offset=0;
      const more=button('Show more',()=>page(true));
      function page(focus){
        more.remove();
        const start=offset;
        for(const {group,matches} of rows.slice(offset,offset+16)){
          grid.append(row(group,matches));offset++;
        }
        if(offset<rows.length)grid.append(more);
        if(focus)grid.children[start]?.querySelector('button')?.focus();
      }
      page(false);
    }
    query.oninput=render;render();
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    document.body.append(dialog);dialog.showModal();
    return dialog;
  }
  window.WikiCompare={open,compare};
})();
