/* A continuous optical survey from the tripod at (11, 29). Distances on
   the panorama are in picture units. One full revolution is 3,200 units. */
const turn = 3200, pictureHeight = 1000, wideView = 600;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const wrap = n => ((n % turn) + turn) % turn;
const delta = (a, b) => wrap(a - b + turn / 2) - turn / 2;
const digits = n => String(n).padStart(2, '0');
const toX = deg => deg * turn / 360;
const src = (folder, n) => new URL(folder + '/' + digits(n) + '.webp', import.meta.url).href;

export const ads = [
  {bearing:228, foot:517, word:'PLAY', count:1, object:'play triangle', description:'A black-and-white close-up of Kent’s raised eyebrow beside one white play triangle. The red ad says “I make them play.”'},
  {bearing:274, foot:531, word:'SAVE', count:3, object:'floppy disks', description:'Kent appears beside three floppy disks on a yellow ad that says “I save everything.”'},
  {bearing:321, foot:522, word:'CLICK', count:2, object:'computer mice', description:'Two wired computer mice meet beneath Kent on a pink ad that says “Double click.”'}
];
const slidePositions = [[0,-24],[-13,-12],[12,-3],[-3,9],[-22,18],[17,25],[-6,36],[23,45],[-21,55],[4,63],[23,74],[-13,84],[-29,99]];
const slideNames = ['Welcome','The opportunity','San Antonio Spurs','The Late Run','Build-A-Bear','The content journey','Working together','PodMonitor','Post Game Analytics','Revenue','The team','Getting started','Our home'];
const slideSigns=slidePositions.map(([x,z],i)=>{
  const dist=Math.hypot(x-11,z-29), bearing=Math.atan2(x-11,z-29)*180/Math.PI;
  const position=wrap(toX(bearing));
  // Ground the nearer boards lower and give them a larger physical print.
  const phase=position<turn/2?position/(turn/2):2-position/(turn/2);
  const ridge=415-22*Math.sin(phase*Math.PI*1.8)+105*phase;
  return {x:position,y:ridge+clamp(1800/dist,22,120),width:clamp(1950/dist,27,97),dist,
    path:src('sign-prints',i+1),title:slideNames[i],num:i+1};
});
const oddSigns=ads.map((ad,i)=>({x:toX(ad.bearing),y:ad.foot,width:113,dist:36+i*4,
  path:src('odd-boards',i+1),num:i+1,odd:i,title:'Roadside ad '+(i+1)}));
const boards=[...slideSigns,...oddSigns];
const zoomStops=[1,1.7,2.7,4];
const words=['CLICK','PLAY','PRINT','SAVE'];

export function newSurvey() {
  return {x:toX(192), y:494, zoom:1, slot:-1, seen:0, word:'', count:'', feedback:''};
}

export function surveyCard(mask) {
  return '<div class="sv-log" aria-label="Roadside survey readings">'+ads.map((ad,i)=>{
    const seen=Boolean(mask & (1<<i));
    return '<div><small>AD '+digits(i+1)+'</small><b>'+(seen?ad.word:'—')+'</b><span>'+(seen?ad.count+' '+ad.object:'Unrecorded')+'</span></div>';
  }).join('')+'</div>';
}

function rigButton(key,label,symbol) {
  return '<button type="button" data-survey="'+key+'" aria-label="'+label+'" title="'+label+'">'+symbol+'</button>';
}

function signArt(board,index) {
  const odd=board.odd!==undefined;
  return '<span class="sv-sign '+(odd?'sv-odd':'sv-ordinary')+'" data-art="'+index+'" '+
    (odd?'data-odd-id="'+board.odd+'"':'')+' aria-hidden="true"><i class="sv-pole sv-first"></i><i class="sv-pole sv-last"></i>'+
    '<span class="sv-print"><img src="'+board.path+'" alt="" draggable="false"></span>'+
    '<i class="sv-post-id">'+(odd?'AD ':'')+digits(board.num)+'</i></span>';
}

export function surveyMarkup() {
  return '<div class="sv-survey"><div class="sv-name"><span>BLISS HILL OPTICAL CO.</span><h3>Roadside survey</h3></div>'+
    '<div class="sv-housing"><div class="sv-lens" role="slider" aria-label="Telescope bearing" aria-describedby="sv-instructions" aria-valuemin="0" aria-valuemax="359" tabindex="0">'+
      '<div class="sv-glass"><div class="sv-film" aria-hidden="true"><i class="sv-scene"></i><i class="sv-scene sv-reflect"></i><i class="sv-scene"></i><i class="sv-scene sv-reflect"></i></div>'+
      '<div class="sv-objects">'+boards.map(signArt).join('')+'</div><i class="sv-crosshair"></i><i class="sv-vignette"></i>'+
      '<span class="sv-readout"><span data-reading="bearing"></span><span data-reading="zoom"></span></span></div></div>'+
      '<div class="sv-rig"><div class="sv-pan-keys">'+rigButton('left','Pan telescope left','◀')+rigButton('right','Pan telescope right','▶')+'</div>'+
      '<span class="sv-holder" data-reading="focus" role="status" aria-live="polite"></span>'+
      '<div class="sv-power">'+rigButton('zoom-out','Zoom out','−')+rigButton('zoom-in','Zoom in','+')+'</div></div></div>'+
    '<p id="sv-instructions" class="sv-instructions">Drag to scan the ridge. Zoom in on the three ads that don’t belong.</p>'+
    '<div class="sv-book"><div class="sv-book-label"><span>FIELD CARD</span><span data-reading="total"></span></div><div class="sv-slots">'+
    ads.map((a,i)=>'<button type="button" data-survey="slot" data-id="'+i+'"><small>AD '+digits(i+1)+'</small><b></b></button>').join('')+'</div>'+
    '<div data-reading="entry"></div><p class="sv-feedback" data-reading="feedback" role="status"></p></div></div>';
}

