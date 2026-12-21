// npm run doctor: checks a Proofolio setup and says how to fix what's wrong.
// Local checks always run. Network checks (GitHub Pages, live site, MCP server) run unless --offline.
// Set GITHUB_TOKEN (or GH_TOKEN), or sign in with gh, for the GitHub checks.
// Set MCP_ACCESS_TOKEN to also check that the MCP server accepts your token and lists its tools.
// --mcp-url <url> checks a different MCP endpoint than the one in the config (for local testing).
import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {validateConfig} from '../src/data/config.mjs';

const offline=process.argv.includes('--offline');
const mcpUrlFlag=(()=>{const i=process.argv.indexOf('--mcp-url');return i>0?process.argv[i+1]:undefined;})();
let bad=0,warn=0;
const ok=m=>console.log('  ok    '+m);
const no=(m,fix)=>{bad++;console.log('  FIX   '+m+(fix?'\n        → '+fix:''));};
const hm=(m,fix)=>{warn++;console.log('  NOTE  '+m+(fix?'\n        → '+fix:''));};
const section=t=>console.log('\n'+t);

section('Local setup');
const major=+process.versions.node.split('.')[0];
major>=22?ok('Node '+process.versions.node):no('Node '+process.versions.node+' is too old','install Node 22 (see .nvmrc)');
existsSync('node_modules')?ok('dependencies installed'):no('dependencies are not installed','run: npm install');

let cfg;
try{cfg=JSON.parse(readFileSync('proofolio.config.json','utf8'));}catch(e){no('proofolio.config.json is missing or not valid JSON','restore it from the template, then run: npm run init');}
if(cfg){
 const errors=validateConfig(cfg);
 errors.length?errors.forEach(e=>no('config: '+e,'edit proofolio.config.json')):ok('proofolio.config.json is valid');
 try{execFileSync(process.execPath,['scripts/sync-config.mjs','--check'],{stdio:'ignore'});ok('MCP copy of the config is in sync');}
 catch{no('mcp/config.generated.ts is out of date','run: npm run config:sync');}

 let origin;
 try{const u=execFileSync('git',['remote','get-url','origin'],{stdio:['ignore','pipe','ignore']}).toString().trim();origin=u.match(/github\.com[:/]([^/]+\/[^/]+?)(?:\.git)?$/)?.[1];}catch{}
 const fresh=existsSync('scaffold/starter');
 if(!origin)hm('no GitHub remote called origin','push this folder to a GitHub repository');
 else if(origin.toLowerCase()!==cfg.repository.toLowerCase())
  fresh?no('this copy still has the original owner\'s identity ('+cfg.repository+')','run: npm run init'):no('config.repository is '+cfg.repository+' but the git remote is '+origin,'set "repository" in proofolio.config.json to "'+origin+'"');
 else ok('repository matches the git remote');

 const [user,repo]=cfg.repository.split('/');
 const pagesUrl=repo.toLowerCase()===user.toLowerCase()+'.github.io'?'https://'+user.toLowerCase()+'.github.io':'https://'+user.toLowerCase()+'.github.io/'+repo;
 if(cfg.siteUrl.toLowerCase()===pagesUrl.toLowerCase())ok('siteUrl matches the GitHub Pages address');
 else if(/\.github\.io/i.test(cfg.siteUrl))no('siteUrl is '+cfg.siteUrl+' but GitHub Pages will serve '+pagesUrl,'set "siteUrl" to "'+pagesUrl+'"');
 else hm('siteUrl is a custom domain ('+cfg.siteUrl+')','make sure the domain is set in Settings → Pages and DNS points to GitHub');

 const examples=existsSync('src/content/projects')?readdirSync('src/content/projects').filter(f=>f.startsWith('example-')):[];
 examples.length?hm(examples.length+' starter project(s) still in src/content/projects','replace '+examples.join(', ')+' with your own work, or set "draft": true'):ok('no starter projects left');
 if(existsSync('src/content/posts/hello-proofolio.json'))hm('the starter post is still published','edit or delete src/content/posts/hello-proofolio.json');

}

async function get(url,headers={},init={}){
 try{const r=await fetch(url,{headers,redirect:'follow',signal:AbortSignal.timeout(10000),...init});return r;}catch{return null;}
}
async function rpcResult(r){
 const body=await r.text();
 if(r.headers.get('content-type')?.includes('text/event-stream')){
  for(const line of body.split(/\r?\n/))if(line.startsWith('data:')){try{const m=JSON.parse(line.slice(5));if(m.result||m.error)return m;}catch{}}
  return null;
 }
 try{return JSON.parse(body);}catch{return null;}
}

