// node --test tests/odd-atlas-card-links.cjs (or set WEBKIT=1)
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {guest}=require('./helpers/card-wikipedia.cjs');
const wright='https://en.wikipedia.org/wiki/Frank_Lloyd_Wright';
const lifeCycle='https://en.wikipedia.org/wiki/Luna_moth#Life_cycle';

test('Wikipedia opens the displayed article without turning or advancing the 3D card',async t=>{
  const page=await guest(t,{viewport:{width:1280,height:720},reducedMotion:'no-preference'});
  await page.evaluate(()=>{
    OddEngine.state.collection.q5604={Standard:1,Holographic:0,
      prints:{Standard:[100]},serials:{Standard:['1'.repeat(20)]}};
    location.hash='binder/my-cards';
  });

  const model=page.locator('.wi-model:not(.mc-exiting,.wi-out)');
  const link=model.getByRole('link',{name:/on Wikipedia/});
  async function read(article,activate,source=link){
    assert.equal(await source.getAttribute('href'),article);
    const [tab]=await Promise.all([page.waitForEvent('popup'),activate()]);
    await tab.waitForLoadState();
    assert.equal(tab.url(),article);
    await tab.close();
    assert.equal(await model.getAttribute('data-side'),'front');
    assert.equal(await source.getAttribute('href'),article);
  }

  await page.locator('.gallery-fan').click();
  await read(wright,()=>link.click());
  await page.locator('.mc-zoom').click();
  await read(wright,()=>link.locator('.ob-source-mark').click());
  await page.locator('.mc-viewer .ob-close').click();

  // Article View has a Wikipedia masthead as well as a section-specific footer.
  await page.evaluate(()=>{
    const copy={subject:'aurora',finish:'Full Art',grade:100,serial:'1'.repeat(20)+'zarticle'};
    WikiInspectCard.open([copy],copy);
  });
  const masthead=model.getByRole('link',{name:'Wikipedia',exact:true});
  const aurora='https://en.wikipedia.org/wiki/Aurora';
  await read(aurora,()=>masthead.click(),masthead);
  await read(aurora+'#Extraterrestrial_auroras',()=>link.click());
  await page.keyboard.press('Escape');
  await page.locator('.wi-gallery').waitFor({state:'detached'});

  await page.setViewportSize({width:375,height:812});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(()=>{
    // This Luna Moth printing links directly to a section of the article.
    const cards=[{subject:'luna',finish:'Standard',grade:0},{subject:'q5604',finish:'Standard',preview:true}];
    WikiInspectCard.open(cards,cards[0]);
  });
  await read(lifeCycle,()=>link.tap());
  await page.locator('.wi-next').tap();
  await read(wright,()=>link.tap());
  await page.locator('.wi-zoom').tap();
  await read(wright,()=>link.press('Enter'));
  await model.tap();
  assert.equal(await model.getAttribute('data-side'),'back');
  await model.locator('.ob-card-source').waitFor({state:'hidden'});
  await model.tap();
  await read(wright,()=>link.tap());
});
