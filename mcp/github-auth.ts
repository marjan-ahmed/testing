// Sign in with GitHub (spike): this server becomes its own small OAuth 2.1 authorization server
// and uses a GitHub OAuth app only to learn who is signing in. Only the GitHub user named in the
// config gets a token. Everything is stateless: client registrations, pending logins, codes and
// tokens are HMAC-signed with MCP_SIGNING_SECRET, so there is no database and no third-party
// identity account. Rotating the secret signs everyone out and forgets every client.
import {createHash,createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import {portfolioConfig} from './config.generated.js';

export type GithubAuth={clientId:string;clientSecret:string;key:Buffer;resource:string;origin:string;owner:string;scope:string};
const secretPattern=/^[A-Za-z0-9_-]{43,128}$/;
const ACCESS_TTL=3600, REFRESH_TTL=30*86400, CODE_TTL=120, PENDING_TTL=600, CLIENT_TTL=5*365*86400;

export function githubAuthSettings():GithubAuth|null{
 const clientId=process.env.GITHUB_OAUTH_CLIENT_ID||'',clientSecret=process.env.GITHUB_OAUTH_CLIENT_SECRET||'',secret=process.env.MCP_SIGNING_SECRET||'';
 if(!clientId&&!clientSecret&&!secret)return null;
 if(!/^[A-Za-z0-9._-]{1,100}$/.test(clientId)||!clientSecret||clientSecret.length>200||!secretPattern.test(secret))throw Error('Incomplete GitHub sign-in configuration');
 if(process.env.MCP_OAUTH_ISSUER)throw Error('Use GitHub sign-in or an external OAuth issuer, not both');
 const resource=process.env.MCP_PUBLIC_URL||portfolioConfig.publicUrl;
 const r=new URL(resource);
 if(r.protocol!=='https:'||r.username||r.password||r.search||r.hash||r.pathname!=='/mcp')throw Error('Invalid MCP_PUBLIC_URL');
 const owner=(process.env.MCP_OWNER_GITHUB||portfolioConfig.ownerGithub).toLowerCase();
 if(!/^[a-z0-9-]{1,39}$/.test(owner))throw Error('Invalid owner GitHub username');
 const scope=process.env.MCP_OAUTH_SCOPE||'portfolio:manage';
 if(!/^[a-zA-Z0-9:._/-]{1,100}$/.test(scope))throw Error('Invalid OAuth scope');
 const key=createHmac('sha256','proofolio/github-auth/v1').update(secret).digest();
 return {clientId,clientSecret,key,resource,origin:r.origin,owner,scope};
}

// --- signed, expiring blobs; the purpose is part of the MAC so one kind can't pass as another
const b64=(b:Buffer|string)=>Buffer.from(b).toString('base64url');
const now=()=>Math.floor(Date.now()/1000);
const sha=(s:string)=>createHash('sha256').update(s).digest('base64url');
function mac(s:GithubAuth,purpose:string,body:string){return createHmac('sha256',s.key).update(purpose+'.'+body).digest();}
export function seal(s:GithubAuth,purpose:string,data:Record<string,unknown>,ttl:number){
 const body=b64(JSON.stringify({...data,p:purpose,exp:now()+ttl}));
 return body+'.'+b64(mac(s,purpose,body));
}
export function unseal(s:GithubAuth,purpose:string,token:unknown):Record<string,any>|null{
 if(typeof token!=='string'||token.length>8000||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token))return null;
 const [body,sig]=token.split('.');
 const given=Buffer.from(sig,'base64url'),want=mac(s,purpose,body);
 if(given.length!==want.length||!timingSafeEqual(given,want))return null;
 try{
  const data=JSON.parse(Buffer.from(body,'base64url').toString('utf8'));
  if(!data||data.p!==purpose||!Number.isSafeInteger(data.exp)||data.exp<=now())return null;
  return data;
 }catch{return null;}
}

