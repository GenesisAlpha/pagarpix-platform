/**
 * Server-side BFF for AtlasCore Engine (MVP 1A Provider-first integration).
 * Fail-closed:
 *  - financialEnabled defaults to false; NEVER simulates real financial operations.
 *  - Every protected/financial action ALWAYS requires a valid Atlas ID session
 *    (__Host-atlas_id), approved product access, authorized organization/tenant,
 *    recognized role, and effective permission. ATLASCORE_ENGINE_TOKEN NEVER
 *    substitutes user authorization.
 *  - Strict response sanitizers strip internal IDs, tenantId, provider metadata,
 *    and raw upstream error payloads before returning to clients.
 *  - Preview origins are allowed ONLY when VERCEL_ENV === 'preview' and NEVER
 *    via wildcards or in production.
 */

import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const PRODUCTS = Object.freeze({
  depix: Object.freeze(['https://depix.center', 'https://www.depix.center']),
  atlaswallet: Object.freeze(['https://atlaswallet.org', 'https://www.atlaswallet.org']),
  pagarpix: Object.freeze(['https://pagarpix.org', 'https://www.pagarpix.org']),
});

const COOKIE = '__Host-atlas_id';
const VERCEL_HOST_RE = /^[a-z0-9-]+\.vercel\.app$/;
const CHECKOUT_TOKEN_RE = /^chk_[a-f0-9]{64}$/;
const IDEM_KEY_RE = /^[A-Za-z0-9._:-]{6,120}$/;
const BLECH32_RE = /^(?:lq1|ex1|tlq1)[0-9ac-hj-np-z]{40,120}$/;
const ORG_ID_RE = /^[A-Za-z0-9._:-]{2,128}$/;

export const ROLE_PERMISSIONS = Object.freeze({
  owner: Object.freeze(['charges:create', 'charges:read', 'links:read', 'links:manage', 'wallets:read', 'wallets:write', 'finance:read']),
  admin: Object.freeze(['charges:create', 'charges:read', 'links:read', 'links:manage', 'wallets:read', 'wallets:write', 'finance:read']),
  operator: Object.freeze(['charges:create', 'charges:read', 'links:read', 'links:manage', 'wallets:read', 'finance:read']),
  developer: Object.freeze(['charges:read', 'links:read', 'wallets:read', 'finance:read']),
  finance_viewer: Object.freeze(['charges:read', 'links:read', 'wallets:read', 'finance:read']),
  auditor: Object.freeze(['charges:read', 'links:read', 'wallets:read', 'finance:read']),
});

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
      Object.freeze({ id: 'pix_collection', label: 'Cobranças Pix & Links', tier: 'mvp1a_provider_first', note: 'Contrato /api/charges pronto no BFF; exige sessão + org + financialEnabled' }),
      Object.freeze({ id: 'external_wallet', label: 'Carteira externa (Liquid Blech32)', tier: 'mvp1a_provider_first', note: 'Validação Blech32 ativa; vínculo real aguarda Engine' }),
      Object.freeze({ id: 'native_wallet', label: 'AtlasWallet Integrada Nativa', tier: 'mvp1b_native_wallet', note: 'Reservado ao MVP 1B' }),
    ]),
  }),
  pagarpix: Object.freeze({
    phase: 'MVP 1A',
    items: Object.freeze([
      Object.freeze({ id: 'atlas_id', label: 'Atlas ID', tier: 'operational', note: 'Autenticação e sessão por origem' }),
      Object.freeze({ id: 'receive_charge', label: 'Receber & Cobrar Pix', tier: 'mvp1a_provider_first', note: 'Contrato /api/charges pronto no BFF; exige sessão + org + financialEnabled' }),
      Object.freeze({ id: 'checkout_multibrand', label: 'Checkout Multi-Brand', tier: 'mvp1a_provider_first', note: 'Proxy seguro /api/engine?action=checkout (strip SEC-07)' }),
      Object.freeze({ id: 'merchant_api', label: 'Merchant API & Webhooks Outbox', tier: 'mvp1a_provider_first', note: 'Aguarda endpoints /v1/ e outbox HMAC do Hermes' }),
      Object.freeze({ id: 'send_transfer', label: 'Enviar & Transferir', tier: 'mvp1a_provider_first', note: 'Exige financialEnabled=true e dupla aprovação' }),
      Object.freeze({ id: 'native_wallet', label: 'Liquidação direta AtlasWallet Nativa', tier: 'mvp1b_native_wallet', note: 'Reservado ao MVP 1B' }),
    ]),
  }),
});

function parseExactHttpsOrigin(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.includes('*')) return null;
  try {
    const u = new URL(trimmed);
    if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash) return null;
    if (u.pathname !== '/') return null;
    return u.origin;
  } catch {
    return null;
  }
}

