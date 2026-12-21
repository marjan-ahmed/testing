# {{brand}}

The engineering portfolio of {{name}}: projects with evidence, a blog, and an optional AI drafting server that can only open pull requests.

Live site: {{siteUrl}}

Built from [Proofolio](https://github.com/marjan-ahmed/eng-marjan), an open-source portfolio scaffold. If it helped, [star it](https://github.com/marjan-ahmed/eng-marjan) so others can find it.

## Editing

- **In the browser:** connect this repo to [Pages CMS](https://pagescms.org). The fields come from `.pages.yml`.
- **By hand:** content is JSON in `src/content/` and `src/data/site.json`. Your identity and add-ons live in `proofolio.config.json`.
- **Check your setup:** `npm run doctor`.

Every commit to `main` builds and deploys the site to GitHub Pages.

## Commands

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies (Node 22) |
| `npm run dev` | Local preview at http://localhost:4321 |
| `npm test` | Config, content, media and MCP checks |
| `npm run build` | Build the static site into `dist/` |
| `npm run doctor` | Find setup problems and say how to fix them |

## Add-ons

- **LinkedIn publishing** (off by default): set `features.linkedin` to `true` and add a `LINKEDIN_ACCESS_TOKEN` Actions secret. See `docs/blog-and-linkedin.md`.
- **Portfolio MCP server**: an AI client drafts posts on `ai-content/*` branches and opens a pull request; only you can merge. See `docs/portfolio-mcp.md`.

## License

Code is MIT (see `LICENSE`). Your writing, photos and screenshots are yours; see `CONTENT-NOTICE.md`.
