const {test}=require('node:test');
const {guest,readWikipedia}=require('./helpers/card-wikipedia.cjs');

test('Wikipedia on a monthly preview, the earned print and the past edition',async t=>{
  const page=await guest(t);
  await page.clock.setFixedTime(new Date('2027-01-15T12:00:00Z'));
  const open=()=>page.evaluate(()=>OddCounter.open('monthly'));
  const close=()=>page.locator('.challenge-board .dialog-top button').tap();
  await open();
  await readWikipedia(page.locator('.am-prize .ob-card'));
  await page.locator('.am-view').tap();
  await readWikipedia(page.locator('.wi-gallery .wi-model .ob-card'));
  await page.keyboard.press('Escape');
  await close();
  await page.evaluate(()=>{
    const period=OddEngine.fieldwork('monthly');
    for(const g of WikiChallenges.goals('monthly',period.day)){
      if(g.fastRequired){
        period.tour=g.steps.map(step=>step.path);
        period.tourFast=period.tour.slice(0,4);
      }else period[g.key]=Array.from({length:g.n},(_,i)=>g.steps?.[i].id||String(i));
    }
    OddEngine.fieldwork('monthly');
  });
  await readWikipedia(page.locator('.am-reveal .ob-card'));
  await page.locator('.am-reveal > .btn').tap();
  await page.clock.setFixedTime(new Date('2027-02-15T12:00:00Z'));
  await open();
  await page.locator('.am-past summary').tap();
  await readWikipedia(page.locator('.am-past .ob-card'));
});
