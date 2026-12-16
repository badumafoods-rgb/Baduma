'use strict';

const { spawn, execFileSync } = require('node:child_process');
const { once } = require('node:events');
const { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { randomBytes, createHmac, createHash } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
const { Client } = require(process.env.BADUMA_PG_MODULE || 'pg');

const root = mkdtempSync(join(tmpdir(), 'baduma-db-'));
const pgBin = process.env.BADUMA_PG_BIN;
const postgrest = process.env.BADUMA_POSTGREST_BIN;
const dbPort = 55479;
const apiPort = 55480;
const host = '127.0.0.1';
const secret = randomBytes(32).toString('hex');
const children = [];
const restoreRoot = root + '-restore';

function start(command, args, env = process.env) {
  const child = spawn(command, args, { env, stdio: ['ignore', 'ignore', 'pipe'] });
  child.stderr.on('data', (data) => {
    if (process.env.BADUMA_SANDBOX_LOGS) process.stderr.write(data);
  });
  children.push(child);
  return child;
}

async function ready(check) {
  for (let tryNumber = 0; tryNumber < 60; tryNumber++) {
    try {
      return await check();
    } catch (error) {
      if (tryNumber === 59) throw error;
      await delay(100);
    }
  }
}

function token(id, appMetadata = {}, role = 'authenticated') {
  const encode = (data) => Buffer.from(JSON.stringify(data)).toString('base64url');
  const claims = encode({ sub: id, role, app_metadata: appMetadata,
    exp: Math.floor(Date.now() / 1000) + 120 });
  const payload = encode({ alg: 'HS256', typ: 'JWT' }) + '.' + claims;
  return payload + '.' + createHmac('sha256', secret).update(payload).digest('base64url');
}

async function stop(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const exited = once(child, 'exit');
  child.kill();
  await exited;
}

function databaseChecksum(path) {
  const hash = createHash('sha256');
  for (const entry of readdirSync(path, { recursive: true, withFileTypes: true })
    .filter((item) => item.isFile()).map((item) => join(item.parentPath, item.name)).sort()) {
    hash.update(entry.slice(path.length) + '\0');
    hash.update(createHash('sha256').update(readFileSync(entry)).digest());
  }
  return hash.digest('hex');
}

function postgres(dbRoot) {
  return start(join(pgBin, 'postgres'), ['-D', dbRoot, '-p', String(dbPort), '-h', host,
    '-c', 'unix_socket_directories=', '-c', 'wal_level=logical']);
}

function connect() {
  return ready(async () => {
    const client = new Client({ host, port: dbPort, user: 'postgres', database: 'postgres' });
    await client.connect();
    return client;
  });
}

async function main() {
  const schemaPath = process.env.BADUMA_SCHEMA_SNAPSHOT;
  if (!pgBin || !postgrest || !schemaPath) {
    throw new Error('Set BADUMA_PG_BIN, BADUMA_POSTGREST_BIN and BADUMA_SCHEMA_SNAPSHOT for the isolated sandbox');
  }
  execFileSync(join(pgBin, 'initdb'), ['-A', 'trust', '-U', 'postgres', '-D', root]);
  postgres(root);
  const db = await connect();
  const verificationQuery = `select (select count(*) from public.orders) orders,
    (select count(*) from public.cash_settlements) settlements,
    (select count(*) from public.baduma_pos_shifts) shifts`;
  let expected;
  try {
    await db.query(readFileSync(schemaPath, 'utf8'));
    console.log('Restored schema in PostgreSQL ' + (await db.query('show server_version')).rows[0].server_version);
    start(postgrest, [], {
      PATH: process.env.PATH, HOME: root,
      PGRST_DB_URI: 'postgres://authenticator@' + host + ':' + dbPort + '/postgres',
      PGRST_DB_SCHEMAS: 'public', PGRST_DB_ANON_ROLE: 'anon',
      PGRST_SERVER_HOST: host, PGRST_SERVER_PORT: String(apiPort), PGRST_JWT_SECRET: secret,
    });
    const origin = 'http://' + host + ':' + apiPort;
    await ready(async () => {
      const response = await fetch(origin);
      if (!response.ok) throw new Error('PostgREST readiness returned ' + response.status);
    });
    await require('./check-integration.cjs')({ db, origin, token });
    if (process.env.BADUMA_AUTH_BIN) {
      await require('./check-auth.cjs')({ db, dbPort, host, secret, start, ready, Client, token, restOrigin: origin });
    }
    if (process.env.BADUMA_VERIFY_RESTORE === '1') {
      expected = (await db.query(verificationQuery)).rows[0];
    }
  } finally {
    await db.end();
  }
  if (expected) {
    for (const child of [...children].reverse()) await stop(child);
    cpSync(root, restoreRoot, { recursive: true, errorOnExist: true, force: false });
    require('node:assert/strict').equal(databaseChecksum(restoreRoot), databaseChecksum(root));
    postgres(restoreRoot);
    const restored = await connect();
    try {
      require('node:assert/strict').deepEqual((await restored.query(verificationQuery)).rows[0], expected);
      const policy = await restored.query("select qual from pg_policies where policyname='authorized_settlement_read'");
      require('node:assert/strict').match(policy.rows[0].qual, /delivery.use/);
      console.log('PASS cold synthetic snapshot checksum, isolated restore, data counts and settlement policy');
    } finally {
      await restored.end();
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(async () => {
  for (const child of [...children].reverse()) await stop(child);
  rmSync(root, { recursive: true, force: true });
  rmSync(restoreRoot, { recursive: true, force: true });
});
