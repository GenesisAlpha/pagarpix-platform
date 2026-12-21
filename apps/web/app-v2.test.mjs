import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {cents,createDraft,visibleStatus,cancelDraft,simulateSettlement,useFixedModel,guide,productLinks} from './app-model.mjs';
const base={kind:'link',title:'Venda de teste',amount:1050,id:'demo-test-id-0001',mode:'temporary',hours:1,now:1000};
test('integer cents and explicit demo bounds',()=>{assert.equal(cents('10,50'),1050);for(const x of ['0','1e2','1.234','-5','5000,01'])assert.throws(()=>cents(x))});
test('fixed and expiring models, no URL or payment code',()=>{const t=createDraft(base),f=createDraft({...base,mode:'fixed'});assert.equal(visibleStatus(t,3601000),'expired');assert.equal(f.expiresAt,null);for(const r of [t,f]){assert.equal(r.demo,true);assert.equal(r.status,'draft');for(const k of ['paymentCode','qrCode','checkoutUrl','destination'])assert.ok(!(k in r))}});
test('synthetic payment confirmation is explicit and not repeated',()=>{const r=createDraft(base),paid=simulateSettlement(r,1001);assert.equal(paid.status,'simulated_paid');assert.throws(()=>simulateSettlement(paid,1002));assert.throws(()=>simulateSettlement(r,3601000));assert.throws(()=>simulateSettlement(createDraft({...base,kind:'transfer'}),1001));assert.equal(cancelDraft(r).status,'cancelled')});
test('guide routes safe user intents and never claims a WhatsApp connection',()=>{assert.equal(guide('pagar','link para loja').target,'links');assert.equal(guide('pagar','API webhook').target,'integracoes');assert.match(guide('pagar','WhatsApp').text,/não está vinculada/);assert.match(guide('wallet','minha seed').text,/Nunca envie/)});
test('service worker handles navigation only; no identity or API caching',async()=>{const sw=await readFile('sw.js','utf8');assert.match(sw,/mode!=='navigate'/);assert.match(sw,/pathname!=='\/app\/'/);assert.match(sw,/cache:'no-store'/);assert.match(sw,/cache.add\('\/app\/offline.html'\)/);const ui=await readFile('app-v2.js','utf8');assert.match(ui,/api\/identity\?action=me/);assert.doesNotMatch(ui,/localStorage|sessionStorage|document\.cookie|api\/charges['"]|api\/webhooks['"]/);});

test('fixed link template creates independent synthetic collection drafts',()=>{const f=createDraft({...base,mode:'fixed'});assert.throws(()=>simulateSettlement(f,1001));const a=useFixedModel(f,'demo-child-001',1001),b=useFixedModel(f,'demo-child-002',1002);assert.notEqual(a.id,b.id);assert.equal(a.kind,'collection');assert.equal(f.status,'draft');assert.equal(visibleStatus(simulateSettlement(a,1003),999999999),'simulated_paid')});

test('product switcher contains three canonical public origins and no session data',()=>{
 const products=productLinks();assert.equal(products.length,3);
 assert.deepEqual(products.map(p=>p.url),['https://atlaswallet.org/app/','https://depix.center/app/','https://pagarpix.org/app/']);
 for(const p of products){const u=new URL(p.url);assert.equal(u.search,'');assert.equal(u.hash,'');assert.equal(u.username,'');}
});
test('DePiX exposes safe native demo actions and wallet options in the local guide',()=>{
 assert.equal(guide('depix','receber pix').target,'cobrancas');
 assert.equal(guide('depix','converter pix').target,'converter');
 assert.equal(guide('depix','minha carteira').target,'carteira');
 assert.equal(guide('depix','minha loja').target,'negocio');
 assert.equal(guide('depix','link de pagamento').target,'links');
 assert.equal(guide('pagar','minha loja').target,'negocio');
});

test('app renders DePiX native demo navigation, wallet options and product switcher',async()=>{
 const previous={document:globalThis.document,location:globalThis.location,fetch:globalThis.fetch,addEventListener:globalThis.addEventListener};
 let modal=null; const handlers={};const root={innerHTML:''};
 const fakeDoc={documentElement:{dataset:{brand:'depix'}},body:{dataset:{},append(d){modal=d}},getElementById(id){return id==='app'?root:null},addEventListener(name,fn){handlers[name]=fn},createElement(){return {innerHTML:'',querySelector(){return {addEventListener(){}}},addEventListener(){},showModal(){},remove(){}}}};
 try{
  globalThis.document=fakeDoc;globalThis.location={hash:''};globalThis.fetch=async()=>({ok:false});globalThis.addEventListener=(n,f)=>{handlers[n]=f};
  await import('./app-v2.js?render-test');
  assert.match(root.innerHTML,/AtlasWallet integrada/);
  assert.match(root.innerHTML,/Carteira externa/);
  assert.match(root.innerHTML,/Loja \/ Negócio/);
  assert.match(root.innerHTML,/data-action="products"/);
  handlers.click({target:{closest:()=>({dataset:{action:'products'}})}});
  for(const link of productLinks())assert.ok(modal.innerHTML.includes(link.url));
  assert.match(modal.innerHTML,/sessão ainda é verificada separadamente/);
  globalThis.location.hash='#cobrancas';
  // Render route directly through a fresh module instance: no browser, API or funds.
  await import('./app-v2.js?collections-test');
  assert.match(root.innerHTML,/Criar cobrança Pix/);
  assert.match(root.innerHTML,/Rascunho local: nenhum código Pix/);
 }finally{
  for(const [k,v] of Object.entries(previous)){if(v===undefined)delete globalThis[k];else globalThis[k]=v;}
 }
});
