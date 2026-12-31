(() => {
  'use strict';
  const money = cents => window.OddExchange.cash(cents);
  const salesByBook = new WeakMap();
  const livePrices = new WeakMap();
  window.addEventListener('atlas:market',event=>{
    for(const row of document.querySelectorAll('.mc-prices'))livePrices.get(row)?.(event.detail);
  });
  let subjectKeys;
  function subjectKey(id) {
    if (!subjectKeys) subjectKeys = new Map(window.ODD_CARDS.map(c => [c.id,window.OACampaignCollection.subjectKey(c)]));
    return subjectKeys.get(id) || id;
  }
  const day = new Intl.DateTimeFormat(undefined, {month:'short', day:'numeric', year:'numeric'});
  const moment = new Intl.DateTimeFormat(undefined, {dateStyle:'medium', timeStyle:'short'});
  const timestamp = sale => Date.parse(sale.sold_at || '');
  const edition = s => [...new Set([s.finish, window.WikiPrintTreatment(s.subject, s.finish, s.grade, s.serial)].filter(Boolean))].join(' · ');
  function el(tag, text, cls) {
    const n = document.createElement(tag);
    if (text != null) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  }
  function salesFor(data, subject) {
    if (!Array.isArray(data.sales)) throw Error('Sales history is unavailable.');
    let bySubject = salesByBook.get(data);
    if (!bySubject) {
      bySubject = new Map();
      for (const sale of data.sales) {
        const key = subjectKey(sale.subject);
        if (!bySubject.has(key)) bySubject.set(key, []);
        bySubject.get(key).push(sale);
      }
      for (const rows of bySubject.values()) rows.sort((a,b) =>
        (timestamp(b) || 0) - (timestamp(a) || 0) || b.id - a.id);
      salesByBook.set(data, bySubject);
    }
    return bySubject.get(subjectKey(subject)) || [];
  }
  function svg(tag, attrs, text) {
    const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attrs)) n.setAttribute(key, value);
    if (text != null) n.textContent = text;
    return n;
  }
  function chart(rows) {
    const points = rows.filter(s => Number.isFinite(timestamp(s))).reverse();
    if (!points.length) return el('p', 'These sales have no recorded dates.');
    const fig = el('figure', null, 'mh-chart');
    fig.append(el('figcaption', 'Sale price over time'));
    const plot = svg('svg', {viewBox:'0 0 480 140', role:'img', 'aria-label':'Sale prices by date. Exact prices appear in the table below.'});
    const start = timestamp(points[0]), end = timestamp(points.at(-1));
    const high = points.reduce((n,s) => Math.max(n,s.price), 1);
    const x = s => end === start ? 262 : 76 + 390 * (timestamp(s) - start) / (end - start);
    const y = s => 109 - 94 * s.price / high;
    for (const [price, height] of [[high,15], [0,109]]) {
      plot.append(svg('line', {x1:76, x2:466, y1:height, y2:height, class:'mh-grid'}),
        svg('text', {x:68, y:height + 4, 'text-anchor':'end'}, money(price)));
    }
    plot.append(svg('text', {x:start === end ? 262 : 76, y:134, 'text-anchor':start === end ? 'middle' : 'start'}, day.format(start)));
    if (end !== start) plot.append(svg('text', {x:466, y:134, 'text-anchor':'end'}, day.format(end)));
    if (points.length > 1) plot.append(svg('polyline', {points:points.map(s => x(s).toFixed(2)+','+y(s).toFixed(2)).join(' '), class:'mh-trend'}));
    for (const s of points) {
      const dot = svg('circle', {cx:x(s), cy:y(s), r:3.4});
      dot.append(svg('title', {}, moment.format(timestamp(s))+' · '+edition(s)+' · '+money(s.price)));
      plot.append(dot);
    }
    fig.append(plot);
    return fig;
  }
  function history(card, serial, trigger, onData) {
    const dialog = el('dialog', null, 'mh-dialog');
    dialog.setAttribute('aria-label', card.title+' sales history');
    const header = el('header'), title = el('div');
    title.append(el('small', 'Marketplace sales'), el('h2', card.title));
    const close = el('button', 'Close');
    close.type = 'button';
    close.onclick = () => dialog.close();
    header.append(title, close);
    const body = el('section', 'Loading sales…', 'mh-body');
    dialog.append(header, body);
    document.body.append(dialog);
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (trigger.isConnected) trigger.focus({preventScroll:true});
    }, {once:true});
    dialog.showModal();
    async function load() {
      body.replaceChildren(el('p', 'Loading sales…'));
      try {
        const data = await window.WikiMarket.book();
        if (!dialog.open) return;
        const all = salesFor(data, card.id);
        onData(data);
        body.replaceChildren();
        if (!all.length) {
          body.append(el('h3', 'No sales yet'), el('p', 'The first completed sale of '+card.title+' will appear here.'));
          return;
        }
        const filter = el('select');
        filter.add(new Option('All editions', ''));
        for (const name of [...new Set(all.map(edition))].sort()) filter.add(new Option(name, name));
        const label = el('label', 'Edition'); label.append(filter);
        if (serial) {
          const count = all.filter(s => s.serial === serial).length;
          body.append(el('p', count ? 'This print has sold '+count+(count === 1 ? ' time.' : ' times.') : 'This exact print has no recorded sales.', 'mh-print'));
        }
        const results = el('div');
        if (filter.options.length > 2) body.append(label);
        body.append(results);
        function draw() {
          const rows = filter.value ? all.filter(s => edition(s) === filter.value) : all;
          const table = el('table'), caption = el('caption', rows.length+(rows.length === 1 ? ' completed sale' : ' completed sales'));
          table.append(caption);
          const headings = table.createTHead().insertRow();
          for (const heading of ['Sold', 'Edition / float', 'Price']) {
            const th = el('th', heading); th.scope = 'col'; headings.append(th);
          }
          const list = table.createTBody(), more = el('button', 'Show more sales');
          more.type = 'button';
          let offset = 0;
          function next() {
            for (const sale of rows.slice(offset, offset+40)) {
              const tr = list.insertRow(), date = timestamp(sale);
              const when = tr.insertCell(), print = tr.insertCell();
              when.append(el('span', Number.isFinite(date) ? moment.format(date) : 'Date unavailable'));
              if (sale.game_trade) when.append(el('small', 'Game dealer'));
              print.append(el('span', edition(sale)));
              if (Number.isInteger(sale.grade)) print.append(el('small', (sale.grade/1e6).toFixed(6)));
              if (serial && sale.serial === serial) print.append(el('b', 'This print', 'mh-match'));
              tr.insertCell().textContent = money(sale.price);
              offset++;
            }
            more.hidden = offset >= rows.length;
          }
          more.onclick = next;
          next();
          results.replaceChildren(chart(rows), table, more);
        }
        filter.onchange = draw;
        draw();
      } catch {
        if (!dialog.open) return;
        const retry = el('button', 'Try again'); retry.type='button'; retry.onclick=load;
        body.replaceChildren(el('p', 'Sales history is unavailable right now.'), retry);
      }
    }
    load();
  }
  function prices(card, finish, serial, copy) {
    const row = el('div', null, 'mh-prices');
    const offer = el('span'), rate = el('strong', '…');
    offer.title = 'Shop buyback rate for eligible extra copies in this finish';
    const buyback=el('small','Buyback');
    offer.append(buyback, rate);
    const trigger = el('button'), last = el('strong', '…');
    trigger.type = 'button'; trigger.setAttribute('aria-haspopup','dialog');
    trigger.setAttribute('aria-label', 'Last sold and sales history for '+card.title);
    trigger.append(el('small', copy ? 'Last sold ↗︎' : 'Last sold ↗'), last);
    row.append(offer,trigger);
    // The last sale may be for a different edition. Only the estimate uses
    // this exact finish, treatment and condition.
    const quote = copy && el('span', null, 'mc-market');
    const amount = el('strong'), source = el('small',null,'mc-basis');
    if (copy) {
      row.classList.add('mc-prices');
      quote.append(el('small','Market est.'),amount,source);
      row.insertBefore(quote,offer);
      if (copy.compact) {
        trigger.replaceChildren(...quote.childNodes);
        trigger.classList.add('mc-market');
        trigger.setAttribute('aria-label', 'Market estimate and sales history for '+card.title);
        quote.replaceWith(trigger);
      }
    }
    function show(data) {
      const value = window.WikiMarket.unit(card,finish);
      buyback.textContent='Buyback';
      rate.textContent = value ? money(value) : 'No buyback';
      if (copy) {
        const guide = window.WikiCollectionValue.estimate(card,finish,copy.grade,serial,data);
        const market = copy.compact ? trigger : quote;
        amount.textContent = guide ? money(guide.center) : 'Protected';
        source.textContent = !guide ? 'Off market' : guide.source === 'sales'
          ? guide.count+' sale'+(guide.count===1?'':'s')+' · 30d' : guide.source === 'ask' ? 'Catalog + ask' : 'Catalog';
        market.title = guide?.basis || 'This printing cannot be traded.';
        if (copy.explain) copy.explain.textContent = guide
          ? money(guide.low)+' – '+money(guide.high)+' · '+guide.basis : market.title;
      }
      if (!Array.isArray(data?.sales)) {last.textContent = 'Unavailable';return;}
      const sale = salesFor(data,card.id)[0];
      last.textContent = sale ? money(sale.price) : copy ? 'No sales' : 'No sales yet';
      const detail = sale ? edition(sale)+' · '+(sale.sold_at ? moment.format(timestamp(sale)) : 'Date unavailable') : 'View sales across all editions';
      if (!copy?.compact) trigger.title = detail;
    }
    trigger.onclick = () => history(card,serial,trigger,show);
    if (copy) {
      livePrices.set(row,show);
      show(window.WikiMarket.cachedBook());
    }
    window.WikiMarket.book(true).then(show).catch(() => {
      // Local pricing still works without a live book. Label the estimate,
      // since a lower listing can reduce it before checkout.
      const unit=window.WikiMarket.unit(card,finish);
      buyback.textContent=unit?'Est. buyback':'Buyback';
      rate.textContent=unit?money(unit):'No buyback';
      last.textContent='Unavailable';
    });
    return row;
  }
  window.WikiMarketHistory = {prices};
})();
