/**
 * @atlascore/app-shell — Shared App Shell Descriptors (Atlas ID, Orgs/RBAC, App Switcher, Concierge 5-layer).
 * Browser-safe and Node-safe. Zero tokens in URLs or browser storage.
 */

export const ACCOUNT_SEGMENTS = Object.freeze([
  Object.freeze({ id: 'PARTICULAR', label: 'Particular', copy: 'Carteira, conversões e operações elegíveis.' }),
  Object.freeze({ id: 'COMERCIANTE', label: 'Comerciante', copy: 'Cobranças, links, loja e integrações autorizadas.' }),
  Object.freeze({ id: 'BUSINESS', label: 'Business', copy: 'Organizações, equipas, multi-loja e limites contratuais.' }),
]);

export const ORG_ROLES = Object.freeze({
  owner: 'Proprietário',
  admin: 'Administrador',
  operator: 'Operador',
  finance_viewer: 'Consulta financeira',
  developer: 'Desenvolvedor',
  auditor: 'Auditor',
});

export const CONCIERGE_LAYERS = Object.freeze([
  Object.freeze({ id: 'L1_GUIDANCE', label: 'Orientação', activeInMvp1: true }),
  Object.freeze({ id: 'L2_AUTHORIZED_READ', label: 'Consulta autorizada', activeInMvp1: true }),
  Object.freeze({ id: 'L3_PREPARE_DRAFT', label: 'Preparar rascunho', activeInMvp1: false }),
  Object.freeze({ id: 'L4_HUMAN_APPROVAL', label: 'Aprovação explícita', activeInMvp1: false }),
  Object.freeze({ id: 'L5_EXECUTED', label: 'Execução financeira', activeInMvp1: false }),
]);

export const CANONICAL_PRODUCTS = Object.freeze([
  Object.freeze({ key: 'wallet', name: 'AtlasWallet', description: 'Carteiras e ativos', url: 'https://atlaswallet.org/app/' }),
  Object.freeze({ key: 'depix', name: 'DePiX.Center', description: 'Conversões, carteira e cobranças', url: 'https://depix.center/app/' }),
  Object.freeze({ key: 'pagar', name: 'PagarPiX', description: 'Pagamentos e negócios', url: 'https://pagarpix.org/app/' }),
]);

export function createDemoOrgContext({ brand = 'wallet', segment = 'PARTICULAR', role = 'owner' } = {}) {
  const safeSegment = ACCOUNT_SEGMENTS.some(s => s.id === segment) ? segment : 'PARTICULAR';
  const safeRole = Object.hasOwn(ORG_ROLES, role) ? role : 'owner';
  return Object.freeze({
    schemaVersion: '1.0',
    demo: true,
    organizationName: 'Workspace de demonstração',
    segment: safeSegment,
    role: safeRole,
    roleLabel: ORG_ROLES[safeRole],
    financialEnabled: false,
    product: brand,
    storesCount: safeSegment === 'BUSINESS' ? 2 : safeSegment === 'COMERCIANTE' ? 1 : 0,
  });
}

export function formatIdentityBadge(identityState, financialEnabled = false) {
  if (financialEnabled === true) {
    return 'Atlas ID · gate aprovado';
  }
  if (identityState === 'approved') return 'Atlas ID · acesso autorizado (demo)';
  if (identityState === 'authenticated') return 'Atlas ID · acesso pendente';
  if (identityState === 'checking') return 'Atlas ID · a verificar';
  return 'Atlas ID · sem sessão confirmada';
}
