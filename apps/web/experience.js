import { getBrand } from './brand-config.js';
import { parseAmount } from './amount.js';
import { mountHeroMotion } from './motion.js';
const b = getBrand(document.documentElement.dataset.brand);
const root = document.getElementById('root');
const S = {
  arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>', chevron:'<path d="m9 18 6-6-6-6"/>', swap:'<path d="M3 8h17l-4-4m4 12H3l4 4"/>', home:'<path d="m3 10 9-7 9 7v10h-7v-6h-4v6H3z"/>',
  wallet:'<rect x="3" y="5" width="18" height="15" rx="3"/><path d="M3 8h18m-5 5h5m-4 0h.01"/>', layers:'<path d="m12 3 9 5-9 5-9-5 9-5zm-9 9 9 5 9-5M3 16l9 5 9-5"/>', shield:'<path d="m12 3 8 3v6c0 5-3 8-8 10-5-2-8-5-8-10V6l8-3zm-4 9 3 3 5-6"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  bolt:'<path d="m13 2-9 13h7l-1 7 10-13h-7z"/>', list:'<path d="M8 5h13M8 12h13M8 19h13M3 5h.01M3 12h.01M3 19h.01"/>',
  file:'<path d="M6 3h8l4 4v14H6zm8 0v5h4M9 12h6m-6 4h6"/>', settings:'<circle cx="12" cy="12" r="3"/><path d="m10 2-1 3-3 1-3 1 1 4-1 4 3 1 3 1 1 4h4l1-4 3-1 3-1-1-4 1-4-3-1-3-1-1-3z"/>',
  activity:'<path d="M2 12h5l3-8 4 16 3-8h5"/>', qr:'<path d="M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h3v3h-3zm4 4h3v3h-3zm1-4h2v2h-2zm-6 6h2v1h-2z"/>',
  link:'<path d="m10 13 4-4m-6 7-2 2a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0m2 2 2-2a4 4 0 1 1 6 6l-5 5a4 4 0 0 1-6 0" transform="translate(1 -1)"/>',
  chart:'<path d="M4 20v-6m5 6V9m5 11V4m5 16v-9" />', bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>', user:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
  mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>', lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4m-4 4v2"/>',
  eye:'<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.5"/>', clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v6l4 2"/>', 
  coins:'<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v4c0 4 16 4 16 0V6M4 10v4c0 4 16 4 16 0v-4M4 14v4c0 4 16 4 16 0v-4"/>', help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 3l-1 2m0 3h.01"/>',
  menu:'<path d="M3 6h18M3 12h18M3 18h18"/>', close:'<path d="m6 6 12 12M18 6 6 18"/>', check:'<path d="m5 12 4 4 10-10"/>', plus:'<path d="M12 5v14M5 12h14"/>', send:'<path d="M6 18 18 6M8 6h10v10"/>', receive:'<path d="M18 6 6 18m10 0H6V8"/>',
  pix:'<path d="m12 2 5 5-5 5-5-5 5-5zm5 5 5 5-5 5-5-5 5-5zM7 7l5 5-5 5-5-5 5-5zm5 5 5 5-5 5-5-5 5-5z"/>',
  shop:'<path d="M4 10v11h16V10M3 10l2-7h14l2 7m-18 0c0 4 6 4 6 0 0 4 6 4 6 0 0 4 6 4 6 0M9 21v-7h6v7"/>'
};
const icon = (name,cls='') => '<svg class="icon '+cls+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(S[name]||S.help)+'</svg>';
const logo = (where='') => '<a class="brand '+where+'" href="/" aria-label="'+b.name+' início"><span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span class="wordmark"><strong>'+b.brandA+'</strong><span>'+b.brandB+'</span></span></a>';
const button = (text,href,kind='primary',ic='arrow') => '<a class="button '+kind+'" href="'+href+'">'+text+(ic?icon(ic):'')+'</a>';
const demo = '<span class="demo-badge"><i></i> Demonstração</span>';
const art = (kind='hero') => '<div class="art '+kind+'-art" aria-hidden="true"><div class="art-aura"></div><img src="/assets/hero.webp" alt="" width="1448" height="1086" decoding="async" '+(kind==='hero'?'fetchpriority="high"':'loading="lazy"')+'><div class="art-light"></div></div>';
const heading = (text,sub='') => '<div class="section-heading"><h2>'+text+'</h2>'+(sub?'<p>'+sub+'</p>':'')+'</div>';
const linkApp = panel => '/app/#'+panel;
const featureCard = (f,i) => '<a class="feature-card glow-card card-'+i+'" href="'+linkApp(f[3])+'"><span class="feature-icon">'+icon(f[0])+'</span><span class="feature-text"><strong>'+f[1]+'</strong><span>'+f[2]+'</span></span>'+icon('chevron','card-arrow')+'</a>';
const footer = () => '<footer class="footer"><div>'+logo('footer-brand')+'<p>Uma experiência do ecossistema AtlasCore.</p></div><nav aria-label="Ecossistema"><a href="https://atlascore.digital/">AtlasCore</a><a href="https://depix.center/">DePiX.Center</a><a href="https://atlaswallet.org/">AtlasWallet</a><a href="https://pagarpix.org/">PagarPix</a></nav><p>Ambiente demonstrativo. Sem operações financeiras ou cadastro aberto. <a href="/acesso/">Fale com a equipe</a>.</p></footer>';

