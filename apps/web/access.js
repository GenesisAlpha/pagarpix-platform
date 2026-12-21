const $=id=>document.getElementById(id),identityArea=$('identity-content'),identityStatus=$('identity-status'),intakeStatus=$('intake-status'),form=$('intake-form');
const status=(el,msg)=>{el.textContent=msg};
const safe=async(path,body)=>{try{const r=await fetch(path,{method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',...(body===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})});let data;try{data=await r.json()}catch{data={error:'invalid_response'}}return {ok:r.ok,status:r.status,data}}catch{return {ok:false,status:0,data:{error:'network'}}}};
const idPath='/api/identity?action=';let signupEnabled=false,requestId=crypto.randomUUID();
function node(tag,text){const e=document.createElement(tag);if(text)e.textContent=text;return e}
function button(text,type='button',cls='button primary'){const e=node('button',text);e.type=type;e.className=cls;return e}
function field(text,type,name,auto){const l=node('label',text),i=node('input');i.type=type;i.name=name;i.autocomplete=auto;i.required=true;i.maxLength=type==='password'?72:254;l.append(i);return [l,i]}
function codeForm(type='email', initialEmail=''){
 identityArea.hidden=false;identityArea.replaceChildren();
 const f=node('form'),[a,email]=field('E-mail','email','email','email');email.value=initialEmail;
 const [b,code]=field('Código de 8 dígitos','text','code','one-time-code');code.inputMode='numeric';code.pattern='[0-9]{8}';code.maxLength=8;
 const verify=button(type==='invite'?'Aceitar convite':'Entrar com código','submit');f.append(a,b,verify);identityArea.append(f);
 if(type==='email'){const send=button('Enviar código por e-mail','button','button secondary');send.addEventListener('click',async()=>{if(!email.reportValidity())return;send.disabled=true;const r=await safe(idPath+'send-code',{email:email.value.trim()});send.disabled=false;status(identityStatus,r.ok?'Se a conta estiver habilitada, consulte o e-mail e utilize apenas o código mais recente.':r.status===429?'Aguarde antes de solicitar outro código.':'Não foi possível solicitar o código agora.')});identityArea.append(send)}
 else identityArea.append(node('p','Use o código enviado no convite Atlas ID. Não solicite um novo se acabou de receber o convite.'));
 const back=button('Entrar com senha','button','button secondary');back.addEventListener('click',()=>authForm());identityArea.append(back);
 f.addEventListener('submit',async e=>{e.preventDefault();verify.disabled=true;const r=await safe(idPath+'verify-code',{email:email.value.trim(),code:code.value,type});code.value='';verify.disabled=false;if(r.ok){status(identityStatus,'Sessão autenticada.');await loadMe()}else status(identityStatus,r.status===429?'Muitas tentativas. Aguarde.':'Código inválido, expirado ou indisponível. Verifique o e-mail e o tipo de acesso.')});
}
function authForm(mode='login'){
 identityArea.hidden=false;identityArea.replaceChildren();
 const h=node('form'),[a,email]=field('E-mail','email','email','email'),[b,password]=field('Senha','password','password',mode==='signup'?'new-password':'current-password');if(mode==='signup')password.minLength=12;
 const submit=button(mode==='signup'?'Criar Atlas ID':'Entrar','submit');h.append(a,b,submit);identityArea.append(h);
 const otp=button('Entrar com código por e-mail','button','button secondary');otp.addEventListener('click',()=>codeForm('email',email.value));identityArea.append(otp);
 const invite=button('Tenho um convite','button','button secondary');invite.addEventListener('click',()=>codeForm('invite',email.value));identityArea.append(invite);
 if(signupEnabled){const toggle=button(mode==='signup'?'Já tenho conta':'Criar conta','button','button secondary');toggle.addEventListener('click',()=>authForm(mode==='signup'?'login':'signup'));identityArea.append(toggle)}
 h.addEventListener('submit',async e=>{e.preventDefault();submit.disabled=true;status(identityStatus,'Processando…');const result=await safe(idPath+mode,{email:email.value.trim(),password:password.value});password.value='';submit.disabled=false;if(result.ok&&mode==='signup'){status(identityStatus,'Consulte seu e-mail para confirmar o acesso. Depois entre com sua senha.');authForm('login')}else if(result.ok){status(identityStatus,'Sessão autenticada.');await loadMe()}else status(identityStatus,result.status===429?'Muitas tentativas. Aguarde e tente novamente.':result.status===401?'E-mail/senha inválidos ou e-mail não confirmado.':'Não foi possível concluir agora. Tente novamente mais tarde.')});
}
async function loadMe(){
 const r=await safe(idPath+'me');if(!r.ok){if(new URLSearchParams(location.search).get('mode')==='signup'&&signupEnabled)authForm('signup');else codeForm('email');return}
 const {user,request}=r.data;identityArea.hidden=false;identityArea.replaceChildren();status(identityStatus,'Sessão ativa · '+user.email);
 if(request){
  const granted=r.data.accessGranted===true&&request.status==='approved';
  const state=node('div');state.className='access-state'+(granted?' access-state--approved':'');
  const message=granted?[request.access_origin==='invitation'?'Convite validado · Acesso autorizado':'Acesso autorizado','O seu acesso ao MVP está aprovado. A ativação financeira permanece separada.']:({pending:['Pedido em análise','A equipa vai analisar o seu pedido de acesso.'],rejected:['Pedido não aprovado','Contacte a nossa equipa se precisar de esclarecimentos.'],revoked:['Acesso revogado','Contacte a nossa equipa para rever a autorização.']}[request.status]||['Acesso indisponível','Contacte a nossa equipa.']);
  state.append(node('h3',message[0]),node('p',message[1]));
  if(granted){const open=node('a','Abrir aplicação · demonstração');open.className='button primary access-action';open.href='/app/';state.append(open)}
  identityArea.append(state);
 }
 else{identityArea.append(node('p','Ainda não tem autorização para este produto. Pode solicitar acesso à equipa.'));const f=node('form'),[l,n]=field('Nome ou negócio','text','displayName','organization'),submit=button('Solicitar acesso','submit');n.minLength=2;n.maxLength=120;f.append(l,submit);identityArea.append(f);f.addEventListener('submit',async e=>{e.preventDefault();submit.disabled=true;const r=await safe(idPath+'request-access',{displayName:n.value});submit.disabled=false;if(r.ok)await loadMe();else status(identityStatus,'Não foi possível gravar a solicitação. Tente novamente.')})}
 const out=button('Sair','button','button secondary');out.addEventListener('click',async()=>{await safe(idPath+'logout',{});status(identityStatus,'Sessão encerrada.');codeForm('email')});identityArea.append(out);
}
async function start(){
 if(location.hash)history.replaceState(null,'',location.pathname+location.search);
 const [id,crm]=await Promise.all([safe(idPath+'status'),safe('/api/intake')]);
 if(id.ok&&id.data.configured){signupEnabled=!!id.data.signup;status(identityStatus,'Entre para aceder ou solicitar acesso.');await loadMe()}else status(identityStatus,'Atlas ID ainda não está disponível. Não introduza credenciais nesta fase.');
 if(crm.ok&&crm.data.configured){form.hidden=false;status(intakeStatus,'Conte-nos um pouco sobre seu negócio.')}else status(intakeStatus,'O atendimento online está em preparação. Nenhum dado será recolhido aqui.');
}
form.addEventListener('submit',async e=>{e.preventDefault();const d=new FormData(form),submit=form.querySelector('button');submit.disabled=true;status(intakeStatus,'Enviando solicitação…');const r=await safe('/api/intake',{requestId,name:d.get('name'),email:d.get('email'),company:d.get('company'),phone:d.get('phone'),segment:d.get('segment'),volume:d.get('volume'),website:d.get('website'),contactPermission:d.get('permission')==='on'});submit.disabled=false;if(r.ok&&r.data.status==='received'){form.reset();requestId=crypto.randomUUID();status(intakeStatus,'Recebemos sua solicitação. Nossa equipe entrará em contato.')}else status(intakeStatus,'Não conseguimos confirmar o recebimento. Tente novamente nesta mesma página.')});
start();
