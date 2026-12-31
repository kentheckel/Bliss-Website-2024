// Authored Sorting Room problems. The deal shuffles all choices before display.
window.WikiQuestions = {
  "knowledge": [
    {
      "title": "The weaver’s algorithm",
      "prompt": "Which sequence connects silk weaving to computing?",
      "clue": "A loom lifted selected threads. Babbage owned an 1839 woven portrait. Lovelace later described calculating Bernoulli numbers on his planned machine.",
      "options": [
        "Punched cards → Analytical Engine",
        "Punched cards → Difference Engine",
        "Pinned cylinders → Analytical Engine",
        "Pinned cylinders → Difference Engine"
      ],
      "reason": "The Jacquard loom read punched cards. Babbage proposed using them in the Analytical Engine, the subject of Lovelace’s 1843 notes.",
      "subject": "jacquard"
    },
    {
      "title": "One bed, three witnesses",
      "prompt": "How old could this undisturbed fossil bed be?",
      "clue": "Three ammonite species lived 168–162, 165–159 and 166–161 million years ago. All three were buried alive in one layer. Use these example ranges.",
      "options": [
        "164 million years",
        "160 million years",
        "161 million years",
        "166 million years"
      ],
      "reason": "All three ranges overlap only from 165 to 162 million years ago. Short-lived ammonite species can narrow the age of a rock layer.",
      "subject": "ammonite"
    },
    {
      "title": "The botanist’s negative",
      "prompt": "Which print should emerge after the rinse?",
      "clue": "In the style of Anna Atkins, lay a plant on sensitized paper. Sunlight turns exposed areas blue. Light reaches under one lifted frond.",
      "options": [
        "Pale plant, blue under lifted tip",
        "Blue plant, pale under lifted tip",
        "Pale plant, pale under lifted tip",
        "Blue plant, blue under lifted tip"
      ],
      "reason": "A cyanotype records the specimen’s shadow. The lifted portion lets light reach the sheet, so blue can appear inside the pale silhouette.",
      "subject": "cyanotype"
    },
    {
      "title": "The longest lunch",
      "prompt": "How many Earth days pass from one noon to the next?",
      "clue": "An orbit takes 88 Earth days. For every two orbits, this planet spins three times relative to the stars, in the same direction. Use average rates.",
      "options": [
        "176",
        "59",
        "88",
        "264"
      ],
      "reason": "Mercury makes three turns while its direction to the Sun turns twice. That leaves just one solar day in two 88-day years.",
      "subject": "q308"
    },
    {
      "title": "An impossible return address",
      "prompt": "Which dispatch can deliver a reply into besieged Paris?",
      "clue": "A balloon can leave Paris but cannot return. Each bird flies to its own loft. A clerk at a rural station writes a reply after the balloon lands.",
      "options": [
        "Paris bird carried out, released there",
        "Rural bird carried out, released there",
        "Paris bird released inside Paris",
        "Rural bird released inside Paris"
      ],
      "reason": "The clerk needs a bird whose home is Paris, already at the rural station. Outbound balloons carried those birds, and microfilm kept the replies light.",
      "subject": "balloonmail"
    },
    {
      "title": "The sharper blur",
      "prompt": "Why did the picture lose detail the second time?",
      "clue": "A dark room projects the street through a hole. Making it smaller sharpened the view. A still smaller opening blurred edges even in a long exposure.",
      "options": [
        "Diffraction at the opening",
        "Extra rays from each point",
        "Shorter projection distance",
        "Uneven lighting at the corners"
      ],
      "reason": "At first a smaller opening cuts geometric blur. At very small diameters, light spreading at the opening starts to dominate.",
      "subject": "camera"
    },
    {
      "title": "The conservator objects",
      "prompt": "Which display label should the museum correct?",
      "clue": "The depicted battle took place at Hastings. Under magnification, colored wool stitches pass through an existing linen ground.",
      "options": [
        "The image was woven into the fabric",
        "The ground consists of plant fibers",
        "The design uses animal fibers",
        "The work depicts events of 1066"
      ],
      "reason": "The Bayeux Tapestry is embroidery. The linen existed before the image was stitched into it, despite the work’s familiar name.",
      "subject": "q187483"
    },
    {
      "title": "The lights went out",
      "prompt": "Which animal fits the keeper’s notes?",
      "clue": "A river hunter seals its eyes underwater. A broad, flattened part of its face senses tiny electric currents. Its young hatch from eggs.",
      "options": [
        "Platypus",
        "Coelacanth",
        "Nautilus",
        "Axolotl"
      ],
      "reason": "A platypus senses electricity through its bill. A coelacanth also detects electric fields, but it’s a marine fish with a sensor in its snout.",
      "subject": "q15343"
    },
    {
      "title": "The counterfeit coastline",
      "prompt": "Which copy could a correctly set pantograph produce?",
      "clue": "A tracing arm shrinks a map uniformly. Its 12 cm harbor becomes 8 cm. A second inlet originally measured 9 cm and met the coast at 60°.",
      "options": [
        "6 cm at 60°",
        "6 cm at 40°",
        "5 cm at 60°",
        "5 cm at 40°"
      ],
      "reason": "The linked rods scale each length by two thirds and preserve angles. Subtracting four centimeters everywhere would distort the coastline.",
      "subject": "pantograph"
    },
    {
      "title": "A light with an accomplice",
      "prompt": "How often does the glow pass a fixed point on the planet?",
      "clue": "Model Jupiter turning in 10 hours. A moon circles in 40 hours in the same direction. A glow stays directly below it and traces the same path.",
      "options": [
        "13 hours 20 minutes",
        "8 hours",
        "30 hours",
        "40 hours"
      ],
      "reason": "In 40 hours the planet laps the moon three times. Each lap takes 13⅓ hours. Real Io leaves a more complex moving mark in Jupiter’s aurora.",
      "subject": "aurora"
    },
    {
      "title": "The missing impression",
      "prompt": "Which impression could fit between the dated pair?",
      "clue": "One woodblock chipped without repairs. Its border first had gaps at top and left. The later print adds bottom and right. Add one chip per printing.",
      "options": [
        "Top, left and right",
        "Top, base and right",
        "Left, base and right",
        "Top and base"
      ],
      "reason": "Earlier gaps must remain. One new gap appears next. Researchers compared title borders across 111 impressions of The Great Wave.",
      "subject": "greatwave"
    },
    {
      "title": "The sky after sunset",
      "prompt": "What best explains this summer twilight sighting?",
      "clue": "The ground is dark. Silvery ripples at 80 km are still sunlit. At that height, the air reaches its coldest seasonal temperatures in summer.",
      "options": [
        "Ice crystals scattering sunlight",
        "Oxygen glowing after particle impacts",
        "Light reflected from liquid rain",
        "Starlight passing through warm mist"
      ],
      "reason": "Noctilucent clouds are high enough to catch sunlight after sunset. The cold summer mesosphere lets sparse water vapor freeze.",
      "subject": "noctilucentcloud"
    },
    {
      "title": "The harbor’s slow hand",
      "prompt": "At what time will the dial show Friday’s first high tide?",
      "clue": "It showed high water at noon on Wednesday. The hand turns once in half a lunar day. A lunar day lasts 24 hours and 50 minutes.",
      "options": [
        "1:15 a.m.",
        "12:25 a.m.",
        "12:50 a.m.",
        "1:40 a.m."
      ],
      "reason": "Each turn takes 12 hours 25 minutes. The next highs fall at 12:25 a.m. and 12:50 p.m. Thursday, then 1:15 a.m. Friday.",
      "subject": "tideclock"
    },
    {
      "title": "The violin maker’s map",
      "prompt": "Which test would show that the pattern depends on resonance?",
      "clue": "Sand on a violin plate settles into lines as a speaker plays a steady tone. The maker suspects scratches in the wood dictate the pattern.",
      "options": [
        "Change pitch, then restore it",
        "Change volume, keeping pitch fixed",
        "Rotate the plate and speaker together",
        "Repeat the same tone with fresh sand"
      ],
      "reason": "If new lines form at another resonance and the old pattern returns at the original pitch, the sand is mapping still regions of the vibrating plate.",
      "subject": "chladni"
    },
    {
      "title": "An occupied corner",
      "prompt": "Which movement belongs on the exhibition label?",
      "clue": "Petrograd, 1915. A painter hung a black square high in a corner, a place reserved for a household icon. Three years later he explored white on white.",
      "options": [
        "Suprematism",
        "Constructivism",
        "Futurism",
        "De Stijl"
      ],
      "reason": "Malevich gave a simple geometric shape the position of an icon. Black Square and White on White belong to his Suprematist work.",
      "subject": "q130777"
    },
    {
      "title": "The frozen quarry",
      "prompt": "Which stone best matches the ice team’s quarry requirement?",
      "clue": "Water can expand as it freezes in rock. Choose the lowest water uptake per gram of dry granite. Each sample lists dry mass and water gained.",
      "options": [
        "250 g gains 0.4 g",
        "150 g gains 0.3 g",
        "80 g gains 0.2 g",
        "300 g gains 0.6 g"
      ],
      "reason": "The 250 g sample gains just 0.16% of its mass. The others gain at least 0.20%. Blue Hone granite from Ailsa Craig resists water uptake.",
      "subject": "curling"
    },
    {
      "title": "The wreck’s missing dial",
      "prompt": "Which prediction belonged on the lost dial?",
      "clue": "A Greek shipwreck yielded bronze gears with a cycle of 223 lunar months. The cycle brings the Sun, Moon and Earth back into similar alignment.",
      "options": [
        "Solar and lunar eclipses",
        "Dates of the solstices",
        "Mars at its closest approach",
        "Times of local high water"
      ],
      "reason": "The Antikythera mechanism used that roughly 18-year cycle to flag possible eclipses. Tides also depend on coastal geography.",
      "subject": "q182324"
    },
    {
      "title": "The missing terminus",
      "prompt": "Which log fits a reversible aerial tramway?",
      "clue": "The inspector rode the same cabin out and back. The equipment list mentions wheels and two cables with different jobs. No rails are listed.",
      "options": [
        "One fixed cable and one haul rope",
        "Two moving cables on a loop",
        "One cable pulling two rail cars",
        "Two fixed cables, downhill ballast"
      ],
      "reason": "A tram cabin rides a stationary cable, then reverses. A gondola circulates. A funicular uses rails and can use water as ballast.",
      "subject": "aerialtramway"
    },
    {
      "title": "A bat misses dinner",
      "prompt": "Which result in moths with tails favors the decoy theory?",
      "clue": "Compare similar silk moths with and without long wing tails. Do the tails redirect a bat’s strike, or do they simply discourage attacks?",
      "options": [
        "Same attack rate, fewer body hits",
        "Fewer attacks, same hit pattern",
        "More attacks, same hit pattern",
        "Same body hits, faster flight"
      ],
      "reason": "A decoy should change where a bat strikes. On a luna moth, a strike at a wing tail can spare the body.",
      "subject": "luna"
    },
    {
      "title": "Two inks, one page",
      "prompt": "Which exposure reveals only the older text clearly?",
      "clue": "Prayers cover older mathematics. Each trial gives brightness for old ink, new ink, then parchment. Expose the old marks while hiding the newer ones.",
      "options": [
        "20, 80, 82",
        "80, 20, 82",
        "20, 22, 82",
        "50, 20, 80"
      ],
      "reason": "The old ink appears dark while the new ink nearly matches the page. Comparing different bands of light can recover hidden writing on a palimpsest.",
      "subject": "palimpsest"
    },
    {
      "title": "A backwards sunrise",
      "prompt": "Which diary entry fits a year on Venus?",
      "clue": "One circuit of the Sun takes 225 Earth days. A turn relative to the stars takes 243 days, in the opposite direction.",
      "options": [
        "Nearly two solar days",
        "Just under one solar day",
        "Just over one solar day",
        "Only a small fraction of a solar day"
      ],
      "reason": "Opposite directions make the motions add. One orbit plus 225/243 of a spin gives about 1.93 cycles of the Sun across the sky.",
      "subject": "q313"
    },
    {
      "title": "A postcard with depth",
      "prompt": "Which object should appear closest in the viewer?",
      "clue": "Positions in two photos are measured from the same distant peak. Dock 8→5 mm, sail 6→1 mm, pier 12→8 mm, buoy 9→7 mm.",
      "options": [
        "The sail",
        "The buoy",
        "The dock",
        "The pier"
      ],
      "reason": "The sail shifts 5 mm between views, more than anything else. Nearby objects show more of this shift, which a stereoscope turns into a sense of depth.",
      "subject": "stereoscope"
    },
    {
      "title": "The missing bend",
      "prompt": "Which evidence best supports a rock rolling over mid-journey?",
      "clue": "One face of the rock is rough and the other smooth. After a windy night its straight groove begins to wander. Thin ice also moved neighboring rocks.",
      "options": [
        "Only its groove changes texture",
        "Many tracks bend at the same spot",
        "All tracks end at the same ridge",
        "Its groove keeps the same roughness"
      ],
      "reason": "A new face scraping the bed can alter both groove texture and direction. A shared bend would point instead to a change affecting several rocks.",
      "subject": "sailingstones"
    },
    {
      "title": "The aquarium ceiling",
      "prompt": "What changes if the nautilus turns upside down?",
      "clue": "Its shell is dark on top and pale below. A predator overhead sees deep water behind it. One looking up sees a bright surface. Assume the same lighting.",
      "options": [
        "Both predators see more contrast",
        "Only the upper predator sees more",
        "Only the lower predator sees more",
        "Both predators see less contrast"
      ],
      "reason": "Turning over puts a pale surface against dark water and a dark one against light. The usual orientation hides the animal from both directions.",
      "subject": "nautilus"
    }
  ],
  "logic": [
    {
      "title": "The crooked shelf",
      "prompt": "Which of the five prints belongs in the middle?",
      "clue": "Owl sits immediately left of Key. Exactly two prints separate Sun and Ash. Fan is somewhere right of Sun. Ash cannot go first.",
      "options": [
        "Key",
        "Owl",
        "Sun",
        "Ash"
      ],
      "reason": "Sun must be first or second. Second puts Ash last and leaves no room for both Owl–Key and a later Fan. The order is Sun, Owl, Key, Ash, Fan."
    },
    {
      "title": "One honest drawer",
      "prompt": "Only one label tells the truth. Which drawer holds the cameo?",
      "clue": "Red says “Blue or Gold.” Blue says “Neither Gold nor Green.” Gold says “Red.” Green says “Anywhere but Blue.”",
      "options": [
        "Green",
        "Gold",
        "Red",
        "Blue"
      ],
      "reason": "Red would make three labels true. Blue and Gold each make two true. With the cameo in Green, only Green tells the truth."
    },
    {
      "title": "The freight lift",
      "prompt": "When does the last dispatch of May leave?",
      "clue": "The lift runs every six days from May 2. The guard visits every four days from May 4. Each time both arrive, the clerk sends a parcel two days later. May has 31 days.",
      "options": [
        "May 22",
        "May 20",
        "May 26",
        "May 28"
      ],
      "reason": "The guard and lift coincide on May 8 and 20, twelve days apart. The second parcel leaves on May 22."
    },
    {
      "title": "Wax impostor",
      "prompt": "Three seals weigh the same. Which seal is the odd one out?",
      "clue": "On the scales, A and B outweigh C and D. A and C weigh less than B and D. A and D outweigh B and C. The odd seal could be lighter or heavier.",
      "options": [
        "Seal C",
        "Seal A",
        "Seal D",
        "Seal B"
      ],
      "reason": "The first two weighings leave a heavy B or a light C. In the third, B and C are together on the lighter side, so C is light."
    },
    {
      "title": "The ink census",
      "prompt": "How many of the 34 slips bear exactly one stamp?",
      "clue": "Each slip has one to three different stamps. There are 19 moons, 17 eyes and 16 keys. Seven slips show moon and eye, eight eye and key, nine moon and key. Pair counts include triples.",
      "options": [
        "22 slips",
        "16 slips",
        "18 slips",
        "24 slips"
      ],
      "reason": "There are 52 marks. Subtracting 24 pair counts leaves 28, so six triple slips need adding back. Six other slips have exactly two stamps. That leaves 22 singles."
    },
    {
      "title": "The conservator’s safe",
      "prompt": "Which code opens the safe?",
      "clue": "Four different digits from 0 to 5. Each guess shows how many digits belong in the code, then how many are in the right place. 0123 → 2/0 · 3241 → 2/1 · 5412 → 3/0 · 1450 → 3/2",
      "options": [
        "4250",
        "1354",
        "2045",
        "2540"
      ],
      "reason": "1354 shares three digits with 3241. Against 1450, the code 2045 has zero positions right and 2540 has one. Only 4250 fits every reading."
    },
    {
      "title": "The pneumatic shortcut",
      "prompt": "A capsule must visit Maps and Vault in either order, then reach Exit. What is the fastest trip from Hall?",
      "clue": "Tube times in minutes, both ways. Hall–Maps 6, Hall–Vault 4, Maps–Vault 7, Maps–Lift 2, Lift–Vault 1, Maps–Exit 3, Vault–Exit 4.",
      "options": [
        "10 minutes",
        "11 minutes",
        "13 minutes",
        "14 minutes"
      ],
      "reason": "Start at Hall and take Vault, Lift, Maps, Exit. The legs cost 4 + 1 + 2 + 3. Starting with Maps costs at least 13 minutes."
    },
    {
      "title": "A letter in the binding",
      "prompt": "The sheet carrying page 6 has vanished. Which later pages vanished with it?",
      "clue": "A 20-page booklet is made of five nested sheets. The outer sheet carries pages 1, 2, 19 and 20. Each sheet inward takes the next two page numbers from each end.",
      "options": [
        "15 and 16",
        "13 and 14",
        "14 and 15",
        "16 and 17"
      ],
      "reason": "The second sheet carries 3, 4, 17 and 18. The third holds 5 and 6 on one end and 15 and 16 on the other."
    },
    {
      "title": "Four return receipts",
      "prompt": "Mira, Taro, Cel and Rue brought back one object each. What did Mira return?",
      "clue": "The objects were a fan, cup, key and bell. Mira signed for the cup or key. Taro brought neither. Cel returned the key or bell. The fan came from Rue or Mira.",
      "options": [
        "The cup",
        "The bell",
        "The fan",
        "The key"
      ],
      "reason": "Mira cannot have the fan, so Rue has it. Taro is left with the bell. That gives Cel the key and Mira the cup."
    },
    {
      "title": "The night shuffle",
      "prompt": "Which two cards sit directly above and below Eel, in that order, after two rounds?",
      "clue": "From the top, the stack reads Ash, Bee, Cup, Drum, Eel, Fan. Deal from the top onto two piles, alternating left then right. Put the left pile on top of the right without flipping. Repeat once.",
      "options": [
        "Ash and Bee",
        "Bee and Ash",
        "Ash and Fan",
        "Cup and Bee"
      ],
      "reason": "The first round gives Eel, Cup, Ash, Fan, Drum, Bee. The second gives Drum, Ash, Eel, Bee, Fan, Cup."
    },
    {
      "title": "Mind the leaks",
      "prompt": "How many dry routes can the book cart take from A1 to D4?",
      "clue": "The floor has four columns A through D and four rows 1 through 4. Move one square right or down each time. B2 and B4 are flooded.",
      "options": [
        "6 routes",
        "4 routes",
        "8 routes",
        "10 routes"
      ],
      "reason": "Avoiding B2 forces two rights or two downs first. Two rights leave four routes. After two downs, you must go right to B3, then right to C3. Two routes remain from there."
    },
    {
      "title": "The clocks disagree",
      "prompt": "How long did the reading room stay open in real time?",
      "clue": "At the bell, East shows 9:12 and West shows 8:56. Every ten real minutes, East advances eleven minutes and West advances nine. The room opens at East 10:18 and closes at West 10:17.",
      "options": [
        "30 minutes",
        "15 minutes",
        "24 minutes",
        "33 minutes"
      ],
      "reason": "East advances 66 minutes in 60 real minutes. West advances 81 in 90 real minutes. Opening and closing were 30 real minutes apart."
    },
    {
      "title": "The blue darkroom",
      "prompt": "Three different switches were pressed once each. Which switch was untouched?",
      "clue": "All lamps began off. A flips red and gold. B flips blue and jade. C flips red and jade. D flips blue, gold and jade. In the end only blue shines.",
      "options": [
        "Switch B",
        "Switch D",
        "Switch A",
        "Switch C"
      ],
      "reason": "Red stays off only if A and C are both pressed or both skipped. Only one switch was skipped, so both were pressed. D must cancel A’s gold, leaving B untouched."
    },
    {
      "title": "The torn telegraph",
      "prompt": "Starting at K, which letter do you reach after crossing two strips?",
      "clue": "Join KM, ML, LO, OK, KF, FP, PK and KT into one trail ending at T. You may reverse strips. Use each once and match touching letters. M appears before F.",
      "options": [
        "L",
        "F",
        "P",
        "O"
      ],
      "reason": "KT must come last. The two loops meet only at K, and the loop containing M must come first. In either direction, its second strip takes you to L."
    },
    {
      "title": "The moth cabinet",
      "prompt": "Which column holds the only specimen in the third row?",
      "clue": "A cabinet is four rows by four columns. From top to bottom, the rows hold 3, 2, 1 and 2 specimens, each row in one unbroken run. Column totals from left to right are 2, 1, 3 and 2.",
      "options": [
        "Column 1",
        "Column 3",
        "Column 4",
        "Column 2"
      ],
      "reason": "The top row must cover column 2, using its entire quota. Both runs of two must fill columns 3 and 4. Column 4 is now full, so the top row starts at 1. The lone specimen completes column 1."
    },
    {
      "title": "Pierced in transit",
      "prompt": "Which pair of squares both have holes when the map is unfolded?",
      "clue": "Columns A to D run left to right. Rows 1 to 4 run top to bottom. Fold the right half behind the left, then the bottom half behind the top. Punch through the top right and bottom left of the folded square.",
      "options": [
        "B4 and D3",
        "A2 and C2",
        "C1 and A1",
        "D4 and B3"
      ],
      "reason": "The top-right punch hits columns B and C in rows 1 and 4. The bottom-left punch hits A and D in rows 2 and 3. B4 and D3 each take one hit."
    },
    {
      "title": "The doubling drawers",
      "prompt": "How many stamps were in Blue at the start?",
      "clue": "Move stamps from Red to Blue, then Blue to Green, then Green to Red. Each time, transfer enough to double the receiving drawer’s current count. All three finish with 16.",
      "options": [
        "14 stamps",
        "12 stamps",
        "18 stamps",
        "22 stamps"
      ],
      "reason": "Undo the last transfer. Red had 8 and Green had 24. Undo the second and Green had 12, so Blue had 28. The first transfer doubled Blue from 14."
    },
    {
      "title": "A worn-out four",
      "prompt": "How many times does the clerk use the digit 4?",
      "clue": "Number the drawers from 1 through 85. Leave every multiple of 3 blank for future acquisitions. Each printed digit needs its own strike of the stamp.",
      "options": [
        "13 strikes",
        "12 strikes",
        "14 strikes",
        "15 strikes"
      ],
      "reason": "Six printed numbers end in 4. In the forties, seven numbers survive after skipping 42, 45 and 48. The number 44 needs two strikes, one in each count."
    },
    {
      "title": "Bad shelfmates",
      "prompt": "Only three volumes can travel. Which trio meets every loan condition?",
      "clue": "Amber travels only with Birch. Birch and Dusk cannot travel together. Exactly one of Amber and Elm must go. Cedar needs Dusk.",
      "options": [
        "Cedar, Dusk, Elm",
        "Amber, Birch, Cedar",
        "Birch, Dusk, Elm",
        "Amber, Cedar, Dusk"
      ],
      "reason": "Taking Amber requires Birch and bars both Elm and Dusk. Cedar cannot fill the third place without Dusk. So Elm goes, and only Cedar and Dusk can join it."
    },
    {
      "title": "Last dryer standing",
      "prompt": "What is the shortest time to finish all four prints?",
      "clue": "Each print needs a wash, then a dry. One washer and one dryer can run together, each taking one print at a time. Wash/dry times in minutes are Fan 1/4, Map 2/5, Ink 4/2 and Silk 3/1.",
      "options": [
        "13 minutes",
        "12 minutes",
        "14 minutes",
        "15 minutes"
      ],
      "reason": "Drying takes 12 minutes and cannot begin before minute 1. Wash and dry in the order Fan, Map, Ink, Silk. The dryer finishes at minutes 5, 10, 12 and 13 without a gap."
    }
  ],
  "monthly": [
    {
      "title": "Static on the strip chart",
      "prompt": "How many pulses went missing?",
      "clue": "Jocelyn Bell’s first pulsar ticked every 1.337 seconds. On a practice chart, 20.055 seconds separate the first and last marks. You can see 12 marks, including both ends. Assume a steady pulse.",
      "options": [
        "4",
        "3",
        "5",
        "6"
      ],
      "reason": "Fifteen intervals fit between the ends. The pulse at time zero makes 16 in all. The chart preserves 12, so four are missing.",
      "subject": "pulsar"
    },
    {
      "title": "A trace of violet",
      "prompt": "What is the fewest test strips needed to identify the spoiled bottle for certain?",
      "clue": "One of eight bottles is spoiled. A strip turns violet if its mix includes even one drop from that bottle. Set up every test before reading any results. Every bottle must be sampled at least once.",
      "options": [
        "4 strips",
        "3 strips",
        "5 strips",
        "7 strips"
      ],
      "reason": "Three strips give eight patterns, but all clear is impossible. Four suffice. Test four bottles on one strip each and give the other four different pairs of strips."
    },
    {
      "title": "The library that got worse",
      "prompt": "With last year’s mix of loans, how many of this year’s 100 loans would have been late?",
      "clue": "Last year, 8 of 80 novels and 6 of 20 atlases came back late. This year, 1 of 20 novels and 20 of 80 atlases were late. Keep this year’s late rate for each type.",
      "options": [
        "9 loans",
        "14 loans",
        "15 loans",
        "21 loans"
      ],
      "reason": "Both rates fell. Apply the new rates of 5% and 25% to 80 novels and 20 atlases. That gives 4 + 5 late loans. The actual total rose because readers borrowed more atlases."
    },
    {
      "title": "The invisible duet",
      "prompt": "How should the player make the next note higher and louder?",
      "clue": "In a theremin rehearsal, approaching both antennas produced a higher, softer note. Moving near the loop alone changed only the volume. One antenna controls each effect.",
      "options": [
        "Nearer the rod, farther from the loop",
        "Farther from the rod, nearer the loop",
        "Nearer both antennas",
        "Farther from both antennas"
      ],
      "reason": "The isolated loop test leaves pitch to the rod. Moving closer to the rod raises pitch. Reverse the softening effect by moving away from the loop.",
      "subject": "theremin"
    },
    {
      "title": "The moon’s dictionary",
      "prompt": "Which label means moon, moth and clock?",
      "clue": "Each word has one meaning. Word order varies. KA LU MI means silver, moth, wing. TA LU SO means silver, clock, hand. MI NA SO means moth, moon, hand. KA LO NA means wing, beetle, moon.",
      "options": [
        "NA MI TA",
        "NA SO TA",
        "LO MI TA",
        "NA MI LU"
      ],
      "reason": "The first two labels share LU for silver. The third shares MI for moth with the first and SO for hand with the second. That leaves NA for moon and TA for clock."
    },
    {
      "title": "The flags that survived",
      "prompt": "What fraction of the original parade flags were silk?",
      "clue": "The vault holds 24 silk flags and 36 wool flags. A separate inventory says exactly one in four silk flags survived the flood, compared with three in four wool flags.",
      "options": [
        "Two thirds",
        "Two fifths",
        "Three fifths",
        "One third"
      ],
      "reason": "The flood left 24 of 96 silk flags and 36 of 48 wool flags. Silk accounted for 96 of the 144 original flags, even though wool now fills most of the vault."
    },
    {
      "title": "Six scraps of scandal",
      "prompt": "What’s the fewest Penny Blacks the clerk can use?",
      "clue": "Each letter gets one stamp and may weigh up to 0.50 oz. Each envelope weighs 0.03 oz. Pack three 0.29 oz scraps and three 0.20 oz scraps. No cutting, and no heavier letters.",
      "options": [
        "5 stamps",
        "3 stamps",
        "4 stamps",
        "6 stamps"
      ],
      "reason": "Only 0.47 oz fits inside each envelope. Even the lightest scrap would put a heavy one over the limit. The three heavy scraps go alone, and the three light ones fit in two letters.",
      "subject": "pennyblack"
    },
    {
      "title": "A portrait of chance",
      "prompt": "The first portrait is a cat. What is the chance the second is also a cat?",
      "clue": "One folder holds three cats and one dog. The other holds one cat and three dogs. Choose a folder by a fair coin toss, then draw two portraits at random from it without putting the first back.",
      "options": [
        "1 in 2",
        "1 in 3",
        "2 in 3",
        "3 in 4"
      ],
      "reason": "Three of the four possible first cats come from the cat-heavy folder. In that folder two of the three remaining cards are cats. The other folder has none left. Three quarters times two thirds gives one half."
    },
    {
      "title": "The canceled planetarium show",
      "prompt": "How many children’s tickets did the clerk sell?",
      "clue": "The museum admitted 240 people. Twenty had free passes. Everyone else bought a $12 adult or $5 child ticket. After the projector broke, ten paying adults got full refunds. The till held $1,960 in ticket revenue after refunds.",
      "options": [
        "80 tickets",
        "90 tickets",
        "100 tickets",
        "70 tickets"
      ],
      "reason": "Add the $120 refunds back to get $2,080 for 220 tickets. At adult prices that many would cost $2,640. Each child ticket explains $7 of the $560 difference, giving 80."
    },
    {
      "title": "The extra foot",
      "prompt": "Which pair of dodo remains belonged to Oxford?",
      "clue": "Sort a dried head, two feet, a skull and an upper jaw. London once held a foot. Prague and Copenhagen each got a skeletal specimen from the head, with no skin. Oxford held the remaining pair.",
      "options": [
        "Dried head and foot",
        "Skull and foot",
        "Upper jaw and foot",
        "Dried head and skull"
      ],
      "reason": "The skull went to Copenhagen and the upper jaw to Prague. London’s foot was lost. Oxford retained a dried head and the other foot.",
      "subject": "dodo"
    },
    {
      "title": "The last crate off the truck",
      "prompt": "Which two crates must ride together?",
      "clue": "Three carts can each carry 15 kg. Send all eight crates in one trip, each crate intact. Their weights in kilograms are 1, 2, 3, 4, 5, 8, 9 and 13.",
      "options": [
        "3 and 8 kg",
        "1 and 8 kg",
        "4 and 9 kg",
        "3 and 9 kg"
      ],
      "reason": "All 45 kg must fit, so each cart is full. The 13 takes the 2. Only 1 and 5 can now complete the 9. That leaves 3, 4 and 8 together."
    },
    {
      "title": "A watercolor’s last tour",
      "prompt": "How many more full display days fit the loan agreement?",
      "clue": "The lender allows 12,000 lux-hours in total. Multiply brightness in lux by hours and add each exposure. The painting spent 18 days under 50 lux for six hours a day. The new gallery uses 75 lux for four hours and 25 lux for two hours each day. Otherwise it is dark.",
      "options": [
        "18 days",
        "19 days",
        "20 days",
        "22 days"
      ],
      "reason": "The first stop used 5,400 lux-hours, leaving 6,600. Each new day uses 300 + 50. Eighteen days take 6,300 and a nineteenth would put the painting 50 lux-hours over budget."
    },
    {
      "title": "The shrinking jewel",
      "prompt": "How much water did the specimen lose?",
      "clue": "A 94 g opal starts at 10% water by mass. Later it measures 6% water by mass. Only water has escaped. Both percentages refer to the stone’s weight at the time of measurement.",
      "options": [
        "4.00 g",
        "3.76 g",
        "5.40 g",
        "4.44 g"
      ],
      "reason": "The dry material stays at 84.6 g. It now makes up 94% of the stone, so the new mass is 90 g. Subtracting four percentage points directly would use the wrong starting weight.",
      "subject": "opal"
    },
    {
      "title": "The gala guestbook",
      "prompt": "How many other guests signed Nia’s book?",
      "clue": "Six guests mingled. Whenever two met, each signed the other’s book exactly once. No one signed their own. The five books besides Nia’s contain 5, 4, 3, 2 and 1 signatures.",
      "options": [
        "3 guests",
        "2 guests",
        "4 guests",
        "1 guest"
      ],
      "reason": "The guest with five met everyone, filling the book with one. The guest with four then met everyone except that one, filling the book with two. The guest with three still needs Nia. She met those three."
    },
    {
      "title": "A street that vanished twice",
      "prompt": "What is the shortest possible gap in calendar years between exposure and printing?",
      "clue": "An untouched photograph shows a clock installed in 1903 and an arcade that stood through 1908 but was gone by the start of 1909. The surviving print uses paper first sold in 1920. Its printing studio closed in 1925.",
      "options": [
        "12 years",
        "11 years",
        "17 years",
        "22 years"
      ],
      "reason": "The arcade puts the latest exposure in 1908. The earliest possible print on that paper dates to 1920. A studio could make a fresh print from a much older negative."
    },
    {
      "title": "A sky in the wrong drawer",
      "prompt": "How many spare sky plates must the navigator pack?",
      "clue": "An astrolabe starts with a plate for 35° N, 10° W. Each plate fits one latitude. Stops in order are 35° N, 40° W → 10° N, 40° W → 35° S, 10° W → 10° N, 10° E. Plates can be reused.",
      "options": [
        "2",
        "1",
        "3",
        "4"
      ],
      "reason": "Heading west leaves the first plate usable. The navigator needs 10° N and 35° S, then reuses 10° N. North and south give different horizons even at the same numerical latitude.",
      "subject": "astrolabe"
    },
    {
      "title": "The lighthouse dial",
      "prompt": "Which number does the pointer reach on the clock face?",
      "clue": "A 12-tooth crank wheel drives a 15-tooth wheel, which drives an 18-tooth dial. Each mesh passes equal tooth counts in opposite directions. The pointer starts at 12. Turn the crank 2½ turns counterclockwise.",
      "options": [
        "4",
        "6",
        "8",
        "10"
      ],
      "reason": "Thirty teeth pass through both meshes. Two reversals leave the dial turning counterclockwise. After one full turn, 12 of its 18 teeth remain to pass. That takes the pointer eight hours back to 4."
    },
    {
      "title": "The unsigned broadsides",
      "prompt": "About how many different designs appear in neither catalog?",
      "clue": "One library lists 60 designs and a second lists 50. They share 15 designs. Assume the share of the second catalog found in the first matches the share of all surviving designs found in the first.",
      "options": [
        "105 designs",
        "90 designs",
        "95 designs",
        "140 designs"
      ],
      "reason": "The overlap gives 15 out of 50, or 30%. If 60 designs represent 30% of all survivors, 200 survive. The catalogs together cover 60 + 50 − 15 = 95, leaving about 105."
    },
    {
      "title": "The pen crosses its tracks",
      "prompt": "Which way is the pen moving on its first return to the center?",
      "clue": "A harmonograph starts at the center moving up and right. Its horizontal motion repeats every 4 seconds, its vertical motion every 6. Each crosses the middle twice per cycle, reversing direction at successive crossings.",
      "options": [
        "Up and left",
        "Up and right",
        "Down and left",
        "Down and right"
      ],
      "reason": "The axes cross their midpoints every 2 and 3 seconds. They first coincide at 6 seconds. Three horizontal crossings reverse right to left. Two vertical crossings restore upward motion.",
      "subject": "harmonograph"
    },
    {
      "title": "A game after closing",
      "prompt": "You play first. Which opening move guarantees the last ticket?",
      "clue": "The clerk lays out 15 tickets. Take turns picking up 1, 2, 3 or 5 tickets. Whoever takes the last wins. The clerk plays perfectly.",
      "options": [
        "Take 3",
        "Take 1",
        "Take 5",
        "Take 2"
      ],
      "reason": "Leave 12. Answer a take of 1, 2 or 3 by completing a group of four. Answer 5 with 3 to complete eight. The clerk always faces a multiple of four and cannot take them all."
    },
    {
      "title": "The suspicious signature",
      "prompt": "A clerk picks one flagged entry at random. What is the chance it really has a transcription error?",
      "clue": "An audit checked 2,000 signatures. Exactly 100 had been copied incorrectly. The scanner flagged 95% of those and also flagged 5% of the accurate entries.",
      "options": [
        "50%",
        "95%",
        "5%",
        "90%"
      ],
      "reason": "The scanner caught 95 errors. It also flagged 5% of 1,900 accurate entries, another 95. Half of the 190 flags are genuine errors."
    },
    {
      "title": "Two shades of red",
      "prompt": "Which reconstruction fits the excavator’s notes?",
      "clue": "Two red pieces sit beside a white coral oval. One fits a small recess in the oval. The other is porous scoria from Puna Pau, with a concave underside matching the crown of a moai.",
      "options": [
        "Red pupil, scoria topknot",
        "Coral pupil, scoria topknot",
        "Scoria pupil, coral topknot",
        "Red pupil, coral topknot"
      ],
      "reason": "The white coral forms the eye around the pupil. Pupils could be red volcanic stone or black obsidian. The large scoria piece belongs above the head as a pukao.",
      "subject": "moai"
    },
    {
      "title": "The gilt brick",
      "prompt": "How many small blocks will have exactly two gold faces?",
      "clue": "A restorer gilded every outer face of a solid block measuring 3 by 4 by 5 inches. The block then came apart along every one-inch seam into identical cubes. Only the original exterior is gold.",
      "options": [
        "24 cubes",
        "20 cubes",
        "28 cubes",
        "32 cubes"
      ],
      "reason": "Only edge cubes away from corners have two gold faces. Each of four short edges contributes one, each middle edge two and each long edge three. Four groups of six give 24."
    },
    {
      "title": "The organist’s two reels",
      "prompt": "How long did the complete recital last at its original speed?",
      "clue": "Each reel starts with a 440 Hz tuning note. At the transfer speed the first note plays at 550 Hz and the second at 330 Hz. The music runs 16 and 12 minutes respectively. Pitch rises in proportion to speed, while duration falls in inverse proportion.",
      "options": [
        "29 minutes",
        "28 minutes",
        "31 minutes",
        "35 minutes"
      ],
      "reason": "The first reel ran at 5/4 speed, squeezing 20 minutes into 16. The second ran at 3/4 speed, stretching 9 minutes into 12. The performances lasted 29 minutes altogether."
    },
    {
      "title": "The patent that grew a legend",
      "prompt": "Which discovery would break the museum’s chain of evidence?",
      "clue": "A label credits Johan Vaaler with the familiar Gem paper clip. Both encyclopedias cited by the museum copied one report. Its author had found a German patent in Vaaler’s name. The label rests on that patent alone.",
      "options": [
        "The patent drawing shows a different clip",
        "The patent predates both encyclopedias",
        "The report appeared years after the patent",
        "The patent was registered outside Norway"
      ],
      "reason": "Two citations can repeat a single mistake. The patent described a different design. The familiar double-loop Gem was never patented.",
      "subject": "paperclip"
    },
    {
      "title": "Postage due",
      "prompt": "Which stamp value appears exactly twice on the envelope?",
      "clue": "Five stamps total 44 cents. The archive post office sells only 3, 6, 10 and 15 cent stamps. Any value can be used more than once.",
      "options": [
        "10 cents",
        "3 cents",
        "15 cents",
        "6 cents"
      ],
      "reason": "Only 10 leaves a remainder of one when divided by three. The total leaves two, so there must be two or five tens. Five cost too much. The stamps are 3, 6, 10, 10 and 15."
    },
    {
      "title": "The hollow bronze hare",
      "prompt": "What fraction of the hare’s outer volume is empty space?",
      "clue": "With its stand removed, a sealed bronze hare weighs 8.1 kg. Its scan gives an outer volume of 1,200 cubic centimeters. Every cubic centimeter of this bronze weighs 9 grams. The air inside weighs too little to count.",
      "options": [
        "25%",
        "33⅓%",
        "10%",
        "75%"
      ],
      "reason": "The 8,100 grams of bronze occupy 900 cubic centimeters. The remaining 300 out of 1,200 are air. Dividing by the bronze volume instead would give a third."
    },
    {
      "title": "The fish in the family tree",
      "prompt": "Which living species in this tree are tied as the coelacanth’s closest relatives?",
      "clue": "The first fork separates the perch. The next separates the coelacanth. The last fork divides the frog and lizard. Judge kinship by the most recent shared ancestor.",
      "options": [
        "Frog and lizard",
        "Perch and frog",
        "Perch and lizard",
        "All three are equally close"
      ],
      "reason": "Both land vertebrates trace back to the same fork with the coelacanth. The perch split away earlier. Two animals can both be fish and still be more distantly related.",
      "subject": "coelacanth"
    },
    {
      "title": "A map in three inks",
      "prompt": "Which district must be printed in the same ink as Dock?",
      "clue": "Use only three inks. Neighbors must differ. Dock, Mill and Gate all border one another. Oak borders Dock and Gate. Well borders Oak and Dock. Fort borders Well and Mill. Pier borders Fort and Gate.",
      "options": [
        "Fort",
        "Oak",
        "Well",
        "Pier"
      ],
      "reason": "Dock, Mill and Gate use all three inks. Oak must match Mill, so Well matches Gate. Fort must avoid both of those colors, leaving Dock’s ink. Pier matches Mill."
    },
    {
      "title": "Two tiles in a glove",
      "prompt": "The two tiles match in color. What is the chance both are gold?",
      "clue": "A bag contains four blue, three red and two gold mosaic tiles. The archivist draws two without replacement. Every pair is equally likely. You learn only that the colors match.",
      "options": [
        "1 in 10",
        "1 in 9",
        "1 in 3",
        "1 in 36"
      ],
      "reason": "There are six ways to pair the blue tiles, three to pair the red and just one to pair the gold. Knowing the tiles match leaves ten equally likely pairs."
    },
    {
      "title": "The uphill water bill",
      "prompt": "How much water must the station add at minimum?",
      "clue": "Two identical funicular cars share a cable. Four people ride downhill and nine ride uphill, each weighing 75 kg. The downhill car must outweigh the other by at least 40 kg. Its empty tank fills in 25 kg batches.",
      "options": [
        "425 kg",
        "375 kg",
        "400 kg",
        "450 kg"
      ],
      "reason": "The uphill passengers weigh 375 kg more. Add the required 40 kg margin to get 415 kg, then round up to the next full batch. At the bottom, the crew can drain the tank.",
      "subject": "funicular"
    },
    {
      "title": "The gilders’ floor",
      "prompt": "Which two floor squares could have been left bare?",
      "clue": "The floor is a four-by-four grid. Columns run A to D, rows 1 to 4. Seven brass plates cover two squares each, sharing a full edge. No plates overlap and none stick out.",
      "options": [
        "A1 and D3",
        "A1 and D4",
        "A1 and C3",
        "A1 and B4"
      ],
      "reason": "On a checkerboard every plate covers one square of each color. Only D3 is opposite A1’s color. Leave those two bare, fit vertical plates at A2–A3 and D1–D2, then fill the rest horizontally."
    },
    {
      "title": "The curling postcards",
      "prompt": "How many extra cards curled beyond the prediction from simply adding the two effects?",
      "clue": "A paper lab tested four batches of 100 replica postcards. In the control batch 12 curled. Heat alone curled 20, humidity alone curled 28, and both together curled 45. Count only the increase above the control for each effect.",
      "options": [
        "9 cards",
        "3 cards",
        "17 cards",
        "5 cards"
      ],
      "reason": "Heat added 8 curled cards above the baseline and humidity added 16. Together that predicts 12 + 8 + 16 = 36. The joint trial produced 45, an excess of 9."
    },
    {
      "title": "The paper fox’s ears",
      "prompt": "Which pair of trials isolates the effect of sizing on the dried curve?",
      "clue": "An origami artist suspects that a water-softened adhesive called size helps a damp ear keep its curve after drying. All samples use the same paper, mold and drying time. Compare two ears.",
      "options": [
        "Damp sized and damp plain",
        "Damp sized and dry sized",
        "Damp sized and dry plain",
        "Dry sized and damp plain"
      ],
      "reason": "Both samples need the same moisture during shaping. Changing only the adhesive tests whether its return to a stiff state helps the curve hold.",
      "subject": "origami"
    },
    {
      "title": "Two expendable seals",
      "prompt": "Which heat setting must you test first to guarantee an answer in four tests?",
      "clue": "Find the highest safe setting from 1 to 10, or report none. Once unsafe, all hotter settings are unsafe. You have two identical seals. Test one at a time. A safe test leaves it reusable. An unsafe test destroys it.",
      "options": [
        "Setting 4",
        "Setting 3",
        "Setting 5",
        "Setting 6"
      ],
      "reason": "If the first seal melts, three tests with one seal can check at most three lower settings. If it survives, two seals can check six higher settings. Start at 4, then try 7, 9 and 10 while safe. After a melt, check the gap from low to high."
    },
    {
      "title": "Varnish in the sample",
      "prompt": "In this dating model, how many half-lives old is the underlying wood?",
      "clue": "A sample reads 30% of the radiocarbon level of fresh wood. Modern varnish accounts for one fifth of the sample’s carbon and reads 100%. The rest comes from the wood. Each half-life cuts the wood’s reading in half, starting at 100%.",
      "options": [
        "3 half-lives",
        "2 half-lives",
        "4 half-lives",
        "1½ half-lives"
      ],
      "reason": "The varnish contributes 20 percentage points. The wood supplies the remaining 10 points from 80% of the carbon. Its own reading is 10 ÷ 0.8 = 12.5%, reached after three halvings."
    },
    {
      "title": "The suspicious drawing",
      "prompt": "Which finding would most strongly explain a sudden cluster of second prizes?",
      "clue": "A lottery draws six numbers. Matching the first five earns second prize if the sixth misses. The draw is fair and ticket sales are steady. Inspectors suspect that fortunes printed inside cookies influenced the picks.",
      "options": [
        "Many tickets repeated one printed set of five",
        "Each fortune gave a different random five",
        "Every ticket used the same sixth number",
        "The slips all listed the same lucky shop"
      ],
      "reason": "A shared pick ties the players’ outcomes together. If those five numbers hit, many can win at once. Fortune-cookie numbers figured in a real 2005 drawing with 110 second-prize winners.",
      "subject": "fortunecookie"
    },
    {
      "title": "A tray in the dark",
      "prompt": "How many prints must you draw to guarantee three of one finish and three of another?",
      "clue": "A tray holds 9 silver, 7 copper, 5 blue and 2 green prints. The lights are out. Draw without replacement. Afterward you can sort out your two trios.",
      "options": [
        "16 prints",
        "14 prints",
        "15 prints",
        "17 prints"
      ],
      "reason": "You could take all nine silver prints and two of each other finish. That makes 15 with only one trio color. Any larger draw must have a second finish with at least three."
    },
    {
      "title": "The revolving door",
      "prompt": "How many distinct visitors arrived for the first time during the count?",
      "clue": "A gallery starts with 18 visitors inside and ends with 70. Its single visitor entrance records 486 crossings, counting both directions. Staff use another route. The ticket log identifies 27 of the inward crossings as repeat entries, including anyone returning from the opening group.",
      "options": [
        "242 visitors",
        "269 visitors",
        "216 visitors",
        "260 visitors"
      ],
      "reason": "There were 52 more entries than exits. Adding 52 to the 486 crossings and dividing by two gives 269 entries. Remove the 27 repeat entries to get 242 new visitors."
    },
    {
      "title": "A traffic jam in the lamp",
      "prompt": "Which liquid lets the wax make a full trip up and back?",
      "clue": "For equal volumes, the wax weighs 92 g at the hot base and 98 g at the cool top. A blob rises when it is lighter than the liquid and sinks when heavier. Each option gives the liquid’s mass at the base, then at the top.",
      "options": [
        "94 g → 97 g",
        "91 g → 97 g",
        "94 g → 99 g",
        "91 g → 99 g"
      ],
      "reason": "At the base, 92 g of hot wax can rise through 94 g of liquid. At the top, 98 g of cooled wax sinks through 97 g. Both comparisons must work for the cycle to continue.",
      "subject": "lavalamp"
    },
    {
      "title": "The silent punch",
      "prompt": "Which hole on the five-column tape needs correcting?",
      "clue": "Every row and column should have an even number of holes. One mark is wrong. A 1 means a hole. Read columns A to E, with rows from the top numbered 1 to 5. The rows are 10001, 00011, 11010, 11110, 10100.",
      "options": [
        "D3",
        "B3",
        "D2",
        "C4"
      ],
      "reason": "Row 3 has three holes. Column D also has three. Every other row and column has an even count. Fill the stray hole at their crossing."
    },
    {
      "title": "The blind spot in the stacks",
      "prompt": "Which sampling plan checks all six departments exactly once?",
      "clue": "Shelves repeat the same six departments in the same order down a long corridor. Start with shelf 1 and inspect six shelves in total. A step of five, for example, would take you from shelf 1 to shelf 6.",
      "options": [
        "Step by 7",
        "Step by 8",
        "Step by 9",
        "Step by 10"
      ],
      "reason": "Seven moves one place farther along the six-department cycle each time. Steps of eight and ten reach only three departments, and nine alternates between two."
    },
    {
      "title": "A Minotaur under the floor",
      "prompt": "Which restoration best fits a Roman mosaic built from a classical labyrinth?",
      "clue": "The surviving corner has a winding route with no forks. The same pattern repeats after each quarter turn. All four sections connect around one central figure. The curator wants one path from entrance to center.",
      "options": [
        "Join the sections end to end",
        "Give each corner its own exit",
        "Meet at a four-way junction",
        "Close each section into a loop"
      ],
      "reason": "Joining successive sections keeps the route continuous and free of choices. Roman mosaics often combined four squared-off versions of the Cretan pattern around a central Minotaur.",
      "subject": "labyrinth"
    },
    {
      "title": "The indigo bath",
      "prompt": "How much of the pale mixture should go into the bath?",
      "clue": "Pale ink contains one part dye to two parts water. Dark ink contains three parts dye to one part water. Make 30 measures using only those mixtures, with equal amounts of dye and water.",
      "options": [
        "18 measures",
        "12 measures",
        "15 measures",
        "20 measures"
      ],
      "reason": "Eighteen pale measures supply 6 dye and 12 water. The other 12 measures of dark ink supply 9 dye and 3 water. Both totals reach 15."
    },
    {
      "title": "The last ring of the frame",
      "prompt": "Which range includes every possible year the panel could have been painted?",
      "clue": "The last visible annual ring dates to 1642. The carpenter removed between 4 and 7 later rings. The tree was cut in the year its last ring formed. The artist painted the panel after exactly 2 or 3 years of seasoning. Use whole years.",
      "options": [
        "1648–1652",
        "1646–1649",
        "1647–1651",
        "1649–1653"
      ],
      "reason": "The missing rings put felling between 1646 and 1649. The earliest painting follows the shortest wait, 1646 + 2. The latest follows the longest, 1649 + 3."
    },
    {
      "title": "Five names in Warsaw",
      "prompt": "Who belongs in the middle of this family portrait, ordered oldest to youngest?",
      "clue": "Marie Curie was the youngest. Her brother Józef was born after Zofia but before Bronisława. Helena was younger than Bronisława. All five siblings were born in different years.",
      "options": [
        "Bronisława",
        "Józef",
        "Helena",
        "Zofia"
      ],
      "reason": "The order is Zofia, Józef, Bronisława, Helena and Maria. Bronisława arrived in 1865, two years before her youngest sister, the future Marie Curie.",
      "subject": "q7186"
    },
    {
      "title": "A rolling collection",
      "prompt": "Which engraving ends up on top of the cube?",
      "clue": "Owl faces up, Bell faces you and Ring faces right. Their opposite faces are Leaf, Map and Spoon respectively. Roll the cube a quarter turn right, then toward you, then right, then toward you. Stay in your seat.",
      "options": [
        "Ring",
        "Leaf",
        "Map",
        "Spoon"
      ],
      "reason": "The first roll brings Spoon up. The back face, Map, comes up next. Leaf is now on the left and rises on the third roll. Ring is now at the back and comes up last."
    },
    {
      "title": "The case of the fading crimson",
      "prompt": "Which two comparisons isolate the effect of amber glass on crimson ink under both lamps?",
      "clue": "Identical paper strips spent eight hours on one of two shelves. Each shelf has its own lamp.\nBright shelf · A crimson, clear glass. B blue, amber glass. C crimson, amber glass.\nDim shelf · D crimson, amber glass. E crimson, clear glass. F blue, clear glass.",
      "options": [
        "A vs C and D vs E",
        "A vs D and C vs E",
        "A vs C and D vs F",
        "A vs B and D vs E"
      ],
      "reason": "Compare clear and amber glass under the same lamp with the same ink. A and C give that comparison in bright light, D and E in dim light. Crossing shelves changes the lamp too."
    }
  ]
};
