import {isAllowedOrigin} from './engine.mjs';
const PRODUCTS = { depix: ['https://depix.center','https://www.depix.center'], atlaswallet: ['https://atlaswallet.org','https://www.atlaswallet.org'], pagarpix: ['https://pagarpix.org','https://www.pagarpix.org'] };
const COOKIE='__Host-atlas_id';
const TTL=1800;
const json=(data,status=200,extra={})=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',...extra}});
const validEmail=x=>typeof x==='string'&&x.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x);
const validName=x=>typeof x==='string'&&x.trim().length>=2&&x.trim().length<=120;
const validPassword=x=>typeof x==='string'&&x.length>=12&&x.length<=72;
const config=env=>{try{
 const url=new URL(env.ATLAS_ID_URL);
 if(url.protocol!=='https:'||!/^([a-z0-9-]+\.)supabase\.co$/.test(url.hostname)||url.username||url.password||url.port||url.pathname!=='/'||url.search||url.hash)return null;
 const key=env.ATLAS_ID_PUBLIC_KEY;
 // A legacy JWT must be an anon key; service role and secret keys are forbidden.
 if(typeof key!=='string'||!key.startsWith('sb_publishable_'))return null;
 return {url:url.origin,key,openSignup:env.ATLAS_ID_OPEN_SIGNUP==='true'};
}catch{return null}};
const sessionCookie=(token,seconds)=>COOKIE+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+seconds;
const readCookie=req=>{const c=req.headers.get('cookie')||'';const m=c.split(';').map(x=>x.trim()).find(x=>x.startsWith(COOKIE+'='));return m?.slice(COOKIE.length+1)||''};
async function data(req){
 if(!req.headers.get('content-type')?.startsWith('application/json'))throw Error('invalid_content_type');
 const max=8192;
 if(Number(req.headers.get('content-length')||0)>max)throw Error('too_large');
 const body=await req.text();if(Buffer.byteLength(body)>max)throw Error('too_large');
 const result=JSON.parse(body);if(!result||typeof result!=='object'||Array.isArray(result))throw Error('invalid_request');return result;
}
export function createIdentityHandler({product,env=process.env,fetchImpl=fetch}){
 if(!Object.hasOwn(PRODUCTS,product))throw Error('invalid_product');
 const origins=PRODUCTS[product];
 const cfg=config(env);
 const getUser=async token=>{
  if(!token||token.length>3500||!/^[A-Za-z0-9_.-]+$/.test(token))return null;
  const r=await upstream('/auth/v1/user',{token});
  if(!r.ok)return null;
  const u=await r.json();return u?.id&&u.email_confirmed_at&&!u.is_anonymous?u:null;
 };
 async function upstream(path,{method='GET',token,body,headers={}}={}){
  const h={apikey:cfg.key,'Content-Type':'application/json',...headers};
  if(token)h.Authorization='Bearer '+token;
  else if(path.startsWith('/rest/'))throw Error('missing_token');
  return fetchImpl(cfg.url+path,{method,headers:h,...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:'error',signal:AbortSignal.timeout(10000)});
 }
 return async req=>{
  try{
   const url=new URL(req.url);const action=url.searchParams.get('action')||'status';
   if(!isAllowedOrigin(url.origin,product,env))return json({error:'invalid_origin'},403);
   if(req.method==='GET'&&action==='status')return json({configured:!!cfg,signup:!!cfg?.openSignup,product,financialEnabled:false});
   if(!cfg)return json({error:'identity_unavailable'},503);
   if(req.method==='GET'&&action==='me'){
    const token=readCookie(req),u=await getUser(token);if(!u)return json({error:'unauthenticated'},401);
    const r=await upstream('/rest/v1/atlas_product_access_requests?select=product,status,display_name,created_at,access_origin,authorized_at&product=eq.'+product,{token});
    if(!r.ok)return json({error:'access_lookup_unavailable'},503);
    const request=(await r.json())[0]||null;
    return json({user:{id:u.id,email:u.email},request,accessGranted:request?.status==='approved',financialEnabled:false});
   }
   if(req.method!=='POST')return json({error:'method_not_allowed'},405,{'Allow':'GET, POST'});
   // All mutations require same-origin HTTPS JSON. No wildcard CORS.
   if(req.headers.get('origin')!==url.origin||req.headers.get('sec-fetch-site')==='cross-site')return json({error:'invalid_origin'},403);
   let input;try{input=await data(req)}catch{return json({error:'invalid_request'},400)}
   if(action==='signup'){
    if(!cfg.openSignup)return json({error:'signup_disabled'},403);
    if(!validEmail(input.email)||!validPassword(input.password))return json({error:'invalid_credentials'},400);
    const r=await upstream('/auth/v1/signup?redirect_to='+encodeURIComponent(url.origin+'/acesso/'),{method:'POST',body:{email:input.email.trim().toLowerCase(),password:input.password}});
    if(r.status===429)return json({error:'rate_limited'},429);
    if(!r.ok)return json({error:'signup_failed'},400);
    // Never set a cookie from signup. Confirmation and password sign-in are separate.
    return json({status:'check_email'},202);
   }
   // Invite and email OTP do not grant product or financial privileges.
   if(action==='send-code'){
    if(!validEmail(input.email))return json({error:'invalid_email'},400);
    const email=input.email.trim().toLowerCase();
    let r=await upstream('/auth/v1/otp',{method:'POST',body:{email,create_user:false}});
    // An invited, unconfirmed account can be rejected by /otp when signup is disabled.
    // Resend an existing signup confirmation only; never open signup or create an account.
    if(r.status===422){const err=await r.json().catch(()=>({}));if(err.error_code==='signup_disabled')r=await upstream('/auth/v1/resend',{method:'POST',body:{email,type:'signup'}});}
    if(r.status===429)return json({error:'rate_limited'},429);
    // Same response for existing and unknown addresses; never create users.
    if(r.status>=500)return json({error:'temporarily_unavailable'},503);
    return json({status:'check_email'},202);
   }
   if(action==='verify-code'){
    if(!validEmail(input.email)||typeof input.code!=='string'||!/^\d{8}$/.test(input.code)||!['invite','email'].includes(input.type))return json({error:'invalid_code'},400);
    const r=await upstream('/auth/v1/verify',{method:'POST',body:{email:input.email.trim().toLowerCase(),token:input.code,type:input.type}});
    if(r.status===429)return json({error:'rate_limited'},429);
    if(!r.ok)return json({error:'invalid_or_expired_code'},401);
    const t=await r.json();const u=await getUser(t.access_token);
    if(!u||u.email.toLowerCase()!==input.email.trim().toLowerCase())return json({error:'unconfirmed_or_invalid'},401);
    const seconds=Math.min(TTL,Number(t.expires_in)||0);if(!Number.isFinite(seconds)||seconds<1)return json({error:'invalid_session'},401);
    return json({status:'authenticated'},200,{'Set-Cookie':sessionCookie(t.access_token,seconds)});
   }
   if(action==='login'){
    if(!validEmail(input.email)||typeof input.password!=='string'||input.password.length>72||!input.password)return json({error:'invalid_credentials'},400);
    const r=await upstream('/auth/v1/token?grant_type=password',{method:'POST',body:{email:input.email.trim().toLowerCase(),password:input.password}});
    if(r.status===429)return json({error:'rate_limited'},429);
    if(!r.ok)return json({error:'invalid_credentials_or_unconfirmed'},401);
    const t=await r.json();const u=await getUser(t.access_token);
    if(!u)return json({error:'unconfirmed_or_invalid'},401);
    const seconds=Math.min(TTL,Number(t.expires_in)||0);if(seconds<1)return json({error:'invalid_session'},401);
    return json({status:'authenticated' },200,{'Set-Cookie':sessionCookie(t.access_token,seconds)});
   }
   const token=readCookie(req);
   if(action==='logout'){
    if(token&&await getUser(token)){try{await upstream('/auth/v1/logout?scope=local',{method:'POST',token})}catch{}}
    return json({status:'signed_out'},200,{'Set-Cookie':sessionCookie('',0)});
   }
   if(action==='request-access'){
    const u=await getUser(token);if(!u)return json({error:'unauthenticated'},401);
    if(!validName(input.displayName))return json({error:'invalid_name'},400);
    const r=await upstream('/rest/v1/atlas_product_access_requests',{method:'POST',token,headers:{Prefer:'return=representation'},body:{user_id:u.id,product,display_name:input.displayName.trim()}});
    if(r.status===409)return json({status:'already_requested'},200);
    if(!r.ok)return json({error:'access_request_failed'},503);
    const row=(await r.json())[0];if(row?.status!=='pending')return json({error:'invalid_response'},502);
    return json({status:'pending'},201);
   }
   return json({error:'unknown_action'},404);
  }catch{return json({error:'temporarily_unavailable'},503)}
 };
}
