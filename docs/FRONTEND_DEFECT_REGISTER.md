# Sprint 03 Frontend Defect Register

Updated 2026-12-16. This is a conservative record of inspected evidence; it does not assert that every original Sprint 03 checklist item has been resolved. See the Sprint 03 task classification in the session handover/report; unresolved checklist text should be supplied if not present in repository docs.

| Finding | Area | Evidence | Status |
|---|---|---|---|
| Cart lost across refresh; cached prices could be trusted if naively persisted | Customer | Cart state was component-only. New persistence stores identifiers/options/count only and validates against current available catalogue; values are repriced from current variants/add-ons. | Fixed and tested: `node backend/check-customer-ui.cjs` |
| Rapid repeat submit could invoke checkout more than once before React re-render | Customer checkout | Busy state alone is asynchronous. Synchronous ref guard now rejects repeats; mock test asserts one invocation. | Fixed and tested: `node backend/check-customer-ui.cjs` |
| Broken image had no explicit accessible fallback; catalogue image URL was not preferred | Customer menu | Existing custom image field was ignored. HTTPS URL is supported, `onError` exposes labeled fallback. | Fixed and tested: VM asserts URL selection and fallback behavior |

No new Admin or POS defects were confirmed in this partial Sprint 03 pass. Backend-dependent existing findings remain in `MASTER_BUG_REGISTER.md` and are not changed here. Browser acceptance remains unverified.
