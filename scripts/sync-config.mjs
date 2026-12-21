// Copies the MCP-relevant part of proofolio.config.json into mcp/config.generated.ts.
// The MCP server deploys from mcp/ on its own, so it can't read files above that folder.
// Run with --check in CI to fail when the two drift apart.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {loadConfig} from '../src/data/config.mjs';

const c=loadConfig();
const out='mcp/config.generated.ts';
const data={brand:c.brand,ownerGithub:c.owner.github,repository:c.repository,siteUrl:c.siteUrl,serverName:c.mcp?.serverName||'proofolio-portfolio',publicUrl:c.mcp?.publicUrl||''};
const text='// Generated from proofolio.config.json by scripts/sync-config.mjs. Do not edit by hand.\nexport const portfolioConfig='+JSON.stringify(data,null,2)+' as const;\n';
if(process.argv.includes('--check')){
 if(!existsSync(out)||readFileSync(out,'utf8')!==text){console.error(out+' is out of date. Run: npm run config:sync');process.exit(1);}
 console.log('Config in sync.');
}else{writeFileSync(out,text);console.log('Wrote '+out);}
