'use strict';
// Stoplight Town. Built for the ASFC Arcade.
(() => {
const $=id=>document.getElementById(id), TAU=Math.PI*2, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
/* ---------- tuning ---------- */
const DAY=600, CAR=9, GAP=4, VMAX=46, OFF=5, SEEDH=6.5;
// Share of a weekday's traffic by hour: generic commuter shape, not measured counts
const CURVE=[8,5,4,5,10,28,58,92,96,68,58,62,68,66,72,84,96,100,76,54,42,32,22,14].map(v=>v/100);
const demand=h=>{const i=Math.floor(h)%24,f=h%1;return CURVE[i]*(1-f)+CURVE[(i+1)%24]*f};
const PAL=['#2b62d9','#e0762a','#8a48b8','#0f8f9c','#d94f8c','#8a5a35','#3b4a8c','#b08a00','#5b7f1e','#a83a5b'];
/* ---------- practice town ---------- */
function practice(){
 const N={},E=[],n=(id,x,y)=>N[id]={id,x,y};
 n('a',0,0);n('b',220,0);n('c',-230,0);n('d',0,200);n('e',220,140);n('f',0,-190);n('g',-230,150);n('h',220,-130);n('i',-230,-150);
 n('mw',-450,0);n('me',450,60);n('cn',0,-370);n('cs',0,380);n('hw',-450,-210);n('he',450,-130);n('on',280,-330);n('os',280,370);n('kw',-450,210);n('ke',450,200);n('ws',-230,360);
 const r=(name,w,a,b,...via)=>E.push({name,w,a,b,via});
 r('Main St',3,'mw','c');r('Main St',3,'c','a');r('Main St',3,'a','b');r('Main St',3,'b','me',[340,0],[400,60]);
 r('Center Ave',1.6,'cn','f');r('Center Ave',1.6,'f','a');r('Center Ave',1.6,'a','d');r('Center Ave',1.6,'d','cs');
 r('Harbor Rd',1.8,'hw','i',[-350,-210],[-290,-150]);r('Harbor Rd',1.8,'i','f',[-190,-190]);r('Harbor Rd',1.8,'f','h',[160,-190]);r('Harbor Rd',1.8,'h','he');
 r('Orchard Rd',1.3,'on','h',[280,-190]);r('Orchard Rd',1.3,'h','b');r('Orchard Rd',1.3,'b','e');r('Orchard Rd',1.3,'e','os',[280,200]);
 r('Canal St',1.5,'kw','g',[-350,210],[-290,150]);r('Canal St',1.5,'g','d',[-180,200]);r('Canal St',1.5,'d','e',[160,200]);r('Canal St',1.5,'e','ke',[330,140],[390,200]);
 r('West Ln',.8,'i','c');r('West Ln',.8,'c','g');r('West Ln',.8,'g','ws');
 return{name:'Riverside',theme:'river',N,E,start:'a',water:[{pts:[[-620,-95],[-350,-95],[-100,95],[90,95],[330,300],[620,300]],w:46}],
  parks:[[-125,-100,46],[118,70,30],[340,-45,38],[-340,290,44],[120,-280,40]]};
}
/* ---------- blocks ---------- */
const WHEN={am:['It is morning rush',()=>hr()>=7&&hr()<9.5],pm:['It is evening rush',()=>hr()>=16&&hr()<18.5],night:['It is late night',()=>hr()>=22||hr()<5],
 qa:['5+ cars wait on {A}',n=>n.q[0]>=5],qb:['5+ cars wait on {B}',n=>n.q[1]>=5],rain:['It is raining',()=>S.rain>0],crash:['There is a crash nearby',n=>S.crash&&(S.crash.e.a===n.id||S.crash.e.b===n.id)],amb:['An ambulance is coming',n=>!!ambArm(n)],always:['Always',()=>true]};
const THEN={ga:['Add 10s green to {A}',p=>p.g[0]+=10],gb:['Add 10s green to {B}',p=>p.g[1]+=10],early:['Skip a green nobody needs',p=>p.early=true],arrow:['Turn on left arrows',p=>p.arrow=true],yel:['Add 2s yellow',p=>p.y+=2],half:['Cut both greens in half',p=>{p.g[0]=Math.max(4,p.g[0]/2);p.g[1]=Math.max(4,p.g[1]/2)}],stop:['Become a four-way stop',p=>p.stop=true],evgo:['Give the ambulance green',p=>p.evgo=true],wp:['Send a green wave {P}',p=>p.wave=1],wm:['Send a green wave {M}',p=>p.wave=-1]};
// upgrade ladder: each intersection climbs it on its own
const LV=[['Four-way stop',0,'A flashing red. Cars take turns, first come first served.'],['Timed light',15,'A real signal. You choose how long each green lasts.'],['Smart box',45,'Unlocks left arrows and rules for time of day, rain and crashes.'],['Road sensors',90,'Wire loops in the road feel cars waiting. Unlocks rules that react to them.']];
const NEED={qa:3,qb:3,early:3},need=k=>NEED[k]||2;
const label=(t,n)=>t.replaceAll('{A}',n.names[0]).replaceAll('{B}',n.names[1]).replace('{P}',n.dirs[0]).replace('{M}',n.dirs[1]);
const prog=()=>({stop:false,g:[12,12],y:3,arrow:false,early:false,rules:[]});
/* ---------- state ---------- */
let S,M,sel=null,speed=1,mode='menu';
const hr=()=>S.clk%24, dayN=()=>Math.floor(S.clk/24)+1;
let bld=false;
function load(map,seed){
 M=map;S={rnd:rnd(seed||(Math.random()*1e9|0)),wave:{},wvT:0,amb:null,flow:0,late:0,blocks:[],snowy:!!THEMES[map.theme]?.snow,t:0,home:0,cash:0,wait:0,rain:0,crash:null,surge:null,cross:[],nextEvent:1e9,over:null,ev:0,clk:SEEDH,cfg:LEVELS.at(-1),step:0,calm:0,since:0,heat:1,dayMul:1,full:null,solved:false,dh:0,dw:0,day:1,nextSave:20,dawn:null};
 let i=0;for(const n of Object.values(M.N)){Object.assign(n,{on:false,p:prog(),ph:1,pt:0,press:0,gc:0,lvl:0,q:[0,0],arms:[],col:PAL[i++%PAL.length],queue:[],busy:0,born:0,eff:null,acc:0,all:0,maxw:0,waste:0,lb:0,wk:0,cars:0,wsum:0,pre:null,wv:null,fl:[0,0],dirs:['east','west']})}
 for(const e of M.E){const A=M.N[e.a],B=M.N[e.b],p=rounded([[A.x,A.y],...e.via,[B.x,B.y]]);e.pts=p;e.cum=[0];for(let k=1;k<p.length;k++)e.cum.push(e.cum[k-1]+Math.hypot(p[k][0]-p[k-1][0],p[k][1]-p[k-1][1]));
  e.L=e.cum.at(-1);e.R=Math.min(17,e.L/3.2);e.lane=[[],[]];A.arms.push(e);B.arms.push(e)}
 for(const n of Object.values(M.N)){ // two groups of approaches: the bigger road, and whatever crosses it
  const w={};for(const e of n.arms)w[e.name]=(w[e.name]||0)+e.w;
  const nm=Object.keys(w).sort((a,b)=>w[b]-w[a]);const ang=e=>{const p=e.a===n.id?e.pts[1]:e.pts.at(-2);return Math.atan2(p[1]-n.y,p[0]-n.x)};
  const lead=n.arms.filter(e=>e.name===nm[0]),ax=lead.length?ang(lead[0]):0;n.ang=new Map(n.arms.map(e=>[e,ang(e)]));
  n.grp=new Map(n.arms.map(e=>[e,(e.name===nm[0]&&lead.length<3)||(e.name!==nm[0]&&Math.abs(Math.sin(ang(e)-ax))<.5)?0:1]));
  if(![...n.grp.values()].includes(1)&&n.arms.length>2){const o=n.arms.slice().sort((a,b)=>Math.abs(Math.sin(ang(b)-ax))-Math.abs(Math.sin(ang(a)-ax)))[0];n.grp.set(o,1)}
  const other=n.arms.find(e=>n.grp.get(e)&&e.name!==nm[0]);n.names=[nm[0]||'',other?other.name:'the side road'];n.ax=Math.abs(Math.cos(ax))>=Math.abs(Math.sin(ax))?[1,0]:[0,1];n.dirs=n.ax[0]?['east','west']:['south','north'];
 }
 grow(M.N[M.start]);
}
function grow(n){dirty=true;n.on=true;n.born=S.t;n.queue=[];n.lvl=M.real&&n.sig&&n.id!==M.start&&S.cfg?.freeSig?1:0;n.eff=effective(n);const gs=Object.values(M.N).filter(isGate);for(const g of gs)if(!g.gc){const used=gs.map(o=>o!==g&&o.gc&&o.col);g.col=PAL.find(c=>!used.includes(c))||g.col;g.gc=1}}
const isGate=n=>!n.on&&n.arms.some(e=>other(e,n).on);
const other=(e,n)=>M.N[e.a===n.id?e.b:e.a];
const live=e=>M.N[e.a].on||M.N[e.b].on;
function effective(n){const p=n.p,o={stop:p.stop||!n.lvl,g:[...p.g],y:p.y,arrow:p.arrow&&n.lvl>1,early:false,evgo:false,wave:0};n.fire=p.rules.map(r=>!!(r.w&&r.t&&n.lvl>=need(r.w)&&n.lvl>=need(r.t)&&WHEN[r.w][1](n)));p.rules.forEach((r,i)=>n.fire[i]&&THEN[r.t][1](o));return o}
/* ---------- geometry ---------- */
function at(e,dir,s,off=OFF){if(dir)s=e.L-s;let k=1;while(k<e.cum.length-1&&e.cum[k]<s)k++;const a=e.pts[k-1],b=e.pts[k],l=e.cum[k]-e.cum[k-1]||1,f=(s-e.cum[k-1])/l;let x=(b[0]-a[0])/l,y=(b[1]-a[1])/l;const X=a[0]+x*l*f,Y=a[1]+y*l*f;if(dir){x=-x;y=-y}return[X-y*off,Y+x*off,x,y]}
/* ---------- routing ---------- */
function route(from,e0,to){const st=other(e0,from),D=new Map([[st.id,0]]),via=new Map(),Q=[[0,st,e0]];
 while(Q.length){Q.sort((a,b)=>a[0]-b[0]);const[d,n,inE]=Q.shift();if(n===to)break;if(d>D.get(n.id)||!n.on)continue;
  for(const e of n.arms){if(e===inE)continue;const m=other(e,n),nd=d+e.L/(1+e.w*.25);if(m===from||nd>=(D.get(m.id)??1e9))continue;D.set(m.id,nd);via.set(m.id,[n,e]);Q.push([nd,m,e])}}
 if(!via.has(to.id))return null;const r=[];let c=to;while(c!==st){const[p,e]=via.get(c.id);r.unshift(e);c=p}return[e0,...r]}
const rr=()=>S.rnd();
function spawn(g,forceTo,amb){const gates=Object.values(M.N).filter(n=>n!==g&&isGate(n)),W=n=>Math.max(...n.arms.map(e=>e.w));const G=n=>W(n)*(mode==='play'&&S.cfg.pull?.[n.id]||1)*(S.surge?.to===n?3:1);let r=rr()*gates.reduce((s,n)=>s+G(n),0),to=forceTo||gates.find(n=>(r-=G(n))<0)||gates[0];const lf=mode==='play'?S.cfg.lefts??1:1;
 const es=g.arms.filter(e=>other(e,g).on),p=to&&route(g,es[Math.floor(rr()*es.length)],to);if(p&&lf<1&&!forceTo&&p.length>1){const n=other(p[0],g);if(turn(n,{path:p,i:0})<0&&rr()>lf)return spawn(g)}
 if(p&&lf>1&&!forceTo&&p.length>1&&turn(other(p[0],g),{path:p,i:0})>=0&&rr()<(lf-1)/3)return spawn(g);
 if(p){const c={path:p,i:0,to,col:amb?'#ffffff':to.col,v:VMAX*.6,w:0,s:0,born:S.t,amb:!!amb};amb?g.queue.unshift(c):g.queue.push(c);return c}}
/* ---------- signals ---------- */
const front=(n,k)=>n.arms.filter(e=>n.grp.get(e)===k).map(e=>e.lane[e.b===n.id?0:1][0]).filter(Boolean);
const PH=n=>{const f=n.eff;return[f.arrow?6:0,f.g[0],f.y,1.4,f.arrow?6:0,f.g[1],f.y,1.4]};
const mod=(a,b)=>((a%b)+b)%b, inLane=(n,e)=>e.lane[e.b===n.id?0:1];
function signal(n,dt){
 if((n.acc+=dt)>.25){n.acc=0;n.eff=effective(n);n.q=[0,0];n.maxw=0;let all=0;
  for(const e of n.arms){const l=e.lane[e.b===n.id?0:1],g=other(e,n);let c=0;for(const a of l){if(a.v<4)c++;n.maxw=Math.max(n.maxw,a.w)}if(isGate(g))c+=g.queue.filter(a=>a.path[0]===e).length;n.q[n.grp.get(e)]+=c;all+=c}n.all=all;n.wsum+=all*.25}
 const over=Math.max(0,n.all-15);n.press=clamp(n.press+dt*(over?.012+over*.0025:n.maxw>90?.012:-.06),0,1);
 if(n.press>=1&&mode==='play')return end(n);
 if(n.eff.stop){n.ph=1;n.pt=0;n.waste=n.lb=0;return}
 n.pt+=dt;const d=PH(n),k=n.ph>3?1:0,ph=n.ph%4;let skip=false;
 // ambulance: hold its green, or hurry the other road along
 if(n.pre){if(S.t>n.pre.till||ambArm(n)!==n.pre.e)n.pre=null;else if(k===n.pre.k){if(ph===1)n.pt=Math.min(n.pt,d[n.ph]-.5)}else if(ph===0||ph===1&&n.pt>1.5)skip=true}
 else if(n.eff.evgo){const e=ambArm(n);if(e)clear(n,e)}
 if(ph===0)skip=!front(n,k).some(c=>turn(n,c)<0);
 if(ph===1&&n.eff.early&&n.pt>4&&n.q[1-k]>0)skip=!n.arms.some(e=>n.grp.get(e)===k&&e.lane[e.b===n.id?0:1].some(c=>e.L-c.s<75));
 { // what the coach watches for: green with nobody using it, and left turners holding up a line
  const empty=ph===1&&n.pt>3&&n.q[1-k]>0&&!n.arms.some(e=>n.grp.get(e)===k&&e.lane[e.b===n.id?0:1].some(c=>e.L-c.s<75));if(empty)n.wk=k;n.waste=Math.max(0,Math.min(30,n.waste+(empty?dt:-dt*.12)));
  const lb=ph===1&&n.arms.some(e=>{const l=e.lane[e.b===n.id?0:1];return n.grp.get(e)===k&&l.length>2&&l[0].v<2&&turn(n,l[0])<0});n.lb=Math.max(0,Math.min(20,n.lb+(lb?dt:-dt*.12)))}
 let guard=0,up=n.pt>=d[n.ph];
 // green wave: a group is rolling in from the last light, so turn green in time and stay green while it passes
 const w=n.wv?.from;if(w&&!n.pre&&(ph===1||ph===0)){const l=inLane(n,w),T=k?n.eff.y+1.4+1.6:2.4;let g=0;for(const c of l)if(c.v>16&&(w.L-w.R-c.s)/c.v<T)g++;if(k){if(g>=2&&n.pt>=Math.min(5,n.eff.g[1]))skip=true}else if(g&&ph===1&&n.pt<n.eff.g[0]+14)skip=up=false}
 if(skip||up){do{n.ph=(n.ph+1)%8;n.pt=0}while(d[n.ph]<=0&&guard++<8);if(n.ph%4===1)fx.light(n)}
}
/* ambulances */
function ambArm(n){const a=S.amb;if(!a)return null;const c=a.c,e=c.path[c.i];if(!e||S.cross.some(x=>x.c===c)||c.d==null||M.N[c.d?e.a:e.b]!==n||e.L-c.s>230)return null;return e}
function clear(n,e){if(n.pre)return;n.pre={k:n.grp.get(e),e,till:S.t+26}}
function helpAmb(){const c=S.amb.c,e=c.path[c.i];if(!e)return;let n;if(c.d==null)n=other(e,c.from);else n=M.N[c.d?e.a:e.b];if(!n?.on){return}S.amb.helped=(S.amb.helped||0)+1;n.pre={k:n.grp.get(e),e,till:S.t+30};fx.tap();toast('Clearing the way')}
function switchNow(n){if(n.eff.stop||n.ph%4!==1||n.pt<1.5)return false;n.pt=1e6;n.hand=S.t;return true}
/* green waves: each one watches the road from the light before it, turns green as a group rolls in, and holds until it is through */
const chain=n=>Object.values(M.N).filter(o=>o.on&&o.lvl>1&&o.names[0]===n.names[0]&&o.ax[0]===n.ax[0]);
// which way most drivers on this road are heading lately
const lean=n=>{const f=chain(n).reduce((a,o)=>[a[0]+o.fl[0],a[1]+o.fl[1]],[0,0]);return{n:f[0]+f[1],dir:f[0]>=f[1]?1:-1,x:(Math.max(...f)+1)/(Math.min(...f)+1),f}};
function waves(){const by={};for(const n of Object.values(M.N)){n.wv=null;n.fl[0]*=.988;n.fl[1]*=.988;if(n.on&&n.lvl>1&&!n.eff.stop)(by[n.names[0]+n.ax[0]]??=[]).push(n)}
 for(const r in by){const l=by[r],dir=l.map(n=>n.eff.wave).find(Boolean)||S.wave[l[0].names[0]]||0;if(!dir||l.length<2)continue;const v=l[0].ax;l.sort((a,b)=>((a.x-b.x)*v[0]+(a.y-b.y)*v[1])*dir);
  l.forEach((n,i)=>{const p=l[i-1];n.wv={dir,from:p?n.arms.find(e=>other(e,n)===p)||n.arms.find(e=>{const t=n.ang.get(e);return!n.grp.get(e)&&(Math.cos(t)*v[0]+Math.sin(t)*v[1])*dir<-.5}):null}})}}
function turn(n,c){const e=c.path[c.i],o=c.path[c.i+1];if(!o)return 0;let d=n.ang.get(o)-(n.ang.get(e)+Math.PI);d=Math.atan2(Math.sin(d),Math.cos(d));return d<-.6?-1:d>.6?1:0}
function light(n,k){if(n.eff.stop)return'stop';const mine=(n.ph>3?1:0)===k,p=n.ph%4;return!mine||p===3?'r':p===0?'left':p===1?'g':'y'}
function mayGo(n,e,c,dist){
 const nx=c.path[c.i+1];if(!nx)return true;const nd=nx.a===n.id?0:1,last=nx.lane[nd].at(-1),pend=S.cross.filter(x=>x.nx===nx&&x.nd===nd).length;
 if(last&&last.s-nx.R<(CAR+GAP)*(1+pend)+2)return dist>30;
 const k=n.grp.get(e),here=S.cross.filter(x=>x.n===n);
 if(n.pre&&!c.amb&&e!==n.pre.e)return dist>12;
 if(n.eff.stop){if(c.amb&&n.pre&&!here.length)return true;if(dist>2||c.v>9&&!c.stopped)return false;c.stopped=c.stopped||S.t;if(n.busy>S.t||S.t-c.stopped<.5)return false;
  for(const o of n.arms){const f=o.lane[o.b===n.id?0:1][0];if(f&&f!==c&&f.stopped&&f.stopped<c.stopped)return false}return true}
 const L=light(n,k),t=turn(n,c);
 if(L==='r')return false;if(L==='left'&&t>=0)return false;if(L==='y'&&!(t<0&&dist<3)&&dist>c.v*.45)return false;
 if(here.some(x=>x.k!==k))return dist>12;
 if(t<0&&L!=='left'&&!(c.amb&&n.pre)){const op=n.arms.find(o=>o!==e&&Math.cos(n.ang.get(o)-n.ang.get(e))<-.7);
  if(op){if(here.some(x=>x.e===op&&x.t>=0))return dist>12;if(L==='g')for(const o of op.lane[op.b===n.id?0:1]){if(op.L-op.R-o.s>46||(turn(n,o)<0&&o.v<4)||(o.block&&o.v<2))break;if(turn(n,o)>=0)return dist>14}}}
 return true}
/* ---------- things that go wrong ---------- */
function event(cf){S.nextEvent=S.t+cf.every*(.8+rr()*.6);const k=cf.events[S.ev++%cf.events.length],gs=Object.values(M.N).filter(isGate);
 if(k==='rain'){S.rain=50;toast(S.snowy?'Heavy snow. Everyone slows down':'Rain. Everyone slows down')}
 else if(k==='crash'){const es=M.E.filter(e=>live(e)&&e.L>110),e=es[Math.floor(rr()*es.length)];if(e){S.crash={e,d:rr()<.5?0:1,s:e.L*.5,t:42};fx.crash(S.crash);toast(`Crash on ${e.name}. Tap it to send a tow truck`)}}
 else if(k==='amb'){if(S.amb)return;const g=gs[Math.floor(rr()*gs.length)],far=gs.filter(o=>o!==g).sort((a,b)=>Math.hypot(b.x-g.x,b.y-g.y)-Math.hypot(a.x-g.x,a.y-g.y)),c=far.length&&spawn(g,far[Math.floor(rr()*Math.min(3,far.length))],1);
  if(c){c.from=g;c.d=null;S.amb={c,g,t0:S.t,par:c.path.reduce((s,e)=>s+e.L,0)/VMAX*1.25+c.path.length*3.5+4};fx.siren();toast('Ambulance! Tap it to turn its light green')}}
 else{const g=gs[Math.floor(rr()*gs.length)];S.surge={g,t:28};toast(`Big crowd arriving on ${g.arms.find(live).name}`)}}
function ambHome(c){const a=S.amb;S.amb=null;if(!a)return;const ok=S.t-a.t0<=a.par;if(ok){S.cash+=20;S.saves=(S.saves||0)+1}else S.late++;fx.saved(c,ok);toast(ok?'Ambulance made it. 20 coins':'The ambulance got there late')}
/* ---------- simulation step ---------- */
function step(dt){
 S.t+=dt;S.clk+=dt*24/DAY*(hr()>=21||hr()<5?3:1);const cf=S.cfg,vm=VMAX*(S.rain>0?.68:1)*(S.snowy?.86:1),ac=S.snowy?25:38,grown=Object.values(M.N).filter(n=>n.on),h=hr(),rate=(mode==='play'&&cf.flat||demand(h))*(1+(dayN()-1)*.12)*S.heat*S.dayMul*(mode==='play'?cf.mult:1);
 for(const g of Object.values(M.N)){if(!isGate(g))continue;const w=Math.max(...g.arms.map(e=>e.w));
  if(rr()<dt*rate*(.04+.045*w)*(S.surge?.g===g?2.6:1)*(mode==='play'&&(cf.bias?.[g.arms[0].name]||cf.bias?.[g.id])||1)&&g.queue.length<40)spawn(g);
  const c=g.queue[0];if(c){const e=c.path[0],d=e.a===g.id?0:1,l=e.lane[d].at(-1);if(!l||l.s>CAR+GAP+3){g.queue.shift();c.s=0;c.d=d;e.lane[d].push(c)}else for(const q of g.queue)q.w+=dt}}
 for(const n of grown){signal(n,dt);if(S.over)return}
 for(const e of M.E)if(live(e))for(const d of[0,1]){const l=e.lane[d],n=M.N[d?e.a:e.b],end=e.L-(n.on?e.R:0);
  for(let i=0;i<l.length;i++){const c=l[i],ld=l[i-1];let room;c.block=false;
   if(ld)room=ld.s-c.s-CAR-GAP;else if(!c.path[c.i+1])room=1e3;else{const ok=mayGo(n,e,c,end-c.s);c.block=!ok;room=ok?1e3:end-c.s}
   let top=vm;const k=S.crash;if(k&&k.e===e&&k.d===d&&c.s>k.s-45&&c.s<k.s+6)top=6;
   if(c.amb)top*=1.2;const want=clamp(room*1.5,0,top);c.v+=clamp(want-c.v,-120*dt,ac*dt);c.v=Math.max(0,c.v);c.s+=Math.min(c.v*dt,Math.max(0,room));if(c.v<4){c.w+=dt;c.tw=(c.tw||0)+dt;if(c.w>26&&!c.mad){c.mad=1;fx.honk(c)}}}
  const c=l[0];if(c&&c.s>=end-.6){
   if(!c.path[c.i+1]){l.shift();c.gone=true;if(c.amb)ambHome(c);else{const ok=(c.tw||0)<1.5;S.home++;S.cash+=ok?2:1;if(ok)S.flow++;S.wait+=c.tw||0;const b=S.blocks[Math.floor(S.clk/4)]??=[0,0];b[0]++;b[1]+=c.tw||0;fx.home(c,ok)}}
   else if(n.on&&mayGo(n,e,c,0)){l.shift();const nx=c.path[c.i+1],nd=nx.a===n.id?0:1,a=at(e,d,end),b=at(nx,nd,nx.R),t=turn(n,c);
    let cx=(a[0]+b[0])/2,cy=(a[1]+b[1])/2;const q=a[2]*b[3]-a[3]*b[2];if(Math.abs(q)>.25){const u=((b[0]-a[0])*b[3]-(b[1]-a[1])*b[2])/q;if(u>0&&u<60){cx=a[0]+a[2]*u;cy=a[1]+a[3]*u}}
    n.cars++;if(!t&&!n.grp.get(e))n.fl[a[2]*n.ax[0]+a[3]*n.ax[1]>0?0:1]++;if(n.eff.stop)n.busy=S.t+3;c.stopped=0;
    S.cross.push({c,n,e,k:n.grp.get(e),nx,nd,t,a,b,cx,cy,u:0,len:Math.hypot(b[0]-a[0],b[1]-a[1])*1.1||1})}}}
 S.cross=S.cross.filter(x=>{const c=x.c;c.v=Math.min(c.v+ac*dt,vm*(x.t?.62:1)*(c.amb?1.2:1));x.u+=c.v*dt/x.len;if(x.u<1)return true;c.i++;c.s=x.nx.R;c.d=x.nd;c.w=0;c.mad=0;if(c.amb)x.n.pre=null;x.nx.lane[x.nd].push(c);return false});
 if((S.wvT-=dt)<0){S.wvT=.5;waves()}if(cf.rain&&mode==='play')S.rain=5;if(S.rain>0)S.rain-=dt;if(S.crash&&(S.crash.t-=dt)<=0){S.crash=null;toast('Crash cleared')}if(S.surge&&(S.surge.t-=dt)<=0)S.surge=null;
 if(mode!=='play')return;
 if(cf.sched)for(const q of cf.sched)if(h>=q.h&&h<q.h+.5&&S.sd!==dayN()*100+q.h){S.sd=dayN()*100+q.h;const g=Object.values(M.N).filter(n=>isGate(n)&&n.beach),o=Object.values(M.N).filter(n=>isGate(n)&&!n.beach);if(g.length&&o.length){S.surge=q.out?{g:g[Math.floor(rr()*g.length)],t:34}:{to:g[Math.floor(rr()*g.length)],g:o[Math.floor(rr()*o.length)],t:34};toast(q.say)}}
 if(S.t>S.nextEvent)event(cf)
 pace(dt);
}
/* ---------- town looks ---------- */
// ground, water and park colours through the day: night, dawn glow, morning, noon, dusk, evening
const tints=(n,g,m,d,k,e)=>[[0,...n,0],[5,...n,0],[6,...g,.75],[7,...m,1],[10,...d,1],[16,...d,1],[18.5,...k,1],[20.5,...e,0],[24,...n,0]];
const THEMES={
 river:{road:'#7b83ad',tree:0,key:tints(['#1f2a55','#2d5493','#27396b'],['#eaa6b8','#86a8d8','#cfa0a0'],['#ffcdb5','#8fd0e4','#dcd79c'],['#fff0bf','#94dcec','#cfe6a0'],['#ffb094','#86b9dc','#d6b47c'],['#4a4585','#4668ab','#554f95'])},
 bridge:{road:'#6d76a6',tree:0,key:tints(['#1c2350','#2a4a9c','#25336b'],['#d9a3cf','#6f8fdc','#b99bc0'],['#f3cfe0','#6f9cf0','#c9d6b0'],['#dfe1fb','#6b97f2','#bfe0b4'],['#f5a9b4','#6a86d8','#cfa9a0'],['#4b4390','#3f5fb8','#4f4f98'])},
 frost:{road:'#8593bb',tree:1,snow:1,roof:['#f7fbff','#eef4fc','#fde9ea','#e4eefb','#fff6e6'],leaf:['#7fb3a2','#93c2ae','#6fa596','#a7cdbb'],key:tints(['#232d5c','#3a5a94','#2c3a72'],['#dcb4dc','#9db8e4','#cdb4dc'],['#f6dbe8','#acd0ec','#f3e6f0'],['#edf3fb','#a8d4ee','#ffffff'],['#e2b6d2','#93b2e0','#d8bfe0'],['#544f98','#4f70b8','#5a5aa4'])},
 palm:{road:'#8a86ad',tree:2,leaf:['#4fbf8b','#66cc8f','#3fae86','#7fd48f'],key:tints(['#2a2357','#1f6a8f','#33306f'],['#f29bb5','#5fb8cf','#d79bb0'],['#ffc6b8','#4fc9cf','#cfd9a0'],['#ffdccb','#45cfd2','#a5e0a0'],['#ff9e8c','#3fb0c4','#d9ab7c'],['#6a3f86','#2f86a8','#62509a'])}};
/* ---------- town builder ---------- */
const STREETS={river:[['Main St','Market St','Union Ave','Front St'],['1st Ave','Maple Ave','Church St','Mill Rd']],bridge:[['Foundry St','Dock St','Harbor Blvd','Signal St'],['West Bridge','Canal Ave','Tower Rd','East Bridge']],frost:[['Lodge Ave','Summit Rd','Cedar St','Skate Ln'],['Birch Rd','Glacier Way','Aspen St','Fir St']],palm:[['Sunset Blvd','Palm Ave','Coral Way','Ocean Dr'],['Pelican Ln','Marina St','Dune Rd','Shell St']]};
// metro-style road between two points: straight, one 45 degree jog, straight
function jog(a,b){const dx=b[0]-a[0],dy=b[1]-a[1],h=Math.abs(dx)>=Math.abs(dy),m=h?Math.abs(dy):Math.abs(dx);if(m<4)return[];const l=(h?Math.abs(dx):Math.abs(dy))-m,s=h?Math.sign(dx):Math.sign(dy);if(l<60)return[];return h?[[a[0]+s*l/2,a[1]],[b[0]-s*l/2,b[1]]]:[[a[0],a[1]+s*l/2],[b[0],b[1]-s*l/2]]}
function gen(o){
 const themed=o.theme||'river',[HN,VN]=STREETS[themed],cols=o.cols||3,rows=o.rows||3;
 for(let tryN=0;tryN<60;tryN++){const r=rnd((o.seed||1)*7919+tryN*104729+11),N={},E=[],J=(i,j)=>N['j'+i+j],q=k=>Math.round((r()-.5)*2*k/10)*10;
  const gapR=o.river!=null&&!o.vert?o.river:-1,gapC=o.river!=null&&o.vert?o.river:-1,wide=o.wide||50,sx=222,sy=188;
  const X=[],Y=[];for(let i=0,x=0;i<cols;i++){X.push(x);x+=sx+(i===gapC?wide*.7:0)}for(let j=0,y=0;j<rows;j++){Y.push(y);y+=sy+(j===gapR?wide*.7:0)}
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++)N['j'+i+j]={id:'j'+i+j,x:X[i]-X.at(-1)/2+q(26),y:Y[j]-Y.at(-1)/2+q(24)};
  const mh=o.main??Math.floor(rows/2),mv=o.mainV??Math.floor(cols/2),wh=j=>j===mh?3:[1.8,1.3,1.5,1.1][j%4],wv=i=>i===mv?2:[1.2,1.6,.9,1.4][i%4];
  const hn=j=>HN[j%HN.length],vn=i=>VN[i%VN.length];
  let br=[];if(gapR>=0||gapC>=0){const n=gapR>=0?cols:rows;br=[...Array(n).keys()];const keep=o.bridges||n;while(br.length>keep)br.splice(1+Math.floor(r()*(br.length-1)),1);if(keep===2)br=[0,n-1]}
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){const a=J(i,j);
   if(i<cols-1&&!(gapC===i&&!br.includes(j)))E.push({name:hn(j),w:wh(j),a:a.id,b:J(i+1,j).id,via:jog([a.x,a.y],[J(i+1,j).x,J(i+1,j).y])});
   if(j<rows-1&&!(gapR===j&&!br.includes(i)))E.push({name:vn(i),w:wv(i),a:a.id,b:J(i,j+1).id,via:jog([a.x,a.y],[J(i,j+1).x,J(i,j+1).y])})}
  let g=0;const stub=(a,dx,dy,name,w)=>{const L=165+r()*40,s=q(46),id='g'+g++;const b=N[id]={id,x:a.x+dx*L+(dy?s:0),y:a.y+dy*L+(dx?s:0)};E.push({name,w,a:a.id,b:id,via:jog([a.x,a.y],[b.x,b.y])})};
  const dg=k=>E.filter(e=>e.a===k||e.b===k).length;
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){const a=J(i,j),out=[];if(i===0)out.push([-1,0]);if(i===cols-1)out.push([1,0]);if(j===0)out.push([0,-1]);if(j===rows-1&&!o.sea)out.push([0,1]);
   for(const[dx,dy]of out){const must=dg(a.id)<3||dx&&j===mh||dy&&i===mv;if(must||r()<.34)stub(a,dx,dy,dx?hn(j):vn(i),dx?wh(j):wv(i))}
   if(o.sea&&j===rows-1&&(i===1||i===cols-1||dg(a.id)<3)){stub(a,0,1,vn(i),wv(i));N['g'+(g-1)].beach=1;N['g'+(g-1)].y=Math.max(...Y.map(v=>v-Y.at(-1)/2))+118;E.at(-1).via=[]}}
  // lose a couple of links so no two towns share a grid
  for(let k=0;k<(o.cut??2);k++){const c=E.filter(e=>e.a[0]==='j'&&e.b[0]==='j'&&dg(e.a)>3&&dg(e.b)>3&&e.name!==hn(mh));if(!c.length)break;E.splice(E.indexOf(c[Math.floor(r()*c.length)]),1)}
  const js=Object.values(N).filter(n=>n.id[0]==='j');if(js.some(n=>dg(n.id)<3))continue;
  const seen=new Set([js[0].id]),st=[js[0].id];while(st.length){const k=st.pop();for(const e of E){const t=e.a===k?e.b:e.b===k?e.a:null;if(t&&!seen.has(t)){seen.add(t);st.push(t)}}}if(seen.size<Object.keys(N).length)continue;
  const all=e=>[[N[e.a].x,N[e.a].y],...e.via,[N[e.b].x,N[e.b].y]],x0=Math.min(...js.map(n=>n.x)),x1=Math.max(...js.map(n=>n.x)),y0=Math.min(...js.map(n=>n.y)),y1=Math.max(...js.map(n=>n.y)),water=[],parks=[];
  if(gapR>=0){const y=((Y[gapR]+Y[gapR+1])/2)-Y.at(-1)/2;water.push({w:wide,pts:[[x0-420,y-60],[x0-130,y],[(x0+x1)/2-60,y+q(16)],[(x0+x1)/2+90,y+q(16)],[x1+130,y],[x1+420,y+70]]})}
  if(gapC>=0){const x=((X[gapC]+X[gapC+1])/2)-X.at(-1)/2;water.push({w:wide,vert:1,pts:[[x-60,y0-420],[x,y0-120],[x+q(16),(y0+y1)/2],[x,y1+120],[x+70,y1+420]]})}
  if(o.sea){const y=y1+128;water.push({w:0,sea:y,pts:[[-6000,y+40],[x0-300,y+30],[x0-60,y+6],[(x0+x1)/2,y+22],[x1+60,y],[x1+320,y+34],[6000,y+20],[6000,6000],[-6000,6000]]})}
  if(o.lake){let best=null;for(let i=0;i<cols-1;i++)for(let j=0;j<rows-1;j++){const c=[(J(i,j).x+J(i+1,j+1).x)/2,(J(i,j).y+J(i+1,j+1).y)/2],m=Math.min(...E.map(e=>dpoly(c[0],c[1],all(e))));if(!best||m>best[2])best=[...c,m]}const R=Math.min(64,best[2]-20);if(R>26)water.push({w:0,lake:1,pts:[...Array(26).keys()].map(k=>{const t=k/26*TAU,z=1+.13*Math.sin(t*2+1)+.07*Math.sin(t*3);return[best[0]+Math.cos(t)*R*1.18*z,best[1]+Math.sin(t)*R*.86*z]})})}
  for(let k=0;k<60&&parks.length<4;k++){const x=x0-60+r()*(x1-x0+120),y=y0-60+r()*(y1-y0+(o.sea?60:120)),m=Math.min(...E.map(e=>dpoly(x,y,all(e)))),R=Math.min(48,m-19);if(R<28||water.some(w=>w.w?dpoly(x,y,w.pts)<w.w/2+R+10:inside(x,y,w.pts)||dpoly(x,y,w.pts)<R+14)||parks.some(p=>Math.hypot(p[0]-x,p[1]-y)<p[2]+R+60))continue;parks.push([x,y,R])}
  const start=js.slice().sort((a,b)=>Math.hypot(a.x,a.y)-Math.hypot(b.x,b.y)-((E.filter(e=>(e.a===a.id||e.b===a.id)&&e.w===3).length>0)-(E.filter(e=>(e.a===b.id||e.b===b.id)&&e.w===3).length>0))*200)[0].id;
  return{name:o.name,N,E,start,water,parks,theme:themed}}
 return practice()}
