import { readFileSync, writeFileSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
const directories = ['Documents','Spurs','spurs2026','hornets','utah','allthesmokeOctober','texasAM','giro','Videos','YouTube','agency','analytics','aspensnowmass','audio','clubamerica','data','facebook','games','gmail','images','js','lewishamilton','logos','lukadoncic','lukaslovenia','parisvsslovenia','pitch','access','admin','services','photos','deck','crazy-idea','thumbnailworkshop'];
rmSync('public',{ recursive:true,force:true }); mkdirSync('public');
const filter = source => !source.split('/').some(p => p.startsWith('.')) && !/\.(?:psd|zip|py|md|cjs|sh|map)$/i.test(source);
for (const dir of directories) if(existsSync(dir)) cpSync(dir,`public/${dir}`,{recursive:true,filter});
for(const file of readdirSync('.')) if(/\.(?:html|css|js|png|jpg|jpeg|svg|ico|webp|txt|webmanifest)$/i.test(file)) cpSync(file,`public/${file}`);
for(const file of ['index.html','access/index.html','admin/index.html','agency/index.html','analytics/cam-view-history.js','deck/index.html','clubamerica/index.html','spurs2026/index.html','hornets/index.html','utah/index.html','allthesmokeOctober/index.html','texasAM/index.html','giro/index.html','crazy-idea/index.html','thumbnailworkshop/index.html']) if(!existsSync(`public/${file}`)) throw new Error(`Missing release file: ${file}`);
// Serve the same deck at both the invitation URL and the original shared link.
mkdirSync('public/i-have-a-crazy-idea', {recursive:true});
cpSync('public/crazy-idea/index.html', 'public/i-have-a-crazy-idea/index.html');
console.log('Static release built; server code and secrets excluded.');

// Additional presentation directories can opt in with a deck.json manifest.
const discovered=[];
for(const dir of readdirSync('public')){
 if(!/^[A-Za-z0-9_-]+$/.test(dir)||!existsSync('public/'+dir+'/deck.json')||!existsSync('public/'+dir+'/index.html'))continue;
 const {title,description}=JSON.parse(readFileSync('public/'+dir+'/deck.json','utf8'));
 if(typeof title==='string')discovered.push({title,description:String(description||''),group:'Inbox',status:'Internal',href:'/'+dir+'/'});
}
writeFileSync('public/admin/discovered.js','export const discovered='+JSON.stringify(discovered)+';');
