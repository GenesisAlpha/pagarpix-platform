/**
 * @atlascore/ui/headless-controllers — Layer 2 & 3 Headless Functional Primitives.
 * 100% decoupled from CSS/theme/artistic direction. Zero float math (BigInt/cents only).
 */

const ASSET_REGISTRY = Object.freeze({
  BRL: Object.freeze({ code: 'BRL', symbol: 'R$', decimals: 2, prefix: true }),
  DEPIX: Object.freeze({ code: 'DEPIX', symbol: 'DePiX', decimals: 8, prefix: false }),
  LBTC: Object.freeze({ code: 'LBTC', symbol: 'L-BTC', decimals: 8, prefix: false }),
  LUSDT: Object.freeze({ code: 'LUSDT', symbol: 'L-USDT', decimals: 8, prefix: false }),
});

export function parseAtomicAmount(input, assetCode = 'BRL') {
  if (typeof input !== 'string') {
    throw new TypeError('float_or_non_string_amount_forbidden');
  }
  if (!Object.hasOwn(ASSET_REGISTRY, assetCode)) {
    throw new Error(`unsupported_asset:${String(assetCode)}`);
  }
  const { decimals } = ASSET_REGISTRY[assetCode];
  const trimmed = input.trim();
  const re = new RegExp(`^\\d{1,18}([.,]\\d{1,${decimals}})?$`);
  if (!re.test(trimmed)) {
    throw new RangeError(`invalid_decimal_format_for_${assetCode}`);
  }
  const [whole, frac = ''] = trimmed.replace('.', ',').split(',');
  const atomic = BigInt(whole) * (10n ** BigInt(decimals)) + BigInt(frac.padEnd(decimals, '0'));
  if (atomic <= 0n) {
    throw new RangeError('amount_must_be_positive');
  }
  return atomic;
}

export function formatAtomicAmount(atomicInput, assetCode = 'BRL') {
  if (typeof atomicInput === 'number') {
    if (!Number.isSafeInteger(atomicInput)) {
      throw new TypeError('float_or_unsafe_integer_forbidden');
    }
    atomicInput = BigInt(atomicInput);
  }
  if (typeof atomicInput !== 'bigint' || atomicInput < 0n) {
    throw new TypeError('invalid_atomic_bigint');
  }
  if (!Object.hasOwn(ASSET_REGISTRY, assetCode)) {
    throw new Error(`unsupported_asset:${String(assetCode)}`);
  }
  const meta = ASSET_REGISTRY[assetCode];
  const base = 10n ** BigInt(meta.decimals);
  const whole = atomicInput / base;
  const frac = (atomicInput % base).toString().padStart(meta.decimals, '0');
  const wholeFormatted = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const trimmedFrac = meta.decimals === 2 ? frac : (frac.replace(/0+$/, '') || '00');
  const numStr = `${wholeFormatted},${trimmedFrac}`;
  return meta.prefix ? `${meta.symbol} ${numStr}` : `${numStr} ${meta.symbol}`;
}

export const STATUS_BADGE_MAP = Object.freeze({
  draft: Object.freeze({ label: 'Rascunho demo', tone: 'neutral' }),
  pending: Object.freeze({ label: 'Aguardando', tone: 'warning' }),
  confirming: Object.freeze({ label: 'Confirmando', tone: 'info' }),
  paid: Object.freeze({ label: 'Pago', tone: 'success' }),
  simulated_paid: Object.freeze({ label: 'Pago simulado', tone: 'success' }),
  reconciled: Object.freeze({ label: 'Reconciliado', tone: 'success' }),
  expired: Object.freeze({ label: 'Expirado', tone: 'neutral' }),
  cancelled: Object.freeze({ label: 'Cancelado', tone: 'neutral' }),
  disputed: Object.freeze({ label: 'Em disputa', tone: 'danger' }),
  ambiguous: Object.freeze({ label: 'Em verificação', tone: 'warning' }),
});

export function getStatusBadge(status) {
  return STATUS_BADGE_MAP[status] ?? Object.freeze({ label: 'Desconhecido', tone: 'neutral' });
}

export const FINANCIAL_ACTION_SEPARATION = Object.freeze({
  receber: Object.freeze({
    id: 'receber',
    label: 'Receber',
    intent: 'instant_pos_receive',
    requiresPayerMetadata: false,
    requiresFinancialApproval: false,
    description: 'Recebimento avulso imediato (QR de balcão / PDV)',
  }),
  cobrar: Object.freeze({
    id: 'cobrar',
    label: 'Cobrar',
    intent: 'structured_merchant_charge',
    requiresPayerMetadata: true,
    requiresFinancialApproval: false,
    description: 'Pedido estruturado de cobrança com cliente, vencimento e conciliação',
  }),
  enviar: Object.freeze({
    id: 'enviar',
    label: 'Enviar',
    intent: 'third_party_payout',
    requiresPayerMetadata: false,
    requiresFinancialApproval: true,
    description: 'Pagamento a terceiros/fornecedores com validação de destinatário e aprovação',
  }),
  transferir: Object.freeze({
    id: 'transferir',
    label: 'Transferir',
    intent: 'own_account_settlement',
    requiresPayerMetadata: false,
    requiresFinancialApproval: true,
    description: 'Movimentação entre contas próprias ou liquidação para carteira titular',
  }),
});

