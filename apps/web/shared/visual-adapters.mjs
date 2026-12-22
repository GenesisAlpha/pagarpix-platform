/**
 * @atlascore/motion/visual-adapters — Layer 5 Creative Visual Engine Adapter Registry v1.1.0.
 * Preserves `atlas-rc3-baseline` as default active engine and provides plug-in slots for
 * React Bits, Solid Bits, Magic Bento spotlight, and Atlas-SI Studio with automatic fallback.
 */

export const RC3_VERSION = '0.1.0-rc.3';
export const VISUAL_SLOTS = Object.freeze(['hero', 'background', 'cardFx', 'logoMotion']);
export const DEFAULT_ADAPTER_ID = 'atlas-rc3-baseline';

export function resolveMotionPolicy({
  prefersReducedMotion = false,
  saveData = false,
  documentHidden = false,
  inViewport = true,
} = {}) {
  const allowAmbient = !prefersReducedMotion && !saveData && !documentHidden && inViewport;
  return Object.freeze({
    version: RC3_VERSION,
    mode: prefersReducedMotion ? 'reduced' : allowAmbient ? 'full-rc3' : 'poster-fallback',
    playTubesVideo: allowAmbient,
    playParticles: !prefersReducedMotion && !documentHidden && inViewport,
    microinteractionsDurationMultiplier: prefersReducedMotion ? 0 : 1,
    fallbackAssetKind: 'static-poster',
  });
}

const BUILTIN_ADAPTERS = Object.freeze({
  'atlas-rc3-baseline': Object.freeze({
    id: 'atlas-rc3-baseline',
    source: 'AtlasGlobal-Tech/atlascore-communications',
    version: RC3_VERSION,
    supportedSlots: VISUAL_SLOTS,
    requiresWebGL: false,
    neverObscureCriticalFinanceUI: true,
    preservesOfficialBrandAssets: true,
  }),
  'react-bits': Object.freeze({
    id: 'react-bits',
    source: 'sergiomonteiro-atlas/react-bits',
    version: 'magic-bento-v1.1',
    supportedSlots: Object.freeze(['cardFx', 'background', 'logoMotion']),
    requiresWebGL: false,
    neverObscureCriticalFinanceUI: true,
    preservesOfficialBrandAssets: true,
  }),
  'solid-bits': Object.freeze({
    id: 'solid-bits',
    source: 'solid-bits',
    version: 'plugin-contract-v1',
    supportedSlots: Object.freeze(['cardFx', 'background']),
    requiresWebGL: false,
    neverObscureCriticalFinanceUI: true,
    preservesOfficialBrandAssets: true,
  }),
  'atlas-si-studio': Object.freeze({
    id: 'atlas-si-studio',
    source: 'atlas-si.com/studio',
    version: 'plugin-contract-v1',
    supportedSlots: Object.freeze(['hero', 'background', 'logoMotion']),
    requiresWebGL: true,
    neverObscureCriticalFinanceUI: true,
    preservesOfficialBrandAssets: true,
  }),
});

export function createVisualEngineRegistry(customAdapters = {}) {
  const registry = new Map(Object.entries(BUILTIN_ADAPTERS));

  for (const [id, adapter] of Object.entries(customAdapters)) {
    if (!adapter || adapter.neverObscureCriticalFinanceUI !== true) {
      throw new Error(`adapter_must_enforce_neverObscureCriticalFinanceUI:${id}`);
    }
    registry.set(id, Object.freeze({ ...adapter, id }));
  }

  return Object.freeze({
    listAdapters: () => Object.freeze([...registry.values()]),
    hasAdapter: id => registry.has(id),
    resolveSlot({
      slot,
      preferredAdapter = DEFAULT_ADAPTER_ID,
      prefersReducedMotion = false,
      saveData = false,
      lowEndGpu = false,
      documentHidden = false,
      inViewport = true,
    } = {}) {
      if (!VISUAL_SLOTS.includes(slot)) {
        throw new Error(`invalid_visual_slot:${String(slot)}`);
      }
      const motionPolicy = resolveMotionPolicy({ prefersReducedMotion, saveData, documentHidden, inViewport });
      const requested = registry.get(preferredAdapter);
      const mustFallback =
        !requested ||
        !requested.supportedSlots.includes(slot) ||
        prefersReducedMotion ||
        saveData ||
        lowEndGpu;

      const active = mustFallback ? registry.get(DEFAULT_ADAPTER_ID) : requested;
      const fallbackReason = !requested
        ? 'unregistered_adapter'
        : !requested.supportedSlots.includes(slot)
          ? 'slot_unsupported_by_adapter'
          : prefersReducedMotion
            ? 'prefers_reduced_motion'
            : saveData
              ? 'save_data'
              : lowEndGpu
                ? 'low_end_gpu'
                : null;

      return Object.freeze({
        slot,
        requestedAdapter: preferredAdapter,
        activeAdapter: active.id,
        fallbackApplied: Boolean(fallbackReason),
        fallbackReason,
        neverObscureCriticalFinanceUI: true,
        motionPolicy,
        adapterMeta: active,
      });
    },
  });
}

export function detectBrowserMotionEnv() {
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saveData = typeof navigator !== 'undefined' && navigator?.connection?.saveData === true;
  const lowEndGpu = typeof navigator !== 'undefined' && typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 2;
  const hidden = typeof document !== 'undefined' && document.hidden === true;
  return { prefersReducedMotion: reduced, saveData, lowEndGpu, documentHidden: hidden, inViewport: true };
}

/**
 * Lightweight Magic Bento spotlight (React Bits pattern), CSP-safe ('self' only).
 * Automatically disabled under prefers-reduced-motion, saveData, or non-hover pointers.
 */
export function attachMagicBentoSpotlight(rootEl, env = detectBrowserMotionEnv()) {
  if (!rootEl || typeof rootEl.addEventListener !== 'function') return () => {};
  const canHover = typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (env.prefersReducedMotion || env.saveData || !canHover) return () => {};

  const onMove = e => {
    const card = e.target?.closest?.('.bento-card');
    if (!card || !rootEl.contains(card)) return;
    const rect = card.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    card.style.setProperty('--spot-x', `${Math.round(((e.clientX - rect.left) / rect.width) * 100)}%`);
    card.style.setProperty('--spot-y', `${Math.round(((e.clientY - rect.top) / rect.height) * 100)}%`);
  };
  rootEl.addEventListener('pointermove', onMove, { passive: true });
  return () => rootEl.removeEventListener('pointermove', onMove);
}
