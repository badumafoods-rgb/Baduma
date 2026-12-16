# Command 05 — Arena → Codex Integration Handover

Updated 2026-12-16. Arena branch `arena/9bc4be5f-baduma` head at start `8522bfd`. Codex draft PR #2 is open from `codex/baduma-backend-stabilization`; GitHub reported PR head `c4587c29d0bf687a9b22e6a75a49ae644768eab5`. That head was fetched and inspected read-only as `FETCH_HEAD`; no branch checkout, merge, shared-branch write or deployment was performed. The Codex PR has migrations and contracts absent from this Arena checkout. **Do not cherry-pick a future aggregate shared-file `realtime.js` rewrite over either branch.** Coordinate pairwise integration after the controlled backend release.

## Findings and exact tasks

### C05-01 — Counted POS opening UI (P0, paired release; not wired in this patch)
- **Affected Arena module:** `realtime.js` `Sale` / POS view; current Arena handler uses old Record Sale and does not render a counted opening flow.
- **Verified Codex contract:** PR docs `docs/ARENA_BACKEND_CONTRACTS.md`, `docs/POS_API_CONTRACT.md`; RPC `baduma_pos_start_counted_shift({p_counts, p_request})`, returns shift UUID. Required integer, nonnegative JSON denomination keys: `coin_1`, `coin_2`, `coin_5`, `coin_10`, `coin_20`, `note_20`, `note_50`, `note_100`, `note_200`, `note_500`, `note_1000`, `note_2000`, `note_5000`. Server calculates the total. Zero counts are explicitly valid. Exact UUID + same payload is replay-safe; changed-payload replay and another open shift conflict. Codex migration: `20261216000700`.
- **Expected behavior:** Render counts and browser display total, validate whole numbers >=0, explicit confirmation for zero, disable duplicate submits, retain the same UUID and exact payload after uncertain response, surface in-flight/authorization/duplicate errors, then refetch authoritative workspace/shift status. Never add the client total to any financial RPC argument.
- **Actual limitation:** Current Arena branch has neither this migration nor compatible UI. Current POS environment remains wired to legacy `baduma_pos_start_shift({p_cash})`; calling the new RPC against an unverified deployed environment can fail and must not be enabled.
- **Reproduction:** Inspect `realtime.js` current POS view and Codex `docs/POS_API_CONTRACT.md`; invoke only in an isolated paired beta with migration present and synthetic pos.use account.
- **Resolution:** Codex confirm migration applied to isolated beta and deploy/config flag availability; Arena port as dedicated UI component, default-off until paired build. Preserve request UUID and payload in memory/session for retry; clear only on confirmed success. Migration/UI release pair must be explicit.

### C05-02 — Kitchen display (P1, contract exists only on Codex integration branch)
- **Affected Arena module:** `realtime.js` role views/navigation/order cards; `admin-modules.js` permission labels/role UI only if Codex confirms permission grant flow.
- **Verified contract:** Codex `baduma_kitchen_queue()` and `baduma_kitchen_transition({p_order,p_next})`, migration `20261216000500`. Requires authenticated `kitchen.use` or `orders.manage`; queue returns <=100 delivery/dine-in accepted/preparing/ready orders with ID/channel/status/created_at/table and items (item_name, variant_label, quantity), no addresses/phone/signature/money. Transition only accepted→preparing and preparing→ready. Ready delivery has existing confirmed-final-bill guard.
- **Expected behavior:** Separate kitchen view, loading/empty/error/reconnect states, large cards, elapsed time from actual `created_at`, only supported controls, never direct table reads or customer/private/financial fields. Subscribe only post-auth; refresh authorized queue on reconnect; remove channel at teardown and refetch/dedupe.
- **Actual limitation:** No Kitchen route or role permission in Arena code; migration is not in Arena branch. Online-only kitchen queue excludes paid POS tickets by contract.
- **Resolution:** Codex confirm migration release and test permission provisioning/denial. Owner confirms whether kitchen staff should see online dine-in/delivery only and whether routing/paid POS tickets remain out of scope. Build separate `Kitchen` component in new module first; add view only after paired beta.

### C05-03 — Driver transfer settlement UI (P1)
- **Affected Arena module:** current `realtime.js` Rider signature form and Cashier/handover actions.
- **Verified Codex contracts:** `baduma_driver_complete(p_order,p_amount,p_signature,p_method,p_reference)` supports `cash`/`transfer`, assigned active rider, open shift, arrived status, exact amount, genuine PNG data URL signature and transfer reference. Identical completion input is replay-safe. Receiver uses `baduma_pos_receive_delivery(p_order,p_cash)` for cash with POS shift and `baduma_driver_confirm_transfer(p_order)` for transfer receipt; transfer receipt records zero till cash. Current Codex runtime has transfer cashier path; Arena still has legacy `baduma_deliver` cash-only call.
- **Expected behavior:** Keep original signature and all payload fields unchanged across retry; transfer entry asks for reference, validates required reference, calls verified completion; receiver distinguishes cash vs transfer and calls appropriate existing endpoint; refresh actual settlement state on success; permission/shift/arrival errors clear and actionable.
- **Actual limitation:** Arena API path is incompatible; do not port transfer picker alone or route transfer to cash. Codex migration/replay changes are not present on Arena branch.
- **Resolution:** Pair UI with exact Codex deployed RPC versions and isolated account tests; retain cash flow; no signature is fabricated. Codex shares exact error envelopes and field shape for settlement records.

