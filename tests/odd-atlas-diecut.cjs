// CHROMIUM_PATH=/path/to/chromium node --test tests/odd-atlas-diecut.cjs
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const game=path.resolve(__dirname,'../games/odd-atlas');

test('Both faces of a 3D die-cut print have the same cutout',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:400,height:500},reducedMotion:'reduce'});
  await page.setContent('<style>body{background:#f0f; margin:0}#stage{width:250px;margin:40px auto}.ob-card{background:#345} .ob-card .ob-print{position:absolute;inset:0}</style><div id="stage"></div>');
  for(const file of ['print-editions.css','inspect-card.css'])await page.addStyleTag({path:path.join(game,file)});
  await page.addScriptTag({path:path.join(game,'inspect-card.js')});

  for(const [press,subject] of [['window','cube'],['window','discoball'],['guitarcut','Guitar'],['applecut','Apple'],['paper','luna']]){
    await t.test(press+' / '+subject,async()=>{
      const result=await page.evaluate(({press,subject})=>{
        const face=document.createElement('div');
        face.className='ob-card';
        Object.assign(face.dataset,{press,subject,finish:'Standard'});
        const print=document.createElement('div');
        print.className='ob-print';
        face.append(print);
        const model=WikiInspectCard.create(face,{serial:'12345678901234567890',grade:123456});
        document.querySelector('#stage').replaceChildren(model.element);
        const mirror=model.element.querySelector('.wi-mirror');
        const reverse=model.element.querySelector('.wi-reverse');
        const read=node=>{
          const s=getComputedStyle(node);
          return {clip:s.clipPath,mask:s.maskImage,size:s.maskSize,composite:s.maskComposite};
        };
        const front=read(face),back=read(mirror);
        model.flip();
        return {front,back,side:model.element.dataset.side,
          frontVisibility:getComputedStyle(face).visibility,
          reverseVisibility:getComputedStyle(reverse).visibility,
          stamp:mirror.querySelector('.wi-stamp').textContent};
      },{press,subject});
      assert.deepEqual(result.back,result.front,'The reverse must have exactly the front cut geometry');
      assert.equal(result.side,'back');
      assert.equal(result.frontVisibility,'hidden');
      assert.equal(result.reverseVisibility,'visible');
      assert.equal(result.stamp,'№ 12345678901234567890');
      if(press==='window')assert.notEqual(result.front.mask,'none');
      else if(press.endsWith('cut'))assert.notEqual(result.front.clip,'none');
      else {assert.equal(result.front.mask,'none');assert.equal(result.front.clip,'none');}
    });
  }
});
