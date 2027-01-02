// A binder keeps the same cover regardless of which cards the player has filed.
// Keys are independent of the card renderer, pack names and player inventory.
(() => {
  'use strict';
  const plates=window.WikiBinderPhotos;
  const photos=new Map(window.WikiArticlePhotos.map(p=>[p.path||'atlas/'+p.asset,p]));
  const numbers=new Map(Object.keys(plates).map((key,i)=>[key,String(i+1).padStart(3,'0')]));
  const number=key=>numbers.get(key);
  function photo(key){
    const path=plates[key];
    return photos.has(path)?'assets/jackets/'+(path.startsWith('atlas/prints/')?'':'photo-')+path.split('/').pop().split('.')[0]+'.svg':null;
  }
  function credit(key){
    const p=photos.get(plates[key]);
    const details=document.createElement('details');
    if(!p){details.hidden=true;return details;}
    const {credit,license,url,licenseUrl}=window.OddWorldAtlas.localArt({id:p.id},{photo:p});
    const link=(text,href)=>{
      const a=document.createElement('a');
      a.textContent=text;a.href=href;a.rel='noopener noreferrer';a.target='_blank';return a;
    };
    details.className='jacket-credit';
    const summary=document.createElement('summary');
    summary.textContent='Cover photograph';
    details.append(summary,link(p.name||p.file.replaceAll('_',' '),url),' · '+credit+' · ',link(license,licenseUrl),' · cropped');
    return details;
  }
  window.WikiJackets={photo,number,credit};
})();
