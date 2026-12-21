// End-to-end check for npm run init: copy the repo to a temp folder, initialise it as a
// stranger, then make sure it validates, builds, and no longer carries the original identity.
import assert from 'node:assert/strict';
import {readFileSync,existsSync,rmSync,readdirSync,statSync} from 'node:fs';
import {copyRepo} from './lib/copy-repo.mjs';
import {join,extname} from 'node:path';
import {execFileSync} from 'node:child_process';

const old=JSON.parse(readFileSync('proofolio.config.json','utf8'));
const dir=copyRepo(process.cwd(),'proofolio-init-');
try{
 const run=(args,env={})=>execFileSync(process.execPath,args,{cwd:dir,env:{...process.env,...env},stdio:'pipe'}).toString();

 const out=run(['scripts/init.mjs','--yes','--name','Ada Lovelace','--github','ada-l','--repo','ada-l/portfolio','--time-zone','Europe/London']);
 assert.match(out,/Done\./);

 const cfg=JSON.parse(readFileSync(join(dir,'proofolio.config.json'),'utf8'));
 assert.equal(cfg.repository,'ada-l/portfolio');
 assert.equal(cfg.siteUrl,'https://ada-l.github.io/portfolio');
 assert.equal(cfg.features.linkedin,false,'LinkedIn stays off unless asked');
 assert.equal(cfg.mcp.serverName,'portfolio-portfolio');
 const site=JSON.parse(readFileSync(join(dir,'src/data/site.json'),'utf8'));
 assert.equal(site.name,'Ada Lovelace');
 assert.equal(site.timeZone,'Europe/London');
 assert.ok(!existsSync(join(dir,'scaffold')),'scaffold folder removed');
 assert.ok(!existsSync(join(dir,'docs/how-it-was-built.md')));
 assert.deepEqual(readdirSync(join(dir,'media/uploads')),['.gitkeep']);
 assert.match(readFileSync(join(dir,'mcp/config.generated.ts'),'utf8'),/ada-l\/portfolio/);
 assert.match(readFileSync(join(dir,'LICENSE'),'utf8'),/Ada Lovelace/);

 // A second run must refuse: the starter is gone.
 assert.throws(()=>run(['scripts/init.mjs','--yes','--name','X','--github','x']));

 // No trace of the original owner outside git history (the README's upstream credit line is meant to stay).
 const needles=[old.owner.name,old.repository,old.siteUrl,old.brand,'@'+old.owner.github];
 const hits=[];
 (function walk(d){for(const f of readdirSync(d)){const p=join(d,f);if(f==='node_modules'||f==='package-lock.json')continue;const st=statSync(p);if(st.isDirectory()){walk(p);continue;}if(st.size>512*1024||!['.md','.json','.yml','.yaml','.ts','.mjs','.js','.html','.astro','.css',''].includes(extname(f)))continue;const s=readFileSync(p,'utf8').replace(/^Built from \[Proofolio\].*$/m,'');for(const n of needles)if(s.includes(n))hits.push(p.slice(dir.length+1)+': '+n);}})(dir);
 assert.deepEqual(hits,[],'original identity left behind');

 run(['scripts/sync-config.mjs','--check']);
 run(['scripts/validate.mjs']);
 // Build the way the deploy workflow does: SITE_URL comes from the copy's own config.
 execFileSync('npm',['run','build'],{cwd:dir,stdio:'pipe',env:{...process.env,SITE_URL:cfg.siteUrl}});
 const html=readFileSync(join(dir,'dist/index.html'),'utf8');
 assert.match(html,/Ada Lovelace/);
 assert.ok(!html.includes(old.owner.name));
 assert.ok(html.includes('https://ada-l.github.io/portfolio'),'canonical URLs use the new siteUrl');
 console.log('init: fresh copy initialised, validated and built with no original identity left.');
}finally{rmSync(dir,{recursive:true,force:true});}
