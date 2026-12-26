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

/**
 * Signal Orb — Concierge IA ao vivo (substitui card estático).
 * Estados: idle, listening, thinking, responding, dlp-blocked.
 * CSP-safe: CSS/JS inline, sem CDN, sem unsafe-inline.
 * Pausa quando document.hidden ou prefers-reduced-motion.
 * Animação orgânica e fluida inspirada em react-bits signal-orb.
 */
export function createSignalOrb({ brand = 'wallet', onStateChange } = {}) {
  const brandColors = {
    wallet: { idle: '#18d4fa', listening: '#0645f2', thinking: '#7dd3fc', responding: '#18d4fa', blocked: '#ff8a80' },
    depix: { idle: '#00dfc7', listening: '#008d82', thinking: '#67e8e9', responding: '#00dfc7', blocked: '#ffc7a5' },
    pagar: { idle: '#18ec98', listening: '#047857', thinking: '#34d399', responding: '#18ec98', blocked: '#ffc7a5' },
  };
  const colors = brandColors[brand] || brandColors.wallet;

  const orb = document.createElement('div');
  orb.className = 'signal-orb';
  orb.setAttribute('aria-label', 'Concierge IA');
  orb.setAttribute('role', 'status');
  orb.innerHTML = `
    <div class="orb-core"></div>
    <div class="orb-glow"></div>
    <div class="orb-ring-inner"></div>
    <div class="orb-ring-outer"></div>
    <div class="orb-particles"></div>
    <div class="orb-label">Concierge IA</div>
  `;

  let state = 'idle';
  let animationFrame = null;
  const startTime = performance.now();

  const setState = (newState) => {
    if (newState === state) return;
    state = newState;
    orb.dataset.state = state;
    orb.setAttribute('aria-label', `Concierge IA · ${stateLabel(state)}`);
    if (onStateChange) onStateChange(state);
  };

  const stateLabel = (s) => ({ idle: 'ocioso', listening: 'ouvindo', thinking: 'processando', responding: 'respondendo', blocked: 'bloqueado' }[s] || s);

  const render = (t) => {
    if (document.hidden) { animationFrame = null; return; }
    const elapsed = (t - startTime) / 1000;
    const core = orb.querySelector('.orb-core');
    const glow = orb.querySelector('.orb-glow');
    const ringInner = orb.querySelector('.orb-ring-inner');
    const ringOuter = orb.querySelector('.orb-ring-outer');
    const particles = orb.querySelector('.orb-particles');

    const c = Math.cos(elapsed * 2);
    const s = Math.sin(elapsed * 2);

    switch (state) {
      case 'idle': {
        const pulse = 0.6 + Math.sin(elapsed * 1.5) * 0.2;
        core.style.opacity = pulse;
        core.style.boxShadow = `0 0 ${16 + Math.sin(elapsed) * 8}px ${colors.idle}`;
        glow.style.opacity = 0.3 + Math.sin(elapsed * 0.8) * 0.2;
        glow.style.boxShadow = `0 0 ${40 + Math.sin(elapsed * 1.2) * 20}px ${colors.idle}`;
        ringInner.style.opacity = 0.3;
        ringInner.style.transform = `scale(${1 + Math.sin(elapsed * 0.5) * 0.05})`;
        ringOuter.style.opacity = 0.2;
        ringOuter.style.transform = `scale(${1 + Math.sin(elapsed * 0.3) * 0.08})`;
        particles.style.opacity = 0.3;
        break;
      }
      case 'listening': {
        const pulse = 0.7 + Math.sin(elapsed * 3) * 0.3;
        core.style.opacity = pulse;
        core.style.boxShadow = `0 0 ${20 + Math.sin(elapsed * 2) * 10}px ${colors.listening}, 0 0 ${40 + Math.sin(elapsed * 2) * 20}px ${colors.listening}`;
        glow.style.opacity = 0.5;
        glow.style.boxShadow = `0 0 ${60 + Math.sin(elapsed * 2.5) * 30}px ${colors.listening}`;
        ringInner.style.opacity = 0.8;
        ringInner.style.transform = `scale(${1 + Math.sin(elapsed * 4) * 0.15})`;
        ringOuter.style.opacity = 0.6;
        ringOuter.style.transform = `scale(${1 + Math.sin(elapsed * 3) * 0.2})`;
        particles.style.opacity = 0.7;
        break;
      }
      case 'thinking': {
        const rotate = elapsed * 40;
        core.style.opacity = 0.8;
        core.style.boxShadow = `0 0 25px ${colors.thinking}`;
        glow.style.opacity = 0.4;
        glow.style.boxShadow = `0 0 50px ${colors.thinking}`;
        ringInner.style.opacity = 1;
        ringInner.style.transform = `rotate(${rotate}deg) scale(1.1)`;
        ringOuter.style.opacity = 0.5;
        ringOuter.style.transform = `rotate(${-rotate * 0.5}deg) scale(1.05)`;
        particles.style.opacity = 0.5;
        break;
      }
      case 'responding': {
        const pulse = 0.7 + Math.sin(elapsed * 2.5) * 0.2;
        core.style.opacity = pulse;
        core.style.boxShadow = `0 0 ${30 + Math.sin(elapsed * 2) * 10}px ${colors.responding}`;
        glow.style.opacity = 0.6;
        glow.style.boxShadow = `0 0 ${70 + Math.sin(elapsed * 1.5) * 30}px ${colors.responding}`;
        ringInner.style.opacity = 0.9;
        ringInner.style.transform = `scale(${1 + Math.sin(elapsed * 3) * 0.1})`;
        ringOuter.style.opacity = 0.7;
        ringOuter.style.transform = `scale(${1 + Math.sin(elapsed * 2) * 0.15})`;
        particles.style.opacity = 0.6;
        break;
      }
      case 'dlp-blocked': {
        core.style.opacity = 0.6;
        core.style.boxShadow = `0 0 20px ${colors.blocked}`;
        glow.style.opacity = 0.2;
        glow.style.boxShadow = `0 0 30px ${colors.blocked}`;
        ringInner.style.opacity = 0.4;
        ringInner.style.transform = 'scale(1)';
        ringOuter.style.opacity = 0.3;
        ringOuter.style.transform = 'scale(1)';
        particles.style.opacity = 0.2;
        break;
      }
    }
    animationFrame = requestAnimationFrame(render);
  };

  const start = () => {
    if (!document.hidden) animationFrame = requestAnimationFrame(render);
  };
  const stop = () => { if (animationFrame) cancelAnimationFrame(animationFrame); animationFrame = null; };

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop(); else start();
  });
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  reduced.addEventListener('change', () => {
    if (reduced.matches) stop(); else start();
  });

  start();

  return Object.freeze({
    element: orb,
    setState,
    state: () => state,
    destroy: () => { stop(); document.removeEventListener('visibilitychange', () => {}); reduced.removeEventListener('change', () => {}); orb.remove(); },
  });
}

