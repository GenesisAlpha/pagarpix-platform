import {money,cents,createDraft,visibleStatus,simulateSettlement,cancelDraft,useFixedModel,guide,productLinks} from './app-model.mjs';
const brand=document.documentElement.dataset.brand;
const info={
  pagar:{name:'PagarPix',home:'Visão geral',tag:'Negócios e pagamentos',nav:[['inicio','Início','⌂'],['cobrancas','Cobrar','＋'],['receber','Receber','↙'],['transferir','Transferir','↗'],['links','Links','↗'],['atividade','Atividade','≋'],['negocio','Loja / Negócio','⌘'],['integracoes','Integrações','⟷'],['assistente','Concierge','✦'],['configuracoes','Configurações','⚙']],mobile:['inicio','cobrancas','links','atividade','mais']},
  depix:{name:'DePiX.Center',home:'Visão geral',tag:'Pix, DePiX e Liquid',nav:[['inicio','Início','⌂'],['converter','Converter','⇄'],['receber','Receber','↙'],['cobrancas','Cobrar','＋'],['transferir','Transferir','↗'],['links','Links','↗'],['carteira','Carteira','▤'],['ativos','Ativos','◈'],['transacoes','Transações','≋'],['extrato','Extrato','≡'],['negocio','Loja / Negócio','⌘'],['integracoes','Integrações','⟷'],['assistente','Concierge','✦'],['configuracoes','Configurações','⚙']],mobile:['inicio','converter','cobrancas','carteira','mais']},
  wallet:{name:'AtlasWallet',home:'Minha carteira',tag:'Carteira digital',nav:[['inicio','Carteira','⌂'],['ativos','Ativos','◈'],['receber','Receber','↙'],['enviar','Enviar','↗'],['atividade','Atividade','≋'],['aplicacoes','Aplicações','⌘'],['assistente','Concierge','✦'],['configuracoes','Configurações','⚙']],mobile:['inicio','ativos','receber','atividade','mais']}
}[brand];
if(!info)throw Error('Unknown brand');
document.body.dataset.brand=brand;
const root=document.getElementById('app');
const esc=v=>String(v??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
const paths={'⌂':'<path d="m3 10 9-7 9 7v10h-6v-6H9v6H3z"/>','＋':'<path d="M12 5v14M5 12h14"/>','↙':'<path d="M18 6 6 18m9 0H6V9"/>','↗':'<path d="M6 18 18 6M9 6h9v9"/>','≋':'<path d="M3 5h18M3 12h18M3 19h18"/>','⟷':'<path d="M3 8h18m-5-5 5 5-5 5M21 16H3m5-5-5 5 5 5"/>','⇄':'<path d="M3 8h18l-4-4m4 12H3l4 4"/>','✦':'<path d="M12 2 9 9l-7 3 7 3 3 7 3-7 7-3-7-3z"/>','⚙':'<circle cx="12" cy="12" r="3"/><path d="m12 2 2 3 4 1 1 4 3 2-3 2-1 4-4 1-2 3-2-3-4-1-1-4-3-2 3-2 1-4 4-1z"/>','▤':'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 9h18m-7 4h7"/>','◈':'<path d="m12 2 10 10-10 10L2 12zM8 12l4-4 4 4-4 4z"/>','≡':'<path d="M5 6h14M5 12h14M5 18h14"/>','⌘':'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>','···':'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'};
const path=p=>'/app/#'+p, sym=s=>'<span class="symbol" aria-hidden="true"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+(paths[s]||paths['···'])+'</svg></span>';
const navFor=id=>info.nav.find(x=>x[0]===id)||[id,'Mais','···'];
const link=(p,label,cl='btn secondary')=>'<a class="'+cl+'" href="'+path(p)+'">'+esc(label)+'</a>';
const logo=()=>'<a class="logo" href="'+path('inicio')+'"><img src="/assets/icon.svg" alt="" width="42" height="42">'+info.name+'</a>';
const navLink=(id,p)=>{const n=navFor(id);return '<a class="navlink" href="'+path(id)+'"'+(id===p?' aria-current="page"':'')+'>'+sym(n[2])+'<span>'+n[1]+'</span></a>'};
const rail=(name,code)=>'<span class="rail">'+esc(name)+(code?' <span class="currency">'+esc(code)+'</span>':'')+'</span>';
const button=(label,action,cl='btn secondary',id='')=>'<button type="button" class="'+cl+'" data-action="'+esc(action)+'"'+(id?' data-id="'+esc(id)+'"':'')+'>'+esc(label)+'</button>';
const card=(title,content,more='')=>'<section class="card"><div class="cardhead"><h2>'+title+'</h2>'+more+'</div>'+content+'</section>';
const empty=(symbol,title,copy,action='')=>'<div class="empty">'+sym(symbol)+'<strong>'+title+'</strong><p>'+copy+'</p>'+action+'</div>';
const action=(p,s,title,desc)=>'<a class="action" href="'+path(p)+'">'+sym(s)+'<strong>'+title+'</strong><small>'+desc+'</small></a>';
let records=[],chat=[],identity='checking',installPrompt=null,hiddenBalance=false;
const labels={draft:'Rascunho demo',cancelled:'Cancelado',expired:'Expirado',simulated_paid:'Pago simulado'};
const names={collection:'Cobrança',link:'Link',transfer:'Transferência',conversion:'Conversão'};
function row(r){
 const status=visibleStatus(r),lab=labels[status];
 return '<div class="row">'+sym(r.kind==='link'?'↗':r.kind==='transfer'?'↗':r.kind==='conversion'?'⇄':'↙')+'<div class="details"><strong>'+esc(r.title)+'</strong><small>'+names[r.kind]+(r.kind==='link'?' · '+(r.mode==='fixed'?'Fixo':'Temporário'):'')+'</small></div><div class="value"><strong>'+money(r.amount)+'</strong><span class="state '+(status==='simulated_paid'?'ok':'')+'">'+lab+'</span></div>'+button('Ver','preview','btn small',r.id)+'</div>';
}
function recent(kind){
 const rs=records.filter(r=>!kind||r.kind===kind).slice(0,5);
 return rs.length?'<div class="rowlist">'+rs.map(row).join('')+'</div>':empty('≋','Nenhum registro nesta sessão','Os rascunhos e estados simulados aparecerão aqui.');
}
const contactButtons=()=>'<div class="inline sectiongap"><a class="btn secondary" href="https://wa.me/5562994432321?text='+encodeURIComponent('Olá! Gostaria de falar com a equipe '+info.name+'.')+'" target="_blank" rel="noopener noreferrer">WhatsApp · Brasil</a><a class="btn secondary" href="https://wa.me/351927436973?text='+encodeURIComponent('Olá! Gostaria de falar com a equipe '+info.name+'.')+'" target="_blank" rel="noopener noreferrer">WhatsApp · Portugal</a></div>';
const conciergeCard=()=>'<section class="card concierge">'+sym('✦')+'<h2>Concierge</h2><p>Encontre a próxima ação, entenda o estado de uma cobrança ou explore a aplicação.</p>'+link('assistente','Abrir assistente','btn primary')+'</section>';
function balance(){
 const label=brand==='pagar'?'Saldo disponível':brand==='wallet'?'Saldo total':'Saldo de ativos';
 return '<section class="card balance"><div class="balance-top"><span>'+label+'</span>'+rail(brand==='pagar'?'Real brasileiro':brand==='wallet'?'Ativos':'Real brasileiro',brand==='wallet'?'':'BRL')+'</div><div><strong class="balance-value" id="balance">'+(hiddenBalance?'••••':'—')+'</strong><small>Nenhum saldo financeiro consultado</small></div>'+button(hiddenBalance?'Mostrar saldo':'Ocultar saldo','privacy','btn small secondary')+'</section>';
}
function stats(){
 const count=k=>records.filter(r=>r.kind===k).length;
 return '<div class="stats">'+[['Cobranças',count('collection')],['Links',count('link')],['Confirmações demo',records.filter(r=>r.status==='simulated_paid').length]].map(([t,n])=>'<div class="card stat"><small>'+t+'</small><strong>'+n+'</strong></div>').join('')+'</div>';
}
function form(kind,receive=false){
 const isLink=kind==='link',isTransfer=kind==='transfer',isConv=kind==='conversion';
 const title=isLink?'Criar modelo de link':isTransfer?'Preparar transferência':isConv?'Simular conversão':receive?'Receber por Pix':'Criar cobrança Pix';
 const choices=isTransfer?['Conta de teste (sem destino real)']:isConv?['Pix → DePiX','DePiX → Pix']:['Venda de produto','Prestação de serviço','Pedido de teste','Recebimento avulso'];
 return card(title,'<form class="form" id="draft-form" data-kind="'+kind+'"><div class="inline">'+(isConv?rail('Pix','BRL')+rail('DePiX','Liquid'):rail('Pix','BRL'))+'</div><label>Valor demonstrativo<div class="amountbox"><span>R$</span><input name="amount" inputmode="decimal" required maxlength="8" placeholder="0,00" autocomplete="off"></div></label><div class="inline">'+['10','25','50','100'].map(x=>'<button type="button" class="chip" data-amount="'+x+'">R$ '+x+'</button>').join('')+'</div><label>'+(isConv?'Direção':'Finalidade')+'<select name="title">'+choices.map(x=>'<option>'+x+'</option>').join('')+'</select></label>'+(isLink?'<label>Tipo de link<select name="mode" id="link-mode"><option value="temporary">Temporário · expira</option><option value="fixed">Fixo · modelo reutilizável</option></select></label><label id="expiry">Validade demonstrativa<select name="hours"><option value="1">1 hora</option><option value="24" selected>24 horas</option><option value="168">7 dias</option></select></label>':'')+'<div class="notice">'+(isTransfer?'Apenas um rascunho. Nenhuma conta, chave Pix ou destino será recolhido.':isConv?'Sem cotação, taxa de câmbio ou conversão real.':isLink?'Modelo local: não gera URL pública, QR Code ou código Pix pagável.':'Rascunho local: nenhum código Pix, QR ou cobrança real será gerado.')+'</div><button class="btn primary" type="submit">'+(isConv?'Simular':'Preparar rascunho')+'</button><p class="message" role="status" id="form-msg"></p></form>');
}
function activity(kind){
 const choices=brand!=='wallet'?'<div class="inline"><label for="filter">Filtrar por</label><select id="filter" class="chatinput"><option value="">Todos</option><option value="collection">Cobranças</option><option value="link">Links</option><option value="transfer">Transferências</option><option value="conversion">Conversões</option></select></div>':'';
 const rs=records.filter(r=>!kind||r.kind===kind);
 return card('Atividade da sessão',choices+'<div class="rowlist" id="activity-list">'+(rs.length?rs.map(row).join(''):empty('≋','Nenhuma atividade','Nenhum registro real é consultado.'))+'</div>'+ (records.length?button('Limpar simulações','clear','btn small ghost'):''));
}
function ecosystemLinks(){
 return '<div class="pathlinks productlinks">'+productLinks().map(item=>'<a href="'+esc(item.url)+'"'+(item.key===brand?' aria-current="page"':'')+'><span>'+sym('⌘')+'</span><span><strong>'+esc(item.name)+'</strong><small>'+esc(item.description)+'</small></span><span class="productarrow">'+(item.key===brand?'Atual':'↗')+'</span></a>').join('')+'</div>';
}
function productPicker(){
 return showModal('Aplicações AtlasCore',ecosystemLinks()+'<p class="sectiongap">Abra qualquer aplicação. A sessão ainda é verificada separadamente por domínio; rascunhos demonstrativos não são partilhados.</p>');
}
function profileCards(){
 return '<div class="profilelist">'+[['Particular','Carteira, conversões e operações elegíveis.'],['Comerciante','Cobranças, links, loja e integrações autorizadas.'],['Business','Organizações, equipas, multi-loja e limites contratuais.']].map(([name,copy])=>'<div class="profileitem"><strong>'+name+'</strong><p>'+copy+'</p></div>').join('')+'</div><p class="sectiongap">Perfis, tarifas, limites e prazos dependem de aprovação e política do serviço. Nenhum perfil é atribuído por esta demonstração.</p>';
}
function merchant(){
 return '<div class="grid columns">'+card('Loja / Negócio','<p>Prepare o seu negócio para receber por Pix, com checkout e links na própria aplicação.</p><div class="actiongrid merchant-actions">'+action('cobrancas','＋','Cobrar','Rascunho de cobrança')+action('links','↗','Links','Modelo de pagamento')+action('integracoes','⟷','API e webhooks','Contrato de referência')+action('assistente','✦','Atendimento','Orientação')+'</div><div class="notice">A ativação de lojas, credenciais e cobranças reais ainda está em homologação. Não serão recolhidos dados de empresa aqui.</div><div class="sectiongap"><a class="btn primary" href="/acesso/">Gerir acesso Atlas ID</a></div>')+card('Tipos de conta',profileCards())+'</div>';
}
function walletOptions(){
 return '<div class="grid columns">'+card('AtlasWallet integrada','<p>Opção prevista para criar uma carteira sob controlo do utilizador e gerir os mesmos ativos no DePiX e AtlasWallet.</p><div class="notice sectiongap">Geração, recuperação e conexão ainda não estão habilitadas. Nunca introduza seeds ou chaves privadas nesta aplicação demonstrativa.</div><div class="inline sectiongap"><a class="btn primary" href="https://atlaswallet.org/app/">Explorar AtlasWallet ↗</a></div>')+card('Carteira externa','<p>Opção prevista para gerir referências de carteiras externas compatíveis com a rede Liquid, selecionar destinos e acompanhar ativos.</p><div class="notice sectiongap">Nenhum endereço ou carteira externa será associado nesta demonstração.</div><div class="inline sectiongap">'+link('ativos','Ver redes e ativos')+'</div>')+'</div>';
}
function integrations(){
 return '<div class="grid columns">'+card('Lojas e comércio eletrônico','<p>Crie sessões de cobrança no backend do seu negócio. O checkout apresenta os métodos disponibilizados pelo Engine.</p><div class="sectiongap pathlinks"><a href="https://github.com/AtlasGlobal-Tech/atlascore-docs"><span>Contrato e documentação</span> ↗</a></div><pre class="code sectiongap">POST /api/charges\nexternalId · amountMinor\ncurrency: BRL\nOrigem e merchant autorizados pelo backend\n\nGET /api/checkout/:token\nEstado e dados públicos mínimos</pre><div class="notice sectiongap">Contrato de referência. Não existe chave de merchant nem endpoint de criação ativo nesta UI.</div>')+card('Redes sociais e automação','<p>Para Instagram, WhatsApp e outras redes, prepare modelos de link. Em operação, somente o backend cria links autorizados e registra estados por eventos.</p><div class="inline sectiongap">'+link('links','Preparar link','btn primary')+link('assistente','Concierge')+'</div><div class="notice sectiongap">Webhooks precisam de validação de assinatura, idempotência e escopo. A integração permanece em homologação.</div>')+'</div>';
}
function settings(){
 return '<div class="grid columns">'+card('Atlas ID','<p id="identity-detail">'+(identity==='approved'?'Acesso ao produto autorizado. As operações financeiras permanecem desligadas.':identity==='authenticated'?'Identidade autenticada. Autorização ao produto não confirmada.':identity==='checking'?'A verificar sessão...':'Aceda à conta pelo canal oficial. A demonstração permanece disponível sem conta.')+'</p><div class="inline sectiongap"><a class="btn primary" href="/acesso/">Gerir acesso</a>'+button('Verificar sessão','session','btn secondary')+'</div>')+card('Instalar aplicativo','<p>Adicione '+info.name+' à tela inicial do telefone ou ao computador.</p><div class="inline sectiongap">'+button('Instalar app','install','btn primary')+'</div><p class="sectiongap">No iPhone e iPad, abra no Safari, Compartilhar → Adicionar à Tela de Início. A versão offline não permite operações nem exibe dados da conta.</p>')+card('Tipos de conta',profileCards())+card('Aplicações AtlasCore',ecosystemLinks())+card('Privacidade e segurança','<p>Não introduza dados pessoais, chaves Pix, seeds, senhas ou credenciais nas simulações. Rascunhos duram apenas nesta sessão.</p>')+card('Atendimento','<p>Use o concierge para orientação ou fale com a equipe pelos canais já publicados. A automação WhatsApp ainda não está conectada.</p>'+contactButtons()+'<div class="sectiongap">'+link('assistente','Abrir concierge')+'</div>')+'</div>';
}
function assistant(){
 const prompts=brand==='pagar'?['Como receber Pix?','Criar um link de venda','Integrar minha loja via API','Transferir recursos','Atendimento por WhatsApp']:brand==='depix'?['Como converter?','Como receber Pix?','Como gerir minha carteira?','Lojas e API','Instalar aplicativo']:['Como acompanhar ativos?','Instalar aplicativo','Atendimento por WhatsApp'];
 return '<div class="grid columns">'+card('Concierge · orientação','<p>Assistente local de navegação desta versão. Não está ligado a um modelo de IA, conta financeira ou WhatsApp.</p><div class="chat-feed" id="chat-feed" aria-live="polite"><div class="bubble">Olá! Posso orientar você pelos recursos de '+info.name+'. Como posso ajudar?</div>'+chat.map(x=>'<div class="bubble user">'+esc(x.q)+'</div><div class="bubble">'+esc(x.a.text)+'<a href="'+path(x.a.target)+'">Abrir '+esc(navFor(x.a.target)[1])+' →</a></div>').join('')+'</div><div class="inline">'+prompts.map(x=>'<button type="button" class="chip" data-prompt="'+esc(x)+'">'+esc(x)+'</button>').join('')+'</div><form class="chat-form" id="chat-form"><input class="chatinput" name="question" required maxlength="160" placeholder="Faça uma pergunta sobre a aplicação" aria-label="Pergunta"><button class="btn primary" type="submit">Enviar</button></form>')+card('Atendimento pelo WhatsApp','<p>Entre em contacto com a equipe pelo WhatsApp. A futura IA poderá acompanhar dúvidas, preparar pedidos, consultar estados autorizados e transferir para uma pessoa.</p>'+contactButtons()+'<div class="notice sectiongap">Atendimento manual disponível por link. A automação do concierge ainda não está conectada. Nenhuma mensagem é enviada automaticamente; nunca envie senhas, códigos ou chaves.</div>')+'</div>';
}
function pagar(p){
 if(p==='inicio')return '<div class="grid columns">'+balance()+conciergeCard()+'</div><div class="actiongrid">'+action('receber','↙','Receber','Recebimento avulso')+action('cobrancas','＋','Cobrar','Pedido de pagamento')+action('transferir','↗','Transferir','Preparar envio')+action('links','↗','Links','Fixo ou temporário')+'</div>'+stats()+'<div class="grid columns">'+card('Cobranças recentes',recent('collection'),link('cobrancas','Ver cobranças','accesspill'))+card('Links de pagamento',recent('link'),link('links','Ver links','accesspill'))+'</div><div class="sectiongap">'+card('Integre o seu negócio','<p>Explore a utilização de lojas online, redes sociais e API de cobrança.</p><div class="sectiongap">'+link('integracoes','Ver integrações')+'</div>')+'</div>';
 if(p==='receber'||p==='cobrancas')return '<div class="grid columns">'+form('collection',p==='receber')+card('Cobranças da sessão',recent('collection'))+'</div>';
 if(p==='transferir')return '<div class="grid columns">'+form('transfer')+card('Envios preparados',recent('transfer'))+'</div>';
 if(p==='links')return '<div class="grid columns">'+form('link')+card('Links preparados',recent('link'))+'</div>';
 if(p==='negocio')return merchant();
 if(p==='integracoes')return integrations();
 return activity();
}
function depix(p){
 if(p==='inicio')return '<div class="grid columns">'+balance()+conciergeCard()+'</div><div class="actiongrid">'+action('converter','⇄','Converter','Pix ↔ DePiX')+action('receber','↙','Receber','Recebimento Pix')+action('cobrancas','＋','Cobrar','Pedido de pagamento')+action('transferir','↗','Transferir','Preparar envio')+action('links','↗','Links','Fixo ou temporário')+action('carteira','▤','Carteira','Integrada ou externa')+action('negocio','⌘','Loja / Negócio','Cobranças e API')+action('ativos','◈','Ativos','Liquid')+'</div>'+walletOptions()+'<div class="grid columns sectiongap">'+form('conversion')+card('Simulações recentes',recent())+'</div>';
 if(p==='converter')return '<div class="grid columns">'+form('conversion')+card('Simulações recentes',recent('conversion'))+'</div>';
 if(p==='receber'||p==='cobrancas')return '<div class="grid columns">'+form('collection',p==='receber')+card('Cobranças da sessão',recent('collection'))+'</div>';
 if(p==='transferir')return '<div class="grid columns">'+form('transfer')+card('Envios preparados',recent('transfer'))+'</div>';
 if(p==='links')return '<div class="grid columns">'+form('link')+card('Links preparados',recent('link'))+'</div>';
 if(p==='carteira')return walletOptions();
 if(p==='ativos')return '<div class="grid columns">'+card('Ativos e redes','<div class="inline">'+rail('Pix','BRL')+rail('DePiX','Liquid')+'</div>'+empty('◈','Nenhuma carteira conectada','Conexões reais só estarão disponíveis após a homologação.',link('carteira','Opções de carteira')))+conciergeCard()+'</div>';
 if(p==='negocio')return merchant();
 if(p==='integracoes')return integrations();
 return activity();
}
function wallet(p){
 if(p==='inicio')return '<div class="grid columns">'+balance()+conciergeCard()+'</div><div class="actiongrid">'+action('receber','↙','Receber','Endereço externo')+action('enviar','↗','Enviar','Assinatura externa')+action('ativos','◈','Ativos','Redes watch-only')+action('aplicacoes','⌘','Aplicações','Ecossistema')+'</div><div class="grid columns">'+card('Ativos',empty('◈','Nenhum ativo conectado','Nenhuma carteira foi conectada.',link('ativos','Explorar ativos')))+card('Atividade',recent())+'</div>';
 if(p==='receber'||p==='enviar')return card(p==='receber'?'Receber ativos':'Enviar ativos','<div class="notice">A conexão da carteira e da rede permanece desativada. Nenhum endereço, seed, chave privada ou assinatura é recolhido. A assinatura deverá ocorrer em uma carteira externa autorizada.</div><div class="sectiongap">'+link('ativos','Explorar redes')+'</div>');
 if(p==='ativos')return card('Ativos e redes','<div class="inline">'+rail('DePiX','Liquid')+'</div>'+empty('◈','Sem ativos conectados','Liquid é a rede inicial prevista. Outras redes serão avaliadas numa fase posterior; nenhum ativo está conectado.'));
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
 const p=panelId(),nav=info.nav.map(n=>navLink(n[0],p)).join('');
 const mobile=info.mobile.map(id=>{const n=navFor(id),active=id===p||(id==='mais'&&!info.mobile.includes(p));return '<a href="'+path(id)+'"'+(active?' aria-current="page"':'')+'>'+sym(n[2])+'<span>'+n[1]+'</span></a>'}).join('');
 root.innerHTML='<div class="shell"><aside class="side">'+logo()+'<div><p class="workspace">'+info.tag+'</p><nav class="navlist" aria-label="Menu principal">'+nav+'</nav></div><div class="sidebottom"><a href="/acesso/">Gerir Atlas ID ↗</a><a href="/">Site institucional ↗</a><a href="https://atlascore.digital/">AtlasCore ↗</a></div></aside><main class="main"><header class="top">'+logo()+'<span class="session" id="session-label">'+sessionText()+'</span><div class="top-right"><span class="badge">Demonstração</span>'+button('Apps','products','btn small secondary')+button('Instalar','install','btn small secondary')+'</div></header><div class="heading"><div><h1 tabindex="-1">'+title(p)+'</h1><p>'+ (p==='inicio'?info.tag+' · espaço demonstrativo':p==='assistente'?'Orientação e acompanhamento':'Ambiente de teste, sem operações financeiras')+'</p></div>'+ (brand==='pagar'&&p==='inicio'?link('cobrancas','+ Criar cobrança','btn primary'):'')+'</div>'+content(p)+'<p class="footerline">AtlasCore · Dados de demonstração, não financeiros · <a class="accesspill" href="/acesso/">Atlas ID</a></p></main><nav class="bottom" aria-label="Navegação móvel">'+mobile+'</nav></div>';
 document.title=title(p)+' · '+info.name;
 if(keepFocus)root.querySelector('h1')?.focus({preventScroll:true});
}
function sessionText(){return identity==='approved'?'Atlas ID · acesso autorizado':identity==='authenticated'?'Atlas ID · acesso pendente':identity==='checking'?'Atlas ID · a verificar':'Atlas ID · sem sessão confirmada'}
async function checkSession(){
 try{const r=await fetch('/api/identity?action=me',{cache:'no-store',credentials:'same-origin'});if(!r.ok){identity='none';}else{const data=await r.json();identity=data?.user?.id?(data.accessGranted===true?'approved':'authenticated'):'none'}}catch{identity='none'}
 const el=document.getElementById('session-label');if(el)el.textContent=sessionText();
 const detail=document.getElementById('identity-detail');if(detail)detail.textContent=identity==='approved'?'Acesso ao produto autorizado. As operações financeiras permanecem desligadas.':identity==='authenticated'?'Identidade autenticada. Autorização ao produto não confirmada.':'Sem sessão confirmada. Aceda pelo canal oficial.';
}
function showModal(title,html){
 const d=document.createElement('dialog');d.className='dialog';d.innerHTML='<h2>'+title+'</h2>'+html+'<button class="btn secondary" type="button" data-close>Fechar</button>';document.body.append(d);d.querySelector('[data-close]').addEventListener('click',()=>d.close());d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();return d;
}
function preview(id){
 const r=records.find(x=>x.id===id);if(!r)return;
 const status=visibleStatus(r),payable=['collection','link'].includes(r.kind),isLink=r.kind==='link';
 const d=showModal(payable?'Prévia do checkout demonstrativo':'Rascunho demonstrativo','<p>'+esc(r.title)+'</p><div class="dialog-value">'+money(r.amount)+'</div><div class="inline">'+rail(r.kind==='conversion'?'DePiX':'Pix',r.kind==='conversion'?'Liquid':'BRL')+'<span class="state">'+labels[status]+'</span></div>'+(isLink?'<p class="sectiongap">'+(r.mode==='fixed'?'Modelo fixo reutilizável':'Temporário · expira em '+new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'}).format(r.expiresAt))+'</p>':'')+'<div class="notice sectiongap">Sem QR Code, código copiável, URL de pagamento, carteira ou transferência real. Este registro existe somente nesta sessão.</div>'+(payable&&status==='draft'?(isLink&&r.mode==='fixed'?button('Preparar cobrança demo','use-model','btn primary',id):button('Simular confirmação','settle','btn primary',id)):'')+(status==='draft'?button('Cancelar rascunho','cancel','btn secondary',id):''));
 d.addEventListener('click',e=>{if(e.target.closest('[data-action=settle],[data-action=cancel],[data-action=use-model]'))d.close()});
}
async function install(){
 if(window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true){showModal('Aplicativo instalado','<p>Você já está usando a experiência instalada.</p>');return;}
 if(installPrompt){const p=installPrompt;installPrompt=null;try{await p.prompt();await p.userChoice;return}catch{}}
 showModal('Instalar '+info.name,'<p><strong>Android / Chrome / Edge:</strong> abra o menu do navegador e escolha Instalar aplicativo ou Adicionar à tela inicial, se disponível.</p><p><strong>iPhone / iPad:</strong> no Safari, toque em Compartilhar e Adicionar à Tela de Início.</p><p>Em computadores, procure o ícone de instalação junto à barra de endereço. A opção depende do navegador e da plataforma.</p>');
}
function ask(q){
 q=String(q).trim().slice(0,160);if(!q)return;
 const a=guide(brand,q);
 // Never echo arbitrary user-entered content; the local guide only tracks bounded intent.
 chat=[...chat,{q:'Pergunta sobre a aplicação',a}].slice(-12);render();const feed=document.getElementById('chat-feed');if(feed)feed.scrollTop=feed.scrollHeight;
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-action],[data-amount],[data-prompt]');if(!el)return;
 if(el.dataset.amount){const i=document.querySelector('[name=amount]');if(i){i.value=el.dataset.amount+',00';i.focus()}return}
 if(el.dataset.prompt){ask(el.dataset.prompt);return}
 const {action,id}=el.dataset;
 if(action==='privacy'){hiddenBalance=!hiddenBalance;render()}
 if(action==='install')void install();
 if(action==='products')productPicker();
 if(action==='session'){identity='checking';render();void checkSession()}
 if(action==='preview')preview(id);
 if(action==='use-model'){try{const r=useFixedModel(records.find(r=>r.id===id),'demo-'+crypto.randomUUID());records.unshift(r);render();preview(r.id)}catch(error){showModal('Modelo indisponível','<p>'+esc(error.message)+'</p>')}}
 if(action==='settle'||action==='cancel'){try{records=records.map(r=>r.id===id?(action==='settle'?simulateSettlement(r):cancelDraft(r)):r);render()}catch(error){showModal('Ação indisponível','<p>'+esc(error.message)+'</p>')}}
 if(action==='clear'){records=[];render()}
});
document.addEventListener('change',e=>{
 if(e.target.id==='filter'){
  const rs=records.filter(r=>!e.target.value||r.kind===e.target.value);document.getElementById('activity-list').innerHTML=rs.length?rs.map(row).join(''):empty('≋','Nenhum resultado','Altere o filtro para explorar a sessão.');
 }
 if(e.target.id==='link-mode'){document.getElementById('expiry').hidden=e.target.value==='fixed';}
});
document.addEventListener('submit',e=>{
 if(e.target.id==='chat-form'){e.preventDefault();ask(new FormData(e.target).get('question'));return}
 if(e.target.id!=='draft-form')return;e.preventDefault();
 const f=new FormData(e.target),msg=document.getElementById('form-msg');
 try{const kind=e.target.dataset.kind,r=createDraft({kind,amount:cents(f.get('amount')),title:f.get('title'),mode:f.get('mode')||'temporary',hours:Number(f.get('hours')||24),id:'demo-'+crypto.randomUUID()});records.unshift(r);render();preview(r.id)}catch(err){msg.textContent=err.message}
});
addEventListener('hashchange',()=>{render({keepFocus:true});scrollTo(0,0)});
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e});
addEventListener('appinstalled',()=>{installPrompt=null});
render();void checkSession();
if('serviceWorker' in navigator)navigator.serviceWorker.register('/app/sw.js',{scope:'/app/'}).catch(()=>{});
