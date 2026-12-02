/* The field office's 486. Files, BIOS and mailbox share the same physical monitor. */
const photographs=['Two fence posts under a low cloud','One fence post under a high cloud','One fence post under a low cloud'];
const apps={photos:'Recovered Photos',notes:'HANDOFF.TXT',mail:'Field Mail'};
const motionReduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches||document.body.classList.contains('motion-off');

export function createDesk(stage){
  return {phase:stage===4?'desktop':'off',app:'',file:0,start:false};
}

function button(cmd,content,cls='',extra=''){
  return '<button type="button" data-fp="desk-'+cmd+'" class="do-button '+cls+'" '+extra+'>'+content+'</button>';
}
function icon(name){return '<i class="do-icon do-icon-'+name+'" aria-hidden="true"></i>';}
function fileName(i){return 'FIELD_0'+(i+1)+'.BMP';}
function picture(i){return '<div class="do-bitmap do-bitmap-'+i+'" role="img" aria-label="'+photographs[i]+'"></div>';}
function windowBox(title,body,kind){
  return '<section class="do-window do-window-'+kind+'" aria-label="'+title+'"><div class="do-titlebar"><span>'+title+'</span>'+
    button(kind==='image'?'photos':'home','×','do-x','aria-label="Close '+title+'"')+'</div>'+body+'</section>';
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
function folder(){
  const files=photographs.map((_,i)=>button('file',picture(i)+'<span>'+fileName(i)+'</span>','do-file','data-n="'+i+'" aria-label="Open '+fileName(i)+'. '+photographs[i]+'"')).join('');
  return windowBox('Recovered Photos','<div class="do-path"><b>Address</b> C:&#92;FIELD&#92;PHOTOS</div><div class="do-files">'+files+'</div><div class="do-statusline">3 objects · Bitmap images</div>','photos');
}
function viewer(m,feedback){
  return windowBox(fileName(m.file),' <div class="do-imageview">'+picture(m.file)+'</div><div class="do-frame-controls">'+button('photos','‹ Files')+button('restore','Set as wallpaper','do-default')+'</div>'+
    '<p class="do-response" role="status">'+feedback+'</p>','image');
}
function notepad(){
  return windowBox('HANDOFF.TXT — Notepad','<div class="do-txt"><p>To whoever finds this desk,</p><p>I left three exposures on C:. A squall scrambled the wallpaper settings. The description came through on the relay.</p><p class="do-note-quote">ONE FENCE POST<br>BENEATH A LOW CLOUD</p><p>Open the matching BMP and set it as wallpaper. The mail spool will wake up.</p><p>— Field Office, last shift</p></div>','notes');
}
function mailbox(stage,url,visitor,feedback){
  if(stage<4)return windowBox('Field Mail','<div class="do-mail-body"><b>Inbox (0)</b><p>The wallpaper is missing. Restore it from Recovered Photos to release the held mail.</p>'+button('photos','Open Recovered Photos')+'</div>','mail');
  return windowBox('Field Mail — Inbox (1)','<div class="do-envelope-heading">'+icon('mail')+'<div><b>Postcard from Bliss Hill</b><span>From: Field Office Mail</span></div></div><div class="do-mail-body">'+
    '<h3>You found the other desktop.</h3><p>There’s a postcard on the outgoing tray. You can sign it before you open it.</p>'+
    '<form class="do-signature"><label for="fp-signature">Name on card <small>(optional)</small></label><div><input id="fp-signature" name="visitor" maxlength="32" autocomplete="off" value="'+visitor+'"><button type="submit" class="do-button" data-fp="sign">Save name</button></div></form>'+
    '<a class="do-button do-default do-letter" data-fp="print" href="'+url+'" target="_blank" rel="noopener">Open my discovery postcard</a><p class="do-response" role="status">'+feedback+'</p></div>','mail');
}
function desktop(m,stage,url,visitor,feedback){
  const shortcuts=Object.entries(apps).map(([id,title])=>button(id,icon(id)+'<span>'+title+'</span>','do-shortcut','aria-label="Open '+title+'"')).join('');
  let selected='';
  if(m.app==='photos')selected=folder();
  else if(m.app==='image')selected=viewer(m,feedback);
  else if(m.app==='notes')selected=notepad();
  else if(m.app==='mail')selected=mailbox(stage,url,visitor,feedback);
  const menu=m.start?'<nav class="do-start-menu" aria-label="Start menu">'+Object.entries(apps).map(([k,v])=>button(k,icon(k)+v)).join('')+
    '<div class="do-separator"></div>'+button('shutdown','Shut down…')+'</nav>':'';
  const net=stage>=3?'Online':'Offline';
  const time=new Date().toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});
  return '<div class="do-desktop'+(stage===4?' do-restored':'')+'"><h3 class="do-sr">Field Office desktop</h3><div class="do-workarea">'+
    '<div class="do-shortcuts"'+(m.app?' inert':'')+'>'+shortcuts+'</div>'+selected+'</div>'+
    menu+'<div class="do-taskbar">'+button('start','<i class="do-start-icon" aria-hidden="true"></i><b>Start</b>','do-start-button','aria-expanded="'+m.start+'"')+
    '<span class="do-task-name">'+(m.app==='image'?fileName(m.file):(apps[m.app]||''))+'</span><span class="do-clock"><i aria-hidden="true"></i><span class="do-sr">'+net+' </span>'+time+'</span></div></div>';
}
export function renderDesk(m,{stage,url,visitor,feedback}){
  let display;
  if(m.phase==='off'){
    display='<div class="do-off-screen"><h3 class="do-sr">Ridge desk power is off</h3><span class="do-reflection" aria-hidden="true"></span></div>';
  }else if(m.phase==='bios')display=bios(stage);
  else if(m.phase==='starting')display=coldStart();
  else display=desktop(m,stage,url,visitor,feedback);
  const powerOff=m.phase==='off',cmd=powerOff?'power':'shutdown';
  return '<div class="do-machine" data-phase="'+m.phase+'"><div class="do-crt-bezel"><div class="do-glass">'+display+'</div></div>'+
    '<div class="do-chin"><div class="do-serial"><i aria-hidden="true"></i><strong>FIELD OFFICE</strong><span>486 DX2</span></div><i class="do-grille" aria-hidden="true"></i>'+
    button(cmd,'<i class="do-indicator" aria-hidden="true"></i><span>Power</span>','do-power','aria-label="'+(powerOff?'Power on the ridge computer':'Power off the ridge computer')+'"')+'</div></div>';
}

