import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';

const child=spawn(process.execPath,['--import','tsx','mcp/server.ts'],{cwd:process.cwd(),stdio:['pipe','pipe','pipe'],env:{...process.env,GITHUB_TOKEN:''}});
let buffer='',stderr='',finished=false;
const timer=setTimeout(()=>fail(Error('MCP handshake timed out: '+stderr.slice(0,500))),12000);
function fail(error){if(finished)return;finished=true;clearTimeout(timer);child.kill();console.error(error);process.exitCode=1;}
function success(){if(finished)return;finished=true;clearTimeout(timer);child.kill();console.log('MCP stdio initialize and tool discovery passed.');}
child.stderr.on('data',chunk=>{stderr+=String(chunk).slice(0,500);});
child.on('error',fail);
child.on('exit',code=>{if(!finished)fail(Error('MCP server exited '+code+': '+stderr));});
child.stdout.on('data',chunk=>{
 buffer+=String(chunk);
 for(;;){
  const index=buffer.indexOf('\n');if(index<0)break;
  const line=buffer.slice(0,index).trim();buffer=buffer.slice(index+1);
  if(!line)continue;
  try{
   const reply=JSON.parse(line);
   if(reply.id===1){
    assert(reply.result,'MCP initialize failed: '+line);
    child.stdin.write(JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'})+'\n');
    child.stdin.write(JSON.stringify({jsonrpc:'2.0',id:2,method:'tools/list',params:{}})+'\n');
   }else if(reply.id===2){
    assert(Array.isArray(reply.result?.tools),'No tools in MCP discovery');
    const tools=reply.result.tools.map(t=>t.name);
    for(const name of ['create_article','create_branded_graphic','upload_image','preview_article','submit_for_review','get_publish_status'])assert(tools.includes(name),'Missing '+name);
    success();
   }
  }catch(error){fail(error);}
 }
});
child.stdin.write(JSON.stringify({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2026-07-28',capabilities:{},clientInfo:{name:'portfolio-smoke',version:'1.0'}}})+'\n');
