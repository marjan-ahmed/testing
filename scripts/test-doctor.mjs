// Runs npm run doctor against a local copy of the MCP server in each state a new user can hit.
// Run with: node --import tsx scripts/test-doctor.mjs
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {handleMcp} from '../mcp/http.ts';

const run=promisify(execFile);
const token='b'.repeat(43); // Fixture only.
const server=createServer(async(req,res)=>{
 const chunks=[];for await(const c of req)chunks.push(c);
 const body=chunks.length?Buffer.concat(chunks):undefined;
 const r=await handleMcp(new Request('http://127.0.0.1'+req.url,{method:req.method,headers:req.headers,body:req.method==='GET'||req.method==='HEAD'?undefined:body}));
 res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/mcp';
async function doctor(clientToken){
 const env={...process.env};delete env.MCP_ACCESS_TOKEN;if(clientToken)env.MCP_ACCESS_TOKEN=clientToken;
 try{const {stdout}=await run(process.execPath,['scripts/doctor.mjs','--offline','--mcp-url',url],{env});return {code:0,out:stdout};}
 catch(e){return {code:e.code,out:e.stdout};}
}
const saved={a:process.env.MCP_ACCESS_TOKEN,g:process.env.GITHUB_TOKEN,i:process.env.MCP_OAUTH_ISSUER};
try{
 delete process.env.MCP_ACCESS_TOKEN;delete process.env.MCP_OAUTH_ISSUER;delete process.env.GITHUB_TOKEN;
 let r=await doctor();
 assert.equal(r.code,1);assert.match(r.out,/deployed but not configured/);

 process.env.MCP_ACCESS_TOKEN=token;process.env.GITHUB_TOKEN='fixture-not-a-real-token';
 r=await doctor();
 assert.equal(r.code,0);assert.match(r.out,/refuses requests without a token/);assert.match(r.out,/OAuth sign-in is not set up/);assert.match(r.out,/set MCP_ACCESS_TOKEN when you run doctor/);

 r=await doctor('c'.repeat(43));
 assert.equal(r.code,1);assert.match(r.out,/rejects your MCP_ACCESS_TOKEN/);

 r=await doctor(token);
 assert.equal(r.code,0);assert.match(r.out,/your token works and the server lists \d+ tools/);
 console.log('doctor: MCP checks behave for unconfigured, no-token, wrong-token and working setups.');
}finally{
 for(const [k,v] of [['MCP_ACCESS_TOKEN',saved.a],['GITHUB_TOKEN',saved.g],['MCP_OAUTH_ISSUER',saved.i]])v===undefined?delete process.env[k]:process.env[k]=v;
 server.close();
}