// small line drawing of a town for the menu
function mini(m,open){const P=Object.values(m.N),a=Math.min(...P.map(n=>n.x))-30,b=Math.min(...P.map(n=>n.y))-30,c=Math.max(...P.map(n=>n.x))+30,d=Math.max(...P.map(n=>n.y))+30,t=THEMES[m.theme||'river'],K=t.key[4],line=p=>p.map(q=>q.map(v=>Math.round(v)).join()).join(' '),dg=deg(m.E);
 return`<svg viewBox="${a|0} ${b|0} ${c-a|0} ${d-b|0}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style="background:${K[1]}">${m.water.map(w=>w.w?`<polyline points="${line(w.pts)}" fill="none" stroke="${K[2]}" stroke-width="${w.w}" stroke-linejoin="round"/>`:`<polygon points="${line(w.pts)}" fill="${K[2]}"/>`).join('')}${m.parks.map(p=>`<circle cx="${p[0]|0}" cy="${p[1]|0}" r="${p[2]|0}" fill="${K[3]}"/>`).join('')}<g fill="none" stroke="${t.road}" stroke-width="19" stroke-linejoin="round" stroke-linecap="round">${m.E.map(e=>`<polyline points="${line([[m.N[e.a].x,m.N[e.a].y],...e.via,[m.N[e.b].x,m.N[e.b].y]])}"/>`).join('')}</g>${P.map((n,i)=>dg[n.id]>2?`<circle cx="${n.x|0}" cy="${n.y|0}" r="15" fill="#fff"/>`:`<circle cx="${n.x|0}" cy="${n.y|0}" r="20" fill="${PAL[i%PAL.length]}"/>`).join('')}</svg>`}
/* ---------- the towns you can play ---------- */
const TOWNMAPS={town:practice,bridge:()=>gen({seed:5,theme:'bridge',cols:4,rows:3,river:1,wide:84,bridges:2,main:0,mainV:0,cut:1,name:'Two Bridges'}),frost:()=>gen({seed:9,theme:'frost',cols:4,rows:3,lake:1,cut:3,name:'Frostvale'}),palm:()=>gen({seed:3,theme:'palm',cols:4,rows:3,sea:1,main:1,cut:2,name:'Palm Bay'})};
const TWISTS=[{id:'rush',name:'Rush all day',t:'It never quiets down.',flat:.86},{id:'storm',name:'Storm day',t:'Rain from start to finish.',rain:1},{id:'left',name:'Left turn day',t:'Everybody wants to turn left.',left:2.4},{id:'rich',name:'Big budget',t:'Start with 150 coins. Spend them well.',cash:150},{id:'amb',name:'Hospital week',t:'Ambulances all day long.',ev:['amb'],every:42},{id:'night',name:'Night shift',t:'Starts at 6 pm and runs through the night.',clk:18},{id:'crowd',name:'Festival',t:'Big crowds keep showing up.',ev:['crowd'],every:38}];
const dayKey=(d=new Date())=>d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate();
function daily(k=dayKey()){const r=rnd(k*31+7);r();r();const th=['river','bridge','frost','palm'][r()*4|0],tw=TWISTS[r()*TWISTS.length|0],kind=th==='palm'?{sea:1}:th==='bridge'?(r()<.5?{river:0,vert:1,wide:70}:{river:0,wide:60}):th==='frost'?{lake:1}:(r()<.5?{river:1,vert:1,wide:46}:{river:1,wide:46});
 return{key:k,twist:tw,map:()=>gen({seed:k%99991,theme:th,cols:3,rows:3,cut:2,...kind,name:'Daily town'})}}
/* ---------- real places, from OpenStreetMap ---------- */
const deg=E=>{const d={};for(const e of E){d[e.a]=(d[e.a]||0)+1;d[e.b]=(d[e.b]||0)+1}return d};
const plen=p=>{let l=0;for(let i=1;i<p.length;i++)l+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);return l};
// drop points that sit on a straight line, so roads stay smooth
function thin(p,tol=5){if(p.length<3)return p;const a=p[0],b=p.at(-1),L=Math.hypot(b[0]-a[0],b[1]-a[1])||1;let m=0,k=0;for(let i=1;i<p.length-1;i++){const d=Math.abs((b[0]-a[0])*(a[1]-p[i][1])-(a[0]-p[i][0])*(b[1]-a[1]))/L;if(d>m){m=d;k=i}}return m<tol?[a,b]:[...thin(p.slice(0,k+1),tol).slice(0,-1),...thin(p.slice(k),tol)]}
const SHORT={Northeast:'NE',Northwest:'NW',Southeast:'SE',Southwest:'SW',North:'N',South:'S',East:'E',West:'W',Street:'St',Avenue:'Ave',Road:'Rd',Boulevard:'Blvd',Drive:'Dr',Lane:'Ln',Court:'Ct',Parkway:'Pkwy',Place:'Pl',Highway:'Hwy',Circle:'Cir',Terrace:'Ter'};
// street signs, not legal documents: shorten the type at the end and a compass word at either end
const signName=t=>{const w=t.split(' ');if(w.length<2)return t;const dir=/^(North|South)?(east|west)$|^(North|South|East|West)$/;let e=w.length-1;if(w.length>2&&dir.test(w[e])&&SHORT[w[e]]){w[e]=SHORT[w[e]];e--}if(e>0&&SHORT[w[e]]&&!dir.test(w[e]))w[e]=SHORT[w[e]];if(w.length>2&&SHORT[w[0]]&&dir.test(w[0]))w[0]=SHORT[w[0]];return w.join(' ')};
const MAPS=['https://overpass.private.coffee/api/interpreter','https://ovp.dresel.systems/api/interpreter'];
const getJSON=async(u,o,ms=30000)=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);try{const r=await fetch(u,{...o,signal:c.signal});if(!r.ok)throw Error('busy');return await r.json()}finally{clearTimeout(t)}};
async function findPlace(q){
 const hit=(await getJSON('https://nominatim.openstreetmap.org/search?format=json&limit=1&q='+encodeURIComponent(q)))[0];
 if(!hit)throw Error('notfound');return{lat:+hit.lat,lon:+hit.lon,name:String(hit.display_name).split(',').slice(0,2).join(',')}}
async function realMap({lat,lon,name}){ // the street server only hears the rough block, never the exact address

 const at=`(around:1060,${lat.toFixed(3)},${lon.toFixed(3)})`,ql=`[out:json][timeout:25];(way[highway~"^(trunk|primary|secondary|tertiary|unclassified|residential)$"]${at};way[waterway=river]${at};way[natural=water]${at};);out geom;node[highway=traffic_signals]${at};out;`;
 let d,err;for(const u of MAPS)try{d=await getJSON(u,{method:'POST',body:new URLSearchParams({data:ql})});break}catch(e){err=e}
 if(!d)throw err;const k=111320*Math.cos(lat*Math.PI/180);
 return buildReal(d.elements,p=>[(p.lon-lon)*k,-(p.lat-lat)*110540],name)}
function buildReal(els,xy,name,R=960){
 const W={trunk:3,primary:3,secondary:2.3,tertiary:1.6,unclassified:.8,residential:.5},sig=els.filter(e=>e.type==='node').map(xy),ways=els.filter(e=>e.type==='way'&&e.tags.highway&&e.geometry);
 const attempt=min=>{
  const N=new Map(),adj=new Map();let E=[],uid=0;
  for(const w of ways){const wt=W[w.tags.highway];if(wt<min||w.tags.junction==='roundabout'&&0)continue;let prev=null;
   w.geometry.forEach((g,i)=>{const id=String(w.nodes?w.nodes[i]:g.lat+','+g.lon),p=xy(g);if(Math.hypot(p[0],p[1])>R){prev=null;return}
    N.set(id,p);if(!adj.has(id))adj.set(id,new Map());if(prev!=null&&prev!==id){const v={w:wt,name:w.tags.name?signName(w.tags.name):w.tags.ref||'Side road'};adj.get(id).set(prev,v);adj.get(prev).set(id,v)}prev=id})}
  // chains between points where roads meet or stop
  const hub=k=>adj.get(k).size!==2,G=new Map(),done=new Set();
  for(const k of adj.keys())if(hub(k))for(const[n1,v]of adj.get(k)){let a=k,b=n1,g=0;const pts=[N.get(a),N.get(b)];while(!hub(b)&&b!==k&&g++<3000){const nx=[...adj.get(b).keys()].find(z=>z!==a);a=b;b=nx;pts.push(N.get(b))}
   const key=k<b||k===b&&n1<a?k+'|'+n1+'|'+b+'|'+a:b+'|'+a+'|'+k+'|'+n1;if(done.has(key)||k===b)continue;done.add(key);G.set(k,1);G.set(b,1);E.push({a:k,b,p:pts,w:v.w,name:v.name})}
  const P=new Map([...G.keys()].map(k=>[k,{x:N.get(k)[0],y:N.get(k)[1],n:1}]));
  const flip=e=>({...e,a:e.b,b:e.a,p:e.p.slice().reverse()}),L=e=>plen(e.p);
  const fold=(from,to)=>{const a=P.get(from),b=P.get(to);b.x=(b.x*b.n+a.x*a.n)/(a.n+b.n);b.y=(b.y*b.n+a.y*a.n)/(a.n+b.n);b.n+=a.n;P.delete(from);E=E.map(e=>({...e,a:e.a===from?to:e.a,b:e.b===from?to:e.b})).filter(e=>e.a!==e.b||L(e)>400&&0)};
  for(let pass=0;pass<60;pass++){let ch=false;
   // 1. corners that sit on top of each other are one intersection (divided roads, offset side streets)
   const ks=[...P.keys()];outer:for(let i=0;i<ks.length;i++)for(let j=i+1;j<ks.length;j++){const a=P.get(ks[i]),b=P.get(ks[j]);if(Math.hypot(a.x-b.x,a.y-b.y)<46){fold(ks[j],ks[i]);ch=true;break outer}}
   if(ch){if(pass<59){pass--;const n=P.size;if(n>0){// keep folding without spending passes
     continue}}}
   for(const e of E){const a=P.get(e.a),b=P.get(e.b);e.p[0]=[a.x,a.y];e.p[e.p.length-1]=[b.x,b.y]}
   // 2. two roads joining the same pair of corners are the two halves of one road
   const best=new Map();for(const e of E){const k=[e.a,e.b].sort().join('|'),o=best.get(k);if(!o||e.w>o.w||e.w===o.w&&L(e)<L(o))best.set(k,e)}if(best.size<E.length){E=[...best.values()];ch=true}
   const arms=new Map([...P.keys()].map(k=>[k,[]]));for(const e of E){arms.get(e.a).push(e);arms.get(e.b).push(flip(e))}
   for(const[k,l]of arms)if(!l.length)P.delete(k);
   // 3. roads leaving a corner side by side are one road too: keep the bigger
   const aim=f=>{let i=1;while(i<f.p.length-1&&Math.hypot(f.p[i][0]-f.p[0][0],f.p[i][1]-f.p[0][1])<45)i++;return Math.atan2(f.p[i][1]-f.p[0][1],f.p[i][0]-f.p[0][0])};
   let cut=null;for(const[k,l]of arms){for(let i=0;i<l.length&&!cut;i++)for(let j=i+1;j<l.length&&!cut;j++){const d=aim(l[i])-aim(l[j]);if(Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))<.42){const end=f=>arms.get(f.b).length===1,s=f=>f.w*100+(end(f)?0:1000)+Math.min(99,L(f)/10);cut=s(l[i])<s(l[j])?l[i]:l[j]}}if(cut)break}
   if(cut){E=E.filter(e=>!(e.a===cut.a&&e.b===cut.b||e.a===cut.b&&e.b===cut.a));ch=true;continue}
   // 4. trim little stubs, then run roads straight through corners where nothing meets
   const stub=E.find(e=>(arms.get(e.a).length===1||arms.get(e.b).length===1)&&L(e)<105);if(stub){E=E.filter(e=>e!==stub);ch=true;continue}
   for(const[k,l]of arms)if(l.length===2&&l[0].b!==l[1].b){const f=flip(l[0]),g=l[1],m=f.w>=g.w?f:g;E=E.filter(e=>e.a!==k&&e.b!==k);E.push({a:f.a,b:g.b,p:[...f.p,...g.p.slice(1)],w:Math.max(f.w,g.w),name:m.name});P.delete(k);ch=true;break}
   if(ch){pass=Math.min(pass,40);if(++uid>4000)break;continue}break}
  // the biggest connected piece is the town
  const seen=new Map();let top=null;for(const k of P.keys())if(!seen.has(k)){const c=[k];seen.set(k,c);for(let i=0;i<c.length;i++)for(const e of E){const o=e.a===c[i]?e.b:e.b===c[i]?e.a:null;if(o&&!seen.has(o)){seen.set(o,c);c.push(o)}}if(!top||c.length>top.length)top=c}
  const keep=new Set(top||[]);E=E.filter(e=>keep.has(e.a));return{P,E,J:Object.values(deg(E)).filter(v=>v>2).length}};
 let g;for(const m of[1.5,.8,.5]){g=attempt(m);if(g.J>=7)break}
 if(!g.J)throw Error('noroads');
 // short city blocks get stretched so there is room to queue
 const ls=g.E.map(e=>plen(e.p)).sort((a,b)=>a-b),z=clamp(175/ls[ls.length*.4|0],1,1.8),dg=deg(g.E),N={},E=[];
 for(const[k,p]of g.P)if(dg[k])N[k]={id:k,x:p.x*z,y:p.y*z};
 for(const e of g.E){const p=thin(e.p.map(q=>[q[0]*z,q[1]*z]),6),A=N[e.a],B=N[e.b];E.push({name:e.name,w:e.w,a:e.a,b:e.b,via:p.slice(1,-1).filter(q=>Math.hypot(q[0]-A.x,q[1]-A.y)>30&&Math.hypot(q[0]-B.x,q[1]-B.y)>30)})}
 const js=Object.values(N).filter(n=>dg[n.id]>2);for(const n of js)n.sig=sig.some(s=>Math.hypot(s[0]*z-n.x,s[1]*z-n.y)<50*z);
 const title=n=>{const c={};for(const e of E)if(e.a===n.id||e.b===n.id)c[e.name]=(c[e.name]||0)+e.w;return Object.keys(c).sort((a,b)=>(a==='Side road')-(b==='Side road')||c[b]-c[a]).slice(0,2).join(' & ')};
 js.sort((a,b)=>Math.hypot(a.x,a.y)-Math.hypot(b.x,b.y));const near=js.slice(0,8).sort((a,b)=>(b.sig?1:0)-(a.sig?1:0)||Math.hypot(a.x,a.y)-Math.hypot(b.x,b.y)).slice(0,5).map(n=>({id:n.id,name:title(n),sig:!!n.sig,far:Math.round(Math.hypot(n.x,n.y)/z)}));
 const water=[];for(const e of els)if(e.type==='way'&&e.geometry&&!e.tags.highway)water.push({pts:thin(e.geometry.map(xy).filter(p=>!e.tags.waterway||Math.hypot(...p)<1500).map(q=>[q[0]*z,q[1]*z]),8),w:e.tags.waterway&&e.tags.natural!=='water'?30*z:0});
 return{name,N,E,start:near[0].id,near,water:water.filter(w=>w.pts.length>1),parks:[],real:true}}
