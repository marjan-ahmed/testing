import {loadPosts} from '../src/data/blog.mjs';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {buildLinkedInPost,uploadLinkedInImage} from '../src/data/linkedin-publish.mjs';
import {publicSiteUrl,loadConfig} from '../src/data/config.mjs';
if(!loadConfig().features.linkedin){console.log('LinkedIn add-on is off in proofolio.config.json; skipping.');process.exit(0);}
const token=process.env.LINKEDIN_ACCESS_TOKEN;
if(!token){console.log('No LinkedIn token configured; skipping.');process.exit(0);}
const headers={Authorization:'Bearer '+token};
const pending=loadPosts().filter(p=>p.publishToLinkedIn===true&&p.source!=='linkedin'&&!p.linkedinUrn&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.slug)&&!existsSync('src/content/linkedin-state/'+p.slug+'.json'));
if(!pending.length){console.log('No opted-in articles.');process.exit(0);}
const me=await fetch('https://api.linkedin.com/v2/userinfo',{headers});
if(!me.ok)throw Error('LinkedIn identity request failed: '+me.status);
const {sub}=await me.json();
if(typeof sub!=='string'||!/^[A-Za-z0-9_-]+$/.test(sub))throw Error('Invalid member identifier');
const author='urn:li:person:'+sub;
if(process.env.LINKEDIN_PERSON_URN&&process.env.LINKEDIN_PERSON_URN!==author)throw Error('Token account does not match configured author');
const version=process.env.LINKEDIN_API_VERSION||'202606';
if(!/^20\d{4}$/.test(version))throw Error('Invalid API version');
mkdirSync('src/content/linkedin-state',{recursive:true});
function persist(file,data){writeFileSync(file,JSON.stringify(data,null,2)+'\n');execFileSync('git',['add',file]);execFileSync('git',['commit','-m','Record LinkedIn publishing state']);execFileSync('git',['push','origin','HEAD:main']);}
for(const p of pending){
 const url=publicSiteUrl()+'/blog/'+p.slug+'/';
 const check=await fetch(url,{redirect:'error'});if(!check.ok)throw Error('Article is not live yet: '+p.slug);
 const file='src/content/linkedin-state/'+p.slug+'.json';
 const suffix='\n\nRead more: '+url;
 const chosen=String(p.linkedinCaption||p.body||'').trim();
 const commentary=Array.from(chosen).slice(0,Math.max(0,2800-suffix.length)).join('')+suffix;
 // Reserve the slug before any external image/post request. Ambiguous outcomes never auto-retry.
 persist(file,{status:'pending-review',slug:p.slug});
 let media;
 if(p.cover){
  const imageData=readFileSync('media'+p.cover);
  media=await uploadLinkedInImage({token,headers,version,author,cover:p.cover,altText:p.coverAlt,imageData});
 }
 const response=await fetch('https://api.linkedin.com/rest/posts',{method:'POST',headers:{...headers,'Content-Type':'application/json','LinkedIn-Version':version,'X-Restli-Protocol-Version':'2.0.0'},body:JSON.stringify(buildLinkedInPost({author,commentary,media}))});
 if(!response.ok)throw Error('LinkedIn publish failed: HTTP '+response.status+'; review state before retrying.');
 persist(file,{status:'published',slug:p.slug,urn:response.headers.get('x-restli-id')||null});
 console.log('Published '+p.slug);
}
