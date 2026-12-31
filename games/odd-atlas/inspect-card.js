// A single, movable print. The gallery owns pointer capture and decides whether
// a gesture turns the print or advances to another copy.
(() => {
  'use strict';
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  function layer(name) {
    const node = document.createElement('div');
    node.className = 'wi-' + name;
    return node;
  }

  // Draw the cut edges of a 100 x 140 print, including the four rounded corners.
  // These faces still show thickness when the paper itself is edge-on.
  function edges(body, clip) {
    // Folded and notched corners already have a polygon in applyWear().
    // Follow that outline so turning a print won't reveal a rectangular frame.
    const outline = clip ? Array.from(clip.matchAll(/([\d.]+)%\s+([\d.]+)%/g),
      ([,x,y]) => [Number(x), Number(y)]) : [[0,0],[100,0],[100,100],[0,100]];
    const points = outline.flatMap(([x,y]) => {
      if ((x !== 0 && x !== 100) || (y !== 0 && y !== 100)) return [[x, y * 1.4]];
      const start = y ? (x ? 0 : 90) : (x ? 270 : 180);
      return [0,30,60,90].map(a => {
        const r = (a + start) * Math.PI / 180;
        return [(x ? 95 : 5) + 5 * Math.cos(r), (y ? 135 : 5) + 5 * Math.sin(r)];
      });
    });
    points.forEach(([x,y], i) => {
      const [u,v] = points[(i+1) % points.length];
      const angle = Math.atan2(v - y, u - x);
      const width = Math.hypot(u - x, v - y);
      const wall = layer('edge');
      wall.style.cssText = 'left:' + (x+u)/2 + 'cqw;top:' + (y+v)/2 + 'cqw;width:calc(' + width + 'cqw + .6px);' +
        'transform:translate(-50%,-50%) rotateZ(' + angle + 'rad) rotateX(90deg)';
      body.append(wall);
    });
  }

  function create(face, {serial, grade, finish = face.dataset.finish} = {}) {
    const element = layer('model'), body = layer('body');
    const {press, treatment} = face.dataset;
    const ice = press === 'ice' || /^(ice|frozen)$/i.test(treatment);
    element.dataset.stock = ice ? 'ice' : press || 'paper';
    element.dataset.lustre = treatment === 'Gilded' || finish === 'Archive' || face.dataset.almanac ? 'gold'
      : finish === 'Holographic' || ['glass','nacre','lens','diamond','prismfoil','geode','opalglass','kintsugi'].includes(press) ? 'foil'
      : finish === 'Standard' || ['denim','velvet','papyrus','leather'].includes(press) ? 'matte' : 'silk';
    element.append(body);
    const tune=press==='invisible'&&window.WikiNightReply?.attach(face,serial);
    const reverse = layer('reverse'), mirror = layer('mirror');
    const back = window.OddStack?.back?.(finish) || layer('fallback');
    if (back.classList.contains('wi-fallback')) back.textContent = 'WikiTCG';
    if(press==='twelve'){
      const plate=layer('numbered');
      plate.textContent=face.dataset.numbered||'PROOF';
      back.append(plate);
    }
    if(press==='wrongback'){
      const earth=face.dataset.subject==='q405',other=window.WikiNight?.reverseName?.(face.dataset.subject);
      back.className='nr-wrong';back.dataset.planet=other?'proof':earth?'earth':'moon';
      back.replaceChildren(Object.assign(document.createElement('strong'),{textContent:other||(earth?'Earth':'Moon')}));
    }
    reverse.setAttribute('aria-hidden','true');
    if (serial) {
      const stamp = layer('stamp');
      stamp.textContent = '№ ' + serial.slice(0,20).toUpperCase();
      back.append(stamp);
    }
    if (Number.isInteger(grade)) {
      const condition = layer('condition');
      condition.textContent = 'FLOAT ' + (grade / 1e6).toFixed(6);
      back.append(condition);
    }
    // The reverse of a torn print must have the same missing corners and seam.
    // Mirror the outline, then counter-mirror the engraving to keep it legible.
    for (const prop of ['clipPath','maskImage','maskSize','webkitMaskImage','webkitMaskSize']) {
      if (face.style[prop]) mirror.style[prop] = face.style[prop];
    }
    if (face.dataset.tear) {
      element.dataset.tear=face.dataset.tear;
      mirror.dataset.tear=face.dataset.tear;
      mirror.style.setProperty('--crease-angle',face.style.getPropertyValue('--crease-angle'));
      mirror.append(face.querySelector('.copy-wear').cloneNode(true));
    }
    // These silhouettes are cut by the stock stylesheet instead of wear.
    const cut=press==='guitarcut'||press==='applecut';
    if(cut||press==='window'){
      mirror.dataset.cut=press;
      if(face.dataset.subject)mirror.dataset.subject=face.dataset.subject;
    }
    face.append(layer('light'));
    back.append(layer('light'));
    mirror.append(back);
    reverse.append(mirror);
    body.append(face, reverse);
    // Trace a surviving half right along the rip. Two loose pieces have no
    // connecting rim. Ice keeps its existing clear outer case.
    if (!cut && (ice || face.dataset.tear!=='split')) edges(body, ice ? '' : face.style.clipPath);
    if (ice) body.append(layer('frost'), layer('frost wi-far'));

    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const rest = ice ? -12 : 0;
    let yaw = rest, pitch = 0, side = 0, grip = null, frame = 0;
    function pose(angle, tilt, x, y) {
      yaw = angle;
      pitch = tilt;
      const turn = Math.sin(angle * Math.PI / 180), lift = Math.sin(tilt * Math.PI / 180);
      if(tune)tune(turn,lift);
      // Retreat slightly when the near corners project outside the stage.
      const scale = 1 - Math.abs(turn) * (.067 + .31 * Math.abs(lift));
      body.style.transform = 'perspective(740cqw) scale3d(' + scale + ',' + scale + ',' + scale +
        ') rotateX(' + tilt + 'deg) rotateY(' + angle + 'deg)';
      const gx = clamp(x ?? 31 + 88 * turn, 0, 100);
      const gy = clamp(y ?? 25 - 94 * lift, 0, 100);
      body.style.setProperty('--ob-gx', gx.toFixed(1) + '%');
      body.style.setProperty('--ob-gy', gy.toFixed(1) + '%');
      if(press==='invisible')
        body.style.setProperty('--nr-tilt', Math.min(1,Math.hypot(turn,lift)*3.8).toFixed(2));
      if(press==='splinter'){
        // Raking light reveals the engraving. Never hinge or displace the wood.
        const t=clamp((Math.hypot(turn,lift)-.045)*4,0,1);
        body.style.setProperty('--nr-ink-light',(t*t*(3-2*t)).toFixed(3));
      }
      const sideName = Math.cos(angle * Math.PI / 180) < 0 ? 'back' : 'front';
      if (element.dataset.side !== sideName) {
        element.dataset.side = sideName;
        // The same edge crossing happens on a tap, a drag or twice during a spin.
        if (element.isConnected && !element.closest('[hidden],.wi-out,.mc-exiting')) window.AtlasFeedback?.play('turn');
      }
    }
    function settle(to, duration = 300) {
      cancelAnimationFrame(frame);
      grip = null;
      side = to;
      const start = performance.now(), from = yaw, initial = pitch;
      function step(now) {
        const t = reduced.matches ? 1 : clamp((now - start) / duration, 0, 1);
        const progress = t * t * (3 - 2 * t);
        pose(from + (to + rest - from) * progress, initial * (1 - progress));
        frame = t < 1 && element.isConnected ? requestAnimationFrame(step) : 0;
      }
      step(start);
    }
    function drag(dx, dy) {
      if (!grip) {
        cancelAnimationFrame(frame);
        frame = 0;
        grip = {start:yaw, pitch, width:Math.max(1, element.clientWidth)};
      }
      const angle = grip.start + 180 * dx / grip.width;
      // Direct manipulation still works without inertia in reduced motion.
      pose(angle, clamp(grip.pitch - dy * 116 / grip.width, -55, 55));
    }
    function release() {
      if (grip) settle(180 * Math.round(yaw / 180));
    }
    element.addEventListener('pointermove', event => {
      if (grip || frame || event.buttons || event.pointerType !== 'mouse' || reduced.matches) return;
      // Don't tilt the link away from the pointer just before a click.
      if (event.target.closest('a[href]')) return;
      const box = element.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const x = (event.clientX - box.left) / box.width, y = (event.clientY - box.top) / box.height;
      pose(side + rest + (x - .5) * 32, (.5 - y) * 24, 100 * x, 100 * y);
    });
    element.addEventListener('pointerleave', () => {
      if (!grip && !frame && (yaw !== side + rest || pitch)) settle(side, 210);
    });
    pose(rest, 0);
    return {
      element, drag, release,
      flip: () => settle(side + 180, 500),
      spin: () => settle(side + 360, 950),
      reset: () => settle(360 * Math.round(yaw / 360))
    };
  }

  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Shared by My Cards and read-only galleries. Capture the surface, not
  // the moving face, so an edge-on card never loses the finger holding it.
  function bind(surface,getModel,{browse=()=>false,step,wings=[]}={}) {
    let gesture=null;
    // Decide after a few pixels so a gentle wiggle lights the foil. A held
    // drag or a vertical start locks rotation until the pointer is released.
    surface.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0||gesture||e.target.closest('a[href]'))return;
      gesture={id:e.pointerId,wing:wings.find(w=>w.contains(e.target)),x:e.clientX,y:e.clientY,time:e.timeStamp,mode:''};
      surface.setPointerCapture(e.pointerId);
    };
    surface.onpointermove=e=>{
      const g=gesture;
      if(!g||g.id!==e.pointerId)return;
      const x=e.clientX-g.x,y=e.clientY-g.y;
      if(!g.mode&&Math.hypot(x,y)>9){
        g.mode=browse()&&e.timeStamp-g.time<260&&Math.abs(x)>Math.abs(y)*1.3?'browse':'rotate';
      }
      if(g.mode==='browse'){
        if(!reduced())surface.style.transform='translateX('+Math.max(-160,Math.min(160,x*.75))+'px)';
        getModel().drag(x*.16,y*.32);
      }else if(g.mode==='rotate')getModel().drag(x,y);
    };
    function end(e){
      const g=gesture;
      if(!g||g.id!==e.pointerId)return;
      gesture=null;
      const x=e.clientX-g.x,y=e.clientY-g.y;
      const canceled=e.type!=='pointerup';
      const offset=surface.style.transform;
      surface.style.removeProperty('transform');
      if(!canceled&&g.mode==='browse'&&Math.abs(x)>Math.min(54,surface.clientWidth*.14)){
        if(step(x<0?1:-1,offset)!==false)return;
      }
      if(offset&&!reduced())surface.animate([{transform:offset},{transform:'none'}],{duration:180});
      getModel().release();
      if(!canceled&&!g.mode&&Math.hypot(x,y)<7&&e.timeStamp-g.time<350){
        const wing=g.wing;
        if(wing)step(wing===wings[0]?-1:1);
        else getModel().flip();
      }
    }
    surface.onpointerup=surface.onpointercancel=surface.onlostpointercapture=end;
    surface.oncontextmenu=e=>{if(!e.target.closest('a[href]'))e.preventDefault();};
    return function cancelGesture(){
      gesture=null;
      surface.style.removeProperty('transform');
    };
  }

  const subject=c=>c.subject||c.id;
  const catalog=new Map(window.ODD_CARDS?.map(c=>[c.id,c]));
  const cardOf=c=>catalog.get(subject(c));
  const title=c=>cardOf(c)?.title||subject(c);
  function edition(copy) {
    const finish=cardOf(copy)?.campaignFinish||copy.finish;
    const treatment=copy.previewEdition?.name||window.WikiPrintTreatment(subject(copy),finish,copy.grade,copy.serial);
    return [...new Set([finish,treatment])].filter(Boolean).join(' · ');
  }
  function text(tag,cls,value) {
    const n=document.createElement(tag);
    n.className='wi-'+cls;
    n.textContent=value;
    return n;
  }
  function button(cls,label,run) {
    const b=text('button',cls,label);
    b.type='button';
    b.onclick=run;
    return b;
  }
  function art(copy,compact=false) {
    const face=window.OddBinder.cardFace(subject(copy),copy.finish,{
      compact,interactive:false,condition:copy.grade,serial:copy.serial,previewEdition:copy.previewEdition
    });
    // Samples can use a seed to select an edition, but have no physical float.
    if(copy.preview)face.querySelector('.ob-float')?.remove();
    return face;
  }

  // A shelf or grid only needs flat thumbnails. In particular, a friendship
  // can expose thousands of prints but never grants the owner's card actions.
  function trigger(face,copies,copy,heading) {
    const b=button('trigger','',()=>open(copies,copy,heading));
    b.setAttribute('aria-label','Inspect '+title(copy)+' in 3D · '+edition(copy));
    b.setAttribute('aria-haspopup','dialog');
    b.append(face);
    return b;
  }
  function showcase(copies,onSelect) {
    const shelf=layer('case'),row=layer('shelf');
    const planet=c=>c?.finish==='Full Art' && ['q2','q405'].includes(subject(c)) &&
      window.WikiSpecialPrints?.edition(c.serial)?.key==='wrongback';
    const top=layer('lintel');
    top.append(text('span','count',copies.length===1?'1 print':copies.length+' prints'),
      text('span','invite','Tap to inspect in 3D'));
    copies.forEach((copy,i)=>{
      const b=button('pin','',()=>onSelect(copy));
      b.setAttribute('aria-label','Inspect '+title(copy)+' · '+edition(copy)+' · '+(copy.grade/1e6).toFixed(6));
      b.setAttribute('aria-haspopup','dialog');
      const mount=layer('mount');
      mount.append(art(copy,true));
      const next=copies[i+1];
      if(planet(copy)&&planet(next)&&subject(copy)!==subject(next)){
        const orbit=layer('orbit');
        orbit.setAttribute('aria-hidden','true');
        orbit.append(layer('astronaut'));
        mount.append(orbit);
      }
      b.append(mount,text('span','plate',String(i+1).padStart(2,'0')),text('span','name',title(copy)),text('span','finish',edition(copy)));
      if(Number.isInteger(copy.grade))b.append(text('span','float',(copy.grade/1e6).toFixed(6)));
      row.append(b);
    });
    shelf.append(top,row);
    return shelf;
  }

  // Enlarge immediately on tap, then ease the remaining distance from the
  // inline print to the center. The model can keep turning during the move.
  function zoomIn(frame,from) {
    window.AtlasFeedback?.play('inspect');
    if(reduced()||!from.width||!frame.animate)return;
    const to=frame.getBoundingClientRect();
    if(!to.width)return;
    const x=from.left-to.left+(from.width-to.width)/2;
    const y=from.top-to.top+(from.height-to.height)/2;
    const scale=.25+.75*from.width/to.width;
    const start='translate('+x*.75+'px,'+y*.75+'px) scale('+scale+')';
    return frame.animate([{transform:start},{transform:'none'}],{duration:255,easing:'cubic-bezier(.2,.78,.25,1)'});
  }

  // Move the same model into the enlarged view. This preserves the current
  // side, finish and lighting, even if a flip is still in progress.
  function enlarge(stage,zoom,copy) {
    const dialog=text('dialog','focus',''),space=layer('space');
    const frame=stage.querySelector('.wi-frame'),from=frame.getBoundingClientRect();
    dialog.setAttribute('aria-label','Enlarged card');
    // A compact checkout lays the stage out as part of the price grid.
    const height=stage.offsetHeight||stage.querySelector('.wi-window').offsetHeight;
    space.style.height=height+'px';
    stage.replaceWith(space);
    stage.classList.add('wi-inspected');
    const label=zoom.getAttribute('aria-label');
    if(copy){
      const caption=layer('caption');
      const grade=!copy.preview && Number.isInteger(copy.grade)?' · Float '+(copy.grade/1e6).toFixed(6):'';
      caption.append(text('div','subject',title(copy)),text('div','meta',edition(copy)+grade));
      dialog.append(caption);
      dialog.classList.add('wi-single');
    }
    dialog.append(stage);
    document.body.append(dialog);
    const restore=()=>{
      flight?.cancel();
      space.replaceWith(stage);
      dialog.remove();
      zoom.setAttribute('aria-label',label);
      zoom.focus({preventScroll:true});
    };
    zoom.setAttribute('aria-label',copy?'Close 3D inspection':'Reduce card');
    dialog.addEventListener('close',restore,{once:true});
    dialog.showModal();
    zoom.focus({preventScroll:true});
    const flight=zoomIn(frame,from);
  }

  function stage(copy,{copies=[copy],dialog,onSelect}={}) {
    const root=layer('stage'),windowBox=layer('window'),surface=layer('surface'),frame=layer('frame');
    const tools=layer('tools'),hint=text('div','hint','Drag to turn · Tap to flip');
    const count=text('span','counter','');
    const n=copies.length;
    let index=Math.max(0,copies.indexOf(copy)),model;
    const prev=button('prev','‹',()=>step(-1)),next=button('next','›',()=>step(1));
    prev.setAttribute('aria-label','Previous card');next.setAttribute('aria-label','Next card');
    const wings=[layer('left'),layer('right')];
    const zoom=button('zoom','',()=>{
      const enlarged=root.closest('.wi-focus');
      if(enlarged)enlarged.close();
      else enlarge(root,zoom,n===1?copy:null);
    });
    zoom.setAttribute('aria-label',n===1?'Inspect in 3D':'Enlarge card');
    tools.append(button('flip','Flip',()=>model.flip()),button('spin','Spin',()=>model.spin()),zoom);
    if(n===1)tools.append(button('reset','Reset',()=>model.reset()));
    if(n>1){
      root.classList.add('wi-hand');
      hint.textContent='Swipe to browse · Hold and drag to turn';
      tools.prepend(count);
      surface.append(...wings);
      windowBox.append(prev,next);
    }
    surface.setAttribute('role','group');
    surface.append(frame);windowBox.append(surface);
    root.append(windowBox,tools,hint);
    const cancel=bind(surface,()=>model,{browse:()=>n>1&&!root.closest('.wi-focus'),step,wings});
    function step(direction,offset) {
      const to=index+direction;
      if(to<0||to>=n)return false;
      index=to;
      show(direction,offset);
      window.AtlasFeedback?.play('slide');
      return true;
    }
    function show(direction,offset) {
      cancel();
      const c=copies[index],face=art(c);
      const old=model?.element;
      model=create(face,c.preview?{}:{serial:c.serial,grade:c.grade});
      frame.replaceChildren(model.element);
      surface.setAttribute('aria-label',title(c)+' · '+edition(c));

      if(n>1){
        count.textContent=(index+1)+' / '+n;
        prev.disabled=index===0;
        next.disabled=index===n-1;
        for(const [i,wing] of wings.entries()){
          const neighbor=copies[index+(i?1:-1)];
          wing.hidden=!neighbor;
          wing.replaceChildren(...(neighbor?[art(neighbor,true)]:[]));
        }
      }
      if(old&&!reduced()){
        const timing={duration:260,easing:'cubic-bezier(.2,.76,.25,1)'};
        old.inert=true;
        old.classList.add('wi-out');
        frame.append(old);
        old.animate([{transform:offset||'none'},{transform:'translateX('+(-direction*100)+'%) rotate('+(-direction*12)+'deg)',opacity:0}],timing)
          .onfinish=()=>old.remove();
        model.element.animate([{transform:'translateX('+(direction*75)+'%) rotate('+(direction*9)+'deg)',opacity:.38},{transform:'none',opacity:1}],timing);
      }
      onSelect?.(c);
    }
    function arrows(event) {
      if(event.altKey||event.ctrlKey||event.shiftKey||event.metaKey||event.defaultPrevented)return;
      if(!['ArrowLeft','ArrowRight'].includes(event.key)||event.target.closest('input,textarea,select,[contenteditable]'))return;
      event.preventDefault();
      step(event.key==='ArrowRight'?1:-1);
    }
    if(n>1){
      root.addEventListener('keydown',arrows);
      dialog?.addEventListener('keydown',arrows);
    }
    show();
    return root;
  }

  function open(copies,copy,heading='Print details',extra) {
    const d=text('dialog','gallery',''),bar=layer('bar'),body=layer('layout'),info=layer('info');
    const close=button('close','×',()=>d.close());
    close.setAttribute('aria-label','Close');
    bar.append(text('h2','heading',heading),close);
    d.setAttribute('aria-label',heading);
    info.setAttribute('aria-live','polite');
    const source=layer('credit');
    const view=stage(copy,{copies,dialog:d,onSelect:c=>{
      const card=cardOf(c);
      info.replaceChildren(text('span','tag',c.preview?'Edition preview':card?.rarity||'WikiTCG'),
        text('h3','title',title(c)),text('p','edition',edition(c)));
      if(!c.preview){
        if(Number.isInteger(c.grade))info.append(text('p','grade','Float '+(c.grade/1e6).toFixed(6)));
        if(c.serial)info.append(text('span','serial','#'+c.serial));
      }
      window.WikiOwlLedger?.add(info,c);
      const detail=extra?.(c);
      if(detail)info.append(detail);
      if(card?.desc)info.append(text('p','description',card.desc));
      if(card?.campaignFinish||card?.campaignCompanion){
        const credit=window.OACampaignCollection.creditLine(card);
        if(credit)info.append(credit);
      }
      source.replaceChildren();
      info.append(source);
    }});
    view.addEventListener('atlas:art-loaded',event=>{
      if(!event.target.closest('.wi-model:not(.wi-out)'))return;
      const {credit,url,license,licenseUrl}=event.detail;
      const author=text(url?'a':'span','author',credit),terms=text(licenseUrl?'a':'span','terms',license);
      if(url){author.href=url;author.target='_blank';author.rel='noopener noreferrer';}
      if(licenseUrl){terms.href=licenseUrl;terms.target='_blank';terms.rel='noopener noreferrer';}
      source.replaceChildren(author,' · ',terms);
    });
    body.append(view,info);d.append(bar,body);
    d.addEventListener('close',()=>d.remove(),{once:true});
    d.addEventListener('click',e=>{if(e.target===d)d.close();});
    document.body.append(d);d.showModal();
    window.AtlasFeedback?.play('inspect');
    return d;
  }
  window.WikiInspectCard={create,bind,stage,open,showcase,trigger,zoomIn};
})();
