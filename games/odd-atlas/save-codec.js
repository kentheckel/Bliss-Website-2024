// Shared by the browser and the exchange. Never use a catalog position as
// identity. Only references within this one ordered snapshot use offsets.
(() => {
  'use strict';
  const finishes=['Standard','Holographic','Illustrator','Archive','Full Art'];
  const fields=new Set([...finishes,"prints","serials","purchased"]);
  const object=x=>x!==null && typeof x==='object' && !Array.isArray(x);
  const safe=k=>typeof k==='string' && !['__proto__','prototype','constructor'].includes(k);
  const validSerial=s=>typeof s==='string' && /^[a-z0-9]{12,36}$/.test(s);
  function check(ok){if(!ok)throw new Error('Invalid WikiTCG print record');}

  // A finish group is the finish index, optional purchased count, then
  // pairs of four base-36 grade digits and the exact variable-length serial.
  // The purchased tail, including zero, and copy order are significant.
  function pack(id,c,refs){
    check(safe(id) && /^[a-z0-9][a-z0-9-]{0,63}$/.test(id) && object(c));
    const row=[id];
    const complete=Object.keys(c).every(key=>fields.has(key)) && object(c.prints) && object(c.serials) &&
      [c.prints,c.serials,c.purchased??{}].every(map=>object(map) && Object.keys(map).every(f=>finishes.includes(f))) &&
      finishes.every(f=>Array.isArray(c.prints[f]) && Array.isArray(c.serials[f]) ?
        c.prints[f].length===c[f] && c.serials[f].length===c[f] :
        c[f]===0 && c.prints[f]===undefined && c.serials[f]===undefined && c.purchased?.[f]===undefined);
    // Some v1–8 saves contain more counters than physical prints. Store
    // those verbatim, without allocating space proportional to the count.
    if(!complete || (c.purchased && !Object.keys(c.purchased).length) || !Object.keys(c.prints).length)return [id,c];
    for(const [i,f] of finishes.entries()){
      if(!c.prints[f])continue;
      check(c[f]<2 || new Set(c.serials[f]).size===c[f]);
      const purchased=c.purchased?.[f];
      check(purchased===undefined || (Number.isSafeInteger(purchased) && purchased>=0 && purchased<=c[f]));
      const copies=c.prints[f].map((grade,j)=>{
        const serial=c.serials[f][j];
        check(Number.isInteger(grade) && grade>=0 && grade<1000000 && validSerial(serial));
        refs.set(serial,{id,index:refs.next++});
        return grade.toString(36).padStart(4,'0')+serial;
      });
      row.push(i+String(purchased??'')+':'+copies.join('.'));
    }
    return row;
  }

  function legacyHolding(c){
    const count=n=>Number.isSafeInteger(n)&&n>=0;
    check(count(c.Standard) && count(c.Holographic));
    for(const key of ['prints','serials','purchased']){
      if(c[key]!==undefined)check(object(c[key]) && Object.keys(c[key]).every(f=>finishes.includes(f)));
    }
    for(const f of finishes){
      const grades=c.prints?.[f]??[], ids=c.serials?.[f];
      check(count(c[f]??0) && Array.isArray(grades) && grades.length<=(c[f]??0) && grades.every(n=>count(n)&&n<1000000));
      if(ids!==undefined)check(Array.isArray(ids) && ids.length===grades.length && ids.every(validSerial) && new Set(ids).size===ids.length);
      const purchased=c.purchased?.[f];
      if(purchased!==undefined)check(count(purchased) && purchased<=grades.length);
    }
    return c;
  }

  function unpack(row,refs){
    check(Array.isArray(row) && row.length>=2 && row.length<=6 && safe(row[0]) && /^[a-z0-9][a-z0-9-]{0,63}$/.test(row[0]));
    if(row.length===2 && object(row[1]))return legacyHolding(row[1]);
    const c={Standard:0,Holographic:0,Illustrator:0,Archive:0,'Full Art':0,prints:{},serials:{}};
    for(const group of row.slice(1)){
      check(typeof group==='string' && /^[0-4](?:0|[1-9]\d*)?:/.test(group));
      const f=finishes[group[0]], start=group.indexOf(':');
      check(!c.prints[f]);
      const grades=c.prints[f]=[], serials=c.serials[f]=[];
      if(start+1<group.length)for(const copy of group.slice(start+1).split('.')){
        const serial=copy.slice(4), grade=parseInt(copy.slice(0,4),36);
        check(/^[a-z0-9]{4}/.test(copy) && grade<1000000 && validSerial(serial));
        grades.push(grade);
        serials.push(serial);
        refs.push({id:row[0],serial});
      }
      check(serials.length<2 || new Set(serials).size===serials.length);
      c[f]=grades.length;
      if(start>1){
        const purchased=Number(group.slice(1,start));
        check(Number.isSafeInteger(purchased) && purchased<=grades.length);
        (c.purchased??={})[f]=purchased;
      }
    }
    return c;
  }

  function mapStory(story,reference,page){
    check(object(story));
    const out={...story};
    if(Array.isArray(story.myPackPrints))out.myPackPrints=story.myPackPrints.map(reference);
    if(object(story.binderFiles)){
      const files=out.binderFiles={...story.binderFiles};
      if(Array.isArray(files.loose))files.loose=files.loose.map(reference);
      if(object(files.books))files.books=Object.fromEntries(Object.entries(files.books).map(([k,v])=>{
        check(safe(k));
        return [k,page(v)];
      }));
    }
    return out;
  }

  function encode(state){
    if(state.version!==10)return state;
    const refs=new Map();
    refs.next=0;
    const rows=Object.entries(state.collection).map(([id,c])=>pack(id,c,refs));
    // Previously sold copies can still be in myPackPrints. Keep their
    // literal serials. A substitute in a binder also needs its slot ID.
    const reference=s=>{check(typeof s==='string');return refs.get(s)?.index??s;};
    const story=mapStory(state.story,reference,book=>{
      check(object(book));
      return Object.entries(book).map(([id,s])=>{
        const r=refs.get(s);
        return r?.id===id ? r.index : [id,reference(s)];
      });
    });
    return {...state,collection:{rows},story};
  }

  function decode(state){
    if(state.version!==10)return state;
    // The exchange also consumes these bytes. Require a complete game
    // envelope there, even when it has no catalog loaded for a full parse.
    const count=n=>Number.isSafeInteger(n) && n>=0;
    check(count(state.packsOpened) && typeof state.sound==='boolean' && (state.pending===null || object(state.pending)));
    check(object(state.wallet) && count(state.wallet.cents) && Array.isArray(state.wallet.storyPaid) && object(state.wallet.daily));
    check(object(state.rewards) && object(state.pocket) && object(state.pocket.stock) && Array.isArray(state.pocket.unlocked));
    check(object(state.collection) && Object.keys(state.collection).length===1 && Array.isArray(state.collection.rows));
    const refs=[],collection={};
    for(const row of state.collection.rows){
      const c=unpack(row,refs);
      check(!Object.hasOwn(collection,row[0]));
      collection[row[0]]=c;
    }
    const reference=r=>{
      if(typeof r==='string')return r;
      check(Number.isSafeInteger(r) && r>=0 && r<refs.length);
      return refs[r].serial;
    };
    const story=mapStory(state.story,reference,page=>{
      check(Array.isArray(page));
      const book={};
      for(const entry of page){
        const pair=Array.isArray(entry);
        if(pair)check(entry.length===2);
        const id=pair?entry[0]:refs[entry]?.id;
        check(safe(id) && !Object.hasOwn(book,id));
        book[id]=reference(pair?entry[1]:entry);
      }
      return book;
    });
    return {...state,collection,story};
  }

  // Keep every newly written snapshot readable as a 4.1 MB base64 backup,
  // in the 3M-character store and inside the gateway's JSON request envelope.
  function fits(raw){
    if(raw.length>2_999_900)return false;
    if(raw.length<1_000_000)return true;
    const encoder=new TextEncoder();
    return encoder.encode(raw).length<=3_074_970 && encoder.encode(JSON.stringify(raw)).length<=4_399_000;
  }
  globalThis.OASaveCodec={encode,decode,fits};
})();
