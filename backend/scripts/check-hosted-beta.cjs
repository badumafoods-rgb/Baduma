'use strict';

const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

const productionRef = 'mduiomtaykqeenoohaee';

function betaTarget(ref) {
  if (!/^[a-z0-9]{20}$/.test(ref || '') || ref === productionRef) {
    throw new Error('A distinct, explicitly authorized BADUMA_BETA_PROJECT_REF is required');
  }
  return 'https://' + ref + '.supabase.co';
}

function subscribe(channel) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Realtime subscription timed out')), 15000);
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        clearTimeout(timer);
        resolve();
      } else if (['TIMED_OUT', 'CHANNEL_ERROR', 'CLOSED'].includes(status)) {
        clearTimeout(timer);
        reject(new Error('Realtime status: ' + status));
      }
    });
  });
}

async function main() {
  const ref = process.env.BADUMA_BETA_PROJECT_REF;
  const url = betaTarget(ref);
  const key = process.env.BADUMA_BETA_PUBLIC_KEY;
  const email = process.env.BADUMA_BETA_TEST_EMAIL;
  const password = process.env.BADUMA_BETA_TEST_PASSWORD;
  if (!key?.startsWith('sb_publishable_') || !email || !password) {
    throw new Error('Set the beta publishable key and synthetic customer credentials in the secure environment');
  }
  const { createClient } = require(process.env.BADUMA_SUPABASE_MODULE || '@supabase/supabase-js');
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  let channel;
  let eventTimer;

  try {
    const { data: login, error: loginError } = await db.auth.signInWithPassword({ email, password });
    assert.ok(login.session && !loginError, 'Synthetic customer password login failed');
    const { data: actor, error: actorError } = await db.rpc('baduma_me');
    assert.ok(!actorError && actor && !actor.role, 'The staging test account must be a customer');
    const userId = login.user.id;
    const topic = 'baduma-beta-smoke-' + randomUUID();

    if (!process.argv.includes('--write-fixture-order')) {
      channel = db.channel(topic).on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'orders', filter: 'customer_id=eq.' + userId,
      }, () => {});
      await subscribe(channel);
      console.log('PASS beta customer password and Realtime subscription. No order was created.');
      return;
    }

    const { data: product, error: lookupError } = await db.from('product_variants')
      .select('product_id,label').eq('product_id', 'baduma-beta-smoke').limit(1).maybeSingle();
    assert.ok(!lookupError && product, 'Create the dedicated baduma-beta-smoke synthetic product first');

    const requestId = randomUUID();
    const event = new Promise((resolve, reject) => {
      eventTimer = setTimeout(() => reject(new Error('No matching isolated order event after 20 seconds')), 20000);
      channel = db.channel(topic).on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'orders', filter: 'customer_id=eq.' + userId,
      }, ({ new: row }) => {
        if (row.request_id === requestId) resolve(row.id);
      });
    });
    // Preserve the event rejection until POST and its event can be checked together.
    event.catch(() => {});
    await subscribe(channel);
    const { data: id, error: orderError } = await db.rpc('baduma_place_order', {
      p_details: { mode: 'delivery', name: 'Synthetic beta customer', phone: '0700000000',
        address: 'Synthetic beta order do not dispatch', distance: 1 },
      p_items: [{ product_id: product.product_id, variant: product.label, quantity: 1, extras: [] }],
      p_request: requestId,
    });
    assert.ok(id && !orderError, 'Synthetic fixture order RPC failed');
    assert.equal(await event, id, 'Realtime order event does not match the RPC order');
    clearTimeout(eventTimer);
    await db.removeChannel(channel);
    channel = db.channel(topic + '-reconnect').on('postgres_changes', {
      event: 'UPDATE', schema: 'public', table: 'orders', filter: 'customer_id=eq.' + userId,
    }, () => {});
    await subscribe(channel);
    const { data: catchUp, error: catchUpError } = await db.from('orders').select('id,status').eq('id', id).single();
    assert.ok(!catchUpError && catchUp.id === id, 'Order catch-up read failed after re-subscribing');
    console.log('PASS beta customer password, synthetic order INSERT event, re-subscription and catch-up read.');
  } finally {
    clearTimeout(eventTimer);
    if (channel) await db.removeChannel(channel);
    await db.auth.signOut({ scope: 'local' });
    db.realtime.disconnect();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { betaTarget };