async function checkMcp(url){
 const anon=await get(url,{Accept:'application/json, text/event-stream','Content-Type':'application/json'},{method:'POST',body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/list',params:{}})});
 if(!anon||anon.status===404||anon.status>=500&&anon.status!==503)return hm('MCP server is not reachable at '+url+(anon?' ('+anon.status+')':''),'run npm run mcp:setup for the steps, or set features.mcp to false');
 if(anon.status===503)return no('MCP server is deployed but not configured','in Vercel, set GITHUB_TOKEN and MCP_ACCESS_TOKEN (or the OAuth variables), then redeploy');
 if(anon.status!==401)return no('MCP server answered '+anon.status+' without a token; it should refuse','check that mcp/ is deployed unchanged');
 ok('MCP server is up and refuses requests without a token');
 const challenge=anon.headers.get('www-authenticate')||'';
 const meta=/resource_metadata="([^"]+)"/.exec(challenge)?.[1];
 if(meta){
  const rm=await get(meta);const doc=rm?.ok?await rm.json().catch(()=>null):null;
  const issuer=doc?.authorization_servers?.[0];
  if(!issuer)no('OAuth is configured but the resource metadata at '+meta+' is unreadable','check MCP_OAUTH_ISSUER in Vercel');
  else{
   const as=await get(issuer.replace(/\/$/,'')+'/.well-known/oauth-authorization-server');
   as?.ok?ok('OAuth sign-in is set up (issuer '+issuer+')'):no('OAuth issuer '+issuer+' does not serve /.well-known/oauth-authorization-server','copy the issuer exactly from your provider (see "Upgrade to OAuth" in mcp/README.md)');
  }
 }else hm('OAuth sign-in is not set up; only clients that can send a header can connect','optional: see "Upgrade to OAuth" in mcp/README.md');
 const t=process.env.MCP_ACCESS_TOKEN;
 if(!t)return hm('set MCP_ACCESS_TOKEN when you run doctor to also check your token and the tools');
 const r=await get(url,{Accept:'application/json, text/event-stream','Content-Type':'application/json',Authorization:'Bearer '+t},{method:'POST',body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/list',params:{}})});
 if(!r)return no('MCP server stopped answering');
 if(r.status===401)return no('the MCP server rejects your MCP_ACCESS_TOKEN','use the same value as MCP_ACCESS_TOKEN in Vercel, and redeploy after changing it');
 const m=r.ok?await rpcResult(r):null;
 const tools=m?.result?.tools;
 Array.isArray(tools)&&tools.length?ok('your token works and the server lists '+tools.length+' tools'):no('authenticated request failed ('+r.status+')','check the Vercel function logs for the mcp project');
}
if(cfg&&!offline){
 section('Online');
 let token=process.env.GITHUB_TOKEN||process.env.GH_TOKEN;
 if(!token)try{token=execFileSync('gh',['auth','token'],{stdio:['ignore','pipe','ignore']}).toString().trim();}catch{}
 const h={Accept:'application/vnd.github+json','User-Agent':'proofolio-doctor',...(token?{Authorization:'Bearer '+token}:{})};
 const pages=await get('https://api.github.com/repos/'+cfg.repository+'/pages',h);
 if(!pages)hm('could not reach api.github.com','check your connection, or run with --offline');
 else if(pages.status===404)no('GitHub Pages is not turned on for '+cfg.repository,'Settings → Pages → Source: GitHub Actions');
 else if(pages.ok){const p=await pages.json();p.build_type==='workflow'?ok('GitHub Pages builds from GitHub Actions'):no('GitHub Pages builds from a branch, not from Actions','Settings → Pages → Source: GitHub Actions');}
 else hm('GitHub Pages check returned '+pages.status,token?'the token may lack access to this repo':'run "gh auth login" or set GITHUB_TOKEN, then run doctor again');

 const site=await get(cfg.siteUrl+'/');
 if(site?.ok)ok('live site answers at '+cfg.siteUrl);
 else hm('live site does not answer yet'+(site?' ('+site.status+')':''),'push to main and wait for the "Deploy GitHub Pages" workflow');

 if(cfg.features.linkedin){
  const sec=token?await get('https://api.github.com/repos/'+cfg.repository+'/actions/secrets?per_page=100',h):null;
  if(sec?.ok){const names=((await sec.json()).secrets||[]).map(x=>x.name);names.includes('LINKEDIN_ACCESS_TOKEN')?ok('LINKEDIN_ACCESS_TOKEN secret is set (LinkedIn tokens expire; doctor can\'t see when)'):no('LinkedIn is on but the LINKEDIN_ACCESS_TOKEN secret is missing','add it in Settings → Secrets and variables → Actions (docs/blog-and-linkedin.md), or set features.linkedin to false');}
  else hm('LinkedIn is on; could not list Actions secrets to check LINKEDIN_ACCESS_TOKEN','a repo admin token (gh auth login) lets doctor check it');
 }
 if(cfg.features.mcp||mcpUrlFlag)await checkMcp(mcpUrlFlag||cfg.mcp.publicUrl);
}

if(cfg&&offline&&mcpUrlFlag){section('MCP');await checkMcp(mcpUrlFlag);}

console.log('\n'+(bad?bad+' thing(s) to fix':'Nothing to fix')+(warn?', '+warn+' note(s)':'')+'.');
process.exit(bad?1:0);
