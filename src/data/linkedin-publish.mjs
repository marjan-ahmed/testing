// Isolated for API contract tests without accessing LinkedIn or secrets.
import sharp from 'sharp';
export function buildLinkedInPost({author,commentary,media}){
 const post={author,commentary,visibility:'PUBLIC',distribution:{feedDistribution:'MAIN_FEED',targetEntities:[],thirdPartyDistributionChannels:[]},lifecycleState:'PUBLISHED',isReshareDisabledByAuthor:false};
 if(media)post.content={media:{id:media.id,altText:media.altText}};
 return post;
}
export function validateLinkedInUploadUrl(value){
 const url=new URL(value);
 // Upload URLs returned by the LinkedIn API are signed; never forward a bearer token to arbitrary hosts.
 if(url.protocol!=='https:'||url.hostname!=='www.linkedin.com'||!url.pathname.startsWith('/dms-uploads/')||url.username||url.password)throw Error('Untrusted LinkedIn upload URL');
 return url;
}
export async function uploadLinkedInImage({token,headers,version,author,cover,altText,imageData,request=fetch}){
 if(!(/^\/uploads\/[a-zA-Z0-9_.-]+\.(png|webp|jpe?g|avif)$/i.test(cover)||/^\/uploads\/ai-[a-z0-9]+(?:-[a-z0-9]+)*\.svg$/.test(cover))||cover.includes('..'))throw Error('Invalid image path');
 if(!altText||!altText.trim())throw Error('LinkedIn images need alt text');
 if(imageData.length>5*1024*1024||imageData.length<64)throw Error('Image must be between 64 bytes and 5 MB');
 // LinkedIn's Images API accepts JPEG/PNG/GIF, not WebP or AVIF.
 // Normalize all inputs to JPEG and remove EXIF before making network requests.
 const jpeg=await sharp(imageData,{limitInputPixels:30_000_000}).autoOrient().flatten({background:'#ffffff'}).resize({width:1920,height:1920,fit:'inside',withoutEnlargement:true}).jpeg({quality:88}).toBuffer();
 if(jpeg.length>5*1024*1024)throw Error('Converted LinkedIn cover exceeds 5 MB');
 const versionHeaders={...headers,'LinkedIn-Version':version,'X-Restli-Protocol-Version':'2.0.0'};
 const init=await request('https://api.linkedin.com/rest/images?action=initializeUpload',{method:'POST',headers:{...versionHeaders,'Content-Type':'application/json'},body:JSON.stringify({initializeUploadRequest:{owner:author}})});
 if(!init.ok)throw Error('LinkedIn image initialization HTTP '+init.status);
 const value=(await init.json()).value;
 if(!/^urn:li:image:[A-Za-z0-9_-]+$/.test(value?.image||''))throw Error('Invalid LinkedIn image URN');
 const uploadUrl=validateLinkedInUploadUrl(value.uploadUrl);
 const put=await request(uploadUrl.toString(),{method:'PUT',headers:{Authorization:'Bearer '+token,'Content-Type':'image/jpeg'},body:jpeg,redirect:'error'});
 if(!put.ok)throw Error('LinkedIn image upload HTTP '+put.status);
 return {id:value.image,altText:altText.trim().slice(0,400)};
}
