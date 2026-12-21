import {createHash,createPublicKey,createVerify} from 'node:crypto';
import {portfolioConfig} from './config.generated.js';

// OAuth tokens are verified as asymmetric JWTs. No self-issued client tokens or unsigned claims.
export type OAuthIdentity={sub:string;issuer:string;audience:string;scope:string[]};
type Key={kid:string;kty:string;alg?:string;use?:string;n:string;e:string};
type KeySet={keys:Key[]};
let cached:{key:string;until:number;keys:KeySet}|undefined;

export function oauthSettings(){
 const issuer=(process.env.MCP_OAUTH_ISSUER||'').replace(/\/+$/,'');
 const resource=process.env.MCP_PUBLIC_URL||portfolioConfig.publicUrl;
 const owner=process.env.MCP_OAUTH_OWNER_SUB||'';
 const scope=process.env.MCP_OAUTH_SCOPE||'portfolio:manage';
 const configured=!!(issuer&&owner);
 if(!configured)return null;
 const u=new URL(issuer),r=new URL(resource);
 if(u.protocol!=='https:'||u.username||u.password||u.hash||u.search||u.origin==='null'||u.pathname.includes('..'))throw Error('Invalid OAuth issuer URL');
 if(r.protocol!=='https:'||r.username||r.password||r.search||r.hash||r.pathname!=='/mcp')throw Error('Invalid MCP_PUBLIC_URL');
 if(owner.length>250||owner.trim()!==owner||!owner)throw Error('Invalid MCP_OAUTH_OWNER_SUB');
 if(!/^[a-zA-Z0-9:._/-]{1,100}$/.test(scope))throw Error('Invalid OAuth scope');
 return {issuer,resource,owner,scope};
}
export function oauthResourceMetadata(){
 const cfg=oauthSettings();
 if(!cfg)throw Error('OAuth is not configured');
 return {resource:cfg.resource,authorization_servers:[cfg.issuer],scopes_supported:[cfg.scope],bearer_methods_supported:['header'],resource_name:portfolioConfig.brand+' Portfolio MCP'};
}
function b64Json(section:string){
 if(!/^[A-Za-z0-9_-]+$/.test(section)||section.length>16000)throw Error('Invalid JWT encoding');
 const data=JSON.parse(Buffer.from(section,'base64url').toString('utf8'));
 if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Invalid JWT object');
 return data;
}
async function trustedKeySet(issuer:string,refresh=false){
 const address=issuer+'/oauth2/jwks';
 if(!refresh&&cached?.key===address&&cached.until>Date.now())return cached.keys;
 const r=await fetch(address,{headers:{Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(5000)});
 if(!r.ok)throw Error('OAuth key discovery failed');
 const buffer=await r.text();
 if(buffer.length>100000)throw Error('OAuth key set too large');
 const keys=JSON.parse(buffer) as KeySet;
 if(!Array.isArray(keys.keys)||keys.keys.length>25)throw Error('Invalid OAuth key set');
 cached={key:address,keys,until:Date.now()+5*60*1000};
 return keys;
}
// Log only fixed reason codes; never tokens, claims, identifiers or headers.
function denied(reason:string):null {
 console.warn('[mcp-auth] '+reason);
 return null;
}
export async function verifyOAuthToken(token:string):Promise<OAuthIdentity|null>{
 const cfg=oauthSettings();
 if(!cfg||token.length>12000)return denied('configuration_or_token_length');
 const parts=token.split('.');
 if(parts.length!==3)return denied('jwt_format');
 try{
  const header=b64Json(parts[0]),claims=b64Json(parts[1]);
  if(header.alg!=='RS256'||typeof header.kid!=='string'||header.kid.length>180||!header.kid||header.crit)return denied('jwt_header');
  if(claims.iss!==cfg.issuer)return denied('issuer_mismatch');
  if(claims.sub!==cfg.owner)return denied('owner_mismatch');
  const audience=claims.aud;
  if(!(audience===cfg.resource||(Array.isArray(audience)&&audience.includes(cfg.resource))))return denied('audience_mismatch');
  const now=Math.floor(Date.now()/1000);
  if(!Number.isSafeInteger(claims.exp)||claims.exp<=now||claims.exp>now+86400)return denied('expiration_invalid');
  if(!Number.isSafeInteger(claims.iat)||claims.iat>now+60||claims.iat<now-86400)return denied('issued_at_invalid');
  if(claims.nbf!==undefined&&(!Number.isSafeInteger(claims.nbf)||claims.nbf>now+60))return denied('not_before_invalid');
  if(typeof claims.scope!=='string'||!claims.scope.split(/\s+/).includes(cfg.scope))return denied('scope_missing');
  for(let attempt=0;attempt<2;attempt++){
   const keys=await trustedKeySet(cfg.issuer,attempt===1);
   const matches=keys.keys.filter(k=>k.kid===header.kid&&k.kty==='RSA'&&(!k.alg||k.alg==='RS256')&&(!k.use||k.use==='sig')&&typeof k.n==='string'&&typeof k.e==='string');
   if(!matches.length)continue;
   const signature=Buffer.from(parts[2],'base64url');
   const verifier=createVerify('RSA-SHA256');
   verifier.update(parts[0]+'.'+parts[1]);verifier.end();
   if(verifier.verify(createPublicKey({key:matches[0],format:'jwk'}),signature))
    return {sub:claims.sub,issuer:cfg.issuer,audience:cfg.resource,scope:claims.scope.split(/\s+/)};
   return denied('signature_invalid');
  }
  return denied('signing_key_missing');
 }catch{return denied('jwt_parse_or_key_verification_error');}
}
