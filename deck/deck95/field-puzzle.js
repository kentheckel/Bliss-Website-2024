/* The Other Desktop — four working instruments hidden in the landscape. */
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
  const solvedNotes = ['Set the post to the double notch. Recovered a folded survey card.', 'Sketched all three mastheads through the survey scope.',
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

  let state = {stage:0,mask:0,finished:'',visitor:''};
  let session = null;
  function safeName(name){
    return typeof name==='string'?Array.from(name.trim().replace(/[\u0000-\u001f\u007f]/g,'').replace(/\s+/g,' ')).slice(0,32).join(''):'';
  }
  function read(){
    try{
      const raw=JSON.parse(localStorage.getItem(storageKey)||'null');
      if(!raw || !Number.isInteger(raw.stage) || raw.stage<0 || raw.stage>4)return;
      const oldStage=state.stage;
      state.stage=Math.max(state.stage,raw.stage);
      if(raw.stage>=1 && Number.isInteger(raw.mask))state.mask|=raw.mask&7;
      if(state.stage>=2)state.mask=7;
      if(raw.stage===4 && /^\d{4}-\d{2}-\d{2}$/.test(raw.finished))state.finished=raw.finished;
      if(raw.stage===4 && raw.stage>=oldStage)state.visitor=safeName(raw.visitor);
    }catch{ /* The current visit also works with storage disabled. */ }
  }
  function store(){
    try{localStorage.setItem(storageKey,JSON.stringify(state));}catch{/* Session memory retains the field card. */}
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
  function visitNoise(){
    if(typeof session?.options.sound==='function')session.options.sound();
  }
  function advance(expected){
    read();
    if(state.stage!==expected)return;
    state.stage++;
    if(state.stage===4)state.finished=dateStamp();
    store();visitNoise();
    if(state.stage===4)session?.options.onComplete?.();
  }
  function linkToStation(i){
    if(!session?.options.onLocate || !stationIDs[i])return '';
    return action('locate','Locate '+stationNames[i].toLowerCase()+' ↗','', 'data-id="'+stationIDs[i]+'"');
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
  function success(i){
    const titles=['The post clicks open.','Three marks on the card.','The line is alive.'];
    const copy=['A folded field card was tucked behind the dial.', 'Your field card now holds all three masthead shapes.',
      'A tiny paper strip feeds out of the relay. It describes the photograph the desk needs.'];
    return '<div class="fp-found">'+serviceLabel('Field note '+(i+1)+' of 4')+'<h3>'+titles[i]+'</h3><p>'+copy[i]+'</p></div>'+
      (i===1?cardGrid():'')+(i===2?'<blockquote class="fp-strip">ONE FENCE POST<br>BENEATH A LOW CLOUD</blockquote>':'')+clueCard(i+1);
  }
  function post(){
    return '<div class="fp-two"><div class="fp-compass"><div class="fp-compass-ring"></div><div class="fp-needle" style="--angle:'+(session.bearing*90)+'deg"></div>'+
      bearings.map((b,i)=>action('bearing','<b>'+b.slice(0,1)+'</b>'+notches(cuts[i]),'fp-bearing fp-bearing-'+i,'data-n="'+i+'" aria-label="'+b+', '+cuts[i]+' '+(cuts[i]===1?'cut':'cuts')+'" aria-pressed="'+(session.bearing===i)+'"')).join('')+
      '</div><div class="fp-copy">'+serviceLabel('Bliss survey / brass latch')+'<h3>Two cuts open the catch.</h3><p>Someone cut four sets of notches around the dial. The arrow turns. The little catch beneath it lifts.</p>'+
      action('release','Lift the latch','fp-primary')+'</div></div>'+liveLine()+hint(0);
  }
  function scope(){
    const i=session.sight;
    return serviceLabel('Survey optics / three fixed sightlines')+'<h3>What tops each mast?</h3><p>Slide the eyepiece across the ridge. Sketch the shape at the top of each mast onto the field card.</p>'+
      '<div class="fp-optics"><div class="fp-scope-view sight-'+i+'" role="img" aria-label="'+scopes[i]+'"><i class="fp-view-cloud"></i><i class="fp-view-ridge"></i><i class="fp-view-mast"><b>'+shape(i)+'</b></i><i class="fp-reticle"></i></div>'+
      '<div class="fp-detents" role="group" aria-label="Eyepiece position">'+sights.map((s,n)=>action('pan',s,'','data-n="'+n+'" aria-pressed="'+(i===n)+'"')).join('')+'</div></div>'+
      '<div class="fp-observation"><span>'+scopes[i]+'</span>'+action('sketch',(state.mask&(1<<i))?'Sketched ✓':'Sketch this mark','fp-primary','aria-label="Sketch '+sights[i].toLowerCase()+' masthead"')+'</div>'+cardGrid()+liveLine()+hint(1);
  }
  function relay(){
    return serviceLabel('Relay 95 / patch panel')+'<h3>Cross the outside leads.</h3><p>The relay takes the three shapes from your field card. A field repair swapped the two outside leads.</p>'+
      '<div class="fp-rack"><div class="fp-rack-label">INPUT WIRING <span>R · C · L</span></div><div class="fp-wheels" role="group" aria-label="Three relay sockets">'+
      session.wheels.map((symbol,i)=>action('wheel','<small>'+sights[2-i]+'</small><b>'+shape(symbol)+'</b><em>'+symbols[symbol]+'</em>','fp-wheel','data-n="'+i+'" aria-label="'+sights[2-i]+' input, '+symbols[symbol]+'. Change shape"')).join('')+
      '</div></div>'+cardGrid()+'<div class="fp-operation">'+action('transmit','Test the line','fp-primary')+'</div>'+liveLine()+hint(2);
  }
  function thumbnail(i){
    return '<div class="fp-frame-art frame-'+i+'" aria-hidden="true"><i class="fp-frame-cloud"></i><i class="fp-frame-hill"></i><i class="fp-frame-post"></i>'+(i===0?'<i class="fp-frame-post extra"></i>':'')+'</div>';
  }
  function desk(){
    return serviceLabel('Image recovery / three candidate frames')+'<h3>Which frame belongs on the desktop?</h3><p>The relay brought the monitor back. Three pictures survived on the disk. Choose the one described on the paper strip.</p>'+
      '<blockquote class="fp-strip">ONE FENCE POST · BENEATH A LOW CLOUD</blockquote>'+
      '<div class="fp-frames">'+frames.map((f,i)=>action('frame',thumbnail(i)+'<span>FIELD_0'+(i+1)+'.BMP</span>','fp-frame','data-n="'+i+'" aria-label="Frame '+(i+1)+'. '+f+'"')).join('')+'</div>'+liveLine()+hint(3);
  }
  function postcardURL(){
    const url=new URL('field-office/',new URL('.',document.baseURI));
    const params=new URLSearchParams();
    if(state.visitor)params.set('name',state.visitor);
    if(state.finished)params.set('date',state.finished);
    url.hash=params.toString();return url.href;
  }
  function reward(){
    return '<div class="fp-award"><div class="fp-award-screen"><i></i><span>BLISS FIELD OFFICE</span><b>Desktop<br>restored.</b></div><div>'+
      serviceLabel('Field file recovered / 04 of 04')+'<h3>You found the other desktop.</h3><p>There was a second workstation behind the wallpaper all along. Your field-office postcard is ready.</p>'+
      '<a class="fp-button fp-primary" data-fp="print" href="'+escape(postcardURL())+'" target="_blank" rel="noopener">Open my discovery postcard ↗</a></div></div>'+
      '<form class="fp-visitor"><label for="fp-signature">Name on your postcard <small>(optional)</small></label><div><input id="fp-signature" name="visitor" maxlength="32" placeholder="Your name or initials" value="'+escape(state.visitor)+'" autocomplete="off"><button type="submit" data-fp="sign" class="fp-button">Save signature</button></div><small>Saved on this device. Your name travels with the postcard link you choose to share.</small></form>'+liveLine();
  }
  function journal(){
    const title=state.stage===4?'The field card is complete.':'Field notes';
    let rows='';
    for(let i=0;i<Math.min(state.stage,4);i++)rows+='<li><b>'+String(i+1).padStart(2,'0')+'</b><div><strong>'+stationNames[i]+'</strong><p>'+solvedNotes[i]+'</p></div></li>';
    return serviceLabel('Bliss Hill / pocket field card')+'<h3>'+title+'</h3>'+
      (rows?'<ol class="fp-log">'+rows+'</ol>':'<p>There’s a small brass fitting on a post beside the Welcome sign. It looks like someone expected a visitor.</p>')+
      ((state.mask && state.stage<=3)?cardGrid():'')+(state.stage<4?clueCard(state.stage):
        '<div class="fp-operation"><a class="fp-button fp-primary" data-fp="print" href="'+escape(postcardURL())+'" target="_blank" rel="noopener">Open my discovery postcard ↗</a> '+linkToStation(3)+'</div>');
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
    const i=stationIDs.indexOf(view);
    if(i>state.stage)return early(i);
    if(i<state.stage)return i===3?reward():success(i);
    return [post,scope,relay,desk][i]();
  }
  function render(focus=''){
    const s=session,d=s.dialog,view=s.view;
    const i=stationIDs.indexOf(view),name=i<0?'Field notes':stationNames[i];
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
    Object.assign(session,{view,feedback:'',hint:false,bearing:0,sight:0,wheels:[3,3,3]});
    render('heading');
  }
  function close(){
    const s=session;
    if(!s)return;
    session=null;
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
    if(key==='hint'){s.hint=!s.hint;render(same);return;}
    if(key==='bearing'){s.bearing=n;s.feedback='';render(same);return;}
    if(key==='pan'){s.sight=n;s.feedback='';render(same);return;}
    if(key==='wheel'){s.wheels[n]=(s.wheels[n]+1)%symbols.length;s.feedback='';render(same);return;}
    if(key==='release'){
      if(s.bearing!==3){respond('The catch holds. Its two teeth line up with one pair of cuts.',same);return;}
      advance(0);
    }else if(key==='sketch'){
      read();state.mask|=1<<s.sight;store();
      if(state.mask!==7){respond(sights[s.sight]+' sightline recorded. Move the eyepiece to another stop.',same);return;}
      advance(1);
    }else if(key==='transmit'){
      if(!s.wheels.every((symbol,i)=>symbol===2-i)){respond('The lamp stays dark. Trace each socket back to the sightline stamped above its dial.',same);return;}
      advance(2);
    }else if(key==='frame'){
      if(n!==2){respond(n===0?'This frame has two posts. Check the strip again.':'The post matches. Look at the height of the cloud.',same);return;}
      advance(3);
    }else return;
    s.feedback='';s.hint=false;render('heading');
  }
  function open(view,options={}){
    if(!stationIDs.includes(view)&&view!=='journal')return;
    if(session){setView(view);return;}
    read();
    const parent=options.parent||document.body,dialog=document.createElement('dialog');
    dialog.className='fp-window';dialog.setAttribute('aria-labelledby','fp-window-title');
    dialog.innerHTML='<div class="fp-caption"><span id="fp-window-title" tabindex="-1"></span>'+action('close','×','fp-x','aria-label="Close instrument"')+'</div><div class="fp-paper"></div><footer class="fp-footer"><small class="fp-count"></small>'+action('journal','Field notes')+action('close','Back to hill')+'</footer>';
    session={dialog,options,previous:document.activeElement};
    parent.append(dialog);
    dialog.addEventListener('click',onAction);
    dialog.addEventListener('keydown',e=>{
      e.stopPropagation();
      if(e.key==='Escape'){e.preventDefault();close();}
    });
    dialog.addEventListener('keyup',e=>e.stopPropagation());
    dialog.addEventListener('cancel',e=>{e.preventDefault();e.stopPropagation();close();});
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
