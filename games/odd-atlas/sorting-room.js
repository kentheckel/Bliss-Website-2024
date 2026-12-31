// Questions are dealt from the shipped catalogue. They work without a network,
// a collection, or a pack balance. Only solved ticket numbers enter a save.
window.WikiSortingRoom = (() => {
  'use strict';
  const titles = ['The impostor', 'The torn caption', 'The vowel thief', 'Front page fever'];
  const shelf = card => card.atlas.shelf;
  const mask = title => title.toUpperCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[AEIOU]/g,'_');
  const views = card => card.readership.toLocaleString('en-US')+' views';
  function shuffled(items,seed) {
    const copy = items.slice();
    for (let i=copy.length-1;i>0;i--) {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const j=Math.floor((seed/4294967296)*(i+1));
      [copy[i],copy[j]]=[copy[j],copy[i]];
    }
    return copy;
  }
  let catalog;
  function pool() {
    if (catalog) return catalog;
    // Favor short, self-contained captions that don't give away the title.
    const cards = OddWorldAtlas.cards.filter(c=>c.source==='catalog' && c.readershipRank && c.readershipPeriod &&
      c.readership>0 && c.article.length<=35 && /[aeiou]/i.test(c.article) &&
      c.desc?.length>=23 && c.desc.length<=110 && !/[;:()\[\]]|\b(list|disambiguation)\b/i.test(c.desc) &&
      !c.desc.toLowerCase().includes(c.article.toLowerCase()) && !['General reference','Chart issue'].includes(shelf(c)));
    const unique = new Map(cards.map(c=>[c.id,c]));
    catalog = shuffled([...unique.values()].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0),703);
    return catalog;
  }
  function ticket(scope,start,index=0) {
    const daily=scope==='daily';
    const month=new Date(start*86400000);
    const serial=daily ? start : (month.getUTCFullYear()*12+month.getUTCMonth())*24+index;
    const seed=(Math.imul(serial,2654435761)+(daily?7:113))>>>0;
    const cards=pool();
    const answer=cards[(serial+(daily?0:417))%cards.length];
    const type=(serial+(daily?0:Math.floor(serial/24)))%titles.length;
    const others=shuffled(cards.filter(c=>c!==answer && c.article!==answer.article && c.desc!==answer.desc),seed);
    let choices, prompt, clue, explain;
    if (type===0) {
      const section=shelf(others.find(c=>shelf(c)!==shelf(answer)));
      prompt='Which card slipped into the wrong drawer?';
      clue='Three cards are filed under '+section+'.';
      choices=others.filter(c=>shelf(c)===section);
      explain=c=>c.article+' is filed under '+shelf(c)+'.';
    } else if (type===1) {
      prompt='Which article lost this caption?';
      clue=answer.desc;
      const shelves=new Set([shelf(answer)]);
      choices=others.filter(c=>{
        if (shelves.has(shelf(c))) return false;
        shelves.add(shelf(c));
        return true;
      });
      explain=c=>c.article+' · '+c.desc;
    } else if (type===2) {
      prompt='Which title had its vowels stolen?';
      clue=mask(answer.article);
      // Keep the word lengths close so a single short answer doesn't give it away.
      choices=others.filter(c=>mask(c.article)!==clue)
        .sort((a,b)=>Math.abs(a.article.length-answer.article.length)-Math.abs(b.article.length-answer.article.length));
      explain=c=>c.article+' → '+mask(c.article);
    } else {
      const comparable=others.filter(c=>c.readershipPeriod===answer.readershipPeriod);
      const high=comparable.filter(c=>c.readership<answer.readership);
      const low=comparable.filter(c=>c.readership>answer.readership);
      const most=high.length>=low.length;
      prompt='Which article drew the '+(most?'most':'fewest')+' views?';
      clue='English Wikipedia · '+answer.readershipPeriod;
      choices=most?high:low;
      explain=c=>c.article+' · '+views(c);
    }
    return {title:titles[type],ranking:type===3,prompt,clue,answer,explain,
      choices:shuffled([answer,...choices.slice(0,3)],seed^0x7253)};
  }
  function goal(scope,start) {
    const daily=scope==='daily';
    return {key:'sorting',kind:'Sorting Room',n:daily?1:24,cash:daily?20:1200,
      title:daily?titles[start%titles.length]:'The great reshuffle',
      detail:daily?'Solve one puzzle from the card catalogue. No cards required.':
        'Sort four drawers of six puzzles. Each answer saves your place. Play at your own pace.'};
  }
  function solve(engine,scope,start,index,id) {
    return engine.campaignTransaction(state=>{
      const wallet=state.wallet;
      OddExchange.roll(wallet);
      const record=wallet[scope];
      if (!['daily','monthly'].includes(scope) || record.day!==start ||
          index!==(record.sorting?.length || 0) || index>=goal(scope,start).n ||
          ticket(scope,start,index).answer.id!==id) return false;
      (record.sorting ||= []).push(String(index));
      return true;
    },true);
  }
  return {ticket,goal,solve};
})();
