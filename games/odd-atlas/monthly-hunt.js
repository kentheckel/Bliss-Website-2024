// Each pair supplies one stop per month. Keep published rows in place so
// returning collectors can resume from a saved sequence of article IDs.
window.WikiMonthlyHunt = (() => {
  'use strict';
  const titles = [
    'The Twelve Witnesses of Midnight', 'The Projectionist’s Alibi',
    'Twelve Keys to a Locked Room', 'The Department of Impossible Departures',
    'The Unmarked Expedition', 'A Telegram from the Future',
    'The Curator’s Double Life', 'Twelve Lies in the Visitor Book',
    'The Cartographer’s Blind Spot', 'The Ghost in the Display Case',
    'The Last Train to the Stacks', 'The Cabinet That Stole December'
  ];
  // [binder, [[article ID, article title, riddle, extra clue], …]]
  const pairs = [
    [
      ["The Heist Museum", [
        ["q2157202","The Just Judges","The court has vanished. Its neighbors still attend Mass, and its empty seat is only one piece of a painted puzzle.","Find the missing panel from a Flemish cathedral."],
        ["q1169395","The Concert (Vermeer)","Three musicians keep an appointment in a room nobody can enter. Their empty frame is still waiting in Boston.","A Dutch interior went missing in 1990."],
        ["q361362","Vincenzo Peruggia","A decorator took a sitter out of Paris. She never needed a passport and smiled all the way back.","File the man who carried her out in 1911."],
        ["q697208","Cellini Salt Cellar","A goldsmith sat land and sea down to dinner. The stolen sculpture had a practical job beside the pepper.","Look for a table accessory fit for a king."],
        ["q157012","Amber Room","The missing work was too large to hang. Guests stepped inside it, surrounded by an ancient forest’s hardened tears.","A chamber once fitted for Russian royalty."],
        ["q76490552","Dresden Green Vault burglary","The castle survived. The treasury survived. File the night the jewels left both behind in Saxony.","Look for a break-in just before dawn in 2019."]
      ]],
      ["Film Before Sound", [
        ["q244971","A Trip to the Moon","A shortcut to the heavens leaves the destination with a black eye. The astronomers arrive inside a projectile.","Look for a French voyage predating the western here."],
        ["q778755","Safety Last!","A man takes a shortcut up a building. The hands keeping him alive are supposed to keep time.","Harold Lloyd is very late for an appointment."],
        ["q214723","The Gold Rush","A prospector orders footwear for dinner and makes a pair of bread rolls dance. The menu promises sudden wealth.","Find the little tramp’s 1925 outing."],
        ["q151599","Metropolis (1927 film)","A city keeps its workers below and its gardens above. A woman of metal borrows a human face to upset the arrangement.","Fritz Lang built this future in the twenties."],
        ["q152350","Battleship Potemkin","A mutiny at sea becomes a nightmare on land. A baby carriage descends the stairs without its escort.","Follow the sailors to Odessa."],
        ["q151895","Nosferatu","A real estate deal brings a long-fingered buyer by sea. Dawn proves fatal to the new arrival.","Seek Murnau’s earliest film in this binder."]
      ]]
    ],
    [
      ["Beyond the Map", [
        ["q2307829","Marine chronometer","At local noon the instrument insists it is two in the afternoon back home. My captain translates the disagreement into degrees.","It keeps a reference time through a rolling voyage."],
        ["q152255","Dead reckoning","Fog erases every landmark. Yesterday’s position, a heading, a speed and a duration are my entire map.","A calculation that lets errors travel with you."],
        ["q1164536","Echo sounding","A ship shouts at the floor. Its reply arrives late, so the surveyor halves the distance the shout traveled.","Use the round trip to measure what lies below the keel."],
        ["q911858","Endurance (1912 ship)","A polar crew watched the pack crush the very virtue painted on their ship. The men survived without her.","Find Shackleton’s lost vessel."],
        ["q72751","Snow goggles","I darken a white world by replacing wide windows with two narrow slits. No tinted glass is required.","Wear this Arctic invention above the cheeks."],
        ["q867648","Hydrothermal vent","An underwater chimney pays its heating bill from below. Its neighbors thrive far outside the reach of daylight.","Look for a hot opening in the crust."]
      ]],
      ["Flight Hardware", [
        ["q48558","Dawn (spacecraft)","I kept two different worlds as dance partners, circling a giant asteroid before settling into orbit around a dwarf planet.","My destinations were Vesta and Ceres."],
        ["q1041962","Philae (spacecraft)","My mother ship stayed above the comet. I bounced across it and found a patch with too little sunlight.","Choose the smaller half of Europe’s 67P expedition."],
        ["q48461","New Horizons","When I departed, my destination was the ninth planet. By the time I photographed its heart, it had lost its rank.","The flyby came in 2015."],
        ["q182524","Vostok 1","The payload could say how the view felt. One circuit was enough to give our species a new altitude record.","Look for a Soviet flight from 1961."],
        ["q165585","Cassini–Huygens","One traveler went down through orange haze. Its companion kept circling the ringed parent for years.","The passenger landed on Titan."],
        ["q466932","Magellan (spacecraft)","Clouds kept a neighboring world’s face private. I mapped it by radar and borrowed my name from a navigator’s voyage around ours.","A NASA orbiter sent toward the morning star."]
      ]]
    ],
    [
      ["Messages That Outlive Us", [
        ["q959646","Phonautograph","My first customers could look at a voice but could never hear it again. A vibrating point left a trail through soot.","Find a machine that drew air waves before playback."],
        ["q224104","Cartouche","I am a fence around a ruler. A reader who recognizes the enclosed name can begin to unlock the rest of the wall.","The outline is oval with a short bar at one end."],
        ["q190102","Linear B","Palace accountants pressed syllables into clay. When their books finally spoke, they sounded unexpectedly Greek.","Look for the writing of Mycenaean administrators."],
        ["q1142040","Piano roll","I tell a keyboard when to breathe. The tune travels from spindle to spindle as a procession of holes.","Choose the replaceable sheet that stores the performance."],
        ["q180012","Behistun inscription","A king repeated his case in three languages. To examine the original closely, a translator in Persia needed a head for heights.","The document is carved into a cliff."],
        ["q412","Pioneer plaque","Two metal calling cards passed Jupiter. Their portraits need no alphabet and their return address uses stellar clocks.","Find the earlier pair’s engraved cargo, without grooves."]
      ]],
      ["Can You Believe Your Eyes?", [
        ["q324442","Tuffi","An unlikely passenger boarded a train above a river. The publicity stunt ended with a very large splash.","File the four-legged passenger in Germany’s 1950 mishap."],
        ["q2056552","Silver Swan (automaton)","A bird bends its neck to fish in a stream of turning glass rods. The whole performance runs on wound springs.","A life-sized mechanical piece that plays music."],
        ["q1172965","Flip book","My actors stay on separate floors of a tiny paper tower. A passing thumb puts them all in the same scene.","The audience controls the speed from the edge."],
        ["q495933","Cam (mechanism)","A wheel with an eccentric profile teaches an obedient follower to bob. Change the outline and the dance changes.","A small mechanical part can program repeated motion."],
        ["q3924909","The Horse in Motion","Four feet leave the ground at once. I am the sequence of images that settled the matter at a racetrack.","A photographic study of a gallop from 1878."],
        ["q199372","Cookiecutter shark","My victims survive with little circular souvenirs missing. The shape of each wound suggests a tool from a baker’s drawer.","A small predator that takes plugs out of larger animals."]
      ]]
    ],
    [
      ["Deep Sea Encounters", [
        ["q720515","Barreleye","A witness watches the ceiling through its own transparent forehead. The two dark spots above its mouth are a convincing decoy.","Its tubular eyes can turn from skyward to forward."],
        ["q75713","Hagfish","When seized, I turn seawater into a vast sticky cloud. Tying myself in a knot helps me escape my own mess.","A jawless scavenger with a legendary slime budget."],
        ["q2509902","Vampire squid","I wear a dark cape between eight arms and collect drifting scraps with two fine threads. My dreadful name oversells my appetite.","Look for a horror story in an oxygen-poor neighborhood."],
        ["coelacanth","Coelacanth","A museum curator recognized something extraordinary in a fishing catch. Until 1938 my family had only posed in stone.","Find the living fish with fleshy lobed fins."],
        ["q206948","Anglerfish","I take a fishing expedition everywhere I swim. The rod grows out of my head and the bait can shine.","My customers swim straight toward my teeth."],
        ["q14746702","Giant isopod","Give a garden woodlouse a suit built for the deep ocean and enlarge it to the size of a small dog.","An armored scavenger with seven pairs of walking legs."]
      ]],
      ["Fossil Hall", [
        ["q100196","Archaeopteryx","The printer’s limestone produced a winged contradiction. Follow the feathers past the claws to a long bony tail.","Look for a Jurassic fossil from Germany."],
        ["q130980","Iguanodon","The restoration team put my spike on my nose. Further skeletons showed I could have given the mistake a thumbs up.","A plant eater named for a living lizard’s teeth."],
        ["q40621","Ankylosaurus","My suit of armor ends in a weapon. The business end swings behind me at the level of a predator’s shins.","Seek a low browser with a bony tail club."],
        ["hermaryanning","Mary Anning","My greatest finds lay in crumbling cliffs, and my customers bought the distant past by the specimen. File the finder.","A fossil hunter on England’s Dorset coast."],
        ["q130966","Spinosaurus","A ridge of elongated vertebrae gives me a sail. My long narrow jaws suggest a career patrolling the water’s edge.","Think of a fish-catching giant from North Africa."],
        ["q203583","Parasaurolophus","The wind section wants to borrow my skull. Air could travel along a hollow tube that sweeps back far behind my head.","Look for a duckbill with a long curved crest."]
      ]]
    ],
    [
      ["Bridges Worth Crossing", [
        ["q189764","Pont du Gard","The top deck once carried spring water across a river. Count three levels of arches on the route to a Roman city in Gaul.","An aqueduct built to supply Nîmes."],
        ["q208633","Ponte Vecchio","My tenants sell gold above running water. A private corridor lets a powerful family cross over the merchants’ heads.","Cross the Arno on foot in Florence."],
        ["q297871","Øresund Bridge","Take a train from Sweden toward Denmark. Partway across the strait, the route reaches an artificial island and disappears underwater.","One international crossing combines a span and a tunnel."],
        ["q83125","Tower Bridge","My roadway splits to admit tall guests. Pedestrians once had the option of walking high above the opening.","Look downstream of the old fortress on the Thames."],
        ["q99236","Millau Viaduct","A motorway across the Tarn rides on slender piers, sometimes leaving drivers above a floor of clouds.","A modern cable-stayed crossing in southern France."],
        ["q275","Forth Bridge","Three red giants reach toward one another with balanced arms. Their passengers take the rails north from Edinburgh.","Look for a Scottish cantilever crossing."]
      ]],
      ["Steam and Steel", [
        ["q1070761","LNER Class A4 4468 Mallard","The fastest of my kind wears a waterbird’s name. In 1938 I took steam to 126 miles per hour.","Choose a numbered locomotive in streamlined blue."],
        ["q936593","The Ghan","My passengers cross a continent from temperate shores to the tropics by way of a town called Alice.","An Australian journey running north and south."],
        ["q777026","Stephenson's Rocket","At Rainhill I raced rivals for the right to pull trains. My name suggests a launch, yet I never left the rails.","An 1829 locomotive with a very ambitious name."],
        ["q769591","Shanghai maglev train","At cruising speed there is daylight beneath me. I float through a Chinese city toward an international airport.","Find an airport connection supported by magnetic force."],
        ["q463874","Darjeeling Himalayan Railway","My passengers ride a toy up to tea country. Loops and reversals help tiny rails climb the Himalayan foothills.","A narrow-gauge line in northeastern India."],
        ["q191985","Orient Express","A mystery writer stranded my luxurious passengers in snow. A Belgian with an impressive mustache went looking for a killer.","Think of a famous sleeper route toward Istanbul."]
      ]]
    ],
    [
      ["Puzzle Drawer", [
        ["q835894","Nonogram","The witness has become a grid. A margin marked 3, 2 demands two streaks of ink in that order with a gap between.","Following every row and column reveals a picture."],
        ["q213593","Tower of Hanoi","Seven rings must migrate between three posts. My shortest possible journey takes 127 moves because the large must never ride the small.","One disk moves at a time."],
        ["q673276","Hashiwokakero","Each numbered island requests a precise amount of traffic. Straight crossings may double up, but two routes may never intersect at sea.","Connect every island into a single network."],
        ["q245336","Tangram","A square breaks into seven obedient pieces. All seven can pose together as a running figure or a seated cat.","Five triangles share the job with two quadrilaterals."],
        ["q212785","Kakuro","A crossword editor replaced definitions with totals. A three-cell entry adding to six can use only 1, 2 and 3 in some order.","Digits cannot repeat within a run."],
        ["q247406","Pentomino","My entire family has twelve members if reflections and rotations count as the same shape. Each member owns five edge-connected rooms.","Together the pieces can tile a six-by-ten rectangle."]
      ]],
      ["Around the Board", [
        ["q131375","Shogi","Captured soldiers change employers and wait off the field. On a later turn you can drop one behind enemy lines.","A royal strategy game on a nine-by-nine Japanese board."],
        ["q748139","Reversi","A new arrival persuades every opponent trapped between two friendly faces to change sides. The persuasion can run diagonally.","Two colors share opposite faces of each disk."],
        ["q11413","Go (game)","The stones stay put until they lose their last breath. Empty intersections can be worth more than crowded ones.","Look for territory and liberties on a grid of lines."],
        ["q17262","Carcassonne (board game)","The map is unfinished at the start. My little people become knights, travelers or farmers according to where a tile lets them stand.","Build the countryside around a French walled city."],
        ["q17245","Cluedo","Three missing cards know the truth. Every suggestion that another guest can disprove narrows the search through a mansion.","A room and a weapon are as important as the culprit."],
        ["q267989","Mancala","Each turn empties a pit into a procession of neighbors. My family has many local rules for harvesting the result.","Think of sowing counters across rows of hollows."]
      ]]
    ],
    [
      ["The Spice Cabinet", [
        ["q83165","Nutmeg","One fruit supplies two suspects. The lacy coat goes by the name of a weapon. Grate the prisoner inside over a winter drink.","Mace wraps the seed you need."],
        ["q25434","Saffron","A flower gives up three crimson threads. By the time they reach the cook, they can turn a whole pan of rice golden.","Count the stigmas of a crocus."],
        ["q13241","Vanilla","A climbing orchid hands the baker a long dark capsule. The tiny specks in the custard tell you someone split it open.","Look for an aroma that often gets called plain."],
        ["q1963621","Allspice","The clerk insists this jar holds several spices. A single Jamaican berry is doing three convincing impressions.","Think cinnamon, nutmeg and clove in one fruit."],
        ["q26736","Clove","My head sits on a little nail. The harvest must come before I open or the opportunity to stud an orange is lost.","Look for a dried flower bud."],
        ["q41611","Coriander","My leaves divide the dining table over the taste of soap. My dry, round fruits come back under a different grocery label in the US.","Start with the plant Americans call cilantro."]
      ]],
      ["Do Not Eat the Evidence", [
        ["q49001460","Great Canadian Maple Syrup Heist","The thieves left barrels behind and replaced liquid treasure with water. A strategic reserve in Quebec had sprung a very expensive leak.","File the crime that put breakfast in the headlines."],
        ["q7601887","Stargazy pie","The witnesses refuse to stay beneath the crust. Their heads point skyward while the rest of dinner bakes below.","A fish dish from a Cornish village."],
        ["q14665","Emu War","The army brought machine guns to a dispute over crops. The opposition ran on two legs and scattered across Western Australia.","The adversaries had feathers and could not fly."],
        ["q1129089","Great Molasses Flood","A tank failed in Boston. A dark wave rushed through the streets faster than its reputation in the kitchen would suggest.","Look for a disaster in the North End in 1919."],
        ["q4675762","Head cheese","The label suggests a dairy counter. The cook gets a sliceable loaf by letting the stock around pieces of pork set into jelly.","A cold cut also called brawn."],
        ["q1703796","Hákarl","A Greenland predator goes underground before hanging out to dry. The finished delicacy greets diners with a powerful smell of ammonia.","Find a traditional Icelandic preparation."]
      ]]
    ],
    [
      ["The Orchestra Pit", [
        ["q320341","Celesta","My case suggests a small piano. Follow a key through the mechanism and its hammer finds metal where you expected a string.","A keyboard with a bell-like voice."],
        ["q8377","Oboe","The hall falls quiet. Two thin blades of cane vibrate together and my single A gives everyone else a point of agreement.","Look for the traditional source of an orchestra’s tuning note."],
        ["q8350","Trombone","One long reach of the arm changes the length of my airway. Bring it back and the pitch rises.","A brass player can glide smoothly between positions."],
        ["q189737","Timpani","The drummer has a score with definite notes. A foot adjusts the tension while both hands stay busy over the bowls.","Seek a family of pitched bowls with stretched skins."],
        ["q80284","Viola","My four strings sit a fifth below my smaller neighbor’s. I keep the middle voice of a quartet in an unusual clef.","A bowed instrument that reads the alto staff."],
        ["q185041","Cor anglais","My name misdirects you toward brass and across the Channel. Two reeds and a pear-shaped bell tell a different story.","A lower relative of the instrument that gives the tuning note."]
      ]],
      ["Lit from Within", [
        ["q289241","Nixie tube","The clockmaker stacked ten wire shapes one behind another. Only the selected numeral wears a glowing orange coat.","A vintage gas display can count without moving parts."],
        ["lavalamp","Lava lamp","Warmth starts a slow procession up the bottle. At the summit the dancers cool, lose their lift and head back down.","The performers are blobs of wax."],
        ["q1320906","Tiffany lamp","Hundreds of pieces of colored glass shade a single bulb. Copper foil and solder turn the shade into a small stained-glass garden.","Look for a name associated with American decorative glass."],
        ["q781080","Gas mantle","A tiny fabric bag burns away at first use. The fragile skeleton left behind glows fiercely whenever a flame heats it.","A replaceable part of an older camping lantern."],
        ["q806734","Banker's lamp","A brass stem holds a green visor above an open ledger. A pull chain lets the worker balance the books after sunset.","The name comes from a profession behind a counter."],
        ["q841282","Arc lamp","A gap that starts out empty becomes a bridge of light. Two carbon rods slowly disappear on opposite sides of it.","Look for a brilliant discharge between electrodes."]
      ]]
    ],
    [
      ["Island Hopping", [
        ["q36117","Borneo","Three national flags divide a rainforest island. The smallest country keeps a sultan and two separate pieces of the northern coast.","Brunei shares it with Malaysia and Indonesia."],
        ["q25277","Hispaniola","Two republics share this Caribbean island. Cross the border eastward and the official language changes to Spanish.","Travel overland from Haiti to Santo Domingo."],
        ["q1460","Sicily","A boot appears ready to kick me. Above my eastern shore a restless mountain can darken the sky over Catania.","Look just across the Strait of Messina."],
        ["q1019","Madagascar","A channel named for Mozambique separates me from a continent. On my side, tiny primates travel from tree to tree.","Look for the great island of lemurs."],
        ["q35581","Hokkaido","A winter festival fills my largest city with sculptures of frozen water. A rail tunnel connects me southward beneath the sea.","The northernmost of Japan’s four main islands."],
        ["q241","Cuba","I stretch west of the island shared by Haiti and its neighbor. A narrow stretch of sea separates my capital from the Florida Keys.","The largest island in the Caribbean."]
      ]],
      ["After the Eruption", [
        ["q168714","Mount Tambora","A mountain on Sumbawa borrowed the following summer from distant countries. The unpaid bill turned up in the harvests of 1816.","Look for the Indonesian eruption one year earlier."],
        ["q39651","Eyjafjallajökull","I wore a cap of ice. In 2010 my dusty contribution to the upper air grounded flights across much of Europe.","An Icelandic name made newsreaders practice."],
        ["q188982","Mount Erebus","My neighbors are glaciers, my address is Ross Island, and a lake of molten rock has occupied my summit.","Look for a volcano south of every inhabited continent."],
        ["q524","Mount Vesuvius","Two Roman towns fell silent in the same disaster. A younger Pliny described the cloud that rose over the bay.","Find the mountain across the bay from Naples."],
        ["q4675","Mount St. Helens","The blast went sideways. A horseshoe-shaped wound opened toward the north in a US state named for a president.","Look for the 1980 eruption in the Cascades."],
        ["q39231","Mount Fuji","A printmaker gave me thirty-six views and then added more. In one, I look tiny enough to drown beneath a curling wall of water.","A nearly symmetrical cone in Japan."]
      ]]
    ],
    [
      ["From the Darkroom", [
        ["q179744","Daguerreotype","Turn my silvered face toward the light and a portrait may become a mirror. I give the sitter a single original on copper.","Find a French process announced in 1839."],
        ["q372431","Calotype","A sheet of paper remembered the window in reverse tones. Another sheet could borrow that memory again and again.","Talbot’s process produced a reusable paper negative."],
        ["q841954","Photogram","The subject rests directly on the sensitive paper. A key blocks the light and leaves its own pale ghost behind.","Find the general name for a picture made without a camera or negative."],
        ["q209811","Twin-lens reflex camera","One eye watches while the other records. At close range the slight distance between them can cost a portrait the top of its head.","Two optical paths share a single box."],
        ["q172959","Photographic fixer","The picture is already visible when my shift begins. I carry away unused silver salts so daylight cannot finish exposing the page.","Find the chemical bath that makes the result safe to view."],
        ["q474642","Enlarger","A tiny negative sits between a bulb and a lens. By raising the head I can make the same face fill a much larger sheet.","A projector that works downward onto sensitive paper."]
      ]],
      ["The Gem Case", [
        ["q191310","Spinel","A famous red impostor sits among British crown jewels. Its royal nickname gives it the wrong mineral identity.","Unmask the Black Prince’s so-called ruby."],
        ["q216798","Lapis lazuli","A painter once paid dearly for the blue in a sacred robe. The raw material can carry tiny golden flecks of pyrite.","Grind this rock to begin making natural ultramarine."],
        ["q178928","Zircon","My crystals may keep a clock running for billions of years. Uranium enters the lattice and gradually leaves a record in lead.","A natural mineral often confused with a synthetic diamond substitute."],
        ["q164411","Malachite","Slices through my green body reveal curling bands. An ore dealer and a painter could both make use of my copper.","Look for an opaque stone with dark and light green stripes."],
        ["q79058","Amethyst","My royal purple comes from the same mineral family as rock crystal. Ancient drinkers hoped I could keep a clear head.","Find a violet variety of quartz."],
        ["q43513","Emerald","My sea-blue cousin and I are both beryl. An intense green earns me a different place in the jeweler’s tray.","Think of the color of a famous fictional city in Oz."]
      ]]
    ],
    [
      ["Women of Science", [
        ["q538786","Marie Tharp","My pencil found a valley running down the middle of an underwater mountain chain. The map made drifting continents harder to dismiss.","I charted the seafloor using depth measurements."],
        ["q234888","Vera Rubin","The outskirts of spinning galaxies moved too fast for the visible accounts to balance. My measurements made the missing mass hard to ignore.","Follow the rotation curves toward dark matter."],
        ["q199654","Barbara McClintock","Different colors in an ear of maize helped me show that some units of inheritance change their addresses.","Look for the geneticist who studied jumping genes."],
        ["heringelehmann","Inge Lehmann","Shaking ground sent unexpected signals through a planetary shadow. I inferred a solid sphere hiding inside a liquid one.","An earthquake revealed the heart of Earth."],
        ["herhenriettaswanleavitt","Henrietta Swan Leavitt","My stars brightened on a schedule. Knowing how long they took to pulse gave astronomers a ruler for the distance between galaxies.","I compared Cepheid variables in the Magellanic Clouds."],
        ["q100948","Rachel Carson","I warned that a chemical campaign against insects could leave a whole season without birdsong. A book brought the argument to millions.","A marine biologist who wrote about pesticides."]
      ]],
      ["Unsung Inventors", [
        ["hermelittabentz","Melitta Bentz","I borrowed a sheet from my son’s school supplies and pierced a pot. Breakfast improved when the grounds stayed out of the cup.","A German inventor put blotting paper to work."],
        ["herstephaniekwolek","Stephanie Kwolek","An unusually cloudy polymer solution became a remarkably strong fiber. A protective vest is one place my discovery went to work.","Look for the chemist behind Kevlar."],
        ["herhedylamarr","Hedy Lamarr","Film audiences knew my face. A composer and I also proposed making a guidance signal skip among frequencies.","Look for a screen star with a wartime communications patent."],
        ["hermaryandersoninventor","Mary Anderson (inventor)","A driver trying to see through bad weather inspired me to put a moving blade outside the glass and its control inside.","A patent from 1903 cleared the view ahead."],
        ["herbettenesmithgraham","Bette Nesmith Graham","A secretary borrowed a painter’s solution to a typing problem. Paint over a mistake, let it dry and put the right character on top.","Find the woman behind a white correction fluid."],
        ["herjosephinecochrane","Josephine Cochrane","I was tired of finding chips in the good china. Wire racks held pieces apart while jets took over the washing.","A mechanical answer to the aftermath of a dinner party."]
      ]]
    ],
    [
      ["How the Internet Remembers", [
        ["q19362881","The dress","A single photograph split the witnesses into two camps. The answer depended on what color light each mind quietly removed.","The argument paired white with gold and blue with black."],
        ["q968598","GeoCities","I gave personal pages street addresses in neighborhoods. Entire districts disappeared when the landlord shut the service.","Think of an early web host acquired by Yahoo."],
        ["q6803111","Me at the zoo","The speaker takes less than half a minute to discuss some very long noses. A new video platform begins with this modest field report.","Look for the landmark upload featuring elephants."],
        ["q3700238","Vine (service)","My makers gave storytellers about six seconds. The punchline could meet its own setup again without a single click.","The clips replayed on a loop as you scrolled."],
        ["q5607","Modem","My introductions sounded like two robots arguing. After the handshake, ordinary telephone lines could carry a computer’s conversation.","A dial-up device translated between signals."],
        ["q695677","Rickrolling","The link promises one destination. A familiar red-haired singer turns up instead. File the prank itself.","The bait and switch depends on an unexpected music video."]
      ]],
      ["The Museum of Very Specific Things", [
        ["q159741","Flag of Nepal","A national banner refuses to occupy the whole rectangle. Two pointed sections hold the sky’s daytime and nighttime rulers.","Look for a Himalayan country represented by stacked pennants."],
        ["q1248967","Webring","Every personal page pointed to the next and the previous member. Follow enough links and you would return to your starting point.","A circular directory from the early web."],
        ["q663515","Christmas pyramid","Small flames make the air rise. A rotor catches the current and a miniature holiday procession goes round beneath it.","A German table decoration powered by candle heat."],
        ["q3858934","Mirror Blocks","All six sides wear the same color. Scramble the puzzle and the once-flat surfaces turn into an uneven skyline.","Solve by restoring the shape, using the different block sizes."],
        ["q2747919","Belisha beacon","An amber globe blinks above a striped pole. In Britain I draw attention to a zebra that never moves.","Look for a warning beside a pedestrian crossing."],
        ["q2629013","Wassily chair","Bent steel tubing borrowed from bicycle construction supports the sitter on taut strips. A painter’s first name became mine.","Find a Bauhaus seat designed by Marcel Breuer."]
      ]]
    ]
  ];

  function build(start) {
    const date = new Date(start * 86400000);
    const month = date.getUTCMonth(), volume = date.getUTCFullYear() - 2027;
    const side = month % 2;
    // Alternate the two banks of twelve binders. A single bit per binder
    // swaps adjacent pairs of answers between annual editions.
    // Every answer appears once a year, always at least ten months apart.
    const shifts = Math.imul(volume, 0x9e3779b1);
    const steps = pairs.map((pair, i) => {
      const [deck, entries] = pair[side];
      const offset = (shifts >>> (i + side * pairs.length)) & 1;
      const [id, label, clue, hint] = entries[Math.floor(month / 2) ^ offset];
      return {id, deck, label, clue, hint};
    });
    // The catalogue can change order without changing an in-progress hunt.
    let seed = Math.imul(volume * 12 + month + 1, 0x9e3779b1);
    for (let i = steps.length - 1; i > 0; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const j = Math.floor(seed / 4294967296 * (i + 1));
      [steps[i], steps[j]] = [steps[j], steps[i]];
    }
    return {title: titles[month], steps};
  }
  return {build};
})();