export function mountSurvey(root, model, getMask, record) {
  const lens=root.querySelector('.sv-lens'), film=root.querySelector('.sv-film');
  const art=[...root.querySelectorAll('[data-art]')], slots=[...root.querySelectorAll('[data-survey=slot]')];
  const read=key=>root.querySelector('[data-reading="'+key+'"]');
  const focusRead=read('focus'),bearingRead=read('bearing'),zoomRead=read('zoom');
  let active=-1,scale=1,frame=0;
  const pointers=new Map();
  let pinch=null;
  function updateCard() {
    const mask=getMask();
    slots.forEach((btn,i)=>{
      const done=Boolean(mask & (1<<i));
      btn.setAttribute('aria-pressed',String(i===model.slot));
      btn.querySelector('b').textContent=done?ads[i].word+' · '+ads[i].count:'Enter reading';
      btn.dataset.recorded=String(done);
    });
    read('total').textContent=ads.filter((_,i)=>mask & (1<<i)).length+' / 3';
    const entry=read('entry');
    entry.innerHTML='';
    if(model.slot>=0 && !(mask & (1<<model.slot))) {
      entry.innerHTML='<div class="sv-entry"><label>Verb on ad '+digits(model.slot+1)+'<select data-answer="word"><option value="">Choose verb</option>'+
        words.map(w=>'<option>'+w+'</option>').join('')+'</select></label><label>Matching objects<select data-answer="count"><option value="">How many?</option>'+
        [1,2,3,4].map(n=>'<option>'+n+'</option>').join('')+'</select></label><button type="button" data-survey="record">Ink it in</button></div>';
      entry.querySelector('[data-answer=word]').value=model.word;
      entry.querySelector('[data-answer=count]').value=model.count;
    }
    read('feedback').textContent=model.feedback;
  }
  function draw() {
    frame=0;
    if(!root.isConnected)return;
    const width=lens.clientWidth,height=lens.clientHeight;
    if(!width||!height)return;
    scale=width*model.zoom/wideView;
    const halfH=height/(2*scale);
    model.x=wrap(model.x);
    model.y=clamp(model.y,Math.max(halfH,382),Math.min(pictureHeight-halfH,665));
    // The same photo meets its reflection at each seam. Two copies on each
    // side allow continuous panning through north without a blank frame.
    const x=wrap(model.x)+turn;
    film.style.width=(turn*2*scale)+'px';
    film.style.height=(pictureHeight*scale)+'px';
    let left=width/2-x*scale;
    if(left+turn*2*scale<width)left+=turn*scale;
    film.style.transform='translate('+left+'px,'+(height/2-model.y*scale)+'px)';
    let framed=-1;
    boards.forEach((board,i)=>{
      const px=width/2+delta(board.x,model.x)*scale,py=height/2+(board.y-model.y)*scale;
      const bw=board.width*scale,odd=board.odd!==undefined;
      const bh=bw*(odd?.51:.87);
      const el=art[i];
      const visible=px+bw/2>=0 && px-bw/2<=width && py>=0 && py-bh<=height;
      if(el.hidden===visible)el.hidden=!visible;
      if(!visible)return;
      el.style.width=bw+'px';el.style.height=bh+'px';el.style.zIndex=String(110-Math.round(board.dist));
      el.style.transform='translate('+(px-bw/2)+'px,'+(py-bh)+'px)';
      const centerY=py-bh+bw*(odd?1/6:.29);
      if(odd && model.zoom>=1.65 && Math.abs(px-width/2)<width*.25 && Math.abs(centerY-height/2)<height*.33)framed=board.odd;
    });
    const degrees=Math.floor(model.x/turn*360),rose=['N','NE','E','SE','S','SW','W','NW'][Math.round(degrees/45)%8];
    bearingRead.textContent=String(degrees).padStart(3,'0')+'° '+rose;
    zoomRead.textContent=(Math.round(model.zoom*10)/10)+'×';
    lens.setAttribute('aria-valuenow',String(degrees));lens.dataset.framed=String(framed);
    const lensText=degrees+' degrees '+rose+', '+zoomRead.textContent+(framed>=0?'. Ad '+(framed+1)+'. '+ads[framed].description:'');
    lens.setAttribute('aria-valuetext',lensText);
    if(framed>=0)model.seen|=1<<framed;
    if(active!==framed||!focusRead.textContent){
      active=framed;
      focusRead.textContent=framed>=0?'Ad '+digits(framed+1)+' in focus':'Survey the ridge';
    }
    root.querySelector('[data-survey=zoom-out]').disabled=model.zoom<=1.01;
    root.querySelector('[data-survey=zoom-in]').disabled=model.zoom>=3.99;
  }
  function schedule() { if(!frame)frame=requestAnimationFrame(draw); }
  function zoom(value) { model.zoom=clamp(value,1,4);schedule(); }
  function changeZoom(dir) {
    const stop=dir>0?zoomStops.find(v=>v>model.zoom+.025):[...zoomStops].reverse().find(v=>v<model.zoom-.025);
    if(stop)zoom(stop);
  }
  function move(dx,dy) {
    model.x=wrap(model.x+dx);model.y=clamp(model.y+dy,382,665);schedule();
  }
  function pointerDistance() {
    const [a,b]=[...pointers.values()];
    return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
  }
  lens.addEventListener('pointerdown',e=>{
    if(e.button!==0||pointers.size>=2)return;
    e.preventDefault();lens.focus({preventScroll:true});
    lens.setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===2)pinch={d:pointerDistance(),z:model.zoom};
  });
  lens.addEventListener('pointermove',e=>{
    const p=pointers.get(e.pointerId);if(!p)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
    if(pointers.size===2&&pinch){zoom(pinch.z*pointerDistance()/pinch.d);return;}
    move(-dx/scale,-dy/scale);
  });
  function release(e){pointers.delete(e.pointerId);pinch=null;}
  lens.addEventListener('pointerup',release);lens.addEventListener('pointercancel',release);
  lens.addEventListener('lostpointercapture',release);
  lens.addEventListener('wheel',e=>{e.preventDefault();zoom(model.zoom*Math.exp(-clamp(e.deltaY,-140,140)*.0027));},{passive:false});
  lens.addEventListener('dblclick',e=>{
    const b=lens.getBoundingClientRect();
    move((e.clientX-b.left-b.width/2)/scale,(e.clientY-b.top-b.height/2)/scale);
    changeZoom(1);
  });
  lens.addEventListener('keydown',e=>{
    const step=(e.shiftKey?toX(15):toX(4))/model.zoom;
    if(e.key==='ArrowLeft')move(-step,0);
    else if(e.key==='ArrowRight')move(step,0);
    else if(e.key==='ArrowUp')move(0,-step*.55);
    else if(e.key==='ArrowDown')move(0,step*.55);
    else if(e.key==='+'||e.key==='=')changeZoom(1);
    else if(e.key==='-')changeZoom(-1);
    else return;
    e.preventDefault();e.stopPropagation();
  });
  root.addEventListener('change',e=>{
    if(e.target.matches('[data-answer=word]'))model.word=e.target.value;
    if(e.target.matches('[data-answer=count]'))model.count=e.target.value;
  });
  root.addEventListener('click',e=>{
    const btn=e.target.closest('[data-survey]');if(!btn)return;
    const key=btn.dataset.survey;
    if(key==='zoom-in'||key==='zoom-out'){changeZoom(key==='zoom-in'?1:-1);return;}
    if(key==='left'||key==='right'){move((key==='left'?-1:1)*toX(9)/model.zoom,0);return;}
    if(key==='slot'){
      model.slot=Number(btn.dataset.id);model.word='';model.count='';model.feedback='';
      updateCard();const select=root.querySelector('[data-answer=word]');select?.focus({preventScroll:true});return;
    }
    if(key!=='record'||model.slot<0)return;
    const i=model.slot,ad=ads[i];
    if(!model.word||!model.count)model.feedback='Choose a verb and a count before you ink the card.';
    else if(!(model.seen & (1<<i)))model.feedback='Find ad '+digits(i+1)+' and bring it into focus with the + lens first.';
    else if(model.word!==ad.word||Number(model.count)!==ad.count)model.feedback='Check the big verb and the objects pictured on ad '+digits(i+1)+'. The pencil mark rubs out.';
    else {
      model.slot=-1;model.word='';model.count='';model.feedback='Ad '+digits(i+1)+' recorded.';
      record(i);
      if(!root.isConnected)return;
      updateCard();slots[i].focus({preventScroll:true});return;
    }
    read('feedback').textContent=model.feedback;
  });
  const observer=new ResizeObserver(()=>{if(root.isConnected)schedule();else observer.disconnect();});
  observer.observe(lens);
  updateCard();draw();schedule();
  return ()=>{observer.disconnect();if(frame)cancelAnimationFrame(frame);};
}
