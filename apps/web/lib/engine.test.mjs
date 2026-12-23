import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import {
  createEngineHandler,
  buildEngineContextHeaders,
  verifyEngineContextSignature,
  canonicalizeQuery,
  isAllowedOrigin,
  sanitizePublicCheckout,
  sanitizeChargeResponse,
  sanitizeLinkResponse,
  sanitizeWalletResponse,
  sanitizeActivityResponse,
  sanitizeEngineError,
} from './engine.mjs';

const ORIGIN = 'https://depix.center';
const PAGARPIX_ORIGIN = 'https://pagarpix.org';
const VALID_TOKEN = 'chk_' + 'a'.repeat(64);
const VALID_LIQUID = 'lq1qq' + 'p'.repeat(60);
const SIGNING_SECRET = 's'.repeat(40);
const ID_ENV = {
  ATLAS_ID_URL: 'https://synthetic.supabase.co',
  ATLAS_ID_PUBLIC_KEY: 'sb_publishable_test_only',
  ATLASCORE_ENGINE_URL: 'https://api.atlascore.lat',
  ATLASCORE_ENGINE_TOKEN: 'eng_' + 'k'.repeat(32),
  ATLASCORE_CONTEXT_SIGNING_SECRET: SIGNING_SECRET,
  ATLASCORE_FINANCIAL_ENABLED: 'true',
};
const COOKIE = '__Host-atlas_id=ey.synthetic.jwt';

function makeAuthFetch({
  user = { id: 'usr-1', email: 'u@example.invalid', email_confirmed_at: '2026-12-20T00:00:00Z', app_metadata: { organization_id: 'org-1', tenant_id: 'ten-1', role: 'owner' } },
  accessRow = { product: 'depix', status: 'approved', organization_id: 'org-1', tenant_id: 'ten-1', role: 'owner' },
  onEngine = async () => Response.json({}),
} = {}) {
  return async (url, init) => {
    const u = String(url);
    if (u.endsWith('/auth/v1/user')) return user ? Response.json(user) : Response.json({ error: 'unauthorized' }, { status: 401 });
    if (u.includes('/rest/v1/atlas_product_access_requests')) return Response.json(accessRow ? [accessRow] : []);
    return onEngine(u, init);
  };
}

function postJson(origin, action, body, { cookie = '', extraHeaders = {} } = {}) {
  return new Request(`${origin}/api/engine?action=${action}`, {
    method: 'POST',
    headers: {
      origin,
      'content-type': 'application/json',
      ...(cookie ? { cookie } : {}),
      ...extraHeaders,
    },
    body: JSON.stringify(body),
  });
}

