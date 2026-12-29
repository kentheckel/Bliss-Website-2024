// One price guide for My Cards and the listing form. Values are game cents.
(() => {
  'use strict';
  const books = new WeakMap();
  const month = 30 * 86400000;
  const clamp = n => Math.max(1, Math.min(10000000, Math.round(n)));
  const wear = grade => Number.isInteger(grade) ? 1.2 - .4 * Math.max(0, Math.min(1, grade/1000000)) : 1;
  const edition = (id, finish, grade, serial) => window.WikiPrintTreatment(id,finish,grade,serial) || finish;

  // A market refresh replaces the whole snapshot. Index its rows once, and
  // resolve treatments only for subjects and finishes the collector looks at.
  function marketRows(data, id, finish) {
    let index = books.get(data);
    if (!index) {
      index = new Map();
      for (const field of ['sales','listings']) {
        if (!Array.isArray(data[field])) continue;
        for (const row of data[field]) {
          const key = row.subject + '/' + row.finish;
          if (!index.has(key)) index.set(key, {sales:[], listings:[]});
          index.get(key)[field].push(row);
        }
      }
      books.set(data,index);
    }
    return index.get(id + '/' + finish);
  }

  function comparables(rows, name) {
    if (!rows) return;
    if (!rows.editions) {
      rows.editions = new Map();
      const group = row => {
        const key = edition(row.subject,row.finish,row.grade,row.serial);
        if (!rows.editions.has(key)) rows.editions.set(key,{sales:[], listings:[]});
        return rows.editions.get(key);
      };
      const now = Date.now();
      for (const sale of rows.sales) {
        const age = now - Date.parse(sale.sold_at);
        if (sale.price > 0 && age >= 0 && age <= month) {
          group(sale).sales.push({sale, unit:sale.price / wear(sale.grade), weight:1 - age/(2*month)});
        }
      }
      for (const listing of rows.listings) group(listing).listings.push(listing);
      // Normalizing for wear first makes the weighted median reusable across copies.
      for (const group of rows.editions.values()) {
        const sorted = group.sales.sort((a,b) => a.unit - b.unit);
        let remaining = sorted.reduce((sum,x) => sum + x.weight,0)/2;
        group.median = sorted.find(x => (remaining -= x.weight) <= 0)?.sale;
      }
    }
    return rows.editions.get(name);
  }

  function estimate(card, finish, grade, serial, data = window.WikiMarket?.cachedBook?.()) {
    const catalog = window.OddExchange.price(card,finish);
    if (!catalog) return null;
    const name = edition(card.id,finish,grade,serial);
    const group = data && comparables(marketRows(data,card.id,finish),name);
    const count = group?.sales.length || 0;
    const peers = group?.listings.filter(x => x.serial !== serial) || [];
    let center, basis, source;
    if (count) {
      source = 'sales';
      center = group.median.price * wear(grade) / wear(group.median.grade);
      basis = count+' comparable sale'+(count===1?'':'s')+' in 30 days, adjusted for float. Newer trades carry more weight.';
    } else {
      center = catalog * wear(grade) * (name !== finish ? 1.5 : 1);
      const competing = peers.filter(x => !x.mine && x.ask > 0);
      const prefix = Array.isArray(data?.sales) ? 'No comparable sale in 30 days. ' : '';
      if (competing.length) {
        source = 'ask';
        const lowest = competing.reduce((low,x) => Math.min(low,x.ask * wear(grade) / wear(x.grade)),Infinity);
        center = Math.sqrt(center * lowest);
        basis = prefix+'Estimate blends catalog rarity, finish and float with the lowest competing ask.';
      } else {
        source = 'catalog';
        basis = prefix+'Estimate uses catalog rarity, finish and float.';
        if (Array.isArray(data?.listings) && !peers.length) basis += ' Yours would be the only listed copy of this edition. The wider range leaves room to test a premium.';
      }
    }
    const uncertain = count < 3;
    return {center:clamp(center), low:clamp(center*(uncertain ? .7 : .9)),
      high:clamp(center*(!count && !peers.length ? 2 : uncertain ? 1.4 : 1.1)), basis, source, count};
  }

  window.WikiCollectionValue = {estimate};
})();
