import {portfolioConfig} from './config.generated.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {POST, GET, DELETE, OPTIONS} from './api/mcp.js';
import {MAX_HTTP_BODY,handleMcp} from './http.js';

const names = ['get_portfolio_context','list_articles','create_article','update_article','create_branded_graphic','upload_image','preview_article','submit_for_review','get_publish_status','list_cms_content','get_cms_content','create_cms_project','update_cms_content','archive_project','delete_project'].sort();
const token = 'a'.repeat(43); // Fixture only; never a production credential.
const url = 'https://mcp.example.invalid/mcp';
const baseHeaders = {Accept:'application/json, text/event-stream','Content-Type':'application/json'};
const authHeaders = {...baseHeaders,Authorization:'Bearer '+token};
function request(method: string, body?: unknown, headers: Record<string,string> = authHeaders) {
  return new Request(url,{method,headers,...(body === undefined ? {} : {body: JSON.stringify(body)})});
}
async function readRpc(response:Response) {
  const body = await response.text();
  if (response.headers.get('content-type')?.includes('text/event-stream')) {
    const data = body.split(/\r?\n/).filter(line=>line.startsWith('data:')).map(line=>JSON.parse(line.slice(5).trim()));
    return data.find(message=>message.result || message.error);
  }
  return JSON.parse(body);
}
const rpc = (method:string,params:unknown={},id=1)=>({jsonrpc:'2.0',id,method,params});

