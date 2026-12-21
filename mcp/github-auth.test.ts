import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {POST} from './api/mcp.js';
import {register,authorize,callback,token} from './github-auth.js';
import {resourceMetadata,authorizationMetadata} from './metadata.js';
import {portfolioConfig} from './config.generated.js';

const mcpUrl=portfolioConfig.publicUrl;
const origin=new URL(mcpUrl).origin;
const owner=portfolioConfig.ownerGithub;
const redirect='https://client.example.invalid/callback';
const verifier='v'.repeat(50);
const challenge=createHash('sha256').update(verifier).digest('base64url');
const env=['GITHUB_OAUTH_CLIENT_ID','GITHUB_OAUTH_CLIENT_SECRET','MCP_SIGNING_SECRET','MCP_OAUTH_ISSUER','MCP_OAUTH_OWNER_SUB','MCP_ACCESS_TOKEN','GITHUB_TOKEN','MCP_PUBLIC_URL'] as const;

function configure(){
 process.env.GITHUB_OAUTH_CLIENT_ID='Iv1.fixture';
 process.env.GITHUB_OAUTH_CLIENT_SECRET='fixture-secret';
 process.env.MCP_SIGNING_SECRET='k'.repeat(43);
 process.env.GITHUB_TOKEN='fixture-not-a-real-token';
 delete process.env.MCP_OAUTH_ISSUER;delete process.env.MCP_OAUTH_OWNER_SUB;delete process.env.MCP_ACCESS_TOKEN;delete process.env.MCP_PUBLIC_URL;
}
// GitHub is mocked: the code exchange returns a token, /user returns whoever we say signed in.
function mockGithub(login:string){
 const real=globalThis.fetch;
 globalThis.fetch=(async(input:any)=>{
  const u=String(input instanceof Request?input.url:input);
  if(u==='https://github.com/login/oauth/access_token')return Response.json({access_token:'gho_fixture'});
  if(u==='https://api.github.com/user')return Response.json({login,id:4242});
  throw Error('unexpected fetch '+u);
 }) as typeof fetch;
 return ()=>{globalThis.fetch=real;};
}
const form=(o:Record<string,string>)=>new Request(origin+'/oauth/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(o).toString()});
async function registerClient(uris=[redirect],name='Fixture client'){
 const r=await register(new Request(origin+'/oauth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({redirect_uris:uris,client_name:name})}));
 return {status:r.status,body:await r.json() as any};
}
function authorizeUrl(clientId:string,extra:Record<string,string>={}){
 return origin+'/oauth/authorize?'+new URLSearchParams({response_type:'code',client_id:clientId,redirect_uri:redirect,code_challenge:challenge,code_challenge_method:'S256',state:'xyz',resource:mcpUrl,...extra});
}
// The consent screen: returns the hidden pending value and the browser cookie it set.
async function consent(clientId:string){
 const a=await authorize(new Request(authorizeUrl(clientId)));
 assert.equal(a.status,200);
 const html=await a.text();
 const pending=/name="pending" value="([^"]+)"/.exec(html)![1];
 const cookie=/^(__Host-pf_auth=[^;]+)/.exec(a.headers.get('set-cookie')||'')![1];
 return {html,pending,cookie};
}
const approve=(pending:string,headers:Record<string,string>)=>authorize(new Request(origin+'/oauth/authorize',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',...headers},body:new URLSearchParams({pending}).toString()}));
async function signIn(login:string=owner){
 const {body:client}=await registerClient();
 const {pending,cookie}=await consent(client.client_id);
 const a=await approve(pending,{Cookie:cookie,Origin:origin});
 assert.equal(a.status,303);
 const gh=new URL(a.headers.get('location')!);
 const restore=mockGithub(login);
 try{
  const cb=await callback(new Request(origin+'/oauth/callback?code=ghcode&state='+gh.searchParams.get('state'),{headers:{Cookie:cookie}}));
  return {client,gh,cb,cookie};
 }finally{restore();}
}
async function listTools(bearer:string){
 const r=await POST(new Request(mcpUrl,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream',Authorization:'Bearer '+bearer},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/list',params:{}})}));
 return r.status;
}

