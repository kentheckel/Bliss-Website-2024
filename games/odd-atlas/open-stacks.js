// An append-only shelf. The legacy retail pools, special editions and
// revised checklists have finished registering before this script runs.
(() => {
  'use strict';
  const world=window.OddWorldAtlas, topic='Open Stacks', cards=[], packs=[];
  const ids=new Set(window.ODD_CARDS.map(c=>c.id));
  const qids=new Set(window.ODD_CARDS.map(c=>c.atlas?.qid||c.qid));
  for(const volume of window.WikiFolioBatches){
    const set='folio-'+volume.slug;
    window.ODD_SETS.push({id:set,title:volume.title+' · Full Collection',folio:true});
    const inVolume=new Map();
    for(const {slug,title,description,category,rows} of volume.packs){
      const articles=rows.map(([pageId,qid,article,desc,filename,views,tier,saleValue,chase])=>{
        const id='en'+pageId;
        if(ids.has(id)||qids.has(qid))throw Error('Duplicate Open Stacks article '+id);
        ids.add(id);
        qids.add(qid);
        const card={id,pageId,article,title:article,desc,number:world.cards.length+1,set,source:'catalog',folio:true,
          url:'https://en.wikipedia.org/?curid='+pageId,image:'assets/chart.svg',rarity:'Tier '+tier,
          readership:views,readershipPeriod:'November 2026 · English Wikipedia',
          atlas:{qid,tier,saleValue,filename,origin:volume.title,category,shelf:topic}};
        cards.push(card);
        window.ODD_CARDS.push(card);
        world.cards.push(card);
        world.byId.set(id,card);
        inVolume.set(pageId,card);
        if(chase)window.WikiDeckChases.push(id);
        return card;
      });
      const id='folio-'+slug;
      const pack={id,title,description,family:volume.title,sets:[],atlas:true,fixedPool:true,folio:true,
        price:149,cost:149,seconds:600,articles,art:'assets/packs/press/'+id+'.svg'};
      window.OddMerch.addFolio(pack,topic);
      packs.push(pack);
      for(const card of articles)world.sources.set(card.id,[pack]);
    }
    for(const [title,pages] of volume.books){
      const subjects=pages.map(page=>{
        if(!inVolume.has(page))throw Error('Missing Open Stacks article '+page);
        return inVolume.get(page);
      });
      const wrappers=[...new Set(subjects.map(c=>world.sources.get(c.id)[0]))];
      world.decks.push({title,cards:subjects,shelf:topic,folio:true,wrappers,
        description:volume.title+' · Collect prints from '+wrappers.map(p=>p.title).join(', ')+'.'});
    }
  }
  world.shelves.set(topic,packs);
  window.WikiOpenStacks={topic,cards,packs};
  delete window.WikiFolioBatches;
})();