/* ---------- sound: the town plays itself ---------- */
// every home has a note, every light has a tick, and the chords follow the time of day
const AU={ctx:null,on:true,n:0,t0:0,chord:0,nextPad:0,rain:null,siren:null};try{AU.on=localStorage.getItem('stoplight-mute')!=='1'}catch{}
const MODES=[[0,146.8,[0,3,5,7,10]],[5,174.6,[0,2,4,7,9]],[10,196,[0,2,4,7,9]],[16,164.8,[0,3,5,7,10]],[20,146.8,[0,3,5,7,10]]],PADS=[[0,7,16],[-3,4,12],[5,9,16],[-5,2,11]],PADN=[[0,7,15],[-4,3,12],[-2,5,14],[3,7,15]];
const scale=()=>MODES.filter(m=>m[0]<=hr()).at(-1);
function audioInit(C){const c=AU.ctx=C,m=AU.out=c.createGain(),z=c.createDynamicsCompressor();m.gain.value=.75;z.threshold.value=-16;z.ratio.value=5;m.connect(z);z.connect(c.destination);
 const d=c.createDelay(1),f=c.createGain(),l=c.createBiquadFilter(),w=AU.wet=c.createGain();d.delayTime.value=.31;f.gain.value=.36;l.type='lowpass';l.frequency.value=1900;w.gain.value=.4;w.connect(d);d.connect(l);l.connect(f);f.connect(d);l.connect(m);
 const b=AU.noise=c.createBuffer(1,c.sampleRate*2,c.sampleRate),q=b.getChannelData(0);let v=0;for(let i=0;i<q.length;i++){v=v*.6+(Math.random()*2-1)*.4;q[i]=v}}
function wake(){if(!AU.on)return;try{if(!AU.ctx){const K=window.AudioContext||window.webkitAudioContext;if(!K)return;audioInit(new K())}if(AU.ctx.state==='suspended')AU.ctx.resume().catch(()=>{})}catch{AU.on=false}}
function mute(q){AU.on=!q;try{localStorage.setItem('stoplight-mute',q?'1':'0')}catch{}if(q)AU.ctx?.suspend().catch(()=>{});else wake()}
const live2=()=>AU.on&&AU.ctx&&(AU.ctx.state==='running'||AU.off);
function tone(f,{t=0,type='sine',a=.004,d=.4,g=.08,pan=0,wet=1,to,cut}={}){if(!live2())return;const c=AU.ctx,s=c.currentTime+t,o=c.createOscillator(),v=c.createGain();o.type=type;o.frequency.setValueAtTime(f,s);if(to)o.frequency.exponentialRampToValueAtTime(to,s+d);v.gain.setValueAtTime(0,s);v.gain.linearRampToValueAtTime(g,s+a);v.gain.exponentialRampToValueAtTime(.0004,s+a+d);let n=o;if(cut){const l=c.createBiquadFilter();l.type='lowpass';l.frequency.value=cut;n.connect(l);n=l}n.connect(v);n=v;if(pan&&c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=clamp(pan,-.8,.8);v.connect(p);n=p}n.connect(AU.out);if(wet)n.connect(AU.wet);o.start(s);o.stop(s+a+d+.05)}
function hiss(g,d,f,t=0,type='bandpass'){if(!live2())return;const c=AU.ctx,s=c.currentTime+t,b=c.createBufferSource(),l=c.createBiquadFilter(),v=c.createGain();b.buffer=AU.noise;l.type=type;l.frequency.value=f;v.gain.setValueAtTime(g,s);v.gain.exponentialRampToValueAtTime(.0004,s+d);b.connect(l);l.connect(v);v.connect(AU.out);b.start(s,Math.random());b.stop(s+d)}
const note=(i,oct=1)=>{const[,r,sc]=scale();return r*oct*2**(sc[((i%5)+5)%5]/12)*2**Math.floor(i/5)};
const recent={};const gap=(k,s)=>{const t=performance.now()/1000;if(!AU.off&&t-(recent[k]||-9)<s)return false;recent[k]=t;return true};
const panOf=(x,y)=>{if(!cam)return 0;return clamp(((x-cam.x)*Math.cos(cam.az)-(y-cam.z)*Math.sin(cam.az))/(cam.d*.4),-1,1)};
const SFX={
 home(g,ok){if(!gap('home',.07))return;const i=PAL.indexOf(g.col);tone(note(i<0?2:i%8,2),{type:'triangle',d:ok?.9:.5,g:ok?.15:.095,pan:panOf(g.x,g.y)});if(ok)tone(note((i<0?2:i%8)+2,4),{t:.05,d:.7,g:.05,pan:panOf(g.x,g.y)})},
 light(n){if(gap('light',.12))tone(note(n.ph>3?0:2,4),{d:.07,g:.05,pan:panOf(n.x,n.y),wet:0})},
 honk(x,y){if(!gap('honk',1.6))return;const g=.075*clamp(420/(cam?.d||600),.35,1.3),p=panOf(x,y),k=.92+Math.random()*.2;for(const t of[0,.17]){tone(392*k,{t,type:'square',d:.12,g,cut:1300,pan:p,wet:0});tone(494*k,{t,type:'square',d:.12,g,cut:1300,pan:p,wet:0})}},
 crash(){hiss(.5,.5,700,0,'lowpass');hiss(.22,.25,2600,.03);tone(90,{d:.5,g:.16,to:45})},
 up(l=1){[0,2,4,7].slice(0,2+l).forEach((i,k)=>tone(note(i,2),{t:k*.075,type:'triangle',d:.9,g:.085}))},
 street(){[0,4,7,9].forEach((i,k)=>tone(note(i,2),{t:k*.11,d:1.4,g:.06}))},
 tap(){tone(660,{d:.06,g:.11,wet:0})},snap(){tone(520,{d:.07,g:.13,type:'triangle',wet:0});tone(780,{t:.05,d:.09,g:.11,type:'triangle',wet:0})},
 coin(){tone(note(7,2),{d:.5,g:.11});tone(note(9,2),{t:.09,d:.9,g:.12})},
 win(){[0,2,4,5,7,9].forEach((i,k)=>tone(note(i,2),{t:k*.1,type:'triangle',d:1.6,g:.085}));[0,4,7].forEach(i=>tone(note(i,1),{t:.62,d:3,g:.06}))},
 lose(){[4,2,1,0].forEach((i,k)=>tone(note(i,1),{t:k*.2,type:'triangle',d:1.1,g:.1}))},
 dawn(){[7,4,5].forEach((i,k)=>tone(note(i,2),{t:k*.24,d:2,g:.05}))},
 beat(){if(gap('beat',.62)){tone(62,{d:.16,g:.2,to:44,wet:0});tone(62,{t:.17,d:.12,g:.12,to:44,wet:0})}}};
// slow parts: chords, rain, siren. Called once a frame
function audioTick(){if(!AU.ctx||!AU.on)return;const c=AU.ctx,t=c.currentTime,play=mode==='play'&&speed>0||mode==='menu',nt=hr()>=20||hr()<5.5;
 if(document.hidden)return;
 if(play&&t>AU.nextPad){AU.nextPad=t+5.6;const[,r]=scale(),ch=(nt||hr()>=16?PADN:PADS)[AU.chord++%4];for(const i of ch){for(const dt of[-3,3]){const o=c.createOscillator(),v=c.createGain(),l=c.createBiquadFilter();o.type='triangle';o.detune.value=dt;o.frequency.value=r*2**(i/12);l.type='lowpass';l.frequency.value=nt?420:620;v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(.021,t+2.4);v.gain.linearRampToValueAtTime(0,t+7.4);o.connect(l);l.connect(v);v.connect(AU.out);o.start(t);o.stop(t+7.5)}}
  if(mode==='play')tone(r/2,{a:.6,d:4.5,g:.05,wet:0})}
 const wet=S.rain>0&&mode==='play'&&!S.snowy;if(wet&&!AU.rain){const b=c.createBufferSource(),l=c.createBiquadFilter(),v=c.createGain();b.buffer=AU.noise;b.loop=true;l.type='highpass';l.frequency.value=900;v.gain.value=0;b.connect(l);l.connect(v);v.connect(AU.out);b.start();AU.rain={b,v}}
 if(AU.rain){AU.rain.v.gain.setTargetAtTime(wet&&speed?.05:0,t,.7);if(!wet&&AU.rain.v.gain.value<.001){AU.rain.b.stop();AU.rain=null}}
 const am=mode==='play'&&S.amb&&speed>0;if(am&&!AU.siren){const o=c.createOscillator(),l=c.createBiquadFilter(),v=c.createGain();o.type='triangle';l.type='lowpass';l.frequency.value=1500;v.gain.value=0;o.connect(l);l.connect(v);v.connect(AU.out);v.connect(AU.wet);o.start();AU.siren={o,v}}
 if(AU.siren){const p=S.amb?.c,near=p?.px!=null?clamp(260/Math.max(120,cam.d*.6+Math.hypot(p.px-cam.x,p.pz-cam.z)),.15,1):.2;AU.siren.o.frequency.setTargetAtTime(t%1<.5?620:830,t,.02);AU.siren.v.gain.setTargetAtTime(am?.03*near:0,t,.15);if(!am&&AU.siren.v.gain.value<.0008){AU.siren.o.stop();AU.siren=null}}}
for(const e of['pointerdown','keydown','touchend'])addEventListener(e,wake,{capture:true,passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden)AU.ctx?.suspend().catch(()=>{});else if(AU.on)AU.ctx?.resume().catch(()=>{})});
/* ---------- little rewards: pops, rings, confetti, honks ---------- */
const FX={rings:[],bits:[],pops:0};
const quiet=()=>mode!=='play';
function pop(x,y,z,txt,cls){if(FX.pops>11||still||!W3||document.hidden)return;const v=new T3.Vector3(x,y,z).project(W3.c);if(v.z>1||Math.abs(v.x)>1||Math.abs(v.y)>1)return;const b=document.createElement('b');b.className='pop '+cls;b.textContent=txt;b.style.left=(v.x+1)/2*VW+'px';b.style.top=(1-v.y)/2*VH+'px';$('ov').append(b);FX.pops++;const done=()=>{if(b.isConnected){b.remove();FX.pops--}};b.onanimationend=done;setTimeout(done,1600)}
function ringAt(x,y,color,r=16,life=.8){if(still||!W3)return;let g=FX.rings.find(q=>q.t>=q.life);if(!g){if(FX.rings.length>22)return;const m=new T3.Mesh(W3.ring(.86,1,40),new T3.MeshBasicMaterial({transparent:true,depthWrite:false}));m.renderOrder=3;W3.sc.add(m);g={m};FX.rings.push(g)}Object.assign(g,{t:0,life,r});g.m.position.set(x,1.5,y);g.m.material.color.set(color)}
const CONF=['#ff5a62','#ffcf4a','#2fd48c','#5c7cfa','#ff8fc0','#ffffff'];
function burst(x,y,n=34,p=1){if(still||!W3)return;for(let i=0;i<n;i++){const a=Math.random()*TAU,s=(8+Math.random()*22)*p;FX.bits.push({x,y:4,z:y,vx:Math.cos(a)*s,vz:Math.sin(a)*s,vy:(26+Math.random()*30)*Math.sqrt(p),r:Math.random()*9,w:4+Math.random()*9,c:CONF[i%6],t:0,s:(.9+Math.random()*.9)*p})}if(FX.bits.length>240)FX.bits.splice(0,FX.bits.length-240)}
const buzz=ms=>{try{navigator.vibrate?.(ms)}catch{}};
const fx={
 home(c,ok){if(quiet())return;const g=c.to;SFX.home(g,ok);ringAt(g.x,g.y,ok?'#ffcf4a':g.col,ok?34:26);if(speed<=3)pop(g.x,30,g.y,ok?'+2':'+1',ok?'gold':'')},
 light(n){if(!quiet()&&opened().length<7)SFX.light(n)},
 honk(c){if(quiet())return;const x=c.px,y=c.pz;if(x==null)return;SFX.honk(x,y);if(speed<=3&&cam&&cam.d<900)pop(x,9,y,'honk!','mad')},
 crash(k){if(quiet())return;SFX.crash();buzz(40);const p=at(k.e,k.d,k.s);ringAt(p[0],p[1],'#e2343f',60,1.2);shake=.5},
 up(n){SFX.up(n.lvl);burst(n.x,n.y,30+n.lvl*12);ringAt(n.x,n.y,'#ffcf4a',70,1);buzz(15)},
 street(n){SFX.street();burst(n.x,n.y,26)},
 siren(){},saved(c,ok){if(quiet())return;if(ok){SFX.coin();burst(c.to.x,c.to.y,40);pop(c.to.x,34,c.to.y,'+20','gold')}else SFX.lose()},
 tap(){SFX.tap();buzz(8)}};
let shake=0;
function fxDraw(dt){const G=W3;for(const g of FX.rings){g.t+=dt;const u=Math.min(1,g.t/g.life);g.m.visible=u<1;if(u<1){const s=8+(g.r-8)*(1-(1-u)**3);g.m.scale.set(s,1,s);g.m.material.opacity=(1-u)*.85}}
 let k=0;const I=G.conf;FX.bits=FX.bits.filter(b=>{b.t+=dt;b.vy-=62*dt;b.vx*=1-dt*1.3;b.vz*=1-dt*1.3;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;b.r+=b.w*dt;if(b.y<.4||b.t>4)return false;G.m1.makeRotationFromEuler(G.eu.set(b.r,b.r*.7,b.r*.4));G.m1.scale(V.set(b.s,b.s*.25,b.s*.65));G.m1.setPosition(b.x,b.y,b.z);I.setMatrixAt(k,G.m1);I.setColorAt(k++,col(b.c));return true});I.count=k;if(k){I.instanceMatrix.needsUpdate=true;I.instanceColor.needsUpdate=true}shake=Math.max(0,shake-dt*1.4)}
/* ---------- 3D world ---------- */
const cv=$('c'),T3=window.THREE,RY=1.1,DMIN=40,still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const lerp=(a,b,f)=>a+(b-a)*f,rnd=(s=>()=>((s=Math.imul(s^s>>>15,s|1)+0x6D2B79F5|0,(s^s>>>14)>>>0)/4294967296));
let VW=1,VH=1,cam=null,goal=null,dirty=true,W3=null,clockT=0;
const TH3=()=>THEMES[M?.theme]||THEMES.river;
const mix=(a,b,f)=>'rgb('+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-f)+parseInt(b.slice(i,i+2),16)*f))+')';
function sky(){const KEY=TH3().key,h=hr();let i=0;while(KEY[i+1][0]<=h)i++;const a=KEY[i],b=KEY[i+1],f=(h-a[0])/(b[0]-a[0]);return{h,g:mix(a[1],b[1],f),w:mix(a[2],b[2],f),p:mix(a[3],b[3],f),d:lerp(a[4],b[4],f)}}
// soften every bend so roads and cars curve instead of kinking
function rounded(p,r=30){if(p.length<3)return p;const o=[p[0]];for(let i=1;i<p.length-1;i++){const a=p[i-1],b=p[i],c=p[i+1],l1=Math.hypot(a[0]-b[0],a[1]-b[1])||1,l2=Math.hypot(c[0]-b[0],c[1]-b[1])||1,q=Math.min(r,l1*.45,l2*.45),A=[b[0]+(a[0]-b[0])/l1*q,b[1]+(a[1]-b[1])/l1*q],C=[b[0]+(c[0]-b[0])/l2*q,b[1]+(c[1]-b[1])/l2*q];
 for(let k=0;k<=6;k++){const u=k/6,v=1-u;o.push([v*v*A[0]+2*u*v*b[0]+u*u*C[0],v*v*A[1]+2*u*v*b[1]+u*u*C[1]])}}o.push(p.at(-1));return o}
const dseg=(x,y,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],t=clamp(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1),0,1);return Math.hypot(x-a[0]-dx*t,y-a[1]-dy*t)};
const dpoly=(x,y,p)=>{let m=1e9;for(let i=1;i<p.length;i++)m=Math.min(m,dseg(x,y,p[i-1],p[i]));return m};
const yaw=(hx,hz)=>Math.atan2(-hz,hx);
/* geometry kit */
let V,Q,Sc,UP,ZERO;
const mat=(x,y,z,r=0,sx=1,sy=sx,sz=sx,o=new T3.Matrix4())=>o.compose(V.set(x,y,z),Q.setFromAxisAngle(UP,r),Sc.set(sx,sy,sz));
class Kit{constructor(){this.p=[];this.n=[];this.c=[]}
 add(g,m,hex){g=g.index?g.toNonIndexed():g;const P=g.attributes.position,N=g.attributes.normal,nm=new T3.Matrix3().getNormalMatrix(m),v=new T3.Vector3(),c=new T3.Color(hex);
  for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(m);this.p.push(v.x,v.y,v.z);v.fromBufferAttribute(N,i).applyMatrix3(nm).normalize();this.n.push(v.x,v.y,v.z);this.c.push(c.r,c.g,c.b)}return this}
 tri(a,b,c,n,hex){const k=new T3.Color(hex);for(const q of[a,b,c]){this.p.push(...q);this.n.push(...n);this.c.push(k.r,k.g,k.b)}}
 ribbon(pts,hw,y0,y1,hex){const L=[],R=[];pts.forEach((p,i)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,ny=(b[0]-a[0])/l;L.push([p[0]-nx*hw,p[1]-ny*hw,-nx,-ny]);R.push([p[0]+nx*hw,p[1]+ny*hw,nx,ny])});
  for(let i=1;i<pts.length;i++){const a=L[i-1],b=L[i],c=R[i],d=R[i-1],t=q=>[q[0],y1,q[1]],u=q=>[q[0],y0,q[1]],up=[0,1,0];this.tri(t(a),t(d),t(c),up,hex);this.tri(t(a),t(c),t(b),up,hex);
   if(y1>y0){for(const[s,e]of[[b,a],[d,c]]){const n=[s[2],0,s[3]];this.tri(t(s),t(e),u(e),n,hex);this.tri(t(s),u(e),u(s),n,hex)}}}return this}
 geo(){const g=new T3.BufferGeometry();g.setAttribute('position',new T3.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T3.Float32BufferAttribute(this.n,3));g.setAttribute('color',new T3.Float32BufferAttribute(this.c,3));return g}}
