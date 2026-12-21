# Plan: turn eng.marjan into a scaffold anyone can use

Status: Phases 0 to 2 merged on 21 December 2026 (PRs #34 and #35). Phase 3 started: the launch kit is in [LAUNCH.md](LAUNCH.md). The timed fresh-account runs are still to do.

## The goal

Someone who has never seen this repo runs one command or clicks one button and has, within minutes, their own evidence-first portfolio live on GitHub Pages. Later, if they want, they add LinkedIn publishing and their own review-only MCP server, where agents draft and they approve.

The success measure is **time to first deploy**, tested on a fresh GitHub account. Target: under 10 minutes for the core, under 30 minutes for the full setup with the MCP server.

## Where it stands today

Counted in this repo on 21 Dec 2026:

| What a newcomer would have to change | Count |
|---|---|
| Code and config files with my name, repo or URLs hard-coded | 19 |
| Environment variables across the site, scripts and MCP server | 13 |
| Actions secrets referenced | 3 (one is stale, see the end) |
| Outside accounts to set up for everything | 4: GitHub, Vercel, WorkOS AuthKit, LinkedIn developer app |
| Personal content to replace | 8 projects, 4 posts, 4 domains, 3 LinkedIn receipts, 5 uploads, the portrait |

Nothing tells you what's missing when it's misconfigured. That's the real wall: the steps aren't hard, the silence is.

## Product decisions

**1. Two ways in, one result.** Ship a GitHub template repository (click "Use this template", get a clean single-commit repo) and an `npm create <name>` command for terminal users. Both produce the same project. npm maps `npm create x` to a package named `create-x`.

**2. The name is Proofolio** (decided 21 Dec 2026). `proofolio` and `create-proofolio` were both free on npm that day, so the command will be `npm create proofolio`. It says what makes it different: proof beside every claim. The pitch line is "Agents draft. You approve."

**3. A core and two add-ons.** create-t3-app grew partly because every piece was optional. Do the same here:
- **Core:** Astro site, Pages CMS, validation, media pipeline, deploy to GitHub Pages. Needs only a GitHub account.
- **Add-on: LinkedIn.** Off by default. Turning it on adds the workflow and the secret checklist. Without it, the workflow writes a ready-to-paste post to the run summary instead.
- **Add-on: MCP server.** Off by default. Turning it on adds `mcp/` and its setup guide.

**4. One config file.** `proofolio.config.json` holds the owner's name, GitHub user and repo, site URL, MCP URL and which add-ons are on. Workflows, scripts, the MCP server and tests read it. That removes the 19 hard-coded files.

**5. Two commands.**
- `npm run init` asks a few questions, writes the config, replaces my content with a small sample set (two projects, one post, two domains, a placeholder portrait) and removes the add-ons you didn't pick.
- `npm run doctor` checks each piece and says what's wrong in plain words, for example "GitHub Pages isn't set to GitHub Actions: Settings → Pages → Source". It also checks that the token can write a branch and that the OAuth metadata URL answers.

**6. Auth for the MCP server, in two steps.**
- **v1:** a bearer-token quick start (already supported here, one random string) plus the existing AuthKit guide, rewritten as a checklist with screenshots.
- **v2:** "Sign in with GitHub" (everyone using this already has GitHub), with the owner check reduced to a GitHub username. Cloudflare's remote-MCP pattern does this with one GitHub OAuth app. It means moving the server from Vercel to Workers, so it starts as a one-week spike, not a promise.

**7. Safer defaults for other people.** Here, `submit_for_review` turns LinkedIn on unless told otherwise. In the scaffold it should default to off, so LinkedIn is opt-in. A stranger's first AI draft shouldn't post publicly by surprise.

## How people will find it

In the order they should happen. Each step needs the one before it.

| # | Channel | Why it fits | Ready when |
|---|---|---|---|
| 1 | README with a 30-second demo GIF of the draft to PR to merge flow, and a live demo site | Popular READMEs use images, and Show HN requires something people can try | The core and the demo site work |
| 2 | Repo topics, the template flag, the social preview | Free discovery on GitHub topic pages | Same day |
| 3 | Astro themes catalogue | People shopping for Astro portfolios browse there | Needs a live demo and the current major Astro version. The scaffold is on Astro 5, so check whether Astro 6 is required |
| 4 | MCP directories: the awesome-mcp-servers list and Glama | The MCP crowd is the audience for the HITL angle | The MCP add-on has its own README. The official MCP Registry suits servers people connect to, not one each user hosts, so skip it unless the server is published as a package |
| 5 | A write-up: "How I built a human-in-the-loop publishing pipeline from my phone" on dev.to, my blog and LinkedIn | Studies put blogs and Twitter at the top of promotion channels, and the story is unusual | Published **through the tool itself**, which is the best demo there is |
| 6 | Show HN | Big, but one shot | After a week of fixing what early users hit. Plain title, a first comment with limitations, no vote asking |
| 7 | Reddit and community Discords for Astro and MCP | Posts tend to move from HN and Twitter to Reddit | After Show HN, answering questions, not posting links |

## How people will contribute

- **Make the first task easy to find.** The hardest step for a newcomer is picking a task. Label 8 small, well-described issues `good first issue` before launch, each with the file to touch and how to test it.
- **Issue first for opinions.** As create-t3-app does: fixes can go straight to a pull request, while design and feature changes start as an issue.
- **One place to talk.** Turn on GitHub Discussions instead of starting a Discord. A small project can't staff two channels.
- **Answer fast.** Aim to reply to every new issue and pull request within 48 hours for the first month. Unresponsiveness was the second-biggest complaint in GitHub's survey.
- **Say thanks in public.** Add the all-contributors table to the README.
- **A visible roadmap.** One pinned issue with the phases below, so people can see where help is wanted.

## Phases

**Phase 0: prepare this repo. Done 21 Dec 2026.**
- [x] `proofolio.config.json` plus `src/data/config.mjs` (load and validate). Workflows, the LinkedIn publisher, tests and the MCP server read from it. The MCP server gets a generated copy, `mcp/config.generated.ts`, because it deploys from `mcp/` alone. `npm run config:sync` writes it and `npm run check` fails if it drifts.
- [x] Removed the stale `PORTFOLIO_BIRTH_DATE` secret from the deploy workflow.
- [x] LinkedIn is opt-in: `submit_for_review` defaults to false (pinned by a test), the CMS checkbox defaults to off, and the agent writing guide says so.
- [x] Identity now appears only in content, the config, and owner metadata that `init` will rewrite: `package.json`, `mcp/package.json`, `LICENSE`, `CODEOWNERS` and the issue-template contact link.

**Phase 1: the core scaffold (about 1 week)**
- A sample content set, `npm run init`, `npm run doctor`, and the template repo with a 10-minute quick start.
- Done when: a fresh GitHub account reaches a live site in under 10 minutes, timed. Run it on a phone too, since that's how this was built.

**Phase 2: the add-ons (about 1 week)**
- The LinkedIn and MCP add-ons as optional modules, the bearer-token quick start, the AuthKit checklist, and `doctor` checks for both.
- The GitHub-login auth spike.
- Done when: a fresh account reaches the first agent-drafted pull request in under 30 minutes.

**Phase 3: launch and community (ongoing)**
- Demo GIF and demo site, the good first issues, Discussions, the roadmap issue.
- Then the channels in order: the directories, the write-up, Show HN, Reddit.
- Track time-to-first-deploy reports, stars, "Use this template" counts, npm downloads, first-time contributors and median first-response time.

## Decisions (21 Dec 2026)

1. **Name:** Proofolio.
2. **Where it lives:** in this repo, before and after launch. The owner manages what personal content stays public.
3. **LinkedIn:** opt-in, here and in the scaffold. Done in Phase 0.
4. **Auth v2:** the spike goes to GitHub login, which moves the MCP host to Cloudflare Workers.

## Found along the way

`deploy-pages.yml` passed a `PORTFOLIO_BIRTH_DATE` secret into the build after the age feature was gone. Phase 0 removed it. The secret itself is still stored in the repo's Actions settings; delete it there.

## Phase 1 log (21 Dec 2026)

- `scaffold/starter/`: the starter content `init` copies in. Two sample projects, two domains, one post, and a generic `site.json` with placeholders.
- `npm run init` (`scripts/init.mjs`): asks or takes flags, writes `proofolio.config.json`, replaces content and media, makes an initials portrait, rewrites the old identity in every text file, removes `docs/how-it-was-built.md` and this folder, and syncs the MCP config. It refuses to run on the original repo.
- `npm run doctor` (`scripts/doctor.mjs`): local checks (Node, deps, config, git remote, Pages URL, leftover starter content) and online checks (Pages build source, live site, MCP endpoint). The online checks are untested against a real fork, because this session can't reach those hosts.
- `npm run test:init`: copies the repo to a temp folder, initialises it as "Ada Lovelace", then validates, builds and checks no original identity remains. CI runs it and `doctor --offline` on every PR.
- Decoupled from the owner's content: the results band uses the project marked `highlight`, the brand comes from the config, and the About skills and writing intro moved into `site.json`.
- LinkedIn publishing now also exits early when `features.linkedin` is false.
- Not done: the timed run on a fresh GitHub account, marking the repo as a template (a Settings change only the owner can make), and the `create-proofolio` npm package.

## Phase 2 log (21 Dec 2026)

- `npm run mcp:setup` prints a fresh access token and the GitHub token, Vercel and client steps with the repo and URL filled in. It writes nothing to disk.
- `doctor` now checks the MCP server in each state a user can hit (not deployed, deployed but unconfigured, refusing anonymous calls, OAuth metadata, token accepted, tool count) and the `LINKEDIN_ACCESS_TOKEN` secret when LinkedIn is on. `npm run test:doctor` runs those checks against a local copy of the server.
- `mcp/README.md` rewritten: quick start first, then an ordered AuthKit checklist that names the symptom of each missed step.
- GitHub sign-in spike (`mcp/github-auth.ts`). Finding: it doesn't need Cloudflare. A stateless OAuth server with HMAC-signed registrations, codes and tokens runs on Vercel as is, so the planned move is dropped. It has a consent page bound to the owner's browser, because open dynamic registration plus GitHub's silent re-approval would otherwise hand a code to any registered app. Nine tests with a mocked GitHub cover the flow and the attacks.
- Not done: a real sign-in from a real client (needs a GitHub OAuth app and a deploy), Client ID Metadata Document support, and the timed 30-minute run on a fresh account.

## Phase 3 log (21 Dec 2026)

- Live demo: `scripts/build-demo.mjs` initialises a copy as "Sam Example" and the deploy workflow publishes it at `/demo/`, with `noindex`, a banner back to the template, and the made-up GitHub links pointed at this repo. CI builds it on every PR too.
- `docs/proofolio-demo.gif`: four steps, made from real `init` and `doctor` output and a real screenshot of the demo. The `doctor` frame ran against a local copy of the server, not a deployed one.
- README: a "Use it for your own portfolio" section near the top with the GIF and demo link. CONTRIBUTING: good first issues, issue-first for features, Discussions for questions, a 48-hour reply target.
- [LAUNCH.md](LAUNCH.md): the owner's Settings checklist, 8 good first issues, the roadmap issue, directory entries, the write-up outline, a Show HN draft and what to track. Nothing has been posted.
- Found: Astro's latest is 7.5.2 and this repo is on 5.18.2, so the themes catalogue waits for an upgrade.
- Star prompt: the footer of the portfolio (home, blog index and articles) now says "Star on GitHub · Fork · Use as a template". It's controlled by `repoCta` in `site.json`, on for this site and off in the starter so forks don't advertise this repo. The README has a stars badge and a "Like it?" line, the demo banner links to the repo, and the starter README asks new owners to star upstream.
- Header star button: a "Star on GitHub" pill in the navbar on the home page, blog index and articles, an icon-only circle under 640 px, behind the same `repoCta` switch. Looked at shadcn/ui, Supabase and VitePress header source first: the first two show a star count, which needs hundreds of stars to help, so none is shown here. A build-time count with a fallback is the next step once there are enough stars.