### C05-04 — Rejection reason (P1, paired migration)
- **Affected Arena module:** `realtime.js` `dispatch(order,'rejected')` currently uses generic `baduma_dispatch_order`.
- **Verified Codex contract:** `baduma_reject_order({p_order,p_reason})`, trimmed reason 1–500 chars, authorized `orders.manage`/admin, only new delivery/dine-in. HTTP 204, SQLSTATE invalid/permission/stale states documented. Migration `20261216000400`.
- **Expected:** Modal/inline required-reason input; disabled empty/overlength submits; only reject via this RPC; generic dispatch remains for every other status; refetch on success and present stale/permission errors.
- **Actual:** No reason UI in Arena. Codex PR branch has contract; migration not in current branch/deployment evidence.
- **Resolution:** Implement UI only in same release pair after Codex verifies beta migration. Never fake-persist `orders.details.rejection_reason` in client.

### C05-05 — POS register migration integration (P1, coordinate; not wired in this patch)
- **Affected Arena:** `realtime.js` `Sale`, ticket lifecycle, receipt read.
- **Codex:** `baduma_pos_workspace`, `baduma_pos_save_tab`, `baduma_pos_close`, `baduma_pos_receipt`, `baduma_pos_end_shift` as defined in `docs/POS_API_CONTRACT.md`.
- **Risk:** Arena Sale currently uses old `place({mode:'pos'}, ...)` and direct receipt query; Codex POS contract uses shift-aware atomic checkout and scoped receipt RPC. Independently wiring either side without paired environment would break production POS or violate the active shift check.
- **Resolution:** Codex owns backend/migration; create a separately gated POS integration branch/build after tested isolated config. Port frontend structure, not legacy transactions. Preserve stable request UUID + complete payload across ambiguous retry.

## Independent Arena changes in this command
- Customer favorites/recent items remain device-local.
- Customer reorder rematches product ID and current variant from current catalogue, filters unavailable/mismatched products and recalculates from current menu prices. Historical modifiers are not replayed because their canonical shape is not evidenced. Historical promotions/prices are not reused.
- POS favorites persist locally (up to 20 product IDs) and show current available product quick-adds using the first current variant.
- Customer favorites (up to 50 IDs) and recently viewed list (up to 8 IDs) are device-local and cleared of IDs absent from the loaded catalogue.
- Customer reorder rechecks current product/variant availability and recalculates display price from the current product variant. Historical extras are omitted because this checkout does not establish their canonical structured representation. Cart pricing/normal checkout path remains authoritative.
- Synthetic/source assertions and `node --check` passed for these specific changes. No backend calls, order writes or financial changes are introduced by these independent features.

## Release and environment gates
1. PR #2 is OPEN and not merged (verified via GitHub metadata). Codex owns migration/RPC/deployment. This report does not imply the isolated beta has been deployed.
2. The Codex docs specify paired migrations. Until Codex/owner confirms the target environment has each migration and config, new RPC callers must remain absent/off.
3. No production orders, payment settlement, auth changes, RLS, schema, deployment, Cloudflare or domain operations were performed.
4. Final domain is owner-reported as `baduma.ceyteq.online`; not visited or verified by browser in this task.
5. Use synthetic accounts and Codex's isolated browser runner. No writes against pinned production Supabase.

## Arena implementation commits
- `f7a1c8d` — customer catalogue-safe favourites, recently viewed, and reorder.
- `45cd621` — POS local favourites and quick-pick shortcuts.
- The cache-version bump and this handover/register are tracked in the documentation/release commit.

## Evidence commands for Codex follow-up
- `git fetch origin codex/baduma-backend-stabilization` then inspect PR head/contract files read-only.
- Current branch synthetic checks: `node backend/check-customer-ui.cjs`, `node backend/check-frontend-ui.cjs`; all source syntax checks plus existing regression checks.
- Pair acceptance should use Codex PR docs and runner: counted shift concurrency/replay/zero; kitchen role allow/deny and state guards; driver genuine signature/cash-transfer replay; rejection reason validation/concurrency; POS receipt and shift authorization. Do not invoke hosted write tests without an isolated project configuration.
