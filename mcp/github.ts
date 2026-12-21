import {portfolioConfig} from './config.generated.js';
const repo=process.env.PORTFOLIO_REPO||portfolioConfig.repository;
if(!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo))throw Error('Invalid PORTFOLIO_REPO');
const prefix='https://api.github.com/repos/'+repo;
type GitFile={sha:string;content:string;encoding:string;type:string;name:string;path:string};
function apiPath(path:string){return path.split('/').map(encodeURIComponent).join('/');}
export function repository(){return repo;}
export async function api<T=any>(path:string,method='GET',body?:unknown):Promise<T>{
 const token=process.env.GITHUB_TOKEN;
 if(!token)throw Error('GITHUB_TOKEN is required (fine-grained, repository-scoped)');
 const response=await fetch(prefix+path,{method,headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,redirect:'error'});
 if(response.status===404)throw Object.assign(Error('GitHub resource not found'),{status:404});
 if(!response.ok)throw Object.assign(Error('GitHub '+method+' failed: HTTP '+response.status),{status:response.status});
 return await response.json() as T;
}
export async function getFile(path:string,ref='main'){
 try{
  const file=await api<GitFile>('/contents/'+apiPath(path)+'?ref='+encodeURIComponent(ref));
  if(file.type!=='file'||file.encoding!=='base64')throw Error('Expected GitHub file');
  return {sha:file.sha,text:Buffer.from(file.content.replace(/\s+/g,''),'base64').toString('utf8')};
 }catch(e){if((e as {status?:number}).status===404)return null;throw e;}
}
export async function listDirectory(path:string,ref='main'){
 try{return await api<Array<{type:string;name:string;path:string}>>('/contents/'+apiPath(path)+'?ref='+encodeURIComponent(ref));}
 catch(e){if((e as {status?:number}).status===404)return [];throw e;}
}
export async function readJson(path:string,ref='main'){
 const item=await getFile(path,ref);return item?JSON.parse(item.text):null;
}
export async function branchExists(ref:string){
 try{await api('/git/ref/heads/'+apiPath(ref));return true;}
 catch(e){if((e as {status?:number}).status===404)return false;throw e;}
}
export async function ensureBranch(ref:string){
 if(await branchExists(ref))return;
 const main=await api<{object:{sha:string}}>('/git/ref/heads/main');
 await api('/git/refs','POST',{ref:'refs/heads/'+ref,sha:main.object.sha});
}
export async function putBranchFile(branch:string,path:string,content:Buffer|string,description:string){
 if(!branch.startsWith('ai-content/'))throw Error('Refusing writes outside AI staging branches');
 if(!(path.startsWith('src/content/posts/')||path.startsWith('media/uploads/ai-')||(/^ai-content\/cms-[a-f0-9-]+$/.test(branch)&&(/^(src\/content\/(projects|domains)\/[a-z0-9]+(?:-[a-z0-9]+)*\.json|src\/data\/site\.json)$/.test(path)))))throw Error('Refusing writes outside article or graphics paths');
 const existing=await getFile(path,branch);
 const encoded=(Buffer.isBuffer(content)?content:Buffer.from(content)).toString('base64');
 const reply=await api<{commit:{sha:string}}>('/contents/'+apiPath(path),'PUT',{message:description,content:encoded,branch,...(existing?{sha:existing.sha}:{})});
 return reply.commit.sha;
}
export async function openReview(branch:string,slug:string){
 const owner=repo.split('/')[0];
 const existing=await api<Array<{html_url:string;number:number}>>('/pulls?state=open&head='+encodeURIComponent(owner+':'+branch)+'&base=main');
 if(existing.length)return existing[0].html_url;
 const result=await api<{html_url:string}>('/pulls','POST',{title:'Review AI-generated article: '+slug,head:branch,base:'main',draft:false,body:'**Human approval required:** Review the article, graphic, LinkedIn caption and opt-in before merging. The merge makes the article public and may trigger a LinkedIn post after the portfolio deploy succeeds. No content is publicly published to the portfolio until this PR is merged.\n\nThis is a public repository: drafts on this branch are visible in Git history.'});
 return result.html_url;
}