export function deskBack(m){
  if(m.phase!=='desktop')return '';
  if(m.start){m.start=false;return '[data-fp="desk-start"]';}
  if(!m.app)return '';
  if(m.app==='image'){m.app='photos';return '[data-fp="desk-file"][data-n="'+m.file+'"]';}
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
  if(m.phase!=='desktop')return null;
  if(cmd==='start'){m.start=!m.start;return {focus:m.start?'.do-start-menu button':'[data-fp="desk-start"]'};}
  if(cmd==='home'){
    const focus=deskBack(m);return {focus:focus||'[data-fp="desk-photos"]'};
  }
  m.start=false;
  if(Object.hasOwn(apps,cmd)){
    m.app=cmd;
    return {focus:cmd==='photos'?'[data-fp="desk-file"]':'.do-titlebar .do-x'};
  }
  if(cmd==='file'&&m.app==='photos'&&Number.isInteger(n)&&photographs[n]){
    m.file=n;m.app='image';return {focus:'[data-fp="desk-restore"]'};
  }
  if(cmd==='restore'&&m.app==='image'){
    if(m.file!==2)return {focus:'[data-fp="desk-photos"]:not(.do-shortcut)',message:m.file===0?'Two posts. The relay strip calls for one. Try another file.':'One post, but the cloud is too high. Check the other exposure.'};
    m.app='mail';return {complete:stage===3,focus:'[data-fp="print"]'};
  }
  return null;
}
