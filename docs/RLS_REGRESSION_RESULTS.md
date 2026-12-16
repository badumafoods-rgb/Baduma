# Settlement RLS regression

The original settlement policy inherited order visibility. The Codex migration preserves the master-admin policy, narrows staff access to assigned deliveries and authorized cash-handover work, and leaves table grants intact. The application uses a one-to-one embed based on `cash_settlements.order_id`.

Actual synthetic response for an authenticated customer who owns the order:

```json
{"id":"00000000-0000-4000-8000-000000000011","status":"delivered_pending_handover","cash_settlements":null}
```

For the authorized cashier or assigned rider the reduced embed is `{"order_id":"00000000-0000-4000-8000-000000000011","collected_lkr":550}`. Omit the embed and the key is absent. An inner embed filtered all parents for the customer. A malformed field produced HTTP 400 / `42703`. Anonymous direct settlement read returned HTTP 401 / `42501`. Kitchen with order view received null; steward and unrelated driver could not see the sampled order. Customer order IDs were identical before and after the migration.

Actual cash and bank-transfer RPC tests exercised wrong role, wrong rider, invalid amounts, no shift, missing settlement, duplicate requests, concurrent retry, no partial write and shift reconciliation. Legacy cash handover now rejects null amounts and missing/transfer settlements. The transfer RPC records zero till cash. POS handover links the collection to the operator shift and counts it once.
