import {siteUrl} from '../data/content.mjs';
export function GET(){const base=siteUrl();return new Response(base?`User-agent: *\nAllow: /\nSitemap: ${base}/sitemap.xml\n`:'User-agent: *\nDisallow: /\n',{headers:{'Content-Type':'text/plain'}});}