const tex=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T3.CanvasTexture(c);t.anisotropy=8;return t};
const prof=(pts,depth,bv)=>{const s=new T3.Shape();pts.forEach((p,i)=>i?s.lineTo(p[0],p[1]):s.moveTo(p[0],p[1]));s.closePath();const g=new T3.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelThickness:bv,bevelSize:bv,bevelSegments:3});g.translate(0,0,-depth/2);return g};
const I3=()=>new T3.Matrix4();
function init3(){
 V=new T3.Vector3();Q=new T3.Quaternion();Sc=new T3.Vector3();UP=new T3.Vector3(0,1,0);ZERO=new T3.Matrix4().makeScale(0,0,0);
 const r=new T3.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});r.shadowMap.enabled=true;r.shadowMap.type=T3.PCFSoftShadowMap;
 const sc=new T3.Scene();sc.fog=new T3.Fog('#fff0bf',500,2000);sc.background=new T3.Color('#fff0bf');
 const c=new T3.PerspectiveCamera(30,1,2,6000),ghost=new T3.PerspectiveCamera(30,1,1,9000);
 const amb=new T3.HemisphereLight('#fff','#ffe9d0',.7),sun=new T3.DirectionalLight('#fff',.5);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0006;sc.add(amb,sun,sun.target);
 const flat=o=>new T3.MeshBasicMaterial(o),lam=o=>new T3.MeshLambertMaterial(o);
 const big=new T3.PlaneGeometry(16000,16000);big.rotateX(-Math.PI/2);
 const ground=new T3.Mesh(big,flat({color:'#fff0bf'})),shade=new T3.Mesh(big,new T3.ShadowMaterial({opacity:.16,color:'#1c2550'}));shade.position.y=.3;shade.receiveShadow=true;shade.renderOrder=1;sc.add(ground,shade);
 const glow=tex(64,64,(x,w)=>{const g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.25,'rgba(255,255,255,.5)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,w,w)});
 const beamT=tex(128,64,(x)=>{const g=x.createRadialGradient(4,32,0,4,32,122);g.addColorStop(0,'rgba(255,240,190,.9)');g.addColorStop(1,'rgba(255,240,190,0)');x.fillStyle=g;x.beginPath();x.moveTo(0,24);x.lineTo(128,0);x.lineTo(128,64);x.lineTo(0,40);x.fill()});
 const inst=(g,m,n,o={})=>{const k=new T3.InstancedMesh(g,m,n);k.frustumCulled=false;k.castShadow=!!o.cast;k.receiveShadow=!!o.recv;if(o.color){const w=new T3.Color('#fff');for(let i=0;i<n;i++)k.setColorAt(i,w)}k.count=0;sc.add(k);return k};
 // cars, x is forward
 const wheel=new T3.CylinderGeometry(.98,.98,.8,18);wheel.rotateX(Math.PI/2);const hub=new T3.CylinderGeometry(.52,.52,.86,12);hub.rotateX(Math.PI/2);const box=new T3.BoxGeometry(1,1,1);
 const mk=van=>{const body=new Kit(),trim=new Kit(),head=new Kit(),tail=new Kit(),bl=new Kit(),br=new Kit(),I=I3();
  body.add(prof(van?[[-4.2,.95],[4.1,.95],[4.2,2.2],[3.5,2.75],[-4.2,2.75]]:[[-4.1,.95],[4.1,.95],[4.2,1.75],[3.7,2.1],[-4,2.2],[-4.2,1.8]],3.4,.32),I,'#fff');
  trim.add(prof(van?[[-3.9,2.9],[3,2.9],[2.1,4.1],[-3.9,4.1]]:[[-3.3,2.3],[1.9,2.3],[.7,3.4],[-2.6,3.4]],2.7,.28),I,'#2a3357');
  body.add(prof(van?[[-3.95,4.2],[1.9,4.2],[1.6,4.6],[-3.8,4.6]]:[[-2.6,3.55],[.55,3.55],[.35,3.75],[-2.4,3.75]],2.7,.24),I,'#fff');
  if(van)body.add(box,mat(-2.9,3.5,0,0,2.3,1.6,3.36),'#fff');
  for(const x of[-2.65,2.65])for(const z of[-1.72,1.72]){trim.add(wheel,mat(x,.98,z),'#20264a');trim.add(hub,mat(x,.98,z),'#c9cde0')}
  trim.add(box,mat(4.42,1.15,0,0,.3,.35,2.6),'#20264a');
  for(const z of[-1.35,1.35]){head.add(box,mat(4.42,1.8,z,0,.32,.55,.8),'#fff');tail.add(box,mat(-4.45,1.8,z,0,.3,.5,.85),'#fff')}
  for(const[k,z]of[[bl,-1.95],[br,1.95]]){k.add(box,mat(4.1,1.75,z,0,.5,.4,.3),'#fff');k.add(box,mat(-4.2,1.8,z,0,.45,.45,.3),'#fff')}
  const N=420,vb=()=>flat({vertexColors:false}),m={body:inst(body.geo(),lam({}),N,{cast:1,recv:1,color:1}),trim:inst(trim.geo(),lam({vertexColors:true}),N),head:inst(head.geo(),flat({color:'#fffbe6'}),N),tail:inst(tail.geo(),vb(),N,{color:1}),bl:inst(bl.geo(),vb(),N,{color:1}),br:inst(br.geo(),vb(),N,{color:1})};
  const bg=new T3.PlaneGeometry(34,15);bg.rotateX(-Math.PI/2);bg.translate(21.5,.25,0);m.beam=inst(bg,flat({map:beamT,transparent:true,blending:T3.AdditiveBlending,depthWrite:false}),N);
  for(const k in m)if(k!=='body')m[k].instanceMatrix=m.body.instanceMatrix;return m};
 // trees and street lamps
 const tk=new Kit(),ball=new T3.IcosahedronGeometry(1,2);tk.add(new T3.CylinderGeometry(.5,.7,4,7),mat(0,2,0),'#a5714f').add(ball,mat(0,7,0,0,4,4.6,4),'#fff').add(ball,mat(1.8,5.4,1.2,0,2.6),'#f0f4e4');
 const pine=new Kit(),palm=new Kit(),cone=(a,h)=>new T3.ConeGeometry(a,h,9);pine.add(new T3.CylinderGeometry(.5,.6,3,7),mat(0,1.5,0),'#8d6a58');[[4.6,6,5],[3.7,5.4,8.4],[2.6,4.8,11.6]].forEach(([a,h,y],i)=>pine.add(cone(a,h),mat(0,y,0),'#fff').add(cone(a*.62,h*.5),mat(0,y+h*.27,0),'#ffffff'));
 for(let i=0;i<5;i++)palm.add(new T3.CylinderGeometry(.42-.03*i,.5-.03*i,2.5,7),mat(.12*i*i*.5,1.2+i*2.3,0),'#c39a72');for(let i=0;i<7;i++){const t=i/7*TAU,g=new T3.SphereGeometry(1,7,5);g.scale(3.6,.34,.95);g.translate(3,0,0);g.rotateZ(-.42);g.rotateY(t);palm.add(g,mat(1.05,12.3,0),i%2?'#fff':'#eef6e8')}palm.add(ball,mat(1,11.7,0,0,.7),'#c98d5e');
 const lk=new Kit();lk.add(new T3.CylinderGeometry(.22,.34,15,7),mat(0,7.5,0),'#5b6595').add(box,mat(0,15,-2,0,.35,.35,4.4),'#5b6595');
 const pool=new T3.PlaneGeometry(46,46);pool.rotateX(-Math.PI/2);
 const blockG=new T3.BoxGeometry(1,1,1);blockG.translate(0,.5,0);
 const pr=new T3.BufferGeometry();{const k=new Kit(),a=[-.5,0,-.5],b=[.5,0,-.5],cc=[.5,0,.5],d=[-.5,0,.5],e=[-.5,1,0],f=[.5,1,0],w='#fff',n1=[0,.7,.7],n2=[0,.7,-.7];k.tri(d,cc,f,n1,w);k.tri(d,f,e,n1,w);k.tri(b,a,e,n2,w);k.tri(b,e,f,n2,w);k.tri(a,d,e,[-1,0,0],w);k.tri(cc,b,f,[1,0,0],w);const g=k.geo();for(const q in g.attributes)pr.setAttribute(q,g.attributes[q])}
 const win=new T3.PlaneGeometry(2,2.7);
 // signal marks painted on the road
 const shp=p=>{const s=new T3.Shape();p.forEach((q,i)=>i?s.lineTo(q[0],-q[1]):s.moveTo(q[0],-q[1]));const g=new T3.ShapeGeometry(s);g.rotateX(-Math.PI/2);return g};
 const paint=()=>flat({side:T3.DoubleSide}),ring=(a,b,n=72)=>{const g=new T3.RingGeometry(a,b,n,1,-Math.PI/2);g.rotateX(-Math.PI/2);return g};
 const loopS=new T3.Shape();loopS.moveTo(-4,-3.6);loopS.lineTo(4,-3.6);loopS.lineTo(4,3.6);loopS.lineTo(-4,3.6);const hole=new T3.Path();hole.moveTo(-3.3,-2.9);hole.lineTo(-3.3,2.9);hole.lineTo(3.3,2.9);hole.lineTo(3.3,-2.9);loopS.holes.push(hole);const loopG=new T3.ShapeGeometry(loopS);loopG.rotateX(-Math.PI/2);
 const lamp=new T3.SphereGeometry(1,14,10);lamp.scale(.5,1,1);
 const signT=tex(256,256,x=>{x.translate(128,128);const o=(r,c)=>{x.fillStyle=c;x.beginPath();for(let i=0;i<8;i++)x.lineTo(r*Math.cos((i+.5)*TAU/8),r*Math.sin((i+.5)*TAU/8));x.fill()};o(128,'#fff');o(118,'#d8343f');x.fillStyle='#fff';x.font='800 78px Overpass,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('STOP',0,6)});
 const pts=new T3.BufferGeometry(),PN=900;pts.setAttribute('position',new T3.Float32BufferAttribute(new Float32Array(PN*3),3));pts.setAttribute('color',new T3.Float32BufferAttribute(new Float32Array(PN*3),3));
 const halo=new T3.Points(pts,new T3.PointsMaterial({size:13,map:glow,transparent:true,blending:T3.AdditiveBlending,depthWrite:false,vertexColors:true}));halo.frustumCulled=false;sc.add(halo);
 const rg=new T3.BufferGeometry(),RN=420;rg.setAttribute('position',new T3.Float32BufferAttribute(new Float32Array(RN*6),3));const rain=new T3.LineSegments(rg,new T3.LineBasicMaterial({color:'#5f86d8',transparent:true,opacity:.45,fog:false}));rain.frustumCulled=false;rain.visible=false;sc.add(rain);
 const dash=new T3.PlaneGeometry(1,1);dash.rotateX(-Math.PI/2);
 const sel3=new T3.Mesh(ring(29,31.5),flat({transparent:true,opacity:.95}));sel3.position.y=.6;sel3.visible=false;sc.add(sel3);
 W3={r,sc,c,ghost,amb,sun,ground,shade,halo,PN,rain,RN,sel3,ring,glow,flat,lam,box,ball,inst,cars:[mk(false),mk(true)],waterM:flat({}),bankM:flat({}),parkM:flat({}),solid:lam({vertexColors:true,side:T3.DoubleSide}),nameMs:[],
  treeG:[tk.geo(),pine.geo(),palm.geo()],trees:inst(tk.geo(),lam({vertexColors:true}),700,{cast:1,color:1}),lamps:inst(lk.geo(),lam({vertexColors:true}),160,{cast:1}),pools:inst(pool,flat({map:glow,transparent:true,color:'#ffd98a',blending:T3.AdditiveBlending,depthWrite:false}),160),bulbs:inst(box,flat({}),160),
  blocks:inst(blockG,lam({}),520,{cast:1,recv:1,color:1}),roofs:inst(pr,lam({side:T3.DoubleSide}),520,{cast:1,color:1}),winA:inst(win,flat({}),6000),winB:inst(win,flat({}),6000),
  bars:inst(shp([[-1.1,-4.3],[1.1,-4.3],[1.1,4.3],[-1.1,4.3]]),paint(),160,{color:1}),chev:inst(shp([[-2.6,-3.8],[.2,-3.8],[4,0],[.2,3.8],[-2.6,3.8],[1.2,0]]),paint(),160),left:inst(shp([[-2.6,1],[1,1],[1,-1.6],[-.8,-1.6],[2,-5],[4.8,-1.6],[3,-1.6],[3,3],[-2.6,3]]),paint(),160),
  loops:inst(loopG,paint(),320,{color:1}),lampI:inst(lamp,flat({}),480,{color:1}),signs:inst((()=>{const g=new T3.PlaneGeometry(6.6,6.6);g.rotateY(-Math.PI/2);return g})(),flat({map:signT,transparent:true,alphaTest:.5}),160),
  conf:inst(box,flat({side:T3.DoubleSide}),260,{color:1}),m1:new T3.Matrix4(),eu:new T3.Euler(),
  peds:inst((()=>{const q=new Kit(),c=new T3.CylinderGeometry(.5,.62,1.9,9);return q.add(c,mat(0,1.5,0),'#fff').add(ball,mat(0,3.05,0,0,.62),'#ffd9bd').add(new T3.CylinderGeometry(.34,.34,.7,6),mat(0,.35,0),'#3a4272').geo()})(),lam({vertexColors:true}),260,{cast:1,color:1}),
  ambL:[inst(box,flat({}),3,{color:1}),inst(box,flat({}),3,{color:1})],
  snow:(()=>{const g=new T3.BufferGeometry();g.setAttribute('position',new T3.Float32BufferAttribute(new Float32Array(700*3),3));const p=new T3.Points(g,new T3.PointsMaterial({size:2.6,map:glow,color:'#ffffff',transparent:true,depthWrite:false,fog:false}));p.frustumCulled=false;p.visible=false;sc.add(p);return p})(),boats:[],
  foam:inst(dash,flat({color:'#fff',transparent:true,opacity:.5}),60),stat:null,press:new Map(),pulse:new Map(),crash:null,crashOf:null,B:[],names:[]};
 W3.qual=0;try{W3.qual=clamp(+localStorage.getItem('stoplight-quality')||0,0,3)}catch{}W3.chev.material.color.set('#12b06d');W3.left.material.color.set('#12b06d');
}
/* town pieces that only change when the map grows */
function scenery(){ // one plan per map: which plots hold a building or a tree
 const rand=rnd(7),B=[],Tr=[],P=[];for(const n of Object.values(M.N))P.push(n);
 let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const n of P){a=Math.min(a,n.x);b=Math.min(b,n.y);c=Math.max(c,n.x);d=Math.max(d,n.y)}
 const X0=M.N[M.start],FAR=M.real?760:1e9;const step=31,LK=TH3().leaf,RF=TH3().roof,WALL=['#ffffff','#fff8ee','#f3f4ff','#ffeee6','#e9f4f6'],ROOF=RF||['#f4845f','#5c7cfa','#ffc145','#3bb3a6','#e4709e'],GR=LK||['#8ccf7a','#a9d977','#6fc08a','#bfe08a'];if(M.real){a=Math.max(a,X0.x-FAR);c=Math.min(c,X0.x+FAR);b=Math.max(b,X0.y-FAR);d=Math.min(d,X0.y+FAR)}
 for(let X=a-70;X<c+70;X+=step)for(let Y=b-70;Y<d+70;Y+=step){const x=X+(rand()-.5)*7,y=Y+(rand()-.5)*7;let m=1e9,e0=null;for(const e of M.E){const q=dpoly(x,y,e.pts);if(q<m){m=q;e0=e}}
  if(m<25||m>120)continue;if(M.wat.some(w=>w.w?dpoly(x,y,w.pts)<w.w/2+15:inside(x,y,w.pts)||dpoly(x,y,w.pts)<14))continue;if(P.some(n=>Math.hypot(n.x-x,n.y-y)<38))continue;
  const near=M.E.filter(e=>dpoly(x,y,e.pts)<95),park=M.parks.some(p=>Math.hypot(p[0]-x,p[1]-y)<p[2]+14);if(park)continue;
  if(m<31||rand()<.3){for(let k=0;k<1+rand()*2;k++)Tr.push({x:x+(rand()-.5)*16*(m>38),y:y+(rand()-.5)*16*(m>38),s:.75+rand()*.6,col:GR[rand()*4|0],near,f:0});continue}
  let j=1;while(j<e0.pts.length-1&&dseg(x,y,e0.pts[j-1],e0.pts[j])>m+.1)j++;const p=e0.pts[j-1],q=e0.pts[j],s=Math.min(23,(m-16)*1.25),w=s*(.75+rand()*.25),l=s*(.75+rand()*.25),low=rand()<.42||m<36;
  B.push({x,y,r:yaw(q[0]-p[0],q[1]-p[1]),w,l,h:low?7+rand()*4:Math.min(42,10+(m-20)*(.2+rand()*.55)),low,col:WALL[rand()*5|0],roof:ROOF[rand()*5|0],near,f:0,go:0,wait:rand()*1.6})}
 for(const p of M.parks)for(let i=0;i<p[2]/4;i++){const t=rand()*TAU,q=Math.sqrt(rand())*p[2]*.85,x=p[0]+Math.cos(t)*q,y=p[1]+Math.sin(t)*q;if(M.E.some(e=>dpoly(x,y,e.pts)<20))continue;Tr.push({x,y,s:.9+rand()*.7,col:GR[rand()*4|0],near:M.E.filter(e=>dpoly(x,y,e.pts)<p[2]+60),f:0})}
 const O=(M.N[M.start]);B.sort((p,q)=>Math.hypot(p.x-O.x,p.y-O.y)-Math.hypot(q.x-O.x,q.y-O.y));B.length=Math.min(B.length,520);Tr.sort((p,q)=>Math.hypot(p.x-O.x,p.y-O.y)-Math.hypot(q.x-O.x,q.y-O.y));Tr.length=Math.min(Tr.length,700);
 const G=W3,wA=[],wB=[];G.trees.geometry=G.treeG[TH3().tree];
 B.forEach((o,i)=>{G.blocks.setMatrixAt(i,ZERO);G.roofs.setMatrixAt(i,ZERO);G.blocks.setColorAt(i,new T3.Color(o.col));G.roofs.setColorAt(i,new T3.Color(o.roof));o.win=[];const fl=Math.floor((o.h-1.5)/5);
  for(const[s,len,dep]of[[0,o.w,o.l],[1,o.l,o.w],[2,o.w,o.l],[3,o.l,o.w]]){const n=Math.floor((len-2)/4.4);for(let f=0;f<fl;f++)for(let k=0;k<n;k++){const t=(k-(n-1)/2)*4.4,z=dep/2+.12,lit=rand()<.5,L=lit?wA:wB;if(L.length>=6000)continue;const cs=[1,0,-1,0][s],sn=[0,1,0,-1][s];o.win.push([lit,L.length,t*cs+z*sn,3.6+f*5,-t*sn+z*cs,s*Math.PI/2]);L.push(1)}}});
 G.blocks.count=G.roofs.count=B.length;G.winA.count=wA.length;G.winB.count=wB.length;for(let i=0;i<wA.length;i++)G.winA.setMatrixAt(i,ZERO);for(let i=0;i<wB.length;i++)G.winB.setMatrixAt(i,ZERO);
 Tr.forEach((o,i)=>{G.trees.setMatrixAt(i,ZERO);G.trees.setColorAt(i,new T3.Color(o.col))});G.trees.count=Tr.length;
 for(const k of['blocks','roofs','winA','winB','trees'])G[k].instanceMatrix.needsUpdate=true;for(const k of['blocks','roofs','trees'])G[k].instanceColor.needsUpdate=true;
 G.B=B;G.Tr=Tr;
 // water and parks
 if(G.land)G.sc.remove(G.land);G.land=new T3.Group();G.sc.add(G.land);
 for(const w of M.wat){if(!w.w){const b=new Kit().ribbon([...w.pts,w.pts[0]],w.sea?9:5,.09,.09,'#fff').geo();G.land.add(new T3.Mesh(b,G.bankM))}if(w.w){for(const[m,hw,y]of[[G.bankM,w.w/2+4,.08],[G.waterM,w.w/2,.16]])G.land.add(new T3.Mesh(new Kit().ribbon(w.pts,hw,y,y,'#fff').geo(),m))}else{const s=new T3.Shape();w.pts.forEach((p,i)=>i?s.lineTo(p[0],p[1]):s.moveTo(p[0],p[1]));const g=new T3.ShapeGeometry(s);g.rotateX(Math.PI/2);const m=new T3.Mesh(g,G.waterM);m.position.y=.16;G.land.add(m)}}
 for(const b of G.boats)G.sc.remove(b.m);G.boats=[];boats();
 G.waterM.side=G.bankM.side=G.parkM.side=T3.DoubleSide;
 for(const p of M.parks)for(const[x,y,q]of[[p[0],p[1],p[2]],[p[0]+p[2]*.9,p[1]+p[2]*.35,p[2]*.6]]){const g=new T3.CircleGeometry(q,48);g.rotateX(-Math.PI/2);const m=new T3.Mesh(g,G.parkM);m.position.set(x,.1+q*.0004,y);G.land.add(m)}
}
// boats keep to open water: never under a bridge
function boats(){const G=W3,put=(path,col,s=1)=>{const k=new Kit();k.add(prof([[-4.4,0],[3.2,0],[5,1.7],[-4.8,1.7]],2.6,.35),I3(),col).add(new T3.CylinderGeometry(.16,.2,9,6),mat(.3,6,0),'#8a6a55');const t=new T3.Mesh(k.geo(),G.solid),w=new T3.Group(),v=new T3.BufferGeometry();v.setAttribute('position',new T3.Float32BufferAttribute([.6,2.4,0,.6,10.2,0,5,2.6,0,0,2.6,0,0,8.6,0,-3.6,2.8,0],3));w.add(t,new T3.Mesh(v,G.flat({color:'#ffffff',side:T3.DoubleSide})));t.castShadow=true;w.scale.setScalar(s);G.sc.add(w);G.boats.push({m:w,path,s:Math.random()*60,v:3+Math.random()*2,d:1,L:plen(path)})};
 for(const w of M.wat){if(w.w>=40){let run=[],best=[];const cum=plen(w.pts);let acc=0;for(let i=1;i<w.pts.length;i++){const A=w.pts[i-1],B=w.pts[i],l=Math.hypot(B[0]-A[0],B[1]-A[1]);for(let s=0;s<l;s+=12){const x=A[0]+(B[0]-A[0])*s/l,y=A[1]+(B[1]-A[1])*s/l;if(Math.hypot(x,y)<620&&M.E.every(e=>dpoly(x,y,e.pts)>27))run.push([x,y]);else{if(run.length>7)best.push(run);run=[]}}}if(run.length>7)best.push(run);best.sort((a,b)=>b.length-a.length).slice(0,3).forEach((p,i)=>put(p,['#e2574c','#3a63e0','#f0a500'][i],.8))}
  else if(w.sea){for(let i=0;i<4;i++)put([[-420+i*70,w.sea+70+i*34],[430-i*40,w.sea+84+i*30]],['#e2574c','#3a63e0','#f0a500','#8a48b8'][i],1.15)}}
 if(M.wat.some(w=>w.sea)){const w=M.wat.find(w=>w.sea),k=new Kit(),x=Math.max(...Object.values(M.N).filter(n=>n.beach).map(n=>n.x))+118,y=w.sea+66;k.add(new T3.CylinderGeometry(17,21,3,24),mat(x,1.4,y),'#e9d3c0');for(let i=0;i<5;i++)k.add(new T3.CylinderGeometry(4.6-i*.45,5-i*.45,8,24),mat(x,6.8+i*8,y),i%2?'#ffffff':'#e2574c');k.add(new T3.CylinderGeometry(3.6,3.6,1,24),mat(x,43,y),'#2a3357').add(new T3.CylinderGeometry(1.7,1.7,4,12),mat(x,45.4,y),'#ffe9a6').add(new T3.ConeGeometry(3.2,3.4,20),mat(x,49,y),'#e2574c');const m=new T3.Mesh(k.geo(),G.solid);m.castShadow=true;G.land.add(m);G.beacon2=[x,45.4,y]}else G.beacon2=null}
const inside=(x,y,p)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if(p[i][1]>y!==p[j][1]>y&&x<(p[j][0]-p[i][0])*(y-p[i][1])/(p[j][1]-p[i][1])+p[i][0])c=!c;return c};
function rebuild(){
 const G=W3;dirty=false;if(G.map!==M){G.map=M;M.wat=M.water.map(w=>{if(!w.w)return w;let p=w.pts;if(!M.real)p=w.vert?[[p[0][0],-6000],...p,[p.at(-1)[0],6000]]:[[-6000,p[0][1]],...p,[6000,p.at(-1)[1]]];return{w:w.w,pts:rounded(p,90)}});scenery();for(const q of[...G.press.values(),...G.pulse.values()])G.sc.remove(q);G.press.clear();G.pulse.clear()}
 const k=new Kit(),es=M.E.filter(live),nodes=Object.values(M.N),WALK='#ffffff',ROAD=TH3().road,PAINT='#f4f5ff';
 for(const e of es)k.ribbon(e.pts,14.5,0,.9,WALK);for(const e of es)k.ribbon(e.pts,10,.9,RY,ROAD);
 const disc=(n,r,y,h,c)=>k.add(new T3.CylinderGeometry(r,r,h,72),mat(n.x,y+h/2,n.y),c);
 for(const n of nodes){if(n.on){disc(n,21,0,.9,WALK);disc(n,15.2,.9,RY-.9,ROAD)}else if(isGate(n))disc(n,17,0,.9,WALK)}
 const lamps=[],rail=(p,o)=>k.add(G.box,mat(p[0]-p[3]*o,2.3,p[1]+p[2]*o,yaw(p[2],p[3]),6.2,.5,.6),'#fff').add(G.box,mat(p[0]-p[3]*o,1.5,p[1]+p[2]*o,yaw(p[2],p[3]),.6,1.8,.6),'#fff');
 for(const e of es){const A=M.N[e.a],B=M.N[e.b],s0=A.on?20:8,s1=e.L-(B.on?20:8);for(let s=s0+6;s<s1-4;s+=11){const p=at(e,0,s,0);k.add(G.box,mat(p[0],RY+.02,p[1],yaw(p[2],p[3]),5,.06,.45),PAINT)}
  for(let s=6;s<e.L;s+=6){const p=at(e,0,s,0);if(M.wat.some(w=>w.w&&dpoly(p[0],p[1],w.pts)<w.w/2+5)){rail(p,13.8);rail(p,-13.8)}}
  let i=0;for(let s=s0+26;s<s1-20;s+=66){const o=i++%2?-13:13,p=at(e,0,s,0);if(M.wat.some(w=>w.w&&dpoly(p[0],p[1],w.pts)<w.w/2+8))continue;lamps.push([p[0]-p[3]*o,p[1]+p[2]*o,yaw(p[2],p[3])+(o<0?Math.PI:0),p])}}
 G.lamps.count=G.pools.count=G.bulbs.count=Math.min(160,lamps.length);lamps.slice(0,160).forEach(([x,y,r],i)=>{G.lamps.setMatrixAt(i,mat(x,.9,y,r));const lx=x-Math.sin(r)*4,ly=y-Math.cos(r)*4;G.bulbs.setMatrixAt(i,mat(lx,15.6,ly,r,1.2,.35,2));G.pools.setMatrixAt(i,mat(lx,RY+.12,ly))});for(const q of['lamps','pools','bulbs'])G[q].instanceMatrix.needsUpdate=true;
 // homes at the ends of town
 G.names.forEach(m=>{G.sc.remove(m);m.material.map.dispose();m.material.dispose()});G.names=[];
 for(const g of nodes)if(isGate(g)){const e=g.arms.find(live),d=e.a===g.id?0:1,p=at(e,d,0,0),hx=-p[2],hz=-p[3],r=yaw(hx,hz),x=g.x+hx*3,y=g.y+hz*3,off=(f,s)=>[x+hx*f-hz*s,y+hz*f+hx*s];
  k.add(G.box,mat(x,7.4,y,r,22,13,25),'#fff');k.add(G.gable||(G.gable=G.roofs.geometry),mat(x,13.9,y,r+Math.PI/2,29,10,26),g.col);
  let q=off(-11.1,5);k.add(G.box,mat(q[0],4.8,q[1],r,.5,7.8,9),'#2a3357');q=off(-11.1,-6);k.add(G.box,mat(q[0],4.8,q[1],r,.5,7.8,9),'#2a3357');q=off(-11.4,0);k.add(G.box,mat(q[0],10.4,q[1],r,1.4,.9,24),g.col);q=off(6,7);k.add(G.box,mat(q[0],20,q[1],r,3,8,3),'#fff');if(g.beach)for(const[f,z]of[[2,24],[-9,31],[12,30],[0,-25],[10,-32]]){q=off(f,z);k.add(new T3.CylinderGeometry(.25,.25,7,6),mat(q[0],3.5,q[1]),'#fff').add(new T3.ConeGeometry(5.2,2.4,8),mat(q[0],7.6,q[1]),z%2?g.col:'#ffffff')}
  // street name, painted flat beside the road
  const s=Math.min(70,e.L*.45),t=at(e,d,s,0);let nx=-t[3],nz=t[2],dx=t[2],dz=t[3];if(dx<-.05||(Math.abs(dx)<=.05&&dz>0)){dx=-dx;dz=-dz}if(nz<0){nx=-nx;nz=-nz}
  const tw=tex(512,80,c=>{c.font='800 52px Overpass,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff';c.fillText(e.name,256,44,500)}),m=new T3.Mesh(new T3.PlaneGeometry(77,12),G.flat({map:tw,transparent:true,depthWrite:false}));m.geometry.rotateX(-Math.PI/2);m.rotation.y=yaw(dx,dz);m.position.set(t[0]+nx*21.5,.5,t[1]+nz*21.5);m.renderOrder=2;G.sc.add(m);G.names.push(m)}
 // signals, signs, cabinets
 G.heads=[];G.loopL=[];const lp=[],sg=[];
 for(const n of nodes)if(n.on){for(const e of n.arms){const d=e.b===n.id?0:1,s=at(e,d,e.L-e.R,0),hx=s[2],hz=s[3],r=yaw(hx,hz),o=(f,q)=>[s[0]+hx*f-hz*q,s[1]+hz*f+hx*q];
   for(let i=0;i<7;i++){const q=o(e.R-13.3,-8.1+i*2.7);k.add(G.box,mat(q[0],RY+.02,q[1],r,4,.06,1.4),PAINT)}
   const h={n,e,d,r,k:n.grp.get(e),x:s[0]-hz*OFF+hx*.8,y:s[1]+hx*OFF+hz*.8,lamp:[],hx,hz};G.heads.push(h);
   if(!n.lvl){const q=o(-2,12.6);k.add(G.box,mat(q[0],5.4,q[1],r,.5,9,.5),'#8a93bd');sg.push(mat(q[0]-hx*.4,9.6,q[1]-hz*.4,r));k.add(G.box,mat(q[0],13.4,q[1],r,.5,1.6,.5),'#8a93bd');h.lamp.push(lp.length);lp.push([q[0]-hx*.2,14.6,q[1]-hz*.2,r,1.1])}
   else{const q=o(e.R+13,14.6),a=o(e.R+13,9),b=o(e.R+13,4.6);k.add(new T3.CylinderGeometry(.42,.6,20,10),mat(q[0],10.9,q[1]),'#4a5488').add(G.box,mat(a[0],20,a[1],r,.55,.55,11.5),'#4a5488').add(G.box,mat(b[0],16.6,b[1],r,1.5,7.4,2.9),'#ffc83d').add(G.box,mat(b[0]-hx*.75,16.6,b[1]-hz*.75,r,.2,6.9,2.5),'#262d52');
    for(let i=0;i<3;i++){h.lamp.push(lp.length);lp.push([b[0]-hx*.9,18.8-i*2.2,b[1]-hz*.9,r,.86]);const v=[b[0]-hx*1.3,b[1]-hz*1.3];k.add(G.box,mat(v[0],19.85-i*2.2,v[1],r,1.2,.2,2.1),'#262d52')}}
   if(n.lvl>2)for(const f of[9,21]){const p=at(e,d,e.L-e.R-f);G.loopL.push({e,d,s:e.L-e.R-f});G.loops.setMatrixAt(G.loopL.length-1,mat(p[0],RY+.1,p[1],yaw(p[2],p[3])))}}
  if(n.lvl>1){const a=n.ang.get(n.arms[0])+Math.PI/4;const x=n.x+Math.cos(a)*22,y=n.y+Math.sin(a)*22;k.add(G.box,mat(x,3.6,y,-a,3.4,5.6,4.4),'#c9d0ec').add(G.box,mat(x,6.6,y,-a,3.9,.5,4.9),'#8a93bd')}
  if(!G.press.has(n)){const m=new T3.Mesh(G.ring(33,38),G.flat({color:'#e2343f',transparent:true,opacity:.92}));m.position.set(n.x,.7,n.y);m.rotation.y=Math.PI/2;G.sc.add(m);G.press.set(n,m);const u=new T3.Mesh(G.ring(29,31),G.flat({color:'#3a63e0',transparent:true}));u.position.set(n.x,.65,n.y);G.sc.add(u);G.pulse.set(n,u)}}
 lp.forEach((l,i)=>G.lampI.setMatrixAt(i,mat(l[0],l[1],l[2],l[3],l[4])));G.lampP=lp;G.lampI.count=lp.length;G.lampI.instanceMatrix.needsUpdate=true;sg.forEach((m,i)=>G.signs.setMatrixAt(i,m));G.signs.count=sg.length;G.signs.instanceMatrix.needsUpdate=true;G.loops.count=G.loopL.length;G.loops.instanceMatrix.needsUpdate=true;
 if(G.stat){G.sc.remove(G.stat);G.stat.geometry.dispose()}G.stat=new T3.Mesh(k.geo(),G.solid);G.stat.castShadow=G.stat.receiveShadow=true;G.stat.frustumCulled=false;G.sc.add(G.stat);
 for(const o of[...G.B,...G.Tr])if(!o.go&&o.near.some(live))o.go=clockT+(mode==='menu'?0:(o.wait??Math.random()*1.6))+.001;
 // people out for a walk
 const old=new Map((G.walk||[]).map(p=>[p.key,p]));G.walk=[];const PC=['#e2574c','#3a63e0','#f0a500','#8a48b8','#0f8f9c','#ffffff','#d94f8c','#5b7f1e'];es.forEach((e,i)=>{for(const o of[1,-1]){const n=Math.min(5,Math.floor(e.L/62));for(let j=0;j<n;j++){const key=e.a+e.b+o+j;G.walk.push(old.get(key)||{key,e,o:o*(11.4+Math.random()*2.2),s:24+Math.random()*Math.max(1,e.L-48),v:(2.6+Math.random()*2.4)*(Math.random()<.5?1:-1),c:PC[Math.random()*8|0],t:Math.random()*9,r:Math.random()})}}});G.walk.sort((a,b)=>a.r-b.r);G.cross=[];
}
/* ---------- camera ---------- */
const FOV=30*Math.PI/180,TH=Math.tan(FOV/2);
const zt=d=>goal?clamp(1-Math.log(d/DMIN)/Math.log(Math.max(1.5,goal.ref/DMIN)),0,1):0;
const polar=g=>clamp(lerp(.66,1.24,Math.pow(zt(g.d),1.25))+g.tilt,.12,1.38);
function aim(c,g,phi){const s=Math.sin(phi)*g.d;c.position.set(g.x+Math.sin(g.az)*s,Math.cos(phi)*g.d+2,g.z+Math.cos(g.az)*s);c.lookAt(g.x,2,g.z);c.near=Math.max(1,g.d*.04);c.far=g.d*4+4000;c.aspect=VW/VH;c.updateProjectionMatrix();c.updateMatrixWorld()}
function frameTown(g){ // find the closest view that still shows every live street
 const pts=[];for(const n of Object.values(M.N))if(n.on||isGate(n))pts.push([n.x,0,n.y],[n.x,24,n.y]);if(!pts.length)return;
 const menu=mode!=='play',wide=VW>900,l=menu&&wide?.12:-1+44/VW,r=1-(menu?(wide?90:40):VW>600?200:130)/VW,t=1-(menu?60:170)/VH,b=menu&&!wide?.12:-1+(menu?70:236)/VH,v=new T3.Vector3();
 const X=pts.map(p=>p[0]),Z=pts.map(p=>p[2]),x0=Math.min(...X),x1=Math.max(...X),z0=Math.min(...Z),z1=Math.max(...Z),span=Math.max(300,x1-x0,z1-z0);
 if(g.x==null||!isFinite(g.d)||Math.abs(g.x-(x0+x1)/2)>span||Math.abs(g.z-(z0+z1)/2)>span){g.x=(x0+x1)/2;g.z=(z0+z1)/2;g.d=span*2.4}const c=W3.ghost;
 for(let i=0;i<18;i++){g.ref=g.d;const phi=clamp(.66+g.tilt,.12,1.38);aim(c,g,phi);let a=9,e=9,f=-9,h=-9,behind=false;for(const p of pts){v.set(...p).project(c);if(v.z>1||v.z<-1){behind=true;break}a=Math.min(a,v.x);f=Math.max(f,v.x);e=Math.min(e,v.y);h=Math.max(h,v.y)}
  if(behind){g.d*=1.6;continue}
  const q=Math.max((f-a)/(r-l),(h-e)/(t-b)),sx=((a+f)/2-(l+r)/2)*g.d*TH*VW/VH,sy=((e+h)/2-(t+b)/2)*g.d*TH/Math.cos(phi),C=Math.cos(g.az),S_=Math.sin(g.az);g.x+=C*sx-S_*sy;g.z+=-S_*sx-C*sy;g.d=clamp(g.d*lerp(1,clamp(q,.5,2),.8),180,9000)}g.ref=g.d}
// tall phones: turn the town so its long side runs up the screen
function bestAz(){const base=M.az??.42;if(innerWidth>innerHeight*.8||mode==='menu')return base;const w=VW,h=VH;VW=innerWidth;VH=innerHeight;const t=z=>{const g={az:z,tilt:0,d:600};frameTown(g);return g.ref},a=t(base),b=t(base-Math.PI/2);VW=w;VH=h;return b<a*.93?base-Math.PI/2:base}
function look(dt){
 if(!goal||goal.map!==M){goal={map:M,az:bestAz(),tilt:0,d:600,free:false};if(mode==='menu')goal.az=.5;frameTown(goal);cam={...goal,phi:.66};if(mode==='play'&&!still){cam.d*=1.9;cam.az-=.9}}
 if(!goal.free){if(mode==='menu'&&!still)goal.az+=dt*.035;frameTown(goal)}
 else{const r={az:goal.az,tilt:goal.tilt};if((goal.chk=(goal.chk||0)+dt)>.7){goal.chk=0;frameTown(r);goal.ref=r.ref}}
 if(goal.follow){const c=goal.follow;if(c.gone){goal.follow=null;toast('Home safe')}else if(c.px!=null){goal.x=c.px;goal.z=c.pz;const a=Math.atan2(-c.hx,-c.hz)+.35;goal.az+=Math.atan2(Math.sin(a-goal.az),Math.cos(a-goal.az))*(1-Math.exp(-dt*1.6))}}
 const f=still?1:1-Math.exp(-dt*(goal.follow?9:6));for(const q of['x','z','az'])cam[q]+=(goal[q]-cam[q])*f;cam.d=Math.exp(lerp(Math.log(cam.d),Math.log(goal.d),f));cam.phi+=(polar(goal)-cam.phi)*f;aim(W3.c,cam,cam.phi)}
function groundAt(px,py,c=W3.c){const v=new T3.Vector3(px/VW*2-1,1-py/VH*2,.5).unproject(c).sub(c.position);if(v.y>-.02)return null;const t=-c.position.y/v.y;return[c.position.x+v.x*t,c.position.z+v.z*t]}
const loose=()=>{goal.free=true;goal.follow=null};
function zoom(k,px=VW/2,py=VH/2){const f=goal.follow;loose();const d=clamp(goal.d*k,DMIN,goal.ref*1.5),c=W3.ghost;aim(c,goal,polar(goal));const a=groundAt(px,py,c);goal.d=d;if(f){goal.follow=f;return}aim(c,goal,polar(goal));const b=groundAt(px,py,c);if(a&&b&&Math.hypot(b[0]-a[0],b[1]-a[1])<d*2){goal.x+=a[0]-b[0];goal.z+=a[1]-b[1]}hold()}
const hold=()=>{const R=goal.ref*.7;goal.x=clamp(goal.x,M.N[M.start].x-R,M.N[M.start].x+R);goal.z=clamp(goal.z,M.N[M.start].y-R,M.N[M.start].y+R)};
function pan(dx,dy){const f=goal.follow;loose();const u=2*goal.d*TH/VH,k=u*Math.min(2.6,1/Math.cos(cam.phi)),C=Math.cos(goal.az),s=Math.sin(goal.az),ax=-dx*u,ay=-dy*k;for(const g of f?[goal]:[goal,cam]){g.x+=C*ax+s*ay;g.z+=-s*ax+C*ay}hold()}
function flyTo(x,z,d){loose();goal.x=x;goal.z=z;if(d)goal.d=clamp(d,DMIN,goal.ref)}
/* ---------- draw a frame ---------- */
new ResizeObserver(()=>{const r=cv.parentElement.getBoundingClientRect();VW=Math.max(1,r.width);VH=Math.max(1,r.height);if(W3){quality(W3.qual);if(M)draw(0)}}).observe(cv.parentElement);
// slow device? step the picture down, never the game
function quality(q){const G=W3;G.qual=q;G.r.setPixelRatio(Math.min([2,1.5,1.1,1][q],devicePixelRatio||1));G.r.setSize(VW,VH,false);const m=q?1024:2048;if(G.sun.shadow.mapSize.x!==m){G.sun.shadow.mapSize.set(m,m);G.sun.shadow.map?.dispose();G.sun.shadow.map=null}G.sun.castShadow=q<3}
let slow=0,seen=0;function pacer(ms){if(ms>400||document.hidden||location.hash==='#test')return;if(++seen<40)return;slow=slow*.97+(ms>27?1:0)*.03;if(slow>.62&&W3.qual<3){slow=0;seen=0;quality(W3.qual+1);try{localStorage.setItem('stoplight-quality',W3.qual)}catch{}}}
const CC={};const col=h=>CC[h]||(CC[h]=new T3.Color(h));
function draw(dt){
 if(!M||!W3)return;const G=W3;clockT+=dt;if(dirty||G.map!==M)rebuild();
 const k=sky(),nt=1-k.d,night=k.d<.5,m0=G.m0||(G.m0=I3());document.documentElement.style.setProperty('--hud',night?'#ffffff':'#1c2550');document.documentElement.style.setProperty('--sky',k.g);
 /* cars first, so the camera can ride along */
 const ex=mode==='play'&&!S.over?acc:0,cnt=[0,0];let hp=0;const HP=G.halo.geometry.attributes.position.array,HC=G.halo.geometry.attributes.color.array;
 const spark=(x,y,z,h,i)=>{if(hp>=G.PN||i<=.01)return;const c=col(h);HP.set([x,y,z],hp*3);HC.set([c.r*i,c.g*i,c.b*i],hp*3);hp++};
 const blink=S.t*1.6%1<.5;if(G.beacon2&&nt>.1){const q=G.beacon2;spark(q[0],q[1],q[2],'#fff0b8',nt);spark(q[0]+Math.cos(clockT)*3,q[1],q[2]+Math.sin(clockT)*3,'#fff0b8',nt)}
 let am=0;const place3=(c,x,y,hx,hy,t)=>{c.px=x;c.pz=y;c.hx=hx;c.hz=hy;c.id??=Math.random();const v=c.amb||c.id<.24?1:0,g=G.cars[v],i=cnt[v];if(i>=420)return;cnt[v]++;const br=c.v<(c.lv??c.v)-.15||c.v<2;c.lv=c.v;
  g.body.setMatrixAt(i,mat(x,RY,y,yaw(hx,hy),1,1,1,m0));g.body.setColorAt(i,col(c.col));g.tail.setColorAt(i,col(br?'#ff3b3b':'#9c2434'));g.bl.setColorAt(i,col(t<0&&blink?'#ffb42e':'#c98b3a'));g.br.setColorAt(i,col(t>0&&blink?'#ffb42e':'#c98b3a'));
  if(c.amb){const F=clockT*3%1<.5,R=yaw(hx,hy);for(const q of[0,1]){const z=q?.85:-.85,X=x-hy*z+hx*.4,Z=y+hx*z+hy*.4,lit=(q===0)===F;G.ambL[q].setMatrixAt(0,mat(X,RY+5.35,Z,R,1.1,.75,1.3));G.ambL[q].setColorAt(0,col(lit?(q?'#3f7bff':'#ff3040'):'#7a86b8'));if(lit)spark(X,RY+5.6,Z,q?'#3f7bff':'#ff3040',1)}for(const q of[-1,1]){G.ambL[0].setMatrixAt(q<0?1:2,mat(x-hy*1.98*q-hx*1.2,RY+2.9,y+hx*1.98*q-hy*1.2,R,4.4,.6,.1));G.ambL[0].setColorAt(q<0?1:2,col('#e2343f'))}am=1}
  if(nt>.2){spark(x+hx*4.8,RY+1.8,y+hy*4.8,'#fff2c0',nt*.45);if(br)spark(x-hx*4.8,RY+1.8,y-hy*4.8,'#ff3030',nt*.6)}};
 for(const e of M.E)if(live(e))for(const d of[0,1]){const n=M.N[d?e.a:e.b];for(const c of e.lane[d]){const p=at(e,d,c.s-CAR/2+c.v*ex);place3(c,p[0],p[1],p[2],p[3],n.on&&e.L-c.s<75?turn(n,c):0)}}
 for(const q of S.cross){const u=Math.min(1,q.u+q.c.v*ex/q.len),v=1-u,X=v*v*q.a[0]+2*u*v*q.cx+u*u*q.b[0],Y=v*v*q.a[1]+2*u*v*q.cy+u*u*q.b[1];let dx=v*(q.cx-q.a[0])+u*(q.b[0]-q.cx),dy=v*(q.cy-q.a[1])+u*(q.b[1]-q.cy);const l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;place3(q.c,X-dx*CAR/2,Y-dy*CAR/2,dx,dy,q.t)}
 G.cars.forEach((g,v)=>{for(const q in g){g[q].count=cnt[v];if(g[q].instanceColor)g[q].instanceColor.needsUpdate=true}g.body.instanceMatrix.needsUpdate=true;g.beam.visible=nt>.05;g.beam.material.opacity=nt*.6});
 G.ambL[0].count=am?3:0;G.ambL[1].count=am?1:0;for(const q of G.ambL)if(am){q.instanceMatrix.needsUpdate=q.instanceColor.needsUpdate=true}
 look(dt);if(shake>0&&!still){G.c.position.x+=(Math.random()-.5)*shake*cam.d*.006;G.c.position.y+=(Math.random()-.5)*shake*cam.d*.006;G.c.updateMatrixWorld()}
 fxDraw(dt);walkers(dt,k,m0);
 /* light and colour of the hour */
 const wet=S.rain>0?1:0;G.wet=lerp(G.wet??0,wet,Math.min(1,dt*1.5));const g=G.sc.fog.color.set(k.g);g.lerp(col(night?'#27325f':'#c9d3e4'),G.wet*.45);G.sc.background.copy(g);G.ground.material.color.copy(g);G.sc.fog.near=cam.d*1.5+160;G.sc.fog.far=cam.d*2.6+1100;G.ground.position.set(cam.x,0,cam.z);G.shade.position.set(cam.x,.3,cam.z);
 G.waterM.color.set(k.w);G.bankM.color.set(k.g).lerp(col('#ffffff'),night?.12:.55);G.parkM.color.set(k.p);
 const a=(k.h-5.5)/15*Math.PI,up=Math.sin(a),day=clamp(up*4,0,1)*clamp(k.d*1.4,0,1),moon=day<.12;
 G.amb.color.copy(col('#7f8ee0')).lerp(col('#ffffff'),k.d);G.amb.groundColor.copy(col('#38427f')).lerp(col('#ffdcc0'),k.d);G.amb.intensity=lerp(.8,.72,k.d)-G.wet*.06;
 G.sun.color.copy(moon?col('#9db0ff'):col('#ff9d5c')).lerp(col('#fff4dc'),moon?0:clamp(up*1.3,0,1));G.sun.intensity=(moon?.22:lerp(.1,.5,day))*(1-G.wet*.55);
 const sd=V.set(moon?-.5:Math.cos(a)*1.05,moon?1:Math.max(.42,up),moon?.45:.5).normalize(),half=clamp(cam.d*.72,70,1100);G.sun.target.position.set(cam.x,0,cam.z);G.sun.position.set(cam.x+sd.x*2000,sd.y*2000,cam.z+sd.z*2000);const sc=G.sun.shadow.camera;sc.left=sc.bottom=-half;sc.right=sc.top=half;sc.near=400;sc.far=4200;sc.updateProjectionMatrix();G.sun.shadow.normalBias=half/2048*2.2;G.shade.material.opacity=lerp(.22,.17,k.d)*(1-G.wet*.6);
 G.pools.visible=nt>.03;G.pools.material.opacity=nt*.42;G.bulbs.material.color.copy(col('#e3e6f5')).lerp(col('#ffe7a6'),nt);G.winA.material.color.copy(col('#b7c6e2')).lerp(col('#ffd67c'),nt);G.winB.material.color.copy(col('#a9b9da')).lerp(col('#2c3666'),nt);
 for(const m of G.names){m.material.color.set(night?'#cdd5ff':'#1c2550');m.material.opacity=night?.75:.6}
 /* buildings rise as the town grows, and duck when they block the view */
 const cp=G.c.position;let bd=false,td=false;const near=cam.d<goal.ref*.75;
 G.B.forEach((o,i)=>{let want=o.go&&clockT>=o.go?1:0;if(want&&near){const q=Math.max(o.w,o.l)*.72+7;if(dseg(o.x,o.y,[cp.x,cp.z],[lerp(cam.x,cp.x,.12),lerp(cam.z,cp.z,.12)])<q&&o.h>lerp(2,cp.y,Math.hypot(o.x-cam.x,o.y-cam.z)/(Math.hypot(cp.x-cam.x,cp.z-cam.z)||1))-9)want=.04}
  if(Math.abs(o.f-want)<.002)return;o.f=still?want:lerp(o.f,want,1-Math.exp(-dt*(want<1?9:4.5)));if(Math.abs(o.f-want)<.003)o.f=want;bd=true;const f=o.f||.0001,h=o.h*f;
  G.blocks.setMatrixAt(i,mat(o.x,0,o.y,o.r,o.w,h,o.l,m0));G.roofs.setMatrixAt(i,o.low?mat(o.x,h,o.y,o.r,o.w+1.6,o.l*.34*f,o.l+1.6,m0):mat(o.x,h,o.y,o.r,.0001,.0001,.0001,m0));const C=Math.cos(o.r),s=Math.sin(o.r);
  for(const w of o.win)(w[0]?G.winA:G.winB).setMatrixAt(w[1],mat(o.x+w[2]*C+w[4]*s,w[3]*f,o.y-w[2]*s+w[4]*C,o.r+w[5],1,f,1,m0))});
 if(bd)for(const q of['blocks','roofs','winA','winB'])G[q].instanceMatrix.needsUpdate=true;
 G.Tr.forEach((o,i)=>{let want=o.go&&clockT>=o.go?1:0;if(want&&near&&Math.hypot(o.x-cp.x,o.y-cp.z)<16+cam.d*.1)want=.05;if(Math.abs(o.f-want)<.002)return;o.f=still?want:lerp(o.f,want,1-Math.exp(-dt*6));if(Math.abs(o.f-want)<.003)o.f=want;td=true;G.trees.setMatrixAt(i,mat(o.x,.1,o.y,o.x,o.s*(o.f||.0001),undefined,undefined,m0))});if(td)G.trees.instanceMatrix.needsUpdate=true;
 /* signals */
 const z=clamp(cam.d/430,1,2);let nb=0,nc=0,nl=0;const fl=S.t%1.2<.6;
 for(const h of G.heads){const L=light(h.n,h.k);h.L=L;const x=h.x,y=h.y;
  if(L==='g')G.chev.setMatrixAt(nc++,mat(x,RY+.14,y,h.r,z,1,z,m0));else if(L==='left')G.left.setMatrixAt(nl++,mat(x,RY+.14,y,h.r,z,1,z,m0));else{G.bars.setMatrixAt(nb,mat(x,RY+.14,y,h.r,z,1,1.05,m0));G.bars.setColorAt(nb++,col(L==='y'?'#ffb400':L==='stop'?(fl?'#ff4550':'#b23a45'):'#e2343f'))}
  const on=L==='stop'?(fl?0:-1):L==='r'?0:L==='y'?1:2;h.lamp.forEach((q,i)=>{const lit=h.lamp.length===1?fl:i===on,c=['#ff3f49','#ffbe1a','#22d983'][i];G.lampI.setColorAt(q,col(lit?c:['#5c2433','#5a4a2a','#1f4a45'][i]));if(lit){const p=G.lampP[q];spark(p[0]-h.hx*.9,p[1],p[2]-h.hz*.9,c,lerp(.3,.85,nt))}})}
 G.bars.count=nb;G.chev.count=nc;G.left.count=nl;for(const q of['bars','chev','left'])G[q].instanceMatrix.needsUpdate=true;G.bars.instanceColor.needsUpdate=true;G.lampI.instanceColor.needsUpdate=true;
 G.loopL.forEach((l,i)=>G.loops.setColorAt(i,col(l.e.lane[l.d].some(c=>c.s>l.s-3&&c.s-CAR<l.s+3)?'#5ff0ff':'#4d61b8')));if(G.loopL.length)G.loops.instanceColor.needsUpdate=true;
 G.sel3.visible=!!sel;if(sel){G.sel3.position.x=sel.x;G.sel3.position.z=sel.y;G.sel3.material.color.set(night?'#ffffff':'#1c2550')}
 for(const[n,m]of G.press){m.visible=n.press>.02;if(m.visible)m.geometry.setDrawRange(0,Math.ceil(72*n.press)*6)}
 for(const[n,m]of G.pulse){const g=S.t-n.born;m.visible=mode==='play'&&g<4&&g>=0;if(m.visible){const u=g%1.3/1.3;m.scale.set(1+u*1.3,1,1+u*1.3);m.material.opacity=(1-u)*(1-g/4)}}
 /* crash scene */
 if(G.crashOf!==S.crash||G.tow!==!!S.crash?.tow){if(G.crash)G.sc.remove(G.crash);G.crash=null;G.crashOf=S.crash;G.tow=!!S.crash?.tow;if(S.crash){const q=S.crash,p=at(q.e,q.d,q.s-1),w=new T3.Group(),car=(f,o,t,c,van)=>{for(const[b,m]of[['body',G.lam({color:c})],['trim',G.solid]]){const r=new T3.Mesh(G.cars[van?1:0][b].geometry,m);r.position.set(f,RY,o);r.rotation.y=t;r.castShadow=true;w.add(r)}};
   car(4.5,-1.4,.75,'#f4845f');if(q.tow){car(16,1,0,'#ffc83d',1);G.beacon=1}else G.beacon=0;const cone=new T3.ConeGeometry(.9,2.6,12);for(const[f,o]of[[-5,-3],[-6.5,0],[-5,3]]){const r=new T3.Mesh(cone,G.lam({color:'#ff7a2f'}));r.position.set(f,RY+1.3,o);r.castShadow=true;w.add(r)}
   G.smoke=[];for(let i=0;i<5;i++){const r=new T3.Mesh(G.ball,G.flat({color:'#ffffff',transparent:true,opacity:.5}));w.add(r);G.smoke.push(r)}w.position.set(p[0],0,p[1]);w.rotation.y=yaw(p[2],p[3]);G.sc.add(w);G.crash=w}}
 if(G.crash){G.smoke.forEach((r,i)=>{const u=(S.t*.35+i/5)%1;r.position.set(6.5+u*2,4+u*13,-3+Math.sin(i*2+u*3));r.scale.setScalar(.7+u*2.4);r.material.opacity=.55*(1-u)});if(G.beacon&&fl){G.crash.updateMatrixWorld();const w=G.crash.localToWorld(new T3.Vector3(16,RY+5.6,1));spark(w.x,w.y,w.z,'#ffb42e',1)}}
 for(let i=hp;i<(G.hpl||0);i++)HP[i*3+1]=-999;G.hpl=hp;const ga=G.halo.geometry;ga.setDrawRange(0,hp);ga.attributes.position.needsUpdate=ga.attributes.color.needsUpdate=true;
 /* river glints and rain */
 const rv=M.wat.find(w=>w.w&&!w.vert);if(rv&&!M.real){let i=0;for(;i<40;i++){const X=((i*173.3+S.t*7)%1500)-750;let j=1;while(j<rv.pts.length-1&&rv.pts[j][0]<X)j++;const A=rv.pts[j-1],B=rv.pts[j],f=(X-A[0])/(B[0]-A[0]||1),o=(i*37%30-15)*.85;G.foam.setMatrixAt(i,mat(X,.24,lerp(A[1],B[1],f)+o,yaw(B[0]-A[0],B[1]-A[1]),7+i%4*3,1,.7,m0))}G.foam.count=i;G.foam.instanceMatrix.needsUpdate=true;G.foam.material.opacity=lerp(.18,.6,k.d)}else G.foam.count=0;
 {const on=S.snowy;G.snow.visible=on;if(on){const A=G.snow.geometry.attributes.position,q=A.array,R=cam.d*.7,H=Math.max(40,cam.d*.5),n=S.rain>0?700:240;for(let i=0;i<n;i++){const w=clockT*(.3+i%7*.05);q[i*3]=cam.x+((i*.6180339+Math.sin(w+i)*.012)%1-.5)*2*R;q[i*3+2]=cam.z+((i*.3819+i*i*.00137)%1-.5)*2*R;q[i*3+1]=H*(1-((i*.7548+clockT*(.09+i%5*.02))%1))}G.snow.geometry.setDrawRange(0,n);A.needsUpdate=true;G.snow.material.size=cam.d*.0075;G.snow.material.opacity=night?.8:.95}}
 G.rain.visible=S.rain>0&&!S.snowy;if(G.rain.visible){const A=G.rain.geometry.attributes.position,q=A.array,R=cam.d*.75,H=Math.max(40,cam.d*.55),ln=H*.045;for(let i=0;i<G.RN;i++){const X=cam.x+((i*.6180339)%1-.5)*2*R,Z=cam.z+((i*.3819+i*i*.00137)%1-.5)*2*R,Y=H*(1-((i*.7548+clockT*(1.1+i%5*.08))%1));q.set([X,Y,Z,X+ln*.12,Y+ln,Z],i*6)}A.needsUpdate=true;G.rain.material.opacity=night?.35:.5}
 G.r.render(G.sc,G.c);overlay(night)}
function walkers(dt,k,m0){const G=W3,mv=mode==='play'&&(speed===0||holding())?0:dt*(mode==='menu'?1:Math.min(3,speed)),n=G.qual>1?0:Math.round(G.walk.length*clamp(lerp(.12,1,k.d)*(S.rain>0?.35:1),0,1)),I=G.peds;let i=0;
 for(;i<Math.min(n,200);i++){const p=G.walk[i],e=p.e,A=M.N[e.a].on?23:14,B=e.L-(M.N[e.b].on?23:14);p.s+=p.v*mv;p.t+=mv;if(p.s<A){p.s=A;p.v=Math.abs(p.v)}if(p.s>B){p.s=B;p.v=-Math.abs(p.v)}const q=at(e,0,p.s,p.o),z=p.v>0?1:-1;I.setMatrixAt(i,mat(q[0],.9+Math.abs(Math.sin(p.t*7))*.28,q[1],yaw(q[2]*z,q[3]*z),1,1,1,m0));I.setColorAt(i,col(p.c))}
 // crossings: people walk when the traffic beside them has green
 if(mv&&G.qual<2)for(const h of G.heads){const g=h.n;if(g.eff.stop||h.L!=='r'||g.ph%4!==1||g.pt>1.2||h.seen===g.ph)continue;h.seen=g.ph;const len=g.wv?(h.k?g.wv.A:g.wv.B):g.eff.g[1-h.k];if(len<7||Math.random()>.55*k.d+.06)continue;for(let j=0;j<1+Math.random()*2.4;j++)G.cross.push({h,u:-j*.16-Math.random()*.1,z:Math.random()<.5?1:-1,c:CONF[Math.random()*6|0],w:(Math.random()-.5)*2.4})}
 for(const h of G.heads)if(h.L!=='r')h.seen=-1;
 G.cross=G.cross.filter(p=>{p.u+=mv*.24;const h=p.h;if(p.u>=1)return false;if(i<258){const q=at(h.e,h.d,h.e.L-13.3+p.w,0),o=lerp(-12.6,12.6,clamp(p.u,0,1))*p.z;I.setMatrixAt(i,mat(q[0]-q[3]*o,RY+Math.abs(Math.sin(p.u*30))*.28,q[1]+q[2]*o,yaw(-q[3]*p.z,q[2]*p.z),1,1,1,m0));I.setColorAt(i++,col(p.c))}return true});
 I.count=i;if(i){I.instanceMatrix.needsUpdate=true;I.instanceColor.needsUpdate=true}
 for(const b of G.boats){b.s+=b.v*b.d*mv;if(b.s>b.L-2){b.s=b.L-2;b.d=-1}if(b.s<2){b.s=2;b.d=1}let s=b.s,j=1;for(;j<b.path.length-1;j++){const l=Math.hypot(b.path[j][0]-b.path[j-1][0],b.path[j][1]-b.path[j-1][1]);if(s<=l)break;s-=l}const A=b.path[j-1],B=b.path[j],l=Math.hypot(B[0]-A[0],B[1]-A[1])||1,to=yaw((B[0]-A[0])*b.d,(B[1]-A[1])*b.d);b.a??=to;b.a+=Math.atan2(Math.sin(to-b.a),Math.cos(to-b.a))*Math.min(1,dt*1.6);b.m.position.set(A[0]+(B[0]-A[0])*s/l,.1+Math.sin(clockT*1.4+b.L)*.22,A[1]+(B[1]-A[1])*s/l);b.m.rotation.set(Math.sin(clockT*1.1+b.L)*.05,b.a,0)}}
/* little HTML tags that sit on top of the world */
const tags=new Map();function overlay(){const ov=$('ov'),seen=new Set(),v=new T3.Vector3(),put=(key,cls,txt,x,y,z)=>{v.set(x,y,z).project(W3.c);if(v.z>1||Math.abs(v.x)>1.05||Math.abs(v.y)>1.05)return;seen.add(key);let t=tags.get(key);if(!t){t=document.createElement('i');t.className=cls;ov.append(t);tags.set(key,t)}t.hidden=false;if(t.textContent!==String(txt))t.textContent=txt;t.style.transform=`translate(-50%,-50%) translate(${((v.x+1)/2*VW).toFixed(1)}px,${((1-v.y)/2*VH).toFixed(1)}px)`};
 if(mode==='play'){for(const n of Object.values(M.N)){if(n.on&&n.lvl<cap()&&S.cash>=LV[n.lvl+1][1])put('u'+n.id,'tup','↑',n.x,27,n.y);if(isGate(n)&&n.queue.length)put('q'+n.id,'tq',n.queue.length,n.x,30,n.y)}
  if(S.crash){const p=at(S.crash.e,S.crash.d,S.crash.s);put('crash','tc',S.crash.tow?'…':'!',p[0],17,p[1])}if(S.surge)put('surge','ts','Crowd',S.surge.g.x,44,S.surge.g.y);if(S.amb){const c=S.amb.c,q=c.d==null?[S.amb.g.x,S.amb.g.y]:[c.px,c.pz];if(q[0]!=null)put('amb','ta','+',q[0],17,q[1])}}
 for(const[k,t]of tags)if(!seen.has(k)){t.remove();tags.delete(k)}}
/* ---------- touch, mouse, trackpad ---------- */
const PT=new Map();let gest=null,moved=0,lastTap=0;
const loc=e=>{const r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('pointerdown',e=>{if(mode!=='play')return;try{cv.setPointerCapture(e.pointerId)}catch{}PT.set(e.pointerId,loc(e));if(PT.size===1){moved=0;gest={rot:e.button===2||e.shiftKey||e.ctrlKey}}else moved=99});
cv.addEventListener('pointermove',e=>{const o=PT.get(e.pointerId);if(!o)return;const p=loc(e),dx=p[0]-o[0],dy=p[1]-o[1];
 if(PT.size===1){moved+=Math.hypot(dx,dy);if(moved<7)return;if(gest.rot){loose();goal.az-=dx*.006;goal.tilt=clamp(goal.tilt-dy*.004,-.7,.7)}else pan(dx,dy)}
 else if(PT.size===2){const q=[...PT.entries()].find(([k])=>k!==e.pointerId)[1],v0=[o[0]-q[0],o[1]-q[1]],v1=[p[0]-q[0],p[1]-q[1]],l0=Math.hypot(...v0)||1,l1=Math.hypot(...v1)||1;let t=Math.atan2(v1[1],v1[0])-Math.atan2(v0[1],v0[0]);t=Math.atan2(Math.sin(t),Math.cos(t));zoom(l0/l1,(p[0]+q[0])/2,(p[1]+q[1])/2);goal.az+=t;pan(dx/2,dy/2)}
 PT.set(e.pointerId,p)});
const lift3=e=>{if(!PT.delete(e.pointerId))return;if(e.type==='pointerup'&&!PT.size&&moved<7&&!gest.rot)tap(...loc(e))};cv.addEventListener('pointerup',lift3);cv.addEventListener('pointercancel',lift3);
cv.addEventListener('wheel',e=>{if(mode!=='play')return;e.preventDefault();const p=loc(e);zoom(Math.exp(clamp(e.deltaY*(e.deltaMode?20:1),-160,160)*(e.ctrlKey?.009:.0022)),p[0],p[1])},{passive:false});
function tap(px,py){const p=groundAt(px,py);if(!p)return;const u=2*cam.d*TH/VH,now=performance.now(),dbl=now-lastTap<330;lastTap=now;
 if(dbl){lastTap=0;return flyTo(p[0],p[1],goal.d*.38)}
 if(S.amb){const c=S.amb.c,q=c.d==null?[S.amb.g.x,S.amb.g.y]:[c.px,c.pz];if(q[0]!=null&&Math.hypot(q[0]-p[0],q[1]-p[1])<Math.max(16,34*u))return helpAmb()}
 if(S.crash){const q=at(S.crash.e,S.crash.d,S.crash.s);if(Math.hypot(q[0]-p[0],q[1]-p[1])<Math.max(16,30*u)){S.crash.t=Math.min(S.crash.t,8);S.crash.tow=true;fx.tap();return toast('Tow truck on the way')}}
 if(u<.32){let b=null,bd=8;const all=[...S.cross.map(q=>q.c)];for(const e of M.E)if(live(e))all.push(...e.lane[0],...e.lane[1]);for(const c of all){const d=Math.hypot(c.px-p[0],c.pz-p[1]);if(d<bd){bd=d;b=c}}if(b){goal.free=true;goal.follow=b;goal.d=Math.min(goal.d,85);return toast('Riding along. Drag to let go')}}
 const n=Object.values(M.N).filter(n=>n.on).sort((a,b)=>Math.hypot(a.x-p[0],a.y-p[1])-Math.hypot(b.x-p[0],b.y-p[1]))[0];pick(n&&Math.hypot(n.x-p[0],n.y-p[1])<Math.max(26,34*u)?n:null)}
$('view').onclick=e=>{const b=e.target.closest('button');if(!b)return;const v=b.dataset.z;if(v==='fit'){goal.free=false;goal.follow=null;goal.az=bestAz();goal.tilt=0}else if(v==='turn'){loose();goal.az+=Math.PI/4}else zoom(v==='in'?.55:1.8)};
/* ---------- interface ---------- */
let tt;function toast(s){if(mode!=='play')return;$('toast').textContent=s;$('toast').style.opacity=1;clearTimeout(tt);tt=setTimeout(()=>$('toast').style.opacity=0,4200)}
$('curve').innerHTML=`<path d="M0 40 ${Array.from({length:49},(_,i)=>`L${i*5} ${38-demand(i/2%24)*34}`).join(' ')} L240 40Z" fill="currentColor" opacity=".22"/><line id="now" y1="0" y2="40" stroke="currentColor" stroke-width="2.5" vector-effect="non-scaling-stroke"/>`;
const SP=[[0,'❚❚','Pause'],[.5,'½×','Half speed'],[1,'1×','Normal speed'],[3,'3×','Fast'],[8,'8×','Very fast']];
$('speed').innerHTML=SP.map(([v,t,l])=>`<button data-v="${v}" aria-label="${l}">${t}</button>`).join('')+'<button data-m aria-label="Save and go to the menu">Menu</button>';
function setSpeed(v){speed=v;for(const b of $('speed').querySelectorAll('[data-v]'))b.setAttribute('aria-pressed',+b.dataset.v===v)}
$('speed').onclick=e=>{const b=e.target.closest('button');if(!b)return;if('m'in b.dataset){SFX.tap();save();menu()}else setSpeed(+b.dataset.v)};
function hud(){const m=Math.floor(hr()*60/5)*5,h=Math.floor(m/60);$('clock').textContent=`${h%12||12}:${String(m%60).padStart(2,'0')} ${h<12?'am':'pm'}`;$('day').textContent=`${S.cfg.town?S.cfg.day?`Today only, ${opened().length} of ${total()} open`:`Day ${dayN()}, ${opened().length} of ${total()} open`:`Lesson ${LESSONS.indexOf(S.cfg)+1}`}${S.rain>0?S.snowy?', snow':', rain':''}`;$('score').textContent=S.cfg.goal?`${Math.min(S.home,S.cfg.goal)}/${S.cfg.goal}`:S.home;if(sel){const g=$('diag');if(g){const d=diagnose(sel);if(g.dataset.t!==d.t){g.dataset.t=d.t;g.innerHTML=d.t;g.classList.toggle('bad',d.sev>=1)}}}if($('cash').textContent!==String(S.cash)){const c=$('cash'),up=S.cash>+c.textContent;c.textContent=S.cash;if(up&&!still){c.classList.remove('bump');void c.offsetWidth;c.classList.add('bump')}}{const w=Math.max(0,...opened().map(n=>n.press));$('danger').style.opacity=clamp((w-.45)*1.6,0,.9)}const sw=$('panel').querySelector('[data-sw]');if(sw&&sel)sw.disabled=sel.eff.stop||sel.ph%4!==1||sel.pt<1.5;const ub=document.querySelector('[data-up]');if(ub&&sel&&LV[sel.lvl+1])ub.disabled=S.cash<LV[sel.lvl+1][1];const l=$('now');l.setAttribute('x1',hr()*10);l.setAttribute('x2',hr()*10);
 if(sel&&!sel.eff.stop){const b=$('head');if(b){const d=PH(sel),T=d.reduce((a,v)=>a+v,0);b.style.left=(d.slice(0,sel.ph).reduce((a,v)=>a+v,0)+sel.pt)/T*100+'%';const sg=JSON.stringify(d);if(sg!==b.dataset.s){b.dataset.s=sg;cyc(d)}}}
 if(sel)document.querySelectorAll('.rule').forEach((r,i)=>{const o=!!sel.fire[i];r.classList.toggle('on',o);const t=r.querySelector('.now'),u=sel.p.rules[i];if(t){const x=u?.w&&u?.t?(o?'Running now':'Waiting for its moment'):'';if(t.textContent!==x)t.textContent=x}})}
function cyc(d){const c=['#7fd6ae','#0fa968','#f0a500','#d8343f','#a9b9f2','#2b62d9','#f0a500','#d8343f'];document.querySelectorAll('#cyc i').forEach((el,i)=>{el.style.width=d[i]/d.reduce((a,v)=>a+v,0)*100+'%';el.style.background=c[i]})}
function pick(n){if(n&&n!==sel&&mode==='play')SFX.tap();sel=n;$('app').classList.toggle('open',!!n);$('panel').hidden=!n;if(n){panel();$('panel').scrollTop=0;if(goal&&goal.free&&goal.d<goal.ref*.6)flyTo(n.x,n.y)}}
function panel(){const n=sel,p=n.p,st=(k,l,v)=>`<div class="set"><span>${esc(l)}</span><button data-dec="${k}" aria-label="Less, ${esc(l)}">−</button><b>${v}s</b><button data-inc="${k}" aria-label="More, ${esc(l)}">+</button></div>`;
 const chip=(k,o,t)=>n.lvl<need(k)||(k==='wp'||k==='wm')&&chain(n).length<2||(k==='amb'||k==='evgo')&&!(S.cfg.events||[]).includes('amb')?'':`<button class="chip ${t}" data-chip="${k}" data-t="${t}">${esc(label(o[k][0],n))}</button>`;
 $('panel').innerHTML=`<header><h2>${esc(n.names.join(' & '))}</h2><button class="ic" data-go="-1" aria-label="Previous intersection">‹</button><button class="ic" data-go="1" aria-label="Next intersection">›</button><button class="ic" data-x aria-label="Close">×</button></header>
 <p id="diag"></p>
 ${n.lvl<cap()?`<button class="up" data-up="1" ${S.cash<LV[n.lvl+1][1]?'disabled':''}><b>Upgrade to ${LV[n.lvl+1][0].toLowerCase()}<span>${LV[n.lvl+1][1]} coins</span></b>${LV[n.lvl+1][2]}</button>`:''}
 ${n.lvl?`<div class="seg"><button data-stop="0" aria-pressed="${!p.stop}">Traffic light</button><button data-stop="1" aria-pressed="${p.stop}">Four-way stop</button></div>`:''}
 ${!n.lvl?'':p.stop?'<p class="hint">Cars take turns, first come first served. Great when it is quiet, rough when it is not.</p>':`<div id="cyc" aria-hidden="true">${'<i></i>'.repeat(8)}<b id="head"></b></div><button class="sw" data-sw>Switch now</button>${chain(n).length>1&&n.lvl>1?`<div class="wv"><span>Green wave on ${esc(n.names[0])}<small>${chain(n).length} lights in a row. Drivers lately: ${Math.round(lean(n).f[0])} ${n.dirs[0]}, ${Math.round(lean(n).f[1])} ${n.dirs[1]}</small></span><div class="seg3">${[[1,n.dirs[0]],[0,'Off'],[-1,n.dirs[1]]].map(([v,t])=>`<button data-wave="${v}" aria-pressed="${(S.wave[n.names[0]]||0)===v}">${t[0].toUpperCase()+t.slice(1)}</button>`).join('')}</div></div>`:''}${st('g0','Green for '+n.names[0],p.g[0])}${st('g1','Green for '+n.names[1],p.g[1])}${n.lvl>1?`${st('y','Yellow',p.y)}<div class="set"><span>Left turn arrows</span><button class="tog" data-arrow aria-pressed="${p.arrow}">${p.arrow?'On':'Off'}</button></div>`:''}`}
 ${n.lvl<2?'':`<h3>Rules</h3><p class="hint">${p.rules.length?'Each rule runs by itself whenever its yellow half is true.':'A rule changes the light for you, only when it is needed. Start with a ready-made one.'}</p>
 <div id="rules">${(p.rules.length?p.rules:bld?[{}]:[]).map((r,i)=>`<div class="rule"><button class="slot when ${r.w?'full':''}" data-slot="${i}" data-t="when">${r.w?esc(label(WHEN[r.w][0],n)):'When…'}</button><button class="slot then ${r.t?'full':''}" data-slot="${i}" data-t="then">${r.t?esc(label(THEN[r.t][0],n)):'Then…'}</button><button data-del="${i}" aria-label="Delete rule">×</button><p class="now"></p></div>`).join('')}</div>
 ${(()=>{const l=RECIPES.filter(([,w,t])=>(w!=='amb'||(S.cfg.events||[]).includes('amb'))&&n.lvl>=need(w)&&n.lvl>=need(t)&&!has(n,w,t));return l.length&&p.rules.length<5?`<p class="hint"><b>Ready-made.</b> Pick the one that matches your problem.</p><div class="recs">${l.map(([nm,w,t,why])=>`<button data-rec="${w+t}" data-w="${w}" data-th="${t}"><b>${esc(label(nm,n))}</b>${esc(label(why,n))}</button>`).join('')}</div>`:''})()}
 <details id="bld" ${bld?'open':''}><summary>Build your own</summary><p class="hint">Tap or drag one yellow and one blue.</p><p class="hint">When</p><div class="tray">${Object.keys(WHEN).map(k=>chip(k,WHEN,'when')).join('')}</div>
 <p class="hint">Then</p><div class="tray">${Object.keys(THEN).map(k=>chip(k,THEN,'then')).join('')}</div></details>
 <button class="wide" data-copy>Copy these settings to every light</button>`}`;n.eff=effective(n);hiEl=null;const bd=$('bld');if(bd)bd.ontoggle=()=>{bld=bd.open}}
function place(k,t,i){const R=sel.p.rules,f=t==='when'?'w':'t';if(i==null){i=R.findIndex(r=>!r[f]);if(i<0)i=R.length}if(i>=5)return;R[i]=R[i]||{};R[i][f]=k;SFX.snap();panel()}
$('panel').onclick=e=>{const b=e.target.closest('button');if(!b||b.dataset.chip)return;const d=b.dataset,p=sel.p,on=Object.values(M.N).filter(n=>n.on);
 if('x'in d)return pick(null);if('sw'in d){if(switchNow(sel)){SFX.snap();buzz(10)}return}if(d.wave){S.wave[sel.names[0]]=+d.wave;S.wvT=0;waves();SFX.snap()}if(d.up){const c=LV[sel.lvl+1][1];if(S.cash<c)return;S.cash-=c;sel.lvl++;dirty=true;sel.p.stop=false;fx.up(sel);sel.press=Math.max(0,sel.press-.35);sel.born=S.t;toast(`${LV[sel.lvl][0]} installed`);save();panel();$('panel').scrollTop=0;return}if(d.go)return pick(on[(on.indexOf(sel)+ +d.go+on.length)%on.length]);
 if(d.rec&&p.rules.length<5){const i=p.rules.findIndex(r=>!r.w&&!r.t);p.rules.splice(i<0?p.rules.length:i,i<0?0:1,{w:d.w,t:d.th});toast('Rule added');SFX.snap()}
 if(d.stop)p.stop=d.stop==='1';const k=d.inc||d.dec,s=d.inc?1:-1;if(k==='y')p.y=clamp(p.y+s,2,6);else if(k)p.g[+k[1]]=clamp(p.g[+k[1]]+2*s,4,60);if(k||'arrow'in d||d.rec||d.stop)sel.tuned=S.t;if(k||'arrow'in d||d.stop||d.del||d.slot)SFX.tap();
 if('arrow'in d)p.arrow=!p.arrow;if(d.del)p.rules.splice(+d.del,1);if(d.slot&&p.rules[+d.slot]){const r=p.rules[+d.slot];delete r[d.t==='when'?'w':'t'];if(!r.w&&!r.t)p.rules.splice(+d.slot,1)}
 if('copy'in d){for(const n of on)if(n!==sel)n.p=JSON.parse(JSON.stringify(p));toast('Copied. Rules switch on once a light has the right upgrade')}
 const at=$('panel').scrollTop,q=[...b.attributes].filter(a=>a.name.startsWith('data-')).map(a=>`[${a.name}="${a.value}"]`).join('');panel();$('panel').scrollTop=at;$('panel').querySelector(q)?.focus({preventScroll:true})};
let drag=null;const hot=()=>document.querySelectorAll('.hot').forEach(h=>h.classList.remove('hot'));
$('panel').addEventListener('pointerdown',e=>{const b=e.target.closest('.chip');if(b&&e.button===0)drag={k:b.dataset.chip,t:b.dataset.t,b,x:e.clientX,y:e.clientY}});
addEventListener('pointermove',e=>{if(!drag)return;if(!drag.g){if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7)return;drag.g=drag.b.cloneNode(true);drag.g.classList.add('ghost');document.body.append(drag.g)}
 drag.g.style.left=e.clientX+'px';drag.g.style.top=e.clientY+'px';hot();document.elementFromPoint(e.clientX,e.clientY)?.closest?.(`.slot.${drag.t}`)?.classList.add('hot');
 const r=$('panel').getBoundingClientRect();if(e.clientY<r.top+50)$('panel').scrollTop-=10;if(e.clientY>r.bottom-30)$('panel').scrollTop+=10});
const drop=e=>{const d=drag;if(!d)return;drag=null;hot();d.g?.remove();if(e.type==='pointercancel'||!sel)return;const top=$('panel').scrollTop;
 if(d.g){const el=document.elementFromPoint(e.clientX,e.clientY),s=el?.closest?.(`.slot.${d.t}`);if(s)place(d.k,d.t,+s.dataset.slot);else if(el?.closest?.('#rules'))place(d.k,d.t);else return}else place(d.k,d.t);$('panel').scrollTop=top};
addEventListener('pointerup',drop);addEventListener('pointercancel',drop);
$('panel').addEventListener('keydown',e=>{const b=e.target.closest('.chip');if(b&&(e.key==='Enter'||e.key===' ')){e.preventDefault();e.stopPropagation();place(b.dataset.chip,b.dataset.t)}});
const ear=()=>{const b=$('snd');b.setAttribute('aria-label',AU.on?'Mute sound':'Turn sound on');b.setAttribute('aria-pressed',AU.on);b.innerHTML=`<svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M3.500 8.500h3L11 4.500v13l-4.500-4h-3z" fill="currentColor"/>${AU.on?'<path d="M14.500 8a4.500 4.500 0 0 1 0 6M17 5.500a8 8 0 0 1 0 11"/>':'<path d="M15 8.500l5 5M20 8.500l-5 5"/>'}</svg>`};
$('snd').onclick=()=>{mute(AU.on);ear();if(AU.on)SFX.coin()};ear();
addEventListener('keydown',e=>{if(e.key==='m'&&!/INPUT|TEXTAREA/.test(e.target.tagName)){mute(AU.on);ear()}if(e.key==='s'&&mode==='play'&&sel&&!/INPUT/.test(e.target.tagName)&&switchNow(sel))SFX.snap()});
addEventListener('keydown',e=>{if(mode!=='play'||/INPUT|BUTTON/.test(e.target.tagName))return;if(e.key===' '){e.preventDefault();setSpeed(speed?0:1)}else if('1234'.includes(e.key))setSpeed(SP[+e.key][0]);else if(e.key==='Escape')pick(null);else if(e.key==='+'||e.key==='=')zoom(.7);else if(e.key==='-')zoom(1.4);else if(e.key==='q'||e.key==='e'){loose();goal.az+=e.key==='q'?-.4:.4}else if(e.key==='0')$('view').querySelector('[data-z=fit]').click();else if(e.key.startsWith('Arrow')){e.preventDefault();pan({ArrowLeft:60,ArrowRight:-60}[e.key]||0,{ArrowUp:60,ArrowDown:-60}[e.key]||0)}});
/* ---------- levels ---------- */
// Each lesson teaches one tool. A step with hold freezes traffic so nobody learns under pressure.
const rule=(w,t)=>()=>M.N.a.p.rules.some(r=>r.w===w&&r.t===t), A0=()=>M.N.a;
const LEVELS=[
 {id:'1',title:'First light',learn:'When to upgrade',goal:60,clk:6.5,cash:5,cap:1,mult:1.05,lefts:.3,stars:[20,9],done:'Upgrade when a line will not clear. A stop sign moves one car at a time, a light moves a whole group.',steps:[
  {t:'Every car that gets home earns <b>one coin</b>. If it never had to stop, you get <b>two</b>. Get 60 home to pass.',hold:1,ok:'Start traffic'},
  {t:'At a four-way stop, cars go <b>one at a time</b>. Fine while it is quiet. Watch the line grow as you save 15 coins.',done:()=>S.cash>=15||A0().lvl},
  {t:'That line is your signal to upgrade. Buy the <b>timed light</b>.',hold:1,hi:'[data-up]',done:()=>A0().lvl>0},
  {t:'Now a whole group goes on each green. Same road, same cars, shorter line.',hold:1,ok:'Got it'}]},
 {id:'2',title:'Rush hour',learn:'Splitting green time',goal:80,clk:7,cash:0,cap:1,mult:1.05,lefts:.3,lvl:{a:1},prog:{a:{g:[6,24]}},stars:[11,6],done:'Give green to the road with the longer line. If a line clears before its green ends, that green is too long.',steps:[
  {t:'Somebody set this light badly. Busy <b>Main St</b> gets 6 seconds. Quiet <b>Center Ave</b> gets 24.',hold:1,ok:'Show me'},
  {t:'Raise <b>Green for Main St</b> to at least 16 seconds.',hold:1,hi:'[data-inc=g0]',done:()=>A0().p.g[0]>=16},
  {t:'Now cut <b>Green for Center Ave</b> to 12 or less.',hold:1,hi:'[data-dec=g1]',done:()=>A0().p.g[1]<=12},
  {t:'The striped bar is one full cycle. Longer line, bigger slice. Adjust whenever one side backs up.',hold:1,ok:'Got it'}]},
 {id:'3',title:'Your first rule',learn:'When and Then blocks',goal:90,clk:6.6,cash:45,cap:2,mult:1.05,lefts:.5,lvl:{a:1},build:1,stars:[9,6],done:'A rule is one sentence: when this is true, then do that. Use one when a problem comes and goes.',steps:[
  {t:'Rush hour starts at 7:00 and ends at 9:30. A <b>smart box</b> can change the timing for you. Buy it.',hold:1,hi:'[data-up]',done:()=>A0().lvl>1},
  {t:'A rule has two halves. First, <b>when</b>. Tap the yellow block <b>It is morning rush</b>.',hold:1,hi:'[data-chip=am]',done:()=>A0().p.rules.some(r=>r.w==='am')},
  {t:'Second, <b>then</b>. Tap the blue block <b>Add 10s green to Main St</b>.',hold:1,hi:'[data-chip=ga]',done:rule('am','ga')},
  {t:'Read it out loud: when it is morning rush, then add 10s green to Main St. It switches itself off at 9:30.',hold:1,ok:'Watch it run'}]},
 {id:'4',title:'Feel the road',learn:'Sensors and wasted green',goal:70,clk:10,cash:90,cap:3,mult:1.25,lefts:.5,lvl:{a:2},prog:{a:{g:[12,26]}},bias:{'Center Ave':.45},build:1,stars:[9,4],done:'If you ever see a green light with nobody using it, that is the moment for road sensors.',steps:[
  {t:'Watch Center Ave. It holds a long green while Main St waits for nobody.',done:()=>S.t>22||A0().lvl>2},
  {t:'A clock cannot see an empty road. <b>Road sensors</b> can. Buy them.',hold:1,hi:'[data-up]',done:()=>A0().lvl>2},
  {t:'Tap the yellow block <b>Always</b>.',hold:1,hi:'[data-chip=always]',done:()=>A0().p.rules.some(r=>r.w==='always')},
  {t:'Then tap the blue block <b>Skip a green nobody needs</b>.',hold:1,hi:'[data-chip=early]',done:rule('always','early')},
  {t:'The loops in the road glow when a car is on them. An empty road now gives its green away.',hold:1,ok:'Watch it run'}]},
 {id:'w',title:'Green wave',learn:'Linking lights in a row',goal:90,clk:9.6,cash:0,cap:2,mult:.92,on:['c','b'],lvl:{a:2,c:2,b:2},bias:{mw:2.7,me:.35,'Center Ave':.45,'West Ln':.5,'Orchard Rd':.5},pull:{me:9},lefts:.25,prog:{a:{g:[16,9]},b:{g:[18,10]},c:{g:[15,11]}},stars:[8,5],done:'Point the wave the way most cars are going, and flip it for the ride home.',steps:[
  {t:'Three lights in a row on Main St, each on its own clock. Watch cars stop, start, then stop again.',done:()=>S.t>20},
  {t:'Most cars are driving <b>east</b>. Link the lights: set the <b>green wave</b> to East.',hold:1,hi:'[data-wave="1"]',done:()=>S.wave['Main St']===1},
  {t:'Now each light watches for the group from the last one and turns green just as they roll in.',hold:1,ok:'Watch it flow'}]},
 {id:'5',title:'Bad day',learn:'Crashes, ambulances, three at once',goal:150,clk:7,cash:45,cap:3,mult:.8,on:['f','c'],lvl:{a:1,f:0,c:0},events:['crash','amb','rain','crowd'],first:26,every:45,stars:[18,11],done:'With several intersections, fix the one with the red ring first. The rest can wait.',steps:[
  {t:'Three intersections now. A <b>red ring</b> means one is filling up. When it closes, that is gridlock.',hold:1,ok:'Got it'},
  {t:'The worst line goes first. Spend your 45 coins where cars are stuck.',done:()=>S.crash||S.ev>1},
  {t:'Crash! Tap the red <b>!</b> to send a tow truck.',done:()=>!S.crash||S.crash.tow},
  {t:'Nice. Keep the lines short. Something else is coming.',done:()=>S.amb||S.ev>2},
  {t:'An <b>ambulance</b>! Tap it and the light ahead turns green. Get it through fast for 20 coins.',done:()=>!S.amb||S.amb.helped}]},
 {id:'town',map:'town',title:'Riverside',learn:'Where everyone starts',clk:9.5,cash:5,cap:3,mult:1,town:1,events:['rain','crash','crowd','amb'],first:110,every:60,par:15,steps:[]},
 {id:'bridge',map:'bridge',title:'Two Bridges',learn:'Everyone has to cross the river',clk:9.5,cash:10,cap:3,mult:.94,town:1,events:['crash','amb','crowd','rain'],first:100,every:58,par:17,steps:[]},
 {id:'frost',map:'frost',title:'Frostvale',learn:'Snow makes every start slow',clk:9.5,cash:10,cap:3,mult:.9,town:1,events:['rain','amb','crash','crowd'],first:80,every:56,par:18,steps:[]},
 {id:'palm',map:'palm',title:'Palm Bay',learn:'Beach crowds at 11 and 5',clk:9.5,cash:10,cap:3,mult:.94,town:1,events:['amb','crash','rain','crowd'],first:120,every:62,par:17,sched:[{h:11,say:'Beach time. Everyone is heading south'},{h:17,out:1,say:'Sunburned and going home. Everyone at once'}],steps:[]}];
const HOME={id:'home',title:'Your streets',town:1,real:1,freeSig:1,clk:9.5,cash:10,cap:3,mult:.95,events:['rain','crash','amb','crowd'],first:110,every:60,par:17,steps:[]};
const DAILY=()=>{const d=daily(),t=d.twist;return{id:'day',day:d,title:'Daily town',town:1,clk:t.clk||6,cash:t.cash||20,cap:3,mult:.95,flat:t.flat,rain:t.rain,lefts:t.left,events:t.ev||['crash','amb','rain','crowd'],first:t.ev?18:70,every:t.every||60,par:15,on2:3,steps:[]}};
const TOWNS=LEVELS.filter(l=>l.town),LESSONS=LEVELS.filter(l=>!l.town);
const mapOf=c=>c.day?c.day.map():TOWNMAPS[c.map||'town']();
const locked=c=>{const i=TOWNS.indexOf(c);return i>0&&(SV.open[TOWNS[i-1].id]||0)<5};
const lvOf=id=>id==='home'?HOME:id==='day'?DAILY():LEVELS.find(l=>l.id===id)||TOWNS[0];
const total=()=>Math.min(14,Object.values(M.N).filter(n=>n.arms.length>2).length), opened=()=>Object.values(M.N).filter(n=>n.on);
/* ---------- saving ---------- */
function tidy(v){v.runs||={};v.open||={};v.days||={};if(v.run){v.runs[v.run.lv]??=v.run;v.last=v.run.lv;v.open[v.run.lv]=Math.max(v.open[v.run.lv]||0,v.run.nodes?.length||0);v.run=null}if(v.stars.town===1&&!v.fix){v.stars.town=2;v.open.town=9}v.fix=1;const k=Object.keys(v.days).sort();while(k.length>40)delete v.days[k.shift()];return v}
let SV={v:1,ts:0,stars:{},best:0,run:null,runs:{},open:{},days:{}},cloud=null,cloudBusy=false,cloudWant=false,saved='';
try{const s=JSON.parse(localStorage.getItem('stoplight-save')||'null');if(s?.v===1)SV=tidy({...SV,...s});SV.best=Math.max(SV.best||0,+localStorage.getItem('stoplight-best')||0);saved='Saved on this device.'}catch{}
const snap=()=>({lv:S.cfg.id,wave:{...S.wave},flow:S.flow,late:S.late,saves:S.saves||0,blocks:S.blocks,dk:S.cfg.day?.key,name:M.name,clk:S.clk,t:S.t,home:S.home,cash:S.cash,wait:S.wait,step:S.step,ev:S.ev,heat:S.heat,day:S.day,full:S.full,solved:S.solved,dh:S.dh,dw:S.dw,dayMul:S.dayMul,map:M.real?M.raw:null,nodes:opened().map(n=>({id:n.id,lvl:n.lvl,p:JSON.parse(JSON.stringify(n.p)),cars:n.cars||0}))});
function save(run=true){if(run&&mode==='play'){const r={...snap(),dawn:S.dawn};SV.runs[r.lv]=r;SV.last=r.lv;if(S.cfg.town)SV.open[r.lv]=Math.max(SV.open[r.lv]||0,opened().length)}SV.ts=Date.now();try{localStorage.setItem('stoplight-save',JSON.stringify(SV))}catch{}push()}
async function push(){if(!cloud)return;if(cloudBusy){cloudWant=true;return}cloudBusy=true;try{const v=JSON.parse(JSON.stringify(SV));delete v.runs.home;await cloud.set(v);saved='Saved to your account.'}catch{cloud=null}cloudBusy=false;if(cloudWant){cloudWant=false;push()}}
async function connect(){try{const[db,user]=await Promise.all([window.claude?.use('db'),window.claude?.use('user')]);const id=await user?.id();if(!db||!id)return;const ref=db.doc('data/users/'+id+'/save'),s=await ref.get();if(!s.exists&&s.metadata?.fromCache)return;
  if(s.exists){const r=JSON.parse(JSON.stringify(s.data()));if(r.v===1){tidy(r);for(const q of['stars','open'])for(const k in r[q])SV[q][k]=Math.max(SV[q][k]||0,r[q][k]);for(const k in r.days)if(!SV.days[k]||r.days[k].n>SV.days[k].n)SV.days[k]=r.days[k];SV.best=Math.max(SV.best,r.best||0);if((r.ts||0)>SV.ts&&mode==='menu'){const h=SV.runs.home;SV.runs=r.runs;if(h)SV.runs.home=h;SV.last=r.last;SV.ts=r.ts}}}
  cloud=ref;saved='Saved to your account.';if(mode==='menu')menuCard()}catch{}}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='play')save()});
