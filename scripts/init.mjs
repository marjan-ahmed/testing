// npm run init: turns a fresh copy of Proofolio into your own portfolio.
// It swaps the original owner's identity and content for yours and a small starter set.
// Usage: npm run init            (asks questions)
//        npm run init -- --yes --name "Ada Lovelace" --github ada [--repo ada/portfolio]
// Flags: --brand --role --city --time-zone --site-url --linkedin --mcp --mcp-url --force
import {readFileSync,writeFileSync,existsSync,rmSync,readdirSync,mkdirSync,statSync} from 'node:fs';
import {join,relative,extname,basename} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createInterface} from 'node:readline/promises';
import {validateConfig} from '../src/data/config.mjs';

const root=process.cwd();
const argv=process.argv.slice(2);
const flag=n=>{const i=argv.indexOf('--'+n);if(i<0)return undefined;const v=argv[i+1];return v&&!v.startsWith('--')?v:true;};
const yes=flag('yes')===true;
const fail=m=>{console.error('init: '+m);process.exit(1);};

const old=JSON.parse(readFileSync('proofolio.config.json','utf8'));
let origin;
try{const u=execFileSync('git',['remote','get-url','origin'],{stdio:['ignore','pipe','ignore']}).toString().trim();origin=u.match(/github\.com[:/]([^/]+\/[^/]+?)(?:\.git)?$/)?.[1];}catch{}
if(origin&&origin.toLowerCase()===old.repository.toLowerCase()&&flag('force')!==true)
 fail('this checkout is still '+old.repository+', the original project. Run init in your own copy (use "Use this template" on GitHub), or pass --force if you really mean it.');
if(!existsSync('scaffold/starter/site.json'))fail('scaffold/starter is missing, so this copy was already initialised.');

const rl=!yes&&process.stdin.isTTY?createInterface({input:process.stdin,output:process.stdout}):null;
async function ask(name,question,fallback){
 const given=flag(name);
 if(typeof given==='string')return given.trim();
 if(!rl)return fallback;
 const a=(await rl.question(question+(fallback?' ('+fallback+')':'')+': ')).trim();
 return a||fallback;
}
const yn=async(name,question,fallback)=>{const g=flag(name);if(g===true)return true;if(typeof g==='string')return /^(y|yes|true|1|on)$/i.test(g);if(!rl)return fallback;const a=(await rl.question(question+(fallback?' [Y/n]':' [y/N]')+': ')).trim();return a?/^y/i.test(a):fallback;};

