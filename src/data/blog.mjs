import {existsSync,readdirSync,readFileSync} from 'node:fs';
import path from 'node:path';
const directory=()=>path.join(process.cwd(),'src/content/posts');
export function loadPosts({includeDrafts=false}={}){
 const dir=directory();if(!existsSync(dir))return [];
 return readdirSync(dir).filter(name=>name.endsWith('.json')).map(name=>JSON.parse(readFileSync(path.join(dir,name),'utf8'))).filter(p=>includeDrafts||!p.draft).sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt)||a.slug.localeCompare(b.slug));
}
export function excerpt(text,max=180){const flat=String(text||'').replace(/\s+/g,' ').trim();return flat.length>max?flat.slice(0,max-1).trimEnd()+'…':flat;}
export function xml(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));}
