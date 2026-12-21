import {readFileSync,readdirSync,existsSync} from 'node:fs';
import path from 'node:path';
const root=process.cwd();
export const read=(p)=>JSON.parse(readFileSync(path.join(root,p),'utf8'));
const collection=(name)=>readdirSync(path.join(root,'src/content',name)).filter(f=>f.endsWith('.json')).map(f=>{const item=read(`src/content/${name}/${f}`);return name==='projects'?{stack:[],limitations:[],metrics:[],evidence:[],blocks:[],caseStudy:'',highlight:false,cover:'',coverAlt:'',live:'',liveLabel:'',draft:true,featured:false,...item}:item;}).sort((a,b)=>a.order-b.order||String(a.slug).localeCompare(String(b.slug)));
export function loadContent(){const site=read('src/data/site.json'),domains=collection('domains'),allProjects=collection('projects'),projects=allProjects.filter(p=>!p.draft);const media=existsSync(path.join(root,'src/data/media-manifest.json'))?read('src/data/media-manifest.json'):{};return {site,domains,projects,allProjects,media};}
export const siteUrl=()=>{const v=process.env.SITE_URL?.replace(/\/+$/,'');if(!v)return '';const u=new URL(v);if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||!/^\/(?:[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*)?\/?$/.test(u.pathname))throw new Error('SITE_URL must be an HTTPS origin or project base URL');return u.origin+(u.pathname==='/'?'':u.pathname.replace(/\/+$/,''));};
export const siteBasePath=()=>{const u=siteUrl();return u?new URL(u).pathname.replace(/\/+$/,''):'';};
export function routes(data){return ['/'];}