const name=await ask('name','Your name');
if(!name)fail('a name is required (--name).');
const github=await ask('github','Your GitHub username',origin?.split('/')[0]);
if(!github)fail('a GitHub username is required (--github).');
const repository=await ask('repo','Repository (user/repo)',origin||github+'/portfolio');
const repoName=repository.split('/')[1]||'';
const siteGuess=repoName.toLowerCase()===github.toLowerCase()+'.github.io'?'https://'+github.toLowerCase()+'.github.io':'https://'+github.toLowerCase()+'.github.io/'+repoName;
const siteUrl=(await ask('site-url','Public site URL',siteGuess)).replace(/\/+$/,'');
const brand=await ask('brand','Brand shown in the header',name.split(/\s+/)[0].toLowerCase()+'.dev');
const role=await ask('role','One-line role','Software Engineer');
const city=await ask('city','City (shown in the header)','Earth');
const timeZone=await ask('time-zone','Time zone',Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC');
const linkedin=await yn('linkedin','Turn on LinkedIn publishing now?',false);
const mcp=await yn('mcp','Keep the AI drafting server (MCP) add-on?',true);
const slug=repoName.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'portfolio';
const mcpUrl=mcp?await ask('mcp-url','Where the MCP server will be hosted','https://'+slug+'-mcp.vercel.app/mcp'):undefined;
rl?.close();

try{if(!Intl.supportedValuesOf('timeZone').includes(timeZone)&&timeZone!=='UTC')fail('unknown time zone "'+timeZone+'".');}catch{}
const config={brand,owner:{name,github},repository,siteUrl,features:{linkedin,mcp},mcp:mcp?{serverName:slug+'-portfolio',publicUrl:mcpUrl}:old.mcp};
const errors=validateConfig(config);
if(errors.length)fail('those answers do not make a valid config:\n - '+errors.join('\n - '));

// 1. Starter content, with placeholders filled in.
const today=new Date().toISOString().slice(0,10);
const vars={name,github,brand,role,city,timeZone,today,siteUrl,repository};
const fill=s=>s.replace(/\{\{(\w+)\}\}/g,(m,k)=>k in vars?String(vars[k]):m);
const fillJson=s=>s.replace(/\{\{(\w+)\}\}/g,(m,k)=>k in vars?JSON.stringify(String(vars[k])).slice(1,-1):m);
const starter='scaffold/starter';
for(const dir of ['projects','posts','domains','linkedin-state']){
 const target=join('src/content',dir);
 rmSync(target,{recursive:true,force:true});mkdirSync(target,{recursive:true});
 const from=join(starter,dir);
 if(existsSync(from))for(const f of readdirSync(from))writeFileSync(join(target,f),fillJson(readFileSync(join(from,f),'utf8')));
 else writeFileSync(join(target,'.gitkeep'),'');
}
writeFileSync('src/data/site.json',fillJson(readFileSync(join(starter,'site.json'),'utf8')));
const readme=fill(readFileSync(join(starter,'README.md'),'utf8'));

// 2. Media: drop the original owner's uploads and portrait.
for(const f of readdirSync('media/uploads'))if(f!=='.gitkeep')rmSync(join('media/uploads',f),{force:true});
writeFileSync('media/uploads/.gitkeep','');
writeFileSync('src/data/media-manifest.json','{}\n');
const initials=name.split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0].toUpperCase()).join('');
const sharp=(await import('sharp')).default;
const svg='<svg xmlns="http://www.w3.org/2000/svg" width="640" height="640"><rect width="640" height="640" fill="#1f1d1a"/><text x="320" y="320" dy=".35em" text-anchor="middle" font-family="Georgia,serif" font-size="240" fill="#f4efe6">'+initials.replace(/[<&>"]/g,'')+'</text></svg>';
await sharp(Buffer.from(svg)).webp({quality:90}).toFile('public/portfolio-portrait.webp');

// 3. Files that only make sense for the original project.
for(const p of ['docs/how-it-was-built.md','docs/social-preview.png'])rmSync(p,{force:true});

// 4. Swap identity strings everywhere else.
const pairs=[
 [old.siteUrl,siteUrl],
 [old.mcp?.publicUrl,mcpUrl||old.mcp?.publicUrl],
 [old.repository,repository],
 [old.mcp?.serverName,config.mcp.serverName],
 ['github.com/'+old.owner.github,'github.com/'+github],
 ['@'+old.owner.github,'@'+github],
 [old.owner.name,name],
 [old.brand,brand],
].filter(([a,b])=>a&&b&&a!==b);
const skipDirs=new Set(['node_modules','dist','.git','.astro','scaffold','optimized','viewport-report','content']);
const skipFiles=new Set(['package-lock.json','proofolio.config.json','media-manifest.json','config.generated.ts','init.mjs','test-init.mjs']);
const textExt=new Set(['.md','.json','.yml','.yaml','.ts','.mjs','.js','.html','.astro','.css','.txt','']);
let touched=0;
(function walk(dir){
 for(const f of readdirSync(dir)){
  const p=join(dir,f);const st=statSync(p);
  if(st.isDirectory()){if(!skipDirs.has(f))walk(p);continue;}
  if(skipFiles.has(f)||!textExt.has(extname(f))||st.size>512*1024)continue;
  let s=readFileSync(p,'utf8');const before=s;
  for(const [a,b] of pairs)s=s.split(a).join(b);
  if(basename(p)==='LICENSE')s=s.replace(/Copyright \(c\) \d{4}/,'Copyright (c) '+new Date().getFullYear());
  if(s!==before){writeFileSync(p,s);touched++;}
 }
})(root);

// 5. Config, README, and the MCP copy of the config. The scaffold folder goes last.
writeFileSync('proofolio.config.json',JSON.stringify(config,null,2)+'\n');
writeFileSync('README.md',readme);
rmSync('scaffold',{recursive:true,force:true});
execFileSync(process.execPath,['scripts/sync-config.mjs'],{stdio:'ignore'});

console.log(`
Done. ${brand} is set up for ${name} (${touched} files updated).

Next:
 1. npm test && npm run dev        check it, then look at http://localhost:4321
 2. Edit src/data/site.json and the starter project and post in src/content/
 3. Commit and push. In GitHub: Settings > Pages > Source: GitHub Actions
 4. npm run doctor                 to check what is still missing
${linkedin?' 5. Add a LINKEDIN_ACCESS_TOKEN Actions secret (docs/blog-and-linkedin.md)\n':''}${mcp?' '+(linkedin?6:5)+'. npm run mcp:setup              when you want the AI drafting server\n':''}`);
