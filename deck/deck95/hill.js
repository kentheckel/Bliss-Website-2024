/* Bliss Explorer • original heightfield landscape, pixel art and field guide. */
(() => {
  'use strict';
  const base = document.currentScript?.src || location.href;
  const artURL = new URL('art/bliss.webp', base).href;
  const stops = [
    { id: 'trail', name: 'The trailhead', file: 'field_trip.jpg', x: -9, z: -5, view: [-6, -14], icon: 'photo',
      heading: 'Yes, I went to the hill.',
      copy: 'As a young creator, Kent traveled to the real Windows wallpaper location to film a video for his channel.',
      aside: '“The internet has always felt like home.”', caption: 'From Kent’s camera roll' },
    { id: 'radio', name: 'Listening post', file: 'field_radio.exe', x: 23, z: 55, view: [15, 32], icon: 'radio',
      heading: 'Go where the audience is.',
      copy: 'Welcome to the field desk. Before we pitch a format, we want to know what people clicked, where they stayed, and what they came back for.',
      aside: 'Three questions from the ASFC field notebook', caption: 'Field notes' },
    { id: 'summit', name: 'Summit mailbox', file: 'new_message.eml', x: 36, z: 65, view: [31, 56], icon: 'mail',
      heading: 'You found the outbox.',
      copy: 'You made it all the way out here. Tell Kent the one thing you wish your channel could do. That’s a good place to start a conversation.',
      aside: 'To Kent, Antisocial Friends Club', caption: 'Outgoing mail' }
  ];
  const presets = [
    { name:'Spurs', frequency:'90.5', finding:'40.6M vs. 36.9M', detail:'In a 28-day window in June 2026, the Spurs earned 40.6M YouTube views. The other 29 NBA teams combined earned 36.9M.' },
    { name:'The Late Run', frequency:'96.7', finding:'211M views & plays', detail:'The Late Run reported 211M views and plays across five platforms. A viewer can count more than once in that total.' },
    { name:'KABU', frequency:'104.3', finding:'1 hour → 2M views', detail:'KABU supplied one hour of footage. It became videos that earned 2M YouTube views in two months.' }
  ];
  const route = [[0,-39],[0,-31],[-3,-21],[-5,-13],[-5,-5],[-3,2],[3,8],[11,13],[18,18],[21,23],[20,27],[16,32],[11,35],[9,38],[10,42],[14,46],[21,50],[24,54],[25,59],[28,62],[32,64],[36,65]];
  const clamp = (v,a,b) => Math.max(a, Math.min(v,b));
  const mix = (a,b,v) => a + (b-a)*v;
  const fract = v => v - Math.floor(v);
  const mod = (n,m) => ((n%m)+m)%m;
  const tau = Math.PI*2;
  function random(seed) { let state=seed; return () => ((state = (Math.imul(state,1664525)+1013904223)>>>0)/4294967296); }
  const N=768, offset=384;
  const idx = (x,z) => (clamp(Math.floor(z)+offset,0,N-1)*N + clamp(Math.floor(x)+offset,0,N-1));
  const rgba = (r,g,b) => ((255<<24)|(clamp(b,0,255)<<16)|(clamp(g,0,255)<<8)|clamp(r,0,255))>>>0;
  let world, live, photoURL;
  const collected = new Set();
  function makeTerrain() {
    const heights = new Float32Array(N*N), colors = new Uint8Array(N*N*3), trail = new Uint8Array(N*N);
    const rand=random(6341);
    for(let i=1;i<route.length;i++) {
      const [ax,az] = route[i-1], [bx,bz] = route[i], dx=bx-ax,dz=bz-az,ll=dx*dx+dz*dz;
      for(let z=Math.floor(Math.min(az,bz)-3);z<Math.max(az,bz)+3;z++) for(let x=Math.floor(Math.min(ax,bx)-3);x<Math.max(ax,bx)+3;x++){
        const p=clamp(((x-ax)*dx+(z-az)*dz)/ll,0,1),dist=Math.hypot(x-ax-dx*p,z-az-dz*p),j=idx(x,z);
        const edge=2+0.25*Math.sin(z*1.72+x*.5), track = clamp((edge-dist)*1.8,0,1)*(dist<.37?.49:1);
        trail[j]=Math.max(trail[j],Math.floor(track*234));
      }
    }
    for(let iz=0;iz<N;iz++) for(let ix=0;ix<N;ix++) {
      const x=ix-offset,z=iz-offset,r=Math.hypot(x,z);
      const mound=22*Math.exp(-((x-32)**2/4500+(z-72)**2/2550));
      const waves=3.1*Math.sin(x*.041+z*.014)+2.6*Math.cos(z*.043-x*.011)+1.6*Math.sin(x*.072-z*.04)+.45*Math.cos(z*.099+x*.067);
      const ridge=clamp((r-115)/100,0,1)*(11+7*Math.sin(x*.047+z*.033)+5*Math.cos(z*.056-x*.021)+4*Math.sin(x*.094+z*.073));
      heights[iz*N+ix]=mound+waves*(.58+clamp((r-75)/70,0,1)*.42)+ridge;
    }
    // A small level terrace supports the listening post and its antenna.
    const baseHeight=heights[idx(23,55)];
    for(let z=45;z<=65;z++)for(let x=12;x<=34;x++){
      const blend=clamp((1.2-Math.hypot((x-23)/9,(z-55)/6.8))*2.8,0,1),i=idx(x,z);
      heights[i]=mix(heights[i],baseHeight,blend);
    }
    for(let iz=0;iz<N;iz++) for(let ix=0;ix<N;ix++) {
      const i=iz*N+ix,x=ix-offset,z=iz-offset,h=heights[i];
      const shade=(heights[i+1]??h)-h+.48*((heights[i+N]??h)-h);
      const grass=Math.sin(x*.26+z*.18)*3.7+Math.cos(z*.13-x*.22)*4+Math.sin(z*.071+x*.063)*6+(rand()-.5)*10;
      const warm=clamp(.35+shade*.6+(h-7)*.016,0,1);
      const ridges=clamp((Math.hypot(x,z)-112)/140,0,1);
      let red=43+warm*116+shade*27+grass*1.5, green=119+warm*66+shade*15+grass*.93, blue=18+warm*8-shade*7+grass*.39;
      const shadow = Math.max(0,1-(((x-22)/8)**2+((z-56)/3)**2))*.33 + Math.max(0,1-(((x-41)/7)**2+((z-76)/3.5)**2))*.31;
      red*=1-shadow;green*=1-shadow;blue*=1-shadow*.65;
      colors[i*3]=clamp(mix(red,62+grass*.6,ridges),0,255);
      colors[i*3+1]=clamp(mix(green,102+grass*.4,ridges),0,255);
      colors[i*3+2]=clamp(mix(blue,111+grass*.55,ridges),0,255);
    }
    return {heights,colors,trail,detail:makeGroundTexture(colors)};
  }
  // Paint a high-resolution ground texture ahead of time. The little brush marks,
  // worn wheel ruts and stones stay fixed in the world as the visitor walks.
  function makeGroundTexture(colors) {
    const scale=9,left=-58,back=-53,width=118*scale,height=153*scale;
    const texture=new Uint32Array(width*height),mask=new Uint8Array(width*height);
    const rand=random(90418),tile=128,grain=new Int8Array(tile*tile);
    for(let i=0;i<grain.length;i++)grain[i]=(rand()-.5)*13;
    for(let i=0;i<1950;i++){
      const x=rand()*tile|0,z=rand()*tile|0,len=1+(rand()*6|0),v=4+rand()*19;
      for(let k=0;k<len;k++){const j=((z+k)&127)*tile+((x+(k*.65|0))&127);grain[j]=clamp(grain[j]+v*(1-k/len),-40,40);}
    }
    for(let i=1;i<route.length;i++){
      const [ax,az]=route[i-1],[bx,bz]=route[i],dx=bx-ax,dz=bz-az,ll=dx*dx+dz*dz;
      const x0=Math.max(0,Math.floor((Math.min(ax,bx)-2.4-left)*scale)),x1=Math.min(width-1,Math.ceil((Math.max(ax,bx)+2.4-left)*scale));
      const z0=Math.max(0,Math.floor((Math.min(az,bz)-2.4-back)*scale)),z1=Math.min(height-1,Math.ceil((Math.max(az,bz)+2.4-back)*scale));
      for(let tz=z0;tz<=z1;tz++)for(let tx=x0;tx<=x1;tx++){
        const x=tx/scale+left,z=tz/scale+back,p=clamp(((x-ax)*dx+(z-az)*dz)/ll,0,1);
        const dist=Math.hypot(x-ax-dx*p,z-az-dz*p),widthHere=1.37+.09*Math.sin(x*2.1+z*.88)+.1*Math.sin(z*2.5)+rand()*.15;
        const edge=clamp((widthHere-dist)*3.1,0,1),center=clamp((dist-.08)*2.3,.21,1);
        const scuff=.85+.11*Math.sin(z*1.4+x*.81)+rand()*.14,j=tz*width+tx;
        mask[j]=Math.max(mask[j],Math.round(255*clamp(edge*center*scuff,0,1)));
      }
    }
    for(let iz=0;iz<height;iz++)for(let ix=0;ix<width;ix++){
      const x=ix/scale+left,z=iz/scale+back,wx=Math.floor(x),wz=Math.floor(z),ux=x-wx,uz=z-wz,i=idx(wx,wz)*3;
      const grainValue=grain[(iz&127)*tile+(ix&127)],j=iz*width+ix,t=mask[j]/255;
      const noise=(rand()-.5)*9;
      const furrow=Math.sin(z*.64+x*.7)*1.9+Math.cos(x*2.1-z*.52)*1.2;
      const v=grainValue*.94+noise+furrow;
      const rr=mix(mix(colors[i],colors[i+3],ux),mix(colors[i+N*3],colors[i+N*3+3],ux),uz)+v*1.35;
      const gg=mix(mix(colors[i+1],colors[i+4],ux),mix(colors[i+N*3+1],colors[i+N*3+4],ux),uz)+v*.9;
      const bb=mix(mix(colors[i+2],colors[i+5],ux),mix(colors[i+N*3+2],colors[i+N*3+5],ux),uz)+v*.3;
      const gravel=noise*2+grainValue*.62+furrow*2.25+(rand()<.009?43:0);
      texture[j]=rgba(mix(rr,192+gravel,t),mix(gg,147+gravel*.83,t),mix(bb,86+gravel*.64,t));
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
  function sprite(w,h,artist){
    const canvas=surface(w,h),g=canvas.getContext('2d');
    const rect=(x,y,a,b,color)=>{g.fillStyle=color;g.fillRect(x,y,a,b);};
    const poly=(points,color)=>{g.fillStyle=color;g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();};
    const line=(x,y,a,b,c,width=1)=>{g.strokeStyle=c;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke();};
    const ellipse=(x,y,rx,ry,c)=>{g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,0,0,tau);g.fill();};
    artist({g,rect,poly,line,ellipse});
    const raw=g.getImageData(0,0,w,h);
    return {canvas,w,h,data:new Uint32Array(raw.data.buffer)};
  }
  function tree(seed,type=1) {
    const rand=random(seed);
    return sprite(72,80,({rect,poly,line,ellipse})=>{
      poly([[32,78],[36,59],[31,41],[35,36],[41,55],[39,74],[43,78]],'#61482e');
      line(35,63,19,39,'#473e38',3);line(37,60,53,33,'#4d432e',3);line(37,53,38,34,'#7f6036',2);
      const groups=[[12,37,9],[14,28,10],[22,23,11],[23,17,9],[31,17,13],[42,17,11],[51,22,13],[59,29,11],[62,38,9],[51,40,13],[48,34,12],[35,36,14],[27,42,13],[19,39,10],[31,28,13],[42,29,13]];
      for(const [x,y,r] of groups)ellipse(x,y,r,r*.81,type?'#355426':'#315b40');
      for(const [cx,cy,rr] of groups) {
        const x=cx+rand()*3-1.5,y=cy+rand()*4-2,r=rr*(.88+rand()*.14);
        ellipse(x,y-1,r*.96,r*.76,type?'#487327':'#446f3f');
        ellipse(x-2,y-3,r*.81,r*.6,type?'#6d932a':'#568344');
        for(let i=0;i<28;i++){
          const a=rand()*tau,d=Math.sqrt(rand()),lx=x-2+Math.cos(a)*r*.75*d,ly=y-3+Math.sin(a)*r*.54*d;
          const palette=ly<y-3?['#9fba32','#c7cb43','#86ab2c','#769b29']:['#618329','#718d2b','#547b2b','#72972e'];
          rect(Math.round(lx),Math.round(ly),1+rand()*2.5,1+rand()*2.1,palette[i%4]);
        }
      }
    });
  }
  function makeSprites(){
    const rand=random(941);
    const sign=sprite(76,73,({rect,line,poly,g})=>{
      rect(12,32,6,40,'#574129');rect(14,39,2,32,'#967148');rect(61,31,6,41,'#553e29');rect(63,41,2,31,'#94724b');
      rect(7,9,62,40,'#47392a');rect(9,11,58,35,'#95704c');rect(11,13,54,29,'#dcc99b');
      rect(14,15,26,23,'#fff0bf');rect(16,17,22,16,'#799adb');poly([[16,30],[22,23],[28,27],[31,22],[38,25],[38,33],[16,33]],'#92ac46');rect(18,35,14,1,'#9e7a58');
      g.font='bold 6px monospace';g.fillStyle='#473f38';g.fillText('BLISS',42,21);g.fillText('TRAIL',42,28);rect(43,31,10,1,'#988166');rect(43,34,16,1,'#988166');
      poly([[3,11],[9,5],[64,5],[72,10],[72,13],[4,13]],'#77482b');line(7,7,66,7,'#bd8050',2);rect(7,43,62,3,'#88623d');
    });
    const radio=sprite(145,150,({rect,line,poly,ellipse})=>{
      const x=77;
      for(let y=19;y<103;y+=10){let s=2+(y-19)*.072;line(x-s,y,x+s+1,y+10,'#735351',1.5);line(x+s,y,x-s-1,y+10,'#9a7165',1.4);line(x-s,y,x+s,y,'#655968');}
      line(x,15,x-9,106,'#776779',2);line(x,15,x+9,106,'#7b5c61',2);line(x,15,x-1,95,'#edc2a0',1);
      line(x,15,50,110,'#90969d',1);line(x,15,110,117,'#949094',1);
      rect(x-1,4,2,18,'#675965');poly([[x+1,4],[x+11,6],[x+19,5],[x+11,11],[x+1,12]],'#e3532e');line(x+1,5,x+10,7,'#ffb456');
      ellipse(x,19,3,2,'#fb5831');ellipse(x-1,18,1,1,'#ffe69a');
      poly([[36,106],[80,103],[108,112],[108,139],[83,146],[36,138]],'#c8ad72');
      poly([[35,104],[79,100],[89,110],[88,144],[35,137]],'#e7d4a3');
      poly([[88,110],[110,106],[110,139],[88,145]],'#aa8a65');
      poly([[29,105],[40,94],[80,90],[94,103],[89,112],[37,110]],'#a44f32');
      poly([[40,94],[80,90],[106,97],[114,108],[91,112],[80,100],[36,105]],'#a95a36');
      for(let i=0;i<11;i++)line(42+i*4,94-i*.35,35+i*4.5,104-i*.15,'#d18b54');
      line(34,107,89,113,'#774d40',2);line(90,111,113,107,'#744e3e',2);
      rect(43,114,11,10,'#5f616a');rect(44,115,4,8,'#9cbbcc');rect(49,115,4,8,'#839da9');
      rect(61,117,13,23,'#795c46');rect(63,119,9,17,'#926749');rect(70,128,2,2,'#f7dc83');
      rect(95,117,8,8,'#726d6c');rect(96,118,5,5,'#9fa9a5');line(35,137,87,145,'#857a5a',2);
      rect(55,112,20,3,'#ebe1bf');
      rect(30,132,3,9,'#644e36');rect(28,130,11,4,'#b48b55');
    });
    const box=sprite(50,62,({g,rect,poly,line,ellipse})=>{
      poly([[23,34],[28,33],[28,60],[26,61],[23,61]],'#80583b');rect(24,38,2,21,'#be9562');
      rect(16,32,20,4,'#746248');
      poly([[9,16],[16,11],[35,11],[40,15],[40,29],[34,32],[11,31]],'#ab763b');
      poly([[12,14],[16,11],[35,11],[40,15],[20,18]],'#ffdf79');
      poly([[20,17],[40,14],[40,28],[20,32]],'#e7b74f');
      ellipse(15,19,6,8,'#b88a4f');rect(9,18,12,13,'#ad7e43');line(10,22,19,22,'#514944',2);
      line(22,19,38,17,'#fbe19a');rect(28,6,2,18,'#a34d37');rect(29,5,9,5,'#e84328');rect(28,23,3,2,'#fff4c0');
      g.fillStyle='#745c36';g.font='bold 5px monospace';g.fillText('POST',22,28);
    });
    const smallsign=sprite(25,28,({rect,poly})=>{rect(11,5,3,22,'#8f6b46');poly([[3,5],[18,5],[23,10],[18,14],[3,14]],'#e7c98d');rect(5,8,10,2,'#756345');});
    const clumps=Array.from({length:7},(_,k)=>sprite(20,15,({line,rect})=>{for(let i=0;i<10;i++){const x=2+rand()*16,y=2+rand()*10;line(10+(x-10)*.4,14,x,y,['#63952e','#98b740','#b9cb4a','#528631'][i%4]);if(k%3===0&&i%4===0)rect(x,y,2,1,'#ffe28e');}}));
    return {sign,radio,box,smallsign,trees:[tree(18),tree(115),tree(47,0)],clumps};
  }
  function makeObjects(s) {
    const things=[],rand=random(412);
    function place(x,z,h,img){things.push({x,z,h,img,y:ground(x,z)});}
    place(stops[0].x,stops[0].z,4.4,s.sign);place(stops[1].x,stops[1].z,15.8,s.radio);place(stops[2].x,stops[2].z,3.6,s.box);
    place(37,57,11.8,s.trees[0]);place(11,11,2,s.smallsign);place(15,47,1.5,s.smallsign);
    for(let k=0;k<510;k++){const a=rand()*tau,r=67+rand()*155,x=Math.cos(a)*r,z=Math.sin(a)*r;if(x>-20&&x<80&&z>5&&z<103)continue;place(x,z,3+rand()*7,s.trees[k%3]);}
    for(let k=0;k<2000;k++){const x=rand()*122-58,z=rand()*154-48;if(world.trail[idx(x,z)]>30)continue;place(x,z,.15+rand()*.45,s.clumps[k%7]);}
    return things;
  }
  function makeSky() {
    const w=1440,h=260,sky=surface(w,h),g=sky.getContext('2d'),rand=random(286);
    const grad=g.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#1327aa');grad.addColorStop(.38,'#285bee');grad.addColorStop(.8,'#85b2fc');grad.addColorStop(1,'#d2d8f0');g.fillStyle=grad;g.fillRect(0,0,w,h);
    for(let layer=0;layer<3;layer++) for(let n=0;n<18;n++){
      const cx=rand()*w,cy=142+rand()*80-layer*28,scale=2+rand()*4+layer*3;
      for(let p=0;p<17;p++){
        const a=rand()*tau,d=Math.sqrt(rand()),x=cx+Math.cos(a)*scale*d*5,y=cy+Math.sin(a)*scale*d*1.7;
        const r=scale*(.6+rand()*1.3);
        const cg=g.createRadialGradient(x-r*.28,y-r*.42,r*.1,x,y,r);
        cg.addColorStop(0,'#fff2d6');cg.addColorStop(.48,'#ece6ec');cg.addColorStop(.83,'#c4ccf1');cg.addColorStop(1,'rgba(175,188,241,0)');
        g.fillStyle=cg;g.fillRect(x-r,y-r,r*2,r*2);
      }
    }
    const skyImage = new Image();
    skyImage.onload=()=>{
      /* Reproject the wallpaper's sky into a continuous cylindrical panorama.
         Below its clouds we grade into atmospheric haze so its ground never repeats. */
      const tmp=surface(720,240),t=tmp.getContext('2d'),sw=skyImage.naturalWidth,sh=skyImage.naturalHeight;
      const atlas=surface(720,420),ag=atlas.getContext('2d');
      ag.drawImage(skyImage,0,0,720,420);
      /* Paint out the two foreground silhouettes before the sky wraps around
         the viewer. Each scanline borrows the cloud colour from either side. */
      const skyPixels=ag.getImageData(0,0,720,228),data=skyPixels.data;
      function blendSky(l,r,y0,y1){
        for(let y=y0;y<y1;y++)for(let x=l;x<=r;x++){
          const t=(x-l)/(r-l),j=(y*720+x)*4,a=(y*720+l-1)*4,b=(y*720+r+1)*4;
          for(let c=0;c<3;c++)data[j+c]=mix(data[a+c],data[b+c],t);
        }
      }
      blendSky(510,536,148,167);blendSky(508,524,166,227);blendSky(556,625,189,227);
      ag.putImageData(skyPixels,0,0);
      t.drawImage(atlas,0,0,720,222,0,0,720,240);
      const fade=t.createLinearGradient(0,184,0,240);
      fade.addColorStop(0,'rgba(187,201,249,0)');fade.addColorStop(.6,'rgba(179,194,247,.38)');fade.addColorStop(1,'#bfcdf6');
      t.fillStyle=fade;t.fillRect(0,184,720,56);
      const pane=360;
      for(let j=0;j<4;j++) {
        g.save();g.translate(j*pane,0);if(j%2){g.translate(pane,0);g.scale(-1,1);}
        const src=[0,720];
        g.drawImage(tmp,src[0],0,src[1],240,0,0,pane,h);g.restore();
      }
      if(live)live.dirty=true;
    };
    skyImage.src=artURL;
    return sky;
  }
  function ensureWorld() {
    if(world)return;
    world=makeTerrain();world.sprites=makeSprites();world.objects=makeObjects(world.sprites);world.sky=makeSky();
  }
  const collisionBounds={xMin:-78,xMax:88,zMin:-55,zMax:123};
  function render(s) {
    const {ctx,canvas,player}=s, w=canvas.width,h=canvas.height,cos=Math.cos(player.yaw),sin=Math.sin(player.yaw);
    if(!ctx||w<1||h<1)return;
    const fov=Math.min(1.42,Math.max(.77,w/h*.79)),focal=w/(2*Math.tan(fov/2)),horizon=h*.445+player.pitch*focal;
    const eye=ground(player.x,player.z)+2.45, sky=world.sky;
    const panW=fov/tau*sky.width,panX=mod(((player.yaw+.11)/tau)*sky.width+180-panW*.5,sky.width);
    const skyHeight=Math.max(h*.56,Math.min(h*.88,focal*.8)),skyTop=horizon-skyHeight+1;
    ctx.imageSmoothingEnabled=true;
    ctx.fillStyle='#152bbd';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#bdcdf2';ctx.fillRect(0,Math.max(0,horizon),w,h);
    if(panX+panW<=sky.width){ctx.drawImage(sky,panX,0,panW,sky.height,0,skyTop,w,skyHeight);}
    else{const a=sky.width-panX,cut=w*a/panW;ctx.drawImage(sky,panX,0,a,sky.height,0,skyTop,cut,skyHeight);ctx.drawImage(sky,0,0,panW-a,sky.height,cut,skyTop,w-cut,skyHeight);}
    const pic=ctx.getImageData(0,0,w,h),pix=new Uint32Array(pic.data.buffer);
    const {horiz,depth}=s;horiz.fill(h);depth.fill(1e4);
    const detail=world.detail,previous=s.previous||(s.previous=new Float32Array(w));previous.fill(.55);
    const heights=world.heights,cols=world.colors,far=290,half=w*.5,originX=player.x+offset,originZ=player.z+offset;
    for(let d=.72;d<far;d+=.18+d*.022) {
      const scale=focal/d,df=d/focal,dx=cos*df,dz=-sin*df;
      let wx=originX+sin*d-dx*half,wz=originZ+cos*d-dz*half;
      const fog=Math.min(.9,Math.max(0,(d-35)/(far-35))**.85*.88),inv=1-fog;
      const hazeR=151*fog,hazeG=172*fog,hazeB=227*fog;
      const lod=d<24?0:d<48?1:d<83?2:d<145?3:4,mip=detail.mips[lod];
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
        for(let y=top,at=top*w+x;y<bottom;y++,at+=w,distance-=step){
          let color=farColor;
          const u=((player.x+rayX*distance-detail.left)*detail.scale)|0,v=((player.z+rayZ*distance-detail.back)*detail.scale)|0;
          if(u>=0&&v>=0&&u<detail.width&&v<detail.height){
            const base=mip.texture[Math.min(v>>lod,mip.height-1)*mip.width+Math.min(u>>lod,mip.width-1)];
            color=fog>.025?rgba((base&255)*inv+hazeR,((base>>>8)&255)*inv+hazeG,((base>>>16)&255)*inv+hazeB):base;
          }
          pix[at]=color;depth[at]=distance;
        }
        previous[x]=d;
        horiz[x]=top;
      }
    }
    const visible=[];
    for(const o of world.objects) {
      const ax=o.x-player.x,az=o.z-player.z,d=ax*sin+az*cos;
      if(d<.7||d>200)continue;
      const side=ax*cos-az*sin;
      if(Math.abs(side)>d*Math.tan(fov*.5)+o.h)continue;
      const scale=focal/d,sh=o.h*scale,sw=sh*o.img.w/o.img.h,center=half+side*scale,foot=horizon-(o.y-eye)*scale;
      if(sh<.8||foot<0||foot-sh>h)continue;
      visible.push({d,sh,sw,x:center-sw*.5,y:foot-sh,img:o.img});
    }
    visible.sort((a,b)=>b.d-a.d);
    for(const o of visible) {
      const x0=Math.max(0,Math.ceil(o.x)),x1=Math.min(w,Math.ceil(o.x+o.sw)),y0=Math.max(0,Math.ceil(o.y)),y1=Math.min(h,Math.ceil(o.y+o.sh));
      const img=o.img,xd=img.w/o.sw,yd=img.h/o.sh;
      const haze=clamp((o.d-38)/215,0,.7);
      for(let y=y0;y<y1;y++){
        const row=Math.min(img.h-1,Math.floor((y-o.y)*yd))*img.w;
        for(let x=x0;x<x1;x++){
          const at=y*w+x;if(depth[at]<o.d-.45)continue;
          const c=img.data[row+Math.min(img.w-1,Math.floor((x-o.x)*xd))];if((c>>>24)<120)continue;
          pix[at]=haze>.045?rgba(mix(c&255,150,haze),mix((c>>>8)&255,173,haze),mix((c>>>16)&255,224,haze)):c;
        }
      }
    }
    ctx.putImageData(pic,0,0);
    s.frameImage=pic;s.projection={sin,cos,focal,horizon,eye,w,h};
  }
  function birds(s,now){
    if(!s.frameImage||s.still)return;
    const {sin,cos,focal,horizon,eye,w,h}=s.projection,t=now/1000;
    s.ctx.putImageData(s.frameImage,0,0);
    for(let i=0;i<3;i++){
      const wx=-14+Math.sin(t*.082)*42-i*2.1,wz=88+Math.cos(t*.082)*9+i*1.8,wy=33+Math.sin(t*.41+i*.36)*.9+i*.42;
      const x=wx-s.player.x,z=wz-s.player.z,d=x*sin+z*cos;if(d<8)continue;
      const px=Math.round(w*.5+(x*cos-z*sin)*focal/d),py=Math.round(horizon-(wy-eye)*focal/d);
      if(px<4||py<3||px>=w-4||py>=h-3||s.depth[py*w+px]<d-.4)continue;
      const wing=Math.sin(t*4.5+i)>.05?-1:0,span=d>100?1:2;
      s.ctx.fillStyle=d>92?'#6e779b':'#5e6478';
      s.ctx.fillRect(px,py,1,1);s.ctx.fillRect(px-span,py+wing,span,1);s.ctx.fillRect(px+1,py+wing,span,1);
    }
  }
  function resize(s){
    if(!s.ctx)return;
    const r=s.canvas.getBoundingClientRect(),cssW=Math.max(1,r.width),cssH=Math.max(1,r.height);
    const ratio=cssW/cssH,wide=ratio>1.1;
    const density=Math.min(1,Math.min(wide?640:420,cssW)/(cssW),(wide?350:460)/cssH);
    const w=Math.max(1,Math.round(cssW*density)),h=Math.max(1,Math.round(cssH*density));
    if(w!==s.canvas.width||h!==s.canvas.height||!s.horiz) {
      s.canvas.width=w;s.canvas.height=h;s.horiz=new Uint16Array(w);s.depth=new Float32Array(w*h);s.previous=new Float32Array(w);
    }
    s.dirty=true;
  }
  function miniMap(canvas,p,large=false) {
    if(!canvas)return;
    const g=canvas.getContext('2d');if(!g)return;
    const w=canvas.width,h=canvas.height;
    const sx=x=>(x+28)/89*w,sz=z=>h-(z+48)/140*h;
    g.fillStyle='#263e39';g.fillRect(0,0,w,h);
    g.lineWidth=1;
    for(let i=0;i<15;i++){
      g.strokeStyle=i%4===0?'#597457':'#3f5b48';g.beginPath();
      for(let j=0;j<=35;j++){const x=j/35*w,y=i*h/13+Math.sin(j*.18+i*.64)*h*.09+Math.cos(j*.33+i*.44)*h*.048;if(j)g.lineTo(x,y);else g.moveTo(x,y);}
      g.stroke();
    }
    g.strokeStyle='#efcc7e';g.lineWidth=large?2.3:1.4;g.beginPath();
    route.forEach(([x,z],i)=>i?g.lineTo(sx(x),sz(z)):g.moveTo(sx(x),sz(z)));g.stroke();
    stops.forEach((stop,i)=>{const x=sx(stop.x),y=sz(stop.z);
      g.fillStyle=collected.has(stop.id)?'#efbd59':'#eee3c8';g.strokeStyle='#21362f';g.lineWidth=2;
      g.beginPath();g.arc(x,y,large?8:3.5,0,tau);g.fill();g.stroke();
      if(large){g.font='bold 10px monospace';g.textAlign='center';g.fillStyle='#24382d';g.fillText(String(i+1),x,y+3);}
    });
    g.save();g.translate(clamp(sx(p.x),3,w-3),clamp(sz(p.z),3,h-3));g.rotate(p.yaw);
    g.fillStyle='#ff6444';g.strokeStyle='#fff5ce';g.lineWidth=1;g.beginPath();g.moveTo(0,-7);g.lineTo(4,4);g.lineTo(0,2);g.lineTo(-4,4);g.closePath();g.fill();g.stroke();g.restore();
  }
  function closest(p){return stops.map(stop=>({stop,dist:Math.hypot(p.x-stop.x,p.z-stop.z)})).sort((a,b)=>a.dist-b.dist)[0];}
  function refreshHUD(s){
    const {stop,dist}=closest(s.player),near=dist<10;
    s.near=near?stop:null;
    const prompt=s.el.querySelector('[data-bl-near]');
    prompt.hidden=!near||!!s.panel;
    if(near){prompt.querySelector('span').textContent=stop.name;prompt.setAttribute('aria-label','Inspect '+stop.name);}
    const heading=mod(Math.round(s.player.yaw/(Math.PI/4)),8);
    s.el.querySelector('[data-bl-direction]').textContent=['N','NE','E','SE','S','SW','W','NW'][heading];
    s.el.querySelector('[data-bl-count]').textContent=collected.size+' / 3';
    miniMap(s.el.querySelector('[data-bl-map]'),s.player);
  }
  function frame(now) {
    const s=live;if(!s)return;
    const dt=Math.min(.05,(now-s.time)/1000||0);s.time=now;
    const p=s.player,keys=s.keys;
    if(!s.panel&&s.ctx){
      let forward=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-s.stick.y;
      let side=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0)+s.stick.x;
      const turn=(keys.has('ArrowRight')?1:0)-(keys.has('ArrowLeft')?1:0);
      if(turn){p.yaw+=turn*dt*1.7;s.dirty=true;}
      updateSteps(s,!!(forward||side));
      if(forward||side){
        const len=Math.max(1,Math.hypot(forward,side));forward/=len;side/=len;
        const travel=(keys.has('ShiftLeft')||keys.has('ShiftRight')?14:8.5)*dt,sn=Math.sin(p.yaw),cs=Math.cos(p.yaw);
        p.x=clamp(p.x+(sn*forward+cs*side)*travel,collisionBounds.xMin,collisionBounds.xMax);
        p.z=clamp(p.z+(cs*forward-sn*side)*travel,collisionBounds.zMin,collisionBounds.zMax);
        s.dirty=true;
      }
    }
    if(s.dirty&&now-s.lastRender>=28){
      render(s);refreshHUD(s);s.dirty=false;s.lastRender=now;
    }
    if(!s.panel&&!document.hidden&&now-s.lastBirds>=135){birds(s,now);s.lastBirds=now;}
    s.raf=requestAnimationFrame(frame);
  }
  const controls = '<span class="bliss95-key">W A S D</span> Walk <span class="bliss95-divider">·</span> Drag to look <span class="bliss95-divider">·</span> <span class="bliss95-key">E</span> Inspect';
  function panelShell(s,title,html) {
    updateSteps(s,false);s.keys.clear();resetStick(s);s.lookId=null;
    const dialog=s.el.querySelector('[data-bl-panel]');
    dialog.innerHTML='<div class="bliss95-window"><div class="bliss95-caption"><span>'+title+'</span><button type="button" data-bl-action="dismiss" aria-label="Close field window">×</button></div>'+html+'</div>';
    dialog.hidden=false;s.el.classList.add('bliss95-panel-open');
    s.el.querySelector('[data-bl-near]').hidden=true;
    dialog.querySelector('[data-bl-action="dismiss"]').focus({preventScroll:true});
  }
  function showGuide(s) {
    s.panel='guide';
    const rows=stops.map((stop,i)=>'<button type="button" class="bliss95-stop" data-bl-visit="'+i+'"><b>0'+(i+1)+'</b><span><strong>'+stop.name+'</strong><small>'+stop.file+'</small></span><span class="bliss95-stop-end">'+(collected.has(stop.id)?'Revisit':'Visit')+' ›</span></button>').join('');
    panelShell(s,'FIELDGUIDE.HLP','<div class="bliss95-sheet"><div class="bliss95-sheet-head"><div class="bliss95-folder" aria-hidden="true"></div><div><p>Wallpaper Explorer</p><h2>Field guide</h2></div></div><div class="bliss95-guide-body"><canvas class="bliss95-atlas" data-bl-atlas width="180" height="210" aria-label="Trail map"></canvas><div><p class="bliss95-guide-copy">'+(s.ctx?'Walk the trail or jump directly to a landmark.':'Open a landmark to explore its field file.')+'</p><div class="bliss95-stop-list">'+rows+'</div></div></div><div class="bliss95-actions"><span>'+collected.size+' of 3 files opened</span>'+(collected.size===3?'<button data-bl-action="postcard" type="button">Save postcard</button>':'')+'<button type="button" data-bl-action="dismiss">Back to trail</button></div></div>');
    miniMap(s.el.querySelector('[data-bl-atlas]'),s.player,true);
  }
  function receiver() {
    return '<div class="bliss95-receiver"><div class="bliss95-radio-label"><b>ASFC FIELD RADIO</b><span>ARCHIVE PRESETS</span></div><div class="bliss95-tuner"><div class="bliss95-frequency"><strong data-bl-frequency>90.5</strong> FM</div><div class="bliss95-scale" aria-hidden="true"><i data-bl-needle></i><span>88</span><span>98</span><span>108</span></div></div><div class="bliss95-presets" role="group" aria-label="Archive radio presets">'+presets.map((p,i)=>'<button type="button" data-bl-preset="'+i+'" aria-pressed="'+(i===0)+'"><small>0'+(i+1)+'</small>'+p.name+'</button>').join('')+'</div></div><div class="bliss95-signal" aria-live="polite" aria-atomic="true"><strong data-bl-finding></strong><p data-bl-insight></p></div>';
  }
  function tune(s,preset,play=false) {
    if(s.panel!=='radio'||!presets[preset])return;
    const p=presets[preset],panel=s.el.querySelector('[data-bl-panel]');
    if(play&&s.tuned!==preset&&s.sound){
      const audio=window.ASFCSoundscape;if(audio?.tune)audio.tune();else audio?.discovery();
    }
    s.tuned=preset;
    panel.querySelector('[data-bl-frequency]').textContent=p.frequency;
    panel.querySelector('[data-bl-needle]').style.left=((Number(p.frequency)-88)/20*100)+'%';
    panel.querySelector('[data-bl-finding]').textContent=p.finding;
    panel.querySelector('[data-bl-insight]').textContent=p.detail;
    panel.querySelectorAll('[data-bl-preset]').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===preset)));
  }
  function showStop(s,stop,jump) {
    if(jump){
      [s.player.x,s.player.z]=stop.view;
      s.player.yaw=Math.atan2(stop.x-s.player.x,stop.z-s.player.z);
      s.player.pitch=stop.id==='radio'?.21:.075;s.dirty=true;
    }
    if(!collected.has(stop.id)&&s.sound)window.ASFCSoundscape?.discovery();
    collected.add(stop.id);s.panel=stop.id;
    const discovery=stop.id==='trail'?
      '<figure class="bliss95-photo"><img src="'+photoURL+'" alt="Kent at the location of the Windows Bliss wallpaper"><figcaption>'+stop.caption+'</figcaption></figure>':
      stop.id==='radio'?receiver():
      '<div class="bliss95-address"><span>TO</span> Kent at Antisocial Friends Club<br><span>RE</span> A channel worth coming back to</div>';
    const mainAction=stop.id==='summit'?'<button class="bliss95-primary-action" data-bl-action="contact" type="button">Contact Kent</button>':'';
    const finalAction=collected.size===3?'<button data-bl-action="postcard" type="button">Save postcard</button>':'';
    panelShell(s,stop.file,'<div class="bliss95-sheet"><div class="bliss95-location">'+stop.name+'</div><h2>'+(stop.id==='radio'?'Tune the field radio.':stop.heading)+'</h2>'+(stop.id==='radio'?'<p class="bliss95-radio-intro">What earned the click? Tune to a case from our field desk.</p>':'')+discovery+(stop.id==='radio'?'':'<p class="bliss95-copy">'+stop.copy+'</p>')+(stop.id==='trail'?'<p class="bliss95-quote">'+stop.aside+'</p>':'')+'<div class="bliss95-actions"><button data-bl-action="guide" type="button">Field guide</button>'+finalAction+mainAction+'<button data-bl-action="dismiss" type="button">Back to trail</button></div></div>');
    if(stop.id==='radio')tune(s,s.tuned??0);
    s.el.querySelector('[data-bl-count]').textContent=collected.size+' / 3';
    const photo=s.el.querySelector('.bliss95-photo img');if(photo)photo.addEventListener('error',()=>photo.closest('figure').hidden=true,{once:true});
  }
  function dismiss(s) {
    s.panel=null;s.el.querySelector('[data-bl-panel]').hidden=true;s.el.classList.remove('bliss95-panel-open');s.canvas.focus({preventScroll:true});refreshHUD(s);s.dirty=true;
  }
  function postcard(s) {
    if(s.dirty&&s.ctx)render(s);
    const canvas=surface(1000,700),g=canvas.getContext('2d');
    if(!g){const photo=document.createElement('a');photo.href=artURL;photo.download='ASFC-Bliss-Hill.webp';photo.click();return;}
    g.fillStyle='#f8edcc';g.fillRect(0,0,1000,700);
    g.fillStyle='#34473a';g.fillRect(27,27,946,499);
    const source=s.canvas.width&&s.ctx?s.canvas:world?.sky;
    if(!source)return;
    const targetRatio=936/489,srcRatio=source.width/source.height;
    const sw=srcRatio>targetRatio?source.height*targetRatio:source.width,sh=sw/targetRatio;
    g.imageSmoothingEnabled=false;g.drawImage(source,(source.width-sw)/2,(source.height-sh)/2,sw,sh,32,32,936,489);
    g.fillStyle='#263c35';g.font='bold 53px Georgia,serif';g.fillText('Greetings from Bliss Hill',40,601);
    g.fillStyle='#554c3a';g.font='19px monospace';g.fillText('ANTISOCIAL FRIENDS CLUB  /  ALL THREE LANDMARKS VISITED',41,654);
    g.save();g.translate(889,593);g.rotate(-.08);g.strokeStyle='#a14d35';g.lineWidth=3;g.strokeRect(-53,-43,106,86);g.strokeRect(-48,-38,96,76);g.fillStyle='#a14d35';g.textAlign='center';g.font='bold 23px monospace';g.fillText('ASFC',0,-4);g.font='13px monospace';g.fillText('FIELD TRIP',0,16);g.restore();
    canvas.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='ASFC-Bliss-Hill-Postcard.png';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);},'image/png');
  }
  function resetStick(s){
    s.stick={x:0,y:0};s.stickId=null;s.el.querySelector('[data-bl-knob]')?.style.setProperty('transform','translate(-50%, -50%)');
  }
  function updateSteps(s,moving){
    if(s.moving===moving)return;s.moving=moving;
    if(s.sound)window.ASFCSoundscape?.setMoving(moving);
  }
  function stopSound(s){
    s.sound=false;s.soundTicket=(s.soundTicket||0)+1;window.ASFCSoundscape?.stop();
    const b=s.el.querySelector('[data-bl-action="sound"]');
    if(b){b.setAttribute('aria-pressed','false');b.textContent='Sound off';}
  }
  async function toggleSound(s){
    if(s.sound||s.soundLoading){s.soundLoading=false;stopSound(s);return;}
    const api=window.ASFCSoundscape;
    if(!api)return;
    s.soundLoading=true;const ticket=(s.soundTicket||0)+1;s.soundTicket=ticket;
    let enabled=false;try{enabled=await api.start();}catch{}
    if(s.soundTicket!==ticket||live!==s)return;
    s.soundLoading=false;s.sound=!!enabled;
    const b=s.el.querySelector('[data-bl-action="sound"]');b.setAttribute('aria-pressed',String(s.sound));b.textContent=s.sound?'Sound on':'Sound off';
    if(s.sound)api.setMoving(!!s.moving);
  }
  function handleAction(s,event){
    const preset=event.target.closest('[data-bl-preset]');if(preset){tune(s,Number(preset.dataset.blPreset),true);return;}
    const visit=event.target.closest('[data-bl-visit]');if(visit){showStop(s,stops[Number(visit.dataset.blVisit)],true);return;}
    const button=event.target.closest('[data-bl-action]');if(!button)return;
    switch(button.dataset.blAction){
      case 'exit': shut('exit');break;
      case 'sound': toggleSound(s);break;
      case 'contact': shut('contact');break;
      case 'guide': showGuide(s);break;
      case 'dismiss': dismiss(s);break;
      case 'inspect': if(s.near)showStop(s,s.near,false);break;
      case 'postcard': postcard(s);break;
    }
  }
  function wire(s) {
    const on=(el,type,fn,options={})=>el.addEventListener(type,fn,{...options,signal:s.abort.signal});
    on(s.el,'cancel',event=>{event.preventDefault();if(s.panel)dismiss(s);else shut('exit');});
    on(s.el,'click',event=>handleAction(s,event));
    const movement=new Set(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight']);
    on(s.el,'keydown',event=>{
      if(event.metaKey||event.ctrlKey||event.altKey)return;
      event.stopPropagation();
      if(event.code==='Escape') {event.preventDefault();if(s.panel)dismiss(s);else shut('exit');return;}
      if(event.code==='Tab'&&s.panel){
        const buttons=[...s.el.querySelector('[data-bl-panel]').querySelectorAll('button:not([hidden])')],first=buttons[0],last=buttons.at(-1);
        if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
        else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}return;
      }
      if(event.code==='Tab')return;
      if(s.panel==='radio'){
        if(['Digit1','Digit2','Digit3'].includes(event.code)){event.preventDefault();tune(s,Number(event.code.at(-1))-1,true);return;}
        if(event.target.hasAttribute('data-bl-preset')&&['ArrowLeft','ArrowRight'].includes(event.code)){
          event.preventDefault();const preset=mod(s.tuned+(event.code==='ArrowRight'?1:-1),3);
          tune(s,preset,true);s.el.querySelector('[data-bl-preset="'+preset+'"]').focus();return;
        }
      }
      if(s.panel)return;
      if(event.code==='KeyM'||event.code==='KeyH'){event.preventDefault();if(!event.repeat)showGuide(s);return;}
      if((event.code==='KeyE'||event.code==='Enter'&&event.target===s.canvas)&&s.near){event.preventDefault();if(!event.repeat)showStop(s,s.near,false);return;}
      if(movement.has(event.code)){event.preventDefault();s.keys.add(event.code);}
    });
    on(s.el,'keyup',event=>{event.stopPropagation();s.keys.delete(event.code);});
    const stopMotion=()=>{s.keys.clear();s.lookId=null;resetStick(s);updateSteps(s,false);};
    on(window,'blur',stopMotion);on(document,'visibilitychange',()=>{if(document.hidden){stopMotion();s.soundLoading=false;stopSound(s);}});
    on(window,'resize',()=>resize(s));
    const stickEl=s.el.querySelector('[data-bl-stick]'),knob=s.el.querySelector('[data-bl-knob]');
    function stickMove(e){
      if(e.pointerId!==s.stickId)return;
      const b=stickEl.getBoundingClientRect(),radius=b.width*.36;
      let x=(e.clientX-b.left-b.width*.5)/radius,y=(e.clientY-b.top-b.height*.5)/radius;
      const l=Math.max(1,Math.hypot(x,y));x/=l;y/=l;s.stick={x:Math.abs(x)<.12?0:x,y:Math.abs(y)<.12?0:y};
      knob.style.transform='translate(calc(-50% + '+Math.round(x*radius)+'px), calc(-50% + '+Math.round(y*radius)+'px))';
    }
    on(stickEl,'pointerdown',e=>{if(s.stickId!==null)return;e.preventDefault();s.stickId=e.pointerId;stickEl.setPointerCapture(e.pointerId);stickMove(e);});
    on(stickEl,'pointermove',stickMove);
    for(const type of ['pointerup','pointercancel','lostpointercapture'])on(stickEl,type,e=>{if(e.pointerId===s.stickId)resetStick(s);});
    on(s.canvas,'pointerdown',e=>{
      if(s.lookId!==null||e.button!==0)return;
      s.lookId=e.pointerId;s.lookX=e.clientX;s.lookY=e.clientY;s.canvas.setPointerCapture(e.pointerId);s.canvas.classList.add('bliss95-drag');s.canvas.focus({preventScroll:true});
    });
    on(s.canvas,'pointermove',e=>{
      if(e.pointerId!==s.lookId||s.panel)return;
      const dx=e.clientX-s.lookX,dy=e.clientY-s.lookY;s.lookX=e.clientX;s.lookY=e.clientY;
      const b=s.canvas.getBoundingClientRect();s.player.yaw+=dx/Math.max(320,b.width)*2.65;
      s.player.pitch=clamp(s.player.pitch-dy/Math.max(320,b.height)*.8,-.31,.52);s.dirty=true;
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])on(s.canvas,type,e=>{
      if(s.lookId!==e.pointerId)return;s.lookId=null;s.canvas.classList.remove('bliss95-drag');
    });
  }
  function open(options={}) {
    if(live)return;
    photoURL=options.photoURL||'/deck/assets/images/bliss.webp';
    const el=document.createElement('dialog'),prev=document.activeElement;
    el.className='bliss95';el.setAttribute('aria-label','Bliss Hill wallpaper explorer');el.style.setProperty('--bliss95-art','url("'+artURL+'")');
    el.innerHTML='<canvas class="bliss95-scene" data-bl-scene tabindex="0" aria-label="Walk through Bliss Hill with W A S D or the arrow keys. Use M to open the field guide and E to inspect."></canvas><div class="bliss95-head"><div class="bliss95-app"><i class="bliss95-monitor" aria-hidden="true"></i><span>Bliss Explorer</span></div><div class="bliss95-top-actions"><button class="bliss95-exit bliss95-sound" data-bl-action="sound" aria-pressed="false" type="button">Sound off</button><button class="bliss95-exit" data-bl-action="exit" type="button"><span aria-hidden="true">×</span> Return to deck</button></div></div><div class="bliss95-place"><span>Antisocial Friends Club</span><strong>Bliss Hill</strong></div><button class="bliss95-near" data-bl-near hidden type="button" data-bl-action="inspect"><kbd>E</kbd> Open <span></span></button><div class="bliss95-navigator"><button type="button" data-bl-action="guide" class="bliss95-map-button"><canvas aria-hidden="true" data-bl-map width="115" height="80"></canvas><span>Field guide <b data-bl-count>0 / 3</b></span></button><span class="bliss95-compass" data-bl-direction aria-label="Heading">N</span></div><div class="bliss95-controls"><span class="bliss95-desktop-keys">'+controls+'</span><span class="bliss95-touch-keys">Thumbpad to walk · drag the view to look</span></div><div class="bliss95-stick" data-bl-stick aria-hidden="true"><span data-bl-knob></span></div><section class="bliss95-modal" data-bl-panel role="region" aria-label="Field window" hidden></section>';
    document.body.append(el);if(el.showModal)el.showModal();else el.setAttribute('open','');
    const canvas=el.querySelector('[data-bl-scene]'),savedOverflow=document.body.style.overflow;
    document.body.style.overflow='hidden';
    const s=live={el,canvas,ctx:canvas.getContext('2d',{alpha:false,willReadFrequently:true}),prev,savedOverflow,options,keys:new Set(),stick:{x:0,y:0},stickId:null,lookId:null,abort:new AbortController(),player:{x:0,z:-32,yaw:.04,pitch:.19},dirty:true,time:0,lastRender:0,lastBirds:0,still:document.body.classList.contains('motion-off')||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,near:null,panel:null};
    wire(s);canvas.focus({preventScroll:true});
    if(s.ctx){
      ensureWorld();resize(s);s.raf=requestAnimationFrame(frame);
    } else {el.classList.add('bliss95-fallback');showGuide(s);}
  }
  function shut(kind) {
    const s=live;if(!s)return;live=null;
    if(s.sound||s.soundLoading)stopSound(s);
    cancelAnimationFrame(s.raf);s.abort.abort();s.el.close?.();s.el.remove();document.body.style.overflow=s.savedOverflow;
    if(s.prev?.isConnected)s.prev.focus({preventScroll:true});
    if(kind==='contact'&&typeof s.options.onContact==='function')s.options.onContact();
    else s.options.onExit?.();
  }
  let warming=false;
  function prepare(){
    if(world||warming)return;warming=true;
    const warm=()=>{warming=false;if(world)return;const probe=surface(1,1);if(probe.getContext('2d'))ensureWorld();};
    if(window.requestIdleCallback)window.requestIdleCallback(warm,{timeout:900});else setTimeout(warm,80);
  }
  window.ASFCHill={open,prepare,close:()=>shut('exit')};
})();
