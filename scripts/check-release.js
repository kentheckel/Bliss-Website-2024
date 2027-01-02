import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
const directories = ['Documents','Spurs','spurs2026','hornets','utah','allthesmokeOctober','texasAM','giro','Videos','YouTube','agency','analytics','aspensnowmass','audio','clubamerica','data','facebook','games','gmail','images','js','lewishamilton','logos','lukadoncic','lukaslovenia','parisvsslovenia','pitch','access','admin','services','photos','deck','crazy-idea','thumbnailworkshop','podiumaudiobooks'];
rmSync('public',{ recursive:true,force:true }); mkdirSync('public');
// Keep retired wrappers available for version history, off the public site.
const retired = /^games\/odd-atlas\/(?:assets\/packs\/(?!photos(?:\/|$))|campaign-art\/wrapper-\d+\.svg$)/;
const filter = source => !retired.test(source.replaceAll('\\','/')) && !source.split('/').some(p => p.startsWith('.')) && !/\.(?:psd|zip|py|md|cjs|sh|map)$/i.test(source);
for (const dir of directories) if(existsSync(dir)) cpSync(dir,`public/${dir}`,{recursive:true,filter});
for(const file of readdirSync('.')) if(/\.(?:html|css|js|png|jpg|jpeg|svg|ico|webp|txt|webmanifest)$/i.test(file)) cpSync(file,`public/${file}`);
for(const file of ['index.html','access/index.html','admin/index.html','agency/index.html','analytics/cam-view-history.js','deck/index.html','clubamerica/index.html','spurs2026/index.html','hornets/index.html','utah/index.html','allthesmokeOctober/index.html','texasAM/index.html','giro/index.html','crazy-idea/index.html','thumbnailworkshop/index.html','podiumaudiobooks/index.html']) if(!existsSync(`public/${file}`)) throw new Error(`Missing release file: ${file}`);
// Serve the same deck at both the invitation URL and the original shared link.
mkdirSync('public/i-have-a-crazy-idea', {recursive:true});
cpSync('public/crazy-idea/index.html', 'public/i-have-a-crazy-idea/index.html');
console.log('Static release built; server code and secrets excluded.');

await import('./atlas-release.mjs');
