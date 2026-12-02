/* The field office's 486. Files, BIOS and mailbox share the same physical monitor. */
import {boardView,createBoard} from './finders-board.js';
const feeds={1:'PLAY',2:'SAVE',3:'CLICK'};
const archive=[3,1,2];
const edges=[
  ['a distant blue sliver and a deep tractor rut','the grassy crest above a dark tractor track'],
  ['the grassy crest above a dark tractor track','a long green slope beneath low clouds'],
  ['a long green slope beneath low clouds','blue mountains and a faint bend in the track']
];
const apps={photos:'Splice Bench',notes:'HANDOFF.TXT',board:'Finders Board',mail:'Field Mail'};
const motionReduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches||document.body.classList.contains('motion-off');

export function createDesk(stage,saved){
  const valid=saved&&Array.isArray(saved.strips)&&saved.strips.length===3&&archive.every(id=>saved.strips.includes(id))&&
    Array.isArray(saved.flipped)&&saved.flipped.length<=3&&saved.flipped.every(id=>archive.includes(id));
  const strips=stage===4?archive:valid?saved.strips:[2,3,1];
  const flipped=stage===4?[2]:valid?saved.flipped:[];
  return {phase:stage===4?'desktop':'off',app:'',start:false,strips:[...strips],flipped:new Set(flipped),selected:0,board:createBoard(),unread:false};
}

function button(cmd,content,cls='',extra=''){
  return '<button type="button" data-fp="desk-'+cmd+'" class="do-button '+cls+'" '+extra+'>'+content+'</button>';
}
function icon(name){return '<i class="do-icon do-icon-'+name+'" aria-hidden="true"></i>';}
function windowBox(title,body,kind){
  return '<section class="do-window do-window-'+kind+'" aria-label="'+title+'"><div class="do-titlebar"><span>'+title+'</span>'+
    button('home','×','do-x','aria-label="Close '+title+'"')+'</div>'+body+'</section>';
}

