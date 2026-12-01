(() => {
  'use strict';

  const assets = '/deck/assets/';
  const image = name => assets + 'images/' + name;
  const shot = name => assets + 'screenshots/' + name;
  const media = name => assets + 'media/' + name;
  const mail = 'mailto:kent@antisocialfriendsclub.com?subject=Let%27s%20talk%20about%20ASFC';
  const chapter = (key, body) => '<article class="fc-chapter fc-' + key + '">' + body + '</article>';
  const kicker = text => '<p class="fc-kicker">' + text + '</p>';
  const head = text => '<h2 class="fc-head">' + text + '</h2>';
  const paragraph = text => '<p class="fc-copy">' + text + '</p>';
  const note = text => '<small class="fc-note">' + text + '</small>';
  const figure = (file, alt, cls = '') => '<img class="' + cls + '" src="' + image(file) + '" alt="' + alt + '" decoding="async">';
  const action = (label, attr) => '<button type="button" class="fc-button" ' + attr + '>' + label + '</button>';
  const meter = (label, value, width, alt = false) =>
    '<div class="fc-bar' + (alt ? ' fc-bar-alt' : '') + '"><div><span>' + label + '</span><strong>' + value + '</strong></div><i><b style="--fill:' + width + '%"></b></i></div>';

  function tabs(group, labels, current = 0, cls = '') {
    return '<div class="fc-tabs ' + cls + '" role="tablist" aria-label="' + group + '">' + labels.map((label, i) =>
      '<button type="button" id="fct-' + group + '-' + i + '" role="tab" data-select="' + i + '" aria-selected="' + (i === current) +
      '" aria-controls="fcp-' + group + '" tabindex="' + (i === current ? 0 : -1) + '">' + label + '</button>').join('') + '</div>';
  }
  function panel(group, contents) {
    return '<div role="tabpanel" class="fc-panel" id="fcp-' + group + '" aria-labelledby="fct-' + group + '-0" data-panel>' + contents + '</div>';
  }
  function clip(file, label, posterOnly = false) {
    return '<div class="fc-clip"><video playsinline muted loop preload="none" aria-label="' + label + '" poster="' + media(file + '.jpg') +
      '" data-source="' + media(file + '.mp4') + '"></video>' + (posterOnly ? '' : '<button type="button" data-clip aria-label="Play ' + label +
      '"><span aria-hidden="true">▶</span> Play footage</button>') + '</div>';
  }
  const strategySteps = [
    ['Before the shoot', 'Find the question your audience already wants answered. Use it to shape the premise, the title, and what you capture.'],
    ['Before the upload', 'Make the promise clear in the title and thumbnail. Cut the opening so the viewer immediately knows the click was worth it.'],
    ['After the release', 'Read the click, retention, and distribution data together. Take a specific change into the next shoot.']
  ];
  function strategyPanel(i) {
    return '<p class="fc-detail-copy">' + strategySteps[i][1] + '</p>';
  }
  function strategy() {
    return chapter('strategy', '<div class="fc-layout fc-two"><div class="fc-column">' + kicker('YouTube &amp; social strategy') +
      head('Give every upload<br><em>a strategy.</em>') + paragraph('We work with teams, talent, and brands at the three moments that decide how far a piece of content goes.') +
      '<div class="fc-strategy-steps">' + tabs('strategy', strategySteps.map(s => s[0])) + panel('strategy', strategyPanel(0)) + '</div></div>' +
      '<div class="fc-field"><div class="fc-field-film">' + clip('spursdrumclap', 'courtside footage') + '</div><div class="fc-field-stat">' +
      kicker('Client reporting') + '<strong>282<span>%</span></strong><p>Average growth in views during clients’ first 90 days.</p></div></div></div>');
  }

  const spursTabs = ['28-day comparison', 'Season growth'];
  function spursPanel(i) {
    return i === 0 ? '<div class="fc-chart-caption">NBA YouTube views · June 2026</div>' +
      meter('San Antonio Spurs', '40.6M', 100) + meter('Other 29 teams combined', '36.9M', 90.9, true) +
      note('Public YouTube data · 28-day window.') :
      '<div class="fc-chart-caption">San Antonio Spurs · season YouTube views</div>' +
      meter('2024–25', '12.7M', 10.16, true) + meter('2025–26', '125M', 100) + note('Public YouTube data · season over season.');
  }
  function spurs() {
    return chapter('spurs', '<div class="fc-layout fc-case-grid"><div class="fc-spurs-film">' + clip('spursfinalswalkouts', 'Spurs arena walkout') +
      '<div class="fc-film-top">' + figure('spurs.webp', 'San Antonio Spurs') + '<span>SAN ANTONIO<br>2025–26</span></div>' +
      '<div class="fc-film-title"><b>4×</b><p>social views<br>season over season</p></div></div><div class="fc-column">' +
      kicker('Selected work / San Antonio Spurs') + head('The Spurs outdrew <em>the rest of the NBA.</em>') +
      paragraph('In 28 days that June, the Spurs drew 40.6 million YouTube views. The other 29 teams together drew 36.9 million. We worked game by game on strategy, publishing, and optimization.') +
      '<div class="fc-spurs-chart">' + tabs('spurs', spursTabs) + panel('spurs', spursPanel(0)) + '</div></div></div>');
  }

  function ochoPanel(i) {
    if (i === 0) return '<div class="fc-ocho-score"><strong>211<span>M</span></strong><span>reported views &amp; plays <br>across five platforms</span></div>' +
      '<div class="fc-ocho-split"><div><b>60.81M</b><span>public YouTube views</span></div><div><b>39</b><span>video posts at 1M+ views or plays</span></div></div>' +
      note('Nov 3–4, 2026 snapshots. Includes X post views. Repeat views count.');
    const months = [['Jul','19.97M',100],['Aug','4.14M',20.7],['Sep','3.89M',19.5],['Oct','7.41M',37.1]];
    return '<div class="fc-ocho-months"><p>Monthly YouTube views</p>' + months.map(m => meter(m[0], m[1], m[2])).join('') +
      note('Public YouTube data · July–October 2026.') + '</div>';
  }
  function ocho() {
    return chapter('ocho', '<div class="fc-layout fc-ocho-layout"><div class="fc-ocho-words">' + kicker('Selected work / The Late Run') +
      head('Ocho loves <br><em>soccer.</em>') + paragraph('Chad Ochocinco had a real passion for soccer. We helped turn it into a World Cup show that sponsors could buy into.') +
      '<p class="fc-smallcopy">ASFC built the launch strategy, titles, thumbnails, clips, and vertical publishing plan.</p></div>' +
      '<div class="fc-ocho-board"><div class="fc-ocho-brand">' + figure('late-run-banner.webp', 'The Late Run with Chad Ochocinco') + '</div>' +
      tabs('ocho', ['Social report', 'Monthly YouTube']) + panel('ocho', ochoPanel(0)) + '</div></div>');
  }

  const kabuItems = [
    ['Strength', 'kabu-strength.webp', 'A green KABU bear lifting weights', 'One clear action. You can read the premise before you read the title.'],
    ['Detective', 'kabu-detective.webp', 'A KABU detective holding a magnifying glass', 'A prop and a character give the viewer a question to follow.'],
    ['Gomery', 'kabu-gomery.webp', 'A close-up of the KABU characters and a toy', 'Close-ups put the characters and their reactions first.'],
    ['Vertical cut', null, 'KABU vertical video', 'The same footage can take a different shape for a vertical feed.']
  ];
  function kabuPanel(i) {
    const item = kabuItems[i];
    return '<div class="fc-kabu-image">' + (item[1] ? figure(item[1], item[2]) : clip('kabu-vertical', 'KABU vertical cut')) +
      '</div><p class="fc-caption">' + item[3] + '</p>';
  }
  function kabu() {
    return chapter('kabu', '<div class="fc-layout fc-two"><div class="fc-column">' + kicker('Selected work / Build-A-Bear Workshop') +
      head('One hour in.<br><em>Two million out.</em>') +
      paragraph('Build-A-Bear gave us an hour of KABU footage. We picked the strongest moments, packaged them for each feed, and built a publishing schedule.') +
      '<div class="fc-kabu-stat"><strong>2M</strong><span>YouTube views<br>in two months</span></div>' + note('ASFC client reporting · KABU') +
      '</div><div class="fc-proof-box"><div class="fc-file-label"><span>▧</span> KABU / contact sheet</div>' + panel('kabu', kabuPanel(0)) +
      tabs('kabu', kabuItems.map(m => m[0])) + '</div></div>');
  }

  const stages = [
    ['Ideation', 'Find the premise.', 'We use workshops and audience data to decide who the piece is for and why they would click. Titles enter the conversation before the shoot.', 'A premise, format, and working title', 'bulb'],
    ['Production', 'Shoot for the edit.', 'We shape the shot list around what the full video, clips, and vertical cuts will need. A single shoot can serve several distinct releases.', 'A shoot plan for each release format', 'camera'],
    ['Post-production', 'Make the promise clear.', 'We guide or handle the edit, write titles, design thumbnails, and plan tests around the strongest versions.', 'A finished edit and packaging to test', 'film'],
    ['Distribution', 'Give each platform a job.', 'We guide or run publishing. The format, timing, and release plan follow how viewers use each platform.', 'A platform-by-platform publishing plan', 'globe'],
    ['Analytics', 'Learn from the release.', 'We compare performance with your history and the wider field. Then we turn that read into decisions for the next upload.', 'Specific changes for the next release', 'bars'],
    ['Monetization', 'Build something a sponsor can buy.', 'We develop sponsor inventory and support the team selling it, alongside a plan for the revenue that platforms pay directly.', 'Sponsor-ready segments and integrations', 'coin']
  ];
  const pixelDrawings = {
    bulb: ['......oooo......','....ooYYYYoo....','...oYYWWYYYYo...','..oYYWWWYYYYYo..','..oYYWWYYYYYYo..','..oYYYYYYYYYYo..','...oYYYYYYYYo...','....oYYYYYYo....','.....oYooYo.....','.....oYYYYo.....','.....oBBBBo.....','.....oWWBBo.....','.....oBBBBo.....','......oooo......'],
    camera: ['................','....oooo.oooo...','...oWBBWoooBWo..','...oBBWBoWBWBo..','....oooo.oooo...','..oooooooooo....','..oBBBBBBLLo.oo.','..oBWWBBBLLoGo.','..oBWBBBBLLoGo.','..oBBBBBBLLo.oo.','..oooooooooo....','......oBo.......','.....oB.Bo......','....oo...oo.....'],
    film: ['...oooooooooo...','...oWKoKKKKWo...','...oBKoKGGKBo...','...oBKoKGGKBo...','...oWKoKKKKWo...','...oKooooooKo...','...oWKoKKKKWo...','...oBKoKYYKBo...','...oBKoKYYKBo...','...oWKoKKKKWo...','...oKooooooKo...','...oWKoKKKKWo...','...oooooooooo...'],
    globe: ['......oooo......','....ooBBGGoo....','...oGGGBBBGGo...','..oWGGGBBBBGGo..','..oWWBBBBBGGGo..','.oBBBBGBBBBBBBo.','.oBBBGGGBBBBBBo.','.oBBBBGGBBGGBBo.','..oBBBGGBGGGBo..','..oBBBGGBBBGBo..','...oBBBBBBBBo...','....ooBBBBoo....','......oooo......'],
    bars: ['................','...........ooo..','...........oYo..','...........oYo..','.......ooo.oYo..','.......oGo.oYo..','.......oGo.oYo..','...ooo.oGo.oYo..','...oBo.oGo.oYo..','...oBo.oGo.oYo..','...oBo.oGo.oYo..','..ooooooooooooo.'],
    coin: ['.....oooooo.....','...ooYYYYYYoo...','..oYYWWYYYYLLo..','..oYWWYYoYYLLo..','.oYWWYooooYYLLo.','.oYYYYoYYYYYLLo.','.oYYYYoooYYYLLo.','.oYYYYYYoYYYLLo.','.oYYYYooooYYLLo.','..oYYYYYoYYLLo..','..oYYYYYYYYLLo..','...ooYYYYLLoo...','.....oooooo.....']
  };
  function icon(name) {
    return '<canvas class="fc-pixel" data-pixel="' + name + '" width="16" height="16" aria-hidden="true"></canvas>';
  }
  function drawIcons(root) {
    const colors = {o:'#182c36', Y:'#ffd84c', W:'#fffceb', B:'#55a4dc', L:'#bd8b24', G:'#72b865', K:'#2a424c'};
    root.querySelectorAll('canvas[data-pixel]').forEach(c => {
      const ctx = c.getContext('2d'); if (!ctx) return;
      (pixelDrawings[c.dataset.pixel] || []).forEach((row, y) => Array.from(row).forEach((p, x) => {
        if (colors[p]) {ctx.fillStyle = colors[p];ctx.fillRect(x, y + 1, 1, 1);}
      }));
    });
  }
  function stagePanel(i) {
    const s = stages[i];
    return '<div class="fc-stage-detail"><div class="fc-stage-pic">' + icon(s[4]) + '</div><div>' + kicker('Step ' + (i + 1) + ' of 6') +
      '<h3>' + s[1] + '</h3>' + paragraph(s[2]) + '</div><div class="fc-output">' + kicker('What you leave with') + '<b>' + s[3] + '</b></div></div>';
  }
  function process() {
    return chapter('process', '<div class="fc-layout fc-process-layout"><div>' + kicker('The content workflow') +
      head('From the first idea <em>to the next upload.</em>') + '</div><div class="fc-workbench">' + tabs('process', stages.map(s => icon(s[4]) + '<span>' + s[0] + '</span>'), 0, 'fc-filetabs') +
      panel('process', stagePanel(0)) + '</div></div>');
  }

  const offers = [
    ['Founder-led strategy', 'Kent leads the strategy.', 'Keep your creative team in place. Kent joins creative reviews, leads workshops, and works with the team in person to shape the plan.', 'Workshops · creative reviews · planning', 'You have a team ready to execute.'],
    ['Embedded strategist', 'We work alongside you.', 'Add a strategist, editor, thumbnail designer, and vertical support alongside your team. We can publish and manage your YouTube and social accounts.', 'Strategy · editing · publishing', 'You need more hands in the weekly workflow.'],
    ['Full distribution', 'We run the workflow.', 'We take the agreed work from ideation through post-production, distribution, and reporting. You get a lead partner responsible for the publishing operation.', 'Ideation · post-production · reporting', 'You want an end-to-end content operation.'],
    ['The audit', 'Two weeks. A six-month plan.', 'Under NDA, we review your channels and competitive landscape, build your six-month growth plan, and follow up with your team as you put it to work.', 'Channel audit · priorities · follow-ups', 'You want the plan before staffing the work.']
  ];
  function servicePanel(i) {
    const s = offers[i];
    return '<div class="fc-offer-detail">' + kicker('Engagement scope') + '<h3>' + s[1] + '</h3>' + paragraph(s[2]) +
      '<div class="fc-offer-fit">' + kicker('A good fit when') + '<strong>' + s[4] + '</strong></div>' + note(s[3]) + '</div>';
  }
  function services() {
    return chapter('services', '<div class="fc-layout fc-services-layout"><div>' + kicker('Your team + Antisocial Friends Club') +
      head('Where do you <em>need us?</em>') + '</div><div class="fc-services-browser">' + tabs('services', offers.map(s => s[0]),0,'fc-offertabs') +
      panel('services', servicePanel(0)) + '</div></div>');
  }

  const products = {
    podmonitor: {
      name:'PodMonitor', type:'Podcast intelligence', headline:'Which shows are <em>breaking out?</em>',
      copy:'We built PodMonitor to study the YouTube podcast field. See who is gaining, open a show’s history, and bring the strongest ideas back to your own channel.',
      numbers:[['1,110','channels'],['3.9M','historical snapshots']],
      note:'ASFC dataset · September 2026', more:'Query the dataset with ChatGPT, Claude, or Copilot.',
      gallery:[['Rankings','podmonitor-fullrankings.webp','Compare performance across the podcast landscape.'],['Genres','podmonitor-everygenre.webp','Study the shows that lead each genre.'],['Show profiles','podmonitor-showbyshowbreakdown.webp','Follow a show’s formats and performance.'],['History','podmonitor-everypodhistory.webp','See how a show’s audience changes over time.']]
    },
    postgame: {
      name:'Post Game Analytics', type:'Sports intelligence', headline:'Who won the game <em>on social?</em>',
      copy:'The same fan can watch any team. We built Post Game Analytics so you can compare across leagues, study an opponent’s output, and plan your next game night.',
      numbers:[['330','teams'],['14','active leagues'],['62.2B','social views']],
      note:'ASFC dataset · September 22, 2026', more:'See the whole field, then drill down to a single matchup.',
      gallery:[['All leagues','postgame-allleagues-sep22.webp','Survey teams across 14 active leagues.'],['Team view','postgamescreenshots-Teamview.webp','Study one team’s performance by platform.'],['Rankings','postgamescreenshots-rankings.webp','Compare viewership across the field.'],['Matchups','postgamescreenshots-gamebygameboxscore.webp','Open a game-by-game social box score.']]
    }
  };
  function productPanel(key, i) {
    const item = products[key].gallery[i];
    return '<button type="button" data-enlarge class="fc-screen" aria-label="Enlarge ' + products[key].name + ' screenshot of ' + item[0] + '">' +
      '<img src="' + shot(item[1]) + '" alt="' + item[2] + '"><span class="fc-inspect"><span aria-hidden="true">⊕</span> Inspect image</span></button>' +
      '<div class="fc-caption">' + item[2] + '</div>';
  }
  function product(key) {
    const p = products[key];
    return chapter(key, '<div class="fc-layout fc-product"><div class="fc-column">' + kicker(p.type + ' / ' + p.name) + head(p.headline) +
      paragraph(p.copy) + '<div class="fc-product-metrics">' + p.numbers.map(n => '<div><strong>' + n[0] + '</strong><span>' + n[1] + '</span></div>').join('') +
      '</div>' + note(p.note) + '<p class="fc-included">Included for every ASFC client.</p></div>' +
      '<div class="fc-research-box"><div class="fc-file-label"><span>▦</span> ' + p.name + '</div>' + tabs(key, p.gallery.map(a => a[0])) +
      panel(key, productPanel(key, 0)) + '<p class="fc-product-more">' + p.more + '</p></div></div>');
  }

  const inventoryLabels = ['Format', 'Segment', 'Conversion'];
  const inventory = [
    {
      audience:'Sports team',
      examples:[
        ['Inside the equipment room', 'A weekly short follows the kit manager as the team packs for a road game. A partner can present the series across a season.'],
        ['The detail you missed', 'After each game, an analyst pauses the tape on a single play. The same partner owns that recurring segment.'],
        ['From the screen to the seats', 'Close a game-night episode with a ticket offer. A dedicated link lets the team measure which viewers buy.']
      ]
    },
    {
      audience:'Athlete-led show',
      examples:[
        ['The game we still talk about', 'Each episode, the athlete and a guest revisit one unforgettable game. A sponsor can buy the series opener and the cutdowns.'],
        ['One thing in my bag', 'The guest brings one item that tells a story. The sponsor gets a natural introduction to a moment viewers recognize each week.'],
        ['A host-read viewers can use', 'Give the partner one offer, a memorable code, and a link under the episode. The partner can track redemptions.']
      ]
    },
    {
      audience:'Consumer brand',
      examples:[
        ['From sketch to shelf', 'A maker takes viewers behind one product decision each week. A retail partner can present the series around a launch.'],
        ['The prototype test', 'In each episode, a maker tests a work-in-progress on camera. A partner can own that repeatable moment.'],
        ['Shop what you just watched', 'Take viewers from the episode to the featured collection. A unique link shows which releases lead to the store.']
      ]
    }
  ];
  function revenuePanel(i, audience = 0) {
    const item = inventory[audience].examples[i];
    return '<div class="fc-ticket"><small>ILLUSTRATIVE INVENTORY / ' + inventory[audience].audience + '</small><div class="fc-ticket-dash"></div><h3>' + item[0] + '</h3>' +
      '<p>' + item[1] + '</p><div class="fc-ticket-serial" aria-hidden="true"></div></div>';
  }
  function inventoryBuilder() {
    return '<label class="fc-property-label">Build an example for <select data-inventory-audience>' +
      inventory.map((v,i) => '<option value="' + i + '">' + v.audience + '</option>').join('') +
      '</select></label>' + tabs('revenue', inventoryLabels) + panel('revenue', revenuePanel(0));
  }
  function revenue() {
    return chapter('revenue', '<div class="fc-layout fc-two"><div class="fc-column">' + kicker('Revenue &amp; inventory') +
      head('Give partners a <em>reason to buy.</em>') + paragraph('We help develop formats, segments, and integrations your sales team can sell directly. Platform earnings add a second revenue stream.') +
      '<div class="fc-revenue-mix"><div><b>90%</b><b>10%</b></div><i></i><div><span>Partnerships</span><span>Platform</span></div></div>' +
      note('Recommended mix of new revenue. Tailored to each client.') + '<p class="fc-revenue-proof"><b>~3.7×</b><span>Spurs YouTube earnings versus the preceding reporting window.<small>ASFC client reporting</small></span></p></div><div class="fc-inventory">' +
      inventoryBuilder() + '</div></div>');
  }

  const photos = [
    ['Kent at YouTube','youtube creator collective.webp','Kent Heckel at a YouTube Creator Collective event','Kent Heckel / Founder & chief strategist'],
    ['Fourth & One','cam-fourth-and-one.webp','Kent, Cam Newton, and the crew on set','On set / Fourth & One with Cam Newton'],
    ['All The Smoke','allthesmokeBTS.webp','Behind the cameras on the All The Smoke set','Behind the scenes / All The Smoke'],
    ['San Antonio','spursreseason.webp','Kent on the court in San Antonio','On the floor / San Antonio Spurs']
  ];
  function teamPanel(i) {
    return '<div class="fc-photo-print">' + figure(photos[i][1], photos[i][2]) + '<p>' + photos[i][3] + '</p></div>';
  }
  function team() {
    return chapter('team', '<div class="fc-layout fc-team-grid"><div class="fc-team-album">' + panel('team', teamPanel(0)) + tabs('team', photos.map(p =>
      '<img src="' + image(p[1]) + '" alt="' + p[0] + '">'),0,'fc-photo-tabs') + '</div><div class="fc-column">' +
      kicker('The friends club') + head('We grew up making things <em>for the internet.</em>') +
      paragraph('Founder Kent Heckel brings 13+ years of YouTube and social experience. Your scope determines who joins him on the work.') +
      '<dl class="fc-roles"><div><dt>Strategy + analytics</dt><dd>Decide what to make and learn from every release.</dd></div><div><dt>Editing + design</dt><dd>Build episodes, clips, titles, and thumbnails.</dd></div>' +
      '<div><dt>Operations</dt><dd>Keep approvals and publishing moving.</dd></div></dl></div></div>');
  }
  function start() {
    return chapter('start', '<div class="fc-layout fc-two"><div class="fc-column">' + kicker('Getting started') +
      head('Two weeks.<br><em>A six-month plan.</em>') + paragraph('Give us access to your channels under NDA. We’ll review the work and your competition, then build a growth plan your team can put to work.') +
      '<div class="fc-contact"><a class="fc-button fc-primary" href="' + mail + '">Talk to Kent <span aria-hidden="true">✉</span></a><a class="fc-email" href="' + mail + '">kent@antisocialfriendsclub.com</a></div></div>' +
      '<div class="fc-start-plan"><div class="fc-file-label"><span>▤</span> Getting started.txt</div><ol class="fc-plan-list">' +
      [['Audit','Set a baseline and identify the biggest opportunities.'],['Connect','Agree on roles, approvals, and the publishing plan.'],['Launch','Put the first releases into circulation and test.'],['Improve','Use the response to refine the next round.']].map(s =>
      '<li><b>' + s[0] + '</b><span>' + s[1] + '</span></li>').join('') + '</ol>' +
      '<button type="button" class="fc-hill-link" data-hill>One more thing about that wallpaper… <span aria-hidden="true">↗</span></button></div></div>');
  }

  const renderers = {strategy, spurs, ocho, kabu, process, services, podmonitor:() => product('podmonitor'), postgame:() => product('postgame'), revenue, team, start};
  const panels = {strategy:strategyPanel, spurs:spursPanel, ocho:ochoPanel, kabu:kabuPanel, process:stagePanel, services:servicePanel,
    podmonitor:i => productPanel('podmonitor',i), postgame:i => productPanel('postgame',i), revenue:revenuePanel, team:teamPanel};

  function mount(key, element) {
    if (!element || !renderers[key]) return;
    const root = element.matches('.fc-chapter') ? element : element.querySelector('.fc-chapter');
    if (!root) return;
    let selected = 0;
    let audience = 0;
    let dialog;
    let opener;
    const tabButtons = Array.from(root.querySelectorAll('[data-select]'));
    const content = root.querySelector('[data-panel]');
    function select(index, focus = false) {
      if (!panels[key] || !tabButtons[index]) return;
      selected = index;
      tabButtons.forEach((b, i) => {
        b.setAttribute('aria-selected', String(index === i)); b.tabIndex = index === i ? 0 : -1;
      });
      content.setAttribute('aria-labelledby', tabButtons[index].id);
      content.innerHTML = key === 'revenue' ? revenuePanel(index, audience) : panels[key](index);
      drawIcons(content);
      if (focus) tabButtons[index].focus();
    }
    function closeDialog() {
      if (!dialog) return;
      const d = dialog;
      dialog = null;
      if (d.open) d.close();
      d.remove();
      if (opener?.isConnected) opener.focus({preventScroll:true});
    }
    function enlarge(trigger) {
      const p = products[key];
      if (!p || dialog) return;
      opener = trigger;
      const item = p.gallery[selected];
      dialog = document.createElement('dialog');
      dialog.className = 'fc-image-dialog';
      dialog.setAttribute('aria-labelledby','fc-image-title');
      dialog.innerHTML = '<div class="fc-modal-head"><b id="fc-image-title">' + p.name + ' / ' + item[0] + '</b><button type="button" data-close-image aria-label="Close image">×</button></div>' +
        '<div class="fc-full-image"><img src="' + shot(item[1]) + '" alt="' + item[2] + '"></div><div class="fc-dialog-foot"><p>' + item[2] + '</p>' +
        action('Actual size','data-zoom aria-pressed="false"') + '</div>';
      root.append(dialog);
      const currentDialog = dialog;
      dialog.addEventListener('close',() => {if (dialog === currentDialog) closeDialog();});
      dialog.addEventListener('click',e => {if (e.target === dialog) closeDialog();});
      dialog.addEventListener('keydown',e => {if (['ArrowLeft','ArrowRight','PageDown','PageUp','Home','End','Escape'].includes(e.key)) e.stopPropagation();});
      dialog.showModal(); dialog.querySelector('[data-close-image]').focus();
    }
    function click(e) {
      const b = e.target.closest('button');
      if (!b || !root.contains(b)) return;
      if (b.hasAttribute('data-select')) select(Number(b.dataset.select));
      else if (b.hasAttribute('data-enlarge')) enlarge(b);
      else if (b.hasAttribute('data-close-image')) closeDialog();
      else if (b.hasAttribute('data-zoom')) {
        const on = dialog.querySelector('.fc-full-image').classList.toggle('fc-actual');
        b.setAttribute('aria-pressed',String(on)); b.textContent = on ? 'Fit to window' : 'Actual size';
      } else if (b.hasAttribute('data-hill')) window.ASFCDeck?.go('hill');
      else if (b.hasAttribute('data-clip')) {
        const v = b.parentElement.querySelector('video');
        if (v.paused) {
          if (!v.getAttribute('src')) v.src = v.dataset.source;
          v.play().then(() => {b.innerHTML = '<span aria-hidden="true">Ⅱ</span> Pause footage';b.setAttribute('aria-label','Pause ' + v.getAttribute('aria-label'));})
            .catch(() => {b.textContent='Retry footage';});
        } else {
          v.pause();b.innerHTML = '<span aria-hidden="true">▶</span> Play footage';b.setAttribute('aria-label','Play ' + v.getAttribute('aria-label'));
        }
      }
    }
    function keys(e) {
      const b = e.target.closest('[data-select]');
      if (!b || e.ctrlKey || e.metaKey || e.altKey) return;
      const i = Number(b.dataset.select), n = tabButtons.length;
      const next = {ArrowRight:(i+1)%n,ArrowDown:(i+1)%n,ArrowLeft:(i+n-1)%n,ArrowUp:(i+n-1)%n,Home:0,End:n-1}[e.key];
      if (next === undefined) return;
      e.preventDefault();e.stopPropagation();select(next,true);
    }
    function change(e) {
      if (key !== 'revenue' || !e.target.matches('[data-inventory-audience]')) return;
      audience = Number(e.target.value);
      select(selected);
    }
    drawIcons(root);
    root.addEventListener('change',change);
    root.addEventListener('click',click);
    root.addEventListener('keydown',keys);
    return () => {
      closeDialog();root.querySelectorAll('video').forEach(v => v.pause());
      root.removeEventListener('change',change);root.removeEventListener('click',click);root.removeEventListener('keydown',keys);
    };
  }
  window.ASFCChapters = {render:key => renderers[key]?.() || '', mount};
})();
