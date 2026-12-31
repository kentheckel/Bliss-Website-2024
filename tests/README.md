# Client strategy release check

Build and run the authenticated local preview:

```sh
npm ci
npm run build
npm test
npm run dev
```

The local environment needs `ASFC_ADMIN_PASSWORD_HASH`, `ASFC_SESSION_SECRET`,
and `ASFC_MAINTENANCE=true`; see `RELEASE.md`. Never commit `.env.local`.
Run the strategy check with `ASFC_TEST_PASSWORD` set to the shared password:

```sh
node tests/client-strategies.cjs
```

`tests/release-browser.cjs` additionally tests sign-in, all 17 library files,
search, desktop/mobile layouts, deck navigation, reports and logout. It reads
the generated password from `.context/admin-access.txt`. `TEST_BASE_URL`
selects the preview (its default is localhost:5191).

The check uses installed Google Chrome on macOS. Elsewhere, install Playwright's
Chromium with `npx playwright install chromium`,
or set `CHROME_EXECUTABLE` to a browser executable. `TEST_BASE_URL` can override the
local server URL; use a URL ending in `/`.

The check covers all ten stories, portrait and supporting-image loading, removal
of obsolete note links, contact links, keyboard-operated details, layouts at
320/390/440/768px, the actual desktop folder entries, mobile strategy tabs,
minimize/restore and maximize/restore, invalid channel fallback, and preservation
of the landscape Spurs deck. It also checks for page errors and failed requests
for the strategy assets and channel portraits. Contact links are inspected only;
the test does not send messages.

Screenshots are written to `.context/strategy-*.png`. The server must serve the
whole repository, since the client pages use the existing portraits, Cam's
thumbnail example, Studio pages, and Spurs presentation.

## Paint persistence and collaboration

Run `npm run test:paint` after `npm ci`. This starts its own local fixture and
uses Chrome (or `CHROME_EXECUTABLE`, with Playwright Chromium as the fallback).
It exercises the real Paint UI against a controlled shared service, without
changing the public artwork. Coverage includes more than 1,000 saved pixels,
refresh/close/reopen, immediate cross-tab strokes, failed-save recovery,
successive colors on one cell, slow snapshot races, realtime updates, deletes,
and reconnect catch-up.

## WikiTCG Wikipedia links

Run these checks from the repository root with Node 24. They use disposable
collections and local responses for Wikipedia and the marketplace. No sign-in,
production purchase, or running server is needed.

```sh
npm ci
npx playwright install chromium webkit
npm run test:card-links
WEBKIT=1 npm run test:card-links:core
```

The Chromium run covers card interactions and related game flows. The WebKit
run repeats the core link checks. GitHub Actions runs both on relevant pull
requests and pushes to main. The workflow reports failures but does not set
branch protection or change Vercel deployment rules.

When adding a view, start from a known card in a browser fixture and call
`readWikipedia(card)` from `tests/helpers/card-wikipedia.cjs`. Selecting only
existing links would miss a removed footer. The helper taps the word, checks
the new tab against the card catalog, and checks that the game stayed put.
Assert view-specific state too, such as a selected print or sale draft. Use
`{article: expectedURL}` to require an exact section. Only check printed
credits that are actually shown. Story Archive cards use a separate detail
link, and a torn-off footer has no label to tap.

`npm test` includes the renderer inventory in `tests/wikitcg-card-renderers.test.js`.
When a new call site changes that inventory, add the interaction to the browser
suite before updating the count. The inventory catches known rendering APIs.
New wrappers or rendering APIs need a corresponding inventory rule.
