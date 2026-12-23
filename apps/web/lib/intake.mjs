import {createHmac} from 'node:crypto';
import {isAllowedOrigin} from './engine.mjs';
const PRODUCTS={depix:['https://depix.center','https://www.depix.center'],atlaswallet:['https://atlaswallet.org','https://www.atlaswallet.org'],pagarpix:['https://pagarpix.org','https://www.pagarpix.org']};
const ALLOWED_INTERESTS=new Set(['pagarpix','depix','atlaswallet']);
const ALLOWED_PROGRAMS=new Set(['founding_merchant_2027','standard']);
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const string=(x,min,max)=>typeof x==='string'&&x.trim().length>=min&&x.trim().length<=max;
const email=x=>string(x,3,254)&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x.trim());
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(x);
const allowedSegments=new Set(['retail','ecommerce','services','platform','other']);
const allowedVolumes=new Set(['pre-launch','under-10k','10k-50k','50k-250k','over-250k','prefer-not']);
export function createIntakeHandler({product,env=process.env,fetchImpl=fetch}){
 if(!Object.hasOwn(PRODUCTS,product))throw Error('invalid_product');
 let endpoint=null;
 const secret=env.ATLASDESK_WEBHOOK_SECRET;
 try{const u=new URL(env.ATLASDESK_WEBHOOK_URL);if(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash&&u.origin===env.ATLASDESK_ORIGIN&&/^\/api\/v1\/webhooks\/in\/[A-Za-z0-9_-]{8,200}$/.test(u.pathname)&&typeof secret==='string'&&secret.length>=32&&env.ATLASDESK_INTAKE_ENABLED==='true')endpoint=u.toString()}catch{}
 return async req=>{
  try{
   const origin=new URL(req.url).origin;
   if(!isAllowedOrigin(origin,product,env))return json({error:'invalid_origin'},403);
   if(req.method==='GET')return json({configured:!!endpoint,product,program:'founding_merchant_2027',selectableProducts:['pagarpix','depix','atlaswallet']});
   if(req.method!=='POST')return json({error:'method_not_allowed'},405);
   if(!endpoint)return json({error:'intake_unavailable'},503);
   if(req.headers.get('origin')!==origin||req.headers.get('sec-fetch-site')==='cross-site')return json({error:'invalid_origin'},403);
   if(!req.headers.get('content-type')?.startsWith('application/json')||Number(req.headers.get('content-length')||0)>8192)return json({error:'invalid_request'},400);
   const raw=await req.text();if(Buffer.byteLength(raw)>8192)return json({error:'invalid_request'},400);
   let p;try{p=JSON.parse(raw)}catch{return json({error:'invalid_request'},400)}
   if(!p||typeof p!=='object'||Array.isArray(p)||p.website||!uuid(p.requestId)||!string(p.name,2,120)||!email(p.email)||!string(p.company,2,120)||!allowedSegments.has(p.segment)||!allowedVolumes.has(p.volume)||p.contactPermission!==true)return json({error:'invalid_request'},400);
   if(p.phone!==undefined&&p.phone!==''&&!(typeof p.phone==='string'&&/^\+?[0-9 ()-]{8,22}$/.test(p.phone)))return json({error:'invalid_phone'},400);
   let productsOfInterest=[product];
   if(p.productsOfInterest!==undefined){
    if(!Array.isArray(p.productsOfInterest)||p.productsOfInterest.length<1||p.productsOfInterest.length>3||!p.productsOfInterest.every(x=>typeof x==='string'&&ALLOWED_INTERESTS.has(x)))return json({error:'invalid_products'},400);
    productsOfInterest=[...new Set(p.productsOfInterest)];
   }
   const program=p.program===undefined?'founding_merchant_2027':(typeof p.program==='string'&&ALLOWED_PROGRAMS.has(p.program)?p.program:null);
   if(!program)return json({error:'invalid_program'},400);
   // Product, program, commercial team, AI consent, and tenant source are fixed/allowlisted server-side.
   const payload={external_id:'atlas-'+product+'-'+p.requestId,name:p.name.trim(),email:p.email.trim().toLowerCase(),company:p.company.trim(),segment:p.segment,estimated_monthly_volume:p.volume,source_product:product,products_of_interest:productsOfInterest,program,commercial_team:'atlascore-founding-merchants',contact_permission:'requested-business-contact',permission_version:'2026-12-23',ai_service_consent:true,ai_service_consent_version:'2026-12-23',submission_status:'completed'};
   if(p.phone)payload.phone=p.phone.trim();
   const body=JSON.stringify(payload);
   const signature=createHmac('sha256',secret).update(body).digest('hex');
   let r;try{r=await fetchImpl(endpoint,{method:'POST',headers:{'Content-Type':'application/json','X-Deskcomm-Signature':signature},body,redirect:'error',signal:AbortSignal.timeout(10000)})}catch{return json({error:'delivery_uncertain',retryWithSameRequestId:true},503)}
   if(!r.ok)return json({error:r.status===429?'rate_limited':'crm_unavailable',retryWithSameRequestId:true},r.status===429?429:503);
   let result;try{result=await r.json()}catch{return json({error:'delivery_uncertain',retryWithSameRequestId:true},503)}
   if(!result?.data?.lead_id&&!result?.lead_id)return json({error:'delivery_uncertain',retryWithSameRequestId:true},503);
   return json({status:'received',requestId:p.requestId,program,productsOfInterest},201);
  }catch{return json({error:'temporarily_unavailable'},503)}
 };
}
