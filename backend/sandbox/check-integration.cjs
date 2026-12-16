'use strict';

const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const uid = (number) => '00000000-0000-4000-8000-' + String(number).padStart(12, '0');
const fixture = {
  customer: uid(1), cashier: uid(2), steward: uid(3), kitchen: uid(4),
  driver: uid(5), manager: uid(6), admin: uid(7), otherDriver: uid(8),
};
const order = { cash: uid(11), transfer: uid(12), active: uid(13), unrelated: uid(14),
  legacy: uid(15), reject: uid(16) };
const items = [{ product_id: 'fixture-product', variant: 'Regular', quantity: 1, extras: [] }];
const signature = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j12sAAAAASUVORK5CYII=';

async function seed(db) {
  const staff = [
    ['cashier', 'cashier', ['pos.use', 'cash.handover']],
    ['steward', 'employee', ['pos.use']],
    ['kitchen', 'employee', ['orders.view', 'kitchen.use']],
    ['driver', 'rider', ['delivery.use']],
    ['manager', 'manager', ['orders.view', 'orders.manage', 'cash.handover', 'pos.use', 'expenses.manage']],
    ['otherDriver', 'rider', ['delivery.use']],
  ];
  for (const [actor, id] of Object.entries(fixture)) {
    const metadata = actor === 'admin' ? { baduma_role: 'admin' } : {};
    await db.query('insert into auth.users (id,email,raw_app_meta_data) values ($1,$2,$3)',
      [id, actor.toLowerCase() + '@example.invalid', metadata]);
  }
  for (const [actor, role, permissions] of staff) {
    await db.query('insert into public.employees (user_id,name,email,role,permissions) values ($1,$2,$3,$4,$5)',
      [fixture[actor], actor, actor.toLowerCase() + '@example.invalid', role, permissions]);
  }
  await db.query("insert into categories (id,name,name_si,position) values ('fixture-category','Synthetic menu','Synthetic menu',1)");
  await db.query("insert into products (id,category_id,name,prep_minutes) values ('fixture-product','fixture-category','Synthetic item',10)");
  await db.query("insert into product_variants (product_id,label,price_lkr) values ('fixture-product','Regular',500)");
  await db.query('insert into dining_tables(id,label) values ($1,$2)', [uid(21), 'Synthetic table']);
  await db.query('insert into restaurant_settings(singleton,delivery_origin_lat,delivery_origin_lng) values (true,1,1)');
  for (const [name, orderId] of Object.entries(order)) {
    const rider = name === 'unrelated' ? fixture.otherDriver : fixture.driver;
    const status = ['active', 'legacy'].includes(name) ? 'out_for_delivery' : name === 'reject' ? 'new' : 'delivered_pending_handover';
    await db.query(
      `insert into orders (id,customer_id,rider_id,channel,status,subtotal_lkr,final_delivery_lkr,details)
       values ($1,$2,$3,'delivery',$4,500,50,$5)`,
      [orderId, fixture.customer, rider, status, { arrived_at: '2026-01-01T01:00:00Z' }],
    );
    if (status === 'delivered_pending_handover') {
      await db.query(
        'insert into cash_settlements(order_id,signature_object_path,collected_lkr,delivery_payment_method) values ($1,$2,550,$3)',
        [orderId, signature, name === 'transfer' ? 'transfer' : 'cash'],
      );
    }
  }
}

