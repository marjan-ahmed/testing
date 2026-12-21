import {mkdirSync,rmSync,writeFileSync,readFileSync} from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {loadContent} from '../src/data/content.mjs';
import {loadPosts} from '../src/data/blog.mjs';
const {site,domains,projects}=loadContent();const refs=new Set();const add=x=>{if(x)refs.add(x)};add(site.seo.image);for(const x of Object.values(site.pageSeo||{}))add(x.image);for(const d of domains)add(d.seo?.image);for(const p of projects){add(p.cover);add(p.seo.image);for(const b of p.blocks)if(b.type==='figure')add(b.image);}
for(const post of loadPosts())add(post.cover);
rmSync('public/optimized',{force:true,recursive:true});mkdirSync('public/optimized',{recursive:true});const manifest={};
for(const ref of refs){if(!(/^\/uploads\/[a-z0-9_./-]+\.(png|jpe?g|webp|avif)$/i.test(ref)||/^\/uploads\/ai-[a-z0-9]+(?:-[a-z0-9]+)*\.svg$/.test(ref))||ref.includes('..'))throw Error(`Invalid image ref: ${ref}`);const source=path.join('media',ref),bytes=readFileSync(source);if(bytes.length>5*1024*1024)throw Error(`Image exceeds 5 MB: ${ref}`);const hash=createHash('sha256').update(bytes).digest('hex').slice(0,16);const pipe=sharp(bytes,{limitInputPixels:30_000_000}).autoOrient();const meta=await pipe.metadata();const rotated=meta.orientation>=5&&meta.orientation<=8;const w=rotated?meta.height:meta.width,h=rotated?meta.width:meta.height;if(!w||!h)throw Error(`Invalid image: ${ref}`);const widths=[...new Set([480,768,1200,1920].map(x=>Math.min(x,w)))].sort((a,b)=>a-b);const variants=[];for(const width of widths){const name=`${hash}-${width}.webp`;await pipe.clone().resize({width,withoutEnlargement:true}).webp({quality:82}).toFile(`public/optimized/${name}`);variants.push({width,url:`/optimized/${name}`});}const largest=variants.at(-1);manifest[ref]={src:largest.url,width:largest.width,height:Math.round(h*largest.width/w),srcset:variants.map(v=>`${v.url} ${v.width}w`).join(', ')};}
writeFileSync('src/data/media-manifest.json',JSON.stringify(manifest,null,2)+'\n');console.log(`Optimized ${refs.size} referenced public images (drafts excluded).`);
