/**
 * @atlascore/sdk — Typed v1.0 Contract Clients (Antigravity side) & Multichain Registry.
 * Liquid Network is active in MVP 1; BTC, Lightning, Ethereum, and Solana are prepared behind feature flags (OFF).
 */

import { parseAtomicAmount } from './headless-controllers.mjs';

const SECRET_HEURISTIC = /(?:[xtyzuv]prv|BEGIN.*PRIVATE|seed|mnemonic|slip77|wif|private)/i;

export function validateLiquidAddress(address, network = 'liquid-mainnet') {
  if (typeof address !== 'string' || address.length < 26 || address.length > 120 || /\s/.test(address)) {
    return false;
  }
  if (SECRET_HEURISTIC.test(address)) {
    return false;
  }
  if (network === 'liquid-mainnet') {
    return (
      /^lq1[qpzry9x8gf2tvdw0s3jn54khce6mua7l]{70,110}$/.test(address) ||
      /^ex1[qpzry9x8gf2tvdw0s3jn54khce6mua7l]{38,62}$/.test(address) ||
      /^(VJL|VTp)[1-9A-HJ-NP-Za-km-z]{70,85}$/.test(address)
    );
  }
  if (network === 'liquid-testnet') {
    return (
      /^tlq1[qpzry9x8gf2tvdw0s3jn54khce6mua7l]{70,110}$/.test(address) ||
      /^tex1[qpzry9x8gf2tvdw0s3jn54khce6mua7l]{38,62}$/.test(address)
    );
  }
  return false;
}

export function createMultichainNetworkRegistry(featureFlags = {}) {
  const networks = [
    {
      code: 'liquid',
      networkId: 'liquid-mainnet',
      name: 'Liquid Network',
      phase: 'MVP 1',
      enabled: featureFlags.liquid !== false,
      capabilities: Object.freeze({ watchOnly: true, externalPsetSigning: true, confidentialAssets: true }),
    },
    {
      code: 'bitcoin',
      networkId: 'bitcoin-mainnet',
      name: 'Bitcoin On-Chain',
      phase: 'Fase 2A',
      enabled: featureFlags.bitcoin === true,
      capabilities: Object.freeze({ watchOnly: true, externalPsbtSigning: true, taproot: true }),
    },
    {
      code: 'lightning',
      networkId: 'lightning',
      name: 'Lightning Network',
      phase: 'Fase 2A',
      enabled: featureFlags.lightning === true,
      capabilities: Object.freeze({ lspSwapsOnly: true, browserCustodialNode: false }),
    },
    {
      code: 'ethereum',
      networkId: 'ethereum-mainnet',
      name: 'Ethereum (EVM)',
      phase: 'Fase 2B',
      enabled: featureFlags.ethereum === true,
      capabilities: Object.freeze({ watchOnly: true, walletConnect: true, browserSeedStorage: false }),
    },
    {
      code: 'solana',
      networkId: 'solana-mainnet',
      name: 'Solana',
      phase: 'Fase 3',
      enabled: featureFlags.solana === true,
      capabilities: Object.freeze({ watchOnly: true, browserSeedStorage: false }),
    },
  ];
  return Object.freeze({
    listAll: () => Object.freeze(networks.map(n => Object.freeze(n))),
    listEnabled: () => Object.freeze(networks.filter(n => n.enabled).map(n => Object.freeze(n))),
    isEnabled: code => networks.some(n => n.code === code && n.enabled),
  });
}

function assertTenantScope(authenticatedTenantId, requestedTenantId) {
  if (!authenticatedTenantId || typeof authenticatedTenantId !== 'string') {
    throw new Error('unauthenticated_tenant');
  }
  if (requestedTenantId !== undefined && requestedTenantId !== authenticatedTenantId) {
    throw new Error('cross_tenant_access_forbidden');
  }
}

export class IdentityClient {
  constructor(fetchImpl, baseUrl = '') {
    this.fetchImpl = fetchImpl;
    this.baseUrl = baseUrl;
  }
  async status() {
    const r = await this.fetchImpl(`${this.baseUrl}/api/identity?action=status`, { cache: 'no-store' });
    return r.json();
  }
  async me() {
    const r = await this.fetchImpl(`${this.baseUrl}/api/identity?action=me`, { credentials: 'same-origin', cache: 'no-store' });
    if (!r.ok) return { schemaVersion: '1.0', authenticated: false, accessGranted: false, financialEnabled: false };
    return r.json();
  }
}

