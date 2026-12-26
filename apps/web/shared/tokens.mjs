/**
 * @atlascore/tokens — Brand V0.1 & Core Signature Design Tokens (Shared v1.0)
 * Promoted via AC-EXEC-001. Preserves distinct identities across all 3 products.
 */

export const BRAND_ALIAS_MAP = Object.freeze({
  wallet: 'atlaswallet',
  atlaswallet: 'atlaswallet',
  depix: 'depix',
  pagar: 'pagarpix',
  pagarpix: 'pagarpix',
  core: 'core',
});

export const TYPOGRAPHY = Object.freeze({
  fontFamily: "'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  monoFamily: "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace",
  numericVariant: 'tabular-nums',
  fontSynthesis: 'none',
});

export const CONTRAST_RULES = Object.freeze({
  normalTextMinRatio: 4.5,
  largeTextMinRatio: 3.0,
  financialAmountMinRatio: 7.0,
  focusRingWidthPx: 2,
  minTouchTargetPx: 44,
});

export const BRAND_TOKENS = Object.freeze({
  core: Object.freeze({
    key: 'core',
    displayName: 'AtlasCore',
    themeMode: 'dark',
    palette: Object.freeze({
      bg: '#070c14',
      nav: '#0b1422',
      surface: '#101d31',
      surfaceElevated: '#162842',
      line: '#243a59',
      fg: '#f2f7ff',
      muted: '#a4b8d3',
      accent: '#18d4fa',
      accentSecondary: '#00dfc7',
      accentText: '#031520',
      success: '#30f6ac',
      warning: '#fbbf24',
      danger: '#ff8a80',
    }),
  }),
  atlaswallet: Object.freeze({
    key: 'atlaswallet',
    displayName: 'AtlasWallet',
    themeMode: 'dark',
    palette: Object.freeze({
      bg: '#050d1c',
      nav: '#0d1b2b',
      surface: '#0a1c31',
      surfaceElevated: '#112d49',
      line: '#233b56',
      fg: '#eff5ff',
      muted: '#a8bacf',
      accent: '#18d4fa',
      accentSecondary: '#0645f2',
      accentText: '#041222',
      success: '#30f6ac',
      warning: '#fbbf24',
      danger: '#ff8a80',
    }),
  }),
  depix: Object.freeze({
    key: 'depix',
    displayName: 'DePiX.Center',
    themeMode: 'dark',
    palette: Object.freeze({
      bg: '#061416',
      nav: '#0c2022',
      surface: '#0d2428',
      surfaceElevated: '#102c31',
      line: '#28464b',
      fg: '#f3f7f7',
      muted: '#a2bbc0',
      accent: '#00dfc7',
      accentSecondary: '#008d82',
      accentText: '#001c1b',
      success: '#30f6ac',
      warning: '#fbbf24',
      danger: '#ffc7a5',
    }),
  }),
  pagarpix: Object.freeze({
    key: 'pagarpix',
    displayName: 'PagarPiX',
    themeMode: 'light-enterprise', // Restores Brand V0.1 Light/Linen Enterprise workspace
    palette: Object.freeze({
      bg: '#f4f7f6',
      nav: '#0d1f18',
      navFg: '#f3f8f4',
      surface: '#ffffff',
      surfaceElevated: '#edf2ef',
      line: '#d3ded7',
      fg: '#12241c',
      muted: '#485d53',
      accent: '#047857',
      accentSecondary: '#18ec98',
      accentText: '#ffffff',
      success: '#047857',
      warning: '#b45309',
      danger: '#b91c1c',
    }),
    darkPalette: Object.freeze({
      bg: '#071714',
      nav: '#0e1b17',
      navFg: '#eff8f3',
      surface: '#102b24',
      surfaceElevated: '#17392e',
      line: '#36554a',
      fg: '#eff8f3',
      muted: '#b2c6bd',
      accent: '#30f6ac',
      accentSecondary: '#08b874',
      accentText: '#00190f',
      success: '#30f6ac',
      warning: '#fbbf24',
      danger: '#ffc7a5',
    }),
  }),
});

export function resolveBrandKey(key) {
  const mapped = BRAND_ALIAS_MAP[String(key ?? '')];
  if (!mapped) throw new Error(`unknown_brand_tokens:${String(key)}`);
  return mapped;
}

export function getBrandTokens(brandKey) {
  return BRAND_TOKENS[resolveBrandKey(brandKey)];
}

export function buildCssVariables(brandKey, { dark = false } = {}) {
  const tokens = getBrandTokens(brandKey);
  const p = dark && tokens.darkPalette ? tokens.darkPalette : tokens.palette;
  const scheme = dark || tokens.themeMode === 'dark' ? 'dark' : 'light';
  return [
    `:root[data-brand="${tokens.key}"] {`,
    `  color-scheme: ${scheme};`,
    `  --ac-font-sans: ${TYPOGRAPHY.fontFamily};`,
    `  --ac-font-mono: ${TYPOGRAPHY.monoFamily};`,
    `  --ac-bg: ${p.bg};`,
    `  --ac-nav: ${p.nav};`,
    `  --ac-nav-fg: ${p.navFg ?? p.fg};`,
    `  --ac-surface: ${p.surface};`,
    `  --ac-surface-elevated: ${p.surfaceElevated};`,
    `  --ac-line: ${p.line};`,
    `  --ac-fg: ${p.fg};`,
    `  --ac-muted: ${p.muted};`,
    `  --ac-accent: ${p.accent};`,
    `  --ac-accent-2: ${p.accentSecondary};`,
    `  --ac-accent-text: ${p.accentText};`,
    `  --ac-success: ${p.success};`,
    `  --ac-warning: ${p.warning};`,
    `  --ac-danger: ${p.danger};`,
    `}`,
  ].join('\n');
}