function landing(){
  return '<div class="public-shell"><header class="site-header">'+logo()+'<button class="icon-button mobile-menu" type="button" aria-label="Abrir menu" aria-expanded="false" data-menu>'+icon('menu')+'</button><nav class="main-nav" aria-label="Navegação principal"><a class="selected" href="/">Início</a><a href="#recursos">Recursos</a><a href="#como-funciona">'+(b.key==='pagar'?'Soluções':'Como funciona')+'</a><a href="#seguranca">Segurança</a></nav><div class="header-actions">'+button('Entrar','/login/','secondary','')+button('Criar conta','/registo/','primary','')+'</div></header><main class="landing-main"><section class="hero"><div class="hero-content"><div class="hero-tag">'+demo+'</div><h1>'+b.title+'</h1><h2>'+b.subtitle+'</h2><p>'+b.intro+'</p><div class="hero-actions">'+button(b.cta,'/registo/')+button(b.key==='pagar'?'Conhecer painel':'Entrar','/'+(b.key==='pagar'?'app':'login')+'/','secondary','')+'</div><a href="/app/" class="subtle-link">Explorar a demonstração '+icon('arrow')+'</a></div>'+art()+'</section><section id="recursos" class="features-grid '+(b.key==='wallet'?'three':'')+'" aria-label="Recursos">'+b.features.map(featureCard).join('')+'</section><section id="como-funciona" class="how-section">'+heading('Uma experiência integrada',b.key==='pagar'?'Organize seu negócio em um único painel.':b.key==='wallet'?'Visualize os recursos da carteira digital.':'Acompanhe cada etapa da sua conversão.')+'<div class="steps">'+(b.key==='depix'?[['swap','Escolha a direção','Pix ou DePiX na rede Liquid.'],['wallet','Informe o valor','Avalie o fluxo demonstrativo.'],['list','Acompanhe','Consulte o histórico e os estados.']]:b.key==='wallet'?[['wallet','Explore a carteira','Veja a estrutura de acompanhamento.'],['layers','Consulte os ativos','Explore a experiência multirrede prevista.'],['grid','Descubra aplicações','Conheça o ecossistema AtlasCore.']]:[['qr','Explore uma cobrança','Veja o formulário de criação demonstrativo.'],['link','Organize os links','Acompanhe a estrutura de links de pagamento.'],['chart','Acompanhe a atividade','Visualize os estados no painel.']]).map((s,i)=>'<article class="glow-card step"><span class="feature-icon">'+icon(s[0])+'</span><h3>'+s[1]+'</h3><p>'+s[2]+'</p></article>').join('')+'</div></section><section id="seguranca" class="security-strip glow-card"><span class="feature-icon">'+icon('shield')+'</span><div><h2>Transparência em cada etapa</h2><p>Esta apresentação não recebe fundos, não consulta saldos reais e não recolhe credenciais. O acesso e as operações serão ativados após a integração autorizada.</p></div>'+button('Ver aplicação','/app/','secondary')+'</section></main>'+footer()+'</div>';
}

