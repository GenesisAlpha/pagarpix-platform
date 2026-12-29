import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import developerHandler from '../api/developer.mjs';

test('developer BFF fails closed on unsupported action, invalid origin, and unauthenticated summary', async () => {
  const badAction = await developerHandler.fetch(new Request('https://pagarpix.org/api/developer?action=invalid'));
  assert.equal(badAction.status, 400);

  const badOrigin = await developerHandler.fetch(
    new Request('https://pagarpix.org/api/developer?action=withdrawal_create', {
      method: 'POST',
      headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
      body: JSON.stringify({ amountMinor: 1000 }),
    }),
  );
  assert.equal(badOrigin.status, 403);

  const unauth = await developerHandler.fetch(new Request('https://pagarpix.org/api/developer?action=summary'));
  assert.equal(unauth.status, 401);
});

test('developer BFF and UI align with Engine Schema 017 fields and Idempotency-Key headers', async () => {
  const bffSrc = await readFile(new URL('../api/developer.mjs', import.meta.url), 'utf8');
  const uiSrc = await readFile(new URL('../developers.js', import.meta.url), 'utf8');

  assert.match(bffSrc, /extraHeaders:\s*\{\s*'Idempotency-Key':\s*externalId\s*\}/);
  assert.match(bffSrc, /path:\s*'\/v1\/withdrawals'[\s\S]*?externalId,/);
  assert.match(bffSrc, /path:\s*'\/v1\/charges'[\s\S]*?extraHeaders:\s*\{\s*'Idempotency-Key':\s*externalId\s*\}/);

  assert.match(uiSrc, /w\.referenceId\s*\|\|\s*w\.id/);
  assert.match(uiSrc, /w\.secretHint/);
  assert.match(uiSrc, /w\.destinationMasked/);
  assert.match(uiSrc, /w\.amountMinor/);
  assert.match(uiSrc, /w\.addressMasked/);
  assert.match(uiSrc, /l\.status/);
  assert.doesNotMatch(uiSrc, /innerHTML\s*=/);
});