/* ---------- coach: says what is wrong, why, and what to do ---------- */
const RECIPES=[['Ambulance first','amb','evgo','Clears the way by itself, so you never have to tap.'],['Morning rush boost','am','ga','Long lines on {A} between 7:00 and 9:30.'],['Evening rush boost','pm','ga','Long lines on {A} between 4:00 and 6:30.'],['Rain plan','rain','ga','Cars pull away slower in the rain, so {A} needs longer.'],['Night mode','night','stop','Nobody should sit at a red on an empty street.'],['No wasted green','always','early','A light stays green with nobody using it.'],['Clear the line on {A}','qa','ga','{A} backs up at odd times, not just rush hour.'],['Clear the line on {B}','qb','gb','{B} gets forgotten while {A} is busy.']];
const has=(n,w,t)=>n.p.rules.some(r=>r.w===w&&r.t===t), cap=()=>S.cfg?.cap??3;
function diagnose(n){ // sev under 1 means leave it alone
 const[a,b]=n.names,q=n.q,all=n.all||0,nx=n.lvl<cap()?LV[n.lvl+1]:null,can=nx&&S.cash>=nx[1],short=nx?nx[1]-S.cash:0,e=n.eff||n.p,w=q[0]>=q[1]?0:1,hot=1+all/6+n.press*6,up=(why)=>({sev:hot,k:'up',t:why+(can?` Upgrade to ${/^[aeiou]/i.test(nx[0])?'an':nx[0]==='Road sensors'?'':'a'} <b>${nx[0].toLowerCase()}</b>.`.replace('to  ','to '):` Save ${short} more coins for ${nx[0]==='Road sensors'?'':'a '}<b>${nx[0].toLowerCase()}</b>.`),hi:can?'[data-up]':null});
 const A=esc(a),B=esc(b);
 if(!n.lvl)return all>=5&&nx?up(`${all} cars are waiting, and a stop sign only lets one go at a time.`):{sev:0,t:'A stop sign is enough here for now. Upgrade once 5 or more cars are waiting.'};
 if(n.p.stop&&all>=5)return{sev:hot,k:'sw',t:`${all} cars are taking turns one by one. Switch back to the <b>traffic light</b>.`,hi:'[data-stop="0"]'};
 if((n.lb||0)>7){if(n.lvl>1&&!n.p.arrow)return{sev:hot,k:'arrow',t:'A car turning left is blocking everyone behind it. Turn on <b>left turn arrows</b>.',hi:'[data-arrow]'};if(n.lvl===1&&nx&&all>=5)return up('A car turning left is blocking everyone behind it.')}
 if(S.t-(n.tuned??-99)<22&&all<14)return{sev:0,t:'You just changed this. Give it a cycle or two to settle.'};
 if(q[w]>=5&&q[w]>=2*q[1-w]+2){const R=[A,B][w],O=[A,B][1-w],h=hr(),rush=h>=6.8&&h<9.5?'am':h>=15.8&&h<18.5?'pm':null;
  if(n.lvl>1&&w===0&&rush&&!has(n,rush,'ga'))return{sev:hot,k:'rush',t:`${q[0]} cars wait on ${A} and it is rush hour. Add the <b>${rush==='am'?'Morning':'Evening'} rush boost</b> rule.`,hi:`[data-rec="${rush}ga"]`};
  if(e.g[w]<28)return{sev:hot,k:'g'+w,t:`${q[w]} cars wait on ${R}, only ${q[1-w]} on ${O}. Give <b>${R}</b> more green.`,hi:`[data-inc=g${w}]`}}
 if((n.waste||0)>14&&all>=2){if(n.lvl>2&&!has(n,'always','early'))return{sev:1.4,k:'skip',t:'This light keeps giving green to an empty road. Add the <b>No wasted green</b> rule.',hi:'[data-rec=alwaysearly]'};
  if(n.lvl<3){const g=n.wk||0;if(n.p.g[g]>12)return{sev:1.2,k:'d'+g,t:`${[A,B][g]} holds green with nobody there. Shorten it.`,hi:`[data-dec=g${g}]`};if(n.lvl===2&&can)return{...up('This light gives green to an empty road.'),sev:1.1}}}
 if(n.lvl>1&&!S.wave[n.names[0]]&&!n.eff.wave&&S.cfg.id!=='w'&&all>=2){const c=chain(n),l=lean(n);if(c.length>1&&c[0]===n&&l.n>7&&l.x>1.45)return{sev:1.15,k:'wave',t:`Most cars on ${A} are heading ${n.dirs[l.dir>0?0:1]}. Send a <b>green wave</b> that way so they roll through.`,hi:`[data-wave="${l.dir}"]`}}
 if(S.wave[n.names[0]]&&!n.eff.wave&&chain(n)[0]===n){const l=lean(n);if(l.n>9&&l.x>1.6&&l.dir!==S.wave[n.names[0]])return{sev:1.12,k:'flip',t:`The crowd on ${A} turned around and now heads ${n.dirs[l.dir>0?0:1]}. Flip the <b>green wave</b>.`,hi:`[data-wave="${l.dir}"]`}}
 if(q[0]>=5&&q[1]>=5){if(e.g[0]+e.g[1]<32)return{sev:hot,k:'long',t:'Both roads are backing up. Every switch wastes a yellow, so make <b>both greens longer</b>.',hi:'[data-inc=g0]'};if(nx)return up('Both roads are backing up.')}
 return{sev:0,t:n.press>.02?'Clearing a backup.':all>=5?'Busy, but the line is moving. Nothing to fix.':'Running well. Save your coins for a busier spot.'}}
