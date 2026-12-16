# BADUMA POS Register API

The customer order RPC rejects POS mode. Use an authenticated session with `pos.use`; start an open operator shift with `baduma_pos_start_shift({p_cash: 1000})`. The existing zero-float rule is preserved. `baduma_pos_workspace()` returns `{shift: {id, opened_at} | null, tables: [], online_new, online_processing}`. The two online counts can be null.

Call `baduma_pos_close` with all nine arguments. Walk-in example:

```json
{
  "p_table": null, "p_revision": null,
  "p_items": [{"product_id":"fixture-product","variant":"Regular","quantity":1,"extras":[]}],
  "p_promo": null, "p_request": "00000000-0000-4000-8000-000000000021",
  "p_method": "cash", "p_cash": 600, "p_due": 500, "p_reference": null
}
```

Table and revision are nullable UUIDs. Table settlement uses the revision and items saved by `baduma_pos_save_tab(p_table uuid,p_revision uuid,p_items jsonb,p_promo text)`. The new migration allows a POS dine-in bill to keep its table and POS channel. Request UUID identifies one logical attempt. Preserve it and the entire payload after an ambiguous network failure. The server locks the request, checks prices from the catalogue and atomically writes the bill. Keep a successful bill ID separate from any receipt-fetch error.

Success is an order UUID. Fetch `baduma_pos_receipt({p_bill})` for the receipt object and `order_items` array; it is scoped to the active operator shift or master admin. Failed role checks use HTTP 403 with `42501`. Missing shift, stale revision, price mismatch, insufficient cash and incompatible retry use HTTP 400 with `P0001`. `baduma_pos_end_shift(p_shift uuid,p_counts jsonb)` needs all 13 denomination counts. `baduma_pos_admin_report({p_day})` is master-admin-only on the current schema.

PostgREST tests exercised walk-in and table checkout, stale revisions, role and shift failures, rollback on price mismatch, concurrent unique sale, scoped receipt and matching till reconciliation. Frontend acceptance is recorded separately.