function bios(stage){
  return '<section class="do-bios" aria-label="BIOS power-on self-test"><div class="do-vendor"><span class="do-bios-chip" aria-hidden="true">FC</span><div><h3>Field Office BIOS</h3><span>486DX2 · Revision 1.07</span></div></div>'+
    '<div class="do-post-log" aria-hidden="true"><span>Memory test ............. 16384K OK</span><span>Drive A ................. 3.5&quot; 1.44M</span><span>Drive C ................. 504 MB</span><span>Survey receiver ......... '+(stage>=3?'CARRIER OK':'NO CARRIER')+'</span></div>'+
    '<div class="do-boot-prompt">'+(stage>=3?'<p>System disk found.</p>'+button('boot','Enter &nbsp; Boot from C:','do-boot-key','aria-label="Boot from drive C"'):
    '<p>The field relay has no carrier. Restore the line to wake drive C.</p><button type="button" data-fp="journal" class="do-button do-boot-key">Read field notes</button>')+'</div></section>';
}
function coldStart(){
  return '<div class="do-loading"><div class="do-system-emblem" aria-hidden="true"><i></i><i></i><i></i><i></i></div><h3>Field Office <b>95</b></h3><span>Starting the desktop…</span>'+
    '<div class="do-load-track" aria-hidden="true"><i></i></div>'+button('skip','Skip startup','do-skip')+'</div>';
}
function workbench(m,stage,feedback){
  const strips=m.strips.map((id,index)=>{
    const photo=archive.indexOf(id),flipped=m.flipped.has(id),mirror=(id===2)!==flipped;
    const [left,right]=edges[photo];
    const label='Strip '+(index+1)+', '+feeds[id]+', '+(flipped?'flipped':'as received')+'. Left edge: '+(mirror?right:left)+'. Right edge: '+(mirror?left:right)+'.';
    return button('strip','<i class="do-film-picture" style="--section:'+photo+';--mirror:'+(mirror?-1:1)+'"></i><span>'+feeds[id]+'</span>','do-piece','data-n="'+index+'" aria-label="'+label+'" aria-pressed="'+(m.selected===index)+'"');
  }).join('');
  const edit=stage<4?'<div class="do-splice-tools" aria-label="Selected strip controls">'+
    button('prev','Move left','','aria-label="Move selected strip left" '+(m.selected===0?'disabled':''))+
    button('next','Move right','','aria-label="Move selected strip right" '+(m.selected===2?'disabled':''))+
    button('flip','Flip strip','','aria-pressed="'+m.flipped.has(m.strips[m.selected])+'"')+'</div>':'';
  return windowBox('Splice Bench — RIDGE.SPL','<div class="do-splicer"><div class="do-splice-cap"><b>RIDGE.SPL</b><span>'+ (stage===4?'MASTER ON AIR':'3 recovered feeds')+'</span></div>'+
    '<div class="do-film" role="group" aria-label="Recovered panorama strips, from left to right">'+strips+'</div>'+
    edit+'<p class="do-bench-help">'+(stage<4?'Select or drag a strip to line up the hillside. The relay slip is pinned in HANDOFF.TXT.':'The original ridge is back on the air.')+'</p>'+
    '<div class="do-bench-bottom">'+button('notes','Read HANDOFF.TXT')+button(stage===4?'rebroadcast':'project',stage===4?'Replay transmission':'Transmit panorama','do-default')+'</div>'+
    '<p class="do-response" role="status">'+feedback+'</p></div>','photos');
}
function notepad(){
  return windowBox('HANDOFF.TXT — Notepad','<div class="do-txt"><p>To the next shift,</p><p>The three ad feeds are carrying pieces of one picture. Load them on the Splice Bench. Match the shape of the hill and the dark tracks in the grass across both joins.</p>'+
    '<p class="do-note-quote">RELAY PRINTOUT<br>The feed with the highest count ran backwards.</p>'+
    '<p>That one needs turning over. The ad names are on the film edges. I taped your survey tally inside the lid.</p><details class="do-field-tally"><summary>Survey tally</summary><div>PLAY · 1 triangle<br>SAVE · 3 floppy disks<br>CLICK · 2 mice</div></details><p>When it holds together, put the ridge back on the air.</p><p>— K.</p>'+button('photos','Open Splice Bench')+'</div>','notes');
}
function mailbox(url,visitor,feedback){
  return windowBox('Field Mail — Inbox (1)','<div class="do-envelope-heading">'+icon('mail')+'<div><b>Postcard from Bliss Hill</b><span>From: Field Office Mail</span></div></div><div class="do-mail-body">'+
    '<h3>You found the other desktop.</h3><p>That’s me in the stamp. I went looking for the hill on my desktop, and you just sent it back to me.</p>'+
    '<form class="do-signature"><label for="fp-signature">Name on your postcard <small>(optional)</small></label><div><input id="fp-signature" name="visitor" maxlength="32" autocomplete="off" value="'+visitor+'"><button type="submit" class="do-button" data-fp="sign">Save name</button></div></form>'+
    '<div class="do-mail-actions"><a class="do-button do-default do-letter" data-fp="print" href="'+url+'" target="_blank" rel="noopener">Open my discovery postcard</a>'+button('board','Sign the Finders Board')+'</div><p class="do-response" role="status">'+feedback+'</p></div>','mail');
}
function transmission(){
  return '<div class="do-transmit"><i class="do-scan-shutter" aria-hidden="true"></i><div class="do-live-bug"><i></i> FIELD 01 · LIVE</div>'+
    '<div class="do-air-picture"><img src="assets/images/bliss.webp" alt="Kent standing on the real hill used for the Bliss wallpaper."></div>'+
    '<div class="do-air-caption"><small>REMOTE CAMERA / BLISS HILL</small><h3>Signal received.</h3><p>I always wondered what was over that hill. So I went. That’s me.</p>'+
    button('receive','Return to the desktop','do-default')+'</div></div>';
}
function desktop(m,stage,url,visitor,feedback,suggestedName){
  const installed=Object.entries(apps).filter(([id])=>id!=='mail'||stage===4);
  const shortcuts=installed.map(([id,title])=>button(id,icon(id)+'<span>'+title+'</span>','do-shortcut','aria-label="Open '+title+'"')).join('');
  let selected='';
  if(m.app==='photos')selected=workbench(m,stage,feedback);
  else if(m.app==='notes')selected=notepad();
  else if(m.app==='mail'&&stage===4)selected=mailbox(url,visitor,feedback);
  else if(m.app==='board')selected=windowBox('Finders Board',boardView(m.board,stage,suggestedName),'board');
  const menu=m.start?'<nav class="do-start-menu" aria-label="Start menu">'+installed.map(([k,v])=>button(k,icon(k)+v)).join('')+
    '<div class="do-separator"></div>'+button('shutdown','Shut down…')+'</nav>':'';
  const arrived=m.unread&&stage===4&&!m.app?'<aside class="do-newmail" role="status">'+icon('mail')+'<div><b>New field mail</b><span>A postcard from the hill</span></div>'+button('mail','Read')+'</aside>':'';
  const time=new Date().toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});
  return '<div class="do-desktop'+(stage===4?' do-restored':'')+'"><h3 class="do-sr">Field Office desktop</h3><div class="do-workarea">'+
    '<div class="do-shortcuts"'+(m.app?' inert':'')+'>'+shortcuts+'</div>'+selected+arrived+'</div>'+
    menu+'<div class="do-taskbar">'+button('start','<i class="do-start-icon" aria-hidden="true"></i><b>Start</b>','do-start-button','aria-expanded="'+m.start+'"')+
    '<span class="do-task-name">'+(apps[m.app]||'')+'</span><span class="do-clock"><i aria-hidden="true"></i><span class="do-sr">Online </span>'+time+'</span></div></div>';
}
export function renderDesk(m,{stage,url,visitor,feedback,suggestedName=''}){
  let display;
  if(m.phase==='off'){
    display='<div class="do-off-screen"><h3 class="do-sr">Ridge desk power is off</h3><span class="do-reflection" aria-hidden="true"></span></div>';
  }else if(m.phase==='bios')display=bios(stage);
  else if(m.phase==='starting')display=coldStart();
  else if(m.phase==='broadcast')display=transmission();
  else display=desktop(m,stage,url,visitor,feedback,suggestedName);
  const powerOff=m.phase==='off',cmd=powerOff?'power':'shutdown';
  return '<div class="do-machine" data-phase="'+m.phase+'"><div class="do-crt-bezel"><div class="do-glass">'+display+'</div></div>'+
    '<div class="do-chin"><div class="do-serial"><i aria-hidden="true"></i><strong>FIELD OFFICE</strong><span>486 DX2</span></div><i class="do-grille" aria-hidden="true"></i>'+
    button(cmd,'<i class="do-indicator" aria-hidden="true"></i><span>Power</span>','do-power','aria-label="'+(powerOff?'Power on the ridge computer':'Power off the ridge computer')+'"')+'</div></div>';
}

