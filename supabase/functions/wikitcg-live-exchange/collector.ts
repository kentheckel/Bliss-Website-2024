import type {Fields, Validate} from './index.ts';
export const collectorActions=new Set(['browse','showcase','postOffer','withdrawOffer','fillOffer','collectOffer']);
export function collectorCommand(save:Fields,action:string,input:Fields,base:Map<string,number>,validate:Validate):Fields{
  const balance=save.wallet.cents;
  if(!Number.isSafeInteger(balance)||balance<0)throw new RangeError('Sync your game balance.');
  if(action==='showcase'){
    const completed=Object.keys(save.wallet.deckHonors||{}).length;
    return {...validate(save,action,input),caseSize:Math.min(12,3+3*Math.floor(completed/3))};
  }
  if(action==='postOffer'){
    const {subject,finish,stamp='',ask}=input;
    if(!base.has(subject)||!['Standard','Holographic','Full Art','Illustrator'].includes(finish)||typeof stamp!=='string'||
      (stamp&&(!/^[a-z0-9]{1,15}$/.test(stamp)||(stamp==='collectorfoil'?finish!=='Holographic':finish!=='Full Art')))||
      !Number.isInteger(ask)||ask<1||ask>10000000||ask>balance)throw new RangeError('Choose a tradable subject, edition and funded price.');
    return {subject,finish,stamp,ask,balance,slots:[20,75,200].filter(n=>save.packsOpened>=n).length};
  }
  const offer=input.offer;
  if(typeof offer!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(offer))throw new RangeError('Choose an open offer.');
  if(action==='fillOffer'){
    if(save.story?.excludePrintStars!==false&&save.story?.printStars?.[input.copies?.[0]?.serial])throw new RangeError('This favorite is protected.');
    return {...validate(save,'list',input),offer};
  }
  return {offer,balance};
}
