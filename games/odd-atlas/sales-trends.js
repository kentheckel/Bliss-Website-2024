(() => {
  'use strict';
  const periods = {
    all:'All time', today:'Today', yesterday:'Yesterday',
    thisWeek:'This week', lastWeek:'Last week', thisMonth:'This month', lastMonth:'Last month',
    thisYear:'This year', lastYear:'Last year', day:'Last 24 hours', week:'Last 7 days', month:'Last 30 days'
  };
  const day = 86400000;
  // Calendar boundaries use the player's local clock, including 23/25-hour days.
  // Keep the existing rolling periods distinct from calendar weeks and months.
  function ranges(now) {
    const date = new Date(now), y = date.getFullYear(), m = date.getMonth(), d = date.getDate();
    const today = +new Date(y,m,d), monday = d - (date.getDay()+6)%7;
    const week = +new Date(y,m,monday), month = +new Date(y,m,1), year = +new Date(y,0,1);
    return {
      all:[0,Infinity], today:[today,now+1], yesterday:[+new Date(y,m,d-1),today],
      thisWeek:[week,now+1], lastWeek:[+new Date(y,m,monday-7),week],
      thisMonth:[month,now+1], lastMonth:[+new Date(y,m-1,1),month],
      thisYear:[year,now+1], lastYear:[+new Date(y-1,0,1),year],
      day:[now-day,now+1], week:[now-7*day,now+1], month:[now-30*day,now+1]
    };
  }

  // Rows already match the seller, search, buyer and any other non-date filters.
  function summarize(rows, period, now=Date.now()) {
    const bounds = ranges(now), [start,end] = bounds[period];
    const quick = {today:0,thisWeek:0,thisMonth:0}, selected = [];
    let sum = 0, first = Infinity;
    for (const row of rows) {
      const {time,sale} = row;
      if (time <= now) {
        if (time >= bounds.today[0]) quick.today += sale.price;
        if (time >= bounds.thisWeek[0]) quick.thisWeek += sale.price;
        if (time >= bounds.thisMonth[0]) quick.thisMonth += sale.price;
      }
      if (time < start || time >= end) continue;
      selected.push(row);
      sum += sale.price;
      if (time) first = Math.min(first,time);
    }
    return {selected,sum,quick,period,start:start||first,end:Math.min(now+1,end)};
  }

  const clock = new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit'});
  const date = new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric'});
  const month = new Intl.DateTimeFormat(undefined,{month:'short',year:'numeric'});
  const localDay = d => Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/day;

  // Keep the plot small enough to tap. Align bins with local calendar units,
  // retaining empty intervals so a quiet day doesn't disappear from the chart.
  function buckets({selected,period,start,end}) {
    if (!(start < end)) return [];
    const a = new Date(start), b = new Date(end-1);
    const y = a.getFullYear(), m = a.getMonth(), d = a.getDate();
    const days = localDay(b)-localDay(a)+1, months = 12*(b.getFullYear()-y)+b.getMonth()-m+1;
    let edge, format, interval;
    if (period === 'day' || days === 1) {
      // The rolling window includes both its start and the sale at "now".
      edge = period === 'day' ? i => i===8 ? end : start+i*3*3600000 : i => +new Date(y,m,d,i*3);
      format = clock;
      interval = '3-hour totals';
    } else if (days <= 62) {
      const step = Math.ceil(days/11);
      edge = i => +new Date(y,m,d+i*step);
      format = date;
      interval = step===1 ? 'Daily totals' : step+'-day totals';
    } else {
      const step = Math.ceil(months/12);
      edge = i => +new Date(y,m+i*step,1);
      format = month;
      interval = step===1 ? 'Monthly totals' : step+'-month totals';
    }
    const bins = [];
    for (let i=0; edge(i)<end; i++) {
      const from = Math.max(start,edge(i)), until = Math.min(end,edge(i+1));
      if (from >= until) continue;
      const first = format.format(from), last = format.format(until-1);
      const label = first === last ? first : first+' – '+last;
      const rolling = period === 'day';
      bins.push({from,until,interval,first:rolling?date.format(from):first,last:rolling?date.format(until-1):last,
        label:rolling?date.format(from)+' · '+label:label,earned:0,count:0});
    }
    for (const {time,sale} of selected) {
      const bin = bins.find(bin => time >= bin.from && time < bin.until);
      if (!bin) continue;
      bin.count++;
      bin.earned += sale.price;
    }
    return bins;
  }

  function chart(summary, state) {
    const bins = buckets(summary);
    if (!bins.length) return null;
    const cash = window.OddExchange.cash;
    function el(tag,cls,text) {
      const n = document.createElement(tag);
      n.className = cls;
      if (text != null) n.textContent = text;
      return n;
    }
    const box = el('div','mx-trend'), head = el('div','mx-trend-head');
    const switcher = el('div','mx-trend-switch'), scale = el('span','mx-trend-scale');
    const plot = el('div','mx-trend-plot'), axis = el('div','mx-trend-axis');
    const readout = el('div','mx-trend-value');
    readout.setAttribute('role','status');
    plot.setAttribute('role','group');
    const values = bin => cash(bin.earned)+' · '+bin.count.toLocaleString()+' sold';
    function inspect(i) {
      const bin = bins[i];
      for (const [j,bar] of [...plot.children].entries()) bar.setAttribute('aria-pressed',String(i===j));
      readout.replaceChildren(el('span','',bin.label),el('b','',values(bin)));
    }
    function draw() {
      const metric = state.metric;
      const max = Math.max(...bins.map(bin => bin[metric]));
      scale.textContent = 'Peak '+(metric === 'earned' ? cash(max) : max.toLocaleString()+' sold');
      plot.setAttribute('aria-label',metric === 'earned'?'Earnings over time':'Cards sold over time');
      for (const control of switcher.children) control.setAttribute('aria-pressed',String(control.value===metric));
      bins.forEach((bin,i) => {
        const fill = plot.children[i].firstChild;
        fill.style.height = 100*bin[metric]/(max||1)+'%';
        fill.hidden = !bin[metric];
      });
      inspect(bins.findIndex(bin => bin[metric]===max));
    }
    for (const [key,label] of [['earned','Earnings'],['count','Cards sold']]) {
      const button = el('button','',label);
      button.type = 'button';
      button.value = key;
      button.onclick = () => {state.metric=key; draw();};
      switcher.append(button);
    }
    bins.forEach((bin,i) => {
      const bar = el('button','mx-trend-bar');
      bar.type = 'button';
      bar.setAttribute('aria-label',bin.label+', '+values(bin));
      bar.append(el('span','mx-trend-fill'));
      bar.onfocus = bar.onclick = () => inspect(i);
      bar.onpointerenter = event => {if (event.pointerType==='mouse') inspect(i);};
      plot.append(bar);
    });
    axis.append(el('span','',bins[0].first),el('span','',bins[0].interval),el('span','',bins.at(-1).last));
    head.append(switcher,scale);
    box.append(head,plot);
    if (bins.length>1) box.append(axis);
    box.append(readout);
    if (bins.reduce((n,b)=>n+b.count,0)<summary.selected.length) box.append(el('small','','Chart shows dated sales through now.'));
    draw();
    return box;
  }

  window.WikiSaleTrends = {periods,summarize,buckets,chart};
})();
