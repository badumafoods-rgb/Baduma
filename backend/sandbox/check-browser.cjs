'use strict';

const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { createServer } = require('node:http');
const { once } = require('node:events');
const { stripTypeScriptTypes } = require('node:module');
const { runInNewContext } = require('node:vm');
const { readFile, mkdir } = require('node:fs/promises');
const { join, resolve, extname, sep } = require('node:path');
const { chromium } = require(process.env.BADUMA_PLAYWRIGHT_MODULE || 'playwright-core');

const origin = 'http://127.0.0.1:55484';
const supabaseJs = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.95.3/dist/umd/supabase.js';
const mime = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };

module.exports = async ({ db, authDb, authOrigin, restOrigin, inbox, ready, token }) => {
  const root = resolve(process.env.BADUMA_BROWSER_WEB_ROOT);
  const anon = token(undefined, {}, 'anon');
  let environment = 'missing';
  let staffHandler;
  const edgeEnv={
    BADUMA_ALLOWED_ORIGIN:origin, SUPABASE_URL:origin, SUPABASE_ANON_KEY:anon,
    SUPABASE_SERVICE_ROLE_KEY:token(undefined,{},'service_role'),
  };
  const staffSource=await readFile(join(__dirname,'../staff-admin.ts'),'utf8');
  runInNewContext(stripTypeScriptTypes(staffSource),{
    Deno:{serve:handler=>{staffHandler=handler;},env:{get:key=>edgeEnv[key]}},
    Response,URL,crypto:globalThis.crypto,fetch:(url, options)=>{
      assert.equal(new URL(url).origin,origin,'Staff Edge attempted a nonlocal request');
      return fetch(url,options);
    },
  });

  const site = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, origin);
      if (url.pathname === '/baduma-config.json') {
        if (environment === 'missing') { res.writeHead(404).end(); return; }
        const config = { environment, siteOrigin: origin, supabaseUrl: origin, supabasePublishableKey: anon };
        if (environment === 'beta') config.supabaseUrl = 'https://mduiomtaykqeenoohaee.supabase.co';
        res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(config));
        return;
      }
      if(url.pathname==='/functions/v1/baduma-staff-admin'){
        const chunks=[];
        for await(const chunk of req)chunks.push(chunk);
        const response=await staffHandler(new Request(url,{
          method:req.method,headers:req.headers,body:chunks.length?Buffer.concat(chunks):undefined
        }));
        res.writeHead(response.status,Object.fromEntries(response.headers)).end(Buffer.from(await response.arrayBuffer()));
        return;
      }
      const backend = url.pathname.startsWith('/rest/v1/') ? restOrigin :
        url.pathname.startsWith('/auth/v1/') ? authOrigin : null;
      if (backend) {
        const headers = Object.fromEntries(Object.entries(req.headers)
          .filter(([key]) => !['host', 'connection', 'content-length', 'accept-encoding'].includes(key)));
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        const response = await fetch(backend + url.pathname.slice(8) + url.search, {
          method: req.method, headers, redirect: 'manual', body: chunks.length ? Buffer.concat(chunks) : undefined,
        });
        const forwarded = Object.fromEntries([...response.headers]
          .filter(([key]) => !['connection', 'transfer-encoding', 'content-encoding', 'content-length'].includes(key)));
        const body=Buffer.from(await response.arrayBuffer());
        if(response.ok&&req.method==='POST'&&url.pathname==='/auth/v1/admin/users'){
          const user=JSON.parse(body);
          await db.query('insert into auth.users(id,email,raw_app_meta_data,raw_user_meta_data) values ($1,$2,$3,$4)',
            [user.id,user.email,user.app_metadata||{},user.user_metadata||{}]);
        }
        res.writeHead(response.status, forwarded);
        res.end(body);
        return;
      }
      const path = resolve(root, '.' + url.pathname + (url.pathname.endsWith('/') ? 'index.html' : ''));
      if (!path.startsWith(root + sep)) { res.writeHead(404).end(); return; }
      const file = /\/realtime\.js$/.test(path) ? join(__dirname, '../../realtime.js') : path;
      const contents = await readFile(file);
      res.writeHead(200, { 'content-type': mime[extname(path)] || 'application/octet-stream' }).end(contents);
    } catch {
      if (!res.headersSent) res.writeHead(404);
      res.end();
    }
  });
  site.listen(55484, '127.0.0.1');
  await once(site, 'listening');
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.BADUMA_CHROMIUM || '/usr/bin/chromium' });
    const context = await browser.newContext({ serviceWorkers: 'block' });
    const library = await readFile(process.env.BADUMA_SUPABASE_UMD);
    const unexpectedBackendRequests = [];
    await context.route('**/*', (route) => {
      const url = route.request().url();
      if (url === supabaseJs) return route.fulfill({ contentType: 'text/javascript', body: library });
      if (url.startsWith(origin + '/')) return route.continue();
      if (url.includes('supabase.co')) unexpectedBackendRequests.push(url);
      return route.abort();
    });
    await context.routeWebSocket('**/*', (socket) => {
      if (!socket.url().startsWith(origin.replace('http:', 'ws:') + '/')) {
        unexpectedBackendRequests.push(socket.url());
      }
      socket.close();
    });
    const page = await context.newPage();
    await page.goto(origin + '/customer/');
    await page.getByRole('alert').filter({ hasText: 'no valid environment configuration' }).waitFor();
    environment = 'beta';
    await page.reload();
    await page.getByRole('alert').filter({ hasText: 'no valid environment configuration' }).waitFor();
    environment = 'test';
    const screenshots = process.env.BADUMA_BROWSER_SCREENSHOTS;
    if (screenshots) await mkdir(screenshots, { recursive: true });
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(origin + '/customer/');
      await page.getByRole('heading', { name: /Good food/ }).waitFor();
      const layout = await page.evaluate(() => ({
        width: document.documentElement.clientWidth,
        content: document.documentElement.scrollWidth,
        environment: document.documentElement.dataset.badumaEnvironment,
      }));
      assert.equal(layout.environment, 'test');
      assert.ok(layout.content <= layout.width, 'Welcome page overflow at ' + width);
      if (screenshots) await page.screenshot({ path: join(screenshots, 'BADUMA_Customer_' + width + '.png') });
    }

    await page.getByRole('button', { name: 'Sign in', exact: true }).first().click();
    await page.getByRole('button', { name: 'New here? Create account' }).click();
    await page.getByLabel('Full name').fill('Synthetic Browser Customer');
    await page.getByLabel('Phone number').fill('0700000000');
    const email = 'browser-fixture@example.com';
    await page.getByLabel('Email address').fill(email);
    const priorMail = inbox.length;
    await page.getByRole('button', { name: 'Send signup code' }).click();
    const code = await ready(async () => {
      const value = inbox.length > priorMail && inbox.at(-1)?.match(/Your BADUMA code: (\d{8})/)?.[1];
      if (!value) throw Error('Browser signup email did not arrive in the local sink');
      return value;
    });
    const authUser = (await authDb.query('select id from auth.users where email=$1', [email])).rows[0];
    await db.query('insert into auth.users(id,email) values ($1,$2)', [authUser.id, email]);
    await page.getByLabel('Email verification code').fill(code);
    await page.getByRole('button', { name: 'Verify email code' }).click();
    await page.getByText('Email verified. You are signed in.').waitFor();
    await page.reload();
    await page.waitForFunction(() => ![...document.querySelectorAll('header button')].some((button) => button.textContent === 'Sign in'));

    await page.getByRole('link', { name: /BADUMA/ }).first().click();
    await page.getByText('Synthetic item', { exact: true }).first().click();
    await page.getByRole('button', { name: /Add to cart/ }).click();
    await page.getByRole('button', { name: 'View cart', exact: true }).click();
    await page.getByLabel('Order type').selectOption('table');
    await page.getByLabel('Table number').fill('Synthetic table');
    await page.getByRole('button', { name: /Confirm order/ }).click();
    await page.getByText(/Order #[a-f0-9]+ received/).waitFor();
    const placed = await db.query('select id,channel,status from orders where customer_id=$1', [authUser.id]);
    assert.equal(placed.rowCount,1);
    const createdOrder=placed.rows[0];
    assert.equal(createdOrder.channel,'dine_in');
    assert.equal(createdOrder.status,'new');

    async function openStaffSession(username, password) {
      await page.evaluate(()=>localStorage.clear());
      await page.goto(origin+'/admin/');
      await page.getByLabel('Email / Username').fill(username);
      await page.getByLabel('Password',{exact:true}).fill(password);
      await page.getByRole('button',{name:'Sign in',exact:true}).click();
    }

    async function signInStaff(role, permissions, code){
      const email=code?code+'@staff.baduma.local':'browser-'+role+'@example.com';
      const password='Fixture-'+randomUUID();
      const serviceKey=token(undefined,{},'service_role');
      const metadata=role==='admin'?{baduma_role:'admin'}:{};
      const created=await fetch(authOrigin+'/admin/users',{
        method:'POST',headers:{authorization:'Bearer '+serviceKey,'content-type':'application/json'},
        body:JSON.stringify({email,password,email_confirm:true,app_metadata:metadata}),
      });
      assert.equal(created.status,200);
      const {id}=await created.json();
      await db.query('insert into auth.users(id,email,raw_app_meta_data) values ($1,$2,$3)',[id,email,metadata]);
      if(role!=='admin'){
        await db.query('insert into employees(user_id,name,email,role,permissions) values ($1,$2,$3,$4,$5)',
          [id,'Browser '+role,email,role,permissions]);
      }
      await openStaffSession(code || email, password);
      return { id, email, password };
    }

    const browserCashier=await signInStaff('cashier',['pos.use','cash.handover']);
    await page.getByLabel('Opening float (LKR)').fill('1000');
    await page.getByRole('button', { name: 'Start shift', exact: true }).click();
    await page.getByRole('combobox').filter({ has: page.getByRole('option', { name: 'Add menu item' }) })
      .selectOption({ label: 'Synthetic item · Regular · Rs. 500' });
    await page.getByRole('button',{name:'Exact total',exact:true}).click();
    await page.getByRole('button',{name:'+ Rs. 100',exact:true}).click();
    assert.equal(await page.getByLabel('Cash received').inputValue(),'600');
    await page.getByRole('button', { name: 'Record sale' }).click();
    await page.getByText(/Sale saved. Change/).waitFor();
    await page.getByRole('button', { name: 'Print bill' }).waitFor();
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await page.getByRole('button', { name: 'Sign in', exact: true }).waitFor();
    const {id:driverId}=await signInStaff('rider',['delivery.use'],'103');
    const driverOrder=randomUUID();
    await db.query(
      `insert into public.orders(id,customer_id,rider_id,channel,status,subtotal_lkr,details)
       values ($1,$2,$3,'delivery','ready',500,'{"distance_confirmed":true}')`,
      [driverOrder,authUser.id,driverId],
    );
    await page.getByLabel('Opening odometer (km)').fill('100');
    await page.getByRole('button',{name:'Start driver shift',exact:true}).click();
    // Refetch on focus because the loopback browser harness deliberately does not emulate Realtime.
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await page.getByRole('button',{name:'Confirm driver pickup',exact:true}).click();
    await page.getByRole('button',{name:'Mark arrival',exact:true}).click();
    await ready(async()=>{
      const order=(await db.query('select status,details from orders where id=$1',[driverOrder])).rows[0];
      assert.equal(order.status,'out_for_delivery');
      assert.ok(order.details.picked_up_at&&order.details.arrived_at);
    });
    const signaturePad=page.getByLabel('Signature pad');
    await signaturePad.scrollIntoViewIfNeeded();
    const bounds=await signaturePad.boundingBox();
    assert.ok(bounds);
    await page.mouse.move(bounds.x+10,bounds.y+12);
    await page.mouse.down();
    await page.mouse.move(bounds.x+100,bounds.y+42,{steps:8});
    await page.mouse.up();
    await page.getByRole('button',{name:'Mark delivered',exact:true}).click();
    await ready(async()=>{
      const row=(await db.query('select collected_lkr,signature_object_path from cash_settlements where order_id=$1',
        [driverOrder])).rows[0];
      assert.equal(row?.collected_lkr,500);
      assert.ok(row.signature_object_path.startsWith('data:image/png;base64,'));
    });
    await page.getByRole('button',{name:'Sign out',exact:true}).click();
    await openStaffSession(browserCashier.email,browserCashier.password);
    await page.getByRole('navigation').getByRole('button',{name:'Cashier',exact:true}).click();
    const handoverCard=page.getByRole('article').filter({
      has:page.getByRole('heading',{name:new RegExp('Order '+driverOrder.slice(0,8))})
    });
    await handoverCard.getByRole('button',{name:/Confirm cash handover/}).click();
    await ready(async()=>{
      const row=(await db.query('select received_lkr,received_by,pos_shift_id from cash_settlements where order_id=$1',
        [driverOrder])).rows[0];
      assert.equal(row.received_lkr,500);
      assert.equal(row.received_by,browserCashier.id);
      assert.ok(row.pos_shift_id);
    });
    await page.getByRole('button',{name:'Sign out',exact:true}).click();
    await page.getByRole('button',{name:'Sign in',exact:true}).waitFor();
    await signInStaff('admin',[]);
    await page.getByRole('button',{name:'Dashboard',exact:true}).waitFor();
    await page.getByRole('navigation').getByRole('button',{name:'Employees',exact:true}).click();
    await page.getByRole('button',{name:'Add employee',exact:true}).click();
    await page.getByLabel('Full name',{exact:true}).fill('Synthetic Edge Employee');
    await page.getByRole('button',{name:'Generate account & password',exact:true}).click();
    await page.getByRole('heading',{name:'New login details',exact:true}).waitFor();
    const employee=await db.query("select user_id,role from employees where name='Synthetic Edge Employee'");
    assert.equal(employee.rowCount,1);
    assert.equal(employee.rows[0].role,'employee');
    assert.equal((await authDb.query('select id from auth.users where id=$1',[employee.rows[0].user_id])).rowCount,1);
    await page.getByRole('navigation').getByRole('button',{name:'Orders',exact:true}).click();
    const orderCard=page.getByRole('article').filter({has:page.getByRole('heading',{name:new RegExp('Order '+createdOrder.id.slice(0,8))})});
    await orderCard.getByLabel('Rejection reason').fill('Synthetic item unavailable');
    await orderCard.getByRole('button',{name:'Reject order',exact:true}).click();
    await orderCard.getByRole('heading',{name:/Rejected/}).waitFor();
    const rejection=(await db.query('select details from orders where id=$1',[createdOrder.id])).rows[0];
    assert.equal(rejection.details.rejection_reason,'Synthetic item unavailable');
    assert.deepEqual(unexpectedBackendRequests, []);
    console.log('PASS Chromium fail-closed config, customer welcome at five widths, signup OTP, session reload, customer checkout, cashier POS receipt, numeric username/password driver login, shift/pickup/arrival, drawn signature, COD handover and master admin employee creation and order rejection');
  } finally {
    await browser?.close();
    await new Promise((done) => site.close(done));
  }
};
