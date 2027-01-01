// All traffic is intercepted by the local card fixture. The active board and
// account mutations below are isolated substitutes, independent of the live flag.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {guest,readWikipedia}=require('./helpers/card-wikipedia.cjs');

async function board(t,{offers,opened=1,cash=0,listings=[],signed=true,bounties=[]}={}){
  const page=await guest(t,{viewport:{width:390,height:844}});
  const market={profile:'tester',profiles:{},offers,bounties,listings,auctions:[],notices:[],sales:[]};
  await page.route('**/api/odd-market',route=>market.offline?route.fulfill({status:503}):route.fulfill({json:market}));
  await page.evaluate(({opened,cash,signed})=>{
    Object.defineProperty(OddAccount,'signedIn',{value:signed});
    OddEngine.state.packsOpened=opened;
    OddEngine.state.wallet.cents=cash;
    window.trades=[];
    OddAccount.trade=async(op,input)=>trades.push({op,input});
    WikiMarket.open();
  },{opened,cash,signed});
  const dialog=page.locator('.collector-market-room[open]').last();
  const button=(name,root=dialog)=>root.getByRole('button',{name,exact:true});
  const click=(name,root)=>button(name,root).click();
  async function enter(){
    await dialog.locator('.mx-more summary').click();
    await click('Standing offers');
    await dialog.locator('.mx-standing').waitFor();
  }
  await dialog.locator('.mx-query').waitFor();
  await enter();
  return {page,market,dialog,button,click,enter};
}

