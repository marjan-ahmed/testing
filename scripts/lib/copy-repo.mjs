// Copies this repo to a temp folder for init-based scripts, sharing node_modules by symlink.
import {cpSync,mkdtempSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const skip=new Set(['node_modules','dist','.git','.astro','viewport-report']);
export function copyRepo(src=process.cwd(),prefix='proofolio-'){
 const dir=mkdtempSync(join(tmpdir(),prefix));
 cpSync(src,dir,{recursive:true,filter:p=>!skip.has(p.slice(src.length+1).split('/')[0])&&!/\/mcp\/node_modules(\/|$)/.test(p)});
 symlinkSync(join(src,'node_modules'),join(dir,'node_modules'),'dir');
 return dir;
}
