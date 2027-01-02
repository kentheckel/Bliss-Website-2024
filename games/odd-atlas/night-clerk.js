// The Night Clerk. The first register of counter.svg is the 1774 × 887 still.
// Only repaint the area from the left cuff to the right ear.
(() => {
  'use strict';
  const X=552,W=896,H=688;
  function surface(w,h){
    const node=document.createElement('canvas');
    node.width=w;node.height=h;
    return node;
  }
  const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
  const ease=(a,b,t)=>smooth((t-a)/(b-a));
  const bell=(a,b,d,t)=>ease(a,b,t)*(1-ease(b,d,t));
  function tint(gradient,...colors){
    colors.forEach((c,i)=>gradient.addColorStop(i/(colors.length-1),c));
    return gradient;
  }
  const fan=[[756,514,-.53],[801,489,-.35],[846,474,-.115],[914,484,.052],[982,511,.412]];
  function deal(c,tile,t,lift){
    // Gather the fan, cut two packets past each other, then run the thumb
    // back across the edges to spring the cards apart, one at a time.
    const cut=bell(.22,.43,.66,t),take=bell(.36,.56,.77,t);
    const order=t>.43&&t<.56?[3,4,0,1,2]:t>=.56?[1,2,3,4,0]:[0,1,2,3,4];
    for(const [z,i] of order.entries()){
      const [x,y,a]=fan[t>=.56?z:i],front=i>=3;
      const close=ease(.01,.24,t)-ease(.68+z*.023,.885+z*.023,t)-.065*bell(.885+z*.023,.922+z*.015,1,t);
      const slide=(front?1:-1)*cut+(i===0?-1:.55)*take;
      c.save();
      c.translate(x+close*(854+4*z-x)+slide*48,y+close*(464+2*z-y)-lift*7-(front?4:0)*cut-(i===0?21:2)*take);
      c.rotate(a*(1-close)+close*(z-2)*.023+slide*.25-lift*.026);
      c.scale(1-.105*Math.abs(slide),1);
      c.drawImage(tile,-72,-120);
      c.restore();
    }
  }

  // Each moving part is a separate vector on the second row of counter.svg.
  // Copy the five parts once, so each frame only composites small local canvases.
  function sprite(sheet,x,y,w,h){
    const node=surface(w,h);
    node.getContext('2d').drawImage(sheet,x,887+y,w,h,0,0,w,h);
    return node;
  }

  // The two amber irises move independently from the spectacles. Draw and
  // clip the eyelids inside the rim so the brass stays visible during a wink.
  function eye(c,iris,side,closure,pose){
    c.save();
    c.translate(side*97,0);
    c.beginPath();c.arc(0,0,64,0,Math.PI*2);c.clip();
    c.save();
    c.translate(pose.dx*11-side*3,pose.dy*10);
    const scale=1+.08*pose.wide;
    c.scale(scale,scale);
    c.drawImage(iris,-54,-54);
    c.restore();
    if(closure>0){
      const t=Math.min(1,closure),y=-67+77*t,bend=40*t;
      c.beginPath();c.moveTo(-80,-80);c.lineTo(-80,y);
      c.quadraticCurveTo(0,y+bend,80,y);c.lineTo(80,-80);c.closePath();
      c.fillStyle='#c58445';c.fill();
      c.beginPath();c.moveTo(-80,64);c.lineTo(-80,69-59*t);
      c.quadraticCurveTo(0,69-59*t+bend,80,69-59*t);c.lineTo(80,64);c.closePath();
      c.fillStyle='#f7d497';c.fill();
      for(let j=0;j<5;j++){
        const dy=y-j*12;
        c.beginPath();c.moveTo(-80,dy);c.quadraticCurveTo(0,dy+bend,80,dy);
        c.lineWidth=j?2:9;c.strokeStyle=j?'#965730':'#331f19';c.stroke();
      }
    }
    if(pose.shine>0&&pose.shine<1){
      const x=pose.shine*416-side*97-232;
      c.fillStyle=tint(c.createLinearGradient(x,-13,x+48,11),'#fff1b900','#ffd98f40','#fff9cfd4','#ffde954a','#fff1b900');
      c.fillRect(-65,-65,130,130);
    }
    c.restore();
  }

  function puppet(c,art){
    const bed=sprite(art,0,0,W,H),head=sprite(art,900,0,600,460);
    const iris=sprite(art,1664,0,108,108),tile=sprite(art,1510,0,144,240);
    const wing=sprite(art,900,460,400,200);
    return pose=>{
      const {dx,dy,nod,lift,tilt,blink,wink,cut}=pose;
      c.drawImage(bed,0,0);
      c.save();c.translate(-X,0);
      c.save();c.translate(1118+dx*8,312+dy*5+nod*14);c.rotate(tilt);c.translate(0,-100);
      c.drawImage(head,-300,-220);
      eye(c,iris,-1,blink,pose);
      eye(c,iris,1,wink,pose);
      c.restore();
      deal(c,tile,cut,lift);
      // The wrist tips toward the near packet and the talons close as it drops.
      c.translate(663,612);c.rotate(-.078*lift);c.scale(1-.05*bell(.25,.52,.82,cut),1);
      c.drawImage(wing,-79,-113);
      c.restore();
    };
  }

  // Choreography uses elapsed time, so the two packets reunite even after
  // a slow frame. The gaze leads the head and returns to the visitor first.
  function pose(kind,t,side){
    const shuffle=kind==='shuffle'||kind==='greet';
    const cut=shuffle?ease(.09,.94,t):0;
    const look=bell(0,.17,.91,t),lean=bell(.07,.32,.97,t);
    const nod=bell(.12,.31,.56,t)+.48*bell(.53,.65,.88,t);
    const blink=bell(.065,.12,.224,t);
    const shine=kind==='blink'||kind==='glance'?0:ease(.08,.59,t);
    const p={dx:0,dy:0,tilt:0,nod:0,blink,wink:blink,wide:0,cut,lift:0,shine};
    switch(kind){
      case 'blink':
        p.blink=p.wink=bell(0,.28,.93,t);break;
      case 'glance':
        p.dx=look*side;p.dy=-.24*look;p.tilt=side*.066*lean;break;
      case 'shuffle':case 'greet':
        p.dx=-.85*look;p.dy=look;p.tilt=-.072*lean;p.nod=.78*lean;
        p.lift=bell(.07,.32,.99,t);p.wide=.52*bell(.64,.8,1,t);break;
      case 'wink':
        p.tilt=-.093*lean;p.nod=nod*.64;p.blink=0;p.wink=bell(.17,.26,.52,t);p.wide=.48*lean;break;
      case 'shiver':
        p.nod=lean*.3;p.tilt=.055*lean*Math.sin(28*t);p.wide=look;
        p.blink=p.wink=bell(.28,.34,.57,t);p.lift=nod;break;
      case 'delight':
        p.wide=look;p.nod=nod-lean*.6;p.tilt=.064*lean;p.lift=nod;
        p.blink=p.wink=bell(.48,.53,.63,t)+bell(.65,.7,.82,t);break;
      case 'study':
        p.tilt=.108*lean;p.dx=-look*.72;p.dy=.85*look;p.nod=lean*.84;
        p.blink=p.wink=blink+.31*lean;p.wide=-.7*look;break;
      default:
        p.nod=nod;p.tilt=-.04*lean;p.lift=nod*.5;p.dy=.7*nod;
    }
    return p;
  }

  function mount(painting,room,initial){
    const motion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if(!window.Image||!window.requestAnimationFrame)return;
    let canvas,draw,art,frame,timer,observer,disposed=false,visible=true;
    let started=0,last=0,action,side=1,pending=initial,turn=0,resting=false;
    const enabled=()=>!disposed&&visible&&!motion?.matches&&!document.hidden&&room.open&&painting.isConnected;
    const length={blink:245,shuffle:1410,greet:1770,study:1580,glance:1460,shiver:930,delight:1210,wink:990,nod:1040};
    function stop(){
      resting=false;
      clearTimeout(timer);cancelAnimationFrame(frame);frame=timer=0;
    }
    function idle(){
      // Sleep completely between gestures, including in background tabs.
      resting=true;
      timer=setTimeout(()=>{
        if(!enabled())return;
        side=Math.random()<.5?-1:1;
        const beats=['blink','glance','blink','shuffle','glance','blink','study'];
        cue(beats[turn++%beats.length]);
      },1550+Math.random()*2050);
    }
    function paint(now){
      if(!enabled())return;
      if(!started)started=now;
      const t=Math.min(1,(now-started)/length[action]);
      if(!last||now-last>=1000/45||t===1){
        draw(pose(action,t,side));last=now;
      }
      if(t<1)frame=requestAnimationFrame(paint);
      else{
        frame=0;action=null;
        if(pending)cue(pending);
        else idle();
      }
    }
    function cue(kind){
      if(!enabled()||!draw){pending=kind;return;}
      if(frame&&(action==='shuffle'||action==='greet')&&started){pending=kind;return;}
      stop();pending=null;action=kind;started=last=0;frame=requestAnimationFrame(paint);
    }
    function watch(event){
      if(!resting||event.pointerType!=='mouse'||!enabled())return;
      const rect=painting.getBoundingClientRect();
      const distance=(event.clientX-rect.left)/rect.width-.63;
      if(Math.abs(distance)<.105)return;
      side=Math.sign(distance);cue('glance');
    }
    function sync(){
      stop();
      if(!enabled()){
        if(canvas)canvas.hidden=!!motion?.matches;
        return;
      }
      if(!art){
        art=new Image();
        art.onload=()=>{
          if(disposed)return;
          canvas=surface(W,H);
          const ctx=canvas.getContext('2d');
          if(!ctx)return;
          canvas.className='nr-owl';
          draw=puppet(ctx,art);
          painting.prepend(canvas);sync();
        };
        art.src='./assets/night/counter.svg';
      }else if(draw){
        canvas.hidden=false;
        draw(pose('blink',0,1));
        if(pending){
          const first=pending;pending=null;
          timer=setTimeout(()=>cue(first),first==='greet'?460:95);
        }else idle();
      }
    }
    if(window.IntersectionObserver){
      observer=new IntersectionObserver(([entry])=>{
        if(visible!==entry.isIntersecting){visible=entry.isIntersecting;sync();}
      });
      observer.observe(painting);
    }
    motion?.addEventListener?.('change',sync);
    document.addEventListener('visibilitychange',sync);
    room.addEventListener('pointermove',watch);
    sync();
    return {cue,dispose(){
      disposed=true;stop();observer?.disconnect();
      if(art)art.onload=null;
      motion?.removeEventListener?.('change',sync);
      document.removeEventListener('visibilitychange',sync);
      room.removeEventListener('pointermove',watch);
      canvas?.remove();
    }};
  }

  // Deals are receipts, never inputs to prices, drops or saves.
  function reply({kind,id,title,key,given,count,grade,bound,first,cost},format){
    const name=title?.length>42?'that print':title;
    const subject=given?.length>38?'the same card':given;
    if(kind==='reply')return ['delight','You heard it too? Good. I thought it was the kettle.'];
    if(kind==='trade')return ({
      wood:grade>=980000?['delight','There’s barely any Plywood left. It’s perfect.']:
        ['study','Plywood at '+(grade/1000000).toFixed(6)+'? I can smell the basement.'],
      stack:['shuffle',count+' copies of '+subject+'. Now. Where did I put the forty-eighth?'],
      photos:['wink','Two prints that clean? I’ll have to dust the darkroom.'],
      creases:['study','That crease in '+subject+' is older than my glasses.'],
      dots:['shuffle','Three different subjects. Let’s see if anyone notices the fourth.'],
      ice:['shiver','Three Ice prints and a battered puck. I can’t feel my talons.']
    })[id];
    if(kind==='pack')return ({
      rejects:first?['delight','Factory Rejects! The inspector signed off on those. Twice.']:
        ['wink','Back for more mistakes? I’ve been saving the good ones.'],
      evidence:['study','I counted seven. Then I looked through the hole and counted eight.'],
      links:['shuffle','You got all the way there from the Moon?'],
      wreck:['shiver','I hung those up to dry three winters ago.'],
      sheet:['study','Seven cards on one sheet. Have you got steady claws?'],
      regret:['nod','I did say I’d regret selling that one.'],
      stock:['wink','I wondered where that wrapper had gone.']
    })[id];
    if(kind==='binder')return ({
      estate:['study','Bell glued '+bound+' prints in that diary. I still have glue on my feathers.'],
      twins:['nod','Keep the pristine ones away from my coffee.'],
      redacted:['wink','I knew the spy who kept that file. No, I didn’t.'],
      errors:['shuffle','A whole book of errors. My finest work.'],
      black:['delight','The Black Book. I was beginning to think I’d outlive it.']
    })[id];
    if(kind==='auction')return ['delight',name+' for '+format(cost)+'. You beat them by a penny.'];
    if(kind==='key')return ['wink','That key opens everything except the till. I checked.'];
    if(kind==='letter')return ['wink','Keep the envelope. I like your chances here.'];
    if(kind==='single')return ({
      wrongback:['wink','You bought '+name+'. The back may disagree.'],
      invisible:['study','Tilt '+name+' toward my lamp. Just a little.'],
      salt:['shiver','Mind the salt on '+name+'. It gets in the hinges.'],
      struck:['delight','One '+name+'. One '+name+'. I do beg your pardon.'],
      deleted:['wink',name+'? Never heard of it. Neither have you.'],
      splinter:['study','Careful with '+name+'. I’m still pulling splinters out of my wing.']
    })[key];
  }
  window.WikiNightClerk={mount,reply};
})();
