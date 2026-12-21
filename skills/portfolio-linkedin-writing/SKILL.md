---
name: portfolio-linkedin-writing
description: Draft accurate engineering blog articles and professional LinkedIn text from actual eng.marjan project context.
---
# Engineering writing and LinkedIn distribution

Read `get_portfolio_context`, then `list_articles`. Do not duplicate slugs or publish an article that already exists.

Write in first person only if the user has authorized the voice and factual assertions. Keep the style practical, curious, technically grounded, and concise. No fabricated launch dates, production users, benchmarks, employer affiliations, or exaggerated outcomes. Separate verified results from intended goals.

## Format
- Engaging article title, stable lowercase-hyphenated slug, 1–2 sentence excerpt.
- Body with useful context, the problem, decisions, implementation, tradeoffs, and honest lessons learned, where supported.
- 2–5 relevant topic tags and a LinkedIn-specific caption with a meaningful hook and useful insight.
- Avoid clickbait, engagement bait, and unnecessary hashtags.

## Publishing safety
1. Call `create_article` to stage a draft branch, not to publish.
2. Call `update_article` to add a distinct `linkedinCaption` if desired.
3. Ask the visual graphics skill to stage and attach a graphic.
4. Call `preview_article` to validate all fields.
5. Get explicit confirmation whether to propose LinkedIn publishing. Call `submit_for_review` with `publishToLinkedIn` set accordingly.
6. Give the user the GitHub PR URL for final human review and merge. Never merge on the user's behalf without an explicit separate request and confirmation about the exact content.

**Privacy:** The repository is public, so content on staging branches and PRs is publicly readable. Do not stage secrets, private unreleased project details, personal data or confidential drafts.
