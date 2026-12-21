<div align="center">

<img src="docs/social-preview.png" alt="eng.marjan home page: 'I build AI agents that do real work.'" width="720">

# eng.marjan

**The engineering portfolio of Muhammad Marjan Ahmed: an agentic AI and full-stack engineer.**<br>
A static Astro site with CMS-editable content, every claim linked to evidence, and a review-only MCP server for AI-assisted publishing.

[Live site](https://marjan-ahmed.github.io/eng-marjan/) · [Demo](https://marjan-ahmed.github.io/eng-marjan/demo/) · [Blog](https://marjan-ahmed.github.io/eng-marjan/blog/) · [Design notes](DESIGN.md) · [Contributing](CONTRIBUTING.md)

[![Verify](https://github.com/marjan-ahmed/eng-marjan/actions/workflows/check-blog.yml/badge.svg)](https://github.com/marjan-ahmed/eng-marjan/actions/workflows/check-blog.yml)
[![Deploy](https://github.com/marjan-ahmed/eng-marjan/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/marjan-ahmed/eng-marjan/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/code-MIT-blue.svg)](LICENSE)
[![Astro](https://img.shields.io/badge/built%20with-Astro-BC52EE.svg)](https://astro.build)
[![GitHub stars](https://img.shields.io/github/stars/marjan-ahmed/eng-marjan?style=social)](https://github.com/marjan-ahmed/eng-marjan)

</div>

## Use it for your own portfolio

This repo is also **Proofolio**, a template you can turn into your own evidence-first portfolio in about 10 minutes. AI agents can draft for you through MCP, but only you can publish.

<p align="center"><img src="docs/proofolio-demo.gif" alt="Proofolio in four steps: npm run init, the starter site, npm run doctor checking the MCP server, and the draft to pull request to merge flow" width="720"></p>

- **See the starter site:** [live demo](https://marjan-ahmed.github.io/eng-marjan/demo/), rebuilt from this repo on every deploy.
- **Make your own:** click **Use this template**, then `npm install && npm run init`. [Full steps](#make-it-your-own-portfolio).
- **Like it?** [Star the repo](https://github.com/marjan-ahmed/eng-marjan) so others can find it, or [fork it](https://github.com/marjan-ahmed/eng-marjan/fork).
- **Add the AI drafting server later:** `npm run mcp:setup`, then check it with `npm run doctor`.

## The problem and the solution

**The problem.** A personal site for non-technical visitors doesn't help the engineers and product leads who want proof of how you build. Keeping a site, a blog and LinkedIn in step by hand is tedious enough that it stops happening. And letting an AI agent write straight to a public site risks publishing claims nobody checked.

**The solution.** An engineering archive where every claim sits next to its evidence, built on three pieces:

1. **Git is the source of truth.** Content is JSON in the repo, edited through a CMS or a pull request, validated and deployed by Actions on every commit.
2. **Write once, syndicate once.** A post goes on the site first. After the deploy, a workflow sends it to LinkedIn, one time per post.
3. **Agents propose, people decide.** This is a [human-in-the-loop](#human-in-the-loop) design. A Portfolio MCP server lets an AI draft articles and graphics, but only ever opens a pull request. Nothing goes live until a person merges it.

Built in about 5½ days, over two sittings, and by the author's account entirely from a phone with ChatGPT and Claude. See [how it was built](docs/how-it-was-built.md).

## What this is

A person-first portfolio page, a blog with RSS, and the tooling behind both.

- **Evidence over claims.** Each project shows its status, stack, a one-line proof, a visible scope-and-limits note and links to the source. The headline Stockroom MCP numbers come with a written case study.
- **Plain by design.** Newsreader, Inter and JetBrains Mono on a warm paper/slate palette, light and dark. The only JavaScript is the theme toggle (668 bytes).
- **Edit from a phone.** Content is JSON, edited in [Pages CMS](https://app.pagescms.org/). Every save is validated, built and deployed by GitHub Actions.
- **Reviewed AI publishing.** A separate [Portfolio MCP server](mcp/README.md) lets agents draft articles and graphics, but nothing publishes without a merged pull request.

## Quick start

### Make it your own portfolio

1. On GitHub, click **Use this template** (or fork), then clone your copy.
2. Run:
   ```bash
   npm install
   npm run init       # asks your name, GitHub user and a few optional details
   npm test && npm run dev
   ```
   `init` swaps in your identity, a small starter set of projects and one post, and an initials portrait. It refuses to run on this original repo.
3. Commit and push. In your repo, open **Settings → Pages** and set **Source: GitHub Actions**.
4. Run `npm run doctor`. It checks the config, the git remote, the Pages setting, the live site and, if it's on, the MCP server, and says how to fix each problem.

LinkedIn publishing is off by default. The MCP server is an add-on you deploy only when you want agents to draft for you; see [docs/portfolio-mcp.md](docs/portfolio-mcp.md).

### Work on this repo

Node 22 or newer.

```bash
git clone https://github.com/marjan-ahmed/eng-marjan.git
cd eng-marjan
npm install
npm run dev          # http://localhost:4321
```

| Command | What it does |
|---|---|
| `npm test` | Content validation, media pipeline, content lifecycle, LinkedIn and MCP tests |
| `npm run build` | Validates content, optimises images, builds to `dist/` |
| `npm run preview` | Serves the built site |
| `npm run init` | Turns a fresh copy into your own portfolio (once) |
| `npm run doctor` | Checks the setup and explains each fix; `--offline` skips network checks |
| `npm run test:init` | Initialises a temp copy as a stranger and builds it |

Your name, repo and site URL live in one file, `proofolio.config.json`. CI reads the site URL from it; set `SITE_URL` to the same value for production-style builds and page tests. After editing the config, run `npm run config:sync` so the MCP server picks it up. The full check list is in [CONTRIBUTING.md](CONTRIBUTING.md).

## Documentation

| Guide | Covers |
|---|---|
| [docs/architecture.md](docs/architecture.md) | The five layers, MCP tools, write limits, the human gate and known limitations |
| [docs/how-it-was-built.md](docs/how-it-was-built.md) | The build story, time taken, technical details, and how it compares with existing tools |
| [docs/content-editing.md](docs/content-editing.md) | Editing projects, domains and identity; media; deployment |
| [docs/blog-and-linkedin.md](docs/blog-and-linkedin.md) | Writing posts, RSS, LinkedIn publishing |
| [docs/portfolio-mcp.md](docs/portfolio-mcp.md) | AI-assisted publishing and its review rules |
| [mcp/README.md](mcp/README.md) | Deploying and using the MCP server |
| [DESIGN.md](DESIGN.md) | Design system and its references |

## Project layout

```
src/content/        projects, domains and blog posts as JSON
src/data/           content loading, rendering, site identity, brand icons
src/pages/          Astro routes: home, blog, RSS, sitemap, 404
public/site.css     the whole design system
scripts/            validation, Sharp media pipeline, LinkedIn publishing, tests
mcp/                review-only Portfolio MCP server (own package, deployed to Vercel)
skills/             writing and graphics skills for AI agents
docs/               guides and the social preview image
.github/            workflows, issue and PR templates, Dependabot
```

## Human in the loop

The agent can propose. Only the owner can publish. That is the whole design, and it works through these control points, in the order a post meets them:

| # | Control | What it does |
|---|---|---|
| 1 | Owner-only access | OAuth, and the server accepts exactly one user ID (`mcp/oauth.ts`). |
| 2 | Narrow write scope | The agent writes only to `ai-content/*` branches and to article, graphic and CMS-content paths. It can't touch `main`, workflows or code (`putBranchFile` in `mcp/github.ts`). |
| 3 | Grounding | `get_portfolio_context` and `list_articles` give the agent real project facts and existing slugs to draft from. |
| 4 | Safe draft defaults | New and updated articles are saved with `draft: true` and `publishToLinkedIn: false`. |
| 5 | Preview | `preview_article` shows the full staged article and graphic before anyone proposes publishing. |
| 6 | Completeness checks | `submit_for_review` refuses an article with no title, summary or body, or a cover image with no alt text. |
| 7 | **The approval gate** | `submit_for_review` opens a pull request and returns `AWAITING_HUMAN_APPROVAL`. There is no merge call anywhere in the server (checked in the code), so the agent can't publish. |
| 8 | Confirmed deletes | `delete_project` only proposes removal in a pull request, and the slug must be typed back as `confirmSlug`. |
| 9 | Publish after a human merge | The merge triggers the deploy. The LinkedIn workflow then runs, only for posts with `publishToLinkedIn: true`, which is opt-in everywhere. |
| 10 | Verify, don't assume | `get_publish_status` reads the real article and the saved LinkedIn receipt from `main`. |

A run looks like this: you ask an agent for an article, it drafts and previews on an `ai-content/<slug>` branch, and it calls `submit_for_review`. A pull request appears and nothing is public. You read the diff, check the LinkedIn flag and merge. The site deploys, LinkedIn gets the post once, and a receipt is saved. The "evidence over claims" article went through exactly this path; the merged pull requests and the "Record LinkedIn publishing state" commits are in the history.

The patterns used are an approval gate before an irreversible action, draft then review then publish, least privilege, and confirmed destructive actions.

Where it isn't airtight:

- **One flag decides LinkedIn.** It's opt-in, off by default in the CMS and in `submit_for_review`, but if it is on in the pull request, merging posts publicly. Check it before you merge.
- **One merge approves both** the site and the LinkedIn post. There's no separate confirmation for LinkedIn.
- **The gate is only as strong as the merge button.** Whether branch protection or required reviews are on for `main` isn't checked here (unverified).
- **Drafts are visible early.** The repo is public, so an unmerged `ai-content/*` branch and its pull request can be read by anyone.
- **A person has to read the diff.** The tools make that easy but can't make it happen.

## Known limitations

- Draft branches created by the MCP server (`ai-content/*`) are publicly readable, because the repo is public.
- LinkedIn tokens expire, and LinkedIn-to-site sync is manual-only.

Details are in [docs/architecture.md](docs/architecture.md#known-limitations).

## Contributing

Bug fixes, accessibility and performance work, and content corrections are welcome.

- Read the [contributing guide](CONTRIBUTING.md).
- Follow the [code of conduct](CODE_OF_CONDUCT.md).
- Look for issues labelled [good first issue](https://github.com/marjan-ahmed/eng-marjan/labels/good%20first%20issue).
- Report vulnerabilities privately, as described in [SECURITY.md](SECURITY.md).

## Credits

Brand glyphs are vendored from [Simple Icons](https://github.com/simple-icons/simple-icons/tree/15.0.0) v15.0.0 (CC0); trademarks remain with their owners. Fonts are from [Fontsource](https://fontsource.org/) under the SIL Open Font License.

## License

The code is [MIT](LICENSE). The personal content (portrait, project write-ups, blog posts, identity details and screenshots of other people's products) is not covered by that license. See [CONTENT-NOTICE.md](CONTENT-NOTICE.md) before you fork or reuse anything.