let tip=null,snooze={},flash=null,tipAt=0;
function coachTick(){const s=S.cfg.steps[S.step];
 if(s){if(s.done&&s.done()){S.step++;return coachTick()}
  const n=M.N[M.start];show({key:'s'+S.cfg.id+S.step,t:s.t,ok:s.done?null:s.ok,hi:s.hi,n:s.hi?n:null,head:`Step ${S.step+1} of ${S.cfg.steps.length}`});if(s.hi&&sel!==n)pick(n);return}
 if(tip&&!tip.key.startsWith('s')&&S.t-tipAt<5&&tip.n?.lvl===tip.lvl)return;
 if(S.amb&&!S.amb.helped&&!opened().some(n=>n.pre))return show({key:'amb',t:'An ambulance is coming through. <b>Tap it</b> to turn the light ahead green.',head:'Right now'});
 if(S.crash&&!S.crash.tow)return show({key:'crash',t:'A crash is blocking a lane. Tap the red <b>!</b> to send a tow truck.',head:'Right now'});
 let best=null;for(const n of opened()){const d=diagnose(n),k=d.k+n.id;if(d.sev>=1&&!(snooze[k]>S.t)&&d.sev>(best?.sev||0))best={...d,key:k,n}}
 if(best)return show({...best,head:esc(best.n.names.join(' & '))});
 const c=opened().filter(n=>n.lvl<cap()&&S.cash>=LV[n.lvl+1][1]).sort((a,b)=>(b.cars||0)-(a.cars||0))[0];
 if(c&&!(snooze.calm>S.t)&&S.cash>=LV[c.lvl+1][1]*1.5)return show({key:'calm'+c.id+c.lvl,n:c,t:`All quiet, and you have coins to spare. This one handles the most cars, so upgrade it <b>before</b> the next rush.`,hi:'[data-up]',head:esc(c.names.join(' & '))});
 show(null)}
