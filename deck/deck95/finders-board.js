/* Shared board on the ridge computer. The API assigns the arrival number. */
const api='/api/bliss-finishers';
const idKey='asfc.bliss.finishers.id.v1',receiptKey='asfc.bliss.finishers.receipt.v1';
let memoryID='',memoryReceipt=null;

function html(value){
  return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function load(key){
  try{return localStorage.getItem(key);}catch{return null;}
}
function save(key,value){try{localStorage.setItem(key,value);}catch{/* This session still owns its receipt. */}}
function visitorID(){
  if(!memoryID){
    const saved=load(idKey);
    memoryID=/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(saved||'')?saved:crypto.randomUUID();
    save(idKey,memoryID);
  }
  return memoryID;
}
function valid(entry){return entry && Number.isSafeInteger(entry.rank)&&entry.rank>0 && typeof entry.name==='string' && typeof entry.message==='string';}
function receipt(){
  if(memoryReceipt)return memoryReceipt;
  try{const row=JSON.parse(load(receiptKey));return valid(row)?row:null;}catch{return null;}
}
export function createBoard(){
  return {entries:[],total:null,loading:false,loadError:'',draftName:'',draftMessage:'',posting:false,postError:'',receipt:receipt()};
}
async function request(options){
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),9000);
  try {
    const r=await fetch(api,{...options,cache:'no-store',signal:ctl.signal,credentials:'same-origin'});
    if(!r.headers.get('Content-Type')?.includes('application/json'))throw Error('The field office is offline. Try again later.');
    const data=await r.json();
    if(!r.ok)throw Error(typeof data.error==='string'?data.error:'The field office could not complete the request.');
    return data;
  }catch(e){if(e.name==='AbortError'||e instanceof TypeError)throw Error('The field office is offline. Try again later.');throw e;}
  finally{clearTimeout(timer);}
}
export async function refreshBoard(b){
  if(b.loading)return;
  b.loading=true;b.loadError='';
  try{
    const data=await request({method:'GET'});
    if(!Array.isArray(data.entries)||!Number.isSafeInteger(data.total)||data.total<0||!data.entries.every(valid))throw Error('Could not read the board. Try again.');
    b.entries=data.entries;b.total=data.total;
  }catch(e){b.loadError=e.message;}
  finally{b.loading=false;}
}
export async function postFinder(b,name,message,solution){
  if(b.posting||b.receipt)return;
  name=name.trim();message=message.trim();b.draftName=name;b.draftMessage=message;b.postError='';
  if(!name||!message||[...name].length>32||[...message].length>140){b.postError='Enter a name (up to 32 characters) and a message (up to 140).';return;}
  b.posting=true;
  try{
    const data=await request({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,message,completionId:visitorID(),solution})});
    if(!valid(data.entry))throw Error('Your transmission could not be confirmed. Retry to check it.');
    b.receipt=memoryReceipt=data.entry;save(receiptKey,JSON.stringify(data.entry));
    // Keep the acknowledgment visible even if a subsequent reload fails.
    b.entries=[data.entry,...b.entries.filter(e=>e.rank!==data.entry.rank)].sort((a,c)=>c.rank-a.rank);
    b.total=Math.max(b.total||0,data.entry.rank);
    await refreshBoard(b);
  }catch(e){b.postError=e.message;}
  finally{b.posting=false;}
}
export function boardList(b){
  const err=b.loadError?'<p class="fb-offline" role="status">'+html(b.loadError)+'</p>':'';
  const rows=b.entries.map(e=>'<li><b class="fb-number">#'+e.rank+'</b><div><b>'+html(e.name)+'</b><p>'+html(e.message)+'</p></div></li>').join('');
  const text=b.loading?'Contacting the field office…':b.total===null?'':b.total===0?'The book is open. Nobody has signed it yet.':b.total+' '+(b.total===1?'finder has':'finders have')+' signed. Newest first.';
  return err+'<p class="fb-count">'+text+'</p>'+(rows?'<ol class="fb-entries" aria-label="Finders and messages">'+rows+'</ol>':'');
}
export function boardView(b,stage,visitor){
  const receiptLine=b.receipt&&stage===4?'<p class="fb-stamped" role="status">Logged as finder #'+b.receipt.rank+' · '+html(b.receipt.name)+'</p>':'';
  const form=stage===4&&!b.receipt?'<form data-finders-form class="fb-form"><label>Name<input name="finder" maxlength="32" required autocomplete="off" value="'+html(b.draftName||visitor)+'"></label><label>Message<textarea name="message" maxlength="140" rows="2" required>'+html(b.draftMessage)+'</textarea></label><div><small>Anyone who opens the board can read your entry.</small><button type="submit" class="do-button do-default" '+(b.posting?'disabled':'')+'>'+(b.posting?'Sending…':'Sign the board')+'</button></div></form>':'';
  return '<div class="fb-app"><header><i aria-hidden="true">#</i><div><h3>Finders Board</h3><p>Dispatches from people who made it over the hill.</p></div></header>'+receiptLine+form+
    (b.postError?'<p class="fb-offline" role="alert">'+html(b.postError)+'</p>':'')+
    '<div class="fb-actions"><a href="/deck/finishers/" target="_blank" rel="noopener">Open the board in a new tab</a><button type="button" class="do-button" data-fp="desk-refresh">Refresh</button></div><div data-finders-list aria-live="polite">'+boardList(b)+'</div></div>';
}
