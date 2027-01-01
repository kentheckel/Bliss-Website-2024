// Synthetic account and ledger. No real game or Wikipedia requests.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {guest,readWikipedia}=require('./helpers/card-wikipedia.cjs');

test('Wikipedia opens from Registry previews, tied floats, shared ranks and recorded pulls',async t=>{
  const page=await guest(t);
  const rows=[
    ['cube','Full Art',0,'zice',null,true,null],
    ['cube','Full Art',0,'zice',300,false,'Mira'],
    ['cube','Standard',899998,'',null,false,null],
    ['greatwave','Full Art',899999,'zwood',null,false,null]
  ];
  const data={rows,collectors:{cube:3,greatwave:1},sales:[]};
  const pulls={total:2,low:rows.slice(0,1).map(c=>[...c.slice(0,4),'2027-01-01']),
    high:[['cube','Standard',899998,'','2027-01-02']]};
  let down=false;
  await page.route('**/api/odd-market',route=>{
    const action=route.request().postDataJSON()?.action;
    if(action==='registry')return route.fulfill({status:down?503:200,json:data});
    if(action==='pullBook')return route.fulfill({json:pulls});
    return route.fallback();
  });
  await page.evaluate(()=>{
    window.OddAccount={...OddAccount,signedIn:true};
    location.hash='story/registry';
  });
  const tab=key=>page.locator('[data-tab="'+key+'"]').click();
  const sort=value=>page.getByLabel('Sort registry',{exact:true}).selectOption(value);
  const where=page.locator('.rg-position');
  await where.first().waitFor();
  assert.deepEqual(await where.allTextContents(),['1','1','3','4']);
  await page.locator('.rg-item .rg-preview').first().click();
  await readWikipedia(page.locator('.registry-viewer .wi-model .ob-card'));
  await page.locator('.registry-viewer .wi-close').click();
  await sort('high');
  assert.equal(await page.locator('.rg-value').first().textContent(),'0.899999');
  await page.locator('.rg-filters select').last().selectOption('friends');
  assert.equal(await where.count(),2);
  await tab('pulls');
  await sort('high');
  await page.locator('.rg-copy small').filter({hasText:'2027-01-02'}).waitFor();
  await tab('subjects');
  await sort('only');
  assert.equal(await page.locator('.rg-subject').count(),1);
  await tab('editions');
  await page.locator('.rg-search').fill('Woodcut');
  await page.locator('.rg-tile-link').filter({hasText:'1 registered'}).first().click();
  assert.equal(await where.count(),1);
  await page.locator('a.rg-copy').click();
  await page.locator('.rg-personal').waitFor();
  assert.equal(await page.locator('.rg-heading h1').textContent(),'The Great Wave');
  assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
  down=true;
  await page.locator('.rg-refresh').click();
  await page.locator('.rg-status').filter({hasText:'unavailable'}).waitFor();
  assert.equal(await where.count(),0);
  down=false;
  await page.getByRole('button',{name:'Try again'}).click();
  await where.first().waitFor();
  await page.setViewportSize({width:768,height:1024});
  await tab('editions');
  assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
});
