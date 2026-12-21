// The one place a fork puts its own identity. Everything else reads from here.
import {readFileSync} from 'node:fs';

const file=new URL('../../proofolio.config.json',import.meta.url);
const httpsUrl=v=>{try{const u=new URL(v);return u.protocol==='https:'&&!u.search&&!u.hash;}catch{return false;}};

export function validateConfig(c){
 const errors=[];
 if(!c||typeof c!=='object')return ['config must be a JSON object'];
 if(typeof c.brand!=='string'||!c.brand.trim()||c.brand.length>40)errors.push('brand is required (up to 40 characters)');
 if(typeof c.owner?.name!=='string'||!c.owner.name.trim())errors.push('owner.name is required');
 if(typeof c.owner?.github!=='string'||!/^[A-Za-z0-9-]+$/.test(c.owner.github))errors.push('owner.github must be a GitHub username');
 if(typeof c.repository!=='string'||!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(c.repository))errors.push('repository must look like "user/repo"');
 if(!httpsUrl(c.siteUrl)||/\/$/.test(c.siteUrl))errors.push('siteUrl must be an https URL with no trailing slash');
 for(const k of ['linkedin','mcp'])if(typeof c.features?.[k]!=='boolean')errors.push('features.'+k+' must be true or false');
 if(c.features?.mcp){
  if(typeof c.mcp?.serverName!=='string'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(c.mcp.serverName))errors.push('mcp.serverName must be lowercase-with-dashes');
  if(!httpsUrl(c.mcp?.publicUrl))errors.push('mcp.publicUrl must be an https URL');
 }
 return errors;
}

let cached;
export function loadConfig(){
 if(cached)return cached;
 let raw;
 try{raw=JSON.parse(readFileSync(file,'utf8'));}
 catch(e){throw Error('Could not read proofolio.config.json: '+e.message);}
 const errors=validateConfig(raw);
 if(errors.length)throw Error('proofolio.config.json is invalid:\n - '+errors.join('\n - '));
 return cached=Object.freeze(raw);
}

// Canonical public URL of the live site: SITE_URL wins (CI sets it), then the config.
export const publicSiteUrl=()=>(process.env.SITE_URL||loadConfig().siteUrl).replace(/\/+$/,'');
