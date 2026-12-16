// Run with Node and @electric-sql/pglite installed in a scratch directory.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { PGlite } = require(process.env.BADUMA_PGLITE_MODULE || '@electric-sql/pglite');

const fixture = `
create role anon;
create role authenticated;
create role service_role bypassrls;
create schema auth;
grant usage on schema auth to authenticated;
create function auth.jwt() returns jsonb language sql stable
as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable
as $$ select (auth.jwt()->>'sub')::uuid $$;
CREATE OR REPLACE FUNCTION public.baduma_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select coalesce(auth.jwt()->'app_metadata'->>'baduma_role' = 'admin',false)
$function$;
create table public.employees (user_id uuid primary key, active boolean, permissions text[]);
create schema baduma_private;
grant usage on schema baduma_private to authenticated;
CREATE OR REPLACE FUNCTION baduma_private.has_permission(p_key text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select auth.uid() is not null and (coalesce(public.baduma_admin(),false) or exists(
  select 1 from public.employees where user_id=auth.uid() and active and p_key=any(permissions)
 ));
$function$;
CREATE OR REPLACE FUNCTION public.baduma_has_permission(p_key text)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$select baduma_private.has_permission(p_key)$function$;
create table public.orders (
  id integer primary key, customer_id uuid, rider_id uuid, channel text, status text
);
create table public.cash_settlements (order_id integer primary key references public.orders);
alter table public.orders enable row level security;
alter table public.cash_settlements enable row level security;
grant select on public.orders, public.cash_settlements to authenticated;
grant select, insert, update, delete on public.cash_settlements to service_role;
create policy baduma_pos_sales_master_only on public.orders as RESTRICTIVE for select to authenticated using (((channel <> 'pos'::text) OR ( SELECT baduma_admin() AS baduma_admin)));
create policy orders_read on public.orders as PERMISSIVE for select to authenticated using (((customer_id = auth.uid()) OR baduma_has_permission('orders.view'::text) OR baduma_has_permission('orders.manage'::text) OR (baduma_has_permission('pos.use'::text) AND (channel = 'pos'::text)) OR (baduma_has_permission('cash.handover'::text) AND (status = ANY (ARRAY['delivered_pending_handover'::text, 'closed'::text]))) OR (baduma_has_permission('delivery.use'::text) AND (rider_id = auth.uid()))));
create policy admin_settlement_read on public.cash_settlements
for select to authenticated using ((select public.baduma_admin()));
create policy authorized_settlement_read on public.cash_settlements
for select to authenticated using (exists (
  select 1 from public.orders o where o.id = cash_settlements.order_id
));
`;
const migration = readFileSync(join(__dirname, '../migrations/20261216000100_baduma_settlement_read_scope.sql'), 'utf8');
const userId = (number) => '00000000-0000-4000-8000-' + String(number).padStart(12, '0');

async function run() {
  const db = new PGlite();
  try {
    await db.exec(fixture);
    const engine = await db.query('show server_version');
    await db.query(
      `insert into public.orders values
        (1, $1, $3, 'delivery', 'delivered_pending_handover'),
        (2, $2, $4, 'delivery', 'closed'),
        (3, null, null, 'pos', 'closed'),
        (4, $1, $3, 'delivery', 'out_for_delivery'),
        (5, $1, null, 'dine_in', 'closed')`,
      [userId(1), userId(2), userId(3), userId(4)],
    );
    await db.exec('insert into public.cash_settlements select id from public.orders');

    async function check(label, id, permissions, expected, appRole) {
      await db.query(
        'insert into public.employees values ($1, $2, $3) on conflict (user_id) do update set active = excluded.active, permissions = excluded.permissions',
        [userId(id), label !== 'inactive assigned rider', permissions],
      );
      const claims = { sub: userId(id), app_metadata: { baduma_role: appRole } };
      await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify(claims)]);
      await db.exec('set role authenticated');
      try {
        const result = await db.query('select order_id from public.cash_settlements order by order_id');
        assert.deepEqual(result.rows.map((row) => row.order_id), expected, label);
        console.log('PASS ' + label);
      } finally {
        await db.exec('reset role');
      }
    }

    await db.exec(migration);
    await check('customer with own visible orders', 1, [], []);
    await check('other customer with a visible closed order', 2, [], []);
    await check('unrelated authenticated user', 5, [], []);
    await check('order viewer', 5, ['orders.view'], []);
    await check('order manager without handover permission', 5, ['orders.manage'], []);
    await check('POS staff without handover permission', 5, ['pos.use'], []);
    await check('assigned rider with delivery permission', 3, ['delivery.use'], [1, 4]);
    await check('assigned rider with revoked permission', 3, [], []);
    await check('inactive assigned rider', 3, ['delivery.use'], []);
    await check('other assigned rider', 4, ['delivery.use'], [2]);
    await check('unassigned rider', 5, ['delivery.use'], []);
    await check('cashier with handover permission', 5, ['pos.use', 'cash.handover'], [1, 2]);
    await check('manager with handover permission', 5, ['orders.manage', 'cash.handover'], [1, 2]);
    await check('master admin retains all settlement reads', 5, [], [1, 2, 3, 4, 5], 'admin');

    await db.exec('set role anon');
    await assert.rejects(db.query('select order_id from public.cash_settlements'), { code: '42501' });
    await db.exec('reset role; set role authenticated');
    await assert.rejects(db.query('delete from public.cash_settlements where order_id = 1'), { code: '42501' });
    await db.exec('reset role; set role service_role');
    const service = await db.query('select count(*)::int n from public.cash_settlements');
    assert.equal(service.rows[0].n, 5);
    await db.exec('reset role');
    console.log('PASS anonymous read denied, authenticated delete denied, service role retained');

    await db.exec(migration);
    await check('migration can be reapplied', 1, [], []);
    console.log('18 checks passed on PostgreSQL ' + engine.rows[0].server_version);
  } finally {
    await db.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
