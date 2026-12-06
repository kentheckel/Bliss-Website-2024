/* Private campaign content. Load only from the gated story runtime. */
(() => {
  'use strict';

  function el(tag, text, attrs = {}) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
    return node;
  }
  function button(label, fn) {
    const node = el('button', label, {type: 'button'});
    node.addEventListener('click', fn);
    return node;
  }
  function notice() { return el('p', '', {role: 'status', 'aria-live': 'polite'}); }
  function panel(host) {
    if (!document.getElementById('oa-ii-style')) {
      const style = el('style', '.oa-ii{--atlas-paper:#e7dfc2;--atlas-ink:#352b27}.oa-ii .oa-grid,.oa-ii .oa-controls{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem;margin:.65rem 0}.oa-ii .oa-card{padding:.65rem;border:1px solid currentColor;border-radius:.4rem}.oa-ii .oa-paper{background:var(--atlas-paper);color:var(--atlas-ink);padding:.8rem;border-radius:.3rem;font-family:Georgia,serif}.oa-ii button,.oa-ii select,.oa-ii input{min-height:2.45rem;max-width:100%;font:inherit}.oa-ii label{display:grid;gap:.25rem;margin:.5rem 0}.oa-ii .oa-map{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));max-width:23rem;margin:.55rem auto;gap:.15rem}.oa-ii .oa-peg{text-align:center;background:#c6d9d0;color:#142d32;padding:.25rem;border:1px solid #446474;font-variant-numeric:tabular-nums}.oa-ii .oa-peg.current{outline:3px double #0b344c;background:#fff6b4}.oa-ii .oa-route{border-left:3px solid #b5985b;padding-left:.55rem}.oa-ii .oa-drawing{white-space:pre-line}.oa-ii svg{max-width:100%;height:auto}.oa-ii .oa-tile{padding:.55rem .7rem;line-height:1.3}.oa-ii .oa-controls{align-items:stretch}.oa-ii .oa-controls button{flex:0 1 auto}.oa-ii [aria-pressed="true"]{outline:2px solid currentColor}', {id:'oa-ii-style'});
      document.head.appendChild(style);
    }
    host.classList.add('oa-ii');
    host.replaceChildren();
    return host;
  }
  function controls(...children) {
    const box = el('div', null, {class:'oa-controls'}); box.append(...children); return box;
  }
  function plaque(text) { return el('p', text, {class:'oa-paper'}); }
  function selectInput(label, values, selected, onChange) {
    const wrap=el('label',label); const sel=el('select');
    for (const value of ['',...values]) sel.append(el('option',value||'Choose…',{value}));
    sel.value=selected||''; sel.addEventListener('change',()=>onChange(sel.value)); wrap.append(sel); return wrap;
  }
  function answerTable(instruction, fields, feedback) {
    return function(host,api) {
      panel(host); const chosen={...(api.state?.chosen||{})}; const status=notice();
      host.append(plaque(instruction));
      for (const [id,label,options] of fields) {
        host.append(selectInput(label,options,chosen[id],v=>{chosen[id]=v;api.save({chosen:{...chosen}});status.textContent='';}));
      }
      host.append(button('Set in place',()=>{
        const problem=fields.find(([id,,,answer])=>chosen[id]!==answer);
        if (!problem) return api.done();
        status.textContent=!chosen[problem[0]]?'An empty socket remains.':feedback[problem[0]]||'That fitting does not line up.';
      }),status);
    };
  }
  const pick=(prompt,choices,correct,extra={})=>({prompt,choices,correct,...extra});
  const entry=(prompt,answers)=>({prompt,answers});
  const puzzle=(prompt,custom,extra={})=>({prompt,custom,...extra});
  const sequence=(prompt,items,order)=>({prompt,items,order});

  function ribbonRoom(host,api) {
    panel(host);
    const tiles=[['Antioch',4,8],['Trier',2,9],['Rome',2,7],['Alexandria',9,4],['Constantinople',7,4]];
    const route=(api.state?.route||[]).filter(n=>tiles.some(t=>t[0]===n));
    const data=n=>tiles.find(t=>t[0]===n);
    let message='';
    function draw() {
      host.replaceChildren(); const status=notice();
      host.append(plaque('Leader 2  •  Three stamp spaces  •  Spool 8'));
      const line=el('p',route.length?route.join(' → '):'The ribbon is empty.',{class:'oa-route'});
      host.append(line);
      const rack=controls();
      for(const [name,left,right] of tiles){
        const opt=button(name+' ['+left+' → '+right+']',()=>{
          const clasp=route.length?data(route.at(-1))[2]:2;
          if(route.length===3||left!==clasp){status.textContent='This tile cannot meet the exposed clasp '+clasp+'.';return;}
          route.push(name); save('');
        });
        opt.disabled=route.includes(name);rack.append(opt);
      }
      host.append(rack,controls(button('Remove last tile',()=>{route.pop();save('');}),button('Wind the spool',()=>{
        if(route.length!==3||data(route[2])[2]!==8){status.textContent='The right-hand spool needs three tiles and clasp 8.';return;}
        if(route.join('|')!=='Rome|Constantinople|Antioch'){status.textContent='The ribbon fits, but it leaves out cities with special illustrations. Read the historical scroll.';return;}
        api.done();
      })),status);status.textContent=message;
    }
    function save(msg){message=msg;api.save({route:[...route]});draw();}
    draw();
  }

  function chartPilot(host,api) {
    panel(host);
    const directions={N:[0,1],NE:[1,1],E:[1,0],SE:[1,-1],S:[0,-1],SW:[-1,-1],W:[-1,0],NW:[-1,1]};
    const labels={N:'North',NE:'Northeast',E:'East',SE:'Southeast',S:'South',SW:'Southwest',W:'West',NW:'Northwest'};
    const path=(api.state?.path||[]).filter(h=>h in directions);
    const position=()=>path.reduce(([x,y],key)=>[x+directions[key][0],y+directions[key][1]],[2,2]);
    const peg=(x,y)=>String.fromCharCode(64+x)+y;
    function draw(){
      host.replaceChildren(); const [x,y]=position(); const status=notice();
      host.append(plaque('Pilot order · LEVANTE ×2 / GRECO ×1 / PONENTE ×1. North increases the row; east increases the column.'));
      const grid=el('div',null,{class:'oa-map','aria-hidden':'true'});
      for(let row=5;row>=1;row--)for(let col=1;col<=5;col++){
        const p=el('span',(col===x&&row===y?'● ':'')+peg(col,row),{class:'oa-peg'+(col===x&&row===y?' current':'')});grid.append(p);
      }
      host.append(grid,el('p','Boat at '+peg(x,y)+'. Recorded headings: '+(path.join(', ')||'none')+'.',{class:'oa-route'}));
      const helm=controls();
      for(const [key,[dx,dy]] of Object.entries(directions)){
        helm.append(button(labels[key],()=>{
          if(path.length>=4){status.textContent='The recording strip has four spaces. Undo a heading to change the route.';return;}
          if(x+dx<1||x+dx>5||y+dy<1||y+dy>5){status.textContent='That peg is outside the harbour.';return;}
          path.push(key);save();
        }));
      }
      host.append(helm,controls(button('Undo heading',()=>{path.pop();save();}),button('Dock and read strip',()=>{
        if(path.join(',')==='E,E,NE,W'&&x===4&&y===3)return api.done();
        status.textContent='The pilot checks all four headings, including repetitions. Consult the eight winds.';
      })),status);
    }
    function save(){api.save({path:[...path]});draw();} draw();
  }

  function riverGates(host,api) {
    panel(host);
    let main=Boolean(api.state?.main), branch=Boolean(api.state?.branch);
    const status=notice();const head=plaque('Upper Orinoco · paper receipts roll off a paired feeder. Set the channels before pulling.');
    const o=button('',()=>{main=!main;save();});const a=button('',()=>{branch=!branch;save();});
    const read=el('p','',{class:'oa-route'});
    function paint(){
      o.textContent='Main river → Tray O · '+(main?'open':'closed');a.textContent='Natural branch → Tray A · '+(branch?'open':'closed');
      o.setAttribute('aria-pressed',String(main));a.setAttribute('aria-pressed',String(branch));
      read.textContent='Open outlets: '+([main?'Orinoco':null,branch?'Casiquiare → Rio Negro':null].filter(Boolean).join(' and ')||'none')+'.';
    }
    function save(){status.textContent='';api.save({main,branch});paint();}
    host.append(head,controls(o,a),read,button('Pull PAIRED once',()=>{if(main&&branch)return api.done();status.textContent=main||branch?'One slip reaches one tray. The second slip is still in the feeder.':'Both slips are stuck in the feeder.';}),status);paint();
  }

  function shiftBelt(host,api) {
    panel(host);
    let twists=api.state?.twists??null,ticks=Number(api.state?.ticks)||0;
    const receipts=new Set(api.state?.receipts||[]);
    const names=['zero-turn join','half-turn join','full-turn join'];
    let feedback='';
    function save(msg){feedback=msg;api.save({twists,ticks,receipts:[...receipts]});draw();}
    function draw(){
      host.replaceChildren();const x=ticks%4;const face=twists===1&&Math.floor(ticks/4)%2?'B':'A';const status=notice();
      host.append(plaque('Four stations around the belt. The carbon developer works only at station 2. Turn the join until you can reach both printed faces.'));
      const toggles=controls();[0,1,2].forEach((count)=>{
        const label=button([0,180,360][count]+'° · '+names[count],()=>{twists=count;ticks=0;receipts.clear();save('Strip rejoined; the developer is clear.');});
        label.setAttribute('aria-pressed',String(twists===count));toggles.append(label);
      });
      host.append(toggles,el('p',twists==null?'Join the paper ends to engage the drive.':'Face '+face+' · '+[0,1,2,3].map(i=>i===x?'['+i+']':i).join('  '),{class:'oa-route'}));
      const clock=button('Advance one station',()=>{ticks++;save('Advanced to station '+(ticks%4)+'.');});clock.disabled=twists==null;
      const stamp=button('Develop the copy here',()=>{
        if(x!==2){status.textContent='No impression at this station. Move to station 2.';return;}
        receipts.add(face);save('Developed face '+face+'.');
      });stamp.disabled=twists==null;
      host.append(controls(clock,stamp));for(const f of receipts)host.append(el('p',f==='A'?'A2 · NELL / ARRIVALS / SHIFT 04':'B2 · NELL / DEPARTURES / SHIFT 04',{class:'oa-paper'}));
      host.append(button('Take both copies to the audit desk',()=>{
        if(twists===1&&receipts.has('A')&&receipts.has('B'))return api.done();status.textContent='The auditor requires an impression from each face of the same joined belt.';
      }),status);status.textContent=feedback;
    }draw();
  }

  function passLoop(host,api){
    panel(host);
    let phase=Math.max(0,Math.min(3,Number(api.state?.phase)||0));
    const phases=[
      ['West approach: outbound (3 cars)','Passing loop: clear (2-car capacity)','East approach: inbound (2 cars)'],
      ['West approach: outbound (3 cars)','Passing loop: inbound, stopped (2 cars)','East approach: clear'],
      ['West approach: clear','Passing loop: inbound, stopped (2 cars)','East arrival pocket: outbound delivered'],
      ['West arrival pocket: inbound delivered','Passing loop: clear','East arrival pocket: outbound delivered']
    ];
    let last='';
    function save(i,message){phase=i;last=message;api.save({phase});draw();}
    function draw(){
      host.replaceChildren(); const message=notice();const rail=el('div',null,{class:'oa-grid','aria-label':'Current track occupancy'});
      for(const position of phases[phase])rail.append(el('div',position,{class:'oa-card'}));
      host.append(plaque('Meeting order · Both approaches have reserved a path. Signal one train into the loop first. Clear the other through the main before releasing the waiting train. Arrival pockets are separate from approaches.'),rail);
      host.append(controls(
        button('Hold outbound in loop',()=>{message.textContent=phase===0?'Three cars would foul a switch in a two-car loop. Choose the other train.':'Outbound cannot take the loop in this configuration.';}),
        button('Hold inbound in loop',()=>{if(phase===0)return save(1,'Inbound has cleared the main.');message.textContent='Inbound has already been admitted.';}),
        button('Run outbound to east pocket',()=>{if(phase===1)return save(2,'Three cars clear the east points.');message.textContent=phase===0?'Both opposing approach signals are lit. A train must wait in the loop.':'Outbound has already cleared.';}),
        button('Run inbound to west pocket',()=>{if(phase===2)return save(3,'Both receipts arrived.');message.textContent=phase===0?'First arrange the meet.':phase===1?'The outbound train still occupies the west approach.':'Inbound is already in the west pocket.';})
      ),controls(button('Undo last dispatch',()=>save(Math.max(0,phase-1),'Last dispatch restored.')),button('Collect both slips',()=>{
        if(phase===3)return api.done();message.textContent='Both opposite pockets need a delivered train.';
      })),message);message.textContent=last;
    } draw();
  }

  function glassReply(host,api){
    panel(host);const symbols={'Lopsided star':'M18 35 L38 32 48 8 57 31 82 34 64 51 68 73 48 61 28 71 32 50Z','Cup with a handle':'M26 24 L65 24 63 55 Q53 70 37 63 Q27 58 26 24Z M65 30 Q86 27 81 42 Q77 51 64 50','Fish with one eye':'M16 45 Q42 15 67 34 L85 20 84 64 66 53 Q41 72 16 45Z M32 41 L34 41'};
    let chosen=Object.hasOwn(symbols,api.state?.chosen)?api.state.chosen:null;
    function drawing(mirrored){
      const ns='http://www.w3.org/2000/svg';const node=document.createElementNS(ns,'svg');node.setAttribute('viewBox','0 0 100 80');node.setAttribute('width','100');node.setAttribute('height','80');node.setAttribute('aria-hidden','true');const path=document.createElementNS(ns,'path');path.setAttribute('d',symbols[chosen]);path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','3');if(mirrored)path.setAttribute('transform','translate(100 0) scale(-1 1)');node.append(path);return node;
    }
    function draw(){
      host.replaceChildren();host.append(plaque('There is room for one small drawing in the condensation.'));
      const options=controls();for(const name of Object.keys(symbols))options.append(button(name,()=>{chosen=name;api.save({chosen});draw();}));host.append(options);
      if(!chosen)return;
      const pair=controls();pair.append(drawing(false),drawing(true));host.append(pair,el('p','Your '+chosen.toLowerCase()+' comes back reversed. The hand adds a little tick.',{role:'status'}),button('Acknowledge the tick',()=>api.done()));
    } draw();
  }

  function compassTable(host,api){
    const table=answerTable('Fit the round breakfast table. The half circle sits above two smaller sectors. The lower-left placemat says “north of the Mediterranean”; the lower-right says “south of the Mediterranean”. This model uses the orientation common in the historical reference.',[
      ['top','Compass mark facing the top',['West','South','East','North'],'East'],
      ['half','Continent in the top half',['Africa','Asia','Europe'],'Asia'],
      ['left','Continent at the lower left',['Asia','Europe','Africa'],'Europe'],
      ['right','Continent at the lower right',['Asia','Europe','Africa'],'Africa'],
      ['boundary','The three waterways forming the T',['Mediterranean · Nile · Don','Atlantic · Pacific · Nile','Mediterranean · Don · Atlantic'],'Mediterranean · Nile · Don'],
      ['ocean','Outer O',['Ocean','Nile','Strait'],'Ocean']
    ],{top:'Consult the usual top direction in the orientation section.',half:'One continent fills the half on this model.',left:'Read the impression north of the Mediterranean.',right:'Read the impression south of the Mediterranean.',boundary:'The T separates continents. The outer water has a different job.',ocean:'What encircles the whole table?'});table(host,api);
  }

  function routeMap(host,api){
    panel(host);host.append(plaque('1933 (first public card) · Blue meets Orange at PRESS ◆; the lines also cross at TRAY ˈ. A replacement marker at CLOCK ○ is dated later.'));
    const status=notice();const route=controls();
    for (const [name,symbol] of [['Tray','short tick'],['Clock','later circle'],['Press','diamond']]) route.append(button(name+' · '+symbol,()=>{
      if(name==='Press')return api.done();status.textContent=name==='Tray'?'The lines appear to cross here, but no transfer occurs. Look up the early interchange mark.':'That mark belongs to a subsequent revision. The model is dated 1933.';
    })); host.append(route,status);
  }
function bridgesRoom(host, api) {
  const labels = { A: "Desk", B: "Stairs", C: "Island", D: "Shelf" };
  const positions = { A: [47, 104], B: [315, 104], C: [184, 28], D: [184, 175] };
  const base = ["AC", "AC", "BC", "BC", "CD", "AD", "BD"];
  const options = ["AB", "BC", "CD", "AD"];
  const saved = api.state || {};
  let newSpan = options.includes(saved.span) ? saved.span : "";
  let walked = [];
  let here = "A";
  const edges = () => [...base, newSpan];
  function cross(id) {
    const pair = edges()[id - 1];
    if (!pair || walked.includes(id) || !pair.includes(here)) return false;
    here = pair[0] === here ? pair[1] : pair[0];
    walked.push(id);
    return true;
  }
  if (newSpan && Array.isArray(saved.walked)) {
    for (const id of saved.walked) {
      if (!Number.isInteger(id) || !cross(id)) break;
    }
  }
  const persist = () => api.save({ span: newSpan, walked: walked.slice() });
  const svgNS = "http://www.w3.org/2000/svg";
  function svgTag(tag, attributes, value) {
    const node = document.createElementNS(svgNS, tag);
    Object.entries(attributes).forEach(([key, val]) => node.setAttribute(key, val));
    if (value !== undefined) node.textContent = value;
    return node;
  }
  const map = svgTag("svg", { viewBox: "0 0 365 207", role: "img", "aria-label": "Bridge network. All connections are listed in the crossing controls below." });
  map.style.cssText = "display:block;width:100%;max-width:540px;margin:10px auto;background:#161f2b;border-radius:9px";
  const message = notice();
  const status = el("p");
  status.tabIndex = -1;
  const trail = el("p");
  const builds = el("div");
  builds.className = "oa-controls";
  const buildsByKey = {};
  const crossingList = el("div");
  crossingList.className = "oa-controls";
  const crossingControls = [];
  const focusStatus = () => status.focus({ preventScroll: true });
  const bridgeName = pair => pair.split("").map(v => v + " " + labels[v]).join(" ↔ ");
  function paint() {
    map.replaceChildren();
    const all = edges();
    all.forEach((pair, i) => {
      if (!pair) return;
      const [from, to] = pair;
      const [x, y] = positions[from];
      const [u, v] = positions[to];
      const copies = all.flatMap((other, j) => other === pair ? [j] : []);
      const bump = (copies.indexOf(i) - (copies.length - 1) / 2) * 44;
      const len = Math.hypot(u - x, v - y);
      const cx = (x + u) / 2 - bump * (v - y) / len;
      const cy = (y + v) / 2 + bump * (u - x) / len;
      const used = walked.includes(i + 1);
      map.append(svgTag("path", { d: "M" + x + "," + y + " Q" + cx + "," + cy + " " + u + "," + v, stroke: used ? "#8998a8" : i === 7 ? "#ffbe73" : "#8bded9", "stroke-width": 3, "stroke-dasharray": used ? "5 4" : "none", fill: "none" }));
      const mx = (x + u + 2 * cx) / 4;
      const my = (y + v + 2 * cy) / 4;
      map.append(svgTag("circle", { cx: mx, cy: my, r: 9, fill: "#172332", stroke: i === 7 ? "#ffbe73" : "#a7bac5" }));
      map.append(svgTag("text", { x: mx, y: my + 4, "text-anchor": "middle", fill: "#fff", "font-size": 12 }, i + 1));
    });
    Object.entries(positions).forEach(([v, [x, y]]) => {
      map.append(svgTag("circle", { cx: x, cy: y, r: here === v ? 15 : 12, fill: here === v ? "#ffd391" : "#e1edf2", stroke: "#101a24", "stroke-width": 2 }));
      map.append(svgTag("text", { x, y: y + 5, "text-anchor": "middle", fill: "#141d25", "font-size": 15, "font-weight": "bold" }, v));
    });
  }
  function update() {
    paint();
    for (const key of options) {
      buildsByKey[key].setAttribute("aria-pressed", String(newSpan === key));
      buildsByKey[key].disabled = walked.length > 0;
    }
    const all = edges();
    status.textContent = "At " + here + " " + labels[here] + ". " + walked.length + " of 8 bridges crossed.";
    trail.textContent = walked.length ? "Crossing record: " + walked.join(" → ") : "Crossing record: empty.";
    crossingControls.forEach((control, i) => {
      const pair = all[i];
      const used = walked.includes(i + 1);
      control.textContent = (i + 1) + ". " + (pair ? bridgeName(pair) : "New span unbuilt") + (used ? " · crossed" : "");
      control.disabled = !newSpan || !pair || !pair.includes(here) || used;
    });
    undo.disabled = !walked.length;
    restart.disabled = !walked.length && !newSpan;
    verify.disabled = !newSpan;
  }
  options.forEach(pair => {
    const control = button(bridgeName(pair), () => {
      if (walked.length) return;
      newSpan = pair;
      persist();
      update();
      message.textContent = "Bridge 8 joins " + bridgeName(pair) + ". Choose a bridge meeting your current bank.";
    });
    buildsByKey[pair] = control;
    builds.append(control);
  });
  for (let i = 1; i <= 8; i++) {
    const control = button(String(i), () => {
      if (!cross(i)) return;
      persist();
      update();
      const remaining = crossingControls.some(item => !item.disabled);
      message.textContent = walked.length === 8
        ? (here === "B" ? "Every crossing is marked. Deliver the record to Stairs." : "All crossings used, but the destination is B. Undo or reset.")
        : remaining ? status.textContent : "No unused bridge touches this bank. Undo the last crossing or try another new span.";
      focusStatus();
    });
    crossingControls.push(control);
    crossingList.append(control);
  }
  const undo = button("Undo last crossing", () => {
    const last = walked.pop();
    if (!last) return;
    const pair = edges()[last - 1];
    here = pair[0] === here ? pair[1] : pair[0];
    persist();
    update();
    message.textContent = "Crossing undone. " + status.textContent;
    if (undo.disabled) focusStatus();
  });
  const restart = button("Return to A and remove bridge 8", () => {
    walked = [];
    here = "A";
    newSpan = "";
    persist();
    update();
    message.textContent = "Back at the desk. Choose a new span.";
    buildsByKey[options[0]].focus();
  });
  const verify = button("Deliver crossing record", () => {
    if (walked.length === 8 && here === "B") api.done();
    else message.textContent = "The record requires eight distinct crossings, beginning at A and ending at B. " + status.textContent;
  });
  host.replaceChildren(el("p", "Start at A (Desk). Visit every numbered bridge exactly once and finish at B (Stairs). Add one new span before leaving. Two bridges with the same endpoints still count separately."), el("strong", "Choose the endpoints for bridge 8"), builds, map, status, trail, crossingList, undo, restart, verify, message);
  update();
}

function photoRoom(host, api) {
  const records = [
    { name: "Button", left: 6, right: 2, height: 1 },
    { name: "Cup", left: 6, right: 4, height: 3 },
    { name: "Key", left: 4, right: 0, height: 2 }
  ];
  const axes = ["X", "Y", "Z"];
  const saved = api.state || {};
  const valid = x => Number.isInteger(x) && x >= 0 && x <= 6;
  const coords = records.map((_, i) => axes.map((_, j) => valid(saved.coords?.[i]?.[j]) ? saved.coords[i][j] : null));
  let selected = records.some(r => r.name === saved.selected) ? saved.selected : "";
  let view = saved.view === "front" ? "front" : "depth";
  const persist = () => api.save({ coords: coords.map(row => row.slice()), selected, view });
  const bins = el("div");
  bins.style.cssText = "display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px";
  const svgNS = "http://www.w3.org/2000/svg";
  function svgTag(tag, attrs, value) {
    const node = document.createElementNS(svgNS, tag);
    for (const [key, val] of Object.entries(attrs)) node.setAttribute(key, val);
    if (value !== undefined) node.textContent = value;
    return node;
  }
  const frames = [{ label: "Left print", field: "left" }, { label: "Right print", field: "right" }];
  frames.forEach(({ label, field }) => {
    const box = el("div");
    box.className = "oa-card";
    const graph = svgTag("svg", { viewBox: "0 0 205 102", "aria-hidden": "true" });
    graph.style.cssText = "width:100%;max-width:290px;display:block;background:#15202a;border-radius:7px";
    for (let i = 0; i <= 6; i++) graph.append(svgTag("line", { x1: 20 + 27 * i, x2: 20 + 27 * i, y1: 18, y2: 82, stroke: "#4e616c" }));
    for (let i = 0; i <= 3; i++) graph.append(svgTag("line", { x1: 20, x2: 182, y1: 82 - 20 * i, y2: 82 - 20 * i, stroke: "#4e616c" }));
    records.forEach(r => {
      const x = 20 + 27 * r[field], y = 82 - 20 * r.height;
      graph.append(svgTag("circle", { cx: x, cy: y, r: 8, fill: "#8cddd6" }), svgTag("text", { x, y: y + 4, "text-anchor": "middle", fill: "#101a20", "font-size": 11 }, r.name[0]));
    });
    box.append(el("strong", label), graph, el("p", records.map(r => r.name + " (" + r[field] + ", " + r.height + ")").join(" · ")));
    bins.append(box);
  });
  const panel = el("div");
  panel.className = "oa-grid";
  const display = svgTag("svg", { viewBox: "0 0 310 186", "aria-hidden": "true" });
  display.style.cssText = "display:block;width:100%;max-width:520px;background:#16212c;border-radius:7px";
  const viewLabel = el("p");
  const message = notice();
  const front = button("Front view", () => changeView("front"));
  const slanted = button("Slanted depth view", () => changeView("depth"));
  function changeView(next) {
    view = next;
    persist();
    refresh();
  }
  function refresh() {
    front.setAttribute("aria-pressed", String(view === "front"));
    slanted.setAttribute("aria-pressed", String(view === "depth"));
    const depth = view === "depth";
    const point = ([x,y,z]) => [23 + 32*x + (depth ? 8*z : 0), 157 - 18*y - (depth ? 5*z : 0)];
    display.replaceChildren();
    const line = (a,b) => {
      const [x1,y1] = point(a), [x2,y2] = point(b);
      display.append(svgTag("line",{x1,y1,x2,y2,stroke:"#526572","stroke-width":1}));
    };
    for (let i=0; i<=6; i++) {
      line([i,0,0],[i,depth ? 0 : 6,depth ? 6 : 0]);
      line([0,depth ? 0 : i,depth ? i : 0],[6,depth ? 0 : i,depth ? i : 0]);
    }
    const marks = [
      { name:"Latch", xyz:[2,2,2], color:"#ffcd85" },
      ...records.flatMap((r,i) => coords[i].every(valid) ? [{name:r.name, xyz:coords[i], color:"#97ded8"}] : [])
    ];
    marks.forEach(({name,xyz,color}) => {
      const [x,y] = point(xyz);
      if(name === "Latch") display.append(svgTag("rect",{x:x-6,y:y-6,width:12,height:12,fill:"none",stroke:color,"stroke-width":2}));
      else display.append(svgTag("circle",{cx:x,cy:y,r:4,fill:color}));
      display.append(svgTag("text",{x:x+7,y:y+(name==="Latch"?-6:12),fill:color,"font-size":11},name));
    });
    viewLabel.textContent = (depth ? "Depth overlay" : "Front overlay (depth hidden)") + ". Latch at X2 Y2 Z2. " + records.map((r,i) => r.name + " " + coords[i].map(v => v === null ? "?" : v).join(", ")).join("; ") + ".";
  }
  records.forEach((r,i) => {
    const group = el("fieldset");
    group.append(el("legend", r.name));
    axes.forEach((axis,j) => {
      const label = el("label", axis + " ");
      const input = el("select");
      input.setAttribute("aria-label", r.name + " " + axis + " coordinate");
      for (const val of ["",0,1,2,3,4,5,6]) {
        const opt = el("option", val === "" ? "—" : String(val));
        opt.value = String(val);
        input.append(opt);
      }
      input.value = coords[i][j] === null ? "" : String(coords[i][j]);
      input.addEventListener("change", () => {
        coords[i][j] = input.value === "" ? null : Number(input.value);
        persist();
        refresh();
        message.textContent = "";
      });
      label.style.cssText = "display:inline-flex;align-items:center;gap:.3em;margin:0 .6em .4em 0";
      label.append(input);
      group.append(label);
    });
    panel.append(group);
  });
  const itemLabel = el("label", "Object to place on latch ");
  const item = el("select");
  for (const name of ["",...records.map(r=>r.name)]) {
    const opt = el("option",name || "Choose object");
    opt.value = name;
    item.append(opt);
  }
  item.value = selected;
  item.addEventListener("change", () => { selected = item.value; persist(); message.textContent = ""; });
  itemLabel.append(item);
  const place = button("Place object on latch", () => {
    for (let i=0; i<records.length; i++) {
      const r=records[i], [x,y,z]=coords[i];
      if (![x,y,z].every(valid)) { message.textContent = r.name + " still needs all three coordinates."; return; }
      if (y !== r.height) { message.textContent = r.name + ": height is read directly from both prints. Compare Y."; return; }
      if (x+z !== r.left || x-z !== r.right) {
        message.textContent = r.name + ": those coordinates predict horizontal readings L=" + (x+z) + " and R=" + (x-z) + ". Compare both prints.";
        return;
      }
    }
    const idx=records.findIndex(r=>r.name===selected);
    if (idx < 0 || !coords[idx].every(v=>v===2)) {
      message.textContent = "The reconstructed room is aligned. Choose the object at X2, Y2, Z2 and place it on the latch.";
      return;
    }
    api.done();
  });
  host.replaceChildren(el("p","Rebuild the three object positions from the flat prints. A point (X,Y,Z) appears at (X + Z,Y) on the left and (X − Z,Y) on the right. The latch occupies (2,2,2). Set each object's coordinates, choose the object that occupies the latch, then place it."),bins,panel,front,slanted,display,viewLabel,itemLabel,place,message);
  refresh();
}


  const steps={
    13:[
      entry('Open Tube map, find the designer of its first schematic diagram and follow his name. Which London Underground office first employed him as a draughtsman? Put the department name on the parcel.',['Signals','Signals Office','London Underground Signals Office','the signals office','London Underground Signals']),
      puzzle('Your parcel is addressed. Choose a changing point using the mark on the original diagram.',routeMap)
    ],
    14:[puzzle('Thread the three city stamps that received special decoration on the real scroll. The museum’s join numbers must also match.',ribbonRoom)],
    15:[
      pick('The map stencil is blank except for a coast. How should you set the place names against it to match the old portolan charts?',['Parallel to the coastline','Scattered without alignment','Perpendicular to the coastline'],'Perpendicular to the coastline',{bonus:true}),
      puzzle('The chart has uncovered a pilot order. Use the traditional winds in the compass article to row the route and dock.',chartPilot)
    ],
    16:[
      pick('Look up Tower Bridge. The model operator can move just one assembly to let the ship through. Which one?',['Both upper walkways','The central pair of bascules','The towers'],'The central pair of bascules'),
      sequence('Follow the visitor ticket in Sources to Tower Bridge’s own Victorian Engine Rooms. Connect your model’s five stages from fuel-fired heat to the moving teeth.',['Accumulator','Drive engine and cog','Hydraulic pump','Boiler','Steam pumping engine'],['Boiler','Steam pumping engine','Hydraulic pump','Accumulator','Drive engine and cog']),
      entry('The crank belongs to the engineer whose family crest influenced the flywheel finish. Visit the Steam Pumping Engines stop at Tower Bridge’s own exhibit and enter his surname.',['Armstrong','William Armstrong','Sir William Armstrong'])
    ],
    17:[
      pick('Inspect the original historical bridge problem. How many of its land areas had an odd number of bridges attached?',['0','2','4'],'4'),
      puzzle('Repair a pocket-sized city. Add ONE bridge and carry a letter from A (Desk) to B (Stairs), using all eight bridges once. You may undo any crossing.',(host,api)=>{panel(host);bridgesRoom(host,api);})
    ],
    18:[
      pick('Consult the 1838 Wheatstone demonstration described on Stereoscope. Choose the optical furniture he actually presented.',['Two mirrors','A single prism','One magnifying lens'],'Two mirrors'),
      pick('Set both mirror dials in the viewer to the documented viewing angle.',['30°','45°','60°'],'45°',{bonus:true}),
      puzzle('Fit each object into the storage room from its two recorded views. Then select the matching object and place it on the latch.',(host,api)=>{panel(host);photoRoom(host,api);})
    ],
    19:[
      puzzle('In River bifurcation, follow the linked natural waterway connecting the Orinoco and Amazon systems. Return with the direction of flow.',answerTable('Fill the three sockets on the water tray.',[
        ['source','Upper source',['Casiquiare canal','Rio Negro','Orinoco'],'Orinoco'],
        ['branch','Natural branch',['Orinoco','Casiquiare canal','Rio Negro'],'Casiquiare canal'],
        ['receive','Receiving river',['Rio Negro','Orinoco','Casiquiare canal'],'Rio Negro']
      ],{source:'The source is the river the natural waterway branches away from.',branch:'Use the name of the waterway you visited.',receive:'Where does the named waterway empty?'})),
      puzzle('Send one receipt down each of the source’s two valid routes in a single pull.',riverGates)
    ],
    20:[
      puzzle('Orient the table, then fit the places and waters. Consult the orientation section and the engraved placemats.',compassTable),
      pick('Read the tokens clockwise, starting with the largest sector. ASIA bears THE; EUROPE bears CHAIR; AFRICA bears SECOND. Around you, four chairs have numbered tacks. Which one do you pull out?',['Chair 1','Chair 2','Chair 3','Chair 4'],'Chair 2')
    ],
    21:[
      puzzle('Bring two model gondolas into balance after their boats float in. Consult the lift’s operation and its linked physical principle.',answerTable('Both gondolas initially hold 12 equal mass units of water. The overflow keeps the waterline unchanged. The left boat has mass 3 and the right boat mass 1. Enter the remaining water in each and the extra ballast needed on the right.',[
        ['left','Left water mass',['8','9','10','11','12'],'9'],
        ['right','Right water mass',['8','9','10','11','12'],'11'],
        ['ballast','Extra ballast on right',['0','1','2','3'],'0']
      ],{left:'The left boat displaces its own mass from the water.',right:'Check the smaller boat against the maintained waterline.',ballast:'Compare each boat plus its remaining water.'}),{bonus:true}),
      pick('The ceiling chute is at the top of one real wheel journey, before the two additional locks. Select that landing.',['11 metres','24 metres','35 metres'],'24 metres')
    ],
    22:[
      sequence('Open Break of gauge and follow the article for adjustable wheelsets. Keep the birthday cake on board. Sequence this toy changer’s five jobs before putting the trolley back on its wheels.',['Lock wheels','Return weight to wheels','Unlock wheels','Support frame on guides','Shift wheels'],['Support frame on guides','Unlock wheels','Shift wheels','Lock wheels','Return weight to wheels']),
      puzzle('Program the shift you just sequenced; the icing must stay level.',answerTable('The wheel-centre span changes from 90 mm to 60 mm, with the trolley centreline fixed. Both wheels move symmetrically. Specify direction and travel for each.',[
        ['dir','Direction relative to centreline',['Outward','Inward'],'Inward'],
        ['d','Distance EACH wheel travels',['5 mm','15 mm','30 mm','60 mm'],'15 mm']
      ],{dir:'The new tracks are narrower than the old ones.',d:'The width changes across two wheels. Split the difference equally.'}))
    ],
    23:[
      puzzle('Fit a paper belt that can visit both sides of a shift record without lifting the pencil. Collect the two witnesses’ impressions.',shiftBelt),
      pick('Compare the developed fields. A2 · NELL / ARRIVALS / SHIFT 04. B2 · NELL / DEPARTURES / SHIFT 04. Which situation accounts for all six entries?',['One worker witnessing two desks','Two workers sharing a shift','A duplicate copy of the same desk report'],'One worker witnessing two desks')
    ],
    24:[
      pick('Follow the meeting-track link from Single-track railway. Fit the piece that lets opposing trains pass safely, then test both switches.',['Fit and test a turntable','Fit and test a passing loop','Fit and test a dead end'],'Fit and test a passing loop',{bonus:true}),
      puzzle('Work the miniature railway. Deliver a three-car outbound and two-car inbound via a two-car loop.',passLoop),
      puzzle('The two railway receipts now have to cross the office boundary.',answerTable('The cut-out on your side says INCOMING. The other slot’s arrow points under the glass.',[
        ['near','Slot on your side',['ARRIVALS','DEPARTURES'],'ARRIVALS'],
        ['far','Slot pointing under the glass',['ARRIVALS','DEPARTURES'],'DEPARTURES']
      ],{near:'Match the slip to the named receiving side.',far:'The outgoing slip passes through.'})),
      puzzle('Try a drawing and see who answers.',glassReply)
    ]
  };

  const chapters = [
  {
    "n": 13,
    "title": "The Floor That Won’t Stay Put",
    "scene": "Upstairs is a flat brass map. When you put a foot on it, a station shifts under your shoe.\n\nBeneath the glass, something with your ticket number rattles away on a little train.\n\nSomeone has pencilled a merciful correction on the route board. “I shortened the walk. The room’s still there. —N”",
    "goal": "Find the department that employed the first diagram’s designer and change lines at its original interchange mark.",
    "sources": [
      {
        "label": "Tube map · History › Beck's maps",
        "url": "https://en.wikipedia.org/wiki/Tube_map",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1389900075",
        "evidence": "Beck's early diagram used ticks at ordinary stations and diamonds at interchanges. Its designer's linked biography is Harry Beck."
      },
      {
        "label": "Harry Beck · Biography",
        "url": "https://en.wikipedia.org/wiki/Harry_Beck",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1380216012",
        "evidence": "Beck began work as a draughtsman in the London Underground Signals Office."
      }
    ],
    "hints": [
      "Look for the designer’s name on the map article.",
      "On his biography, find the office he drew for. Then return to Beck’s maps on the first page.",
      "The Signals Office hired the draughtsman. Look for the diamond at Press."
    ],
    "ending": "The train delivers the ticket beneath a door with two empty nail holes. Its brass nameplate has been taken down."
  },
  {
    "n": 14,
    "title": "The Long Way Fits",
    "scene": "The corridor narrows until it is no taller than a brass drawer pull.\n\nInside, a rolled-up road rustles when you breathe on it. Five city stamps wait in their boxes.\n\nNell has sewn a paper pocket on the back. Inside is a button with STAFF scratched into it.",
    "goal": "Rebuild the museum’s road scroll using the three cities that receive special decoration on its historical model.",
    "sources": [
      {
        "label": "Tabula Peutingeriana · Map description",
        "url": "https://en.wikipedia.org/wiki/Tabula_Peutingeriana",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1381678392",
        "evidence": "Rome, Constantinople and Antioch receive special illustrations on this long road scroll. It records distances along roads while distorting geography."
      }
    ],
    "hints": [
      "Clasp numbers are the museum’s; city selection comes from the real scroll.",
      "Near the map’s description, look for cities singled out for decoration.",
      "Keep Rome, Constantinople and Antioch. Their clasp numbers settle the order."
    ],
    "ending": "With the three folds aligned the corridor snaps back to normal height. The button fits a hole in your ticket exactly."
  },
  {
    "n": 15,
    "title": "The Sea in the In-Tray",
    "scene": "A blue-green puddle spreads toward the two empty nail holes. There is a paper harbour on its surface.\n\nEvery boat has a street name on it. Every street ends at the edge of the water.\n\nThe margin says, “They gave me only one stamp. I could still draw an arrow.”",
    "goal": "Identify a coastal chart, then navigate a paper pilot by its old wind names.",
    "sources": [
      {
        "label": "Portolan chart · Lead",
        "url": "https://en.wikipedia.org/wiki/Portolan_chart",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1388819287",
        "evidence": "In these charts, toponyms are written perpendicular to the shoreline. The charts focus on coasts and show webs of straight lines."
      },
      {
        "label": "Compass rose · Modern depictions › eight winds table",
        "url": "https://en.wikipedia.org/wiki/Compass_rose",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1377781252",
        "evidence": "Among eight traditional wind names, Levante is east, Greco is northeast and Ponente is west."
      }
    ],
    "hints": [
      "Read the coast, then read the winds.",
      "The inked names cross the coast at right angles. Translate the helm order using the eight-wind table.",
      "Start with two pegs east. Then go one northeast and one west."
    ],
    "ending": "At the berth a route card falls from the hull. Nell has written two destinations on it in ink that never quite dries."
  },
  {
    "n": 16,
    "title": "The Museum Out of Town",
    "scene": "The next drawer opens onto London. A toy ship sits in the model road like a rude question.\n\nA smiling museum guide on the folding cover has been crossed out. Someone drew a person fixing a pipe instead.\n\nYou turn the handle, and precisely nothing happens.",
    "goal": "Visit Tower Bridge’s own Engine Rooms page and reconstruct the energy path in a cutaway toy; choose what part of the bridge will move.",
    "sources": [
      {
        "label": "Tower Bridge · Lead; Design › Hydraulic system",
        "url": "https://en.wikipedia.org/wiki/Tower_Bridge",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1386791768",
        "evidence": "Two upper walkways remain between the towers while a pair of lower roadway leaves, called bascules, rise for ships."
      },
      {
        "label": "Tower Bridge · Victorian Engine Rooms",
        "url": "https://www.towerbridge.org.uk/stories/how-did-the-engine-rooms-work",
        "evidence": "In the historic system, boilers fed steam engines that operated hydraulic pumps. Accumulators stored the pressure before the drive cog moved. William Armstrong chose the flywheel colour in reference to his family crest."
      }
    ],
    "hints": [
      "On Wikipedia, distinguish the upper pedestrian crossing from the movable roadway.",
      "On the official exhibit use the room links, and read the text under Steam Pumping Engines.",
      "The boiler feeds the steam engine; the pump charges the accumulator before the cog turns. Armstrong’s crest settles the handle."
    ],
    "ending": "As the model opens, your tiny ship passes between its raised leaves. A thin line of daylight appears under the missing staff door, then goes dark."
  },
  {
    "n": 17,
    "title": "The Bridge You’re Allowed to Add",
    "scene": "The puddle becomes a city you can hold in one hand. You recognise the four islands of a puzzle somebody gave up on.\n\nA supervisor’s rubber stamp says IMPOSSIBLE in three languages.\n\nBeside it, in Nell’s smaller handwriting: “I asked for another bridge. They thought I was making a joke.”",
    "goal": "Install one crossing in an impossible bridge network, then take a postbag from A to B over every bridge once.",
    "sources": [
      {
        "label": "Seven Bridges of Königsberg · Euler's analysis",
        "url": "https://en.wikipedia.org/wiki/Seven_Bridges_of_K%C3%B6nigsberg",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1382855268",
        "evidence": "Königsberg's four land areas all have odd bridge counts. For a walk using each edge once, at most the start and finish may have odd counts. The article links to Eulerian trail."
      },
      {
        "label": "Eulerian path · Lead; Definition",
        "url": "https://en.wikipedia.org/wiki/Eulerian_path",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1388275772",
        "evidence": "In a connected undirected graph with two odd vertices, a trail using every edge once begins at one odd vertex and finishes at the other."
      }
    ],
    "hints": [
      "Ordinary stops need a bridge in and another out. Start and finish each need one spare.",
      "Count the ends of the seven bridges touching each letter. Which two need their oddness taken away?",
      "Install CD. From A you can start 1,3,7,5; several completions work."
    ],
    "ending": "Your added crossing stays on the map. For the first time an alteration you made remains after you shut a drawer."
  },
  {
    "n": 18,
    "title": "Two Bad Photographs",
    "scene": "Two photographs slip out of the city. Both show a storage room. In both, the hook marked STAFF is empty.\n\nThe back of one print says, “My right.” The back of the other says, “Your other right.”\n\nA square of carpet in both photographs looks worn enough for someone to have stood there a long time.",
    "goal": "Build the historical viewer, then use two flat views to find which object sits inside a concealed drawer.",
    "sources": [
      {
        "label": "Stereoscope · History › Wheatstone stereoscope",
        "url": "https://en.wikipedia.org/wiki/Stereoscope",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1389573568",
        "evidence": "Wheatstone's 1838 presentation used two mirrors angled 45 degrees to the eyes so each eye saw its assigned side picture; the two perspectives can yield depth."
      },
      {
        "label": "Charles Wheatstone · Lead",
        "url": "https://en.wikipedia.org/wiki/Charles_Wheatstone",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1383299444",
        "evidence": "Wheatstone is credited with inventions including the stereoscope. His biography is linked in the device's account of the mirror demonstration."
      }
    ],
    "hints": [
      "The article distinguishes which instrument Wheatstone showed in 1838.",
      "Start halfway between the left and right measurements. The difference between this midpoint and either view is depth.",
      "For the key, the midpoint of 4 and 0 is 2. Its height is 2 and its depth is 2."
    ],
    "ending": "A key slides out of the real wall beside you. It is attached to a wooden spoon too big to lose. Nell wrote KETTLE on the spoon."
  },
  {
    "n": 19,
    "title": "A River Files Its Own Appeal",
    "scene": "The spoon opens a kitchen drawer. A river runs through the place where the forks should be.\n\nA blue pencil has written OWNER OF THIS WATER and underlined OWNER twice.\n\nA second hand, in green, has drawn a fork through the underline.",
    "goal": "Correct a clerk’s water-routing diagram, then send two floating receipts to different river systems from the same source.",
    "sources": [
      {
        "label": "River bifurcation · Examples",
        "url": "https://en.wikipedia.org/wiki/River_bifurcation",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1381266038",
        "evidence": "One linked example connects the Orinoco river system to the Amazon system through the Casiquiare canal and the Rio Negro."
      },
      {
        "label": "Casiquiare canal · Lead; Geography",
        "url": "https://en.wikipedia.org/wiki/Casiquiare_canal",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1367388130",
        "evidence": "This natural waterway branches off the upper Orinoco and flows into the Rio Negro, which belongs to the Amazon system."
      }
    ],
    "hints": [
      "Follow a river mentioned as a connection between drainage basins.",
      "Check the linked canal’s source and receiving river; its name does not mean someone dug it.",
      "The Orinoco feeds the Casiquiare, which feeds the Rio Negro. Leave both routes open at once."
    ],
    "ending": "For the first time the office printer issues two honest receipts for one thing. A third slip follows: REQUEST FILED BY NELL, PRIOR TO DISAPPEARANCE."
  },
  {
    "n": 20,
    "title": "The Direction of Breakfast",
    "scene": "A round breakfast table keeps four places set. An egg cup marks the direction of sunrise.\n\nOne chair has a permanent depression in its cushion. It is the only object in the whole museum that looks comfortable.\n\nYou turn the egg cup over. In tiny pencilled letters: “I used to bring the crossword in early.”",
    "goal": "Restore the orientation, regions and boundaries of a medieval map so Nell’s note can be read in its original order.",
    "sources": [
      {
        "label": "T and O map · Boundaries, center and orientation",
        "url": "https://en.wikipedia.org/wiki/T_and_O_map",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1389382784",
        "evidence": "Many T–O maps are oriented east. In a common form Asia takes one half and the other two continents share the other half. The O is the surrounding ocean; the T consists of the Mediterranean, Nile and Don. Orientation varies across examples."
      }
    ],
    "hints": [
      "The article calls out the boundaries, centre and orientation together.",
      "Take the most common top direction from the page; a half belongs to one continent.",
      "East up, Asia above; Africa below right. The oceans belong outside the T. Read clockwise to choose a chair."
    ],
    "ending": "The second seat unfolds into a desk. Under it is an unsigned half of a staff shift slip. The other chair stays set for breakfast."
  },
  {
    "n": 21,
    "title": "The Kettle Lift",
    "scene": "The staff kitchen has two sinks and no floor between them. Somebody has floated the kettle in one sink like a boat.\n\nThe spoon key fits its lid. Inside: a single pink sugar packet and half a shift receipt.\n\nA letter chute is painted on the ceiling. Your lunch break appears to be over.",
    "goal": "Use a real boat lift’s counterintuitive balance to send a floating parcel up to a specific landing.",
    "sources": [
      {
        "label": "Falkirk Wheel · Operation › Structure",
        "url": "https://en.wikipedia.org/wiki/Falkirk_Wheel",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1389229791",
        "evidence": "Floating boats push out their own weight of water. At the same water level, a caisson has the same total load even after a boat enters. The wheel lifts 24 m and two more locks supply 11 m."
      },
      {
        "label": "Archimedes' principle · Lead",
        "url": "https://en.wikipedia.org/wiki/Archimedes'_principle",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1350242820",
        "evidence": "The buoyant force equals the weight of fluid displaced. For a freely floating boat this equals the boat's weight."
      }
    ],
    "hints": [
      "Open the linked principle in the real wheel's Operation description.",
      "The marked waterline is maintained by the overflow. Boat plus remaining water weighs the same as before.",
      "Left water 9, right 11, neither needs ballast. Look for the wheel's own lift height before any further locks."
    ],
    "ending": "Water drains away with the sound of someone taking a breath. Two half-signatures kiss at their torn edges, but a fold still hides the names."
  },
  {
    "n": 22,
    "title": "Letters Too Wide for the Door",
    "scene": "The kitchen trolley slams to a stop where the floorboards draw closer together.\n\nA parcel on it contains a birthday cake iced with the words PLEASE KEEP LEVEL. A crumb has survived three inventory audits.\n\nThe little pink sugar packet has the same bakery stamp. Nell must have bought her breakfast on the way in.",
    "goal": "Carry the cake between incompatible gauges without taking it off its trolley.",
    "sources": [
      {
        "label": "Break of gauge · Bogie exchange and variable gauge",
        "url": "https://en.wikipedia.org/wiki/Break_of_gauge",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1385677292",
        "evidence": "Break of gauge links to Variable gauge as one way through a change of track width without unloading cargo."
      },
      {
        "label": "Variable gauge · Gauge changer",
        "url": "https://en.wikipedia.org/wiki/Variable_gauge",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1387093337",
        "evidence": "A changer supports the vehicle and unlocks the wheels, guides them to their new spacing, relocks them and puts weight back on them. Variable wheel spacing permits an unbroken journey."
      }
    ],
    "hints": [
      "Find a solution using the vehicle's own wheels.",
      "The guide rails carry the load before the wheels unlock. The gauge change is the total across both sides.",
      "90 to 60 shrinks the total by 30; each wheel moves in 15. Relock before putting weight back."
    ],
    "ending": "The trolley arrives with the icing intact. One name is on its delivery slip: NELL, INCOMING DESK. The final letter is all but smudged away."
  },
  {
    "n": 23,
    "title": "Please Sign Both Sides",
    "scene": "There is an ink pad in the last drawer and a strip slit exactly where two signatures should meet.\n\nOne side says ARRIVALS. The other says DEPARTURES. The same small burn runs through both.\n\nOn the wall, a rule has finally been put in plain words: ONE PERMANENT ADDRESS PER MEMBER OF STAFF.",
    "goal": "Recover both witness signatures and establish which person staffed both desks on the same shift.",
    "sources": [
      {
        "label": "Möbius strip · Lead; Applications",
        "url": "https://en.wikipedia.org/wiki/M%C3%B6bius_strip",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1385173133",
        "evidence": "Joining a strip after a half turn lets a continuous path visit what were both sides of the original paper."
      }
    ],
    "hints": [
      "Read the article’s opening construction; the paper model can be flipped on screen to inspect its two unjoined faces.",
      "Passing the joined seam after a half-turn visits the other printed lane.",
      "Stamp at the second click, then four clicks later. Compare the person, shift and desk fields independently."
    ],
    "ending": "A carbon memo drops free in Nell's handwriting: “I handed the keys to myself; we were short that night. I signed twice because I was there twice.” The blank nameplate slides sideways. Behind it is glass."
  },
  {
    "n": 24,
    "title": "Someone Is Still at Work",
    "scene": "On the far side of the staff glass, a short train waits at a platform with a plate over its name.\n\nYou can just see a hand resting on its dispatch lever. It has an ordinary blue sticking plaster on one thumb.\n\nOn your side there are two bells. The one marked OUTGOING has rusted from disuse.",
    "goal": "Deliver the paired receipts through opposing routes, then establish that the person on the other side of the glass can answer you.",
    "sources": [
      {
        "label": "Single-track railway · Passing loops",
        "url": "https://en.wikipedia.org/wiki/Single-track_railway",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1327914667",
        "evidence": "The article links to the short section of doubled track that allows opposing trains to meet and pass. One train can wait off the main line."
      },
      {
        "label": "Passing loop · Lead",
        "url": "https://en.wikipedia.org/wiki/Passing_loop",
        "pin": "https://en.wikipedia.org/w/index.php?oldid=1380376304",
        "evidence": "If one train is too long for a loop, the other train must use the loop so that the long one can pass on the main. The shorter train normally arrives first and leaves second."
      }
    ],
    "hints": [
      "Follow the article link about meeting a train coming the other way.",
      "The loop capacity is two, and only a waiting train has to fit inside it.",
      "Park the two-car inbound. Move the three-car outbound all the way through. Release inbound, send both slips, then try drawing something for the other person."
    ],
    "ending": "The woman turns her badge right side up for you. NELL. Beneath your drawing, she writes: “Good. Bring the cake.” Both route lamps stay lit; the glass still divides the office. Two counterfoils drop into a clear sleeve clipped to your journal. Through the glass Nell presses her outgoing and incoming marks against yours. Each route now shows a returned receipt credited to both sides. The paired-route glass seal stays in the journal for the final shift.",
    "journalGrant": {
      "id": "paired-route-glass-seal",
      "trigger": "First chapter 24 clear, atomically with the clear",
      "record": "Incoming mark with returned receipt credited to both sides; outgoing mark with returned receipt credited to both sides.",
      "persistence": "Story journal, replay-safe; independent of the chapter card and midpoint grant.",
      "use": "Chapter 36"
    }
  }
];
  (window.OACampaignChapters ||= []).push(...chapters.map(chapter => ({...chapter, steps: steps[chapter.n]})));
})();
