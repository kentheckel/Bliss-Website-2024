(() => {
  'use strict';
  const e=window.OddEngine,g=e.gear,bag=()=>e.state.pocket, cash=window.OddExchange.cash;
  const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const catalog=window.OddCatalogBrowser.collectingDecks();
  const fmt=n=>n.toLocaleString();
  const time=n=>n>=3600?Math.floor(n/3600)+'h '+Math.floor(n/60)%60+'m':Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
  const rank=n=>n>=500?'Master':n>=200?'Expert':n>=50?'Specialist':n>=10?'Operator':'Apprentice';
  const manual=k=>k==='press'||k==='foil';
  const kinds=Object.keys(g.specs);
  const figure=k=>'<i class="wkshop-fig">Fig. '+(kinds.indexOf(k)+1)+'</i>';
  // A live clock is a number of seconds. Text describes a stopped or waiting machine.
  function status(i){
    const b=bag(),w=b.workshop,m=b.mounts[i];
    if(!m)return 'Choose a pack';
    if(!w.limits[i])return 'Paused';
    if(w.trays[i].length>=w.limits[i])return 'Tray full';
    if(window.OddPocket.view(b).full)return 'Refills paused';
    if(w.machines[i]==='foundry'&&!w.fuel)return 'Needs duplicates';
    const seconds=g.nowReady(m);
    return seconds||(w.machines[i]==='research'?'Check target':'Printing…');
  }
  function label(i){
    const b=bag(),w=b.workshop,k=w.machines[i];
    if(!b.mounts[i])return 'Empty slot';
    if(manual(k))return g.pack(b.mounts[i].id).title;
    if(k==='research')return catalog.find(d=>d.rewardKey===w.focus)?.title||'Choose a binder';
    if(k==='travel')return g.theme();
    return k==='foundry'?w.fuel+' runs loaded':k==='time'?'Archive surprise':'Daily mystery';
  }
  const clockText=value=>typeof value==='number'?time(value):value;
  const clock=i=>'<span data-w-clock="'+i+'">'+clockText(status(i))+'</span>';
  function slotArt(i,detail=false){
    return '<span class="wkshop-plate" data-w-plate="'+i+'">'+
      window.machineArt(bag().workshop.machines[i],typeof status(i)==='number',detail)+'</span>';
  }
  function door(){
    const b=bag(),w=b.workshop,v=window.OddPocket.view(b);
    return '<button class="wkshop-door" data-workshop><span class="wkshop-portraits">'+w.machines.map((_,i)=>slotArt(i)).join('')+
      '</span><span><strong>Workshop</strong> · '+v.used+'/'+v.limit+' free'+(v.paid?' · +'+v.paid+' bought':'')+
      '<small>'+w.machines.map((_,i)=>clock(i)).join(' · ')+'</small></span><b>›</b></button>';
  }
  function tick(root){
    for(const span of root.querySelectorAll('[data-w-clock]')){
      const state=status(Number(span.dataset.wClock)),s=clockText(state);
      if(s!==span.textContent)span.textContent=s;
      const svg=span.closest('.wkshop-scene,.wkshop-door,.refill-exhibit')?.querySelector('[data-w-plate="'+span.dataset.wClock+'"] svg');
      if(svg)svg.classList.toggle('wk-running',typeof state==='number');
    }
  }
  function open(refresh){
    if(document.querySelector('.wkshop-dialog'))return;
    const dlg=document.createElement('dialog');
    dlg.className='wkshop-dialog';dlg.setAttribute('aria-label','Workshop');
    document.body.append(dlg);
    let kind='',slot=0,busy=false,scraps=[],dirty=false,oldScroll=0;
    const btn=(action,text,disabled=false,style='')=>'<button type="button" class="'+style+'" data-w="'+action+'" '+(disabled?'disabled':'')+'>'+text+'</button>';
    function overview(){
      const b=bag(),w=b.workshop,v=window.OddPocket.view(b),n=b.mounts.length,r=n===3?null:g.rules[n===1?'second':'third'];
      const next=window.OddPocket.nextUpgrade(b),opened=e.state.packsOpened;
      return '<div class="wkshop-scene">'+w.machines.map((k,i)=>'<button data-w="slot-'+i+'">'+slotArt(i)+
        '<span class="wkshop-caption"><small>Tray '+(i+1)+clock(i)+'</small><b>'+g.specs[k].name+'</b>'+
        '<span>'+escape(label(i))+'</span><small>'+w.trays[i].length+' / '+w.limits[i]+' in tray</small></span></button>').join('')+'</div>'+
        '<div class="wkshop-inner"><div class="wkshop-row"><h3>Refill trays</h3><b>'+v.used+' free · '+v.paid+' bought</b></div>'+
        '<p>'+(v.limit===0?'All refills are paused. Give a tray at least one slot to restart. ':v.full?'Open '+(v.used-v.limit+1)+' free '+(v.used===v.limit?'pack':'packs')+' to make room for refills. ':'Set any tray to zero to pause it. ')+'Purchases and earned packs always fit.</p>'+
        '<div class="wkshop-row">'+w.limits.map((n,i)=>'<label>Tray '+(i+1)+'<input type="number" min="0" max="'+b.capacity+'" step="1" value="'+n+'" data-limit></label>').join('')+
        '<label>Allocated<output>'+v.limit+' / '+b.capacity+'</output></label>'+btn('limits','Save',true)+'</div>'+
        (next?'<div class="wkshop-progress"><span>Next · '+next.capacity+' slots</span><span>'+fmt(opened)+' / '+fmt(next.requirement)+' opens</span><progress value="'+opened+'" max="'+next.requirement+'"></progress></div>'+(opened>=next.requirement?btn('expand','Expand to '+next.capacity+' for free'):''):'<p>Maximum refill capacity · 25</p>')+
        '<h3 class="wkshop-collection">Machine collection <small>'+Object.keys(w.levels).length+' / '+kinds.length+'</small></h3>'+
        '<div class="wkshop-grid">'+kinds.map(k=>{
          const owned=w.levels[k],s=g.specs[k],note=owned?(w.machines.includes(k)?'Active · ':'Owned · ')+'Lv '+owned:cash(s.price);
          return '<button data-w="see-'+k+'">'+figure(k)+window.machineArt(k,false)+
            '<span class="wkshop-caption"><b>'+s.name+'</b><small>'+note+'</small></span></button>';
        }).join('')+'</div>'+
        (r?'<section><h3>'+r.title+'</h3><p>'+g.honors()+' / '+r.decks+' distinct binder honors · '+fmt(opened)+' / '+fmt(r.packs)+' opens</p>'+btn('unlock-'+(n===1?'second':'third'),'Unlock for '+cash(r.price),opened<r.packs||g.honors()<r.decks||e.state.wallet.cents<r.price)+'</section>':'')+
        '<details><summary>How refills and surprises work</summary><p>Every machine uses one slot. Each run makes one seven-card pack. Changing a setup restarts that clock. Sealed packs keep their original machine bonus. The free limit includes older packs and rewards. Buying packs never uses tray space.</p><p>In regular boosters after your first, look for a numbered Misprint (1 in 1,000) or a God Pack (1 in 100,000). All seven God Pack cards are holographic or better.</p></details></div>';
    }
    function detail(){
      const b=bag(),w=b.workshop,k=kind,s=g.specs[k],level=w.levels[k]||0,xp=w.xp[k]||0,o=g.offer(k);
      const active=w.machines.indexOf(k),i=k!=='press'&&active>=0?active:slot;
      const working=w.machines[i]===k&&b.mounts[i];
      const upgrade=k==='observatory'?'Special chance when eligible '+(level*2)+'% → '+((level+1)*2)+'%':'Time discount '+g.speed(level)+'% → '+g.speed(level+1)+'%';
      const opts=(list,value)=>list.map(([id,title])=>'<option value="'+escape(id)+'" '+(value===id?'selected':'')+'>'+escape(title)+'</option>').join('');
      const types=window.OddMerch.editions.filter(p=>p.atlas||b.unlocked.includes(p.id));
      const list=[...new Set([...b.unlocked,...types.map(p=>p.id)])].filter(id=>!g.pack(id)?.collectorBase).map(id=>[id,g.pack(id).title]).sort((a,b)=>a[1].localeCompare(b[1]));
      const current=manual(w.machines[i])?b.mounts[i]?.id:'';
      const preview=(id,place)=>{
        const design=window.OddMerch.canonical(id)?.id||id;
        return b.mounts.some((m,j)=>j!==place&&m&&manual(w.machines[j])&&(window.OddMerch.canonical(m.id)?.id||m.id)===design);
      };
      const available=list.filter(([id])=>!preview(id,i));
      const selected=current||available[0]?.[0];
      const settings=manual(k)?'<label>Wrapper<select data-wrapper>'+opts(list,selected)+'</select></label>':
        k==='research'?'<label>Find a binder<input type="search" data-book-search placeholder="Search by name"></label><label>Target binder<select data-focus></select></label><p data-plan role="status"></p>':'';
      return '<div class="wkshop-scene wkshop-large"><div class="wkshop-key">'+figure(k)+'<small>'+
        (working?'Tray '+(i+1)+' · '+clock(i):s.hours?s.hours+'h per run':'Wrapper timer')+'</small></div>'+
        (working?slotArt(i,true):window.machineArt(k,true,true))+'</div>'+
        '<div class="wkshop-inner"><h3>'+s.name+'</h3><p>'+escape(k==='foil'&&level?s.info.replace('25%',(25+2.5*(level-1))+'%'):s.info)+'</p>'+
        (level?'<strong>'+rank(xp)+' · Lv '+level+' · '+fmt(xp)+' printed</strong>':'')+
        (o?'<section><p>'+(level?upgrade:'Blueprint')+' · '+fmt(o.count)+' / '+fmt(o.min)+(level?' printed':' opened')+'</p>'+btn('build-'+level,(level?'Upgrade':'Build')+' for '+cash(o.price),!o.ready)+'</section>':'<p>Masterwork · fully upgraded</p>')+
        (level?'<section><label>Active slot<select data-place '+(k!=='press'&&active>=0?'disabled':'')+'>'+opts(w.machines.map((m,j)=>[j,(j+1)+' · '+g.specs[m].name]),i)+'</select></label>'+settings+
        '<p>Changing machines or wrappers restarts this timer. Finished packs stay on your shelf.</p>'+btn('install','Set up '+s.name)+'</section>':'')+
        (k==='foil'&&level>=4?'<section><label>Preferred special finish<select data-style>'+opts([['any','Any'],['material','Materials'],['motion','Animated']],w.style||'any')+'</select></label>'+btn('style','Save preference')+'</section>':'')+
        (k==='travel'?'<section><strong>This week · '+escape(g.theme())+'</strong><p>Passport · '+(Object.keys(w.stamps||{}).map(id=>escape(g.pack(id)?.title||id)).join(' · ')||'No stamps yet')+'</p></section>':'')+
        (k==='foundry'&&working?'<section><strong>'+w.fuel+' runs loaded</strong><p>Only plain, low-value Standard extras qualify. Starred, filed and purchased copies stay safe.</p>'+btn('review','Review duplicates',w.fuel>=25)+'<div data-review></div></section>':'')+'</div>';
    }
    function draw(note='',keep=false){
      const pos=dlg.scrollTop;
      dlg.innerHTML='<header>'+btn(kind?'back':'exit',kind?'‹ Back':'×',false,'wkshop-close')+'<h2>Workshop</h2><b>'+cash(e.state.wallet.cents)+'</b></header><div class="wkshop-notice" role="status">'+escape(note)+'</div>'+(kind?detail():overview());
      if(!kind)dlg.querySelector('.wkshop-close').setAttribute('aria-label','Close workshop');
      const wrapper=dlg.querySelector('[data-wrapper]');
      const place=dlg.querySelector('[data-place]');
      if(wrapper){
        const info=document.createElement('p');
        wrapper.parentNode.after(info);
        place.onchange=wrapper.onchange=()=>{
          const id=wrapper.value,design=window.OddMerch.canonical(id)?.id||id;
          const taken=bag().mounts.some((m,j)=>j!==Number(place.value)&&m&&manual(bag().workshop.machines[j])&&(window.OddMerch.canonical(m.id)?.id||m.id)===design);
          const seconds=Math.max(g.pack(id).seconds||60,g.specs[kind].hours*3600);
          info.textContent=taken?'Another press is already printing this wrapper.':'One pack every '+time(Math.ceil(seconds*(100-g.speed(bag().workshop.levels[kind]))/100));
          dlg.querySelector('[data-w="install"]').disabled=taken;
        };
        wrapper.onchange();
      }
      const focus=dlg.querySelector('[data-focus]');
      if(focus){
        const filing=window.WikiFiling.index(e.state),search=dlg.querySelector('[data-book-search]');
        const pins=new Map(e.state.pinnedSets.map((key,i)=>[key,i+1]));
        const books=catalog.filter(d=>!d.campaign).map(d=>({
          key:d.rewardKey,title:d.title,rank:pins.get(d.binder?d.id:d.rewardKey)||0,
          count:filing.count(d),total:d.cards.length
        })).sort((a,b)=>Number(a.count===a.total)-Number(b.count===b.total)||b.rank-a.rank||a.title.localeCompare(b.title));
        focus.onchange=()=>{
          const book=books.find(b=>b.key===focus.value);
          const packs=book?g.researchChoices(book.key,filing):[];
          dlg.querySelector('[data-plan]').textContent=!book?'No matching binders. Try another name.':
            book.count===book.total?'This binder is complete. Choose a new target.':
            !packs.length?'No eligible six-hour packs can fill those gaps. Choose another binder.':
            (packs.length===1?'Best match · ':'Each run picks one of these boosters · ')+packs.map(p=>p.title).join(', ');
          dlg.querySelector('[data-w="install"]').disabled=!packs.length;
        };
        search.oninput=()=>{
          const q=search.value.trim().toLowerCase(),previous=focus.value||bag().workshop.focus;
          const options=books.filter(b=>b.title.toLowerCase().includes(q));
          focus.replaceChildren(...options.map(b=>new Option((b.rank?'★ ':'')+b.title+' · '+b.count+'/'+b.total,b.key)));
          if(options.some(b=>b.key===previous))focus.value=previous;
          focus.disabled=!options.length;
          focus.onchange();
        };
        search.oninput();
      }
      dlg.scrollTop=keep?pos:kind?0:oldScroll;
      dirty=false;
    }
    const limits=()=>[...dlg.querySelectorAll('[data-limit]')].map(x=>x.valueAsNumber);
    dlg.oninput=ev=>{
      dirty=true;
      if(!ev.target.matches('[data-limit]'))return;
      const a=limits(),sum=a.reduce((n,x)=>n+x,0);
      dlg.querySelector('output').textContent=(Number.isFinite(sum)?sum:'–')+' / '+bag().capacity;
      dlg.querySelector('[data-w="limits"]').disabled=a.some(x=>!Number.isInteger(x)||x<0)||sum>bag().capacity;
    };
    dlg.onclick=async ev=>{
      const button=ev.target.closest('[data-w]');
      if(!button||busy)return;
      const [a,v]=button.dataset.w.split('-'),get=s=>dlg.querySelector('[data-'+s+']')?.value;
      if(a==='exit')return dlg.close();
      if(a==='back'){kind='';return draw();}
      if(a==='slot'||a==='see'){
        oldScroll=dlg.scrollTop;
        slot=a==='slot'?Number(v):Math.max(0,bag().mounts.indexOf(null));
        kind=a==='slot'?bag().workshop.machines[slot]:v;
        draw();return;
      }
      if(a==='review'){
        scraps=g.candidates();
        dlg.querySelector('[data-review]').innerHTML=scraps.length<10?'<p>'+scraps.length+' of 10 eligible duplicates.</p>':
          '<p>These ten copies will be permanently removed.</p>'+scraps.map(c=>'<small>'+escape(c.title)+' · '+(c.grade/1e6).toFixed(6)+' · #'+escape(c.serial.slice(-5))+'</small>').join('')+btn('burn','Recycle these 10 permanently');
        dirty=true;return;
      }
      const actions={build:()=>g.build(kind,Number(v)),unlock:()=>g.unlock(v),expand:g.expand,
        install:()=>g.install(Number(get('place')),kind,get('wrapper'),get('focus')),
        style:()=>g.style(get('style')),limits:()=>g.allocate(limits()),burn:()=>g.recycle(scraps.map(c=>c.serial))};
      busy=true;
      try{
        const ok=await actions[a]();
        if(ok&&a==='install'){kind='';oldScroll=0;}
        draw(ok?(a==='install'?'Machine ready':a==='build'&&v==='0'?'Built. Choose a slot below to start printing.':'Saved'):'Could not save. Check your balance, requirements and setup.',a!=='install');
      }finally{busy=false;}
    };
    let total=e.stock().total;
    const timer=setInterval(()=>{
      const n=e.stock().total;
      if(n!==total&&!dirty&&!kind&&!busy)draw('A pack is ready',true);
      total=n;tick(dlg);
    },1000);
    dlg.onclose=()=>{clearInterval(timer);dlg.remove();refresh();};
    draw();dlg.showModal();
  }
  window.WikiWorkshop={open,door,tick,label,slotArt};
})();
