const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {readFileSync}=require('node:fs');

test('only adjacent inverse Wrong Backs get a spacewalk and each pin keeps its selection',()=>{
  const document={createElement:()=>({
    children:[],append(...nodes){this.children.push(...nodes);},setAttribute(k,v){this[k]=v;}
  })};
  const window={
    ODD_CARDS:[],WikiEditions:{full:[],names:[],illustrators:[]},
    OddBinder:{cardFace:()=>document.createElement('div')},WikiPrintTreatment:()=>null
  };
  for(const file of ['print-editions.js','inspect-card.js']){
    vm.runInNewContext(readFileSync(__dirname+'/../games/odd-atlas/'+file,'utf8'),{window,document},{filename:file});
  }
  const earth={subject:'q2',finish:'Full Art',grade:123,serial:'a'.repeat(20)+'zwrongback'};
  const moon={...earth,subject:'q405',serial:'b'.repeat(20)+'zwrongback'};
  const plain={...moon,serial:'c'.repeat(20)};
  for(const [copies,expected] of [
    [[earth,moon],1],[[moon,earth],1],[[earth,plain,moon],0],[[moon,moon],0],
    [[moon,{...earth,finish:'Standard'}],0]
  ]){
    const selected=[];
    const [,row]=window.WikiInspectCard.showcase(copies,c=>selected.push(c)).children;
    const orbits=row.children.flatMap(pin=>pin.children[0].children).filter(e=>e.className==='wi-orbit');
    assert.equal(orbits.length,expected);
    for(const orbit of orbits)assert.equal(orbit['aria-hidden'],'true');
    for(const pin of row.children)pin.onclick();
    assert.deepEqual(selected,copies);
  }
});
