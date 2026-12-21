import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {normalizeLinkedInPost} from '../src/data/linkedin.mjs';
const token=process.env.LINKEDIN_ACCESS_TOKEN,author=process.env.LINKEDIN_PERSON_URN;
if(!token||!author){console.log('LinkedIn sync skipped: credentials not configured.');process.exit(0);}
if(!/^urn:li:person:[A-Za-z0-9_-]+$/.test(author))throw new Error('LINKEDIN_PERSON_URN must be a person URN.');
const version=process.env.LINKEDIN_API_VERSION||'202606';
if(!/^20\d{4}$/.test(version))throw new Error('LINKEDIN_API_VERSION must be YYYYMM.');
const url=new URL('https://api.linkedin.com/rest/posts');
url.search=new URLSearchParams({author,q:'author',count:'100',sortBy:'CREATED',viewContext:'READER'}).toString();
const response=await fetch(url,{headers:{Authorization:'Bearer '+token,'Linkedin-Version':version,'X-Restli-Protocol-Version':'2.0.0','X-RestLi-Method':'FINDER'}});
if(!response.ok)throw new Error('LinkedIn API request failed: HTTP '+response.status+' (check access and token permissions).');
const payload=await response.json();
if(!Array.isArray(payload.elements))throw new Error('LinkedIn API response was missing posts.');
const dir=path.join(process.cwd(),'src/content/posts');mkdirSync(dir,{recursive:true});
let created=0,skipped=0;
for(const item of payload.elements){
 const p=normalizeLinkedInPost(item,author);
 if(!p){skipped++;continue;}
 const filename=path.join(dir,p.slug+'.json');
 if(existsSync(filename)){skipped++;continue;}
 writeFileSync(filename,JSON.stringify(p,null,2)+'\n',{flag:'wx'});created++;
}
console.log('LinkedIn sync: '+created+' new public text posts; '+skipped+' skipped or previously imported.');
