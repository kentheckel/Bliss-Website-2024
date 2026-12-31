// Every Sorting Room problem has one defensible answer. The print catalogue,
// evidence and answer key ship together so none of the puzzles need a network.
window.WikiSortingRoom = (() => {
  'use strict';
  function shuffled(items,seed) {
    const copy=items.slice();
    for(let i=copy.length-1;i>0;i--){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const j=Math.floor(seed/4294967296*(i+1));
      [copy[i],copy[j]]=[copy[j],copy[i]];
    }
    return copy;
  }
  function orders(values) {
    return values.length ? values.flatMap(x=>orders(values.filter(v=>v!==x)).map(t=>[x,...t])) : [[]];
  }
  const arrangements=orders([0,1,2,3]);
  const subjects=['opal','amber','luna','ammonite','firefly','chladni','axolotl','coelacanth','nautilus',
    'astrolabe','orrery','cyanotype','camera','hotair','funicular','theremin','greatwave','aurora',
    'origami','jackalope','discoball','lavalamp','slinky','moai','paperclip','bubblewrap','curling','cube'];
  const names=new Map(ODD_CARDS.map(c=>[c.id,c.title]));
  const list=ids=>ids.map(id=>names.get(id));
  const lanes=['first','second','third','last'];
  function exhibition(ids,seed) {
    // Generate truthful constraints, then discard redundant ones. Retain
    // enough evidence for one unique ordering, verified against every layout.
    const titles=list(ids);
    const clues=[];
    for(let a=0;a<4;a++)for(let b=a+1;b<4;b++){
      const x=titles[a],y=titles[b];
      clues.push([x+' hangs to the left of '+y+'.',row=>row.indexOf(a)<row.indexOf(b)]);
      if(b-a===1)clues.push([x+' and '+y+' hang side by side.',row=>Math.abs(row.indexOf(a)-row.indexOf(b))===1]);
      if(b-a===2)clues.push(['Exactly one print separates '+x+' and '+y+'.',row=>Math.abs(row.indexOf(a)-row.indexOf(b))===2]);
    }
    const ranked=shuffled(clues,seed);
    let possible=arrangements;
    const used=[];
    for(const [text,met] of ranked){
      const filtered=possible.filter(met);
      if(filtered.length<possible.length)used.push(text);
      possible=filtered;
      if(possible.length===1)break;
    }
    const at=(seed>>>11)%4;
    return {title:'The curator’s hanging plan',prompt:'Which print hangs '+lanes[at]+' from the left?',
      clue:used.join(' '),options:list([ids[at],...ids.filter((_,i)=>i!==at)]),subject:ids[at],
      reason:'Only one order fits every clue. From left to right, it’s '+titles.join(' → ')+'.'};
  }
  function links(ids,seed) {
    // Give each page two outgoing links. Retain maps where exactly one tour
    // through all five pages works, even though both opening moves look viable.
    const rooms=['Astronomy','Fossils','Optics','Botany','Clocks','Oceans','Volcanoes','Birds','Railways','Flight','Coins','Textiles'];
    const labels=shuffled(rooms,seed).slice(0,5);
    const edges=labels.map((_,i)=>[(i+1)%5,0]);
    const alternatives=edges.map(([to],i)=>shuffled([0,1,2,3,4].filter(j=>j!==i&&j!==to&&(i!==0||j!==4)),seed+i*1031));
    const limit=alternatives.reduce((n,choices)=>n*choices.length,1);
    for(let n=0;n<limit;n++){
      let k=n;
      alternatives.forEach((choices,i)=>{edges[i][1]=choices[k%choices.length];k=Math.floor(k/choices.length);});
      const paths=arrangements.filter(row=>row.every((v,i)=>edges[i?row[i-1]+1:0].includes(v+1)));
      if(paths.length===1)break;
      if(n+1===limit)throw new Error('No unique museum tour');
    }
    const at=1+(seed>>>11)%4;
    const lines=shuffled([0,1,2,3,4],seed+87).map(i=>labels[i]+' → '+shuffled(edges[i],seed+i*5639).map(j=>labels[j]).join(' or '));
    return {title:'The one-way museum',prompt:'Start in '+labels[0]+'. Visit all five rooms exactly once. Which room comes '+['','second','third','fourth','last'][at]+'?',
      clue:'Follow only the exits below.\n'+lines.join('\n'),
      options:[labels[at],...labels.slice(1).filter((_,i)=>i+1!==at)],
      reason:'Every other route forces a repeat or a dead end. The only complete tour is '+labels.join(' → ')+'.'};
  }
  function catalogue(ids,seed) {
    const [a,b,c]=list(ids);
    const ab=8+seed%24,bc=7+(seed>>>6)%15,ac=5+(seed>>>13)%18;
    const both=2+(seed>>>17)%3;
    const total=ab+bc+ac;
    const exact=total-3*both;
    const numbers=[exact,...shuffled([total-both,total-2*both,total,exact-2,exact-1,exact-3],seed+137).slice(0,3)];
    return {title:'Double entries',prompt:'How many binders contain exactly two of the three subjects?',
      clue:'The register counts '+ab+' binders with '+a+' and '+b+', '+bc+' with '+b+' and '+c+', and '+ac+' with '+a+' and '+c+'. Each count includes the '+both+' binders with all three.',
      options:numbers.map(String),
      reason:'The pair counts add up to '+(ab+bc+ac)+'. Each of the '+both+' complete trios appears in all three counts. Subtract '+(3*both)+' to leave '+(total-3*both)+' binders.'};
  }
  function reserve(ids,seed) {
    const [a,b,c]=list(ids);
    const prices=[4+seed%12,7+(seed>>>8)%11,9+(seed>>>16)%16];
    const [x,y,z]=prices;
    return {title:'The auctioneer’s ledger',prompt:'What did the dealer value '+b+' at?',
      clue:'The same three prints appear in three two-card quotes, with no fees or discounts.\n'+a+' + '+b+' = $'+(x+y)+'\n'+b+' + '+c+' = $'+(y+z)+'\n'+c+' + '+a+' = $'+(z+x),
      options:[y,...shuffled([-4,-3,-2,-1,1,2,3],seed+431).slice(0,3).map(offset=>y+offset)].map(n=>'$'+n),
      reason:'Add the first two quotes and subtract the third. That cancels '+a+' and '+c+', leaving two copies of '+b+' worth $'+(2*y)+' together.'};
  }
  function testimony(ids,seed) {
    // Incidence counts are 1,3,2,2. Negate the entire set of statements
    // on alternate deals to ask about the card named by three witnesses.
    const titles=list(ids), reverse=(seed>>>9)%2;
    const pairs=shuffled([[0,1],[1,2],[1,3],[2,3]],seed);
    const notes=pairs.map((pair,i)=>{
      const matches=titles.filter((_,j)=>pair.includes(j)!==Boolean(reverse));
      const others=titles.filter(name=>!matches.includes(name));
      return (seed>>>(13+i))%2 ? '“Either '+matches.join(' or ')+'.”' : '“Neither '+others.join(' nor ')+'.”';
    });
    const counts=titles.map((name,i)=>name+' fits '+(reverse?[3,1,2,2]:[1,3,2,2])[i]);
    return {title:'The missing loan',prompt:'Which print left the vault?',
      clue:'One print is missing. Exactly '+(reverse?'three of these four statements are true.':'one of these four statements is true.')+'\n'+notes.join('\n'),
      options:titles,subject:ids[0],
      reason:'Check each possible loan against all four witnesses. '+counts.join(', ')+'. Only '+titles[0]+' fits the testimony.'};
  }
  function dispatch(ids,seed) {
    const names=list(ids);
    const time=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
    const last=15*60+seed%190, transfer=3+(seed>>>11)%7;
    const margins=shuffled([-4,-1,1,5],seed);
    const trips=names.map((name,i)=>{
      const minutes=12+i*9+((seed>>>(4*i))%6);
      const leaves=last-transfer-minutes-margins[i];
      return {name,leaves,minutes,ready:leaves+minutes+transfer};
    });
    const ranked=trips.filter(t=>t.ready<=last).sort((a,b)=>b.leaves-a.leaves);
    return {title:'The last post',prompt:'Which parcel can leave the Archives latest and still make the boat?',
      clue:'The mailboat leaves at '+time(last)+'. Allow '+transfer+' minutes at the pier after each trip. Each parcel has one courier.\n'+
        shuffled(trips,seed+56519).map(t=>t.name+' · '+time(t.leaves)+' · '+t.minutes+' min').join('\n'),
      options:[ranked[0].name,...names.filter(n=>n!==ranked[0].name)],
      reason:'After the transfer, only '+ranked[0].name+' ('+time(ranked[0].ready)+') and '+ranked[1].name+' ('+time(ranked[1].ready)+') make the boat. Of those, '+ranked[0].name+' leaves later.'};
  }
  function reversal(ids,seed) {
    const titles=list(ids), row=shuffled(titles,seed+1357);
    const cut=1+(seed>>>14)%3, flip=2+(seed>>>18)%2, at=(seed>>>9)%flip;
    const turned=[...row.slice(cut),...row.slice(0,cut)];
    const result=[...turned.slice(0,flip).reverse(),...turned.slice(flip)];
    const target=result[at];
    return {title:'The jammed scanner',prompt:'Which print will the scanner read '+lanes[at]+'?',
      clue:'The tray starts in this order, top to bottom.\n'+row.join(' → ')+'\nMove the top '+cut+' to the bottom as a block, keeping their order. Reverse the top '+flip+' of the new stack. The scanner reads from the top.',
      options:[target,...titles.filter(t=>t!==target)],subject:ids[titles.indexOf(target)],
      reason:'After the cut, the stack reads '+turned.join(' → ')+'. After the reversal it reads '+result.join(' → ')+'.'};
  }
  const timelines=(()=>{
    // Dated milestones from catalog.js and the three notes-* files.
    const events=[
      ['hotair',1783,'first free balloon flight with passengers'],
      ['chladni',1787,'publication of Chladni’s sound figures'],
      ['origami',1797,'Japanese manual of linked paper cranes'],
      ['lighthouse',1823,'first lighthouse use of a Fresnel lens'],
      ['cyanotype',1842,'introduction of the cyanotype'],
      ['paperclip',1867,'Samuel Fay paper clip patent'],
      ['funicular',1886,'first Abt funicular line in Lugano'],
      ['discoball',1897,'record of mirrored balls'],
      ['theremin',1928,'US patent for the theremin'],
      ['coelacanth',1938,'South African coelacanth catch'],
      ['slinky',1945,'Philadelphia sales debut of the Slinky'],
      ['bubblewrap',1957,'Bubble Wrap wallpaper experiment'],
      ['lavalamp',1963,'launch of the Astro lava lamp'],
      ['pulsar',1967,'first pulsar detection'],
      ['cube',1974,'invention of Rubik’s Cube'],
      ['voyager',1977,'launch of the Voyager Golden Records'],
      ['fortunecookie',2005,'fortune cookie Powerball coincidence'],
      ['sailingstones',2013,'sighting of more than 60 stones moving at once']
    ];
    // Keep every distinct pair of anchors that offers four plausible years.
    const draws=[];
    for(const target of events){
      const plausible=y=>y>=1720 && y<=2020 && Math.abs(y-target[1])<=100;
      for(const middle of events){
        const gap=target[1]-middle[1];
        if(!gap || !plausible(middle[1]-gap))continue;
        const alternative=event=>2*event[1]-middle[1]+gap;
        const anchors=events.filter(event=>event!==target && event!==middle &&
          plausible(alternative(event)) && alternative(event)!==middle[1]-gap);
        anchors.forEach((a,i)=>{
          for(const b of anchors.slice(i+1))draws.push({target,middle,a,b,gap,
            years:[target[1],middle[1]-gap,alternative(a),alternative(b)]});
        });
      }
    }
    return shuffled(draws,27691);
  })();
  function chronology(ids,seed,draw) {
    const {target,middle,a,b,gap,years}=timelines[mod(draw,timelines.length)];
    const distance=event=>Math.abs(event[1]-middle[1]);
    const pair=event=>(event[1]-distance(event))+' or '+(event[1]+distance(event));
    const span=n=>n+(n===1?' year':' years');
    return {title:'The two faded dates',subject:target[0],options:years.map(String),
      prompt:'What year belongs to the '+target[2]+'?',
      clue:a[1]+' · '+a[2]+'\n'+b[1]+' · '+b[2]+'\nThe '+middle[2]+' was '+span(distance(a))+' from the first date and '+span(distance(b))+' from the second. The date you need is '+span(Math.abs(gap))+' '+(gap>0?'after':'before')+' that event.',
      reason:'The first gap gives '+pair(a)+'. The second gives '+pair(b)+'. Only '+middle[1]+' fits both. Count '+(gap>0?'forward ':'back ')+span(Math.abs(gap))+' to reach '+target[1]+'.'};
  }
  // Alternate the hand-written questions and deal them without replacement.
  // Each of the other eight days has a different generator and new evidence.
  const bank=WikiQuestions.knowledge.flatMap((q,i)=>[q,WikiQuestions.logic[i]].filter(Boolean));
  const epoch=Date.UTC(2026,11,31)/86400000;
  const makers=[links,chronology,exhibition,reserve,testimony,dispatch,reversal,catalogue];
  const extras=makers.filter(make=>make!==chronology);
  const mod=(n,size)=>((n%size)+size)%size;
  function ticket(scope,start,index=0) {
    const daily=scope==='daily', date=new Date(start*86400000);
    const month=(date.getUTCFullYear()-2027)*12+date.getUTCMonth();
    // Replacement puzzles use a separate sequence, never next month's drawers.
    const extra=!daily && index>=24;
    const serial=daily?start:extra?Math.imul(month+1,0x9e3779b1)^(index-24):month*24+index;
    const seed=(Math.imul(serial+217,2654435761)+(daily?7:113))>>>0;
    const day=start-epoch, round=Math.floor(day/9), slot=mod(day,9);
    // After the last hand-written drawer, keep generating new evidence.
    const drawer=Math.floor(index/6);
    const printed=month*4+drawer<WikiQuestions.monthly.length;
    let item;
    if(daily && slot===1)item=bank[mod(round,bank.length)];
    else if(!daily && !extra && printed && index%6===5){
      const monthly=WikiQuestions.monthly;
      item=monthly[mod(month*4+drawer,monthly.length)];
    } else {
      const position=daily ? Math.max(0,slot-1) : printed ? index-drawer : index;
      const make=extra?extras[mod(index+month,extras.length)]:makers[mod(position+(daily?round*3:month),makers.length)];
      const draw=daily?round:month*3+Math.floor(position/8)+Math.floor(timelines.length/2);
      item=make(shuffled(subjects,seed).slice(0,4),(seed^0x0ab34cd)>>>0,draw);
    }
    const choices=item.options.map(article=>({id:article,article}));
    return {...item,answer:choices[0],choices:shuffled(choices,seed^0x7253)};
  }
  function goal(scope,start) {
    const daily=scope==='daily';
    const firstTarget=!daily && start>epoch?18:0;
    return {key:'sorting',kind:'Sorting Room',n:daily?1:24,cash:daily?20:1200,firstTarget,
      title:daily?ticket('daily',start).title:'The great reshuffle',
      detail:daily?'Study the evidence and choose the only answer that fits.':
        firstTarget?'Solve 24 puzzles and get 18 right on the first try. Extra puzzles let you make up misses.':
        'Sort four drawers of six puzzles. Each answer saves your place. Play at your own pace.'};
  }
  function status(record,goal) {
    const solved=record.sorting?.length||0;
    // Saves from before first tries were tracked keep their earned credit.
    const first=record.sortingFirst??solved;
    const index=solved+(record.sortingExtra||0);
    return {solved,first,index,done:solved>=goal.n && (!goal.firstTarget || first>=goal.firstTarget)};
  }
  function progress(record,goal) {
    const {solved,first}=status(record,goal);
    return goal.firstTarget?Math.min(solved,goal.n-goal.firstTarget+first):solved;
  }
  function choose(engine,scope,start,index,id) {
    if(!['daily','monthly'].includes(scope) || !Number.isSafeInteger(index) || index<0)return false;
    return engine.campaignTransaction(state=>{
      const wallet=state.wallet;
      OddExchange.roll(wallet);
      const record=wallet[scope];
      if(record.day!==start)return false;
      const task=goal(scope,start), current=status(record,task);
      if(current.done || index!==current.index)return false;
      const question=ticket(scope,start,index);
      if(!question.choices.some(choice=>choice.id===id))return false;
      if(question.answer.id!==id){
        if(task.firstTarget)record.sortingMissed=true;
        return 'miss';
      }
      if(task.firstTarget){
        record.sortingFirst=current.first+(record.sortingMissed?0:1);
        delete record.sortingMissed;
      }
      if(current.solved<task.n)(record.sorting ||= []).push(String(index));
      else record.sortingExtra=(record.sortingExtra||0)+1;
      return 'correct';
    },true);
  }
  function solve(...args) {return choose(...args)==='correct';}
  return {ticket,goal,status,progress,choose,solve};
})();
