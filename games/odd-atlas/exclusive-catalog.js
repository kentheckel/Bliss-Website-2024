(() => {
  "use strict";

  const rewardSet = {
    id: "special-collections",
    title: "Special Collections",
    description: "Archive prints earned in the story or by finishing a set."
  };

  const insertSet = {
    id: "press-inserts",
    title: "Press Inserts",
    description: "Three subjects, each tucked into its own themed pack."
  };

  const editions = [
    {
      id: "deadletter", number: "037", title: "Dead Letter Office", article: "Dead letter mail",
      articleFragment: "Dead_letter_office", source: "story",
      printLead: "A letter with nowhere to go gets one last chance to find its reader.",
      desc: "When a letter can reach neither its destination nor its sender, postal workers look for clues inside. An address tucked into the letter may be enough to put it back on its way.",
      fact: "In January 2002, a stolen Marc Chagall painting turned up in a postal sorting center in Topeka, Kansas.",
      note: {
        kind: "Postal recovery office",
        facts: [["US office began", "1825"], ["US center", "Atlanta"], ["1893 US volume", "About 20,000 items/day"]],
        section: "The address detective",
        text: "Patti Lyle Collins made a career of finding recipients at the US Dead Letter Office. She was credited with redirecting roughly a thousand letters a day. By 1893, the office as a whole was handling about twenty times that number.",
        fragment: "United_States"
      }
    },
    {
      id: "tideclock", number: "038", title: "Tide Clock", article: "Tide clock", source: "story",
      printLead: "One hand keeps approximate lunar time for a stretch of coast.",
      desc: "High water sits at twelve o’clock and low water at six. The hand takes about twelve hours and twenty-five minutes to circle a traditional tide dial.",
      fact: "The same point on Earth takes about 24 hours and 50 minutes to pass beneath the Moon again. A traditional tide clock divides that lunar day in half.",
      note: {
        kind: "Coastal timepiece",
        facts: [["Top mark", "High water"], ["Bottom mark", "Low water"], ["Best suited to", "Twice-daily tides"]],
        section: "Setting a clock for one shore",
        text: "To set a tide clock, start with a high or low tide from a table for the local harbor. The hand follows an average cycle from there. Coastlines with a single tide each day need a different prediction.",
        fragment: "Traditional_mechanical_tide_clocks"
      }
    },
    {
      id: "pneumatictube", number: "039", title: "Pneumatic Tube", article: "Pneumatic tube", source: "story",
      printLead: "Air pressure sends a solid capsule racing through a pipe.",
      desc: "Seal a message in a carrier and put it in the tube. Higher pressure behind the carrier or lower pressure ahead drives it to the receiving station.",
      fact: "Italy issued postage stamps specifically for pneumatic mail. Paris kept its network in service until 1984.",
      note: {
        kind: "Capsule transport system",
        facts: [["Payload", "Sealed carrier"], ["Motive force", "Air pressure"], ["Common stops", "Banks and hospitals"]],
        section: "Letters beneath Prague",
        text: "Prague opened its pneumatic post to the public in 1889. Its pipes eventually stretched about sixty kilometers. Networks like it connected places where papers had to move quickly, from post offices to banks and stock exchanges.",
        fragment: "In_postal_service"
      }
    },
    {
      id: "magiclantern", number: "040", title: "Magic Lantern", article: "Magic lantern", source: "story",
      printLead: "A picture on glass grows large enough to fill a wall.",
      desc: "Light passes through a painted or photographic glass slide and a focusing lens. The slide goes in upside down so its picture appears upright on the wall.",
      fact: "By the late nineteenth century, some magic lanterns were small enough to sell as children’s toys.",
      note: {
        kind: "Early image projector",
        facts: [["Picture carrier", "Glass slide"], ["Developed", "17th century"], ["Latin name", "Lanterna magica"]],
        section: "Eyes that move on glass",
        text: "A lantern operator could give a painted character wandering eyes. Its face stayed on one piece of glass while a second piece carried the pupils. Sliding the second plate moved just the eyes on the screen.",
        fragment: "Types_of_mechanical_slides"
      }
    },
    {
      id: "planisphere", number: "041", title: "Planisphere", article: "Planisphere",
      source: "mastery", completesSet: "after-dark",
      printLead: "Turn the date to the hour and a window shows tonight’s stars.",
      desc: "A star chart turns beneath a mask. Match the date on one disk with the local time on the other to see which constellations should be above your horizon.",
      fact: "The astrolabe is an ancestor of the planisphere. Both put a model of the sky into the observer’s hands.",
      note: {
        kind: "Rotating star chart",
        facts: [["Moving parts", "Two disks"], ["Outer scale", "24 hours"], ["Sky window", "Latitude-specific"]],
        section: "A chart you hold overhead",
        text: "Hold the chart above your head and line up its east and west marks with the real horizon. The window’s shape depends on latitude. Take the same chart far enough north or south and its edge will hide the wrong stars.",
        fragment: "Description"
      }
    },
    {
      id: "curiositycabinet", number: "042", title: "Cabinet of Curiosities", article: "Cabinet of curiosities",
      source: "mastery", completesSet: "natural-history",
      printLead: "An entire room could be a cabinet, with a world of objects inside.",
      desc: "A Renaissance collector might display seashells, paintings, antiquities, and strange instruments together. The word cabinet once meant the room holding the collection.",
      fact: "A long, spiraling narwhal tusk was a prized cabinet specimen. Collectors sometimes displayed one as a unicorn horn.",
      note: {
        kind: "Renaissance specimen collection",
        facts: [["German name", "Wunderkammer"], ["Classic period", "16th century"], ["English example", "Tradescant’s Ark"]],
        section: "A collection with an entrance fee",
        text: "In the 1630s, visitors paid a small fee to see the Tradescant family’s collection in South Lambeth. Elias Ashmole later acquired it. Together with his own collection, it helped establish Oxford’s Ashmolean Museum.",
        fragment: "England"
      }
    },
    {
      id: "pantograph", number: "043", title: "Pantograph", article: "Pantograph",
      source: "mastery", completesSet: "human-ingenuity",
      printLead: "Trace a drawing at one end and a pencil copies it at another scale.",
      desc: "Hinged rods link a tracing point to a pencil. As you follow a line with the tracer, the pencil draws the same shape larger or smaller.",
      fact: "Christoph Scheiner was copying diagrams with a pantograph in 1603. His illustrated account of the device appeared in 1631.",
      note: {
        kind: "Mechanical copying instrument",
        facts: [["Linkage", "Parallelogram"], ["Tracer", "Point or stylus"], ["Output", "Scaled copy"]],
        section: "Shrinking a sculpture",
        text: "Sculptors adapted the linkage to work in three dimensions. Benjamin Cheverton’s machine followed an original sculpture and used a rotating cutter to carve a smaller version. Related machines shrink large relief designs down to the size of a coin.",
        fragment: "Sculpture_and_minting"
      }
    },
    {
      id: "spirograph", number: "044", title: "Spirograph", article: "Spirograph",
      source: "mastery", completesSet: "desk-drawer",
      printLead: "Put a pen in a toothed wheel and roll a pattern onto the page.",
      desc: "A small gear rolls along a toothed ring while a pen rides in one of its holes. The turning wheel pulls the pen through a repeating lacework of curves.",
      fact: "British engineer Denys Fisher experimented with Meccano pieces while developing the toy. He showed it at the Nuremberg toy fair in 1965.",
      note: {
        kind: "Geometric drawing toy",
        facts: [["Designer", "Denys Fisher"], ["First sold", "1965"], ["Drawing tool", "Ballpoint pen"]],
        section: "Two edges of one ring",
        text: "The original American set had rings with teeth on both edges. Moving the wheel around the outside changed the family of curves it drew. A different pen hole changed the path again, even when the same two gears stayed together.",
        fragment: "Operation"
      }
    },
    {
      id: "cameralucida", number: "045", title: "Camera Lucida", article: "Camera lucida",
      source: "mastery", completesSet: "field-trip",
      printLead: "A prism lets the artist see a pencil tip and the subject together.",
      desc: "Look into a camera lucida and the scene seems to lie across your drawing paper. Only the observer sees the two views overlaid, so the pencil must still make every mark.",
      fact: "Camera lucida means “light chamber.” The portable instrument can work in ordinary light.",
      note: {
        kind: "Optical drawing aid",
        facts: [["Patented", "1806"], ["Patent holder", "William Hyde Wollaston"], ["Optical element", "Prism"]],
        section: "The sketch that would not stay",
        text: "William Henry Fox Talbot tried a camera lucida on his Italian honeymoon in 1833. Dissatisfied with his sketches, he wondered whether the image could leave its own permanent mark. He later recalled that moment while describing his work on photography.",
        fragment: "History"
      }
    },
    {
      id: "zoetrope", number: "046", title: "Zoetrope", article: "Zoetrope",
      source: "mastery", completesSet: "side-quests",
      printLead: "A spinning drum turns a strip of drawings into a moving scene.",
      desc: "Watch through one slit in the spinning drum. Each opening gives you a brief glimpse of the next drawing on the opposite wall, making the pictured figure appear to move.",
      fact: "Several people can watch the same zoetrope at once by looking through different slits around the drum.",
      note: {
        kind: "Early animation device",
        facts: [["Picture carrier", "Paper strip"], ["Viewing gate", "Vertical slots"], ["Name means", "Wheel of life"]],
        section: "An animated sculpture",
        text: "A three-dimensional zoetrope can replace the drawings with models posed at successive stages of a movement. The Ghibli Museum has one featuring characters from My Neighbor Totoro, created under the supervision of media artist Toshio Iwai.",
        fragment: "Ghibli"
      }
    },
    {
      id: "noctilucentcloud", number: "047", title: "Noctilucent Cloud", article: "Noctilucent cloud",
      packOnly: "nightglass", readership: 4380,
      printLead: "Long after sunset below, tiny ice crystals overhead still catch the light.",
      desc: "These thin clouds hang so high that sunlight can still reach them after the ground has gone dark. Seen at twilight, they can look like pale ripples against a deep blue sky.",
      fact: "Noctilucent means “night-shining.” The earliest confirmed observations date to 1885.",
      note: {
        kind: "Mesospheric ice cloud",
        facts: [["Height", "76–85 km"], ["Made of", "Water ice"], ["Usual season", "Local summer"]],
        section: "Ice in the summer sky",
        text: "The high mesosphere gets especially cold in summer, even while the ground below is warm. What little water vapor is present can freeze at those temperatures. That helps explain why summer twilight is the best time to look for these clouds.",
        fragment: "Formation"
      }
    },
    {
      id: "harmonograph", number: "048", title: "Harmonograph", article: "Harmonograph",
      packOnly: "workshop", readership: 863,
      printLead: "A pair of swinging pendulums can draw a figure eight in ink.",
      desc: "One pendulum moves a pen left and right while another moves the drawing surface across its path. Together their swings can trace ellipses, loops, and figure eights.",
      fact: "Harmonographs became especially popular in the 1890s. No single inventor has been conclusively identified.",
      note: {
        kind: "Pendulum drawing machine",
        facts: [["Simple model", "Two pendulums"], ["Pattern family", "Lissajous curves"], ["Popular peak", "1890s"]],
        section: "When the loops tighten",
        text: "Give the pendulums different starting positions and the same machine can draw a different figure. As each swing loses a little energy, the pen travels a shorter distance. The pattern gradually contracts toward the point where the pen will come to rest.",
        fragment: "Computer-generated_harmonograph_figure"
      }
    },
    {
      id: "aerialtramway", number: "049", title: "Aerial Tramway", article: "Aerial tramway",
      packOnly: "detour", readership: 4437,
      printLead: "A car rides fixed cables while a separate rope hauls it through the air.",
      desc: "The cabin’s wheels ride a stationary track cable. A moving haul rope pulls the car between two terminals, then reverses direction for the trip back.",
      fact: "An early aerial tram in Gdańsk carried earth across a river in 1644. Horses supplied the power.",
      note: {
        kind: "Cable shuttle transport",
        facts: [["Track cables", "One or two"], ["Terminals", "Two"], ["Movement", "Reversible shuttle"]],
        section: "Watch the cabin at the station",
        text: "Aerial trams and gondolas can look alike from below. Follow one cabin and the difference shows up at the end of the line. A tram retraces its route, while the cabins of a gondola lift travel around a continuous circuit.",
        fragment: "Terminology"
      }
    },
    {
      id: "cardcatalog", number: "050", title: "Card Catalog", article: "Library catalog",
      articleFragment: "Card", source: "mastery", completesSet: "midnight-index",
      printLead: "A drawer of handwritten or printed cards can lead you straight to a book.",
      desc: "Look up a book by author, title, or subject, then copy the call number from its card. The same number on the spine identifies the book on the shelf.",
      fact: "The library cooperative OCLC printed its final batch of catalog cards in October 2015.",
      note: {
        kind: "Library finding aid",
        facts: [["Standard size", "3 × 5 inches"], ["Shelf key", "Call number"], ["Filed by", "Author, title, subject"]],
        section: "A library on playing cards",
        text: "In 1789, French authorities began taking an inventory of books from religious houses. Catalogers wrote each book’s details on the blank back of a playing card. A stack could then be put in order one title at a time.",
        fragment: "Card"
      }
    }
  ];

  const rankedBase = window.ODD_CARDS.filter(card => Number.isInteger(card.readershipRank));
  const thresholds = ["Mythic", "Rare", "Uncommon"].map(rarity => ({
    rarity, minimum: Math.min(...rankedBase.filter(card => card.rarity === rarity).map(card => card.readership))
  }));
  const notes = window.ODD_ARTICLE_NOTES ||= {};
  window.ODD_SETS.push(rewardSet, insertSet);

  for (const { note, articleFragment, ...entry } of editions) {
    const page = encodeURIComponent(entry.article.replaceAll(" ", "_"));
    const route = entry.packOnly ? {
      set: insertSet.id,
      rarity: thresholds.find(tier => entry.readership >= tier.minimum)?.rarity || "Common",
      readershipUrl: "https://en.wikipedia.org/w/index.php?action=info&title=" + page,
      readershipReferenceRank: 1 + rankedBase.filter(card => card.readership > entry.readership).length,
      readershipReferenceSize: rankedBase.length
    } : { set: rewardSet.id, rarity: "Exclusive", finish: "Archive" };
    window.ODD_CARDS.push({
      ...entry, ...route,
      url: "https://en.wikipedia.org/wiki/" + page + (articleFragment ? "#" + articleFragment : ""),
      image: "assets/cards/" + entry.id + ".webp"
    });
    notes[entry.id] = note;
  }
})();
