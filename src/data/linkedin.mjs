import {createHash} from 'node:crypto';
export function normalizeLinkedInPost(post,author){
 if(!post||post.author!==author||post.lifecycleState!=='PUBLISHED')return null;
 if(post.visibility!=='PUBLIC')return null;
 if(typeof post.id!=='string'||!/^urn:li:(share|ugcPost):\d+$/.test(post.id))return null;
 const body=typeof post.commentary==='string'?post.commentary:post.commentary?.text;
 if(typeof body!=='string'||!body.trim())return null;
 const created=Number(post.publishedAt??post.createdAt);
 if(!Number.isFinite(created)||created<=0||!Number.isFinite(new Date(created).valueOf()))return null;
 const cleaned=body.trim(),first=cleaned.split(/\r?\n/).find(s=>s.trim())?.trim()||'LinkedIn update';
 const title=first.length>88?first.slice(0,85).trimEnd()+'…':first;
 const slug='linkedin-'+createHash('sha256').update(post.id).digest('hex').slice(0,20);
 const normalized=cleaned.replace(/\s+/g,' ');
 return {title,slug,publishedAt:new Date(created).toISOString(),draft:false,excerpt:normalized.length>177?normalized.slice(0,177).trimEnd()+'…':normalized,body:cleaned,tags:['LinkedIn'],source:'linkedin',linkedinUrn:post.id,linkedinUrl:'https://www.linkedin.com/feed/update/'+post.id+'/'};
}
