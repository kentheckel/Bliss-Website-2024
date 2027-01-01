import {impressions,pressRequest,ledgerQuery,registeredCopies,nightSerials} from './owl.js';
import {prepareFriendTrade} from './friend-trades.ts';
import {project,socialCommand,profileReply,socialWireRequest,socialWireResult} from './social.js';
import {publicMuseum} from './museum.js';
import {publishIssue} from './press.js';
import {prepareSwap} from './swap.js';
import {isPackAction,rotation,preparePack,applyPack} from './sealed.js';
import {collectorActions,collectorCommand} from './collector.ts';
import {readSnapshot,writeSnapshot,saveBody,SaveCapacityError} from './snapshots.js';
import baseGroups from './prices.json' with {type:'json'};
// Supabase provides this runtime in addition to Deno. The upstream save
// and market commands are dynamic JSON, validated for each operation.
declare const EdgeRuntime: { waitUntil(task: Promise<unknown>):void };
export type Fields = Record<string,any>;
export type Validate = (save:Fields, action:string, input:Fields)=>Fields;
const base=new Map<string,number>();
for(const [price,ids] of Object.entries(baseGroups))for(const id of ids.split(' '))base.set(id,Number(price));
const factors:Record<string,number>={Standard:1,Holographic:5,Illustrator:20,'Full Art':30};
const game='https://odd-atlas-midnight-collection.kentheckel.chatgpt.site', upstream=game+'/api/arcade?op=save';
const json=(x:unknown,status=200)=>Response.json(x,{status,headers:{'Cache-Control':'private, no-store'}});
function required(name:string){
 const value=Deno.env.get(name);
 if(!value)throw Error('Missing exchange configuration');
 return value;
}
const key=required('SUPABASE_SERVICE_ROLE_KEY'), db=required('SUPABASE_URL');
const encoder=new TextEncoder(),toHex=(b:ArrayBuffer)=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const signing=crypto.subtle.importKey('raw',encoder.encode(key),{name:'HMAC',hash:'SHA-256'},false,['sign']);
async function sign(s:string){return toHex(await crypto.subtle.sign('HMAC',await signing,encoder.encode(s)));}
// Keep standing offers staged until the collector RPC is activated.
const collectorEnabled=(action:string)=>Deno.env.get('WIKITCG_STANDING_OFFERS')==='true'&&collectorActions.has(action);
async function sql(actor:string|null,operation:string,token:string|null,command:Fields){
 const packs=isPackAction(operation);
 const rpc=['pullBook','recordPulls'].includes(operation)?'wikitcg_pull_book':['twelveStatus','twelveEnter','twelveBuy'].includes(operation)?'wikitcg_twelve':
   operation==='registry'?'wikitcg_registry':operation==='owlLedger'?'wikitcg_owl_ledger':['friendTrade','friendOffers'].includes(operation)?'wikitcg_friend_trades':packs?'wikitcg_pack_exchange':['register','population'].includes(operation)?'wikitcg_live_registry':collectorEnabled(operation)&&(operation!=='showcase'||command.caseSize!=null)?'wikitcg_live_collector':'wikitcg_live_exchange';
 const payload=packs?{realm:'live',actor,operation,token,command}:{actor,operation,token,command};
 const r=await fetch(db+'/rest/v1/rpc/'+rpc,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(payload)});
 if(!r.ok)throw Error('Exchange ledger unavailable');return r.json();
}
async function social(actor:string,operation:string,command:Fields){
 const {rpc,body}=socialWireRequest(actor,operation,command);
 const r=await fetch(db+'/rest/v1/rpc/'+rpc,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body});
 if(!r.ok)throw new RangeError('Friends is temporarily unavailable. Try again.');
 return socialWireResult(await r.json());
}
// Social updates are secondary to saving. Out-of-order jobs are ignored in SQL.
function refreshSocial(actor:string,save:Fields,revision:number,previous:Fields|null=null){
 if(!Number.isSafeInteger(revision))return;
 // Only collectors with a published exhibit need the extra display update.
 // Avoid enrolling other players in Friends on every ordinary save.
 EdgeRuntime.waitUntil(Promise.resolve().then(()=>{
   const snapshot=project(save,revision,previous);
   const before=previous?.story?.club?.books;
   const publishing=snapshot.exhibits?.length||(Array.isArray(before)&&before.some(b=>b?.public===true));
   return social(actor,publishing?'display':'refresh',{snapshot});
 })
  .catch(()=>console.warn('Could not refresh collector profile.')));
}
function reject(msg:string):never{throw new RangeError(msg);}
function validate(save:Fields,action:string,input:Fields):Fields{
 const cash=save.wallet?.cents;
 if(!Number.isSafeInteger(cash)||cash<0)reject('Check your binder and game balance.');
 if(action==='twelveBuy')return pressRequest(action,input,cash);
 if(action==='friendTrade')return prepareFriendTrade(save,input,validate);
 if(action==='swap')return prepareSwap(input);
 if(action==='bounty'){
   if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(input.bounty)||!Number.isInteger(input.ask)||input.ask<1)reject('Review the collector offer.');
   if(input.listed===true){
     if(!/^[a-z0-9]{12,36}$/.test(input.serial)||save.story?.excludePrintStars!==false&&save.story?.printStars?.[input.serial])reject('Choose an unprotected listing.');
     return {bounty:input.bounty,listed:true,serial:input.serial,ask:input.ask,balance:cash};
   }
   return {...validate(save,'list',input),bounty:input.bounty};
 }
 if(action==='auction')action='list';
 if(action==='seen'){
   if(!Number.isSafeInteger(input.until)||input.until<1)reject('Choose a notification.');
   return {until:input.until};
 }
 if(action==='relist'||action==='bid'||action==='deliver'){
   if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(input.lot))reject('Choose an auction.');
   if(action==='bid'&&(!Number.isInteger(input.maximum)||input.maximum<1||input.maximum>10000000))reject('Enter a valid maximum bid.');
   if(action==='relist'){
     if(!Number.isInteger(input.ask)||input.ask<1||input.ask>10000000)reject('Enter a valid starting bid.');
     return {lot:input.lot,ask:input.ask};
   }
   return {lot:input.lot,maximum:input.maximum,balance:cash};
 }
 if(isPackAction(action))return preparePack(save,action,input);
 if(action==='claim')return {balance:cash};
 if(action==='buy'||action==='cancel'){
   if(!/^[a-z0-9]{12,36}$/.test(input.serial||''))reject('Choose a listing.');
   if(action==='buy'&&(!Number.isSafeInteger(input.ask)||input.ask<1||input.ask>cash))reject('You need more game cash for this listing.');
   return {serial:input.serial,ask:input.ask,balance:cash};
 }
 if(action==='profile'){
   const avatar=String(input.avatar||'');
   if(!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]{1,24000}$/.test(avatar)&&avatar!=='')reject('Choose a smaller profile picture.');
   const name=String(input.name||'').trim().slice(0,40);
   if(!name)reject('Enter a seller name.');
   const honors=save.wallet?.deckHonors||{};
   const deckPins=[...new Set((Array.isArray(input.deckPins)?input.deckPins:[]).filter((k:unknown)=>typeof k==='string'&&Object.hasOwn(honors,k)))];
   return {avatar,name,deckPins};
 }
 if(action==='showcase'){
   const r=input.copies?.[0], c=save.collection?.[r?.subject], i=c?.serials?.[r?.finish]?.indexOf(r?.serial);
   if(!Number.isInteger(i)||i<0)reject('Choose a print in your binder.');
   return {copies:[{subject:r.subject,finish:r.finish,serial:r.serial,grade:c.prints[r.finish][i]}]};
 }
 if(!['list','bulk','batchList'].includes(action))reject('Unknown exchange action.');
 const refs=input.copies;if(!Array.isArray(refs)||!refs.length||refs.length>5000||(action==='list'&&refs.length!==1))reject('Select up to 5,000 eligible copies per sale.');
 if(action==='list'&&(!Number.isInteger(input.ask)||input.ask<1||input.ask>10000000))reject('Enter a price between 0.01 and 100,000 game dollars.');
 const seen=new Set(),groups=new Map(),copies=[];
 // Check the account revision itself, including sales from older clients.
 // Each card entry in a binder stores the exact serial occupying its slot.
 const filed=new Set<string>();
 for(const book of Object.values<any>(save.story?.binderFiles?.books||{})){
   if(book && typeof book==='object')for(const serial of Object.values(book)){
     if(typeof serial==='string')filed.add(serial);
   }
 }
 for(const r of refs){
   const c=save.collection?.[r.subject],f=r.finish,rate=(base.get(r.subject)??0)*(factors[f]||0);
   if(!rate||!c||!Object.hasOwn(factors,f)||typeof r.serial!=='string'||seen.has(r.serial)){
     if(action==='batchList')continue;
     reject('One of these copies is unavailable.');
   }
   if(filed.has(r.serial)){
     if(action==='batchList')continue;
     reject('Swap or remove this print from its binder before selling.');
   }
   if(save.story?.excludePrintStars!==false&&save.story?.printStars?.[r.serial]===true){
     if(action==='batchList')continue;
     reject('This favorite is protected.');
   }
   const ids=c.serials?.[f]||[],g=c.prints?.[f]||[],at=ids.indexOf(r.serial);
   const packPurchase=at>=ids.length-(c.purchased?.[f]||0);
   if(at<0||(action==='bulk'&&packPurchase)||!Number.isInteger(g[at])){
     if(action==='batchList')continue;
     reject('This copy is unavailable for sale.');
   }
   if(action==='batchList'&&(!Number.isInteger(r.ask)||r.ask<1||r.ask>10000000))reject('Review the listing prices.');
   seen.add(r.serial);const groupKey=r.subject+'/'+f;groups.set(groupKey,[c,f]);
   if(action==='bulk'&&(!Number.isInteger(r.quote)||r.quote<1))reject('Review the bulk-sale quote.');
   copies.push({subject:r.subject,finish:f,serial:r.serial,grade:g[at],packPurchase,base:rate,quote:r.quote,...(action==='batchList'?{ask:r.ask}:{})});
 }
 if(action==='bulk')for(const [c,f] of groups.values()){
   const keep=input.policy==='best'?['Archive','Full Art','Illustrator','Holographic','Standard'].find(k=>c[k]>0)===f:true;
   if(keep){const best=c.prints[f].reduce((n:number,g:number)=>Math.min(n,g),Infinity);if(!c.serials[f].some((id:string,i:number)=>!seen.has(id)&&c.prints[f][i]<=best))reject('Keep the best copy in your binder.');}
 }
 if(action==='batchList'&&!copies.length)reject('No eligible copies remain. Refresh your binder and review the selection.');
 return {copies,ask:input.ask,balance:cash};
}
function apply(save:Fields,effect:Fields){
 if(!effect.error){
  if(effect.pack)applyPack(save,effect.pack);
  for(const p of effect.remove||[]){
   const c=save.collection[p.subject],i=c.serials[p.finish].indexOf(p.serial);
   if(i<0||c.prints[p.finish][i]!==p.grade)throw Error('Escrow inventory mismatch');
   if(p.packPurchase){if(!c.purchased?.[p.finish])throw Error('Pack origin mismatch');c.purchased[p.finish]--;}
   c.serials[p.finish].splice(i,1);c.prints[p.finish].splice(i,1);c[p.finish]--;
  }
  if(effect.add){const p=effect.add,c=save.collection[p.subject]||={Standard:0,Holographic:0,Illustrator:0,Archive:0,'Full Art':0};
   const grades=(c.prints||={})[p.finish]||=[],ids=(c.serials||={})[p.finish]||=[];
   const at=p.packPurchase?grades.length:grades.length-(c.purchased?.[p.finish]||0);grades.splice(at,0,p.grade);ids.splice(at,0,p.serial);c[p.finish]++;
   if(p.packPurchase)(c.purchased||={})[p.finish]=(c.purchased[p.finish]||0)+1;
  }
  const total=save.wallet.cents+effect.cash;if(!Number.isSafeInteger(total)||total<0)throw Error('Wallet out of range');save.wallet.cents=total;
 }
}
Deno.serve(async req=>{
 try{
  const gatewayKey=req.headers.get('x-wiki-gateway')||'';
  if(toHex(await crypto.subtle.digest('SHA-256',encoder.encode(gatewayKey)))!=='998d6d6d89bd0ff2a062ccd7f63bc4fe7146888e344babfcdcdca2bb6e1c9599')return json({error:'Open WikiTCG to use this exchange.'},403);
  return exchangePacket(await req.json(),req.headers.get('x-wiki-session')||'');
 }catch{return json({error:'Invalid exchange request.'},400);}
});

