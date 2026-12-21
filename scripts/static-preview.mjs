import {mkdirSync,writeFileSync,cpSync,rmSync} from 'node:fs';
import {loadContent,routes} from '../src/data/content.mjs';
import {renderPage} from '../src/data/render.mjs';
const data=loadContent();rmSync('preview',{recursive:true,force:true});mkdirSync('preview',{recursive:true});cpSync('public','preview',{recursive:true});for(const route of routes(data)){const dir='preview'+route;mkdirSync(dir,{recursive:true});writeFileSync(dir+'index.html',renderPage(route,data));}writeFileSync('preview/404.html',renderPage('/404/',data));writeFileSync('preview/robots.txt','User-agent: *\nDisallow: /\n');console.log(`Rendered ${routes(data).length} static routes`);
