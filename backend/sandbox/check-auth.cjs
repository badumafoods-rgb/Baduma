'use strict';

const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { once } = require('node:events');
const { execFileSync } = require('node:child_process');
const { SMTPServer } = require(process.env.BADUMA_SMTP_MODULE || 'smtp-server');

module.exports = async ({ db, dbPort, host, secret, start, ready, Client, token, restOrigin }) => {
  const authPort = 55481;
  const inboxPort = 55482;
  const templatePort = 55483;
  const origin = 'http://' + host + ':' + authPort;
  const site = 'http://' + host + ':' + templatePort;
  const inbox = [];
  const templates = createServer((_req, res) => res.end('Your BADUMA code: {{ .Token }}'));
  const smtp = new SMTPServer({
    disableReverseLookup: true, authOptional: true, disabledCommands: ['STARTTLS', 'AUTH'],
    onData(stream, _session, callback) {
      let message = '';
      stream.setEncoding('utf8');
      stream.on('data', (chunk) => { message += chunk; });
      stream.on('end', () => { inbox.push(message); callback(); });
    },
  });

  const email = 'baduma-synthetic@example.com';
  await db.query('create database baduma_auth');
  const authDb = new Client({ host, port: dbPort, user: 'postgres', database: 'baduma_auth' });
  await authDb.connect();
  await authDb.query('create schema auth');
  try {
    templates.listen(templatePort, host);
    await once(templates, 'listening');
    smtp.listen(inboxPort, host);
    await once(smtp.server, 'listening');

    const authEnv = {
      PATH: process.env.PATH,
      API_EXTERNAL_URL: origin, GOTRUE_API_HOST: host, GOTRUE_API_PORT: String(authPort),
      GOTRUE_SITE_URL: site,
      GOTRUE_URI_ALLOW_LIST: site + '/customer/,http://127.0.0.1:55484/customer/',
      GOTRUE_DB_DRIVER: 'postgres',
      GOTRUE_DB_DATABASE_URL: 'postgres://postgres@' + host + ':' + dbPort + '/baduma_auth?sslmode=disable&search_path=auth',
      GOTRUE_DB_NAMESPACE: 'auth', GOTRUE_DB_MIGRATIONS_PATH: process.env.BADUMA_AUTH_MIGRATIONS,
      GOTRUE_JWT_SECRET: secret, GOTRUE_JWT_EXP: '3600',
      GOTRUE_JWT_DEFAULT_GROUP_NAME: 'authenticated', GOTRUE_JWT_ADMIN_ROLES: 'service_role', GOTRUE_EXTERNAL_EMAIL_ENABLED: 'true',
      GOTRUE_MAILER_OTP_LENGTH: '8', GOTRUE_MAILER_OTP_EXP: '3600', GOTRUE_SMTP_MAX_FREQUENCY: '60s',
      GOTRUE_SMTP_HOST: host, GOTRUE_SMTP_PORT: String(inboxPort), GOTRUE_SMTP_ADMIN_EMAIL: 'sender@example.com',
      GOTRUE_MAILER_TEMPLATES_MAGIC_LINK: site + '/magic-link.html',
      GOTRUE_MAILER_TEMPLATES_CONFIRMATION: site + '/confirmation.html',
    };
    execFileSync(process.env.BADUMA_AUTH_BIN, ['migrate'], {
      cwd: require('node:path').dirname(process.env.BADUMA_AUTH_MIGRATIONS), env: authEnv,
      stdio: 'pipe',
    });
    start(process.env.BADUMA_AUTH_BIN, ['serve'], authEnv);
    await ready(async () => {
      const res = await fetch(origin + '/health');
      if (!res.ok) throw new Error('Sandbox Auth not ready');
    });
    const call = async (path, body, accessToken) => {
      const headers = { 'content-type': 'application/json' };
      if (accessToken) headers.authorization = 'Bearer ' + accessToken;
      const res = await fetch(origin + path, { headers, method: body === undefined ? 'GET' : 'POST',
        body: body === undefined ? undefined : JSON.stringify(body) });
      const text = await res.text();
      return { status: res.status, body: text && JSON.parse(text) };
    };
    const verify = (token) => call('/verify', { email, token, type: 'email' });
    const send = () => call('/otp?redirect_to=' + encodeURIComponent(site + '/customer/'),
      { email, create_user: true, data: { name: 'Synthetic BADUMA user' } });
    const first = await send();
    assert.equal(first.status, 200, JSON.stringify(first.body));
    const firstCode = await ready(async () => {
      const match = inbox.at(-1)?.match(/Your BADUMA code: (\d{8})/);
      if (!match) throw new Error('No 8-digit OTP delivered to the synthetic inbox');
      return match[1];
    });
    const resend = await send();
    assert.equal(resend.status, 429, JSON.stringify(resend.body));
    assert.equal(inbox.length, 1);
    const wrongCode = firstCode === '87654321' ? '12345678' : '87654321';
    const invalid = await verify(wrongCode);
    assert.equal(invalid.status, 403);
    assert.equal(invalid.body.error_code, 'otp_expired');

    // Age the synthetic challenge in the isolated Auth database to test expiry without sleeping.
    await authDb.query("update auth.users set confirmation_sent_at=now()-interval '2 hours' where email=$1", [email]);
    const expired = await verify(firstCode);
    assert.equal(expired.status, 403);
    assert.equal(expired.body.error_code, 'otp_expired');
    const second = await send();
    assert.equal(second.status, 200, JSON.stringify(second.body));
    const code = await ready(async () => {
      const match = inbox.length > 1 && inbox.at(-1)?.match(/Your BADUMA code: (\d{8})/);
      if (!match) throw new Error('No replacement OTP delivered');
      return match[1];
    });
    const session = await verify(code);
    assert.equal(session.status, 200, JSON.stringify({ code: session.body?.error_code }));
    assert.ok(session.body.access_token && session.body.refresh_token);
    assert.equal(session.body.user.email, email);
    assert.equal((await call('/user', undefined, session.body.access_token)).status, 200);
    assert.equal((await verify(code)).status, 403);
    if (process.env.BADUMA_SUPABASE_MODULE && process.env.BADUMA_EDGE_ROUTE_SOURCE) {
      await require('./check-edge.cjs')({ authOrigin: origin, restOrigin, token, accessToken: session.body.access_token });
    }
    assert.equal((await call('/logout', {}, session.body.access_token)).status, 204);
    const refresh = await call('/token?grant_type=refresh_token', { refresh_token: session.body.refresh_token });
    assert.ok([400, 401].includes(refresh.status));
    if (process.env.BADUMA_BROWSER_WEB_ROOT) {
      await require('./check-browser.cjs')({ db, authDb, authOrigin: origin, restOrigin, inbox, ready, token });
    }
    console.log('PASS Auth 8-digit SMTP delivery, resend throttle, invalid and expired code, verification, single use, user session and logout');
  } finally {
    await authDb.end();
    await new Promise((resolve) => templates.close(resolve));
    await new Promise((resolve) => smtp.close(resolve));
  }
};
