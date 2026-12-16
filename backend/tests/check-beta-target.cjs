'use strict';

const assert = require('node:assert/strict');
const { betaTarget } = require('../scripts/check-hosted-beta.cjs');

for (const invalid of [undefined, 'mduiomtaykqeenoohaee', 'https://baduma.ctech.online', 'ABC', 'bad/path']) {
  assert.throws(() => betaTarget(invalid), /explicitly authorized/);
}
assert.equal(betaTarget('abcdefghij1234567890'), 'https://abcdefghij1234567890.supabase.co');
console.log('PASS hosted beta target rejects production and malformed identifiers');
