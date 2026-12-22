/**
 * Server-side BFF for AtlasCore Engine (MVP 1A Provider-first integration).
 * Fail-closed: financialEnabled defaults to false; NEVER simulates real charges.
 */

const PRODUCTS = {
  depix: ['https://depix.center', 'https://www.depix.center'],
  atlaswallet: ['https://atlaswallet.org', 'https://www.atlaswallet.org'],
  pagarpix: ['https://pagarpix.org', 'https://www.pagarpix.org'],
};

const json = (data, status = 200, extra = {}) =>
  Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      ...extra,
    },
  });

export const PRODUCT_CAPABILITIES = Object.freeze({
  atlaswallet: Object.freeze({
    phase: 'MVP 1A / 1B',
    items: Object.freeze([
      Object.freeze({ id: 'atlas_id', label: 'Atlas ID', tier: 'operational', note: 'Autenticação e sessão por origem' }),
      Object.freeze({ id: 'watch_only', label: 'Carteira externa & Watch-only (Liquid)', tier: 'mvp1a_provider_first', note: 'Validação Blech32 ativa; consulta real aguarda Wallet SDK Engine' }),
      Object.freeze({ id: 'pset_intent', label: 'Preparação PSET (assinatura externa)', tier: 'mvp1a_provider_first', note: 'Estrutura local validada; broadcast aguarda backend' }),
      Object.freeze({ id: 'native_wallet', label: 'AtlasWallet Nativa (custódia/signer enclave)', tier: 'mvp1b_native_wallet', note: 'Reservado ao MVP 1B (nunca chaves no browser)' }),
      Object.freeze({ id: 'multichain', label: 'Bitcoin, Lightning, EVM, Solana', tier: 'mvp1b_native_wallet', note: 'Arquitetura preparada; ativação posterior' }),
    ]),
  }),
  depix: Object.freeze({
    phase: 'MVP 1A',
    items: Object.freeze([
      Object.freeze({ id: 'atlas_id', label: 'Atlas ID', tier: 'operational', note: 'Autenticação e sessão por origem' }),
      Object.freeze({ id: 'pix_depix_conversion', label: 'Conversão Pix ↔ DePiX', tier: 'mvp1a_provider_first', note: 'Aguarda ativação de providers (FlipDePix/PixGo) no Engine' }),
      Object.freeze({ id: 'pix_collection', label: 'Cobranças Pix & Links', tier: 'mvp1a_provider_first', note: 'Contrato /api/charges pronto no BFF; financialEnabled=false' }),
      Object.freeze({ id: 'external_wallet', label: 'Carteira externa (Liquid Blech32)', tier: 'mvp1a_provider_first', note: 'Validação Blech32 ativa; vínculo real aguarda Engine' }),
      Object.freeze({ id: 'native_wallet', label: 'AtlasWallet Integrada Nativa', tier: 'mvp1b_native_wallet', note: 'Reservado ao MVP 1B' }),
    ]),
  }),
  pagarpix: Object.freeze({
    phase: 'MVP 1A',
    items: Object.freeze([
      Object.freeze({ id: 'atlas_id', label: 'Atlas ID', tier: 'operational', note: 'Autenticação e sessão por origem' }),
      Object.freeze({ id: 'receive_charge', label: 'Receber & Cobrar Pix', tier: 'mvp1a_provider_first', note: 'Contrato /api/charges pronto no BFF; financialEnabled=false' }),
      Object.freeze({ id: 'checkout_multibrand', label: 'Checkout Multi-Brand', tier: 'mvp1a_provider_first', note: 'Proxy seguro /api/engine?action=checkout (strip SEC-07)' }),
      Object.freeze({ id: 'merchant_api', label: 'Merchant API & Webhooks Outbox', tier: 'mvp1a_provider_first', note: 'Aguarda endpoints /v1/ e outbox HMAC do Hermes' }),
      Object.freeze({ id: 'send_transfer', label: 'Enviar & Transferir', tier: 'mvp1a_provider_first', note: 'Exige financialEnabled=true e dupla aprovação' }),
      Object.freeze({ id: 'native_wallet', label: 'Liquidação direta AtlasWallet Nativa', tier: 'mvp1b_native_wallet', note: 'Reservado ao MVP 1B' }),
    ]),
  }),
});

function parseEngineUrl(raw) {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash) return null;
    return u.origin;
  } catch {
    return null;
  }
}

export function sanitizePublicCheckout(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  // SEC-07 defense-in-depth: never expose internal id, tenantId, provider or providerChargeId
  return Object.freeze({
    schemaVersion: '1.0',
    mode: raw.mode === 'live' ? 'live' : 'sandbox',
    status: String(raw.status ?? 'pending'),
    amountMinor: Number.isSafeInteger(raw.amountMinor) ? raw.amountMinor : null,
    currency: typeof raw.currency === 'string' ? raw.currency : 'BRL',
    brandSlug: typeof raw.brandSlug === 'string' ? raw.brandSlug : null,
    expiresAt: typeof raw.expiresAt === 'string' ? raw.expiresAt : null,
    payment: raw.payment && typeof raw.payment === 'object'
      ? Object.freeze({
          method: 'pix',
          emvCopyPaste: typeof raw.payment.emvCopyPaste === 'string' ? raw.payment.emvCopyPaste : null,
          expiresAt: typeof raw.payment.expiresAt === 'string' ? raw.payment.expiresAt : null,
        })
      : null,
  });
}

