/* Hardware bolted to the fence and the field cabinet. */
const bearings = ['North', 'East', 'South', 'West'];
const route = [3, 0];
const dialTarget = [3, 2, 1];
const channels = ['A', 'B', 'C'];
const wireRuns = [
  {name:'PLAY', color:'#e8a942', light:'#ffd383', path:'M50 5 C52 29 75 33 119 37 S241 26 250 81', end:250, stripe:''},
  {name:'SAVE', color:'#72adbd', light:'#a4d7e5', path:'M150 5 C149 25 134 44 113 54 S61 51 50 81', end:50, stripe:'2 11'},
  {name:'CLICK',color:'#e3dbc1', light:'#fff6d9', path:'M250 5 C246 27 215 33 185 42 S159 62 150 81', end:150, stripe:'7 9'}
];
export function newHardware(){return {bearing:0,pins:0,dials:[0,0,0],tested:false};}
const screw='<i class="rh-screw" aria-hidden="true"></i>';
const bolts='<span class="rh-bolts" aria-hidden="true">'+screw.repeat(4)+'</span>';

function routePlate(){
  return '<svg viewBox="0 0 260 142" class="rh-map" role="img" aria-label="Engraved route map. North points to the right of the plate. The shed is below the pine. The gate is to the right of the pine. The marked walk goes from shed to pine, then from pine to gate.">'+
    '<g class="rh-contours"><path d="M0 35Q46 58 72 36T161 21T260 38M0 43Q48 67 77 44T171 29T260 45M0 52Q49 76 83 51T178 37T260 52M0 126Q55 92 99 111T187 129T260 114M0 136Q58 101 100 119T186 137T260 123"/></g>'+
    '<g class="rh-route"><path d="M55 95V50H168"/><path d="m51 70 4-6 4 6m72-24 7 4-7 4"/></g>'+
    '<g class="rh-map-icons"><path d="m39 103 16-12 16 12m-28-3v17h24v-17m-14 16v-9h7v9M55 18l-9 14h5l-11 13h11v8h8v-8h11l-11-13h5zM170 38v23m27-23v23m-27-19h27v12h-27zm1 12 24-12"/></g>'+
    '<g class="rh-map-labels"><text x="30" y="132">SHED</text><text x="75" y="32">PINE</text><text x="164" y="76">GATE</text></g>'+
    '<g class="rh-map-north"><path d="M163 108h52m-9-5 9 5-9 5"/><text x="221" y="113">N</text></g></svg>';
}
export function renderPost(hw,action,hint,feedback){
  const current=bearings[hw.bearing], leg=hw.pins;
  return '<div class="rh-latch"><div class="rh-latch-head">'+screw+'<div><span>BLISS COUNTY SURVEY</span><h3>Two-bearing latch</h3></div>'+screw+'</div>'+
    '<div class="rh-latch-tray"><div class="rh-route-plate">'+routePlate()+
    '<p>Walk the little route in your head. Set and pin a bearing for each leg.</p>'+
    '<ol class="rh-legs"><li class="'+(leg===0?'current':'pinned')+'"><span>1</span> Shed to pine <b>'+(leg===0?'·':'W')+'</b></li><li class="'+(leg===1?'current':'')+'"><span>2</span> Pine to gate <b>·</b></li></ol></div>'+
    '<div class="rh-dial-plate"><div class="rh-compass" aria-label="Compass dial. Drag its pointer or tap a direction." style="--pointer:'+(hw.bearing*90)+'deg"><i class="rh-compass-lines"></i><i class="rh-needle"></i><i class="rh-pivot"></i>'+
    bearings.map((b,i)=>action('bearing',b[0],'rh-bearing rh-bearing-'+i,'data-n="'+i+'" aria-label="Set compass '+b.toLowerCase()+'" aria-pressed="'+(i===hw.bearing)+'"')).join('')+'</div>'+
    action('pin',leg===0?'Pin first bearing':'Pin second bearing','rh-pin','aria-label="Pin '+(leg===0?'first':'second')+' bearing, currently '+current+'"')+'</div></div>'+
    '<p class="rh-latch-response" role="status">'+(feedback||'The small arrow marked N shows north on the route plate.')+'</p>'+hint(0)+'</div>';
}

