/* The landscape renderer has no network dependencies or game-engine runtime. */
(() => {
  'use strict';
  function create(canvas,terrainHeight,signs,textures,changed){
    const gl=canvas.getContext('webgl',{alpha:false,antialias:true,depth:true,stencil:false,powerPreference:'low-power'});
    if(!gl)return null;
    const programs=[],buffers=[],texturesGL=[];
    function shader(type,source){
      const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
      return sh;
    }
    function program(vert,frag){
      const p=gl.createProgram(),v=shader(gl.VERTEX_SHADER,vert),f=shader(gl.FRAGMENT_SHADER,frag);
      gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);gl.deleteShader(v);gl.deleteShader(f);
      if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
      programs.push(p);return p;
    }
    function upload(type,data){
      const buffer=gl.createBuffer();buffers.push(buffer);gl.bindBuffer(type,buffer);gl.bufferData(type,data,gl.STATIC_DRAW);return buffer;
    }
    const attributes=new Map(),uniforms=new Map();
    function location(cache,p,name,get){
      let locations=cache.get(p);
      if(!locations){locations=new Map();cache.set(p,locations);}
      if(!locations.has(name))locations.set(name,get.call(gl,p,name));
      return locations.get(name);
    }
    function attribute(p,name,size,stride,offset){
      const locationIndex=location(attributes,p,name,gl.getAttribLocation);
      if(locationIndex<0)return;gl.enableVertexAttribArray(locationIndex);gl.vertexAttribPointer(locationIndex,size,gl.FLOAT,false,stride,offset);
    }
    const uniform=(p,name)=>location(uniforms,p,name,gl.getUniformLocation);
    let disposed=false;
    function texture(url,fallback,repeat){
      const tex=gl.createTexture();texturesGL.push(tex);gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,1,1,0,gl.RGB,gl.UNSIGNED_BYTE,new Uint8Array(fallback));
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      const img=new Image();img.onload=()=>{
        if(disposed)return;
        gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,img);
        if(repeat){
          gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
          const ext=gl.getExtension('EXT_texture_filter_anisotropic');
          if(ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
        }else{
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        }
        changed();
      };img.src=url;return tex;
    }
    const sky=program(
      'attribute vec2 pt;varying vec2 ndc;void main(){ndc=pt;gl_Position=vec4(pt,1.,1.);}',
      `precision highp float;varying vec2 ndc;uniform sampler2D clouds;uniform vec4 lens;uniform float yaw;uniform float altitude;
      void main(){
        float side=ndc.x*lens.x, rise=(ndc.y+lens.y)*lens.z;
        float az=yaw+atan(side),alt=atan(rise/sqrt(1.+side*side));
        float u=az/1.72+.49;u=1.-abs(mod(u,2.)-1.);
        float v=1.-clamp((alt+.014)/1.04,0.,1.);
        vec3 sky=texture2D(clouds,vec2(u,v)).rgb;
        sky=mix(vec3(.68,.80,.92),sky,smoothstep(-.03,.20,alt));
        sky=mix(sky,vec3(.17,.39,.76),smoothstep(.96,1.25,alt)*.72);
        for(int i=0;i<3;i++){
          float j=float(i),crest=.012+.019*sin(az*5.+j*1.4)+.009*cos(az*11.+j)+.007*sin(az*24.+j*.7);
          float edge=crest+.022-j*.029-altitude/(1650.-j*240.);
          vec3 ridge=i==0?vec3(.682,.749,.820):i==1?vec3(.620,.686,.769):vec3(.569,.651,.714);
          sky=mix(sky,ridge,1.-smoothstep(edge-.0012,edge+.0012,alt));
        }
        gl_FragColor=vec4(sky,1.);
      }`);
    const common=`uniform vec3 eye;uniform vec2 heading;uniform vec3 proj;
      vec4 project(vec3 xyz){vec3 r=xyz-eye;float d=dot(r.xz,heading);
        float side=dot(r.xz,vec2(heading.y,-heading.x));
        return vec4(side*proj.x,r.y*proj.y+d*proj.z,d*1.0006-.30,d);}`;
    const grass=program(
      `attribute vec3 worldPos;attribute vec3 tint;varying vec3 pos;varying vec3 color;`+common+`
      void main(){pos=worldPos;color=tint;gl_Position=project(pos);}`,
      `precision highp float;uniform sampler2D grain;uniform vec3 eye;varying vec3 pos;varying vec3 color;
      void main(){
        vec2 p=pos.xz;float dist=length(p-eye.xz);
        float coarse=texture2D(grain,p*.027).r-.5;
        float fibres=texture2D(grain,p*vec2(.17,.25)+vec2(.24,.68)).r-.5;
        float fine=texture2D(grain,p*vec2(.65,.45)).r-.5;
        float tone=coarse*.49+fibres*.34+fine*.14;
        vec3 col=color+tone*vec3(1.,.82,.37);
        float haze=smoothstep(74.,350.,dist);
        col=mix(col,vec3(.50,.63,.72),haze*.77);
        gl_FragColor=vec4(col,1.);
      }`);
    const blades=program(
      `attribute vec3 worldPos;attribute vec2 blade;attribute float value;varying vec3 rgb;
      uniform float clock;`+common+`
      void main(){
        vec3 pt=worldPos;float t=blade.y;
        vec2 right=vec2(heading.y,-heading.x);
        pt.xz+=right*blade.x;pt.x+=t*(.13+.065*sin(pt.z*.66+pt.x*.35+clock));pt.y+=t;
        rgb=mix(vec3(.20,.34,.075),vec3(.55,.64,.23),value)+vec3(.085,.075,.015)*t;
        gl_Position=project(pt);
      }`,
      'precision mediump float;varying vec3 rgb;void main(){gl_FragColor=vec4(rgb,1.);}'
    );
    const quad=upload(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]));
    const skyTex=texture(textures.sky,[104,154,219],false);
    const meadowTex=texture(textures.grain,[128,128,128],true);
    // Keep the original 3 m mesh throughout the walkable meadow. The distant
    // perimeter needs fewer triangles for its gently rolling silhouette.
    function gridAxis(nearStart,nearEnd){
      const axis=[];
      for(let coordinate=-360;coordinate<=360;){
        axis.push(coordinate);if(coordinate===360)break;
        const distance=Math.max(nearStart-coordinate,coordinate-nearEnd,0);
        const stride=distance>150?15:distance>66?9:distance>18?6:3;
        const next=coordinate+stride;
        coordinate=Math.min(360,coordinate<nearStart?Math.min(nearStart,next):next);
      }
      return axis;
    }
    const xs=gridAxis(-84,87),zs=gridAxis(-78,144),nx=xs.length,nz=zs.length;
    const heights=new Float32Array(nx*nz),vertices=new Float32Array(nx*nz*6);
    const indices=new Uint16Array((nx-1)*(nz-1)*6);
    for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)heights[j*nx+i]=terrainHeight(xs[i],zs[j]);
    let v=0,k=0;
    for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
      const x=xs[i],z=zs[j],a=j*nx+i,h=heights[a];
      const west=Math.max(0,i-1),east=Math.min(nx-1,i+1),south=Math.max(0,j-1),north=Math.min(nz-1,j+1);
      const slopeX=(heights[j*nx+west]-heights[j*nx+east])/(xs[east]-xs[west]);
      const slopeZ=(heights[south*nx+i]-heights[north*nx+i])/(zs[north]-zs[south]);
      const light=Math.max(0,Math.min(1,.61-slopeX*.79-slopeZ*.46+.16*Math.sin(x*.033+z*.021)+.09*Math.cos(x*.069-z*.031)));
      const patch=.018*Math.sin(x*.135+z*.083)+.011*Math.cos(z*.267-x*.143);
      const far=Math.min(1,Math.max(0,(Math.hypot(x,z)-122)/121));
      let red=.17+.34*light+patch,green=.33+.31*light+patch*.79,blue=.064+.061*light;
      red+=(.25-red)*far;green+=(.37-green)*far;blue+=(.35-blue)*far;
      let shadow=0;
      for(const [bx,bz] of signs){
        const dz=z-bz; if(dz<0||dz>6)continue;
        const across=Math.abs(x-bx-dz*.4);
        shadow=Math.max(shadow,.30*Math.max(0,Math.min(1,3.95-across))*Math.max(0,1-Math.abs(dz-2.7)/3));
      }
      vertices[v++]=x;vertices[v++]=h;vertices[v++]=z;
      vertices[v++]=red*(1-shadow);vertices[v++]=green*(1-shadow);vertices[v++]=blue*(1-shadow*.74);
      if(i<nx-1&&j<nz-1){
        const b=a+1,c=a+nx,d=c+1;
        indices[k++]=a;indices[k++]=c;indices[k++]=b;indices[k++]=b;indices[k++]=c;indices[k++]=d;
      }
    }
    const mesh=upload(gl.ARRAY_BUFFER,vertices),indexBuffer=upload(gl.ELEMENT_ARRAY_BUFFER,indices);
    let seed=7862;
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const clumpsPerPatch=215,bladesPerClump=3;
    const tufts=new Float32Array(13*9*clumpsPerPatch*bladesPerClump*3*6),patches=[];
    let tuftOffset=0;
    function bladeVertex(x,y,z,offset,height,shade){
      tufts[tuftOffset++]=x;tufts[tuftOffset++]=y;tufts[tuftOffset++]=z;
      tufts[tuftOffset++]=offset;tufts[tuftOffset++]=height;tufts[tuftOffset++]=shade;
    }
    // Each geographic patch can be culled independently of the others.
    for(let iz=-4;iz<=8;iz++)for(let ix=-4;ix<=4;ix++){
      const x0=ix*16,z0=iz*16,first=tuftOffset/6;
      for(let j=0;j<clumpsPerPatch;j++){
        const xx=x0+rand()*16,zz=z0+rand()*16,base=terrainHeight(xx,zz)-.015,shade=.22+.60*rand();
        for(let blade=0;blade<bladesPerClump;blade++){
          const x=xx+(rand()-.5)*.18,z=zz+(rand()-.5)*.18;
          const height=.065+rand()*.22,width=.012+rand()*.024,lean=(rand()-.5)*.10;
          bladeVertex(x,base,z,-width,0,shade);
          bladeVertex(x,base,z,width,0,shade);
          bladeVertex(x,base,z,lean,height,shade);
        }
      }
      patches.push({x:x0+8,z:z0+8,first,count:tuftOffset/6-first});
    }
    const sprigs=upload(gl.ARRAY_BUFFER,tufts);
    function view(p,eye,heading,projection){
      gl.uniform3fv(uniform(p,'eye'),eye);gl.uniform2fv(uniform(p,'heading'),heading);
      gl.uniform3fv(uniform(p,'proj'),projection);
    }
    function draw(p,focal,horizon,eyeHeight,time){
      const w=canvas.width,h=canvas.height;
      const eye=[p.x,eyeHeight,p.z],heading=[Math.sin(p.yaw),Math.cos(p.yaw)];
      const projection=[2*focal/w,2*focal/h,1-2*horizon/h];
      gl.viewport(0,0,w,h);gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.activeTexture(gl.TEXTURE0);
      gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
      gl.useProgram(grass);view(grass,eye,heading,projection);
      gl.bindTexture(gl.TEXTURE_2D,meadowTex);gl.uniform1i(uniform(grass,'grain'),0);
      gl.bindBuffer(gl.ARRAY_BUFFER,mesh);attribute(grass,'worldPos',3,24,0);attribute(grass,'tint',3,24,12);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indexBuffer);gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
      // Fill the untouched depth pixels with sky after drawing opaque ground.
      // Early depth testing avoids running the cloud/ridge shader under the hill.
      gl.useProgram(sky);gl.bindBuffer(gl.ARRAY_BUFFER,quad);attribute(sky,'pt',2,0,0);
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,skyTex);
      gl.uniform1i(uniform(sky,'clouds'),0);gl.uniform1f(uniform(sky,'yaw'),p.yaw);gl.uniform1f(uniform(sky,'altitude'),eyeHeight);
      gl.uniform4f(uniform(sky,'lens'),w/(2*focal),-projection[2],h/(2*focal),0);
      gl.drawArrays(gl.TRIANGLES,0,6);
      gl.useProgram(blades);view(blades,eye,heading,projection);gl.uniform1f(uniform(blades,'clock'),time);
      gl.bindBuffer(gl.ARRAY_BUFFER,sprigs);attribute(blades,'worldPos',3,24,0);attribute(blades,'blade',2,24,12);attribute(blades,'value',1,24,20);
      const viewSlope=w/(2*focal),edgeAllowance=12*Math.hypot(1,viewSlope);
      for(const patch of patches){
        const dx=patch.x-p.x,dz=patch.z-p.z;
        const forward=dx*heading[0]+dz*heading[1],side=dx*heading[1]-dz*heading[0];
        if(dx*dx+dz*dz>41**2||forward<-12||Math.abs(side)>forward*viewSlope+edgeAllowance)continue;
        gl.drawArrays(gl.TRIANGLES,patch.first,patch.count);
      }
      // Other programs may use fewer attributes on the next frame.
      for(let i=0;i<3;i++)gl.disableVertexAttribArray(i);
    }
    return {draw,destroy(){disposed=true;for(const p of programs)gl.deleteProgram(p);for(const b of buffers)gl.deleteBuffer(b);for(const t of texturesGL)gl.deleteTexture(t);}};
  }
  window.ASFCMeadowGraphics={create};
})();