export function createActionFlowController({ initialAction = 'receber', financialEnabled = false } = {}) {
  const actions = Object.keys(FINANCIAL_ACTION_SEPARATION);
  let activeAction = actions.includes(initialAction) ? initialAction : 'receber';
  let amountAtomic = null;
  let payerReference = '';

  return {
    getState() {
      const meta = FINANCIAL_ACTION_SEPARATION[activeAction];
      return Object.freeze({
        activeAction,
        meta,
        amountAtomic,
        formattedAmount: amountAtomic !== null ? formatAtomicAmount(amountAtomic, 'BRL') : null,
        payerReference,
        financialEnabled: Boolean(financialEnabled),
        canSubmitReal: Boolean(
          financialEnabled &&
            amountAtomic !== null &&
            (!meta.requiresPayerMetadata || payerReference.trim().length >= 2),
        ),
        aria: Object.freeze({
          role: 'tablist',
          'aria-label': 'Fluxos financeiros',
          activeTabId: `tab-${activeAction}`,
          panelId: `panel-${activeAction}`,
        }),
      });
    },
    selectAction(actionId) {
      if (!actions.includes(actionId)) throw new Error(`invalid_action:${String(actionId)}`);
      activeAction = actionId;
      return this.getState();
    },
    handleKeyDown(key) {
      const idx = actions.indexOf(activeAction);
      if (key === 'ArrowRight') activeAction = actions[(idx + 1) % actions.length];
      else if (key === 'ArrowLeft') activeAction = actions[(idx - 1 + actions.length) % actions.length];
      else if (key === 'Home') activeAction = actions[0];
      else if (key === 'End') activeAction = actions[actions.length - 1];
      return this.getState();
    },
    setAmount(decimalStr) {
      amountAtomic = parseAtomicAmount(decimalStr, 'BRL');
      return this.getState();
    },
    setPayerReference(ref) {
      payerReference = String(ref ?? '').trim().slice(0, 120);
      return this.getState();
    },
  };
}

export function createWalletSelectorController({ initialMode = 'watch_only', addressValidator } = {}) {
  const modes = Object.freeze(['atlaswallet_integrated', 'external_liquid_wallet', 'watch_only']);
  let selectedMode = modes.includes(initialMode) ? initialMode : 'watch_only';
  let externalAddress = '';
  let addressValid = false;

  return {
    getState() {
      return Object.freeze({
        modes,
        selectedMode,
        externalAddress,
        addressValid,
        custodyWarning: 'Nunca introduza seeds ou chaves privadas no navegador.',
        aria: Object.freeze({
          role: 'radiogroup',
          'aria-label': 'Modo de carteira',
          activeOption: selectedMode,
        }),
      });
    },
    selectMode(mode) {
      if (!modes.includes(mode)) throw new Error(`invalid_wallet_mode:${String(mode)}`);
      selectedMode = mode;
      return this.getState();
    },
    setExternalAddress(address) {
      externalAddress = String(address ?? '').trim();
      addressValid = typeof addressValidator === 'function' ? Boolean(addressValidator(externalAddress)) : false;
      return this.getState();
    },
  };
}

export function createConversionController({ feeBps = 200, fixedFeeCents = 99n } = {}) {
  if (!Number.isInteger(feeBps) || feeBps < 0 || feeBps > 10000) {
    throw new RangeError('invalid_fee_bps');
  }
  if (typeof fixedFeeCents !== 'bigint' || fixedFeeCents < 0n) {
    throw new TypeError('fixed_fee_must_be_bigint');
  }
  let direction = 'pix_to_depix';
  let grossCents = null;

  return {
    getState() {
      let feeCents = null;
      let netCents = null;
      if (grossCents !== null) {
        feeCents = (grossCents * BigInt(feeBps)) / 10000n + fixedFeeCents;
        netCents = grossCents > feeCents ? grossCents - feeCents : 0n;
      }
      return Object.freeze({
        direction,
        fromAsset: direction === 'pix_to_depix' ? 'BRL' : 'DEPIX',
        toAsset: direction === 'pix_to_depix' ? 'DEPIX' : 'BRL',
        grossCents,
        feeCents,
        netCents,
        grossFormatted: grossCents !== null ? formatAtomicAmount(grossCents, 'BRL') : null,
        feeFormatted: feeCents !== null ? formatAtomicAmount(feeCents, 'BRL') : null,
        netFormatted: netCents !== null ? formatAtomicAmount(netCents, 'BRL') : null,
        quoteAuthoritative: false,
        aria: Object.freeze({ live: 'polite', atomic: 'true' }),
      });
    },
    swapDirection() {
      direction = direction === 'pix_to_depix' ? 'depix_to_pix' : 'pix_to_depix';
      return this.getState();
    },
    setAmount(decimalStr) {
      grossCents = parseAtomicAmount(decimalStr, 'BRL');
      return this.getState();
    },
  };
}
