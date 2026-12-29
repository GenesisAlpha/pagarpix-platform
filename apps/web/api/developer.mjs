/**
 * PagarPiX Authenticated Merchant Developer Center BFF (AC-OPS-010 Commercial V1).
 *
 * Security invariants:
 * - Strictly requires authenticated Atlas ID session (__Host-atlas_id), approved
 *   `pagarpix` product access, server-verified organization/tenant, and RBAC permission.
 * - Never exposes internal BFF signing secrets or raw Engine DB credentials.
 * - Direct Merchant API keys (`atm_...`) and webhook secrets (`whsec_...`) are shown ONLY
 *   on creation/rotation and never returned again on list endpoints.
 * - Preserves `ATLASCORE_FINANCIAL_ENABLED=false` for real monetary operations while enabling
 *   non-monetary Developer Center & homologation workflows (API keys, webhooks, payment links,
 *   pricing quotes, watch-only wallets, homologation charges & withdrawal requests).
 */
import { authorizeRequest, buildEngineContextHeaders, isAllowedOrigin } from '../lib/engine.mjs';

const PRODUCT = 'pagarpix';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const json = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    },
  });

function resolveEngineToken(env, tenantId, isMutation) {
  const mapVar = isMutation ? env.ATLASCORE_ENGINE_WRITE_TOKENS_JSON : env.ATLASCORE_ENGINE_READ_TOKENS_JSON;
  for (const rawMap of [mapVar, env.ATLASCORE_ENGINE_READ_TOKENS_JSON]) {
    if (typeof rawMap === 'string' && rawMap.trim()) {
      try {
        const parsed = JSON.parse(rawMap);
        if (parsed && typeof parsed === 'object' && typeof parsed[tenantId] === 'string' && parsed[tenantId].length >= 32) {
          return parsed[tenantId].trim();
        }
      } catch {
        // ignore invalid JSON map
      }
    }
  }
  if (typeof env.ATLASCORE_ENGINE_TOKEN === 'string' && env.ATLASCORE_ENGINE_TOKEN.trim().length >= 32) {
    return env.ATLASCORE_ENGINE_TOKEN.trim();
  }
  return '';
}

function isSameOrigin(req, url, env) {
  const origin = req.headers.get('origin') || '';
  const sfs = (req.headers.get('sec-fetch-site') || '').toLowerCase();
  if (sfs === 'cross-site') return false;
  if (!origin) return false;
  return origin === url.origin || isAllowedOrigin(origin, PRODUCT, env);
}

async function callEngine({ env, authz, method, path, query = '', payload = null, token, extraHeaders = {} }) {
  const engineUrl = (env.ATLASCORE_ENGINE_URL || '').replace(/\/+$/, '');
  const signingSecret = env.ATLASCORE_CONTEXT_SIGNING_SECRET || '';
  if (!engineUrl || !signingSecret || !token) {
    return { ok: false, status: 503, data: { error: 'engine_unavailable' } };
  }
  const rawBody = payload ? JSON.stringify(payload) : '';
  const fullUrl = `${engineUrl}${path}${query ? `?${query}` : ''}`;
  const res = await fetch(fullUrl, {
    method,
    headers: {
      Accept: 'application/json',
      ...(payload ? { 'Content-Type': 'application/json' } : {}),
      Authorization: `Bearer ${token}`,
      ...extraHeaders,
      ...buildEngineContextHeaders(authz, {
        method,
        path,
        query,
        rawBody,
        product: PRODUCT,
        signingSecret,
      }),
    },
    ...(payload ? { body: rawBody } : {}),
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });
  const data = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
}

