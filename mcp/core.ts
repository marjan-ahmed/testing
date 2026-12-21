import {portfolioConfig} from './config.generated.js';
export const slugPattern=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export function assertSlug(slug:string){
 if(typeof slug!=='string'||!slugPattern.test(slug)||slug.length>72)throw Error('Use a lowercase hyphenated slug, maximum 72 characters');
 return slug;
}
export function safeText(value:string,label:string,max=16000){
 if(typeof value!=='string'||!value.trim()||value.length>max)throw Error(label+' is required and must be within '+max+' characters');
 return value.trim();
}
export function makeDraft(input:{title:string;slug:string;excerpt:string;body:string;tags?:string[];publishedAt?:string}){
 const slug=assertSlug(input.slug);
 const date=input.publishedAt||new Date().toISOString();
 if(!Number.isFinite(Date.parse(date)))throw Error('Invalid ISO date');
 if(input.tags&&(!Array.isArray(input.tags)||input.tags.length>12||!input.tags.every(t=>typeof t==='string'&&t.length<=40)))throw Error('Invalid tags');
 return {title:safeText(input.title,'Title',150),slug,publishedAt:date,draft:true,excerpt:safeText(input.excerpt,'Excerpt',350),body:safeText(input.body,'Body'),tags:input.tags||[],source:'manual',publishToLinkedIn:false,linkedinCaption:''};
}
export function escapeXml(text:string){return text.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'} as Record<string,string>)[c]);}
function wrapWords(value:string,limit:number,maxLines:number){
 const words=value.replace(/\s+/g,' ').trim().split(' '),lines:string[]=[];let line='';
 for(const word of words){if((line+' '+word).trim().length>limit&&line){lines.push(line);line=word;}else line=(line+' '+word).trim();}
 if(line)lines.push(line);
 if(lines.length>maxLines)throw Error('Graphic headline too long for the selected layout');
 return lines;
}
export function brandedSvg(input:{title:string;subtitle:string;eyebrow?:string;format?:'landscape'|'square'}){
 const title=safeText(input.title,'Graphic title',90),subtitle=safeText(input.subtitle,'Graphic subtitle',160);
 const eyebrow=safeText(input.eyebrow||'ENGINEERING NOTES','Eyebrow',36);
 const square=input.format==='square';const width=1200,height=square?1200:627;
 const lines=wrapWords(title,square?17:26,square?5:3),start=square?360:225,step=square?100:87;
 const tspans=lines.map((line,i)=>'<tspan x="76" y="'+(start+i*step)+'">'+escapeXml(line)+'</tspan>').join('');
 const subtitleY=start+lines.length*step+(square?80:31);
 if(subtitleY>height-120)throw Error('Headline too long for graphic layout');
 return ['<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'">',
 '<rect width="100%" height="100%" fill="#f7f4ed"/>',
 '<rect x="0" y="0" width="20" height="'+height+'" fill="#c5591a"/>',
 '<rect x="'+(width-258)+'" y="56" width="190" height="190" rx="22" fill="#c5591a" opacity=".93"/>',
 '<circle cx="'+(width-160)+'" cy="150" r="61" fill="#f7f4ed"/>',
 '<path d="M'+(width-188)+' 150h56M'+(width-160)+' 122v56" stroke="#c5591a" stroke-width="13"/>',
 '<text x="76" y="104" font-family="Arial,sans-serif" font-size="25" font-weight="700" letter-spacing="5" fill="#b24b15">'+escapeXml(eyebrow.toUpperCase())+'</text>',
 '<text x="76" font-family="Arial,sans-serif" font-weight="800" font-size="'+(square?83:76)+'" letter-spacing="-3" fill="#171717">'+tspans+'</text>',
 '<text x="76" y="'+subtitleY+'" font-family="Arial,sans-serif" font-size="'+(square?29:27)+'" fill="#444">'+escapeXml(subtitle)+'</text>',
 '<path d="M76 '+(height-88)+'H'+(width-76)+'" stroke="#171717" stroke-width="3"/>',
 '<text x="76" y="'+(height-43)+'" font-family="Arial,sans-serif" font-size="24" font-weight="700" fill="#171717">'+escapeXml(portfolioConfig.brand)+'</text>',
 '<text x="'+(width-74)+'" y="'+(height-43)+'" text-anchor="end" font-family="Arial,sans-serif" font-size="19" fill="#555">BUILD · LEARN · SHARE</text>',
 '</svg>'].join('');
}
export function draftBranch(slug:string){return 'ai-content/'+assertSlug(slug);}
export function imagePath(slug:string){return 'media/uploads/ai-'+assertSlug(slug)+'.webp';}
export function imagePublicPath(slug:string){return '/uploads/ai-'+assertSlug(slug)+'.webp';}

// Generated SVG is escaped by brandedSvg; external uploads remain raster-only.
export function graphicPath(slug:string){return 'media/uploads/ai-'+assertSlug(slug)+'.svg';}
export function graphicPublicPath(slug:string){return '/uploads/ai-'+assertSlug(slug)+'.svg';}
