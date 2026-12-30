# Odd Atlas release log

## 2026-12-30 · Two ways to shop

Shop puts Booster Shop and Card Market side by side. Tap either illustrated button to switch. Each keeps its search and filters until you close the shop. One close returns to the game. Shop and the cash balance reopen the last department you selected on that device. The Pack Room’s booster shortcut, mount slots and binder links still open their specific destinations.

Search packs above the weekly visitor, check subject progress on the wrappers and see the daily discount before spending. The market puts Missing and In budget beside the results. Each listing shows its asking price, edition, float and seller. Multiple copies show a starting price and open a comparison.

Lucky find previews a random pack or another seller’s print from the current results. The preview is free. It does not reserve an item or change the results of an opening. Prices, sale protections, rewards, wallet and cloud saves are unchanged.

Run `node --test tests/odd-atlas-{shop,menus,merchant,purchases,finder,sale-alerts,weekly-release,night}.cjs tests/wikitcg-edition-market.test.js` with Playwright Chromium. Fixtures intercept traffic and use disposable collections. Set `SHOP_SHOTS` to capture both departments at five viewport sizes. To roll back, revert this release and set a fresh edition in `sw.js`.

## 2026-12-30 · A strange classified ad

Look for the night clerk in the Atlas Gazette classifieds or read a booster receipt. Finding the door unlocks a permanent bookmark at the traveling merchant. The clerk leaves a free letter and sells three rotating prints each UTC day for game cash. Turn a Wrong Back over, tilt Invisible Ink into the light and watch The Splinter peel. The secret editions are optional for ordinary collections.

## 2026-12-30 · Merchant matches

Shop → Boosters compares the weekly visitor and Within budget · Daily finds with pinned or featured binders. Each tile counts distinct subjects with a possible missing print. Open a pack to see the binder, required finish and odds per booster. Owned eligible copies are excluded even when filed elsewhere. Special finish estimates precede bonus foils and surprise events. Comparing is free and temporary. Prices, draws, rewards, balances and save formats are unchanged.

The Pack Room shows returning players a dismissible update once per release on that browser. Menu → What’s new keeps the full history and a shortcut to the visitor. This completes the pinned-subject idea from the backlog in #97 and includes Daily finds from #114. The separate weekly riddle and discount in #97 remain proposals.

- Check the four Monday rotations, the daily budget shelf, edition requirements, alternate story prints, untouched collection and wallet, and keyboard or touch return to the source pack with `node --test tests/odd-atlas-merchant.cjs`. Set `CHROMIUM_PATH` for local Chromium or `WEBKIT=1` for Playwright WebKit.
- Update the release list in `app.js` and the offline edition in `sw.js` together. To roll back this release, revert its game UI and test changes together and assign a fresh offline edition. No save or database changes are needed.

## Backlog · 2026-12-30

- Surface older sealed wrappers that can supply the same missing print. Compare their actual odds with current retail packs and account for Collector Foils.
- Let a collector compare a specific empty pocket across this week’s packs. Keep the original finder’s exact finish and display any free refill option.
- Try a merchant riddle that unlocks a clue about a featured binder. Test whether players can solve it without purchasing a pack.