function wiring(){
  const paths=wireRuns.map(w=>'<g><path d="'+w.path+'" stroke="#141a17" stroke-width="8"/><path d="'+w.path+'" stroke="'+w.color+'" stroke-width="5"/><path d="'+w.path+'" stroke="'+w.light+'" stroke-width="1.5" transform="translate(-.65,-.7)"/>'+(w.stripe?'<path d="'+w.path+'" stroke="#394438" stroke-width="2.4" stroke-dasharray="'+w.stripe+'"/>':'')+'</g>').join('');
  const ferrules=[50,150,250].map(x=>'<g stroke="#19211d"><circle cx="'+x+'" cy="6" r="7" fill="#706849"/><circle cx="'+x+'" cy="6" r="3" fill="#302f25"/><circle cx="'+x+'" cy="82" r="7" fill="#82785a"/><circle cx="'+x+'" cy="82" r="3" fill="#332e24"/></g>').join('');
  return '<div class="rh-terminals"><div class="rh-tags">'+wireRuns.map(c=>'<b>'+c.name+'</b>').join('')+'</div>'+
    '<svg class="rh-wiring" viewBox="0 0 300 89" preserveAspectRatio="none" role="img" aria-label="Patch leads. The smooth PLAY wire ends at dial C. The dotted SAVE wire ends at dial A. The striped CLICK wire ends at dial B."><g fill="none" stroke-linecap="round">'+paths+'</g>'+ferrules+'</svg></div>';
}
const stripText='<b>THREE FEEDS / ONE PANORAMA</b><p>The feed with the highest count ran backwards. Read the hillside from left to right.</p><span>Workbench beyond slide 13.</span>';
export function renderRelay(hw,action,hint,feedback,card,mode='ready'){
  const printed=mode==='printed',locked=mode==='early';
  const strip=printed?'<div class="rh-tape" aria-live="polite"><small>FIELD OFFICE &nbsp; / &nbsp; RX 013</small>'+stripText+'</div>':'';
  const dialControls=hw.dials.map((v,i)=>{
    const value=printed?dialTarget[i]:v;
    return action('wheel','<small>LINE '+channels[i]+'</small><i class="rh-knob" aria-hidden="true" style="--dial:'+(-120+value*60)+'deg"></i><strong>'+value+'</strong>','rh-wheel','data-n="'+i+'" aria-label="Line '+channels[i]+', '+value+'. Turn dial"'+(printed||locked?' disabled':''));
  }).join('');
  const lidText=printed?'Carrier restored. The service strip holds the work order for the ridge desk.':locked?'The scope record is blank. The three advertisements are visible through the survey telescope beside slide 06.':'Each feed carries its billboard count. Follow each lead down to its dial.';
  return '<div class="rh-enclosure '+(printed?'rh-online':hw.tested?'rh-fault':'')+'"><div class="rh-case-lid">'+bolts+
    '<div class="rh-maker"><span>HILLSIDE TELEPHONE CO.</span><h3>Field relay</h3><small>TYPE R–95 / THREE-LINE RECEIVER</small></div>'+
    '<div class="rh-service"><strong>Inside cover / service card</strong><p>'+lidText+'</p></div>'+
    (locked?'':('<div class="rh-pocket"><span>SURVEY RECORD</span>'+card()+'</div>'))+
    '<div class="rh-vents" aria-hidden="true"></div></div>'+
    '<div class="rh-hinge" aria-hidden="true"><i></i><i></i></div><div class="rh-case-body">'+bolts+
    '<div class="rh-tray"><header class="rh-rack-title"><b>FIELD RELAY · R95</b><span class="rh-lamp" role="status"><i></i>'+(printed?'CARRIER':hw.tested?'NO SYNC':'STANDBY')+'</span></header>'+
    wiring()+'<div class="rh-dials">'+dialControls+'</div>'+
    '<div class="rh-output">'+action('transmit','<i class="rh-switch-handle" aria-hidden="true"></i><span>'+(printed?'Line closed':'Throw lever')+'</span>','rh-lever','aria-label="Throw the carrier lever"'+(printed||locked?' disabled':''))+
    '<div class="rh-printbox"><b>LINE PRINTER</b><i class="rh-printslot"></i>'+strip+'</div></div>'+
    (feedback?'<p class="rh-feedback" role="status">'+feedback+'</p>':'')+
    (!printed&&!locked?hint(2):'')+'</div></div></div>';
}