export class OrgClient {
  constructor(authenticatedTenantId) {
    this.authenticatedTenantId = authenticatedTenantId;
  }
  buildStoreQuery({ tenantId, storeId } = {}) {
    assertTenantScope(this.authenticatedTenantId, tenantId);
    return Object.freeze({ tenantId: this.authenticatedTenantId, storeId: storeId ?? null });
  }
}

export class MerchantApiClient {
  constructor({ authenticatedTenantId, financialEnabled = false }) {
    this.authenticatedTenantId = authenticatedTenantId;
    this.financialEnabled = Boolean(financialEnabled);
  }
  prepareChargePayload({ tenantId, externalId, amountDecimal, brandSlug, liquidAddress }) {
    assertTenantScope(this.authenticatedTenantId, tenantId);
    if (!this.financialEnabled) {
      throw new Error('financial_operations_disabled');
    }
    const amountMinor = parseAtomicAmount(amountDecimal, 'BRL');
    if (brandSlug === 'depix' && !validateLiquidAddress(liquidAddress, 'liquid-mainnet')) {
      throw new Error('invalid_liquid_address');
    }
    return Object.freeze({
      tenantId: this.authenticatedTenantId,
      externalId,
      amountMinor: amountMinor.toString(),
      currency: 'BRL',
      brandSlug,
      ...(liquidAddress ? { liquidAddress } : {}),
    });
  }
}

export class CheckoutClient {
  constructor(fetchImpl, baseUrl = '') {
    this.fetchImpl = fetchImpl;
    this.baseUrl = baseUrl;
  }
  async getPublicCheckout(token) {
    if (typeof token !== 'string' || !/^chk_[a-f0-9]{64}$/.test(token)) {
      throw new Error('invalid_checkout_token');
    }
    const r = await this.fetchImpl(`${this.baseUrl}/api/checkout/${token}`, { cache: 'no-store' });
    if (!r.ok) throw new Error(`checkout_http_${r.status}`);
    const data = await r.json();
    return Object.freeze({
      schemaVersion: '1.0',
      mode: data.mode ?? 'sandbox',
      status: data.status,
      amountMinor: data.amountMinor,
      currency: data.currency ?? 'BRL',
      brandSlug: data.brandSlug,
      expiresAt: data.expiresAt ?? null,
    });
  }
}

export class WalletWatchOnlyPsetClient {
  constructor({ authenticatedTenantId, network = 'liquid-mainnet' }) {
    this.authenticatedTenantId = authenticatedTenantId;
    this.network = network;
  }
  registerWatchOnlyAddress({ tenantId, address, label }) {
    assertTenantScope(this.authenticatedTenantId, tenantId);
    if (!validateLiquidAddress(address, this.network)) {
      throw new Error('invalid_liquid_address');
    }
    return Object.freeze({
      schemaVersion: '1.0',
      tenantId: this.authenticatedTenantId,
      network: this.network,
      mode: 'watch_only_address',
      publicReference: address,
      label: String(label ?? 'Carteira Liquid').trim().slice(0, 64),
      custody: 'non_custodial_watch_only',
    });
  }
  buildUnsignedPsetIntent({ tenantId, destination, assetCode, amountDecimal }) {
    assertTenantScope(this.authenticatedTenantId, tenantId);
    if (!validateLiquidAddress(destination, this.network)) {
      throw new Error('invalid_liquid_address');
    }
    const amountAtomic = parseAtomicAmount(amountDecimal, assetCode);
    return Object.freeze({
      schemaVersion: '1.0',
      tenantId: this.authenticatedTenantId,
      network: this.network,
      destination,
      assetCode,
      amountAtomic: amountAtomic.toString(),
      requiresExternalSigning: true,
    });
  }
}

export class ConciergeClient {
  constructor({ authenticatedTenantId }) {
    this.authenticatedTenantId = authenticatedTenantId;
  }
  sanitizeQuery(rawQuery) {
    const text = String(rawQuery ?? '').trim().slice(0, 240);
    if (SECRET_HEURISTIC.test(text) || /\b\d{6,8}\b/.test(text)) {
      return Object.freeze({ blocked: true, reason: 'secret_or_otp_detected', safeText: '' });
    }
    return Object.freeze({ blocked: false, reason: null, safeText: text });
  }
  prepareActionProposal({ tenantId, actionType }) {
    assertTenantScope(this.authenticatedTenantId, tenantId);
    return Object.freeze({
      schemaVersion: '1.0',
      tenantId: this.authenticatedTenantId,
      actionType,
      layer: 'L3_PREPARE_DRAFT',
      requiresExplicitHumanApproval: true,
      autoExecuteAllowed: false,
    });
  }
}
