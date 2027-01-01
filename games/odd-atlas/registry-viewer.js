// A registry record can describe a finish without exposing a collector's serial.
window.WikiRegistryViewer = (() => {
  'use strict';
  const catalog = new Map(window.ODD_CARDS.map(card => [card.id,card]));
  function face(copy,compact=true) {
    const {id,finish,grade,serial,suffix,previewEdition} = copy;
    // The press reads its key at character 21. This seed is only for the renderer.
    const seed = serial || (suffix ? '0'.repeat(20)+suffix : undefined);
    const front = OddBinder.cardFace(id,finish,{condition:grade,serial:seed,previewEdition,compact,interactive:false});
    if (!serial) {
      front.querySelectorAll('.nr-fragment,.nr-initials,.nt-serial').forEach(el => el.remove());
      if (front.dataset.treatment?.startsWith('Misprint №')) {
        front.dataset.treatment = 'Misprint';
        for (const label of front.querySelectorAll('.ob-treatment,.ob-finish'))
          label.textContent = label.textContent.replace(/Misprint № \w+/,'Misprint');
      }
    }
    if (compact) {
      front.inert = true;
      front.querySelectorAll('a').forEach(a => a.removeAttribute('href'));
    }
    return front;
  }

  function open(copy,caption) {
    const card = catalog.get(copy.id);
    if (!card) return;
    const front = face(copy,false);
    const model = WikiInspectCard.create(front,{serial:copy.serial,grade:copy.grade});
    if (!copy.serial) model.element.querySelector('.wi-numbered')?.remove();
    const d = document.createElement('dialog');
    d.className = 'registry-viewer';
    d.setAttribute('aria-label','Registry · '+card.title);
    d.innerHTML = `
      <header><div><small></small><h2></h2></div><button type="button" class="wi-close" aria-label="Close preview">×</button></header>
      <div class="wi-stage">
        <div class="wi-surface"><div class="wi-frame"></div></div>
        <p class="wi-edition"></p>
        <div class="wi-tools"><button type="button" class="wi-flip">Flip</button><button type="button" class="wi-spin">Spin</button></div>
        <div class="wi-hint">Drag to turn · Tap to flip</div>
        <div class="wi-credit"></div>
      </div>`;
    const get = selector => d.querySelector(selector);
    get('small').textContent = caption || 'The Registry';
    get('h2').textContent = card.title;
    const edition = copy.label || front.dataset.treatment || card.campaignFinish || copy.finish;
    get('.wi-edition').textContent = edition+(Number.isInteger(copy.grade) ? ' · Float '+(copy.grade/1e6).toFixed(6) : '');
    get('.wi-frame').append(model.element);
    WikiInspectCard.bind(get('.wi-surface'),()=>model);
    get('.wi-flip').onclick = model.flip;
    get('.wi-spin').onclick = model.spin;
    get('.wi-close').onclick = () => d.close();
    d.addEventListener('close',()=>d.remove(),{once:true});
    d.onclick = e => { if (e.target===d) d.close(); };
    const source = get('.wi-credit');
    if (card.campaignFinish || card.campaignCompanion) {
      const credit = OACampaignCollection.creditLine(card);
      if (credit) source.append(credit);
    }
    d.addEventListener('atlas:art-loaded',({detail:{credit,url,license,licenseUrl}})=>{
      const link = (text,href) => href ? Object.assign(document.createElement('a'),
        {href,textContent:text,rel:'noopener noreferrer',target:'_blank'}) : text;
      source.replaceChildren(link(credit,url),' · ',link(license,licenseUrl));
    });
    document.body.append(d);
    d.showModal();
    window.AtlasFeedback?.play('inspect');
    return d;
  }
  return {face,open};
})();