function show(t){const el=$('coach');if(!t){if(tip){tip=null;el.hidden=true}return}const same=tip&&tip.key===t.key;if(same&&tip.t===t.t)return;if(!same)tipAt=S.t;tip={...t,lvl:t.n?.lvl};el.hidden=false;
 el.innerHTML=`<div class="ch"><span>${t.head||'Coach'}</span>${t.key[0]==='s'&&S.cfg.steps[S.step]?'':'<button data-c="no" aria-label="Hide this tip">×</button>'}</div><p>${t.t}</p>${t.ok?`<button class="go" data-c="ok">${t.ok}</button>`:t.n&&t.hi&&!S.cfg.steps[S.step]?'<button class="go" data-c="show">Show me</button>':''}`}
$('coach').onclick=e=>{const b=e.target.closest('button');if(!b||!tip)return;const c=b.dataset.c;SFX.tap();if(c==='ok'){S.step++;tip=null;coachTick()}else if(c==='no'){snooze[tip.key.startsWith('calm')?'calm':tip.key]=S.t+60;tip=null;$('coach').hidden=true}else{const{n,hi}=tip;pick(n);flash={hi,until:performance.now()+9000,n}}};
const holding=()=>mode==='play'&&!!S.cfg.steps[S.step]?.hold;
let hiEl=null;function highlight(){const s=S.cfg.steps[S.step],h=s?.hi||(flash&&flash.until>performance.now()&&flash.n===sel?flash.hi:null),el=h?$('panel').querySelector(h):null;if(el===hiEl&&(!el||el.classList.contains('hi')))return;hiEl?.classList.remove('hi');hiEl=el;if(el){const d=el.closest('details');if(d)d.open=true;el.classList.add('hi');el.scrollIntoView({block:'center',behavior:still?'auto':'smooth'})}}
/* ---------- pacing: the town opens when you are in control ---------- */
function pace(dt){const c=S.cfg,on=opened(),worst=Math.max(...on.map(n=>n.press)),load=on.reduce((s,n)=>s+(n.all||0),0)/on.length,calm=worst<.04&&load<7;
 S.calm=clamp(S.calm+(calm?dt:-dt*.7),0,400);
 if(worst>.55)SFX.beat();if(c.day&&S.clk>=S.clk0+24)return dayDone();
 if(c.town){const left=total()-on.length;
  if(left>0){S.since+=dt;const rush=hr()>6.7&&hr()<9.4||hr()>15.7&&hr()<18.5;if((!rush||c.day)&&on.every(n=>n.lvl)&&S.since>(c.day?40:52)&&(S.calm>20+on.length*2||(S.since>150&&worst<.2))){const g=Object.values(M.N).filter(n=>isGate(n)&&n.arms.length>2).sort((a,b)=>b.arms.filter(live).length-a.arms.filter(live).length||Math.hypot(a.x-M.N[M.start].x,a.y-M.N[M.start].y)-Math.hypot(b.x-M.N[M.start].x,b.y-M.N[M.start].y))[0];
    if(g){grow(g);fx.street(g);S.since=0;S.calm=0;toast(`You have this handled. New street: ${g.names.join(' & ')}`);save();if(total()===opened().length){S.full=S.clk;if(!c.day)starUp(1)}}}}
  else{if(S.full==null)S.full=S.clk;if(S.calm>55){S.calm=0;S.heat=Math.min(2.2,S.heat*1.04)}if(worst>.6)S.heat=Math.max(.8,S.heat-dt*.004);if(!c.day&&!S.solved&&S.clk>=S.full+24)return solved()}}
 if(c.goal&&S.home>=c.goal&&!c.steps[S.step])return win();
 const d=dayN();if(d!==S.day){S.day=d;if(c.town&&!c.day)return report()}
 if(S.t>S.nextSave){S.nextSave=S.t+20;save()}}
