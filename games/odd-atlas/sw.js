"use strict";

// Bump for every release. A new worker only activates once its whole edition
// is available offline and the previous edition's clients have closed.
const edition = "wikitcg-stationary-shadow-1";
const scope = new URL(self.registration.scope);
const cachePrefix = "odd-atlas:" + scope.pathname + ":";
const cacheName = cachePrefix + edition + ':art-mats';

const cardIds = [
  "luna", "aurora", "firefly", "pulsar", "chladni", "lighthouse",
  "ammonite", "axolotl", "coelacanth", "nautilus", "opal", "amber",
  "astrolabe", "orrery", "cyanotype", "camera", "labyrinth", "voyager",
  "slinky", "bubblewrap", "cube", "fortunecookie", "lavalamp", "paperclip",
  "wombat", "sailingstones", "hotair", "discoball", "greatwave", "funicular",
  "curling", "theremin", "moai", "dodo", "origami", "jackalope",
  "deadletter", "tideclock", "pneumatictube", "magiclantern", "planisphere", "curiositycabinet",
  "pantograph", "spirograph", "cameralucida", "zoetrope", "noctilucentcloud", "harmonograph", "aerialtramway", "cardcatalog", "letterlocking","pennyblack","balloonmail","pigeonpost","stereoscope","thaumatrope","jacquard","messagebottle","palimpsest"
];
const files = ["registry.js","registry.css","registry-viewer.js","registry-viewer.css","save-codec.js","lost-found.js","lost-found.css","race-pass.js","sorting-questions.js","sorting-room.js","challenges.js","challenges.css",
  "identity.css","identity.js","collector-desk.css","assets/night/counter.webp","assets/night/relics.webp","feedback.js","final-hunt.js","final-hunt.css","archives.js","archives.css","race-duel.js","race-duel.css","night-discovery.js","night-clues.js","night-wanted.css","assets/packs/night-evidence.svg","assets/packs/night-links.svg","assets/packs/night-regret.svg","assets/packs/night-rejects.svg","assets/packs/night-sheet.svg","assets/packs/night-wreck.svg","night-club.js","night-club.css","workshop.css","machine-art.js","workshop.js","night-books.js","night-books.css","night-packs.js","night-packs.css","night-bounties.js","night-clerk.js","night.js","night.css","friend-trades.js","friend-trades.css","compare.js","compare.css","social.js","friends.js","friends.css","share-print.js","share-print.css","binder-files.js","filing-dialog.js","filing-dialog.css","collection-value.js","inspect-card.js","inspect-card.css","print-viewer.js","my-cards.css",
  "assets/packs/press/weekly-string-theory.svg","assets/packs/press/weekly-orchard.svg","collector-gear.js","assets/packs/collector-edition.svg","menus.css","marketplace.css","print-editions.js","print-editions.css","assets/illustrator/cube.webp","assets/illustrator/q74363.webp","assets/illustrator/q30535.webp","assets/illustrator/q2191516.webp","assets/packs/press/merch-jazz-players-select.webp","assets/packs/press/merch-film-directors-select.webp","assets/packs/press/merch-coastal-waters.webp","assets/packs/press/merch-raptor-watch.webp","assets/packs/press/merch-mammal-cabinet.webp","data/edition-register.js","assets/illustrator/q30178.webp","assets/illustrator/q193.webp","assets/illustrator/q243.webp",
  "rabbit-holes.js","rabbit-holes.css","mastery.js","mastery.css","trades.js","trades.css","press.js","press.css","museum.js","museum.css","club.js","club.css","card-almanac.js","market-history.js","sales-trends.js","bulk-list.js","bulk-list.css","collector-market.js","assets/portraits/q171344.webp","assets/portraits/q130777.webp",
  // Printed store wrappers
  "assets/packs/press/artsplay.webp",
  "assets/packs/press/atlas-022f0fcd31bcd8c8.webp",
  "assets/packs/press/atlas-03021f6731d3e3fe.webp",
  "assets/packs/press/atlas-082b26444a40433b.webp",
  "assets/packs/press/atlas-0b09a65ff0bb338f.webp",
  "assets/packs/press/atlas-0d71633c1f69f91b.webp",
  "assets/packs/press/atlas-0f2069939b3da3ec.webp",
  "assets/packs/press/atlas-20ef245532e76ca6.webp",
  "assets/packs/press/atlas-313261869da19a50.webp",
  "assets/packs/press/atlas-33545a8fe8030f92.webp",
  "assets/packs/press/atlas-37fc1697fc966e9b.webp",
  "assets/packs/press/atlas-401bc4817714caf1.webp",
  "assets/packs/press/atlas-421a044d38b1c0f3.webp",
  "assets/packs/press/atlas-451258e9cbce8703.webp",
  "assets/packs/press/atlas-58f8730281d97ed5.webp",
  "assets/packs/press/atlas-611adc7456ce49c8.webp",
  "assets/packs/press/atlas-65b1c8a2de6712bb.webp",
  "assets/packs/press/atlas-71c0e604889c313a.webp",
  "assets/packs/press/atlas-760a6b133865cfe5.webp",
  "assets/packs/press/atlas-7cbbd18005e96b19.webp",
  "assets/packs/press/atlas-7ef4756347b2e098.webp",
  "assets/packs/press/atlas-8a2a8d835c7e6bb1.webp",
  "assets/packs/press/atlas-8a9d5726dfc27cf0.webp",
  "assets/packs/press/atlas-90cde78bfda8a66a.webp",
  "assets/packs/press/atlas-92ba7a57d73809a6.webp",
  "assets/packs/press/atlas-94022b5b177e3938.webp",
  "assets/packs/press/atlas-9e39fe9a65d47826.webp",
  "assets/packs/press/atlas-a4922fc429299484.webp",
  "assets/packs/press/atlas-a921677d7ddde7e8.webp",
  "assets/packs/press/atlas-aa45a8c345aa571e.webp",
  "assets/packs/press/atlas-abd4e8dbf7b04e5e.webp",
  "assets/packs/press/atlas-ae63a8ffc9603997.webp",
  "assets/packs/press/atlas-aed0cacdaeef2fb1.webp",
  "assets/packs/press/atlas-b20aba07436c9404.webp",
  "assets/packs/press/atlas-c4b972e5a280ec96.webp",
  "assets/packs/press/atlas-c73130747fc2eb1e.webp",
  "assets/packs/press/atlas-c9dae0b3ada6984f.webp",
  "assets/packs/press/atlas-e82b8c6fb7b79991.webp",
  "assets/packs/press/atlas-f539a14ae7410e97.webp",
  "assets/packs/press/desktreasures.webp",
  "assets/packs/press/fieldnotes.webp",
  "assets/packs/press/fossilcabinet.webp",
  "assets/packs/press/instruments.webp",
  "assets/packs/press/merch-animal-kingdom.webp",
  "assets/packs/press/merch-architecture-landmarks.webp",
  "assets/packs/press/merch-belief-ritual.webp",
  "assets/packs/press/merch-birdwatchers-field-guide.webp",
  "assets/packs/press/merch-business-empires.webp",
  "assets/packs/press/merch-cells-genes-molecules.webp",
  "assets/packs/press/merch-cities-of-the-world.webp",
  "assets/packs/press/merch-commanders-revolutionaries.webp",
  "assets/packs/press/merch-computers-circuits.webp",
  "assets/packs/press/merch-court-champions.webp",
  "assets/packs/press/merch-cultures-communities.webp",
  "assets/packs/press/merch-diplomacy-government.webp",
  "assets/packs/press/merch-engineering-invention.webp",
  "assets/packs/press/merch-family-growing-up.webp",
  "assets/packs/press/merch-fashion-fabric.webp",
  "assets/packs/press/merch-forces-of-nature.webp",
  "assets/packs/press/merch-founding-the-web.webp",
  "assets/packs/press/merch-from-pooch-to-panther.webp",
  "assets/packs/press/merch-game-night.webp",
  "assets/packs/press/merch-getting-there.webp",
  "assets/packs/press/merch-how-movies-move.webp",
  "assets/packs/press/merch-how-we-measure.webp",
  "assets/packs/press/merch-inside-the-body.webp",
  "assets/packs/press/merch-inventors-scientists.webp",
  "assets/packs/press/merch-japan-in-maps.webp",
  "assets/packs/press/merch-legends-of-the-pitch.webp",
  "assets/packs/press/merch-life-at-home.webp",
  "assets/packs/press/merch-lives-of-faith.webp",
  "assets/packs/press/merch-machines-industry.webp",
  "assets/packs/press/merch-medicine-health.webp",
  "assets/packs/press/merch-money-power.webp",
  "assets/packs/press/merch-mountains-rivers-maps.webp",
  "assets/packs/press/merch-musicians-artists.webp",
  "assets/packs/press/merch-nations-regions.webp",
  "assets/packs/press/merch-numbers-algebra.webp",
  "assets/packs/press/merch-on-thin-ice.webp",
  "assets/packs/press/merch-patterns-proofs.webp",
  "assets/packs/press/merch-philosophy-belief.webp",
  "assets/packs/press/merch-planet-earth.webp",
  "assets/packs/press/merch-reef-open-ocean.webp",
  "assets/packs/press/merch-rulers-of-the-ancient-world.webp",
  "assets/packs/press/merch-rulers-statespeople.webp",
  "assets/packs/press/merch-signals-screens.webp",
  "assets/packs/press/merch-society-in-focus.webp",
  "assets/packs/press/merch-sporting-greats.webp",
  "assets/packs/press/merch-sports-games.webp",
  "assets/packs/press/merch-stage-screen-stars.webp",
  "assets/packs/press/merch-stars-galaxies.webp",
  "assets/packs/press/merch-synths-strings-keys.webp",
  "assets/packs/press/merch-the-ancient-world.webp",
  "assets/packs/press/merch-the-animation-studio.webp",
  "assets/packs/press/merch-the-architects-studio.webp",
  "assets/packs/press/merch-the-art-museum.webp",
  "assets/packs/press/merch-the-elements.webp",
  "assets/packs/press/merch-the-historians-desk.webp",
  "assets/packs/press/merch-the-jazz-room.webp",
  "assets/packs/press/merch-the-living-world.webp",
  "assets/packs/press/merch-thinkers-historians.webp",
  "assets/packs/press/merch-war-defense.webp",
  "assets/packs/press/her-0.webp",
  "assets/packs/press/her-1.webp",
  "assets/packs/press/her-2.webp",
  "assets/packs/press/her-3.webp",
  "assets/packs/press/her-4.webp",
  "assets/packs/press/her-5.webp",
  "assets/packs/press/her-6.webp",
  "assets/packs/press/her-7.webp",
  "assets/packs/press/merch-women-of-science.webp",
  "assets/packs/press/merch-world-histories.webp",
  "assets/packs/press/merch-writers-reporters.webp",
  "assets/packs/press/nightsignals.webp",
  // End printed store wrappers
  "campaign-art/belt-of-venus.webp", "campaign-art/brass-rubbing.webp", "campaign-art/clear-01.svg",
  "campaign-art/clear-02.svg", "campaign-art/clear-03.svg", "campaign-art/clear-04.svg", "campaign-art/clear-05.svg",
  "campaign-art/clear-06.svg", "campaign-art/clear-07.svg", "campaign-art/clear-08.svg", "campaign-art/clear-09.svg",
  "campaign-art/clear-10.svg", "campaign-art/clear-11.svg", "campaign-art/clear-12.svg", "campaign-art/clear-13.svg",
  "campaign-art/clear-14.svg", "campaign-art/clear-15.svg", "campaign-art/clear-16.svg", "campaign-art/clear-17.svg",
  "campaign-art/clear-18.svg", "campaign-art/clear-19.svg", "campaign-art/clear-20.svg", "campaign-art/clear-21.svg",
  "campaign-art/clear-22.svg", "campaign-art/clear-23.svg", "campaign-art/clear-24.svg", "campaign-art/clear-25.svg",
  "campaign-art/clear-26.svg", "campaign-art/clear-27.svg", "campaign-art/clear-28.svg", "campaign-art/clear-29.svg",
  "campaign-art/clear-30.svg", "campaign-art/clear-31.svg", "campaign-art/clear-32.svg", "campaign-art/clear-33.svg",
  "campaign-art/clear-34.svg", "campaign-art/clear-35.svg", "campaign-art/clear-36.svg", "campaign-art/discovery-03.svg",
  "campaign-art/discovery-06.svg", "campaign-art/discovery-09.svg", "campaign-art/discovery-12.svg", "campaign-art/discovery-15.svg",
  "campaign-art/discovery-18.svg", "campaign-art/discovery-21.svg", "campaign-art/discovery-24.svg", "campaign-art/discovery-27.svg",
  "campaign-art/discovery-30.svg", "campaign-art/discovery-33.svg", "campaign-art/discovery-36.svg", "campaign-art/greenwich-time-signal.svg",
  "campaign-art/gyotaku.webp", "campaign-art/leading-lights.webp", "campaign-art/moonbow.webp", "campaign-art/speaking-clock.webp",
  "campaign-art/stanhope-optical-bijou.webp", "campaign-art/tactile-paving.webp", "campaign-art/tarendo-river.webp", "campaign-art/two-ocean-pass.webp",
  "campaign-art/uranium-glass.webp", "campaign-art/wrapper-1.svg", "campaign-art/wrapper-2.svg", "campaign-art/wrapper-3.svg",
  "campaign.js", "campaign.css", "campaign-collection.js", "campaign-collection.css",
  "campaign-act1.js", "campaign-act2.js", "campaign-act3.js",
  "data/articles-01.js", "data/articles-02.js", "data/articles-03.js", "data/articles-04.js", "data/articles-05.js", "data/articles-06.js", "data/articles-07.js", "data/articles-08.js", "data/articles-09.js", "data/articles-10.js", "data/articles-11.js", "data/articles-12.js", "data/pack-index.js", "data/deck-index.js", "data/categories.js", "world-atlas.js", "world-atlas.css", "catalog-browser.js", "merch.js", "data/pocket-series.js", "data/famous-faces.js", "merch-art.js", "pack-search.js", "storefront.js", "storefront.css", "shop.css",
  "assets/packs/nightglass-wikitcg.svg", "assets/packs/workshop-wikitcg.svg", "assets/packs/detour-wikitcg.svg", "./", "account.js", "exchange.js", "counter.js", "pocket.js", "decks.js", "expansion.css", "transit-catalog.js", "stranded-page.js", "stranded-page.css", "assets/packs/transit-wikitcg.svg", "manifest.webmanifest", "base.css", "app.js", "catalog.js", "annual-readership.js", "engine.js",
  "exclusive-catalog.js", "packs.js", "pack-room.js", "pack-room.css", "hunts.js", "hunts.css",
  "chapter-two.js", "celebration.js", "celebration.css",
  ...["nightglass", "workshop", "detour"].map(id => "assets/packs/" + id + ".webp"),
  "notes-natural.js", "notes-inventions.js", "notes-field.js",
  "second-printings.js", "pack-progress.js", "pack-progress.css", "binder.js", "binder-sales.js", "binder.css", "notebooks.js", "notebooks.css", "living-art.js", "living-art.css", "story.js", "story.css", "assets/pack-wikitcg.svg",
  "tear.js", "tear.css", "pack-stack.js", "pack-stack.css",
  "assets/letter.webp", "assets/chart.svg", "assets/icon-192.png",
  "assets/icon-512.png", "assets/apple-touch-icon.png",
  ...cardIds.map(id => "assets/cards/" + id + ".webp"),
  ...["slinky", "hotair", "discoball", "dodo", "opal", "pulsar"].map(id => "assets/fullart/" + id + ".webp"),
  ...["luna", "aurora", "nautilus", "orrery"].map(id => "assets/illustrator/" + id + ".webp")
];
files.push('data/cabinet-editions.js', ...["finger-tricks","blue-line-supply","night-shift","circuit-surplus","upload-studio","dial-up-folklore","the-feed","porcelain-borough","statehouse-colors","port-of-colors","form-function","afterglow-atelier"].map(slug => 'assets/packs/press/cabinet-' + slug + '.webp'));
files.push('data/weird-desk.js', ...["swear-jar","spare-parts","incident-report","animals-on-payroll","questionable-buffet","beaded-curtain-video"].map(slug => 'assets/packs/press/weird-' + slug + '.svg'));
files.push('night-twelve.js','night-twelve.css');
files.push('monthly-hunt.js','monthly.js','monthly.css');
files.push('night-reply.js','night-reply.css');
files.push('night-ledger.js','night-ledger.css');
files.push('night-fourth.js','night-fourth.css');
files.push('data/deck-checklists.js','data/open-stacks.js','open-stacks.js');
files.push(...["mammals","birds","reptiles","fishes","insects","amphibians","fur-and-feathers","cold-blooded","shell-collectors","jointed-legs","breeds-and-hybrids","in-bloom","beyond-flowers","fungi-and-lichens","under-the-microscope","fields-and-farms","applied-biology","medical-instruments","anatomy-lab","inside-a-cell","the-inheritance-file","life-processes","webs-of-life","celestial-objects","beyond-the-milky-way","planetary-orbits","the-observers-chart","stellar-life","units-and-scales","scientific-principles","research-methods","carbon-compounds","salts-and-ions","chemical-principles","the-separation-lab","elements-and-molecules","rock-record","weather-station","the-water-cycle","shaping-the-land","earth-systems","mechanical-laws","electric-fields","subatomic-world","light-and-waves","matter-and-energy","cities-of-asia","cities-of-africa","europe-and-russia","across-the-americas","pacific-cities","urban-planning","island-maps","world-waters","peaks-and-volcanoes","protected-landscapes","regions-of-africa","regions-of-asia","european-regions","north-american-regions","south-american-regions","oceania-and-antarctica","energy-supply","factory-floor","the-tool-wall","public-works","roads-and-rails","transit-networks","flight-log","ships-at-sea","electronics-lab","telecom-and-print","the-software-library","hardware-and-memory","networks-and-computing","newsroom","language-families","cultural-traditions","how-we-communicate","school-days","social-life","inside-the-mind","the-sociologist","the-kitchen-table","the-wardrobe","family-ties","around-the-house","company-directory","case-law","in-government","the-economy","organizations","military-history","abrahamic-religions","eastern-religions","myths-and-legends","the-philosophy-shelf","spiritual-traditions","listening-booth","the-visual-arts","built-forms","cultural-landmarks","on-the-stage","sculptors-and-painters","designers-and-architects","the-image-makers","concert-hall","recording-artists","dancers-and-actors","on-television","comedy-and-variety","the-directors-chair","production-credits","poets-and-lyricists","prose-and-comics","playwrights","broadcast-and-sports","the-editorial-desk","ancient-leaders","postclassical-rulers","early-modern-leaders","modern-statespeople","contemporary-leaders","christian-lives","figures-in-islam","jewish-lives","dharmic-teachers","physicists-and-chemists","biologists-and-physicians","early-scientists","minds-in-mathematics","engineers-and-astronomers","teams-and-leagues","behind-the-sidelines","skates-clubs-and-engines","individual-champions","on-the-field","games-people-play","clubs-and-competitions","leisure-time","antiquity-and-prehistory","medieval-worlds","early-modern-world","the-industrial-age","since-1945","historic-sites","medical-practice","health-and-fitness","medical-reference","the-pharmacy","lives-in-philosophy","writing-history","mapping-humanity","public-thinkers","scholars-and-critics","lines-and-shapes","numbers-and-variables","rates-of-change","the-building-blocks","applied-problems"].map(slug=>'assets/packs/press/folio-'+slug+'.svg')); // Open Stacks
for (const series of ['paper','textile','wild','sky']) {
  files.push('press-'+series+'.js', 'press-'+series+'.css');
}
files.push('assets/cards/social-media.webp','data/art-supplements.js','data/article-leads.js','data/article-photos.js','article-prints.css',
  'assets/atlas/q355-article.png',
  ...['q11471','q23054','q2513','q5604','q5604-home','q5604-gale'].map(id=>'assets/atlas/'+id+'.jpg'),
  ...['q8216','q11660','q9448','q183337','q18756','q19020','q1215884'].map(id=>'assets/atlas/'+id+'-article.jpg'),
  ...['q405','q111','q193','q2','q118841','q351','q33609','q33741','q26685','q7343'].map(id=>'assets/atlas/'+id+'-view.jpg'));