export function isAllowedOrigin(origin, product, env = process.env) {
  if (!Object.hasOwn(PRODUCTS, product)) return false;
  if (typeof origin !== 'string' || !origin || origin.includes('*')) return false;
  const canonical = PRODUCTS[product];
  if (canonical.includes(origin)) return true;
  if (env?.VERCEL_ENV !== 'preview') return false;

  const allowedPreview = new Set();
  for (const host of [env.VERCEL_URL, env.VERCEL_BRANCH_URL]) {
    if (typeof host === 'string' && VERCEL_HOST_RE.test(host.trim().toLowerCase())) {
      allowedPreview.add(`https://${host.trim().toLowerCase()}`);
    }
  }
  if (typeof env.ATLASCORE_PREVIEW_ORIGINS === 'string' && env.ATLASCORE_PREVIEW_ORIGINS.trim()) {
    for (const entry of env.ATLASCORE_PREVIEW_ORIGINS.split(',')) {
      const parsed = parseExactHttpsOrigin(entry);
      if (parsed) allowedPreview.add(parsed);
    }
  }
  return allowedPreview.has(origin);
}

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

function parseIdentityConfig(env) {
  try {
    const url = new URL(env.ATLAS_ID_URL);
    if (
      url.protocol !== 'https:' ||
      !/^([a-z0-9-]+\.)supabase\.co$/.test(url.hostname) ||
      url.username ||
      url.password ||
      url.port ||
      url.pathname !== '/' ||
      url.search ||
      url.hash
    ) {
      return null;
    }
    const key = env.ATLAS_ID_PUBLIC_KEY;
    if (typeof key !== 'string' || !key.startsWith('sb_publishable_')) return null;
    return { url: url.origin, key };
  } catch {
    return null;
  }
}

function readSessionCookie(req) {
  const c = req.headers.get('cookie') || '';
  const m = c.split(';').map(x => x.trim()).find(x => x.startsWith(`${COOKIE}=`));
  const token = m?.slice(COOKIE.length + 1) || '';
  if (!token || token.length > 3500 || !/^[A-Za-z0-9_.-]+$/.test(token)) return '';
  return token;
}

function sanitizeRole(raw) {
  if (typeof raw !== 'string') return null;
  const normalized = raw.trim().toLowerCase();
  return Object.hasOwn(ROLE_PERMISSIONS, normalized) ? normalized : null;
}

function sanitizeOrgId(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return ORG_ID_RE.test(trimmed) ? trimmed : null;
}

function extractAuthorizedContexts(requestRow, user) {
  // Server-verified sources ONLY: atlas_product_access_requests row + user.app_metadata.
  // NEVER read user.user_metadata or client-supplied body/headers for authorization grants.
  const appMeta = user?.app_metadata && typeof user.app_metadata === 'object' ? user.app_metadata : {};
  const contexts = [];

  const pushCtx = (orgIdRaw, tenantIdRaw, roleRaw, explicitPermsRaw) => {
    const organizationId = sanitizeOrgId(orgIdRaw);
    const tenantId = sanitizeOrgId(tenantIdRaw || orgIdRaw);
    const role = sanitizeRole(roleRaw);
    if (!organizationId || !tenantId || !role) return;
    const rolePerms = ROLE_PERMISSIONS[role];
    let effectivePerms = [...rolePerms];
    if (Array.isArray(explicitPermsRaw)) {
      const allowedSet = new Set(explicitPermsRaw.filter(p => typeof p === 'string'));
      effectivePerms = rolePerms.filter(p => allowedSet.has(p));
    }
    contexts.push({ organizationId, tenantId, role, permissions: effectivePerms });
  };

  if (requestRow && typeof requestRow === 'object') {
    pushCtx(
      requestRow.organization_id ?? requestRow.organizationId,
      requestRow.tenant_id ?? requestRow.tenantId ?? requestRow.organization_id ?? requestRow.organizationId,
      requestRow.role,
      requestRow.permissions,
    );
  }

  if (Array.isArray(appMeta.organizations)) {
    for (const org of appMeta.organizations) {
      if (org && typeof org === 'object') {
        pushCtx(org.organization_id ?? org.organizationId ?? org.id, org.tenant_id ?? org.tenantId ?? org.id, org.role, org.permissions);
      }
    }
  } else {
    pushCtx(
      appMeta.organization_id ?? appMeta.organizationId,
      appMeta.tenant_id ?? appMeta.tenantId ?? appMeta.organization_id ?? appMeta.organizationId,
      appMeta.role,
      appMeta.permissions,
    );
  }

  return contexts;
}

