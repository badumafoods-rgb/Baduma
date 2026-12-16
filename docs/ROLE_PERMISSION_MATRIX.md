# Role/permission matrix — database evidence, not functional certification

Known database role values from `employees_role_check`: `manager`, `rider`, `cashier`, `employee`; admin is identified by JWT app_metadata role `admin`, not this employees role constraint. No `steward` or `kitchen` role was observed in the constraint or public function inventory. `permissions` is text array on employees. All listed operational permissions must be verified by safe direct RPC tests before release.

| Operation | Admin | Manager | Cashier | Steward/employee | Kitchen | Rider | Customer |
|---|---|---|---|---|---|---|---|
| Manage staff | `baduma_admin()` and Edge hierarchy | Edge permits manager-limited creation per release claim | no evidence | no evidence | no role verified | no evidence | denied per release claim, not retested |
| Orders view/manage | `orders.view/manage` helper paths | permission-driven | constrained POS/handover rows | unknown | no kitchen role verified | assigned delivery rows | own orders |
| POS use | admin semantics plus permissions | permission | permission | none verified | unknown | no | none |
| POS financial report | admin check in `baduma_pos_admin_report` | no | no | no | no | no | no |
| Products | `products.manage` | permission | no | no | no | no | read catalog |
| Expenses | admin/expenses.view/manage | permission | only if granted; expense RLS checks permission | unknown | no | no | no |
| HR/payroll | admin RLS in inspected policies | no evidence | no evidence | no evidence | no evidence | no evidence | no |
| Driver GPS write | no assumed | no | no | no | no | own user, delivery.use, rider role and open shift restrictive policy | no |
| Customer profile | own row | staff access not shown in profile select policy | own row only | own row | own row | own row | own row |

Important actual policy issue: `cash_settlements.authorized_settlement_read` is permissive `SELECT` for authenticated with `qual=EXISTS(SELECT 1 FROM orders o WHERE o.id=cash_settlements.order_id)`. For every settlement with a corresponding order, that condition is true; it does not scope to `auth.uid()`, rider, cashier, or permission. Because it is a permissive policy, the separate admin-only policy does not restrict it. Treat this as a **high-severity financial/data exposure finding**. Do not query settlement contents to test exposure; remediate only after owner approval and test against a staging branch/DB.

Policy review found RLS enabled on all 23 enumerated public tables; `FORCE ROW LEVEL SECURITY=false` for all. RLS on means policies exist/enforced for normal API roles, but table owner/service roles may bypass; scrutinize SECURITY DEFINER functions and grants. Several wrappers are invoker, while critical write RPCs are SECURITY DEFINER with empty search_path and explicit checks. Complete audit needs all function bodies/grants and negative tests. Current connector has not exposed Storage buckets/policies.
