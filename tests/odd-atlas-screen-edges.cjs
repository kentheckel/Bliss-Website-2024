// CHROMIUM_PATH=/path/to/chromium node --test tests/odd-atlas-screen-edges.cjs
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const {existsSync,readFileSync}=require('node:fs');
const game=path.resolve(__dirname,'../games/odd-atlas');
const url='http://localhost/games/odd-atlas/';

test('Home Screen layout fills the display and keeps the status area clear',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  for(const mode of ['standalone','fullscreen','browser']){
    await t.test(mode,async t=>{
      const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true,serviceWorkers:'block'});
      t.after(()=>page.close());
      const session=await page.context().newCDPSession(page);
      const insets=(top,bottom,side=0)=>session.send('Emulation.setSafeAreaInsetsOverride',{
        insets:{top,bottom,left:side,right:side}
      });
      await insets(50,34);
      await page.route('**/*',route=>{
        const request=route.request(),u=new URL(request.url());
        if(u.origin!=='http://localhost')return route.abort();
        if(u.pathname==='/api/odd-market')return route.fulfill({status:401,json:{}});
        if(!u.href.startsWith(url))return route.abort();
        const file=path.resolve(game,u.pathname.slice('/games/odd-atlas/'.length)||'index.html');
        if(!file.startsWith(game+path.sep)||!existsSync(file))return route.abort();
        if(file.endsWith('/base.css')){
          // Model an iOS launch where the dynamic viewport is one status bar short.
          let css=readFileSync(file,'utf8').replaceAll('100dvh','calc(100vh - env(safe-area-inset-top))');
          if(mode==='standalone')css=css.replaceAll('(display-mode: standalone)','(display-mode: browser)');
          return route.fulfill({contentType:'text/css',body:css});
        }
        return route.fulfill({path:file});
      });
      await page.goto(url);
      await page.locator('.shop-header').waitFor();
      if(mode==='fullscreen')await page.evaluate(()=>document.documentElement.requestFullscreen());
      if(mode==='browser'){
        assert.equal(await page.locator('#mobile-nav').evaluate(el=>getComputedStyle(el).position),'fixed');
        assert.equal(await page.locator('#main').evaluate(el=>getComputedStyle(el).overflowY),'visible');
        return;
      }
      await page.evaluate(()=>{
        Object.defineProperties(OddAccount,{paused:{value:true},phase:{value:'conflict'}});
        document.dispatchEvent(new Event('atlas:account'));
      });
      await page.getByText('Play paused · Compare saves').waitFor();
      const screens=[
        [375,812,50,34],[812,375,0,21,44],[393,852,59,34],[507,1024,24,20],
        [768,1024,24,20],[1194,834,24,20],[375,762,0,34]
      ];
      for(const [width,height,top,bottom,side=0] of screens){
        // Chromium cannot resize a window in native fullscreen. Rotate the standalone fixture instead.
        if(mode!=='fullscreen')await page.setViewportSize({width,height});
        await insets(top,bottom,side);
        const layout=await page.evaluate(()=>{
          const el=q=>document.querySelector(q),rect=q=>el(q).getBoundingClientRect();
          const main=el('#main'),nav=el('#mobile-nav');
          main.scrollTop=0;
          const mastBottom=rect('.mast').bottom;
          main.scrollTop=120;
          return {
            top:rect('.mast-in').top, movement:rect('.mast').bottom-mastBottom,
            left:rect('.wordmark').left, right:innerWidth-rect('.mast-actions').right,
            scroll:main.scrollTop, pageScroll:window.scrollY, mainTop:rect('#main').top,
            bannerEnd:rect('.sync-notice').bottom, mainEnd:rect('#main').bottom,
            navTop:rect('#mobile-nav').top, navEnd:rect('#mobile-nav').bottom,
            lastTap:rect('#mobile-nav a').bottom, visible:nav.clientHeight>0,
            canvas:getComputedStyle(document.documentElement).backgroundColor,
            bar:getComputedStyle(nav).backgroundColor, header:getComputedStyle(el('.mast')).backgroundColor
          };
        });
        const info=JSON.stringify({width,height,...layout});
        assert.ok(layout.scroll>0 && !layout.pageScroll && !layout.movement,info);
        assert.equal(layout.mainTop,layout.bannerEnd,info);
        assert.equal(layout.canvas,layout.header,info);
        assert.equal(layout.visible,width<=750,info);
        if(layout.visible){
          assert.equal(layout.mainEnd,layout.navTop,info);
          assert.equal(layout.navEnd,height,info);
          assert.equal(height-layout.lastTap,bottom,info);
          assert.equal(layout.canvas,layout.bar,info);
        }else{
          assert.equal(layout.mainEnd,height,info);
          assert.ok(layout.left>=side && layout.right>=side,info);
        }
        assert.ok(top ? layout.top>=top : layout.top===0,info);
        if(top && width>=480)assert.ok(layout.top>top,info);
        if(mode==='fullscreen')break;
      }
    });
  }
});
