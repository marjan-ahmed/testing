import {loadPosts,xml} from '../data/blog.mjs';
import {loadContent,siteUrl} from '../data/content.mjs';
export function GET(){
 const base=siteUrl(),site=loadContent().site;
 const items=loadPosts().map(p=>'<item><title>'+xml(p.title)+'</title><link>'+xml(base+'/blog/'+p.slug+'/')+'</link><guid isPermaLink="true">'+xml(base+'/blog/'+p.slug+'/')+'</guid><pubDate>'+new Date(p.publishedAt).toUTCString()+'</pubDate><description>'+xml(p.excerpt)+'</description></item>').join('');
 const content='<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>'+xml(site.name+' · Writing')+'</title><link>'+xml(base+'/blog/')+'</link><description>Engineering notes and public LinkedIn posts.</description>'+items+'</channel></rss>';
 return new Response(content,{headers:{'Content-Type':'application/rss+xml; charset=utf-8'}});
}
