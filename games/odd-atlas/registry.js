// The register uses the same treatment rules as My Cards. An anonymous
// record has just the press suffix. The synthetic prefix never leaves here.
window.WikiRegistry = (() => {
  'use strict';
  const path='#story/registry';
  const cards=new Map(ODD_CARDS.map(c=>[c.id,c]));
  const count=n=>n.toLocaleString();
  const plural=(n,word)=>count(n)+' '+word+(n===1?'':'s');
  const float=n=>(n/1e6).toFixed(6);
  const price=n=>OddExchange.cash(n);
  const fold=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').trim();
  const node=(tag,cls,text)=>{
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(text!=null)n.textContent=text;
    return n;
  };
  function btn(cls,text,run){
    const b=node('button',cls,text);
    b.type='button'; b.onclick=run; return b;
  }
  function link(cls,text,href){
    const a=node('a',cls,text);a.href=href;return a;
  }
  function picker(label,pairs,value,change){
    const sel=node('select','rg-picker');
    sel.setAttribute('aria-label',label);
    for(const [key,text] of pairs)sel.add(new Option(text,key));
    sel.value=value;
    sel.onchange=()=>change(sel.value);
    return sel;
  }
  function group(rows,field){
    const map=new Map();
    for(const row of rows){
      const key=row[field];
      if(!map.has(key))map.set(key,[]);
      map.get(key).push(row);
    }
    return map;
  }
  function describe(id,finish,grade,suffix){
    const card=cards.get(id);
    if(!card||!Number.isInteger(grade)||grade<0||grade>=1e6)return;
    const serial='0'.repeat(20)+suffix;
    const label=OddBinder.editionFamily({card,kind:finish,grade,serial});
    return {id,card,finish,grade,suffix,label};
  }
  function packRecords(subject){
    return fetch('/api/odd-market',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action:'pullBook',input:{subject}}),signal:AbortSignal.timeout(12000)
    }).then(async r=>{
      if(!r.ok)throw Error('No pull book');
      const data=await r.json();
      const decodeList=list=>list.flatMap(([id,f,g,s,day])=>{
        const c=describe(id,f,g,s);
        return c?[{...c,day}]:[];
      });
      return {low:decodeList(data.low),high:decodeList(data.high),total:data.total};
    });
  }
  function highlight(list,pulls){
    reset();
    if(!OddAccount.signedIn||!pulls.some(c=>c.condition<=1000||c.condition>=999000))return;
    // Never delay another opening or guess a record while the save is in flight.
    setTimeout(async()=>{
      if(!list.isConnected)return;
      try{
        const book=await packRecords();
        if(book.total<2)return;
        for(const row of list.querySelectorAll('.summary-row')){
          const c=pulls.find(x=>x.serial&&x.serial===row.dataset.printSerial);
          if(!c)continue;
          const edge=c.condition<=1000?'low':c.condition>=999000?'high':null;
          if(!edge||book[edge][0]?.grade!==c.condition)continue;
          if(!book[edge].some(p=>p.id===c.id&&p.grade===c.condition&&p.finish===c.finish&&p.suffix===c.serial.slice(20)))continue;
          row.querySelector('.oc-row-copy')?.append(node('span','rg-badge','✦ '+(edge==='low'?'Lowest':'Highest')+' pack float on file'));
        }
      }catch{ /* A receipt never depends on the archive. */ }
    },1100);
  }
  function decode(data){
    if(!Array.isArray(data?.rows)||!Array.isArray(data.sales))throw Error('Registry unavailable');
    const rows=[],sales=[];
    for(const [id,f,g,s,ask,mine,friend] of data.rows){
      const copy=describe(id,f,g,s);
      if(copy)rows.push({...copy,ask,mine,friend});
    }
    for(const [id,f,g,s,paid,date] of data.sales){
      const copy=describe(id,f,g,s);
      if(copy)sales.push({...copy,paid,date});
    }
    rows.sort((a,b)=>a.grade-b.grade||a.id.localeCompare(b.id));
    return {rows,sales,subjects:group(rows,'id'),collectors:data.collectors||{}};
  }
  // Never keep friend information on disk. Coalesce rapid copy changes.
  const cache=new Map();
  const reset=()=>cache.clear();
  window.addEventListener('atlas:restored',reset);
  window.addEventListener('pagehide',reset);
  window.addEventListener('atlas:trade',reset);
  let owner;
  function read(id='',fresh=false){
    if(window.OddAccount?.signedIn===false)return Promise.reject(Error('Sign in required'));
    const key=window.OddAccount?.storageKey;
    if(owner!==key||fresh){reset();owner=key;}
    const now=Date.now();
    for(const [k,v] of cache)if(now-v.time>60000)cache.delete(k);
    const hit=cache.get(id)||cache.get('');
    if(hit)return hit.promise;
    if(!id)cache.clear();
    const entry={time:now};
    entry.promise=fetch('/api/odd-market',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action:'registry',input:id?{subject:id}:{}}),
      signal:AbortSignal.timeout(20000)
    }).then(async r=>{
      if(!r.ok)throw Error('Registry unavailable');
      return decode(await r.json());
    }).catch(error=>{
      if(cache.get(id)===entry)cache.delete(id);
      throw error;
    });
    cache.set(id,entry);
    return entry.promise;
  }
  const rank=(rows,grade,high=false)=>1+rows.filter(c=>high?c.grade>grade:c.grade<grade).length;
  const who=c=>c.mine?'You':c.friend||'Private';
  function stats(pairs){
    const dl=node('dl','rg-stats');
    for(const [name,value] of pairs){
      const unit=node('div');
      unit.append(node('dt','',name),node('dd','',value));
      dl.append(unit);
    }
    return dl;
  }
  function art(copy){
    const wrap=node('span','rg-art');
    wrap.setAttribute('aria-hidden','true');
    wrap.append(WikiRegistryViewer.face(copy));
    return wrap;
  }
  function preview(c,caption){
    const b=btn('rg-preview',null,()=>WikiRegistryViewer.open(c,caption));
    b.setAttribute('aria-label','Inspect '+c.card.title+' · '+c.label+' in 3D');
    b.append(art(c));return b;
  }

  let selected;
  function summary(copy,dismiss){
    const {id,finish,grade,serial}=copy;
    const open=btn('rg-summary',null,()=>{
      selected=copy;dismiss();location.hash=path+'/'+id;
    });
    const caption=node('span','rg-caption','The Registry');
    caption.append(node('span','','Explore  ›'));
    const loading=node('span','rg-wait','Checking supply & float rank…');
    open.append(caption,loading);
    setTimeout(async()=>{
      if(!open.isConnected)return;
      try{
        const data=await read(id);
        if(!open.isConnected)return;
        const all=data.subjects.get(id)||[];
        const label=OddBinder.editionFamily({card:cards.get(id),kind:finish,grade,serial});
        const same=all.filter(c=>c.label===label);
        const here=same.some(c=>c.mine&&c.grade===grade);
        loading.replaceWith(stats([['Registered',count(all.length)],['This edition',count(same.length)],
          ['Float rank',here?'#'+count(rank(all,grade)):'Pending']]));
        open.append(node('span','rg-note',here?
          'Lowest first · '+count(all.filter(c=>c.ask).length)+' listed across editions':
          'This copy hasn’t synced to the Registry yet.'));
      }catch{loading.textContent='Supply unavailable · Open to retry';}
    },280);
    return open;
  }

  function fan(rows){
    const fan=node('div','rg-fan');
    fan.setAttribute('aria-hidden','true');
    const unique=new Set();
    for(const c of rows){
      if(unique.has(c.label))continue;
      unique.add(c.label);
      fan.append(art(c));
      if(unique.size===3)break;
    }
    return fan;
  }
  function hero(data,card,rows,editions){
    const banner=node('header','rg-banner'),heading=node('div','rg-heading');
    const title=node('h1','',card?.title||'The Registry');
    const eyebrow=card?(card.rarity||'Article')+(card.number?'  /  № '+card.number:''):'WikiTCG  /  Print census';
    heading.append(node('div','rg-kicker',eyebrow||'Card register'),title);
    const listed=rows.filter(c=>c.ask).length;
    const metrics=card?[['Registered',count(rows.length)],['Collectors',data.collectors[card.id]==null&&rows.length?'—':count(data.collectors[card.id]??0)],['Listed',count(listed)]]:
      [['Prints',count(rows.length)],['Subjects',count(data.subjects.size)],['Editions',count(editions.size)]];
    const specials=rows.filter(c=>c.suffix&&c.finish==='Full Art');
    const display=fan([...specials,...rows]);
    if(card&&card.title.length>12)banner.classList.add('rg-long');
    banner.append(heading,display,stats(metrics));
    return banner;
  }
  function personal(card,rows,editions,api){
    const area=node('div','rg-personal');
    const mine=rows.filter(c=>c.mine);
    const current=selected?.id===card.id&&mine.find(c=>c.finish===selected.finish&&c.grade===selected.grade&&
      c.suffix===(selected.serial?.slice(20).startsWith('z')?selected.serial.slice(20):''));
    const copy=current||mine[0];
    if(copy){
      const info=node('div','rg-rank');
      const which=mine.length>1?picker('Your print',mine.map((c,i)=>[String(i),float(c.grade)+' · '+c.label]),String(mine.indexOf(copy)),i=>show(mine[i])):
        node('span','rg-only',copy.label+' · '+float(copy.grade));
      function show(c){
        const family=editions.get(c.label);
        info.replaceChildren(node('strong','', '#'+count(rank(rows,c.grade))+' of '+count(rows.length)),
          node('span','','Lowest float · #'+rank(family,c.grade)+' of '+count(family.length)+' in this edition'));
      }
      show(copy);
      area.append(node('div','rg-kicker','Your print'),which,info);
    }
    const find=btn('rg-find','Find copies & pack odds  ›',()=>OddCatalogBrowser.showCardRoutes(card,api));
    area.append(find);
    return area;
  }
  function record(c,position,card,sales){
    const item=node('div','rg-item');
    if(c.mine)item.classList.add('rg-mine');
    if(position<=3)item.dataset.place=position;
    item.append(node('span','rg-position',count(position)),preview(c,sales?'Collector sale':c.day?'Pack pull':'Registered print'));
    const body=card?btn('rg-copy',null,()=>WikiRegistryViewer.open(c,card.title)):link('rg-copy',null,path+'/'+c.id);
    body.append(node('strong','',card?c.label:c.card.title),
      node('small','',sales?new Date(c.date).toLocaleDateString()+' · '+(card?float(c.grade):c.label):
        (card?'':c.label+'  ·  ')+(c.day||who(c))));
    const value=node('span','rg-value',sales?price(c.paid):float(c.grade));
    if(!sales&&c.ask)value.append(node('small','','Listed '+price(c.ask)));
    item.append(body,value);
    return item;
  }
  function subjectRow(rows){
    const c=rows.find(c=>c.suffix)||rows[0];
    const item=link('rg-item rg-subject',null,path+'/'+c.id);
    const body=node('span','rg-copy'),variants=new Set(rows.map(x=>x.label));
    body.append(node('strong','',c.card.title),node('small','',variants.size+' edition'+(variants.size===1?'':'s')+(rows.some(x=>x.mine)?' · Owned':'')));
    const value=node('span','rg-value',count(rows.length));
    value.append(node('small','',rows.length===1?'print':'prints'));
    item.append(art(c),body,value,node('span','rg-next','›'));
    return item;
  }
  // Add unobserved catalog stamps as clearly marked previews. Never count
  // a mock face as a discovery or invent an edition for an arbitrary title.
  let catalog;
  function possible(card){
    if(!card&&!catalog){
      catalog=new Map();
      for(const c of cards.values()){
        if(c.id==='cube'||c.featurePrint)continue;
        for(const edition of WikiSpecialPrints.pool(c)){
          if(!catalog.has(edition.key))catalog.set(edition.key,{card:c,edition});
        }
      }
    }
    if(!card)return catalog.values();
    return card.featurePrint?[]:WikiSpecialPrints.pool(card).map(edition=>({card,edition}));
  }
  function gallery(editions,card){
    const tiles=new Map();
    for(const [label,rows] of editions){
      const c=rows[0];
      tiles.set(label,{label,copy:c,n:rows.length,owned:rows.filter(p=>p.mine).length});
    }
    for(const {card:c,edition} of possible(card)){
      const label='Full Art · '+edition.name;
      if(!tiles.has(label))tiles.set(label,{label,copy:{id:c.id,card:c,label,finish:'Full Art',previewEdition:edition},n:0,owned:0});
    }
    return [...tiles.values()].sort((a,b)=>Number(!a.n)-Number(!b.n)||a.n-b.n||a.label.localeCompare(b.label));
  }
  function tile({copy,label,n,owned},choose){
    const item=node('article','rg-tile');
    const cover=preview(copy,n?'Edition sample':'Catalog preview');
    if(owned)cover.append(node('span','rg-own','✓ Owned'));
    const text=btn('rg-tile-link',null,()=>choose(label,copy,n));
    const [kind,...styles]=label.split(' · ');
    text.append(node('small','',styles.length?kind:'Original finish'),node('strong','',styles.join(' · ')||kind),
      node('span','',n?count(n)+' registered  ›':'Preview · Pack odds  ›'));
    item.append(cover,text);return item;
  }

  const initial=()=>({tab:'records',sort:'low',scope:'all',query:'',edition:''});
  const browsing=initial();
  function explore(page,data,card,api){
    const rows=card?data.subjects.get(card.id)||[]:data.rows;
    const sales=card?data.sales.filter(c=>c.id===card.id):data.sales;
    const editions=group(rows,'label');
    const state=card?initial():browsing;
    const tabs=node('nav','rg-tabs');
    tabs.setAttribute('aria-label','Registry sections');
    const tools=node('div','rg-tools'),filters=node('div','rg-filters');
    const search=node('input','rg-search');
    search.type='search';search.placeholder=card?'Search editions':'Search cards or editions';
    search.setAttribute('aria-label',search.placeholder);
    const list=node('div','rg-list'),notice=node('div','rg-count');
    notice.setAttribute('role','status');
    let matches,shown,tiles,history,loading;
    const more=btn('rg-more','Show more',append);
    const sections=[['records','Floats'],['pulls','Pulls'],...(card?[]:[['subjects','Supply']]),['editions','Editions'],['sales','Sales']];
    for(const [key,name] of sections){
      const b=btn('',name,()=>{Object.assign(state,initial(),{tab:key});build();});
      b.dataset.tab=key;tabs.append(b);
    }
    const type=()=>state.tab;
    const isPull=()=>type()==='pulls';
    const finish=()=>type()==='editions';
    const isSupply=()=>type()==='subjects';
    const isSale=()=>type()==='sales';
    function build(){
      for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.tab===type()));
      search.value=state.query;
      search.placeholder=isSupply()?'Search subjects':card||finish()?'Search editions':'Search cards or editions';
      search.setAttribute('aria-label',search.placeholder);
      filters.replaceChildren();
      const sort=isPull()?[['low','Lowest pulls'],['high','Highest pulls']]:isSupply()?[['low','Fewest prints'],['high','Most prints'],['only','Only one known']]:
        finish()?[['low','Rarest first'],['high','Most common'],['unseen','Catalog previews']]:
        isSale()?[['low','Highest price'],['new','Most recent']]:
        [['low','Lowest float'],['high','Highest float'],['listed','For sale']];
      filters.append(picker('Sort registry',sort,state.sort,v=>{state.sort=v;draw();}));
      if(!isSale()&&!isPull()){
        const options=finish()?[['all','All editions'],['mine','Owned'],['missing','Missing']]:
          isSupply()?[['all','All subjects'],['mine','Owned'],['missing','Missing']]:
          [['all','Everyone'],['friends','Friends & me'],['mine','My prints']];
        filters.append(picker('Show',options,state.scope,v=>{state.scope=v;draw();}));
      }
      if(state.edition){
        filters.append(btn('rg-chip',state.edition+'   ×',()=>{state.edition='';build();}));
        const sample=editions.get(state.edition)?.[0];
        const stamp=sample&&WikiSpecialPrints.edition('0'.repeat(20)+sample.suffix);
        if(card&&stamp&&WikiSpecialPrints.pool(card).includes(stamp)){
          filters.append(btn('rg-find','Find this edition  ›',()=>OddCatalogBrowser.showCardRoutes(
            {...card,editionKeys:[stamp.key],editionLabel:stamp.name},api)));
        }
      }
      draw();
    }
    const match=(text,q)=>!q||fold(text).includes(q);
    function draw(){
      const q=fold(state.query);
      let note;
      if(isPull()){
        if(!history){
          list.classList.remove('rg-grid');
          list.replaceChildren();more.hidden=true;
          notice.textContent='Looking up pack records…';
          if(!loading)loading=packRecords(card?.id).then(book=>{
            history=book;if(page.isConnected&&isPull())draw();
          }).catch(()=>{
            loading=null;
            if(!page.isConnected||!isPull())return;
            notice.textContent='Pack records unavailable';
            list.append(btn('rg-more','Try again',draw));
          });
          return;
        }
        matches=history[state.sort].filter(c=>!q||match(c.card.title+' '+c.label,q));
        note=plural(history.total,'pull')+' on file · Top 100 since Jan 1, 2027';
      }else if(finish()){
        tiles??=gallery(editions,card);
        matches=tiles.filter(e=>match(e.label,q)&&
          (state.scope==='all'||Boolean(e.owned)===(state.scope==='mine'))&&
          (state.sort!=='unseen'||!e.n));
        if(state.sort==='high')matches.sort((a,b)=>b.n-a.n);
        note=plural(matches.filter(e=>e.n).length,'edition')+' on file · '+count(matches.filter(e=>e.owned).length)+' owned';
        const previews=matches.filter(e=>!e.n).length;
        if(previews)note+=' · '+plural(previews,'preview');
      }else if(isSupply()){
        matches=[...data.subjects.values()].filter(group=>match(group[0].card.title,q)&&
          (state.scope==='all'||group.some(c=>c.mine)===(state.scope==='mine'))&&
          (state.sort!=='only'||group.length===1));
        matches.sort((a,b)=>(a.length-b.length)*(state.sort==='high'?-1:1)||a[0].card.title.localeCompare(b[0].card.title));
        note=plural(matches.length,'subject')+' · Registered copies';
      }else{
        matches=(isSale()?sales:rows).filter(c=>
          (!state.edition||state.edition===c.label)&&
          (state.scope==='all'||c.mine||(state.scope==='friends'&&c.friend))&&
          (state.sort!=='listed'||c.ask)&&(!q||match(c.card.title+' '+c.label,q)));
        if(state.sort==='high')matches.reverse();
        if(state.sort==='new')matches.sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
        note=isSale()?plural(matches.length,'sale')+' · Collector trades only':
          plural(matches.length,'print')+' · '+(state.sort==='high'?'Highest':'Lowest')+' float first';
      }
      notice.textContent=note;
      list.classList.toggle('rg-grid',finish());
      list.replaceChildren();shown=0;append();
      if(!matches.length){
        const empty=node('div','rg-empty');
        if(isPull()&&!history.total){
          empty.append(node('strong','','Waiting for the first synced pull'),
            node('p','','New pack pulls are recorded anonymously from January 1, 2027. They stay here after a sale or retirement.'));
          list.append(empty);return;
        }
        empty.append(node('strong','',isSale()&&!sales.length?'No collector sales recorded yet':'No matching prints'),
          node('p','',isSale()&&!sales.length?'Completed player-to-player market sales will appear here.':'Try another search or change your filters.'));
        if(!isSale()||sales.length)empty.append(btn('rg-find','Clear filters',()=>{Object.assign(state,initial(),{tab:type()});build();}));
        list.append(empty);
      }
    }
    function choose(label,copy,n){
      if(!n){
        const e=copy.previewEdition;
        return OddCatalogBrowser.showCardRoutes({...copy.card,editionKeys:[e.key],editionLabel:e.name},api);
      }
      Object.assign(state,initial(),{edition:label});build();
      tabs.scrollIntoView({block:'start',behavior:'instant'});
    }
    function append(){
      const end=Math.min(matches.length,shown+(finish()?12:24));
      for(let i=shown;i<end;i++){
        const c=matches[i];
        if(finish())list.append(tile(c,choose));
        else if(isSupply())list.append(subjectRow(c));
        else{
          if(!i||isSale()||matches[i-1].grade!==c.grade)position=i+1;
          list.append(record(c,position,card,isSale()));
        }
      }
      shown=end;more.hidden=end===matches.length;
    }
    let position=1;
    search.oninput=()=>{state.query=search.value;draw();};
    tools.append(search,filters);
    page.append(hero(data,card,rows,editions));
    if(card)page.append(personal(card,rows,editions,api));
    page.append(tabs,tools,notice,list,more);
    const info=node('details','rg-method');
    info.append(node('summary','','How counts and ranks work'),
      node('p','','Each print counts once across synced collections and the trading ledger. Dealer stock, retired copies and unsynced pulls are excluded. Listed counts cover active asking prices.'),
      node('p','','Floats ranks the current prints in this view. Equal floats share a rank. Only friends who share collections are named.'),
      node('p','','Pulls shows up to 100 synced pack prints at each end of the float scale, starting January 1, 2027. The date is the UTC day recorded. Sales shows up to 250 highest collector sales.'),
      node('p','','Editions group the finish and treatment together. Catalog previews show possible special prints with no copies recorded here. Tap the artwork to inspect a sample. Private markings are hidden.'));
    page.append(info);build();
  }
  function render(main,api){
    const id=location.hash.split('/')[2],card=cards.get(id);
    const page=node('section','rg-page');
    const bar=node('div','rg-top');
    const reload=btn('rg-refresh','↻ Refresh',()=>load(true));
    bar.append(link('','‹  '+(card?'The Registry':'Archives'),card?path:'#story'),
      link('','My Cards','#binder/my-cards'),reload);
    main.replaceChildren(page);
    async function load(fresh){
      reload.disabled=true;
      const status=node('div','rg-status','Reading the Registry…');
      status.setAttribute('role','status');
      page.replaceChildren(bar,status);
      let data;
      try{data=await read(card?.id,fresh);}
      catch{
        status.replaceChildren(node('strong','','Registry unavailable'),
          node('p','','Connect and sign in to see registered prints.'),btn('rg-find','Try again',()=>load(true)));
        return;
      }finally{reload.disabled=false;}
      if(!page.isConnected)return;
      status.remove();
      explore(page,data,card,api);
    }
    load(false);
  }
  return {render,summary,highlight};
})();
