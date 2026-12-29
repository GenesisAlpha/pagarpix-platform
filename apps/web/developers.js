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

// ── Authenticated Merchant Developer Center (CSP-safe DOM API) ──
const fmtBrl = (minor) => `R$ ${(Number(minor || 0) / 100).toFixed(2).replace('.', ',')}`;

function makeNode(tag, attrs = {}, children = []) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'className') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k === 'onClick' && typeof v === 'function') n.addEventListener('click', v);
    else n.setAttribute(k, String(v));
  }
  for (const c of children) {
    if (typeof c === 'string') n.appendChild(document.createTextNode(c));
    else if (c) n.appendChild(c);
  }
  return n;
}

function renderDevTable(containerId, headers, rows, emptyText) {
  const el = document.getElementById(containerId);
  if (!el) return;
  if (!rows || rows.length === 0) {
    el.replaceChildren(makeNode('p', { className: 'dev-msg', text: emptyText }));
    return;
  }
  const table = makeNode('table', { className: 'table' }, [
    makeNode('thead', {}, [makeNode('tr', {}, headers.map((h) => makeNode('th', { text: h })))]),
    makeNode('tbody', {}, rows.map((r) => makeNode('tr', {}, r.map((c) => (c instanceof Node ? makeNode('td', {}, [c]) : makeNode('td', { text: c == null ? '—' : String(c) })))))),
  ]);
  el.replaceChildren(table);
}

