---
name: portfolio-visual-graphics
description: Create readable, original, technically accurate branded graphics for eng.marjan portfolio articles and LinkedIn posts.
---
# Portfolio visual graphics

Use the portfolio MCP server `get_portfolio_context` first. Base technical diagrams and factual statements only on the actual project source. Never invent performance metrics, user counts, integrations, customer logos, or verified results.

## Visual system
- Brand: engineering editorial/Bauhaus, off-white #F7F4ED, burnt orange #C5591A, ink #171717.
- Bold, concise typography; high contrast; accessible text, generous padding and simple geometry.
- Prefer 1200 × 627 cover graphics for LinkedIn and blog; use square 1200 × 1200 when a feed illustration benefits from it.
- One main idea per image. Put evidence and detailed explanation in the article rather than tiny captions.
- Images must be original, or user-provided/authorized. Don't imitate third-party logos unless licensed.
- Always provide meaningful image alt text.

## Workflow
1. Inspect portfolio context and existing articles.
2. Outline the takeaway and verify technical claims.
3. For clean branded text-based visuals, call `create_branded_graphic` with concise title, subtitle and altText.
4. For an AI-generated raster graphic, generate an image using the host's image generator, then stage it via `upload_image` with raw base64 bytes (not a URL).
5. Call `preview_article` to check image pairing and copy. Request human review via `submit_for_review`; never merge PRs or post externally without explicit human approval.
6. Images should be clear at phone size; avoid tiny text, tiny icons, decorative clutter, stretched screenshots, or fabricated diagrams.

The branded graphic tool uses a fixed SVG template rendered as WebP. The skill does not itself grant image generation access to an MCP client.
