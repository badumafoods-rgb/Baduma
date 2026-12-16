# Sprint 03 Frontend Defect Register

Updated 2026-12-16; partial completion, with every checklist item classified in `SPRINT_03_TASK_STATUS.md`.

| Finding | Area | Evidence / repair | Status |
|---|---|---|---|
| Cart lost on refresh; naïvely cached prices could go stale | Customer | `menu.js` stores item IDs/options/quantity only, waits for catalogue hydration, validates current availability and recalculates prices. | Fixed and tested: customer VM check. |
| Fast repeated checkout could be accepted before React's busy state rerender | Customer | Synchronous ref lock around `onPlace`, release in `finally`; mocked repeated submissions prove one call. | Fixed and tested. |
| Product catalogue image field was ignored and failed image lacked accessible fallback | Customer | Prefer HTTPS `image_path`; `onError` exposes labeled fallback. | Fixed and tested. |
| POS repeated Record Sale click lacked synchronous guard | POS frontend | Component lock rejects repeated click before the first async promise resolves. Backend route/contract unchanged. | Fixed and tested with synthetic mock. |
| POS relied on number field alone for cash entry; denomination helpers absent | POS frontend | Added exact-total and LKR denomination controls plus numeric keypad; tested exact-total and rendered controls. | Fixed; keypad key-by-key testing incomplete. |
| POS quantity handler accepted invalid/negative values | POS frontend | Clamp to integer range 1–100. | Fixed and tested. |
| Admin mobile navigation had no compact/collapsible control | Master Admin | Add menu toggle with `aria-expanded` / `aria-controls`, close on navigation, responsive scrollable menu CSS. | Implemented; mocked structure test passes; browser viewport test pending. |
| Product/promotion deactivation had no confirmation | Admin | Confirm destructive state change before backend mutation. | Product cancellation regression passes; promotion confirmation source change not independently tested. |
| Order UI could assume a settlement relation exists / misrepresent missing settlement as zero | Order screens | `settlementDisplay` distinguishes unavailable, empty and populated. Copy explicitly says unavailable balance is not shown and empty relation does not imply zero. | Fixed and tested with synthetic undefined/null/empty/populated relation tests. No financial permissions changed. |
| Notification read action could reject without a catch | Admin notification UI | Catch thrown/rejected updates and show safe status message. | Fixed and tested with synthetic rejected update (`backend/check-alerts.cjs`). |

No Admin/POS financial backend behavior, database policy, RPC, role, permission or Auth configuration was modified. Browser/device acceptance and global visual/performance audits remain outstanding.
