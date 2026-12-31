const {test}=require('node:test');
const assert=require('node:assert/strict');
const {guest}=require('./helpers/card-wikipedia.cjs');

// A new finish can cover a perfectly good anchor with a foil, clip path or
// ornament. Probe the painted label at two sizes using the game's own styles.
test('Wikipedia stays exposed on full and compact prints across the press catalog',async t=>{
  const page=await guest(t);
  const {failures,checked}=await page.evaluate(()=>{
    const cube=ODD_CARDS.find(c=>c.id==='cube');
    // The Cube is eligible for all ordinary presses. Include seasonal stock.
    const keys=new Set();
    for(let month=0;month<12;month++){
      for(const edition of WikiSpecialPrints.pool(cube,new Date(2026,month,15)))keys.add(edition.key);
    }
    // Challenge-only stock is deliberately absent from the random pool.
    for(const key of ['guitarcut','splinter','wrongback','invisible','reply','twelve','struck',
      'deleted','salt','half','restored','hammer','masterkey'])keys.add(key);
    const host=document.createElement('div');
    host.style.cssText='position:fixed;left:15px;top:15px;z-index:9999';
    document.body.append(host);
    const failures=[];
    let checked=0;
    function check(label,card,print){
      const link=label.closest('a[href]');
      const box=label.getBoundingClientRect();
      const hit=document.elementFromPoint(box.x+.35*box.width,box.y+.5*box.height);
      if(!link||link.target!=='_blank'||link.closest('[inert],[aria-hidden=true]')||
         link.href.split('#')[0]!==new URL(card.url).href.split('#')[0]||
         !label.checkVisibility({opacityProperty:true,visibilityProperty:true})||
         hit?.closest('a')!==link){
        failures.push({...print,label:label.parentElement.className,hit:hit?.className});
      }
      checked++;
    }
    function probe(id,finish,condition=100,key){
      // The left half of a split issue carries the Wikipedia label.
      const serial=key?'1'.repeat(20)+'z'+key:undefined;
      for(const width of [96,320]){
        host.style.width=width+'px';
        const face=OddBinder.cardFace(id,finish,{serial,condition,interactive:false,compact:width===96});
        host.replaceChildren(face);
        const card=ODD_CARDS.find(c=>c.id===id);
        const print={id,finish,key,width,condition};
        const footer=face.querySelector('.ob-card-source');
        if((key&&face.dataset.press!==key)||face.dataset.finish!==finish||!footer?.innerText.includes('Wikipedia')){
          throw Error('Missing print or Wikipedia footer: '+JSON.stringify(print));
        }
        check(footer,card,print);
        // Start from the printed words as well. A new masthead or byline
        // rendered as plain text must fail even if the footer still works.
        const words=document.createTreeWalker(face,NodeFilter.SHOW_TEXT);
        while(words.nextNode()){
          const word=words.currentNode,label=word.parentElement;
          if(!/^(From )?Wikipedia(, the free encyclopedia)?$/i.test(word.data.trim()))continue;
          // Wikipedia is itself a collectible subject (Q52).
          if(footer.contains(label)||label.closest('.entry-title,.entry-lead,.ob-card-name,.ob-card-desc'))continue;
          if(label.getClientRects().length)check(label,card,print);
        }
        // A fresh face keeps its picture slot while loading. Exercise the
        // settled article and photo layouts without fetching remote art.
        const photo=face.querySelector('.ob-illustration[data-atlas-art-id]');
        if(photo){
          photo.dataset.fallback='true';
          check(footer,card,{...print,article:true});
          for(const link of face.querySelectorAll('.ob-entry a'))check(link,card,{...print,article:true});
          delete photo.dataset.fallback;
          photo.dataset.ready='true';
          check(footer,card,{...print,artwork:true});
        }
      }
    }
    for(const key of keys)probe('cube','Full Art',100,key);
    // Photo editions are restricted to their own article, even for the Cube.
    for(const group of WikiSpecialPrints.series.values()){
      for(const {edition} of group){
        if(edition.photo)probe(edition.photo.id,'Full Art',100,edition.key);
      }
    }
    for(const finish of ['Standard','Holographic','Illustrator','Full Art'])probe('luna',finish);
    probe('q5604','Standard');
    probe('planisphere','Archive');
    // A top scrap has no printed footer. The other torn cards still do.
    for(const kind of ['bottom','split','taped']){
      let grade=995000;
      while(grade<=999999&&OddBinder.tearKind(grade)!==kind)grade++;
      if(grade>999999)throw Error('No sample for '+kind);
      probe('cube','Standard',grade);
    }
    host.remove();
    return {failures,checked};
  });
  t.diagnostic(checked+' printed labels checked');
  assert.deepEqual(failures.slice(0,10),[],failures.length+' unclickable Wikipedia labels');
});
