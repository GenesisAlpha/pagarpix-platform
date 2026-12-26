// AtlasCore Developers Portal — CSP-safe external script (no inline handlers)
const reducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

async function copyText(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    await navigator.clipboard.writeText(text);
    return;
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.className = 'sr-copy-buffer';
  document.body.appendChild(area);
  area.select();
  document.execCommand('copy');
  area.remove();
}

document.addEventListener('click', (event) => {
  const btn = event.target?.closest?.('[data-copy-prompt]');
  if (!btn) return;
  const card = btn.closest('.prompt-card');
  const body = card?.querySelector('.prompt-body');
  if (!body) return;
  const original = btn.dataset.originalLabel || btn.textContent;
  btn.dataset.originalLabel = original;
  copyText(body.textContent.trim())
    .then(() => {
      btn.textContent = 'Copiado!';
      btn.setAttribute('data-copied', 'true');
      window.setTimeout(() => {
        btn.textContent = original;
        btn.removeAttribute('data-copied');
      }, 1500);
    })
    .catch(() => {
      btn.textContent = 'Selecione e copie manualmente';
      window.setTimeout(() => {
        btn.textContent = original;
      }, 2000);
    });
});

function syncActiveNav() {
  const hash = window.location.hash || '#visao-geral';
  for (const link of document.querySelectorAll('.navlink')) {
    if (link.getAttribute('href') === hash) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  }
}

function attachSpecularButtons() {
  if (reducedMotion()) return;
  const canHover =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!canHover) return;

  for (const btn of document.querySelectorAll('.specular-btn')) {
    btn.addEventListener(
      'pointermove',
      (e) => {
        const rect = btn.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const x = Math.round(((e.clientX - rect.left) / rect.width) * 100);
        const y = Math.round(((e.clientY - rect.top) / rect.height) * 100);
        btn.style.setProperty('--specular-x', `${x}%`);
        btn.style.setProperty('--specular-y', `${y}%`);
      },
      { passive: true },
    );
    btn.addEventListener('pointerleave', () => {
      btn.style.removeProperty('--specular-x');
      btn.style.removeProperty('--specular-y');
    });
  }
}

window.addEventListener('hashchange', syncActiveNav);
syncActiveNav();
attachSpecularButtons();
