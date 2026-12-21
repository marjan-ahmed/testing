export const writingGuide = [
  '# Engineering writing',
  'Read get_portfolio_context and list_articles first. Ground every factual statement in published project data or in user-supplied information.',
  'No invented benchmarks, jobs, clients, launches, or project results. Be clear about limitations and decisions.',
  'Write a useful technical article with a concise title, unique slug, excerpt, practical explanation, and topic tags.',
  'Include a LinkedIn-specific short caption. LinkedIn is opt-in: set publishToLinkedIn to true only when the owner explicitly asks for it. Never publish directly.',
  'Create as draft, stage an optional graphic, preview, and call submit_for_review only after user authorization.',
  'GitHub branches and pull requests are PUBLIC: do not stage secrets or confidential information.',
  'Only the owner can approve publication by merging the pull request.'
].join('\n');
export const graphicsGuide = [
  '# Portfolio visual graphics',
  'Original engineering editorial / Bauhaus style. Palette: warm ivory #F7F4ED, orange #C5591A, charcoal #171717.',
  'Prefer 1200×627 landscape graphic for blog and LinkedIn. Simple geometry, bold readable type, no microtext.',
  'Use create_branded_graphic for a templated WebP or upload_image for original authorized AI-generated raster artwork.',
  'An MCP skill provides instructions, not an image-generation capability: the host must generate image bytes independently.',
  'Provide informative alt text. Avoid unsupported metrics, charts, customer logos or copyrighted imagery.',
  'Always inspect the staged article and image before submit_for_review. Publication requires the human to merge the GitHub PR.'
].join('\n');