async function readJsonBody(req, maxBytes = 16384) {
  if (!req.headers.get('content-type')?.startsWith('application/json')) throw new Error('invalid_content_type');
  if (Number(req.headers.get('content-length') || 0) > maxBytes) throw new Error('too_large');
  const txt = await req.text();
  if (Buffer.byteLength(txt) > maxBytes) throw new Error('too_large');
  const parsed = JSON.parse(txt);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('invalid_request');
  return parsed;
}

export function createEngineHandler({ product, env = process.env, fetchImpl = fetch }) {
  if (!Object.hasOwn(PRODUCTS, product)) throw new Error('invalid_product');
  const origins = PRODUCTS[product];
  const engineUrl = parseEngineUrl(env.ATLASCORE_ENGINE_URL);
  const engineToken = typeof env.ATLASCORE_ENGINE_TOKEN === 'string' && env.ATLASCORE_ENGINE_TOKEN.length >= 16 ? env.ATLASCORE_ENGINE_TOKEN : null;
  const financialEnabled = env.ATLASCORE_FINANCIAL_ENABLED === 'true' && Boolean(engineUrl && engineToken);

  return async req => {
    try {
      const url = new URL(req.url);
      const action = url.searchParams.get('action') || 'capabilities';
      if (!origins.includes(url.origin)) return json({ error: 'invalid_origin' }, 403);

      if (req.method === 'GET' && action === 'capabilities') {
        return json({
          schemaVersion: '1.1',
          product,
          releaseStrategy: 'MVP1A_PROVIDER_FIRST',
          engineConfigured: Boolean(engineUrl),
          financialEnabled: Boolean(financialEnabled),
          capabilities: PRODUCT_CAPABILITIES[product],
        });
      }

      if (req.method === 'GET' && action === 'health') {
        if (!engineUrl) {
          return json({ configured: false, status: 'unconfigured', mode: 'unavailable', financialEnabled: false }, 503);
        }
        try {
          const [h, r] = await Promise.all([
            fetchImpl(`${engineUrl}/health`, { redirect: 'error', signal: AbortSignal.timeout(5000) }),
            fetchImpl(`${engineUrl}/readyz`, { redirect: 'error', signal: AbortSignal.timeout(5000) }),
          ]);
          const hJson = h.ok ? await h.json() : null;
          const rJson = r.ok ? await r.json() : null;
          const ok = h.ok && r.ok;
          return json(
            {
              configured: true,
              status: ok ? 'ok' : 'degraded',
              mode: hJson?.mode ?? 'unknown',
              ready: rJson?.status === 'ready',
              financialEnabled: Boolean(financialEnabled),
            },
            ok ? 200 : 503,
          );
        } catch {
          return json({ configured: true, status: 'unreachable', mode: 'unavailable', ready: false, financialEnabled: false }, 503);
        }
      }

      if (req.method === 'GET' && action === 'checkout') {
        const token = url.searchParams.get('token') || '';
        if (!/^chk_[a-f0-9]{64}$/.test(token)) return json({ error: 'invalid_checkout_token' }, 400);
        if (!engineUrl) return json({ error: 'engine_unavailable' }, 503);
        const r = await fetchImpl(`${engineUrl}/api/checkouts/${token}`, {
          headers: { Accept: 'application/json' },
          redirect: 'error',
          signal: AbortSignal.timeout(8000),
        });
        if (!r.ok) return json({ error: r.status === 404 ? 'checkout_not_found' : 'checkout_unavailable' }, r.status === 404 ? 404 : 503);
        const sanitized = sanitizePublicCheckout(await r.json());
        if (!sanitized) return json({ error: 'invalid_upstream_payload' }, 502);
        return json(sanitized);
      }

      if (req.method === 'POST' && action === 'charge') {
        if (req.headers.get('origin') !== url.origin || req.headers.get('sec-fetch-site') === 'cross-site') {
          return json({ error: 'invalid_origin' }, 403);
        }
        // Fail-closed: NEVER simulate real charges when disabled or unconfigured.
        if (!financialEnabled || !engineUrl || !engineToken) {
          return json({ error: 'financial_operations_disabled', financialEnabled: false }, 503);
        }
        let body;
        try { body = await readJsonBody(req); } catch { return json({ error: 'invalid_request' }, 400); }
        const idemKey = String(body.externalId ?? '').trim();
        if (!/^[A-Za-z0-9._:-]{6,120}$/.test(idemKey)) return json({ error: 'invalid_external_id' }, 400);
        if (!Number.isSafeInteger(body.amountMinor) || body.amountMinor <= 0) return json({ error: 'invalid_amount_minor' }, 400);

        const upstreamRes = await fetchImpl(`${engineUrl}/api/charges`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${engineToken}`,
            'Idempotency-Key': idemKey,
          },
          body: JSON.stringify({
            externalId: idemKey,
            amountMinor: body.amountMinor,
            currency: 'BRL',
            brandSlug: product,
          }),
          redirect: 'error',
          signal: AbortSignal.timeout(10000),
        });
        const upstreamData = await upstreamRes.json().catch(() => ({ error: 'upstream_error' }));
        return json(upstreamData, upstreamRes.status);
      }

      return json({ error: 'method_or_action_not_allowed' }, 405, { Allow: 'GET, POST' });
    } catch {
      return json({ error: 'engine_bff_error' }, 502);
    }
  };
}
