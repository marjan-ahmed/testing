# Launch kit

Phase 3 of [PLAN.md](PLAN.md). Everything below is a draft. Nothing here has been posted anywhere.

Written 21 Dec 2026.

## Before anything goes public

Settings only the owner can change (the API refuses them from a bot):

- [ ] **Settings → General:** tick **Template repository**, so "Use this template" appears.
- [ ] **Settings → General:** turn on **Discussions**. CONTRIBUTING.md already links there.
- [ ] **About:** paste the description and topics from the earlier list, and set the website to the live site.
- [ ] **Settings → Code security:** turn on private vulnerability reporting. SECURITY.md points to it.
- [ ] **Settings → Secrets → Actions:** delete the stale `PORTFOLIO_BIRTH_DATE` secret.
- [ ] **Labels:** check that `good first issue` and `help wanted` exist (GitHub creates both by default).
- [ ] **Do the timed run:** use a second GitHub account, from "Use this template" to a live site. Write the minutes in PLAN.md. If it's over 10, fix what slowed it down before launching.

## Good first issues (8)

Each one names the file, what done looks like, and how to test it. Post them with the `good first issue` label.

**1. `init`: add a `--dry-run` flag**
`npm run init -- --dry-run ...` should print which files it would replace, delete and rewrite, and change nothing. File: `scripts/init.mjs`. Test: add a dry-run case to `scripts/test-init.mjs` that checks `git status` is clean afterwards (or that no file in the temp copy changed).

