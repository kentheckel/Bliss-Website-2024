# Odd Atlas development log

## 2026-12-30 — Market Mayhem (pending verification)
- Add a read-only Binder checklist filter in Card Marketplace Browse. Reuse physical filing eligibility for exact finish matching. Combine with existing budget and edition filters. No price, reward, inventory, purchase, or save changes.
- Acceptance: exact required edition only; no own listings or filled pockets; pinned first; completed selection remains stable; clear filters restores normal browse.
- Isolated source-level fixture checks passed (15 assertions); full repository build, game suites and responsive browser checks still required. Do not merge on isolated checks alone.
- Existing merchant riddle proposal (#97) and sealed pack market (#76) remain separate, older branches; reconcile with current main before revisiting.

## Backlog
- Reconcile completion receipt and cash presentation across first completion, refill, cross-device sync and purchase; test idempotency before any economy changes.
- Compare the total cheapest available cost of missing binder pockets, treating overlapping matches as estimates rather than guaranteed completion.
- Revisit the weekly merchant riddle proposal after rebasing and verifying bounded, server-authoritative claims and pricing.
