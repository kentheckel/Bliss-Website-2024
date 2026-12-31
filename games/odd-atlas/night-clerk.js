// The Night Clerk. All joints and masks are in the 1774 × 887 counter's
// coordinate space. Only repaint the area from the left cuff to the right ear.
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
  function layer(c,path,fn){
    c.save();c.clip(path);fn();c.restore();
  }
  function dot(c,x,y,r,color){
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();
  }

  // The exposed upper half of the foremost print has all four border motifs.
  // Turn the same engraving end for end to complete the hidden half. Each of
  // the five cards then has its own position, angle, depth and occlusion.
  function cardBack(art){
    const tile=surface(144,240),c=tile.getContext('2d');
    const shape=new Path2D('M8 0 L136 0 Q144 0 144 9 L144 231 Q144 240 136 240 L8 240 Q0 240 0 231 L0 9 Q0 0 8 0 Z');
    c.clip(shape);
    c.translate(72,120);
    for(let i=0;i<2;i++){
      c.save();c.beginPath();c.moveTo(-72,-120);c.lineTo(72,-120);c.lineTo(72,1);c.lineTo(-72,1);c.closePath();c.clip();
      c.rotate(-.412);c.drawImage(art,-982,-511);c.restore();
      c.rotate(Math.PI);
    }
    return tile;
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
      if(z<4){c.fillStyle='#170704';c.globalAlpha=(4-z)*.055;c.fillRect(-69,-117,138,234);}
      c.restore();
    }
  }

  const left='M-36 -17 Q-1 -18 33 17 C24 43 -41 42 -36 -17 Z';
  const right='M-34 -10 Q-7 -15 30 9 C21 37 -34 42 -34 -10 Z';
  function eye(c,art,second,shape,blink,dx,dy,wide){
    c.save();
    c.translate(second?1197:1043,second?230:200);
    if(second)c.scale(-1,1);
    c.clip(shape);
    const x=(second?-1:1)*dx*10,y=dy*7;
    c.fillStyle=tint(c.createRadialGradient(1,5,9,1,4,37),'#824016','#d47618','#ffac22','#572004','#1c0c03');
    c.fillRect(-45,-30,90,76);
    for(let i=0;i<51;i++){
      const a=i*2.4,cs=Math.cos(a),sn=Math.sin(a),r=19+i%10;
      c.beginPath();c.moveTo(x+r*cs,y+r*sn);c.lineTo(x+(r+7)*cs,y+(r+7)*sn);
      c.strokeStyle=i%3?'#44180350':'#ffdb6a77';c.lineWidth=i%2?1:2;c.stroke();
    }
    dot(c,x,y,18+wide*3,'#200d04');
    dot(c,x,y,16.5+wide*3,'#090808');
    dot(c,x+(second?-10:9),y-1,3.2,'#ffe6a8');
    dot(c,x+(second?-5:6),y+3,1.3,'#ffca73');
    dot(c,x+(second?6:-5),y+9,1,'#994f21');
    c.fillStyle=tint(c.createLinearGradient(0,-6,-5,19),'#160703b0','#37140200');
    c.fillRect(-45,-30,90,76);
    // A feathered upper lid sweeps down over the iris. Lids are offset
    // slightly and close faster than they reopen.
    if(blink>0){
      const end=second?8:16;
      c.beginPath();c.moveTo(-44,-32);c.lineTo(-44,-18+blink*17);
      c.quadraticCurveTo(-4,-28+blink*80,41,end+blink*5);c.lineTo(41,-32);c.closePath();
      c.strokeStyle='#190905';c.lineWidth=9;c.stroke();
      c.clip();c.drawImage(art,927,155,86,79,-44,-42,86,79);
      c.fillStyle=tint(c.createLinearGradient(0,-12,0,25),'#1d0b07cc','#2c140933','#56220c88');
      c.fillRect(-44,-42,86,79);
    }
    c.restore();
  }

  function puppet(c,art){
    const head=new Path2D('M843 -6 L882 0 L914 4 L938 -6 L952 16 L967 15 L1001 45 Q1113 -22 1267 88 L1318 61 L1294 84 L1387 67 L1372 91 L1386 78 Q1373 144 1322 162 L1343 199 L1321 181 L1348 251 L1331 233 L1349 311 L1333 298 L1331 356 L1323 335 L1304 382 L1303 361 L1283 404 L1282 386 L1253 417 L1255 401 Q1200 454 1116 412 L1090 404 L1078 384 L1077 394 L1040 375 L1044 386 L992 366 L977 360 L941 360 Q892 347 866 301 L846 288 L841 295 L839 269 L814 289 L824 243 L806 262 L819 217 L810 224 L834 179 L819 187 Q841 132 889 96 L858 74 L879 84 L843 41 L861 57 Z');
    const thumb=new Path2D('M712 593 Q785 546 846 554 Q929 558 944 610 L914 599 L921 610 L889 605 Q814 606 728 640 Z');
    const fingers=new Path2D('M589 688 Q615 608 686 590 L727 578 Q791 545 851 555 Q924 555 943 608 L912 598 L924 609 L890 604 Q870 608 843 606 Q958 608 959 673 L943 660 L948 673 Q909 657 918 688 Z');

    const sockets=[new Path2D(left),new Path2D(right)],tile=cardBack(art);
    const lenses=new Path2D('M1021 265 C1024 230 1097 237 1090 271 C1086 305 1017 302 1021 265 Z M1154 285 C1157 252 1227 264 1220 296 C1214 329 1151 317 1154 285 Z');
    // A shirt sleeve and pinstriped waistcoat occupy the space behind the
    // open hand. They're revealed only during the cut.
    const under=surface(W,H),b=under.getContext('2d');
    b.translate(-X,0);
    const cabinet=new Path2D('M824 -1 L1340 -1 L1340 58 L1393 65 Q1389 146 1332 170 L1353 244 L1338 360 L1316 380 L1294 400 L1250 421 L1157 432 L942 366 L807 280 L800 231 L832 142 L874 96 L839 61 Z');
    layer(b,cabinet,()=>{
      b.drawImage(art,376,0,422,278,780,0,627,445);
      b.drawImage(art,1394,0,81,418,1278,0,123,418);
      b.fillStyle=tint(b.createLinearGradient(0,0,0,408),'#0e0d09a8','#120c08ad','#1c130d');
      b.fillRect(780,0,640,445);
    });
    const jacket=new Path2D('M686 412 Q732 350 818 302 L1138 433 L1095 485 L1050 566 L1006 656 L931 635 L699 550 Z');
    layer(b,jacket,()=>{
      for(let x=670;x<1160;x+=82)b.drawImage(art,1032,599,71,93,x,285,82,387);
      b.fillStyle=tint(b.createLinearGradient(0,321,0,661),'#0b0d0b','#160f0ab5','#100e0922');
      b.fillRect(653,270,509,405);
      b.beginPath();b.moveTo(997,367);b.lineTo(1140,428);b.lineTo(1094,485);b.closePath();b.clip();
      b.drawImage(art,1097,443,23,16,988,350,162,140);
      b.fillStyle=tint(b.createLinearGradient(1102,450,1100,383),'#ffd39311','#411e0bda');b.fillRect(980,350,180,140);
    });
    const sleeve=new Path2D('M591 463 Q669 352 732 363 Q798 420 742 600 L682 588 Z');
    layer(b,sleeve,()=>{
      // Extend the exposed folds just underneath the left edge of the fan.
      for(let y=352;y<606;y++){
        const seam=y<405?Math.min(738,683+(405-y)*2.4):y<450?622+(450-y)*1.34:622+(y-450)*.57;
        b.drawImage(art,seam-31,y,31,1,seam-31,y,803-seam,1);
      }
      for(let i=0;i<5;i++){
        b.save();b.translate(-26+i*6,0);
        b.clip(new Path2D('M550 350 L738 350 L738 382 L683 405 L622 450 L710 606 L550 606 Z'));
        b.globalAlpha=1-i/5;
        b.drawImage(art,582,350,160,256,608-i*6,350,160,256);
        b.restore();
      }
      b.fillStyle=tint(b.createLinearGradient(661,470,760,417),'#5e371e00','#40210d66','#1c110cba');
      b.fillRect(587,346,223,278);
    });
    return function draw(pose){
      const {dx,dy,tilt,nod,blink,wink,wide,cut,lift}=pose;
      c.clearRect(0,0,W,H);c.drawImage(under,0,0);
      c.save();c.translate(-X,0);
      c.save();c.translate(1118+dx*8,312+dy*5+nod*14);c.rotate(tilt);c.translate(-1118,-312);
      layer(c,head,()=>{
        c.drawImage(art,797,0,603,446,797,0,603,446);
        c.drawImage(art,846,0,143,10,846,-6,143,7);
      });
      eye(c,art,false,sockets[0],blink,dx,dy,wide);
      eye(c,art,true,sockets[1],wink,dx,dy,wide);
      // Reflections travel with the spectacle frames as the owl turns.
      if(pose.shine>0&&pose.shine<1)layer(c,lenses,()=>{
        const x=956+pose.shine*335;
        c.fillStyle=tint(c.createLinearGradient(x,253,x+55,275),'#ffebae00','#ffdc8933','#fffdddac','#ffdc8933','#ffebae00');
        c.fillRect(1010,232,220,96);
      });
      c.restore();
      deal(c,tile,cut,lift);
      layer(c,fingers,()=>c.drawImage(art,576,534,393,165,576,534,393,165));
      c.translate(744,605);c.rotate(.04*lift);c.translate(-744,-605);
      layer(c,thumb,()=>c.drawImage(art,699,545,251,115,699,545,251,115));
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
    if(!window.Image||!window.Path2D||!window.requestAnimationFrame)return;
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
        art.src='./assets/night/counter.webp';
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
