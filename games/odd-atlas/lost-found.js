window.WikiLostFound = (() => {
  'use strict';
  // Each claim slip describes a print from the original, offline catalog.
  const slips = [
    ['luna', 'I ate my last meal as a caterpillar. Now I wear pale green and let bats chase my tails.'],
    ['aurora', 'The polar sky borrowed my curtains. Oxygen makes them glow green down low and red higher up.'],
    ['firefly', 'I’m a beetle with a dating service in my abdomen. Watch the timing of my flashes.'],
    ['pulsar', 'I’m a dead star doing lighthouse duty. Your telescope gets a wink every time my beam sweeps past.'],
    ['chladni', 'Play my metal plate with a bow. The sand draws a map of the bits that stand still.'],
    ['lighthouse', 'I put a lighthouse beam on a diet. My rings of stepped glass do the work of one very thick lens.'],
    ['ammonite', 'I’m a spiral fossil with a squid in the family. Geologists use me to put a date on a rock.'],
    ['axolotl', 'Please stop returning my missing legs. I can grow new ones. Look for the salamander with feathery gills.'],
    ['coelacanth', 'The museum knew my fish family from fossils. Then a fresh one of us turned up in a 1938 catch.'],
    ['nautilus', 'I live in the newest room of my spiral shell. The old rooms help me float. My eyes work like pinhole cameras.'],
    ['opal', 'Tilt my gemstone and the colors move. I keep tiny balls of silica in very tidy rows.'],
    ['amber', 'An insect checked into my sticky tree resin millions of years ago. It still hasn’t checked out.'],
    ['astrolabe', 'I tell time by the height of a star. Take my turning sky chart on a trip and pack a spare plate for each latitude.'],
    ['orrery', 'I keep a tiny solar system on the table. A set of gears tells each planet how fast to go.'],
    ['cyanotype', 'A fern sat on my paper in the sun. One rinse later, I had its pale portrait on Prussian blue.'],
    ['camera', 'The whole street sneaks into my dark room through one tiny hole. Everyone lands upside down on the wall.'],
    ['labyrinth', 'My single winding path offers no shortcuts and no wrong turns. Ancient Crete put me on a coin.'],
    ['voyager', 'I left Earth in 1977 with whale sounds in my grooves and instructions for aliens on my cover.'],
    ['slinky', 'I’m a spring with a talent for stairs. Drop me while I’m dangling and my bottom waits for the news.'],
    ['bubblewrap', 'I auditioned for wallpaper in 1957. Now I protect parcels until someone pops all my little air cushions.'],
    ['cube', 'I have six colorful faces and over 43 quintillion arrangements. Someone keeps twisting my story.'],
    ['fortunecookie', 'A baker slipped a prediction into me while I was still warm. Please take the paper out before you bite.'],
    ['lavalamp', 'My wax takes a slow elevator ride up and down a glass bottle. A light bulb runs the whole operation.'],
    ['paperclip', 'Two loops of wire keep the paperwork together. My familiar shape goes by the glamorous name of Gem.'],
    ['wombat', 'I dig with claws, wear my pouch backwards and leave little cubes in the Australian countryside.'],
    ['sailingstones', 'We left tracks across a Death Valley lakebed. No feet involved. Thin ice and a breeze gave us a lift.'],
    ['hotair', 'My passengers ride beneath a giant fabric envelope. Heat makes me rise. Open my top vent to come down.'],
    ['discoball', 'I turn one spotlight into hundreds of dancing dots. Check the ceiling for a globe of tiny mirrors.'],
    ['greatwave', 'Hokusai tucked Mount Fuji under my curling crest. There are three very nervous boats in this print.'],
    ['funicular', 'I run two railway cars on a steep hill. One goes down to help its partner up the same cable.'],
    ['curling', 'In my sport the house is a target, the stone is granite and the sweepers work on ice.'],
    ['theremin', 'Play me without touching me. Wave one hand near a rod for pitch and the other near a loop for volume.'],
    ['moai', 'We’re stone ancestors on Rapa Nui. Some of us once watched over the community through eyes of white coral.'],
    ['dodo', 'My closest living relative is a pigeon. I was a flightless bird from Mauritius and I’m very late for roll call.'],
    ['origami', 'Give me a flat square of paper. I’ll fold a crane with wings, a beak and a tail from that very sheet.'],
    ['jackalope', 'I’m the jackrabbit in the tall tale. Please check the hat rack for my antlers.'],
  ].map(([id, text]) => ({id, text}));
  const locations = [
    'Left on the last train to 1905', 'Found inside a borrowed telescope',
    'Confiscated at the moon’s customs desk', 'Fished out of the office fountain',
    'Returned with an overdue atlas', 'Left at the annual ghost picnic',
    'Found in a taxidermist’s lunchbox', 'Recovered from a runaway suitcase',
  ];

  function shuffle(items, seed) {
    const out = items.slice();
    let state = Math.imul(seed + 1, 2654435761);
    for (let i = out.length - 1; i > 0; i--) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      const j = Math.floor(state / 4294967296 * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
  function round(day) {
    // Alternate two trays of 18. Each gets six days, then six days off.
    const tray = Math.floor(day / 6);
    const offset = (day % 6) * 3;
    const clues = shuffle(slips.filter((_, i) => i % 2 === tray % 2), tray).slice(offset, offset + 3);
    const decoys = shuffle(slips.filter(s => !clues.includes(s)), day).slice(0, 6);
    const choices = shuffle([...clues, ...decoys].map(s => s.id), day + 101);
    return {title: locations[day % locations.length], clues, choices};
  }

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }
  function button(label, click) {
    const b = el('button', '', label);
    b.type = 'button';
    b.onclick = click;
    return b;
  }
  function draw(board, api, day, finish, checkpoint) {
    const {title, clues, choices} = round(day);
    const cards = new Map(choices.map(id => [id, window.ODD_CARDS.find(c => c.id === id)]));
    const saved = checkpoint.data;
    let index = [1,2].includes(saved.index) ? saved.index : 0;
    let misses = saved.misses ? 1 : 0;
    const wrong = new Set(Array.isArray(saved.wrong) ? saved.wrong.filter(id=>cards.has(id)) : []);
    const remember = () => checkpoint.write({index,misses,wrong:[...wrong]});
    const ticket = el('section', 'lf-ticket');
    const header = el('div', 'lf-head');
    const number = el('small', '', 'Ticket № ' + day);
    const progress = el('small');
    header.append(number, progress);
    const clue = el('h2');
    clue.tabIndex = -1;
    const note = el('p', 'lf-note');
    note.setAttribute('role', 'status');
    ticket.append(header, el('p', 'lf-origin', title), clue, note);
    const tray = el('div', 'lf-tray');
    const back = el('a', '', 'Back to the Archives');
    back.href = '#story';
    function photo(id) {
      const img = el('img');
      img.alt = '';
      img.src = cards.get(id).image;
      return img;
    }
    function prompt() {
      progress.textContent = 'Clue ' + (index + 1) + ' of 3';
      clue.textContent = '“' + clues[index].text + '”';
      note.textContent = index
        ? '✓ ' + cards.get(clues[index - 1].id).title + ' returned. Find the next match.'
        : 'Match each clue to a picture below. You can try again.';
    }
    function closeTicket() {
      checkpoint.clear();
      progress.textContent = '3 of 3 returned';
      clue.textContent = 'Everything accounted for.';
      note.textContent = misses ? 'The clerk has quietly shredded the incorrect paperwork.' : 'A perfect ticket. The clerk almost smiled.';
      const receipt = el('div', 'lf-tray lf-receipt');
      for (const {id} of clues) {
        const piece = el('div', 'lf-print');
        piece.append(photo(id), el('span', '', cards.get(id).title));
        receipt.append(piece);
      }
      const actions = el('div', 'lf-actions');
      actions.append(button('View daily challenges', () => window.OddCounter.open('daily')));
      const wallet = window.OddEngine.state.wallet;
      if (wallet.monthly.nightShift?.includes(String(day))) {
        actions.append(button('Seven nights · '+wallet.monthly.nightShift.length+'/7',()=>window.OddCounter.open('monthly')));
      } else if ((wallet.monthly.nightShift?.length || 0) < 7) {
        const mystery = el('a','','Finish today’s shift with the Mystery card →');
        mystery.href = '#story/mystery';
        actions.append(mystery);
      }
      actions.append(back);
      board.replaceChildren(ticket, receipt, actions);
      clue.focus();
    }
    function choose(id, piece) {
      if (window.OddExchange.day() !== day) {
        progress.textContent = 'Expired';
        clue.textContent = 'The night clerk has changed the locks.';
        note.textContent = 'A new ticket arrived while you were searching.';
        tray.replaceWith(button('Start today’s ticket', () => window.AtlasClub.render(document.getElementById('main'), api)), back);
        clue.focus();
        return;
      }
      if (id !== clues[index].id) {
        misses++;
        wrong.add(id);
        remember();
        piece.classList.add('lf-miss');
        note.textContent = cards.get(id).title + ' goes in a different file. Try again.';
        return;
      }
      if (index === clues.length - 1) {
        if (finish()) closeTicket();
        else note.textContent = 'Couldn’t save the ticket. Pick that last match again to retry.';
        return;
      }
      piece.disabled = true;
      piece.setAttribute('aria-label', cards.get(id).title + ' returned');
      tray.querySelectorAll('.lf-miss').forEach(n => n.classList.remove('lf-miss'));
      index++;
      wrong.clear();
      remember();
      prompt();
      clue.focus();
    }
    for (const id of choices) {
      const piece = button('', () => choose(id, piece));
      piece.className = 'lf-print';
      piece.dataset.id = id;
      if (clues.slice(0,index).some(c=>c.id===id)) {
        piece.disabled = true;
        piece.setAttribute('aria-label', cards.get(id).title + ' returned');
      }
      if (wrong.has(id)) piece.classList.add('lf-miss');
      piece.append(photo(id), el('span', '', cards.get(id).title));
      tray.append(piece);
    }
    prompt();
    board.replaceChildren(ticket, tray);
  }
  return {draw, round};
})();
