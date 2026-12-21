// npm run mcp:setup: the 10-minute path to your own review-only MCP server.
// It makes a fresh access token and prints the exact steps for GitHub, Vercel and your AI client.
// Nothing is written to disk and nothing is sent anywhere.
import {randomBytes} from 'node:crypto';
import {loadConfig} from '../src/data/config.mjs';

const c=loadConfig();
if(!c.features.mcp){console.log('The MCP add-on is off. Set features.mcp to true in proofolio.config.json, run npm run config:sync, then run this again.');process.exit(0);}
const token=randomBytes(32).toString('base64url');
const url=c.mcp.publicUrl;
const name=c.mcp.serverName;
const [user,repo]=c.repository.split('/');

console.log(`
Portfolio MCP quick start for ${c.repository}
Agents draft on ai-content/* branches and open a pull request. Nothing goes live until you merge.

1. Make a GitHub token the server will use (about 2 minutes)
   Open https://github.com/settings/personal-access-tokens/new
   - Resource owner: ${user}
   - Repository access: Only select repositories → ${repo}
   - Permissions → Repository: Contents = Read and write, Pull requests = Read and write
   - Generate, and keep the page open. You'll paste it in step 2.

2. Deploy the mcp/ folder on Vercel (about 4 minutes)
   Open https://vercel.com/new and import ${c.repository}.
   - Root Directory: mcp      (Framework Preset: Other)
   - Environment Variables:
       GITHUB_TOKEN       = the token from step 1
       MCP_ACCESS_TOKEN   = ${token}
   - Deploy. Your endpoint is https://<your-project>.vercel.app/mcp
   If that isn't ${url}, put the real URL in mcp.publicUrl in proofolio.config.json,
   run npm run config:sync, and commit.

3. Connect an AI client (about 2 minutes)
   Claude Code:
     claude mcp add --transport http ${name} ${url} --header "Authorization: Bearer ${token}"
   Any client that takes JSON config:
     {"mcpServers":{"${name}":{"type":"http","url":"${url}","headers":{"Authorization":"Bearer ${token}"}}}}
   Keep the token in the client's private settings, never in a committed file.
   Clients that can't send a header need OAuth sign-in instead: see "Upgrade to OAuth" in mcp/README.md.

4. Check it (about 1 minute)
     MCP_ACCESS_TOKEN=${token} npm run doctor
   Then ask your client: "Use the portfolio tools to draft a short post about my latest project and submit it for review."
   A pull request appears in ${c.repository}. Read it, then merge or close it.

This token is shown once. If you lose it, run npm run mcp:setup again and replace MCP_ACCESS_TOKEN in Vercel.
`);
