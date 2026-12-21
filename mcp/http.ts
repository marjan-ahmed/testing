import {portfolioConfig} from './config.generated.js';
import {createHash,timingSafeEqual} from 'node:crypto';
import {createMcpHandler} from '@modelcontextprotocol/server';
import {createServer} from './tools.js';
import {oauthSettings,verifyOAuthToken} from './oauth.js';
import {githubAuthSettings,verifyGithubAccess} from './github-auth.js';

// Per-request MCP instances: no session state shared between serverless invocations.
// Supports modern MCP and 2025-era stateless Streamable HTTP clients.
export const MAX_HTTP_BODY = 4_000_000;
const mcp = createMcpHandler(createServer, {
  legacy: 'stateless',
  responseMode: 'auto',
  maxRequestBodySize: MAX_HTTP_BODY,
});
const secretPattern = /^[A-Za-z0-9_-]{43,128}$/;
const secretDigest = (value: string) => createHash('sha256').update(value).digest();
const allowedMethods = 'POST, GET, DELETE, OPTIONS';
const corsHeaders = 'Authorization, Content-Type, Accept, MCP-Protocol-Version, MCP-Session-Id, Last-Event-ID, MCP-Method, MCP-Name, MCP-Client-Info, MCP-Client-Capabilities';

function originAllowed(origin: string | null) {
  if (origin === null) return true; // Native/server-side clients omit Origin.
  try {
    const url = new URL(origin);
    if (url.origin !== origin || url.protocol !== 'https:') return false;
    return (process.env.MCP_ALLOWED_ORIGINS || '').split(',').map(x => x.trim()).includes(origin);
  } catch { return false; }
}

function finish(response: Response, origin: string | null) {
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.append('Vary', 'Origin');
  if (origin && originAllowed(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Access-Control-Allow-Methods', allowedMethods);
    headers.set('Access-Control-Allow-Headers', corsHeaders);
    headers.set('Access-Control-Expose-Headers', 'MCP-Protocol-Version, MCP-Session-Id, WWW-Authenticate');
  }
  // Preserve streaming body and protocol headers; never buffer tool responses.
  return new Response(response.body, {status: response.status, statusText: response.statusText, headers});
}
const reject = (status: number, message: string, headers?: HeadersInit) =>
  Response.json({error: message}, {status, headers});

export async function handleMcp(request: Request): Promise<Response> {
  const origin = request.headers.get('origin');
  if (!originAllowed(origin)) return finish(reject(403, 'Origin not permitted'), null);
  if (!['POST','GET','DELETE','OPTIONS'].includes(request.method)) {
    return finish(reject(405, 'Method not allowed', {Allow: allowedMethods}), origin);
  }
  // CORS preflight does not access the MCP server or GitHub.
  if (request.method === 'OPTIONS') return finish(new Response(null, {status: 204}), origin);

  const secret = process.env.MCP_ACCESS_TOKEN || '';
  let oauth=null,gh=null;
  try{oauth=oauthSettings();gh=githubAuthSettings();}catch{return finish(reject(503,'Invalid OAuth server configuration'),origin);}
  if(!process.env.GITHUB_TOKEN||(!secretPattern.test(secret)&&!oauth&&!gh)){
    return finish(reject(503,'MCP is not configured'),origin);
  }
  const supplied=/^Bearer ([A-Za-z0-9_.-]{1,12000})$/i.exec(request.headers.get('authorization') || '')?.[1]||'';
  // Preserve the original private static bearer-token access for clients that support it.
  const staticMatch=secretPattern.test(secret)&&secretPattern.test(supplied)&&timingSafeEqual(secretDigest(secret),secretDigest(supplied));
  let granted=staticMatch;
  if(!granted&&oauth&&supplied.includes('.'))granted=!!(await verifyOAuthToken(supplied));
  if(!granted&&gh&&supplied.includes('.'))granted=verifyGithubAccess(gh,supplied);
  if(!granted){
    if(!supplied)console.warn('[mcp-auth] missing_or_malformed_bearer');
    else if((!oauth&&!gh)||!supplied.includes('.'))console.warn('[mcp-auth] unsupported_or_invalid_bearer');
    const protectedBy=oauth||gh;
    const challenge=protectedBy
      ? 'Bearer resource_metadata="'+new URL('/.well-known/oauth-protected-resource/mcp',protectedBy.resource).toString()+'", scope="'+protectedBy.scope+'"'
      : 'Bearer realm="'+portfolioConfig.serverName+'"';
    return finish(reject(401,'Invalid or missing MCP access token',{'WWW-Authenticate':challenge}),origin);
  }
  // SDK also limits actual bytes read (including chunked requests).
  const length = request.headers.get('content-length');
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > MAX_HTTP_BODY)) {
    return finish(reject(413, 'MCP request exceeds 4 MB'), origin);
  }
  try {
    return finish(await mcp.fetch(request), origin);
  } catch {
    // No stack traces, request payloads or credentials in responses or logs.
    return finish(reject(500, 'MCP request failed'), origin);
  }
}