test('authenticated remote MCP transport', async t=>{
  const previous = {access:process.env.MCP_ACCESS_TOKEN,github:process.env.GITHUB_TOKEN,origins:process.env.MCP_ALLOWED_ORIGINS};
  const restore = (key:string,value:string|undefined)=>value===undefined?delete process.env[key]:process.env[key]=value;
  t.after(()=>{
    restore('MCP_ACCESS_TOKEN',previous.access);
    restore('GITHUB_TOKEN',previous.github);
    restore('MCP_ALLOWED_ORIGINS',previous.origins);
  });
  process.env.MCP_ACCESS_TOKEN=token;
  process.env.GITHUB_TOKEN='fixture-not-a-real-token';
  delete process.env.MCP_ALLOWED_ORIGINS;

  await t.test('fails closed without configured credentials',async()=>{
    delete process.env.MCP_ACCESS_TOKEN;
    assert.equal((await POST(request('POST',rpc('tools/list')))).status,503);
    process.env.MCP_ACCESS_TOKEN='too-short';
    assert.equal((await POST(request('POST',rpc('tools/list')))).status,503);
    process.env.MCP_ACCESS_TOKEN=token;
    delete process.env.GITHUB_TOKEN;
    assert.equal((await POST(request('POST',rpc('tools/list')))).status,503);
    process.env.GITHUB_TOKEN='fixture-not-a-real-token';
  });
  await t.test('requires authentication on POST, GET, DELETE; never caches',async()=>{
    for(const [handler,method] of [[POST,'POST'],[GET,'GET'],[DELETE,'DELETE']] as const){
      const missing=await handler(request(method,undefined,baseHeaders));
      assert.equal(missing.status,401);
      assert.equal(missing.headers.get('cache-control'),'no-store');
      assert.match(missing.headers.get('www-authenticate')||'',/^Bearer/);
      assert.equal((await handler(request(method,undefined,{...baseHeaders,Authorization:'Bearer '+'b'.repeat(43)}))).status,401);
    }
  });
  await t.test('checks Origin before dispatch and only enables explicit HTTPS origins',async()=>{
    assert.equal((await POST(request('POST',rpc('tools/list'),{...authHeaders,Origin:'https://evil.example.invalid'}))).status,403);
    process.env.MCP_ALLOWED_ORIGINS='https://client.example.invalid';
    const headers={...baseHeaders,Origin:'https://client.example.invalid'};
    const preflight=await OPTIONS(request('OPTIONS',undefined,headers));
    assert.equal(preflight.status,204);
    assert.equal(preflight.headers.get('access-control-allow-origin'),headers.Origin);
    assert.equal((await POST(request('POST',rpc('tools/list'),headers))).status,401);
    assert.equal((await POST(request('POST',rpc('tools/list'),{...authHeaders,Origin:'null'}))).status,403);
    delete process.env.MCP_ALLOWED_ORIGINS;
  });
  await t.test('legacy initialization and SSE list return all fifteen tools without a session',async()=>{
    const init=await POST(request('POST',rpc('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'remote-test',version:'1'}})));
    assert.equal(init.status,200);
    assert.equal(init.headers.get('mcp-session-id'),null);
    assert.equal((await readRpc(init)).result.serverInfo.name,portfolioConfig.serverName);
    const notification=await POST(request('POST',{jsonrpc:'2.0',method:'notifications/initialized'}));
    assert.equal(notification.status,202);
    const list=await POST(request('POST',rpc('tools/list')));
    assert.equal(list.status,200);
    assert.match(list.headers.get('content-type')||'',/text\/event-stream/);
    const tools=(await readRpc(list)).result.tools as {name:string;inputSchema:{properties:Record<string,{default?:unknown}>}}[];
    assert.deepEqual(tools.map(x=>x.name).sort(),names);
    // Human in the loop: LinkedIn is opt-in when an agent submits a draft for review.
    assert.equal(tools.find(x=>x.name==='submit_for_review')?.inputSchema.properties.publishToLinkedIn.default,false);
    // Stateless servers do not maintain global SSE session streams or delete sessions.
    assert.equal((await GET(request('GET'))).status,405);
    assert.equal((await DELETE(request('DELETE'))).status,405);
  });
  await t.test('modern discovery and tools/list use the same fifteen tools',async()=>{
    const _meta={'io.modelcontextprotocol/protocolVersion':'2026-07-28','io.modelcontextprotocol/clientInfo':{name:'remote-test',version:'1'},'io.modelcontextprotocol/clientCapabilities':{}};
    for (const method of ['server/discover','tools/list']){
      const result=await POST(request('POST',rpc(method,{_meta}),{...authHeaders,'MCP-Protocol-Version':'2026-07-28','Mcp-Method':method}));
      assert.equal(result.status,200);
      const data=await readRpc(result);
      if(method==='server/discover')assert.deepEqual(data.result.supportedVersions,['2026-07-28']);
      else assert.deepEqual(data.result.tools.map((x:{name:string})=>x.name).sort(),names);
    }
  });
  await t.test('invokes a read-only tool over HTTP with mocked GitHub, not a real account', async()=>{
    const originalFetch=globalThis.fetch;
    globalThis.fetch=async (input,init)=>{
      assert.match(String(input),/^https:\/\/api\.github\.com\/repos\/[^/]+\/[^/]+\/contents\/src\/content\/posts\?ref=main$/);
      assert.equal(new Headers(init?.headers).get('authorization'),'Bearer fixture-not-a-real-token');
      return Response.json([]);
    };
    try{
      const result=await POST(request('POST',rpc('tools/call',{name:'list_articles',arguments:{}})));
      assert.equal(result.status,200);
      assert.deepEqual(JSON.parse((await readRpc(result)).result.content[0].text),[]);
    }finally{globalThis.fetch=originalFetch;}
  });
  await t.test('limits request size also when Content-Length is absent',async()=>{
    const withLength=await POST(request('POST',rpc('tools/list'),{...authHeaders,'Content-Length':String(MAX_HTTP_BODY+1)}));
    assert.equal(withLength.status,413);
    const oversize=await POST(request('POST',rpc('tools/list',{ padding:'a'.repeat(MAX_HTTP_BODY) })));
    assert.equal(oversize.status,413);
    assert.equal((await handleMcp(request('PUT'))).status,405);
  });
});