test('Staged offers keep the feature disabled, retry the service and return from Pack Room',async t=>{
  const {page,market,dialog,click,button,enter}=await board(t);
  assert.match(await dialog.innerText(),/not open yet[\s\S]*1 \/ 20/);
  assert.equal(await button('Post a standing offer').count(),0);
  await click('Check availability');
  await dialog.getByText(/board is still closed/).waitFor();
  await click('Go to Pack Room');
  assert.equal(await page.locator('dialog[open]').count(),0);
  await page.evaluate(()=>{OddEngine.state.packsOpened=20;});
  await page.getByRole('button',{name:'← Back to Standing offers'}).click();
  await dialog.getByText(/20 \/ 75/).waitFor();
  assert.equal(await button('Post a standing offer').count(),0);
  await click('View collector bounties');
  await dialog.getByText('No collector offers right now.').waitFor();
  await enter();await click('Browse listings');await dialog.locator('.mx-query').waitFor();
  await enter();
  market.offline=true;
  await click('Check availability');
  await button('Reload listings').waitFor();
  market.offline=false;market.offers=[];
  await click('Reload listings');
  await button('Post a standing offer').waitFor();
  assert.equal(await dialog.evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
  assert.deepEqual(await page.evaluate(()=>trades),[]);
});

test('An enabled empty board separates posting slots, guest access and availability',async t=>{
  const {page,dialog,market,button,click}=await board(t,{offers:[],opened:19});
  assert.match(await dialog.innerText(),/0 of 0 slots used[\s\S]*19 \/ 20/);
  assert.equal(await button('Post a standing offer').count(),0);
  assert.equal(await button('Check availability').count(),0);
  await page.evaluate(()=>{OddEngine.state.packsOpened=20;});
  await click('Refresh offers');
  await button('Post a standing offer').waitFor();
  market.offers=[offer({mine:true})];
  await click('Refresh offers');await button('Withdraw offer').waitFor();
  assert.equal(await button('Post a standing offer').count(),0);
  await page.evaluate(()=>{Object.defineProperty(OddAccount,'signedIn',{value:false});});
  market.offers=[];
  await click('Refresh offers');
  await dialog.getByText('Sign in to your player account').waitFor();
  assert.equal(await button('Post a standing offer').count(),0);
});

const offer=(fields={})=>({id:'moon',subject:'luna',finish:'Holographic',stamp:'collectorfoil',buyer:'other',amount:150,...fields});

test('A funded draft survives Challenges, Sell, an offline retry and editing after review',async t=>{
  const {page,dialog,market,button,click}=await board(t,{opened:20,offers:[]});
  await click('Post a standing offer');
  const form=dialog.locator('form.mx-offer');
  await form.locator('input[type=search]').fill('Luna Moth');
  await form.locator('select').first().selectOption('luna');
  await form.locator('select').last().selectOption('Holographic/collectorfoil');
  await form.locator('input[type=number]').fill('1.50');
  assert.ok(await button('Review funded offer').isDisabled());
  await click('View challenges');
  await click('Back to offer',page.locator('dialog.challenge-board'));
  await page.waitForFunction(()=>document.activeElement.type==='number');
  await click('Sell extra cards');
  await page.evaluate(()=>{OddEngine.state.wallet.cents=150;});
  market.offline=true;
  await click('Back to offer',page.locator('dialog.counter-dlg:not(.collector-market-room)'));
  await button('Try again').waitFor();
  market.offline=false;
  await click('Try again');
  await click('Review funded offer');
  await click('← Back');
  assert.equal(await form.locator('input[type=search]').inputValue(),'Luna Moth');
  assert.equal(await form.locator('select').last().inputValue(),'Holographic/collectorfoil');
  assert.equal(await form.locator('input[type=number]').inputValue(),'1.50');
  assert.equal(await button('Sell extra cards').count(),0);
  await click('Review funded offer');
  assert.deepEqual(await page.evaluate(()=>trades),[]);
  market.offers=[offer({mine:true})];
  await click('Fund $1.50');
  await click('Withdraw offer');
  market.offers=[];
  await click('Withdraw');
  await button('Post a standing offer').waitFor();
  market.offers=[offer({mine:true,ready:true,paid:120})];
  await click('Refresh offers');
  await click('Collect print');
  await dialog.getByText(/\$0.30 in change/).waitFor();
  market.offers=[];
  await click('Collect print');
  await dialog.getByText('No standing offers yet.').waitFor();
  assert.deepEqual(await page.evaluate(()=>trades),[
    {op:'postOffer',input:{subject:'luna',finish:'Holographic',stamp:'collectorfoil',ask:150}},
    {op:'withdrawOffer',input:{offer:'moon'}},{op:'collectOffer',input:{offer:'moon'}}
  ]);
});

test('Wikipedia and Card Finder preserve the exact print and return to the original offer',async t=>{
  const serial='a'.repeat(20)+'zcollectorfoil';
  const listing={subject:'luna',serial,finish:'Holographic',grade:12000,ask:200,seller:'other'};
  const {page,market,dialog,button,click}=await board(t,{offers:[offer()],opened:25,listings:[
    listing,{...listing,serial:'b'.repeat(20)},{...listing,serial:'c'.repeat(20),finish:'Standard'}
  ]});
  await click('Find this print');
  const finder=page.locator('.card-finder');
  await finder.getByText('Required print · Holographic · Collector Foil').waitFor();
  await click('View listings',finder);
  await dialog.getByText('1 copy · Holographic · Collector Foil').waitFor();
  assert.equal(await finder.locator('.wp-offer').count(),0);
  await dialog.locator('.mx-more summary').click();await click('Standing offers');
  await page.waitForFunction(()=>document.activeElement.dataset.findOffer==='moon');
  assert.equal(await page.locator('dialog[open]').count(),1);
  await click('Find this print');
  await page.evaluate(serial=>{
    OddEngine.state.collection.luna={Holographic:1,Standard:0,serials:{Holographic:[serial]},prints:{Holographic:[12000]}};
  },serial);
  await click('‹ Back to offer',finder);
  await click('Inspect protected print');
  await readWikipedia(page.locator('.wi-gallery[open] .ob-card[data-subject="luna"]').first());
  await page.keyboard.press('Escape');
  assert.equal(await button('Review sale').count(),0);
  await click('Find this print');
  await page.evaluate(serial=>{OddEngine.state.story.binderFiles={books:{},loose:[serial]};},serial);
  await click('‹ Back to offer',finder);
  await click('Review sale');
  assert.deepEqual(await page.evaluate(()=>trades),[]);
  market.offers=[];
  await click('Sell for $1.50');
  await dialog.getByText('No standing offers yet.').waitFor();
  const [sale]=await page.evaluate(()=>trades);
  assert.equal(sale.op,'fillOffer');assert.equal(sale.input.copies[0].serial,serial);
  assert.equal(sale.input.ask,150);assert.equal(sale.input.offer,'moon');
  assert.equal(await button('Review sale').count(),0);
});

test('An offer that expires while finding an eligible card cannot be filled',async t=>{
  const {page,market,dialog,button,click}=await board(t,{offers:[offer({subject:'nautilus',finish:'Full Art',stamp:'inside'})]});
  await click('Find this print');
  const finder=page.locator('.card-finder');
  await finder.getByText(/Required print · Full Art/).waitFor();
  market.offers=[];
  await click('‹ Back to offer',finder);
  await dialog.getByText('This offer is no longer available.').waitFor();
  assert.equal(await button('Review sale').count(),0);
});
