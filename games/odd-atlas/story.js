(() => {
  'use strict';

  const scenes = [
    ['An unopened letter', 'A ticket stub is tucked under the flap.'],
    ['The last showing', 'A reply is waiting at the Odeon.'],
    ['Where the sand rests', 'Examine the first drawer.'],
    ['The ticket-taker’s box', 'Ruth found something under the lid.'],
    ['Six little doors', 'Read the image on the wall.'],
    ['A message for Earth', 'There is something inside the locker.'],
    ['Forty-seven seconds', 'Put the fragments back in order.'],
    ['Give the sea a name', 'Listen to the restored recording.'],
    ['The last showing', 'Chapter complete · Archive ticket filed'],
  ];

  const labels = {
    chladni: ['Chladni figures', 'Evidence 01'],
    camera: ['Camera obscura', 'Evidence 02'],
    voyager: ['Voyager Golden Record', 'Evidence 03'],
  };
  const classicAwards = [['chladni',3], ['camera',5], ['voyager',7]];
  const cuts = {
    A: ['A voice says “Shut your eyes.”', 'Pebbles rattle in a jar.'],
    B: ['Pebbles rattle in a jar.', 'Laughter and a single clap.'],
    C: ['A switch clicks. Nothing happens.', 'A voice says “Shut your eyes.”'],
  };
  const titles = {
    sea: ['The Sea', '“That’s what was on the bill,” Bea says. “A promise is a promise.”'],
    row: ['High Tide in Row D', 'Bea wants me to tell you she was in D4. She’s quite particular about that four.'],
    people: ['Everybody in the Room', 'Bea likes that one. She says the man who came in late and slammed the door deserves a credit for thunder.'],
  };
  const hints = {
    2: ['Ruth can only release one catch. Look at the sand beside each one.', 'The still part of a vibrating plate collects sand. Follow the pale diagonal ridge to catch B.'],
    4: ['A pinhole turns a scene around in both directions.', 'Imagine turning the tracing half a turn. Its mark moves from bottom left to top right.'],
    6: ['The fragments overlap. Match the last sound of one to the first sound of the next.', 'Begin with the failed projector switch on C. The voice links C to A, and the jar links A to B.'],
  };

  const chapterStep = state => Math.min(8, Math.max(0, Number.isInteger(state?.step) ? state.step : 0));
  const status = (state = {}, selected = state.selectedChapter) => {
    if (selected === 2 && window.OddNightPost) return window.OddNightPost.status(state);
    if (selected === 3) {
      const transit = state.transit;
      return {complete:transit?.furthest === 5 || transit?.pages?.[4]?.solved === true,
        started:transit?.furthest > 0 || Object.values(transit?.pages?.[0]?.folds || {}).some(Boolean) || transit?.pages?.[0]?.hints > 0};
    }
    const step = chapterStep(state);
    if (step === 8 && state.lanternRequired && !state.lanternSolved) return {title:'One last projection',detail:'An unclaimed card is waiting in the projection booth.',started:true,complete:false};
    const [title, detail] = scenes[step];
    return {title, detail, started: step > 0, complete: step === 8};
  };
  const button = (action, copy, kind = '', value = '', extra = '') =>
    `<button type="button" class="os-btn ${kind}" data-os-act="${action}" data-val="${value}" ${extra}>${copy}</button>`;
  const evidence = id => {
    const [name, label] = labels[id];
    return `<button class="os-evidence" type="button" data-os-act="inspect" data-val="${id}">
      <img src="./assets/cards/${id}.webp" alt=""><span><small>${label} · Archive Edition</small><b>${name}</b></span><span class="os-inspect">Inspect</span></button>`;
  };
  const talk = (who, lines) => `<section class="os-talk">
    <div class="os-sender"><span class="os-avatar" aria-hidden="true">${who === 'Bea' ? 'B' : 'R'}</span><span>${who}</span><i></i></div>
    ${lines.map(line => `<p>${line}</p>`).join('')}</section>`;
  const reply = text => `<div class="os-reply"><small>You</small><p>${text}</p></div>`;
  const envelope = `<div class="os-envelope-scene" aria-hidden="true">
    <div class="os-orbit"></div><div class="os-envelope"><div class="os-stamp">ODEON<br><b>★</b><br>ADMIT ONE</div>
    <div class="os-postmark">LATE POST</div><div class="os-envelope-type">PRIVATE CORRESPONDENCE</div>
    <div class="os-hand">To the collector</div><div class="os-envelope-line"></div></div></div>`;

  function plate() {
    let grains = '';
    for (let i = 0; i < 175; i++) {
      const x = 13 + (i * 79 % 252);
      const jitter = Math.sin(i * 17) * (1.8 + i % 3);
      const y = i % 2 ? 12 + x * .57 + jitter : 172 - x * .57 + jitter;
      grains += `<circle cx="${x}" cy="${y.toFixed(1)}" r="${(.7 + i % 3 * .35).toFixed(2)}"/>`;
    }
    return `<div class="os-machine"><div class="os-machine-head"><span>Desk scan / brass plate</span><span>01</span></div>
      <div class="os-plate"><svg viewBox="0 0 280 184" preserveAspectRatio="none" aria-hidden="true">
      <g stroke="#87988e" stroke-width=".5" fill="none" opacity=".6"><rect x="5" y="5" width="270" height="174" rx="6"/>
      <path d="M15 17L264 163M13 163L263 17" stroke-dasharray="1 5"/></g><g fill="#e6cf91">${grains}</g></svg>
      ${button('catch','A','os-pin os-pin-a','A','aria-label="Press catch A, above the sand ridge"')}
      ${button('catch','B','os-pin os-pin-b','B','aria-label="Press catch B, on the sand ridge"')}
      ${button('catch','C','os-pin os-pin-c','C','aria-label="Press catch C, below the sand ridge"')}
      </div><details class="os-description"><summary>Describe the scan</summary><p>The sand makes an X. Catch A sits above the nearest ridge. B is right against the sand. C sits below it.</p></details></div>`;
  }

  const grid = (scan) => Array.from({length:6}, (_, i) => scan
    ? `<span class="os-pane ${i === 3 ? 'os-marked' : ''}">${i === 3 ? '✦' : ''}</span>`
    : button('locker',String(i+1),'os-locker',String(i+1),`aria-label="Open locker ${i+1}, ${i < 3 ? 'top' : 'bottom'} ${['left','middle','right'][i % 3]}"`)).join('');
  const lockers = () => `<div class="os-machine"><div class="os-machine-head"><span>Pinhole box / tracing</span><span>02</span></div>
    <div class="os-pinhole"><div class="os-tracing"><div class="os-topedge">TOP EDGE</div><div class="os-grid">${grid(true)}</div></div>
    <div class="os-trace-legend">A star appears in the lower-left pane.</div></div></div>
    <fieldset class="os-field"><legend>Which locker has the star in the real hallway?</legend><div class="os-grid os-real">${grid(false)}</div></fieldset>`;
  const tape = order => `<div class="os-machine os-cutting"><div class="os-machine-head"><span>Splicing bench</span><span>03</span></div>
    <div class="os-cutline">${[0,1,2].map((_,i) => order[i]
      ? button('unpick',`<small>${i+1}</small><b>Clip ${order[i]}</b>`,'os-slot os-filled',String(i),`aria-label="Remove clip ${order[i]} from slot ${i+1}"`)
      : `<div class="os-slot"><small>${i+1}</small><span>Empty</span></div>`).join('')}</div>
    <div class="os-machine-foot">Tap all three fragments in playback order, then join them. Tap a filled slot to remove a fragment.</div></div>
    <div class="os-fragments">${Object.entries(cuts).map(([id, ends]) =>
      button('pick',`<i>${id}</i><span>${ends[0]}<br>${ends[1]}</span>`,'os-fragment',id,order.includes(id) ? 'disabled' : '')).join('')}</div>
    ${button('splice','Join the fragments','os-primary','',order.length < 3 ? 'disabled' : '')}`;
  const ticket = title => `<div class="os-ticket"><div class="os-ticket-inner"><span class="os-ticket-kicker">The Odeon Picture House</span><span class="os-ticket-title">${title}</span>
    <span class="os-ticket-rule"></span><span>Row D &nbsp;·&nbsp; Seat 4</span><span class="os-ticket-bottom">Archive print &nbsp; / &nbsp; 00:47</span></div>
    <div class="os-ticket-stub" aria-hidden="true">ADMIT ONE</div></div>`;
  const player = () => `<div class="os-player"><div class="os-machine-head"><span>Restored tape / excerpt</span><span>0:08</span></div><div class="os-player-body">
    ${button('audio','Play excerpt','os-play')}<div class="os-wave" aria-hidden="true">${Array.from({length:49},(_,i)=>`<i style="--h:${12+Math.abs(Math.sin(i*2.7)*Math.cos(i*.17))*80}%"></i>`).join('')}</div></div>
    <details class="os-description"><summary>Read the sound caption</summary><p>A dry rustle swells into surf. Pebbles click under a high, wavering gull call. For a moment it sounds exactly like a beach.</p></details></div>`;

  let cleanupSound = null;
  function playExcerpt(btn) {
    if (cleanupSound) { cleanupSound(); return; }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) { btn.textContent = 'Read caption below'; btn.closest('.os-player').querySelector('details').open = true; return; }
    let ctx;
    try { ctx = new Audio(); } catch { btn.textContent = 'Read caption below'; btn.closest('.os-player').querySelector('details').open = true; return; }
    const observer = new MutationObserver(() => { if (!btn.isConnected) stop(); });
    let timer;
    const stop = () => {
      observer.disconnect(); clearTimeout(timer);
      document.removeEventListener('visibilitychange', hidden);
      btn.textContent = 'Play excerpt'; btn.removeAttribute('aria-pressed');
      btn.closest('.os-player')?.classList.remove('os-playing');
      ctx.close().catch(()=>{}); cleanupSound = null;
    };
    const hidden = () => { if (document.hidden) stop(); };
    cleanupSound = stop;
    observer.observe(document.body,{childList:true,subtree:true});
    document.addEventListener('visibilitychange', hidden);
    btn.textContent = 'Stop excerpt'; btn.setAttribute('aria-pressed','true');
    btn.closest('.os-player').classList.add('os-playing');
    ctx.resume().then(() => {
      if (cleanupSound !== stop) return;
      const start = ctx.currentTime+.035;
      const out = ctx.createGain(); out.gain.value = .42; out.connect(ctx.destination);
      const buffer = ctx.createBuffer(1,ctx.sampleRate*8,ctx.sampleRate), data = buffer.getChannelData(0);
      for(let i=0; i<data.length; i++) data[i] = (Math.random()*2-1)*.75;
      const noise = ctx.createBufferSource(); noise.buffer=buffer;
      const filter=ctx.createBiquadFilter(); filter.type='bandpass'; filter.frequency.value=1200; filter.Q.value=.52;
      const swell=ctx.createGain(); swell.gain.setValueAtTime(.0001,start);
      [[.9,.42],[2.2,.04],[3.5,.62],[4.9,.04],[6.1,.42],[7.8,.0001]].forEach(([t,v])=>swell.gain.exponentialRampToValueAtTime(v,start+t));
      noise.connect(filter); filter.connect(swell); swell.connect(out); noise.start(start);
      const chirp=(t,f,end,dt,vol,type)=>{
        const osc=ctx.createOscillator(), gain=ctx.createGain();
        osc.type=type; osc.frequency.setValueAtTime(f,start+t); osc.frequency.exponentialRampToValueAtTime(end,start+t+dt);
        gain.gain.setValueAtTime(.0001,start+t); gain.gain.exponentialRampToValueAtTime(vol,start+t+Math.min(.035,dt*.2)); gain.gain.exponentialRampToValueAtTime(.0001,start+t+dt);
        osc.connect(gain); gain.connect(out); osc.start(start+t); osc.stop(start+t+dt+.01);
      };
      [2.04,2.12,2.23,2.41,4.92,5.04,5.19,5.43].forEach((t,i)=>chirp(t,730+i*73,240+i*16,.07,.11,'triangle'));
      chirp(3.18,780,1560,.24,.07,'sine'); chirp(3.4,1540,860,.52,.09,'sine'); chirp(5.37,1430,1050,.22,.06,'sine');
      timer=setTimeout(stop,8050);
    }).catch(()=>{ if(cleanupSound === stop) { stop(); btn.closest('.os-player').querySelector('details').open=true; }});
  }

  const evidenceNote = (title, text) => `<details class="os-casefile"><summary>${title}</summary><p>${text}</p></details>`;
  function body(step, s) {
    const early = s.reply === 'bea' ? 'Can I talk to your gran?' : 'Was your gran in the film?';
    switch(step) {
      case 0: return envelope + `<p class="os-intro">Someone has used an old cinema ticket for a postage stamp. There’s a return address in pencil.</p>` + button('next','Break the seal','os-primary');
      case 1: return talk('Ruth',[
        'Hello. You collect odd things, don’t you? I’m in the old Odeon with my gran. They’re clearing it tomorrow.',
        'The film on her ticket is called <em>The Sea</em>. Gran says it lasted forty-seven seconds, and she was in it.',
        'The museum says the screening was cancelled. Gran would very much like to correct the museum.'
      ]) + `<div class="os-options">${button('reply','Was your gran in the film?','os-choice','film')}${button('reply','Can I talk to your gran?','os-choice','bea')}</div>`;
      case 2: return reply(early) + (s.reply === 'bea'
        ? talk('Bea',['Tell them I did the difficult bit. And tell them I’m not dead. People do assume, with archives.'])
        : talk('Ruth',['She says, “Nobody asked to see my acting credentials at the time.” That’s a yes, I think.']))
        + talk('Ruth',['The projectionist made treasure hunts for the kids. His desk has three brass catches set into a plate dusted with sand. I’ve run the bow along its edge.','He scratched <em>“Press where the dancing stops”</em> into the rim. I found his workshop note in the desk blotter.'])
        + evidenceNote('Read the workshop note','Draw the bow along the edge. Where the plate shakes, loose grains bounce away. Where the metal stays still, the sand settles in pale lines.') + plate() + `<p class="os-prompt">Read the workshop note, then tap one brass catch. Hints are free.</p>`;
      case 3: return talk('Ruth',[
        'The lid lifted straight off. There’s your prize for reading the sand: the projectionist’s stamped print of the pattern. Gran is pretending she knew that.',
        'Under the print: a little black box with a pinhole, and a tracing from the image inside it. No film canister yet.'
      ]) + evidence('chladni') + button('next','Examine the tracing','os-primary');
      case 4: return talk('Ruth',['The box faces six lockers across the hall. Someone marked the top of the tracing and drew over a star. The stars on the real doors have all worn away.'])
        + evidenceNote('Read the pinhole-box instructions','Mark the top edge before you move the tracing. Light crosses at the pinhole: the top of the real scene appears at the bottom of the image, and the left appears on the right.') + lockers();
      case 5: return talk('Ruth',[
        'A biscuit tin with a stamped picture of the pinhole box taped to its lid. That one goes in your binder. Under it someone has pencilled, <em>“If they can send a bit of Earth into space, we can send a bit of Tuesday down the hall.”</em>',
        'Inside are three short tape copies. Whoever made them left a little overlap between recordings. Can you help me put Tuesday back together?'
      ]) + evidence('camera') + button('next','Lay out the tape','os-primary');
      case 6: return talk('Ruth',['I’ve written down what’s audible at the ends. The projector switch was the first thing anybody heard that night.']) + evidenceNote('Inspect the splicing slip','Keep the sound running from one fragment into the next. The last sound on a fragment repeats as the first sound on its neighbour.') + tape(s.order || []);
      case 7: return talk('Ruth',[
        'I played it to Gran. She closed her eyes before the voice on the tape told her to.',
        'The projector really did die. So the usher asked everyone to make the picture themselves. Two hundred coat sleeves made the surf. One man could whistle like a gull. Gran had a jam jar of pebbles in her schoolbag.'
      ]) + talk('Bea',['Forty-seven seconds. Then some fool turned the lights back on and we were at the pictures again.'])
        + talk('Ruth',['The last empty spool comes free. Tucked under it: a little gold print of the record that went into space. Gran says you can keep it.']) + evidence('voyager')
        + player() + `<fieldset class="os-field"><legend>Choose any sleeve title to enter the final projection booth.</legend><div class="os-options">${Object.entries(titles).map(([key, [name]])=>button('title',name,'os-choice',key)).join('')}</div></fieldset>`;
      default: {
        const [name, comment] = Object.hasOwn(titles,s.title) ? titles[s.title] : titles.sea;
        return ticket(name) + talk('Ruth',[comment,'The museum has amended the programme. Under “Cast” it now says “Everybody present, including Beatrice Bell, pebbles.”'])
          + player() + `<details class="os-casefile"><summary>Open the case file</summary>
          <p>You asked, “${early}”</p><p>You identified the still line on the plate, turned the pinhole tracing half a turn, and spliced C, A and B into a little sea.</p>
          ${Object.keys(labels).map(evidence).join('')}</details>`;
      }
    }
  }

  const panes = [[1,3,4,7,8],[0,2,4,5,6,7],[1,2,3,4,6]];
  const goal = [1,4,5];
  const paneNames = ['Reed','Cloud','Shore'];
  function turnPane(index,turns) {
    let points = panes[index];
    for(let t=0;t<turns;t++) points = points.map(pos=>(pos%3)*3+(2-Math.floor(pos/3)));
    return points;
  }
  function litWindows(turns) {
    const plates=turns.map((v,i)=>turnPane(i,v));
    return plates[0].filter(n=>plates[1].includes(n)&&plates[2].includes(n)).sort((a,b)=>a-b);
  }
  const paneDrawing=(points,label)=>`<div class="os-pane-pixels" role="img" aria-label="${label}. Lit squares, numbered left to right by row: ${points.map(n=>n+1).join(', ')||'none'}">${Array.from({length:9},(_,i)=>`<i class="${points.includes(i)?'lit':''}"></i>`).join('')}</div>`;
  function lantern(s,owned) {
    if(owned && !s.lanternPractice)return `<div class="os-machine os-lantern-award">${evidenceLantern()}${button('practice','Revisit the glass-slide puzzle','os-link')}</div>`;
    const hint = Number.isInteger(s.lanternHint)? Math.max(0,Math.min(3,s.lanternHint)) : 0;
    return `<div class="os-machine os-lantern"><div class="os-machine-head"><span>The final cabinet</span><span>Glass slides</span></div>
      <div class="os-lantern-inner"><h2>One last projection</h2><p>Bea finds three blackened glass slides and the booth’s old test photograph. Clear spots pass light. A square lights up only if <b>all three</b> slides are clear there. The test photograph is fixed upright.</p>
      <div class="os-lightbox"><div><small>Test photograph</small>${paneDrawing(goal,'Target')}</div><div><small>Your projection</small>${paneDrawing(litWindows(s.lanternTurns),'Current projection')}</div></div>
      <p>Tap a pane to rotate it 90°. Match every lit and dark square, then expose the print to finish the story.</p>
      <div class="os-pane-tray">${paneNames.map((name,i)=>button('glass',`${paneDrawing(turnPane(i,s.lanternTurns[i]),name+' slide')}<b>${name}</b><small>${s.lanternTurns[i]*90}°</small>`,'os-glass',i,`aria-label="Turn ${name} clockwise, currently ${s.lanternTurns[i]*90} degrees. Clear squares: ${turnPane(i,s.lanternTurns[i]).sort((a,b)=>a-b).map(n=>n+1).join(', ')}"`)).join('')}</div>
      ${button('expose','Expose the collector’s print','os-primary')}
      ${hint?`<p class="c2-caption" aria-live="polite">${['','Start with a single lit square the target needs. Each slide must leave that square clear.','Try Reed at 90° and leave it there. Then make the right-hand middle square clear in the other two.','Set Reed to 90°, Cloud to 270°, and Shore to 90°.'][hint]}</p>`:''}
      ${hint<3?button('lanternHint',hint===2?'Show the solution':'Ask Bea for a hint','os-link'):''}</div></div>`;
  }
  const evidenceLantern=()=>`<button class="os-evidence" type="button" data-os-act="inspect" data-val="magiclantern"><img src="./assets/cards/magiclantern.webp" alt=""><span><small>Final cabinet · Archive Edition</small><b>Magic Lantern</b></span><span class="os-inspect">Inspect</span></button>`;
  const originals = ['The Last Showing','The Night Post','Return to Sender'];
  function chapterNav(selected,api){
    const delivery=Object.values(api.state.rewards||{}).some(v=>v&&!v.seen);
    return `<nav class="os-chapters" aria-label="Original story navigation"><a class="cw-back" href="#story">← The Archives</a><a class="cw-back" href="#story/chapters">Original stories</a>${delivery?'<button type="button" class="os-reward-link" data-os-delivery>Open your archive delivery</button>':''}</nav>`;
  }
  function render(container, api, selected) {
    const state = api.state.story;
    selected = selected || Number(location.hash.match(/^#story\/original\/([123])$/)?.[1]) || 3;
    container.onclick = e => {
      if(e.target.closest('[data-os-delivery]')) api.showRewards();
    };
    if(selected===3) {
      if(!state.transit || typeof state.transit!=='object' || Array.isArray(state.transit))state.transit={};
      const key='story:transit:palimpsest';
      // The room and its delivery were saved separately in earlier builds.
      const deliver=()=>api.state.collection.palimpsest?.Archive || api.state.rewards?.[key] || api.earnReward('palimpsest',key);
      if(state.transit.furthest===5 || state.transit.pages?.[4]?.solved===true)deliver();
      container.innerHTML=chapterNav(3,api)+'<div data-stranded></div>';
      return window.OddExpansion.render(container.querySelector('[data-stranded]'),{
        progress:api.state.story.transit, save:api.save,
        reward:()=>{if(deliver())api.showRewards();},
        exit:()=>{location.hash='story/chapters';}
      });
    }
    if(selected===2 && window.OddNightPost) return window.OddNightPost.render(container,api,()=>chapterNav(2,api));
    state.lanternTurns = [0,1,2].map(i=> Number.isInteger(state.lanternTurns?.[i]) ? ((state.lanternTurns[i]%4)+4)%4 : 0);
    // A save can originate in an earlier chapter build or a user-imported file.
    state.order = Array.isArray(state.order)
      ? [...new Set(state.order.filter(key => typeof key === 'string' && Object.hasOwn(cuts,key)))].slice(0,3)
      : [];
    if (!state.hints || typeof state.hints !== 'object' || Array.isArray(state.hints)) state.hints = {};
    const step = chapterStep(state);
    // Reconcile from chapter progress so a returning collector also receives
    // the special printing when a regular copy was already in the binder.
    for (const [id, requiredStep] of classicAwards) {
      if (step >= requiredStep && !api.state.collection[id]?.Archive) api.earnReward(id,'story:ch1:'+id);
    }
    if(step===8 && state.lanternSolved && !api.state.collection.magiclantern?.Archive) api.earnReward('magiclantern','story:ch1:magiclantern');
    const ownLantern=!!api.state.collection.magiclantern?.Archive;
    const retroClaim=step===8 && !state.lanternRequired && !state.lanternSolved && !ownLantern;
    const inFinale=step===8 && !retroClaim && (!ownLantern || state.lanternPractice);
    const title=inFinale?'The final cabinet':scenes[step][0];
    let content=body(step,state);
    if(step===8) {
      if(retroClaim) content=`<div class="c2-log"><h2>Your return delivery</h2><p>The museum has forwarded a collector’s print for your completed case.</p>${button('claimFinal','Claim your archive card','os-primary')}</div>`+content;
      else if(inFinale) content=talk('Ruth',['“Gran’s signed your new sleeve. Now she’s opened the projection booth and put a blank collector’s print on the bench. Apparently you get to make the last picture.”'])+lantern(state,ownLantern)+`<details class="os-casefile"><summary>Your filed recording</summary>${content}</details>`;
      else content=content+lantern(state,true);
    }
    const count = Math.max(0,Math.min(2,Number.isInteger(state.hints[step]) ? state.hints[step] : 0));
    const hintButtons = hints[step] ? `<div class="os-hints">
      ${count ? `<p tabindex="-1">${hints[step][count-1]}</p>` : ''}
      ${count < 2 ? button('hint', count ? 'Show the solution' : 'Ask Ruth for a hint','os-link') : ''}
    </div>` : '';
    container.innerHTML = `<article class="oa-story">${chapterNav(1,api)}
      <header class="os-heading" tabindex="-1"><div class="os-overline"><span class="os-spark">✦</span> Chapter I <b>·</b> ${step === 8 && (!state.lanternRequired || state.lanternSolved) ? 'Filed' : 'Correspondence'}</div><h1>${title}</h1></header>
      <div class="os-body">${content}<div class="os-feedback" role="status" aria-live="polite"></div>${hintButtons}</div>
    </article>`;
    const root = container.querySelector('.oa-story');
    root.querySelector('.os-feedback').textContent = typeof state.feedback === 'string' ? state.feedback : '';
    root.addEventListener('click', e => {
      const control = e.target.closest('[data-os-act]');
      if (!control || control.disabled) return;
      const {osAct:action,val} = control.dataset;
      const redraw = (focusControl = null) => {
        api.save(); render(container,api);
        if(focusControl) container.querySelector(focusControl)?.focus({preventScroll:true});
      };
      const advance = to => {
        state.step = to; state.feedback = '';
        redraw();
        const heading = container.querySelector('.os-heading');
        heading.focus({preventScroll:true});
        if (heading.getBoundingClientRect().top < 0) heading.scrollIntoView({block:'start'});
        if (classicAwards.some(([,milestone])=>milestone===to) && Object.values(api.state.rewards||{}).some(r=>r&&!r.seen)) api.showRewards();
      };
      const fail = text => {
        state.feedback = text; api.save();
        root.querySelector('.os-feedback').textContent = text;
        if (action === 'catch' || action === 'locker') control.setAttribute('aria-invalid','true');
        const fb=root.querySelector('.os-feedback');
        if (fb.getBoundingClientRect().bottom > window.innerHeight) fb.scrollIntoView({block:'nearest'});
      };
      if (action === 'inspect') return api.inspect(val,'Archive');
      if(step===8) {
        if(action==='claimFinal' && retroClaim) {
          state.lanternSolved=true;state.lanternPractice=false;api.save();
          api.earnReward('magiclantern','story:ch1:magiclantern');redraw();return api.showRewards();
        }
        if(action==='practice') {state.lanternPractice=true;state.lanternTurns=[0,0,0];state.lanternHint=0;return redraw('[data-os-act="glass"]');}
        if(action==='glass') {const i=Number(val);state.lanternTurns[i]=(state.lanternTurns[i]+1)%4;state.feedback='';return redraw(`[data-os-act="glass"][data-val="${i}"]`);}
        if(action==='lanternHint') {state.lanternHint=Math.min(3,(Number(state.lanternHint)||0)+1);return redraw('[data-os-act="lanternHint"]');}
        if(action==='expose'){
          if(litWindows(state.lanternTurns).join(',')!==goal.join(',')) {
            state.lanternAttempts=Math.min(999,(Number(state.lanternAttempts)||0)+1);
            return fail('The booth photograph and the projection differ. Compare their lit squares row by row.');
          }
          state.lanternSolved=true;state.lanternPractice=false;state.feedback='';api.save();
          if(!api.state.collection.magiclantern?.Archive)api.earnReward('magiclantern','story:ch1:magiclantern');
          redraw();return api.showRewards();
        }
      }
      if (action === 'audio') return playExcerpt(control);
      if (action === 'hint') {
        state.hints ||= {}; state.hints[step] = Math.min(2,count+1);
        return redraw(count ? '.os-hints p' : '[data-os-act="hint"]');
      }
      if (action === 'next') return advance(step+1);
      if (action === 'reply') {
        state.reply = val;
        return advance(2);
      }
      if (action === 'catch') {
        if (val !== 'B') return fail('Ruth presses the catch. The lid stays put. There’s no sand against that catch.');
        return advance(3);
      }
      if (action === 'locker') {
        if (val !== '3') return fail('Just old ticket rolls. Ruth shuts the door and checks the tracing again.');
        return advance(5);
      }
      if (action === 'pick' && cuts[val]) {
        state.order ||= [];
        if (state.order.length < 3 && !state.order.includes(val)) state.order.push(val);
        state.feedback = '';
        return redraw(state.order.length === 3 ? '[data-os-act="splice"]' : '.os-fragment:not([disabled])');
      }
      if (action === 'unpick') {
        state.order.splice(Number(val),1); state.feedback = '';
        return redraw('.os-fragment:not([disabled])');
      }
      if (action === 'splice') {
        if (state.order?.join('') !== 'CAB') return fail('There’s a jump in that cut. Lift out a fragment and match the sounds on either side.');
        return advance(7);
      }
      if (action === 'title' && Object.hasOwn(titles,val)) {
        state.title = val; state.lanternRequired = true;
        return advance(8);
      }
    });
  }

  window.OddStory = {render, status, originals};
})();
