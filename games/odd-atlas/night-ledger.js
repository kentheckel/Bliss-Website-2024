// One entry per subject and Full Art stamp. Ask the public registry only
// when the book is opened. Never substitute a catalog guess for a sale.
(() => {
  'use strict';
  const node=(tag,text)=>{
    const n=document.createElement(tag);
    if(text!=null)n.textContent=text;
    return n;
  };
  const number=n=>Number.isSafeInteger(n)&&n>=0;
  function valid(d){
    return d&&[d.known,d.listed,d.sales,d.auctions].every(number)&&d.known>=d.listed+d.auctions&&
      (d.listed?number(d.lowest)&&d.lowest>0:d.lowest===null)&&
      (d.sales?number(d.last?.price)&&d.last.price>0&&Number.isFinite(Date.parse(d.last.date)):d.last===null);
  }
  function add(host,c){
    const subject=c.subject||c.id,stamp=window.WikiSpecialPrints?.edition(c.serial);
    if(!stamp?.night||c.finish!=='Full Art'||!subject)return;
    const book=node('details'),tab=node('summary','Owl’s ledger'),page=node('div');
    book.className='owl-ledger';
    page.setAttribute('role','status');
    book.append(tab,page);host.append(book);
    let request=0;
    async function read(){
      const ticket=++request;
      page.textContent='Checking the register…';
      try{
        const params=new URLSearchParams({op:'owlLedger',subject,edition:stamp.key});
        const res=await fetch('/api/odd-market?'+params,{cache:'no-store',signal:AbortSignal.timeout(10000)});
        const d=res.ok&&await res.json();
        if(ticket!==request)return;
        if(!valid(d))throw Error('Incomplete ledger');
        const cash=OddExchange.cash,table=node('dl');
        const row=(a,b)=>table.append(node('dt',a),node('dd',String(b)));
        row('Recorded copies',d.known);
        row('Listed for sale',d.listed);
        if(d.listed)row('Lowest ask',cash(d.lowest));
        row('At auction',d.auctions);
        row('Completed sales',d.sales);
        if(d.last){
          row('Last paid',cash(d.last.price));
          row(d.last.dealer?'Dealer trade':'Collector sale',new Date(d.last.date).toLocaleDateString(undefined,
            {month:'short',day:'numeric',year:'numeric'}));
        }
        const card=ODD_CARDS.find(x=>x.id===subject);
        const guide=card&&Number.isInteger(c.grade)&&window.WikiCollectionValue?.estimate(card,c.finish,c.grade,c.serial,null);
        page.replaceChildren(node('strong',stamp.name),table);
        if(!d.sales)page.append(node('b','No one has bought this edition on the market yet.'));
        if(guide)page.append(node('p','Catalog estimate for this float · '+cash(guide.center)));
        page.append(node('small','Counts synced collections and the market once per serial. Offline copies may be missing. Only completed market trades count as sales.'));
      }catch{
        if(ticket!==request)return;
        const retry=node('button','Try again');retry.type='button';retry.onclick=read;
        page.replaceChildren(node('span','The ledger is unavailable. '),retry);
      }
    }
    book.addEventListener('toggle',()=>{if(book.open)read();else request++;});
  }
  window.WikiOwlLedger={add};
})();
