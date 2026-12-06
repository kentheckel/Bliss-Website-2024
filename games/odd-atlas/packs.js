(() => {
  'use strict';

  window.ODD_PACKS = [
    {
      id: 'midnight', title: 'Midnight Edition', price: 0, art: 'assets/pack-wikitcg.svg',
      sets: ['after-dark', 'natural-history', 'human-ingenuity', 'desk-drawer', 'field-trip', 'side-quests'],
      description: 'Seven finds from across all six sets.'
    },
    {
      id: 'nightglass', title: 'Nightglass', family: 'Natural world', price: 3, art: 'assets/packs/nightglass-wikitcg.svg',
      sets: ['after-dark', 'natural-history'],
      description: 'Night signals and natural wonders, from fireflies to fossils.'
    },
    {
      id: 'workshop', title: 'Workshop', family: 'Objects & inventions', price: 3, art: 'assets/packs/workshop-wikitcg.svg',
      sets: ['human-ingenuity', 'desk-drawer'],
      description: 'Human inventions, intricate instruments, and the oddities in your desk.'
    },
    {
      id: 'detour', title: 'Detour', family: 'Places & culture', price: 3, art: 'assets/packs/detour-wikitcg.svg',
      sets: ['field-trip', 'side-quests'],
      description: 'Take a field trip through unusual places, pastimes, and roadside curiosities.'
    }
  ];

  window.ODD_PACKS.push({id:'transit',title:'Return to Sender',family:'Lost in Transit',art:'assets/packs/transit-wikitcg.svg',
    sets:['desk-drawer','human-ingenuity'],price:0,description:'Eight new articles about messages in motion, mixed with twelve familiar inventions and desk-drawer finds.'});

  // Focus packs share their family's subjects, art, and press insert. Their
  // seven slots reserve four for one set and three for the rest of the family.
  const focuses = [
    ['nightsignals', 'Night Signals', 'nightglass', 'after-dark', 'After Dark'],
    ['fossilcabinet', 'Fossil Cabinet', 'nightglass', 'natural-history', 'Natural History'],
    ['instruments', 'Instruments', 'workshop', 'human-ingenuity', 'Human Ingenuity'],
    ['desktreasures', 'Desk Treasures', 'workshop', 'desk-drawer', 'Desk Drawer'],
    ['fieldnotes', 'Field Notes', 'detour', 'field-trip', 'Field Trip'],
    ['artsplay', 'Arts & Play', 'detour', 'side-quests', 'Side Quests']
  ];
  for (const [id, title, parent, focusSet, setTitle] of focuses) {
    const familyPack = window.ODD_PACKS.find(pack => pack.id === parent);
    window.ODD_PACKS.push({ id, title, parent, focusSet, sets: familyPack.sets.slice(),
      price: 5, art: familyPack.art, family: familyPack.family,
      description: `Four ${setTitle} cards and three from the rest of ${familyPack.title}. An undiscovered ${setTitle} article is guaranteed while any are missing.` });
  }
})();
