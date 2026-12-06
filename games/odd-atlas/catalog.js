(() => {
  "use strict";

  window.ODD_SETS = [
    {
      id: "after-dark",
      title: "After Dark",
      description: "Light, sound, and the signals you might miss after sundown."
    },
    {
      id: "natural-history",
      title: "Natural History",
      description: "A cabinet of living oddities and things the Earth kept."
    },
    {
      id: "human-ingenuity",
      title: "Human Ingenuity",
      description: "Small inventions for holding a much larger world."
    },
    {
      id: "desk-drawer",
      title: "Desk Drawer",
      description: "Little things you can wind, twist, fold, pop, or lose under a pile of paper."
    },
    {
      id: "field-trip",
      title: "Field Trip",
      description: "Six things worth stopping for on the way somewhere else."
    },
    {
      id: "side-quests",
      title: "Side Quests",
      description: "A detour through a skating rink, a music room, and the stranger corners of a museum."
    }
  ];

  window.ODD_READERSHIP = {
    period: "Past 30 days · Dec 5, 2026 snapshot",
    source: "https://pageviews.wmcloud.org/",
    method: "English Wikipedia’s Page information view count for each article, recorded for this edition. Counts cover all platforms, exclude automated traffic, and count visits to the article itself. The four most-read articles are Mythic, the next eight Rare, the next twelve Uncommon, and the final twelve Common.",
    tiers: { Mythic: 4, Rare: 8, Uncommon: 12, Common: 12 },
    verified: true
  };

  const entries = [
    {
      id: "luna", set: "after-dark", title: "Luna Moth", article: "Luna moth", readership: 11190,
      desc: "A pale green silk moth with an eyespot on each wing. Its long, twisting tails can draw a hunting bat’s strike away from its body.",
      fact: "An adult luna moth never eats. Its last meal was the one it took as a caterpillar."
    },
    {
      id: "aurora", set: "after-dark", title: "Aurora", article: "Aurora", readership: 51931,
      desc: "High above the polar night, charged particles strike gases in the atmosphere. The gases give that energy back as light.",
      fact: "Oxygen can make two colors in the same curtain. It glows green lower down and can glow red higher up."
    },
    {
      id: "firefly", set: "after-dark", title: "Firefly", article: "Firefly", readership: 16402,
      desc: "This beetle makes light inside its abdomen. In many species, the timing of a flash helps a potential mate recognize who is calling.",
      fact: "Along some Malaysian riverbanks, whole groups of fireflies flash in time with one another."
    },
    {
      id: "pulsar", set: "after-dark", title: "Pulsar", article: "Pulsar", readership: 25098,
      desc: "A spinning neutron star sweeps a beam through space. Each time the beam crosses Earth, a telescope picks up another pulse.",
      fact: "The Pioneer spacecraft carry a map of the Sun’s neighborhood that uses fourteen pulsars as landmarks."
    },
    {
      id: "chladni", set: "after-dark", title: "Chladni Figures", article: "Ernst Chladni", section: "Chladni_figures", readership: 2537,
      desc: "Draw a bow along the edge of a sand-dusted metal plate. As it rings, grains collect along the lines where the metal stays still.",
      fact: "Each pattern belongs to a particular way the plate can vibrate. Make the same plate ring at a different resonance and the sand draws another figure."
    },
    {
      id: "lighthouse", set: "after-dark", title: "Fresnel Lens", article: "Fresnel lens", readership: 15125,
      desc: "A lighthouse can focus its lamp with rings of stepped glass. Each ring bends light while saving much of the weight of a thick lens.",
      fact: "In 1823, the first lighthouse Fresnel lens shone from Cordouan, France. Its beam reached the horizon more than twenty miles away."
    },
    {
      id: "ammonite", set: "natural-history", title: "Ammonite", article: "Ammonoidea", readership: 15539,
      desc: "Inside these familiar spiral fossils once lived sea animals related to squid. Their chambered shells outlasted the animals by millions of years.",
      fact: "Some ammonite species lived for such short stretches of geologic time that finding one helps date the rock around it."
    },
    {
      id: "axolotl", set: "natural-history", title: "Axolotl", article: "Axolotl", readership: 113988,
      desc: "The feathery tufts behind this Mexican salamander’s head are gills. It usually keeps them into adulthood and spends its life underwater.",
      fact: "An axolotl can regrow an entire lost limb, right down to its digits."
    },
    {
      id: "coelacanth", set: "natural-history", title: "Coelacanth", article: "Coelacanth", readership: 48525,
      desc: "Scientists knew these lobe-finned fishes from fossils. In 1938, museum curator Marjorie Courtenay-Latimer spotted a fresh specimen in a South African fishing catch.",
      fact: "A coelacanth carries an electric-field detector in its snout."
    },
    {
      id: "nautilus", set: "natural-history", title: "Nautilus", article: "Nautilus", readership: 26698,
      desc: "A nautilus keeps adding rooms to its spiral shell. It lives in the newest one, while gas and liquid in the old rooms help it float.",
      fact: "Its eye works like a pinhole camera. A tiny opening admits light, and there is no solid lens."
    },
    {
      id: "opal", set: "natural-history", title: "Opal", article: "Opal", readership: 18138,
      desc: "Tilt a precious opal and its colors travel. Tiny, orderly stacks of silica spheres split the light differently as the angle changes.",
      fact: "Opal holds water inside its structure. In a typical specimen, water accounts for around six to ten percent of its weight."
    },
    {
      id: "amber", set: "natural-history", title: "Amber", article: "Amber", readership: 22356,
      desc: "Before amber became a stone for jewelry, it was sticky tree resin. An insect caught in a fresh drop could be preserved with it for millions of years.",
      fact: "The word “electricity” traces back to the Greek name for amber. Rub a piece of amber and it can hold a static charge."
    },
    {
      id: "astrolabe", set: "human-ingenuity", title: "Astrolabe", article: "Astrolabe", readership: 20075,
      desc: "A turning star chart fits over a map of the local sky. Measure how high a familiar star has climbed and the instrument can help you tell time.",
      fact: "On a traditional astrolabe, the sky plate is made for one latitude. Travelers could carry several plates and swap them along the way."
    },
    {
      id: "orrery", set: "human-ingenuity", title: "Orrery", article: "Orrery", readership: 7129,
      desc: "A whole solar system can fit on a tabletop. Inside an orrery, gears give each little world its own pace around a model Sun.",
      fact: "The name comes from a customer. Instrument maker John Rowley made an early model for Charles Boyle, the fourth Earl of Orrery."
    },
    {
      id: "cyanotype", set: "human-ingenuity", title: "Cyanotype", article: "Cyanotype", readership: 9770,
      desc: "Lay a fern on light-sensitive paper in the sun. After a rinse, its pale silhouette remains in a field of Prussian blue.",
      fact: "Starting in 1843, Anna Atkins put actual algae on sensitized paper to illustrate a book. Each specimen made its own portrait."
    },
    {
      id: "camera", set: "human-ingenuity", title: "Camera Obscura", article: "Camera obscura", readership: 16247,
      desc: "Let light through one small hole into a dark room. The outdoor scene appears on the opposite wall, upside down, with left and right exchanged.",
      fact: "Artists could take a portable camera obscura into the field and trace a moving world straight from its projected image."
    },
    {
      id: "labyrinth", set: "human-ingenuity", title: "Labyrinth", article: "Labyrinth", readership: 14805,
      desc: "A classical labyrinth winds a single path to its center. Follow every turn and you will get there, even when the path seems to carry you away.",
      fact: "People on ancient Crete stamped a seven-course labyrinth onto coins. You could hold the whole winding journey between two fingers."
    },
    {
      id: "voyager", set: "human-ingenuity", title: "Voyager Golden Record", article: "Voyager Golden Record", readership: 67662,
      desc: "Both Voyager spacecraft left Earth in 1977 with a record on board. Its grooves carry images, greetings, music, and the sounds of wind and whales.",
      fact: "The cover carries a manual in pictures. Its diagrams tell a finder how to play the record and how to locate the Sun."
    },
    {
      id: "slinky", set: "desk-drawer", title: "Slinky", article: "Slinky", readership: 6016,
      desc: "Tip this coil onto the next step and its weight pulls the rest of the spring over after it. A Slinky can walk itself downstairs.",
      fact: "Hold one by the top until it hangs still, then let go. Its bottom hovers for a moment while the collapse travels down the spring."
    },
    {
      id: "bubblewrap", set: "desk-drawer", title: "Bubble Wrap", article: "Bubble wrap", readership: 3680,
      desc: "Two layers of plastic hold thousands of little air cushions. The same bubbles that soften a rough delivery make a very satisfying pop.",
      fact: "Its inventors set out to make three-dimensional wallpaper in 1957. Packing boxes turned out to be a better use for their bubbly sheets."
    },
    {
      id: "cube", set: "desk-drawer", title: "Rubik’s Cube", article: "Rubik's Cube", readership: 36268,
      desc: "Six faces, six colors, one thoroughly mixed-up cube. Hungarian sculptor Ernő Rubik invented the twisting puzzle in 1974.",
      fact: "A standard cube has more than 43 quintillion arrangements you can reach by turning its faces."
    },
    {
      id: "fortunecookie", set: "desk-drawer", title: "Fortune Cookie", article: "Fortune cookie", readership: 11555,
      desc: "The fortune goes in while the round wafer is still warm. A baker folds it over the paper and bends it into its familiar shape before it cools.",
      fact: "In 2005, numbers printed on fortunes matched five Powerball numbers. The drawing produced 110 second-prize winners."
    },
    {
      id: "lavalamp", set: "desk-drawer", title: "Lava Lamp", article: "Lava lamp", readership: 9363,
      desc: "A bulb warms wax in the bottom of the glass. Each blob rises as it warms, then cools near the top and sinks for another turn.",
      fact: "Edward Craven Walker got the idea after seeing a homemade egg timer bubble on a pub stove."
    },
    {
      id: "paperclip", set: "desk-drawer", title: "Paper Clip", article: "Paper clip", readership: 4686,
      desc: "Slip a page between the wire loops. The steel flexes just enough to squeeze the paper, and friction keeps the sheets together.",
      fact: "The familiar double-loop shape has a name, the Gem. Its design was never patented."
    },
    {
      id: "wombat", set: "field-trip", title: "Wombat", article: "Wombat", readership: 34138,
      desc: "This Australian marsupial digs with powerful claws. Its pouch opens toward the rear, keeping the dirt it kicks up away from its young.",
      fact: "A wombat leaves cube-shaped droppings. Researchers won an Ig Nobel Prize for studying how its intestines make the corners."
    },
    {
      id: "sailingstones", set: "field-trip", title: "Sailing Stones", article: "Sailing stones", readership: 3197,
      desc: "In Death Valley, some rocks leave trails across the lakebed. A shallow winter pond can freeze into thin sheets that a breeze pushes against the stones.",
      fact: "Researchers tracked the rocks by GPS. In December 2013 they witnessed more than sixty moving in one event."
    },
    {
      id: "hotair", set: "field-trip", title: "Hot Air Balloon", article: "Hot air balloon", readership: 13329,
      desc: "A burner warms the air inside the balloon’s fabric envelope. The pilot can let hot air escape through a vent at the top to begin a descent.",
      fact: "In 1783, two passengers floated over Paris in the first free flight by people in a hot air balloon."
    },
    {
      id: "discoball", set: "field-trip", title: "Disco Ball", article: "Disco ball", readership: 3117,
      desc: "A spotlight hits a spinning globe tiled with tiny mirrors. Each tile throws its own spot of light across the walls.",
      fact: "There are records of mirrored balls in 1897. Dance floors had this trick decades before disco music arrived."
    },
    {
      id: "greatwave", set: "field-trip", title: "The Great Wave", article: "The Great Wave off Kanagawa", readership: 62210,
      desc: "Three slender boats sit beneath the crest in Hokusai’s woodblock print. Look through the gap beneath the wave and the little snowy peak is Mount Fuji.",
      fact: "It belongs to Thirty-six Views of Mount Fuji. The series proved so popular that Hokusai added ten more prints."
    },
    {
      id: "funicular", set: "field-trip", title: "Funicular", article: "Funicular", readership: 11839,
      desc: "Two railway cars share a cable on a steep slope. As one car goes downhill, its weight helps pull the other one up.",
      fact: "Some funiculars fill a tank in the upper car with water to make it heavier. At the bottom, they empty the tank."
    },
    {
      id: "curling", set: "side-quests", title: "Curling", article: "Curling", readership: 16556,
      desc: "A player sends a granite stone sliding toward a target called the house. Teammates sweep the ice ahead of the stone to change how it travels.",
      fact: "The playing surface is deliberately bumpy. Before a game, droplets of water freeze into the tiny bumps curlers call pebble."
    },
    {
      id: "theremin", set: "side-quests", title: "Theremin", article: "Theremin", readership: 25509,
      desc: "Play a melody with your hands in midair. On a traditional theremin, one hand moves near a vertical rod to set pitch while the other shapes volume near a metal loop.",
      fact: "The instrument senses changes in capacitance. Each hand and its antenna act like the two parts of a capacitor."
    },
    {
      id: "moai", set: "side-quests", title: "Moai", article: "Moai", readership: 44135,
      desc: "Rapa Nui sculptors carved these imposing stone figures to represent ancestors. Many stand on platforms facing the communities inland.",
      fact: "Some moai once had white coral eyes. Archaeologists have identified pupils made of black obsidian or red volcanic stone."
    },
    {
      id: "dodo", set: "side-quests", title: "Dodo", article: "Dodo", readership: 79207,
      desc: "This large flightless bird lived on Mauritius in the Indian Ocean. It belonged to the same family as the pigeons and doves around us today.",
      fact: "Among living birds, the dodo’s closest relative is the Nicobar pigeon."
    },
    {
      id: "origami", set: "side-quests", title: "Origami", article: "Origami", readership: 11223,
      desc: "A flat square becomes a crane through a sequence of folds. Its beak, wings, and tail can all come from that one piece of paper.",
      fact: "A Japanese folding manual from 1797 shows how to make cranes linked together. The older designs could use slits to keep the birds joined by a single sheet."
    },
    {
      id: "jackalope", set: "side-quests", title: "Jackalope", article: "Jackalope", readership: 21467,
      desc: "This antlered jackrabbit belongs to North American folklore. Taxidermists brought the tall tale into the room by mounting rabbit heads with real antlers.",
      fact: "In Douglas, Wyoming, a hotel displayed an early jackalope mount that sold for ten dollars. Somebody stole it in 1977."
    }
  ];

  const ranked = [...entries].sort((a, b) => b.readership - a.readership || a.id.localeCompare(b.id));
  const ranks = new Map(ranked.map((entry, index) => [entry.id, index + 1]));

  function rarityFor(rank) {
    const tiers = window.ODD_READERSHIP.tiers;
    if (rank <= tiers.Mythic) return "Mythic";
    if (rank <= tiers.Mythic + tiers.Rare) return "Rare";
    if (rank <= tiers.Mythic + tiers.Rare + tiers.Uncommon) return "Uncommon";
    return "Common";
  }

  window.ODD_CARDS = entries.map((entry, index) => {
    const page = encodeURIComponent(entry.article.replaceAll(" ", "_"));
    const section = entry.section ? "#" + entry.section : "";
    return {
      ...entry,
      readershipRank: ranks.get(entry.id),
      readershipUrl: "https://en.wikipedia.org/w/index.php?action=info&title=" + page,
      rarity: rarityFor(ranks.get(entry.id)),
      number: String(index + 1).padStart(3, "0"),
      url: "https://en.wikipedia.org/wiki/" + page + section,
      image: "assets/cards/" + entry.id + ".webp"
    };
  });
})();
