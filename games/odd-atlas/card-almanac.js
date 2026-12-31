(function(rows){
'use strict';
const printed=new Map(rows.map(([id,lead,...terms])=>[id,{lead,facts:terms.map((s,i)=>[s,terms[i+1]]).filter((_,i)=>i%2===0)}]));
const fields=new Set('Born|Died|Known for|Notable works|Movement|Occupation|Country|Capital|Continent|Location|Established|Opened|Founded|Built|Architect|Artist|Year|Medium|Length|Elevation|Height|Family|Genus|Order|Class|Discovered by|Chemical formula|Symbol|Atomic number|Designer|Inventor|Author|Genre|Origin|Type|Industry|Director|Sport'.split('|'));
const cache=new Map(), pending=new Map(),queue=[];let running=0;
function plain(node){if(!node)return '';const copy=node.cloneNode(true);copy.querySelectorAll('sup,.sortkey,.noprint,style,script,.mw-editsection,.geo-nondefault,[hidden],[style*="display:none"],[style*="display: none"]').forEach(n=>n.remove());copy.querySelectorAll('br,li').forEach(n=>n.prepend(' '));return copy.textContent.replace(/\s+/g,' ').trim();}
async function articleMarkup(card,leadOnly){
 const url=new URL('https://en.wikipedia.org/w/api.php');url.search=new URLSearchParams({action:'parse',format:'json',formatversion:'2',page:card.atlas?.sourceArticle||card.article,...(leadOnly?{section:'0'}:{}),prop:'text',redirects:'1',origin:'*',disableeditsection:'1'});
 const r=await fetch(url,{signal:AbortSignal.timeout(8000),credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)return null;
 const html=(await r.json()).parse?.text;if(typeof html!=='string')return null;
 const inert=document.createElement('template');inert.innerHTML=html;return inert.content;
}
function imageFiles(root,limit){
 const files=[];
 for(const img of root.querySelectorAll('.infobox img,figure img,.thumbinner img,.gallerybox img')){
   const src=img.getAttribute('src')||'';
   const match=src.match(/\/wikipedia\/commons\/(?:thumb\/)?[a-f0-9]\/[a-f0-9]{2}\/([^/?#]+)/i);
   if(!match || Number(img.getAttribute('width'))<100 || img.closest('.flagicon,.metadata,.navbox,.ambox,.sistersitebox,.mw-kartographer-map'))continue;
   try{const name=decodeURIComponent(match[1]);if(!files.includes(name))files.push(name);}catch{ /* skip malformed source */ }
   if(files.length===limit)break;
 }
 return files;
}
// Only fetch the full page if the lead and already-known candidates failed.
async function figures(card) {
 const root=await articleMarkup(card,false);
 if(!root)throw Error('Article figures unavailable');
 return imageFiles(root,6);
}
async function lookup(card){
 const root=await articleMarkup(card,true);
 if(!root)return null;
 const box=root.querySelector('table.infobox');const facts=[];
 for(const row of box?.rows||[]){const [k,v]=row.cells;if(k?.tagName!=='TH'||v?.tagName!=='TD')continue;const label=plain(k),value=plain(v);if(fields.has(label)&&value&&value.length<85&&!facts.some(f=>f[0]===label))facts.push([label,value]);if(facts.length===5)break;}
 const paragraphs=[...root.querySelectorAll('p')].filter(n=>!n.closest('table,.hatnote,figure')).map(plain).filter(text=>text.length>24);
 const paragraph=paragraphs.slice(0,2).join(' ').slice(0,950);
 const files=imageFiles(root,3);
 return {lead:paragraph.split(/(?<=[.!?])\s+(?=[A-Z“])/u)[0],paragraph,facts,files};
}
function drain(){
 while(running<3&&queue.length){
  const {card,resolve}=queue.shift();running++;
  lookup(card).then(info=>{
    if(info){cache.set(card.id,info);if(cache.size>384)cache.delete(cache.keys().next().value);}
    resolve(info);
  },()=>resolve(null)).finally(()=>{running--;pending.delete(card.id);drain();});
 }
}
function current(card) {
 return printed.get(card.id)||printed.get(card.atlas?.qid?.toLowerCase())||cache.get(card.id);
}
function introduction(card){
 if(cache.has(card.id))return Promise.resolve(cache.get(card.id));
 if(navigator.onLine===false)return Promise.resolve(null);
 if(!pending.has(card.id))pending.set(card.id,new Promise(resolve=>{queue.push({card,resolve});drain();}));
 return pending.get(card.id);
}
function attach(node,card,render){
 const ready=current(card);
 if(ready){render(ready);return;}
 if(card.source!=='catalog')return;
 function start(){
  if(!node.isConnected)return;
  introduction(card).then(data=>{if(data&&node.isConnected)render(data);});
 }
 if(!window.IntersectionObserver){queueMicrotask(start);return;}
 const io=new IntersectionObserver(entries=>{
  if(entries.some(e=>e.isIntersecting)){io.disconnect();start();}
  else if(!node.isConnected)io.disconnect();
 });
 io.observe(node);
}
window.WikiAlmanac={attach,current,introduction,figures};
})([["q130777","Malevich hung Black Square high in a corner, where a household icon traditionally went.","Movement","Suprematism","Black Square debut","Petrograd, 1915","Later work","White on White, 1918"],["q171344","Hogarth told the rise and ruin of Tom Rakewell in eight pictures.","Series","A Rake’s Progress","Medium","Painting and engraving","Lived","1697–1764"],["q12418","A thief walked out of the Louvre with this portrait in 1911.","Painter","Leonardo da Vinci","Medium","Oil on poplar","Collection","Louvre, Paris"],["q5586","The Great Wave belongs to Hokusai’s series about the tiny mountain on its horizon.","Mountain","Mount Fuji","Medium","Woodblock print","Period","Edo Japan"],["q187483","The battle for England unfolds in stitches across nearly 70 metres of linen.","Battle","Hastings, 1066","Technique","Wool embroidery","Height","About 50 cm"],["q48584","The same decree appears in three scripts, giving scholars a way to read Egyptian hieroglyphs.","Stone","Granodiorite","Decree","196 BC","Rediscovered","1799, near Rashid"],["q182324","Bronze gears turned a dial that predicted solar and lunar eclipses.","Eclipse cycle","223 lunar months","Material","Bronze gears","Found in","A Greek shipwreck"],["q243","Paris built its Iron Lady for a fair marking a century since the French Revolution.","Exhibition","1889 World’s Fair","Material","Wrought iron","City","Paris"],["q44440","Architect Irving Morrow picked the orange that ships see across the Golden Gate.","Color","International Orange","Opened","May 1937","Design","Suspension bridge"],["q7350","Ships climb through locks, cross a freshwater lake, then descend to the other ocean.","Lake","Gatun Lake","Opened","1914","Connects","Atlantic and Pacific"],["q513","Two countries meet at the highest point on Earth above sea level.","Elevation","8,848.86 m","Summit border","Nepal and China","Range","Himalayas"],["q7343","Thousands of smaller reefs make up the coral system off Queensland.","Sea","Coral Sea","Length","Over 2,300 km","Reefs","More than 2,900"],["q15343","Underwater, the platypus closes its eyes and senses electric currents through its bill.","Reproduction","Lays eggs","Male defense","Venomous hind spurs","Range","Eastern Australia"],["q36101","Male koalas bellow through the trees to attract mates and warn rivals.","Diet","Mostly eucalypt leaves","Sleep","Up to 20 hours a day","Group","Marsupials"],["q308","Mercury spins three times on its axis for every two trips around the Sun.","Orbit","About 88 Earth days","Solar day","About 176 Earth days","Spin to orbit","3 to 2"],["q313","Venus takes longer to spin once on its axis than to orbit the Sun.","One rotation","243 Earth days","One orbit","225 Earth days","Rotation","Retrograde"],["q596","Looking for a star on New Year’s Day, Giuseppe Piazzi found a world between Mars and Jupiter.","Discovered","1 January 1801","Region","Main asteroid belt","Classification","Dwarf planet"],["q7186","Marie and Pierre Curie named one of the elements they discovered after her native Poland.","Element","Polonium","Also discovered","Radium","Announced","Both in 1898"],["q7259","Lovelace set out an algorithm for a calculating machine that had yet to be built.","Machine","Analytical Engine","Algorithm","Bernoulli numbers","Published in","Note G, 1843"],["q3355","Earhart aimed for Paris on her solo Atlantic crossing and landed in a Northern Irish pasture.","Flight","May 1932","Aircraft","Lockheed Vega 5B","Departure","Newfoundland"]]);
