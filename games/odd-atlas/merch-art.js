// Apply once, after every retail edition has registered and before any shelf opens.
// Save data retains its original pack IDs. Historical aliases keep their original pools.
(() => {
  'use strict';
  const merch=window.OddMerch, photos=window.WikiPackPhotos;
  const images=new Map(window.WikiArticlePhotos.map(p=>[p.path||'atlas/'+p.asset,p]));
  const photoFor=id=>images.get(photos[id]?.[0]);
  const cover=id=>'assets/packs/photos/'+(photoFor(id)?id:'midnight')+'.svg';
  merch.featuredWrappers=['midnight','merch-flight-hardware','merch-deep-sea-encounters'];
  for(const p of merch.editions){
    p.art=cover(p.id);
    if(window.WikiPortraitCovers.has(p.title))window.WikiPortraitCovers.set(p.title,p.art);
  }
  for(const p of window.ODD_PACKS){
    const edition=merch.canonical(p);
    p.art=edition?.art||cover(p.id);
  }
  window.WikiWrappers={cover,credit(id){
    const photo=photoFor(id);
    if(!photo)return null;
    return {...window.OddWorldAtlas.localArt({id:photo.id},{photo}),name:photo.name||photo.file.replaceAll('_',' ')};
  }};
})();
