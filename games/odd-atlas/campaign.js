(() => {
  'use strict';

  const rootRoute = '#story/campaign';
  const collectionRoute = '#binder/campaign';
  const acts = ['I', 'II', 'III'];
  const pending = new Map();
  let renderToken = 0;

  function el(tag, cls, text) {
    const element = document.createElement(tag);
    if (cls) element.className = cls;
    if (text !== undefined) element.textContent = text;
    return element;
  }
  function button(label, action, cls = 'cw-action') {
    const b = el('button', cls, label);
    b.type = 'button';
    b.onclick = action;
    return b;
  }
  function link(label, url, cls = 'cw-back') {
    const a = el('a', cls, label);
    a.href = url;
    return a;
  }
  function external(label, url) {
    const a = link(label, url, 'cw-source');
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    return a;
  }
  const story = () => window.OddEngine.state.story;
  const key = n => 'niRoom' + n;
  const cleared = n => story()['niCleared' + n] === true;
  const available = n => n === 1 || cleared(n - 1);
  const getRoom = n => story()[key(n)] || {step:0};
  function change(n, fields) {
    story()[key(n)] = {...getRoom(n), ...fields};
    window.OddEngine.save();
  }
  const normalized = s => String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ');
  function chapter(n) { return window.OACampaignChapters?.find(c => c.n === n); }
  async function loadAct(act) {
    if (chapter((act-1)*12+1)) return;
    if (!pending.has(act)) pending.set(act, new Promise((resolve,reject) => {
      const s = document.createElement('script');
      s.src = './campaign-act'+act+'.js';
      s.onload = resolve;
      s.onerror = () => { pending.delete(act); s.remove(); reject(new Error('chapter file unavailable')); };
      document.head.append(s);
    }));
    await pending.get(act);
  }
  function draw(host, n = 0) {
    host.onclick = null;
    host.replaceChildren();
    const page = el('article','oa-campaign');
    page.dataset.act = String(n ? Math.ceil(n/12) : 1);
    page.dataset.chapter = String(n);
    host.append(page);
    const nav = el('nav','cw-nav');
    nav.setAttribute('aria-label','Campaign navigation');
    nav.append(link('← The Archives','#story'));
    if (n) nav.append(link('Night Inventory',rootRoute));
    nav.append(link('Story collection',collectionRoute));
    page.append(nav);
    return page;
  }
  function progress() {
    const rooms = Array.from({length:36}, (_,i)=>i+1);
    const completed = rooms.filter(cleared).length;
    const next = rooms.find(n=>!cleared(n));
    const startedChapter = next && (getRoom(next).started || getRoom(next).hint > 0) ? next : null;
    const label = !next ? 'View story rewards' : completed || startedChapter
      ? 'Continue chapter '+next : 'Start chapter 1';
    return {completed, label, startedChapter, href:next ? rootRoute+'/'+next : collectionRoute};
  }
  function originalArchive() {
    const box=el('details','cw-originals');
    const rows=window.OddStory.originals.map((title,i)=>({...window.OddStory.status(story(),i+1), title}));
    const summary=el('summary','');
    summary.append(el('strong','','Original stories'),el('span','cw-count',rows.filter(r=>r.complete).length+' of 3 complete'));
    box.append(summary);
    for (const [i,row] of rows.entries()) {
      const entry=link('', '#story/original/'+(i+1),'cw-original');
      entry.append(el('span','',row.title),el('span','cw-count',row.complete?'Completed · Revisit':row.started?'In progress · Continue':'Start story'));
      box.append(entry);
    }
    box.open=location.hash==='#story/chapters';
    return box;
  }
  function index(host, notice) {
    const page = draw(host);
    const {completed,label,href} = progress();
    const head = el('header','cw-head');
    const intro=el('p','',notice || (completed===36?'All 36 chapters complete.':'Finish each chapter to unlock the next. Your first clear earns a story print and $0.10, or $1 and an act pack at each finale. Hints are free.'));
    if(notice)intro.setAttribute('role','status');
    head.append(el('span','cw-kicker','Story campaign · 3 acts'),el('h1','','Night Inventory'),intro,link(label,href,'cw-primary'));
    page.append(head);
    const meter = el('progress','cw-meter');
    meter.max=36; meter.value=completed; meter.setAttribute('aria-label',completed+' of 36 campaign chapters complete');
    page.append(el('p','cw-status',completed+' of 36 campaign chapters complete'),meter,originalArchive());
    const shelves = el('div','cw-acts');
    for(let act=0;act<3;act++){
      const section=el('details','cw-act'),title=el('summary','');
      const filed=Array.from({length:12},(_,i)=>cleared(act*12+i+1)).filter(Boolean).length;
      section.open=act===Math.min(2,Math.floor(completed/12));
      title.append(el('strong','','Act '+acts[act]),el('span','cw-count',filed+' of 12 complete'));
      section.append(title);
      const slots=el('div','cw-chapters');
      for(let j=1;j<=12;j++){
        const n=act*12+j, number=String(n).padStart(2,'0');
        const accessible=available(n), isDone=cleared(n);
        const item=accessible?link(number,rootRoute+'/'+n,'cw-chapter'):el('span','cw-chapter',number);
        item.dataset.status=isDone?'filed':accessible?'open':'locked';
        item.setAttribute('aria-label','Chapter '+n+', '+(isDone?'filed':accessible?'available':'locked'));
        if(isDone)item.append(el('small','','✓'));
        slots.append(item);
      }
      section.append(slots); shelves.append(section);
    }
    page.append(shelves);
  }
  function addNotebook(parent,c,room) {
    const records = story().niRecords || {};
    if(!c.sources?.length && !Object.keys(records).length) return;
    const box=el('details','cw-notebook');
    box.open=!!room.notebook;
    box.ontoggle=()=>{if(box.isConnected && !!getRoom(c.n).notebook!==box.open) change(c.n,{notebook:box.open});};
    box.append(el('summary','','Field notebook · sources & saved exhibits'));
    if(Object.keys(records).length) {
      const journal=el('section','cw-evidence');
      journal.append(el('h3','','Keepsakes'));
      Object.values(records).forEach(record=>journal.append(el('p','',record)));
      box.append(journal);
    }
    for(const source of c.sources || []){
      const row=el('section','cw-evidence');
      row.append(external(source.label || 'Open source',source.url));
      if(source.pin && source.pin!==source.url)row.append(external('Recorded source',source.pin));
      if(source.evidence){
        const d=el('details','cw-saved');
        d.append(el('summary','','Read saved exhibit'),el('p','',source.evidence));row.append(d);
      }
      box.append(row);
    }
    parent.append(box);
  }
  function orderControl(host,step,api,wrong) {
    const choices=api.state.order || step.items.slice();
    if(!api.state.order && choices.length>1 && choices.every((v,i)=>v===step.order[i])) choices.push(choices.shift());
    const list=el('ol','cw-order');
    function render(){
      list.replaceChildren();
      choices.forEach((value,i)=>{
        const li=el('li','');
        li.append(el('span','',value));
        for(const [delta,name] of [[-1,'↑'],[1,'↓']]){
          const b=button(name,()=>{
            const j=i+delta;
            [choices[i],choices[j]]=[choices[j],choices[i]];
            api.save({order:choices.slice()});render();
            list.children[j]?.querySelector('button:not(:disabled)')?.focus();
          });
          b.disabled=i+delta<0||i+delta>=choices.length;
          b.setAttribute('aria-label','Move '+value+(delta<0?' up':' down'));li.append(b);
        }
        list.append(li);
      });
    }
    render();host.append(el('p','','Use the arrows to arrange every item from top to bottom, then check the order.'),list,button('Check order',()=>choices.every((v,i)=>v===step.order[i])?api.done():wrong(),'cw-primary'));
  }
  function scene(host,c) {
    const n=c.n,room=getRoom(n),stepIndex=room.step||0, finished=stepIndex>=c.steps.length;
    const page=draw(host,n);
    const header=el('header','cw-scene');
    header.append(el('p','cw-kicker','Act '+acts[Math.ceil(n/12)-1]+'  /  Chapter '+String(n).padStart(2,'0')),el('h1','',c.title));
    page.append(header);
    if(finished) {
      const binder=window.OACampaignCollection;
      const fileClear=state=>{
        state.story['niCleared'+n]=true;
        const keep={12:'Two-address ticket · One object can have two destinations.',24:'Glass contact seal · Both routes have a returned receipt.',35:'Duplex seal · Keep the thing. Keep the way to hear it.'}[n];
        if(keep)state.story.niRecords={...state.story.niRecords,[n]:keep};
      };
      if(!binder.getReward(n,'clear')) {
        if(!binder.grant(n,'clear',fileClear)) {
          page.append(el('p','cw-feedback','Your last action is saved. The reward could not be filed on this device.'),button('Retry filing',()=>scene(host,c)));
          return;
        }
      }
      if(!cleared(n)){fileClear(window.OddEngine.state);window.OddEngine.save();}
      header.append(el('p','cw-status','Chapter filed'));
      page.append(el('p','cw-prose',c.ending));
      if(n===36 && story().niEndingText){
        page.append(el('blockquote','cw-prose',story().niEndingText));
        const earlier=Object.entries(story().niEndings||{}).filter(([id])=>id!==story().niEnding);
        if(earlier.length){
          const archive=el('details','cw-notebook');archive.append(el('summary','','Revisit your other ending'));
          earlier.forEach(([,text])=>archive.append(el('p','cw-evidence',text)));page.append(archive);
        }
      }
      const reward=el('div','cw-reward');
      reward.append(el('span','cw-kicker','Filed · '+(binder.getReward(n,'clear')?.title || 'Story edition')),link(n%12===0?'View finale reward and act pack':'View your story edition',collectionRoute));
      page.append(reward);
      const nav=el('div','cw-nav');
      nav.append(link(n<36?'Enter chapter '+(n+1):'Return to campaign',n<36?rootRoute+'/'+(n+1):rootRoute,'cw-primary'),button('Replay chapter',()=>{change(n,{step:0,board:{},hint:0,started:true,notice:''});scene(host,c);}));
      page.append(nav);return;
    }
    const step=c.steps[stepIndex];
    if(c.scene)page.append(el('p','cw-prose',c.scene));
    if(c.goal)page.append(el('p','cw-goal',c.goal));
    addNotebook(page,c,room);
    const panel=el('section','cw-controls');
    const bonus=step.bonus && !window.OACampaignCollection.getReward(n,'discovery');
    panel.append(el('p','cw-step','Action '+(stepIndex+1)+' of '+c.steps.length+
      (bonus?' · Earn a discovery print here':cleared(n)?' · Replay':'')),el('h2','',step.prompt));
    page.append(panel);
    if(room.notice)panel.prepend(el('p','cw-reward',room.notice));
    const feedback=el('p','cw-feedback');
    feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');
    function wrong(){feedback.textContent=step.feedback || (step.order ? 'Check the sequence from top to bottom. Your order is saved.' :
      step.answers ? 'Check the wording in the field notebook. Enter only the requested answer.' : 'Try another choice. Hints are free.');}
    const valid=()=>page.isConnected && (getRoom(n).step||0)===stepIndex;
    const api={
      state:room.board||{},
      save(obj){if(valid()){api.state=obj;change(n,{board:obj,started:true});}},
      award(){if(valid() && n%3===0)window.OACampaignCollection.grant(n,'discovery');},
      chooseEnding(choice,text){if(valid()&&n===36){story().niEndings={...story().niEndings,[choice]:text};story().niEnding=choice;story().niEndingText=text;story()['niEndingSeen'+choice]=true;window.OddEngine.save();}},
      done(){
        if(!valid())return;
        const nextRoom={...getRoom(n),step:stepIndex+1,board:{},started:true,notice:''};
        if(step.bonus){
          const binder=window.OACampaignCollection;
          nextRoom.notice='Discovery filed · Find your special edition in the story collection.';
          if(!binder.getReward(n,'discovery')){
            if(!binder.grant(n,'discovery',state=>{state.story[key(n)]=nextRoom;})){
              feedback.textContent='The discovery could not be filed. Retry this action to keep your card.';return;
            }
          } else { change(n,nextRoom); }
        } else { change(n,nextRoom); }
        scene(host,c);
        host.querySelector('.cw-controls h2, .cw-scene h1')?.scrollIntoView({block:'nearest'});
      }
    };
    if(step.custom){
      const board=el('div','cw-board');
      panel.append(board);step.custom(board,api);
    }else if(step.order){orderControl(panel,step,api,wrong);}
    else if(step.choices){
      const options=el('div','cw-choices');
      step.choices.forEach(v=>options.append(button(v,()=>v===step.correct?api.done():wrong())));
      panel.append(options);
    }else if(step.answers){
      const form=el('form','cw-form'),input=el('input','');
      input.setAttribute('aria-label',step.prompt);input.autocomplete='off';input.maxLength=180;
      input.value=api.state.draft||'';input.oninput=()=>api.save({draft:input.value});
      panel.append(el('p','','Enter just the answer. Capitalization and accents don’t matter.'));
      const submit=el('button','cw-primary','Check');submit.type='submit';
      form.onsubmit=e=>{e.preventDefault();step.answers.some(a=>normalized(a)===normalized(input.value))?api.done():wrong();};form.append(input,submit);panel.append(form);
    }
    panel.append(feedback);
    const hints=el('section','cw-tools');
    let count=room.hint||0;
    const showHints=()=>{
      hints.replaceChildren();
      if(count>0) hints.append(el('p','cw-hint',c.hints[count-1]));
      if(count<c.hints.length)hints.append(button((count?'Next hint':'Free hint')+' · '+(count+1)+'/'+c.hints.length,()=>{count++;change(n,{hint:count});showHints();}));
    };
    showHints();page.append(hints);
  }
  async function render(host){
    const token=++renderToken;
    const requested=location.hash.match(/^#story\/campaign\/(\d+)$/)?.[1];
    const n=Number(requested);
    if(!location.hash.startsWith(rootRoute+'/')){index(host);return;}
    const valid=Number.isInteger(n)&&n>=1&&n<=36;
    if(!valid||!available(n)){
      history.replaceState(history.state,'',rootRoute);
      index(host,valid ? 'Chapter '+n+' is locked. Complete chapter '+(n-1)+' to unlock it.'
        : 'That chapter is unavailable. Night Inventory has 36 chapters.');
      return;
    }
    if(location.hash!==rootRoute+'/'+n)history.replaceState(history.state,'',rootRoute+'/'+n);
    if(!chapter(n)){
      const page=draw(host,n);page.append(el('p','cw-status','Opening the room…'));
      try{await loadAct(Math.ceil(n/12));}
      catch{if(page.isConnected)page.append(button('Try again',()=>render(host)));return;}
    }
    if(token!==renderToken||location.hash!==rootRoute+'/'+n)return;
    const c=chapter(n);
    if(c)scene(host,c);
  }
  window.OACampaign={render,progress};
})();
