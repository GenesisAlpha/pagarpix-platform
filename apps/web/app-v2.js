import {money,cents,createDraft,visibleStatus,simulateSettlement,cancelDraft,useFixedModel,guide,productLinks} from './app-model.mjs';
import {getBrandTokens} from './shared/tokens.mjs';
import {FINANCIAL_ACTION_SEPARATION,createActionFlowController,createWalletSelectorController,createConversionController} from './shared/headless-controllers.mjs';
import {createVisualEngineRegistry,detectBrowserMotionEnv,attachMagicBentoSpotlight,createSignalOrb} from './shared/visual-adapters.mjs';
import {validateLiquidAddress,createMultichainNetworkRegistry,WalletWatchOnlyPsetClient,ConciergeClient} from './shared/sdk.mjs';
import {CAPABILITY_TIERS,PRODUCT_CAPABILITY_MATRIX,ACCOUNT_SEGMENTS,ORG_ROLES,CONCIERGE_LAYERS,createDemoOrgContext,formatIdentityBadge,formatEngineStatusBadge} from './shared/app-shell.mjs';
import {evaluateFinancialGate} from './shared/bff-guard.mjs';

const brand=document.documentElement.dataset.brand;
const info={
  pagar:{name:'PagarPix',home:'Visão geral',tag:'Negócios e pagamentos',nav:[['inicio','Início','⌂'],['receber','Receber','↙'],['cobrancas','Cobrar','＋'],['enviar','Enviar','→'],['transferir','Transferir','↗'],['links','Links','◎'],['atividade','Atividade','≋'],['negocio','Loja / Negócio','⌘'],['integracoes','Integrações','⟷'],['assistente','Concierge','✦'],['configuracoes','Configurações','⚙']],mobile:['inicio','cobrancas','links','atividade','mais']},
  depix:{name:'DePiX.Center',home:'Visão geral',tag:'Pix, DePiX e Liquid',nav:[['inicio','Início','⌂'],['converter','Converter','⇄'],['receber','Receber','↙'],['cobrancas','Cobrar','＋'],['transferir','Transferir','↗'],['links','Links','◎'],['carteira','Carteira','▤'],['ativos','Ativos','◈'],['transacoes','Transações','≋'],['extrato','Extrato','≡'],['negocio','Loja / Negócio','⌘'],['integracoes','Integrações','⟷'],['assistente','Concierge','✦'],['configuracoes','Configurações','⚙']],mobile:['inicio','converter','cobrancas','carteira','mais']},
  wallet:{name:'AtlasWallet',home:'Minha carteira',tag:'Carteira digital',nav:[['inicio','Carteira','⌂'],['ativos','Ativos','◈'],['receber','Receber','↙'],['enviar','Enviar','↗'],['atividade','Atividade','≋'],['aplicacoes','Aplicações','⌘'],['assistente','Concierge','✦'],['configuracoes','Configurações','⚙']],mobile:['inicio','ativos','receber','atividade','mais']}
}[brand];
if(!info)throw Error('Unknown brand');
document.body.dataset.brand=brand;

const tokens=getBrandTokens(brand);
const visualRegistry=createVisualEngineRegistry();
const multichain=createMultichainNetworkRegistry();
const conciergeSdk=new ConciergeClient({authenticatedTenantId:'demo-org-001'});
const walletSdk=new WalletWatchOnlyPsetClient({authenticatedTenantId:'demo-org-001',network:'liquid-mainnet'});
const actionCtrl=createActionFlowController({initialAction:'receber',financialEnabled:false});
const walletCtrl=createWalletSelectorController({initialMode:'watch_only',addressValidator:a=>validateLiquidAddress(a,'liquid-mainnet')});
const conversionCtrl=createConversionController({feeBps:200,fixedFeeCents:99n});

