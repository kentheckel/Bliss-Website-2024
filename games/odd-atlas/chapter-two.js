(() => {
  'use strict';
  const slips = [
    {mark:'Boat', day:21, holes:3, words:['ROAD','YARD','QUAY']},
    {mark:'Gull', day:14, holes:2, words:['EAST','OLD','LOW']},
    {mark:'Key', day:16, holes:1, words:['BELL','NET','FERRY']},
  ];
  const titles = ['The night post','The forwarding desk','The tide register','The under-quay line','A letter with no ending','The night post'];
  const rewards = ['deadletter','tideclock','pneumatictube'];
  const awardNames = ['Dead Letter Office','Tide Clock','Pneumatic Tube'];
  const nextLines = [
    'By morning, everyone in town had borrowed a spoon.',
    'The smallest lighthouse in the world lit its candle.',
    'There was one more letter under the door.'
  ];
  const reaction = [
    'A spoon taps on the far window. Somebody has drawn a tiny crown on it.',
    'A match flares on the far bank. A jam jar glows on the sill.',
    'Across the water, a girl folds a fresh sheet into an envelope.'
  ];
  const hints = [
    [],
    ['Turn each slip over. The perforations choose one of the three word windows on its face.',
      'File the chosen words by postmark date, earliest first. You can lift a filed slip out again.',
      'Gull (14th), window 2. Key (16th), window 1. Boat (21st), window 3. Stamp OLD BELL QUAY.'],
    ['The tide wheel counts high waters, not civil days. Start from the high water in Monday’s log.',
      'Two advances reach the first Tuesday high, 07:02. The ferry’s flag goes up 95 minutes later.',
      'Leave the tide wheel at Tuesday 07:02. Set the dispatch register to 08:37, then punch the ticket.'],
    ['Try a puff of air after rotating a valve. A lit pipe shows how far air got; both ends of a joint have to meet.',
      'From the inlet the line goes down, right, up, up, right, then out. Count the fixed elbow too.',
      'Set A to south + west, B to west + north, C to east + south. Four bends need collar 3. Dispatch the capsule.']
  ];
  const clamp = (value, min, max, fallback = min) => Number.isInteger(value) && value>=min && value<=max ? value : fallback;
  const clean3 = (arr, limit, fallback) => [0,1,2].map(i => clamp(arr?.[i],0,limit,fallback));
  function stateOf(story) {
    if (!story.chapterTwo || typeof story.chapterTwo !== 'object' || Array.isArray(story.chapterTwo)) story.chapterTwo = {};
    const s = story.chapterTwo;
    s.step = clamp(s.step,0,5);
    s.selected = clamp(s.selected,0,2);
    s.windows = clean3(s.windows,3,0);
    s.back = Array.isArray(s.back) ? [0,1,2].map(i=>s.back[i]===true) : [false,false,false];
    s.order = Array.isArray(s.order) ? [...new Set(s.order.filter(i=>Number.isInteger(i)&&i>=0&&i<3))].slice(0,3) : [];
    s.cycle = clamp(s.cycle,0,4);
    s.register = [clamp(s.register?.[0],0,23),clamp(s.register?.[1],0,5),clamp(s.register?.[2],0,9)];
    s.valves = clean3(s.valves,3,0);
    s.collar = clamp(s.collar,1,4,1);
    s.hints = clean3(s.hints,3,0);
    s.attempts = clean3(s.attempts,999,0);
    s.ending = clamp(s.ending,0,2,0);
    return s;
  }
  const status = story => {
    const step = clamp(story?.chapterTwo?.step,0,5);
    return {title:titles[step], detail:step===5 ? 'Chapter complete · Letter delivered' : ['An unopened night-shift ledger.','Three slips and an undeliverable address.','Restore the departure time.','A capsule is waiting at the inlet.','There is room on the last page.'][step], started:step>0, complete:step===5};
  };
  const btn=(act,txt,val='',cl='os-choice',attrs='')=>`<button type="button" class="os-btn ${cl}" data-c2="${act}" data-val="${val}" ${attrs}>${txt}</button>`;
  const talk=(name,p)=>`<section class="os-talk"><div class="os-sender"><span class="os-avatar" aria-hidden="true">${name[0]}</span><span>${name}</span><i></i></div>${p.map(t=>`<p>${t}</p>`).join('')}</section>`;
  const casebook=(n,act)=>`<details class="os-casefile"><summary>Your case file · ${n} ${n===1?'card':'cards'}</summary>${rewards.slice(0,n).map((id,i)=>btn(act,`<img src="./assets/cards/${id}.webp" alt=""><span><small>Archive Edition</small><b>${awardNames[i]}</b></span><span class="os-inspect">Inspect</span>`,id,'os-evidence')).join('')}</details>`;
  const lognote=(name,body)=>`<section class="c2-log"><h2>${name}</h2>${body}</section>`;
  const head=(name,code)=>`<div class="os-machine-head"><span>${name}</span><span>${code}</span></div>`;
  function paper(s) {
    const i=s.selected, slip=slips[i], filed=s.order.includes(i), chosen=s.windows[i];
    return `<section class="os-machine">${head('Forwarding slips','01')}
      <div class="c2-tabs" role="group" aria-label="Choose a slip">${slips.map((x,j)=>btn('slip',x.mark,j,'c2-tab',`aria-pressed="${i===j}"`)).join('')}</div>
      <div class="c2-slip ${s.back[i]?'c2-reverse':''}"><div class="c2-slip-top"><small>Harbour Post</small><b>${slip.mark} slip</b></div>
      ${s.back[i]? `<div class="c2-stamp">SEP <strong>${slip.day}</strong></div><div class="c2-punch" aria-label="${slip.holes} punched holes">${'<i></i>'.repeat(slip.holes)}</div><p>Postmark · ${slip.day} September · ${slip.holes} ${slip.holes===1?'hole':'holes'}</p>`:
      `<div class="c2-windows" role="group" aria-label="Word windows">${slip.words.map((word,k)=>btn('window',`<small>${k+1}</small><b>${word}</b>`,k+1,'c2-window',`aria-pressed="${chosen===k+1}" aria-label="Window ${k+1}: ${word}"`)).join('')}</div><p>Turn the slip over to check its date and holes. Choose one word on the front, then file the slip.</p>`}</div>
      <div class="c2-slip-actions">${btn('turn',s.back[i]?'Look at the front':'Turn slip over')}${btn('fileSlip',filed?'Filed': 'File this slip','', 'os-choice', filed||!chosen?'disabled':'')}</div></section>
      <section class="os-machine">${head('Address · filing order','↓')}<div class="os-cutline">${[0,1,2].map(k=>{
        const n=s.order[k];return n===undefined?`<div class="os-slot"><small>${k+1}</small><span>Empty</span></div>`:btn('lift',`<small>${slips[n].mark}</small><b>${slips[n].words[s.windows[n]-1]||'—'}</b>`,k,'os-slot os-filled',`aria-label="Lift ${slips[n].mark} slip from position ${k+1}"`);
      }).join('')}</div><div class="os-machine-foot">Tap a filed slip to lift it out.</div></section>
      ${btn('stamp','Stamp the address','','os-primary',s.order.length<3?'disabled':'')}`;
  }

  function tideTime(cycle) {
    const minutes=6*60+12+cycle*(12*60+25);
    return {day:['Mon','Tue','Wed'][Math.floor(minutes/1440)],hr:Math.floor(minutes%1440/60),min:minutes%60};
  }
  const z=n=>String(n).padStart(2,'0');
  const drum=(name,i,value,last)=>`<label><span>${name}</span><select data-drum="${i}" aria-label="${name}">${Array.from({length:last+1},(_,n)=>`<option value="${n}" ${n===value?'selected':''}>${i===0?z(n):n}</option>`).join('')}</select></label>`;
  function tide(s) {
    const t=tideTime(s.cycle), reg=s.register;
    return `<section class="os-machine">${head('Harbour tide register','02')}
      <div class="c2-tide"><div class="c2-clock" aria-hidden="true"><i style="transform:rotate(${(t.hr%12+t.min/60)*30}deg)"></i><b style="transform:rotate(${t.min*6}deg)"></b><span></span></div>
      <div><small>High-water wheel</small><strong>${t.day} ${z(t.hr)}:${z(t.min)}</strong><span>${s.cycle} ${s.cycle===1?'interval':'intervals'} from the log</span></div></div>
      <div class="c2-slip-actions">${btn('wheel','Previous high',-1,'os-choice',s.cycle===0?'disabled':'')}${btn('wheel','Next high',1,'os-choice',s.cycle===4?'disabled':'')}</div>
      <div class="c2-register"><div><small>Dispatch register</small><b>${z(reg[0])}:${reg[1]}${reg[2]}</b></div><div class="c2-drums">${drum('Hour',0,reg[0],23)}${drum('Tens of minutes',1,reg[1],5)}${drum('Minutes',2,reg[2],9)}</div></div></section>
      ${btn('punch','Punch the dispatch ticket','','os-primary')}`;
  }

  // Port order is clockwise. Every real pipe has two ends; the blank bays
  // are unconnected. The same connectivity drives the railway-like diagram,
  // the moving test light, the accessible route report and the solution.
  const dirs=['north','east','south','west'];
  const stepX=[0,1,0,-1], stepY=[-1,0,1,0];
  const ports=[[50,0],[100,50],[50,100],[0,50]];
  const rotCells=[3,7,1];
  const fixed={2:[1,3],4:[0,2],6:[0,1]};
  const names=['','C','Outlet','A','Riser','','Fixed elbow','B',''];
  function portsAt(cell,valves){
    const k=rotCells.indexOf(cell);return k<0?fixed[cell]:[valves[k],(valves[k]+1)%4];
  }
  function trace(valves){
    let col=0,row=1,enter=3,bends=0;const path=[],seen=new Set();
    for(let i=0;i<12;i++){
      const cell=row*3+col, pair=portsAt(cell,valves);
      if (!pair?.includes(enter)) return {path,bends,stop:`Air stops at ${names[cell]||'a blank bay'}. The incoming ${dirs[enter]} edge has no connection.`};
      if(seen.has(cell))return {path,bends,stop:'Air circles back to an earlier junction.'};
      seen.add(cell);path.push(cell);const out=pair.find(x=>x!==enter);
      if((out+2)%4!==enter)bends++;
      col+=stepX[out];row+=stepY[out];
      if(col===3&&row===0)return {path,bends,ok:true};
      if(col<0||col>2||row<0||row>2)return {path,bends,stop:'Air escapes at the outside edge before it reaches the outlet.'};
      enter=(out+2)%4;
    }
    return {path,bends,stop:'The test carrier returns to the inlet.'};
  }
  const tubeLine=pair=>{
    if(!pair)return '';
    const a=ports[pair[0]], b=ports[pair[1]];
    return `M${a.join(',')} Q50,50 ${b.join(',')}`;
  };
  function tubes(s){
    const run=s.tested?trace(s.valves):null;
    const cells=Array.from({length:9},(_,c)=>{
      const valve=rotCells.indexOf(c),pair=portsAt(c,s.valves), route=run?.path.indexOf(c)??-1;
      if (!pair) return '<div class="c2-bay" aria-hidden="true"></div>';
      const label=pair.map(x=>dirs[x]).join(' + ');
      const picture=`<svg viewBox="0 0 100 100" aria-hidden="true"><path class="c2-pipe-border" d="${tubeLine(pair)}"/><path class="c2-pipe" d="${tubeLine(pair)}"/>${route>=0?`<path class="c2-air" style="--i:${route}" d="${tubeLine(pair)}"/>`:''}</svg><small>${names[c]}</small>`;
      return valve<0?`<div class="c2-bay c2-fixed" aria-label="${names[c]}: ${label}">${picture}</div>`:
        btn('rotate',picture,valve,'c2-bay c2-valve',`aria-label="Rotate ${names[c]}, currently ${label}"`);
    }).join('');
    return `<section class="os-machine">${head('Pneumatic switchboard','03')}
      <div class="c2-board-frame"><span class="c2-inlet">IN</span><span class="c2-outlet">OUT</span><div class="c2-board">${cells}</div></div>
      <p class="c2-caption">Air enters A from the west. The outlet is east of the top-right bay. Tap a brass valve to rotate it.</p>
      <details class="os-description"><summary>Read the pipe map</summary><p>Top row: blank, valve C, east–west outlet. Middle: valve A, north–south riser, blank. Bottom: fixed north–east elbow, valve B, blank. ${rotCells.map((c,i)=>`${names[c]} now connects ${portsAt(c,s.valves).map(d=>dirs[d]).join(' and ')}.`).join(' ')}</p></details>
      <div class="c2-pressure"><label>Pressure collar <select data-collar>${[1,2,3,4].map(n=>`<option value="${n}" ${s.collar===n?'selected':''}>${n}</option>`).join('')}</select></label>${btn('test','Test with air','','os-choice')}</div>
      ${run?`<div class="c2-readout" role="status">${run.path.length?'Air crossed '+run.path.map(c=>names[c]).join(' · ')+'. ':''}${run.ok?`Outlet reached. The test registers ${run.bends} bends.`:run.stop}</div>`:''}</section>
      ${btn('send','Dispatch the capsule','','os-primary')}`;
  }

  function page(s) {
    switch(s.step) {
      case 0:return `<div class="c2-cover"><div class="c2-ledger-mark">H.P.</div><div><small>SHIFT LEDGER</small><b>Harbour Post</b><span>Night service</span></div></div>`+
        talk('Edie',['The little post office on the harbour wall closes for good at noon. Its night clerk has put one envelope aside.','“Every year on the same date this comes back. Last shift of my life. I’d rather not stamp RETURN again.”'])+
        `<fieldset class="os-field"><legend>What will you write beside your name in the shift ledger?</legend><div class="os-options">${btn('start','Relief clerk','clerk')}${btn('start','Reader in residence','reader')}</div></fieldset>`;
      case 1:return talk('Edie',[s.role==='reader'?'“Reader in residence. That’s an awfully grand title for someone with a rubber stamp. I’ll allow it.”':'“Relief clerk. Good. You’re already one up on me. Nobody relieved me for forty-three years.”','Three forwarding slips came loose from the envelope. Back when addresses washed off in the spray, clerks used three word windows on each slip.'])+
        lognote('Postal rule 12','<p>Count the holes punched in the back of each slip. One hole selects word 1, two select word 2, three select word 3. File the slips from the earliest postmark to the latest.</p>')+paper(s);
      case 2:return talk('Edie',['“Old Bell Quay. Well, there’s your problem. The Old Bell is a boat. The quay goes with it.”','The boat is a floating reading room. A retired ferry captain used to tie it alongside the post office for exactly one collection. The dispatch drum still has its timetable.'])+
        lognote('Launch instructions','<p>Log: Monday high water, 06:12. This mechanical dial advances <b>12 hours 25 minutes</b> between highs. Use the <b>first high on Tuesday</b>.</p><p>Dispatch <b>95 minutes after</b> that high. Set the tide wheel and the dispatch register before punching.</p>')+tide(s)+casebook(1,'inspect');
      case 3:return talk('Edie',['“Tuesday, 08:37. Look at that. The old girl still keeps her appointment.” Across the harbour, a narrow green boat has tied up beneath a copper pipe.','The envelope fits a leather capsule. The wall diagram is intact, but somebody turned the three brass diverters when the line closed.'])+
        lognote('Engineer’s test strip','<p>Connect the inlet to the outlet. This line’s calibration is <b>two bends → collar 1, three → 2, four → 3, five → 4</b>. Include fixed bends. Test with air to see the bend count. Set the collar and dispatch the capsule to deliver the letter.</p>')+tubes(s)+casebook(2,'inspect');
      case 4:return talk('Edie',['The capsule taps against the far window. A girl in an enormous yellow coat catches it. She turns out a page and reads its last line aloud:','<em>“At that moment, something very small and entirely unexpected happened.”</em>','The captain and his little sister used to write a book one sentence at a time, back and forth across the harbour. The captain sold the boat. His sister kept posting. The new owners never knew it was their turn.','The girl sends back a pencil. Edie takes off her RETURN stamp and sets it in a drawer. “Your shift,” she says.'])+
        `<fieldset class="os-field"><legend>Choose any sentence to finish the story and send your reply.</legend><div class="os-options">${nextLines.map((line,i)=>btn('end',line,i)).join('')}</div></fieldset>`+casebook(3,'inspect');
      default:return `<div class="c2-receipt"><small>Harbour Post · delivery receipt</small><strong>Old Bell Quay</strong><span>Tuesday · 08:37 · Delivered</span></div>`+
        talk('Edie',[reaction[s.ending],'Edie inks a different stamp. DELIVERED. The date wheel sticks a little; it has been a long time.'])+
        `<div class="os-reply"><small>Your line in the book</small><p>${nextLines[s.ending]}</p></div>`+casebook(3,'inspect');
    }
  }

  function render(container,api,nav){
    const s=stateOf(api.state.story), step=s.step, active=step>=1&&step<=3, n=step-1;
    // A solve is saved before the reward operation. Retrying a missed award
    // also recovers a previous build or an interruption between those writes.
    rewards.forEach((id,i)=>{ if(step>=i+2 && !api.state.collection[id]?.Archive) api.earnReward(id,'story:ch2:'+id); });
    const count=active?s.hints[n]:0;
    container.innerHTML=`<article class="oa-story">${nav()}<header class="os-heading" tabindex="-1"><div class="os-overline"><span class="os-spark">✦</span> Chapter II <b>·</b> ${step===5?'Filed':'Night service'}</div><h1>${titles[step]}</h1></header>
      <div class="os-body">${page(s)}<div class="os-feedback" role="status" aria-live="polite"></div>${active?`<div class="os-hints">${count?`<p tabindex="-1">${hints[step][count-1]}</p>`:''}${count<3?btn('hint',count===2?'Show the solution':count?'One more hint':'Ask Edie for a hint','','os-link'):''}</div>`:''}</div></article>`;
    const root=container.querySelector('.oa-story');
    root.querySelector('.os-feedback').textContent=typeof s.feedback==='string'?s.feedback:'';
    function refresh(focus,top=false){
      api.save(); render(container,api,nav);
      const target=container.querySelector(focus||'.os-heading');
      target?.focus({preventScroll:true});
      if(top&&target?.getBoundingClientRect().top<0)target.scrollIntoView({block:'start'});
    }
    function move(to,reward){
      s.step=to;s.feedback='';api.save();
      if(reward)api.earnReward(reward,'story:ch2:'+reward);
      refresh(null,true);
      if(reward)api.showRewards();
    }
    function mistake(text){
      s.attempts[n]=Math.min(999,s.attempts[n]+1);s.feedback=text;api.save();
      const fb=root.querySelector('.os-feedback');fb.textContent=text;
      if(fb.getBoundingClientRect().bottom>window.innerHeight)fb.scrollIntoView({block:'nearest'});
    }
    root.onchange=e=>{
      if(e.target.matches('[data-drum]')){
        const i=Number(e.target.dataset.drum);
        s.register[i]=Number(e.target.value);s.feedback='';refresh(`[data-drum="${i}"]`);
      }else if(e.target.matches('[data-collar]')){s.collar=Number(e.target.value);s.feedback='';refresh('[data-collar]');}
    };
    root.onclick=e=>{
      const b=e.target.closest('[data-c2]');if(!b||b.disabled)return;
      const {c2:a,val}=b.dataset,k=Number(val);
      if(a==='inspect')return api.inspect(val,'Archive');
      if(a==='start'&&step===0){s.role=val;return move(1);}
      if(a==='hint'&&active){s.hints[n]=Math.min(3,count+1);return refresh(count===2?'.os-hints p':'[data-c2="hint"]');}
      if(step===1){
        if(a==='slip'){s.selected=k;s.feedback='';return refresh(`[data-c2="slip"][data-val="${k}"]`);}
        if(a==='turn'){s.back[s.selected]=!s.back[s.selected];return refresh('[data-c2="turn"]');}
        if(a==='window'){s.windows[s.selected]=k;s.feedback='';return refresh(`[data-c2="window"][data-val="${k}"]`);}
        if(a==='fileSlip'&&s.windows[s.selected]&&!s.order.includes(s.selected)){s.order.push(s.selected);return refresh('[data-c2="slip"]');}
        if(a==='lift'){s.selected=s.order[k];s.order.splice(k,1);s.feedback='';return refresh('[data-c2="fileSlip"]');}
        if(a==='stamp'){
          if(s.order.join(',')!=='1,2,0')return mistake('The dates jump backwards on the register. Check the postmarks on the backs of the slips.');
          if(s.windows.some((w,i)=>w!==slips[i].holes))return mistake('The register rejects a word window. Compare each word number with the holes on its slip.');
          return move(2,'deadletter');
        }
      }
      if(step===2){
        if(a==='wheel'){s.cycle=clamp(s.cycle+k,0,4);s.feedback='';return refresh(`[data-c2="wheel"][data-val="${k}"]:not([disabled])`);}
        if(a==='punch'){
          if(s.cycle!==2)return mistake('The printed high-water date is wrong. The timetable asks for the first high on Tuesday.');
          if(s.register.join(',')!=='8,3,7')return mistake('The dial is on the right high, but the dispatch time must be 95 minutes later.');
          return move(3,'tideclock');
        }
      }
      if(step===3){
        if(a==='rotate'){s.valves[k]=(s.valves[k]+1)%4;s.tested=false;s.feedback='';return refresh(`[data-c2="rotate"][data-val="${k}"]`);}
        if(a==='test'){s.tested=true;s.feedback='';return refresh('[data-c2="test"]');}
        if(a==='send'){
          const run=trace(s.valves);
          if(!run.ok)return mistake(run.stop+' Try a puff of air to trace the route.');
          if(s.collar!==run.bends-1)return mistake('The route is connected, but the test gauge is outside its marked band. Check the bend calibration.');
          return move(4,'pneumatictube');
        }
      }
      if(step===4&&a==='end'){s.ending=clamp(k,0,2);return move(5);}
    };
  }
  window.OddNightPost={render,status,trace};
})();
