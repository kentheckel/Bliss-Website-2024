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
