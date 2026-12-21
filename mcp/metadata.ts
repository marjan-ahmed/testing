import {oauthResourceMetadata,oauthSettings} from './oauth.js';
import {githubAuthSettings,githubAuthorizationMetadata} from './github-auth.js';
import {portfolioConfig} from './config.generated.js';

const publicJson={'Cache-Control':'public,max-age=120','Access-Control-Allow-Origin':'*','X-Content-Type-Options':'nosniff'};
const unavailable=()=>Response.json({error:'OAuth is not configured'},{status:503,headers:{'Cache-Control':'no-store'}});
function github(){try{return githubAuthSettings();}catch{return undefined;}}

export async function resourceMetadata(){
 const gh=github();
 if(gh===undefined)return unavailable();
 // With GitHub sign-in this server is its own authorization server.
 if(gh)return Response.json({resource:gh.resource,authorization_servers:[gh.origin],scopes_supported:[gh.scope],bearer_methods_supported:['header'],resource_name:portfolioConfig.brand+' Portfolio MCP'},{headers:publicJson});
 try{return Response.json(oauthResourceMetadata(),{headers:publicJson});}
 catch{return unavailable();}
}
export async function authorizationMetadata(){
 const gh=github();
 if(gh===undefined)return unavailable();
 if(gh)return Response.json(githubAuthorizationMetadata(gh),{headers:publicJson});
 let cfg;try{cfg=oauthSettings();}catch{return unavailable();}
 if(!cfg)return unavailable();
 try{
  // Compatibility endpoint for clients looking at the MCP host instead of following RFC 9728.
  // The upstream trusted provider owns client registration, PKCE, consent and token issuance.
  const upstream=await fetch(cfg.issuer+'/.well-known/oauth-authorization-server',{redirect:'error',headers:{Accept:'application/json'},signal:AbortSignal.timeout(5000)});
  if(!upstream.ok)return Response.json({error:'OAuth provider unavailable'},{status:502});
  const value=await upstream.json();
  if(value.issuer!==cfg.issuer)return Response.json({error:'OAuth issuer mismatch'},{status:502});
  return Response.json(value,{headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'public,max-age=120'}});
 }catch{return Response.json({error:'OAuth provider unavailable'},{status:502});}
}
