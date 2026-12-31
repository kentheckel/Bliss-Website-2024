// Local guest preview for the catalog tests. No account writes or proxy.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../games/odd-atlas/',import.meta.url));
const mount='/games/odd-atlas/';
const types={'.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp',
  '.css':'text/css','.js':'text/javascript','.html':'text/html','.webmanifest':'application/manifest+json'};
const port=Number(process.argv[2]||48981);
createServer(async (req,res)=>{
  try {
    const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(path.startsWith('/api/')){
      res.setHeader('content-type','application/json');
      return res.end('{"guest":true}');
    }
    if(path.startsWith(mount)){
      const file=resolve(root,path.slice(mount.length)||'index.html');
      const type=types[extname(file)];
      if(file.startsWith(resolve(root)+sep)&&type){
        const body=await readFile(file);
        res.setHeader('content-type',type);
        return res.end(body);
      }
    }
  }catch{ /* Unavailable local fixture. */ }
  res.statusCode=404;
  res.end();
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+mount));
