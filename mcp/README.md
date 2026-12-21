# Portfolio MCP

A remote MCP server for this portfolio. An AI client can read your portfolio, draft posts and project updates on `ai-content/*` branches, and open a pull request. It has no merge call. Nothing reaches the live site or LinkedIn until you merge.

It runs on Vercel from this `mcp/` folder, over Streamable HTTP, and also over stdio for local use. The site on GitHub Pages can't run it.

## Quick start: about 10 minutes

```bash
npm run mcp:setup
```

It makes a fresh access token and prints the steps with your repo and URL filled in:

1. Create a fine-grained GitHub token for this one repo with **Contents** and **Pull requests** set to read and write.
2. Import the repo on Vercel with **Root Directory `mcp`** and set `GITHUB_TOKEN` and `MCP_ACCESS_TOKEN`.
3. Add the server to your AI client with the token as a `Bearer` header.
4. Run `MCP_ACCESS_TOKEN=... npm run doctor`. It checks that the server is up, refuses anonymous calls, accepts your token and lists its tools.

If Vercel gives you a different URL than `mcp.publicUrl` in `proofolio.config.json`, update the config, run `npm run config:sync` and commit.

Some clients can't send a custom header. Those need OAuth sign-in: either **Sign in with GitHub** (no extra account, experimental) or the AuthKit checklist.

## Sign in with GitHub (experimental)

With three more variables, the server runs its own small OAuth 2.1 login and uses GitHub only to check who you are. Only the GitHub user in `owner.github` of `proofolio.config.json` gets in. There's no identity provider account and no database: client registrations, logins and tokens are HMAC-signed with one secret.

1. Create a GitHub OAuth app at https://github.com/settings/applications/new
   - Homepage URL: your site
   - Authorization callback URL: your MCP origin plus `/oauth/callback`, for example `https://eng-marjan-mcp.vercel.app/oauth/callback`
   - Generate a client secret.
2. In Vercel, set these and redeploy:

   | Variable | Value |
   |---|---|
   | `GITHUB_OAUTH_CLIENT_ID` | The OAuth app's client ID |
   | `GITHUB_OAUTH_CLIENT_SECRET` | The OAuth app's client secret |
   | `MCP_SIGNING_SECRET` | 43+ random URL-safe characters (`npm run mcp:setup` prints one you can use) |

   Leave `MCP_OAUTH_ISSUER` unset. The server refuses to start with both.
3. Add the server in your client with just its URL. You'll see a consent page naming the app and where it sends you back, then GitHub.

How it behaves:
- Each sign-in shows a consent page first, because any app can register itself. A cookie ties the consent and the GitHub step to your browser, so another site can't approve on your behalf.
- PKCE (S256) is required. Access tokens last an hour; refresh tokens last 30 days.
- The GitHub OAuth app asks for no scopes, so it only reads your public profile. The GitHub token from that step is used once and dropped. The repo token is still `GITHUB_TOKEN`.
- Changing `MCP_SIGNING_SECRET` signs every client out and forgets every registration.

Known gaps: being stateless, it can't revoke a single token before it expires, and a login code could be replayed within its 2-minute life by someone who also has the client's PKCE verifier. Client ID Metadata Documents aren't supported yet, so clients must use dynamic registration. It's tested with a mocked GitHub; no real client has signed in through it yet.

## Upgrade to OAuth sign-in (AuthKit checklist)

The server is an OAuth 2.1 resource server. It doesn't run a login page itself; an identity provider does. WorkOS AuthKit is the tested provider. Any issuer that signs RS256 JWTs and serves its keys at `/oauth2/jwks` should work, but only AuthKit has been tried.

Do these in order. Each one names what `doctor` or your client shows when it's missing.

- [ ] **1. Create an AuthKit environment and your user.** Copy your user ID (`sub`, starts with `user_`). The server accepts this one user and nobody else.
- [ ] **2. Turn on client registration.** In WorkOS, **Connect → Configuration**: enable **Client ID Metadata Documents (CIMD)**. Enable **Dynamic Client Registration** too if an older client asks for it. *Missing: the client says it can't register.*
- [ ] **3. Add the resource indicator.** In Connect's **Resource Indicators**, add your exact MCP URL (`https://eng-marjan-mcp.vercel.app/mcp`) and make it the default. *Missing: sign-in works but every call returns 401, because the token's audience doesn't match.*
- [ ] **4. Add the scope.** In **Authorization → Permissions**, create `portfolio:manage`. In **Connect → Configuration → MCP**, make it a default scope. *Missing: 401 after sign-in.*
- [ ] **5. Copy the issuer.** Open `https://YOUR-AUTHKIT-DOMAIN/.well-known/oauth-authorization-server` and copy its `issuer` value exactly.
- [ ] **6. Set the Vercel variables and redeploy.**

  | Variable | Value |
  |---|---|
  | `MCP_OAUTH_ISSUER` | The issuer from step 5 |
  | `MCP_OAUTH_OWNER_SUB` | Your user ID from step 1 |
  | `MCP_OAUTH_SCOPE` | Optional. Defaults to `portfolio:manage` |

  `GITHUB_TOKEN` stays. `MCP_ACCESS_TOKEN` can stay too, for clients that use the header.
