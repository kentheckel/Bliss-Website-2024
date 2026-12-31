// Offline, transient game instance. No account bootstrap, browser or network.
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const root=new URL('../games/odd-atlas/',import.meta.url);
export const read=file=>readFileSync(new URL(file,root),'utf8');
export const storageKey='odd-atlas.collection.v1';
export function loadAtlas(storage=new Map(), {skip=[],extra=[]}={}){
  const sandbox=vm.createContext({
    crypto:globalThis.crypto, console, structuredClone, TextEncoder, TextDecoder, atob, btoa,
    localStorage:{getItem:key=>storage.get(key)??null, setItem:(key,value)=>storage.set(key,value), removeItem:key=>storage.delete(key)},
    navigator:{locks:{request:async (_key, action)=>action()}},
    addEventListener(){}
  });
  sandbox.window=sandbox;
  const run=file=>vm.runInContext(read(file),sandbox,{filename:file});
  for(const [,file] of read('index.html').matchAll(/data-game="([^"]+)"/g)){
    if(!skip.includes(file))run(file);
    if(file==='engine.js')break;
  }
  for(const file of extra)run(file);
  return sandbox;
}
