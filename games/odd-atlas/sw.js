"use strict";

// Bump for every release. A new worker only activates once its whole edition
// is available offline and the previous edition's clients have closed.
const edition = "atlas-6.0.0-night-inventory.2";
const scope = new URL(self.registration.scope);
const cachePrefix = "odd-atlas:" + scope.pathname + ":";
const cacheName = cachePrefix + edition;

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
const files = [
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
  "./", "account.js", "exchange.js", "counter.js", "pocket.js", "decks.js", "expansion.css", "transit-catalog.js", "stranded-page.js", "stranded-page.css", "assets/packs/transit-wikitcg.svg", "manifest.webmanifest", "base.css", "app.js", "catalog.js", "engine.js",
  "exclusive-catalog.js", "packs.js", "pack-room.js", "pack-room.css", "hunts.js", "hunts.css",
  "chapter-two.js", "celebration.js", "celebration.css",
  ...["nightglass", "workshop", "detour"].map(id => "assets/packs/" + id + "-wikitcg.svg"),
  "notes-natural.js", "notes-inventions.js", "notes-field.js",
  "binder.js", "binder.css", "living-art.js", "living-art.css", "story.js", "story.css", "assets/pack-wikitcg.svg",
  "tear.js", "tear.css", "pack-stack.js", "pack-stack.css",
  "assets/letter.webp", "assets/chart.svg", "assets/icon-192.png",
  "assets/icon-512.png", "assets/apple-touch-icon.png",
  ...cardIds.map(id => "assets/cards/" + id + ".webp"),
  ...["slinky", "hotair", "discoball", "dodo", "opal", "pulsar"].map(id => "assets/fullart/" + id + ".webp"),
  ...["luna", "aurora", "nautilus", "orrery"].map(id => "assets/illustrator/" + id + ".webp")
];
const urls = files.map(path => new URL(path, scope).href);
const allowed = new Set(urls);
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
      /\bcontent\s*=\s*["'](?:WikiTCG|Odd Atlas)["']/i.test(tag)
    );
  }
  if (url.endsWith(".js")) return /^(text|application)\/(x-)?(javascript|ecmascript)$/.test(type);
  if (url.endsWith(".css")) return type === "text/css";
  if (url.endsWith(".webmanifest")) {
    if (type === "text/html") return false;
    const manifest = await response.clone().json();
    return ["WikiTCG", "Odd Atlas"].includes(manifest.name) && manifest.display === "standalone";
  }
  if (url.endsWith(".svg")) return type === "image/svg+xml";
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
  if (!allowed.has(key)) return;
  if (request.mode === "navigate" && key !== scope.href) return;

  event.respondWith((async () => {
    try {
      // Online access always goes through the owner's normal sign-in flow.
      // HTTP denials, sign-in redirects, and server errors pass through intact.
      return await fetch(request, { cache: "no-cache" });
    } catch (networkError) {
      const saved = await (await caches.open(cacheName)).match(key);
      if (saved) return saved;
      throw networkError;
    }
  })());
});
