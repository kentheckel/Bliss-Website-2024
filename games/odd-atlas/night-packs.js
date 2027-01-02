// The Red Link · limited lots. Selections are free. A single ledger transaction
// pays for all seven prints and records the receipt before the wrapper opens.
(() => {
  'use strict';
  const cards=new Map(window.ODD_CARDS.map(c=>[c.id,c]));
  const title=id=>cards.get(id)?.title || 'Unknown print';
  const week=()=>Math.floor((Date.now()-Date.UTC(2026,11,28))/604800000);
  const random=n=>Math.floor(Math.random()*n);
  const cycle=(array,n)=>array[((n%array.length)+array.length)%array.length];
  function draw(pool,n) {
    const still=pool.slice();
    return Array.from({length:n},()=>still.splice(random(still.length),1)[0]);
  }

  // A curated English Wikipedia article graph, kept here so that even offline
  // openings always have two playable links, six hops and no duplicate cards.
  // A few pages occur at two depths. Their exits depend on the route so far.
  const links=[
    {q405:['q44235','q109144']},
    {q44235:['q2','q525'],q109144:['q525','q2']},
    {q2:['q111','q544'],q525:['q544','q523']},
    {q111:['q308','q313'],q544:['q319','q332'],q523:['q321','q318']},
    {q308:['q313','q544'],q313:['q308','q544'],q319:['q193','q3143'],q332:['q3359','q193'],
      q321:['q589','q2469'],q318:['q2469','q589']},
    {q308:['q525','q128207'],q313:['q128207','q525'],q544:['q2199','q2179'],q193:['q2513','q37129'],
      q3143:['q629','q23392'],q3359:['q627','q37129'],q589:['q83373','q234181'],q2469:['q2513','q16744']}
  ];
  const exits=path=>links[path.length-1]?.[path.at(-1)] || [];
  const validRoute=path=>path.length===7 && path[0]==='q405' &&
    path.slice(1).every((id,i)=>links[i][path[i]]?.includes(id));
  const list=s=>s.split(' ');
  // Only world catalog articles can enter new lots. Never refill from a starter wrapper.
  const eligible=id=>cards.get(id)?.source==='catalog' && window.OddEngine.drawable(id);
  const press=list('q972417 q6293 q173095 q46335 q185369 q159964 q11472 q856 q174923 q313742 q691783 q768575 q173350 q188651 q1172965 q16629185 q864135 q527628 q672506 q83213 q204221');
  const salvage=list('q110283 q510 q3387426 q179430 q1975704 q1784207 q43518 q1078201 q1346261 q788 q102778 q11254 q7343 q25349 q30178 q161258');
  const exhibits=list('q581730 q228039 q39782 q124695 q856 q464928 q46335 q179904 q173412 q37930 q7075 q446 q48584 q864135 q13698');
  const cuts=list('q16629185 q768575 q41207 q89');
  const regrets=[
    ['“I traded a whole observatory for this one blurry photograph.”',list('q652252 q201953 q845304 q14371 q313742 q10464 q23054')],
    ['“These were in the return slot. Our library burned down years ago.”',list('q435 q213678 q204221 q1048694 q401 q1030940 q616272')],
    ['“I kept the ticket. They confiscated every frame.”',list('q226730 q151599 q850159 q202548 q86427 q838149 q932586')]
  ];
  const backIssues=['Mechanical Wonders','Image & Sound Archives','Photography & Moving Images','The Midnight Ocean','Off the Map','Messages Across Time'];
  const atCounter=(lots,w)=>[0,1,2].map(i=>cycle(lots,w*3+i));

  function lotsFor(w) {
    const base=press;
    const issue=window.ODD_PACKS.find(p=>p.title===cycle(backIssues,w) && p.previousArticles);
    const [quote,bundle]=cycle(regrets,w);
    const print=(id,finish='Standard',key='',grade=random(1000000))=>({id,finish,key,grade});
    const oneFoil=ids=>{const foil=random(7);return ids.map((id,i)=>print(id,i===foil?'Holographic':'Standard'));};
    return [
      {id:'rejects',name:'Factory Rejects',price:650,
        pitch:'Too much ink. Six bad foils and a double strike.',pool:base,
        terms:'Seven different subjects drawn evenly. Three Misprints, three Double Exposures and one Double Struck Full Art. Each subject has an equal chance at each slot.',
        open:()=>draw(base,7).map((id,i)=>i===6?print(id,'Full Art','struck'):print(id,'Holographic',i<3?'misprint':'double'))},
      {id:'evidence',name:'The Evidence Bag',price:800,
        pitch:'Hold it to the light. Spot the die-cut.',pool:[...cuts,...exhibits],
        terms:'One die-cut among six standard exhibits. The four die-cuts rotate by issue. This bag’s outline is exact. Six different exhibits are drawn evenly from the remaining list.',
        open:()=>{
          const cut=cycle(cuts,w);
          const pulls=draw(exhibits,6).map(id=>print(id,'Standard','',random(550000)));
          pulls.splice(cycle([1,5,3,6,0,4,2],Math.floor(w/7)+w),0,print(cut,'Full Art',cut==='q89'?'applecut':'window',random(50000)));
          return pulls;
        }},
      {id:'links',name:'See Also',price:900,
        pitch:'Start on the Moon. Follow six article links to build your pack.',
        terms:'Choose all seven subjects before paying. The landing card is a guaranteed Holographic. The first six cards are Standard.',
        open:path=>path.map((id,i)=>print(id,i===6?'Holographic':'Standard'))},
      {id:'wreck',name:'The Shipwreck',price:750,
        pitch:'Salt-crusted finds from the bottom of the sea.',pool:salvage,
        terms:'Seven different subjects drawn evenly. Six Salt Full Art prints with at least 0.800000 wear. The seventh has a 25% chance of being a mint Holographic. Otherwise it is another salt print.',
        open:()=>draw(salvage,7).map((id,i)=>i===6&&random(4)===0 ? print(id,'Holographic','',0):print(id,'Full Art','salt',800000+random(200000)))},
      {id:'sheet',name:'The Uncut Sheet',price:325,
        pitch:'Still on the press sheet. Tear along the dotted lines.',pool:base,
        terms:'Seven different subjects drawn evenly. One Holographic in a random position. All seven are saved together, even if you leave the sheet intact.',
        open:()=>oneFoil(draw(base,7))},
      {id:'regret',name:'The Dealer’s Regret',price:425,
        pitch:quote,pool:bundle,
        terms:'A fixed lot of seven. All subjects are listed below. One is Holographic, with an equal chance for each.',
        open:()=>oneFoil(bundle)},
      {id:'stock',name:'Dead Stock',price:250,ink:'#555337',issue,
        pitch:'An old wrapper from the back shelf. '+(issue?.title || 'Issue missing')+'.',
        pool:issue?.previousArticles.map(c=>c.id).filter(eligible) || [],
        terms:'Seven different subjects drawn evenly from the original checklist. One Holographic in a random position. Red Link odds apply.',
        open(){return oneFoil(draw(this.pool,7));}}
    ];
  }

  function ready(lot) {
    return !lot.pool || lot.pool.length>=7 && lot.pool.every(eligible);
  }
  function purchase(ctx,lot,w,path,bag) {
    if(ctx.rank<1 || !ready(lot) || (lot.id==='links'&&!validRoute(path)))return false;
    return ctx.transact((state,red)=>{
      const book=red.packs??={};
      const old=book[lot.id];
      if(week()!==w || old?.week>=w || !atCounter(lotsFor(w),w).some(p=>p.id===lot.id) ||
        state.wallet.cents<lot.price || (red.trust||0)<1)return false;
      const prints=lot.id==='evidence'?bag:lot.open(path);
      if(prints.length!==7 || new Set(prints.map(p=>p.id)).size!==7 ||
         !prints.every(p=>eligible(p.id)))return false;
      const pulls=prints.map(({id,finish,key,grade})=>({
        id,finish,condition:grade,serial:ctx.mint(id,finish,key),
        isNew:!window.OddEngine.owned(id),isNewFinish:!state.collection[id]?.[finish]
      }));
      state.wallet.cents-=lot.price;
      ctx.creditPack({packType:'night-'+lot.id,purchased:true,cards:pulls});
      if(!old)WikiNight.awardTrust(red,1);
      book[lot.id]={week:w,cards:pulls,art:lot.issue?.art||window.WikiWrappers.cover('night-'+lot.id)};
      return true;
    });
  }

  function el(tag,cls,txt) {
    const element=document.createElement(tag);
    element.className=cls;
    if(txt!=null)element.textContent=txt;
    return element;
  }
  const label=txt=>el('small','np-label',txt);
  const note=txt=>el('p','np-note',txt);
  function button(txt,fn,cls='') {
    const b=el('button','np-button '+cls,txt);
    b.type='button';b.onclick=fn;return b;
  }
  function wrap(lot) {
    const img=el('img','np-wrapper');
    img.alt='';img.src='./'+(lot.issue?.art||window.WikiWrappers.cover('night-'+lot.id));
    return img;
  }
  const asCopy=p=>({subject:p.id,finish:p.finish,grade:p.condition,serial:p.serial});
  function render(ctx) {
    const host=el('section','np-cabinet');
    ctx.body.append(host);
    const w=week(), lots=lotsFor(w), stock=atCounter(lots,w);
    const slips=ctx.red.packs||{};
    const when=new Date(Date.UTC(2026,11,28)+(w+1)*604800000);
    const day=when.toLocaleDateString(undefined,{timeZone:'UTC',month:'short',day:'numeric'});
    function page(kicker,title,back) {
      host.replaceChildren();
      if(back)host.append(button('‹ All lots',ctx.refresh,'np-link'));
      host.append(label(kicker),el('h3','np-heading',title));
      if(back) {
        host.tabIndex=-1;
        host.focus({preventScroll:true});
        host.closest('.nr-room').scrollTop=0;
      }
    }
    function shelf() {
      page('Next delivery · '+day+' at 00:00 UTC','Off the books');
      if(ctx.rank<1){host.append(note('Make Regular to see the weekly delivery.'));return;}
      host.append(note('One of each per week. Earn one trust point the first time you open each design.'));
      const stack=el('div','np-stock');
      for(const lot of stock) {
        const sold=slips[lot.id]?.week>=w;
        const row=button('',()=>sold?receipt(lot,slips[lot.id]):preview(lot),'np-row');
        row.dataset.lot=lot.id;
        const body=el('span','np-word');
        body.append(el('b','',lot.name),el('span','',lot.pitch),el('strong','',sold?'Opened · see pulls →':ctx.cash(lot.price)+' · inspect lot →'));
        row.append(wrap(lot),body);
        stack.append(row);
      }
      host.append(stack,note('Next shipment · '+atCounter(lots,w+1).map(p=>p.name).join(' • ')));
      const history=lots.filter(p=>slips[p.id]?.cards?.length===7 && !stock.some(s=>s.id===p.id&&slips[p.id].week>=w));
      if(history.length) {
        host.append(label('Last opening of each design'));
        history.forEach(p=>host.append(button(p.name+' →',()=>receipt(p,slips[p.id]),'np-link')));
      }
    }

    function preview(lot,path=['q405']) {
      const route=lot.id==='links';
      page('Seven prints · '+ctx.cash(lot.price),lot.name,true);
      if(!ready(lot)){host.append(note('The clerk is tracking down a missing print. Try the next shipment.'));return;}
      let bag;
      if(lot.id==='evidence') {
        bag=lot.open();
        const cut=bag.find(p=>p.key);
        const sleeve=el('div','np-bag');
        sleeve.setAttribute('aria-hidden','true');
        for(const p of bag) {
          const face=ctx.card({subject:p.id,finish:p.finish,grade:p.grade,serial:'0'.repeat(20)+(p.key?'z'+p.key:'')});
          const frame=el('span','np-frame');frame.inert=true;frame.append(face);sleeve.append(frame);
        }
        host.append(sleeve,note('Held to the light · '+(cut.key==='applecut'?'an apple-shaped outline':'a circular window')+' and six rectangles.'));
      }else if(route) {
        host.append(el('p','np-trail',path.map(title).join(' → ')));
        if(path.length<7) {
          const card=cards.get(path.at(-1));
          const a=el('a','np-source','Read '+card.article+' on Wikipedia ↗');
          a.target='_blank';a.rel='noopener noreferrer';a.href=card.url;
          host.append(a,label('Choose card '+(path.length+1)+' of 7'));
          const choices=el('div','np-choices');
          for(const id of exits(path))choices.append(button(title(id),()=>preview(lot,[...path,id]),'np-pick'));
          host.append(choices);
        }
        if(path.length>1)host.append(button('Undo last link',()=>preview(lot,path.slice(0,-1)),'np-link'));
      }else{
        const hero=el('div','np-hero');
        hero.append(wrap(lot),el('i','',lot.pitch));host.append(hero);
      }
      host.append(note(lot.terms));
      if(lot.pool) {
        const info=el('details','np-info');
        info.append(el('summary','',lot.id==='regret'?'Your seven cards':'Possible pulls · '+lot.pool.length));
        if(lot.id==='evidence')info.append(note('Die-cut rotation · '+cuts.map(title).join(', ')));
        info.append(note((lot.id==='evidence'?exhibits:lot.pool).map(title).join(' · ')));
        host.append(info);
      }
      if(route&&path.length<7)return;
      const short=lot.price-ctx.state.wallet.cents;
      const buy=button(short>0?'Need '+ctx.cash(short)+' more':'Buy & open · '+ctx.cash(lot.price),()=>{
        if(buy.disabled)return;
        buy.disabled=true;
        const isNew=!ctx.state.story.redLink?.packs?.[lot.id];
        if(!purchase(ctx,lot,w,path,bag)){
          ctx.refresh();ctx.notice('Lot unavailable or save interrupted. Check your balance and try again.');return;
        }
        const saved=ctx.state.story.redLink.packs[lot.id];
        receipt(lot,saved);
        ctx.notice(isNew?'New design · +1 trust':'Seven prints filed');
        showWrapper(lot,saved,false);
        ctx.react?.({kind:'pack',id:lot.id,title:lot.name,cost:lot.price,first:isNew});
      },'np-buy');
      buy.disabled=short>0;
      host.append(buy,note('Tear the wrapper and reveal seven cards. Your prints are saved at checkout, even if you close the pack.'));
    }

    function showWrapper(lot,slip,replay){
      // Pre-photography receipts store the old file name. Recover that week's
      // rotation instead of rendering an old illustration or trusting a saved URL.
      const art=lot.id==='stock'
        ? window.ODD_PACKS.find(p=>p.art===slip.art)?.art || lotsFor(slip.week).find(l=>l.id==='stock').issue?.art || lot.issue?.art
        : window.WikiWrappers.cover('night-'+lot.id);
      if(window.WikiOpenNightPack?.(lot.id,art,slip,replay)===false){
        ctx.refresh();ctx.notice('Reopen the latest receipt to view this pack. Nothing else was charged.');
      }
    }
    function receipt(lot,slip) {
      page('Saved · 7 prints · '+ctx.cash(window.OddEngine.state.wallet.cents)+' left',lot.name,true);
      if(lot.id==='links')host.append(el('p','np-trail',slip.cards.map(c=>title(c.id)).join(' → ')));
      if(window.WikiOpenNightPack)host.append(button('Open again · Replay for free',()=>showWrapper(lot,slip,true),'np-link np-replay'),
        note('Same seven prints. No charge or new copies.'));
      const copies=slip.cards.map(asCopy);
      const sheet=lot.id==='sheet';
      const tip=note(sheet?'Tap a perforation to separate a card. Tap it again to inspect.':'Tap any print to turn it over in 3D.');
      host.append(tip);
      const grid=el('div','np-prints'+(sheet?' np-sheet':''));
      let loose=0;
      for(const [i,copy] of copies.entries()) {
        const name=title(copy.subject);
        const b=button('',()=>{
          if(b.classList.contains('np-joined')) {
            b.classList.remove('np-joined');b.classList.add('np-torn');b.setAttribute('aria-label','Inspect '+name);
            if(++loose===7)tip.textContent='Sheet separated. Tap a print to inspect in 3D.';
          } else ctx.inspect(copy,copies);
        },'np-print'+(sheet?' np-joined':''));
        b.setAttribute('aria-label',(sheet?'Separate ':'Inspect ')+name);
        b.style.setProperty('--np-i',i);
        const frame=el('span','np-frame');frame.append(ctx.card(copy));
        b.append(frame,el('span','np-caption',name));grid.append(b);
      }
      host.append(grid,button('Return to the counter',ctx.home,'np-buy'));
    }
    shelf();
  }
  window.WikiNight.register('packs',{title:'Forbidden packs',description:'Three sealed lots each week. Seven prints inside.',render});
})();