test('capabilities endpoint separates operational, MVP 1A and MVP 1B tiers with authzRequired=true and financialEnabled=false by default', async () => {
  const handler = createEngineHandler({ product: 'depix', env: {} });
  const res = await handler(new Request(`${ORIGIN}/api/engine?action=capabilities`));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.financialEnabled, false);
  assert.equal(body.engineConfigured, false);
  assert.equal(body.authzRequired, true);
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

test('POST charge rejects unauthenticated requests with 401 EVEN WHEN engine token and financialEnabled=true are set', async () => {
  let upstreamCalled = false;
  const handler = createEngineHandler({
    product: 'pagarpix',
    env: ID_ENV,
    fetchImpl: async () => { upstreamCalled = true; return Response.json({}); },
  });
  const res = await handler(postJson(PAGARPIX_ORIGIN, 'charge', { externalId: 'ord-0001', amountMinor: 5000 }));
  assert.equal(res.status, 401);
  assert.equal((await res.json()).error, 'unauthenticated');
  assert.equal(upstreamCalled, false);
});

test('POST charge rejects unapproved product access (403), missing org/role (403), insufficient permission (403), and cross-tenant mismatch (403)', async () => {
  let engineCalled = false;
  const noEngine = async () => { engineCalled = true; return Response.json({}); };

  const hPending = createEngineHandler({
    product: 'pagarpix',
    env: ID_ENV,
    fetchImpl: makeAuthFetch({ accessRow: { product: 'pagarpix', status: 'pending', organization_id: 'org-1', tenant_id: 'ten-1', role: 'owner' }, onEngine: noEngine }),
  });
  assert.equal((await hPending(postJson(PAGARPIX_ORIGIN, 'charge', { externalId: 'ord-0001', amountMinor: 5000 }, { cookie: COOKIE }))).status, 403);

  const hNoRole = createEngineHandler({
    product: 'pagarpix',
    env: ID_ENV,
    fetchImpl: makeAuthFetch({
      user: { id: 'usr-1', email_confirmed_at: '2026-12-20T00:00:00Z', app_metadata: {} },
      accessRow: { product: 'pagarpix', status: 'approved' },
      onEngine: noEngine,
    }),
  });
  const rNoRole = await hNoRole(postJson(PAGARPIX_ORIGIN, 'charge', { externalId: 'ord-0001', amountMinor: 5000 }, { cookie: COOKIE }));
  assert.equal(rNoRole.status, 403);
  assert.equal((await rNoRole.json()).error, 'organization_or_role_required');

  const hViewer = createEngineHandler({
    product: 'pagarpix',
    env: ID_ENV,
    fetchImpl: makeAuthFetch({
      user: { id: 'usr-1', email_confirmed_at: '2026-12-20T00:00:00Z', app_metadata: { organization_id: 'org-1', tenant_id: 'ten-1', role: 'finance_viewer' } },
      accessRow: { product: 'pagarpix', status: 'approved', organization_id: 'org-1', tenant_id: 'ten-1', role: 'finance_viewer' },
      onEngine: noEngine,
    }),
  });
  const rViewer = await hViewer(postJson(PAGARPIX_ORIGIN, 'charge', { externalId: 'ord-0001', amountMinor: 5000 }, { cookie: COOKIE }));
  assert.equal(rViewer.status, 403);
  assert.equal((await rViewer.json()).error, 'insufficient_permissions');

  const hCross = createEngineHandler({
    product: 'pagarpix',
    env: ID_ENV,
    fetchImpl: makeAuthFetch({
      accessRow: { product: 'pagarpix', status: 'approved', organization_id: 'org-1', tenant_id: 'ten-1', role: 'owner' },
      onEngine: noEngine,
    }),
  });
  const rCross = await hCross(postJson(PAGARPIX_ORIGIN, 'charge', { externalId: 'ord-0001', amountMinor: 5000, tenantId: 'ten-evil' }, { cookie: COOKIE }));
  assert.equal(rCross.status, 403);
  assert.equal((await rCross.json()).error, 'organization_forbidden');
  assert.equal(engineCalled, false);
});

test('POST charge fails closed when authorized but financialEnabled=false', async () => {
  let engineCalled = false;
  const handler = createEngineHandler({
    product: 'pagarpix',
    env: { ...ID_ENV, ATLASCORE_FINANCIAL_ENABLED: 'false' },
    fetchImpl: makeAuthFetch({
      accessRow: { product: 'pagarpix', status: 'approved', organization_id: 'org-1', tenant_id: 'ten-1', role: 'owner' },
      onEngine: async () => { engineCalled = true; return Response.json({}); },
    }),
  });
  const res = await handler(postJson(PAGARPIX_ORIGIN, 'charge', { externalId: 'ord-0001', amountMinor: 5000 }, { cookie: COOKIE }));
  assert.equal(res.status, 503);
  assert.equal((await res.json()).error, 'financial_operations_disabled');
  assert.equal(engineCalled, false);
});

test('POST charge propagates HMAC-signed server context, strips client spoofed fields, and sanitizes upstream response', async () => {
  let capturedHeaders;
  let capturedRawBody;
  let capturedBody;
  const handler = createEngineHandler({
    product: 'pagarpix',
    env: ID_ENV,
    fetchImpl: makeAuthFetch({
      accessRow: { product: 'pagarpix', status: 'approved', organization_id: 'org-1', tenant_id: 'ten-1', role: 'operator' },
      onEngine: async (_u, init) => {
        capturedHeaders = init.headers;
        capturedRawBody = init.body;
        capturedBody = JSON.parse(init.body);
        return Response.json({
          id: 'internal-charge-uuid',
          tenantId: 'ten-1',
          provider: 'pixgo',
          providerAccountId: 'pa_secret_123',
          providerChargeId: 'pg_charge_999',
          failure_code: 'internal_db_note',
          checkoutToken: VALID_TOKEN,
          externalId: 'ord-0001',
          brandSlug: 'pagarpix',
          amountMinor: 5000,
          currency: 'BRL',
          status: 'pending',
          mode: 'sandbox',
          paymentCode: '000201PIX',
          feesVerified: false,
          created: true,
        }, { status: 201 });
      },
    }),
  });

  const res = await handler(postJson(PAGARPIX_ORIGIN, 'charge', {
    externalId: 'ord-0001',
    amountMinor: 5000,
    provider: 'spoofed',
    providerAccountId: 'pa_evil',
    role: 'superadmin',
  }, { cookie: COOKIE }));

  assert.equal(res.status, 201);
  assert.equal(capturedHeaders['X-Atlas-User-Id'], 'usr-1');
  assert.equal(capturedHeaders['X-Atlas-Tenant-Id'], 'ten-1');
  assert.equal(capturedHeaders['X-Atlas-Organization-Id'], 'org-1');
  assert.equal(capturedHeaders['X-Atlas-Role'], 'operator');
  assert.equal(capturedHeaders['X-Atlas-Product'], 'pagarpix');
  const ts = capturedHeaders['X-Atlas-Context-Timestamp'];
  const nonce = capturedHeaders['X-Atlas-Context-Nonce'];
  assert.match(nonce, /^[a-f0-9]{32}$/);
  const expectedBodyHash = createHash('sha256').update(capturedRawBody).digest('hex');
  assert.equal(capturedHeaders['X-Atlas-Body-Sha256'], expectedBodyHash);
  const canonical = ['v1', 'POST', '/api/charges', '', expectedBodyHash, 'pagarpix', 'usr-1', 'ten-1', 'org-1', 'operator', ts, nonce].join('\n');
  const expectedSig = 'v1=' + createHmac('sha256', SIGNING_SECRET).update(canonical).digest('hex');
  assert.equal(capturedHeaders['X-Atlas-Context-Signature'], expectedSig);
  const verified = verifyEngineContextSignature({
    method: 'POST',
    path: '/api/charges',
    query: '',
    rawBody: capturedRawBody,
    headers: capturedHeaders,
    signingSecret: SIGNING_SECRET,
    nowSeconds: Number(ts),
  });
  assert.equal(verified.ok, true);
  assert.equal(capturedBody.provider, undefined);
  assert.equal(capturedBody.providerAccountId, undefined);
  assert.equal(capturedBody.tenantId, undefined);
  assert.equal(capturedBody.role, undefined);

  const out = await res.json();
  assert.equal(out.id, undefined);
  assert.equal(out.tenantId, undefined);
  assert.equal(out.provider, undefined);
  assert.equal(out.providerAccountId, undefined);
  assert.equal(out.providerChargeId, undefined);
  assert.equal(out.failure_code, undefined);
  assert.equal(out.checkoutToken, VALID_TOKEN);
  assert.equal(out.amountMinor, 5000);
});

test('POST charge strips raw upstream error messages (SEC-07)', async () => {
  const handler = createEngineHandler({
    product: 'pagarpix',
    env: ID_ENV,
    fetchImpl: makeAuthFetch({
      accessRow: { product: 'pagarpix', status: 'approved', organization_id: 'org-1', tenant_id: 'ten-1', role: 'owner' },
      onEngine: async () => Response.json({ error: 'flipdepix timeout SELECT * FROM tenants', stack: 'Error: boom' }, { status: 502 }),
    }),
  });
  const res = await handler(postJson(PAGARPIX_ORIGIN, 'charge', { externalId: 'ord-0002', amountMinor: 1000 }, { cookie: COOKIE }));
  assert.equal(res.status, 502);
  const out = await res.json();
  assert.deepEqual(out, { error: 'engine_unavailable' });
  assert.equal(sanitizeEngineError(429), 'rate_limited');
  assert.equal(sanitizeEngineError(501), 'engine_endpoint_not_available');
});

test('protected activity, links and wallets endpoints require authz, sanitize responses, and return honest 501 when Engine route is absent', async () => {
  const hUnauth = createEngineHandler({ product: 'depix', env: ID_ENV, fetchImpl: () => assert.fail('must not call upstream') });
  assert.equal((await hUnauth(new Request(`${ORIGIN}/api/engine?action=activity`))).status, 401);
  assert.equal((await hUnauth(new Request(`${ORIGIN}/api/engine?action=links`))).status, 401);
  assert.equal((await hUnauth(new Request(`${ORIGIN}/api/engine?action=wallets`))).status, 401);

  const hMissing = createEngineHandler({
    product: 'depix',
    env: ID_ENV,
    fetchImpl: makeAuthFetch({ onEngine: async () => Response.json({ error: 'not_found' }, { status: 404 }) }),
  });
  const actMissing = await hMissing(new Request(`${ORIGIN}/api/engine?action=activity`, { headers: { cookie: COOKIE } }));
  assert.equal(actMissing.status, 501);
  assert.deepEqual(await actMissing.json(), { error: 'engine_endpoint_not_available', items: [] });

  const linkMissing = await hMissing(new Request(`${ORIGIN}/api/engine?action=links`, { headers: { cookie: COOKIE } }));
  assert.equal(linkMissing.status, 501);

  const walletBad = await hMissing(postJson(ORIGIN, 'wallets', { address: 'not-blech32' }, { cookie: COOKIE }));
  assert.equal(walletBad.status, 400);

  const walletOk = createEngineHandler({
    product: 'depix',
    env: ID_ENV,
    fetchImpl: makeAuthFetch({
      onEngine: async () => Response.json({
        id: 'db-uuid',
        tenantId: 'ten-1',
        provider: 'lwk-internal',
        referenceId: 'wal_ref_01',
        network: 'liquid',
        address: VALID_LIQUID,
        label: 'Tesouraria',
        mode: 'watch_only',
        verified: true,
      }, { status: 201 }),
    }),
  });
  const wRes = await walletOk(postJson(ORIGIN, 'wallets', { address: VALID_LIQUID, label: 'Tesouraria' }, { cookie: COOKIE }));
  assert.equal(wRes.status, 201);
  const wOut = await wRes.json();
  assert.equal(wOut.id, undefined);
  assert.equal(wOut.tenantId, undefined);
  assert.equal(wOut.provider, undefined);
  assert.equal(wOut.referenceId, 'wal_ref_01');
  assert.ok(wOut.addressMasked.includes('…'));

  const actSan = sanitizeActivityResponse({ items: [{ id: 'x', tenantId: 't', provider: 'pixgo', providerChargeId: 'pg1', externalId: 'ext-1', amountMinor: 100, status: 'paid', mode: 'sandbox' }] });
  assert.equal(actSan.items[0].id, undefined);
  assert.equal(actSan.items[0].provider, undefined);
  assert.equal(actSan.items[0].providerChargeId, undefined);

  const linkSan = sanitizeLinkResponse({ id: 'l1', tenantId: 't', provider: 'p', slug: 'loja-1', url: 'https://pagarpix.org/c/loja-1', title: 'Loja', amountMinor: 2000 });
  assert.equal(linkSan.id, undefined);
  assert.equal(linkSan.provider, undefined);

  const chSan = sanitizeChargeResponse({ id: 'c1', tenantId: 't', provider: 'p', providerChargeId: 'pc1', providerAccountId: 'pa1', amountMinor: 500, status: 'pending' });
  assert.equal(chSan.id, undefined);
  assert.equal(chSan.providerAccountId, undefined);

  const walSan = sanitizeWalletResponse({ id: 'w1', tenantId: 't', provider: 'lwk', seed: 'never', address: VALID_LIQUID });
  assert.equal(walSan.id, undefined);
  assert.equal(walSan.seed, undefined);
});

test('checkout proxy strips internal id, tenantId, provider and providerChargeId (SEC-07)', async () => {
  const sanitized = sanitizePublicCheckout({
    id: 'internal-uuid',
    tenantId: 'tenant-secret',
    provider: 'flipdepix',
    providerAccountId: 'pa_secret',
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
  assert.ok(!('providerAccountId' in sanitized));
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

test('preview origin validation allows exact VERCEL_URL only in preview, never in production or via wildcards', async () => {
  const previewOrigin = 'https://depix-frontend-abc123-orbia7.vercel.app';
  assert.equal(isAllowedOrigin(previewOrigin, 'depix', { VERCEL_ENV: 'production', VERCEL_URL: 'depix-frontend-abc123-orbia7.vercel.app' }), false);
  assert.equal(isAllowedOrigin(previewOrigin, 'depix', { VERCEL_URL: 'depix-frontend-abc123-orbia7.vercel.app' }), false);
  assert.equal(isAllowedOrigin(previewOrigin, 'depix', { VERCEL_ENV: 'preview', VERCEL_URL: 'depix-frontend-abc123-orbia7.vercel.app' }), true);
  assert.equal(isAllowedOrigin('https://other.vercel.app', 'depix', { VERCEL_ENV: 'preview', VERCEL_URL: 'depix-frontend-abc123-orbia7.vercel.app', ATLASCORE_PREVIEW_ORIGINS: 'https://*.vercel.app' }), false);
  assert.equal(isAllowedOrigin('https://exact-preview.orbia7.example', 'depix', { VERCEL_ENV: 'preview', ATLASCORE_PREVIEW_ORIGINS: 'https://exact-preview.orbia7.example' }), true);

  const hProd = createEngineHandler({ product: 'depix', env: { VERCEL_ENV: 'production', VERCEL_URL: 'depix-frontend-abc123-orbia7.vercel.app' } });
  assert.equal((await hProd(new Request(`${previewOrigin}/api/engine?action=capabilities`))).status, 403);

  const hPreview = createEngineHandler({ product: 'depix', env: { VERCEL_ENV: 'preview', VERCEL_URL: 'depix-frontend-abc123-orbia7.vercel.app' } });
  assert.equal((await hPreview(new Request(`${previewOrigin}/api/engine?action=capabilities`))).status, 200);
  assert.equal((await hPreview(new Request('https://evil.example/api/engine?action=capabilities'))).status, 403);
});

test('protected actions NEVER send unsigned identity context when ATLASCORE_CONTEXT_SIGNING_SECRET is missing or short', async () => {
  assert.throws(() => buildEngineContextHeaders({ userId: 'u', tenantId: 't', organizationId: 'o', role: 'owner', product: 'depix' }, { product: 'depix', signingSecret: 'too-short' }), /context_signing_secret_required/);
  assert.throws(() => buildEngineContextHeaders({ userId: 'u', tenantId: 't', organizationId: 'o', role: 'owner', product: 'depix' }, { product: 'depix' }), /context_signing_secret_required/);

  let engineCalled = false;
  const noSecretEnv = {
    ATLAS_ID_URL: 'https://synthetic.supabase.co',
    ATLAS_ID_PUBLIC_KEY: 'sb_publishable_test_only',
    ATLASCORE_ENGINE_URL: 'https://api.atlascore.lat',
    ATLASCORE_ENGINE_TOKEN: 'eng_' + 'k'.repeat(32),
    ATLASCORE_CONTEXT_SIGNING_SECRET: 'short',
    ATLASCORE_FINANCIAL_ENABLED: 'true',
  };
  const handler = createEngineHandler({
    product: 'depix',
    env: noSecretEnv,
    fetchImpl: makeAuthFetch({ onEngine: async () => { engineCalled = true; return Response.json({}); } }),
  });

  const cap = await (await handler(new Request(`${ORIGIN}/api/engine?action=capabilities`))).json();
  assert.equal(cap.contextSigningConfigured, false);
  assert.equal(cap.financialEnabled, false);
  assert.equal(cap.engineApiVersion, 'api');

  const chRes = await handler(postJson(ORIGIN, 'charge', { externalId: 'ord-0009', amountMinor: 1000, liquidAddressId: 'liq-1' }, { cookie: COOKIE }));
  assert.equal(chRes.status, 503);
  assert.equal((await chRes.json()).error, 'context_signing_unconfigured');

  const actRes = await handler(new Request(`${ORIGIN}/api/engine?action=activity`, { headers: { cookie: COOKIE } }));
  assert.equal(actRes.status, 503);
  assert.equal((await actRes.json()).error, 'context_signing_unconfigured');

  const linksGet = await handler(new Request(`${ORIGIN}/api/engine?action=links`, { headers: { cookie: COOKIE } }));
  assert.equal(linksGet.status, 503);
  assert.equal((await linksGet.json()).error, 'context_signing_unconfigured');

  const linksPost = await handler(postJson(ORIGIN, 'links', { title: 'Test', amountMinor: 1000 }, { cookie: COOKIE }));
  assert.equal(linksPost.status, 503);
  assert.equal((await linksPost.json()).error, 'context_signing_unconfigured');

  const walGet = await handler(new Request(`${ORIGIN}/api/engine?action=wallets`, { headers: { cookie: COOKIE } }));
  assert.equal(walGet.status, 503);
  assert.equal((await walGet.json()).error, 'context_signing_unconfigured');

  const walPost = await handler(postJson(ORIGIN, 'wallets', { address: VALID_LIQUID }, { cookie: COOKIE }));
  assert.equal(walPost.status, 503);
  assert.equal((await walPost.json()).error, 'context_signing_unconfigured');

  assert.equal(engineCalled, false);
});

test('ATLASCORE_ENGINE_API_VERSION=v1 routes cleanly to Hermes /v1 contracts with HMAC signature and sanitization', async () => {
  const seen = [];
  const handler = createEngineHandler({
    product: 'pagarpix',
    env: { ...ID_ENV, ATLASCORE_ENGINE_API_VERSION: 'v1' },
    fetchImpl: makeAuthFetch({
      accessRow: { product: 'pagarpix', status: 'approved', organization_id: 'org-1', tenant_id: 'ten-1', role: 'owner' },
      onEngine: async (u, init) => {
        seen.push({ url: u, method: init.method || 'GET', sig: init.headers?.['X-Atlas-Context-Signature'] });
        if (u.endsWith('/v1/charges')) return Response.json({ id: 'int-1', provider: 'pixgo', checkoutToken: VALID_TOKEN, amountMinor: 2500, status: 'pending' }, { status: 201 });
        if (u.includes('/v1/checkout-sessions/')) return Response.json({ id: 'int-2', providerChargeId: 'pg-2', status: 'pending', amountMinor: 2500, mode: 'sandbox' });
        if (u.endsWith('/v1/payment-links')) return Response.json({ items: [{ id: 'int-3', provider: 'p', slug: 's1', url: 'https://pagarpix.org/c/s1', title: 'S1', amountMinor: 2500 }] });
        if (u.endsWith('/v1/ledger/statements')) return Response.json({ items: [{ id: 'int-4', tenantId: 't', externalId: 'ext-1', amountMinor: 2500, status: 'paid', mode: 'sandbox' }] });
        if (u.endsWith('/v1/wallets')) return Response.json({ items: [{ id: 'int-5', provider: 'lwk', referenceId: 'w1', address: VALID_LIQUID, network: 'liquid', mode: 'watch_only' }] });
        return Response.json({}, { status: 404 });
      },
    }),
  });

  const cap = await (await handler(new Request(`${PAGARPIX_ORIGIN}/api/engine?action=capabilities`))).json();
  assert.equal(cap.engineApiVersion, 'v1');
  assert.equal(cap.contextSigningConfigured, true);
  assert.equal(cap.contextSignatureSpec, 'v1-request-bound');

  const ch = await handler(postJson(PAGARPIX_ORIGIN, 'charge', { externalId: 'v1-ord-001', amountMinor: 2500 }, { cookie: COOKIE }));
  assert.equal(ch.status, 201);
  assert.equal((await ch.json()).provider, undefined);

  const co = await handler(new Request(`${PAGARPIX_ORIGIN}/api/engine?action=checkout&token=${VALID_TOKEN}`));
  assert.equal(co.status, 200);
  assert.equal((await co.json()).providerChargeId, undefined);

  const lk = await handler(new Request(`${PAGARPIX_ORIGIN}/api/engine?action=links`, { headers: { cookie: COOKIE } }));
  assert.equal(lk.status, 200);
  assert.equal((await lk.json()).items[0].provider, undefined);

  const st = await handler(new Request(`${PAGARPIX_ORIGIN}/api/engine?action=activity`, { headers: { cookie: COOKIE } }));
  assert.equal(st.status, 200);
  assert.equal((await st.json()).items[0].tenantId, undefined);

  const wl = await handler(new Request(`${PAGARPIX_ORIGIN}/api/engine?action=wallets`, { headers: { cookie: COOKIE } }));
  assert.equal(wl.status, 200);
  assert.equal((await wl.json()).items[0].provider, undefined);

  assert.deepEqual(seen.map(s => new URL(s.url).pathname), [
    '/v1/charges',
    `/v1/checkout-sessions/${VALID_TOKEN}`,
    '/v1/payment-links',
    '/v1/ledger/statements',
    '/v1/wallets',
  ]);
  for (const s of seen) {
    if (!s.url.includes('/v1/checkout-sessions/')) assert.match(s.sig, /^v1=[a-f0-9]{64}$/);
  }
});

test('request-bound HMAC binds method, path, canonical query, body hash, auth context, timestamp and nonce; blocks expiration and replay while preserving financial idempotency', async () => {
  assert.equal(canonicalizeQuery('?z=2&a=1&a=0'), 'a=0&a=1&z=2');

  const authz = { userId: 'usr-1', tenantId: 'ten-1', organizationId: 'org-1', role: 'operator', product: 'pagarpix' };
  const rawBody = JSON.stringify({ externalId: 'idem-0001', amountMinor: 1500, currency: 'BRL', brandSlug: 'pagarpix' });
  const now = 1766450000;
  const nonceA = 'a'.repeat(32);
  const nonceB = 'b'.repeat(32);

  const headersA = buildEngineContextHeaders(authz, {
    method: 'POST',
    path: '/v1/charges',
    query: 'b=2&a=1',
    rawBody,
    product: 'pagarpix',
    signingSecret: SIGNING_SECRET,
    nowSeconds: now,
    nonce: nonceA,
  });

  // Unsorted vs sorted query produces identical canonical signature.
  assert.equal(verifyEngineContextSignature({ method: 'POST', path: '/v1/charges', query: '?a=1&b=2', rawBody, headers: headersA, signingSecret: SIGNING_SECRET, nowSeconds: now }).ok, true);

  // Tampering ANY single request or identity component is rejected.
  assert.equal(verifyEngineContextSignature({ method: 'GET', path: '/v1/charges', query: 'a=1&b=2', rawBody, headers: headersA, signingSecret: SIGNING_SECRET, nowSeconds: now }).error, 'context_signature_invalid');
  assert.equal(verifyEngineContextSignature({ method: 'POST', path: '/v1/payment-links', query: 'a=1&b=2', rawBody, headers: headersA, signingSecret: SIGNING_SECRET, nowSeconds: now }).error, 'context_signature_invalid');
  assert.equal(verifyEngineContextSignature({ method: 'POST', path: '/v1/charges', query: 'a=1&b=3', rawBody, headers: headersA, signingSecret: SIGNING_SECRET, nowSeconds: now }).error, 'context_signature_invalid');
  assert.equal(verifyEngineContextSignature({ method: 'POST', path: '/v1/charges', query: 'a=1&b=2', rawBody: rawBody.replace('1500', '9999'), headers: headersA, signingSecret: SIGNING_SECRET, nowSeconds: now }).error, 'context_body_hash_mismatch');
  for (const field of ['X-Atlas-User-Id', 'X-Atlas-Tenant-Id', 'X-Atlas-Organization-Id', 'X-Atlas-Role', 'X-Atlas-Product', 'X-Atlas-Context-Timestamp', 'X-Atlas-Context-Nonce']) {
    const tampered = { ...headersA, [field]: field === 'X-Atlas-Context-Nonce' ? 'c'.repeat(32) : field === 'X-Atlas-Context-Timestamp' ? String(now + 1) : 'tampered' };
    assert.equal(verifyEngineContextSignature({ method: 'POST', path: '/v1/charges', query: 'a=1&b=2', rawBody, headers: tampered, signingSecret: SIGNING_SECRET, nowSeconds: now }).error, 'context_signature_invalid');
  }

  // Expiration window check (past & future > 60s).
  assert.equal(verifyEngineContextSignature({ method: 'POST', path: '/v1/charges', query: 'a=1&b=2', rawBody, headers: headersA, signingSecret: SIGNING_SECRET, nowSeconds: now + 61 }).error, 'context_signature_expired');
  assert.equal(verifyEngineContextSignature({ method: 'POST', path: '/v1/charges', query: 'a=1&b=2', rawBody, headers: headersA, signingSecret: SIGNING_SECRET, nowSeconds: now - 61 }).error, 'context_signature_expired');

  // Replay protection: invalid signature does NOT pollute replay store; valid replay is blocked.
  const seenNonces = new Map();
  const replayStore = {
    consume(key, ttl) {
      if (seenNonces.has(key)) return false;
      seenNonces.set(key, ttl);
      return true;
    },
  };
  assert.equal(verifyEngineContextSignature({ method: 'POST', path: '/v1/charges', query: 'a=1&b=2', rawBody, headers: { ...headersA, 'X-Atlas-Context-Signature': 'v1=' + '0'.repeat(64) }, signingSecret: SIGNING_SECRET, nowSeconds: now, replayStore }).error, 'context_signature_invalid');
  assert.equal(seenNonces.size, 0);

  const firstAttempt = verifyEngineContextSignature({ method: 'POST', path: '/v1/charges', query: 'a=1&b=2', rawBody, headers: headersA, signingSecret: SIGNING_SECRET, nowSeconds: now, replayStore });
  assert.equal(firstAttempt.ok, true);
  assert.equal(seenNonces.get(`ten-1:${nonceA}`), 180);

  const exactReplay = verifyEngineContextSignature({ method: 'POST', path: '/v1/charges', query: 'a=1&b=2', rawBody, headers: headersA, signingSecret: SIGNING_SECRET, nowSeconds: now, replayStore });
  assert.equal(exactReplay.ok, false);
  assert.equal(exactReplay.error, 'context_replay_detected');

  // Financial idempotency preservation: retry with SAME Idempotency-Key and SAME body, fresh nonce, MUST pass!
  const headersB = buildEngineContextHeaders(authz, {
    method: 'POST',
    path: '/v1/charges',
    query: 'a=1&b=2',
    rawBody,
    product: 'pagarpix',
    signingSecret: SIGNING_SECRET,
    nowSeconds: now + 5,
    nonce: nonceB,
  });
  const idempotentRetry = verifyEngineContextSignature({ method: 'POST', path: '/v1/charges', query: 'a=1&b=2', rawBody, headers: headersB, signingSecret: SIGNING_SECRET, nowSeconds: now + 5, replayStore });
  assert.equal(idempotentRetry.ok, true);
  assert.equal(idempotentRetry.context.nonce, nonceB);
});
