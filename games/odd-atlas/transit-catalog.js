(() => {
  'use strict';

  const set = {
    id: 'lost-in-transit',
    title: 'Lost in Transit',
    description: 'How do you send a picture, a pattern, or a page through time? Eight pack prints and one story archive.'
  };

  const articles = [
    {
      id: 'letterlocking', number: '051', article: 'Letterlocking', title: 'Letterlocking', readership: 615,
      printLead: 'The letter supplies its own lock.',
      desc: 'Before adhesive envelopes, writers folded the sheet itself into a packet. A paper tab could pass through a slit and be fixed in place with sealing wax.',
      fact: 'A postmaster’s trunk in The Hague preserved undelivered letters from across Europe. Their recipients would have had to pay to receive them.',
      note: { kind: 'Folded letter packet', facts: [['Outside', 'The writing sheet'], ['Closure', 'Fold, tab, or seal']],
        section: 'Reading through eight folds', text: 'One letter dated 1697 was still sealed in 2021. Researchers scanned it with X-rays and virtually unfolded the sheet, letting them read the message while preserving the folds.' }
    },
    {
      id: 'pennyblack', number: '052', article: 'Penny Black', title: 'Penny Black', readership: 3343,
      printLead: 'Tiny straight margins tell you this stamp was cut by hand.',
      desc: 'Britain’s first adhesive postage stamp went into official use in May 1840. A penny prepaid the postage on a letter weighing up to half an ounce.',
      fact: 'There were no perforations. A clerk had to cut each stamp from the sheet with scissors.',
      note: { kind: 'Adhesive postage stamp', facts: [['Issued', '1840'], ['Portrait', 'Queen Victoria']],
        section: 'An address for each stamp', text: 'Look in the two bottom corners. Their letters locate the stamp’s row and column on the printing sheet. That tiny pair tells a collector exactly where this copy started.' }
    },
    {
      id: 'balloonmail', number: '053', article: 'Balloon mail', title: 'Balloon Mail', readership: 181,
      printLead: 'A postbag goes wherever the wind takes its balloon.',
      desc: 'During the siege of Paris in 1870 and 1871, balloons carried letters out of the city. The crew could leave Paris by air, but the wind made the destination uncertain.',
      fact: 'One of the mail balloons was called the Louis Blanc. It left Paris on October 12, 1870.',
      note: { kind: 'Airborne postal service', facts: [['Cargo', 'Letters'], ['Paris service', '1870–1871']],
        section: 'How did a reply get home?', text: 'Some balloon crews took homing pigeons along. Once outside Paris, the birds could fly back to their lofts with incoming messages. A balloon and a bird supplied two different halves of the postal route.' }
    },
    {
      id: 'pigeonpost', number: '054', article: 'Pigeon post', title: 'Pigeon Post', readership: 5639,
      printLead: 'The address is the loft the bird already calls home.',
      desc: 'A homing pigeon carries a small message back to its own loft. Someone must first take the bird away from home so that its return flight can carry the mail.',
      fact: 'Before radio, newspapers used pigeons to bring back reports of yacht races.',
      note: { kind: 'Animal messenger', facts: [['Destination', 'Home loft'], ['Passenger', 'A small message']],
        section: 'More letters, same bird', text: 'In the Paris service, microfilm shrank many dispatches into a light load. One surviving account describes a single tube containing twenty-one films, including fifteen carrying private dispatches.' }
    },
    {
      id: 'stereoscope', number: '055', article: 'Stereoscope', title: 'Stereoscope', readership: 2947,
      printLead: 'The mountain stands out when each eye gets its own picture.',
      desc: 'A stereoscope sends a slightly different image to each eye. The two viewpoints can fuse into a single scene that appears to have depth.',
      fact: 'Oliver Wendell Holmes deliberately left his economical handheld viewer unpatented.',
      note: { kind: 'Binocular viewer', facts: [['Images', 'One per eye'], ['Holmes viewer', '1861']],
        section: 'What changes between the views?', text: 'Look at a nearby tree against a distant mountain, then switch eyes. The tree shifts more than the mountain. A stereo card records two such views so the viewer can reconstruct that relationship at home.' }
    },
    {
      id: 'thaumatrope', number: '056', article: 'Thaumatrope', title: 'Thaumatrope', readership: 1507,
      printLead: 'Spin the bird and the empty cage until they share a picture.',
      desc: 'A small disk carries one image on each face. Twist its two strings and the disk spins quickly enough for the two drawings to appear superimposed.',
      fact: 'Some early examples carried a riddle or short poem split across the two faces.',
      note: { kind: 'Optical toy', facts: [['Carrier', 'Two-sided disk'], ['Drive', 'Twisted strings']],
        section: 'A tree in two seasons', text: 'A classic design puts a bare tree on one side and its leaves on the other. The pictures alternate, yet the spinning disk makes a single leafy tree appear.' }
    },
    {
      id: 'jacquard', number: '057', article: 'Jacquard machine', title: 'Jacquard Machine', readership: 5700,
      printLead: 'A hole in a card can become a thread in a flower.',
      desc: 'A Jacquard machine fitted to a loom reads a sequence of punched cards. Their holes control which warp threads lift, building a woven design one pass at a time.',
      fact: 'An 1839 silk portrait of Joseph Marie Jacquard required 24,000 punched cards.',
      note: { kind: 'Pattern-weaving mechanism', facts: [['Instructions', 'Punched cards'], ['Output', 'Woven pattern']],
        section: 'A picture that helped inspire a computer', text: 'Charles Babbage owned a woven portrait of Jacquard. He adopted the idea of feeding instructions on cards for his proposed Analytical Engine.' }
    },
    {
      id: 'messagebottle', number: '058', article: 'Message in a bottle', title: 'Message in a Bottle', readership: 3133,
      printLead: 'The finder supplies the second dot on the map.',
      desc: 'Oceanographers once sent out marked bottles and asked finders to report where and when they washed ashore. The release point and the recovery point offered clues about currents.',
      fact: 'A German research bottle released in 1886 was found on the Western Australian coast in 2018.',
      note: { kind: 'Ocean drift experiment', facts: [['Departure', 'Recorded at launch'], ['Arrival', 'Reported by finder']],
        section: 'The missing middle', text: 'A century-old bottle can tell researchers when and where it went into the sea and where someone picked it up. Without observations between those events, its exact route remains a mystery.' }
    },
    {
      id: 'palimpsest', number: '059', article: 'Palimpsest', title: 'Palimpsest', source: 'story',
      printLead: 'A second writer borrows a page. The first writer leaves a trace.',
      desc: 'A palimpsest is a manuscript sheet whose earlier writing was removed so someone could write on it again. Faint marks underneath can preserve a text that would otherwise have disappeared.',
      fact: 'The Archimedes Palimpsest preserves mathematical writing beneath a later liturgical text.',
      note: { kind: 'Reused manuscript', facts: [['Upper layer', 'Later writing'], ['Undertext', 'Earlier writing']],
        section: 'A page in different light', text: 'Researchers image a leaf in several bands of light. The inks and parchment respond differently across those images, helping parts of an erased text emerge from beneath the later writing.' }
    }
  ];

  const ranked = articles.filter(card => !card.source).sort((a, b) => b.readership - a.readership);
  const ranks = new Map(ranked.map((card, index) => [card.id, index]));
  window.ODD_SETS.push(set);
  for (const { note, ...article } of articles) {
    const page = encodeURIComponent(article.article.replaceAll(' ', '_'));
    const rank = ranks.get(article.id);
    const edition = article.source ? { rarity: 'Exclusive', finish: 'Archive' } : {
      packOnly: 'transit',
      rarity: ['Mythic', 'Rare', 'Rare', 'Uncommon', 'Uncommon', 'Common', 'Common', 'Common'][rank],
      readershipUrl: 'https://en.wikipedia.org/w/index.php?action=info&title=' + page,
      readershipPeriod: '30-day snapshot · Dec 6, 2026 · ranked within Lost in Transit'
    };
    window.ODD_CARDS.push({
      ...article, ...edition, set: set.id, image: 'assets/cards/' + article.id + '.webp',
      url: 'https://en.wikipedia.org/wiki/' + page
    });
    window.ODD_ARTICLE_NOTES[article.id] = note;
  }
})();
