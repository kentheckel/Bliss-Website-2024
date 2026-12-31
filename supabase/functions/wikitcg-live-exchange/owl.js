// Match exact Night editions. No serials, player IDs or prices come from
// the caller. The counter and the card inspector both read this same book.
const editions=new Set(['wrongback','splinter','invisible','struck','deleted','salt',
  'half','restored','hammer','masterkey','reply','twelve']);
export function ledgerQuery(input){
  const {subject,edition}=input||{};
  if(typeof subject!=='string'||!/^[a-z0-9-]{1,64}$/.test(subject)||!editions.has(edition))return null;
  return {subject,edition};
}

export function registeredCopies(save){
  const copies=[];
  for(const [id,holding] of Object.entries(save?.collection||{})){
    for(const [finish,ids] of Object.entries(holding?.serials||{})){
      if(Array.isArray(ids))ids.forEach((serial,i)=>copies.push([serial,id,finish,holding.prints?.[finish]?.[i]]));
    }
  }
  return {copies};
}

// Most saves do not change the night shelf. Reuse the market registry on
// acquisition/consumption too so a shopper needn't open the public market.
export function nightSerials(save){
  const result=[];
  for(const holding of Object.values(save?.collection||{})){
    const ids=holding?.serials?.['Full Art'];
    if(Array.isArray(ids))for(const id of ids){
      if(typeof id==='string'&&id[20]==='z'&&editions.has(id.slice(21)))result.push(id);
    }
  }
  return result.sort().join(',');
}

// Numbered impressions enter and leave only through a signed exchange
// receipt. Filing or inserting a new pull can move a serial within an array.
export function impressions(snapshot){
  const out=[];
  for(const [subject,c] of Object.entries(snapshot?.collection||{})){
    for(const [finish,ids] of Object.entries(c?.serials||{})){
      if(!Array.isArray(ids))continue;
      ids.forEach((serial,i)=>{
        if(typeof serial==='string'&&serial.slice(20)==='ztwelve'){
          out.push(JSON.stringify([subject,finish,serial,c.prints?.[finish]?.[i],i>=ids.length-(c.purchased?.[finish]||0)]));
        }
      });
    }
  }
  return JSON.stringify(out.sort());
}
export function pressRequest(action,input,balance){
  const issue=input?.issue;
  if(action==='twelveStatus'&&issue==null)return {};
  if(!Number.isSafeInteger(issue)||issue<1||issue>999999)throw new RangeError('Refresh the press to see the current issue.');
  if(action!=='twelveBuy')return {issue};
  if(input.ask!==1200||!Number.isSafeInteger(balance)||balance<1200)
    throw new RangeError('Review the $12 price and your game balance.');
  return {issue,ask:1200,balance};
}