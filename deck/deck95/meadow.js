/* Antisocial Friends Club · Bliss Hill. Distances are in metres. */
(() => {
  'use strict';
  const assets = new URL('.', document.currentScript.src);
  // Keep the field instruments separate from the presentation and its controls.
  const fieldInstruments = import('./field-puzzle.js').then(() => window.ASFCFieldPuzzle).catch(() => null);
  const positions = [[0,-24],[-13,-12],[12,-3],[-3,9],[-22,18],[17,25],[-6,36],[23,45],[-21,55],[4,63],[23,74],[-13,84],[-29,99]];
  const labels = ['Welcome','The opportunity','San Antonio Spurs','The Late Run','Build-A-Bear','The content journey','Working together','PodMonitor','Post Game Analytics','Revenue','The team','Getting started','Our home'];
  const signWidth = 7.8, faceWidth = 1500, faceHeight = 900, baseToTop = 1135, totalHeight = 1735;
  const metresPerPixel = signWidth / faceWidth;
  const bounds = {west:-64,east:67,south:-63,north:127};
  let world, live, signStyle, gpuSurface;
  const collected = new Set();
  const clamp = (v,a,b) => Math.max(a, Math.min(v,b));
  const mix = (a,b,v) => a + (b-a)*v;
  const mod = (n,m) => ((n%m)+m)%m;
  const tau = Math.PI*2;
  function random(seed) { let state=seed; return () => ((state = (Math.imul(state,1664525)+1013904223)>>>0)/4294967296); }
  const N=768, offset=384;
  const idx = (x,z) => (clamp(Math.floor(z)+offset,0,N-1)*N + clamp(Math.floor(x)+offset,0,N-1));
  const rgba = (r,g,b) => ((255<<24)|(clamp(b,0,255)<<16)|(clamp(g,0,255)<<8)|clamp(r,0,255))>>>0;

  function elevation(x,z){
    const hummock = 36*Math.exp(-(((x+53)/70)**2+((z-86)/69)**2))+14*Math.exp(-(((x+2)/91)**2+((z-105)/89)**2));
    const shoulder = 6*Math.exp(-(((x-76)/47)**2+((z-54)/71)**2));
    const distance = Math.hypot(x,z-14);
    const folds = 1.4*Math.sin(x*.037+z*.017)+.85*Math.cos(z*.045-x*.011);
    const outer = clamp((distance-117)/112,0,1);
    return hummock+shoulder+folds+outer*(9+6*Math.sin(x*.036+z*.025)+3*Math.cos(z*.067-x*.016));
  }
  function makeTerrain(){
    const heights=new Float32Array(N*N),colors=new Uint8Array(N*N*3);
    // These smooth slopes retain their shape at 2 m intervals. Interpolate
    // the half steps once so walking and depth tests keep their 1 m grid.
    for(let z=0;z<N;z+=2){
      const row=z*N;
      for(let x=0;x<N;x+=2)heights[row+x]=elevation(x-offset,z-offset);
      heights[row+N-1]=elevation(N-1-offset,z-offset);
      for(let x=1;x<N-1;x+=2)heights[row+x]=(heights[row+x-1]+heights[row+x+1])*.5;
    }
    for(let x=0;x<N;x++)heights[(N-1)*N+x]=elevation(x-offset,N-1-offset);
    for(let z=1;z<N-1;z+=2)for(let x=0;x<N;x++){
      const i=z*N+x;heights[i]=(heights[i-N]+heights[i+N])*.5;
    }
    for(let iz=0;iz<N;iz++)for(let ix=0;ix<N;ix++){
      const j=iz*N+ix,x=ix-offset,z=iz-offset,h=heights[j],slope=(heights[j+1]??h)-h;
      const distant=clamp((Math.hypot(x,z)-116)/147,0,1);
      const sunlight=clamp(.58-slope*.85+.20*Math.sin(x*.034+z*.028)+.10*Math.sin(z*.063-x*.014),0,1);
      const pasture=Math.sin(x*.23+z*.27)*2+Math.sin(z*.43-x*.17)*1.1+Math.sin(z*.1+x*.032)*3;
      colors[3*j]=mix(41+sunlight*91+pasture*1.1,63+pasture,distant);
      colors[3*j+1]=mix(82+sunlight*85+pasture,94+pasture,distant);
      colors[3*j+2]=mix(13+sunlight*23+pasture*.48,98+pasture,distant);
    }
    // The signs cast short shadows to the northeast in the afternoon light.
    for(const [px,pz] of positions){
      for(let z=Math.floor(pz);z<=pz+6;z++)for(let x=Math.floor(px-6);x<=px+7;x++){
        const dz=z-pz,across=Math.abs(x-px-dz*.40);
        const shadow=.24*clamp((3.9-across)*1.6,0,1)*clamp((dz-.7)*1.2,0,1)*clamp((4.3-dz)*1.2,0,1);
        const j=idx(x,z)*3;
        colors[j]*=1-shadow;colors[j+1]*=1-shadow;colors[j+2]*=1-shadow*.5;
      }
    }
    return {heights,colors,detail:makeGroundTexture(colors)};
  }
  function makeGroundTexture(colors) {
    const scale=8,left=-68,back=-65,width=139*scale,height=198*scale;
    const texture=new Uint32Array(width*height);
    const rand=random(90418),tile=128,grain=new Int8Array(tile*tile);
    for(let i=0;i<grain.length;i++)grain[i]=(rand()-.5)*13;
    for(let i=0;i<1950;i++){
      const x=rand()*tile|0,z=rand()*tile|0,len=1+(rand()*6|0),v=4+rand()*19;
      for(let k=0;k<len;k++){const j=((z+k)&127)*tile+((x+(k*.65|0))&127);grain[j]=clamp(grain[j]+v*(1-k/len),-40,40);}
    }
    const sinX=new Float32Array(width),cosX=new Float32Array(width),sinB=new Float32Array(width),cosB=new Float32Array(width);
    for(let x=0;x<width;x++){
      const wx=x/scale+left;
      sinX[x]=Math.sin(wx*.7);cosX[x]=Math.cos(wx*.7);
      sinB[x]=Math.sin(wx*2.1);cosB[x]=Math.cos(wx*2.1);
    }
    for(let iz=0;iz<height;iz++){
      const z=iz/scale+back;
      const sinZ=Math.sin(z*.64)*1.9,cosZ=Math.cos(z*.64)*1.9;
      const sinC=Math.sin(z*.52)*1.2,cosC=Math.cos(z*.52)*1.2;
      for(let ix=0;ix<width;ix++){
        const x=ix/scale+left,wx=Math.floor(x),wz=Math.floor(z),ux=x-wx,uz=z-wz,i=idx(wx,wz)*3;
        const grainValue=grain[(iz&127)*tile+(ix&127)],j=iz*width+ix;
        const noise=(rand()-.5)*9;
        const furrow=sinZ*cosX[ix]+cosZ*sinX[ix]+cosC*cosB[ix]+sinC*sinB[ix];
        const v=grainValue*.94+noise+furrow;
        const rr=mix(mix(colors[i],colors[i+3],ux),mix(colors[i+N*3],colors[i+N*3+3],ux),uz)+v*1.35;
        const gg=mix(mix(colors[i+1],colors[i+4],ux),mix(colors[i+N*3+1],colors[i+N*3+4],ux),uz)+v*.9;
        const bb=mix(mix(colors[i+2],colors[i+5],ux),mix(colors[i+N*3+2],colors[i+N*3+5],ux),uz)+v*.3;
        texture[j]=rgba(rr,gg,bb);
      }
    }
    const mips=[{texture,width,height}];
    while(mips.length<5){
      const last=mips[mips.length-1],w=last.width>>1,h=last.height>>1,smaller=new Uint32Array(w*h);
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const k=y*2*last.width+x*2,a=last.texture[k],b=last.texture[k+1],c=last.texture[k+last.width],d=last.texture[k+last.width+1];
        const r=((a&255)+(b&255)+(c&255)+(d&255))>>2,g=(((a>>>8)&255)+((b>>>8)&255)+((c>>>8)&255)+((d>>>8)&255))>>2;
        const blue=(((a>>>16)&255)+((b>>>16)&255)+((c>>>16)&255)+((d>>>16)&255))>>2;
        smaller[y*w+x]=rgba(r,g,blue);
      }
      mips.push({texture:smaller,width:w,height:h});
    }
    return {mips,scale,left,back,width,height};
  }
  function ground(x,z) {
    const a=Math.floor(x),b=Math.floor(z),u=x-a,v=z-b,hs=world.heights;
    return mix(mix(hs[idx(a,b)],hs[idx(a+1,b)],u),mix(hs[idx(a,b+1)],hs[idx(a+1,b+1)],u),v);
  }
  function surface(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}

  function loadImage(name,onReady){
    const image=new Image();
    image.onload=()=>{onReady(image);if(live)live.dirty=true;};
    image.src=new URL(name,assets).href;
  }
  function makeSky(){
    const sky=surface(3072,384),g=sky.getContext('2d');
    const gradient=g.createLinearGradient(0,0,0,384);
    gradient.addColorStop(0,'#3466bf');gradient.addColorStop(.65,'#74a5e2');gradient.addColorStop(1,'#becfea');
    g.fillStyle=gradient;g.fillRect(0,0,3072,384);
    loadImage('hill-sky.webp',img=>{
      for(let k=0;k<4;k++){
        g.save();g.translate(k*768,0);
        if(k%2){g.translate(768,0);g.scale(-1,1);}
        g.drawImage(img,0,0,768,384);g.restore();
      }
      const haze=g.createLinearGradient(0,321,0,384);
      haze.addColorStop(0,'rgba(176,199,228,0)');haze.addColorStop(1,'#b7cce8');
      g.fillStyle=haze;g.fillRect(0,320,3072,64);
    });
    return sky;
  }
  function addGrassTexture(){
    loadImage('meadow-grain.png',image=>{
      const c=surface(image.width,image.height),g=c.getContext('2d');
      g.drawImage(image,0,0);const values=g.getImageData(0,0,c.width,c.height).data;
      for(const [level,mip] of world.detail.mips.entries()){
        if(level>2)break;
        const stride=2**level;
        for(let z=0;z<mip.height;z++)for(let x=0;x<mip.width;x++){
          const grain=(values[((z*stride%c.height)*c.width+(x*stride%c.width))*4]-128)*(1.15-level*.29);
          const j=z*mip.width+x,v=mip.texture[j];
          mip.texture[j]=rgba((v&255)+grain,((v>>>8)&255)+grain*.85,((v>>>16)&255)+grain*.4);
        }
      }
    });
  }
  function ensureWorld(){
    if(world)return;
    world=makeTerrain();world.sky=makeSky();addGrassTexture();
    world.sprigs=[];const rand=random(712);
    for(let iz=-4;iz<=8;iz++)for(let ix=-4;ix<=4;ix++){
      const patch={x:ix*16+8,z:iz*16+8,items:[]};
      for(let k=0;k<112;k++){
        const x=ix*16+rand()*16,z=iz*16+rand()*16,base=ground(x,z),j=idx(x,z)*3;
        for(let q=0;q<3;q++){
          const light=rand()*23-14;
          patch.items.push({x:x+(rand()-.5)*.13,z:z+(rand()-.5)*.13,y:base,height:.065+rand()*.16,lean:rand()*.49-.245,
            ink:rgba(world.colors[j]+light+9,world.colors[j+1]+light+6,world.colors[j+2]+light*.48+5)});
        }
      }
      world.sprigs.push(patch);
    }
  }
  function render(s) {
    // Adapt only the field pixels. Slides and interface remain full resolution.
    const start=performance.now();
    if(!s.gpu && s.sampleFrames>=12){
      const ms=s.sampleTime/s.sampleFrames,current=s.rasterScale??1;
      let scale=current;
      if(ms>15)scale=Math.max(.62,current*.84);
      else if(ms<7)scale=Math.min(1,current/.84);
      if(Math.abs(current-scale)>.02){s.rasterScale=scale;resize(s);}
      s.sampleFrames=0;s.sampleTime=0;
    }
    const {ctx,canvas,player}=s, w=canvas.width,h=canvas.height,cos=Math.cos(player.yaw),sin=Math.sin(player.yaw);
    if(!ctx||w<1||h<1)return;
    const fov=Math.min(1.42,Math.max(.77,w/h*.79)),focal=w/(2*Math.tan(fov/2)),horizon=h*.445+player.pitch*focal;
    const eye=elevation(player.x,player.z)+2.12;
    if(s.gpu){
      s.gpu.draw(player,focal,horizon,eye,s.still?0:s.lastTime/2200);
      s.projection={sin,cos,focal,horizon,eye,w,h};
      positionSigns(s);
      return;
    }
    const sky=world.sky;
    const panW=fov/tau*sky.width,panX=mod(((player.yaw+.11)/tau)*sky.width+370-panW*.5,sky.width);
    const skyHeight=focal*1.04,skyTop=horizon-skyHeight+1;
    ctx.imageSmoothingEnabled=true;
    ctx.fillStyle='#3065bf';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#b7cce8';ctx.fillRect(0,Math.max(0,horizon),w,h);
    if(panX+panW<=sky.width){ctx.drawImage(sky,panX,0,panW,sky.height,0,skyTop,w,skyHeight);}
    else{const a=sky.width-panX,cut=w*a/panW;ctx.drawImage(sky,panX,0,a,sky.height,0,skyTop,cut,skyHeight);ctx.drawImage(sky,0,0,panW-a,sky.height,cut,skyTop,w-cut,skyHeight);}
    for(let band=0;band<3;band++){
      ctx.beginPath();
      for(let x=0;x<=w+4;x+=4){
        const ray=(x-w*.5)/focal,az=player.yaw+Math.atan(ray);
        const crest=.012+.019*Math.sin(az*5+band*1.4)+.009*Math.cos(az*11.0+band)+.007*Math.sin(az*24+band*.7);
        const alt=crest+.022-band*.029-eye/(1650-band*240);
        const y=horizon-alt*focal*Math.sqrt(1+ray*ray);
        if(x===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
      }
      ctx.lineTo(w+4,h);ctx.lineTo(0,h);ctx.closePath();
      ctx.fillStyle=['#aebfd1','#9eafc4','#91a6b6'][band];ctx.fill();
    }
    const pic=ctx.getImageData(0,0,w,h),pix=new Uint32Array(pic.data.buffer);
    const {horiz,depth}=s;horiz.fill(h);depth.fill(1e4);
    const detail=world.detail,previous=s.previous||(s.previous=new Float32Array(w));previous.fill(.55);
    const heights=world.heights,cols=world.colors,far=290,half=w*.5,originX=player.x+offset,originZ=player.z+offset;
    for(let d=.72;d<far;d+=.18+d*.022) {
      const scale=focal/d,df=d/focal,dx=cos*df,dz=-sin*df;
      let wx=originX+sin*d-dx*half,wz=originZ+cos*d-dz*half;
      const fog=Math.min(.9,Math.max(0,(d-35)/(far-35))**.85*.88),inv=1-fog;
      const hazeR=153*fog,hazeG=177*fog,hazeB=209*fog;
      const lod=d<27?0:d<47?1:d<75?2:d<115?3:4,mip=detail.mips[lod],texel=1/(1<<lod);
      const near=d<49,applyFog=fog>.025;
      for(let x=0;x<w;x++,wx+=dx,wz+=dz) {
        const tx=wx|0,tz=wz|0;
        if(tx<0||tz<0||tx>=N-1||tz>=N-1)continue;
        const j=tz*N+tx,ux=wx-tx,uz=wz-tz;
        const y0=heights[j]+(heights[j+1]-heights[j])*ux;
        const elev=y0+(heights[j+N]+(heights[j+N+1]-heights[j+N])*ux-y0)*uz;
        const top=Math.max(0,Math.ceil(horizon-(elev-eye)*scale)),bottom=horiz[x];
        if(top>=bottom)continue;
        const k=j*3,farColor=rgba(cols[k]*inv+hazeR,cols[k+1]*inv+hazeG,cols[k+2]*inv+hazeB);
        const step=(d-(bottom===h?d-.2:previous[x]))/(bottom-top),rayX=sin+cos*(x-half)/focal,rayZ=cos-sin*(x-half)/focal;
        let distance=d-step*.5;
        const deltaU=rayX*step*detail.scale,deltaV=rayZ*step*detail.scale;
        let tu=(player.x+rayX*distance-detail.left)*detail.scale,tv=(player.z+rayZ*distance-detail.back)*detail.scale;
        for(let y=top,at=top*w+x;y<bottom;y++,at+=w,distance-=step,tu-=deltaU,tv-=deltaV){
          let color=farColor;
          const u=tu|0,v=tv|0;
          if(u>=0&&v>=0&&u<detail.width&&v<detail.height){
            const mx=Math.min(u>>lod,mip.width-2),mz=Math.min(v>>lod,mip.height-2),at=mz*mip.width+mx;
            let base=mip.texture[at];
            if(near){
              const fx=tu*texel-mx,fz=tv*texel-mz,side=mip.texture[at+1],down=mip.texture[at+mip.width],diag=mip.texture[at+mip.width+1];
              const r=mix(mix(base&255,side&255,fx),mix(down&255,diag&255,fx),fz);
              const g=mix(mix((base>>8)&255,(side>>8)&255,fx),mix((down>>8)&255,(diag>>8)&255,fx),fz);
              const b=mix(mix((base>>16)&255,(side>>16)&255,fx),mix((down>>16)&255,(diag>>16)&255,fx),fz);
              base=rgba(r,g,b);
            }
            color=applyFog?rgba((base&255)*inv+hazeR,((base>>>8)&255)*inv+hazeG,((base>>>16)&255)*inv+hazeB):base;
          }
          pix[at]=color;depth[at]=distance;
        }
        previous[x]=d;
        horiz[x]=top;
      }
    }

    // Blades sit in the same depth buffer as the slopes. Draw nearer patches
    // last so their tips break the horizon exactly where they meet the grass.
    for(const patch of world.sprigs){
      const dx=patch.x-player.x,dz=patch.z-player.z;
      if(dx*dx+dz*dz>36**2||dx*sin+dz*cos<-6)continue;
      for(const blade of patch.items){
        const bx=blade.x-player.x,bz=blade.z-player.z,dist=bx*sin+bz*cos;
        if(dist<1.1||dist>32)continue;
        const scale=focal/dist,px=(half+(bx*cos-bz*sin)*scale)|0;
        if(px<2||px>=w-2)continue;
        const bottom=(horizon-(blade.y-eye)*scale)|0,len=Math.min(18,Math.round(blade.height*scale));
        for(let j=1;j<=len;j++){
          const py=bottom-j;if(py<0||py>=h)continue;
          const o=py*w+px+Math.round(j*blade.lean);if(depth[o]<dist-.18)continue;
          pix[o]=blade.ink;
        }
      }
    }
    ctx.putImageData(pic,0,0);
    s.projection={sin,cos,focal,horizon,eye,w,h};
    positionSigns(s);
    s.sampleFrames=(s.sampleFrames??0)+1;s.sampleTime=(s.sampleTime??0)+performance.now()-start;
  }
  function resize(s){
    if(!s.ctx)return;
    const r=s.canvas.getBoundingClientRect(),cssW=Math.max(1,r.width),cssH=Math.max(1,r.height);
    if(s.gpu){
      const dpi=Math.min(window.devicePixelRatio||1,1.3,1550/cssW);
      const w=Math.max(1,Math.round(cssW*dpi)),h=Math.max(1,Math.round(cssH*dpi));
      if(w!==s.canvas.width||h!==s.canvas.height){s.canvas.width=w;s.canvas.height=h;}
      s.dirty=true;return;
    }
    const ratio=cssW/cssH,wide=ratio>1.1;
    const density=(s.rasterScale??1)*Math.min(1,(wide?880:500)/cssW,(wide?500:660)/cssH);
    const w=Math.max(1,Math.round(cssW*density)),h=Math.max(1,Math.round(cssH*density));
    if(w!==s.canvas.width||h!==s.canvas.height||!s.horiz) {
      s.canvas.width=w;s.canvas.height=h;s.horiz=new Uint16Array(w);s.depth=new Float32Array(w*h);s.previous=new Float32Array(w);
    }
    s.dirty=true;
  }
  // Reuse the real slides as the printed faces. Keep desktop art direction at
  // every viewing distance, including on a phone, without a second slide deck.
  function printedStyle(){
    if(signStyle)return signStyle;
    const sheet=document.querySelector('head style').sheet;
    const css=[];
    for(const rule of sheet.cssRules){
      if(rule.type===CSSRule.STYLE_RULE)css.push(rule.cssText);
      if(rule.type===CSSRule.MEDIA_RULE && /min-width:\s*901px/.test(rule.conditionText))
        for(const child of rule.cssRules)css.push(child.cssText);
    }
    css.push(`:host{display:block;position:absolute;inset:0;overflow:hidden;color:#161d19;font-family:Archivo,Arial,sans-serif;pointer-events:none;color-scheme:light}
      *,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}
      .printed{position:absolute;left:-142px;top:-7px;width:1600px;height:850px}
      .scene{display:block!important;visibility:visible!important;opacity:1!important;pointer-events:none!important}
      .window{box-shadow:inset 1px 1px white,inset -1px -1px #797e72,4px 5px 4px #1f2e3020}
      img.print-still{display:block;width:100%;height:100%;object-fit:cover}
      .video-toggle,.cover-actions,.start-copy .primary{visibility:hidden}
      .switched,.league-bar,.growth-col>i{opacity:1!important}
      .tour-hover{outline:0!important}`);
    signStyle=new CSSStyleSheet();
    signStyle.replaceSync(css.join('\n'));
    return signStyle;
  }
  const number=i=>String(i+1).padStart(2,'0');
  function printFallback(s,sign,screen){
    if(screen.shadowRoot)return;
    const root=screen.attachShadow({mode:'open'});
    root.adoptedStyleSheets=[printedStyle()];
    const page=document.createElement('div');page.className='printed';
    const copy=s.scenes[sign.i].cloneNode(true);
    copy.inert=true;copy.classList.add('is-active');copy.removeAttribute('aria-labelledby');
    copy.querySelectorAll('video').forEach(v=>{
      const still=document.createElement('img');still.className='print-still';
      if(v.poster)still.src=v.poster;still.alt='';v.replaceWith(still);
    });
    copy.querySelectorAll('img[loading]').forEach(image=>image.loading='eager');
    page.append(copy);root.append(page);
  }
  const signArt=new Map();
  function artworkFor(i){
    if(!signArt.has(i)){
      const image=new Image();
      image.className='meadow-art';image.alt='';image.draggable=false;
      image.src=new URL('sign-prints/'+number(i)+'.webp',assets).href;
      signArt.set(i,image);
    }
    return signArt.get(i);
  }
  function printSlide(s,sign){
    if(sign.printed)return;
    sign.printed=true;
    const screen=sign.el.querySelector('.meadow-print');
    // A single painted face stays stable as its projected angle changes.
    // Reuse the decoded image when returning from its interactive slide.
    const art=artworkFor(sign.i);
    const fallback=()=>{
      art.onload=art.onerror=null;signArt.delete(sign.i);
      if(screen.isConnected)printFallback(s,sign,screen);
    };
    screen.append(art);
    if(!art.complete){
      art.onload=()=>{art.onload=art.onerror=null;};
      art.onerror=fallback;
    }else if(!art.naturalWidth)fallback();
  }
  function makeSign(layer,i){
    const [x,z]=positions[i];
    const turn=i>=11?Math.PI+Math.atan2(x*.67,77):-x*.010;
    const el=document.createElement('div');
    el.className='meadow-sign';el.hidden=true;el.dataset.sign=i;
    el.innerHTML='<i class="post left"></i><i class="post right"></i><div class="meadow-signboard"><div class="meadow-nameplate"><b>'+number(i)+'</b><span>'+labels[i]+'</span><small>ANTISOCIAL FRIENDS CLUB</small></div><div class="meadow-print" aria-hidden="true" inert></div></div>';
    layer.append(el);
    return {i,x,z,turn,el,printed:false};
  }
  // Each side of the camera frustum is a linear inequality along a board.
  // Intersect the source interval before projecting; a corner can be behind
  // the viewer while the remainder of that board still fills the screen.
  function clipSignSpan(span,left,right){
    if(left<0 && right<0)return false;
    if(left<0)span.start=Math.max(span.start,left/(left-right));
    else if(right<0)span.end=Math.min(span.end,left/(left-right));
    return span.start<span.end;
  }
  function signCrop(sign,start,end){
    if(!sign.surface){
      const surface=document.createElement('div');
      surface.style.cssText='position:absolute;top:0;bottom:0;width:'+faceWidth+'px;pointer-events:none';
      while(sign.el.firstChild)surface.append(sign.el.firstChild);
      sign.el.append(surface);sign.el.style.overflow='hidden';sign.surface=surface;
    }
    if(start!==sign.cropStart||end!==sign.cropEnd){
      sign.cropStart=start;sign.cropEnd=end;
      sign.el.style.width=(end-start)+'px';sign.surface.style.left=(-start)+'px';
    }
  }
  // The GPU walk otherwise evaluates the analytic terrain for every sample.
  // Cache a smooth metre grid covering the walkable space for occlusion rays.
  const clipGridWidth=Math.ceil(bounds.east-bounds.west)+3;
  const clipGrid=new Float32Array(clipGridWidth*(Math.ceil(bounds.north-bounds.south)+3)).fill(NaN);
  function clipGridValue(index,x,z){
    let height=clipGrid[index];
    if(Number.isNaN(height))clipGrid[index]=height=elevation(x,z);
    return height;
  }
  function clipHeight(x,z){
    if(world)return ground(x,z);
    const ix=Math.floor(x),iz=Math.floor(z),u=x-ix,v=z-iz;
    const at=(iz-bounds.south+1)*clipGridWidth+ix-bounds.west+1;
    const a=clipGridValue(at,ix,iz),b=clipGridValue(at+1,ix+1,iz);
    const c=clipGridValue(at+clipGridWidth,ix,iz+1),d=clipGridValue(at+clipGridWidth+1,ix+1,iz+1);
    return mix(mix(a,b,u),mix(c,d,u),v);
  }
  function clipSignToGround(sign,player,eye,ux,uz){
    const previous=sign.groundClip;
    if(previous && previous.x===player.x && previous.z===player.z && previous.ux===ux)return previous.exposed;
    const footprint=[];
    let exposed=false;
    for(let k=8;k>=0;k--){
      const offset=(k/8-.5)*signWidth,wx=sign.x+ux*offset,wz=sign.z+uz*offset;
      let bottom=totalHeight;
      for(let step=1;step<=32;step++){
        const t=step/32,land=clipHeight(mix(player.x,wx,t),mix(player.z,wz,t));
        bottom=Math.min(bottom,(sign.topY-eye-(land-eye-.045)/t)/metresPerPixel);
      }
      exposed=exposed||bottom>0;
      footprint.push((k*12.5)+'% '+(clamp(bottom,0,totalHeight)/totalHeight*100).toFixed(2)+'%');
    }
    const shape='polygon(0 0,100% 0,'+footprint.join(',')+')';
    if(!previous||previous.shape!==shape)sign.surface.style.clipPath=shape;
    sign.groundClip={x:player.x,z:player.z,ux,shape,exposed};
    return exposed;
  }
  function positionSigns(s){
    const {sin,cos,focal,horizon,eye,w,h}=s.projection;
    const sx=s.cssW/w,sy=s.cssH/h,sideSlope=(w*.5+1)/focal;
    const span={start:0,end:1};
    let aimed=null,score=Infinity,nearest=null,minDistance=Infinity;
    for(const sign of s.signs){
      const dx=sign.x-s.player.x,dz=sign.z-s.player.z,distance=Math.hypot(dx,dz);
      if(distance<minDistance){minDistance=distance;nearest=sign.i;}
      if(distance>210){sign.el.hidden=true;continue;}
      const d=dx*sin+dz*cos,side=dx*cos-dz*sin;
      let ux=Math.cos(sign.turn),uz=-Math.sin(sign.turn);
      // Present the same legible print from either face of the board.
      if(dx*uz-dz*ux>0){ux=-ux;uz=-uz;}
      const du=(ux*sin+uz*cos)*metresPerPixel,su=(ux*cos-uz*sin)*metresPerPixel;
      const dl=d-du*faceWidth/2,dr=d+du*faceWidth/2;
      const sl=side-su*faceWidth/2,sr=side+su*faceWidth/2;
      const topY=sign.topY??=(elevation(sign.x,sign.z)+baseToTop*metresPerPixel);
      const top=(topY-eye)*focal,bottom=(topY-totalHeight*metresPerPixel-eye)*focal;
      span.start=0;span.end=1;
      if(!clipSignSpan(span,dl-.15,dr-.15) ||
         !clipSignSpan(span,dl*sideSlope+sl,dr*sideSlope+sr) ||
         !clipSignSpan(span,dl*sideSlope-sl,dr*sideSlope-sr) ||
         !clipSignSpan(span,(h+1-horizon)*dl+top,(h+1-horizon)*dr+top) ||
         !clipSignSpan(span,(horizon+1)*dl-bottom,(horizon+1)*dr-bottom)){
        sign.el.hidden=true;continue;
      }
      const projectedLeft=mix(sl,sr,span.start)/mix(dl,dr,span.start);
      const projectedRight=mix(sl,sr,span.end)/mix(dl,dr,span.end);
      if(Math.abs(projectedRight-projectedLeft)*focal*sx<.2){sign.el.hidden=true;continue;}
      // Small, distant boards need no dynamic crop. Crop close-ups in source
      // space so WebKit never receives a plane passing through W=0.
      const crop=Math.min(dl,dr)<.5 || focal*signWidth>Math.min(dl,dr)*w*1.25;
      const start=crop?span.start*faceWidth:0,end=crop?span.end*faceWidth:faceWidth;
      signCrop(sign,start,end);
      if(!clipSignToGround(sign,s.player,eye,ux,uz)){sign.el.hidden=true;continue;}
      const d0=dl+du*start,side0=sl+su*start;
      const a=(w*.5*du+su*focal)*sx/d0,b=horizon*du*sy/d0;
      const tx=(w*.5+side0*focal/d0)*sx,ty=(horizon-top/d0)*sy;
      sign.el.style.transform='matrix3d('+[a,b,0,du/d0,0,focal*metresPerPixel*sy/d0,0,0,0,0,1,0,tx,ty,0,1].join(',')+')';
      sign.el.style.zIndex=String(1000-Math.round(d*3));
      if(sign.el.hidden)sign.el.hidden=false;
      printSlide(s,sign);
      const center=(span.start+span.end)*.5,aimDepth=mix(dl,dr,center);
      const off=Math.abs(mix(sl,sr,center)*focal/aimDepth)/w;
      const screenY=horizon-(topY-faceHeight*metresPerPixel*.5-eye)*focal/aimDepth;
      if(distance<24 && off<.30 && screenY>-.25*h && screenY<1.12*h){
        const cost=off*36+distance*.085;
        if(cost<score){score=cost;aimed=sign.i;}
      }
    }
    s.aimed=aimed;
    if(aimed!==null)s.current=aimed;
    else if(minDistance<7.5)s.current=nearest;
    refreshStatus(s);
  }
  function faceSign(s,i,arrive=false){
    const sign=s.signs[i],portrait=s.cssW/s.cssH<.9;
    const distance=portrait?15.4:13.8;
    const startDistance=arrive&&!s.still?(portrait?10.9:7.5):distance;
    s.arrival=startDistance===distance?null:{i,startDistance,distance,start:0};
    s.player.x=sign.x-Math.sin(sign.turn)*startDistance;
    s.player.z=sign.z-Math.cos(sign.turn)*startDistance;
    s.player.yaw=sign.turn;
    const eye=elevation(s.player.x,s.player.z)+2.12,center=elevation(sign.x,sign.z)+(baseToTop-faceHeight*.51)*metresPerPixel;
    s.player.pitch=clamp((center-eye)/startDistance+.035,-.2,.37);
    s.current=i;s.aimed=i;s.dirty=true;
  }
  function refreshStatus(s){
    const label=s.el.querySelector('[data-open-label]');
    const value='Open slide '+number(s.current);
    if(label.textContent!==value){
      label.textContent=value;
      s.openButton.setAttribute('aria-label',value+' · '+labels[s.current]);
      s.el.querySelector('[data-current]').textContent=labels[s.current];
    }
    const angle=mod(s.player.yaw,tau)*180/Math.PI;
    s.compass.textContent=['N','NE','E','SE','S','SW','W','NW'][Math.round(angle/45)%8];
  }
  function openSlide(s,i){
    collected.add(i);if(s.sound)window.ASFCSoundscape?.discovery();
    close(s,i);
  }
  function move(s,dt){
    const keys=s.keys,p=s.player;
    const turning=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'));
    if(turning){p.yaw+=turning*dt*1.65;s.dirty=true;}
    let forward=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'))-s.stick.y;
    let side=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))+s.stick.x;
    const moving=!!(forward||side);
    if(moving!==s.moving){s.moving=moving;if(s.sound)window.ASFCSoundscape?.setMoving(moving);}
    if(!moving)return;
    const norm=Math.max(1,Math.hypot(forward,side));forward/=norm;side/=norm;
    const step=(keys.has('ShiftLeft')||keys.has('ShiftRight')?14:8.4)*dt;
    const sn=Math.sin(p.yaw),cs=Math.cos(p.yaw);
    p.x=clamp(p.x+step*(sn*forward+cs*side),bounds.west,bounds.east);
    p.z=clamp(p.z+step*(cs*forward-sn*side),bounds.south,bounds.north);
    s.dirty=true;
  }
  function frame(t){
    const s=live;if(!s)return;
    const dt=Math.min(.07,(t-s.lastTime)/1000||0);s.lastTime=t;
    if(!s.mapOpen && !s.fieldOpen && !s.controls.open && !document.hidden && s.ctx){
      if(s.arrival){
        const a=s.arrival,sign=s.signs[a.i];if(!a.start)a.start=t;
        const f=clamp((t-a.start)/760,0,1),smooth=f*f*(3-2*f),distance=mix(a.startDistance,a.distance,smooth);
        s.player.x=sign.x-Math.sin(sign.turn)*distance;s.player.z=sign.z-Math.cos(sign.turn)*distance;
        const center=elevation(sign.x,sign.z)+(baseToTop-faceHeight*.51)*metresPerPixel;
        s.player.pitch=clamp((center-elevation(s.player.x,s.player.z)-2.12)/distance+.035,-.2,.37);
        s.dirty=true;if(f===1)s.arrival=null;
      }
      move(s,dt);
      if(s.dirty){drawMeadow(s);s.dirty=false;s.lastRender=t;}
    }
    s.raf=requestAnimationFrame(frame);
  }
  const mapExtent={west:-43,east:44,south:-47,north:115};
  function mapPoint(x,z){
    return [(x-mapExtent.west)/(mapExtent.east-mapExtent.west),1-(z-mapExtent.south)/(mapExtent.north-mapExtent.south)];
  }
  function chart(s){
    const canvas=s.el.querySelector('.meadow-contours'),ctx=canvas.getContext('2d');
    if(!ctx)return;
    const w=canvas.width,h=canvas.height;
    ctx.fillStyle='#e4e7c8';ctx.fillRect(0,0,w,h);
    const cellsX=44,cellsZ=69,values=[];
    for(let j=0;j<=cellsZ;j++){
      const row=[];
      for(let i=0;i<=cellsX;i++)row.push(elevation(mix(mapExtent.west,mapExtent.east,i/cellsX),mix(mapExtent.north,mapExtent.south,j/cellsZ)));
      values.push(row);
    }
    // March the actual heightfield so these contours correspond to the walk.
    for(let level=-4;level<39;level+=1){
      ctx.strokeStyle=level%5===0?'#859570':'#b0bc94';ctx.lineWidth=level%5===0?2:1;ctx.beginPath();
      for(let j=0;j<cellsZ;j++)for(let i=0;i<cellsX;i++){
        const pts=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]],hits=[];
        for(let e=0;e<4;e++){
          const [ax,ay]=pts[e],[bx,by]=pts[(e+1)%4],a=values[ay][ax],b=values[by][bx];
          if((a<level)===(b<level))continue;
          const t=(level-a)/(b-a);hits.push([mix(ax,bx,t)*w/cellsX,mix(ay,by,t)*h/cellsZ]);
        }
        for(let k=0;k+1<hits.length;k+=2){ctx.moveTo(...hits[k]);ctx.lineTo(...hits[k+1]);}
      }
      ctx.stroke();
    }
    const [x,y]=mapPoint(s.player.x,s.player.z);
    ctx.save();ctx.translate(clamp(x,.025,.975)*w,clamp(y,.023,.977)*h);ctx.rotate(s.player.yaw);
    ctx.fillStyle='#c64e28';ctx.strokeStyle='#fff9dd';ctx.lineWidth=3;
    ctx.beginPath();ctx.moveTo(0,-14);ctx.lineTo(8,8);ctx.lineTo(0,4);ctx.lineTo(-8,8);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
  }
  function resetMotion(s){
    s.keys.clear();s.stick={x:0,y:0};s.touchId=null;s.drag=null;s.moving=false;
    s.el.querySelector('.meadow-knob').style.removeProperty('transform');
    if(s.sound)window.ASFCSoundscape?.setMoving(false);
  }
  function showMap(s){
    resetMotion(s);s.arrival=null;s.mapOpen=true;s.el.classList.add('map-open');
    s.map.hidden=false;s.el.querySelector('.meadow-fieldbar').inert=true;
    s.viewport.inert=true;
    const buttons=s.map.querySelectorAll('[data-map-sign]');
    buttons.forEach(b=>{
      const i=Number(b.dataset.mapSign);b.classList.toggle('here',i===s.current);
      b.classList.toggle('visited',collected.has(i));
      if(i===s.current)b.setAttribute('aria-current','location');else b.removeAttribute('aria-current');
    });
    const count=s.map.querySelector('[data-map-count]');count.textContent=collected.size+' / 13 opened';
    s.map.querySelectorAll('.marked').forEach(b=>b.classList.remove('marked'));
    s.map.querySelector('[data-map-direction]').textContent=s.ctx?'Select a sign for its walking direction.':'Select a sign to read its slide.';
    chart(s);s.map.querySelector('[data-map-close]').focus({preventScroll:true});
  }
  function hideMap(s){
    s.map.hidden=true;s.mapOpen=false;s.el.classList.remove('map-open');s.viewport.inert=false;
    s.el.querySelector('.meadow-fieldbar').inert=false;s.dirty=true;
    s.viewport.focus({preventScroll:true});
  }
  function mapMarkup(){
    const pins=positions.map(([x,z],i)=>{
      const [u,v]=mapPoint(x,z);
      return '<button class="meadow-pin" data-map-sign="'+i+'" style="left:'+u*100+'%;top:'+v*100+'%" aria-label="Show bearing to '+labels[i]+'">'+number(i)+'</button>';
    }).join('');
    const list=labels.map((name,i)=>'<button class="map-row" data-map-sign="'+i+'"><small>'+number(i)+'</small><span>'+name+'</span><b aria-hidden="true">↗</b></button>').join('');
    return '<section class="meadow-atlas" role="dialog" aria-modal="true" aria-labelledby="map-title" hidden><div class="atlas-window"><div class="atlas-caption"><span>Bliss Hill / Map.hlp</span><button data-map-close aria-label="Close sign map">×</button></div><div class="atlas-page"><header><div><small>ANTISOCIAL FRIENDS CLUB</small><h2 id="map-title">Sign map</h2></div><div class="atlas-tools"><span data-map-count></span><button type="button" data-journal>Field notes</button></div></header><div class="atlas-spread"><div class="atlas-paper"><canvas class="meadow-contours" width="390" height="590" aria-hidden="true"></canvas>'+pins+'<span class="map-north">↑ N</span></div><div class="atlas-directory">'+list+'</div></div><p><i></i> Your position <span data-map-direction aria-live="polite">Select a sign for its walking direction.</span></p></div></div></section>';
  }
  const preferenceMemory=new Map();
  function preference(key,fallback){
    if(preferenceMemory.has(key))return preferenceMemory.get(key);
    let saved=null;
    try{saved=localStorage.getItem(key);}catch{}
    const value=saved===null?fallback:saved==='true';
    preferenceMemory.set(key,value);
    return value;
  }
  function savePreference(key,value){
    preferenceMemory.set(key,value);
    try{localStorage.setItem(key,String(value));}catch{}
  }
  const dragKey='asfc.bliss.dragReverse.v1', soundKey='asfc.bliss.sound.v1';
  function controlsMarkup(){
    return `<dialog class="meadow-controls-dialog" aria-labelledby="meadow-controls-title">
      <div class="atlas-caption"><span>Mouse &amp; walking</span><button type="button" data-controls-close aria-label="Close controls">×</button></div>
      <div class="controls-body"><h2 id="meadow-controls-title">Walking controls</h2>
        <dl><div><dt>Walk</dt><dd><kbd>W A S D</kbd> or <kbd>↑ ↓</kbd> <span>On touch, use the thumbpad.</span></dd></div>
        <div><dt>Look around</dt><dd>Drag the view or use <kbd>← →</kbd>.</dd></div>
        <div><dt>Inspect</dt><dd>Click or tap a sign or curious object. <kbd>E</kbd> opens what you’re facing.</dd></div>
        <div><dt>Find your place</dt><dd><kbd>M</kbd> Sign map <span><kbd>J</kbd> Field notes</span></dd></div></dl>
        <button type="button" data-invert aria-pressed="true"><i aria-hidden="true"></i>Reverse drag</button><p data-drag-description></p>
      </div></dialog>`;
  }
  function updateDragControl(s){
    const button=s.controls.querySelector('[data-invert]');
    button.setAttribute('aria-pressed',String(s.reverseDrag));
    s.controls.querySelector('[data-drag-description]').textContent=s.reverseDrag?'Drag right to pull the scenery right.':'Drag right to turn your view right.';
  }
  function openControls(s){
    resetMotion(s);s.arrival=null;
    updateDragControl(s);
    s.controls.showModal();s.controls.querySelector('[data-controls-close]').focus({preventScroll:true});
  }
  // These three roadside prints are visible from the survey telescope at sign 06.
  const adLocations=[[-15.75,4.91],[-30.90,31.93],[-18.58,65.53]];
  function createProps(s,layer){
    const game=window.ASFCFieldPuzzle;
    if(!game)return [];
    const boards=adLocations.map(([x,z],i)=>({
      id:'ad-'+(i+1),x,z,width:8.7,height:5.2,scenery:true,
      markup:'<div class="meadow-road-ad"><img alt="" draggable="false" src="'+new URL('odd-boards/'+number(i)+'.webp',assets).href+'"><b aria-hidden="true">'+String(i+1)+'</b></div>'
    }));
    return [...game.objects,...boards].map(data=>{
      const el=document.createElement('div');el.className='meadow-world-object';if(data.scenery)el.dataset.roadAd=data.id;else el.dataset.worldObject=data.id;
      el.innerHTML=data.markup;el.hidden=true;
      // A common 160px drawing width keeps the prop artwork steady at every zoom.
      el.style.width='160px';el.style.height=(160*data.height/data.width)+'px';
      layer.append(el);
      return {...data,el,base:elevation(data.x,data.z)};
    });
  }
  function drawProps(s){
    if(!s.projection||!s.props.length)return;
    const {sin,cos,focal,horizon,eye,w,h}=s.projection,sx=s.cssW/w,sy=s.cssH/h;
    let match=null,best=Infinity;
    for(const prop of s.props){
      if(prop.available&&!prop.available()){prop.el.hidden=true;continue;}
      const dx=prop.x-s.player.x,dz=prop.z-s.player.z,d=dx*sin+dz*cos,side=dx*cos-dz*sin;
      const dist=Math.hypot(dx,dz);
      if(d<.45||dist>112){prop.el.hidden=true;continue;}
      const scale=focal/d,width=prop.width*scale,height=prop.height*scale;
      const x=w*.5+side*scale-width*.5,y=horizon-(prop.base+prop.height-eye)*scale;
      if(x+width<0||x>w||y>h||y+height<0){prop.el.hidden=true;continue;}
      // An object below the crest is hidden even when it falls in the camera frustum.
      let reveal=prop.height;
      for(let k=1;k<12;k++){
        const t=k/12,land=elevation(s.player.x+dx*t,s.player.z+dz*t);
        reveal=Math.min(reveal,prop.base+prop.height-(eye+(land-eye)/t));
      }
      if(reveal<=.03){prop.el.hidden=true;continue;}
      prop.el.hidden=false;
      prop.el.style.transform='translate3d('+(x*sx).toFixed(2)+'px,'+(y*sy).toFixed(2)+'px,0) scale('+((width*sx)/160).toFixed(5)+','+((width*sy)/160).toFixed(5)+')';
      prop.el.style.zIndex=String(1000-Math.round(d*3));
      prop.el.style.clipPath=reveal<prop.height-.01?'inset(0 0 '+((1-reveal/prop.height)*100).toFixed(1)+'% 0)':'none';
      if(prop.scenery)continue;
      const off=Math.abs(side/d),inReach=dist<7.5&&off<.65,aimed=dist<interactionRange(prop.id)&&off<.14;
      if(inReach||aimed){
        const cost=off*13+dist*.36;
        if(cost<best){best=cost;match=prop;}
      }
    }
    s.focusProp=match;
    const prompt=s.propPrompt;prompt.hidden=!match;
    if(match&&prompt.dataset.target!==match.id){
      prompt.dataset.target=match.id;prompt.querySelector('span').textContent='Inspect '+match.name;
    }
  }
  function drawMeadow(s){render(s);drawProps(s);}
  function interactionRange(id){return id==='post'||id==='note'?17.5:8.5;}
  function inspectProp(s,id){
    const prop=s.props.find(item=>item.id===id&&!item.scenery);
    if(!prop || (prop.available&&!prop.available()))return;
    if(Math.hypot(s.player.x-prop.x,s.player.z-prop.z)>interactionRange(id)){
      const status=s.el.querySelector('[data-walk-status]');
      status.hidden=false;status.textContent='Walk closer to inspect the '+prop.name.toLowerCase()+'.';
      clearTimeout(s.noticeTimer);s.noticeTimer=setTimeout(()=>{status.hidden=true;},2400);
      return;
    }
    openField(s,id);
  }
  async function openField(s,id){
    const game=window.ASFCFieldPuzzle||await fieldInstruments;
    if(live!==s||!game||game.active())return;
    if(s.mapOpen)hideMap(s);
    resetMotion(s);s.arrival=null;s.fieldOpen=true;
    const options={
      parent:s.el,textOnly:!s.ctx,
      onRestart:()=>{
        if(live!==s||!s.ctx)return;
        resetMotion(s);faceSign(s,0,false);drawMeadow(s);
      },
      onLookAtNote:()=>{
        const note=s.props.find(p=>p.id==='note');
        if(!note||live!==s||!s.ctx)return;
        const dx=note.x-s.player.x,dz=note.z-s.player.z,range=Math.hypot(dx,dz);
        if(range>interactionRange('note'))return;
        s.player.yaw=Math.atan2(dx,dz);
        s.player.pitch=clamp((note.base+note.height*.5-elevation(s.player.x,s.player.z)-2.12)/Math.max(1,range),-.46,.57);
        s.dirty=true;drawMeadow(s);
      },
      sound:kind=>{if(s.sound)window.ASFCSoundscape?.fieldCue(kind);},
      onClose:()=>{
        s.fieldOpen=false;s.dirty=true;
        if(live===s&&!s.controls.open&&!s.mapOpen)s.viewport.focus({preventScroll:true});
      }
    };
    if(id==='journal')game.journal(options);else game.open(id,options);
  }
  function audioLabel(s){
    const b=s.el.querySelector('[data-sound]');
    b.setAttribute('aria-pressed',String(s.sound));
    b.setAttribute('aria-label',s.sound?'Mute hill sound':'Enable hill sound');
    b.querySelector('span').textContent=s.sound?'Sound on':s.soundPending?'Starting…':'Sound off';
  }
  async function setSound(s,enabled){
    const audio=window.ASFCSoundscape;
    if(!audio)return;
    const generation=++s.soundGeneration;
    if(!enabled){
      s.sound=false;s.soundPending=false;audio.stop();audioLabel(s);return;
    }
    s.soundPending=true;audioLabel(s);
    let started=false;
    try{started=await audio.start();}catch{}
    if(live!==s||generation!==s.soundGeneration)return;
    s.soundPending=false;s.sound=!!started;
    if(s.sound)audio.setMoving(s.moving);
    audioLabel(s);
  }
  function wire(s){
    const on=(el,type,fn,options={})=>el.addEventListener(type,fn,{...options,signal:s.abort.signal});
    on(s.el,'cancel',e=>{
      if(e.target!==s.el)return;
      e.preventDefault();if(s.mapOpen)hideMap(s);else openSlide(s,s.current);
    });
    on(s.controls,'close',()=>{s.dirty=true;if(live===s)s.el.querySelector('[data-controls]').focus({preventScroll:true});});
    on(s.el,'click',e=>{
      if(s.fieldOpen)return;
      if(e.target.closest('[data-controls-close]')){s.controls.close();return;}
      if(e.target.closest('[data-invert]')){
        s.reverseDrag=!s.reverseDrag;savePreference(dragKey,s.reverseDrag);updateDragControl(s);return;
      }
      if(s.controls.open)return;
      if(e.target.closest('[data-open-slide]'))openSlide(s,s.current);
      else if(e.target.closest('[data-map]'))showMap(s);
      else if(e.target.closest('[data-map-close]'))hideMap(s);
      else if(e.target.closest('[data-sound]')){
        const enable=!(s.sound||s.soundPending);
        savePreference(soundKey,enable);setSound(s,enable);
      }
      else if(e.target.closest('[data-controls]'))openControls(s);
      else if(e.target.closest('[data-field-interact]')&&s.focusProp)openField(s,s.focusProp.id);
      else if(e.target.closest('[data-journal]'))openField(s,'journal');
      else if(e.target.closest('[data-map-sign]')){
        const i=Number(e.target.closest('[data-map-sign]').dataset.mapSign);
        if(!s.ctx){openSlide(s,i);return;}
        const [x,z]=positions[i],dx=x-s.player.x,dz=z-s.player.z;
        const distance=Math.round(Math.hypot(dx,dz));
        const direction=['north','northeast','east','southeast','south','southwest','west','northwest'][mod(Math.round(Math.atan2(dx,dz)/(Math.PI/4)),8)];
        s.map.querySelectorAll('[data-map-sign]').forEach(b=>b.classList.toggle('marked',Number(b.dataset.mapSign)===i));
        s.map.querySelector('[data-map-direction]').textContent=distance<3?'You are at sign '+number(i)+'.':'Sign '+number(i)+' is '+distance+' m '+direction+' of you.';
      }
    });
    const movement=new Set(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight']);
    on(s.el,'keydown',e=>{
      if(e.metaKey||e.altKey||e.ctrlKey||s.fieldOpen||s.controls.open)return;
      e.stopPropagation();
      if(e.code==='Escape'){
        e.preventDefault();if(e.repeat)return;
        if(s.mapOpen)hideMap(s);else openSlide(s,s.current);return;
      }
      if(e.code==='KeyJ'){e.preventDefault();if(!e.repeat)openField(s,'journal');return;}
      if(e.code==='KeyH'&&!s.mapOpen){e.preventDefault();if(!e.repeat)openControls(s);return;}
      if(e.code==='KeyM'){
        e.preventDefault();if(!e.repeat){if(s.mapOpen)hideMap(s);else showMap(s);}return;
      }
      if(s.mapOpen){
        if(e.code==='Tab'){
          const buttons=[...s.map.querySelectorAll('button')],first=buttons[0],last=buttons.at(-1);
          if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
          if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
        }
        return;
      }
      if(e.code==='KeyE'||(e.code==='Enter'&&e.target===s.viewport)){
        e.preventDefault();if(!e.repeat){if(s.focusProp)openField(s,s.focusProp.id);else openSlide(s,s.current);}return;
      }
      if(movement.has(e.code)){e.preventDefault();s.arrival=null;s.keys.add(e.code);}
    });
    on(s.el,'keyup',e=>{e.stopPropagation();s.keys.delete(e.code);});
    const viewport=s.viewport;
    on(viewport,'pointerdown',e=>{
      if(s.mapOpen||s.drag||e.button!==0)return;
      s.arrival=null;s.drag={id:e.pointerId,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,sign:e.target.closest('[data-sign]')?.dataset.sign,object:e.target.closest('[data-world-object]')?.dataset.worldObject,travel:0};
      viewport.setPointerCapture(e.pointerId);viewport.focus({preventScroll:true});
    });
    on(viewport,'pointermove',e=>{
      const drag=s.drag;if(!drag||drag.id!==e.pointerId)return;
      drag.travel=Math.max(drag.travel,Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy));
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
      const direction=s.reverseDrag?-1:1;
      s.player.yaw+=direction*dx/Math.max(300,s.cssW)*2.75;
      s.player.pitch=clamp(s.player.pitch-direction*dy/Math.max(300,s.cssH)*.94,-.46,.57);s.dirty=true;
    });
    on(viewport,'pointerup',e=>{
      if(!s.drag||e.pointerId!==s.drag.id)return;
      const drag=s.drag;s.drag=null;
      if(drag.travel>=7)return;
      if(drag.object)inspectProp(s,drag.object);
      else if(drag.sign!==undefined)openSlide(s,Number(drag.sign));
    });
    on(viewport,'pointercancel',()=>{s.drag=null;});
    on(viewport,'lostpointercapture',()=>{s.drag=null;});
    const pad=s.el.querySelector('.meadow-pad'),knob=pad.firstElementChild;
    function stick(e){
      const r=pad.getBoundingClientRect(),radius=r.width*.36;
      let x=(e.clientX-r.left-r.width*.5)/radius,y=(e.clientY-r.top-r.height*.5)/radius;
      const l=Math.max(1,Math.hypot(x,y));x/=l;y/=l;s.stick={x:Math.abs(x)<.1?0:x,y:Math.abs(y)<.1?0:y};
      knob.style.transform='translate(calc(-50% + '+(x*radius)+'px),calc(-50% + '+(y*radius)+'px))';
    }
    on(pad,'pointerdown',e=>{if(s.touchId!==null)return;e.preventDefault();s.arrival=null;s.touchId=e.pointerId;pad.setPointerCapture(e.pointerId);stick(e);});
    on(pad,'pointermove',e=>{if(e.pointerId===s.touchId)stick(e);});
    for(const type of ['pointerup','pointercancel','lostpointercapture'])on(pad,type,e=>{
      if(e.pointerId===s.touchId){s.touchId=null;s.stick={x:0,y:0};knob.style.removeProperty('transform');}
    });
    on(window,'blur',()=>resetMotion(s));
    on(document,'visibilitychange',()=>{
      if(document.hidden){resetMotion(s);if(s.sound||s.soundPending)setSound(s,false);}
      else if(preference(soundKey,true)&&!s.sound&&!s.soundPending)setSound(s,true);
    });
    on(window,'resize',()=>{
      s.cssW=viewport.clientWidth;s.cssH=viewport.clientHeight;resize(s);
    });
  }
  function graphics(s){
    const original=s.canvas;
    if(gpuSurface){
      original.replaceWith(gpuSurface.canvas);s.canvas=gpuSurface.canvas;s.gpu=gpuSurface.renderer;s.ctx=s.gpu;return;
    }
    const candidate=document.createElement('canvas');candidate.className='meadow-ground';candidate.setAttribute('aria-hidden','true');
    try{
      const renderer=window.ASFCMeadowGraphics?.create(candidate,elevation,positions,
        {sky:new URL('hill-sky.webp',assets).href,grain:new URL('meadow-grain.png',assets).href},()=>{if(live)live.dirty=true;});
      if(renderer){
        original.replaceWith(candidate);s.canvas=candidate;s.gpu=renderer;s.ctx=renderer;gpuSurface={canvas:candidate,renderer};
        candidate.addEventListener('webglcontextlost',event=>{
          event.preventDefault();gpuSurface=null;
          if(!live||live.canvas!==candidate)return;
          const fresh=original.cloneNode(false);candidate.replaceWith(fresh);live.canvas=fresh;live.gpu=null;
          live.ctx=fresh.getContext('2d',{alpha:false,willReadFrequently:true});
          if(live.ctx){ensureWorld();resize(live);}else showMap(live);
        },{once:true});
        return;
      }
    }catch{ /* The same walk is available through the software terrain renderer. */ }
    s.ctx=original.getContext('2d',{alpha:false,willReadFrequently:true});
  }
  function open(scenes,index,onReturn){
    if(live)return;
    const el=document.createElement('dialog');
    el.className='meadow';el.setAttribute('aria-label','Bliss Hill, walkable agency deck');
    el.innerHTML='<div class="meadow-viewport" tabindex="0" aria-label="Walk with W A S D or the arrow keys. Drag to look. Press E to inspect, M for the sign map, J for field notes, or H for controls."><canvas class="meadow-ground" aria-hidden="true"></canvas><div class="meadow-signs" aria-hidden="true"></div></div><span class="meadow-walk-status" data-walk-status role="status" hidden></span><button class="meadow-inspect" data-field-interact hidden><kbd>E</kbd><span>Inspect</span></button><div class="meadow-location"><span>Antisocial Friends Club</span><strong>Bliss Hill</strong></div><div class="meadow-bearing" aria-hidden="true"><i>↑</i><b>N</b></div><div class="meadow-pad" aria-hidden="true"><i class="meadow-knob"></i></div><footer class="meadow-fieldbar"><button class="meadow-read" data-open-slide><i class="meadow-window-icon" aria-hidden="true"></i><span data-open-label></span></button><span class="meadow-current" data-current></span><span class="meadow-help"><span>WASD to walk · Drag to look · Click to inspect</span><em>Thumbpad to walk · Drag to look · Tap to inspect</em></span><button class="meadow-map-toggle" data-map><i aria-hidden="true">▦</i> Sign map</button><button class="meadow-controls-toggle" type="button" data-controls>Controls</button><button class="meadow-audio" data-sound aria-pressed="false" aria-label="Enable hill sound"><i aria-hidden="true">♪</i><span>Sound off</span></button></footer>'+mapMarkup()+controlsMarkup();
    document.body.append(el);el.showModal();
    const viewport=el.querySelector('.meadow-viewport'),canvas=el.querySelector('.meadow-ground');
    const s=live={el,viewport,canvas,scenes,onReturn,ctx:null,still:matchMedia('(prefers-reduced-motion: reduce)').matches||document.body.classList.contains('motion-off'),cssW:viewport.clientWidth,cssH:viewport.clientHeight,
      abort:new AbortController(),controls:el.querySelector('.meadow-controls-dialog'),reverseDrag:preference(dragKey,true),fieldOpen:false,propPrompt:el.querySelector('[data-field-interact]'),map:el.querySelector('.meadow-atlas'),compass:el.querySelector('.meadow-bearing b'),openButton:el.querySelector('[data-open-slide]'),mapOpen:false,
      current:index,aimed:index,player:{},stick:{x:0,y:0},touchId:null,keys:new Set(),lastTime:0,lastRender:0,sound:false,soundPending:false,soundGeneration:0,dirty:true};
    if(preference(soundKey,true))setSound(s,true);
    const layer=el.querySelector('.meadow-signs');
    s.signs=positions.map((_,i)=>makeSign(layer,i));
    s.props=createProps(s,layer);
    if(!s.props.length)fieldInstruments.then(game=>{
      if(game&&live===s){s.props=createProps(s,layer);s.dirty=true;}
    });
    updateDragControl(s);
    graphics(s);collected.add(index);faceSign(s,index,true);wire(s);refreshStatus(s);
    if(s.ctx){
      if(!s.gpu)ensureWorld();resize(s);drawMeadow(s);s.dirty=false;
      viewport.focus({preventScroll:true});s.raf=requestAnimationFrame(frame);
    }else{el.classList.add('no-canvas');showMap(s);}
  }
  function close(s,index){
    if(live!==s)return;live=null;
    if(s.fieldOpen)window.ASFCFieldPuzzle?.close();
    s.soundGeneration++;if(s.sound||s.soundPending)window.ASFCSoundscape?.stop();
    clearTimeout(s.noticeTimer);cancelAnimationFrame(s.raf);s.abort.abort();s.el.close();s.el.remove();s.onReturn(index);
  }
  window.ASFCMeadow=Object.freeze({open,active:()=>!!live});
})();