export async function authorizeRequest(req, { product, env = process.env, fetchImpl = fetch, requiredPermission, requestedOrgId = null }) {
  const token = readSessionCookie(req);
  if (!token) return { ok: false, status: 401, error: 'unauthenticated' };

  const idCfg = parseIdentityConfig(env);
  if (!idCfg) return { ok: false, status: 503, error: 'identity_unavailable' };

  const headers = {
    apikey: idCfg.key,
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  const userRes = await fetchImpl(`${idCfg.url}/auth/v1/user`, {
    method: 'GET',
    headers,
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  });
  if (!userRes.ok) return { ok: false, status: 401, error: 'unauthenticated' };
  const user = await userRes.json().catch(() => null);
  if (!user?.id || !user.email_confirmed_at || user.is_anonymous) {
    return { ok: false, status: 401, error: 'unauthenticated' };
  }

  const accessRes = await fetchImpl(
    `${idCfg.url}/rest/v1/atlas_product_access_requests?select=*&product=eq.${encodeURIComponent(product)}`,
    {
      method: 'GET',
      headers,
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    },
  );
  if (!accessRes.ok) return { ok: false, status: 503, error: 'access_lookup_unavailable' };
  const rows = await accessRes.json().catch(() => null);
  const accessRow = Array.isArray(rows) ? rows[0] || null : null;
  if (!accessRow || accessRow.status !== 'approved') {
    return { ok: false, status: 403, error: 'product_access_required' };
  }

  const contexts = extractAuthorizedContexts(accessRow, user);
  if (contexts.length === 0) {
    return { ok: false, status: 403, error: 'organization_or_role_required' };
  }

  let selected = contexts[0];
  if (requestedOrgId !== null && requestedOrgId !== undefined && String(requestedOrgId).trim() !== '') {
    const cleanReqOrg = sanitizeOrgId(String(requestedOrgId));
    if (!cleanReqOrg) return { ok: false, status: 403, error: 'organization_forbidden' };
    const matched = contexts.find(c => c.organizationId === cleanReqOrg || c.tenantId === cleanReqOrg);
    if (!matched) return { ok: false, status: 403, error: 'organization_forbidden' };
    selected = matched;
  }

  if (requiredPermission && !selected.permissions.includes(requiredPermission)) {
    return { ok: false, status: 403, error: 'insufficient_permissions' };
  }

  return {
    ok: true,
    userId: String(user.id),
    tenantId: selected.tenantId,
    organizationId: selected.organizationId,
    role: selected.role,
    permissions: Object.freeze([...selected.permissions]),
    product,
  };
}

const NONCE_RE = /^[a-f0-9]{32,64}$/;
const SHA256_HEX_RE = /^[a-f0-9]{64}$/;
const SIG_V1_RE = /^v1=([a-f0-9]{64})$/;
const METHOD_RE = /^[A-Z]{3,10}$/;
const DEFAULT_MAX_SKEW_SECONDS = 60;

export function sha256Hex(rawBody = '') {
  const input = typeof rawBody === 'string' || Buffer.isBuffer(rawBody) ? rawBody : String(rawBody ?? '');
  return createHash('sha256').update(input).digest('hex');
}

export function canonicalizeQuery(rawQuery = '') {
  if (typeof rawQuery !== 'string') return '';
  const trimmed = rawQuery.startsWith('?') ? rawQuery.slice(1) : rawQuery;
  if (!trimmed) return '';
  const pairs = [...new URLSearchParams(trimmed).entries()];
  pairs.sort(([ka, va], [kb, vb]) => (ka < kb ? -1 : ka > kb ? 1 : va < vb ? -1 : va > vb ? 1 : 0));
  return pairs.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
}

function assertNoCrlf(value, label) {
  if (typeof value !== 'string' || /[\r\n]/.test(value)) {
    throw new Error(`invalid_signing_component:${label}`);
  }
}

export function buildCanonicalSigningString({
  method,
  path,
  query = '',
  bodySha256,
  product,
  userId,
  tenantId,
  organizationId,
  role,
  timestamp,
  nonce,
}) {
  const upperMethod = String(method ?? '').toUpperCase();
  if (!METHOD_RE.test(upperMethod)) throw new Error('invalid_signing_component:method');
  if (typeof path !== 'string' || !path.startsWith('/')) throw new Error('invalid_signing_component:path');
  if (!SHA256_HEX_RE.test(String(bodySha256 ?? ''))) throw new Error('invalid_signing_component:bodySha256');
  const canonQuery = canonicalizeQuery(query);
  const parts = ['v1', upperMethod, path, canonQuery, String(bodySha256), String(product), String(userId), String(tenantId), String(organizationId), String(role), String(timestamp), String(nonce)];
  for (let i = 0; i < parts.length; i += 1) assertNoCrlf(parts[i], String(i));
  return parts.join('\n');
}

function safeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

function readHeaderCI(headers, name) {
  if (!headers) return '';
  if (typeof headers.get === 'function') return headers.get(name) ?? headers.get(name.toLowerCase()) ?? '';
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === target) return v == null ? '' : String(v);
  }
  return '';
}