const urls = files.map(path => new URL(path, scope).href);
const optionalTags = new URL("data/article-search-tags.js", scope).href;
const allowed = new Set([...urls, optionalTags]);
const photoRoot = new URL("assets/atlas/prints/", scope).href;
const indexUrl = new URL("index.html", scope).href;

async function validate(url, response) {
  if (!response.ok || response.redirected || response.type === "opaque" ||
      new URL(response.url).origin !== scope.origin) return false;
  const type = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (url === scope.href) {
    if (type !== "text/html") return false;
    const html = await response.clone().text();
    const tags = html.match(/<meta\b[^>]*>/gi) || [];
    return tags.some(tag =>
      /\bname\s*=\s*["']application-name["']/i.test(tag) &&
      /\bcontent\s*=\s*["']WikiTCG["']/i.test(tag)
    );
  }
  if (url.endsWith(".js")) return /^(text|application)\/(x-)?(javascript|ecmascript)$/.test(type);
  if (url.endsWith(".css")) return type === "text/css";
  if (url.endsWith(".webmanifest")) {
    if (type === "text/html") return false;
    const manifest = await response.clone().json();
    return manifest.name === "WikiTCG" && manifest.display === "standalone";
  }
  if (url.endsWith(".svg")) return type === "image/svg+xml";
  if (url.endsWith(".jpg")) return type === "image/jpeg";
  if (url.endsWith(".png")) return type === "image/png";
  return type === "image/webp";
}

async function storeFile(cache, url) {
  const response = await fetch(url, {
    credentials: "same-origin", mode: "same-origin", redirect: "error", cache: "reload"
  });
  if (!(await validate(url, response))) throw new Error("Incomplete game edition.");
  await cache.put(url, response);
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    for (let start = 0; start < urls.length; start += 5) {
      const results = await Promise.allSettled(urls.slice(start, start + 5).map(url => storeFile(cache, url)));
      if (results.some(result => result.status === "rejected")) {
        await caches.delete(cacheName);
        throw new Error("Offline copy could not be completed.");
      }
    }
    try { await storeFile(cache, optionalTags); } catch { /* Literal search still works offline. */ }
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const previous = (await caches.keys()).filter(name => name.startsWith(cachePrefix) && name !== cacheName);
    await Promise.all(previous.map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || request.headers.has("range")) return;
  const url = new URL(request.url);
  // Exact paths keep authentication, callbacks, Wikipedia, and future private
  // routes outside the offline handler.
  if (url.origin !== scope.origin || url.search) return;
  url.hash = "";
  const key = url.href === indexUrl ? scope.href : url.href;
  // Store the large collection of second views only when a collector opens one.
  const photo = key.startsWith(photoRoot) && /^q\d{1,11}[abc]?\.jpg$/.test(key.slice(photoRoot.length));
  if (!photo && !allowed.has(key)) return;
  if (request.mode === "navigate" && key !== scope.href) return;

  event.respondWith((async () => {
    try {
      // Online access always goes through the owner's normal sign-in flow.
      // HTTP denials, sign-in redirects, and server errors pass through intact.
      const response = await fetch(request, { cache: "no-cache" });
      if (photo && await validate(key, response)) {
        try {
          const cache = await caches.open(cacheName);
          await cache.put(key, response.clone());
        } catch { /* Full storage must not hide the online photo. */ }
      }
      return response;
    } catch (networkError) {
      const saved = await (await caches.open(cacheName)).match(key);
      if (saved) return saved;
      throw networkError;
    }
  })());
});



