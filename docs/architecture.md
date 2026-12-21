# Architecture

How the system fits together, layer by layer. Everything here was checked against the code in this repo; things that couldn't be checked are marked.

```
 you ──► Pages CMS ──┐
                     ├─► commit on main ──► Actions: validate, build, deploy ──► GitHub Pages
 agent ─► MCP server ┘         ▲                          │
        (draft branch + PR)    │ you merge                ▼
                               │               Actions: publish opted-in posts ──► LinkedIn
                               └─ state file committed back (one send per slug)
```

## 1. Site layer

An Astro static site on GitHub Pages. There's no database: content is JSON in `src/content/{projects,domains,posts}` and site identity is `src/data/site.json`. Every change is in Git history, and the site can't go down from a backend failure because there is no backend.

`npm run build` runs `scripts/validate.mjs` (schema, links, case-study references) and `scripts/media.mjs` (Sharp, responsive WebP, metadata stripped) before Astro builds. Pages are rendered by `src/data/render.mjs`.

## 2. Editing layer: Pages CMS

[Pages CMS](https://pagescms.org/) reads `.pages.yml` and edits those JSON files in the repo. A CMS save is a normal Git commit on `main`; the history shows them labelled "(via Pages CMS)".

The `Build and deploy` workflow (`deploy-pages.yml`) runs on every push to `main`, on manual dispatch and on a schedule. It has read-only repo permissions: it builds and deploys, and it doesn't write commits.

## 3. Syndication layer: site first, LinkedIn second

The pattern is POSSE: publish on your own site, syndicate elsewhere. The site is the canonical home of a post, and LinkedIn is distribution.

`publish-linkedin.yml` starts after a successful deploy (`workflow_run`) or by hand. For each non-draft post with `publishToLinkedIn: true` it sends the text, link and optional image through LinkedIn's API, then commits a receipt to `src/content/linkedin-state/`. A slug that has a receipt isn't sent again. Keep slugs stable, because renaming one looks like a new post.

The reverse direction (LinkedIn to site) is `sync-linkedin.yml`. It's manual-only, because reading your own posts needs a restricted LinkedIn permission. The one-way flow is a result of that limit, not a preference.

Secrets: `LINKEDIN_ACCESS_TOKEN` (needs `openid`, `profile`, `w_member_social`) and optional `LINKEDIN_PERSON_URN`. Tokens expire.

## 4. MCP layer: the portfolio's own server

`mcp/` is a separate package, deployed as its own Vercel project at `https://eng-marjan-mcp.vercel.app/mcp` (Streamable HTTP; stdio also works locally). It isn't part of the GitHub Pages site, which can't run it.

**Auth.** The server is an OAuth 2.1 *resource server*. It doesn't run a login page. It validates tokens from an external issuer (WorkOS AuthKit in the setup docs), checks the audience and the scope `portfolio:manage`, and allows exactly one user ID (`MCP_OAUTH_OWNER_SUB`). A private bearer token is kept as a fallback.

**Tools (15):**

| Group | Tools |
|---|---|
| Read | `get_portfolio_context`, `list_articles`, `get_publish_status`, `list_cms_content`, `get_cms_content` |
| Write articles | `create_article`, `update_article`, `preview_article`, `create_branded_graphic`, `upload_image` |
| Write CMS content | `create_cms_project`, `update_cms_content`, `archive_project`, `delete_project` |
| Hand off | `submit_for_review` |

**Where it can write.** Only to branches that start with `ai-content/`, and only to `src/content/posts/`, `media/uploads/ai-*`, and (on `ai-content/cms-*` branches) project, domain and site JSON. `putBranchFile` in `mcp/github.ts` throws on anything else, and there's a test that a slug can't escape the staging area. Drafts are created with `draft: true` and `publishToLinkedIn: false`.

## 5. Human gate

This layer is the project's human-in-the-loop design. The [README](../README.md#human-in-the-loop) lists every control point and where it is in the code.

`submit_for_review` opens a pull request and nothing more. It never merges. The article goes live when you merge, because the merge commit triggers the deploy. The LinkedIn post follows from the workflow in layer 3.

LinkedIn is **opt-in**. Drafts start with `publishToLinkedIn: false`, and `submit_for_review` keeps it false unless the agent is told to pass true. The Pages CMS checkbox also defaults to off. A test pins the `submit_for_review` default, and the flag is visible in the PR diff.

An end-to-end run (draft, graphic, caption, PR, merge, live article, LinkedIn post, saved receipt) happened for the "evidence over claims" article. The merged PRs and the "Record LinkedIn publishing state" commits are in the history.

## Known limitations

- **Draft branches are public.** The repo is public, so an `ai-content/*` branch and its pull request can be read by anyone who opens them, before you publish. Don't put anything in a draft you wouldn't show.
- **LinkedIn tokens expire** and need replacing.
- **No LinkedIn-to-site sync** in practice (restricted permission).
- **Single owner.** The MCP server allows one user ID and is wired to this repo's content schema. Reusing it for another site means changing the schema and path rules.
- **The OAuth provider environment** (AuthKit) isn't part of this repo, so whether it is on a staging or production tenant can't be checked from the code. The owner should state which in the deployment notes.