export function deskBack(m){
  if(m.phase!=='desktop')return '';
  if(m.start){m.start=false;return '[data-fp="desk-start"]';}
  if(!m.app)return '';
  const old=m.app;m.app='';return '[data-fp="desk-'+old+'"]';
}

export function useDesk(m,cmd,n,stage){
  if(cmd==='power'&&m.phase==='off'){
    m.phase='bios';return {focus:stage>=3?'[data-fp="desk-boot"]':'.do-boot-key',sound:true};
  }
  if(cmd==='shutdown'){
    m.phase='off';m.app='';m.start=false;return {focus:'[data-fp="desk-power"]'};
  }
  if(cmd==='boot'&&m.phase==='bios'&&stage>=3){
    m.phase=motionReduced()?'desktop':'starting';return {focus:m.phase==='desktop'?'[data-fp="desk-photos"]':'[data-fp="desk-skip"]'};
  }
  if(cmd==='skip'&&m.phase==='starting'){
    m.phase='desktop';return {focus:'[data-fp="desk-photos"]'};
  }
  if(cmd==='receive'&&m.phase==='broadcast'){
    m.phase='desktop';m.app='';m.unread=true;
    return {focus:'.do-newmail button',cue:'mail'};
  }
  if(m.phase!=='desktop')return null;
  if(cmd==='start'){m.start=!m.start;return {focus:m.start?'.do-start-menu button':'[data-fp="desk-start"]'};}
  if(cmd==='home'){
    const focus=deskBack(m);return {focus:focus||'[data-fp="desk-photos"]'};
  }
  m.start=false;
  if(Object.hasOwn(apps,cmd)){
    if(cmd==='mail'&&stage!==4)return null;
    m.app=cmd;if(cmd==='mail')m.unread=false;
    return {focus:cmd==='photos'?'[data-fp="desk-strip"][aria-pressed="true"]':'.do-titlebar .do-x',readBoard:cmd==='board'};
  }
  if(cmd==='refresh'&&m.app==='board')return {focus:'[data-fp="desk-refresh"]',readBoard:true};
  if(m.app!=='photos')return null;
  if(cmd==='rebroadcast'&&stage===4){m.phase='broadcast';return {focus:'[data-fp="desk-receive"]',cue:'restored'};}
  if(stage!==3)return null;
  if(cmd==='strip'&&Number.isInteger(n)&&n>=0&&n<3){
    m.selected=n;
  }else if(cmd==='prev'||cmd==='next'||cmd==='move'){
    const from=cmd==='move'?n.from:m.selected;
    const to=cmd==='move'?n.to:from+(cmd==='next'?1:-1);
    if(!Number.isInteger(from)||!Number.isInteger(to)||Math.min(from,to)<0||Math.max(from,to)>2)return null;
    const [item]=m.strips.splice(from,1);m.strips.splice(to,0,item);m.selected=to;
  }else if(cmd==='flip'){
    const id=m.strips[m.selected];
    if(m.flipped.has(id))m.flipped.delete(id);else m.flipped.add(id);
  }else if(cmd==='project'){
    const order=m.strips.every((id,i)=>id===archive[i]);
    const polarity=m.flipped.size===1&&m.flipped.has(2);
    if(!order||!polarity)return {focus:'[data-fp="desk-project"]',message:order?'Carrier locked. One feed is playing backwards. Compare the relay message with the ad counts.':'No picture lock. Check the skyline and grass tracks where the strips meet.'};
    m.phase='broadcast';m.app='';
    return {complete:true,focus:'[data-fp="desk-receive"]',cue:'restored'};
  }else return null;
  return {focus:'[data-fp="desk-strip"][data-n="'+m.selected+'"]',edited:cmd!=='strip'};
}

