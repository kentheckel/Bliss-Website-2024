import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
const directories = ['Documents','Spurs','spurs2026','hornets','utah','allthesmokeOctober','texasAM','giro','Videos','YouTube','agency','analytics','aspensnowmass','audio','clubamerica','data','facebook','games','gmail','images','js','lewishamilton','logos','lukadoncic','lukaslovenia','parisvsslovenia','pitch','access','admin','services','photos','deck','crazy-idea','thumbnailworkshop','podiumaudiobooks'];
rmSync('public',{ recursive:true,force:true }); mkdirSync('public');
const filter = source => !source.split('/').some(p => p.startsWith('.')) && !/\.(?:psd|zip|py|md|cjs|sh|map)$/i.test(source);
for (const dir of directories) if(existsSync(dir)) cpSync(dir,`public/${dir}`,{recursive:true,filter});
for(const file of readdirSync('.')) if(/\.(?:html|css|js|png|jpg|jpeg|svg|ico|webp|txt|webmanifest)$/i.test(file)) cpSync(file,`public/${file}`);
for(const file of ['index.html','access/index.html','admin/index.html','agency/index.html','analytics/cam-view-history.js','deck/index.html','clubamerica/index.html','spurs2026/index.html','hornets/index.html','utah/index.html','allthesmokeOctober/index.html','texasAM/index.html','giro/index.html','crazy-idea/index.html','thumbnailworkshop/index.html','podiumaudiobooks/index.html']) if(!existsSync(`public/${file}`)) throw new Error(`Missing release file: ${file}`);
// Serve the same deck at both the invitation URL and the original shared link.
mkdirSync('public/i-have-a-crazy-idea', {recursive:true});
cpSync('public/crazy-idea/index.html', 'public/i-have-a-crazy-idea/index.html');
console.log('Static release built; server code and secrets excluded.');

if(process.env.VERCEL_ENV==='preview' && process.env.VERCEL_GIT_COMMIT_REF==='wikitcg-shop-review-1230'){
  // Only disposable, intercepted local requests. Keep test tooling off main.
  const {execFileSync,spawnSync}=await import('node:child_process');
  const {readFileSync}=await import('node:fs');
  execFileSync('npm',['install','--no-save','--no-package-lock','--ignore-scripts','--no-audit','--no-fund','@sparticuz/chromium@138.0.2'],{stdio:'inherit'});
  const chromium=(await import('@sparticuz/chromium')).default;
  const exe=await chromium.executablePath();
  const env={PATH:process.env.PATH,HOME:'/tmp',TMPDIR:'/tmp',LD_LIBRARY_PATH:process.env.LD_LIBRARY_PATH,
    FONTCONFIG_PATH:process.env.FONTCONFIG_PATH,LANG:'en_US.UTF-8',CHROMIUM_PATH:exe,SHOP_SHOTS:'/tmp/preview'};
  const tests=['shop','merchant','menus','purchases','finder','sale-alerts','weekly-release'].map(name=>'tests/odd-atlas-'+name+'.cjs');
  const browserTests=spawnSync(process.execPath,['--test','--test-concurrency=2',...tests,'tests/wikitcg-edition-market.test.js'],{env,stdio:'inherit',timeout:230000});
  console.log('SHOP_TEST_END',browserTests.status,browserTests.signal);
  await new Promise(resolve=>setTimeout(resolve,330));
  for(const name of ['boosters-375','market-375','boosters-1024','market-1024','boosters-320','market-320']){
    await new Promise(resolve=>setTimeout(resolve,120));
    const path='/tmp/preview/'+name+'.png';
    if(!existsSync(path))continue;
    const {chromium:pw}=await import('playwright');
    const browser=await pw.launch({executablePath:exe});
    const p=await browser.newPage();
    const jpg=await p.evaluate(async image=>{
      const src=new Image();src.src='data:image/png;base64,'+image;await src.decode();
      const c=document.createElement('canvas');c.width=src.width;c.height=src.height;
      c.getContext('2d').drawImage(src,0,0);return c.toDataURL('image/jpeg',0.68).split(',')[1];
    },readFileSync(path,'base64'));
    await browser.close();
    for(let i=0;i<jpg.length;i+=1728){
      if(i && i%(1728*14)===0)await new Promise(resolve=>setTimeout(resolve,30));
      console.log('QA:'+name+':'+i+':'+jpg.slice(i,i+1728));
    }
  }
  if(browserTests.status!==0)process.exitCode=1;
}
