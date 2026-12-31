// Only record the next requested action. Article trails, guesses and puzzle
// attempts stay in the room, never in a collector's save.
window.WikiChallenges = (() => {
  'use strict';
  const files = ['1','2','4','5','6','7'];
  const file = key => 'File 0' + key;
  const remixes = {
    1: [
      ['Six swaps at sea', 'Restore the wave in six swaps, then remove the seal.', e => e.swaps === 6],
      ['Seventy-one degrees', 'Remove the hidden seal with the light set to exactly 71.', e => e.light === 71]
    ],
    2: [
      ['Backwards broadcast', 'Use Replay on the three carriers from highest to lowest, then transmit.', e => e.radio === '210'],
      ['Middle of the air', 'Use Replay on the middle carrier, then the lowest, then the highest. Transmit the code.', e => e.radio === '102']
    ],
    4: [
      ['Lights out in 1905', 'Select the lamp first and the cube last. Develop the corrected print.', e => e.picks === 'lavalamp,slinky,cube'],
      ['Spring cleaning', 'Select the spring first and the lamp second. Develop the corrected print.', e => e.picks === 'slinky,lavalamp,cube']
    ],
    5: [
      ['Dial-up detective', 'Read the inbox, open the cached page, then restore and unzip the guestbook.', e => e.desktop === 'inbox,cache,restore'],
      ['Dumpster diver', 'Restore the ZIP before opening the inbox. Read the cached page last, then unzip.', e => e.desktop === 'restore,inbox,cache']
    ],
    6: [
      ['The silent alarm', 'Get the red card out in 16 moves or fewer.', e => e.moves <= 16],
      ['Gone in thirteen', 'Get the red card out in exactly 13 moves.', e => e.moves === 13]
    ],
    7: [
      ['Return to sender', 'Read the photograph, then the log, then the receipt. Seal the estate.', e => e.letters === '210'],
      ['No paper trail', 'Seal the estate without opening a single envelope.', e => e.letters === '']
    ]
  };
  function remix(path, variant) {
    const [title, detail, met] = remixes[path][variant % 2];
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
    const steps = WikiRacePass.courses(cadence,index).map(({pair,rule},i) => ({
      path:'tour/'+cadence+'/'+start+'/'+i, label:pair.join(' → '), pair, rule
    }));
    const weekly = cadence === 'weekly';
    return {key:'tour',kind:'Wiki Race',n:steps.length,steps,cash,
      title:weekly?'Three improbable journeys':'The grand detour',
      detail:weekly?'Finish all three routes in order. No click limit.':'Race all six routes in order. Each has its own rule for the stops along the way.'};
  }
  function stunt(path, index, cash) {
    const rule = WikiRacePass.rule(index);
    return {key:'stunt',kind:'Wiki Race',n:1,cash,title:rule.title,
      detail:(path === 'race'?'Finish the daily race. ':'Finish Banana → Jet ski. ')+rule.detail,
      steps:[{path,rule,label:path === 'race'?'Daily race':'Banana → Jet ski'}]};
  }
  function build(cadence, start) {
    if (cadence === 'daily') {
      const job = remix(files[start % files.length], Math.floor(start/files.length));
      const partner = files[(start+1+Math.floor(start/6)%5)%files.length];
      const duo = [{path:'mystery',label:'Mystery card'},{path:partner,label:file(partner)}];
      const titles = {'1':'Portrait of a stranger','2':'The voice on the wire','4':'An alibi from tomorrow',
        '5':'Who signed the guestbook?', '6':'A very safe secret','7':'The missing heir'};
      if (start%2) duo.reverse();
      return [
        stunt('race',start,85),
        {key:'lostFound',kind:'Lost & Found',title:WikiLostFound.round(start).title,n:1,cash:35,
          detail:'Match three cryptic requests to cards in the Archives.',steps:[{path:'lost-found',label:'Lost & Found'}]},
        {key:'remix',kind:'Case remix · '+job.label,title:job.title,detail:job.detail,n:1,cash:45,steps:[job]},
        {key:'doubleBill',kind:'Double bill',title:titles[partner],
          detail:'Solve both in order. Replays count.',steps:duo,n:2,cash:35},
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
    const jobs = files.map((_,i) => remix(files[(month+i)%files.length], Math.floor(month/6)+i));
    return [
      tour(cadence,start,month,1500),
      {key:'remixRun',kind:'Case remixes',title:'The director’s cut',n:jobs.length,steps:jobs,cash:900,
        detail:'Replay all six files in order, each with a twist.'},
      {key:'nightShift',kind:'Archives',title:'Seven nights at the desk',n:7,cash:950,
        detail:'Solve Lost & Found and the Mystery card on the same day, seven times this month. Days needn’t be consecutive.'},
      lineup(monthlyDecks,month,8,650)
    ];
  }

  // Keep one immutable set of instructions per cadence. No player data is cached.
  const boards = new Map();
  function goals(cadence, start) {
    const last = boards.get(cadence);
    if (last?.start !== start) boards.set(cadence,{start,items:build(cadence,start)});
    return boards.get(cadence).items;
  }
  function next(period,goal) {
    return goal.steps?.[period[goal.key]?.length || 0];
  }
  function path(wallet,goal,period) {
    if (goal.key === 'nightShift') return wallet.daily.lostFound?.length ? 'mystery' : 'lost-found';
    return next(period,goal)?.path || goal.path;
  }
  function waiting(wallet,goal,period) {
    return ['nightShift','returns'].includes(goal.key) && period[goal.key]?.includes(String(wallet.daily.day));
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
        if (period[goal.key]?.length >= goal.n) continue;
        const step = next(period,goal);
        if (goal.deck) {
          if (step.id === event.article) add(period,goal.key,step.id);
        } else if (goal.key === 'returns') {
          if (event.path === goal.path) add(period,goal.key,today);
        } else if (goal.key === 'nightShift') {
          if (['mystery','lost-found'].includes(event.path) && wallet.daily.lostFound?.length && wallet.daily.mysterySolved?.length) add(period,goal.key,today);
        } else if (step.path === event.path && (!step.met || step.met(event))) {
          if ((step.rule || step.pair) && (!Array.isArray(event.trail) || event.trail.length < 2)) continue;
          if (step.rule && !step.rule.met(event.trail.slice(1,-1))) continue;
          add(period,goal.key,step.path);
        }
      }
    }
    return changes;
  }
  return {goals,next,path,waiting,record};
})();
