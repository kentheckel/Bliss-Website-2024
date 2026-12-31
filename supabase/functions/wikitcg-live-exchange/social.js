// Build a narrow projection from the authenticated, committed revision. Never
// trust a browser-supplied inventory, reaction author, profile ID or save owner.
export function project(save,revision,previous){
 const inventory=[],eligible=[],held=[],events=[],books=[],seen=new Set();
 const story=save?.story||{},honors=save?.wallet?.deckHonors||{};
 const pages=story.binderFiles?.books||{};
 const filed=new Set(Object.values(pages).flatMap(p=>Object.values(p||{})));
 const starred=story.excludePrintStars!==false?story.printStars||{}:{};
 for(const [subject,group] of Object.entries(save?.collection||{})){
  if(!/^[a-zA-Z0-9_-]{1,120}$/.test(subject))continue;
  for(const finish of ['Standard','Holographic','Full Art','Illustrator','Archive']){
   const ids=group?.serials?.[finish];
   if(!Array.isArray(ids))continue;
   ids.forEach((serial,i)=>{
    const grade=group.prints?.[finish]?.[i];
    if(typeof serial!=='string'||!/^[a-z0-9]{12,36}$/.test(serial)||seen.has(serial)||!Number.isInteger(grade)||grade<0||grade>1000000)return;
    inventory.push({subject,finish,serial,grade});held.push(serial);seen.add(serial);
    if(!filed.has(serial)&&!starred[serial]&&finish!=='Archive')eligible.push(serial);
   });
  }
 }
 for(const key of Object.keys(honors)){
  if(key.length>160)continue;
  const slots=Object.fromEntries(Object.entries(pages[key]||{}).filter(([id,s])=>id.length<=120&&seen.has(s)));
  books.push({key,slots});
  if(previous&&!Object.hasOwn(previous.wallet?.deckHonors||{},key)&&events.length<10)events.push({kind:'binder',key});
 }
 if(previous&&save?.packsOpened>previous.packsOpened&&Array.isArray(story.myPackPrints)){
  const old=new Set(previous.story?.myPackPrints||[]);
  const pulled=new Set(story.myPackPrints.filter(s=>!old.has(s)));
  const copy=inventory.filter(c=>pulled.has(c.serial)&&(c.grade<=1000||['Full Art','Illustrator'].includes(c.finish)))
   .sort((a,b)=>a.grade-b.grade)[0];
  if(copy)events.push({kind:'pull',copy});
 }
 const race=story.club?.lastDailyRace;
 if(previous&&race?.day!==previous.story?.club?.lastDailyRace?.day&&Number.isInteger(race?.day)&&story.club.wins?.['race'+race.day]&&
   Number.isSafeInteger(race.clicks)&&race.clicks>0&&race.clicks<=10000)events.push({kind:'race',key:String(race.clicks)});
 const wishes=Array.isArray(story.club?.wishes)?story.club.wishes.filter(x=>typeof x==='string'&&x.length<=120).slice(0,1000):[];
 return {revision,inventory,held,eligible,books,wishes,events,totals:{total:inventory.length,packs:Number(save?.packsOpened)||0,completed:books.length}};
}
export function socialCommand(input,save,revision){
 const op=input?.op;
 if(!['summary','home','search','request','accept','remove','seen','react','profile','privacy','status','mark','share','unshare','shared'].includes(op))
  throw new RangeError('Unknown Friends action.');
 const {id,serial,token,q,emoji,through,sharing,activity,enabled}=input;
 if(['request','accept','remove','react','profile'].includes(op)&&!(typeof id==='string'&&/^[a-f0-9]{32}$/.test(id)))throw new RangeError('Choose a collector.');
 if(['mark','share','unshare','react','status'].includes(op)&&!(typeof serial==='string'&&/^[a-z0-9]{12,36}$/.test(serial)))throw new RangeError('Choose an exact print.');
 if(op==='seen'&&!(Number.isSafeInteger(through)&&through>0))throw new RangeError('Refresh activity.');
 const command={id,serial,token:String(token||'').slice(0,40),q:String(q||'').slice(0,80),emoji:String(emoji||'').slice(0,8),
   through,sharing:sharing===true,activity:activity===true,enabled:enabled===true};
 if(['home','profile','status','mark','share','privacy'].includes(op))command.snapshot=project(save,revision);
 return {operation:op,command};
}

// The viewer can own just one card and still open a very large profile.
// All profile reads use the adapter, but small snapshots and replies retain
// the normal JSON shape. Other small RPCs still go directly to the ledger.
export function socialWireRequest(actor,operation,command){
 const snapshot=command.snapshot;
 const large=snapshot?.inventory?.length>=12000;
 if(large){
  const {inventory,held,eligible,...rest}=snapshot;
  const available=new Set(eligible);
  // project() emits these arrays in inventory order. Preserve that invariant
  // instead of sending a second (and sometimes third) copy of each serial.
  let next=0;
  const rows=inventory.map(({subject,finish,serial,grade},i)=>{
   const trade=available.has(serial);
   if(held[i]!==serial || (trade && eligible[next++]!==serial))throw Error('Invalid Friends projection');
   return [subject,finish,serial,grade,trade];
  });
  if(held.length!==rows.length||eligible.length!==next)throw Error('Invalid Friends projection');
  command={...command,snapshot:{...rest,rowsV1:rows}};
 }
 const rpc=large||operation==='profile'?'wikitcg_social_wire':'wikitcg_social';
 return {rpc,body:JSON.stringify({actor,operation,command})};
}

export function socialWireResult(result){
 if(!result?.printsV1)return result;
 const {printsV1,...profile}=result;
 function print(row){
  if(!Array.isArray(row)||row.length!==4)throw Error('Invalid Friends print');
  const [subject,finish,serial,grade]=row;
  return {subject,finish,serial,grade};
 }
 const collection=printsV1.collection===null?null:printsV1.collection.map(print);
 const forTrade=printsV1.forTrade.map(item=>{
  if(!Number.isInteger(item))return print(item);
  const copy=collection?.[item-1];
  if(!copy)throw Error('Invalid Friends trade reference');
  return copy;
 });
 return {...profile,collection,forTrade};
}

// A shared profile can include every print twice (collection and trade list)
// plus the slots of every completed book. Compress only the view returned by
// SQL after its visibility checks. Older clients receive the original JSON.
export async function profileReply(profile,encoding){
 if(encoding!=='gzip-v1'||profile?.error||typeof CompressionStream!=='function')return profile;
 const raw=new Blob([JSON.stringify(profile)]);
 if(raw.size<1_000_000)return profile;
 const stream=raw.stream().pipeThrough(new CompressionStream('gzip'));
 const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
 let binary='';
 for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return {profileGzip:btoa(binary)};
}