/* ---------- cards between play ---------- */
const lens='<div class="lens" aria-hidden="true"><i style="background:#ff5a62"></i><i style="background:#ffcf4a"></i><i style="background:#2fd48c"></i></div>';
const star=(k,big)=>`<span class="st${big?' big3':''}" role="img" aria-label="${k} of 3 stars">${[1,2,3].map(i=>`<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.5l2.6 5.6 6.1.7-4.5 4.2 1.2 6L10 15l-5.4 3 1.2-6L1.300 7.800l6.100-.7z" fill="${i<=k?'#ffcf4a':'#4a568f'}"/></svg>`).join('')}</span>`;
const hosted=!window.STOPLIGHT_HOME&&(!!window.claude||/claude|anthropic/.test(location.hostname));
const avg=()=>Math.round(S.wait/Math.max(1,S.home));
function card(html,acts){$('card').innerHTML=html;$('cover').scrollTop=0;for(const b of $('card').querySelectorAll('[data-a]'))b.onclick=()=>acts[b.dataset.a](b);chrome()}
const back=window.STOPLIGHT_HOME||'';
let mt=0;function menu(){mode='menu';const c=TOWNS[(TOWNS.findIndex(t=>t.id===SV.last)+4+mt++)%4],m=mapOf(locked(c)?TOWNS[0]:c);load(m,5);S.cfg=TOWNS[0];for(const n of Object.values(M.N))if(n.arms.length>2)grow(n);for(const n of opened()){n.lvl=3;n.p.arrow=true;n.eff=effective(n)}S.clk=11.2;for(let i=0;i<1300;i++)step(1/30);menuCard()}
const MINI={};const pic=c=>MINI[c.id]??=mini(mapOf(c));
const dateOf=k=>new Date(Math.floor(k/10000),Math.floor(k/100)%100-1,k%100).toLocaleDateString('en-US',{month:'short',day:'numeric'});
function streak(){let n=0,d=new Date();if(!SV.days[dayKey(d)])d.setDate(d.getDate()-1);while(SV.days[dayKey(d)]){n++;d.setDate(d.getDate()-1)}return n}
function menuCard(){const R=SV.runs,last=R[SV.last]&&!(SV.last==='day'&&R.day.dk!==dayKey())?R[SV.last]:null,L=last&&lvOf(last.lv),next=LESSONS.find(l=>!SV.stars[l.id]),d=daily(),dd=SV.days[d.key],k=streak();
 const place=last&&(L.real?esc(last.name||'your streets'):L.title);
 card(`<div class="hd">${lens}${back?`<a class="x" href="${back}" aria-label="Back to desktop">×</a>`:''}</div><h1>Stoplight Town</h1>${last?`<button class="big full" data-a="cont">Continue ${place}<small>${L.town?`Day ${Math.floor(last.clk/24)+1}, ${last.nodes.length} intersection${last.nodes.length>1?'s':''}, ${last.home} cars home`:`${last.home} of ${L.goal} cars home`}</small></button>`:'<p>Run the lights. Keep everyone moving. Start with lesson one, it takes three minutes.</p>'}
 <h2>Learn</h2><div class="lv">${LESSONS.map((l,i)=>`<button data-a="lv" data-i="${l.id}" class="${l===next&&!last?'nx':''}"><b>${i+1}. ${l.title}</b><span>${l.learn}</span>${star(SV.stars[l.id]||0)}</button>`).join('')}</div>
 <h2>Towns</h2><div class="tw">${TOWNS.map((c,i)=>{const lk=locked(c);return`<button data-a="lv" data-i="${c.id}" ${lk?'disabled':''} class="${lk?'lk':''}"><i>${pic(c)}</i><b>${c.title}</b><span>${lk?`Open 5 intersections in ${TOWNS[i-1].title} first`:c.learn}</span>${lk?'':star(SV.stars[c.id]||0)}</button>`}).join('')}</div>
 <h2>Today only</h2><button class="dy" data-a="day"><i>${MINI['d'+d.key]??=mini(d.map())}</i><b>${dateOf(d.key)}: ${d.twist.name}</b><span>${d.twist.t} One day, as many cars home as you can.</span><em>${dd?`Your best: ${dd.n} cars`:'Not played yet'}${k>1?`, ${k} day streak`:''}</em></button>
 ${hosted?'':`<h2>Your streets</h2><p class="sm">Play at the light near your house.</p><form id="f"><input id="addr" aria-label="Address" placeholder="Type an address" autocomplete="street-address"><button class="big">Go</button></form>${navigator.geolocation?'<button class="lnk" id="geo" type="button">Use my location</button>':''}<div id="msg" class="note" role="status"></div>`}
 <p class="note">${saved?saved+' ':''}${hosted?'Real addresses work in the version on its own website.':'Streets come from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>.'} Traffic follows a typical weekday.</p>`,
 {cont:()=>resume(last),lv:b=>{const c=lvOf(b.dataset.i),r=R[c.id];r&&c.town?resume(r):start(mapOf(c),c)},day:()=>{const r=R.day;r&&r.dk===d.key&&!r.done?resume(r):start(d.map(),DAILY())}});
 const f=$('f');if(f){f.onsubmit=e=>{e.preventDefault();const q=$('addr').value.trim();if(q)streets(()=>findPlace(q))};if($('geo'))$('geo').onclick=()=>streets(()=>new Promise((ok,no)=>navigator.geolocation.getCurrentPosition(p=>ok({lat:p.coords.latitude,lon:p.coords.longitude,name:'Your neighborhood'}),()=>no(Error('noloc')),{timeout:12000,maximumAge:3e5})))}}
let asking=0;async function streets(find){const id=++asking,say=t=>{if(asking===id&&$('msg'))$('msg').textContent=t};say('Finding your streets…');
 try{const p=await find();say('Building '+p.name+'…');const m=await realMap(p);if(asking!==id||!$('msg'))return;
  $('msg').innerHTML=`<p>Found ${esc(m.name)}. Which corner is yours?</p><div class="col">${m.near.map((c,i)=>`<button type="button" class="alt cor" data-c="${i}"><b>${esc(c.name)}</b><small>${c.sig?'Has a traffic light':'No light yet'}, about ${c.far<30?'right there':c.far<950?Math.round(c.far*3.28/50)*50+' feet away':(c.far/1609).toFixed(1)+' miles away'}</small></button>`).join('')}</div>`;
  for(const b of $('msg').querySelectorAll('[data-c]'))b.onclick=()=>{asking++;start(trim(m,m.near[+b.dataset.c].id),HOME)};$('msg').scrollIntoView({block:'nearest',behavior:still?'auto':'smooth'})}
 catch(er){say({notfound:'No match for that address. Try adding the city.',noroads:'No intersections close to there. Try a busier spot.',noloc:'Your location is not available here. Type an address instead.'}[er.message]||'The street map service did not answer. Try again in a minute.')}}
// keep the corners around the one you picked, so a big city still plays like a town
function trim(m,id,keep=24){const D=new Map([[id,0]]),Q=[id],L=e=>plen([[m.N[e.a].x,m.N[e.a].y],...e.via,[m.N[e.b].x,m.N[e.b].y]]),dg=deg(m.E),done=new Set();while(Q.length&&done.size<keep){Q.sort((a,b)=>D.get(a)-D.get(b));const k=Q.shift();if(done.has(k)||dg[k]<3)continue;done.add(k);for(const e of m.E){const o=e.a===k?e.b:e.b===k?e.a:null;if(!o)continue;const d=D.get(k)+L(e);if(d<(D.get(o)??1e9)){D.set(o,d);Q.push(o)}}}
 const E=m.E.filter(e=>done.has(e.a)||done.has(e.b)),N={},c=m.N[id];for(const e of E)for(const k of[e.a,e.b])N[k]={...m.N[k],x:m.N[k].x-c.x,y:m.N[k].y-c.y};const mv=p=>[p[0]-c.x,p[1]-c.y];return{name:m.name,N,E:E.map(e=>({...e,via:e.via.map(mv)})),start:id,water:m.water.map(w=>({...w,pts:w.pts.map(mv)})),parks:[],real:true,theme:'river'}}
function chrome(){const p=mode==='play';$('snd').classList.toggle('m',!p);$('danger').style.opacity=0;$('hud').hidden=$('speed').hidden=$('view').hidden=!p;$('cover').hidden=p;$('credit').hidden=!M.real;if(!p){pick(null);$('coach').hidden=true;tip=null;$('toast').style.opacity=0}}
function start(map,cfg=TOWNS[0],run){const raw=map.real?map.raw||JSON.stringify(map):null;load(map,cfg.day?cfg.day.key%99991:0);M.raw=raw;mode='play';S.cfg=cfg;S.clk=S.clk0=cfg.clk;S.cash=cfg.cash;S.nextEvent=cfg.first||1e9;snooze={};flash=null;tip=null;bld=!!cfg.build;
 for(const id of cfg.on||[])grow(M.N[id]);for(let i=1;i<(cfg.on2||0);i++){const g=Object.values(M.N).filter(n=>isGate(n)&&n.arms.length>2)[0];if(g)grow(g)}
 if(cfg.day)for(const n of opened())n.lvl=1;for(const id in cfg.lvl||{})M.N[id].lvl=cfg.lvl[id];if(cfg.real&&!run)for(const n of opened())if(n.sig&&n.id===M.start)n.lvl=0;for(const id in cfg.prog||{})Object.assign(M.N[id].p,JSON.parse(JSON.stringify(cfg.prog[id])));
 if(run){for(const k of['clk','t','home','cash','wait','step','ev','heat','full','solved','dh','dw','dayMul','flow','late','saves','wave','blocks','df'])if(run[k]!=null)S[k]=run[k];S.nextEvent=cfg.first?S.t+40:1e9;for(const o of run.nodes){const n=M.N[o.id];if(!n)continue;if(!n.on)grow(n);n.lvl=o.lvl;n.p=o.p;n.cars=o.cars}}
 for(const n of opened()){n.eff=effective(n);n.born=run?-99:S.t}S.day=dayN();S.nextSave=S.t+20;S.dawn=run?.dawn||snap();setSpeed(1);chrome();if(VW>600||cfg.goal)pick(M.N[M.start]);coachTick();if(run)toast('Welcome back. The streets are filling up again');else if(cfg.town){toast(cfg.day?`${cfg.day.twist.name}. ${cfg.day.twist.t}`:cfg.real?M.name:`${cfg.title}. ${cfg.learn}`);SFX.street()}}
function resume(r){r=JSON.parse(JSON.stringify(r));const c=lvOf(r.lv);start(r.map?JSON.parse(r.map):mapOf(c),c,r)}
function starUp(k){const id=S.cfg.id;if((SV.stars[id]||0)<k){SV.stars[id]=k;return true}}
const party=()=>{for(const n of opened())burst(n.x,n.y,16,1.3);SFX.win()};
const flowPct=()=>Math.round(S.flow/Math.max(1,S.home)*100);
function win(){const c=S.cfg,a=avg(),k=a<=c.stars[1]?3:a<=c.stars[0]?2:1,i=LEVELS.indexOf(c),nx=LEVELS[i+1],was=SV.stars[c.id]||0;SV.stars[c.id]=Math.max(was,k);delete SV.runs[c.id];party();mode='won';save(false);
 card(`${star(k,1)}<h1>${c.title}: done</h1><p>${c.done}</p><p class="note">Average wait ${a}s, and ${flowPct()}% never stopped. ${k<3?`Get it to ${c.stars[k===1?0:1]}s or less for ${k===1?'two':'three'} stars.`:'That is as good as it gets.'}</p><div class="row"><button class="big" data-a="nx">Next: ${nx.title}</button><button class="alt" data-a="re">Replay</button><button class="alt" data-a="m">All levels</button></div>`,{nx:()=>start(mapOf(nx),nx),re:()=>start(mapOf(c),c),m:menu})}
function report(){SFX.dawn();const on=opened(),w=on.slice().sort((a,b)=>(b.wsum||0)-(a.wsum||0)).find(n=>n.lvl<3)||null,cars=S.home-S.dh,aw=Math.round((S.wait-S.dw)/Math.max(1,cars));mode='report';const st3=S.solved&&aw<=S.cfg.par&&cars>60&&starUp(3);if(st3)party();
 const go=f=>()=>{f?.();for(const n of on)n.wsum=0;S.dh=S.home;S.dw=S.wait;S.df=S.flow;mode='play';S.dawn=snap();save();chrome();toast(`Day ${dayN()}`)};
 card(`<h1>Day ${dayN()-1} is done</h1><p>${cars} car${cars===1?'':'s'} home, ${aw}s average wait, ${Math.round((S.flow-(S.df||0))/Math.max(1,cars)*100)}% never stopped. ${st3?'<b>Third star!</b> You beat the town record. ':S.solved?`Get a day under ${S.cfg.par}s for the third star. `:''}${w?`Your slowest spot was <b>${esc(w.names.join(' & '))}</b>.`:''} ${on.length<total()?`${on.length} of ${total()} intersections open.`:'Every intersection is open.'} Tomorrow has a little more traffic.</p><p><b>Pick one for tomorrow</b></p><div class="col"><button class="big full" data-a="c">40 coins<small>Spend it wherever you like</small></button>${w?`<button class="big full" data-a="u">Free ${LV[w.lvl+1][0].toLowerCase()}<small>Installed at ${esc(w.names.join(' & '))}</small></button>`:''}<button class="big full" data-a="q">A quieter day<small>15% fewer cars, to catch your breath</small></button></div>`,
 {c:go(()=>{S.dayMul=1;S.cash+=40}),u:go(()=>{S.dayMul=1;w.lvl++;w.p.stop=false;dirty=true}),q:go(()=>S.dayMul=.85)})}
function solved(){S.solved=true;starUp(2);party();const nt=TOWNS[TOWNS.indexOf(S.cfg)+1];SV.best=Math.max(SV.best,S.home);SV.runs[S.cfg.id]={...snap(),dawn:S.dawn};mode='won';save(false);card(`${star(SV.stars[S.cfg.id]||2,1)}<h1>${S.cfg.real?esc(M.name):S.cfg.title} solved</h1><p>All ${total()} intersections open, and you ran them for a full day. ${S.home} cars home, ${avg()}s average wait.</p><p>Keep going for the third star: one day with an average wait of ${S.cfg.par}s or less. Traffic keeps climbing.</p><div class="row"><button class="big" data-a="k">Keep going</button>${nt?`<button class="alt" data-a="nt">Next: ${nt.title}</button>`:''}<button class="alt" data-a="m">All levels</button></div>`,{k:()=>{mode='play';chrome();save()},nt:()=>start(mapOf(nt),nt),m:menu})}
// the daily: one shared town, one day, one number to beat
function squares(){const b=S.blocks,o=[];for(let i=Math.floor(S.clk0/4);i<=Math.floor((S.clk-.01)/4);i++){const q=b[i];o.push(!q||!q[0]?'⬜':q[1]/q[0]<9?'🟩':q[1]/q[0]<20?'🟨':'🟥')}while(o.length>1&&o.at(-1)==='⬜')o.pop();return o.slice(0,7).join('')}
function dayDone(over){const c=S.cfg,k=c.day.key,was=SV.days[k]?.n||0,n=S.home,sq=squares()+(over?'💥':'');SV.days[k]={n:Math.max(was,n)};delete SV.runs.day;if(SV.last==='day')SV.last=null;if(!over)party();mode=over?'over':'won';save(false);
 const text=`Stoplight Town, ${dateOf(k)}\n${c.day.twist.name} 🚦\n${n} cars home, ${avg()}s wait\n${sq}${back?'\n'+location.origin+location.pathname:''}`;
 card(`${lens}<h1>${n} cars home</h1><p>${over?`<b>${esc(over.names.join(' & '))}</b> gridlocked at ${$('clock').textContent}.`:'You made it through the whole day.'} ${n>was&&was?'New best!':was?`Your best today is ${Math.max(was,n)}.`:''}</p><div class="sq" aria-label="How each four hours went">${sq}</div><p class="note">${avg()}s average wait, ${flowPct()}% never stopped${S.saves?`, ${S.saves} ambulance${S.saves>1?'s':''} saved`:''}. ${streak()>1?`${streak()} day streak.`:'Come back tomorrow for a new town.'}</p><div id="board"></div><div class="row"><button class="big" data-a="s">Copy result</button><button class="alt" data-a="re">Try again</button><button class="alt" data-a="m">Menu</button></div><textarea id="cp" class="cp" readonly hidden aria-label="Your result"></textarea>`,
 {s:async b=>{try{await navigator.clipboard.writeText(text);b.textContent='Copied'}catch{const t=$('cp');t.hidden=false;t.value=text;t.select();b.textContent='Select and copy below'}},re:()=>start(c.day.map(),DAILY()),m:menu});
 if(window.STOPLIGHT_BOARD&&window.ASFCLeaderboard)ASFCLeaderboard.mountLeaderboard($('board'),{game:'stoplight-town',scoreLabel:'Cars home',limit:5,extraFilters:{'meta->>day':'eq.'+k},pendingScore:{score:n,meta:{day:String(k)}}})}
function end(n){S.over=n;SFX.lose();buzz(80);if(S.cfg.day)return dayDone(n);mode='over';const c=S.cfg,d=diagnose(n),dawn=S.dawn,town=c.town&&dawn&&(dawn.home>0||dawn.nodes.length>1);SV.best=Math.max(SV.best,S.home);if(c.town)SV.runs[c.id]={...dawn,dawn};else delete SV.runs[c.id];save(false);
 card(`${lens}<h1>Gridlock</h1><p><b>${esc(n.names.join(' & '))}</b> filled up. ${d.sev>=1?d.t:'Too many cars arrived at once.'}</p><p class="note">${S.home} cars home${c.goal?` of ${c.goal}`:`, best so far ${SV.best}`}.</p><div class="row">${town?`<button class="big" data-a="d">Back to the start of day ${Math.floor(dawn.clk/24)+1}</button><button class="alt" data-a="re">Start over</button>`:'<button class="big" data-a="re">Try again</button>'}<button class="alt" data-a="m">All levels</button></div>`,
 {d:()=>resume({...dawn,dawn}),re:()=>start(M.raw?JSON.parse(M.raw):mapOf(c),c),m:menu})}
/* ---------- loop ---------- */
let last=0,acc=0,coachT=0;function frame(ts){requestAnimationFrame(frame);const dt=Math.min(.05,(ts-last)/1000||0);pacer(ts-last);last=ts;if(mode==='menu'||mode==='play'){acc+=dt*(mode==='menu'?1:holding()?0:speed);let g=0;while(acc>1/30&&g++<20){step(1/30);acc-=1/30;if(mode!=='menu'&&mode!=='play')break}if(g>20)acc=0}draw(dt);if(mode==='play'){hud();if((coachT+=dt)>.3){coachT=0;coachTick()}highlight()}audioTick()}
try{init3()}catch(e){W3=null}
if(W3){const b=cv.parentElement.getBoundingClientRect();VW=Math.max(1,b.width);VH=Math.max(1,b.height);quality(W3.qual);menu();connect();requestAnimationFrame(frame)}
else $('card').innerHTML='<h1>Stoplight Town</h1><p>This game draws in 3D, and 3D graphics did not start in this browser. Try another browser, or turn on hardware acceleration.</p>';
if(location.hash==='#test')window.T={grow,audioTick,zoom,pan,flyTo,tap,get W3(){return W3},get goal(){return goal},get cam(){return cam},step,get S(){return S},get M(){return M},lean,AU,audioInit,SFX,TOWNS,LESSONS,HOME,DAILY,mapOf,trim,gen,daily,mini,helpAmb,waves,chain,switchNow,dayDone,menuCard,fx,quality,start,practice,buildReal,realMap,findPlace,LEVELS,diagnose,save,resume,snap,menu,get SV(){return SV},get tip(){return tip},coachTick,effective,pick,set mode(v){mode=v},get mode(){return mode},setSpeed};
})();
