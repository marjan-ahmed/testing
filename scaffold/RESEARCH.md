# Research: how developers find and contribute to open-source tools

Collected on 21 December 2026 for turning eng.marjan into a reusable scaffold. Most sources are summaries from web search; academic papers were read only as abstracts or excerpts. Treat numbers as the sources' own, not re-checked.

## What makes people try a project

- **Documentation is the first gate.** GitHub's 2017 Open Source Survey: incomplete or confusing documentation was the most common problem, reported by about 93% of respondents. 64% said a licence is a key factor when choosing a project. (InfoQ, SiliconANGLE, Open Collective coverage.) It's the newest edition of that survey the search found.
- **README quality tracks popularity.** A 2023 study of 5,000 repositories found most README factors (lists, images, update frequency) are statistically related to popularity. A 2022 study of 1,950 READMEs found popular ones are well organised, use images and link to contribution guidelines. Both are correlations, not causes.
- **Who owns it matters.** Repositories owned by organisations tend to have more stars than ones owned by individuals (Borges & Valente). Language and domain matter too.
- **Licence and clarity beat cleverness.** No source suggested features drive first adoption. They point at a clear README, a licence and a way to try it.

## Where people discover projects

- **Promotion channels.** A study of 100 popular GitHub projects found Twitter, user meetings and blogs are the most used (Borges & Valente, 2019). Another found project posts tend to appear on Twitter and Hacker News first, then spread to Reddit.
- **Show HN.** The official rules: it has to be something people can try, and you must not ask for votes or comments. Practitioner advice: a plain "Show HN: Name – what it does" title, a first comment covering the problem, what's different and the limitations, and a runnable README with a demo. Anecdotes, not studies.
- **opensource.guide** says promotion is optional. People come when a project solves their problem. Put your handle on everything, engage with neighbouring communities, and start with small meetups.
- **Ecosystem directories** are where people already browse:
  - The Astro themes catalogue needs a live demo and the current major Astro version, and submissions were paused during the Astro 6 release. These criteria come from a community note, so check the portal.
  - The official MCP Registry holds metadata only. The package has to be on npm or PyPI first, then you publish `server.json` with `mcp-publisher`.
  - The awesome-mcp-servers list (punkpeye) is the largest and takes one-line pull requests. Smithery and Glama take submissions. PulseMCP's status is unclear: sources disagree on whether it's accepting new servers.

## How scaffolds are shaped

- **`npm create <name>` runs a package called `create-<name>`** (npm docs). That's the convention behind create-astro and create-t3-app.
- **GitHub template repositories** give a new repo a single clean commit, with no fork link and no shared history (GitHub docs). Good for a personal site, where people don't want someone else's commits.
- **create-t3-app** is the closest growth story. It drew about a dozen contributors in its first month and passed 5,000 stars within about three months of launch (mid-2022). It made every piece optional, so the generated project fits the user. Its contributing guide asks people to open an issue before opinion-based changes, and the maintainer's role shifted from writing code to reviewing it.

## Why newcomers don't contribute

- **Barriers are mostly social and orientation.** Steinmacher et al. catalogued 58 barriers for newcomers, 13 of them social, and the first-contribution period is where people drop out (CSCW 2015). A review of 21 studies grouped them into five categories, including "finding a way to start".
- **Picking a first task is the hardest step** (the "cold start" problem). Good-first-issue labels help, but studies find newcomers still struggle when the technical threshold is high.
- **Recognition.** The all-contributors bot adds people to a README table from a comment on an issue or pull request. Discussions support was requested and is unconfirmed.

## Sources

- [InfoQ: GitHub survey](https://www.infoq.com/news/2017/06/github-survey-open-source) · [SiliconANGLE](https://siliconangle.com/2017/06/04/github-survey-highlights-poor-documentation-negative-interactions-big-problems/) · [Open Collective](https://blog.opencollective.com/june-2017-news-survey-reveals-number-one-problem-in-open-source)
- [README and popularity, JSS 2023](https://petertsehsun.github.io/papers/jss_2023_readme.pdf) · [README study, arXiv 2206.10772](https://arxiv.org/abs/2206.10772v1) · [Factors behind GitHub stars, arXiv 1606.04984](https://arxiv.org/abs/1606.04984) · [GitHub stars, JSS 2018](https://homepages.dcc.ufmg.br/~mtov/pub/2018-jss-github-stars.pdf)
- [Promotion channels, arXiv 1908.04219](https://arxiv.org/abs/1908.04219v1) · [CMU: tweets and repository popularity](https://www.cmu.edu/news/stories/archives/2022/june/open-source-software.html)
- [Show HN guidelines](https://news.ycombinator.com/showhn.html) · [Lucas F. Costa: HN launch](https://www.lucasfcosta.com/blog/hn-launch) · [opensource.guide: Finding users](https://opensource.guide/finding-users/) · [GitHub blog: Marketing for maintainers](https://github.blog/open-source/maintainers/marketing-for-maintainers-how-to-promote-your-project-to-both-users-and-contributors/)
- [Astro themes catalogue update](https://astro.build/blog/themes-catalog-updates) · [Community note on theme review](https://hackmd.io/@sarah11918/BJMjDSMDZl)
- [MCP Registry quickstart](https://modelcontextprotocol.io/registry/quickstart) · [MCP Registry about](https://modelcontextprotocol.io/registry/about) · [MCP directories compared](https://glasp.co/posts/mcp-directories-compared) · [Where to list an MCP server](https://coding-dev-tools.github.io/devforge/blog/mcp-server-directories-where-to-list-your-server.html)
- [npm init docs](https://docs.npmjs.com/cli/v11/commands/npm-init) · [GitHub: creating a repo from a template](https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-repository-from-a-template)
- [A first look at create-t3-app](https://dev.to/ajcwebdev/a-first-look-at-create-t3-app-1i8f) · [nexxel: T3 stack](https://dev.to/nexxeln/t3-stack-and-my-most-popular-open-source-project-ever-5c31) · [create-t3-app CONTRIBUTING](https://raw.githubusercontent.com/t3-oss/create-t3-app/main/CONTRIBUTING.md)
- [Steinmacher et al., CSCW 2015](https://www.ime.usp.br/~gerosa/papers/CSCW_2015.pdf) · [Choosing a first task](https://www.ime.usp.br/~gerosa/papers/Understanding_and_Supporting_the_Choice_of_an_Appropriate_Task_to_Start_with_in_Open_Source_Software_Communities.pdf) · [Is it enough to recommend tasks?](https://ar5iv.labs.arxiv.org/html/2302.05058)
- [all-contributors bot usage](https://allcontributors.org/docs/en/bot/usage)
- [Cloudflare: remote MCP servers](https://blog.cloudflare.com/remote-model-context-protocol-servers-mcp/) · Better Auth docs, MCP plugin page (`/docs/plugins/mcp`)
