import test from 'node:test';
import {readWikipedia} from './helpers/card-wikipedia.cjs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const {chromium}=createRequire(import.meta.url)('playwright');
const file=name=>fileURLToPath(new URL('../games/odd-atlas/'+name,import.meta.url));
const root='https://game.example/games/odd-atlas/';
const token='3e41658b-35a3-46aa-8925-e631b0f1d662';
const copy={subject:'luna',serial:'p1234567890123456789',grade:19,finish:'Holographic'};

test('sharing the selected physical card on a small phone',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:375,height:812},hasTouch:true,isMobile:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(4500);
  await p.route('**/*',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body></body>'}));
  await p.goto(root+'?drop=credentials#binder/my-cards');
  for(const name of ['base','binder','my-cards','inspect-card','share-print'])await p.addStyleTag({path:file(name+'.css')});
  await p.addScriptTag({path:file('catalog.js')});
  await p.evaluate(({copy,token})=>{
    const card=ODD_CARDS.find(c=>c.id===copy.subject);
    card.image='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="480"><circle cx="200" cy="240" r="150" fill="teal"/></svg>');
    const blank=()=>document.createElement('span');
    const calls=[],s={token:null,forTrade:false,pinned:false};
    Object.assign(window,{
      copy,calls,OddCatalogBrowser:{collectingDecks:()=>[]},WikiEditions:{authoredFull:[],full:[],illustrators:[],styles:{}},
      WikiFiling:{index:()=>({bySerial:new Map(),prints:new Map()})},
      OddEngine:{state:{story:{},collection:{luna:{Holographic:2,prints:{Holographic:[4821,copy.grade]},serials:{Holographic:['p1234567890123451111',copy.serial]}}}},inspected(){}},
      WikiMarket:{rankList(){}},WikiFavorites:{star:blank},AtlasClub:{record:blank},WikiMarketHistory:{prices:blank},WikiTrails:{attach(){}},
      OddAccount:{signedIn:true,async trade(op,args){calls.push([op,args]);s.pinned=!s.pinned;}},
      WikiSocial:{async call(op,args){
        calls.push([op,args]);
        if(op==='share')s.token=token;
        if(op==='unshare')s.token=null;
        if(op==='mark')s.forTrade=args.enabled;
        if(op==='shared'){
          if(s.token!==args.token)throw Error('Print link revoked.');
          return {name:'<b>Collector</b>',copy};
        }
        return {...s};
      }}
    });
    navigator.canShare=()=>true;
    navigator.share=async ({files,url})=>{window.shared=files?.[0].type||url;};
  },{copy,token});
  for(const name of ['exchange','inspect-card','print-viewer','binder','share-print'])await p.addScriptTag({path:file(name+'.js')});
  const click=text=>p.getByRole('button',{name:text,exact:true}).click();
  await p.evaluate(()=>OddBinder.inspect(copy.subject,{owned:()=>true,state:OddEngine.state},copy.finish,{serial:copy.serial}));
  await click('Share or pin this copy');
  await p.waitForSelector('.ws-preview img');
  assert.deepEqual(await p.evaluate(()=>calls),[['status',{serial:copy.serial}]]);
  assert.deepEqual(await p.locator('.ws-preview img').evaluate(async img=>{
    await img.decode();const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1350;
    const c=canvas.getContext('2d');c.drawImage(img,0,0);
    return [img.naturalWidth,img.naturalHeight,...c.getImageData(540,518,1,1).data];
  }),[1080,1350,0,128,128,255]);
  const fits=async()=>assert.equal(await p.locator('.ws-dialog').evaluate(d=>d.scrollWidth<=d.clientWidth+1),true);
  await fits();
  assert.equal(await p.locator('.ws-choice').count(),2);
  assert.ok((await p.locator('.ws-choice').first().innerText()).includes('public'));
  await p.setViewportSize({width:320,height:568});await fits();
  await p.setViewportSize({width:375,height:812});
  await click('Share image');
  assert.equal(await p.evaluate(()=>shared),'image/png');
  await click('Pin card');await click('For trade');
  assert.deepEqual(await p.evaluate(()=>calls.filter(([op])=>op!=='status')),[
    ['showcase',{copies:[copy]}],['mark',{serial:copy.serial,enabled:true}]
  ]);
  await click('Create link');await click('Share link');
  await p.setViewportSize({width:820,height:1180});await fits();
  await p.setViewportSize({width:375,height:812});
  assert.equal(await p.evaluate(()=>shared),root+'#shared/'+token);
  assert.equal(await p.locator('.ws-dialog').evaluate(d=>d.scrollWidth<=d.clientWidth),true);
  await click('Close');
  await p.evaluate(t=>WikiShare.visit(t),token);
  assert.equal(await p.locator('.ws-visit code').innerText(),copy.serial);
  assert.equal(await p.locator('.ws-visit b').count(),0);
  await readWikipedia(p.locator('.ws-visit .wi-model .ob-card'));
  await p.locator('.ws-dialog').getByRole('button',{name:'Flip'}).click();await click('Close');
  await click('Share or pin this copy');
  await click('Revoke link');
  await p.getByText('Link revoked.',{exact:true}).waitFor();
  await click('Close');
  await p.evaluate(t=>WikiShare.visit(t),token);
  assert.match(await p.locator('.ws-visit').innerText(),/revoked/);
  await click('Close');
  await p.evaluate(()=>WikiShare.open(copy,null,{pin:true}));
  await readWikipedia(p.locator('.ws-pin-preview .ob-card'));
  await click('Close');
  await p.evaluate(()=>{ODD_CARDS.find(c=>c.id===copy.subject).image='missing.webp';OddAccount.signedIn=false;});
  await click('Share or pin this copy');
  // Artwork preparation may use its six-second fallback for missing art.
  await p.waitForSelector('.ws-preview img',{timeout:9000});
  assert.equal(await p.getByRole('link',{name:'Sign in',exact:true}).count(),1);
  assert.equal(await p.getByText('Create link').count(),0);
  assert.deepEqual(errors,[]);
});
