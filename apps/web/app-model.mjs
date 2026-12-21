export const money = cents => new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(cents/100);
export function cents(input) {
  const value=String(input).trim();
  if(!/^\d{1,5}([.,]\d{1,2})?$/.test(value)) throw Error('Informe um valor como 50,00.');
  const [whole,fraction='']=value.replace('.',',').split(',');
  const amount=Number(whole)*100+Number(fraction.padEnd(2,'0'));
  if(!Number.isSafeInteger(amount)||amount<100||amount>500000) throw Error('Nesta demonstração, use de R$ 1,00 a R$ 5.000,00.');
  return amount;
}
export function createDraft({kind,amount,title,mode='temporary',hours=24,now=Date.now(),id}) {
  if(!['collection','link','transfer','conversion'].includes(kind)) throw Error('Ação não disponível.');
  if(!['fixed','temporary'].includes(mode)) throw Error('Tipo de link inválido.');
  if(![1,24,168].includes(Number(hours))) throw Error('Prazo inválido.');
  if(!Number.isSafeInteger(amount)||amount<100||amount>500000) throw Error('Valor inválido.');
  if(typeof id!=='string'||!/^demo-[a-z0-9-]{8,80}$/.test(id)) throw Error('Identificador local inválido.');
  if(typeof title!=='string'||!title.trim()||title.length>80) throw Error('Selecione uma finalidade.');
  const fixed=kind==='link'&&mode==='fixed';
  return Object.freeze({id,kind,amount,title:title.trim(),mode:fixed?'fixed':'temporary',createdAt:now,expiresAt:kind==='link'&&!fixed?now+Number(hours)*3600000:null,status:'draft',demo:true});
}
export function visibleStatus(record,now=Date.now()) {
  if(record.status!=='draft') return record.status;
  return record.expiresAt!==null&&record.expiresAt<=now?'expired':record.status;
}
export function simulateSettlement(record,now=Date.now()){
  if(record.demo!==true||!['collection','link'].includes(record.kind)||(record.kind==='link'&&record.mode==='fixed')||visibleStatus(record,now)!=='draft') throw Error('Este item não pode ser confirmado.');
  return Object.freeze({...record,status:'simulated_paid'});
}
export function cancelDraft(record) {
  if(record.demo!==true||record.status!=='draft') throw Error('Este rascunho não pode ser cancelado.');
  return Object.freeze({...record,status:'cancelled'});
}
export function guide(brand,query) {
  const q=String(query).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const includes=(...words)=>words.some(w=>q.includes(w));
  if(includes('senha','chave privada','seed','token','otp','credencial')) return {text:'Nunca envie senhas, códigos de acesso, chaves ou credenciais ao assistente. Use a área de acesso oficial.',target:'configuracoes'};
  if(includes('whatsapp','zap','atendente')) return {text:'A automação do concierge no WhatsApp ainda não está vinculada. Use os contactos de atendimento publicados; nenhuma mensagem será enviada automaticamente.',target:'assistente'};
  if(includes('instal','pwa','app no')) return {text:'Abra Configurações e escolha Instalar aplicativo. No iPhone, use Compartilhar e Adicionar à Tela de Início.',target:'configuracoes'};
  if(brand==='pagar'){
    if(includes('link','social','instagram','venda'))return {text:'Em Links, prepare um modelo fixo reutilizável ou temporário. A prévia local não é um link pagável. Integrações de loja dependem do backend autorizado.',target:'links'};
    if(includes('api','webhook','integr','e-commerce'))return {text:'Em Integrações, consulte o contrato de cobrança, retorno de estados e checkout. Chaves de merchant permanecem no backend.',target:'integracoes'};
    if(includes('loja','negocio','comerciante'))return {text:'Abra Loja / Negócio para conhecer as opções e a ativação prevista. Nenhum cadastro real será criado nesta demonstração.',target:'negocio'};
    if(includes('envia','transfer','paga'))return {text:'Em Transferir, prepare um rascunho sem destino real. Envio de recursos requer uma conta elegível e uma autorização financeira separada.',target:'transferir'};
    if(includes('saldo','histor','extrato','status','atividade'))return {text:'Consulte a atividade da sessão. Nesta versão, os registros são apenas simulações e não representam saldo real.',target:'atividade'};
    return {text:'Comece por Cobrar ou Receber. Informe um valor demonstrativo e confira a prévia; a emissão real ainda não está habilitada.',target:'cobrancas'};
  }
  if(brand==='depix'){
    if(includes('convert','convers','cotacao'))return {text:'Use Converter para simular uma direção Pix ↔ DePiX. Não é cotação, emissão de Pix ou conversão de fundos.',target:'converter'};
    if(includes('carteira','wallet','endereco','ativos'))return {text:'Abra Carteira para explorar as opções AtlasWallet integrada e carteira externa. Nenhuma carteira é criada ou conectada nesta demonstração.',target:'carteira'};
    if(includes('api','webhook','integr','e-commerce','loja','negocio','comerciante'))return {text:'Abra Loja / Negócio para conhecer as capacidades e condições de ativação de cobranças. Nenhum cadastro ou credencial real será criado nesta demonstração.',target:'negocio'};
    if(includes('link','social','instagram'))return {text:'Prepare um modelo demonstrativo de link fixo ou temporário. Não gera URL pagável.',target:'links'};
    if(includes('cobr','receb','pix'))return {text:'Use Cobrar ou Receber para criar um rascunho local sem QR Code pagável. O motor de cobranças real permanece desligado.',target:'cobrancas'};
    if(includes('envia','transfer'))return {text:'Prepare um rascunho de transferência sem destino ou envio real.',target:'transferir'};
    return {text:'Use Converter para simular uma direção Pix ↔ DePiX. Não é cotação, emissão de Pix ou conversão de fundos.',target:'converter'};
  }
  return {text:'Abra Ativos para conhecer a estrutura watch-only. A conexão de carteiras e assinatura externa dependem da homologação; nunca informe sua seed.',target:'ativos'};
}

export function useFixedModel(record,id,now=Date.now()){
  if(record.demo!==true||record.kind!=='link'||record.mode!=='fixed'||visibleStatus(record,now)!=='draft')throw Error('Modelo fixo indisponível.');
  return createDraft({kind:'collection',amount:record.amount,title:record.title,id,now});
}

// Navigation is intentionally public and origin-only. Atlas ID sessions remain
// origin-scoped until the separately reviewed SSO service is implemented.
const publicProducts=Object.freeze([
  Object.freeze({key:'wallet',name:'AtlasWallet',description:'Carteiras e ativos',url:'https://atlaswallet.org/app/'}),
  Object.freeze({key:'depix',name:'DePiX.Center',description:'Conversões, carteira e cobranças',url:'https://depix.center/app/'}),
  Object.freeze({key:'pagar',name:'PagarPiX',description:'Pagamentos e negócios',url:'https://pagarpix.org/app/'})
]);
export const productLinks=()=>publicProducts;
