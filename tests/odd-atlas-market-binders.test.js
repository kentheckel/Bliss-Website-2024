import {test} from 'node:test';
import {readFileSync} from 'node:fs';
function verify(filingSource,marketSource){
 let checks=0;
 const assert=(condition,message)=>{if(!condition)throw Error(message);checks++;};
 const cube={id:'cube',title:'Cube'},opal={id:'opal',title:'Opal'},other={id:'other',title:'Other'};
 const wood={...cube,editionKeys:['wood']},ice={...opal,editionKeys:['ice']};
 const standard={id:'standard',rewardKey:'set:standard',binder:true,title:'Ordinary binder',cards:[cube,opal]};
 const edition={id:'wood-ice',rewardKey:'edition:wood-ice',edition:true,title:'Wood and ice',cards:[wood,ice]};
 const unstarted={id:'other',rewardKey:'deck:other',title:'Unstarted',cards:[other]};
 const w={addEventListener(){},ODD_CARDS:[cube,opal,other],OddCatalogBrowser:{collectingDecks:()=>[standard,edition,unstarted]},
   OACampaignCollection:{rewardDecks:[]},OddExchange:{finishes:['Standard','Full Art']},
   WikiSpecialPrints:{edition:serial=>serial==='wood'?{key:'wood'}:serial==='ice'?{key:'ice'}:null}};
 new Function('window',filingSource)(w);
 new Function('window','document',marketSource)(w,{querySelector:()=>null});
 const state={collection:{cube:{Standard:1,serials:{Standard:['plain']},prints:{Standard:[1]}}},story:{},wallet:{cents:1000},rewards:{},pinnedSets:[edition.rewardKey]};
 const before=JSON.stringify(state),files=w.WikiFiling.index(state);
 const choices=w.WikiMarket.binderMarketChoices(state,'',files);
 assert(choices[0].deck===edition&&choices[0].pinned,'pinned first');
 assert(choices.some(r=>r.deck===standard&&r.filled===1),'physical progress');
 assert(!choices.some(r=>r.deck===unstarted),'unstarted generic deck excluded');
 const forEdition=w.WikiMarket.binderMarketNeeds(edition,files),forStandard=w.WikiMarket.binderMarketNeeds(standard,files);
 assert(forEdition({subject:'cube',serial:'wood',finish:'Full Art'}),'correct wood print');
 assert(!forEdition({subject:'cube',serial:'ice',finish:'Full Art'}),'wrong stamp rejected');
 assert(!forEdition({subject:'cube',serial:'wood',finish:'Standard'}),'wrong finish rejected');
 assert(!forEdition({subject:'cube',serial:'wood',finish:'Full Art',mine:true}),'own listing rejected');
 assert(!forStandard({subject:'cube',serial:'wood',finish:'Full Art'}),'filled pocket excluded');
 assert(forStandard({subject:'opal',serial:'plain2',finish:'Standard'}),'empty standard pocket');
 assert(!forEdition({subject:'other',serial:'wood',finish:'Full Art'}),'unrelated subject rejected');
 assert(JSON.stringify(state)===before,'no state writes');
 state.collection.cube['Full Art']=1;state.collection.cube.serials['Full Art']=['wood'];state.collection.cube.prints['Full Art']=[2];
 state.collection.opal={'Full Art':1,serials:{'Full Art':['ice']},prints:{'Full Art':[3]}};
 const next=w.WikiFiling.index(state);
 assert(next.count(edition)===2,'edition fully filed');
 assert(!w.WikiMarket.binderMarketNeeds(edition,next)({subject:'cube',serial:'wood',finish:'Full Art'}),'completed binder shows no matches');
 assert(!w.WikiMarket.binderMarketChoices(state,'',next).some(r=>r.deck===edition),'completed hidden normally');
 assert(w.WikiMarket.binderMarketChoices(state,edition.rewardKey,next).some(r=>r.deck===edition),'selected completed binder stays selected');
 return checks;
}
test('binder market filters exact empty physical pockets without touching player state',()=>verify(readFileSync(new URL('../games/odd-atlas/binder-files.js',import.meta.url),'utf8'),readFileSync(new URL('../games/odd-atlas/collector-market.js',import.meta.url),'utf8')));
