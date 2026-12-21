// Builds the live demo: a fresh copy initialised with starter content, served at <siteUrl>/demo/.
// The deploy workflow runs it after the main build. Usage: node scripts/build-demo.mjs [outDir]
import {cpSync,readFileSync,writeFileSync,readdirSync,statSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {copyRepo} from './lib/copy-repo.mjs';
import {loadConfig,publicSiteUrl} from '../src/data/config.mjs';

const out=process.argv[2]||'dist/demo';
const cfg=loadConfig();
const demoUrl=publicSiteUrl()+'/demo';
const repoUrl='https://github.com/'+cfg.repository;
const dir=copyRepo(process.cwd(),'proofolio-demo-');
try{
 execFileSync(process.execPath,['scripts/init.mjs','--yes','--name','Sam Example','--github','demo-user','--repo','demo-user/portfolio','--site-url',demoUrl,'--brand','sam.example','--role','Software Engineer','--city','Lisbon','--time-zone','Europe/Lisbon','--mcp','true'],{cwd:dir,stdio:'pipe'});
 execFileSync('npm',['run','build'],{cwd:dir,stdio:'pipe',env:{...process.env,SITE_URL:demoUrl}});
 // Mark every page as the demo: no indexing, a banner back to the project, and no links to a made-up GitHub account.
 const banner='<div style="position:sticky;top:0;z-index:99;background:#1f1d1a;color:#f4efe6;font:14px/1.4 system-ui,sans-serif;padding:.55rem 1rem;text-align:center">This is the Proofolio demo, with the starter content a new portfolio gets. <a style="color:#f0a36b" href="'+repoUrl+'#make-it-your-own-portfolio">Make your own</a> · <a style="color:#f0a36b" href="'+repoUrl+'">★ Star on GitHub</a></div>';
 (function walk(d){for(const f of readdirSync(d)){const p=join(d,f);if(statSync(p).isDirectory()){walk(p);continue;}
  if(!f.endsWith('.html')&&!f.endsWith('.xml'))continue;
  let s=readFileSync(p,'utf8').split('https://github.com/demo-user/portfolio').join(repoUrl).split('https://github.com/demo-user').join(repoUrl);
  if(f.endsWith('.html'))s=s.replace('<head>','<head><meta name="robots" content="noindex">').replace(/(<body[^>]*>)/,'$1'+banner);
  writeFileSync(p,s);}})(join(dir,'dist'));
 rmSync(out,{recursive:true,force:true});
 cpSync(join(dir,'dist'),out,{recursive:true});
 console.log('Demo built at '+out+' for '+demoUrl+'/');
}finally{rmSync(dir,{recursive:true,force:true});}
