import test from 'node:test';
import assert from 'node:assert/strict';
import {createSign,generateKeyPairSync} from 'node:crypto';
import {POST} from './api/mcp.js';
import {resourceMetadata,authorizationMetadata} from './metadata.js';
import {verifyOAuthToken} from './oauth.js';
import {portfolioConfig} from './config.generated.js';

const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const jwk={...publicKey.export({format:'jwk'}),kid:'fixture-key',alg:'RS256',use:'sig'};
const issuer='https://issuer.example.invalid';
const url=portfolioConfig.publicUrl;
const tokenSecret='s'.repeat(43);
const body=(method:string,params:Record<string,unknown>={})=>JSON.stringify({jsonrpc:'2.0',id:17,method,params});
function sign(claims:Record<string,unknown>={},header:Record<string,unknown>={}){
 const now=Math.floor(Date.now()/1000);
 const head=Buffer.from(JSON.stringify({alg:'RS256',typ:'JWT',kid:'fixture-key',...header})).toString('base64url');
 const payload=Buffer.from(JSON.stringify({iss:issuer,aud:url,sub:'owner_123',iat:now,exp:now+600,scope:'portfolio:manage',...claims})).toString('base64url');
 const sig=createSign('RSA-SHA256');sig.update(head+'.'+payload);sig.end();
 return head+'.'+payload+'.'+sig.sign(privateKey).toString('base64url');
}
async function rpc(method:string,token:string,params:Record<string,unknown>={}){
 const response=await POST(new Request(url,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream',Authorization:'Bearer '+token},body:body(method,params)}));
 const content=await response.text();
 const messages=response.headers.get('content-type')?.includes('text/event-stream')
  ? content.split(/\r?\n/).filter(s=>s.startsWith('data:')).map(s=>JSON.parse(s.slice(5).trim()))
  : [JSON.parse(content)];
 return {response,message:messages.find(x=>x.result||x.error)};
}
test('universal MCP OAuth JWT, issuer discovery, resources and prompts',async t=>{
 const keys=['MCP_ACCESS_TOKEN','GITHUB_TOKEN','MCP_OAUTH_ISSUER','MCP_OAUTH_OWNER_SUB','MCP_OAUTH_SCOPE','MCP_PUBLIC_URL','MCP_ALLOWED_ORIGINS'];
 const previous=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
 const originalFetch=globalThis.fetch;
 t.after(()=>{
  for(const k of keys)if(previous[k]===undefined)delete process.env[k];else process.env[k]=previous[k];
  globalThis.fetch=originalFetch;
 });
 process.env.MCP_ACCESS_TOKEN=tokenSecret;
 process.env.GITHUB_TOKEN='mocked-github-token';
 process.env.MCP_OAUTH_ISSUER=issuer;
 process.env.MCP_OAUTH_OWNER_SUB='owner_123';
 process.env.MCP_OAUTH_SCOPE='portfolio:manage';
 process.env.MCP_PUBLIC_URL=url;
 delete process.env.MCP_ALLOWED_ORIGINS;
 const fetchCalls:string[]=[];
 globalThis.fetch=async(input,init)=>{
  const address=String(input);fetchCalls.push(address);
  assert.equal(init?.redirect,'error','Upstream OAuth requests must not redirect');
  if(address===issuer+'/oauth2/jwks')return Response.json({keys:[jwk]});
  if(address===issuer+'/.well-known/oauth-authorization-server')return Response.json({issuer,authorization_endpoint:issuer+'/oauth2/authorize',token_endpoint:issuer+'/oauth2/token',registration_endpoint:issuer+'/oauth2/register',code_challenge_methods_supported:['S256']});
  throw Error('Unexpected network request '+address);
 };
 await t.test('publishes protected resource metadata with correct OAuth server',async()=>{
  const response=await resourceMetadata();assert.equal(response.status,200);
  const metadata=await response.json();
  assert.equal(metadata.resource,url);
  assert.deepEqual(metadata.authorization_servers,[issuer]);
  assert.deepEqual(metadata.scopes_supported,['portfolio:manage']);
  const auth=await authorizationMetadata();assert.equal(auth.status,200);
  assert.equal((await auth.json()).issuer,issuer);
 });
 await t.test('valid owner JWT works, lists all tools and both prompts/resources',async()=>{
  const jwt=sign();
  assert((await verifyOAuthToken(jwt))?.sub==='owner_123');
  const tools=await rpc('tools/list',jwt);assert.equal(tools.response.status,200);
  assert.equal(tools.message.result.tools.length,15);
  const prompts=await rpc('prompts/list',jwt);assert.equal(prompts.response.status,200);
  assert.deepEqual(prompts.message.result.prompts.map((p:{name:string})=>p.name).sort(),['design-linkedin-graphic','draft-engineering-article']);
  const resources=await rpc('resources/list',jwt);assert.equal(resources.response.status,200);
  assert.equal(resources.message.result.resources.length,2);
  const prompt=await rpc('prompts/get',jwt,{name:'draft-engineering-article',arguments:{topic:'Testing reliable agents'}});
  assert.match(prompt.message.result.messages[0].content.text,/Testing reliable agents/);
  const resource=await rpc('resources/read',jwt,{uri:'portfolio://guides/visual-graphics'});
  assert.match(resource.message.result.contents[0].text,/Bauhaus/);
 });
 await t.test('rejects forged, wrong-owner, wrong-audience, wrong-scope and expired JWTs',async()=>{
  const good=sign();
  for(const bad of [
   good.slice(0,-8)+'aaaaaaaa',
   sign({sub:'another-person'}),
   sign({aud:'https://attacker.example/mcp'}),
   sign({scope:'openid email'}),
   sign({exp:Math.floor(Date.now()/1000)-10}),
   sign({iss:'https://imposter.example'}),
   sign({iat:Math.floor(Date.now()/1000)+100}),
   sign({}, {alg:'none'})
  ]){
   assert.equal(await verifyOAuthToken(bad),null);
   assert.equal((await rpc('tools/list',bad)).response.status,401);
  }
 });
 await t.test('401 advertises standards-based OAuth discovery and static bearer remains compatible',async()=>{
  const missing=await POST(new Request(url,{method:'POST',headers:{'Content-Type':'application/json'},body:body('tools/list')}));
  assert.equal(missing.status,401);
  assert.ok((missing.headers.get('www-authenticate')||'').includes('resource_metadata="'+new URL(url).origin+'/.well-known/oauth-protected-resource/mcp"'));
  assert.equal((await rpc('tools/list',tokenSecret)).response.status,200);
 });
 await t.test('misconfiguration fails closed; no OAuth metadata exposed',async()=>{
  delete process.env.MCP_OAUTH_OWNER_SUB;
  assert.equal((await resourceMetadata()).status,503);
  process.env.MCP_OAUTH_OWNER_SUB='owner_123';
  delete process.env.GITHUB_TOKEN;
  assert.equal((await rpc('tools/list',sign())).response.status,503);
  process.env.GITHUB_TOKEN='mocked-github-token';
 });
 assert(fetchCalls.every(s=>s.startsWith(issuer+'/')),'No untrusted JWKS hosts contacted');
});
