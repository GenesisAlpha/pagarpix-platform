import test from 'node:test';
import assert from 'node:assert/strict';
import { createEngineHandler, sanitizePublicCheckout } from './engine.mjs';

const ORIGIN = 'https://depix.center';
const VALID_TOKEN = 'chk_' + 'a'.repeat(64);

test('capabilities endpoint separates operational, MVP 1A and MVP 1B tiers with financialEnabled=false', async () => {
  const handler = createEngineHandler({ product: 'depix', env: {} });
  const res = await handler(new Request(`${ORIGIN}/api/engine?action=capabilities`));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.financialEnabled, false);
  assert.equal(body.engineConfigured, false);
  assert.equal(body.releaseStrategy, 'MVP1A_PROVIDER_FIRST');
  assert.ok(body.capabilities.items.some(i => i.tier === 'operational'));
  assert.ok(body.capabilities.items.some(i => i.tier === 'mvp1a_provider_first'));
  assert.ok(body.capabilities.items.some(i => i.tier === 'mvp1b_native_wallet'));
});

test('health endpoint returns 503 when unconfigured or unreachable, and 200 when Engine responds ready', async () => {
  const uncfg = createEngineHandler({ product: 'depix', env: {} });
  assert.equal((await uncfg(new Request(`${ORIGIN}/api/engine?action=health`))).status, 503);

  const down = createEngineHandler({
    product: 'depix',
    env: { ATLASCORE_ENGINE_URL: 'https://api.atlascore.lat' },
    fetchImpl: async () => { throw new Error('ECONNREFUSED'); },
  });
  const downRes = await down(new Request(`${ORIGIN}/api/engine?action=health`));
  assert.equal(downRes.status, 503);
  assert.equal((await downRes.json()).status, 'unreachable');

  const ok = createEngineHandler({
    product: 'depix',
    env: { ATLASCORE_ENGINE_URL: 'https://api.atlascore.lat' },
    fetchImpl: async u => Response.json(u.endsWith('/health') ? { mode: 'sandbox', status: 'ok' } : { status: 'ready' }),
  });
  const okRes = await ok(new Request(`${ORIGIN}/api/engine?action=health`));
  assert.equal(okRes.status, 200);
  const okBody = await okRes.json();
  assert.equal(okBody.ready, true);
  assert.equal(okBody.mode, 'sandbox');
});

test('POST charge fails closed when financialEnabled is false or credentials missing', async () => {
  let called = false;
  const handler = createEngineHandler({
    product: 'depix',
    env: { ATLASCORE_ENGINE_URL: 'https://api.atlascore.lat', ATLASCORE_FINANCIAL_ENABLED: 'false' },
    fetchImpl: async () => { called = true; return Response.json({}); },
  });
  const res = await handler(new Request(`${ORIGIN}/api/engine?action=charge`, {
    method: 'POST',
    headers: { origin: ORIGIN, 'content-type': 'application/json' },
    body: JSON.stringify({ externalId: 'ord-0001', amountMinor: 5000 }),
  }));
  assert.equal(res.status, 503);
  assert.equal((await res.json()).error, 'financial_operations_disabled');
  assert.equal(called, false);
});

test('checkout proxy strips internal id, tenantId, provider and providerChargeId (SEC-07)', async () => {
  const sanitized = sanitizePublicCheckout({
    id: 'internal-uuid',
    tenantId: 'tenant-secret',
    provider: 'flipdepix',
    providerChargeId: 'fd_ext_123',
    mode: 'sandbox',
    status: 'pending',
    amountMinor: 12500,
    currency: 'BRL',
    brandSlug: 'depix',
  });
  assert.ok(!('id' in sanitized));
  assert.ok(!('tenantId' in sanitized));
  assert.ok(!('provider' in sanitized));
  assert.ok(!('providerChargeId' in sanitized));

  const handler = createEngineHandler({
    product: 'depix',
    env: { ATLASCORE_ENGINE_URL: 'https://api.atlascore.lat' },
    fetchImpl: async () => Response.json({
      id: 'internal-uuid',
      provider: 'pixgo',
      providerChargeId: 'pg_999',
      mode: 'sandbox',
      status: 'pending',
      amountMinor: 9900,
      currency: 'BRL',
      brandSlug: 'depix',
    }),
  });
  assert.equal((await handler(new Request(`${ORIGIN}/api/engine?action=checkout&token=bad`))).status, 400);
  const res = await handler(new Request(`${ORIGIN}/api/engine?action=checkout&token=${VALID_TOKEN}`));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.amountMinor, 9900);
  assert.equal(body.providerChargeId, undefined);
  assert.equal(body.provider, undefined);
});

test('rejects invalid origins on all actions', async () => {
  const handler = createEngineHandler({ product: 'depix', env: {} });
  const res = await handler(new Request('https://evil.example/api/engine?action=capabilities'));
  assert.equal(res.status, 403);
});
