/**
 * @atlascore/app-shell — Shared App Shell Descriptors v1.1.0 (MVP 1A / 1B Distinction).
 * Browser-safe and Node-safe. Zero tokens in URLs or browser storage.
 */

export const CAPABILITY_TIERS = Object.freeze({
  operational: Object.freeze({ id: 'operational', label: 'Operacional', tone: 'ok' }),
  mvp1a_provider_first: Object.freeze({ id: 'mvp1a_provider_first', label: 'MVP 1A · Aguarda Engine', tone: 'warn' }),
  mvp1b_native_wallet: Object.freeze({ id: 'mvp1b_native_wallet', label: 'Reservado MVP 1B', tone: 'reserved' }),
});

export const PRODUCT_CAPABILITY_MATRIX = Object.freeze({
  wallet: Object.freeze([
    Object.freeze({ id: 'atlas_id', label: 'Atlas ID', tier: 'operational', desc: 'Sessão verificada por origem oficial' }),
    Object.freeze({ id: 'watch_only', label: 'Carteira externa & Watch-only', tier: 'mvp1a_provider_first', desc: 'Blech32 ativo; leitura real aguarda Wallet SDK' }),
    Object.freeze({ id: 'pset_intent', label: 'Preparação PSET', tier: 'mvp1a_provider_first', desc: 'Assinatura externa obrigatória; sem seeds no browser' }),
    Object.freeze({ id: 'native_wallet', label: 'AtlasWallet Nativa (enclave)', tier: 'mvp1b_native_wallet', desc: 'Infraestrutura nativa de carteira (MVP 1B)' }),
    Object.freeze({ id: 'multichain', label: 'BTC / Lightning / EVM / Solana', tier: 'mvp1b_native_wallet', desc: 'Preparação multirrede; ativação posterior' }),
  ]),
  depix: Object.freeze([
    Object.freeze({ id: 'atlas_id', label: 'Atlas ID', tier: 'operational', desc: 'Sessão verificada por origem oficial' }),
    Object.freeze({ id: 'pix_depix', label: 'Conversão Pix ↔ DePiX', tier: 'mvp1a_provider_first', desc: 'Requer FlipDePix/PixGo ativos no Engine' }),
    Object.freeze({ id: 'charges', label: 'Cobranças Pix & Links', tier: 'mvp1a_provider_first', desc: 'BFF /api/engine pronto; financialEnabled=false' }),
    Object.freeze({ id: 'ext_wallet', label: 'Carteira externa (Liquid)', tier: 'mvp1a_provider_first', desc: 'Validação Blech32 ativa; vínculo aguarda Engine' }),
    Object.freeze({ id: 'native_wallet', label: 'AtlasWallet Integrada Nativa', tier: 'mvp1b_native_wallet', desc: 'Reservado ao MVP 1B' }),
  ]),
  pagar: Object.freeze([
    Object.freeze({ id: 'atlas_id', label: 'Atlas ID', tier: 'operational', desc: 'Sessão verificada por origem oficial' }),
    Object.freeze({ id: 'receive_charge', label: 'Receber & Cobrar Pix', tier: 'mvp1a_provider_first', desc: 'BFF /api/engine pronto; financialEnabled=false' }),
    Object.freeze({ id: 'checkout', label: 'Checkout Multi-Brand', tier: 'mvp1a_provider_first', desc: 'Projeção pública segura (strip SEC-07)' }),
    Object.freeze({ id: 'merchant_api', label: 'Merchant API & Webhooks', tier: 'mvp1a_provider_first', desc: 'Aguarda rotas /v1/ e outbox HMAC do Hermes' }),
    Object.freeze({ id: 'send_transfer', label: 'Enviar & Transferir', tier: 'mvp1a_provider_first', desc: 'Bloqueado até gate financeiro duplo' }),
    Object.freeze({ id: 'native_wallet', label: 'Liquidação AtlasWallet Nativa', tier: 'mvp1b_native_wallet', desc: 'Reservado ao MVP 1B' }),
  ]),
});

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
    schemaVersion: '1.1',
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
  if (financialEnabled === true) return 'Atlas ID · gate aprovado';
  if (identityState === 'approved') return 'Atlas ID · acesso autorizado';
  if (identityState === 'authenticated') return 'Atlas ID · acesso pendente';
  if (identityState === 'checking') return 'Atlas ID · a verificar';
  return 'Atlas ID · sem sessão confirmada';
}

export function formatEngineStatusBadge(engineState) {
  if (engineState === 'ok') return 'Engine sandbox · online';
  if (engineState === 'degraded') return 'Engine · degradado';
  if (engineState === 'unreachable') return 'Engine · indisponível';
  if (engineState === 'preview_origin') return 'Engine · preview isolado';
  return 'Engine · a verificar';
}