// --- responses
const json=(status:number,body:unknown,extra:Record<string,string>={})=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...extra}});
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization'};
const esc=(t:string)=>t.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'} as Record<string,string>)[c]);
const page=(status:number,title:string,text:string)=>new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+'</title><main style="font:16px/1.5 system-ui;max-width:32rem;margin:4rem auto;padding:0 1rem"><h1>'+esc(title)+'</h1><p>'+esc(text)+'</p></main>',{status,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'",'X-Frame-Options':'DENY'}});
function back(redirectUri:string,params:Record<string,string>){
 const u=new URL(redirectUri);for(const [k,v] of Object.entries(params))if(v)u.searchParams.set(k,v);
 return new Response(null,{status:302,headers:{Location:u.toString(),'Cache-Control':'no-store'}});
}
function settingsOr503(){try{return githubAuthSettings();}catch{return undefined;}}

export function githubAuthorizationMetadata(s:GithubAuth){
 return {issuer:s.origin,authorization_endpoint:s.origin+'/oauth/authorize',token_endpoint:s.origin+'/oauth/token',registration_endpoint:s.origin+'/oauth/register',
  response_types_supported:['code'],grant_types_supported:['authorization_code','refresh_token'],code_challenge_methods_supported:['S256'],
  token_endpoint_auth_methods_supported:['none'],scopes_supported:[s.scope]};
}

// Redirect URIs: https, http only on loopback, or an app's own scheme. Never script-like schemes.
function redirectOk(v:unknown){
 if(typeof v!=='string'||v.length>500)return false;
 try{
  const u=new URL(v);if(u.hash||u.username||u.password)return false;
  if(u.protocol==='https:')return true;
  if(u.protocol==='http:')return ['localhost','127.0.0.1','[::1]'].includes(u.hostname);
  return /^[a-z][a-z0-9+.-]*:$/.test(u.protocol)&&!['javascript:','data:','file:','vbscript:','blob:','about:','ftp:','ws:','wss:'].includes(u.protocol);
 }catch{return false;}
}

// POST /oauth/register (RFC 7591, public clients only). The client_id itself carries the redirect URIs.
export async function register(req:Request){
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 const s=settingsOr503();if(!s)return json(503,{error:'GitHub sign-in is not configured'},cors);
 if(req.method!=='POST')return json(405,{error:'invalid_request'},cors);
 const text=await req.text();if(text.length>10000)return json(413,{error:'invalid_client_metadata'},cors);
 let m:any;try{m=JSON.parse(text);}catch{return json(400,{error:'invalid_client_metadata'},cors);}
 const uris=m?.redirect_uris;
 if(!Array.isArray(uris)||!uris.length||uris.length>5||!uris.every(redirectOk))return json(400,{error:'invalid_redirect_uri',error_description:'redirect_uris must be 1 to 5 https, loopback http or app-scheme URLs'},cors);
 const name=typeof m.client_name==='string'?m.client_name.slice(0,100):undefined;
 const client_id=seal(s,'client',{r:uris,i:randomBytes(9).toString('base64url'),...(name?{n:name}:{})},CLIENT_TTL);
 return json(201,{client_id,client_id_issued_at:now(),redirect_uris:uris,...(name?{client_name:name}:{}),token_endpoint_auth_method:'none',grant_types:['authorization_code','refresh_token'],response_types:['code']},cors);
}

// Anyone can register a client, so a client is never trusted on its own: the owner approves it on a
// consent screen first. A random cookie set with that screen binds the approval and the GitHub
// round trip to the owner's own browser (SameSite=Lax keeps it off cross-site POSTs).
const COOKIE='__Host-pf_auth';
const cookieOf=(req:Request)=>/(?:^|;\s*)__Host-pf_auth=([A-Za-z0-9_-]{20,64})/.exec(req.headers.get('cookie')||'')?.[1]||'';
function consentPage(s:GithubAuth,pending:string,name:string,redirectUri:string,nonce:string){
 const host=(()=>{const u=new URL(redirectUri);return u.protocol==='https:'||u.protocol==='http:'?u.host:u.protocol.slice(0,-1)+' app';})();
 const html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Allow access?</title><main style="font:16px/1.5 system-ui;max-width:32rem;margin:4rem auto;padding:0 1rem"><h1>Allow access to your portfolio?</h1>'
  +'<p>An app that calls itself <strong>'+esc(name||'an unnamed app')+'</strong> wants to draft posts and open pull requests in your portfolio repo. It can\'t merge anything.</p>'
  +'<p>After sign-in it will be sent to <strong>'+esc(host)+'</strong>. The name above is whatever the app claimed; the address is what counts. Only continue if you just added this server in that app.</p>'
  +'<form method="post" action="/oauth/authorize"><input type="hidden" name="pending" value="'+esc(pending)+'"><button style="font:inherit;padding:.6rem 1rem">Continue with GitHub</button></form></main>';
 return new Response(html,{status:200,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'",'Set-Cookie':COOKIE+'='+nonce+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+PENDING_TTL}});
}

// GET /oauth/authorize: check the client and PKCE, then ask the owner to approve.
// POST /oauth/authorize: the owner approved; send the browser to GitHub.
export async function authorize(req:Request){
 const s=settingsOr503();if(!s)return page(503,'Sign-in is not set up','This server has no GitHub sign-in configured.');
 if(req.method==='POST'){
  const o=req.headers.get('origin');
  if(o&&o!==s.origin)return page(403,'Blocked','This approval did not come from this server\'s own page.');
  const text=await req.text();if(text.length>10000)return page(400,'Bad request','The approval form was too large.');
  const pending=new URLSearchParams(text).get('pending')||'';
  const p=unseal(s,'pending',pending);
  if(!p)return page(400,'Sign-in expired','Start again from your app. Sign-in links last 10 minutes.');
  const nonce=cookieOf(req);
  if(!nonce||sha(nonce)!==p.n)return page(403,'Blocked','Approve from the same browser that opened the sign-in page.');
  const gh=new URL('https://github.com/login/oauth/authorize');
  gh.searchParams.set('client_id',s.clientId);gh.searchParams.set('redirect_uri',s.origin+'/oauth/callback');
  gh.searchParams.set('state',pending);gh.searchParams.set('allow_signup','false');
  return new Response(null,{status:303,headers:{Location:gh.toString(),'Cache-Control':'no-store'}});
 }
 if(req.method!=='GET')return page(405,'Not allowed','Use the sign-in link from your app.');
 const q=new URL(req.url).searchParams;
 const clientId=q.get('client_id')||'',redirectUri=q.get('redirect_uri')||'';
 const client=unseal(s,'client',clientId);
 if(!client)return page(400,'Unknown app','This app is not registered with this server. Remove and add the server again in your app.');
 if(!client.r.includes(redirectUri))return page(400,'Wrong return address','The app asked to return to an address it did not register.');
 const state=(q.get('state')||'').slice(0,1000);
 if(q.get('response_type')!=='code')return back(redirectUri,{error:'unsupported_response_type',state});
 const challenge=q.get('code_challenge')||'';
 if(q.get('code_challenge_method')!=='S256'||!/^[A-Za-z0-9_-]{43,128}$/.test(challenge))return back(redirectUri,{error:'invalid_request',error_description:'PKCE with S256 is required',state});
 const resource=q.get('resource');
 if(resource&&resource!==s.resource)return back(redirectUri,{error:'invalid_target',state});
 const nonce=randomBytes(24).toString('base64url');
 const pending=seal(s,'pending',{c:sha(clientId),ru:redirectUri,cc:challenge,st:state,n:sha(nonce)},PENDING_TTL);
 return consentPage(s,pending,typeof client.n==='string'?client.n:'',redirectUri,nonce);
}

// GET /oauth/callback: GitHub says who signed in. Only the owner gets a code; GitHub's token is dropped.
export async function callback(req:Request){
 const s=settingsOr503();if(!s)return page(503,'Sign-in is not set up','This server has no GitHub sign-in configured.');
 const q=new URL(req.url).searchParams;
 const p=unseal(s,'pending',q.get('state'));
 if(!p)return page(400,'Sign-in expired','Start again from your app. Sign-in links last 10 minutes.');
 const nonce=cookieOf(req);
 if(!nonce||sha(nonce)!==p.n)return page(403,'Blocked','Finish sign-in in the same browser you started it in.');
 if(q.get('error'))return back(p.ru,{error:'access_denied',state:p.st});
 const code=q.get('code')||'';
 if(!/^[A-Za-z0-9_-]{1,100}$/.test(code))return back(p.ru,{error:'invalid_request',state:p.st});
 let login='',id=0;
 try{
  const t=await fetch('https://github.com/login/oauth/access_token',{method:'POST',headers:{Accept:'application/json','Content-Type':'application/json'},body:JSON.stringify({client_id:s.clientId,client_secret:s.clientSecret,code,redirect_uri:s.origin+'/oauth/callback'}),redirect:'error',signal:AbortSignal.timeout(8000)});
  const token=(await t.json() as any)?.access_token;
  if(!t.ok||typeof token!=='string')throw Error('exchange');
  const u=await fetch('https://api.github.com/user',{headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+token,'User-Agent':'proofolio-mcp'},redirect:'error',signal:AbortSignal.timeout(8000)});
  const me=await u.json() as any;
  if(!u.ok||typeof me?.login!=='string'||!Number.isSafeInteger(me?.id))throw Error('user');
  login=me.login.toLowerCase();id=me.id;
 }catch{console.warn('[mcp-auth] github_exchange_failed');return page(502,'GitHub sign-in failed','GitHub did not confirm the sign-in. Try again.');}
 if(login!==s.owner){console.warn('[mcp-auth] github_not_owner');return page(403,'Not the owner','This portfolio server only accepts its owner\'s GitHub account.');}
 const issued=seal(s,'code',{c:p.c,ru:p.ru,cc:p.cc,sub:'github:'+id,login},CODE_TTL);
 return back(p.ru,{code:issued,state:p.st});
}

function tokens(s:GithubAuth,c:string,sub:string,login:string){
 return {access_token:seal(s,'access',{sub,login,aud:s.resource,scope:s.scope},ACCESS_TTL),token_type:'Bearer',expires_in:ACCESS_TTL,
  refresh_token:seal(s,'refresh',{c,sub,login},REFRESH_TTL),scope:s.scope};
}
// POST /oauth/token: authorization_code with PKCE, or refresh_token.
export async function token(req:Request){
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 const s=settingsOr503();if(!s)return json(503,{error:'GitHub sign-in is not configured'},cors);
 if(req.method!=='POST')return json(405,{error:'invalid_request'},cors);
 const text=await req.text();if(text.length>20000)return json(400,{error:'invalid_request'},cors);
 const f=(req.headers.get('content-type')||'').includes('application/json')?new URLSearchParams(Object.entries((()=>{try{return JSON.parse(text)}catch{return {}}})()).map(([k,v])=>[k,String(v)])):new URLSearchParams(text);
 const clientId=f.get('client_id')||'';
 if(!unseal(s,'client',clientId))return json(401,{error:'invalid_client'},cors);
 const resource=f.get('resource');
 if(resource&&resource!==s.resource)return json(400,{error:'invalid_target'},cors);
 const grant=f.get('grant_type');
 if(grant==='authorization_code'){
  const c=unseal(s,'code',f.get('code'));
  const verifier=f.get('code_verifier')||'';
  if(!c||c.c!==sha(clientId)||c.ru!==f.get('redirect_uri')||!/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)||sha(verifier)!==c.cc)return json(400,{error:'invalid_grant'},cors);
  if(c.login!==s.owner)return json(400,{error:'invalid_grant'},cors);
  return json(200,tokens(s,c.c,c.sub,c.login),cors);
 }
 if(grant==='refresh_token'){
  const r=unseal(s,'refresh',f.get('refresh_token'));
  if(!r||r.c!==sha(clientId)||r.login!==s.owner)return json(400,{error:'invalid_grant'},cors);
  return json(200,tokens(s,r.c,r.sub,r.login),cors);
 }
 return json(400,{error:'unsupported_grant_type'},cors);
}

// Used by the MCP endpoint for every request that carries one of our access tokens.
export function verifyGithubAccess(s:GithubAuth,bearer:string){
 const a=unseal(s,'access',bearer);
 return !!a&&a.aud===s.resource&&a.login===s.owner&&a.scope===s.scope;
}