// The gateway above authenticates the caller. Keeping packet handling separate
// also lets offline tests exercise the hold/replay path against synthetic saves.
export async function exchangePacket(packet:Fields,session:string){
 try{
  const action=packet.action;
  if(action==='recordPulls')return json({error:'Unknown action.'},400);
  if(action==='twelveStatus'&&!session){
    const status=await sql(null,action,null,pressRequest(action,packet.input));
    return json(status,status.error?400:200);
  }
  if(action==='owlLedger'){
    const query=ledgerQuery(packet.input);
    if(!query)return json({error:'Choose a Night edition.'},400);
    return json(await sql(null,action,null,query));
  }
  if(action==='press'&&!session)return json(await publishIssue(packet,db,key));
  if(action==='packBrowse'&&!session)return json(await sql(null,action,null,{offers:rotation()}));
  if(action==='browse'&&!session)return json(await sql(null,'browse',null,{}));
  if(!/^[A-Za-z0-9_-]{43}$/.test(session))return json({error:'Sign in to trade.'},401);
  const headers={Authorization:'Bearer '+session,'Content-Type':'application/json',Origin:game};
  const get=()=>fetch(upstream,{headers});
  const put=async(owner:string,revision:number,snapshot:string)=>{
    const r=await fetch(upstream,{method:'PUT',headers,body:saveBody({owner,revision,snapshot})});
    if(!r.ok)throw new RangeError(r.status===409?'Another device changed this binder. Refresh and try again.':'Could not sync this binder.');
    return (await r.json()).revision;
  };
  let response=await get();if(!response.ok)return json({error:'Sign in to your collector account.'},response.status);
  let remote=await response.json();if(typeof remote.owner!=='string'||!remote.owner||remote.owner.startsWith('~preview~'))return json({error:'A production collector account is required.'},403);
  const actor=await sign('live/account/'+remote.owner);
  const save=remote.snapshot?readSnapshot(remote.snapshot):null;
  // Keep Registry independent of the trading/receipt path. Only a
  // server-loaded collection may refresh the existing population index.
  if(action==='registry'||action==='pullBook'){
    const subject=packet.input?.subject;
    if(subject!=null&&(typeof subject!=='string'||!/^[a-z0-9-]{1,64}$/.test(subject)))
      return json({error:'Choose a card.'},400);
    if(action==='pullBook')return json(await sql(actor,'pullBook',null,{subject}));
    if(save?.collection&&!save.wallet?.marketHold)await sql(actor,'register',null,registeredCopies(save));
    return json(await sql(actor,'registry',null,{subject}));
  }
  async function resolveHold(){
   const hold=save.wallet.marketHold;
   if(!hold||typeof hold.body!=='string'||hold.mac!==await sign(actor+hold.body))throw Error('Invalid trade receipt');
   const plan=JSON.parse(hold.body),effect=await sql(actor,plan.action,plan.id,plan.command);
   apply(save,effect);delete save.wallet.marketHold;
   save.wallet.marketStamp=plan.id;
   remote.snapshot=writeSnapshot(save);
   remote.revision=await put(remote.owner,remote.revision,remote.snapshot);
   if(effect.remove?.length||effect.add)refreshSocial(actor,save,remote.revision);
   return effect;
  }
  if(save?.wallet?.marketHold)await resolveHold();
  if(action==='twelveStatus'||action==='twelveEnter'){
    if(action==='twelveEnter'&&!save?.story?.redLink?.found)return json({error:'Sync your visit to the counter first.'},409);
    const status=await sql(actor,action,null,pressRequest(action,packet.input));
    return json(status,status.error?409:200);
  }
  if(action==='friendOffers')return json(await sql(actor,action,null,{}));
  if(action==='social'){
   const {operation,command}=socialCommand(packet.input,save,remote.revision||0);
   // Check the snapshot revision under the account lock before changing access.
   let result=await social(actor,operation==='privacy'?'sharing':operation,command);
   // Keep the lightweight summary path for players with no invitations.
   if(operation==='summary'&&result.incoming>0)result=await social(actor,'inbox',{});
   if(operation==='profile'&&!result.error)return json(await profileReply(result,packet.input.profileEncoding));
   return json(result,result.error?400:200);
  }
  if(action==='population'){
    const {subject,finish,serial}=packet.input||{};
    if(!save?.collection?.[subject]?.serials?.[finish]?.includes(serial))return json({error:'Choose an owned print.'},400);
    return json(await sql(actor,'population',null,{subject,finish,serial}));
  }
  if(action==='interest'){
    const i=packet.input||{},g=save?.collection?.[i.subject],at=g?.serials?.[i.finish]?.indexOf(i.serial);
    if(!Number.isInteger(at)||at<0||!Number.isInteger(i.ask)||i.ask<1||i.ask>10000000)return json({error:'Choose a print and price.'},400);
    return json(await sql(actor,'interest',null,{subject:i.subject,finish:i.finish,serial:i.serial,grade:g.prints[i.finish][at],ask:i.ask,auction:i.auction===true}));
  }
  if(action==='packBrowse')return json(await sql(actor,action,null,{offers:rotation()}));
  if(action==='read')return json(remote);
  if(action==='write'){
   const proposed=packet.data;
   if(proposed?.owner!==remote.owner||proposed.revision!==remote.revision||typeof proposed.snapshot!=='string')return json({error:'This binder has changed.'},409);
   const body=saveBody(proposed);
   let next;
   try{next=readSnapshot(proposed.snapshot,{writing:true});}
   catch(e){
     if(e instanceof SaveCapacityError)throw e;
     return json({error:'Unreadable collection. The previous save was kept.'},400);
   }
   if(save?.version===10 && next.version<10)return json({error:'Update WikiTCG before replacing this collection.'},409);
   if(impressions(next)!==impressions(save))return json({error:'A numbered print changed. Restore the current account copy.'},409);
   if(next.wallet?.marketHold||(next.wallet?.marketStamp||null)!==(save?.wallet?.marketStamp||null))return json({error:'Restore the current traded binder.'},409);
   const r=await fetch(upstream,{method:'PUT',headers,body});
   const saved=await r.json();
   if(r.ok){
     refreshSocial(actor,next,saved.revision,save);
     // The archive is best effort after a successful save. Only new prints
     // in the game's original-pull list qualify. Never import an old binder.
     if(save&&next.packsOpened>save.packsOpened&&Array.isArray(next.story?.myPackPrints)){
       EdgeRuntime.waitUntil(Promise.resolve().then(()=>{
         const previous=new Set(save.story?.myPackPrints||[]);
         const pulled=new Set(next.story.myPackPrints.filter((s:string)=>!previous.has(s)));
         const copies=registeredCopies(next).copies.filter(([serial])=>pulled.has(serial));
         if(copies.length)return sql(actor,'recordPulls',null,{copies});
       }).catch(()=>console.warn('Could not archive this pack.')));
     }
     EdgeRuntime.waitUntil(Promise.resolve().then(()=>{
       if(nightSerials(next)!==nightSerials(save))return sql(actor,'register',null,registeredCopies(next));
     }).catch(()=>console.warn('Night prints will register at the next market visit.')));
   }
   return json(saved,r.status);
  }
  if(action==='browse'){
   const total=Object.values(save?.collection||{}).reduce((sum:number,c:any)=>sum+Object.values(c.prints||{}).reduce((n:number,g:any)=>n+(Array.isArray(g)?g.length:0),0),0);
   const books=save?.story?.club?.books;
   const exhibits=(Array.isArray(books)?books:[]).filter(b=>b?.public===true&&Array.isArray(b.items)).slice(0,20).map(b=>({
     name:String(b.name).slice(0,42),cover:String(b.cover).slice(0,8),
     items:b.items.slice(0,12).flatMap((i:Fields)=>{
       const c=save.collection?.[i?.id],ids=c?.serials?.[i?.finish];
       const n=Array.isArray(ids)?ids.indexOf(i.serial):-1;
       return n<0?[]:[{id:i.id,finish:i.finish,serial:i.serial,grade:c.prints[i.finish][n]}];
     })
   }));
   const book=await sql(actor,'browse',null,{packs:save?.packsOpened||0,total,completed:Object.keys(save?.wallet?.deckHonors||{}).length,pulls:save?.pulledEditions||{},exhibits,museum:publicMuseum(save)});
   if(save?.collection){
     // The registry is optional during rollout. Its failure must never block trading.
     try{book.registry=(await sql(actor,'register',null,registeredCopies(save))).ok;}catch{book.registry=false;}
   }
   return json(book);
 }
  if(!save||packet.revision!==remote.revision)return json({error:'Sync your binder and review the trade again.'},409);
  const command=collectorEnabled(action)?collectorCommand(save,action,packet.input||{},base,validate):validate(save,action,packet.input||{}),id=crypto.randomUUID(),body=JSON.stringify({id,action,command});
  if(action==='twelveBuy'||action==='collectOffer'||action==='buy'||action==='cancel'||action==='deliver'||['swap','friendTrade'].includes(action)&&command.verb==='collect'){
    saveBody(remote,50_000);
  }
  save.wallet.marketHold={body,mac:await sign(actor+body)};
  const settle=async()=>{
    remote.revision=await put(remote.owner,remote.revision,writeSnapshot(save));
    return await resolveHold();
  };
  const work=settle();
  if(action==='batchList')EdgeRuntime.waitUntil(work.then(()=>{},()=>{}));
  const effect=await work;return json({remote,error:effect.error||null,cash:effect.cash||0,...(action==='batchList'?{listed:effect.remove?.length||0}:{})});
 }catch(e){return json({error:e instanceof RangeError?e.message:'The exchange could not finish. Reopen it to recover your transaction.'},e instanceof SaveCapacityError?413:e instanceof RangeError?409:503);}
}
