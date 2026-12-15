import {decks} from './decks.js';
import {discovered} from './discovered.js';
const $=id=>document.getElementById(id);
function el(tag,text='',cls=''){let n=document.createElement(tag);n.textContent=text;n.className=cls;return n}
const featured=[
 ['deck','ASFC overview','Company','Agency capabilities and client work'],
 ['crazy-idea','I have a crazy idea…','Company','YouTube series outreach'],
 ['clubamerica','Club América','Pitches','Audience opportunity and channel strategy'],
 ['hornets','Charlotte Hornets','Pitches','Partnership tiers and YouTube revenue'],
 ['giro',"Giro d’Italia",'Pitches','Audience growth on YouTube'],
 ['texasAM','Texas A&M Athletics','Pitches','One athletics program across every sport'],
 ['utah','Utah Athletics','Pitches','Building an audience across sports'],
 ['allthesmokeOctober','All The Smoke','Studies','Main podcast retention study'],
 ['spurs2026','Pro social playbook','Strategy','Game-day publishing across leagues']
].map(([key,title,group,description])=>({key,title,group,description,href:'/'+key+'/',status:key==='deck'?'Internal':'Web link'}));
const site=[...featured,...decks.filter(d=>d.href!='/clubamerica/').map(d=>{
 const key=d.href.split('/')[1];
 return {...d,key,group:key==='pitch'?'Company':key==='Documents'?'Archive':d.type==='Presentation'?'Pitches':'Studies',status:key==='Spurs'?'Web link':'Internal'};
}),...discovered];
let local=[],tab='All',blobURL,run=0;
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const endpoint='/api/library';
async function request(path='',body){
 let r=await fetch(endpoint+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
 if(r.status===401||r.redirected){location.assign('/access/?next=/admin/');throw Error('Sign in again.')}
 if(!r.ok)throw Error('Storage unavailable. Please retry.');
 return r;
}
async function refresh(){
 const data=await (await request()).json();
 local=Object.entries(data).filter(([,v])=>!v.attachment).map(([id,v])=>({...v,id,source:data[v.source]?{...data[v.source],id:v.source}:null}));render()
}
async function hash(buffer){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer)),v=>v.toString(16).padStart(2,'0')).join('')}
async function file(d){
 const chunks=new Array(d.parts);let next=0;
 await Promise.all(Array.from({length:Math.min(4,d.parts)},async()=>{while(next<d.parts){const i=next++;chunks[i]=await (await request('?id='+d.id+'&part='+i)).arrayBuffer()}}));
 const b=new Blob(chunks,{type:d.ext==='pdf'?'application/pdf':'application/octet-stream'});
 if(await hash(await b.arrayBuffer())!==d.id)throw Error('File verification failed. Please reimport.');
 return b;
}
async function open(d,download=false){
 if(d.href){window.open(d.href,'_blank','noopener');return}
 let key=++run;
 try{
 $('status').textContent='Opening '+d.title+'…';
 const b=await file(d);if(key!==run)return;
 if(download||d.ext==='pptx'){
  const a=el('a');a.href=URL.createObjectURL(b);a.download=d.title+'.'+d.ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 }else{
  const frame=el('iframe');frame.title=d.title;
  if(d.ext==='html'){
   frame.setAttribute('sandbox','allow-scripts');frame.referrerPolicy='no-referrer';
   frame.srcdoc='<meta http-equiv="Content-Security-Policy" content="default-src data: blob:; script-src \'unsafe-inline\' data: blob:; style-src \'unsafe-inline\' data:; connect-src \'none\'; frame-src \'none\'; form-action \'none\'; base-uri \'none\'">'+await b.text()
  }else frame.src=blobURL=URL.createObjectURL(b);
  $('name').textContent=d.title;$('screen').replaceChildren(frame);$('viewer').showModal();frame.focus();
 }
 $('status').textContent='';
 }catch(e){$('status').textContent=e.message;alert(e.message)}
}
$('viewer').onclose=()=>{$('screen').replaceChildren();if(blobURL)URL.revokeObjectURL(blobURL)};
$('full').onclick=()=>{const f=$('screen');if(document.fullscreenElement)document.exitFullscreen();else if(f.requestFullscreen)f.requestFullscreen();else $('viewer').style.cssText='width:100vw;height:100dvh'};
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
function button(label,action,cls=''){const b=el('button',label,cls);b.onclick=action;return b}
function card(d){
 const root=el('article'),art=button(d.ext?.toUpperCase()||d.type||'ASFC',()=>open(d),'art');
 art.setAttribute('aria-label','Open '+d.title);
 if(d.key&&!['pitch','Documents'].includes(d.key)){
  const img=el('img');img.alt='';img.loading='lazy';img.onerror=()=>img.remove();img.src=endpoint+'?id=thumb-'+encodeURIComponent(d.key);art.append(img)
 }
 const copy=el('div','','copy'),line=el('div',d.group,'tag row');
 line.append(el('b',d.status,d.status.toLowerCase().split(' ')[0]));
 copy.append(line,el('h2',d.title),el('p',d.description||d.type||d.ext.toUpperCase()+' · '+new Date(d.updated).toLocaleDateString()));
 const actions=el('div','','actions');
 const flat=d.ext==='pptx'||d.type==='PowerPoint';
 actions.append(button(flat?'Get PowerPoint ↓':d.ext==='pdf'||d.type==='PDF'?'View PDF ↗':'Present ↗',()=>open(d)));
 if(d.id&&!flat)actions.append(button('Download',()=>open(d,true)));
 if(d.source)actions.append(button('Edit PPTX ↓',()=>open({...d.source,title:d.title},true)));
 if(d.status==='Web link')actions.append(button('Copy link',async e=>{
  if(!confirm('This link opens without a password. Confirm the audience and terms before sharing. Copy it?'))return;
  const link=new URL(d.href,location.origin).href;
  try{await navigator.clipboard.writeText(link);e.target.textContent='Copied'}catch{prompt('Copy link',link)}
 }));
 root.append(art,copy,actions);return root;
}
function render(){
 const query=norm($('search').value.trim()),filter=$('visibility').value;
 const all=[...site,...local];
 const rows=all.filter(d=>(tab==='All'||tab===d.group)&&(!filter||filter===d.status)&&norm([d.title,d.description,d.group,d.status,d.type,d.ext,d.source?'pptx':'',d.href].join(' ')).includes(query));
 if($('sort').selectedIndex===1)rows.sort((a,b)=>a.title.localeCompare(b.title));
 if($('sort').selectedIndex===2)rows.sort((a,b)=>(b.updated||'').localeCompare(a.updated||''));
 $('tabs').replaceChildren(...['All','Company','Pitches','Strategy','Studies','Services','Archive','Inbox'].map(t=>{
 let b=button(t,()=>{tab=t;render();$('tabs').children[['All','Company','Pitches','Strategy','Studies','Services','Archive','Inbox'].indexOf(t)].focus({preventScroll:true})});b.setAttribute('aria-pressed',tab===t);return b}));
 $('count').textContent=rows.length+' / '+all.length+' DECKS';$('empty').hidden=!!rows.length;
 $('decks').replaceChildren(...rows.map(card))
}
for(let id of ['search','visibility','sort'])$(id).oninput=render;
document.addEventListener('keydown',e=>{if(e.key==='/'&&!document.querySelector('dialog[open]')&&document.activeElement!==$('search')){e.preventDefault();$('search').focus()}});
$('add').onclick=()=>$('upload').showModal();
$('send').onclick=async()=>{
 const files=Array.from($('files').files);if(!files.length){$('progress').textContent='Select a file first.';return}
 await ingest(files,false);
};
async function ingest(files,sync){
 $('send').disabled=true;
 try{
 let added=0,seen=new Set(local.map(d=>d.id).concat(local.map(d=>d.source?.id)));
 for(const f of files){
 const ext=f.name.split('.').pop().toLowerCase();
 if(!['html','pdf','pptx'].includes(ext)||!f.size||f.size>60000000)throw Error('Check size and format for '+f.name);
 const bytes=new Uint8Array(await f.arrayBuffer()),item=await hash(bytes);
 if(seen.has(item))continue;
 let idx=0;
 for(let pos=0;pos<bytes.length;pos+=300000){
 $('progress').textContent=f.name+' · '+Math.round(pos/bytes.length*100)+'%';
 let s='';for(let i=pos;i<Math.min(pos+300000,bytes.length);i+=10000)s+=String.fromCharCode(...bytes.subarray(i,i+10000));
 await request('',{op:'put',item,idx:idx++,data:btoa(s)});
 }
 await request('',{op:'finish',idx,item,ext,title:f.name.replace(/\.[^.]+$/,'').replace(/_/g,' ')});
 seen.add(item);added++
 }
 if(sync){if(added)await refresh();return}
 tab=added?'Inbox':'All';$('visibility').value=$('search').value='';$('sort').selectedIndex=2;await refresh();$('files').value='';$('upload').close();$('status').textContent=added+' imported · '+(files.length-added)+' duplicates skipped.';
  }catch(e){if(sync)throw e;$('progress').textContent=e.message}finally{$('send').disabled=false}
};
let folder,timer,scanning=false;
const state=$('sync').querySelector('span'),stamps=new Map();
async function scan(){
 if(!folder||scanning||$('send').disabled)return;
 scanning=true;const current=folder;
 try{
  for await(const entry of current.values()){
   if(folder!==current)return;
   if(entry.kind!=='file'||!/\.(html|pdf|pptx)$/i.test(entry.name)||/^[.~]/.test(entry.name))continue;
   const f=await entry.getFile(),stamp=f.lastModified+'-'+f.size;
   if(stamps.get(f.name)===stamp||Date.now()-f.lastModified<5000)continue;
   state.textContent='Syncing '+f.name+'…';await ingest([f],true);stamps.set(f.name,stamp);
  }
  state.textContent='Syncing '+current.name+' · Checked '+new Date().toLocaleTimeString();
 }catch(e){state.textContent='Sync will retry · '+e.message}finally{scanning=false}
}
$('folder').hidden=!window.showDirectoryPicker;
$('watch').onclick=async()=>{
 try{const dir=await window.showDirectoryPicker({mode:'read'});
 if(!confirm('Share all existing and future HTML, PDF and PPTX files in “'+dir.name+'” with the team while this tab is open?'))return;
 clearInterval(timer);stamps.clear();folder=dir;$('upload').close();$('sync').hidden=false;timer=setInterval(scan,60000);scan()
 }catch(e){if(e.name!=='AbortError')$('progress').textContent=e.message}
};
$('stop').onclick=()=>{clearInterval(timer);folder=null;$('sync').hidden=true};
render();refresh().catch(()=>{$('status').textContent='Showing website decks only. Reload to retry private storage.'});
document.getElementById('logout').addEventListener('click', async event => {
  event.target.disabled = true;
  try {
    const response = await fetch('/api/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'logout'})});
    if(!response.ok) throw new Error('Sign-out failed. Please try again.');
    location.replace('/access/');
  } catch(error) { document.getElementById('status').textContent = error.message; event.target.disabled = false; }
});
