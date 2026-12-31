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
