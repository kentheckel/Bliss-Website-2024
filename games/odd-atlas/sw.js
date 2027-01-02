"use strict";

// Bump for every release. A new worker only activates once its whole edition
// is available offline and the previous edition's clients have closed.
const edition = "wikitcg-photo-issues-1";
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
  "identity.css","identity.js","collector-desk.css","feedback.js","final-hunt.js","final-hunt.css","archives.js","archives.css","race-duel.js","race-duel.css","night-discovery.js","night-clues.js","night-wanted.css","night-club.js","night-club.css","workshop.css","machine-art.js","workshop.js","night-books.js","night-books.css","night-packs.js","night-packs.css","night-bounties.js","night-clerk.js","night.js","night.css","friend-trades.js","friend-trades.css","compare.js","compare.css","social.js","friends.js","friends.css","share-print.js","share-print.css","binder-files.js","filing-dialog.js","filing-dialog.css","collection-value.js","inspect-card.js","inspect-card.css","print-viewer.js","my-cards.css",
  "collector-gear.js","menus.css","marketplace.css","print-editions.js","print-editions.css","assets/illustrator/cube.webp","assets/illustrator/q74363.webp","assets/illustrator/q30535.webp","assets/illustrator/q2191516.webp","data/edition-register.js","assets/illustrator/q30178.webp","assets/illustrator/q193.webp","assets/illustrator/q243.webp",
  "rabbit-holes.js","rabbit-holes.css","mastery.js","mastery.css","trades.js","trades.css","press.js","press.css","museum.js","museum.css","club.js","club.css","card-almanac.js","market-history.js","sales-trends.js","bulk-list.js","bulk-list.css","collector-market.js","assets/portraits/q171344.webp","assets/portraits/q130777.webp",
  "data/pack-photos.js",
  // Photo wrappers
  "assets/packs/photos/midnight.svg",
  "assets/packs/photos/nightglass.svg",
  "assets/packs/photos/workshop.svg",
  "assets/packs/photos/detour.svg",
  "assets/packs/photos/transit.svg",
  "assets/packs/photos/nightsignals.svg",
  "assets/packs/photos/fossilcabinet.svg",
  "assets/packs/photos/instruments.svg",
  "assets/packs/photos/desktreasures.svg",
  "assets/packs/photos/fieldnotes.svg",
  "assets/packs/photos/artsplay.svg",
  "assets/packs/photos/merch-architecture-landmarks.svg",
  "assets/packs/photos/atlas-611adc7456ce49c8.svg",
  "assets/packs/photos/atlas-022f0fcd31bcd8c8.svg",
  "assets/packs/photos/atlas-65b1c8a2de6712bb.svg",
  "assets/packs/photos/atlas-7cbbd18005e96b19.svg",
  "assets/packs/photos/atlas-451258e9cbce8703.svg",
  "assets/packs/photos/merch-the-art-museum.svg",
  "assets/packs/photos/merch-inside-the-body.svg",
  "assets/packs/photos/merch-cells-genes-molecules.svg",
  "assets/packs/photos/merch-the-living-world.svg",
  "assets/packs/photos/atlas-33545a8fe8030f92.svg",
  "assets/packs/photos/merch-animal-kingdom.svg",
  "assets/packs/photos/atlas-58f8730281d97ed5.svg",
  "assets/packs/photos/merch-medicine-health.svg",
  "assets/packs/photos/merch-stars-galaxies.svg",
  "assets/packs/photos/merch-the-elements.svg",
  "assets/packs/photos/merch-planet-earth.svg",
  "assets/packs/photos/merch-forces-of-nature.svg",
  "assets/packs/photos/merch-how-we-measure.svg",
  "assets/packs/photos/merch-fashion-fabric.svg",
  "assets/packs/photos/atlas-082b26444a40433b.svg",
  "assets/packs/photos/merch-family-growing-up.svg",
  "assets/packs/photos/merch-life-at-home.svg",
  "assets/packs/photos/atlas-71c0e604889c313a.svg",
  "assets/packs/photos/merch-sports-games.svg",
  "assets/packs/photos/merch-cities-of-the-world.svg",
  "assets/packs/photos/merch-nations-regions.svg",
  "assets/packs/photos/atlas-f539a14ae7410e97.svg",
  "assets/packs/photos/merch-mountains-rivers-maps.svg",
  "assets/packs/photos/atlas-7ef4756347b2e098.svg",
  "assets/packs/photos/merch-the-ancient-world.svg",
  "assets/packs/photos/atlas-401bc4817714caf1.svg",
  "assets/packs/photos/atlas-aa45a8c345aa571e.svg",
  "assets/packs/photos/atlas-90cde78bfda8a66a.svg",
  "assets/packs/photos/merch-world-histories.svg",
  "assets/packs/photos/merch-the-historians-desk.svg",
  "assets/packs/photos/merch-numbers-algebra.svg",
  "assets/packs/photos/atlas-03021f6731d3e3fe.svg",
  "assets/packs/photos/merch-patterns-proofs.svg",
  "assets/packs/photos/atlas-8a9d5726dfc27cf0.svg",
  "assets/packs/photos/atlas-0d71633c1f69f91b.svg",
  "assets/packs/photos/merch-business-empires.svg",
  "assets/packs/photos/atlas-c73130747fc2eb1e.svg",
  "assets/packs/photos/merch-stage-screen-stars.svg",
  "assets/packs/photos/atlas-a4922fc429299484.svg",
  "assets/packs/photos/merch-writers-reporters.svg",
  "assets/packs/photos/merch-commanders-revolutionaries.svg",
  "assets/packs/photos/merch-musicians-artists.svg",
  "assets/packs/photos/merch-thinkers-historians.svg",
  "assets/packs/photos/merch-rulers-statespeople.svg",
  "assets/packs/photos/merch-lives-of-faith.svg",
  "assets/packs/photos/merch-inventors-scientists.svg",
  "assets/packs/photos/merch-sporting-greats.svg",
  "assets/packs/photos/atlas-0b09a65ff0bb338f.svg",
  "assets/packs/photos/atlas-421a044d38b1c0f3.svg",
  "assets/packs/photos/atlas-94022b5b177e3938.svg",
  "assets/packs/photos/atlas-abd4e8dbf7b04e5e.svg",
  "assets/packs/photos/merch-belief-ritual.svg",
  "assets/packs/photos/merch-philosophy-belief.svg",
  "assets/packs/photos/merch-money-power.svg",
  "assets/packs/photos/merch-cultures-communities.svg",
  "assets/packs/photos/atlas-37fc1697fc966e9b.svg",
  "assets/packs/photos/merch-diplomacy-government.svg",
  "assets/packs/photos/atlas-c4b972e5a280ec96.svg",
  "assets/packs/photos/atlas-c9dae0b3ada6984f.svg",
  "assets/packs/photos/atlas-760a6b133865cfe5.svg",
  "assets/packs/photos/atlas-a921677d7ddde7e8.svg",
  "assets/packs/photos/merch-society-in-focus.svg",
  "assets/packs/photos/merch-war-defense.svg",
  "assets/packs/photos/atlas-aed0cacdaeef2fb1.svg",
  "assets/packs/photos/merch-computers-circuits.svg",
  "assets/packs/photos/merch-engineering-invention.svg",
  "assets/packs/photos/merch-machines-industry.svg",
  "assets/packs/photos/atlas-0f2069939b3da3ec.svg",
  "assets/packs/photos/merch-signals-screens.svg",
  "assets/packs/photos/merch-getting-there.svg",
  "assets/packs/photos/atlas-9e39fe9a65d47826.svg",
  "assets/packs/photos/atlas-313261869da19a50.svg",
  "assets/packs/photos/atlas-e82b8c6fb7b79991.svg",
  "assets/packs/photos/atlas-8a2a8d835c7e6bb1.svg",
  "assets/packs/photos/atlas-ae63a8ffc9603997.svg",
  "assets/packs/photos/atlas-b20aba07436c9404.svg",
  "assets/packs/photos/atlas-20ef245532e76ca6.svg",
  "assets/packs/photos/atlas-92ba7a57d73809a6.svg",
  "assets/packs/photos/merch-game-night.svg",
  "assets/packs/photos/merch-on-thin-ice.svg",
  "assets/packs/photos/merch-birdwatchers-field-guide.svg",
  "assets/packs/photos/merch-from-pooch-to-panther.svg",
  "assets/packs/photos/merch-reef-open-ocean.svg",
  "assets/packs/photos/merch-synths-strings-keys.svg",
  "assets/packs/photos/merch-founding-the-web.svg",
  "assets/packs/photos/merch-how-movies-move.svg",
  "assets/packs/photos/merch-legends-of-the-pitch.svg",
  "assets/packs/photos/merch-the-animation-studio.svg",
  "assets/packs/photos/merch-women-of-science.svg",
  "assets/packs/photos/merch-court-champions.svg",
  "assets/packs/photos/merch-japan-in-maps.svg",
  "assets/packs/photos/merch-the-jazz-room.svg",
  "assets/packs/photos/merch-rulers-of-the-ancient-world.svg",
  "assets/packs/photos/merch-the-architects-studio.svg",
  "assets/packs/photos/merch-screen-actors.svg",
  "assets/packs/photos/merch-film-directors.svg",
  "assets/packs/photos/merch-jazz-players.svg",
  "assets/packs/photos/merch-artists-at-work.svg",
  "assets/packs/photos/merch-lives-in-science.svg",
  "assets/packs/photos/merch-inventors-at-work.svg",
  "assets/packs/photos/merch-the-writers-desk.svg",
  "assets/packs/photos/merch-expeditions.svg",
  "assets/packs/photos/merch-company-founders.svg",
  "assets/packs/photos/merch-sporting-lives.svg",
  "assets/packs/photos/merch-jazz-players-select.svg",
  "assets/packs/photos/merch-film-directors-select.svg",
  "assets/packs/photos/merch-coastal-waters.svg",
  "assets/packs/photos/merch-raptor-watch.svg",
  "assets/packs/photos/merch-mammal-cabinet.svg",
  "assets/packs/photos/merch-flight-hardware.svg",
  "assets/packs/photos/merch-steam-and-steel.svg",
  "assets/packs/photos/merch-bridges-worth-crossing.svg",
  "assets/packs/photos/merch-puzzle-drawer.svg",
  "assets/packs/photos/merch-deep-sea-encounters.svg",
  "assets/packs/photos/merch-fossil-hall.svg",
  "assets/packs/photos/merch-after-the-eruption.svg",
  "assets/packs/photos/merch-the-spice-cabinet.svg",
  "assets/packs/photos/merch-the-orchestra-pit.svg",
  "assets/packs/photos/merch-the-night-sky.svg",
  "assets/packs/photos/merch-at-the-arcade.svg",
  "assets/packs/photos/merch-on-the-ice-sheet.svg",
  "assets/packs/photos/merch-film-before-sound.svg",
  "assets/packs/photos/merch-around-the-board.svg",
  "assets/packs/photos/merch-island-hopping.svg",
  "assets/packs/photos/merch-from-the-darkroom.svg",
  "assets/packs/photos/merch-the-gem-case.svg",
  "assets/packs/photos/merch-birds-on-the-water.svg",
  "assets/packs/photos/merch-world-of-type.svg",
  "assets/packs/photos/merch-moonwalkers-and-crews.svg",
  "assets/packs/photos/merch-the-billion-dollar-aisle.svg",
  "assets/packs/photos/merch-rogues-gallery.svg",
  "assets/packs/photos/merch-the-face-you-know.svg",
  "assets/packs/photos/merch-one-name.svg",
  "assets/packs/photos/merch-a-century-of-dictatorship.svg",
  "assets/packs/photos/merch-whos-under-there.svg",
  "assets/packs/photos/merch-alter-egos.svg",
  "assets/packs/photos/merch-the-heist-museum.svg",
  "assets/packs/photos/merch-six-degrees-of-movies.svg",
  "assets/packs/photos/merch-before-they-were-famous.svg",
  "assets/packs/photos/cabinet-finger-tricks.svg",
  "assets/packs/photos/cabinet-blue-line-supply.svg",
  "assets/packs/photos/cabinet-night-shift.svg",
  "assets/packs/photos/cabinet-circuit-surplus.svg",
  "assets/packs/photos/cabinet-upload-studio.svg",
  "assets/packs/photos/cabinet-dial-up-folklore.svg",
  "assets/packs/photos/cabinet-the-feed.svg",
  "assets/packs/photos/cabinet-porcelain-borough.svg",
  "assets/packs/photos/cabinet-statehouse-colors.svg",
  "assets/packs/photos/cabinet-port-of-colors.svg",
  "assets/packs/photos/cabinet-form-function.svg",
  "assets/packs/photos/cabinet-afterglow-atelier.svg",
  "assets/packs/photos/weird-swear-jar.svg",
  "assets/packs/photos/weird-spare-parts.svg",
  "assets/packs/photos/weird-incident-report.svg",
  "assets/packs/photos/weird-animals-on-payroll.svg",
  "assets/packs/photos/weird-questionable-buffet.svg",
  "assets/packs/photos/weird-beaded-curtain-video.svg",
  "assets/packs/photos/portrait-1.svg",
  "assets/packs/photos/portrait-2.svg",
  "assets/packs/photos/portrait-3.svg",
  "assets/packs/photos/portrait-4.svg",
  "assets/packs/photos/portrait-5.svg",
  "assets/packs/photos/portrait-6.svg",
  "assets/packs/photos/portrait-7.svg",
  "assets/packs/photos/weekly-string-theory.svg",
  "assets/packs/photos/weekly-orchard.svg",
  "assets/packs/photos/folio-mammals.svg",
  "assets/packs/photos/folio-birds.svg",
  "assets/packs/photos/folio-reptiles.svg",
  "assets/packs/photos/folio-fishes.svg",
  "assets/packs/photos/folio-insects.svg",
  "assets/packs/photos/folio-amphibians.svg",
  "assets/packs/photos/folio-fur-and-feathers.svg",
  "assets/packs/photos/folio-cold-blooded.svg",
  "assets/packs/photos/folio-shell-collectors.svg",
  "assets/packs/photos/folio-jointed-legs.svg",
  "assets/packs/photos/folio-breeds-and-hybrids.svg",
  "assets/packs/photos/folio-in-bloom.svg",
  "assets/packs/photos/folio-beyond-flowers.svg",
  "assets/packs/photos/folio-fungi-and-lichens.svg",
  "assets/packs/photos/folio-under-the-microscope.svg",
  "assets/packs/photos/folio-fields-and-farms.svg",
  "assets/packs/photos/folio-applied-biology.svg",
  "assets/packs/photos/folio-medical-instruments.svg",
  "assets/packs/photos/folio-anatomy-lab.svg",
  "assets/packs/photos/folio-inside-a-cell.svg",
  "assets/packs/photos/folio-the-inheritance-file.svg",
  "assets/packs/photos/folio-life-processes.svg",
  "assets/packs/photos/folio-webs-of-life.svg",
  "assets/packs/photos/folio-celestial-objects.svg",
  "assets/packs/photos/folio-beyond-the-milky-way.svg",
  "assets/packs/photos/folio-planetary-orbits.svg",
  "assets/packs/photos/folio-the-observers-chart.svg",
  "assets/packs/photos/folio-stellar-life.svg",
  "assets/packs/photos/folio-units-and-scales.svg",
  "assets/packs/photos/folio-scientific-principles.svg",
  "assets/packs/photos/folio-research-methods.svg",
  "assets/packs/photos/folio-carbon-compounds.svg",
  "assets/packs/photos/folio-salts-and-ions.svg",
  "assets/packs/photos/folio-chemical-principles.svg",
  "assets/packs/photos/folio-the-separation-lab.svg",
  "assets/packs/photos/folio-elements-and-molecules.svg",
  "assets/packs/photos/folio-rock-record.svg",
  "assets/packs/photos/folio-weather-station.svg",
  "assets/packs/photos/folio-the-water-cycle.svg",
  "assets/packs/photos/folio-shaping-the-land.svg",
  "assets/packs/photos/folio-earth-systems.svg",
  "assets/packs/photos/folio-mechanical-laws.svg",
  "assets/packs/photos/folio-electric-fields.svg",
  "assets/packs/photos/folio-subatomic-world.svg",
  "assets/packs/photos/folio-light-and-waves.svg",
  "assets/packs/photos/folio-matter-and-energy.svg",
  "assets/packs/photos/folio-cities-of-asia.svg",
  "assets/packs/photos/folio-cities-of-africa.svg",
  "assets/packs/photos/folio-europe-and-russia.svg",
  "assets/packs/photos/folio-across-the-americas.svg",
  "assets/packs/photos/folio-pacific-cities.svg",
  "assets/packs/photos/folio-urban-planning.svg",
  "assets/packs/photos/folio-island-maps.svg",
  "assets/packs/photos/folio-world-waters.svg",
  "assets/packs/photos/folio-peaks-and-volcanoes.svg",
  "assets/packs/photos/folio-protected-landscapes.svg",
  "assets/packs/photos/folio-regions-of-africa.svg",
  "assets/packs/photos/folio-regions-of-asia.svg",
  "assets/packs/photos/folio-european-regions.svg",
  "assets/packs/photos/folio-north-american-regions.svg",
  "assets/packs/photos/folio-south-american-regions.svg",
  "assets/packs/photos/folio-oceania-and-antarctica.svg",
  "assets/packs/photos/folio-energy-supply.svg",
  "assets/packs/photos/folio-factory-floor.svg",
  "assets/packs/photos/folio-the-tool-wall.svg",
  "assets/packs/photos/folio-public-works.svg",
  "assets/packs/photos/folio-roads-and-rails.svg",
  "assets/packs/photos/folio-transit-networks.svg",
  "assets/packs/photos/folio-flight-log.svg",
  "assets/packs/photos/folio-ships-at-sea.svg",
  "assets/packs/photos/folio-electronics-lab.svg",
  "assets/packs/photos/folio-telecom-and-print.svg",
  "assets/packs/photos/folio-the-software-library.svg",
  "assets/packs/photos/folio-hardware-and-memory.svg",
  "assets/packs/photos/folio-networks-and-computing.svg",
  "assets/packs/photos/folio-newsroom.svg",
  "assets/packs/photos/folio-language-families.svg",
  "assets/packs/photos/folio-cultural-traditions.svg",
  "assets/packs/photos/folio-how-we-communicate.svg",
  "assets/packs/photos/folio-school-days.svg",
  "assets/packs/photos/folio-social-life.svg",
  "assets/packs/photos/folio-inside-the-mind.svg",
  "assets/packs/photos/folio-the-sociologist.svg",
  "assets/packs/photos/folio-the-kitchen-table.svg",
  "assets/packs/photos/folio-the-wardrobe.svg",
  "assets/packs/photos/folio-family-ties.svg",
  "assets/packs/photos/folio-around-the-house.svg",
  "assets/packs/photos/folio-company-directory.svg",
  "assets/packs/photos/folio-case-law.svg",
  "assets/packs/photos/folio-in-government.svg",
  "assets/packs/photos/folio-the-economy.svg",
  "assets/packs/photos/folio-organizations.svg",
  "assets/packs/photos/folio-military-history.svg",
  "assets/packs/photos/folio-abrahamic-religions.svg",
  "assets/packs/photos/folio-eastern-religions.svg",
  "assets/packs/photos/folio-myths-and-legends.svg",
  "assets/packs/photos/folio-the-philosophy-shelf.svg",
  "assets/packs/photos/folio-spiritual-traditions.svg",
  "assets/packs/photos/folio-listening-booth.svg",
  "assets/packs/photos/folio-the-visual-arts.svg",
  "assets/packs/photos/folio-built-forms.svg",
  "assets/packs/photos/folio-cultural-landmarks.svg",
  "assets/packs/photos/folio-on-the-stage.svg",
  "assets/packs/photos/folio-sculptors-and-painters.svg",
  "assets/packs/photos/folio-designers-and-architects.svg",
  "assets/packs/photos/folio-the-image-makers.svg",
  "assets/packs/photos/folio-concert-hall.svg",
  "assets/packs/photos/folio-recording-artists.svg",
  "assets/packs/photos/folio-dancers-and-actors.svg",
  "assets/packs/photos/folio-on-television.svg",
  "assets/packs/photos/folio-comedy-and-variety.svg",
  "assets/packs/photos/folio-the-directors-chair.svg",
  "assets/packs/photos/folio-production-credits.svg",
  "assets/packs/photos/folio-poets-and-lyricists.svg",
  "assets/packs/photos/folio-prose-and-comics.svg",
  "assets/packs/photos/folio-playwrights.svg",
  "assets/packs/photos/folio-broadcast-and-sports.svg",
  "assets/packs/photos/folio-the-editorial-desk.svg",
  "assets/packs/photos/folio-ancient-leaders.svg",
  "assets/packs/photos/folio-postclassical-rulers.svg",
  "assets/packs/photos/folio-early-modern-leaders.svg",
  "assets/packs/photos/folio-modern-statespeople.svg",
  "assets/packs/photos/folio-contemporary-leaders.svg",
  "assets/packs/photos/folio-christian-lives.svg",
  "assets/packs/photos/folio-figures-in-islam.svg",
  "assets/packs/photos/folio-jewish-lives.svg",
  "assets/packs/photos/folio-dharmic-teachers.svg",
  "assets/packs/photos/folio-physicists-and-chemists.svg",
  "assets/packs/photos/folio-biologists-and-physicians.svg",
  "assets/packs/photos/folio-early-scientists.svg",
  "assets/packs/photos/folio-minds-in-mathematics.svg",
  "assets/packs/photos/folio-engineers-and-astronomers.svg",
  "assets/packs/photos/folio-teams-and-leagues.svg",
  "assets/packs/photos/folio-behind-the-sidelines.svg",
  "assets/packs/photos/folio-skates-clubs-and-engines.svg",
  "assets/packs/photos/folio-individual-champions.svg",
  "assets/packs/photos/folio-on-the-field.svg",
  "assets/packs/photos/folio-games-people-play.svg",
  "assets/packs/photos/folio-clubs-and-competitions.svg",
  "assets/packs/photos/folio-leisure-time.svg",
  "assets/packs/photos/folio-antiquity-and-prehistory.svg",
  "assets/packs/photos/folio-medieval-worlds.svg",
  "assets/packs/photos/folio-early-modern-world.svg",
  "assets/packs/photos/folio-the-industrial-age.svg",
  "assets/packs/photos/folio-since-1945.svg",
  "assets/packs/photos/folio-historic-sites.svg",
  "assets/packs/photos/folio-medical-practice.svg",
  "assets/packs/photos/folio-health-and-fitness.svg",
  "assets/packs/photos/folio-medical-reference.svg",
  "assets/packs/photos/folio-the-pharmacy.svg",
  "assets/packs/photos/folio-lives-in-philosophy.svg",
  "assets/packs/photos/folio-writing-history.svg",
  "assets/packs/photos/folio-mapping-humanity.svg",
  "assets/packs/photos/folio-public-thinkers.svg",
  "assets/packs/photos/folio-scholars-and-critics.svg",
  "assets/packs/photos/folio-lines-and-shapes.svg",
  "assets/packs/photos/folio-numbers-and-variables.svg",
  "assets/packs/photos/folio-rates-of-change.svg",
  "assets/packs/photos/folio-the-building-blocks.svg",
  "assets/packs/photos/folio-applied-problems.svg",
  "assets/packs/photos/night-rejects.svg",
  "assets/packs/photos/night-evidence.svg",
  "assets/packs/photos/night-links.svg",
  "assets/packs/photos/night-wreck.svg",
  "assets/packs/photos/night-sheet.svg",
  "assets/packs/photos/night-regret.svg",
  "assets/packs/photos/campaign-1.svg",
  "assets/packs/photos/campaign-2.svg",
  "assets/packs/photos/campaign-3.svg",
  "assets/packs/photos/collector-edition.svg",
  // End photo wrappers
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
  "campaign-art/uranium-glass.webp",
  "campaign.js", "campaign.css", "campaign-collection.js", "campaign-collection.css",
  "campaign-act1.js", "campaign-act2.js", "campaign-act3.js",
  "data/articles-01.js", "data/articles-02.js", "data/articles-03.js", "data/articles-04.js", "data/articles-05.js", "data/articles-06.js", "data/articles-07.js", "data/articles-08.js", "data/articles-09.js", "data/articles-10.js", "data/articles-11.js", "data/articles-12.js", "data/pack-index.js", "data/deck-index.js", "data/categories.js", "world-atlas.js", "world-atlas.css", "catalog-browser.js", "merch.js", "data/pocket-series.js", "data/famous-faces.js", "merch-art.js", "pack-search.js", "storefront.js", "storefront.css", "shop.css",
  "./", "account.js", "exchange.js", "counter.js", "pocket.js", "decks.js", "expansion.css", "transit-catalog.js", "stranded-page.js", "stranded-page.css", "manifest.webmanifest", "base.css", "app.js", "catalog.js", "annual-readership.js", "engine.js",
  "exclusive-catalog.js", "packs.js", "pack-room.js", "pack-room.css", "hunts.js", "hunts.css",
  "chapter-two.js", "celebration.js", "celebration.css",
  "notes-natural.js", "notes-inventions.js", "notes-field.js",
  "second-printings.js", "pack-progress.js", "pack-progress.css", "binder.js", "binder-sales.js", "binder.css", "notebooks.js", "notebooks.css", "living-art.js", "living-art.css", "story.js", "story.css",
  "tear.js", "tear.css", "pack-stack.js", "pack-stack.css",
  "assets/letter.webp", "assets/chart.svg", "assets/icon-192.png",
  "assets/icon-512.png", "assets/apple-touch-icon.png",
  ...cardIds.map(id => "assets/cards/" + id + ".webp"),
  ...["slinky", "hotair", "discoball", "dodo", "opal", "pulsar"].map(id => "assets/fullart/" + id + ".webp"),
  ...["luna", "aurora", "nautilus", "orrery"].map(id => "assets/illustrator/" + id + ".webp")
];
files.push('data/cabinet-editions.js');
files.push('data/weird-desk.js');
files.push('night-twelve.js','night-twelve.css');
files.push('monthly-hunt.js','monthly.js','monthly.css');
files.push('night-reply.js','night-reply.css');
files.push('night-ledger.js','night-ledger.css');
files.push('night-fourth.js','night-fourth.css');
files.push('data/deck-checklists.js','data/open-stacks.js','open-stacks.js');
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



