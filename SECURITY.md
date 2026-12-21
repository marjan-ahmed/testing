# Security policy

## Reporting a vulnerability

Please don't open a public issue. Use GitHub's private reporting instead:

https://github.com/marjan-ahmed/eng-marjan/security/advisories/new

Include what you found, how to reproduce it and the impact you see. You should get a first reply within 7 days. This is a one-person project, so fixes take as long as they take, but I'll tell you where things stand.

## What's in scope

- **The Portfolio MCP server** (`mcp/`): OAuth and bearer-token handling, tool permissions, input validation, anything that lets a caller write to the repo without review.
- **GitHub Actions workflows** (`.github/workflows/`): token exposure, injection through content fields, unsafe use of secrets.
- **The static site**: XSS through content rendering, broken escaping in the RSS or sitemap output.

Out of scope: findings in third-party services (GitHub, Vercel, LinkedIn), missing headers on GitHub Pages that the host controls, and reports with no demonstrated impact.

## Supported versions

Only the current `main` branch. The live site is built from it on every commit.

## Secrets

No secrets belong in this repo. The LinkedIn token and MCP credentials live in GitHub Actions and Vercel environment variables. If you find a credential in the history, report it privately so it can be rotated.
