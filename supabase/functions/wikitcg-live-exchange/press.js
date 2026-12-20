export async function publishIssue(packet, db, key) {
  const {publication, subjects}=packet;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(publication) || !Array.isArray(subjects) ||
    !subjects.length || subjects.length>12 || subjects.some(id=>!/^q[0-9]+$/.test(id)))return {active:false};
  const r=await fetch(db+'/rest/v1/rpc/wikitcg_live_exchange',{method:'POST',headers:{
    apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'
  },body:JSON.stringify({actor:null,operation:'press',token:null,command:{publication,subjects}})});
  return {active:r.ok && (await r.json()).active===true};
}
