export function prepareSwap(input) {
  const reject=()=>{throw new RangeError('Check your trade and refresh the listings.');};
  const serial=s=>typeof s==='string'&&/^[a-z0-9]{12,36}$/.test(s);
  const {verb,give,wanted,seller,id}=input;
  if(verb==='collect'&&serial(input.serial))return {verb,serial:input.serial};
  if(!['send','accept','counter','decline','withdraw'].includes(verb))reject();
  if(verb!=='send'&&!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))reject();
  if(verb!=='send'&&verb!=='counter')return {verb,id};
  if(!Array.isArray(give)||give.length<1||give.length>3||!give.every(serial)||
    !serial(wanted)||new Set([...give,wanted]).size!==give.length+1||
    !/^[a-f0-9]{32}$/.test(seller))reject();
  return {verb,id:verb==='counter'?id:undefined,give,wanted,seller};
}
