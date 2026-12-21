# Blog and LinkedIn publishing

A new `/blog/` archive and individual article routes use `src/content/posts/*.json`. Edit articles from your phone via [Pages CMS](https://app.pagescms.org/) → `eng-marjan` → **Blog articles**. Each record needs a unique lowercase slug, a valid ISO 8601 `publishedAt`, a title, summary and plain-text body; draft articles stay hidden. Use blank lines for paragraphs. Publishing through CMS commits to main and triggers the normal Pages deployment. RSS: `/rss.xml`.

## Publish to LinkedIn
Configure a fresh Actions secret LINKEDIN_ACCESS_TOKEN with openid, profile and w_member_social. LINKEDIN_PERSON_URN is optional and checks the token identity. In Pages CMS, enable Publish to LinkedIn and turn off Draft. After a successful Pages deployment the workflow publishes the article text, link and optional image publicly. Keep slugs stable. Each slug is sent once; pending-review state requires checking LinkedIn manually before deleting the state file and retrying. Tokens expire; replace securely. Cover images are converted to a LinkedIn-compatible JPEG. The previous read importer is manual only and requires separate restricted read permission.
