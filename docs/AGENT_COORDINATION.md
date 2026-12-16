# BADUMA UI Agent Coordination

## Scope boundary
This branch is frontend/UI only. Do not modify production data/configuration, Supabase Auth settings, schema/migrations, SQL/RPC contracts, RLS, financial logic, realtime architecture, Cloudflare or deployment settings. No production orders or writes for UI verification.

## Existing contracts to preserve
- POS uses existing Record Sale handler, current shift authorization and current request format.
- Customer ordering uses existing `baduma_place_order` function/contract and owned profile/auth flow.
- Dine-in selector only reads `dining_tables(id,label,active)`. It does not derive occupancy or reservation availability.
- Existing order status transitions, customer notifications, OTP 6/8 digit support, cart recovery/repricing and alert preferences are retained.

## Questions for Codex / backend owner
1. Confirm how the existing backend normalizes variant labels and extras against product records, and whether POS/customer payloads are expected in the same form. Do not change frontend payload until confirmed.
2. Is there already a supported/authorized table availability or occupancy query? If not, decide whether/when it is in scope before showing any free/busy state.
3. Confirm current kitchen operational role, route, permissions and transition contract. Checked-in code has order operational controls, but a dedicated KDS contract/role was not established in this transformation.
4. Confirm POS shift opening/closing/reconciliation screen scope and existing authorized handlers before designing or wiring it.
5. Provide authoritative product catalogue export (IDs, names, approved image paths); reconcile local image map and owner-approved source assets before requesting replacements.

## Parallel integration protocol
- UI agent changes structure/styles only and uses synthetic/source tests.
- Backend owner independently owns RPC, schema, RLS, auth, financial and production behavior.
- Review the resulting source diff and existing automated checks together; contract questions require an explicit response, not inferred fields.
- Browser acceptance and isolated sandbox account tests happen only after the frontend is integrated; never use production writes to validate visuals.
- Release/deployment/merge remains out of scope for this task.