export function buildEngineContextHeaders(
  authz,
  {
    method,
    path,
    query = '',
    rawBody = '',
    product,
    signingSecret = null,
    nowSeconds = Math.floor(Date.now() / 1000),
    nonce = randomBytes(16).toString('hex'),
  } = {},
) {
  if (typeof signingSecret !== 'string' || signingSecret.length < 32) {
    throw new Error('context_signing_secret_required');
  }
  const upperMethod = String(method ?? '').toUpperCase();
  if (!METHOD_RE.test(upperMethod)) throw new Error('invalid_signing_component:method');
  if (typeof path !== 'string' || !path.startsWith('/')) throw new Error('invalid_signing_component:path');
  if (typeof nonce !== 'string' || !NONCE_RE.test(nonce)) throw new Error('invalid_context_nonce');

  const ts = String(nowSeconds);
  const resolvedProduct = String(product ?? authz.product);
  const bodySha256 = sha256Hex(rawBody);
  const canonical = buildCanonicalSigningString({
    method: upperMethod,
    path,
    query,
    bodySha256,
    product: resolvedProduct,
    userId: String(authz.userId),
    tenantId: String(authz.tenantId),
    organizationId: String(authz.organizationId),
    role: String(authz.role),
    timestamp: ts,
    nonce,
  });
  const sig = createHmac('sha256', signingSecret).update(canonical).digest('hex');

  return {
    'X-Atlas-User-Id': String(authz.userId),
    'X-Atlas-Tenant-Id': String(authz.tenantId),
    'X-Atlas-Organization-Id': String(authz.organizationId),
    'X-Atlas-Role': String(authz.role),
    'X-Atlas-Product': resolvedProduct,
    'X-Atlas-Context-Timestamp': ts,
    'X-Atlas-Context-Nonce': nonce,
    'X-Atlas-Body-Sha256': bodySha256,
    'X-Atlas-Context-Signature': `v1=${sig}`,
  };
}

export function verifyEngineContextSignature({
  method,
  path,
  query = '',
  rawBody = '',
  headers,
  signingSecret,
  nowSeconds = Math.floor(Date.now() / 1000),
  maxSkewSeconds = DEFAULT_MAX_SKEW_SECONDS,
  replayStore = null,
} = {}) {
  if (typeof signingSecret !== 'string' || signingSecret.length < 32) {
    return { ok: false, status: 503, error: 'context_signing_unconfigured' };
  }
  const userId = readHeaderCI(headers, 'x-atlas-user-id');
  const tenantId = readHeaderCI(headers, 'x-atlas-tenant-id');
  const organizationId = readHeaderCI(headers, 'x-atlas-organization-id');
  const role = readHeaderCI(headers, 'x-atlas-role');
  const product = readHeaderCI(headers, 'x-atlas-product');
  const tsRaw = readHeaderCI(headers, 'x-atlas-context-timestamp');
  const nonce = readHeaderCI(headers, 'x-atlas-context-nonce');
  const claimedBodyHash = readHeaderCI(headers, 'x-atlas-body-sha256');
  const sigHeader = readHeaderCI(headers, 'x-atlas-context-signature');

  if (!userId || !tenantId || !organizationId || !role || !product || !/^\d{1,12}$/.test(tsRaw) || !NONCE_RE.test(nonce) || !SHA256_HEX_RE.test(claimedBodyHash)) {
    return { ok: false, status: 401, error: 'context_headers_invalid' };
  }
  const sigMatch = SIG_V1_RE.exec(sigHeader);
  if (!sigMatch) return { ok: false, status: 401, error: 'context_signature_invalid' };

  const actualBodyHash = sha256Hex(rawBody);
  if (!safeEqualHex(claimedBodyHash, actualBodyHash)) {
    return { ok: false, status: 401, error: 'context_body_hash_mismatch' };
  }

  const ts = Number(tsRaw);
  if (!Number.isSafeInteger(ts) || Math.abs(nowSeconds - ts) > maxSkewSeconds) {
    return { ok: false, status: 401, error: 'context_signature_expired' };
  }

  let canonical;
  try {
    canonical = buildCanonicalSigningString({
      method,
      path,
      query,
      bodySha256: claimedBodyHash,
      product,
      userId,
      tenantId,
      organizationId,
      role,
      timestamp: tsRaw,
      nonce,
    });
  } catch {
    return { ok: false, status: 401, error: 'context_signature_invalid' };
  }

  const expectedSig = createHmac('sha256', signingSecret).update(canonical).digest('hex');
  if (!safeEqualHex(sigMatch[1], expectedSig)) {
    return { ok: false, status: 401, error: 'context_signature_invalid' };
  }

  // Consume nonce ONLY after HMAC passes so unauthenticated traffic cannot exhaust the replay store.
  if (replayStore && typeof replayStore.consume === 'function') {
    const fresh = replayStore.consume(`${tenantId}:${nonce}`, maxSkewSeconds * 3);
    if (!fresh) return { ok: false, status: 401, error: 'context_replay_detected' };
  }

  return {
    ok: true,
    context: Object.freeze({ userId, tenantId, organizationId, role, product, timestamp: ts, nonce }),
  };
}

