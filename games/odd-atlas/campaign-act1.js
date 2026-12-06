(function () {
  'use strict';
  const q = (prompt, choices, correct) => ({ prompt, choices, correct });
  const word = (prompt, answers) => ({ prompt, answers });
  const ordering = (prompt, items, order) => ({ prompt, items, order });
  const custom = (prompt, render) => ({ prompt, custom: render });
  function node(tag, text, className) {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (className) el.className = className;
    return el;
  }
  function btn(text, action, label) {
    const e = node('button', text, 'oa1-button');
    e.type = 'button';
    if (label) e.setAttribute('aria-label', label);
    e.addEventListener('click', action);
    return e;
  }
  function field(host) {
    host.replaceChildren();
    if (!document.getElementById('oa1-widgets-style')) {
      const css = node('style');
      css.id = 'oa1-widgets-style';
      css.textContent = `
      .oa1-widget{padding:clamp(.65rem,2vw,1.1rem);border:1px solid #77715f;border-radius:10px;background:#272825;color:#f3efe3;max-width:34rem;margin:.6rem 0;font:inherit}
      .oa1-widget p{color:inherit;line-height:1.45;margin:.4rem 0 .7rem}.oa1-actions{display:flex;gap:.45rem;flex-wrap:wrap;margin:.6rem 0}
      .oa1-widget .oa1-button{background:#393d37;color:#fff9e8;border:1px solid #9f9c83;border-radius:6px;padding:.55rem .7rem;min-height:44px;height:auto;cursor:pointer;line-height:1.3;font:inherit}
      .oa1-widget .oa1-button:focus-visible{outline:3px solid #ffda79;outline-offset:1px}.oa1-widget .oa1-button:disabled{opacity:.5;cursor:default}
      .oa1-widget .oa1-button[aria-pressed=true]{border:2px solid #ffe7a4;background:#624e37}
      .oa1-grid{display:grid;gap:3px;margin:.55rem 0;width:100%;max-width:27rem}
      .oa1-grid .oa1-button,.oa1-cell{min-width:0;text-align:center;display:grid;place-items:center;min-height:38px;border-radius:4px;font-weight:650;padding:.2rem}
      .oa1-cell{background:#464b48;border:1px solid #747973}.oa1-blank{background:#30332f;color:#aaa;border:1px dashed #60655e}
      .oa1-widget .oa1-lamp{background:#171818;border-radius:8px;text-align:center;padding:1rem;min-height:100px}.oa1-lamp.lit{background:#4e4933}
      .oa1-lamp .oa1-button{display:block;margin:auto;border-radius:1.3rem;background:#f5e8bd;color:#28271f}
      .oa1-cord{display:block;width:2px;height:48px;background:#ddd0a9;margin:auto}.oa1-live{padding:.25rem 0;color:#ffdfad;min-height:1.5em}
      .oa1-disc{display:grid;grid-template-columns:repeat(6,1fr);gap:.2rem;font-family:monospace;letter-spacing:.03em}
      .oa1-disc b{background:#e7dfc9;color:#27261e;padding:.5rem .1rem;text-align:center}
      `;
      (document.head || document.documentElement).append(css);
    }
    const root = node('section', undefined, 'oa1-widget');
    host.append(root);
    return root;
  }
  function para(root, text) { const p = node('p', text); root.append(p); return p; }
  function actions(root) { const e = node('div', undefined, 'oa1-actions'); root.append(e); return e; }
  function live(root) { const e=node('div', '', 'oa1-live');e.setAttribute('role','status');root.append(e);return e; }
  function selected(button, yes) { button.setAttribute('aria-pressed', yes ? 'true' : 'false'); }
  function grid(root, size) { const g=node('div', undefined,'oa1-grid');g.style.gridTemplateColumns='repeat('+size+', minmax(0,1fr))';root.append(g);return g; }
  function boardCells(root, rows) {
    const g=grid(root,rows[0].length);
    rows.forEach((row,y)=>[...row].forEach((char,x)=>{const cell=node('span',char,'oa1-cell');cell.setAttribute('aria-label','Row '+(y+1)+', column '+(x+1)+': '+char);g.append(cell)}));
  }
  function opening(host, api) {
    let lit=Boolean(api.state && api.state.lit);
    function render() {
      const r=field(host),lamp=node('div',undefined,'oa1-lamp'+(lit?' lit':''));
      r.append(lamp);lamp.append(node('span',undefined,'oa1-cord'));
      if (!lit) lamp.append(btn('Pull',()=>{lit=true;api.save({lit});render()},'Pull the lamp cord'));
      else {para(lamp,'A blue-rimmed enamel mug casts a crescent shadow across the counter.');lamp.append(btn('Lift the mug',api.done))}
    }
    render();
  }
  function shutter(host,api) {
    const r=field(host), status=live(r);para(r,'The gallery keypad, viewed from the front. First select the real position of the projected dot, then the stripe.');
    const raw=Array.isArray(api.state?.marks)?api.state.marks:[], marks=raw[0]==='P'?['P']:[];
    function redraw(){status.textContent=marks.length?'Dot registered at P. Now select the stripe.':'Select the dot position.'}
    const g=grid(r,3);['R','I','M','T','A','P'].forEach((letter,i)=>g.append(btn(letter,()=>{
      if(letter===(marks.length?'I':'P')){if(marks.length)api.done();else{marks.push('P');api.save({marks});redraw()}}
      else status.textContent='That shutter shows empty glass. Check both axes from the gallery side.';
    },'Row '+(1+Math.floor(i/3))+', column '+(1+i%3)+', '+letter)));redraw();
  }
  function exposure(host,api) {
    let phase=Math.max(0,Math.min(2,Number(api.state?.phase)||0)),cells=Array.isArray(api.state?.cells)?[...api.state.cells]:[];
    const target=[1,3,5],letters=['F','R','A','I','M','M'];
    function render(msg){
      const r=field(host);para(r,'Mask coverage: row 1 column 2; row 2 columns 1 and 3. Letters stay fixed in the frame.');
      const g=grid(r,3);letters.forEach((letter,i)=>{const covered=target.includes(i), tone=phase===2?(covered?'pale':'blue'):(covered?'covered':'open');
        if(phase===2){const b=btn(letter+' · '+tone,()=>{if(i!==target[cells.length])return render('Read the pale cells one row at a time, from left to right.');cells.push(i);api.save({phase,cells});if(cells.length===3)api.done();else render('Registered '+letters[i]+'.')});selected(b,cells.includes(i));g.append(b)}
        else g.append(node('span',letter+' · '+tone,'oa1-cell'))});
      if(phase===0)r.append(btn('Expose the frame',()=>{phase=1;api.save({phase,cells});render('The exposed sheet is ready to wash.')}));
      if(phase===1)r.append(btn('Water-rinse the print',()=>{phase=2;api.save({phase,cells});render('The protected silhouette appears.')}));
      const s=live(r);s.textContent=msg||(phase===2?'Read the instruction by choosing three pale cells in reading order.':'');
    }render();
  }
  const freightRows=['AA..CH','...GCH','XX.GB.','F..EB.','F.IEDD','F.I...'];
  function piecesFrom(rows){
    const byName={};rows.forEach((row,y)=>[...row].forEach((id,x)=>{if(id!=='.')(byName[id] ||= []).push([x,y])}));return byName;
  }
  const freightPieces=piecesFrom(freightRows);
  function slid(rows,id,delta){
    if(!Number.isInteger(delta)||!delta)return null;
    const pieces=piecesFrom(rows),cells=pieces[id];if(!cells)return null;
    const horizontal=cells[0][1]===cells[1][1], path=rows.map(s=>s.split(''));
    cells.forEach(([x,y])=>{path[y][x]='.'});
    let moved=cells;
    for(let step=0;step<Math.abs(delta);step++){
      moved=moved.map(([x,y])=>[x+(horizontal?Math.sign(delta):0),y+(horizontal?0:Math.sign(delta))]);
      if(moved.some(([x,y])=>path[y]?.[x]!=='.'))return null;
    }
    moved.forEach(([x,y])=>{path[y][x]=id});return path.map(row=>row.join(''));
  }
  function freight(host,api){
    let moves=Array.isArray(api.state?.moves)?api.state.moves:[], board=freightRows.slice(), piece=Object.hasOwn(freightPieces,api.state?.piece)?api.state.piece:'X';
    const replay=[];for(const m of moves){if(!Array.isArray(m))break;const next=slid(board,m[0],m[1]);if(!next)break;board=next;replay.push(m)}moves=replay;
    let open=Boolean(api.state?.open && board[2].endsWith('XX'));
    function save(){api.save({moves,piece,open})}
    function render(msg){
      const r=field(host);para(r,'X exits on the right of row 3. Select any occupied square, then move that piece along its rail.');
      const g=grid(r,6), pcs=piecesFrom(board);
      board.forEach((row,y)=>[...row].forEach((id,x)=>{if(id==='.'){g.append(node('span','·','oa1-cell oa1-blank'));return}
        const b=btn(id,()=>{piece=id;save();render('Selected '+id+'.')},'Row '+(y+1)+', column '+(x+1)+', piece '+id);selected(b,piece===id);g.append(b)}));
      const p=pcs[piece], horizon=p[0][1]===p[1][1];para(r,'Selected '+piece+' at row '+(p[0][1]+1)+', column '+(p[0][0]+1)+', length '+p.length+'.');
      const a=actions(r);for(const sign of [-1,1])for(let n=1;n<=5;n++){const next=slid(board,piece,n*sign);if(!next)break;a.append(btn((horizon?(sign<0?'Left':'Right'):(sign<0?'Up':'Down'))+' '+n,()=>{moves=[...moves,[piece,n*sign]];board=next;open=false;save();render('Moved '+piece+'.')}))}
      const history=actions(r);if(moves.length)history.append(btn('Undo last slide',()=>{moves=moves.slice(0,-1);board=moves.reduce((b,[i,d])=>slid(b,i,d),freightRows);open=false;save();render()}));
      if(moves.length)history.append(btn('Reset puzzle',()=>{moves=[];board=freightRows.slice();piece='X';open=false;save();render()}));
      if(board[2].endsWith('XX')){if(!open)r.append(btn('Open tail flap',()=>{open=true;save();render('The flap opens.')}));else{para(r,'Under the flap the tail tag reads 42.');r.append(btn('Inspect the tail tag',api.done))}}
      const s=live(r);s.textContent=msg||'';
    }render();
  }
  function combine(host,api) {
    const r=field(host);para(r,'Turn the replica disk to study each side, or register both at once.');
    const view=node('div',undefined,'oa1-disc');r.append(view);const controls=actions(r),feedback=live(r);let result;
    function show(mode){
      const chars=mode==='Front'?'T·A·U·':mode==='Back'?'·E·C·P':'TEACUP';
      view.replaceChildren(...[...chars].map(ch=>node('b',ch)));
      view.setAttribute('aria-label',mode+' positions: '+[...chars].map(x=>x==='·'?'blank':x).join(', '));
      result.hidden=mode!=='Combine';feedback.textContent=mode==='Combine'?'Both impressions align.':'One side is visible.';
      api.save({mode});
    }
    ['Front','Back','Combine'].forEach(m=>controls.append(btn(m,()=>show(m))));
    result=btn('Read the combined strip',api.done);r.append(result);show(api.state?.mode||'Front');
  }
  function layers(host,api){
    let older=Boolean(api.state?.older), unfolded=Boolean(api.state?.unfolded);
    function render(){const r=field(host);para(r,'An inspection slip has two layers and a folded right edge. The rim tracing is visible only when the earlier lettering is isolated.');
      const a=actions(r);for(const [show,label]of [[false,'Current layer'],[true,'Earlier layer']]){const b=btn(label,()=>{older=show;api.save({older,unfolded});render()});selected(b,show===older);a.append(b)}
      boardCells(r,[older?(unfolded?'WEIGHT':'WEIGH'):(unfolded?'SINGLE':'SINGL')]);if(older)para(r,'A crescent chip lines up exactly with the mug.');
      if(!unfolded)r.append(btn('Unfold the right edge',()=>{unfolded=true;api.save({older,unfolded});render()}));
      if(older&&unfolded)r.append(btn('Record the earlier lettering',api.done));}render();
  }
  function dispatch(host,api){
    const r=field(host);para(r,'One mug sits on the carriage. Two catalogue copies fit under its retaining clip.');
    const rows=[['PRINT ROOM','WEIGHT'],['BREAK ROOM','TEACUP']], complete=new Set((api.state?.seated||[]).filter(x=>x===0||x===1)), lamps=[];
    const send=btn('Send both upstairs',()=>{if(complete.size===2)api.done()});const s=live(r);
    function paint(){lamps.forEach((b,i)=>{b.textContent=rows[i].join(' / ')+' · '+(complete.has(i)?'seated':'insert');selected(b,complete.has(i))});send.disabled=complete.size!==2}
    rows.forEach((row,i)=>{const b=btn('',()=>{complete.has(i)?complete.delete(i):complete.add(i);api.save({seated:[...complete]});paint();s.textContent=complete.size+' of 2 catalogue copies seated.'});lamps.push(b);r.append(b)});r.append(send);paint();
  }
  const story = [
  {
    "n": 1,
    "title": "One More Click",
    "scene": "Something hard catches under your shoe. In the dark there’s just a white porcelain bead, the size of a pea.",
    "goal": "Get one stubborn reading lamp on. Lift the mug when you can see it.",
    "sources": [],
    "hints": [
      "Touch the thing you can see.",
      "The bead is on a cord.",
      "Use Pull, then Lift."
    ],
    "ending": "The mug lifts. The staff bell does not ring. Under your badge it says TEMPORARY NIGHT SORTER. Someone crossed out LOST PROPERTY and pencilled DEAD-LETTER OFFICE underneath. A square opens in the counter and the machine prints an intake form."
  },
  {
    "n": 2,
    "title": "Three Sheets",
    "scene": "The form has one field marked HOME and one field marked COPY. Two sheets come out of the machine. A third has a greasy black face. Somebody trimmed one corner so you can feel which side is up. The return slot has teeth marks in it.",
    "goal": "Make a legible office copy of the mug’s intake mark; keep both sheets.",
    "sources": [
      {
        "label": "Carbon paper",
        "url": "https://en.wikipedia.org/wiki/Carbon_paper",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1387521132",
        "evidence": "Lead; History. The original form used a pigment coating on one side. Writing pressure makes an additional impression while the original is written."
      }
    ],
    "hints": [
      "The first part of the article describes the historical coating.",
      "Only the face touching the file copy can leave pigment on it.",
      "Set 1; put the coated face down between the two forms. Press on the chipped side (west), then pick the copy with the crescent."
    ],
    "ending": "The machine inhales the original. For a moment the copy shows two punched boxes under HOME. Ink rolls across one box and covers it."
  },
  {
    "n": 3,
    "title": "The Corners Know",
    "scene": "The next drawer belongs to the print gallery. There are two small stamps in mounts and a filing square the size of a chessboard. The guard’s note says to keep the top edge up. On the back: ‘Yes, even when the Queen is looking the wrong way.’ The drawer is locked on a year.",
    "goal": "Reconstruct the museum’s stamp mount using a pair of real printing conventions.",
    "sources": [
      {
        "label": "Penny Black",
        "url": "https://en.wikipedia.org/wiki/Penny_Black",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1375925358",
        "evidence": "Infobox (Date of issue); Design; Issue. The infobox starts the issue on 1 May 1840. Bottom letters track position in a 20-row, 12-column sheet. Design gives AA and TL as opposite corners. Issue links to the successor, Penny Red."
      },
      {
        "label": "Penny Red",
        "url": "https://en.wikipedia.org/wiki/Penny_Red",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1319280134",
        "evidence": "Plate numbers. For the 1864 design, corner letters repeat at the top in reverse order. The plate number appears on both sides."
      }
    ],
    "hints": [
      "Read the starting year of the black stamp’s infobox and follow the link to the red successor.",
      "Find the paragraph where an engraved plate number enters the margins. How are lower and upper letters related?",
      "1840, then 1864. The top reads CB, so file BC at row two, column three."
    ],
    "ending": "A print-room label slides out. It belongs to something with a blue rim. The machine files it face down before you can reach it."
  },
  {
    "n": 4,
    "title": "The Pest in the Gutter",
    "scene": "Five leaves of the operating manual have slid down behind a radiator. A silverfish has eaten all the page numbers. It hasn’t touched the tiny words at the feet of the pages. The last sheet, whichever it is, smells like toast.",
    "goal": "Bind five loose leaves and lift their brass registration tabs in order.",
    "sources": [
      {
        "label": "Catchword",
        "url": "https://en.wikipedia.org/wiki/Catchword",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1371099650",
        "evidence": "Lead. A historical binder could order leaves by matching a word at the foot of one page to the opening word on the next."
      }
    ],
    "hints": [
      "The spine names the article. Look for who used the mark and which part of the following leaf it predicts.",
      "Begin at Glass. A word at the bottom becomes the opening of the next sheet.",
      "Bind Glass, Open, Fold, Ring, End. Lift the tabs in that order to spell SHIFT."
    ],
    "ending": "The opened manual calls the machine a ‘single-residence sorter’. Below that someone has neatly written: ‘Since when?’"
  },
  {
    "n": 5,
    "title": "A Room as Small as Your Eye",
    "scene": "You can see the gallery again. It has got very small. There is an eyehole in the back of the bell cupboard. Somebody has pasted an arrow beside it: NO MIRROR FITTED. A pair of boots walks across the ceiling.",
    "goal": "Find the real cupboard containing the glass slide before the projected shutters close.",
    "sources": [
      {
        "label": "Camera obscura",
        "url": "https://en.wikipedia.org/wiki/Camera_obscura",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1383785859",
        "evidence": "Lead; Physical explanation. With a small opening and no corrective optics the projected scene is reversed both vertically and horizontally. The straight ray paths cross at the hole."
      }
    ],
    "hints": [
      "Look at what the opening does to the image when there is no correcting mirror.",
      "There are two transformations; apply both to the dot and stripe independently.",
      "Upper-left becomes lower-right P. Lower-middle becomes upper-middle I."
    ],
    "ending": "The lens pulls away until the cupboard is a normal size. The boots were yours. Chalk on the underside of the glass reads ‘RETURN TO THE ROOM IT WAS USED IN.’"
  },
  {
    "n": 6,
    "title": "A Weed That Held Still",
    "scene": "An old contact frame has been laid for dinner: one pane of glass, one fork, and a dried fork of seaweed. The mug fits a clean circle at the corner of the frame. Its red thread stretches exactly across the pinholes. Nell’s note says: ‘Please stop putting the specimens in the soup.’",
    "goal": "Follow the print to its maker, then rebuild the three-window exposure mask.",
    "sources": [
      {
        "label": "Cyanotype",
        "url": "https://en.wikipedia.org/wiki/Cyanotype",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1388356879",
        "evidence": "History. The account of photographically illustrated botanical albums links to Anna Atkins. Exposed material produces a blue image and rinsing develops the print."
      },
      {
        "label": "Anna Atkins",
        "url": "https://en.wikipedia.org/wiki/Anna_Atkins",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1380540785",
        "evidence": "Photography; Photographs of British Algae: Cyanotype Impressions. Atkins contact-printed dried seaweed laid directly on treated paper. The paragraph about her process links the word photograms."
      },
      {
        "label": "Photogram",
        "url": "https://en.wikipedia.org/wiki/Photogram",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1378391475",
        "evidence": "Lead. Opaque objects prevent exposure and leave a light silhouette. Identify the areas shielded from light, reversing an ordinary ink-on-paper reading."
      }
    ],
    "hints": [
      "Find the artist in the history of the blue process. On her page look for the linked technique she used with dried specimens.",
      "Use the negative logic in the third article. Uncovered and covered parts print differently.",
      "Choose seaweed and direct contact. After exposure and rinsing read the three covered cells: R, I, M."
    ],
    "ending": "The print-room attendant left a pencilled credit: ‘Paper held flat by the mug from downstairs.’ A round object can leave an image without being its subject."
  },
  {
    "n": 7,
    "title": "The Six O’Clock Squeeze",
    "scene": "The furniture store has been compressed into a plan view. You are looking straight down on the tops of other people’s problems. A padded trolley holds the mug beneath a label that says FRAGILE in three different handwritings. The loudspeaker: ‘The museum is now closed.’ Nobody has told the furniture.",
    "goal": "Slide the mug trolley to the open right-hand edge without rotating any crates.",
    "sources": [],
    "hints": [
      "The letter I can get completely out of the bottom aisle.",
      "Make space for D to go left. Move G up one, then E up one, to prepare the other obstruction.",
      "I up four, D left three, B down one, E down one, then X right four. Open its flap and read the revealed serial."
    ],
    "ending": "On the mug, serial 42 proves this is the very same object that left your desk. You can carry your own piece through a puzzle here."
  },
  {
    "n": 8,
    "title": "The Sweeper’s Exhibition",
    "scene": "There’s a little velvet rope across a dustpan. Its label says ‘Bits the Loom Didn’t Need.’ The loom overhead is the size of a building when you zoom out. Zoom in and a torn corner of paper fills the screen. Someone has fitted a three-digit brass counter to the broom.",
    "goal": "Read three paper scraps as the loom's maintenance code.",
    "sources": [
      {
        "label": "Jacquard machine",
        "url": "https://en.wikipedia.org/wiki/Jacquard_machine",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1384492940",
        "evidence": "Lead; Importance in computing. Linked punched cards store a sequence that controls the fabric design. The article links to Punched card."
      },
      {
        "label": "Punched card",
        "url": "https://en.wikipedia.org/wiki/Punched_card",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1389400203",
        "evidence": "Nomenclature. The pieces of paper removed from the holes have a name. The article links that term, chad, to its own page."
      },
      {
        "label": "Chad (paper)",
        "url": "https://en.wikipedia.org/wiki/Chad_(paper)",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1361610209",
        "evidence": "Partially punched chad. One remaining corner is hanging, two swinging, three tri-chad, and four with an indentation dimpled. The puzzle explicitly uses the main list's one-corner definition."
      }
    ],
    "hints": [
      "Start with how instructions reach the loom, then seek the name for what gets punched out.",
      "On the last page, count attached corners in its terminology list, not detached corners.",
      "Left still has two; middle all four; right one. Dial 241."
    ],
    "ending": "The dustpan was catalogued as waste. Its label, when straightened, carries a second name: STUDY COLLECTION."
  },
  {
    "n": 9,
    "title": "What the Cabinet Owes",
    "scene": "The loans cabinet insists it has never borrowed anything. On the desk lies one long piece of hazel. Two jam jars hold shorter pieces. A wax tablet says both ends of this transaction were paid. There’s a filed space in the shape of the red thread.",
    "goal": "Recover the loan record without erasing the witness statement and return a matching tally to each party.",
    "sources": [
      {
        "label": "Wax tablet",
        "url": "https://en.wikipedia.org/wiki/Wax_tablet",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1376317759",
        "evidence": "Lead. A pointed stylus marked the wax. A flat tool or the other flat end of a stylus could erase it."
      },
      {
        "label": "Tally stick",
        "url": "https://en.wikipedia.org/wiki/Tally_stick",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1343889796",
        "evidence": "Split tally. A split stick gave both parties a matching record. In the unequal-length variant the longer piece is the stock, held by the party advancing goods. The shorter foil went to the recipient."
      }
    ],
    "hints": [
      "Preserve the wax record first; the article says what the sharp and flat ends do.",
      "Compare notch positions from the marked end. Then look up which party retains the longer half.",
      "Use the point. Choose B. Long stock to the Print Room, short foil to Loans."
    ],
    "ending": "The print room advanced ‘one weight’. The loans office received ‘one cup’. The matching tally proves the two records describe a single transaction."
  },
  {
    "n": 10,
    "title": "One Bird, Two Sides",
    "scene": "The toy theatre lets one spectator in. It is you. Then the other side turns over and it is also you. In the glass case, half the specimens look unfinished. The curator has set out a red thread for mounting the cards.",
    "goal": "Restore two documented demonstration disks before adapting their mechanism to the mug’s two identities.",
    "sources": [
      {
        "label": "Thaumatrope",
        "url": "https://en.wikipedia.org/wiki/Thaumatrope",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1384714454",
        "evidence": "Lead. The two sides visually combine when the disk is twirled. Two historical example pairs in the article are a bird with its cage and a bare tree with its leaves."
      }
    ],
    "hints": [
      "The article gives two common pictures. Four pieces here make those exact examples.",
      "Seat the two documented pairs, then choose a view where both sides appear together.",
      "Bird with cage; bare tree with leaves. Combine the registration strips to read TEACUP."
    ],
    "ending": "The original break-room card is in Nell’s hand. The picture shows the mug with its crescent chip. Beside it: ‘If the handle’s warm, give it another minute.’"
  },
  {
    "n": 11,
    "title": "Under the Under",
    "scene": "One last inspection sheet stands between the printer and the upstairs chute. A word in fresh ink travels down the sheet as you scroll. Behind it, older handwriting stays still. Nell has drawn a coffee ring exactly around the patch that matters.",
    "goal": "Separate two layers of a reused page to recover the cancelled museum designation.",
    "sources": [
      {
        "label": "Palimpsest",
        "url": "https://en.wikipedia.org/wiki/Palimpsest",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1376564828",
        "evidence": "Lead; Development. Writing on an older page was scraped or washed away for reuse. Faint earlier writing can remain. The article calls that earlier layer scriptio inferior."
      }
    ],
    "hints": [
      "Look in Development for the two-word name of the surviving earlier writing.",
      "Isolate the earlier sheet. The right edge can be opened like the fold of a map.",
      "File ‘scriptio inferior’. Unfold the lower register to get WEIGHT; file it as the object's role."
    ],
    "ending": "The printer had overwritten an object’s use with an instruction about how many homes it could have. Now you possess both the print-room slip and the break-room slip."
  },
  {
    "n": 12,
    "title": "Both Receipts",
    "scene": "The chipped mug is back in the slot. The machine offers two buttons: PRINT ROOM or BREAK ROOM. Each button grays out the other. Nobody is asking you to smash the machine. There’s a spare input under the mat, placed there by somebody with very small handwriting. The label says HISTORIC DOCUMENTS. The second word has worn almost smooth.",
    "goal": "Make one valid two-home return for the mug and dispatch it upstairs.",
    "sources": [
      {
        "label": "Indenture",
        "url": "https://en.wikipedia.org/wiki/Indenture",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1256032806",
        "evidence": "Lead. The historical practice used matching toothed edges to authenticate two copies. Each party retained a part."
      },
      {
        "label": "Chirograph",
        "url": "https://en.wikipedia.org/wiki/Chirograph",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1291471324",
        "evidence": "Lead; Description. One sheet of parchment bore two or more copies. A word crossing the line of separation and an irregularly shaped edge let the copies be reunited and checked."
      }
    ],
    "hints": [
      "Read how the two old document types proved two pieces belonged to one agreement.",
      "The historical word straddled the cut. On the replica, an inward notch accepts an outward tooth at the same position.",
      "Choose matched edges, CHIROGRAPHUM and mate A. File print room/weight and break room/teacup, then Send both."
    ],
    "ending": "The machine prints a ticket with two destinations. On the back, a little grease stain the shape of your thumb. Upstairs, two sets of floorboards creak."
  }
];
  const steps = [
    [
      custom('Find your footing in the dark.', opening)
    ],
    [
      q('In the original form of carbon paper, how many sides of the sheet carried the ink coating?', ['Both sides','One side','Neither side'],'One side'),
      ordering('Build a working copying stack. Arrange the sheets from the writing surface down to the desk.', ['File copy','Original intake form','Pigment sheet'], ['Original intake form','Pigment sheet','File copy']),
      q('The receiving copy is beneath the pigment sheet. Which face should touch it?', ['Coated face','Plain face'],'Coated face'),
      q('Press on the part of the printed mug where its crescent chip is marked. The intake sketch shows the chip on its west rim.', ['North rim','South rim','East rim','West rim'],'West rim'),
      q('Lift the top form. Which office sheet matches the corrected registration mark?', ['Dot below the crescent','Dot inside the crescent','Unmarked sheet'],'Dot inside the crescent')
    ],
    [
      word('Read the starting year from the black stamp’s Date of issue field. Enter its four digits.', ['1840']),
      {...q('Follow the black stamp’s successor from its Issue section. Which year’s red design combined four corner letters with the plate number engraved on both sides?', ['1854','1864'],'1864'),bonus:true},
      word('The upper letters on the red specimen read C then B. The bottom corners have torn away. Reconstruct the two bottom letters using the design convention.', ['BC','B C','B-C']),
      q('Rows and columns use A = 1, B = 2, C = 3. Where on the sheet does the original lower pair belong? Read row before column.', ['Row 3, column 2','Row 2, column 2','Row 3, column 3','Row 2, column 3'],'Row 2, column 3')
    ],
    [
      q('Read about the word printed in the gutter. Which worker used it to assemble a volume?', ['Copper engraver','Bookbinder','Paper marbler'],'Bookbinder'),
      ordering('START AT GLASS. Each leaf lists its opening word, then the word at its foot. Bind the leaves in sequence.', ['Ring / End','Glass / Open','End / [blank]','Open / Fold','Fold / Ring'], ['Glass / Open','Open / Fold','Fold / Ring','Ring / End','End / [blank]']),
      word('Five tabs lift in the order you bound them. Glass has S, Open has H, Fold has I, Ring has F and End has T. What goes before MANUAL on the title page?', ['shift','shift manual'])
    ],
    [
      q('The cupboard contains a single pinhole with no correction mirror. Which switches reproduce its projection?', ['Invert vertical only','Reverse left and right only','Both switches','Neither switch'],'Both switches'),
      custom('The projected dot appears upper-left. The stripe appears lower-middle. Match both to the corresponding real gallery windows.',shutter)
    ],
    [
      q('Start with the blue process, follow the botanical album’s maker, and find her account of contact printing British Algae. Which material belongs in the frame?', ['Painted wooden bird','Dried seaweed','Engraved fern plate'],'Dried seaweed'),
      {...q('How did she position the unmounted material in relation to the treated paper?', ['Directly against the surface','Behind the camera lens','Suspended across the room'],'Directly against the surface'),bonus:true},
      custom('Follow the linked name for a camera-free print. Use its light-and-shadow principle to recover the instruction from the frame.',exposure)
    ],
    [
      custom('Move the freight pieces until X reaches the opening at the right of row 3.',freight),
      word('Enter the serial you found under the flap.', ['42','forty two','forty-two'])
    ],
    [
      word('Start at the loom. What replaceable design-storage medium is linked from the article? A word or two will fit on the drawer label.', ['punched card','punched cards','punch card','punch cards','punchcard','punchcards']),
      word('Open the storage medium’s article. In Nomenclature, follow the linked name for the pieces punched out. Enter that article’s short name.', ['chad','chads','chad paper','chad (paper)']),
      word('Use the terminology list in the section on partially punched chad. Left tag: SWINGING. Middle tag: DIMPLED. Right tag: HANGING. The wheels want the corners still attached in each example, in order.', ['241','2 4 1','2-4-1','2,4,1','two four one'])
    ],
    [
      {...q('Record COPY on the spare wax tablet. In the historical description, which end of the writing tool makes a mark?', ['Pointed end','Flat end','Saw edge'],'Pointed end'),bonus:true},
      q('The long hazel piece has notches at 1, 4, 6 from its bevel. Which shorter splint could be part of that same stick?', ['Splint A · 1, 3, 6','Splint B · 1, 4, 6','Splint C · 2, 4, 6'],'Splint B · 1, 4, 6'),
      q('Use the unequal-length split tally convention. The PRINT ROOM advanced the props; the LOANS OFFICE received them. File the tangible halves.', ['Long foil to Loans. Short stock to Print.','Long stock to Print. Short foil to Loans.','Long stock to Loans. Short foil to Print.','Both halves to Print.'],'Long stock to Print. Short foil to Loans.')
    ],
    [
      q('The toy case contains a bird, a hand, a cage, a tree, leaves and an apple. Find the bird’s companion in the article’s two classic demonstration pairs.', ['Hand','Cage','Apple'],'Cage'),
      q('Which of the remaining pieces completes the bare tree in the other documented pair?', ['Leaves','Apple','Hand'],'Leaves'),
      custom('Study the new six-cell replica. Read what the two sides of the toy say when they share an image.',combine),
      word('What does the break-room drawer call the object?', ['teacup','tea cup'])
    ],
    [
      word('Read the Development section of the page on manuscript reuse. What two Latin words name the earlier writing?', ['scriptio inferior']),
      custom('Compare both registers of the inspection sheet. Find the older word that shares the mug’s crescent chip.',layers),
      word('Read the unfolded earlier register. What did the mug do in the print room?', ['weight','paperweight','paper weight']),
      q('File that evidence under what the mug did for the print room.', ['Material','Role','Donor'],'Role')
    ],
    [
      {...q('Begin with the old contract and follow its link to the medieval document. What physical safeguard could validate the separate copies?', ['Identical ink','Matched jagged edges','A wax seal'],'Matched jagged edges'),bonus:true},
      word('Find the Latin word originally written across the line of separation on the medieval document.', ['chirographum','cirographum','cyrographum']),
      q('Arrows align the two edges left to right. Upper half 42: IN, OUT, OUT, IN. Each hollow accepts a tooth. Which bottom half fits?', ['A · OUT, IN, IN, OUT','B · OUT, IN, OUT, OUT','C · IN, OUT, OUT, IN'],'A · OUT, IN, IN, OUT'),
      q('The two slips can describe independent uses of the same piece. Restore both exhibit records.', ['Print Room / teacup and Break Room / weight','Print Room / weight and Break Room / teacup','Single residence and Unknown'],'Print Room / weight and Break Room / teacup'),
      custom('Return one object without throwing away either part of its history.',dispatch)
    ]
  ];
  const chapterList = story.map((chapter,i) => ({...chapter, steps:steps[i]}));
  (window.OACampaignChapters ||= []).push(...chapterList);
})();

