/* Odd Atlas · Act III. Registered by the Story Mode loader. */
(function () {
  "use strict";

  const chapters = [
  {
    "n": 25,
    "title": "One second on the house",
    "scene": "Her hand comes down on the far side of the glass. Once. Yours makes no sound at all.\n\nNell writes in the steam with her cuff. I HAVE BEEN IN THIS ROOM FOR THE LAST SECOND OF MY SHIFT.\n\nShe considers the sentence, rubs out LAST and writes LONGEST.\n\nYou set the piece of cake you saved on the sill, still folded in its paper. Nell taps the glass beside it twice. She has kept her fork.",
    "goal": "Give the glass a moment that a clock can really display. Enter the UTC time at the missing tick and set its companion clock to the same instant.",
    "sources": [
      {
        "label": "Leap second",
        "url": "https://en.wikipedia.org/wiki/Leap_second",
        "pin": "https://en.wikipedia.org/wiki/Special:PermanentLink/1389785462",
        "evidence": "The extra UTC second on the last day of 2005 read 23:59:60, between 23:59:59 on that day and 00:00:00 on 1 January. In Eastern Standard Time the same instant was still 31 December at 18:59:60."
      }
    ],
    "hints": [
      "Read the example about the turn from 2005 to 2006.",
      "A clock can display a seconds value above 59 on this particular tick. The other clock labels a different hour.",
      "Leave both dates on December 31. Set UTC to 23:59:60 and EST to 18:59:60."
    ],
    "ending": "A break in the glass admits Nell's voice for exactly one ordinary sentence. She uses it to ask if the vending machine still sells the orange crackers."
  },
  {
    "n": 26,
    "title": "The landing that keeps its number",
    "scene": "Stairs grow out of the floor where the clerk used to sit. No matter how high you go, Nell's mug stays level with your shoes.\n\nShe hums along for a while. ‘That's dreadful. I think I know the harmony.’",
    "goal": "Find the interval that makes the stairs sound endless. Build one stack using the fixed base. Then decide what the staircase actually did after one cycle.",
    "sources": [
      {
        "label": "Shepard tone",
        "url": "https://en.wikipedia.org/wiki/Shepard_tone",
        "pin": "https://en.wikipedia.org/wiki/Special:PermanentLink/1379256069",
        "evidence": "The changing layers of this illusion consist of sine tones spaced by octaves. The notes seem to keep climbing although the pattern returns to where it started; the article links the word ‘octaves’ to Octave."
      },
      {
        "label": "Octave",
        "url": "https://en.wikipedia.org/wiki/Octave",
        "pin": "https://en.wikipedia.org/wiki/Special:PermanentLink/1388585906",
        "evidence": "The higher note has twice the frequency of the lower. Moving up two octaves multiplies the frequency by four."
      }
    ],
    "hints": [
      "Follow the blue interval in the first paragraph. It has a frequency ratio.",
      "Start at 110 and apply that ratio twice. Listen or inspect the numbered step on the final frame.",
      "Choose octave, 220, 440. Both endpoint labels show the same landing."
    ],
    "ending": "The drawn stair folds flat. A real step remains behind the glass. Nell sets her empty mug on it. It stays."
  },
  {
    "n": 27,
    "title": "Dogs on the ceiling",
    "scene": "Two dogs made of pinholes live above Nell's desk. One of them has only one eye.\n\n‘My sister gave me those when I took nights. Told me a ceiling was a poor excuse for a sky.’\n\nNell asks which dog gets to lead when the lamps come on.",
    "goal": "Relight three ceiling pins under their constellation labels; follow the small dog's star to decide the order for the two dog lamps.",
    "sources": [
      {
        "label": "Winter Triangle",
        "url": "https://en.wikipedia.org/wiki/Winter_Triangle",
        "pin": "https://en.wikipedia.org/wiki/Special:PermanentLink/1380735085",
        "evidence": "The three vertices are Sirius in Canis Major, Betelgeuse in Orion and Procyon in Canis Minor. Procyon is an article link in both the lead and the table."
      },
      {
        "label": "Procyon",
        "url": "https://en.wikipedia.org/wiki/Procyon",
        "pin": "https://en.wikipedia.org/wiki/Special:PermanentLink/1381382189",
        "evidence": "The name refers to going before the dog; the dog in question is Sirius."
      }
    ],
    "hints": [
      "The Winter Triangle's star table puts constellations beside their stars.",
      "Click the star in Canis Minor. Its name puts it in a particular relationship with Sirius.",
      "Use Sirius, Betelgeuse and Procyon in socket order. Start the dog lights with Procyon and end with Sirius."
    ],
    "ending": "The small dog looks out into the corridor. The larger one looks in at Nell. She puts the missing eye back with the point of a pencil."
  },
  {
    "n": 28,
    "title": "A song with no speaker",
    "scene": "A paper curl squeezes underneath the staff glass. You hold it to your ear. Nothing.\n\nNell points to your eyes. In pencil, below a row of scratches, she has written: I had to show somebody I was here.",
    "goal": "Read the real history of a voice first preserved as a drawing. Match a writer and a reader to the correct years, then orient a torn trace.",
    "sources": [
      {
        "label": "Phonautograph",
        "url": "https://en.wikipedia.org/wiki/Phonautograph",
        "pin": "https://en.wikipedia.org/wiki/Special:PermanentLink/1388205638",
        "evidence": "A stylus inscribed vibrations in soot. The inventor intended the traces to be viewed. The 1860 singing trace of Au clair de la lune was made audible by modern researchers in 2008 using optical scans and computation."
      }
    ],
    "hints": [
      "Look for the song in the article and compare the date it was captured with the date it could be played.",
      "The eighteenth-century-looking trace needs two benches centuries apart; a bell leaves no line. The leftmost fragment starts at 1.",
      "Stylus and soot in 1860; optical scan and computing in 2008. Match P to Q to R."
    ],
    "ending": "The curve speaks in Nell's own voice for the first time without a countdown. ‘I'd forgotten how much I sound like my sister.’"
  },
  {
    "n": 29,
    "title": "The window before the photograph",
    "scene": "The next window has a sky on both sides. Inside, it is black. Outside, it is black. You can tell them apart because one has a thumbprint.\n\n‘The picture in the shop is lovely,’ Nell says. ‘I like that somebody had to find the film.’",
    "goal": "Rebuild the exchange that made the photograph possible. Listen for the magazine code and look up the length of the lens already on Anders's camera.",
    "sources": [
      {
        "label": "Earthrise",
        "url": "https://en.wikipedia.org/wiki/Earthrise",
        "pin": "https://en.wikipedia.org/wiki/Special:PermanentLink/1380950678",
        "evidence": "Bill Anders used a 250 mm lens on a modified Hasselblad when he photographed Earth over the lunar horizon. The film magazine was 70 mm wide. Those are different dimensions."
      },
      {
        "label": "Watch NASA Goddard · 03:59–04:16",
        "url": "https://www.youtube.com/watch?v=LHbFIieK-uo&t=239s",
        "pin": "https://svs.gsfc.nasa.gov/vis/a000000/a004500/a004593/G2018_Earthrise_Master_Output.en_US.srt",
        "evidence": "In the exterior-colour exchange, Lovell checks the rack and identifies magazine C 368. The number belongs to the film magazine; check the separate article for the lens."
      },
      {
        "label": "Read the NASA cockpit transcript",
        "url": "https://svs.gsfc.nasa.gov/vis/a000000/a004500/a004593/earthrise_in_4k_transcript.html",
        "pin": "https://svs.gsfc.nasa.gov/4593/",
        "evidence": "Anders asks Lovell to find exterior colour film. Between 04:11.885 and 04:15.322 Lovell calls the magazine C 368. This is the same clue as the video."
      }
    ],
    "hints": [
      "You need one fact from the cockpit and a different fact from Details in the article.",
      "Lovell reads a letter and three digits. The film's width is a decoy on the lens shelf.",
      "Use the exterior-colour magazine C 368 and the 250 mm lens."
    ],
    "ending": "You hang a picture of the two of you working on opposite sides. The sorter objects to the second subject. Nell inks both names straight onto the print."
  },
  {
    "n": 30,
    "title": "The edge she could see",
    "scene": "The room pulls back into a child's orrery. A painted eye on a wooden moon keeps staring at the middle.\n\nNell draws a little hand on the edge. ‘That's where I was waving from.’",
    "goal": "Keep the eye looking inward through one orbit. Then find the narrow extra view that many observations can recover.",
    "sources": [
      {
        "label": "Tidal locking",
        "url": "https://en.wikipedia.org/wiki/Tidal_locking",
        "pin": "https://en.wikipedia.org/wiki/Special:PermanentLink/1386821020",
        "evidence": "The Moon's rotation period matches its orbital period; the same general hemisphere faces Earth. The section links directly to Libration when discussing the narrow additional band that becomes visible."
      },
      {
        "label": "Libration",
        "url": "https://en.wikipedia.org/wiki/Libration",
        "pin": "https://en.wikipedia.org/wiki/Special:PermanentLink/1377412917",
        "evidence": "Over many observations one can see roughly 59 percent of the Moon from Earth, although only about half faces us at a given instant."
      }
    ],
    "hints": [
      "Imagine standing at each of the four stops looking back at the pin in the middle.",
      "Across many views, the visible territory is a little bigger than a hemisphere. The linked article gives a percentage.",
      "Use S–W–N–E, then choose 59 percent."
    ],
    "ending": "Her drawn hand appears. She holds up a piece of brown wax wrapped in a shopping list, and points to the spool-shaped package in your lost-property tray."
  },
  {
    "n": 31,
    "title": "The change on four",
    "scene": "‘I used to ring on Thursdays. They put me on the light bell because I couldn't count past four and breathe at the same time.’\n\nFour ropes hang through the false ceiling. For the first time, Nell knows more about a room than the room knows about her.",
    "goal": "Spell four strokes of plain hunt on the office bells. Fill the missing rows of Nell's practice card.",
    "sources": [
      {
        "label": "Change ringing",
        "url": "https://en.wikipedia.org/wiki/Change_ringing",
        "pin": "https://en.wikipedia.org/wiki/Special:PermanentLink/1384050258",
        "evidence": "Plain hunt changes the striking order. A bell works towards one end of a row, remains at the end for a second strike and then works back. ‘See also’ within this section links to Plain hunt."
      },
      {
        "label": "Plain hunt",
        "url": "https://en.wikipedia.org/wiki/Plain_hunt",
        "pin": "https://en.wikipedia.org/wiki/Special:PermanentLink/1314782091",
        "evidence": "Its eight-bell example begins by exchanging pairs of neighbours, then exchanges the interior neighbours on the next stroke while the two ends stay still. The same alternating rule works on four bells."
      }
    ],
    "hints": [
      "A bell needs an extra strike at the end before going back. Consult the worked example.",
      "After 2143, hold the two end ropes still and exchange the middle two. Switch between the two pairings.",
      "Select TWO. Build 2413, then 4231, then 4321."
    ],
    "ending": "Every bell catches except Nell's, which gives an undignified clunk. ‘That's mine all right.’ The last vibration loosens the end of the shopping list."
  },
  {
    "n": 32,
    "title": "The year in the coat cupboard",
    "scene": "The shopping list has two items. Tea. Little oranges. On the back somebody has kept a year's worth of suns.\n\nNell leans into the light as if it were coming through a kitchen window. ‘I missed August. Did it go all right?’",
    "goal": "Rebuild the conditions for a photograph that takes a year. From the surviving exposure cards, identify the one that would spoil it.",
    "sources": [
      {
        "label": "Analemma",
        "url": "https://en.wikipedia.org/wiki/Analemma",
        "pin": "https://en.wikipedia.org/wiki/Special:PermanentLink/1385409359",
        "evidence": "An Earth-based camera records this unequal figure eight when kept in the same location and orientation, taking exposures over the year at the same time without shifting them for daylight-saving time."
      }
    ],
    "hints": [
      "Read how the article says an analemma can be photographed. Three things stay consistent.",
      "Four slips say noon, but one noon describes a different instant on the standard clock.",
      "Keep the camera fixed and use one clock convention for a year. Pull C, the July slip."
    ],
    "ending": "A date and place uncurl inside the eyelet. ‘Saturday, in my kitchen. That's where I cut it.’ The lost-property parcel contains a recording Nell made herself."
  },
  {
    "n": 33,
    "title": "Directions for a stranger",
    "scene": "The sorter has no ears. It does have an instruction plate the size of a saucer.\n\n‘Suppose you were sending this to someone who'd never seen a record. Where would you draw the beginning?’ Nell puts her sandwich aside. It has a bite out of every corner.",
    "goal": "Build an instruction sleeve another room can decode. Calibrate a picture using the Voyager record cover as the manual.",
    "sources": [
      {
        "label": "Voyager Golden Record",
        "url": "https://en.wikipedia.org/wiki/Voyager_Golden_Record",
        "pin": "https://en.wikipedia.org/wiki/Special:PermanentLink/1388678919",
        "evidence": "The stylus starts at the outside. One turn takes 3.6 seconds. The cover uses a hydrogen transition for its time unit; the first encoded picture is a circle that lets a decoder test width against height."
      },
      {
        "label": "Hydrogen line",
        "url": "https://en.wikipedia.org/wiki/Hydrogen_line",
        "pin": "https://en.wikipedia.org/wiki/Special:PermanentLink/1389133036",
        "evidence": "Neutral hydrogen's characteristic line is commonly named for its approximately 21 cm wavelength. The transition provides a reference on the Voyager record cover."
      }
    ],
    "hints": [
      "Use the cover, where a sender left directions for an unfamiliar reader.",
      "The first picture is a shape that tells you whether width and height agree.",
      "Start at the rim; select hydrogen, then 3.6 s. Multiply width 12 by two thirds to make it 8."
    ],
    "ending": "A round hole opens at exactly the right scale for a peep through the glass. Nell shows you the label on the cylinder: LISTENING ROOM, SATURDAY AFTER CLOSE. Underneath, in different ink: PLAY IT FOR JO ON SUNDAY."
  },
  {
    "n": 34,
    "title": "Four dots in the register",
    "scene": "The machine still thinks that anything repeated is a duplicate. Nell slides you three order slips with little burnt dots.\n\n‘If repeating were the same as wasting time, the bell tower could shut up every Sunday.’",
    "goal": "Find the repeating mark that belongs to the first recognised pulsar. Keep it on file under its observer's name and its early nickname.",
    "sources": [
      {
        "label": "PSR B1919+21",
        "url": "https://en.wikipedia.org/wiki/PSR_B1919%2B21",
        "pin": "https://en.wikipedia.org/wiki/Special:PermanentLink/1380701333",
        "evidence": "Jocelyn Bell Burnell found the pulsing signal in 1967 while examining traces. Its period is roughly 1.337 seconds; the measured 1991 value cited by the article starts 1.337302. The team jokingly called it LGM-1."
      }
    ],
    "hints": [
      "In Discovery, find who studied the paper traces and how often the signal repeats.",
      "Identical first and last marks do not prove the middle gaps agree. Subtract neighbouring times.",
      "Take WHITE, 1.337 seconds; index it under Bell Burnell and LGM-1."
    ],
    "ending": "Now one signal can carry two labels. Nell makes a practice entry for herself: NIGHT SORTER and THURSDAY RINGER. She keeps looking at the second one."
  },
  {
    "n": 35,
    "title": "The place between the stars",
    "scene": "The machine lays two little rooms at your feet. In one stands Jo's kitchen table. In the other, a museum listening table worn shiny where people rest their elbows.\n\n‘My sister and I recorded the kitchen for the museum. We agreed they'd hear it there and we'd hear it at home. I checked it out and checked it in, and that was when the door went.’\n\nFor the first time Nell turns the glass over a full half turn by herself.",
    "goal": "Suspend two revolving rooms so each has a real place to turn about. Make a return seal that can keep both addresses.",
    "sources": [
      {
        "label": "Binary star",
        "url": "https://en.wikipedia.org/wiki/Binary_star",
        "pin": "https://en.wikipedia.org/wiki/Special:PermanentLink/1388829427",
        "evidence": "The two physically bound stars orbit their shared centre of mass, the barycenter. The term does not require equal masses."
      },
      {
        "label": "Barycenter",
        "url": "https://en.wikipedia.org/wiki/Barycenter",
        "pin": "https://en.wikipedia.org/wiki/Special:PermanentLink/1386475090",
        "evidence": "For two centres separated by d, the distance to the balance point measured from the first centre is d times the other body's mass divided by the sum of their masses."
      }
    ],
    "hints": [
      "Both bound stars move; find the name for the point they share.",
      "Check both products on the model rail. A heavier piece needs the shorter arm.",
      "Choose barycenter, tick 2. The 3×2 kitchen and 1×6 listening-room moments match. Give the longer arm to the listening room."
    ],
    "ending": "The stamp drops two leaf-shaped metal types in your palm. Its front reads KEEP THE THING. Its back reads KEEP THE WAY TO HEAR IT. Add the duplex seal to the always-available journal. Jo's message follows: if the original stays at the museum, bring the listening copy home; if the original comes home, leave the museum a listening copy. Nell agrees to both."
  },
  {
    "n": 36,
    "title": "Leave the door on the latch",
    "scene": "The wax is warm from sitting in your hand. A strip of paper falls off the cylinder. Jo has written PLEASE LEAVE IN THE PART WHERE I DROP THE SPOON.\n\n‘I nearly cut that part out,’ Nell says. There is now a handle on your side of the glass. On hers, there is a pencil mark where a handle ought to be.\n\n‘Before we pull it, tell me where I should go for breakfast.’",
    "goal": "File one thing under two addresses without cutting it into two. Use the three act records, decide where the physical cylinder will live, and let Nell open her own door.",
    "sources": [],
    "hints": [
      "Read the printed sentence or summary on each object in the journal, left to right.",
      "One earlier return had two address lines. The glass could reach two ends. The last stamp tells the difference between a thing and what it lets someone do.",
      "Select both addresses, both receipts, original and listening copy. Give one destination each; pass Nell the handle."
    ],
    "ending": "Nell opens the staff door from the inside. The register keeps a place for both addresses."
  }
];

  function el(tag, cls, value) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (value !== undefined) node.textContent = value;
    return node;
  }

  function installStyle() {
    if (document.getElementById("oa3-puzzles-style")) return;
    const style = el("style");
    style.id = "oa3-puzzles-style";
    style.textContent = [
      ".oa3work{--oa3-line:color-mix(in srgb,currentColor 25%,transparent);display:grid;gap:.85rem;min-width:0}",
      ".oa3work>*{margin:0}.oa3work button,.oa3work input,.oa3work select{font:inherit}",
      ".oa3work button,.oa3work select,.oa3work input:not([type=range]){min-height:44px;padding:.45em .7em;border:1px solid var(--oa3-line);border-radius:.4rem}",
      ".oa3work button{cursor:pointer;background:transparent;color:inherit}.oa3work button:focus-visible,.oa3work input:focus-visible,.oa3work select:focus-visible{outline:3px solid #5987dd;outline-offset:3px}",
      ".oa3work select,.oa3work input:not([type=range]){background:Canvas;color:CanvasText;max-width:100%}.oa3work .oa3primary{background:#eee6d1;color:#29231c;border-color:#b39a73;font-weight:700;justify-self:start}",
      ".oa3grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(12rem,100%),1fr));gap:.65rem}.oa3row{display:flex;gap:.55rem;align-items:center;flex-wrap:wrap}",
      ".oa3field{display:grid;gap:.3rem;font-size:.95em}.oa3rack{padding:.8rem;border:1px solid var(--oa3-line);border-radius:.5rem;display:grid;gap:.65rem}",
      ".oa3status{min-height:1.5em;font-size:.94em}.oa3chips{display:flex;gap:.4rem;list-style:none;padding:0;margin:0}.oa3chips li{border:1px solid var(--oa3-line);border-radius:.25rem;padding:.35em .65em;font:700 1.15em ui-monospace,monospace}",
      ".oa3orbit{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-template-areas:'. north .' 'west core east' '. south .';gap:.5rem;align-items:center;text-align:center}.oa3orbit .oa3field{min-width:0}.oa3core{grid-area:core;border:1px solid var(--oa3-line);border-radius:50%;aspect-ratio:1;display:grid;place-items:center;max-width:5rem;width:100%;justify-self:center}",
      ".oa3track{position:relative;height:2.1rem;background:linear-gradient(transparent 48%,var(--oa3-line) 48% 52%,transparent 52%);margin:.2em .5em}.oa3pulse{position:absolute;display:block;top:8%;height:84%;width:3px;background:currentColor}.oa3rack small{opacity:.85}",
      ".oa3frame{height:9rem;display:grid;place-items:center;overflow:hidden;border:1px dashed var(--oa3-line);border-radius:.4rem}.oa3ellipse{border:3px solid currentColor;border-radius:50%;height:4rem;box-sizing:border-box}",
      ".oa3work input[type=range]{width:100%;accent-color:#967735;min-height:44px}.oa3log{font:inherit;font-variant-numeric:tabular-nums}.oa3work [aria-pressed=true]{border:2px solid currentColor;font-weight:700}",
      "@media(max-width:400px){.oa3orbit{grid-template-columns:1fr 1fr;grid-template-areas:'north east' 'west south' 'core core'}.oa3core{aspect-ratio:auto;border-radius:.25rem;padding:.2rem}}"
    ].join("\n");
    document.head.append(style);
  }

  function bench(host, api, key, defaults) {
    installStyle();
    const box = el("section", "oa3work");
    const area = el("div","oa3work");
    const feedback = el("p","oa3status");
    feedback.setAttribute("role","status");
    box.append(area,feedback);
    host.append(box);
    const state = Object.assign({},defaults,(api.state || {})[key] || {});
    function save() {
      api.save(Object.assign({}, api.state || {}, { [key]: Object.assign({},state) }));
    }
    function fail(message) { feedback.textContent = message; }
    function button(parent,label,action,primary) {
      const b=el("button",primary?"oa3primary":"",label);
      b.type="button";
      b.addEventListener("click",action);
      parent.append(b);
      return b;
    }
    function select(parent,label,field,options,refresh) {
      const wrap=el("label","oa3field");
      wrap.append(el("span","",label));
      const control=el("select");
      control.append(new Option("Choose…",""));
      for (const value of options) {
        const pair=Array.isArray(value)?value:[value,value];
        control.append(new Option(pair[1],pair[0]));
      }
      control.value=state[field] || "";
      control.addEventListener("change",()=>{
        state[field]=control.value;
        feedback.textContent="";
        save();
        if(refresh) refresh();
      });
      wrap.append(control);
      parent.append(wrap);
      return wrap;
    }
    function grid(parent,cls) { const g=el("div",cls || "oa3grid");parent.append(g);return g; }
    function line(parent,value) { const p=el("p","",value);parent.append(p);return p; }
    return {area,feedback,state,save,fail,button,select,grid,line};
  }

  // Every control remains usable as text. Audio is an optional performance of a solved or draft row.
  function ring(notes) {
    const Audio=window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
      const ctx=new Audio();
      Promise.resolve(ctx.resume()).then(()=>{
        const now=ctx.currentTime+.025;
        notes.forEach((note,i)=>{
          const oscillator=ctx.createOscillator(), amp=ctx.createGain(), at=now+i*.24;
          oscillator.type="sine"; oscillator.frequency.value=[660,550,440,330][Number(note)-1];
          amp.gain.setValueAtTime(.0001,at);amp.gain.exponentialRampToValueAtTime(.12,at+.015);
          amp.gain.exponentialRampToValueAtTime(.0001,at+.32);
          oscillator.connect(amp);amp.connect(ctx.destination);oscillator.start(at);oscillator.stop(at+.35);
          if(i===notes.length-1)oscillator.onended=()=>ctx.close().catch(()=>{});
        });
      }).catch(()=>ctx.close().catch(()=>{}));
    } catch (_) { /* The visible ropes already carry the complete interaction. */ }
  }

  function setClock(host,api) {
    const w=bench(host,api,"oa3_clock",{});
    w.line(w.area,"The reel starts at 23:59:58 UTC on 31 December 2005. One stamp is missing between 23:59:59 and midnight. Restore it on both clocks.");
    const grid=w.grid(w.area);
    function dial(label,prefix,dates,hours) {
      const box=w.grid(grid,"oa3rack");box.append(el("strong","",label));
      w.select(box,"Date",prefix+"date",dates);
      w.select(box,"Hour",prefix+"hour",hours);
      w.select(box,"Minute",prefix+"min",["00","58","59"]);
      w.select(box,"Second",prefix+"sec",["00","58","59","60"]);
    }
    dial("UTC register","u",["31 Dec","1 Jan"],["00","18","23"]);
    dial("US Eastern Standard Time","e",["31 Dec","1 Jan"],["00","18","19","23"]);
    w.button(w.area,"Advance the reel",()=>{
      const s=w.state;
      if(s.udate!=="31 Dec" || s.uhour!=="23" || s.umin!=="59" || s.usec!=="60")return w.fail("The UTC reel still jumps over a real reading. Look up the 2005 example.");
      if(s.edate!=="31 Dec" || s.ehour!=="18" || s.emin!=="59" || s.esec!=="60")return w.fail("The UTC stamp fits. Set the Eastern dial to that same instant, keeping its local date.");
      api.done();
    },true);
  }

  function socketSky(host,api) {
    const w=bench(host,api,"oa3_constellations",{}), grid=w.grid(w.area);
    const list=["Betelgeuse","Procyon","Sirius","Vega"];
    for(const [id,label] of [["large","Canis Major"],["hunter","Orion"],["small","Canis Minor"]])w.select(grid,label,id,list);
    w.button(w.area,"Light the ceiling",()=>{
      if(w.state.large!=="Sirius" || w.state.hunter!=="Betelgeuse" || w.state.small!=="Procyon")return w.fail("A ceiling pin is under the wrong constellation. Consult the three vertices in the article.");
      api.done();
    },true);
  }

  function moonOrbit(host,api) {
    const w=bench(host,api,"oa3_orbit",{});w.line(w.area,"At every stop, point the painted eye toward the central pin. Directions stay fixed on screen.");
    const orbit=w.grid(w.area,"oa3orbit");orbit.append(el("span","oa3core","Earth"));
    for(const position of ["north","east","south","west"]){
      const field=w.select(orbit,position[0].toUpperCase()+position.slice(1)+" stop",position,["North","East","South","West"]);
      field.style.gridArea=position;
    }
    w.button(w.area,"Turn the orrery",()=>{
      const s=w.state;
      if([s.north,s.east,s.south,s.west].join()!=="South,West,North,East")return w.fail("At one of the stops the painted face looks away from Earth. Check the directions from the fixed frame.");
      api.done();
    },true);
  }

  function fixture(key,intro,fields,verb,warning) {
    return function(host,api) {
      const w=bench(host,api,key,{});
      if(intro)w.line(w.area,intro);
      const g=w.grid(w.area);
      for(const f of fields)w.select(g,f[0],f[1],f[2]);
      w.button(w.area,verb,()=>{
        if(!fields.every(f=>w.state[f[1]]===f[3])) return w.fail(warning);
        api.done();
      },true);
    };
  }

  function bells(host,api) {
    const gold=["2143","2413","4231","4321"];
    const w=bench(host,api,"oa3_bells",{index:0,row:"2143"});
    const s=w.state;
    w.line(w.area,"The training card starts 1234 → 2143. Adjacent ropes exchange positions. On marked outer-pair strokes, swap both pairs; on middle-pair strokes, swap the middle pair only.");
    const marker=w.line(w.area,"");const chips=el("ol","oa3chips");chips.setAttribute("aria-label","Current rope order");w.area.append(chips);
    const moves=w.grid(w.area,"oa3row");
    const log=w.line(w.area,"");log.classList.add("oa3log");
    function draw(){
      marker.textContent="Stroke "+(s.index+1)+" of 3 · "+(s.index===1?"outer pairs 1/2 and 3/4":"middle pair 2/3")+".";
      chips.replaceChildren();String(s.row).split("").forEach(n=>chips.append(el("li","",n)));
      log.textContent="Recorded rows: 1234 → "+gold.slice(0,s.index+1).join(" → ");
    }
    for(let i=0;i<3;i++)w.button(moves,"Swap positions "+(i+1)+" & "+(i+2),()=>{
      const v=s.row.split("");[v[i],v[i+1]]=[v[i+1],v[i]];s.row=v.join("");
      w.feedback.textContent="";w.save();draw();
    });
    const controls=w.grid(w.area,"oa3row");
    w.button(controls,"Hear this row",()=>ring(s.row.split("")));
    w.button(controls,"Reset this stroke",()=>{s.row=gold[s.index];w.save();w.feedback.textContent="";draw()});
    w.button(w.area,"Ring and record row",()=>{
      if(s.row!==gold[s.index+1])return w.fail("This row breaks the painted stroke. You can reset this stroke without losing the earlier rows.");
      if(s.index===2){api.done();return;}
      s.index++;s.row=gold[s.index];w.save();draw();w.feedback.textContent="Row recorded.";
    },true);draw();
  }

  function calibration(host,api) {
    const w=bench(host,api,"oa3_image",{});w.line(w.area,"The signal draws a 12-unit-wide, 8-unit-high test image. Height is locked. Consult the sender's cover to set the turn speed and identify what shape should appear.");
    const g=w.grid(w.area), preview=w.grid(w.area,"oa3frame"), shape=el("div","oa3ellipse");
    preview.setAttribute("aria-hidden","true");preview.append(shape);
    const summary=w.line(w.area,"");
    function draw(){
      const f={"1/2":.5,"2/3":2/3,"1":1,"3/2":1.5}[w.state.width]||1;
      shape.style.width=(12*.5*f)+"rem";
      summary.textContent="Readout: projected width "+(12*f)+" units, height 8 units.";
    }
    w.select(g,"Seconds per turn","speed",["1.8","3.6","7.2"]);
    w.select(g,"Width multiplier","width",["1/2","2/3","1","3/2"],draw);
    w.button(w.area,"Decode the test image",()=>{
      if(w.state.speed!=="3.6")return w.fail("The turn period does not match the cover's playback instructions.");
      if(w.state.width!=="2/3")return w.fail("The resulting proportions don't match the cover's first picture. Compare its width and height.");
      api.done();
    },true);draw();
  }

  function signalStrips(host,api) {
    const w=bench(host,api,"oa3_signals",{});w.line(w.area,"Three model signals, rounded to milliseconds. This is synthetic paper-tape data. Choose the trace whose consecutive gaps all match the historical period.");
    const strips=[["White",[0,1337,2674,4011]],["Blue",[0,1337,2537,4011]],["Striped",[0,1400,2800,4200]]];
    const cards=[];
    for(const [name,peaks] of strips) {
      const card=w.grid(w.area,"oa3rack");card.append(el("strong","",name+" strip"));
      const track=w.grid(card,"oa3track");track.setAttribute("aria-hidden","true");
      for(const peak of peaks){const p=el("i","oa3pulse");p.style.left=(peak/4200*98)+"%";track.append(p);}
      card.append(el("small","","Times in seconds · "+peaks.map(i=>(i/1000).toFixed(3)).join(" · ")));
      const b=w.button(card,"Select "+name,()=>{
        w.state.strip=name;w.save();cards.forEach(([nm,bt])=>bt.setAttribute("aria-pressed",String(nm===name)));
      });
      b.setAttribute("aria-pressed",String(w.state.strip===name));cards.push([name,b]);
    }
    w.button(w.area,"Check consecutive gaps",()=>{
      const trace=strips.find(([n])=>n===w.state.strip);if(!trace)return w.fail("Select a strip first.");
      const v=trace[1];w.feedback.textContent=trace[0]+" gaps in seconds: "+v.slice(1).map((n,i)=>((n-v[i])/1000).toFixed(3)).join(", ")+".";
    });
    w.button(w.area,"File the matching strip",()=>{
      if(w.state.strip!=="White")return w.fail("A regular strip can still have the wrong period. Compare all three gaps against the pulsar's period.");
      api.done();
    },true);
  }

  function balance(host,api) {
    const w=bench(host,api,"oa3_rail",{tick:4});
    w.line(w.area,"Kitchen sits at mark 0 with three mass units. Listening room sits at mark 8 with one. Both need to balance about one common point.");
    const input=el("input");input.type="range";input.min="0";input.max="8";input.step="1";input.value=w.state.tick;
    const wrap=el("label","oa3field");wrap.append(el("span","","Pivot position · measured from the kitchen"),input);w.area.append(wrap);
    const screen=w.line(w.area,"");
    function draw(){
      const n=Number(w.state.tick);screen.textContent="Mark "+n+" · Kitchen moment 3 × "+n+" = "+3*n+" · Listening room moment 1 × "+(8-n)+" = "+(8-n)+".";
      input.setAttribute("aria-valuetext","Mark "+n+", kitchen "+3*n+", listening room "+(8-n));
    }
    input.addEventListener("input",()=>{w.state.tick=Number(input.value);w.save();draw()});
    w.select(w.area,"Give the longer arm to","long",["Kitchen","Listening room"]);
    w.button(w.area,"Spin the two rooms",()=>{
      if(Number(w.state.tick)!==2 || w.state.long!=="Listening room")return w.fail("Balance the two products and check which room is farther from the pivot.");
      api.done();
    },true);draw();
  }

  const codas={
    kitchen:"The wax sleeve goes on Jo’s mantel between two chipped cups. At the museum, a listening button sits above a drawer card in Nell’s handwriting. Jo presses play. ‘Right there,’ says Nell. ‘That was the good spoon.’",
    museum:"The wax sleeve goes to the museum’s low listening table. At home, Jo turns on the kitchen radio to hear her copy. A child at the museum asks Nell which part is music. ‘Wait for the spoon,’ she says."
  };
  const latch=" Nell fits the handle from inside and opens the door herself. She takes the saved cake from the sill and eases the paper off the icing with her fork. ‘A corner piece. You remembered.’ She eats it standing in the open doorway, one shoe on either side. The sorter prints a second return slip for tomorrow.";

  function deliver(host,api) {
    const w=bench(host,api,"oa3_delivery",{original:"",copy:"",stage:"route",kitchen:false,museum:false});
    const s=w.state,places=[["kitchen","Jo’s kitchen"],["museum","Museum listening room"]];
    function draw(){
      w.area.replaceChildren();
      if(s.stage==="route"){
        w.line(w.area,"Jo and Nell have agreed to either home for the wax. Both rooms will be able to hear the recording. Your choice determines which room will keep the physical cylinder.");
        const g=w.grid(w.area);
        w.select(g,"Send the original cylinder to","original",places);
        w.select(g,"Send the listening copy to","copy",places);
        w.button(w.area,"Send both parcels",()=>{
          if(!s.original || !s.copy)return w.fail("Address both parcels before sending.");
          if(s.original===s.copy)return w.fail("Both parcels went to the same room. The second address is still waiting.");
          s.stage="receipt";s.kitchen=false;s.museum=false;w.save();w.feedback.textContent="";draw();
        },true);return;
      }
      w.line(w.area,"Two envelopes return to the glass. Each room must confirm its own parcel.");
      const row=w.grid(w.area,"oa3row");
      for(const [key,label] of places) {
        const b=w.button(row,s[key]?label+" ✓":"Open "+label+" receipt",()=>{
          s[key]=true;w.save();draw();w.feedback.textContent=label+" received the "+(s.original===key?"original wax cylinder.":"listening copy.");
        });
        b.disabled=!!s[key];
      }
      w.button(w.area,"Change parcel addresses",()=>{s.stage="route";s.kitchen=false;s.museum=false;w.save();w.feedback.textContent="";draw()});
      w.button(w.area,"Pass Nell the handle",()=>{
        if(!s.kitchen || !s.museum)return w.fail("One of the two receipts is still unopened.");
        api.chooseEnding(s.original,codas[s.original]+latch);
        api.done();
      },true);
    }
    draw();
  }

  const choices=(prompt,options,correct)=>({prompt,choices:options,correct});
  const answer=(prompt,options)=>({prompt,answers:options});
  const order=(prompt,items,sequence)=>({prompt,items,order:sequence});
  const custom=(prompt,fn,bonus=false)=>({prompt,custom:fn,bonus});

  const tasks={
    25:[custom("Restore the two time stamps.",setClock)],
    26:[
      answer("Read the definition of a Shepard tone. Follow its linked musical interval. What interval separates adjacent layers?",["octave","an octave","octaves","8ve"]),
      custom("Rebuild the spectral staircase.",fixture("oa3_stairs","The base lamp is locked at 110 Hz. Fit the next two successive layers above it. Use the frequency rule on the linked Octave page.",[
        ["Middle lamp, Hz","middle",["165","220","330","440"],"220"],["Upper lamp, Hz","upper",["165","220","330","440"],"440"]
      ],"Turn the twelve-notch handle","The pitch intervals do not match. Apply the same frequency ratio from bottom to top.")),
      choices("The wheel turns once. The first step is stamped 12. The final step is also stamped 12. What did the staircase do?",["Climbed a floor","Dropped a floor","Returned to its landing"],"Returned to its landing")
    ],
    27:[
      custom("Fit three named stars under their constellation labels.",socketSky,true),
      order("Follow the star in Canis Minor to its article. Use the meaning of its name to arrange the two dog lights, first to last.",["Sirius","Procyon"],["Procyon","Sirius"])
    ],
    28:[
      custom("Pair the two machines with their moments in the singing trace's history.",fixture("oa3_spool","The RECORD bench captured a real sung tune. Many years later, a different bench made that trace audible. Consult the Phonautograph article.",[
        ["Record bench tool","record",["Scanning head and computer","Soot-coated surface and stylus","Handbell alone"],"Soot-coated surface and stylus"],
        ["Record year","when",["1860","1877","2008"],"1860"],
        ["Recover bench tool","recover",["Scanning head and computer","Soot-coated surface and stylus","Handbell alone"],"Scanning head and computer"],
        ["First successful playback year","hear",["1860","1877","2008"],"2008"]
      ],"Connect the benches","A date or tool is on the wrong bench. Check when this singing trace was captured and when researchers recovered its sound.")),
      order("Now splice Nell's fictional trace. It begins at height 1. Each fragment keeps its printed orientation. Adjacent ends must have the same height.",["Q · 2 → 5 → 3","R · 3 → 2 → 0","P · 1 → 4 → 2"],["P · 1 → 4 → 2","Q · 2 → 5 → 3","R · 3 → 2 → 0"])
    ],
    29:[
      answer("Open NASA Goddard’s clip at 03:59, or use the radio transcript in Sources. By 04:16, Lovell calls out the magazine he is searching for. Enter the letter and all three digits.",["C368","C 368","C-368","C 3 6 8"]),
      choices("The article's Details section describes the lens Anders was already using. Set its focal length. One of the numbers on the shelf is actually film width.",["70 mm","80 mm","250 mm"],"250 mm")
    ],
    30:[
      custom("Turn the moon to look inwards at all four stops.",moonOrbit,true),
      choices("From Tidal locking, follow the linked wobble in the Earth's Moon subsection. Roughly how much of the lunar surface can be seen from Earth over many observations?",["50%","59%","75%","100%"],"59%")
    ],
    31:[
      choices("Open Change ringing and follow its Plain hunt link. As a bell reaches an end, how many consecutive strikes does it sound in that position before turning back?",["One","Two","Three"],"Two"),
      custom("Ring four bells through Nell's three missing strokes.",bells)
    ],
    32:[
      custom("Program the pocket solar theatre to photograph Earth's analemma.",fixture("oa3_suns","Read the article's photography instructions. The theatre simulates a whole year at the press of a button.",[
        ["Camera","camera",["Fixed location and orientation","Turn to follow the Sun"],"Fixed location and orientation"],
        ["Clock convention","clock",["Follow daylight saving","Fixed standard time"],"Fixed standard time"],
        ["Observation span","span",["One year","One day"],"One year"]
      ],"Load the exposures","The positions will not form a single year-long trace. Check what the camera and the clock must hold fixed.")),
      choices("All four slips show noon from camera A. Remove the one that was exposed at a different hour on the standard clock.",["A · Jan 12 · 12:00 standard","B · Apr 12 · 12:00 standard","C · Jul 12 · 12:00 daylight time, one hour ahead","D · Oct 12 · 12:00 standard"],"C · Jul 12 · 12:00 daylight time, one hour ahead")
    ],
    33:[
      custom("Read the Voyager cover to build the instruction sleeve.",fixture("oa3_sleeve","This is a calibration model of the Voyager cover. Nell's kitchen recording is a different object.",[
        ["Start the stylus at","edge",["Centre","Rim"],"Rim"],
        ["Element providing the time reference","element",["Carbon","Gold","Hydrogen"],"Hydrogen"]
      ],"Engrave the sleeve","A stranger would start the record incorrectly or use the wrong clock. Check the cover's diagrams."),true),
      custom("Calibrate the first transmitted image.",calibration)
    ],
    34:[
      answer("Find the historical period in Discovery. Enter the value in seconds, rounded to three decimal places.",["1.337","1.337 s","1.337 seconds"]),
      custom("Read the three paper-tape signals.",signalStrips),
      answer("The register asks for the observer who first noticed the trace. Enter her name or surname.",["Jocelyn Bell Burnell","Bell Burnell","Jocelyn Bell","Dame Jocelyn Bell Burnell","Bell"]),
      answer("Find the team's early joking nickname in the same Discovery section. Enter the nickname or its short form.",["LGM-1","LGM1","LGM 1","little green men 1","little green men one"])
    ],
    35:[
      answer("Find the astronomical term for the shared centre around which a bound pair turns.",["barycenter","barycentre","the barycenter","the barycentre"]),
      custom("Balance the two rooms about one point.",balance)
    ],
    36:[
      custom("Read the three act records and set the return rules.",fixture("oa3_register","Journal I · The original ticket gave one item two destination lines. Today’s lines read Kitchen and Listening Room. Journal II · The glass contact seal shows a working outbound arrow and a return receipt at each end. Journal III · The duplex stamp reads KEEP THE THING / KEEP THE WAY TO HEAR IT.",[
        ["Address lines to keep","address",["One","Both"],"Both"],
        ["Receipts to require","receipts",["First to answer","Both"],"Both"],
        ["Contents of the two parcels","contents",["Split the original","Two claimed originals","Original and listening copy"],"Original and listening copy"]
      ],"Latch the register","At least one switch conflicts with its act record. Read the ticket, the contact seal, then the two faces of the final stamp."),true),
      custom("Send the last return and give Nell the handle.",deliver)
    ]
  };
  for (const chapter of chapters) chapter.steps=tasks[chapter.n];
  (window.OACampaignChapters ||= []).push(...chapters);
})();

