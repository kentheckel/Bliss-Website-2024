window.WikiLostFound = (() => {
  'use strict';
  // Three independent clues per subject, plus a field note for the receipt.
  const slips = [
    ['sailingstones',
      'We left tracks across a Death Valley lakebed. No feet involved. Thin ice and a breeze gave us a lift.',
      'A GPS tracker caught rocks moving across Racetrack Playa. The lakebed has the skid marks to prove it.',
      'Find the wandering desert rocks that leave long grooves in mud when wind pushes thin sheets of ice.',
      'The shape of a rock’s underside can change the path it scratches.'],
    ['paperclip',
      'Two loops of wire keep the paperwork together. My familiar shape goes by the glamorous name of Gem.',
      'I need the tiny steel fastener that can hold pages together without making a single hole in them.',
      'Find the bent wire from the desk that people in occupied Norway wore on their lapels as a sign of resistance.',
      'Spring tension squeezes the sheets together. Friction keeps them in place.'],
    ['funicular',
      'I run two railway cars on a steep hill. One goes down to help its partner up the same cable.',
      'A hillside railway filled the upper car with water to help pull its partner uphill. Which system is this?',
      'One cable, two rail cars and a steep slope. The downhill passengers are helping the uphill passengers climb.',
      'On some lines, special wheels guide each car through a junction with no moving parts.'],
    ['opal',
      'Tilt my gemstone and the colors move. I keep tiny balls of silica in very tidy rows.',
      'The jeweler says water can make up a tenth of this shimmering silica gem. Return it dry, if you can.',
      'A fossil in Australia is studded with a gem that can flash colors as you turn it. Which gem replaced the bone?',
      'An ichthyosaur backbone in South Australia has vertebrae preserved in opal.'],
    ['messagebottle',
      'The oceanographer wants a report from whoever finds this floating glass mail carrier washed ashore.',
      'A note crossed the sea in a sealed glass vessel. Its finder is the only person who can fill in the address.',
      'The current took my note to a beach I never chose. Please return the cork and glass container.',
      'A research bottle released in 1886 turned up in Western Australia in 2018.'],
    ['aerialtramway',
      'A passenger car is hanging from a cable with wheels on top. A separate rope hauls it across the valley.',
      'In 1644, horses helped haul earth over a river in a suspended carrier. Find its cable-riding descendant.',
      'Find the suspended shuttle that reverses at the terminal and retraces its path above the ground.',
      'An early version in Gdańsk used horses to haul earth across a river.'],
    ['cameralucida',
      'A prism lets me see the landscape and my pencil tip in the same place. Find this artist’s optical aid.',
      'A honeymooning inventor in Italy struggled to sketch with a prism in 1833. Which drawing aid frustrated him?',
      'My name means light chamber. Look through my prism and trace what you see onto the page.',
      'An unhappy sketching session with this device helped inspire Talbot’s work on photography.'],
    ['deadletter',
      'One postal detective redirected about a thousand stray letters a day. Which office employed her?',
      'An envelope has lost both its way out and its way home. Send it to the postal lost and found.',
      'No one lives at the address and the sender left no return address. Which postal office takes the case?',
      'The US office handled about twenty thousand items a day in 1893.'],
    ['camera',
      'An artist walked into a dark tent to trace the outside world upside down. What was the tent acting as?',
      'The whole street sneaks into my dark room through one tiny hole. Everyone lands upside down on the wall.',
      'A tiny opening projects an inverted street scene onto a wall. Which optical device has a name meaning dark chamber?',
      'Shrinking the pinhole sharpens the picture only until diffraction blurs it again.'],
    ['stereoscope',
      'My left and right eyes each get a slightly different photograph. Together they see a mountain in depth.',
      'Return the viewer that turns two flat landscape pictures into a single three-dimensional scene.',
      'Oliver Wendell Holmes left his handheld picture viewer unpatented. Find the gadget with a view for each eye.',
      'Nearby objects shift more than distant ones between the two views.'],
    ['palimpsest',
      'Someone put prayers over Archimedes’ mathematics. Find the reused sheet with writing underneath.',
      'My parchment has had two authors. The second tried to scrape away the first before borrowing the page.',
      'A scribe erased this manuscript and wrote on it again. The old words still peek through the new ones.',
      'Imaging a page in different bands of light can reveal traces of the old ink.'],
    ['lavalamp',
      'The pub’s bubbling egg timer inspired a glowing tower of floating wax. Which desk light is that?',
      'My wax takes a slow elevator ride up and down a glass bottle. A light bulb runs the whole operation.',
      'Find the 1960s light with a coil under its wax. The blobs rise, cool and sink again.',
      'A metal coil helps returning blobs merge with the pool at the bottom.'],
    ['wombat',
      'I dig with claws, wear my pouch backwards and leave little cubes in the Australian countryside.',
      'A burrowing marsupial has plugged its tunnel with its own rump. Please return the Australian excavator.',
      'The baby stayed clean while its mother dug because the pouch opens to the rear. Find the cube-dropping digger.',
      'All 24 of a wombat’s teeth keep growing.'],
    ['origami',
      'My square sheet grew a beak, wings and a tail. Which paper art has a fold called the rabbit ear?',
      'A Japanese manual showed how to make a whole chain of paper cranes. Identify the folding art.',
      'Give me a flat square of paper. I’ll fold a crane with wings, a beak and a tail from that very sheet.',
      'Wet-folding lets a curved model hold its shape as the paper dries.'],
    ['planisphere',
      'Hold me overhead and turn my date wheel. My little window hides stars below the horizon.',
      'Turn the date to the hour and a window in this star map shows tonight’s sky.',
      'The stargazer needs two rotating disks and a cutout horizon to see which constellations are up tonight.',
      'The shape of the sky window depends on the observer’s latitude.'],
    ['slinky',
      'I’m a spring with a talent for stairs. Drop me while I’m dangling and my bottom waits for the news.',
      'Find the coil toy that sold for a dollar in Philadelphia in 1945. The sales team brought a ramp.',
      'The stairwell has a runaway spring. Its leading end falls one step, then the rest tumbles over to follow.',
      'A department store demonstration sold 400 of the toys in 90 minutes.'],
    ['thaumatrope',
      'Find the spinning two-sided toy that puts leaves back on a bare tree by alternating two pictures.',
      'A string on each side spins this little disk until the drawings on front and back seem to merge.',
      'A bird is on one face of my disk and an empty cage on the other. Twist the strings to put them together.',
      'Some early disks carried a riddle or poem split between the two faces.'],
    ['amber',
      'Baltic storms tossed this golden fossil resin onto the beach. Please check it for prehistoric passengers.',
      'An insect checked into my sticky tree resin millions of years ago. It still hasn’t checked out.',
      'Which gem can pick up a static charge when rubbed and started life oozing from a tree?',
      'The word “electricity” traces back to the Greek name for amber.'],
    ['greatwave',
      'Hokusai tucked Mount Fuji under my curling crest. There are three very nervous boats in this print.',
      'Return the Japanese woodblock print where a mountain looks tiny beside a claw of sea foam.',
      'The search party can see three boats and a snowy Mount Fuji. Which towering sea scene have they sailed into?',
      'Breaks in the title border reveal wear on the blocks used to print it.'],
    ['ammonite',
      'The fossil drawer needs the extinct sea creature whose shell curls like a ram’s horn.',
      'A geologist sent a spiral fossil covered in branching seams. Return this ancient relative of squid.',
      'I’m a spiral fossil with a squid in the family. Geologists use me to put a date on a rock.',
      'Each seam traces the place where a chamber wall met the shell.'],
    ['theremin',
      'Someone is making music by changing the distance between their hands and two antennas. Find the instrument.',
      'Play me without touching me. Wave one hand near a rod for pitch and the other near a loop for volume.',
      'My instrument has a loop and a rod instead of keys. Play it by moving your hands through the air.',
      'Its classic circuit mixes two radio frequencies to make an audible tone.'],
    ['cyanotype',
      'A fern sat on my paper in the sun. One rinse later, I had its pale portrait on Prussian blue.',
      'An engineer unrolled a plan in blue and white. Which photographic process gave blueprints their color?',
      'A botanist let seaweed make its own portrait on sun-sensitive paper. Find the blue printing process.',
      'Anna Atkins used this process to illustrate a book of algae in the 1840s.'],
    ['pigeonpost',
      'Our reporter at the yacht race tied the news to a bird. Find the delivery service that flew home.',
      'To send a reply, first carry the messenger away from its loft. Which postal service relies on homing birds?',
      'The courier has feathers and only knows one address. Send my note back to its home loft.',
      'Microfilm let a single bird carry many dispatches into besieged Paris.'],
    ['curling',
      'Someone slid a piece of Scottish granite toward rings on the ice. Send a team to sweep ahead of it.',
      'In my sport the house is a target, the stone is granite and the sweepers work on ice.',
      'The captain wants the hammer, the sweepers want brooms and everyone is standing on pebbled ice. Which sport?',
      'The last stone of an end is called the hammer.'],
    ['nautilus',
      'I live in the newest room of my spiral shell. The old rooms help me float. My eyes work like pinhole cameras.',
      'I want the living cephalopod with a pinhole eye, dozens of tentacles and a chambered shell.',
      'Look for a striped spiral swimmer. It moves into a new room each time it adds a chamber to its shell.',
      'Its dark upper shell and pale underside help it blend in from either direction.'],
    ['curiositycabinet',
      'My museum fits in a cupboard, except when the cupboard is a whole room. Look for an assortment of odd specimens.',
      'A guest asked for the Wunderkammer. Show them the collection of strange objects and natural wonders.',
      'A Renaissance collector has a room for shells, paintings and a suspicious unicorn horn. What was this collection called?',
      'Collectors sometimes displayed narwhal tusks as unicorn horns.'],
    ['jackalope',
      'A taxidermist attached antlers to a rabbit and a legend walked out of the shop. What do they call it?',
      'I’m the jackrabbit in the tall tale. Please check the hat rack for my antlers.',
      'My Wyoming hunting tag is valid on June 31. Find the mythical rabbit I’d need it for.',
      'Douglas, Wyoming, issues souvenir hunting tags for a date that never arrives.'],
    ['noctilucentcloud',
      'The ground is dark but a ripple of ice crystals high overhead still catches sunlight. Find the night-shining cloud.',
      'Which wispy sky visitor shines at twilight roughly eighty kilometers above the ground?',
      'These silvery ripples of high ice can glow on summer evenings long after the Sun disappears below the horizon.',
      'The high mesosphere gets especially cold in summer, helping ice crystals form.'],
    ['letterlocking',
      'A slit, a paper tab and a dab of sealing wax turned the written sheet into its own wrapper.',
      'I need a way to seal my correspondence using folds and cuts in the very page I wrote on.',
      'The envelope is missing because the writer folded the letter into its own secure parcel. Find the technique.',
      'Researchers virtually unfolded a sealed 1697 letter using X-rays.'],
    ['tideclock',
      'The Moon sets the pace for this coastal timepiece. One turn estimates the wait from high water to high water.',
      'My hand takes about twelve hours and twenty-five minutes to go round. At the top, the harbor is full.',
      'My seaside dial says high at twelve and low at six. Which clock did the harbor master leave behind?',
      'The dial approximates half a lunar day and works best with twice-daily tides.'],
    ['spirograph',
      'The pen fell out of the little toothed wheel. Find the toy that rolls loops inside a ring.',
      'A ballpoint is riding a gear around a plastic circle. Which drawing toy leaves lace behind it?',
      'The 1965 toy fair needs the drawing kit with gears, a pen and a ring of teeth.',
      'Changing the pen hole changes the pattern even with the same pair of gears.'],
    ['pulsar',
      'A spinning neutron star keeps time for travelers in space. Find the cosmic clock that broadcasts a beat.',
      'The radio telescope picked up a signal every 1.337 seconds. Which spinning star could be calling?',
      'I’m a dead star doing lighthouse duty. Your telescope gets a wink every time my beam sweeps past.',
      'The Pioneer plaques use fourteen of these stars to mark our neighborhood.'],
    ['fortunecookie',
      'I ordered a little folded wafer after dinner. My advice for tomorrow seems to be trapped inside it.',
      'A baker slipped a prediction into me while I was still warm. Please take the paper out before you bite.',
      'In 2005, 110 people won second prize in a lottery using numbers printed inside this dessert. Which one?',
      'A larger relative made in Kyoto gets its flavor from sesame and miso.'],
    ['dodo',
      'My closest living relative is a pigeon. I was a flightless bird from Mauritius and I’m very late for roll call.',
      'Which extinct island bird had relatives among pigeons and a home on Mauritius?',
      'A flightless cousin of the Nicobar pigeon left a head and foot at Oxford. Find the missing bird.',
      'Scans of the preserved head revealed tiny pieces of lead shot.'],
    ['hotair',
      'My aircraft’s envelope has a burner below it and a vent at the crown. Return it with the basket attached.',
      'In 1783, two people floated freely over Paris in a fabric craft lifted by heat. What did they ride?',
      'My passengers ride beneath a giant fabric envelope. Heat makes me rise. Open my top vent to come down.',
      'Each long strip of fabric in the envelope is called a gore.'],
    ['axolotl',
      'A resident of the Xochimilco canals can grow a replacement foot, toes and all. Find the amphibian.',
      'Please stop returning my missing legs. I can grow new ones. Look for the salamander with feathery gills.',
      'A Mexican salamander kept its feathery childhood gills well into adulthood. Where did it swim off to?',
      'The wild population survives in canals within Mexico City.'],
    ['astrolabe',
      'I tell time by the height of a star. Take my turning sky chart on a trip and pack a spare plate for each latitude.',
      'Find the old sky instrument with a sight on the back. I need to measure a star’s height to work out the hour.',
      'Someone packed the wrong latitude plate for my brass star finder. Which timekeeping instrument needs it?',
      'Some makers shaped the star pointers like hands, leaves or animal heads.'],
    ['q8216',
      'A mathematician borrowed pi, a physicist borrowed lambda and nobody returned omega. Which alphabet owns them?',
      'The inventory starts alpha, beta, gamma, delta. Which set of letters are we counting?',
      'Alpha checked in first and omega signed out last. Find the writing system they belong to.',
      'Its 24 letters run from alpha to omega. Pi is number 16.'],
    ['aurora',
      'A Roman goddess of dawn lent her name to the lights that shimmer above the poles.',
      'The polar sky borrowed my curtains. Oxygen makes them glow green down low and red higher up.',
      'Charged particles have turned the polar atmosphere into a light show. File the curtains under sky.',
      'Jupiter’s moon Io leaves a bright spot in the planet’s own aurora.'],
    ['orrery',
      'I keep a tiny solar system on the table. A set of gears tells each planet how fast to go.',
      'The planets are going round at different speeds on my desk. Find the model with the Sun at its center.',
      'Mercury has come off its gear and Saturn needs oil. Send the entire planetary model to the repair desk.',
      'The instrument takes its name from a customer, the fourth Earl of Orrery.'],
    ['bubblewrap',
      'An early IBM computer needs its plastic coat of tiny air cushions. Resist the urge to pop it.',
      'A sheet of sealed pockets arrived in the packing room and the staff are making it crackle one pinch at a time.',
      'I auditioned for wallpaper in 1957. Now I protect parcels until someone pops all my little air cushions.',
      'Some versions use plastic that also dissipates static electricity.'],
    ['chladni',
      'A loudspeaker, a flat plate and a pinch of sand walked into a lab. Find the geometric evidence.',
      'Play my metal plate with a bow. The sand draws a map of the bits that stand still.',
      'A violin maker scattered grains on a vibrating plate. Which patterns show where the wood barely moves?',
      'Change the pitch and grains can gather into an entirely new pattern.'],
    ['cardcatalog',
      'The librarian wants the little drawers where each book has a slip with its call number.',
      'Find the filing system that lets me look up an author on paper and then walk to the right library shelf.',
      'Before a search bar, readers flipped through alphabetized three-by-five slips in drawers. Find the library index.',
      'French catalogers once wrote book details on the backs of playing cards.'],
    ['labyrinth',
      'Find the floor design with a winding path and a Minotaur waiting at the center of the mosaic.',
      'Myth says Daedalus built this prison on Crete. Please send a spool of thread with the floor plan.',
      'My single winding path offers no shortcuts and no wrong turns. Ancient Crete put me on a coin.',
      'Roman mosaic makers could fit four winding sections around a single center.'],
    ['pantograph',
      'My linked rods form a parallelogram. Move the tracing point and my pencil reproduces the picture at a different scale.',
      'Trace a horse with one end of my hinged rods and a pencil at the other end draws a pony-sized copy.',
      'A mapmaker needs a mechanical arm that copies the outline of a country at half the size.',
      'A three-dimensional version can carve smaller copies of sculptures.'],
    ['cube',
      'I have six colorful faces and over 43 quintillion arrangements. Someone keeps twisting my story.',
      'I counted eight corners, twelve edges and six centers. Which twisting puzzle arrived scrambled?',
      'A Hungarian sculptor mixed up all six sides of a color puzzle in 1974. Find his invention.',
      'Counting a half turn as one move, every legal scramble takes at most twenty moves.'],
    ['zoetrope',
      'Return the animation machine with a ring of upright slits and a paper strip of drawings inside.',
      'Several people can watch a drawing dance at once. Each needs a different slit in the same spinning cylinder.',
      'A paper horse started running when I spun the drum and looked through the slots. Find the toy.',
      'Some versions replace the drawings with a series of posed sculptures.'],
    ['voyager',
      'Our interstellar guests need a turntable set to 16⅔ rpm. Which disc carries greetings from Earth?',
      'I left Earth in 1977 with whale sounds in my grooves and instructions for aliens on my cover.',
      'Who packed a gold-plated copper disc for each of two space probes? Find Earth’s outgoing voicemail.',
      'Its first picture is a circle so a listener can check the image proportions.'],
    ['pneumatictube',
      'An envelope left the desk in a capsule. Air pressure sent it whistling down a pipe.',
      'The hospital sent its samples through the walls in a sealed carrier. Find the air-powered delivery system.',
      'A bank teller put a capsule into a pipe. Lower pressure ahead sent it racing away. Find the missing transport.',
      'Paris used a network of these pipes for mail until 1984.'],
    ['luna',
      'A bat has taken the bait. Which silk moth can afford to lose a little tail instead of its head?',
      'A summer guest in a pale green coat has four eyespots and no dinner reservation. Which moth?',
      'I ate my last meal as a caterpillar. Now I wear pale green and let bats chase my tails.',
      'Some northern populations spend winter as pupae inside cocoons.'],
    ['pennyblack',
      'I need the unperforated British stamp with Victoria’s profile and two tiny corner letters. I have one penny.',
      'Find Britain’s first adhesive postage stamp. Queen Victoria is on it and the clerk needs scissors.',
      'A single penny prepaid this stamp’s journey on a half-ounce letter in 1840. Check the dark portrait.',
      'The two letters identify the stamp’s row and column on the sheet.'],
    ['discoball',
      'I turn one spotlight into hundreds of dancing dots. Check the ceiling for a globe of tiny mirrors.',
      'A spinning globe of tiny mirrors was already scattering light across dance floors in the 1890s. Find it.',
      'The floor is covered in moving spots of light. Which mirrored party ornament is hanging overhead?',
      'A 1927 silent film about Berlin captured one in a nightclub.'],
    ['magiclantern',
      'Put a glass picture into this lamp upside down and the audience sees it upright on the screen.',
      'The Victorian showman needs a light, a lens and a painted glass slide. Return his projector.',
      'I need the early projector that makes a painting on glass big enough to cover a wall.',
      'Sliding one painted pane over another could make a projected face move its eyes.'],
    ['lighthouse',
      'The keeper at Cordouan needs the stepped lens that sent light to the horizon in 1823.',
      'I put a lighthouse lens on a diet. My rings of stepped glass do the work of one very thick lens.',
      'Retrieve the grooved sheet from an overhead projector. Its rings focus light without the bulk of solid glass.',
      'Each ring bends light like one section of a thicker lens.'],
    ['balloonmail',
      'A postbag escaped besieged Paris in 1870. The wind chose where its enormous gasbag would land.',
      'The postman left by air in a basket under a balloon. Find the postal service he was running.',
      'Which mail delivery method floated letters out of Paris while the siege blocked roads?',
      'Some crews took homing pigeons along so replies could fly back into Paris.'],
    ['harmonograph',
      'One pendulum moves the page, another moves the pen. Together they signed the register with a figure eight.',
      'My drawings begin with wide loops and tighten as my pendulums lose energy. Which machine am I?',
      'Two swinging pendulums borrowed a pen and drew a nest of shrinking loops. Find the drawing machine.',
      'Changing the starting positions of the pendulums changes the drawing.'],
    ['moai',
      'Many of these volcanic stone figures face inland toward the communities on Easter Island. Identify them.',
      'We’re stone ancestors on Rapa Nui. Some of us once watched over the community through eyes of white coral.',
      'A red stone topknot rolled away from an ancestral figure on Rapa Nui. Which sculptures need checking?',
      'The reddish topknots on some figures came from a separate quarry.'],
    ['firefly',
      'I’m a beetle with a dating service in my abdomen. Watch the timing of my flashes.',
      'Follow the light down to the leaf litter. This future flashing beetle hunts snails before it can fly.',
      'The lantern in this beetle’s belly runs on a chemical called luciferin. Which insect needs no batteries?',
      'On some Malaysian riverbanks, whole groups flash in unison.'],
    ['jacquard',
      'My holes are instructions for weaving flowers into cloth. Which mechanism reads the cards above a loom?',
      'A portrait made of silk needed thousands of punched cards. Find the machine that guided the weaving.',
      'A loom needs a stack of punched cards to tell it which threads to lift. Find its pattern reader.',
      'Charles Babbage borrowed the idea of punched instructions for his Analytical Engine.'],
    ['coelacanth',
      'A market in Indonesia sold a fish with a three-lobed tail. Its relatives had caused a stir in South Africa in 1938.',
      'The museum knew my fish family from fossils. Then a fresh one of us turned up in a 1938 catch.',
      'Which lobe-finned fish carries an electric-field detector right in its snout?',
      'Two living species of this fish are known.'],
  ].map(([id, a, b, c, fact]) => ({id, texts:[a,b,c], fact}));
  const facts = new Map(slips.map(s => [s.id, s.fact]));
  const locations = [
    'Confiscated at the moon’s customs desk', 'Fished out of the office fountain',
    'Returned with an overdue atlas', 'Left at the annual ghost picnic',
    'Found in a taxidermist’s lunchbox', 'Recovered from a runaway suitcase',
    'Left on the last train to 1905', 'Found inside a borrowed telescope',
    'Delivered to the wrong century', 'Discovered in a very deep pocket',
    'Left in the library’s dumbwaiter', 'Returned by a penitent magpie',
    'Found under the curator’s hammock', 'Retrieved from a submarine’s glove box',
    'Forgotten at the invisible auction', 'Recovered from a pigeon’s safe deposit box',
    'Mailed from the bottom of a well', 'Left on the roof of a moving train',
    'Excavated from the staff fridge', 'Stashed in the mayor’s spare hat',
    'Rescued from a flooded map drawer', 'Returned by the book club’s oldest cat',
    'Found in a hollow dictionary', 'Left at the tiny planet convention',
    'Turned in by a sleepwalking librarian', 'Discovered backstage at the flea circus',
    'Bagged at the annual sock exchange', 'Found on the wrong side of a mirror',
    'Unpacked from a time capsule marked “Lunch”', 'Misplaced at the memory championships',
    'Recovered from the wishing well', 'Delivered by a very tired stork',
    'Smuggled into the wax museum', 'Found behind the museum’s only painting',
    'Left in the observatory’s coat check', 'Dropped by a nervous courier',
    'Found in the orchestra’s largest tuba', 'Spotted at the counter by a short giraffe',
    'Slipped under a locked door', 'Left on a weather balloon',
    'Recovered from a magician’s spare sleeve', 'Returned by tomorrow’s night clerk',
    'Rescued from a sunken post office', 'Delivered to a house made of stamps',
    'Found in the lion’s suggestion box', 'Abandoned in a borrowed hot tub',
    'Packed in a pirate’s carry-on', 'Left at the wrong end of a rainbow',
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
  // Anchor the first run to the ticket already issued on 31 December 2026.
  // Four trays of 15 keep an answer at least 16 days from its next appearance.
  // Every subject appears once as a target and twice as a decoy per 20-day run.
  const mod = (n, size) => ((n % size) + size) % size;
  function round(day) {
    const elapsed = day - 20818;
    const run = Math.floor(elapsed / 20);
    const cards = offset => {
      const slot = mod(elapsed + offset, 20);
      const tray = Math.floor(slot / 5);
      const batch = slips.slice(tray * 15, tray * 15 + 15);
      const order = run ? shuffle(batch, run * 4 + tray) : batch;
      const start = slot % 5 * 3;
      return order.slice(start, start + 3);
    };
    const clues = cards(0).map(({id, texts, fact}) => ({id, text:texts[mod(run, 3)], fact}));
    const choices = shuffle([...clues, ...cards(6), ...cards(13)].map(s => s.id), elapsed + 601);
    return {title: locations[mod(elapsed, locations.length)], clues, choices};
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
      const card = cards.get(id);
      img.src = window.OddWorldAtlas.localArt(card)?.src || card.image;
      return img;
    }
    function prompt() {
      progress.textContent = 'Clue ' + (index + 1) + ' of 3';
      clue.textContent = '“' + clues[index].text + '”';
      note.textContent = index
        ? '✓ ' + cards.get(clues[index - 1].id).title + ' · ' + clues[index - 1].fact
        : 'Match each clue to a picture below. You can try again.';
    }
    function closeTicket() {
      checkpoint.clear();
      progress.textContent = '3 of 3 returned';
      clue.textContent = 'Everything accounted for.';
      note.textContent = misses ? 'The clerk has quietly shredded the incorrect paperwork.' : 'A perfect ticket. The clerk almost smiled.';
      const receipt = el('div', 'lf-tray lf-receipt');
      for (const {id, fact} of clues) {
        const piece = el('div', 'lf-print');
        piece.append(photo(id), el('span', '', cards.get(id).title), el('p', 'lf-fact', fact));
        receipt.append(piece);
      }
      const actions = el('div', 'lf-actions');
      actions.append(button('View daily challenges', () => window.OddCounter.open('daily')));
      const wallet = window.OddEngine.state.wallet;
      const shift=WikiChallenges.goals('monthly',wallet.monthly.day).find(g=>g.key==='nightShift');
      if (wallet.monthly.nightShift?.includes(String(day))) {
        actions.append(button(shift.title+' · '+wallet.monthly.nightShift.length+'/'+shift.n,()=>window.OddCounter.open('monthly')));
      } else if ((wallet.monthly.nightShift?.length || 0) < shift.n) {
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
        note.textContent = 'Try again · ' + cards.get(id).title + ' · ' + facts.get(id);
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
