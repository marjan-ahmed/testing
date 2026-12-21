import {loadContent,siteUrl} from '../data/content.mjs';
import {loadPosts} from '../data/blog.mjs';
export function GET(){
 const base=siteUrl(),data=loadContent();
 const urls=base&&!data.site.seo.noindex?[base+'/',base+'/blog/',...loadPosts().map(p=>base+'/blog/'+p.slug+'/')]:[];
 return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(url=>'<url><loc>'+url+'</loc></url>').join('')+'</urlset>',{headers:{'Content-Type':'application/xml'}});
}