export function operateHardware(s,cmd,value){
  const hw=s.hardware;
  if(s.view==='post'){
    if(cmd==='bearing' && Number.isInteger(value) && value>=0 && value<4){
      hw.bearing=value;return {sound:'switch',focus:'[data-fp="bearing"][data-n="'+value+'"]'};
    }
    if(cmd==='pin'){
      if(route[hw.pins]!==hw.bearing)return {feedback:hw.pins?'The first pin is holding. Trace the second leg from pine to gate.':'The pin springs back. Use the north arrow on the plate to read the first leg.',focus:'[data-fp="pin"]'};
      hw.pins++;
      if(hw.pins===2)return {complete:0};
      return {feedback:'First pin holds. The second tumbler is free.',sound:'switch',focus:'[data-fp="pin"]'};
    }
  }
  if(s.view==='relay'){
    if(cmd==='wheel'&&Number.isInteger(value)&&value>=0&&value<3){
      hw.dials[value]=(hw.dials[value]+1)%5;hw.tested=false;return {sound:'switch',focus:'[data-fp="wheel"][data-n="'+value+'"]'};
    }
    if(cmd==='transmit'){
      if(hw.dials.every((v,i)=>v===dialTarget[i]))return {complete:2};
      hw.tested=true;return {sound:'switch',feedback:'No carrier. Trace a lead from its printed word to the numbered dial below.',focus:'[data-fp="transmit"]'};
    }
  }
  return null;
}

// Pointer capture belongs to the stable dialog. Updating the brass needle does
// not replace the element while a player is turning it.
export function wireCompass(dialog,sessionNow,render){
  let tracking=null;
  const angleFrom=(x,y,box)=>Math.atan2(x-box.left-box.width/2,box.top+box.height/2-y)*180/Math.PI;
  function point(e){
    const s=sessionNow();if(!s||s.view!=='post'||!s.hardware||!tracking)return;
    const deg=angleFrom(e.clientX,e.clientY,tracking.box);
    const detent=(Math.round(deg/90)+4)%4;
    s.hardware.bearing=detent;
    tracking.dial.style.setProperty('--pointer',deg+'deg');
    for(const button of tracking.dial.querySelectorAll('[data-fp="bearing"]'))button.setAttribute('aria-pressed',String(Number(button.dataset.n)===detent));
  }
  dialog.addEventListener('pointerdown',e=>{
    const dial=e.target.closest?.('.rh-compass');
    if(!dial||e.target.closest('button')||e.button!==0||!e.isPrimary)return;
    e.preventDefault();tracking={id:e.pointerId,box:dial.getBoundingClientRect(),dial};
    dialog.setPointerCapture(e.pointerId);point(e);
  });
  dialog.addEventListener('pointermove',e=>{if(tracking?.id===e.pointerId)point(e);});
  function end(e){
    if(tracking?.id!==e.pointerId)return;
    tracking=null;render('[data-fp="pin"]');
  }
  dialog.addEventListener('pointerup',end);dialog.addEventListener('pointercancel',end);
  dialog.addEventListener('keydown',e=>{
    if(!e.target.closest?.('.rh-compass'))return;
    const dir={ArrowUp:0,ArrowRight:1,ArrowDown:2,ArrowLeft:3}[e.key];
    if(dir===undefined)return;
    const s=sessionNow();if(!s||s.view!=='post'||!s.hardware)return;
    e.preventDefault();s.hardware.bearing=dir;render('[data-fp="bearing"][data-n="'+dir+'"]');
  });
}