**2. `doctor`: flag starter text left in `site.json`**
The starter `site.json` says "Replace this…" in a few fields. `doctor` should list any field that still does. File: `scripts/doctor.mjs`. Test: run it in a fresh `init` copy (it should warn), then edit the fields (it shouldn't).

**3. `init`: use the brand colour for the initials portrait**
The portrait is always dark brown. Use `brandColor` from the starter `site.json` (or a `--color` flag) for the ring or background, keeping text contrast at 4.5:1 or better. File: `scripts/init.mjs`. Test: `npm run test:init`, then look at `public/portfolio-portrait.webp`.

**4. `doctor`: check the last deploy**
Read the latest run of the "Build and deploy" workflow on `main` from the GitHub API, and report it if it failed, with a link to the run. File: `scripts/doctor.mjs`. Test: on a fork with a failing build, and with no token (it should skip with a note, not crash).

**5. `doctor`: add `--json`**
Print the results as JSON (`[{level, message, fix}]`) so CI or other tools can read them. File: `scripts/doctor.mjs`. Test: `node scripts/doctor.mjs --offline --json | node -e "JSON.parse(require('fs').readFileSync(0))"`.

**6. `mcp:setup`: config snippets for more clients**
It prints a Claude Code command and generic JSON. Add the exact snippet for one more client you use (Cursor, VS Code, Windsurf…), from that client's own docs, and link the docs page in the PR. File: `scripts/mcp-setup.mjs`.

**7. README: a troubleshooting table**
Under "Make it your own portfolio", add a table of the five most likely `doctor` FIX messages and what to do about each. Copy the wording from `scripts/doctor.mjs` so they match. File: `README.md`.

**8. Drop the hard-coded brand fallback**
A few templates fall back to the literal `'eng.marjan'` when `site.brand` is empty. They should fall back to `brand` from `proofolio.config.json` (`loadConfig().brand` in `src/data/config.mjs`). Files: `grep -rn "'eng.marjan'" src`. Test: blank `brand` in `src/data/site.json`, run `npm run build`, and check the header shows the config brand.

## Roadmap issue (pin it)

> **Proofolio roadmap**
>
> Done:
> - one config file, `npm run init`, `npm run doctor`, a live demo;
> - `npm run mcp:setup`, the AuthKit checklist;
> - an experimental Sign in with GitHub for the MCP server.
>
> Next, roughly in order:
> - [ ] Timed fresh-account runs: core under 10 minutes, MCP under 30
> - [ ] A real client signing in through GitHub sign-in, then drop "experimental"
> - [ ] Upgrade from Astro 5 to Astro 7 (needed for the Astro themes catalogue)
> - [ ] Client ID Metadata Document support in GitHub sign-in
> - [ ] `npm create proofolio`, the same as the template button but from a terminal
>
> Help wanted on anything labelled `good first issue` or `help wanted`. Ideas go in Discussions.

## Where to list it

| Where | Status | Notes |
|---|---|---|
| Astro themes catalogue | Blocked | This repo is on Astro 5.18.2. Astro's latest is 7.5.2 (npm, 21 Dec 2026). Do the upgrade first, then read the catalogue's current submission rules. I haven't confirmed what version it requires |
| awesome-mcp-servers | Ready after launch | It lists servers. Pitch it as a self-hosted, review-only portfolio server, one line, in whatever category the list uses for content or CMS tools. Read the list's CONTRIBUTING first |
| Glama MCP directory | Ready after launch | Indexes public GitHub MCP servers. Check whether it finds `mcp/` in a subfolder, or needs a pointer |
| Official MCP Registry | Skip for now | It suits servers people connect to, not one every user hosts themselves |

Draft one-liner for the lists:

> **Proofolio Portfolio MCP**: self-hosted, review-only MCP server for an Astro portfolio. Agents draft posts and project updates on `ai-content/*` branches and open a pull request; it has no merge call. Header-token, AuthKit or GitHub sign-in.

## The write-up

Working title: **"I built a human-in-the-loop publishing pipeline from my phone"**

Publish it through the tool itself: ask the Portfolio MCP to draft it, read the PR, merge. That's the best demo there is. Cross-post to dev.to with the canonical URL pointing at the portfolio.

Outline:
1. The gap: a personal site for founders, and nothing for engineers who want proof.
2. Five layers, each one added when the last one hurt:
   - the static site;
   - Pages CMS, and committing through Actions;
   - blog-first syndication to LinkedIn (POSSE), and why LinkedIn-to-site didn't work;
   - the MCP server;
   - the merge gate.
3. The rule that made it safe to hand to an agent: no merge call. Show the ten controls table from the README.
4. Turning it into Proofolio:
   - one config file, `init`, `doctor`;
   - the consent-page bug found while building GitHub sign-in.
5. What's honestly unfinished. Copy the limits list.
6. Numbers from Git:
   - first commit to MCP in about 5½ days;
   - about 14 h 40 min of commit activity;
   - 92 commits by the end of the first build.
   - Check these against `docs/how-it-was-built.md` before publishing, since that file is deleted in forks and may have changed.

## Show HN

Go only after a week of fixing what early users hit.

Title options, plain, no superlatives:
- Show HN: Proofolio – an Astro portfolio where AI agents can draft but only you can publish
- Show HN: A review-only MCP server for my portfolio, now a template

First comment, draft:

> I wanted a portfolio for engineers, not founders, where every claim links to its evidence. It grew a blog, LinkedIn syndication after deploy, and an MCP server so an AI client can draft posts. The server can only open pull requests; it has no merge call, so nothing goes live until I merge.
>
> I turned it into a template this week: `npm run init` swaps in your identity and starter content, and `npm run doctor` tells you what's misconfigured. There's a live demo of the starter site.
>
> Things that aren't done:
> - Unmerged draft branches are public in a public repo.
> - The GitHub sign-in for the MCP server is experimental. It's tested against a mocked GitHub only.
> - It's on Astro 5, not 7.
>
> Happy to answer questions about the merge gate or the stateless OAuth bit.

Rules to keep: don't ask anyone to upvote, don't post from a second account, and answer every comment the first day.

## Reddit and communities

After Show HN, and only where self-promotion is allowed: read each community's rules on the day.

Candidates are the Astro and MCP subreddits and the Astro Discord's showcase channel. I haven't checked their current rules. Lead with the problem and a question, not a link. Something like: "how do you let an AI draft for your site without letting it publish?"

## What to track

Weekly, in a table in PLAN.md:
- time-to-first-deploy reports;
- stars;
- template uses (Insights → Traffic doesn't show these directly; count forks plus repos found by searching for the "Built from Proofolio" line);
- first-time contributors;
- median time to first reply on issues.