module.exports = async ({ db, origin, token }) => {
  let passed = 0;
  const check = async (label, work) => {
    await work();
    passed++;
    console.log('PASS ' + label);
  };
  const request = async (path, actor, body, extraHeaders = {}) => {
    const headers = { ...extraHeaders };
    if (actor) headers.authorization = 'Bearer ' + token(fixture[actor],
      actor === 'admin' ? { baduma_role: 'admin' } : {});
    if (body !== undefined) headers['content-type'] = 'application/json';
    const res = await fetch(origin + '/' + path, {
      headers, method: body === undefined ? 'GET' : 'POST',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const raw = await res.text();
    return { status: res.status, data: raw ? JSON.parse(raw) : null };
  };
  const rpc = (name, actor, args) => request('rpc/' + name, actor, args);
  const migrate = async (filename) => db.query(readFileSync(join(__dirname, '../migrations', filename), 'utf8'));
  const expect = (response, status, code) => {
    assert.equal(response.status, status, JSON.stringify(response.data));
    if (code) assert.equal(response.data.code, code);
    return response.data;
  };
  const select = 'orders?select=id,status,cash_settlements(order_id,collected_lkr)&order=id';
  const detail = (id) => select + '&id=eq.' + id;
  const denied = (res) => expect(res, 403, '42501');
  const shift = (actor) => rpc('baduma_pos_start_shift', actor, { p_cash: 1000 });
  const checkout = (requestId, extra = {}) => ({
    p_table: null, p_revision: null, p_items: items, p_promo: null, p_request: requestId,
    p_method: 'cash', p_cash: 600, p_due: 500, p_reference: null, ...extra,
  });

  await migrate('20261216000200_baduma_pos_dining_table_checkout.sql');
  await migrate('20261216000300_baduma_cash_handover_validation.sql');
  await migrate('20261216000400_baduma_order_rejection_reason.sql');
  await migrate('20261216000500_baduma_kitchen_queue.sql');
  await migrate('20261216000600_baduma_legacy_driver_shift_guard.sql');
  await seed(db);
  const baseline = expect(await request(select, 'customer'), 200);
  await migrate('20261216000100_baduma_settlement_read_scope.sql');
  await migrate('20261216000700_baduma_counted_pos_opening.sql');
  await migrate('20261216000800_baduma_confirmed_fee_rounding.sql');
  await migrate('20261216000900_baduma_driver_completion_replay.sql');

  await check('customer retains visible orders and receives null one-to-one settlement', async () => {
    const rows = expect(await request(select, 'customer'), 200);
    assert.deepEqual(rows.map(({ id }) => id), baseline.map(({ id }) => id));
    assert.ok(rows.length > 0 && rows.every((row) => row.cash_settlements === null));
    const singular = expect(await request(detail(order.cash), 'customer', undefined,
      { accept: 'application/vnd.pgrst.object+json' }), 200);
    assert.deepEqual(singular, { id: order.cash, status: 'delivered_pending_handover', cash_settlements: null });
    console.log('Synthetic customer detail ' + JSON.stringify(singular));
  });
  await check('inner embed filters parent while omitted relation stays omitted', async () => {
    const inner = expect(await request(select.replace('cash_settlements(', 'cash_settlements!inner('), 'customer'), 200);
    assert.deepEqual(inner, []);
    const row = expect(await request('orders?select=id&id=eq.' + order.cash, 'customer'), 200)[0];
    assert.equal(Object.hasOwn(row, 'cash_settlements'), false);
    expect(await request('orders?select=id,cash_settlements(unknown_column)', 'customer'), 400, '42703');
  });
  await check('staff and anonymous visibility reflect grants and assignments', async () => {
    for (const actor of ['cashier', 'manager', 'admin', 'driver']) {
      const row = expect(await request(detail(order.cash), actor), 200)[0];
      assert.deepEqual(row.cash_settlements, { order_id: order.cash, collected_lkr: 550 }, actor);
    }
    assert.equal(expect(await request(detail(order.cash), 'kitchen'), 200)[0].cash_settlements, null);
    assert.deepEqual(expect(await request(detail(order.cash), 'steward'), 200), []);
    assert.deepEqual(expect(await request(detail(order.cash), 'otherDriver'), 200), []);
    expect(await request('cash_settlements?select=order_id'), 401, '42501');
  });

  await check('driver assignment, required shift and exact COD validation', async () => {
    const complete = (p_amount) => ({ p_order: order.active, p_amount, p_signature: signature,
      p_method: 'cash', p_reference: null });
    denied(await rpc('baduma_driver_complete', 'customer', complete(550)));
    expect(await rpc('baduma_driver_complete', 'driver', complete(550)), 400, 'P0001');
    expect(await rpc('baduma_deliver', 'driver', { p_id: order.active, p_cash: 550, p_signature: signature }), 400, 'P0001');
    for (const actor of ['driver', 'otherDriver']) {
      expect(await rpc('baduma_driver_shift', actor, { p_open: true, p_km: 100 }), 204);
    }
    expect(await rpc('baduma_driver_complete', 'otherDriver', complete(550)), 400, 'P0001');
    expect(await rpc('baduma_driver_complete', 'driver', complete(549)), 400, 'P0001');
    const row = expect(await request(detail(order.active), 'driver'), 200)[0];
    assert.equal(row.cash_settlements, null);
    expect(await rpc('baduma_driver_complete', 'driver', {
      ...complete(550), p_signature: 'data:image/png;base64,' + 'A'.repeat(100),
    }), 400, '22023');
    const deliveries = await Promise.all([1, 2].map(() => rpc('baduma_driver_complete', 'driver', complete(550))));
    deliveries.forEach((response) => expect(response, 204));
    expect(await rpc('baduma_driver_complete', 'driver', complete(551)), 409, '23505');
    assert.equal((await db.query('select order_id from cash_settlements where order_id=$1', [order.active])).rowCount, 1);
  });
  await check('POS handover rejects invalid roles, shifts and amounts atomically', async () => {
    const handover = (p_cash) => ({ p_order: order.cash, p_cash });
    denied(await rpc('baduma_pos_receive_delivery', 'customer', handover(550)));
    denied(await rpc('baduma_pos_receive_delivery', 'steward', handover(550)));
    expect(await rpc('baduma_pos_receive_delivery', 'cashier', handover(550)), 400, 'P0001');
    expect(await shift('cashier'), 204);
    expect(await rpc('baduma_pos_receive_delivery', 'cashier', handover(549)), 400, 'P0001');
    const state = await db.query(
      'select o.status,s.received_lkr,s.pos_shift_id from orders o join cash_settlements s on s.order_id=o.id where o.id=$1',
      [order.cash],
    );
    assert.deepEqual(state.rows[0], { status: 'delivered_pending_handover', received_lkr: null, pos_shift_id: null });
    const concurrent = await Promise.all([1, 2].map(() => rpc('baduma_pos_receive_delivery', 'cashier', handover(550))));
    concurrent.forEach((response) => expect(response, 204));
    expect(await rpc('baduma_pos_receive_delivery', 'cashier', handover(551)), 400, 'P0001');
    const closed = expect(await request(detail(order.cash), 'cashier'), 200)[0];
    assert.equal(closed.status, 'closed');
  });
  await check('legacy cash handover respects method, amount, role and missing settlement', async () => {
    const legacy = (actor, p_id, p_cash) => rpc('baduma_handover', actor, { p_id, p_cash });
    denied(await legacy('driver', order.active, 550));
    expect(await legacy('cashier', order.transfer, 550), 400, 'P0001');
    expect(await legacy('cashier', order.active, null), 400, 'P0001');
    expect(await legacy('cashier', order.active, 549), 400, 'P0001');
    await db.query("update orders set status='delivered_pending_handover' where id=$1", [order.legacy]);
    expect(await legacy('cashier', order.legacy, null), 400, 'P0001');
    expect(await legacy('cashier', order.legacy, 550), 400, 'P0001');
    expect(await legacy('cashier', order.active, 550), 204);
    expect(await legacy('cashier', order.active, 550), 400, 'P0001');
  });
  await check('transfer confirmation closes once and records zero till cash', async () => {
    denied(await rpc('baduma_driver_confirm_transfer', 'driver', { p_order: order.transfer }));
    expect(await rpc('baduma_driver_confirm_transfer', 'cashier', { p_order: order.transfer }), 204);
    expect(await rpc('baduma_driver_confirm_transfer', 'cashier', { p_order: order.transfer }), 400, 'P0001');
    const { rows } = await db.query('select received_lkr from cash_settlements where order_id=$1', [order.transfer]);
    assert.equal(rows[0].received_lkr, 0);

    const transferOrder = randomUUID();
    await db.query(`insert into orders(id,customer_id,rider_id,channel,status,subtotal_lkr,final_delivery_lkr,details)
      values ($1,$2,$3,'delivery','out_for_delivery',500,50,'{"arrived_at":"2026-01-01T01:00:00Z"}')`,
      [transferOrder, fixture.customer, fixture.driver]);
    const submitted = { p_order: transferOrder, p_amount: 550, p_signature: signature,
      p_method: 'transfer', p_reference: '  synthetic-bank-reference  ' };
    expect(await rpc('baduma_driver_complete', 'driver', {...submitted, p_reference: ' '}), 400, '22023');
    expect(await rpc('baduma_driver_complete', 'driver', submitted), 204);
    expect(await rpc('baduma_driver_confirm_transfer', 'cashier', { p_order: transferOrder }), 204);
    expect(await rpc('baduma_driver_complete', 'driver', submitted), 204);
    const transfer = (await db.query(`select delivery_payment_reference,received_lkr,pos_shift_id
      from cash_settlements where order_id=$1`, [transferOrder])).rows[0];
    assert.deepEqual(transfer, { delivery_payment_reference:'synthetic-bank-reference',received_lkr:0,pos_shift_id:null });
  });

  await check('POS rejects legacy order path, bad price and missing shift', async () => {
    expect(await rpc('baduma_place_order', 'cashier', { p_details: { mode: 'pos' },
      p_items: items, p_request: randomUUID(), p_cash: 500 }), 400, 'P0001');
    expect(await rpc('baduma_pos_close', 'steward', checkout(randomUUID())), 400, 'P0001');
    denied(await rpc('baduma_pos_close', 'customer', checkout(randomUUID())));
    const key = randomUUID();
    expect(await rpc('baduma_pos_close', 'cashier', checkout(key, { p_due: 499 })), 400, 'P0001');
    assert.equal((await db.query('select id from orders where request_id=$1', [key])).rowCount, 0);
  });
  await check('POS concurrent retries produce a single sale and scoped receipt', async () => {
    const body = checkout(randomUUID());
    const [first, second] = await Promise.all([1, 2].map(() => rpc('baduma_pos_close', 'cashier', body)));
    const id = expect(first, 200);
    assert.equal(expect(second, 200), id);
    assert.equal((await db.query('select id from orders where request_id=$1', [body.p_request])).rowCount, 1);
    const receipt = expect(await rpc('baduma_pos_receipt', 'cashier', { p_bill: id }), 200);
    assert.equal(receipt.order_items[0].unit_price_lkr, 500);
    denied(await rpc('baduma_pos_receipt', 'steward', { p_bill: id }));
    const tab = { p_table: uid(21), p_revision: null, p_items: items, p_promo: null };
    const [a, b] = await Promise.all([1, 2].map(() => rpc('baduma_pos_save_tab', 'cashier', tab)));
    assert.deepEqual([a.status, b.status].sort(), [200, 400]);
    const revision = (a.status === 200 ? a : b).data;
    expect(await rpc('baduma_pos_close', 'cashier', checkout(randomUUID(),
      { p_table: uid(21), p_revision: randomUUID() })), 400, 'P0001');
    expect(await rpc('baduma_pos_close', 'cashier', checkout(randomUUID(),
      { p_table: uid(21), p_revision: revision })), 200);
    const transferId = expect(await rpc('baduma_pos_close', 'cashier', checkout(randomUUID(), {
      p_method:'transfer', p_cash:null, p_reference:'synthetic POS transfer',
    })), 200);
    const transferReceipt = expect(await rpc('baduma_pos_receipt', 'cashier', {p_bill:transferId}), 200);
    assert.equal(transferReceipt.details.payment_method,'transfer');
    assert.equal(Object.hasOwn(transferReceipt.details,'cash'),false);
  });
  await check('shift reconciliation and master-admin-only reporting', async () => {
    const workspace = expect(await rpc('baduma_pos_workspace', 'cashier', {}), 200);
    const counts = Object.fromEntries(['coin_1','coin_2','coin_5','coin_10','coin_20','note_20',
      'note_50','note_100','note_200','note_500','note_1000','note_2000','note_5000'].map((key) => [key, 0]));
    counts.note_500 = 5;
    counts.note_50 = 1;
    expect(await rpc('baduma_pos_end_shift', 'cashier', { p_shift: workspace.shift.id, p_counts: counts }), 204);
    const state = (await db.query('select counted_lkr,expected_lkr from baduma_pos_shifts where id=$1',
      [workspace.shift.id])).rows[0];
    assert.deepEqual(state, { counted_lkr: '2550', expected_lkr: '2550' });
    const day = (await db.query("select (now() at time zone 'Asia/Colombo')::date::text d")).rows[0].d;
    denied(await rpc('baduma_pos_admin_report', 'cashier', { p_day: day }));
    denied(await rpc('baduma_pos_admin_report', 'manager', { p_day: day }));
    const report = expect(await rpc('baduma_pos_admin_report', 'admin', { p_day: day }), 200);
    assert.equal(report.sales, 1500);
    assert.equal(report.sales_count, 3);
    assert.deepEqual(report.products.map(({product_id,quantity,gross_lkr})=>({product_id,quantity,gross_lkr})),
      [{product_id:'fixture-product',quantity:3,gross_lkr:1500}]);
  });
  await check('order rejection requires a reason and persists one authorized decision', async () => {
    const reject = (actor, p_reason) => rpc('baduma_reject_order', actor, { p_order: order.reject, p_reason });
    denied(await reject('customer', 'Synthetic reason'));
    denied(await reject('kitchen', 'Synthetic reason'));
    expect(await reject('manager', '   '), 400, '22023');
    expect(await reject('manager', 'x'.repeat(501)), 400, '22023');
    expect(await rpc('baduma_dispatch_order', 'manager',
      { p_id: order.reject, p_next: 'rejected', p_rider: null }), 400, '22023');
    const replies = await Promise.all([reject('manager', ' Synthetic reason '), reject('manager', 'Second reason')]);
    assert.deepEqual(replies.map((reply) => reply.status).sort(), [204, 400]);
    const record = (await db.query('select status,details from orders where id=$1', [order.reject])).rows[0];
    assert.equal(record.status, 'rejected');
    assert.ok(['Synthetic reason', 'Second reason'].includes(record.details.rejection_reason));
    assert.equal(record.details.rejected_by, fixture.manager);
    assert.ok(Date.parse(record.details.rejected_at));
  });
  await check('customer checkout through driver pickup, arrival and COD emits publication changes', async () => {
    const published = await db.query("select tablename from pg_publication_tables where pubname='supabase_realtime'");
    for (const required of ['orders', 'order_items', 'cash_settlements', 'app_notifications', 'rider_locations']) {
      assert.ok(published.rows.some(({ tablename }) => tablename === required), required);
    }
    await db.query("select * from pg_create_logical_replication_slot('baduma_synthetic', 'pgoutput', true)");
    const namedRequest = randomUUID();
    const orderPayload = {
      p_details: { mode: 'delivery', name: 'Synthetic customer', phone: '0700000000',
        address: 'Synthetic test address', distance: 1.0004 },
      p_items: items, p_request: namedRequest,
    };
    const id = expect(await rpc('baduma_place_order', 'customer', orderPayload), 200);
    assert.equal(expect(await rpc('baduma_place_order', 'customer', orderPayload), 200), id);
    const assigned = { p_order: id, p_rider: fixture.driver };
    denied(await rpc('baduma_begin_order', 'kitchen', assigned));
    expect(await rpc('baduma_begin_order', 'manager', assigned), 204);
    const ready = { p_order: id, p_next: 'ready' };
    denied(await rpc('baduma_kitchen_queue', 'customer', {}));
    denied(await rpc('baduma_kitchen_transition', 'customer', ready));
    const queue = expect(await rpc('baduma_kitchen_queue', 'kitchen', {}), 200);
    const ticket = queue.find((entry) => entry.id === id);
    assert.equal(ticket.status, 'preparing');
    assert.deepEqual(ticket.items, [{ item_name: 'Synthetic item', variant_label: 'Regular', quantity: 1 }]);
    assert.deepEqual(Object.keys(ticket).sort(), ['channel','created_at','id','items','status','table']);
    expect(await rpc('baduma_kitchen_transition', 'kitchen', { ...ready,p_next: 'closed' }), 400, '22023');
    expect(await rpc('baduma_kitchen_transition', 'kitchen', ready), 400, 'P0001');
    denied(await rpc('baduma_confirm_delivery_distance', 'customer', { p_order: id, p_km: 2.001 }));
    for (const [distance, meters, fee] of [[1.0004, 1000, 0], [1.0005, 1001, 50], [2.0004, 2000, 50]]) {
      expect(await rpc('baduma_confirm_delivery_distance', 'manager', { p_order: id, p_km: distance }), 204);
      const canonical = (await db.query('select final_distance_meters,final_delivery_lkr from orders where id=$1', [id])).rows[0];
      assert.deepEqual(canonical, { final_distance_meters: meters, final_delivery_lkr: fee });
    }
    expect(await rpc('baduma_confirm_delivery_distance', 'manager', { p_order: id, p_km: 2.001 }), 204);
    expect(await rpc('baduma_kitchen_transition', 'kitchen', ready), 204);
    expect(await rpc('baduma_driver_progress', 'otherDriver', { p_order: id, p_step: 'pickup' }), 400, 'P0001');
    expect(await rpc('baduma_driver_progress', 'driver', { p_order: id, p_step: 'pickup' }), 204);
    expect(await rpc('baduma_deliver', 'driver', { p_id: id, p_cash: 600, p_signature: signature }), 400, 'P0001');
    expect(await rpc('baduma_driver_progress', 'driver', { p_order: id, p_step: 'arrival' }), 204);
    expect(await rpc('baduma_confirm_delivery_distance', 'manager', { p_order: id, p_km: 1 }), 400, 'P0001');
    expect(await rpc('baduma_driver_complete','driver',{ p_order: id,p_amount: 600,p_signature: signature,
      p_method: 'cash', p_reference: null }), 204);
    const result = (await db.query('select subtotal_lkr, quoted_delivery_lkr, final_delivery_lkr, final_distance_meters from orders where id=$1',
      [id])).rows[0];
    assert.deepEqual(result, { subtotal_lkr: 500, quoted_delivery_lkr: 0, final_delivery_lkr: 100, final_distance_meters: 2001 });
    expect(await rpc('baduma_driver_shift', 'driver', { p_open: false,p_km: 105.25 }), 204);
    expect(await rpc('baduma_driver_complete', 'driver', { p_order: id, p_amount: 600,
      p_signature: signature, p_method: 'cash', p_reference: null }), 204);
    const mileage = (await db.query('select distance_km from baduma_driver_shifts where driver_id=$1', [fixture.driver])).rows[0];
    assert.equal(mileage.distance_km, '5.25');
    const changes = await db.query(`
      select get_byte(data,0) tag from pg_logical_slot_get_binary_changes('baduma_synthetic',null,null,
        'proto_version','1','publication_names','supabase_realtime')
    `);
    const tags = changes.rows.map(({tag}) => String.fromCharCode(tag));
    assert.ok(tags.includes('I') && tags.includes('U'), 'Expected committed insert and update WAL messages');
  });

  await check('counted POS opening validates inputs, converges on retry and preserves zero float', async () => {
    const counts = Object.fromEntries(['coin_1','coin_2','coin_5','coin_10','coin_20','note_20',
      'note_50','note_100','note_200','note_500','note_1000','note_2000','note_5000'].map((key) => [key, 0]));
    const requestId = randomUUID();
    const open = (actor, p_counts, p_request = requestId) => rpc('baduma_pos_start_counted_shift', actor, { p_counts, p_request });
    denied(await open('customer', counts));
    expect(await open('steward', {}), 400, '22023');
    expect(await open('steward', { ...counts, coin_1: '0' }), 400, '22023');
    expect(await open('steward', { ...counts, coin_1: -1 }), 400, '22023');
    expect(await open('steward', { ...counts, note_5000: 999999 }), 400, '22023');
    const [first, second] = await Promise.all([open('steward', counts), open('steward', counts)]);
    const id = expect(first, 200);
    assert.equal(expect(second, 200), id);
    expect(await open('steward', { ...counts, coin_1: 1 }), 409, '23505');
    expect(await open('steward', counts, randomUUID()), 409, '23505');
    const saved = (await db.query('select opening_lkr,opening_counts from baduma_pos_shifts where id=$1', [id])).rows[0];
    assert.deepEqual(saved, { opening_lkr: 0, opening_counts: counts });
    expect(await rpc('baduma_pos_end_shift', 'steward', { p_shift: id, p_counts: counts }), 204);
    assert.equal(expect(await open('steward', counts), 200), id);
    const newId = expect(await open('steward', { ...counts, note_500: 2, coin_5: 3 }, randomUUID()), 200);
    assert.equal((await db.query('select opening_lkr from baduma_pos_shifts where id=$1', [newId])).rows[0].opening_lkr, 1015);
  });
  await check('customer address writes and reads are scoped to its owner', async () => {
    const address = { user_id: fixture.customer, name: 'Synthetic customer', address: 'Synthetic address one' };
    const upsert = { prefer: 'resolution=merge-duplicates,return=representation' };
    denied(await request('customer_profiles', 'otherDriver', address, upsert));
    const reply = await request('customer_profiles', 'customer', address, upsert);
    assert.ok([200, 201].includes(reply.status), JSON.stringify(reply.data));
    const saved = reply.data;
    assert.equal(saved[0].address, address.address);
    assert.deepEqual(expect(await request('customer_profiles?user_id=eq.' + fixture.customer, 'otherDriver'), 200), []);
    const owned = expect(await request('customer_profiles?select=address&user_id=eq.' + fixture.customer, 'customer'), 200);
    assert.deepEqual(owned, [{ address: address.address }]);
  });

  await check('expense writes and reads obey manager permissions and amount validation', async () => {
    const expense = { incurred_on: '2026-01-01', category: 'Synthetic category',
      description: 'Synthetic expense', amount_lkr: 125.50 };
    const representation = { prefer: 'return=representation' };
    denied(await request('expenses', 'cashier', expense, representation));
    expect(await request('expenses', 'manager', { ...expense, amount_lkr: 0 }, representation), 400, '23514');
    const saved = expect(await request('expenses', 'manager', expense, representation), 201);
    assert.equal(saved[0].created_by, fixture.manager);
    assert.equal(saved[0].amount_lkr, 125.5);
    const hidden = await request('expenses?select=id', 'cashier');
    if (hidden.status === 403) denied(hidden);
    else assert.deepEqual(expect(hidden, 200), []);
  });

  await check('order pricing uses server catalogue, add-ons and targeted active promotions', async () => {
    await db.query("update products set addon_options=$1 where id='fixture-product'", [
      JSON.stringify([{ name: 'Synthetic extra', price_lkr: 60 }]),
    ]);
    await db.query(`insert into promotions(code,title,kind,value,active,eligible_product_ids) values
      ('SMOKE10','Synthetic discount','percent',10,true,array['fixture-product']),
      ('INACTIVE','Synthetic disabled','percent',10,false,array['fixture-product']),
      ('WRONGSKU','Synthetic ineligible','percent',10,true,array['unmatched'])`);
    const payload = (extra = {}) => ({
      p_details: { mode: 'table', table: 'Synthetic table' },
      p_items: [{ ...items[0], extras: ['Synthetic extra'], price_lkr: 1 }],
      p_code: 'SMOKE10',
      p_request: randomUUID(),
      ...extra,
    });
    for (const rejected of [
      { p_code: 'INACTIVE' }, { p_code: 'WRONGSKU' },
      { p_items: [{ ...items[0], variant: 'Unlisted size' }] },
      { p_items: [{ ...items[0], extras: ['Unlisted extra'] }] },
      { p_items: [{ ...items[0], extras: ['Synthetic extra', 'Synthetic extra'] }] },
    ]) {
      expect(await rpc('baduma_place_order', 'customer', payload(rejected)), 400, 'P0001');
    }
    const orderId = expect(await rpc('baduma_place_order', 'customer', payload()), 200);
    const rows = expect(await request('orders?select=subtotal_lkr,discount_lkr,order_items(unit_price_lkr)&id=eq.' + orderId, 'customer'), 200);
    assert.deepEqual(rows, [{ subtotal_lkr: 560, discount_lkr: 50, order_items: [{ unit_price_lkr: 560 }] }]);
    await db.query("update products set available=false where id='fixture-product'");
    try {
      expect(await rpc('baduma_place_order', 'customer', payload()), 400, 'P0001');
    } finally {
      await db.query("update products set available=true where id='fixture-product'");
    }
  });
  console.log(passed + ' PostgREST integration scenarios passed');
};
