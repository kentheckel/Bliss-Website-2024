/* The Other Desktop — four working instruments hidden in the landscape. */
import {createDesk, renderDesk, useDesk, deskBack} from './desk-os.js';

(() => {
  'use strict';

  const storageKey = 'asfc.bliss.other-desktop.v1';
  const stationIDs = ['post', 'scope', 'relay', 'desk'];
  const stationNames = ['Fence post', 'Survey scope', 'Field relay', 'Ridge desk'];
  const locations = ['beside sign 01', 'beside sign 06', 'just uphill from sign 09', 'over the ridge behind sign 13'];
  const bearings = ['North', 'East', 'South', 'West'];
  const cuts = [1, 3, 4, 2];
  const symbols = ['Ring','Bars','Cross','Diamond'];
  function shape(i){return '<i class="fp-shape fp-shape-'+i+'" aria-hidden="true"></i>';}
  function notches(count){return '<span class="fp-cuts" aria-hidden="true">'+('<i></i>'.repeat(count))+'</span>';}
  const sights = ['Left', 'Centre', 'Right'];
  const scopes = ['A hollow ring crowns the mast.', 'Two horizontal bars cross the mast.', 'An upright cross crowns the mast.'];
  const frames = ['Two fence posts beneath a low cloud', 'One fence post beneath a high cloud', 'One fence post beneath a low cloud'];
  const clue = [
    'A brass dial is set into the fence post beside the first billboard.',
    'Find the little survey scope beside sign 06, The content journey. Look along its three sightlines.',
    'Find the green relay uphill from sign 09, Post Game Analytics. Your three sketches fit its three sockets.',
    'Over the ridge behind sign 13, a desk has come to life. Restore the frame with one fence post beneath a low cloud.'
  ];
  const hints = [
    'Count the cuts beside each compass point. Set the arrow to the pair, then lift the latch.',
    'Move the eyepiece to Left, Centre and Right. Sketch the masthead at each stop.',
    'The sockets are wired right, centre, left. Compare that order with the sketches in your field card.',
    'Count the posts first. Of the two pictures with one post, choose the one with the cloud closest to its top.'
  ];
  const solvedNotes = ['Set the post to the double notch. A folded note fell into the grass.', 'Sketched all three mastheads through the survey scope.',
    'Restored the signal and received the description of the missing photograph.', 'Opened the missing frame at the ridge desk.'];
  const objectArt = {
    post: '<i class="fp-fencewire a"></i><i class="fp-fencewire b"></i><i class="fp-postwood"></i><i class="fp-postplate"><span>II</span></i><i class="fp-postband"></i>',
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
  const freshState=()=>({stage:0,mask:0,noteRead:false,finished:'',visitor:''});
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
      const oldStage=state.stage;
      state.stage=Math.max(state.stage,raw.stage);
      if(raw.stage>=1 && Number.isInteger(raw.mask))state.mask|=raw.mask&7;
      if(state.stage>=2)state.mask=7;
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
    if(!session?.options.onLocate || !stationIDs[i])return '';
    return action('locate','Locate '+stationNames[i].toLowerCase(),'', 'data-id="'+stationIDs[i]+'"');
  }
  function serviceLabel(text){return '<p class="fp-label">'+text+'</p>';}
  function liveLine(){return '<p class="fp-feedback" role="status" aria-live="polite">'+escape(session.feedback||'')+'</p>';}
  function hint(i){
    return '<div class="fp-hints">'+action('hint',session.hint?'Hide hint':'Need a hint?','fp-link','aria-expanded="'+session.hint+'"')+
      (session.hint?'<p class="fp-hint">'+hints[i]+'</p>':'')+'</div>';
  }
  function cardGrid(){
    return '<div class="fp-sketches" aria-label="Recorded sightlines">'+sights.map((name,i)=>{
      const seen=Boolean(state.mask&(1<<i));return '<div><small>'+name+'</small><strong aria-hidden="true">'+(seen?shape(i):'·')+'</strong><span>'+(seen?symbols[i]:'Unseen')+'</span></div>';
    }).join('')+'</div>';
  }
  function clueCard(i){
    return '<div class="fp-note">'+serviceLabel('Pencilled on the field card')+'<p>'+clue[i]+'</p>'+linkToStation(i)+'</div>';
  }
  function locateNote(){
    return session.options.onLocate?action('locate','Look down at the note','fp-primary','data-id="note"'):action('read-note','Pick up the note','fp-primary');
  }
  function paperNote(){
    if(!session.unfolded){
      return '<div class="fp-folded" data-paper="folded"><div class="fp-fold-face"><span>Bliss Hill</span><i aria-hidden="true"></i><b>For whoever<br>finds this.</b></div><div class="fp-fold-tab"><h3>A folded field note</h3>'+action('unfold','Unfold the paper','fp-paper-action')+'</div></div>';
    }
    return '<article class="fp-letter" data-paper="open"><div class="fp-letter-head"><span>ASFC · Field Survey</span><i>Sheet 06</i></div><h3>If you can see the masts,</h3><p>my scope still works. I left it beside the sixth sign. Look through it and sketch what sits on top of each mast.</p>'+
      '<div class="fp-letter-sketch" role="img" aria-label="Pencil drawing of a three-legged scope next to sign six."><i class="fp-pencil-ground"></i><i class="fp-pencil-tripod"></i><i class="fp-pencil-tube"></i><span>sign 06</span></div>'+
      '<p class="fp-hand">Left, middle, right. Keep the sketches.</p><div class="fp-letter-foot">'+linkToStation(1)+action('refold','Fold it back up','fp-link')+'</div></article>';
  }
  function success(i){
    if(i===0)return '<div class="fp-found fp-post-open">'+serviceLabel('Brass latch / open')+'<h3>Something fell out.</h3><p>A corner of cream paper catches the light in the grass at the foot of the post.</p>'+locateNote()+'</div>';
    if(i===1)return '<div class="fp-survey-done">'+serviceLabel('Survey roll / three exposures')+'<h3>Three marks on the card.</h3>'+cardGrid()+'<p>The scope case has a brass tag: “Return readings to the relay, uphill of sign 09.”</p>'+linkToStation(2)+'</div>';
    return '<div class="fp-telex-done">'+serviceLabel('Field relay / transmission received')+'<h3>The printer starts.</h3><div class="fp-printer-slot" aria-hidden="true"></div><blockquote class="fp-telex-strip"><small>BLISS FIELD OFFICE · RX 01</small><b>ONE FENCE POST<br>BENEATH A LOW CLOUD</b><span>Bring the matching frame online.<br>Desk beyond sign 13, over the ridge.</span></blockquote>'+linkToStation(3)+'</div>';
  }
  function post(){
    return '<div class="fp-two"><div class="fp-compass"><div class="fp-compass-ring"></div><div class="fp-needle" style="--angle:'+(session.bearing*90)+'deg"></div>'+
      bearings.map((b,i)=>action('bearing','<b>'+b.slice(0,1)+'</b>'+notches(cuts[i]),'fp-bearing fp-bearing-'+i,'data-n="'+i+'" aria-label="'+b+', '+cuts[i]+' '+(cuts[i]===1?'cut':'cuts')+'" aria-pressed="'+(session.bearing===i)+'"')).join('')+
      '</div><div class="fp-copy">'+serviceLabel('Bliss survey / brass latch')+'<h3>Two cuts open the catch.</h3><p>Someone cut four sets of notches around the dial. The arrow turns. The little catch beneath it lifts.</p>'+
      action('release','Lift the latch','fp-primary')+'</div></div>'+liveLine()+hint(0);
  }
  function scope(){
    const i=session.sight;
    return '<div class="fp-scope-head">'+serviceLabel('Bliss Hill survey scope')+'<h3>Through the eyepiece</h3></div>'+
      '<div class="fp-lens-housing"><div class="fp-scope-view sight-'+i+'" role="slider" tabindex="0" aria-label="Scope sightline" aria-valuemin="1" aria-valuemax="3" aria-valuenow="'+(i+1)+'" aria-valuetext="'+sights[i]+'. '+scopes[i]+'"><i class="fp-view-mast"><b>'+shape(i)+'</b></i><i class="fp-reticle"></i><span class="fp-lens-mark">'+['L','C','R'][i]+' <em>× 8 · drag to pan</em></span></div></div>'+
      '<div class="fp-scope-console"><div class="fp-detents" role="group" aria-label="Eyepiece position">'+sights.map((s,n)=>action('pan',s,'','data-n="'+n+'" aria-pressed="'+(i===n)+'"')).join('')+'</div>'+
      action('sketch',(state.mask&(1<<i))?'Sketched ✓':'Sketch masthead','fp-etch','aria-label="Sketch '+sights[i].toLowerCase()+' masthead"')+'</div>'+
      '<div class="fp-scope-notes">'+cardGrid()+liveLine()+hint(1)+'</div>';
  }
  function wireEyepiece(dialog){
    let touch=null;
    function aim(at){
      if(session?.view!=='scope'||state.stage!==1)return;
      session.sight=Math.min(2,Math.max(0,at));
      session.feedback='';render('.fp-scope-view');
    }
    dialog.addEventListener('keydown',e=>{
      if(!e.target.matches?.('.fp-scope-view'))return;
      const stops={ArrowLeft:session.sight-1,ArrowRight:session.sight+1,Home:0,End:2};
      if(Object.hasOwn(stops,e.key)){e.preventDefault();aim(stops[e.key]);}
    });
    dialog.addEventListener('pointerdown',e=>{
      const lens=e.target.closest?.('.fp-scope-view');
      if(!lens||e.button!==0||!e.isPrimary)return;
      touch={id:e.pointerId,x:e.clientX};
      lens.setPointerCapture?.(e.pointerId);
    });
    dialog.addEventListener('pointerup',e=>{
      if(touch?.id!==e.pointerId)return;
      const drag=e.clientX-touch.x;touch=null;
      if(Math.abs(drag)>24)aim(session.sight+(drag<0?1:-1));
    });
    dialog.addEventListener('pointercancel',()=>{touch=null;});
  }
  function relay(){
    return '<header class="fp-relay-head"><div>'+serviceLabel('ASFC field equipment · R95')+'<h3>Field relay</h3></div><span class="fp-pilot"><i></i> Standby</span></header>'+
      '<div class="fp-service-tag"><b>Service note</b><p>Someone crossed the outside leads. Match each input to the sightline stamped above its dial.</p></div>'+
      '<div class="fp-rack"><div class="fp-rack-label">PATCH INPUTS <span>R · C · L</span></div><div class="fp-wheels" role="group" aria-label="Three rotary input dials">'+
      session.wheels.map((symbol,i)=>action('wheel','<small>'+sights[2-i]+'</small><b style="--turn:'+(symbol*90)+'deg">'+shape(symbol)+'</b><em>'+symbols[symbol]+'</em>','fp-wheel','data-n="'+i+'" aria-label="'+sights[2-i]+' input, '+symbols[symbol]+'. Change shape"')).join('')+
      '</div></div><div class="fp-service-card">'+cardGrid()+'</div><div class="fp-operation">'+action('transmit','Test the line','fp-transmit')+'</div>'+liveLine()+hint(2);
  }
  function postcardURL(){
    const url=new URL('field-office/',new URL('.',document.baseURI));
    const params=new URLSearchParams();
    if(state.visitor)params.set('name',state.visitor);
    if(state.finished)params.set('date',state.finished);
    url.hash=params.toString();return url.href;
  }
  function desk(){
    if(!session.machine)session.machine=createDesk(state.stage);
    return renderDesk(session.machine,{stage:state.stage,url:escape(postcardURL()),visitor:escape(state.visitor),feedback:escape(session.feedback)});
  }
  function useComputer(cmd,n){
    const s=session;
    const change=useDesk(s.machine,cmd,n,state.stage);
    if(!change)return;
    if(change.complete)advance(3);
    if(change.sound)visitNoise('boot');
    s.feedback=change.message||'';
    render(change.focus);
    if(s.machine.phase==='starting'){
      clearTimeout(s.bootTimer);
      s.bootTimer=setTimeout(()=>{
        if(session===s&&s.view==='desk'&&s.machine.phase==='starting')useComputer('skip');
      },720);
    }
  }
  function stepBack(){
    if(session?.view==='desk'&&session.machine){
      const focus=deskBack(session.machine);
      if(focus){respond('',focus);return;}
    }
    close();
  }
  function journal(){
    const title=state.stage===4?'The field card is complete.':'Field notes';
    let rows='';
    for(let i=0;i<Math.min(state.stage,4);i++)rows+='<li><b>'+String(i+1).padStart(2,'0')+'</b><div><strong>'+stationNames[i]+'</strong><p>'+solvedNotes[i]+'</p></div></li>';
    return serviceLabel(replaying?'Bliss Hill / replay':'Bliss Hill / pocket field card')+'<h3>'+title+'</h3>'+
      (rows?'<ol class="fp-log">'+rows+'</ol>':'<p>There’s a small brass fitting on a post beside the Welcome sign. It looks like someone expected a visitor.</p>')+
      ((state.mask && state.stage<=3)?cardGrid():'')+(state.stage===1&&!state.noteRead?'<div class="fp-note"><p>There is a loose paper in the grass beside the fence post.</p>'+locateNote()+'</div>':state.stage<4?clueCard(state.stage):
        '<div class="fp-operation"><a class="fp-button fp-primary" data-fp="print" href="'+escape(postcardURL())+'" target="_blank" rel="noopener">Open my discovery postcard</a> '+linkToStation(3)+'</div>')+
      (replaying?action('leave-replay','End replay · return to my postcard','fp-replay-link'):state.stage===4?action('replay','Replay the mystery','fp-replay-link'):'');
  }
  function early(i){
    const descriptions=['','The scope has three stops and a slot for a survey card. The slot is empty.',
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
    if(i>state.stage)return early(i);
    if(i<state.stage)return success(i);
    return [post,scope,relay][i]();
  }
  function render(focus=''){
    const s=session,d=s.dialog,view=s.view;
    const i=stationIDs.indexOf(view),name=view==='note'?'Folded field note':i<0?'Field notes':stationNames[i];
    d.dataset.view=view;
    const pane=d.querySelector('.fp-paper');
    pane.innerHTML=contents();
    d.querySelector('#fp-window-title').textContent=name+' / Bliss Hill';
    d.querySelector('.fp-count').textContent=state.stage+' of 4 recovered';
    d.querySelector('[data-fp="journal"]').hidden=view==='journal';
    if(focus==='heading'){
      const h=pane.querySelector('h3')||d.querySelector('#fp-window-title');h.tabIndex=-1;h.focus({preventScroll:true});
    }else if(focus){d.querySelector(focus)?.focus({preventScroll:true});}
  }
  function respond(text,selector){
    session.feedback=text;render(selector);
  }
  function setView(view){
    Object.assign(session,{view,feedback:'',hint:false,bearing:0,sight:0,wheels:[3,3,3],unfolded:view==='note'&&state.noteRead});
    render('heading');
  }
  function close(){
    const s=session;
    if(!s)return;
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
    if(key==='locate'){
      const callback=s.options.onLocate,id=b.dataset.id;close();callback?.(id);return;
    }
    if(key==='replay'&&state===earned&&earned.stage===4){
      replaying=true;state=freshState();store();setView('journal');return;
    }
    if(key==='leave-replay'&&replaying){endReplay();setView('journal');return;}
    if(key==='read-note'){setView('note');return;}
    if(key==='unfold'){
      s.unfolded=true;state.noteRead=true;store();visitNoise('paper');render('heading');return;
    }
    if(key==='refold'){s.unfolded=false;render('[data-fp="unfold"]');return;}
    if(key.startsWith('desk-')&&s.view==='desk'&&s.machine){useComputer(key.slice(5),n);return;}
    if(key==='hint'){s.hint=!s.hint;render(same);return;}
    if(key==='bearing'){s.bearing=n;s.feedback='';render(same);return;}
    if(key==='pan'){s.sight=n;s.feedback='';render(same);return;}
    if(key==='wheel'){s.wheels[n]=(s.wheels[n]+1)%symbols.length;s.feedback='';visitNoise('switch');render(same);return;}
    if(key==='release'){
      if(s.bearing!==3){respond('The catch holds. Its two teeth line up with one pair of cuts.',same);return;}
      advance(0);
    }else if(key==='sketch'){
      read();const recorded=Boolean(state.mask&(1<<s.sight));state.mask|=1<<s.sight;store();
      if(!recorded&&state.mask!==7)visitNoise('pencil');
      if(state.mask!==7){respond(sights[s.sight]+' sightline recorded. Move the eyepiece to another stop.',same);return;}
      advance(1);
    }else if(key==='transmit'){
      if(!s.wheels.every((symbol,i)=>symbol===2-i)){respond('The lamp stays dark. Trace each socket back to the sightline stamped above its dial.',same);return;}
      advance(2);
    }else return;
    s.feedback='';s.hint=false;render('heading');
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
    dialog.addEventListener('click',onAction);
    wireEyepiece(dialog);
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
      const value=safeName(new FormData(e.target).get('visitor'));read();state.visitor=value;store();
      respond(value?'Signature saved. Your postcard is ready to open.':'Signature removed. Your postcard is ready to open.','[data-fp="print"]');
    });
    dialog.showModal();setView(view);
  }
  window.ASFCFieldPuzzle=Object.freeze({objects:Object.freeze(objects),status,open,close,active:()=>Boolean(session),journal:options=>open('journal',options)});
})();
