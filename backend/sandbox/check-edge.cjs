'use strict';

const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { once } = require('node:events');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { stripTypeScriptTypes } = require('node:module');
const { runInNewContext } = require('node:vm');

module.exports = async ({ authOrigin, restOrigin, token, accessToken }) => {
  const local = 'http://127.0.0.1:55485';
  let routeResponse = { code: 'Ok', routes: [{ distance: 2001 }] };
  let responseStatus = 200;
  const routeRequests = [];
  const relay = createServer(async (req, res) => {
    try {
      if (req.url.startsWith('/route/v1/driving/')) {
        routeRequests.push(req.url);
        res.writeHead(responseStatus, { 'content-type': 'application/json' }).end(JSON.stringify(routeResponse));
        return;
      }
      const service = req.url.startsWith('/auth/v1/') ? authOrigin :
        req.url.startsWith('/rest/v1/') ? restOrigin : null;
      if (!service) { res.writeHead(404).end(); return; }
      const response = await fetch(service + req.url.slice(8), { headers: { authorization: req.headers.authorization, accept: req.headers.accept || 'application/json' } });
      res.writeHead(response.status, { 'content-type': 'application/json' }).end(await response.text());
    } catch {
      res.writeHead(502).end();
    }
  });
  relay.listen(55485, '127.0.0.1');
  await once(relay, 'listening');
  try {
    const env = { SUPABASE_URL: local, SUPABASE_ANON_KEY: token(undefined, {}, 'anon'), BADUMA_OSRM_URL: local };
    const { createClient } = require(process.env.BADUMA_SUPABASE_MODULE || '@supabase/supabase-js');
    const source = readFileSync(process.env.BADUMA_EDGE_ROUTE_SOURCE, 'utf8')
      .replace(/^import .*;\n/, '');
    let handler;
    const localFetch = (url, options) => {
      assert.equal(new URL(url).origin, local, 'Edge route attempted a nonlocal request');
      return fetch(url, options);
    };
    runInNewContext(stripTypeScriptTypes(source), {
      Deno: { serve: (callback) => { handler = callback; }, env: { get: (key) => env[key] } },
      createClient, Response, URL, AbortSignal, fetch: localFetch,
    });
    const call = (body, method = 'POST', bearer = accessToken) => handler(new Request(local + '/function', {
      method, headers: bearer ? { authorization: 'Bearer ' + bearer } : {},
      body: method === 'POST' ? JSON.stringify(body) : undefined,
    }));
    assert.equal((await call({}, 'OPTIONS')).status, 204);
    assert.equal((await call({}, 'GET')).status, 405);
    assert.equal((await call({}, 'POST', '')).status, 401);
    assert.equal((await call({}, 'POST', 'invalid')).status, 401);
    assert.equal((await call({ lat: 91, lng: 2 })).status, 400);
    assert.equal(routeRequests.length, 0);
    const routed = await call({ lat: 2, lng: 3 });
    assert.equal(routed.status, 200);
    assert.deepEqual(await routed.json(), { km: 2.001, fee: 100 });
    routeResponse = { code: 'Ok', routes: [{ distance: 1000.4 }] };
    const boundary = await call({ lat: 2, lng: 3 });
    assert.deepEqual(await boundary.json(), { km: 1, fee: 0 });
    routeResponse = { code: 'NoRoute', routes: [] };
    assert.equal((await call({ lat: 2, lng: 3 })).status, 422);
    responseStatus = 502;
    assert.equal((await call({ lat: 2, lng: 3 })).status, 503);
    delete env.BADUMA_OSRM_URL;
    assert.equal((await call({ lat: 2, lng: 3 })).status, 503);
    assert.ok(routeRequests.every((url) => url === '/route/v1/driving/1,1;3,2?overview=false'));
    const staffSource = stripTypeScriptTypes(readFileSync(join(__dirname, '../staff-admin.ts'), 'utf8'));
    const staffHandler = (allowedOrigin) => {
      let staff;
      runInNewContext(staffSource, {
        Deno: { serve: (callback) => { staff = callback; },
          env: { get: (key) => key === 'BADUMA_ALLOWED_ORIGIN' ? allowedOrigin : env[key] } },
        Response, URL, fetch: localFetch,
      });
      return staff;
    };
    const preflight = (origin) => new Request(local + '/staff', { method: 'OPTIONS', headers: { origin } });
    assert.equal((await staffHandler(undefined)(preflight(local))).status, 503);
    assert.equal((await staffHandler('malformed\nvalue')(preflight(local))).status, 503);
    assert.equal((await staffHandler(local)(preflight('https://unapproved.example'))).status, 403);
    const valid = await staffHandler(local)(preflight(local));
    assert.equal(valid.status, 204);
    assert.equal(valid.headers.get('access-control-allow-origin'), local);
    assert.equal((await staffHandler(local)(new Request(local + '/staff', { method: 'POST' }))).status, 401);
    const expired = await staffHandler(local)(new Request(local + '/staff', {
      method: 'POST', headers: { authorization: 'Bearer invalid' },
    }));
    assert.equal(expired.status, 401);
    console.log('PASS staff Edge fails closed on missing origin, malformed configuration, wrong origin and invalid session');
    console.log('PASS deployed delivery route v2 source, actual local Auth/settings, synthetic OSRM, fee rounding and failure paths');
  } finally {
    await new Promise((resolve) => relay.close(resolve));
  }
};
