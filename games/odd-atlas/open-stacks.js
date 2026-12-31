// Append in issue order. The legacy retail pools, special editions and
// revised checklists have finished registering before this script runs.
(() => {
  'use strict';
  const world=window.OddWorldAtlas, cards=[], packs=[];
  const ids=new Set(window.ODD_CARDS.map(c=>c.id));
  const qids=new Set(window.ODD_CARDS.map(c=>c.atlas?.qid||c.qid));
  for(const volume of window.WikiFolioBatches){
    const set='folio-'+volume.slug;
    const topic=world.shelfFor(volume.packs[0].category);
    if(!world.shelves.has(topic))world.shelves.set(topic,[]);
    window.ODD_SETS.push({id:set,title:volume.title+' · Full Collection',shelf:topic,folio:true});
    const inVolume=new Map();
    for(const {slug,title,description,category,rows} of volume.packs){
      if(world.shelfFor(category)!==topic)throw Error('Mixed subject shelves in '+set);
      const articles=rows.map(([pageId,qid,article,desc,filename,views,tier,saleValue,chase])=>{
        const id='en'+pageId;
        if(ids.has(id)||qids.has(qid))throw Error('Duplicate catalog article '+id);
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
      world.shelves.get(topic).push(pack);
      packs.push(pack);
      for(const card of articles)world.sources.set(card.id,[pack]);
    }
    for(const [title,pages] of volume.books){
      const subjects=pages.map(page=>{
        if(!inVolume.has(page))throw Error('Missing catalog article '+page);
        return inVolume.get(page);
      });
      const wrappers=[...new Set(subjects.map(c=>world.sources.get(c.id)[0]))];
      // Issued pocket, pin, reward and bookmark keys outlive the display category.
      world.decks.push({title,cards:subjects,shelf:topic,folio:true,wrappers,
        rewardKey:'atlas:Open Stacks/'+title,volume:volume.title,
        description:volume.title+' · Collect prints from '+wrappers.map(p=>p.title).join(', ')+'.'});
    }
  }
  window.WikiOpenStacks={cards,packs};
  delete window.WikiFolioBatches;
})();
