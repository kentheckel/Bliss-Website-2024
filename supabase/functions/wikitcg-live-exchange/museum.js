// Project only the six visible labels per room. Never send a player's private
// inventory, unused slots, draft arrangements or account identifiers.
export function publicMuseum(save){
  const m=save?.story?.museum;
  if(m?.published!==true||!Array.isArray(m.rooms))return null;
  const honors=save.wallet?.deckHonors||{};
  const trim=(s,n)=>typeof s==='string'?s.slice(0,n):'';
  const level=Object.keys(honors).length;
  const choices=['Standard','Full Art','Holographic','Illustrator','Archive'];
  const rooms=m.rooms.slice(0,3).map(r=>{
    const slots=Array.from({length:6},(_,i)=>{
      const item=r?.slots?.[i];
      if(!item)return null;
      if(typeof item.book==='string'&&item.book.length<=120&&Object.hasOwn(honors,item.book)){
        return {book:item.book,style:trim(item.style,12)};
      }
      const {id,finish,serial}=item;
      if(typeof id!=='string'||id.length>100||!choices.includes(finish)||
        typeof serial!=='string'||!/^[a-z0-9]{12,36}$/.test(serial))return null;
      const c=save.collection?.[id],list=c?.serials?.[finish];
      const at=Array.isArray(list)?list.indexOf(serial):-1;
      const grade=c?.prints?.[finish]?.[at];
      return at>=0&&Number.isInteger(grade)&&grade>=0&&grade<1000000?{id,finish,serial,grade}:null;
    });
    const frame=['oak',...(level?['brass']:[]),...(level>=3?['onyx']:[])].includes(r?.frame)?r.frame:'oak';
    return {name:trim(r?.name,32),frame,slots};
  });
  return rooms.some(r=>r.slots.some(Boolean))?{rooms}:null;
}