- [ ] **7. Check it.** `npm run doctor` should say "OAuth sign-in is set up". *If it says the issuer doesn't serve its metadata, step 5 was copied with a typo or a trailing slash.* Then connect your client with just the URL and sign in.

Use an AuthKit environment only for this server. Default scopes apply to every client in the environment.

## Environment variables

| Variable | Needed | What it is |
|---|---|---|
| `GITHUB_TOKEN` | Always | Fine-grained token for this repo only: Contents and Pull requests, read and write |
| `MCP_ACCESS_TOKEN` | For header auth | 43+ random URL-safe characters. `npm run mcp:setup` makes one |
| `MCP_OAUTH_ISSUER` | For OAuth | Exact issuer URL of your provider |
| `MCP_OAUTH_OWNER_SUB` | For OAuth | The one user ID allowed in |
| `MCP_OAUTH_SCOPE` | Optional | Defaults to `portfolio:manage` |
| `GITHUB_OAUTH_CLIENT_ID`, `GITHUB_OAUTH_CLIENT_SECRET`, `MCP_SIGNING_SECRET` | For GitHub sign-in | See "Sign in with GitHub". All three or none |
| `MCP_OWNER_GITHUB` | Optional | Overrides `owner.github` from the config for GitHub sign-in |
| `MCP_PUBLIC_URL` | Optional | Overrides `mcp.publicUrl` from the config |
| `PORTFOLIO_REPO` | Optional | Overrides `repository` from the config |
| `MCP_ALLOWED_ORIGINS` | Optional | Comma-separated exact HTTPS origins for browser clients. Native clients don't send `Origin` |

Without `GITHUB_TOKEN`, or without both an access token and OAuth, the server answers 503. A wrong or missing token gets 401.

## How auth works

- Header auth: the token is compared in constant time against `MCP_ACCESS_TOKEN`.
- OAuth: a 401 carries `WWW-Authenticate: Bearer resource_metadata="..."`. That points clients to `/.well-known/oauth-protected-resource/mcp`, which names your issuer. The server checks the JWT's signature (RS256 from the issuer's JWKS), `iss`, `aud` (your exact MCP URL), expiry, issue time, the owner `sub` and the scope.
- The origin also serves `/.well-known/oauth-authorization-server` for older clients that look there.
- With AuthKit, the server never registers clients or issues tokens; the provider does. With GitHub sign-in it does both itself, as described above.

## Tools, prompts and resources

15 tools:

- **Read:** `get_portfolio_context`, `list_articles`, `list_cms_content`, `get_cms_content`, `preview_article`, `get_publish_status`
- **Draft (on an `ai-content/*` branch):** `create_article`, `update_article`, `create_branded_graphic`, `upload_image`, `create_cms_project`, `update_cms_content`, `archive_project`
- **Delete (asks you to type the slug back):** `delete_project`
- **Ask for review:** `submit_for_review` opens a pull request. LinkedIn is off unless you ask for it.

Two prompts, `draft-engineering-article` and `design-linkedin-graphic`, and two guides as resources: `portfolio://guides/engineering-writing` and `portfolio://guides/visual-graphics`.

A typical run: read the context, check existing posts, draft, add a cover, preview, submit for review. Then you read the pull request on GitHub and merge or close it. `get_publish_status` reports the real LinkedIn receipt after the deploy.

## Local stdio

```bash
GITHUB_TOKEN=... npm run mcp
```

Client config, run from the repo root:

```json
{"mcpServers":{"portfolio":{"command":"npm","args":["run","mcp"],"cwd":"/absolute/path/to/your/repo"}}}
```

Put `GITHUB_TOKEN` in the client's private environment settings, not in a committed file.

## Images

`create_branded_graphic` stages an escaped SVG. The site build turns it into WebP, and the LinkedIn workflow turns it into JPEG. `upload_image` takes base64 PNG, JPEG, WebP or AVIF, checks it and converts it to WebP without metadata. Over HTTP, keep the JSON body under 4,000,000 bytes (about 2.8 MB of image); stdio allows 5 MiB.

## Tests

```bash
cd mcp && npm ci && npm test && npx tsc --noEmit
```

From the repo root, `npm run test:doctor` runs `doctor` against a local copy of this server: unconfigured, no token, wrong token and working. All tests use fixtures; none call GitHub, LinkedIn or a real provider.

## Limits

- Draft branches and pull requests in a public repo are public before you merge. Don't stage anything private.
- OAuth needs your own provider account; nothing is bundled.
- LinkedIn gets one cover image per post, no carousels.
- The agent edits the same JSON files Pages CMS edits. It doesn't drive the CMS UI.