const FINANCIAL_GATE=evaluateFinancialGate({globalFinancialEnabled:false,allowlistedTenants:['demo-org-001'],tenantId:'demo-org-001',authenticated:true,accessGranted:true});
const root=document.getElementById('app');
const esc=v=>String(v??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
const paths={'⌂':'<path d="m3 10 9-7 9 7v10h-6v-6H9v6H3z"/>','＋':'<path d="M12 5v14M5 12h14"/>','↙':'<path d="M18 6 6 18m9 0H6V9"/>','↗':'<path d="M6 18 18 6M9 6h9v9"/>','→':'<path d="M5 12h14m-6-6 6 6-6 6"/>','◎':'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/>','≋':'<path d="M3 5h18M3 12h18M3 19h18"/>','⟷':'<path d="M3 8h18m-5-5 5 5-5 5M21 16H3m5-5-5 5 5 5"/>','⇄':'<path d="M3 8h18l-4-4m4 12H3l4 4"/>','✦':'<path d="M12 2 9 9l-7 3 7 3 3 7 3-7 7-3-7-3z"/>','⚙':'<circle cx="12" cy="12" r="3"/><path d="m12 2 2 3 4 1 1 4 3 2-3 2-1 4-4 1-2 3-2-3-4-1-1-4-3-2 3-2 1-4 4-1z"/>','▤':'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 9h18m-7 4h7"/>','◈':'<path d="m12 2 10 10-10 10L2 12zM8 12l4-4 4 4-4 4z"/>','≡':'<path d="M5 6h14M5 12h14M5 18h14"/>','⌘':'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>','···':'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'};
const path=p=>'/app/#'+p, sym=s=>'<span class="symbol" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+(paths[s]||paths['···'])+'</svg></span>';
const navFor=id=>info.nav.find(x=>x[0]===id)||[id,'Mais','···'];
const link=(p,label,cl='btn secondary')=>'<a class="'+cl+'" href="'+path(p)+'">'+esc(label)+'</a>';
const logo=()=>'<a class="logo" href="'+path('inicio')+'"><picture><source srcset="/assets/header-logo-pagar.webp" type="image/webp"><img src="/assets/header-logo-pagar.png" alt="" height="32" style="width:auto;height:32px;border-radius:0;flex-shrink:0" decoding="async" loading="eager"></picture>'+esc(info.name)+'</a>';
const navLink=(id,p)=>{const n=navFor(id);return '<a class="navlink" href="'+path(id)+'"'+(id===p?' aria-current="page"':'')+'>'+sym(n[2])+'<span>'+n[1]+'</span></a>'};
const rail=(name,code,active=false)=>'<span class="rail'+(active?' active':'')+'">'+esc(name)+(code?' <span class="currency">'+esc(code)+'</span>':'')+'</span>';
const button=(label,action,cl='btn secondary',id='')=>'<button type="button" class="'+cl+'" data-action="'+esc(action)+'"'+(id?' data-id="'+esc(id)+'"':'')+'>'+esc(label)+'</button>';
const card=(title,content,more='')=>'<section class="card"><div class="cardhead"><h2>'+title+'</h2>'+more+'</div>'+content+'</section>';
const empty=(symbol,title,copy,action='')=>'<div class="empty">'+sym(symbol)+'<strong>'+title+'</strong><p>'+copy+'</p>'+action+'</div>';
const action=(p,s,title,desc)=>'<a class="action" href="'+path(p)+'">'+sym(s)+'<strong>'+title+'</strong><small>'+desc+'</small></a>';

let records=[],chat=[],identity='checking',engineState='checking',installPrompt=null,hiddenBalance=false;
let orgSegment='PARTICULAR',orgRole='owner',darkTheme=false,checkoutBrand='pagarpix',selectedNetwork='liquid',addrCheckMsg='',psetStatusMsg='',liveCapMsg='',liveActivityMsg='',liveLinksMsg='',liveCheckoutMsg='',liveWalletMsg='',engineCaps=null;
const labels={draft:'Rascunho demo',cancelled:'Cancelado',expired:'Expirado',simulated_paid:'Pago simulado'};
const names={collection:'Cobrança',link:'Link',transfer:'Transferência',conversion:'Conversão'};

function orgCtx(){return createDemoOrgContext({brand,segment:orgSegment,role:orgRole});}
function visualSlotInfo(){return visualRegistry.resolveSlot({slot:'hero',...detectBrowserMotionEnv()});}
function row(r){
  const status=visibleStatus(r),lab=labels[status];
  return '<div class="row">'+sym(r.kind==='link'?'◎':r.kind==='transfer'?'↗':r.kind==='conversion'?'⇄':'↙')+'<div class="details"><strong>'+esc(r.title)+'</strong><small>'+names[r.kind]+(r.kind==='link'?' · '+(r.mode==='fixed'?'Fixo':'Temporário'):'')+'</small></div><div class="value"><strong>'+money(r.amount)+'</strong><span class="state '+(status==='simulated_paid'?'ok':'')+'">'+lab+'</span></div>'+button('Ver','preview','btn small',r.id)+'</div>';
}
function recent(kind){
  const rs=records.filter(r=>!kind||r.kind===kind).slice(0,5);
  return rs.length?'<div class="rowlist">'+rs.map(row).join('')+'</div>':empty('≋','Nenhum registro nesta sessão','Os rascunhos e estados simulados aparecerão aqui.');
}
const contactButtons=()=>'<div class="inline sectiongap"><a class="btn secondary" href="https://wa.me/5562994432321?text='+encodeURIComponent('Olá! Gostaria de falar com a equipe '+info.name+'.')+'" target="_blank" rel="noopener noreferrer">WhatsApp · Brasil</a><a class="btn secondary" href="https://wa.me/351927436973?text='+encodeURIComponent('Olá! Gostaria de falar com a equipe '+info.name+'.')+'" target="_blank" rel="noopener noreferrer">WhatsApp · Portugal</a></div>';
const conciergeCard=()=>'<div id="signal-orb-container" class="card concierge bento-card bento-side"></div>';
function balance(){
  const label=brand==='pagar'?'Saldo disponível':brand==='wallet'?'Saldo total':'Saldo de ativos';
  return '<section class="card balance bento-card bento-wide"><div class="balance-top"><span>'+label+'</span>'+rail(brand==='pagar'?'Real brasileiro':brand==='wallet'?'Liquid Network':'Real brasileiro',brand==='wallet'?'MVP 1A':'BRL',brand==='wallet')+'</div><div><strong class="balance-value" id="balance">'+(hiddenBalance?'••••':'—')+'</strong><small>Nenhum saldo financeiro consultado · financialEnabled: false</small></div>'+button(hiddenBalance?'Mostrar saldo':'Ocultar saldo','privacy','btn small secondary')+'</section>';
}
function capabilityStrip(){
  const items=PRODUCT_CAPABILITY_MATRIX[brand]||[];
  return '<section aria-label="Estado de capacidades MVP 1A e MVP 1B"><div class="cap-strip">'+items.map(it=>{
    const meta=CAPABILITY_TIERS[it.tier];
    return '<div class="cap-item bento-card"><div class="cap-top"><strong>'+esc(it.label)+'</strong><span class="state '+esc(meta.tone)+'">'+esc(meta.label)+'</span></div><small>'+esc(it.desc)+'</small></div>';
  }).join('')+'</div></section>';
}
function stats(){
  const count=k=>records.filter(r=>r.kind===k).length;
  return '<div class="stats">'+[['Cobranças',count('collection')],['Links',count('link')],['Confirmações demo',records.filter(r=>r.status==='simulated_paid').length]].map(([t,n])=>'<div class="card stat"><small>'+t+'</small><strong>'+n+'</strong></div>').join('')+'</div>';
}
function actionSeparatorTabs(current){
  if(brand!=='pagar')return '';
  const items=[['receber','Receber'],['cobrancas','Cobrar'],['enviar','Enviar'],['transferir','Transferir']];
  return '<div class="action-tabs" role="tablist" aria-label="Separação de fluxos financeiros">'+items.map(([route,label])=>'<a class="action-tab" role="tab" href="'+path(route)+'" aria-selected="'+String(current===route)+'">'+label+'</a>').join('')+'</div>';
}
function form(kind,receive=false,headingOverride=''){
  const isLink=kind==='link',isTransfer=kind==='transfer',isConv=kind==='conversion';
  const title=headingOverride||(isLink?'Criar modelo de link':isTransfer?'Preparar transferência':isConv?'Simular conversão':receive?'Receber por Pix':'Criar cobrança Pix');
  const choices=isTransfer?['Conta de teste (sem destino real)']:isConv?['Pix → DePiX','DePiX → Pix']:['Venda de produto','Prestação de serviço','Pedido de teste','Recebimento avulso'];
  const conv=isConv?conversionCtrl.getState():null;
  const calcPreview=isConv?'<div class="calc-box" aria-live="polite"><div class="calc-row"><span>Direção ativa</span><strong>'+esc(conv.fromAsset+' → '+conv.toAsset)+'</strong></div><div class="calc-row"><span>Taxa ilustrativa (demo, BigInt)</span><strong>'+(conv.feeFormatted||'R$ 0,99 + 2,00%')+'</strong></div><div class="calc-row"><span>Líquido estimado (não vinculante)</span><strong>'+(conv.netFormatted||'Informe um valor')+'</strong></div><div class="inline">'+button('Inverter direção','swap-conv','btn small secondary')+'</div></div><div class="tracker"><div class="step active"><strong>1. Rascunho</strong><span>Cálculo inteiro BigInt</span></div><div class="step"><strong>2. Liquidação</strong><span>Bloqueada (demo)</span></div><div class="step"><strong>3. Reconciliação</strong><span>Dual webhook + LWK</span></div></div>':'';
  return card(title,'<form class="form" id="draft-form" data-kind="'+kind+'"><div class="inline">'+(isConv?rail('Pix','BRL')+rail('DePiX','Liquid',true):rail('Pix','BRL'))+'</div><label>Valor demonstrativo<div class="amountbox"><span>R$</span><input name="amount" id="amount-input" inputmode="decimal" required maxlength="8" placeholder="0,00" autocomplete="off"></div></label><div class="inline">'+['10','25','50','100'].map(x=>'<button type="button" class="chip" data-amount="'+x+'">R$ '+x+'</button>').join('')+'</div>'+calcPreview+'<label>'+(isConv?'Direção':'Finalidade')+'<select name="title">'+choices.map(x=>'<option>'+x+'</option>').join('')+'</select></label>'+(isLink?'<label>Tipo de link<select name="mode" id="link-mode"><option value="temporary">Temporário · expira</option><option value="fixed">Fixo · modelo reutilizável</option></select></label><label id="expiry">Validade demonstrativa<select name="hours"><option value="1">1 hora</option><option value="24" selected>24 horas</option><option value="168">7 dias</option></select></label>':'')+'<div class="notice">'+(isTransfer?'Apenas um rascunho. Nenhuma conta, chave Pix ou destino será recolhido.':isConv?'Sem cotação, taxa de câmbio ou conversão real.':isLink?'Modelo local: não gera URL pública, QR Code ou código Pix pagável.':'Rascunho local: nenhum código Pix, QR ou cobrança real será gerado.')+'</div><button class="btn primary" type="submit">'+(isConv?'Simular':'Preparar rascunho')+'</button><p class="message" role="status" id="form-msg"></p></form>');
}
function activity(kind){
  const choices=brand!=='wallet'?'<div class="inline"><label for="filter">Filtrar por</label><select id="filter" class="chatinput"><option value="">Todos</option><option value="collection">Cobranças</option><option value="link">Links</option><option value="transfer">Transferências</option><option value="conversion">Conversões</option></select></div>':'';
  const rs=records.filter(r=>!kind||r.kind===kind);
  const liveSync='<div class="inline sectiongap">'+button('Sincronizar atividade (Engine)','sync-activity','btn small secondary')+(brand!=='wallet'?button('Sincronizar links (Engine)','sync-links','btn small secondary'):'')+(brand!=='pagar'?button('Sincronizar carteiras (Engine)','sync-wallets','btn small secondary'):'')+'</div>'+(liveActivityMsg?'<p class="message sectiongap" role="status">'+esc(liveActivityMsg)+'</p>':'')+(liveLinksMsg?'<p class="message sectiongap" role="status">'+esc(liveLinksMsg)+'</p>':'')+(liveWalletMsg?'<p class="message sectiongap" role="status">'+esc(liveWalletMsg)+'</p>':'');
  return card('Atividade da sessão',choices+liveSync+'<div class="rowlist" id="activity-list">'+(rs.length?rs.map(row).join(''):empty('≋','Nenhuma atividade','Nenhum registro real é consultado.'))+'</div>'+(records.length?button('Limpar simulações','clear','btn small ghost'):''));
}
function ecosystemLinks(){
  return '<div class="pathlinks productlinks">'+productLinks().map(item=>'<a href="'+esc(item.url)+'"'+(item.key===brand?' aria-current="page"':'')+'><span>'+sym('⌘')+'</span><span><strong>'+esc(item.name)+'</strong><small>'+esc(item.description)+'</small></span><span class="productarrow">'+(item.key===brand?'Atual':'↗')+'</span></a>').join('')+'</div>';
}
function productPicker(){
  return showModal('Aplicações AtlasCore',ecosystemLinks()+'<p class="sectiongap">Abra qualquer aplicação. A sessão ainda é verificada separadamente por domínio; rascunhos demonstrativos não são partilhados.</p>');
}
function profileCards(){
  const ctx=orgCtx();
  return '<div class="profilelist">'+ACCOUNT_SEGMENTS.map(s=>'<div class="profileitem"><strong>'+esc(s.label)+(ctx.segment===s.id?' · Ativo (demo)':'')+'</strong><p>'+esc(s.copy)+'</p></div>').join('')+'</div><p class="sectiongap">Papel selecionado: <strong>'+esc(ctx.roleLabel)+'</strong>. Perfis, tarifas e limites reais dependem de aprovação no Command Center.</p>';
}
function orgSwitcherCard(){
  const ctx=orgCtx();
  return card('Organização e Papéis (MVP 1)','<div class="form"><label>Segmento<select id="org-segment">'+ACCOUNT_SEGMENTS.map(s=>'<option value="'+s.id+'"'+(ctx.segment===s.id?' selected':'')+'>'+esc(s.label)+'</option>').join('')+'</select></label><label>Papel RBAC<select id="org-role">'+Object.entries(ORG_ROLES).map(([k,v])=>'<option value="'+k+'"'+(ctx.role===k?' selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label></div><div class="notice sectiongap">Contexto demonstrativo: <strong>'+esc(ctx.organizationName)+'</strong> ('+ctx.storesCount+' loja(s) simuladas). Isolamento multi-tenant validado no servidor via <code>tenant_id</code> / RLS.</div>');
}
function merchant(){
  return '<div class="grid columns">'+card('Loja / Negócio','<p>Prepare o seu negócio para receber por Pix, com checkout multi-marca e links na própria aplicação.</p><div class="actiongrid merchant-actions">'+action('cobrancas','＋','Cobrar','Rascunho de cobrança')+action('links','◎','Links','Modelo de pagamento')+action('integracoes','⟷','API e webhooks','Contrato v1.0')+action('assistente','✦','Atendimento','Orientação')+'</div><div class="notice">A ativação de lojas, credenciais e cobranças reais permanece desativada (financialEnabled: false).</div><div class="sectiongap"><a class="btn primary" href="/acesso/">Gerir acesso Atlas ID</a></div>')+orgSwitcherCard()+'</div><div class="sectiongap">'+card('Tipos de conta',profileCards())+'</div>';
}
function walletOptions(){
  const ws=walletCtrl.getState();
  const modeMeta=[
    ['atlaswallet_integrated','AtlasWallet integrada','Carteira sob controlo do utilizador integrada ao ecossistema, sem custódia de seeds no navegador.'],
    ['external_liquid_wallet','Carteira externa','Referência de carteira externa compatível com Liquid Network (Blockstream / hardware signer).'],
    ['watch_only','Watch-only','Acompanhamento seguro somente leitura (sem chave privada e sem envio direto).']
  ];
  return '<div class="grid columns">'+card('Opções de carteira (MVP 1)','<div class="mode-grid" role="radiogroup" aria-label="Modo de carteira">'+modeMeta.map(([id,name,desc])=>'<button type="button" class="mode-item'+(ws.selectedMode===id?' active':'')+'" data-wallet-mode="'+id+'" aria-pressed="'+String(ws.selectedMode===id)+'"><strong>'+name+'</strong><small>'+desc+'</small></button>').join('')+'</div><div class="notice warn sectiongap">'+esc(ws.custodyWarning)+'</div><div class="inline sectiongap"><a class="btn primary" href="https://atlaswallet.org/app/">Explorar AtlasWallet ↗</a>'+link('ativos','Ver redes e ativos')+'</div>')+card('Validação de endereço Liquid (Blech32)','<form class="form" id="liquid-addr-form"><label>Endereço Liquid Mainnet (lq1 / ex1 / VJL / VTp)<input name="liquidAddress" placeholder="lq1qq..." autocomplete="off" spellcheck="false" value="'+esc(ws.externalAddress)+'"></label><button class="btn secondary" type="submit">Validar formato</button><p class="message '+(ws.addressValid?'ok':'')+'" role="status">'+esc(addrCheckMsg)+'</p></form><div class="notice sectiongap">Corrige o bug legado <code>^ql</code>: rejeita prefixos inválidos, testnets em mainnet e qualquer texto suspeito de seed/chave privada.</div>')+'</div>';
}
function multichainPanel(){
  const nets=multichain.listAll();
  return card('Redes suportadas (Liquid MVP 1 + Fase 2 preparada)','<div class="net-grid">'+nets.map(n=>'<div class="net-item'+(n.enabled?' active':'')+'"><strong>'+esc(n.name)+' · '+esc(n.phase)+'</strong><small>'+ (n.enabled?'Ativa no MVP 1 (watch-only + PSET externo)':'Preparada na arquitetura · flag desligada até '+esc(n.phase))+'</small></div>').join('')+'</div><div class="notice sectiongap">Somente a <strong>Liquid Network</strong> está ativa no MVP 1. Bitcoin, Lightning, Ethereum e Solana permanecem com feature flags desligadas.</div>');
}
function checkoutPreviewCard(){
  const titles={pagarpix:'PagarPiX Checkout',depix:'DePiX.Center Checkout',whitelabel:'White-Label Loja Exemplo'};
  return card('Checkout Multi-Brand (neutro · distinto de XPAY)','<div class="inline sectiongap">'+[['pagarpix','PagarPiX'],['depix','DePiX'],['whitelabel','White-Label']].map(([k,v])=>'<button type="button" class="chip" data-checkout-brand="'+k+'" aria-pressed="'+String(checkoutBrand===k)+'">'+v+'</button>').join('')+'</div><div class="checkout-mock sectiongap"><div class="brandline"><strong>'+titles[checkoutBrand]+'</strong><span class="state warn">Sandbox / Demo</span></div><div class="dialog-value">R$ 125,00</div><small class="muted">Pedido #DEMO-1042 · projeção pública mínima (sem id interno, provider ou providerChargeId).</small><div class="notice">QR Code e copia-e-cola reais permanecem desligados até o fecho do Gate MVP 1.</div><form class="form sectiongap" id="checkout-lookup-form"><label>Consultar sessão real (token <code>chk_...</code>)<input name="checkoutToken" placeholder="chk_0000..." autocomplete="off" spellcheck="false"></label><button class="btn secondary" type="submit">Consultar BFF</button><p class="message" role="status">'+esc(liveCheckoutMsg)+'</p></form></div>');
}
function integrations(){
  return '<div class="grid columns">'+card('Merchant Charging API v1.0','<p>Contrato partilhado por PagarPiX e DePiX com credenciais isoladas por loja e outbox transacional de webhooks assinados.</p><div class="sectiongap pathlinks"><a href="https://github.com/AtlasGlobal-Tech/atlascore-docs"><span>Contratos congelados v1.0 (atlascore-docs)</span> ↗</a></div><pre class="code sectiongap">POST /v1/charges\nIdempotency-Key · amountMinor (int)\ncurrency: BRL · brandSlug: pagarpix | depix\n\nGET /v1/checkout-sessions/:token\nProjeção pública neutra (sem providerChargeId)\n\nWebhook Outbox Assinado:\nX-Atlas-Timestamp · X-Atlas-Signature: v1=HMAC-SHA256</pre><div class="notice sectiongap">Contrato de referência. Chaves de merchant ficam exclusivamente no backend.</div>')+checkoutPreviewCard()+'</div>';
}
function settings(){
  const vs=visualSlotInfo();
  const themeBtn=brand==='pagar'?'<div class="inline sectiongap">'+button(darkTheme?'Usar tema claro V0.1 (padrão)':'Ativar tema escuro opcional','theme','btn secondary')+'</div>':'';
  return '<div class="grid columns">'+card('Atlas ID','<p id="identity-detail">'+(identity==='approved'?'Acesso ao produto autorizado. As operações financeiras permanecem desligadas.':identity==='authenticated'?'Identidade autenticada. Autorização ao produto não confirmada.':identity==='checking'?'A verificar sessão...':'Aceda à conta pelo canal oficial. A demonstração permanece disponível sem conta.')+'</p><div class="inline sectiongap"><a class="btn primary" href="/acesso/">Gerir acesso</a>'+button('Verificar sessão','session','btn secondary')+'</div>')+card('Instalar aplicativo (PWA)','<p>Adicione '+info.name+' à tela inicial do telefone ou ao computador.</p><div class="inline sectiongap">'+button('Instalar app','install','btn primary')+'</div><p class="sectiongap">Ícones maskable e safe-areas configurados. No iPhone/iPad, use Safari → Compartilhar → Adicionar à Tela de Início. A versão offline não cacheia dados de conta.</p>')+orgSwitcherCard()+card('Motor Visual & Zero Regressão','<p>Adaptador ativo: <strong>'+esc(vs.activeAdapter)+'</strong> (modo: '+esc(vs.motionPolicy.mode)+').</p><p class="sectiongap">Slots prontos para <code>react-bits</code>, <code>solid-bits</code> e <code>atlas-si-studio</code> com fallback automático para a baseline RC3 e <code>neverObscureCriticalFinanceUI: true</code>.</p>'+themeBtn)+card('Aplicações AtlasCore',ecosystemLinks())+card('Privacidade e segurança','<p>Gate financeiro global: <strong>'+esc(FINANCIAL_GATE.reason)+'</strong>. Não introduza dados pessoais, chaves Pix, seeds, senhas ou credenciais nas simulações.</p>')+'</div>';
}
function assistant(){
  const prompts=brand==='pagar'?['Como receber Pix?','Criar um link de venda','Integrar minha loja via API','Transferir recursos','Atendimento por WhatsApp']:brand==='depix'?['Como converter?','Como receber Pix?','Como gerir minha carteira?','Lojas e API','Instalar aplicativo']:['Como acompanhar ativos?','Instalar aplicativo','Atendimento por WhatsApp'];
  const layersHtml='<div class="layer-grid">'+CONCIERGE_LAYERS.map(l=>'<div class="layer-item'+(l.activeInMvp1?' live':'')+'"><strong>'+esc(l.id.split('_')[0])+'</strong><small>'+esc(l.label)+(l.activeInMvp1?' · MVP 1':' · Bloqueada')+'</small></div>').join('')+'</div>';
  return '<div class="grid columns">'+card('Concierge · 5 Camadas','<p>Assistente local de orientação (L1) e consulta autorizada prevista (L2). Nunca controla seeds ou executa movimentações.</p><div class="sectiongap">'+layersHtml+'</div><div class="chat-feed" id="chat-feed" aria-live="polite"><div class="bubble">Olá! Posso orientar você pelos recursos de '+info.name+'. Como posso ajudar?</div>'+chat.map(x=>'<div class="bubble user">'+esc(x.q)+'</div><div class="bubble">'+esc(x.a.text)+'<a href="'+path(x.a.target)+'">Abrir '+esc(navFor(x.a.target)[1])+' →</a></div>').join('')+'</div><div class="inline">'+prompts.map(x=>'<button type="button" class="chip" data-prompt="'+esc(x)+'">'+esc(x)+'</button>').join('')+'</div><form class="chat-form" id="chat-form"><input class="chatinput" name="question" required maxlength="160" placeholder="Faça uma pergunta sobre a aplicação" aria-label="Pergunta"><button class="btn primary" type="submit">Enviar</button></form>')+card('Atendimento humano (AtlasDesk / WhatsApp)','<p>Encaminhe dúvidas comerciais ou técnicas para a equipe oficial. A automação WhatsApp será ativada após homologação.</p>'+contactButtons()+'<div class="notice sectiongap">Nunca envie senhas, códigos OTP, seeds ou chaves privadas no chat.</div>')+'</div>';
}
function pagar(p){
  const sep=actionSeparatorTabs(p);
  if(p==='inicio')return '<div class="bento">'+balance()+conciergeCard()+'</div><div class="actiongrid">'+action('receber','↙','Receber','Recebimento avulso / PDV')+action('cobrancas','＋','Cobrar','Pedido estruturado')+action('enviar','→','Enviar','Pagamento a terceiros')+action('transferir','↗','Transferir','Entre contas próprias')+'</div>'+capabilityStrip()+stats()+'<div class="grid columns">'+card('Cobranças recentes',recent('collection'),link('cobrancas','Ver cobranças','accesspill'))+card('Links de pagamento',recent('link'),link('links','Ver links','accesspill'))+'</div><div class="sectiongap">'+checkoutPreviewCard()+'</div>';
  if(p==='receber')return sep+'<div class="grid columns">'+form('collection',true,'Receber · QR de balcão / avulso')+card('Recebimentos da sessão',recent('collection'))+'</div>';
  if(p==='cobrancas')return sep+'<div class="grid columns">'+form('collection',false,'Criar cobrança Pix')+card('Cobranças da sessão',recent('collection'))+'</div>';
  if(p==='enviar')return sep+'<div class="grid columns">'+form('transfer',false,'Enviar · Pagamento a terceiros')+card('Envios preparados',recent('transfer'))+'</div>';
  if(p==='transferir')return sep+'<div class="grid columns">'+form('transfer',false,'Transferir · Contas próprias')+card('Transferências preparadas',recent('transfer'))+'</div>';
  if(p==='links')return '<div class="grid columns">'+form('link')+card('Links preparados',recent('link'))+'</div>';
  if(p==='negocio')return merchant();
  if(p==='integracoes')return integrations();
  return activity();
}
function depix(p){
  if(p==='inicio')return '<div class="bento">'+balance()+conciergeCard()+'</div><div class="actiongrid">'+action('converter','⇄','Converter','Pix ↔ DePiX')+action('receber','↙','Receber','Recebimento Pix')+action('cobrancas','＋','Cobrar','Pedido de pagamento')+action('transferir','↗','Transferir','Preparar envio')+action('links','◎','Links','Fixo ou temporário')+action('carteira','▤','Carteira','Integrada ou externa')+action('negocio','⌘','Loja / Negócio','Cobranças e API')+action('ativos','◈','Ativos','Liquid')+'</div>'+capabilityStrip()+walletOptions()+'<div class="grid columns sectiongap">'+form('conversion')+card('Simulações recentes',recent())+'</div>';
  if(p==='converter')return '<div class="grid columns">'+form('conversion')+card('Simulações recentes',recent('conversion'))+'</div>';
  if(p==='receber'||p==='cobrancas')return '<div class="grid columns">'+form('collection',p==='receber')+card('Cobranças da sessão',recent('collection'))+'</div>';
  if(p==='transferir')return '<div class="grid columns">'+form('transfer')+card('Envios preparados',recent('transfer'))+'</div>';
  if(p==='links')return '<div class="grid columns">'+form('link')+card('Links preparados',recent('link'))+'</div>';
  if(p==='carteira')return walletOptions();
  if(p==='ativos')return '<div class="grid columns">'+multichainPanel()+conciergeCard()+'</div>';
  if(p==='negocio')return merchant();
  if(p==='integracoes')return integrations();
  return activity();
}
function wallet(p){
  if(p==='inicio')return '<div class="bento">'+balance()+conciergeCard()+'</div><div class="actiongrid">'+action('receber','↙','Receber','Endereço Liquid')+action('enviar','↗','Enviar','PSET assinatura externa')+action('ativos','◈','Ativos','Liquid + Fase 2')+action('aplicacoes','⌘','Aplicações','Ecossistema')+'</div>'+capabilityStrip()+walletOptions()+'<div class="sectiongap">'+multichainPanel()+'</div>';
  if(p==='receber')return walletOptions()+'<div class="sectiongap">'+card('Receber na Liquid Network','<div class="notice">No MVP 1, o recebimento utiliza modo <strong>watch-only</strong> ou referência pública validada via Blech32. Nenhuma seed ou chave privada é solicitada.</div>')+'</div>';
  if(p==='enviar')return '<div class="grid columns">'+card('Enviar · Intenção PSET (assinatura externa)','<form class="form" id="pset-form"><label>Destino Liquid Mainnet<input name="destination" required placeholder="lq1qq..." autocomplete="off" spellcheck="false"></label><label>Ativo<select name="assetCode"><option value="DEPIX">DePiX</option><option value="LBTC">L-BTC</option><option value="LUSDT">L-USDT</option></select></label><label>Valor (string decimal exata)<input name="amountDecimal" required placeholder="10,00" autocomplete="off"></label><button class="btn primary" type="submit">Preparar intenção PSET (demo)</button><p class="message ok" role="status">'+esc(psetStatusMsg)+'</p></form><div class="notice warn sectiongap">A assinatura ocorre exclusivamente em hardware wallet ou signer nativo separado. O navegador nunca armazena chaves privadas.</div>')+multichainPanel()+'</div>';
  if(p==='ativos')return multichainPanel();
  if(p==='aplicacoes')return card('Aplicações AtlasCore',ecosystemLinks());
  return activity();
}

function panelId(){const p=location.hash.slice(1);return [...info.nav.map(n=>n[0]),'mais','seguranca'].includes(p)?(p==='seguranca'?'configuracoes':p):'inicio'}
const title=p=>p==='inicio'?info.home:p==='mais'?'Mais recursos':navFor(p)[1];
function content(p){
  if(p==='mais')return card('Todas as áreas','<div class="navlist">'+info.nav.map(n=>navLink(n[0],p)).join('')+'</div>');
  if(p==='assistente')return assistant();
  if(p==='configuracoes')return settings();
  return brand==='pagar'?pagar(p):brand==='depix'?depix(p):wallet(p);
}
function render({keepFocus=false}={}){
  if(brand==='pagar')document.body.dataset.theme=darkTheme?'dark':'light';
  const ctx=orgCtx();
  const p=panelId(),nav=info.nav.map(n=>navLink(n[0],p)).join('');
  const mobile=info.mobile.map(id=>{const n=navFor(id),active=id===p||(id==='mais'&&!info.mobile.includes(p));return '<a href="'+path(id)+'"'+(active?' aria-current="page"':'')+'>'+sym(n[2])+'<span>'+n[1]+'</span></a>'}).join('');
  const themeBtn=brand==='pagar'?button(darkTheme?'Claro':'Escuro','theme','btn small secondary'):'';
  root.innerHTML='<div class="shell"><aside class="side">'+logo()+'<div><p class="workspace">'+esc(info.tag)+' · '+esc(ctx.segment)+'</p><nav class="navlist" aria-label="Menu principal">'+nav+'</nav></div><div class="sidebottom"><a href="/acesso/">Gerir Atlas ID ↗</a><a href="/">Site institucional ↗</a><a href="https://atlascore.digital/">AtlasCore ↗</a></div></aside><main class="main"><header class="top"><div class="top-left">'+logo()+'<span class="session" id="session-label">'+esc(formatIdentityBadge(identity,false))+'</span><span class="engine-pill '+(engineState==='ok'?'ok':engineState==='degraded'||engineState==='unreachable'?'warn':'')+'" id="engine-label">'+esc(formatEngineStatusBadge(engineState))+'</span><span class="orgpill">'+esc(ctx.segment)+' · '+esc(ctx.roleLabel)+'</span></div><div class="top-right"><span class="badge flag-off">financialEnabled: false</span>'+themeBtn+button('Apps','products','btn small secondary')+button('Instalar','install','btn small secondary')+'</div></header><div class="heading"><div><h1 tabindex="-1">'+esc(title(p))+'</h1><p>'+(p==='inicio'?esc(info.tag)+' · MVP 1A Provider-first (MVP 1B nativo separado)':p==='assistente'?'Orientação, consulta autorizada e atendimento humano':'Ambiente de validação, sem operações financeiras reais')+'</p></div>'+(brand==='pagar'&&p==='inicio'?link('cobrancas','+ Criar cobrança','btn primary'):'')+'</div>'+content(p)+'<p class="footerline">AtlasCore · MVP 1A Provider-first · Dados não financeiros · <a class="accesspill" href="/acesso/">Atlas ID</a></p></main><nav class="bottom" aria-label="Navegação móvel">'+mobile+'</nav></div>';
  const orbContainer=root.querySelector?.('#signal-orb-container');if(orbContainer){const orb=createSignalOrb({brand});orbContainer.replaceWith(orb.element);}
  document.title=title(p)+' · '+info.name;
  if(keepFocus)root.querySelector('h1')?.focus({preventScroll:true});
}
async function checkSession(){
  try{const r=await fetch('/api/identity?action=me',{cache:'no-store',credentials:'same-origin'});if(!r.ok){identity='none';}else{const data=await r.json();identity=data?.user?.id?(data.accessGranted===true?'approved':'authenticated'):'none'}}catch{identity='none'}
  const el=document.getElementById('session-label');if(el)el.textContent=formatIdentityBadge(identity,false);
  const detail=document.getElementById('identity-detail');if(detail)detail.textContent=identity==='approved'?'Acesso ao produto autorizado. As operações financeiras permanecem desligadas.':identity==='authenticated'?'Identidade autenticada. Autorização ao produto não confirmada.':'Sem sessão confirmada. Aceda pelo canal oficial.';
}
function showModal(modalTitle,html){
  const d=document.createElement('dialog');d.className='dialog';d.innerHTML='<h2>'+modalTitle+'</h2>'+html+'<button class="btn secondary" type="button" data-close>Fechar</button>';document.body.append(d);d.querySelector('[data-close]').addEventListener('click',()=>d.close());d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();return d;
}
function preview(id){
  const r=records.find(x=>x.id===id);if(!r)return;
  const status=visibleStatus(r),payable=['collection','link'].includes(r.kind),isLink=r.kind==='link';
  const d=showModal(payable?'Prévia do checkout demonstrativo':'Rascunho demonstrativo','<p>'+esc(r.title)+'</p><div class="dialog-value">'+money(r.amount)+'</div><div class="inline">'+rail(r.kind==='conversion'?'DePiX':'Pix',r.kind==='conversion'?'Liquid':'BRL')+'<span class="state">'+labels[status]+'</span></div>'+(isLink?'<p class="sectiongap">'+(r.mode==='fixed'?'Modelo fixo reutilizável':'Temporário · expira em '+new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'}).format(r.expiresAt))+'</p>':'')+'<div class="notice sectiongap">Sem QR Code, código copiável, URL de pagamento, carteira ou transferência real. Este registro existe somente nesta sessão.</div>'+(payable&&status==='draft'?(isLink&&r.mode==='fixed'?button('Preparar cobrança demo','use-model','btn primary',id):button('Simular confirmação','settle','btn primary',id)):'')+(status==='draft'?button('Cancelar rascunho','cancel','btn secondary',id):''));
  d.addEventListener('click',e=>{if(e.target.closest('[data-action=settle],[data-action=cancel],[data-action=use-model]'))d.close()});
}
async function install(){
  if(typeof window!=='undefined'&&window.matchMedia?.('(display-mode: standalone)').matches||navigator?.standalone===true){showModal('Aplicativo instalado','<p>Você já está usando a experiência instalada.</p>');return;}
  if(installPrompt){const p=installPrompt;installPrompt=null;try{await p.prompt();await p.userChoice;return}catch{}}
  showModal('Instalar '+info.name,'<p><strong>Android / Chrome / Edge:</strong> abra o menu do navegador e escolha Instalar aplicativo ou Adicionar à tela inicial.</p><p><strong>iPhone / iPad:</strong> no Safari, toque em Compartilhar e Adicionar à Tela de Início.</p>');
}
function ask(q){
  const check=conciergeSdk.sanitizeQuery(q);
  if(check.blocked){
    chat=[...chat,{q:'Mensagem bloqueada por proteção DLP',a:{text:'Nunca envie seeds, chaves privadas ou códigos OTP ao assistente.',target:'configuracoes'}}].slice(-12);
    render();return;
  }
  if(!check.safeText)return;
  const a=guide(brand,check.safeText);
  chat=[...chat,{q:'Pergunta sobre a aplicação',a}].slice(-12);render();const feed=document.getElementById('chat-feed');if(feed)feed.scrollTop=feed.scrollHeight;
}

document.addEventListener('click',e=>{
  const el=e.target.closest('[data-action],[data-amount],[data-prompt],[data-wallet-mode],[data-checkout-brand]');if(!el)return;
  if(el.dataset.amount){
    const i=document.querySelector('[name=amount]');
    if(i){i.value=el.dataset.amount+',00';if(panelId()==='converter'){try{conversionCtrl.setAmount(i.value);render()}catch{}}i.focus()}
    return;
  }
  if(el.dataset.prompt){ask(el.dataset.prompt);return}
  if(el.dataset.walletMode){walletCtrl.selectMode(el.dataset.walletMode);render();return}
  if(el.dataset.checkoutBrand){checkoutBrand=el.dataset.checkoutBrand;render();return}
  const {action,id}=el.dataset;
  if(action==='privacy'){hiddenBalance=!hiddenBalance;render()}
  if(action==='theme'){darkTheme=!darkTheme;render()}
  if(action==='swap-conv'){conversionCtrl.swapDirection();render()}
  if(action==='install')void install();
  if(action==='products')productPicker();
  if(action==='session'){identity='checking';render();void checkSession()}
  if(action==='preview')preview(id);
  if(action==='use-model'){try{const r=useFixedModel(records.find(r=>r.id===id),'demo-'+crypto.randomUUID());records.unshift(r);render();preview(r.id)}catch(error){showModal('Modelo indisponível','<p>'+esc(error.message)+'</p>')}}
  if(action==='settle'||action==='cancel'){try{records=records.map(r=>r.id===id?(action==='settle'?simulateSettlement(r):cancelDraft(r)):r);render()}catch(error){showModal('Ação indisponível','<p>'+esc(error.message)+'</p>')}}
  if(action==='clear'){records=[];render()}
  if(action==='sync-activity')void syncBffList('activity');
  if(action==='sync-links')void syncBffList('links');
  if(action==='sync-wallets')void syncBffList('wallets');
});
document.addEventListener('change',e=>{
  if(e.target.id==='org-segment'){orgSegment=e.target.value;render();return}
  if(e.target.id==='org-role'){orgRole=e.target.value;render();return}
  if(e.target.id==='filter'){
    const rs=records.filter(r=>!e.target.value||r.kind===e.target.value);document.getElementById('activity-list').innerHTML=rs.length?rs.map(row).join(''):empty('≋','Nenhum resultado','Altere o filtro para explorar a sessão.');
  }
  if(e.target.id==='link-mode'){document.getElementById('expiry').hidden=e.target.value==='fixed';}
});
document.addEventListener('submit',e=>{
  if(e.target.id==='chat-form'){e.preventDefault();ask(new FormData(e.target).get('question'));return}
  if(e.target.id==='checkout-lookup-form'){
    e.preventDefault();
    const token=String(new FormData(e.target).get('checkoutToken')||'').trim();
    void lookupCheckout(token);return;
  }
  if(e.target.id==='liquid-addr-form'){
    e.preventDefault();
    const addr=String(new FormData(e.target).get('liquidAddress')||'').trim();
    const st=walletCtrl.setExternalAddress(addr);
    addrCheckMsg=st.addressValid?'Formato Liquid Mainnet válido (watch-only pronto; nenhuma carteira conectada).':'Endereço inválido para Liquid Mainnet (rejeitado pela validação Blech32/Bech32/Base58).';
    render();return;
  }
  if(e.target.id==='pset-form'){
    e.preventDefault();
    const f=new FormData(e.target);
    try{
      const intent=walletSdk.buildUnsignedPsetIntent({tenantId:'demo-org-001',destination:String(f.get('destination')||'').trim(),assetCode:String(f.get('assetCode')||'DEPIX'),amountDecimal:String(f.get('amountDecimal')||'')});
      psetStatusMsg='Intenção PSET preparada ('+intent.assetCode+' · '+intent.amountAtomic+' unidades atómicas). Requer assinatura externa.';
    }catch(err){psetStatusMsg='Recusado: '+err.message;}
    render();return;
  }
  if(e.target.id!=='draft-form')return;e.preventDefault();
  const f=new FormData(e.target),msg=document.getElementById('form-msg');
  try{
    const kind=e.target.dataset.kind;
    if(kind==='conversion'){try{conversionCtrl.setAmount(String(f.get('amount')||''));}catch{}}
    const r=createDraft({kind,amount:cents(f.get('amount')),title:f.get('title'),mode:f.get('mode')||'temporary',hours:Number(f.get('hours')||24),id:'demo-'+crypto.randomUUID()});
    records.unshift(r);render();preview(r.id);
  }catch(err){if(msg)msg.textContent=err.message}
});
addEventListener('hashchange',()=>{render({keepFocus:true});if(typeof scrollTo==='function')scrollTo(0,0)});
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e});
addEventListener('appinstalled',()=>{installPrompt=null});
async function describeBffError(r){
  const d=await r.json().catch(()=>({}));
  const code=d?.error||'engine_unavailable';
  if(r.status===401||code==='unauthenticated')return 'Sessão Atlas ID necessária (HTTP 401).';
  if(r.status===403)return 'Acesso negado pela política de organização/papel ('+code+').';
  if(r.status===501||code==='engine_endpoint_not_available')return 'Endpoint ainda não publicado no Engine (HTTP 501 · sem dados simulados).';
  if(r.status===503||code==='financial_operations_disabled')return 'Operações desativadas ou Engine indisponível ('+code+').';
  return 'Resposta BFF: '+code+' (HTTP '+r.status+').';
}
async function syncBffList(kind){
  const setMsg=msg=>{if(kind==='activity')liveActivityMsg=msg;else if(kind==='links')liveLinksMsg=msg;else liveWalletMsg=msg;};
  setMsg('Consultando /api/engine?action='+kind+'...');render();
  try{
    const r=await fetch('/api/engine?action='+kind,{cache:'no-store',credentials:'same-origin'});
    if(!r.ok){setMsg(await describeBffError(r));}
    else{const d=await r.json().catch(()=>({}));const n=Array.isArray(d?.items)?d.items.length:0;setMsg('Engine respondeu '+n+' registro(s) sanitizado(s).');}
  }catch{setMsg('Falha de rede ao consultar BFF.');}
  render();
}
async function lookupCheckout(token){
  if(!/^chk_[a-f0-9]{64}$/.test(token)){liveCheckoutMsg='Token inválido (esperado chk_ + 64 hex).';render();return;}
  liveCheckoutMsg='Consultando checkout sanitizado...';render();
  try{
    const r=await fetch('/api/engine?action=checkout&token='+encodeURIComponent(token),{cache:'no-store',credentials:'same-origin'});
    if(!r.ok){liveCheckoutMsg=await describeBffError(r);}
    else{const d=await r.json().catch(()=>({}));liveCheckoutMsg='Checkout '+String(d?.status||'pending')+' · '+String(d?.mode||'sandbox')+' · '+(Number.isSafeInteger(d?.amountMinor)?money(d.amountMinor):'valor indisponível')+' (sanitizado).';}
  }catch{liveCheckoutMsg='Falha de rede ao consultar checkout.';}
  render();
}
async function checkEngine(){
  try{
    const [hRes,cRes]=await Promise.all([
      fetch('/api/engine?action=health',{cache:'no-store',credentials:'same-origin'}),
      fetch('/api/engine?action=capabilities',{cache:'no-store',credentials:'same-origin'}),
    ]);
    if(cRes.ok){engineCaps=await cRes.json().catch(()=>null);liveCapMsg=engineCaps?.authzRequired?'Autorização BFF ativa':'';}
    if(hRes.status===403){engineState='preview_origin';}
    else if(!hRes.ok){engineState='unreachable';}
    else{const d=await hRes.json();engineState=d?.status==='ok'?'ok':'degraded';}
  }catch{engineState='unreachable';}
  const el=document.getElementById('engine-label');
  if(el){el.textContent=formatEngineStatusBadge(engineState);el.className='engine-pill '+(engineState==='ok'?'ok':engineState==='degraded'||engineState==='unreachable'?'warn':'');}
}
render();attachMagicBentoSpotlight(root);void checkSession();void checkEngine();
if(typeof navigator!=='undefined'&&'serviceWorker' in navigator)navigator.serviceWorker.register('/app/sw.js',{scope:'/app/'}).catch(()=>{});
