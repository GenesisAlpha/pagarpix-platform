/**
 * @atlascore/bff-guard — Browser- & Node-safe BFF Security Guards (AC-EXEC-001).
 * Enforces fail-closed financialEnabled gate even when allowlists are populated,
 * plus strict CSP validation rejecting unauthorized third-party beacons (ECO-01).
 */

export const FORBIDDEN_CSP_TOKENS = Object.freeze([
  "'unsafe-inline'",
  "'unsafe-eval'",
  'static.cloudflareinsights.com',
  'cloudflareinsights.com',
  '*',
]);

export function evaluateFinancialGate({
  globalFinancialEnabled = false,
  allowlistedTenants = [],
  allowlistedUsers = [],
  tenantId = null,
  userId = null,
  authenticated = false,
  accessGranted = false,
} = {}) {
  if (globalFinancialEnabled !== true) {
    return Object.freeze({ allowed: false, reason: 'global_financial_disabled' });
  }
  if (!authenticated || !accessGranted) {
    return Object.freeze({ allowed: false, reason: 'unauthorized_session' });
  }
  const tenantMatch = Boolean(tenantId && allowlistedTenants.includes(tenantId));
  const userMatch = Boolean(userId && allowlistedUsers.includes(userId));
  if (!tenantMatch && !userMatch) {
    return Object.freeze({ allowed: false, reason: 'not_in_allowlist' });
  }
  return Object.freeze({ allowed: true, reason: 'allowlisted_and_enabled' });
}

export function buildStrictCspHeader({ nonce = null, extraConnectOrigins = [] } = {}) {
  if (nonce !== null && (typeof nonce !== 'string' || !/^[A-Za-z0-9+/=_-]{16,64}$/.test(nonce))) {
    throw new Error('invalid_csp_nonce');
  }
  for (const origin of extraConnectOrigins) {
    if (typeof origin !== 'string' || !origin.startsWith('https://') || FORBIDDEN_CSP_TOKENS.some(t => origin.includes(t))) {
      throw new Error(`unauthorized_csp_origin:${String(origin)}`);
    }
  }
  const scriptSrc = nonce ? `'self' 'nonce-${nonce}'` : "'self'";
  const connectSrc = ["'self'", ...extraConnectOrigins].join(' ');
  return `default-src 'self'; script-src ${scriptSrc}; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src ${connectSrc}; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'`;
}

export function validateCspAgainstThirdPartyBeacons(cspHeader) {
  if (typeof cspHeader !== 'string' || !cspHeader.trim()) {
    return Object.freeze({ valid: false, violations: Object.freeze(['empty_csp']) });
  }
  const violations = FORBIDDEN_CSP_TOKENS.filter(tok => cspHeader.includes(tok));
  return Object.freeze({ valid: violations.length === 0, violations: Object.freeze(violations) });
}