// Dragging a strip, using the two buttons, and moving it with the keyboard
// all reach the same ordered-array operation. Vertical touch remains scrollable.
export function wireSplicer(dialog,apply){
  let held=null,ignoreClickUntil=0;
  const piece=e=>e.target.closest?.('[data-fp="desk-strip"]');
  dialog.addEventListener('pointerdown',e=>{
    const b=piece(e);if(!b||!e.isPrimary||e.button!==0)return;
    held={from:Number(b.dataset.n),id:e.pointerId,x:e.clientX};b.setPointerCapture?.(e.pointerId);
  });
  dialog.addEventListener('pointerup',e=>{
    if(!held||e.pointerId!==held.id)return;
    const h=held;held=null;
    const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-fp="desk-strip"]');
    if(!target||Math.abs(e.clientX-h.x)<12)return;
    const to=Number(target.dataset.n);if(to===h.from)return;
    ignoreClickUntil=performance.now()+400;apply('move',{from:h.from,to});
  });
  dialog.addEventListener('pointercancel',()=>{held=null;});
  dialog.addEventListener('click',e=>{
    if(ignoreClickUntil>performance.now()&&piece(e)){ignoreClickUntil=0;e.preventDefault();e.stopImmediatePropagation();}
  },true);
  dialog.addEventListener('keydown',e=>{
    const b=piece(e);if(!b||(!['ArrowLeft','ArrowRight'].includes(e.key)))return;
    e.preventDefault();const from=Number(b.dataset.n),to=from+(e.key==='ArrowRight'?1:-1);
    if(to>=0&&to<3)apply('move',{from,to});
  });
}
