# Editing content

All site content is JSON under `src/content/`. You can edit it in Pages CMS or directly in Git.

Open https://app.pagescms.org/, select `eng-marjan / main`. Edit Projects (description, proof, status, technology names, source and live URLs, scope and limits, evidence links, metrics, cover screenshot and an optional case-study article slug), Domains, or Identity & contact. Mark projects **Show in selected work** to place them in the first list; order determines placement within each list. Drafts stay hidden. Stockroom's metric strip uses its editable project metrics rather than a separate hard-coded count. Only publish verified public demo URLs and document the scope of numerical claims. Add an Email link in Identity & contact only after confirming the inbox receives mail.

Original uploads live under `media/uploads`; Sharp generates responsive WebP and strips metadata. This repo is public: never upload confidential media or private drafts.

## Deployment
GitHub Actions builds and deploys on each main commit, including CMS saves. Validation, media tests, static build assertions and browser viewport tests must pass before deployment. The portfolio does not display age or a birth date. Browser checks cover 320, 390, 768 and 1440px in light and dark mode, navigation, visible evidence rows and overflow.
