(() => {
  'use strict';
  const styles = {
    pristine:['Pristine','Glacier','File a copy below 0.050000 in each eligible pocket.'],
    art:['Full Art','Sunburst','File a Full Art print in each eligible pocket.'],
    mono:['Monochrome','Silver gelatin','File a Black & White print in each eligible pocket.'],
    first:['First Owner','Wax seal','File a copy you pulled yourself for each pack subject. Tracking starts with this release.'],
    master:['Master Collector','Crown','Fill each eligible pocket and collect every regular finish, color treatment and named Full Art edition. Loose prints count. Prints in other binders do not. Seasonal editions count. One-off event stamps are optional.']
  };
  const full=new Set([...WikiEditions.authoredFull,...WikiEditions.full]);
  const illustrator=new Set(['luna','aurora','nautilus','orrery',...WikiEditions.illustrators]);
  const required=new Map();
  function editions(c) {
    if(required.has(c.id))return required.get(c.id);
    const list=['Standard','Holographic','Black & White','Sepia','Cyanotype','Color Negative'];
    const section=window.WikiSectionEdition(c.id);
    if(section)list.push(section);
    for(const key of WikiEditions.styles[c.id] || [])list.push(WikiEditions.names[key]);
    if(illustrator.has(c.id))list.push('Illustrator');
    if(c.id==='cube')list.push('Archive');
    if(full.has(c.id)) {
      list.push('Full Art','Gilded');
      if(!c.featurePrint)list.push('Newspaper');
      if(!c.featurePrint) {
        const pool=new Set();
        for(let i=0;i<12;i++)for(const item of WikiSpecialPrints.pool(c,new Date(2026,i,15)))pool.add(item.name);
        list.push(...pool);
      }
    }
    required.set(c.id,[...new Set(list.filter(Boolean))]);
    return required.get(c.id);
  }
  const ownedAwards=(deck,state=OddEngine.state)=>state.story.masterCovers?.[deck.rewardKey] || [];
  function copies(c,state) {
    const s=state.collection[c.id];
    return OddExchange.finishes.flatMap(finish=>(s?.prints?.[finish]||[]).map((grade,i)=>{
      const serial=s.serials?.[finish]?.[i];
      return {finish,grade,serial,treatment:WikiPrintTreatment(c.id,finish,grade,serial)};
    }));
  }
  function score(deck,state=OddEngine.state){
    const filing=window.WikiFiling.index(state);
    const earned=ownedAwards(deck,state);
    const rows=Object.entries(styles).map(([key,[name,cover,rule]])=>
      ({key,name,cover,rule,earned:earned.includes(key),total:0,missing:[]}));
    const mine=new Set(state.story.myPackPrints||[]);
    const [pristine,art,mono,first,master]=rows;
    for (const card of deck.cards) {
      const print=filing.slot(deck,card);
      const check=(row,ok,label='')=>{
        row.total++;
        if(!ok)row.missing.push({card,label});
      };
      if(!OddEngine.drawable(card.id))continue;
      check(pristine,print?.grade<50000);
      if(full.has(card.id))check(art,print?.finish==='Full Art');
      if(!deck.edition)check(mono,print && WikiPrintTreatment(print.subject,print.finish,print.grade,print.serial)==='Black & White');
      check(first,print && mine.has(print.serial));
      // Master Collector spans multiple editions. Only the filed copy
      // and extras outside other binders can count towards this goal.
      const prints=print ? copies(card,state).filter(p=>p.serial===print.serial || !filing.bySerial.has(p.serial)) : [];
      const have=new Set(prints.flatMap(p=>[p.finish,p.treatment]));
      for(const finish of editions(card))check(master,have.has(finish),finish);
    }
    return rows.filter(row=>row.total);
  }
  function claim(deck,key) {
    return OddEngine.campaignTransaction(state=>{
      const row=score(deck,state).find(r=>r.key===key);
      if(!row||row.earned||row.missing.length)return false;
      const awards=state.story.masterCovers??={};
      (awards[deck.rewardKey]??=[]).push(key);
      return true;
    });
  }
  function menu(deck,api,apply,cover) {
    const dialog=document.createElement('dialog');
    dialog.className='nb-choices wm-mastery';dialog.setAttribute('aria-label','Binder mastery');
    const make=(tag,text,fn)=>{
      const el=document.createElement(tag);if(text)el.textContent=text;
      if(fn){el.type='button';el.onclick=fn;}return el;
    };
    const heading=make('div');heading.className='nb-choice-head';
    const x=make('button','×',()=>dialog.close());x.className='nb-close';x.setAttribute('aria-label','Close mastery');
    heading.append(make('h2','Binder mastery'),x);
    dialog.append(heading,make('p','Collect pack prints to unlock permanent covers. Story-only and award cards are exempt. Your original completion stays sealed.'));
    function refresh(){
      for(const report of dialog.querySelectorAll('details'))report.remove();
      for(const row of score(deck))show(row);
    }
    function show(row){
      const report=make('details'),summary=make('summary'),words=make('span');
      words.append(make('strong',row.name),make('small',row.earned?'Unlocked · '+row.cover:(row.total-row.missing.length)+' / '+row.total+' · '+row.cover));
      summary.append(cover(deck,row.key),words);
      report.append(summary,make('p',row.rule));
      if(row.earned||!row.missing.length){
        const wear=make('button',row.earned?'Use this cover':'Claim & use cover',()=>{
          if(!row.earned&&!claim(deck,row.key)){wear.textContent='Could not claim. Reopen mastery.';return;}
          apply(row.key);dialog.close();
        });
        report.open=!row.earned;report.append(wear);
      }else{
        const list=make('div');
        let offset=0;
        const more=make('button','Show more',expand);
        function expand(){
          for(const {card,label} of row.missing.slice(offset,offset+15)){
            const b=make('button',card.title+(label?' · '+label:'')+' →',()=>OddCatalogBrowser.showCardRoutes(card,api,id=>{
              dialog.close();document.querySelector('.nb-reader[open]')?.close();window.OddSelectPack(id);
            },deck));
            list.append(b);
          }
          offset+=15;more.hidden=offset>=row.missing.length;
        }
        report.ontoggle=()=>{if(report.open&&!offset)expand();};
        report.append(list,more);
      }
      dialog.append(report);
    }
    document.body.append(dialog);
    const dismiss=()=>dialog.close();
    refresh();
    window.addEventListener('atlas:restored',dismiss);
    window.addEventListener('atlas:filing',refresh);
    dialog.addEventListener('close',()=>{
      window.removeEventListener('atlas:restored',dismiss);
      window.removeEventListener('atlas:filing',refresh);
      dialog.remove();
    },{once:true});
    dialog.showModal();
  }
  window.WikiMastery={styles,score,claim,ownedAwards,copies,menu};
})();