export default {
  async fetch(req) {
    try {
      const env = process.env;
      const url = new URL(req.url);
      const action = (url.searchParams.get('action') || '').trim().toLowerCase();
      const method = req.method.toUpperCase();
      const isMutation = method === 'POST';

      if (isMutation && !isSameOrigin(req, url, env)) {
        return json({ error: 'invalid_origin' }, 403);
      }

      const requiredPermMap = {
        summary: 'finance:read',
        quote: 'finance:read',
        api_key_create: 'links:manage',
        api_key_revoke: 'links:manage',
        api_key_rotate: 'links:manage',
        webhook_create: 'links:manage',
        webhook_test: 'links:manage',
        webhook_retry: 'links:manage',
        link_create: 'links:manage',
        wallet_provision: 'wallets:write',
        withdrawal_create: 'charges:create',
        homolog_charge: 'charges:create',
      };
      if (!Object.hasOwn(requiredPermMap, action)) {
        return json({ error: 'unsupported_action' }, 400);
      }

      let body = null;
      if (isMutation) {
        body = await req.json().catch(() => null);
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          return json({ error: 'invalid_json_body' }, 400);
        }
      }

      const requestedOrgId = req.headers.get('x-atlas-organization-id') || url.searchParams.get('organizationId') || body?.organizationId || null;
      const authz = await authorizeRequest(req, {
        product: PRODUCT,
        env,
        requiredPermission: requiredPermMap[action],
        requestedOrgId,
      });
      if (!authz.ok) return json({ error: authz.error }, authz.status);

      const token = resolveEngineToken(env, authz.tenantId, isMutation);
      if (!token) return json({ error: 'tenant_engine_credential_unconfigured' }, 503);

      // Read-only summary of Merchant Developer Center
      if (method === 'GET' && action === 'summary') {
        const [pol, pricing, bal, keys, wh, deliv, links, wallets, wds] = await Promise.all([
          callEngine({ env, authz, method: 'GET', path: '/v1/commercial/policy', token }),
          callEngine({ env, authz, method: 'GET', path: '/v1/pricing/policy', query: 'product=pagarpix', token }),
          callEngine({ env, authz, method: 'GET', path: '/v1/balances', token }),
          callEngine({ env, authz, method: 'GET', path: '/v1/api-keys', token }),
          callEngine({ env, authz, method: 'GET', path: '/v1/webhooks/endpoints', token }),
          callEngine({ env, authz, method: 'GET', path: '/v1/webhooks/deliveries', query: 'limit=25', token }),
          callEngine({ env, authz, method: 'GET', path: '/v1/payment-links', token }),
          callEngine({ env, authz, method: 'GET', path: '/v1/wallets', token }),
          callEngine({ env, authz, method: 'GET', path: '/v1/withdrawals', token }),
        ]);
        return json({
          schemaVersion: '1.0',
          authenticated: true,
          financialEnabled: env.ATLASCORE_FINANCIAL_ENABLED === 'true',
          organizationId: authz.organizationId,
          role: authz.role,
          permissions: authz.permissions,
          commercialPolicy: pol.ok ? pol.data?.policy ?? null : null,
          pricingPolicy: pricing.ok ? pricing.data?.policy ?? null : null,
          balances: bal.ok ? bal.data?.accounting ?? null : null,
          apiKeys: keys.ok ? keys.data?.items ?? [] : [],
          webhooks: wh.ok ? wh.data?.items ?? [] : [],
          webhookDeliveries: deliv.ok ? deliv.data?.items ?? [] : [],
          paymentLinks: links.ok ? links.data?.items ?? [] : [],
          wallets: wallets.ok ? wallets.data?.items ?? [] : [],
          withdrawals: wds.ok ? wds.data?.items ?? [] : [],
        });
      }

      if (method === 'GET' && action === 'quote') {
        const amt = Math.max(100, Math.min(Number(url.searchParams.get('amountMinor') || 10000) || 10000, 100_000_000));
        const r = await callEngine({
          env,
          authz,
          method: 'GET',
          path: '/v1/pricing/quote',
          query: `amountMinor=${amt}&product=pagarpix`,
          token,
        });
        return json(r.data ?? { error: 'quote_failed' }, r.status);
      }

      if (method === 'POST' && action === 'api_key_create') {
        const r = await callEngine({
          env,
          authz,
          method: 'POST',
          path: '/v1/api-keys',
          payload: {
            label: String(body.label || 'Merchant API Key').slice(0, 80),
            environment: body.environment === 'production' ? 'production' : 'sandbox',
            scopes: Array.isArray(body.scopes) ? body.scopes : undefined,
          },
          token,
        });
        return json(r.data ?? { error: 'api_key_create_failed' }, r.status);
      }

      if (method === 'POST' && (action === 'api_key_revoke' || action === 'api_key_rotate')) {
        const keyId = String(body.keyId || '').trim();
        if (!UUID_RE.test(keyId)) return json({ error: 'invalid_key_id' }, 400);
        const suffix = action === 'api_key_revoke' ? 'revoke' : 'rotate';
        const r = await callEngine({ env, authz, method: 'POST', path: `/v1/api-keys/${keyId}/${suffix}`, payload: {}, token });
        return json(r.data ?? { error: 'api_key_op_failed' }, r.status);
      }

      if (method === 'POST' && action === 'webhook_create') {
        const r = await callEngine({
          env,
          authz,
          method: 'POST',
          path: '/v1/webhooks/endpoints',
          payload: {
            url: String(body.url || '').trim(),
            events: Array.isArray(body.events) && body.events.length > 0 ? body.events : ['charge.created', 'charge.paid', 'charge.expired'],
          },
          token,
        });
        return json(r.data ?? { error: 'webhook_create_failed' }, r.status);
      }

      if (method === 'POST' && action === 'webhook_test') {
        const endpointId = String(body.endpointId || '').trim();
        if (!UUID_RE.test(endpointId)) return json({ error: 'invalid_endpoint_id' }, 400);
        const r = await callEngine({
          env,
          authz,
          method: 'POST',
          path: `/v1/webhooks/endpoints/${endpointId}/test`,
          payload: { eventType: String(body.eventType || 'webhook.test') },
          token,
        });
        return json(r.data ?? { error: 'webhook_test_failed' }, r.status);
      }

      if (method === 'POST' && action === 'webhook_retry') {
        const deliveryId = String(body.deliveryId || '').trim();
        if (!UUID_RE.test(deliveryId)) return json({ error: 'invalid_delivery_id' }, 400);
        const r = await callEngine({
          env,
          authz,
          method: 'POST',
          path: `/v1/webhooks/deliveries/${deliveryId}/retry`,
          payload: {},
          token,
        });
        return json(r.data ?? { error: 'webhook_retry_failed' }, r.status);
      }

      if (method === 'POST' && action === 'link_create') {
        const mode = ['fixed', 'temporary', 'permanent'].includes(String(body.mode)) ? String(body.mode) : 'fixed';
        const r = await callEngine({
          env,
          authz,
          method: 'POST',
          path: '/v1/payment-links',
          payload: {
            title: String(body.title || '').trim().slice(0, 120),
            amountMinor: Number(body.amountMinor),
            currency: 'BRL',
            mode,
            brandSlug: PRODUCT,
          },
          token,
        });
        return json(r.data ?? { error: 'link_create_failed' }, r.status);
      }

      if (method === 'POST' && action === 'wallet_provision') {
        const r = await callEngine({
          env,
          authz,
          method: 'POST',
          path: '/v1/wallets/provision',
          payload: {
            label: String(body.label || 'Merchant Watch-Only Liquid').slice(0, 80),
            walletRole: String(body.walletRole || 'merchant'),
            ownerUserId: authz.userId,
          },
          token,
        });
        return json(r.data ?? { error: 'wallet_provision_failed' }, r.status);
      }

      if (method === 'POST' && action === 'withdrawal_create') {
        const externalId = String(body.externalId || body.idempotencyKey || `wd-${Date.now()}`).trim().slice(0, 120);
        const r = await callEngine({
          env,
          authz,
          method: 'POST',
          path: '/v1/withdrawals',
          extraHeaders: { 'Idempotency-Key': externalId },
          payload: {
            externalId,
            mode: body.mode === 'automatic' ? 'automatic' : 'manual',
            destinationType: body.destinationType === 'liquid' ? 'liquid' : 'pix',
            destinationValue: String(body.destinationValue || '').trim(),
            amountMinor: Number(body.amountMinor),
          },
          token,
        });
        return json(r.data ?? { error: 'withdrawal_failed' }, r.status);
      }

      if (method === 'POST' && action === 'homolog_charge') {
        // Strictly homologation / non-payable sandbox charge while ATLASCORE_FINANCIAL_ENABLED=false
        const externalId = String(body.externalId || `homolog-${Date.now()}`).trim().slice(0, 96);
        const r = await callEngine({
          env,
          authz,
          method: 'POST',
          path: '/v1/charges',
          extraHeaders: { 'Idempotency-Key': externalId },
          payload: {
            externalId,
            amountMinor: Number(body.amountMinor),
            currency: 'BRL',
            brandSlug: PRODUCT,
            description: String(body.description || 'Cobrança de Homologação PagarPiX').slice(0, 140),
          },
          token,
        });
        return json(r.data ?? { error: 'homolog_charge_failed' }, r.status);
      }

      return json({ error: 'method_not_allowed' }, 405);
    } catch {
      return json({ error: 'developer_bff_error' }, 502);
    }
  },
};
