import {test} from 'node:test';
import assert from 'node:assert/strict';
import {project,socialCommand} from '../supabase/functions/wikitcg-live-exchange/social.js';
import {exchange} from '../server/wikitcg.js';
const serial='9999999999999999';
const save={wallet:{cents:100,deckHonors:{book:{cents:3}}},packsOpened:1,collection:{luna:{prints:{Standard:[33,99,11]},serials:{Standard:[serial,'8888888888888888','7777777777777777']}}},
 story:{binderFiles:{books:{book:{luna:serial}}},myPackPrints:[serial],printStars:{'8888888888888888':true},club:{wishes:['luna'],wins:{race123:true},lastDailyRace:{day:123,clicks:4}}}};
test('only the account snapshot can select a print',()=>{
 const {command}=socialCommand({op:'share',actor:'other',serial,snapshot:{inventory:[]}},save,12);
 assert.equal(command.actor,undefined);
 assert.equal(command.snapshot.inventory[0].grade,33);
 assert.deepEqual(command.snapshot.eligible,['7777777777777777']);
 assert.deepEqual(command.snapshot.books,[{key:'book',slots:{luna:serial}}]);
 assert(!JSON.stringify(command).includes('cents'));
 assert(!JSON.stringify(command).includes('printStars'));
 assert.throws(()=>socialCommand({op:'refresh'},save,1));
 assert.throws(()=>socialCommand({op:'profile',id:'wrong'},save,1));
 assert.deepEqual(project(save,2,{packsOpened:0}).events.map(e=>e.kind),['binder','pull','race']);
 assert.deepEqual(project(save,3,save).events,[]);
});
test('social writes require an authenticated same-origin POST',async()=>{
 const res={setHeader(){},status(n){this.code=n;return this;},end(){},json(){}};
 const env={trusted:true,cookie:'session',origin:'https://game.example'};
 const req={method:'POST',body:{action:'social',input:{op:'home'}},headers:{origin:env.origin,'content-type':'application/json'}};
 await exchange(req,res,false,env);assert.equal(res.code,401);
 req.headers.origin='https://other.example';
 await exchange(req,res,false,env);assert.equal(res.code,403);
});

test('Friends checks the authenticated name, keeps dealers out, and permits declining older requests',async t=>{
 const gate=process.env.WIKITCG_EXCHANGE_ACCESS;
 process.env.WIKITCG_EXCHANGE_ACCESS='test-only';
 t.after(()=>{if(gate===undefined)delete process.env.WIKITCG_EXCHANGE_ACCESS;else process.env.WIKITCG_EXCHANGE_ACCESS=gate;});
 const env={trusted:true,cookie:'session',origin:'https://game.example'};
 const id='c'.repeat(32),bot='e'.repeat(32),me='d'.repeat(32);
 const sent=[];
 let current='Collector dddddd';
 t.mock.method(globalThis,'fetch',async (_url,options)=>{
   assert.equal(options.headers['x-wiki-session'],'t'.repeat(43));
   const {action,input}=JSON.parse(options.body);
   if(action==='browse')return Response.json({
     profile:me,profiles:{[me]:{name:current}},listings:[{seller:bot,dealer:'Lantern House'}]
   });
   sent.push([action,input]);
   if(input?.op==='search')return Response.json({people:[{id:bot,name:'Lantern House'},{id,name:'Lantern House'}]});
   return Response.json({ok:true});
 });
 async function post(input,action='social'){
   const res={setHeader(){},status(n){this.code=n;return this;},json(data){this.data=data;}};
   await exchange({method:'POST',body:{action,input},headers:{
     origin:env.origin,cookie:'session='+'t'.repeat(43),'content-type':'application/json'
   }},res,false,env);
   return res;
 }
 for(const op of ['request','accept'])assert.match((await post({op,id,name:'Pretend'})).data.error,/display name/);
 for(const name of ['Collector abcd12','contact@example.com','https://example.com',' '])
   assert.equal((await post({name},'profile')).code,400);
 assert.deepEqual(sent,[]);
 assert.equal((await post({op:'remove',id})).code,200);
 assert.equal((await post({name:' Rosie   Scout '},'profile')).code,200);
 assert.equal(sent.at(-1)[1].name,'Rosie Scout');
 current='Rosie Scout';
 assert.deepEqual((await post({op:'search',q:'Lantern'})).data.people,[{id,name:'Lantern House'}]);
 assert.equal((await post({op:'request',id:bot})).code,400);
 assert.equal((await post({op:'request',id})).code,200);
 assert.equal((await post({op:'accept',id})).code,200);
 assert.deepEqual(sent.filter(([,input])=>input.op==='request'),[['social',{op:'request',id}]]);
});