test('GitHub sign-in (stateless OAuth authorization server)',async t=>{
 const saved=Object.fromEntries(env.map(k=>[k,process.env[k]]));
 t.after(()=>{for(const k of env)saved[k]===undefined?delete process.env[k]:process.env[k]=saved[k];});

 await t.test('off unless all three variables are set, and never together with an external issuer',async()=>{
  for(const k of env)delete process.env[k];
  assert.equal((await registerClient()).status,503);
  configure();delete process.env.MCP_SIGNING_SECRET;
  process.env.GITHUB_OAUTH_CLIENT_ID='Iv1.fixture';
  assert.equal(await listTools('x.y'),503);
  configure();process.env.MCP_OAUTH_ISSUER='https://issuer.example.invalid';process.env.MCP_OAUTH_OWNER_SUB='user_1';
  assert.equal(await listTools('x.y'),503);
 });

 await t.test('publishes metadata that points clients at this server',async()=>{
  configure();
  const rm=await (await resourceMetadata()).json() as any;
  assert.deepEqual(rm.authorization_servers,[origin]);
  const am=await (await authorizationMetadata()).json() as any;
  assert.equal(am.issuer,origin);
  assert.deepEqual(am.code_challenge_methods_supported,['S256']);
  assert.equal(am.registration_endpoint,origin+'/oauth/register');
  const r=await POST(new Request(mcpUrl,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:'{}'}));
  assert.equal(r.status,401);
  assert.match(r.headers.get('www-authenticate')||'',/resource_metadata="https:\/\/[^"]+\/\.well-known\/oauth-protected-resource\/mcp"/);
 });

 await t.test('registration refuses unsafe redirect addresses',async()=>{
  configure();
  for(const bad of ['javascript:alert(1)','http://evil.example/cb','data:text/html,x','https://x.example/cb#frag'])
   assert.equal((await registerClient([bad])).status,400,bad);
  for(const good of ['http://localhost:3333/cb','http://127.0.0.1/cb','cursor://anysphere.cursor/cb',redirect])
   assert.equal((await registerClient([good])).status,201,good);
 });

 await t.test('owner signs in, gets tokens, and can call the tools',async()=>{
  configure();
  const {client,gh,cb}=await signIn();
  assert.equal(gh.origin+gh.pathname,'https://github.com/login/oauth/authorize');
  assert.equal(gh.searchParams.get('redirect_uri'),origin+'/oauth/callback');
  assert.equal(cb.status,302);
  const back=new URL(cb.headers.get('location')!);
  assert.equal(back.origin+back.pathname,redirect);
  assert.equal(back.searchParams.get('state'),'xyz');
  const code=back.searchParams.get('code')!;
  const base={grant_type:'authorization_code',client_id:client.client_id,redirect_uri:redirect,code};
  assert.equal((await token(form({...base,code_verifier:'w'.repeat(50)}))).status,400,'wrong PKCE verifier');
  assert.equal((await token(form({...base,redirect_uri:'https://other.example.invalid/cb',code_verifier:verifier}))).status,400,'wrong redirect');
  const r=await token(form({...base,code_verifier:verifier}));
  assert.equal(r.status,200);
  const tk=await r.json() as any;
  assert.equal(tk.token_type,'Bearer');
  assert.equal(await listTools(tk.access_token),200);
  // Purpose binding: no signed blob works as another kind.
  assert.equal(await listTools(tk.refresh_token),401);
  assert.equal(await listTools(code),401);
  assert.equal(await listTools(client.client_id),401);
  assert.equal((await token(form({grant_type:'refresh_token',client_id:client.client_id,refresh_token:tk.access_token}))).status,400);
  // Tampering breaks the signature.
  const [body,sig]=tk.access_token.split('.');
  const forged=Buffer.from(JSON.stringify({...JSON.parse(Buffer.from(body,'base64url').toString()),login:'someone-else'})).toString('base64url')+'.'+sig;
  assert.equal(await listTools(forged),401);
  // Refresh works and rotates.
  const rr=await token(form({grant_type:'refresh_token',client_id:client.client_id,refresh_token:tk.refresh_token}));
  assert.equal(rr.status,200);
  assert.equal(await listTools((await rr.json() as any).access_token),200);
  // Another client can't use this client's refresh token.
  const {body:other}=await registerClient();
  assert.equal((await token(form({grant_type:'refresh_token',client_id:other.client_id,refresh_token:tk.refresh_token}))).status,400);
 });

 await t.test('anyone else who signs in with GitHub is turned away',async()=>{
  configure();
  const {cb}=await signIn('not-the-owner');
  assert.equal(cb.status,403);
  assert.equal(cb.headers.get('location'),null);
 });

 await t.test('authorize checks the client before redirecting anywhere',async()=>{
  configure();
  const {body:client}=await registerClient();
  const unknown=await authorize(new Request(authorizeUrl('forged.client')));
  assert.equal(unknown.status,400);
  const wrongReturn=await authorize(new Request(authorizeUrl(client.client_id,{redirect_uri:'https://attacker.example.invalid/cb'})));
  assert.equal(wrongReturn.status,400);
  assert.equal(wrongReturn.headers.get('location'),null);
  const noPkce=await authorize(new Request(authorizeUrl(client.client_id,{code_challenge_method:'plain'})));
  assert.match(noPkce.headers.get('location')||'',/error=invalid_request/);
  const otherResource=await authorize(new Request(authorizeUrl(client.client_id,{resource:'https://elsewhere.example.invalid/mcp'})));
  assert.match(otherResource.headers.get('location')||'',/error=invalid_target/);
 });

 await t.test('the owner must approve each sign-in from their own browser',async()=>{
  configure();
  const {body:client}=await registerClient([redirect],'<script>alert(1)</script>');
  const {html,pending,cookie}=await consent(client.client_id);
  assert.ok(!html.includes('<script>alert'),'client name is escaped');
  assert.match(html,/client\.example\.invalid/,'shows where the code will go');
  // A page on another site auto-submitting the form: no cookie (SameSite=Lax) and a foreign Origin.
  assert.equal((await approve(pending,{Origin:origin})).status,403,'no cookie');
  assert.equal((await approve(pending,{Cookie:cookie,Origin:'https://attacker.example.invalid'})).status,403,'cross-site');
  // An attacker who fetched the consent page from their own machine has a different cookie.
  const theirs=await consent(client.client_id);
  assert.equal((await approve(pending,{Cookie:theirs.cookie,Origin:origin})).status,403,'someone else\'s cookie');
  // The GitHub callback is bound to the same browser too.
  const ok=await approve(pending,{Cookie:cookie,Origin:origin});
  const state=new URL(ok.headers.get('location')!).searchParams.get('state')!;
  const restore=mockGithub(owner);
  try{assert.equal((await callback(new Request(origin+'/oauth/callback?code=ghcode&state='+state))).status,403);}finally{restore();}
 });

 await t.test('tokens stop working after they expire or the signing secret changes',async()=>{
  configure();
  const {client,cb}=await signIn();
  const code=new URL(cb.headers.get('location')!).searchParams.get('code')!;
  const tk=await (await token(form({grant_type:'authorization_code',client_id:client.client_id,redirect_uri:redirect,code,code_verifier:verifier}))).json() as any;
  const realNow=Date.now;
  try{Date.now=()=>realNow()+2*3600*1000;assert.equal(await listTools(tk.access_token),401);}finally{Date.now=realNow;}
  process.env.MCP_SIGNING_SECRET='z'.repeat(43);
  assert.equal(await listTools(tk.access_token),401);
 });
});