export function sanitizePublicCheckout(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  // SEC-07 defense-in-depth: never expose internal id, tenantId, provider, providerAccountId or providerChargeId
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

export function sanitizeChargeResponse(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  return Object.freeze({
    schemaVersion: '1.0',
    checkoutToken: typeof raw.checkoutToken === 'string' ? raw.checkoutToken : null,
    externalId: typeof raw.externalId === 'string' ? raw.externalId : null,
    brandSlug: typeof raw.brandSlug === 'string' ? raw.brandSlug : null,
    amountMinor: Number.isSafeInteger(raw.amountMinor) ? raw.amountMinor : null,
    currency: typeof raw.currency === 'string' ? raw.currency : 'BRL',
    status: typeof raw.status === 'string' ? raw.status : 'pending',
    mode: raw.mode === 'live' ? 'live' : 'sandbox',
    paymentCode: typeof raw.paymentCode === 'string' ? raw.paymentCode : null,
    expiresAt: typeof raw.expiresAt === 'string' ? raw.expiresAt : null,
    feeCents: Number.isSafeInteger(raw.feeCents) ? raw.feeCents : null,
    netCents: Number.isSafeInteger(raw.netCents) ? raw.netCents : null,
    feesVerified: raw.feesVerified === true,
    created: typeof raw.created === 'boolean' ? raw.created : undefined,
    ambiguous: raw.ambiguous === true,
  });
}

export function sanitizeLinkResponse(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  return Object.freeze({
    slug: typeof raw.slug === 'string' ? raw.slug : null,
    url: typeof raw.url === 'string' && raw.url.startsWith('https://') ? raw.url : null,
    title: typeof raw.title === 'string' ? raw.title : null,
    amountMinor: Number.isSafeInteger(raw.amountMinor) ? raw.amountMinor : null,
    currency: typeof raw.currency === 'string' ? raw.currency : 'BRL',
    status: typeof raw.status === 'string' ? raw.status : 'active',
    expiresAt: typeof raw.expiresAt === 'string' ? raw.expiresAt : null,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : null,
  });
}

function maskAddress(addr) {
  if (typeof addr !== 'string' || addr.length < 16) return null;
  return `${addr.slice(0, 8)}…${addr.slice(-6)}`;
}

export function sanitizeWalletResponse(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const masked = typeof raw.addressMasked === 'string'
    ? raw.addressMasked
    : maskAddress(raw.address);
  return Object.freeze({
    referenceId: typeof raw.referenceId === 'string' ? raw.referenceId : null,
    network: typeof raw.network === 'string' ? raw.network : 'liquid',
    addressMasked: masked,
    label: typeof raw.label === 'string' ? raw.label : null,
    mode: raw.mode === 'watch_only' ? 'watch_only' : 'external',
    verified: raw.verified === true,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : null,
  });
}

export function sanitizeActivityResponse(raw) {
  const source = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : Array.isArray(raw?.data) ? raw.data : [];
  const items = source
    .filter(item => item && typeof item === 'object' && !Array.isArray(item))
    .slice(0, 100)
    .map(item =>
      Object.freeze({
        externalId: typeof item.externalId === 'string' ? item.externalId : null,
        type: typeof item.type === 'string' ? item.type : 'charge',
        status: typeof item.status === 'string' ? item.status : 'unknown',
        amountMinor: Number.isSafeInteger(item.amountMinor) ? item.amountMinor : null,
        currency: typeof item.currency === 'string' ? item.currency : 'BRL',
        mode: item.mode === 'live' ? 'live' : 'sandbox',
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : null,
      }),
    );
  return Object.freeze({
    schemaVersion: '1.0',
    items: Object.freeze(items),
    count: items.length,
  });
}

export function sanitizeEngineError(status) {
  if (status === 400 || status === 422) return 'invalid_request';
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'not_found';
  if (status === 409) return 'conflict';
  if (status === 429) return 'rate_limited';
  if (status === 501) return 'engine_endpoint_not_available';
  return 'engine_unavailable';
}

function isSameOriginMutation(req, url) {
  return req.headers.get('origin') === url.origin && req.headers.get('sec-fetch-site') !== 'cross-site';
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

function parseTenantReadTokens(raw) {
  const map = new Map();
  if (typeof raw !== 'string' || !raw.trim()) return map;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return map;
    for (const [tenantId, token] of Object.entries(parsed)) {
      if (ORG_ID_RE.test(tenantId) && typeof token === 'string' && /^(?:at|atro)_[a-f0-9]{64}$/.test(token.trim())) {
        map.set(tenantId.trim(), token.trim());
      }
    }
  } catch {
    // Fail closed on malformed JSON
  }
  return map;
}

export function createEngineHandler({ product, env = process.env, fetchImpl = fetch }) {
  if (!Object.hasOwn(PRODUCTS, product)) throw new Error('invalid_product');
  const engineUrl = parseEngineUrl(env.ATLASCORE_ENGINE_URL);
  const engineToken = typeof env.ATLASCORE_ENGINE_TOKEN === 'string' && env.ATLASCORE_ENGINE_TOKEN.length >= 16 ? env.ATLASCORE_ENGINE_TOKEN : null;
  const tenantReadTokens = parseTenantReadTokens(env.ATLASCORE_ENGINE_READ_TOKENS);
  const resolveReadToken = tenantId => tenantReadTokens.get(tenantId) ?? engineToken;
  const signingSecret = typeof env.ATLASCORE_CONTEXT_SIGNING_SECRET === 'string' && env.ATLASCORE_CONTEXT_SIGNING_SECRET.length >= 32
    ? env.ATLASCORE_CONTEXT_SIGNING_SECRET
    : null;
  const apiVersion = env.ATLASCORE_ENGINE_API_VERSION === 'v1' ? 'v1' : 'api';
  const routes = Object.freeze({
    checkout: token => (apiVersion === 'v1' ? `/v1/checkout-sessions/${token}` : `/api/checkouts/${token}`),
    charge: apiVersion === 'v1' ? '/v1/charges' : '/api/charges',
    activity: apiVersion === 'v1' ? '/v1/ledger/statements' : '/api/activity',
    links: apiVersion === 'v1' ? '/v1/payment-links' : '/api/links',
    wallets: apiVersion === 'v1' ? '/v1/wallets' : '/api/wallets',
  });
  const financialEnabled = env.ATLASCORE_FINANCIAL_ENABLED === 'true' && Boolean(engineUrl && engineToken && signingSecret);
  const readConnectivityConfigured = Boolean(engineUrl && signingSecret && (tenantReadTokens.size > 0 || engineToken));

  return async req => {
    try {
      const url = new URL(req.url);
      const action = url.searchParams.get('action') || 'capabilities';
      if (!isAllowedOrigin(url.origin, product, env)) return json({ error: 'invalid_origin' }, 403);

      if (req.method === 'GET' && action === 'capabilities') {
        return json({
          schemaVersion: '1.1',
          product,
          releaseStrategy: 'MVP1A_PROVIDER_FIRST',
          engineConfigured: Boolean(engineUrl),
          engineApiVersion: apiVersion,
          contextSigningConfigured: Boolean(signingSecret),
          contextSignatureSpec: 'v1-request-bound',
          readConnectivityConfigured,
          financialEnabled: Boolean(financialEnabled),
          authzRequired: true,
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
          const hJson = h.ok ? await h.json().catch(() => null) : null;
          const rJson = r.ok ? await r.json().catch(() => null) : null;
          const ok = h.ok && r.ok;
          return json(
            {
              configured: true,
              status: ok ? 'ok' : 'degraded',
              mode: typeof hJson?.mode === 'string' ? hJson.mode : 'unknown',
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
        if (!CHECKOUT_TOKEN_RE.test(token)) return json({ error: 'invalid_checkout_token' }, 400);
        if (!engineUrl) return json({ error: 'engine_unavailable' }, 503);
        const r = await fetchImpl(`${engineUrl}${routes.checkout(token)}`, {
          headers: { Accept: 'application/json' },
          redirect: 'error',
          signal: AbortSignal.timeout(8000),
        });
        if (!r.ok) return json({ error: r.status === 404 ? 'checkout_not_found' : 'checkout_unavailable' }, r.status === 404 ? 404 : 503);
        const sanitized = sanitizePublicCheckout(await r.json().catch(() => null));
        if (!sanitized) return json({ error: 'invalid_upstream_payload' }, 502);
        return json(sanitized);
      }

      if (req.method === 'POST' && action === 'charge') {
        if (!isSameOriginMutation(req, url)) return json({ error: 'invalid_origin' }, 403);
        let body;
        try { body = await readJsonBody(req); } catch { return json({ error: 'invalid_request' }, 400); }

        const requestedOrgId = req.headers.get('x-atlas-organization-id') ?? body.organizationId ?? body.tenantId ?? null;
        // Authorization ALWAYS runs BEFORE financialEnabled or engineToken checks.
        const authz = await authorizeRequest(req, {
          product,
          env,
          fetchImpl,
          requiredPermission: 'charges:create',
          requestedOrgId,
        });
        if (!authz.ok) return json({ error: authz.error }, authz.status);

        if (product === 'atlaswallet') return json({ error: 'unsupported_charge_product' }, 400);

        // Fail-closed: NEVER forward unsigned protected identity context to the Engine.
        if (!signingSecret) {
          return json({ error: 'context_signing_unconfigured', financialEnabled: false }, 503);
        }
        // Fail-closed: NEVER simulate real charges when disabled or unconfigured.
        if (!financialEnabled || !engineUrl || !engineToken) {
          return json({ error: 'financial_operations_disabled', financialEnabled: false }, 503);
        }

        const idemKey = String(body.externalId ?? '').trim();
        if (!IDEM_KEY_RE.test(idemKey)) return json({ error: 'invalid_external_id' }, 400);
        if (!Number.isSafeInteger(body.amountMinor) || body.amountMinor <= 0) return json({ error: 'invalid_amount_minor' }, 400);

        const upstreamPayload = {
          externalId: idemKey,
          amountMinor: body.amountMinor,
          currency: 'BRL',
          brandSlug: product,
        };
        if (product === 'depix') {
          if (typeof body.liquidAddressId !== 'string' || !ORG_ID_RE.test(body.liquidAddressId.trim())) {
            return json({ error: 'liquid_address_required' }, 400);
          }
          upstreamPayload.liquidAddressId = body.liquidAddressId.trim();
        }
        if (typeof body.description === 'string' && body.description.trim()) {
          upstreamPayload.description = body.description.trim().slice(0, 140);
        }
        // Strictly strip client-supplied tenantId, organizationId, userId, role, provider, providerAccountId.

        const rawBody = JSON.stringify(upstreamPayload);
        const upstreamRes = await fetchImpl(`${engineUrl}${routes.charge}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${engineToken}`,
            'Idempotency-Key': idemKey,
            ...buildEngineContextHeaders(authz, {
              method: 'POST',
              path: routes.charge,
              query: '',
              rawBody,
              product,
              signingSecret,
            }),
          },
          body: rawBody,
          redirect: 'error',
          signal: AbortSignal.timeout(10000),
        });
        if (!upstreamRes.ok) {
          return json({ error: sanitizeEngineError(upstreamRes.status) }, upstreamRes.status);
        }
        const raw = await upstreamRes.json().catch(() => null);
        const sanitized = sanitizeChargeResponse(raw);
        if (!sanitized) return json({ error: 'invalid_upstream_payload' }, 502);
        return json(sanitized, upstreamRes.status);
      }

      if (req.method === 'GET' && action === 'activity') {
        const requestedOrgId = req.headers.get('x-atlas-organization-id') ?? url.searchParams.get('organizationId');
        const authz = await authorizeRequest(req, {
          product,
          env,
          fetchImpl,
          requiredPermission: 'finance:read',
          requestedOrgId,
        });
        if (!authz.ok) return json({ error: authz.error }, authz.status);
        if (!signingSecret) return json({ error: 'context_signing_unconfigured', items: [] }, 503);
        const readToken = resolveReadToken(authz.tenantId);
        if (!engineUrl || !readToken) return json({ error: 'engine_unavailable', items: [] }, 503);
        const upstreamRes = await fetchImpl(`${engineUrl}${routes.activity}`, {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${readToken}`,
            ...buildEngineContextHeaders(authz, {
              method: 'GET',
              path: routes.activity,
              query: '',
              rawBody: '',
              product,
              signingSecret,
            }),
          },
          redirect: 'error',
          signal: AbortSignal.timeout(8000),
        });
        if (upstreamRes.status === 404 || upstreamRes.status === 501) {
          return json({ error: 'engine_endpoint_not_available', items: [] }, 501);
        }
        if (!upstreamRes.ok) {
          return json({ error: sanitizeEngineError(upstreamRes.status), items: [] }, upstreamRes.status);
        }
        const raw = await upstreamRes.json().catch(() => null);
        return json(sanitizeActivityResponse(raw));
      }

      if ((req.method === 'GET' || req.method === 'POST') && action === 'links') {
        if (req.method === 'POST' && !isSameOriginMutation(req, url)) return json({ error: 'invalid_origin' }, 403);
        let body = null;
        if (req.method === 'POST') {
          try { body = await readJsonBody(req); } catch { return json({ error: 'invalid_request' }, 400); }
        }
        const requestedOrgId = req.headers.get('x-atlas-organization-id') ?? body?.organizationId ?? body?.tenantId ?? url.searchParams.get('organizationId');
        const authz = await authorizeRequest(req, {
          product,
          env,
          fetchImpl,
          requiredPermission: req.method === 'POST' ? 'links:manage' : 'links:read',
          requestedOrgId,
        });
        if (!authz.ok) return json({ error: authz.error }, authz.status);
        if (!signingSecret) {
          return json({ error: 'context_signing_unconfigured', ...(req.method === 'POST' ? { financialEnabled: false } : { items: [] }) }, 503);
        }
        if (req.method === 'POST' && (!financialEnabled || !engineUrl || !engineToken)) {
          return json({ error: 'financial_operations_disabled', financialEnabled: false }, 503);
        }
        const effectiveToken = req.method === 'GET' ? resolveReadToken(authz.tenantId) : engineToken;
        if (!engineUrl || !effectiveToken) return json({ error: 'engine_unavailable', items: [] }, 503);

        const upstreamPayload = req.method === 'POST'
          ? {
              title: typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '',
              amountMinor: body.amountMinor,
              currency: 'BRL',
              mode: body.mode === 'fixed' ? 'fixed' : 'temporary',
              brandSlug: product,
            }
          : undefined;
        if (req.method === 'POST') {
          if (!upstreamPayload.title) return json({ error: 'invalid_title' }, 400);
          if (!Number.isSafeInteger(upstreamPayload.amountMinor) || upstreamPayload.amountMinor <= 0) {
            return json({ error: 'invalid_amount_minor' }, 400);
          }
        }
        const rawBody = upstreamPayload ? JSON.stringify(upstreamPayload) : '';
        const upstreamRes = await fetchImpl(`${engineUrl}${routes.links}`, {
          method: req.method,
          headers: {
            Accept: 'application/json',
            ...(req.method === 'POST' ? { 'Content-Type': 'application/json' } : {}),
            Authorization: `Bearer ${effectiveToken}`,
            ...buildEngineContextHeaders(authz, {
              method: req.method,
              path: routes.links,
              query: '',
              rawBody,
              product,
              signingSecret,
            }),
          },
          ...(upstreamPayload ? { body: rawBody } : {}),
          redirect: 'error',
          signal: AbortSignal.timeout(8000),
        });
        if (upstreamRes.status === 404 || upstreamRes.status === 501) {
          return json({ error: 'engine_endpoint_not_available', items: [] }, 501);
        }
        if (!upstreamRes.ok) {
          return json({ error: sanitizeEngineError(upstreamRes.status), items: [] }, upstreamRes.status);
        }
        const raw = await upstreamRes.json().catch(() => null);
        if (req.method === 'GET') {
          const list = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
          return json({ schemaVersion: '1.0', items: list.map(sanitizeLinkResponse).filter(Boolean) });
        }
        const sanitized = sanitizeLinkResponse(raw);
        if (!sanitized) return json({ error: 'invalid_upstream_payload' }, 502);
        return json(sanitized, upstreamRes.status);
      }

      if ((req.method === 'GET' || req.method === 'POST') && action === 'wallets') {
        if (req.method === 'POST' && !isSameOriginMutation(req, url)) return json({ error: 'invalid_origin' }, 403);
        let body = null;
        if (req.method === 'POST') {
          try { body = await readJsonBody(req); } catch { return json({ error: 'invalid_request' }, 400); }
        }
        const requestedOrgId = req.headers.get('x-atlas-organization-id') ?? body?.organizationId ?? body?.tenantId ?? url.searchParams.get('organizationId');
        const authz = await authorizeRequest(req, {
          product,
          env,
          fetchImpl,
          requiredPermission: req.method === 'POST' ? 'wallets:write' : 'wallets:read',
          requestedOrgId,
        });
        if (!authz.ok) return json({ error: authz.error }, authz.status);
        if (!signingSecret) return json({ error: 'context_signing_unconfigured', items: [] }, 503);
        const walletToken = req.method === 'GET' ? resolveReadToken(authz.tenantId) : engineToken;
        if (!engineUrl || !walletToken) return json({ error: 'engine_unavailable', items: [] }, 503);

        let upstreamPayload;
        if (req.method === 'POST') {
          const address = typeof body.address === 'string' ? body.address.trim() : '';
          if (!BLECH32_RE.test(address)) return json({ error: 'invalid_liquid_address' }, 400);
          const label = typeof body.label === 'string' ? body.label.trim().slice(0, 80) : '';
          upstreamPayload = { network: 'liquid', address, mode: 'watch_only', ...(label ? { label } : {}) };
        }
        const rawBody = upstreamPayload ? JSON.stringify(upstreamPayload) : '';
        const upstreamRes = await fetchImpl(`${engineUrl}${routes.wallets}`, {
          method: req.method,
          headers: {
            Accept: 'application/json',
            ...(req.method === 'POST' ? { 'Content-Type': 'application/json' } : {}),
            Authorization: `Bearer ${walletToken}`,
            ...buildEngineContextHeaders(authz, {
              method: req.method,
              path: routes.wallets,
              query: '',
              rawBody,
              product,
              signingSecret,
            }),
          },
          ...(upstreamPayload ? { body: rawBody } : {}),
          redirect: 'error',
          signal: AbortSignal.timeout(8000),
        });
        if (upstreamRes.status === 404 || upstreamRes.status === 501) {
          return json({ error: 'engine_endpoint_not_available', items: [] }, 501);
        }
        if (!upstreamRes.ok) {
          return json({ error: sanitizeEngineError(upstreamRes.status), items: [] }, upstreamRes.status);
        }
        const raw = await upstreamRes.json().catch(() => null);
        if (req.method === 'GET') {
          const list = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
          return json({ schemaVersion: '1.0', items: list.map(sanitizeWalletResponse).filter(Boolean) });
        }
        const sanitized = sanitizeWalletResponse(raw);
        if (!sanitized) return json({ error: 'invalid_upstream_payload' }, 502);
        return json(sanitized, upstreamRes.status);
      }

      return json({ error: 'method_or_action_not_allowed' }, 405, { Allow: 'GET, POST' });
    } catch {
      return json({ error: 'engine_bff_error' }, 502);
    }
  };
}
