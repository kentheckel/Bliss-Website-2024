import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { accessDecision } from '../server/access.js';
import handler from '../api/session.js';
import oddAtlas from '../api/odd-atlas.js';
import thumbnailCollection from '../api/thumbnailworkshop-collection.js';
const root = path.resolve('public');
const types = {'.webmanifest':'application/manifest+json','.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg','.jpeg':'image/jpeg','.ico':'image/x-icon','.pdf':'application/pdf','.mp3':'audio/mpeg','.mp4':'video/mp4','.webp':'image/webp','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf'};
// Mirror the exact-path redirects Vercel applies from vercel.json so local and production match.
const redirects = JSON.parse(await readFile('vercel.json','utf8')).redirects || [];
http.createServer(async(req,res)=>{
  try {
    const url = new URL(req.url,'http://'+req.headers.host);
    res.setHeader('Cache-Control',url.pathname.startsWith('/deck/assets/')?'private, max-age=86400, stale-while-revalidate=604800':'private, no-store');
    const decision = accessDecision(url.pathname,req.headers.cookie);
    if(decision==='deny'){res.writeHead(404);return res.end('Not found');}
    if(decision==='login'||decision==='spurs-login'){res.writeHead(307,{Location:(decision==='spurs-login'?'/access/spurs.html':'/access/')+'?next='+encodeURIComponent(url.pathname+url.search)});return res.end();}
    if (['/thumbnailworkshop/api/collection', '/api/thumbnailworkshop-collection'].includes(url.pathname)) {
      return await thumbnailCollection(req, res);
    }
    if(url.pathname==='/api/session'||url.pathname==='/api/odd-atlas'){
      const isGame=url.pathname==='/api/odd-atlas';
      req.query=Object.fromEntries(url.searchParams);
      let body='';for await (const chunk of req){body+=chunk;if(body.length>(isGame?1600000:2048)){res.writeHead(413);return res.end();}}
      try{req.body=body?JSON.parse(body):null;}catch{res.writeHead(400);return res.end();}
      req.headers['x-forwarded-proto']='http';
      res.status=code=>{res.statusCode=code;return res;};res.json=obj=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(obj));};
      res.send=text=>res.end(text);
      res.redirect=(status,location)=>{res.writeHead(status,{Location:location});res.end();};
      return await (isGame?oddAtlas:handler)(req,res);
    }
    const redirect=redirects.find(r=>r.source===url.pathname);
    if(redirect){res.writeHead(redirect.permanent?308:307,{Location:redirect.destination+url.search});return res.end();}
    let file=path.resolve(root,'.'+decodeURIComponent(url.pathname));
    if(!file.startsWith(root+path.sep)&&file!==root){res.writeHead(404);return res.end();}
    if((await stat(file)).isDirectory())file=path.join(file,'index.html');
    res.setHeader('Content-Type',types[path.extname(file).toLowerCase()]||'application/octet-stream');res.end(await readFile(file));
  }catch{res.writeHead(404);res.end('Not found');}
}).listen(Number(process.env.PORT||5188),'127.0.0.1',()=>console.log('ASFC preview: http://127.0.0.1:'+(process.env.PORT||5188)));