async function devPost(action, payload) {
  const res = await fetch(`/api/developer?action=${encodeURIComponent(action)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

async function loadDeveloperCenter() {
  const banner = document.getElementById('dev-auth-banner');
  const workspace = document.getElementById('dev-workspace');
  if (!banner || !workspace) return;
  try {
    const res = await fetch('/api/developer?action=summary', { cache: 'no-store', credentials: 'same-origin' });
    if (res.status === 401 || res.status === 403) {
      banner.replaceChildren(
        document.createTextNode('Inicie sessão com o seu Atlas ID aprovado para gerir API keys, webhooks, links, carteiras watch-only e levantamentos. '),
        makeNode('a', { className: 'btn secondary', href: '/acesso/', text: 'Entrar via Atlas ID' }),
      );
      workspace.classList.add('hidden');
      return;
    }
    if (!res.ok) {
      banner.textContent = `Developer Center temporariamente indisponível (HTTP ${res.status}).`;
      return;
    }
    const d = await res.json();
    banner.textContent = `Sessão autenticada · Organização ${d.organizationId} · Papel ${d.role} · Operações monetárias reais: ${d.financialEnabled ? 'ATIVAS' : 'DESATIVADAS (Homologação Segura)'}`;
    workspace.classList.remove('hidden');

    const pol = d.commercialPolicy || {};
    const pr = d.pricingPolicy || {};
    const bal = d.balances || {};
    const pVal = document.getElementById('dev-policy-val');
    const pSub = document.getElementById('dev-policy-sub');
    if (pVal) pVal.textContent = `${pol.commercial_status || 'approved'} · ${pol.profile_tier || 'merchant'}`;
    if (pSub) pSub.textContent = `Min ${fmtBrl(pol.min_charge_flipdepix_minor ?? 1000)} · Novo ${fmtBrl(pol.new_user_max_tx_minor ?? 20000)} · Dia ${fmtBrl(pol.daily_identity_limit_minor ?? 600000)}`;

    const prVal = document.getElementById('dev-pricing-val');
    const prSub = document.getElementById('dev-pricing-sub');
    if (prVal) prVal.textContent = `${(Number(pr.fee_percent_bps ?? 690) / 100).toFixed(2)}% + ${fmtBrl(pr.fee_fixed_minor ?? 0)}`;
    if (prSub) prSub.textContent = `${pr.name || 'Padrão V1'} · Saque ${(Number(pr.withdrawal_fee_percent_bps ?? 0) / 100).toFixed(2)}%`;

    const bVal = document.getElementById('dev-bal-val');
    const bSub = document.getElementById('dev-bal-sub');
    if (bVal) bVal.textContent = `${fmtBrl(bal.availableMinor ?? 0)} disponível`;
    if (bSub) bSub.textContent = `Pendente D+1: ${fmtBrl(bal.pendingReleaseMinor ?? 0)} · Reservado: ${fmtBrl(bal.reservedMinor ?? 0)}`;

    renderDevTable('dev-keys-list', ['Label', 'Tipo', 'Prefixo', 'Ambiente', 'Estado', 'Último Uso', 'Ações'], (d.apiKeys || []).map((k) => {
      const wrap = makeNode('div', { className: 'dev-row' });
      if (k.active) {
        wrap.appendChild(makeNode('button', { type: 'button', className: 'btn secondary', text: 'Rodar', onClick: async () => {
          const r = await devPost('api_key_rotate', { keyId: k.id });
          const box = document.getElementById('dev-key-secret');
          if (box && r.ok && r.data.apiKey) {
            box.textContent = `Nova API Key (copie agora, exibida 1 única vez): ${r.data.apiKey}`;
            box.classList.remove('hidden');
          }
          await loadDeveloperCenter();
        } }));
        wrap.appendChild(makeNode('button', { type: 'button', className: 'btn secondary', text: 'Revogar', onClick: async () => {
          await devPost('api_key_revoke', { keyId: k.id });
          await loadDeveloperCenter();
        } }));
      }
      return [k.label || '—', k.keyType, k.keyPrefix, k.environment, k.active ? 'ativa' : 'revogada', k.lastUsedAt || 'nunca', wrap];
    }), 'Nenhuma API key emitida.');

    renderDevTable('dev-wh-list', ['URL HTTPS', 'Eventos', 'Secret Hint', 'Ativo', 'Ação'], (d.webhooks || []).map((w) => {
      const endpointId = w.referenceId || w.id || '';
      const hint = w.secretHint || w.signingSecretHint || w.signing_secret_hint || '—';
      return [
        w.url, (w.events || []).join(', '), hint, String(w.active),
        endpointId
          ? makeNode('button', { type: 'button', className: 'btn secondary', text: 'Testar evento', onClick: async () => {
              await devPost('webhook_test', { endpointId, eventType: 'webhook.test' });
              await loadDeveloperCenter();
            } })
          : '—',
      ];
    }), 'Nenhum endpoint webhook registado.');

    renderDevTable('dev-wh-deliveries', ['Evento', 'Status', 'Tentativas', 'HTTP / Erro', 'Ação'], (d.webhookDeliveries || []).map((del) => [
      `${del.eventType} (${del.eventId})`, del.status, `${del.attempts}/${del.maxAttempts}`,
      del.lastHttpStatus ? `HTTP ${del.lastHttpStatus}` : (del.lastError || '—'),
      ['failed', 'dead_letter'].includes(del.status)
        ? makeNode('button', { type: 'button', className: 'btn secondary', text: 'Reenviar', onClick: async () => { await devPost('webhook_retry', { deliveryId: del.id }); await loadDeveloperCenter(); } })
        : '—',
    ]), 'Sem entregas de webhook ainda.');

    renderDevTable('dev-links-list', ['Título', 'Modo', 'Valor', 'Estado', 'URL / Slug'], (d.paymentLinks || []).map((l) => [
      l.title, l.mode, fmtBrl(l.amountMinor), l.status || (l.active ? 'active' : 'inactive'), l.url || l.slug || '—',
    ]), 'Nenhum link de pagamento criado.');

    renderDevTable('dev-wallets-list', ['Label', 'Modo', 'Rede', 'Endereço (Watch-Only)', 'Custódia & Saldo'], (d.wallets || []).map((w) => {
      const custodyLabel = w.custodyModel === 'assigned_watch_only'
        ? 'watch-only atribuída (zero chaves privadas · gate de signer obrigatório)'
        : w.confidential
          ? 'watch-only confidencial (saldo nunca exibido como 0)'
          : 'watch-only (zero chaves privadas)';
      return [
        w.label || '—', w.mode || w.walletRole || 'watch_only', w.network || 'liquid', w.addressMasked || w.address || '—', custodyLabel,
      ];
    }), 'Nenhuma carteira Liquid watch-only associada.');

    renderDevTable('dev-wd-list', ['Modo', 'Destino', 'Valor', 'Taxa', 'Status'], (d.withdrawals || []).map((w) => [
      w.mode, `${w.destinationType}: ${w.destinationMasked || w.destinationValue || '—'}`, fmtBrl(w.amountMinor ?? w.requestedMinor ?? 0), fmtBrl(w.feeMinor ?? 0), w.status,
    ]), 'Nenhum pedido de levantamento.');
  } catch {
    banner.textContent = 'Não foi possível contactar o Developer Center.';
  }
}

document.getElementById('dev-quote-btn')?.addEventListener('click', async () => {
  const amt = Number(document.getElementById('dev-quote-amount')?.value || 10000);
  const out = document.getElementById('dev-quote-out');
  const res = await fetch(`/api/developer?action=quote&amountMinor=${encodeURIComponent(amt)}`, { credentials: 'same-origin' });
  const data = await res.json().catch(() => ({}));
  if (out && res.ok && data.breakdown) {
    const b = data.breakdown;
    out.textContent = `Bruto ${fmtBrl(b.grossMinor)} − Tarifa ${fmtBrl(b.commercialFeeMinor)} = Líquido ${fmtBrl(b.clientNetMinor)}`;
  }
});

document.getElementById('dev-key-create')?.addEventListener('click', async () => {
  const label = document.getElementById('dev-key-label')?.value || 'Merchant API Key';
  const environment = document.getElementById('dev-key-env')?.value || 'sandbox';
  const r = await devPost('api_key_create', { label, environment });
  const box = document.getElementById('dev-key-secret');
  if (box) {
    box.textContent = r.ok ? `API Key emitida (guarde agora, nunca mais será exibida): ${r.data.apiKey}` : `Erro (${r.status}): ${r.data.error || 'falha'}`;
    box.classList.remove('hidden');
  }
  await loadDeveloperCenter();
});

document.getElementById('dev-wh-create')?.addEventListener('click', async () => {
  const url = document.getElementById('dev-wh-url')?.value || '';
  const r = await devPost('webhook_create', { url, events: ['charge.created', 'charge.paid', 'charge.expired', 'charge.refunded'] });
  const box = document.getElementById('dev-wh-secret');
  if (box) {
    box.textContent = r.ok ? `Endpoint registado · Signing Secret (guarde agora): ${r.data.signingSecret}` : `Erro (${r.status}): ${r.data.error || 'falha'}`;
    box.classList.remove('hidden');
  }
  await loadDeveloperCenter();
});

document.getElementById('dev-link-create')?.addEventListener('click', async () => {
  const title = document.getElementById('dev-link-title')?.value || 'Link Comercial';
  const amountMinor = Number(document.getElementById('dev-link-amount')?.value || 2500);
  const mode = document.getElementById('dev-link-mode')?.value || 'fixed';
  const r = await devPost('link_create', { title, amountMinor, mode });
  const out = document.getElementById('dev-checkout-out');
  if (out) {
    out.textContent = r.ok ? `Link ${mode} criado com sucesso (${r.data.url || r.data.slug || r.data.referenceId || r.data.id}).` : `Erro (${r.status}): ${r.data.error || 'falha'}`;
    out.classList.remove('hidden');
  }
  await loadDeveloperCenter();
});

document.getElementById('dev-homolog-charge')?.addEventListener('click', async () => {
  const amountMinor = Number(document.getElementById('dev-link-amount')?.value || 2500);
  const description = document.getElementById('dev-link-title')?.value || 'Cobrança Homologação';
  const r = await devPost('homolog_charge', { amountMinor, description });
  const out = document.getElementById('dev-checkout-out');
  if (out) {
    if (r.ok && r.data.checkoutToken) {
      out.replaceChildren(
        document.createTextNode(`Cobrança de homologação criada (${r.data.status}) · Token ${r.data.checkoutToken} · `),
        makeNode('a', { href: `/api/engine?action=checkout&token=${encodeURIComponent(r.data.checkoutToken)}`, target: '_blank', rel: 'noopener noreferrer', text: 'Inspecionar Sessão Checkout ↗' }),
      );
    } else {
      out.textContent = `Cobrança recusada (${r.status}): ${r.data.error || 'erro'}`;
    }
    out.classList.remove('hidden');
  }
});

document.getElementById('dev-wallet-provision')?.addEventListener('click', async () => {
  const label = document.getElementById('dev-wallet-label')?.value || 'Merchant Watch-Only Liquid';
  await devPost('wallet_provision', { label, walletRole: 'merchant' });
  await loadDeveloperCenter();
});

document.getElementById('dev-wd-submit')?.addEventListener('click', async () => {
  const mode = document.getElementById('dev-wd-mode')?.value || 'manual';
  const destinationType = document.getElementById('dev-wd-type')?.value || 'pix';
  const destinationValue = document.getElementById('dev-wd-dest')?.value || '';
  const amountMinor = Number(document.getElementById('dev-wd-amount')?.value || 1000);
  const r = await devPost('withdrawal_create', { mode, destinationType, destinationValue, amountMinor });
  const out = document.getElementById('dev-wd-out');
  if (out) {
    out.textContent = r.ok ? `Pedido de levantamento registado (${r.data.status} · monetaryExecutionEnabled=${r.data.monetaryExecutionEnabled}).` : `Recusado (${r.status}): ${r.data.error || 'erro'}`;
  }
  await loadDeveloperCenter();
});

void loadDeveloperCenter();