const field = (label,type,placeholder,ic) => '<label class="field"><span>'+label+'</span><div class="input-wrap">'+icon(ic)+'<input type="'+type+'" placeholder="'+placeholder+'" disabled autocomplete="off" aria-label="'+label+'">'+(type==='password'?icon('eye'):'')+'</div></label>';
function auth(mode){
  const register=mode==='registo', reset=mode==='recuperar';
  const title=reset?'Recuperar acesso':register?'Crie sua conta':b.authTitle;
  const fields= reset ? field('E-mail','email','Seu e-mail','mail') : (register?field(b.key==='pagar'?'Nome do negócio':'Nome completo','text',b.key==='pagar'?'Nome do negócio':'Seu nome','user'):'')+field('E-mail','email','Seu e-mail','mail')+field('Senha','password','Sua senha','lock')+(register?field('Confirmar senha','password','Confirme sua senha','lock'):'');
  const benefits=b.features.slice(0,3).map(f=>'<div class="auth-benefit">'+icon(f[0])+'<span>'+f[1]+'</span></div>').join('');
  return '<div class="auth-page"><header class="auth-top">'+logo()+'<a class="back-link" href="/">'+icon('chevron','back-icon')+' Voltar ao início</a></header><main class="auth-stage"><div class="auth-illustration">'+art('auth')+'<div class="auth-pitch"><h1>'+ (b.key==='wallet'?'Acesse sua carteira ou crie uma nova conta':b.key==='pagar'?'Seu negócio, em uma nova experiência.':'Pix ↔ DePiX e Liquid') +'</h1><p>'+b.intro+'</p>'+benefits+'</div></div><section class="auth-card glow-card">'+logo('auth-brand')+demo+'<h2>'+title+'</h2><p>'+ (reset?'O serviço de recuperação ainda não está ativo.':b.authIntro)+'</p><div class="auth-tabs" aria-label="Acesso"><a class="'+(!register&&!reset?'active':'')+'" href="/login/">Entrar</a><a class="'+(register?'active':'')+'" href="/registo/">Criar conta</a></div><div class="auth-fields">'+fields+'</div>'+(!register&&!reset?'<div class="auth-options"><span class="muted"><span class="checkbox-look"></span> Lembrar de mim</span><a href="/recuperar/">Esqueci minha senha</a></div>':'')+'<p class="auth-notice">'+icon('lock')+' Acesso em preparação. Não introduza dados reais.</p>'+button('Explorar demonstração','/app/','primary')+'<div class="auth-divider"><span></span> ou <span></span></div>'+button(register?'Já tenho conta':'Criar uma conta',register?'/login/':'/registo/','secondary','')+'<a class="auth-back subtle-link" href="/">Conheça '+b.name+'</a></section></main><div class="auth-foot">Ecossistema AtlasCore · Ambiente demonstrativo</div></div>';
}