/**
 * Specular Button — CTA com highlight especular metálico seguindo o ponteiro.
 * CSP-safe: CSS/JS inline, sem CDN, sem unsafe-inline.
 * Fallback estático em touch/reduced-motion.
 */
export function createSpecularButton({ label, onClick, variant = 'primary', disabled = false } = {}) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `btn specular-btn ${variant}`;
  btn.disabled = disabled;
  btn.textContent = label;
  if (onClick) btn.addEventListener('click', onClick);

  const handleMove = (e) => {
    if (disabled || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = btn.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    btn.style.setProperty('--specular-x', `${x}%`);
    btn.style.setProperty('--specular-y', `${y}%`);
  };

  btn.addEventListener('pointermove', handleMove, { passive: true });
  btn.addEventListener('mouseleave', () => {
    btn.style.removeProperty('--specular-x');
    btn.style.removeProperty('--specular-y');
  });

  return Object.freeze({
    element: btn,
    setDisabled: (d) => { btn.disabled = d; disabled = d; },
    destroy: () => { btn.removeEventListener('pointermove', handleMove); btn.remove(); },
  });
}

/**
 * Activity Ribbon — linha de atividade recente com tabular-nums e alto contraste.
 * CSP-safe: CSS/JS inline, sem CDN.
 */
export function createActivityRibbon({ items = [], title = 'Atividade recente' } = {}) {
  const container = document.createElement('div');
  container.className = 'activity-ribbon';
  container.innerHTML = `
    <div class="ribbon-header"><h3>${title}</h3></div>
    <div class="ribbon-list">${items.map(it => `
      <div class="ribbon-item">
        <span class="ribbon-time">${it.time || ''}</span>
        <span class="ribbon-symbol">${it.symbol || '≋'}</span>
        <span class="ribbon-title">${it.title || ''}</span>
        <span class="ribbon-value">${it.value || ''}</span>
        <span class="ribbon-state ${it.state || ''}">${it.stateLabel || ''}</span>
      </div>
    `).join('')}</div>
  `;

  return Object.freeze({
    element: container,
    updateItems: (newItems) => {
      container.querySelector('.ribbon-list').innerHTML = newItems.map(it => `
        <div class="ribbon-item">
          <span class="ribbon-time">${it.time || ''}</span>
          <span class="ribbon-symbol">${it.symbol || '≋'}</span>
          <span class="ribbon-title">${it.title || ''}</span>
          <span class="ribbon-value">${it.value || ''}</span>
          <span class="ribbon-state ${it.state || ''}">${it.stateLabel || ''}</span>
        </div>
      `).join('');
    },
    destroy: () => container.remove(),
  });
}

/**
 * Pixel Card — card de destaque para Magic Bento (não usar em valores financeiros).
 * CSP-safe: CSS/JS inline, sem CDN.
 */
export function createPixelCard({ title, subtitle, icon = '⌘', onClick } = {}) {
  const card = document.createElement('div');
  card.className = 'pixel-card';
  card.innerHTML = `
    <div class="pixel-icon">${icon}</div>
    <div class="pixel-content">
      <div class="pixel-title">${title}</div>
      <div class="pixel-subtitle">${subtitle || ''}</div>
    </div>
  `;
  if (onClick) card.addEventListener('click', onClick);
  card.style.cursor = onClick ? 'pointer' : 'default';

  return Object.freeze({
    element: card,
    destroy: () => card.remove(),
  });
}
