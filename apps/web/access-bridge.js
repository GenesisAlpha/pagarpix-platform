(async()=>{
 const route=location.pathname.split('/').filter(Boolean)[0]||'';
 if(route==='app'||route==='recuperar'||route==='acesso')return;
 try{
 const [id,crm]=await Promise.all([fetch('/api/identity?action=status',{cache:'no-store'}).then(r=>r.ok?r.json():{}),fetch('/api/intake',{cache:'no-store'}).then(r=>r.ok?r.json():{})]);
 if(id.configured&&['login','registo'].includes(route)){location.replace('/acesso/?mode='+(route==='registo'?'signup':'login'));return}
 if((id.configured||crm.configured)&&!route){const target=document.querySelector('.hero-actions');if(target&&!target.querySelector('a[href="/acesso/"]')){const a=document.createElement('a');a.className='button primary';a.href='/acesso/';a.textContent='Solicitar acesso';target.prepend(a);}}
 }catch{}
})();