function empty(ic,title,detail,action=''){
 return '<div class="empty-state">'+icon(ic)+'<strong>'+title+'</strong><p>'+detail+'</p>'+action+'</div>';
}
function panel(title,ic,content,more=''){
 return '<section class="panel glow-card"><div class="panel-head"><h2>'+icon(ic)+title+'</h2>'+more+'</div>'+content+'</section>';
}
function metric(ic,title){
 return '<article class="metric glow-card"><span class="metric-label">'+icon(ic)+title+'</span><strong>—</strong><span>Sem dados reais</span></article>';
}
function dashboard(panelId){
 const nav = b.nav.map(n=>'<a class="nav-item '+(n[2]===panelId?'active':'')+'" href="'+linkApp(n[2])+'" '+(n[2]===panelId?'aria-current="page"':'')+'>'+icon(n[0])+'<span>'+n[1]+'</span></a>').join('');
 return '<div class="app-shell"><header class="app-header">'+logo()+'<div class="app-header-tools">'+demo+'<button type="button" class="icon-button" data-dialog="Notificações|Nenhuma notificação nesta demonstração." aria-label="Notificações">'+icon('bell')+'</button><button type="button" class="avatar" data-dialog="Conta|A autenticação real ainda não está disponível." aria-label="Conta">'+icon('user')+'</button><button type="button" class="icon-button app-menu" data-app-menu aria-label="Abrir navegação" aria-expanded="false">'+icon('menu')+'</button></div></header><aside class="sidebar"><div class="side-nav">'+nav+'</div><div class="side-bottom"><a class="ecosystem-link" href="https://atlascore.digital/"><span class="core-mark"></span><span>Ecossistema<br><strong>AtlasCore</strong></span>'+icon('chevron')+'</a><a class="return-link" href="/">'+icon('arrow','back-icon')+' Voltar ao início</a></div></aside><main class="app-main"><div class="app-title"><div><h1>'+ (panelId==='inicio'?b.app:(b.nav.find(n=>n[2]===panelId)?.[1]|| (panelId==='seguranca'?'Segurança':b.app)))+'</h1><p>'+b.appDesc+'</p></div>'+(b.key==='wallet'?'<button type="button" class="network-button" data-dialog="Rede|Visualização demonstrativa — nenhum conector de rede ativo.">'+icon('layers')+' Rede: demonstração '+icon('chevron')+'</button>':'')+'</div>'+appContent(panelId)+'<div class="app-disclaimer">'+icon('shield')+' Ambiente demonstrativo · Nenhuma operação financeira, consulta de saldo real ou autenticação ativa.</div></main></div>';
}
function converter() {
 return '<section class="converter panel glow-card"><div class="panel-head"><h2>Converter</h2><span class="small-accent">Pix ↔ DePiX · Liquid</span></div><div class="converter-row"><label class="asset-label">De<span class="asset-select">'+icon('pix')+'<select id="from" aria-label="Ativo de origem"><option value="pix">Pix</option><option value="depix">DePiX · Liquid</option></select>'+icon('chevron')+'</span></label><button class="swap-button" id="swap" type="button" aria-label="Inverter direção">'+icon('swap')+'</button><label class="asset-label">Para<span class="asset-select">'+icon('layers')+'<select id="to" aria-label="Ativo de destino"><option value="depix">DePiX · Liquid</option><option value="pix">Pix</option></select>'+icon('chevron')+'</span></label></div><label class="asset-label amount-label" for="amount">Valor demonstrativo</label><div class="amount-row"><div class="amount-input"><span>R$</span><input id="amount" inputmode="decimal" autocomplete="off" placeholder="Digite o valor" maxlength="10" aria-describedby="conversion-message"></div><div class="quick-amounts">'+['10','25','50','100'].map(n=>'<button type="button" data-amount="'+n+'">R$ '+n+'</button>').join('')+'</div></div><button class="button primary converter-submit" id="simulate" type="button">Simular conversão '+icon('arrow')+'</button><p id="conversion-message" class="simulation-message" role="status">A simulação não gera cotação, QR Code, pagamento ou transferência.</p></section>';
}
function depixContent(p){
 if(p==='inicio'||p==='converter')return converter()+'<h2 class="resource-title">Recursos</h2><div class="app-resources">'+[['swap','Converter','Pix ↔ DePiX','converter'],['wallet','Carteira','Visão da carteira','carteira'],['layers','Ativos','Ativos e redes','ativos'],['clock','Transações','Histórico e status','transacoes']].map(f=>'<a class="app-resource glow-card" href="'+linkApp(f[3])+'">'+icon(f[0])+'<strong>'+f[1]+'</strong><span>'+f[2]+'</span>'+icon('chevron')+'</a>').join('')+'</div>';
 if(p==='transacoes'||p==='extrato') return panel('Histórico de simulações','clock','<div id="history">'+empty('clock','Nenhuma simulação nesta sessão','Simulações locais aparecem aqui. Nenhum dado financeiro é consultado.',button('Simular','/app/#converter','secondary'))+'</div>');
 if(p==='carteira'||p==='ativos')return panel(p==='carteira'?'Carteira':'Ativos','wallet',empty('wallet','Nenhum ativo conectado','Nenhuma carteira foi conectada nesta demonstração.',button('Conhecer AtlasWallet','https://atlaswallet.org/','secondary')));
 return settingsContent(p);
}
const walletActions=[['send','Enviar'],['receive','Receber'],['swap','Trocar'],['link','Conectar']];
function walletContent(p){
 const assets=panel('Ativos','layers',empty('coins','Nenhum ativo adicionado','A conexão de redes e ativos ainda não está ativa.','<button type="button" class="button secondary" data-dialog="Adicionar ativo|A integração de ativos ainda não está disponível.">Adicionar ativo '+icon('plus')+'</button>'),'<a class="small-link" href="/app/#ativos">Gerenciar '+icon('arrow')+'</a>');
 const activity=panel('Atividade','activity',empty('clock','Nenhuma atividade','Suas transações aparecerão aqui após a integração autorizada.'),'<a class="small-link" href="/app/#atividade">Ver tudo '+icon('arrow')+'</a>');
 if(p==='inicio')return '<section class="balance-card glow-card">'+art('balance')+'<div><p>Saldo total '+icon('help')+'</p><strong id="balance-value">—</strong><span>Nenhuma carteira conectada</span></div><button type="button" class="icon-button" data-privacy aria-label="Alternar visibilidade de saldo">'+icon('eye')+'</button></section><div class="wallet-actions">'+walletActions.map((a,i)=>'<button type="button" class="button '+(i===0?'primary':'secondary')+'" data-dialog="'+a[1]+'|A operação exige uma integração de carteira autorizada, ainda indisponível.">'+icon(a[0])+a[1]+'</button>').join('')+'</div><div class="panel-grid">'+assets+activity+'</div>';
 if(p==='ativos')return assets;
 if(p==='atividade')return activity;
 if(p==='aplicacoes')return '<div class="app-resources">'+[['swap','DePiX.Center','Pix e Liquid','https://depix.center/'],['qr','PagarPix','Cobranças PIX','https://pagarpix.org/'],['layers','AtlasCore','Ecossistema','https://atlascore.digital/']].map(f=>'<a class="app-resource glow-card" href="'+f[3]+'">'+icon(f[0])+'<strong>'+f[1]+'</strong><span>'+f[2]+'</span>'+icon('arrow')+'</a>').join('')+'</div>';
 return settingsContent(p);
}
function pagarContent(p){
 const row=(i,t)=>'<div class="sample-row">'+icon(i)+'<span>—</span><span class="status neutral">'+t+'</span></div>';
 const recent=panel('Cobranças recentes','file','<div class="sample-list">'+row('qr','Sem cobrança')+row('qr','Sem cobrança')+row('qr','Sem cobrança')+'</div>','<a class="small-link" href="/app/#cobrancas">Ver todas '+icon('arrow')+'</a>');
 const links=panel('Links de pagamento','link',empty('link','Nenhum link criado','Os links ativos aparecerão neste painel.'),'<a class="small-link" href="/app/#links">Ver todos '+icon('arrow')+'</a>');
 const activity=panel('Atividade','activity',empty('activity','Nenhuma atividade','Sem cobranças ou eventos reais nesta demonstração.'),'<a class="small-link" href="/app/#atividade">Ver atividade '+icon('arrow')+'</a>');
 if(p==='inicio')return '<div class="metrics-grid">'+metric('qr','Cobranças')+metric('link','Links de pagamento')+metric('activity','Atividade')+'</div><div class="dashboard-actions"><button type="button" class="button primary" data-dialog="Nova cobrança demonstrativa|Apenas a apresentação está disponível. Nenhum QR Code ou cobrança real será gerado.">'+icon('plus')+' Nova cobrança</button><button type="button" class="button secondary" data-dialog="Novo link|A produção de links reais depende da habilitação do serviço.">'+icon('link')+' Criar link</button></div><div class="panel-grid">'+recent+links+'</div>'+activity;
 if(p==='cobrancas')return panel('Cobranças','qr',empty('qr','Nenhuma cobrança','A criação de cobrança ainda não está ativa.','<button class="button primary" type="button" data-dialog="Criar cobrança|A criação de cobrança está em preparação. Nenhuma operação financeira será iniciada.">Nova cobrança '+icon('plus')+'</button>'));
 if(p==='links')return links;
 if(p==='atividade')return activity;
 if(p==='integracoes')return panel('Integrações','layers',empty('layers','Integração em preparação','A comunicação autorizada com o AtlasCore Engine será ligada posteriormente.'));
 return settingsContent(p);
}
function settingsContent(p){return panel(p==='seguranca'?'Segurança':'Configurações','shield',empty('shield','Acesso demonstrativo','Nenhuma credencial, endereço, chave privada ou informação financeira é recolhida. Não há conta ativa nesta experiência.',button('Voltar à aplicação','/app/','secondary')))}
function appContent(p){return b.key==='depix'?depixContent(p):b.key==='wallet'?walletContent(p):pagarContent(p)}
let historyRecords=[];
const money=n=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n/100);
function activePanel(){
 const k=location.hash.slice(1);return [...b.nav.map(n=>n[2]),'seguranca'].includes(k)?k:'inicio';
}
function mount(){
 const route=location.pathname.split('/').filter(Boolean)[0]||'';
 document.body.className=b.key+' '+(route==='app'?'app-mode':route?'auth-mode':'landing-mode');
 root.innerHTML=route==='app'?dashboard(activePanel()):['login','registo','recuperar'].includes(route)?auth(route):landing();
 bind(); if(!route)mountHeroMotion(); document.title=(route==='app'?b.app+' — ':route==='login'?'Entrar — ':route==='registo'?'Criar conta — ':'')+b.name;
}
function modal(title,description){
 const d=document.createElement('dialog');d.className='modal'; const header=document.createElement('h2');header.textContent=title;const p=document.createElement('p');p.textContent=description;const close=document.createElement('button');close.className='button primary';close.textContent='Entendi';close.type='button';close.addEventListener('click',()=>d.close());d.append(header,p,close);document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();
}
function bind(){
 document.querySelectorAll('[data-dialog]').forEach(el=>el.addEventListener('click',()=>{const [title,desc]=el.dataset.dialog.split('|');modal(title,desc)}));
 document.querySelectorAll('.glow-card').forEach(card=>{
  // Native spotlight/border interaction inspired by React Bits Magic Bento / SpotlightCard.
  card.addEventListener('pointermove',event=>{const r=card.getBoundingClientRect();card.style.setProperty('--mx',event.clientX-r.left+'px');card.style.setProperty('--my',event.clientY-r.top+'px');card.dataset.hover='true'});
  card.addEventListener('pointerleave',()=>delete card.dataset.hover);
 });
 const menu=document.querySelector('[data-menu]'); if(menu)menu.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(open));document.querySelector('.site-header').classList.toggle('expanded',open)});
 const appMenu=document.querySelector('[data-app-menu]');if(appMenu)appMenu.addEventListener('click',()=>{const open=appMenu.getAttribute('aria-expanded')!=='true';appMenu.setAttribute('aria-expanded',String(open));document.querySelector('.app-shell').classList.toggle('expanded',open)});
 const from=document.querySelector('#from'),to=document.querySelector('#to'),amount=document.querySelector('#amount'),msg=document.querySelector('#conversion-message');
 if(from&&to&&amount){const sync=(a,z)=>{z.value=a.value==='pix'?'depix':'pix'};from.addEventListener('change',()=>sync(from,to));to.addEventListener('change',()=>sync(to,from));document.querySelector('#swap').addEventListener('click',()=>{[from.value,to.value]=[to.value,from.value]});document.querySelectorAll('[data-amount]').forEach(el=>el.addEventListener('click',()=>{amount.value=el.dataset.amount+',00';amount.focus()}));document.querySelector('#simulate').addEventListener('click',()=>{try{const n=parseAmount(amount.value);historyRecords.unshift({n,from:from.value,to:to.value});msg.textContent='Simulação local: '+money(n)+' · '+(from.value==='pix'?'Pix → DePiX':'DePiX → Pix')+'. Nenhuma cotação ou transação real.';msg.className='simulation-message success'}catch(e){msg.textContent=e.message;msg.className='simulation-message error'}})}
 const h=document.querySelector('#history'); if(h&&historyRecords.length){h.innerHTML=historyRecords.map(r=>'<div class="history-row">'+icon('swap')+'<span>'+ (r.from==='pix'?'Pix → DePiX':'DePiX → Pix') +'</span><strong>'+money(r.n)+'</strong><span class="status neutral">Simulação</span></div>').join('')+'<button type="button" class="button secondary" id="clear-history">Limpar histórico local</button>';document.getElementById('clear-history').addEventListener('click',()=>{historyRecords=[];mount()})}
 const privateBtn=document.querySelector('[data-privacy]');if(privateBtn)privateBtn.addEventListener('click',()=>{const x=document.getElementById('balance-value');x.textContent=x.textContent==='—'?'••••••':'—';privateBtn.setAttribute('aria-pressed',String(x.textContent!=='—'))});
}
if(typeof document!=='undefined'&&root){mount();addEventListener('hashchange',()=>{if(location.pathname.startsWith('/app'))mount()});}
