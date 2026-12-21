import {McpServer} from '@modelcontextprotocol/server';
import * as z from 'zod/v4';
import sharp from 'sharp';
import {randomUUID} from 'node:crypto';
import {writingGuide,graphicsGuide} from './guides.js';
import {assertSlug,safeText,makeDraft,brandedSvg,draftBranch,imagePath,imagePublicPath,graphicPath,graphicPublicPath} from './core.js';
import {portfolioConfig} from './config.generated.js';
import {repository,api,getFile,listDirectory,readJson,ensureBranch,putBranchFile,openReview} from './github.js';

type Article={title:string;slug:string;publishedAt:string;draft:boolean;excerpt:string;body:string;tags:string[];source:string;publishToLinkedIn:boolean;linkedinCaption?:string;cover?:string;coverAlt?:string;[key:string]:unknown};
const answer=(value:unknown)=>({content:[{type:'text' as const,text:typeof value==='string'?value:JSON.stringify(value,null,2)}]});
const guarded=<T>(callback:(args:T)=>Promise<unknown>)=>async(args:T)=>{
 try{return answer(await callback(args));}
 catch(error){return {isError:true,content:[{type:'text' as const,text:error instanceof Error?error.message:'Tool failed'}]};}
};
const postPath=(slug:string)=>'src/content/posts/'+assertSlug(slug)+'.json';
const parseArticle=async(slug:string)=>{
 const article=await readJson(postPath(slug),draftBranch(slug)) as Article|null;
 if(!article)throw Error('Article is not staged; use create_article first');
 return article;
};
const writeArticle=async(slug:string,article:Article,label:string)=>{
 await putBranchFile(draftBranch(slug),postPath(slug),JSON.stringify(article,null,2)+'\n',label);
};
export function createServer(){
 const server=new McpServer({name:portfolioConfig.serverName,version:'1.0.0'});
 server.registerTool('get_portfolio_context',{description:'Read current identity and published engineering project context. Use as factual source for article drafts.',inputSchema:z.object({})},guarded(async()=>{
  const site=await readJson('src/data/site.json');
  const projects=await listDirectory('src/content/projects');
  const items=await Promise.all(projects.filter(x=>x.name.endsWith('.json')).slice(0,24).map(x=>readJson(x.path)));
  return {site,projects:items.filter(p=>p&&!p.draft),repository:repository()};
 }));
 server.registerTool('list_articles',{description:'List articles already committed to the portfolio. Check before creating a new slug.',inputSchema:z.object({})},guarded(async()=>{
  const files=await listDirectory('src/content/posts');
  const entries=await Promise.all(files.filter(f=>f.name.endsWith('.json')).slice(0,75).map(f=>readJson(f.path)));
  return entries.filter(Boolean).map((p:any)=>({title:p.title,slug:p.slug,draft:p.draft,publishedAt:p.publishedAt,publishToLinkedIn:p.publishToLinkedIn}));
 }));
 server.registerTool('create_article',{description:'Create a REVIEW-ONLY draft on a separate GitHub branch. Never publishes to the site or LinkedIn. Branch contents in this public repo are publicly visible.',inputSchema:z.object({title:z.string().min(1).max(150),slug:z.string().min(1).max(72),excerpt:z.string().min(1).max(350),body:z.string().min(1).max(16000),tags:z.array(z.string().max(40)).max(12).optional()})},guarded(async(input)=>{
  const article=makeDraft(input) as Article;
  if(await getFile(postPath(article.slug),'main'))throw Error('Slug already published: use a different slug');
  const branch=draftBranch(article.slug);
  await ensureBranch(branch);
  if(await getFile(postPath(article.slug),branch))throw Error('Draft already exists on the staging branch; use update_article');
  await writeArticle(article.slug,article,'Stage AI-generated article for review');
  return {status:'staged',branch,article,warning:'Unmerged branches and PRs remain publicly readable in this public GitHub repository.'};
 }));
 server.registerTool('update_article',{description:'Edit a staged article; edits return it to draft/off for LinkedIn until separately submitted for approval.',inputSchema:z.object({slug:z.string(),title:z.string().max(150).optional(),excerpt:z.string().max(350).optional(),body:z.string().max(16000).optional(),tags:z.array(z.string().max(40)).max(12).optional(),linkedinCaption:z.string().max(2800).optional()})},guarded(async(input)=>{
  const article=await parseArticle(input.slug);
  if(input.title!==undefined)article.title=safeText(input.title,'Title',150);
  if(input.excerpt!==undefined)article.excerpt=safeText(input.excerpt,'Excerpt',350);
  if(input.body!==undefined)article.body=safeText(input.body,'Body');
  if(input.tags!==undefined)article.tags=input.tags;
  if(input.linkedinCaption!==undefined)article.linkedinCaption=input.linkedinCaption;
  article.draft=true;article.publishToLinkedIn=false;
  await writeArticle(input.slug,article,'Revise staged article');
  return {status:'updated_draft',slug:input.slug};
 }));
 server.registerTool('create_branded_graphic',{description:'Stage an original engineering-themed SVG graphic (rasterized during portfolio build) matching the portfolio palette; stage with the article, never publicly post.',inputSchema:z.object({slug:z.string(),title:z.string().min(1).max(90),subtitle:z.string().min(1).max(160),eyebrow:z.string().max(36).optional(),format:z.enum(['landscape','square']).optional(),altText:z.string().min(1).max(400)})},guarded(async(input)=>{
  const article=await parseArticle(input.slug);
  const svg=brandedSvg(input);
  const bytes=Buffer.from(svg,'utf8');
  if(bytes.length>5*1024*1024)throw Error('Rendered graphic exceeds 5 MB');
  await putBranchFile(draftBranch(input.slug),graphicPath(input.slug),bytes,'Stage original branded graphic');
  article.cover=graphicPublicPath(input.slug);article.coverAlt=safeText(input.altText,'Graphic alt text',400);
  article.draft=true;article.publishToLinkedIn=false;
  await writeArticle(input.slug,article,'Attach branded graphic to article');
  return {status:'graphic_staged',bytes:bytes.length,cover:article.cover,format:input.format||'landscape'};
 }));
 server.registerTool('upload_image',{description:'Stage an externally AI-generated image provided as base64 PNG/JPEG/WebP/AVIF. Sanitizes through Sharp; max input 5 MB, no untrusted URLs fetched.',inputSchema:z.object({slug:z.string(),imageBase64:z.string().min(32).max(7000000),altText:z.string().min(1).max(400)})},guarded(async(input)=>{
  const article=await parseArticle(input.slug);
  if(!/^[A-Za-z0-9+/]+={0,2}$/.test(input.imageBase64))throw Error('Expected raw base64 image data');
  const raw=Buffer.from(input.imageBase64,'base64');
  if(raw.length>5*1024*1024||raw.length<64)throw Error('Image must be between 64 bytes and 5 MB');
  const info=await sharp(raw).metadata();
  if(!['png','jpeg','webp','avif'].includes(info.format||'')||!info.width||!info.height||info.width>8000||info.height>8000)throw Error('Unsupported image format or dimensions');
  const webp=await sharp(raw,{limitInputPixels:36000000}).rotate().resize({width:1600,height:1600,fit:'inside',withoutEnlargement:true}).webp({quality:86}).toBuffer();
  if(webp.length>5*1024*1024)throw Error('Processed graphic exceeds 5 MB');
  await putBranchFile(draftBranch(input.slug),imagePath(input.slug),webp,'Stage sanitized article image');
  article.cover=imagePublicPath(input.slug);article.coverAlt=safeText(input.altText,'Graphic alt text',400);
  article.draft=true;article.publishToLinkedIn=false;
  await writeArticle(input.slug,article,'Attach uploaded graphic to draft');
  return {status:'image_staged',cover:article.cover,bytes:webp.length};
 }));
 server.registerTool('preview_article',{description:'Inspect the full staged article and graphic path before proposing publication.',inputSchema:z.object({slug:z.string()})},guarded(async({slug})=>{
  const article=await parseArticle(slug);
  return {article,branch:draftBranch(slug),imageSource:article.cover?'https://github.com/'+repository()+'/blob/'+draftBranch(slug)+'/media'+article.cover:null,publicationStatus:'NOT LIVE — human PR merge required'};
 }));
 server.registerTool('submit_for_review',{description:'Create a GitHub pull request for human approval. NO automatic merge; merging PR publishes article. LinkedIn is opt-in: it is posted only if publishToLinkedIn is true, which needs the owner\'s explicit request.',inputSchema:z.object({slug:z.string(),publishToLinkedIn:z.boolean().default(false),linkedinCaption:z.string().max(2800).optional()})},guarded(async({slug,publishToLinkedIn,linkedinCaption})=>{
  const article=await parseArticle(slug);
  if(!article.title||!article.body||!article.excerpt)throw Error('Article is incomplete');
  if(article.cover&&!article.coverAlt)throw Error('Graphic requires alt text');
  if(linkedinCaption!==undefined)article.linkedinCaption=linkedinCaption;
  article.draft=false;article.publishToLinkedIn=publishToLinkedIn;
  await writeArticle(slug,article,'Prepare article for human publishing approval');
  const url=await openReview(draftBranch(slug),slug);
  return {status:'AWAITING_HUMAN_APPROVAL',pullRequest:url,linkedInOptIn:publishToLinkedIn,instructions:'Review the PR and merge it yourself to publish. No post has been published by this tool.'};
 }));
 server.registerTool('get_publish_status',{description:'Read portfolio article and saved LinkedIn posting receipt from main; does not assume success based on workflow triggers.',inputSchema:z.object({slug:z.string()})},guarded(async({slug})=>{
  const article=await readJson(postPath(slug),'main') as Article|null;
  const state=await readJson('src/content/linkedin-state/'+assertSlug(slug)+'.json','main');
  return {portfolio:article?article.draft?'draft_on_main':'committed_on_main':'not_on_main',linkedIn:state||'no_receipt_yet',blogUrl:article&&!article.draft?portfolioConfig.siteUrl+'/blog/'+slug+'/':null,linkedInUrl:state?.urn?'https://www.linkedin.com/feed/update/'+state.urn+'/':null};
 }));


 const cmsKind=z.enum(['projects','domains','site']);
 const cmsPath=(kind:z.infer<typeof cmsKind>,slug?:string)=>{
  if(kind==='site'){if(slug)throw Error('Site has no slug');return 'src/data/site.json';}
  if(!slug)throw Error('Slug required');
  return 'src/content/'+kind+'/'+assertSlug(slug)+'.json';
 };
 const short=z.string().min(1).max(300);
 const long=z.string().max(16000);
 const url=z.url().refine(v=>v.startsWith('https://'),'HTTPS required');
 const link=z.object({label:short,url}).strict();
 const projectPatch=z.object({title:short,domain:short,order:z.number().int(),draft:z.boolean(),featured:z.boolean(),description:long,proofLine:long,status:short,stack:z.array(short).max(50),source:url,live:url,liveLabel:short,caseStudy:short,metrics:z.array(z.object({value:short,label:short,note:long}).strict()).max(50),evidence:z.array(link).max(50),limitations:z.array(long).max(50)}).partial().strict();
 const domainPatch=z.object({title:short,order:z.number().int(),description:long}).partial().strict();
 const sitePatch=z.object({brand:short,name:short,role:short,city:short,headline:short,oneLine:long,current:long,about:long,contactHeading:short,contactText:long,principles:z.array(z.object({title:short,text:long}).strict()).max(50),links:z.array(link).max(50),mainSiteUrl:url,brandColor:z.string().regex(/^#[0-9a-fA-F]{6}$/)}).partial().strict();
 const proposeCms=async(path:string,next:unknown,label:string)=>{
  const branch='ai-content/cms-'+randomUUID();
  await ensureBranch(branch);
  await putBranchFile(branch,path,JSON.stringify(next,null,2)+'\n',label);
  const pr=await api<{html_url:string}>('/pulls','POST',{title:label,head:branch,base:'main',body:'Content-only CMS change. Review the diff and CI before merging. Public repository: staged content is publicly readable.'});
  return {status:'AWAITING_HUMAN_APPROVAL',pullRequest:pr.html_url,path,branch};
 };
 server.registerTool('list_cms_content',{description:'List portfolio CMS projects or domains, including drafts.',inputSchema:z.object({kind:z.enum(['projects','domains'])})},guarded(async({kind})=>{
  const files=await listDirectory('src/content/'+kind);
  return files.filter(f=>f.type==='file'&&f.name.endsWith('.json')).map(f=>({slug:f.name.slice(0,-5)}));
 }));
 server.registerTool('get_cms_content',{description:'Read full CMS content and revision SHA before editing.',inputSchema:z.object({kind:cmsKind,slug:z.string().optional()})},guarded(async({kind,slug})=>{
  const file=await getFile(cmsPath(kind,slug));if(!file)throw Error('Content not found');
  return {revision:file.sha,content:JSON.parse(file.text)};
 }));
 server.registerTool('update_cms_content',{description:'Edit existing project, domain or profile content using an explicit field patch. Read current revision first. Arrays replace existing arrays. Opens a review PR; never merges.',inputSchema:z.object({kind:cmsKind,slug:z.string().optional(),revision:z.string().regex(/^[a-f0-9]{40}$/),patch:z.record(z.string(),z.unknown())})},guarded(async({kind,slug,revision,patch})=>{
  const path=cmsPath(kind,slug);const file=await getFile(path);if(!file||file.sha!==revision)throw Error('Content changed or missing; read latest revision first');
  const validated=(kind==='projects'?projectPatch:kind==='domains'?domainPatch:sitePatch).parse(patch);
  if(!Object.keys(validated).length)throw Error('Empty patch');
  if(kind==='projects'&&'domain' in validated&&validated.domain&&!await getFile(cmsPath('domains',String(validated.domain))))throw Error('Unknown domain');
  return proposeCms(path,{...JSON.parse(file.text),...validated},'Review CMS update: '+kind+' '+(slug||'profile'));
 }));
 server.registerTool('create_cms_project',{description:'Create a new portfolio project as a hidden draft, with review PR. Use verified project facts only.',inputSchema:z.object({slug:z.string(),title:short,domain:short,description:long,source:url,stack:z.array(short).max(50).optional()})},guarded(async(input)=>{
  const path=cmsPath('projects',input.slug);
  if(await getFile(path))throw Error('Project already exists');
  if(!await getFile(cmsPath('domains',input.domain)))throw Error('Unknown domain');
  return proposeCms(path,{...input,order:100,draft:true,featured:false,stack:input.stack||[]},'Review new CMS project: '+input.slug);
 }));


 server.registerTool('archive_project',{description:'Hide or restore a project via review PR. Read revision first.',inputSchema:z.object({slug:z.string(),revision:z.string().regex(/^[a-f0-9]{40}$/),archive:z.boolean().default(true)})},guarded(async({slug,revision,archive})=>{
  const path=cmsPath('projects',slug);const file=await getFile(path);
  if(!file||file.sha!==revision)throw Error('Project changed or missing; read latest revision first');
  return proposeCms(path,{...JSON.parse(file.text),draft:archive},(archive?'Archive':'Restore')+' CMS project: '+slug);
 }));
 server.registerTool('delete_project',{description:'Propose removal of a project JSON only. Obtain explicit owner confirmation before calling; confirmSlug must match slug. Never merges or deletes images.',inputSchema:z.object({slug:z.string(),revision:z.string().regex(/^[a-f0-9]{40}$/),confirmSlug:z.string()})},guarded(async({slug,revision,confirmSlug})=>{
  if(confirmSlug!==slug)throw Error('Confirmation must match project slug');
  const path=cmsPath('projects',slug);const file=await getFile(path);
  if(!file||file.sha!==revision)throw Error('Project changed or missing; read latest revision first');
  const branch='ai-content/cms-'+randomUUID();await ensureBranch(branch);
  const staged=await getFile(path,branch);if(!staged||staged.sha!==revision)throw Error('Project changed; read latest revision first');
  await api('/contents/'+path,'DELETE',{message:'Propose deletion of CMS project '+slug,sha:revision,branch});
  const pr=await api<{html_url:string}>('/pulls','POST',{title:'Review project deletion: '+slug,head:branch,base:'main',body:'Remove only selected project JSON. Human approval required. Images and Git history retained.'});
  return {status:'AWAITING_HUMAN_APPROVAL',pullRequest:pr.html_url,path,branch};
 }));

 server.registerResource('engineering-writing-guide','portfolio://guides/engineering-writing',{
   title:'Engineering writing guide',description:'Verified-source portfolio article writing policy and PR review workflow',mimeType:'text/markdown'
 },async uri=>({contents:[{uri:uri.href,mimeType:'text/markdown',text:writingGuide}]}));
 server.registerResource('visual-graphics-guide','portfolio://guides/visual-graphics',{
   title:'Portfolio graphics guide',description:'Original branded visuals and image accessibility requirements',mimeType:'text/markdown'
 },async uri=>({contents:[{uri:uri.href,mimeType:'text/markdown',text:graphicsGuide}]}));
 server.registerPrompt('draft-engineering-article',{
   title:'Draft portfolio engineering article',description:'Draft a verified technical article without publishing',argsSchema:z.object({topic:z.string().min(3).max(250)})
 },({topic})=>({messages:[{role:'user' as const,content:{type:'text' as const,text:writingGuide+'\n\nTopic: '+topic+'\nUse the available MCP tools to prepare a GitHub review draft. Do not merge.'}}]}));
 server.registerPrompt('design-linkedin-graphic',{
   title:'Design a branded LinkedIn graphic',description:'Prepare a branded visual with accessible alt text, staged for review only',argsSchema:z.object({topic:z.string().min(3).max(250),slug:z.string().min(1).max(72)})
 },({topic,slug})=>({messages:[{role:'user' as const,content:{type:'text' as const,text:graphicsGuide+'\n\nTopic: '+topic+'\nDraft slug: '+slug+'\nStage one visual for human review, never publish directly.'}}]}));

 return server;
}
