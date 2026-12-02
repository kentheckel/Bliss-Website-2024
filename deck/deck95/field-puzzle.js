/* The Other Desktop — four working instruments hidden in the landscape. */
import {newSurvey, surveyCard, surveyMarkup, mountSurvey} from './scope-survey.js';
import {createDesk, renderDesk, useDesk, deskBack, wireSplicer} from './desk-os.js';
import {boardList,postFinder,refreshBoard} from './finders-board.js';

import {newHardware, renderPost, renderRelay, operateHardware, wireCompass} from './field-hardware.js';

(() => {
  'use strict';

  const storageKey = 'asfc.bliss.other-desktop.v1';
  const stationIDs = ['post', 'scope', 'relay', 'desk'];
  const stationNames = ['Fence post', 'Survey scope', 'Field relay', 'Ridge desk'];
  const locations = ['beside sign 01', 'beside sign 06', 'just uphill from sign 09', 'over the ridge behind sign 13'];
  const clue = [
    'A brass dial is set into the fence post beside the first billboard.',
    'The telescope stands beside sign 06, The content journey. Look for three ads that Kent slipped among the slide signs.',
    'Uphill from sign 09, Post Game Analytics, look for an antenna on a green metal box. Bring the three billboard counts.',
    'The relay printed a work order: three feeds, one panorama. The feed with the highest count ran backwards. Read the hillside from left to right. Find the workbench over the ridge beyond sign 13.'
  ];
  const hints = [
    'Point your right hand along the map’s north arrow. The route goes to the left of that arrow first, then follows it.',
    'Start facing south, then pan west and northwest. The three numbered ads have Kent on them. Magnify each one, read its verb, and count the matching objects.',
    'Start at SAVE. Its dotted wire bends left to line A. Set A to the number you recorded for SAVE, then trace the other two feeds.',
    'Check the strip from the relay and the three numbers you wrote down. The largest identifies the reversed feed.'
  ];
  const solvedNotes = ['Read the sideways route plate and pinned two bearings. A folded note dropped beside the post.', 'Recorded the verbs and object counts from Kent’s three roadside ads.',
    'Fed the three billboard counts into the relay. The printer identified the reversed feed and the workbench beyond slide 13.', 'Opened the missing frame at the ridge desk.'];
  const objectArt = {
    post: '<i class="fp-fencewire a"></i><i class="fp-fencewire b"></i><i class="fp-postwood"></i><i class="fp-postplate"><span>N</span></i><i class="fp-postband"></i>',
    scope:'<i class="fp-scopeleg a"></i><i class="fp-scopeleg b"></i><i class="fp-scopeleg c"></i><i class="fp-scopeneck"></i><i class="fp-scopefoot"></i><i class="fp-scopebarrel"></i><i class="fp-scopehood"></i><i class="fp-scopeeye"></i>',
    relay:'<i class="fp-relaypole"></i><i class="fp-relaywhip"></i><i class="fp-relaybox"><b>FIELD RELAY</b><span class="fp-relaylights">● ● ●</span><span class="fp-relaydials">◉ ◉ ◉</span><span class="fp-relayvents"></span></i>',
    desk:'<i class="fp-deskleg a"></i><i class="fp-deskleg b"></i><i class="fp-desktop"></i><i class="fp-tower"><b></b></i><i class="fp-monitor"><span></span></i><i class="fp-keyboard"></i><i class="fp-mouse"></i><i class="fp-desklamp"></i>'
  };
  const coordinates = [[-5.8,-23,1.75,1.85],[11,29,2.0,2.1],[-13,54,1.7,2.4],[-38,115,3.3,2.1]];
  const objects = stationIDs.map((id,i)=>{
    const [x,z,width,height]=coordinates[i];
    return Object.freeze({id,name:stationNames[i],x,z,width,height,markup:'<div class="fp-prop fp-prop-'+id+'" aria-hidden="true">'+objectArt[id]+'</div>'});
  });

  // The paper is a physical clue, not an additional stage.
  objects.push(Object.freeze({
    id:'note',name:'folded field note',x:-4.76,z:-24.05,width:1.05,height:.42,
    available:()=>state.stage>=1,
    markup:'<div class="fp-prop fp-prop-note" aria-hidden="true"><i class="fp-note-shadow"></i><i class="fp-note-sheet"><b></b></i><i class="fp-note-tip"></i></div>'
  }));
  const replayKey=storageKey+'.replay';
  const freshState=()=>({puzzleVersion:2,run:'',stage:0,splice:null,mask:0,surveyEdition:2,noteRead:false,finished:'',visitor:''});
  const earned=freshState();
  let state=earned,replaying=false;
  let session = null;
  function safeName(name){
    return typeof name==='string'?Array.from(name.trim().replace(/[\u0000-\u001f\u007f]/g,'').replace(/\s+/g,' ')).slice(0,32).join(''):'';
  }
  function read(){
    try{
      const raw=JSON.parse(localStorage.getItem(replaying?replayKey:storageKey)||'null');
      if(!raw || !Number.isInteger(raw.stage) || raw.stage<0 || raw.stage>4)return;
      const run=typeof raw.run==='string'?raw.run:'';
      if(state.run!==run)Object.assign(state,freshState(),{run});
      const oldStage=state.stage;
      state.stage=Math.max(state.stage,raw.stage);
      if(raw.stage>=1 && raw.puzzleVersion===2 && Number.isInteger(raw.mask))state.mask|=raw.mask&7;
      if(state.stage>=2)state.mask=7;
      if(state.stage===3&&!state.splice&&raw.stage===3&&raw.splice)state.splice=raw.splice;
      state.noteRead=state.noteRead||raw.noteRead===true;
      if(raw.stage===4 && /^\d{4}-\d{2}-\d{2}$/.test(raw.finished))state.finished=raw.finished;
      if(raw.stage===4 && raw.stage>=oldStage)state.visitor=safeName(raw.visitor);
    }catch{ /* The current visit also works with storage disabled. */ }
  }
  read();
  if(earned.stage===4){
    try{
      const saved=JSON.parse(localStorage.getItem(replayKey)||'null');
      if(Number.isInteger(saved?.stage)&&saved.stage>=0&&saved.stage<4){state=freshState();replaying=true;read();}
    }catch{/* A missing replay leaves the original field card open. */}
  }
  function endReplay(){
    try{localStorage.removeItem(replayKey);}catch{}
    replaying=false;state=earned;read();
  }
  function store(){
    try{localStorage.setItem(replaying?replayKey:storageKey,JSON.stringify(state));}catch{/* Session memory retains the field card. */}
  }
  function status(){
    read();
    return {stage:state.stage,next:stationIDs[state.stage]||null,complete:state.stage===4,mask:state.mask,finished:state.finished,visitor:state.visitor};
  }
  function escape(value){
    return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }
  function action(key,label,cls='',extra=''){
    return '<button type="button" data-fp="'+key+'" class="fp-button '+cls+'" '+extra+'>'+label+'</button>';
  }
  function dateStamp(){
    const now=new Date();
    return now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');
  }
  function visitNoise(cue){
    if(typeof session?.options.sound==='function')session.options.sound(cue);
  }
  function advance(expected){
    read();
    if(state.stage!==expected)return;
    state.stage++;
    if(state.stage===4 && replaying){endReplay();visitNoise();return;}
    if(state.stage===4)state.finished=dateStamp();
    store();visitNoise();
    if(state.stage===4)session?.options.onComplete?.();
  }
  function linkToStation(i){
    // A text-only device can read the instruments without the 3D walk.
    if(!session?.options.textOnly||!stationIDs[i])return '';
    return action('read-station','Read '+stationNames[i].toLowerCase(),'','data-id="'+stationIDs[i]+'"');
  }
  function serviceLabel(text){return '<p class="fp-label">'+text+'</p>';}
  function liveLine(){return '<p class="fp-feedback" role="status" aria-live="polite">'+escape(session.feedback||'')+'</p>';}
  function hint(i){
    return '<div class="fp-hints">'+action('hint',session.hint?'Hide hint':'Need a hint?','fp-link','aria-expanded="'+session.hint+'"')+
      (session.hint?'<p class="fp-hint">'+hints[i]+'</p>':'')+'</div>';
  }
  function cardGrid(){return surveyCard(state.mask);}
  function clueCard(i){
    return '<div class="fp-note">'+serviceLabel('Pencilled on the field card')+'<p>'+clue[i]+'</p>'+linkToStation(i)+'</div>';
  }
  function locateNote(){
    if(session.options.textOnly)return action('read-note','Pick up the note','fp-primary');
    return session.view==='post'?action('look-down','Look down at the note','fp-primary'):'';
  }
  function paperNote(){
    if(!session.unfolded){
      return '<div class="fp-folded" data-paper="folded"><div class="fp-fold-face"><span>Bliss Hill</span><i aria-hidden="true"></i><b>For whoever<br>finds this.</b></div><div class="fp-fold-tab"><h3>A folded field note</h3>'+action('unfold','Unfold the paper','fp-paper-action')+'</div></div>';
    }
    return '<article class="fp-letter" data-paper="open"><div class="fp-letter-head"><span>ASFC · Field Survey</span><i>Sheet 06</i></div><h3>Three of those signs are mine.</h3><p>I left a telescope beside the sixth sign. Sweep the ridge. My three ads have absolutely no business being there.</p>'+
      '<div class="fp-letter-sketch" role="img" aria-label="Pencil drawing of a three-legged scope next to sign six."><i class="fp-pencil-ground"></i><i class="fp-pencil-tripod"></i><i class="fp-pencil-tube"></i><span>sign 06</span></div>'+
      '<p class="fp-hand">Write the big verb. Count the objects beside me. — Kent</p><div class="fp-letter-foot">'+action('refold','Fold it back up','fp-link')+'</div></article>';
  }
  function success(i){
    if(i===0)return '<div class="fp-found fp-post-open">'+serviceLabel('Brass latch / open')+'<h3>Something fell out.</h3><p>A corner of cream paper catches the light in the grass at the foot of the post.</p>'+locateNote()+'</div>';
    if(i===1)return '<div class="fp-survey-done">'+serviceLabel('Field card / advertisement survey')+'<h3>Three ads accounted for.</h3>'+cardGrid()+'<p>The brass plate on the tripod says “Radio service, uphill from sign 09.” Bring the card.</p></div>';
    return relay();
  }
  function hardware(){
    if(!session.hardware)session.hardware=newHardware();
    return session.hardware;
  }
  function post(){
    return renderPost(hardware(),action,hint,escape(session.feedback));
  }
  function scope(){
    session.survey??=newSurvey();
    return surveyMarkup()+hint(1);
  }
  function inkObservation(i){
    if(session?.view!=='scope'||state.stage!==1)return;
    read();const bit=1<<i;
    if(state.mask&bit)return;
    state.mask|=bit;store();
    if(state.mask===7){advance(1);render('heading');}
    else visitNoise('pencil');
  }
  function relay(){
    const mode=state.stage>2?'printed':state.stage<2?'early':'ready';
    return renderRelay(hardware(),action,hint,escape(session.feedback),cardGrid,mode);
  }
  function postcardURL(){
    const url=new URL('field-office/',new URL('.',document.baseURI));
    const params=new URLSearchParams();
    if(state.visitor)params.set('name',state.visitor);
    if(state.finished)params.set('date',state.finished);
    url.hash=params.toString();return url.href;
  }
  function desk(){
    if(!session.machine||session.machineState!==state||session.machineRun!==state.run){
      session.machine=createDesk(state.stage,state.splice);session.machineState=state;session.machineRun=state.run;
    }
    return renderDesk(session.machine,{stage:state.stage,url:escape(postcardURL()),visitor:escape(state.visitor),suggestedName:state.visitor,feedback:escape(session.feedback)});
  }
  function useComputer(cmd,n){
    const s=session;
    const change=useDesk(s.machine,cmd,n,state.stage);
    if(!change)return;
    if(change.edited&&state.stage===3){
      state.splice={strips:[...s.machine.strips],flipped:[...s.machine.flipped]};store();
    }
    if(change.complete){advance(3);s.machineState=state;s.machineRun=state.run;}
    if(change.sound)visitNoise('boot');
    if(change.cue)visitNoise(change.cue);
    s.feedback=change.message||'';
    render(change.focus);
    if(change.readBoard){
      const board=s.machine.board;
      const list=()=>session===s&&s.view==='desk'&&s.machine.app==='board'?s.dialog.querySelector('[data-finders-list]'):null;
      const update=()=>{const target=list();if(target)target.innerHTML=boardList(board);};
      const pending=refreshBoard(board);update();void pending.then(update);
    }
    if(s.machine.phase==='starting'){
      clearTimeout(s.bootTimer);
      s.bootTimer=setTimeout(()=>{
        if(session===s&&s.view==='desk'&&s.machine.phase==='starting')useComputer('skip');
      },720);
    }
  }
  async function submitFinder(form){
    const s=session;
    if(!s || s.view!=='desk'||s.machine?.app!=='board'||state.stage!==4)return;
    const board=s.machine.board,fields=new FormData(form);
    if(board.posting||board.receipt)return;
    const proof={strips:[...s.machine.strips],flipped:[...s.machine.flipped][0]};
    const pending=postFinder(board,String(fields.get('finder')||''),String(fields.get('message')||''),proof);
    render();
    await pending;
    if(session===s&&s.view==='desk'&&s.machine.app==='board')render(board.receipt?'[data-fp="desk-refresh"]':'[name="message"]');
  }
  function stepBack(){
    if(session?.view==='desk'&&session.machine){
      const focus=deskBack(session.machine);
      if(focus){respond('',focus);return;}
    }
    close();
  }
  function journal(){
    if(session.confirmRestart)return '<div class="fp-reset"><h3>Start at the fence post again?</h3><p>You’ll return to the Welcome sign with a fresh field card. '+(earned.stage===4?'Your original postcard and register entry stay saved.':'This clears the clues for this run.')+'</p>'+action('cancel-restart','Keep playing','fp-button')+' '+action('confirm-restart','Start again','fp-primary')+'</div>';
    const title=state.stage===4?'The field card is complete.':'Field notes';
    let rows='';
    for(let i=0;i<Math.min(state.stage,4);i++)rows+='<li><b>'+String(i+1).padStart(2,'0')+'</b><div><strong>'+stationNames[i]+'</strong><p>'+solvedNotes[i]+'</p></div></li>';
    return serviceLabel(replaying?'Bliss Hill / replay':'Bliss Hill / pocket field card')+'<h3>'+title+'</h3>'+
      (rows?'<ol class="fp-log">'+rows+'</ol>':'<p>There’s a small brass fitting on a post beside the Welcome sign. It looks like someone expected a visitor.</p>')+
      ((state.mask && state.stage<=3)?cardGrid():'')+(state.stage===1&&!state.noteRead?'<div class="fp-note"><p>There is a loose paper in the grass beside the fence post.</p>'+locateNote()+'</div>':state.stage<4?clueCard(state.stage):
        '<div class="fp-operation"><a class="fp-button fp-primary" data-fp="print" href="'+escape(postcardURL())+'" target="_blank" rel="noopener">Open my discovery postcard</a> '+linkToStation(3)+'</div>')+
      (replaying?action('leave-replay','End replay · return to my postcard','fp-replay-link'):'')+
      (state.stage===4?action('replay','Replay the mystery','fp-replay-link'):action('restart','Restart the mystery','fp-replay-link'));
  }
  function early(i){
    const descriptions=['','The brass plate reads “Roadside ad survey.” Someone left directions beside the Welcome sign.',
      'The panel has three rotary sockets. The service plate calls for a completed survey card.',
      'The CRT is dark. A brass cable tag under the desk reads FIELD RELAY.'];
    return '<div class="fp-found">'+serviceLabel('Field instrument / '+stationNames[i])+'<h3>'+['','Survey card required.','Awaiting the survey.','Waiting for a signal.'][i]+'</h3><p>'+descriptions[i]+'</p></div>'+clueCard(state.stage);
  }
  function contents(){
    const view=session.view;
    if(view==='journal')return journal();
    if(view==='note')return paperNote();
    const i=stationIDs.indexOf(view);
    if(view==='desk')return desk();
    if(view==='relay')return relay();
    if(i>state.stage)return early(i);
    if(i<state.stage)return success(i);
    return [post,scope,relay][i]();
  }
  function render(focus=''){
    const s=session,d=s.dialog,view=s.view;
    const i=stationIDs.indexOf(view),name=view==='note'?'Folded field note':i<0?'Field notes':stationNames[i];
    d.dataset.view=view;
    const pane=d.querySelector('.fp-paper');
    s.unbindSurvey?.();s.unbindSurvey=null;
    pane.innerHTML=contents();
    const survey=pane.querySelector('.sv-survey');
    if(survey)s.unbindSurvey=mountSurvey(survey,s.survey,()=>state.mask,inkObservation);
    d.querySelector('#fp-window-title').textContent=name+' / Bliss Hill';
    d.querySelector('.fp-count').textContent=state.stage+' of 4 recovered';
    d.querySelector('[data-fp="journal"]').hidden=view==='journal';
    if(focus==='heading'&&view==='relay'){
      d.tabIndex=-1;d.focus({preventScroll:true});
    }else if(focus==='heading'){
      const h=pane.querySelector('h3')||d.querySelector('#fp-window-title');h.tabIndex=-1;h.focus({preventScroll:true});
    }else if(focus){d.querySelector(focus)?.focus({preventScroll:true});}
  }
  function respond(text,selector){
    session.feedback=text;render(selector);
  }
  function setView(view){
    Object.assign(session,{view,feedback:'',hint:false,unfolded:view==='note'&&state.noteRead});
    render('heading');
  }
  function close(){
    const s=session;
    if(!s)return;
    s.unbindSurvey?.();
    session=null;
    clearTimeout(s.bootTimer);
    if(s.dialog.open)s.dialog.close();
    s.dialog.remove();
    if(s.previous?.isConnected)s.previous.focus?.({preventScroll:true});
    s.options.onClose?.();
  }
  function onAction(e){
    const s=session,b=e.target.closest?.('[data-fp]');
    if(!s || !b)return;
    const key=b.dataset.fp,n=Number(b.dataset.n);
    if(key==='print' || key==='sign')return;
    e.preventDefault();e.stopPropagation();
    const same='[data-fp="'+key+'"]'+(b.hasAttribute('data-n')?'[data-n="'+n+'"]':'');
    if(key==='close'){close();return;}
    if(key==='journal'){setView('journal');return;}
    if(key==='read-station'&&s.options.textOnly&&stationIDs.includes(b.dataset.id)){setView(b.dataset.id);return;}
    if(key==='look-down'){const aim=s.options.onLookAtNote;close();aim?.();return;}
    if(key==='restart'){s.confirmRestart=true;render('[data-fp="cancel-restart"]');return;}
    if(key==='cancel-restart'){s.confirmRestart=false;render('[data-fp="restart"]');return;}
    if(key==='confirm-restart'){
      read();
      if(earned.stage===4&&!replaying){replaying=true;state=freshState();}
      Object.assign(state,freshState(),{run:window.crypto?.randomUUID?.()||String(Date.now())});
      store();s.confirmRestart=false;s.options.onRestart?.();setView('journal');return;
    }
    if(key==='replay'&&state===earned&&earned.stage===4){
      replaying=true;state=freshState();store();s.options.onRestart?.();setView('journal');return;
    }
    if(key==='leave-replay'&&replaying){endReplay();setView('journal');return;}
    if(key==='read-note'){setView('note');return;}
    if(key==='unfold'){
      s.unfolded=true;state.noteRead=true;store();visitNoise('paper');render('heading');return;
    }
    if(key==='refold'){s.unfolded=false;render('[data-fp="unfold"]');return;}
    if(key.startsWith('desk-')&&s.view==='desk'&&s.machine){useComputer(key.slice(5),n);return;}
    if(key==='hint'){s.hint=!s.hint;render(same);return;}
    if((s.view==='post'&&state.stage===0)||(s.view==='relay'&&state.stage===2)){
      const change=operateHardware(s,key,n);
      if(change){
        if(change.sound)visitNoise(change.sound);
        if(change.complete!==undefined)advance(change.complete);
        s.feedback=change.feedback||'';
        if(change.complete!==undefined)s.hint=false;
        render(change.focus||'heading');return;
      }
    }
  }
  function open(view,options={}){
    if(!stationIDs.includes(view)&&view!=='journal'&&view!=='note')return;
    if(view==='note'&&state.stage<1)return;
    if(session){setView(view);return;}
    read();
    const parent=options.parent||document.body,dialog=document.createElement('dialog');
    dialog.className='fp-window';dialog.setAttribute('aria-labelledby','fp-window-title');
    dialog.innerHTML='<div class="fp-caption"><span id="fp-window-title" tabindex="-1"></span>'+action('close','×','fp-x','aria-label="Close instrument"')+'</div><div class="fp-paper"></div><footer class="fp-footer"><small class="fp-count"></small>'+action('journal','Field notes')+action('close','Back to hill')+'</footer>';
    session={dialog,options,previous:document.activeElement};
    parent.append(dialog);
    wireSplicer(dialog,(cmd,slot)=>{if(session?.view==='desk'&&session.machine)useComputer(cmd,slot);});
    dialog.addEventListener('input',e=>{
      if(!e.target.closest?.('[data-finders-form]')||!session?.machine)return;
      const board=session.machine.board;
      if(e.target.name==='finder')board.draftName=e.target.value;
      if(e.target.name==='message')board.draftMessage=e.target.value;
    });
    dialog.addEventListener('click',onAction);
    wireCompass(dialog,()=>session,render);
    dialog.addEventListener('keydown',e=>{
      e.stopPropagation();
      if(e.key==='Escape'){e.preventDefault();stepBack();}
    });
    dialog.addEventListener('keyup',e=>e.stopPropagation());
    dialog.addEventListener('cancel',e=>{e.preventDefault();e.stopPropagation();stepBack();});
    dialog.addEventListener('close',()=>{if(session?.dialog===dialog)close();});
    dialog.addEventListener('submit',e=>{
      e.preventDefault();e.stopPropagation();
      if(!session||state.stage!==4)return;
      if(e.target.matches('[data-finders-form]')){void submitFinder(e.target);return;}
      const value=safeName(new FormData(e.target).get('visitor'));read();state.visitor=value;store();
      respond(value?'Signature saved. Your postcard is ready to open.':'Signature removed. Your postcard is ready to open.','[data-fp="print"]');
    });
    dialog.showModal();setView(view);
  }
  window.ASFCFieldPuzzle=Object.freeze({objects:Object.freeze(objects),status,open,close,active:()=>Boolean(session),journal:options=>open('journal',options)});
})();
