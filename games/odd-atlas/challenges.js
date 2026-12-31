// Only record the next requested action. Article trails, guesses and puzzle
// attempts stay in the room, never in a collector's save.
window.WikiChallenges = (() => {
  'use strict';
  // Keep the December case, article order and race routes stable through reset.
  const expansion = Date.UTC(2027,0,1)/86400000;
  const files = ['1','2','4','5','6','7'];
  const file = key => 'File 0' + key;
  const remixes = {
    1: [
      ['Six swaps at sea', 'Restore the wave in six swaps, then remove the seal.', e => e.swaps === 6],
      ['Seventy-one degrees', 'Remove the hidden seal with the light set to exactly 71.', e => e.light === 71],
      ['High tide', 'Restore the wave in exactly eight swaps. Remove the seal at 73°.', e => e.swaps === 8 && e.light === 73],
      ['Low tide', 'Restore the wave in six swaps. Catch the first glint of the seal at 68°.', e => e.swaps === 6 && e.light === 68]
    ],
    2: [
      ['Backwards broadcast', 'Use Replay on the three carriers from highest to lowest, then transmit.', e => e.radio === '210'],
      ['Middle of the air', 'Use Replay on the middle carrier, then the lowest, then the highest. Transmit the code.', e => e.radio === '102'],
      ['Signal bounce', 'Tune all three stations. Replay high, low, high, then transmit.', e => e.radio === '202'],
      ['One-note symphony', 'Tune all three stations. Press Replay three times on the middle station, then transmit.', e => e.radio === '111']
    ],
    4: [
      ['Lights out in 1905', 'Select the lamp first and the cube last. Develop the corrected print.', e => e.picks === 'lavalamp,slinky,cube'],
      ['Spring cleaning', 'Select the spring first and the lamp second. Develop the corrected print.', e => e.picks === 'slinky,lavalamp,cube'],
      ['Time in reverse', 'Select the three future objects newest first, from the cube to the spring. Develop the print.', e => e.picks === 'cube,lavalamp,slinky'],
      ['Spring-loaded cube', 'Select the cube first, then the spring. Save the lamp for last and develop the print.', e => e.picks === 'cube,slinky,lavalamp']
    ],
    5: [
      ['Dial-up detective', 'Read the inbox, open the cached page, then restore and unzip the guestbook.', e => e.desktop === 'inbox,cache,restore'],
      ['Dumpster diver', 'Restore the ZIP before opening the inbox. Read the cached page last, then unzip.', e => e.desktop === 'restore,inbox,cache'],
      ['Trash before treasure', 'Read Inbox, restore the ZIP, then open the cached page. Unzip the guestbook.', e => e.desktop === 'inbox,restore,cache'],
      ['Read receipt', 'Open the cached page, restore the ZIP, then revisit Inbox before unzipping.', e => e.desktop === 'cache,restore,inbox']
    ],
    6: [
      ['The silent alarm', 'Get the red card out in 16 moves or fewer.', e => e.moves <= 16],
      ['Gone in thirteen', 'Get the red card out in exactly 13 moves.', e => e.moves === 13],
      ['False start', 'Get the red card out on move 15. A little backtracking counts.', e => e.moves === 15],
      ['The long con', 'Keep the vault busy. Slide the red card out on move 17 exactly.', e => e.moves === 17]
    ],
    7: [
      ['Return to sender', 'Read the photograph, then the log, then the receipt. Seal the estate.', e => e.letters === '210'],
      ['No paper trail', 'Seal the estate without opening a single envelope.', e => e.letters === ''],
      ['One witness', 'Open the photograph once. Leave the other envelopes sealed and settle the estate.', e => e.letters === '2'],
      ['Double billing', 'Read the receipt, check the observatory log, then read the receipt again. Seal the estate.', e => e.letters === '010']
    ]
  };
  function remix(path, variant) {
    const [title, detail, met] = remixes[path][variant % remixes[path].length];
    return {path, label:file(path), title, detail, met};
  }
  const dailyDecks = [
    ['Pocket Puzzles','The accidental crossword'], ['On the Ice','A very cold lead'],
    ['Egg-Laying Mammals','The platypus alibi'], ['The Paint Box','Wet paint'],
    ['The Social Web','Reply all'], ['Silicon Valley & Beyond','Ghost in the browser'],
    ['Beyond the Map','The edge of the map'], ['Can You Believe Your Eyes?','Optical delusions'],
    ['Messages That Outlive Us','Forwarded from the past'], ['The Midnight Collection','The graveyard shift']
  ];
  const weeklyDecks = [
    ['Fossil Hall','Please date the bones'], ['The Spice Cabinet','A pinch of evidence'],
    ['At the Arcade','The last quarter'], ['The Orchestra Pit','A bassoon goes missing'],
    ['Tiny Public Works','The smallest city hall'], ['The Night Sky','A hole in the ceiling'],
    ['Steam and Steel','The 3:17 to nowhere'], ['The Gem Case','Too shiny to be true'],
    ['The Heist Museum','An empty pedestal'], ['Around the Sun','The scenic orbit']
  ];
  const monthlyDecks = [
    ['The Unreasonable Tutorial','Step eight is a doozy'], ['Midnight Pelagic','Lights out at sea'],
    ['Unsung Inventors','Patent pending'], ['World of Type','A ransom note in eight fonts'],
    ['Flight Hardware','A few screws loose'], ['Island Hopping','The ferry forgot me'],
    ['Fungi, Algae & Protists','Something in the fridge'], ['Do Not Eat the Evidence','The edible alibi'],
    ['After the Eruption','Check the ashtray'], ['Film Before Sound','The silent witness']
  ];
  function lineup(decks, index, n, cash) {
    const [deck,title] = decks[index % decks.length];
    const pool = OddWorldAtlas.decks.find(d => d.title === deck).cards.filter(c => c.atlas);
    // Draw without replacement. Revisiting the board always gives the same list.
    let seed = index;
    const steps = Array.from({length:n}, () => {
      seed = (Math.imul(1664525,seed) + 1013904223) >>> 0;
      const [card] = pool.splice(seed % pool.length,1);
      return {id:card.id,label:card.article};
    });
    return {key:'readingList',kind:'Card hunt',deck,title,n,cash,steps,
      detail:'Open these articles in order in '+deck+'. Empty slots count.'};
  }
  function tour(cadence, start, index, cash) {
    const steps = WikiRacePass.courses(cadence,index,start>=expansion).map(({pair,rule},i) => ({
      path:'tour/'+cadence+'/'+start+'/'+i, label:pair.join(' → '), pair, rule
    }));
    const weekly = cadence === 'weekly';
    if (!weekly && start>=expansion) {
      const fastRequired = 4, clickLimit = 6;
      return {key:'tour',kind:'Wiki Race',n:steps.length+fastRequired,steps,cash,fastRequired,clickLimit,
        title:'The grand detour',
        detail:'Race all 12 routes in order. Each detour is required. Finish 4 different routes in 6 clicks or fewer. After route 12, retry any slower route.'};
    }
    return {key:'tour',kind:'Wiki Race',n:steps.length,steps,cash,
      title:weekly?'Three improbable journeys':'The grand detour',
      detail:weekly?'Finish all three routes in order. No click limit.':'Race all '+steps.length+' routes in order. Each has its own detour.'};
  }
  function stunt(path, index, cash) {
    const rule = WikiRacePass.rule(index);
    return {key:'stunt',kind:'Wiki Race',n:1,cash,title:rule.title,
      detail:(path === 'race'?'Finish the daily race. ':'Finish Banana → Jet ski. ')+rule.detail,
      steps:[{path,rule,label:path === 'race'?'Daily race':'Banana → Jet ski'}]};
  }
  const packLaunch = Date.UTC(2026,11,31)/86400000;
  function hunt(start,month) {
    const {title,steps}=WikiMonthlyHunt.build(start);
    // The booster still follows the original monthly theme. Individual
    // riddles send the player across the catalogue, one answer at a time.
    return {key:'readingList',kind:'Archive riddles',cryptic:true,deck:monthlyDecks[month%monthlyDecks.length][0],
      title,steps,n:steps.length,cash:650,
      detail:'Solve 12 clues across 12 binders. Search the Atlas and submit each answer in order. Empty slots count.'};
  }
  function answerHunt(engine,start,index,id) {
    const ok=engine.campaignTransaction(state=>{
      OddExchange.roll(state.wallet);
      const record=state.wallet.monthly;
      if(record.day!==start || start<expansion || (record.readingList?.length||0)!==index)return false;
      const task=goals('monthly',start).find(g=>g.cryptic);
      if(!task?.steps[index] || task.steps[index].id!==id)return false;
      (record.readingList ||= []).push(id);
      return true;
    },true);
    if(ok)window.dispatchEvent?.(new Event('atlas:fieldwork'));
    return ok;
  }
  function packGoal(start) {
    const day = (start-packLaunch)%8;
    const room = {kind:'Pack room',path:'packs'};
    if (day===1 || day===5) {
      const n = day===1 ? 3 : 4;
      return {...room,key:'packStyles',n,cash:n*20,title:'Open '+n+' different pack types',
        detail:'Try different wrappers. Each pack type counts once.'};
    }
    if (day===3 || day===7) {
      const n = day===3 ? 5 : 3;
      return {...room,key:'foilSubjects',n,cash:n*15,title:'Pull '+n+' different foils',
        detail:'Find Holographic cards in packs. Each subject counts once.'};
    }
    // Read the Gazette counter under a new reward key so old claims stay valid.
    const n = [30,15,20,10][day/2];
    return {...room,key:'openPacks',n,cash:n*5,title:'Open '+n+' packs',
      detail:'Any mix of packs counts, including free refills.'};
  }
  function build(cadence, start) {
    if (cadence === 'daily') {
      const variant = Math.floor(start/files.length);
      const job = remix(files[start % files.length], start>=expansion ? variant : variant%2);
      const partner = files[(start+1+Math.floor(start/6)%5)%files.length];
      const duo = [{path:'mystery',label:'Mystery card'},{path:partner,label:file(partner)}];
      const titles = {'1':'Portrait of a stranger','2':'The voice on the wire','4':'An alibi from tomorrow',
        '5':'Who signed the guestbook?', '6':'A very safe secret','7':'The missing heir'};
      if (start%2) duo.reverse();
      const doubleBill = {key:'doubleBill',kind:'Double bill',title:titles[partner],
        detail:'Solve both in order. Replays count.',steps:duo,n:2,cash:35};
      // Keep the quick win separate from the daily pack goal.
      const quick = [
        {title:'Banana split',detail:'Finish Banana → Jet ski. Any number of clicks counts.',path:'3'},
        {title:'Case of the day',detail:'Close any numbered case file. Replays count.',path:partner,anyCase:true},
        {title:'Take the scenic route',detail:'Finish the daily Wiki Race. Any route counts.',path:'race'},
        {title:'Name that card',detail:'Solve today’s Mystery card. Use as many clues as you like.',path:'mystery'}
      ];
      const extra = start<expansion || start%3===0 ? doubleBill :
        {key:'quick',kind:'Quick win',n:1,cash:15,...quick[start%quick.length]};
      const first = [WikiSortingRoom.goal('daily',start)];
      if (start>=packLaunch) {
        first.push(packGoal(start));
        if ((start-packLaunch)%2===0) first.reverse();
      }
      return [
        ...first,
        stunt('race',start,85),
        {key:'lostFound',kind:'Lost & Found',title:WikiLostFound.round(start).title,n:1,cash:35,
          detail:'Match three cryptic requests to cards in the Archives.',steps:[{path:'lost-found',label:'Lost & Found'}]},
        {key:'remix',kind:'Case remix · '+job.label,title:job.title,detail:job.detail,n:1,cash:45,steps:[job]},
        extra,
        lineup(dailyDecks,start,3,25)
      ];
    }
    if (cadence === 'weekly') {
      const week = Math.floor((start+3)/7);
      const chain = [0,2,5].map(i => {
        const path = files[(week+i)%files.length];
        return {path,label:file(path)};
      });
      return [
        tour(cadence,start,week,325),
        {key:'caseChain',kind:'Case files',title:'The midnight triple bill',detail:'Close these three files in order. Replays count.',steps:chain,n:3,cash:150},
        stunt('3',week,150),
        {key:'returns',kind:'Lost & Found',title:'Regular at the returns desk',detail:'Solve all three riddles on three different days.',n:3,cash:165,path:'lost-found'},
        lineup(weeklyDecks,week,5,125)
      ];
    }
    const date = new Date(start*86400000);
    const month = date.getUTCFullYear()*12+date.getUTCMonth();
    const extended = start>=expansion;
    // Deal a different ordering of the six cases each month. Cycle the
    // variants independently, and never put the same case back to back.
    const issue=month-2027*12;
    const remaining=files.slice();
    let order=issue*137;
    const sequence=extended ? files.map(()=>{
      const at=order%remaining.length;
      order=Math.floor(order/remaining.length);
      return remaining.splice(at,1)[0];
    }) : files.map((_,i)=>files[(month+i)%files.length]);
    const variant=i=>Math.floor(month/6)+i+issue*(i+1);
    const jobs=sequence.map((path,i)=>remix(path,extended?variant(i):(Math.floor(month/6)+i)%2));
    if (extended) {
      const encore = jobs.map((_,i) => {
        const j=(i+3)%jobs.length;
        const job=remix(jobs[j].path,variant(j)+2);
        return {...job,id:'encore-'+job.path,label:job.label+' · Encore'};
      });
      jobs.push(...encore);
    }
    return [
      WikiSortingRoom.goal('monthly',start),
      tour(cadence,start,month,extended?3000:1500),
      {key:'remixRun',kind:'Case remixes',title:'The director’s cut',n:jobs.length,steps:jobs,cash:extended?1800:900,
        detail:extended?'Play six files twice in order. The second time, each case has a new twist.':'Replay all six files in order, each with a twist.'},
      {key:'nightShift',kind:'Archives',title:extended?'Fifteen nights at the desk':'Seven nights at the desk',n:extended?15:7,cash:950,
        detail:'Solve Lost & Found and the Mystery card on the same UTC day. Do this on '+(extended?'15':'7')+' different days this month. No streak required.'},
      extended?hunt(start,month):lineup(monthlyDecks,month,8,650)
    ];
  }

  // Keep one immutable set of instructions per cadence. No player data is cached.
  const boards = new Map();
  function goals(cadence, start) {
    const last = boards.get(cadence);
    if (last?.start !== start) boards.set(cadence,{start,items:build(cadence,start)});
    return boards.get(cadence).items;
  }
  function next(period,goal,requested) {
    if (goal.fastRequired) return WikiRacePass.next(period,goal,requested);
    return goal.steps?.[period[goal.key]?.length || 0];
  }
  function path(wallet,goal,period) {
    if (goal.key === 'nightShift') return wallet.daily.lostFound?.length ? 'mystery' : 'lost-found';
    return next(period,goal)?.path || goal.path;
  }
  function waiting(wallet,goal,period) {
    return ['nightShift','returns'].includes(goal.key) && period[goal.key]?.includes(String(wallet.daily.day));
  }
  function tooLate(wallet,goal,period) {
    if (!['nightShift','returns'].includes(goal.key)) return false;
    const scope=goal.key==='nightShift'?'monthly':'weekly';
    const days=OddExchange.nextReset(scope,period.day).getTime()/86400000-wallet.daily.day;
    const left=days-(waiting(wallet,goal,period)?1:0);
    return goal.n-(period[goal.key]?.length||0)>left;
  }
  function record(wallet,event) {
    const changes = [];
    const today = String(wallet.daily.day);
    function add(period,key,id) {
      const items = period[key] ||= [];
      if (items.includes(id)) return;
      items.push(id);
      changes.push(key);
    }
    if (event.path === 'mystery') add(wallet.daily,'mysterySolved',today);
    for (const cadence of OddExchange.cadences) {
      const period = wallet[cadence];
      // A case may span a reset. Only apply the briefs shown at the start.
      if (event.starts && event.starts[cadence] !== period.day) continue;
      for (const goal of goals(cadence,period.day)) {
        if (goal.fastRequired) {
          if (WikiRacePass.record(period,goal,event)) changes.push(goal.key);
          continue;
        }
        if (period[goal.key]?.length >= goal.n) continue;
        const step = next(period,goal);
        if (goal.key === 'sorting' || goal.path === 'packs') continue;
        if (goal.key === 'quick') {
          if (goal.anyCase ? /^[1-8]$/.test(event.path) : goal.path===event.path) add(period,goal.key,today);
        } else if (goal.deck) {
          if (!goal.cryptic && step.id === event.article) add(period,goal.key,step.id);
        } else if (goal.key === 'returns') {
          if (event.path === goal.path) add(period,goal.key,today);
        } else if (goal.key === 'nightShift') {
          if (['mystery','lost-found'].includes(event.path) && wallet.daily.lostFound?.length && wallet.daily.mysterySolved?.length) add(period,goal.key,today);
        } else if (step.path === event.path && (!step.met || step.met(event))) {
          if ((step.rule || step.pair) && (!Array.isArray(event.trail) || event.trail.length < 2)) continue;
          if (step.rule && !step.rule.met(event.trail.slice(1,-1))) continue;
          add(period,goal.key,step.id || step.path);
        }
      }
    }
    return changes;
  }
  return {goals,answerHunt,next,path,waiting,tooLate,record};
})();
