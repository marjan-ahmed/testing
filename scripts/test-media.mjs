import assert from 'node:assert/strict';
import {mkdtempSync,cpSync,readFileSync,writeFileSync,rmSync,readdirSync,existsSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import sharp from 'sharp';
const root=process.cwd();
const temp=mkdtempSync(join(tmpdir(),'proofolio-media-test-'));
const results=[];
const check=(name,fn)=>{fn();results.push(name);};
const run=(script)=>spawnSync(process.execPath,[join(root,'scripts',script)],{cwd:temp,encoding:'utf8'});
const ok=(script)=>{const r=run(script);assert.equal(r.status,0,r.stderr||r.stdout);return r.stdout;};
const json=p=>JSON.parse(readFileSync(join(temp,p),'utf8'));
const save=(p,v)=>writeFileSync(join(temp,p),JSON.stringify(v,null,2));
try {
  for(const dir of ['src','media','public'])cpSync(join(root,dir),join(temp,dir),{recursive:true});
  rmSync(join(temp,'public/optimized'),{recursive:true,force:true});
  const uploads=join(temp,'media/uploads');mkdirSync(uploads,{recursive:true});
  const raster=({width,height})=>sharp({create:{width,height,channels:3,background:'#476a58'}});
  await raster({width:2200,height:1100}).png().toFile(join(uploads,'test-cover.png'));
  await raster({width:320,height:240}).webp().toFile(join(uploads,'test-small.webp'));
  await raster({width:600,height:1000}).jpeg().withMetadata({orientation:6}).toFile(join(uploads,'test-rotated.jpg'));
  await raster({width:510,height:255}).avif().toFile(join(uploads,'test-avif.avif'));
  await raster({width:200,height:100}).png().toFile(join(uploads,'test-draft.png'));
  await raster({width:1200,height:627}).webp().toFile(join(uploads,'test-blog.webp'));
  mkdirSync(join(temp,'src/content/posts'),{recursive:true});
  const blog={title:'Synthetic test article',slug:'test-blog',publishedAt:'2026-01-01T00:00:00Z',draft:false,excerpt:'Test image',body:'Synthetic article content.',tags:[],source:'manual',publishToLinkedIn:false,cover:'/uploads/test-blog.webp',coverAlt:'Synthetic article cover'};
  save('src/content/posts/test-blog.json',blog);
  save('src/content/posts/test-blog-draft.json',{...blog,slug:'test-blog-draft',draft:true,cover:'/uploads/test-draft.png'});
  const p='src/content/projects/'+readdirSync(join(temp,'src/content/projects')).filter(f=>f.endsWith('.json')).sort().find(f=>!json('src/content/projects/'+f).draft);const project=json(p);
  project.cover='/uploads/test-cover.png';project.coverAlt='Synthetic test cover';
    project.seo.image=project.cover;
  project.blocks=[...project.blocks,{type:'figure',image:project.cover,alt:'Duplicate reference',caption:'Deduplication fixture'},{type:'figure',image:'/uploads/test-small.webp',alt:'Small test image',caption:'Test fixture'},{type:'figure',image:'/uploads/test-rotated.jpg',alt:'Rotated test image',caption:'Test fixture'},{type:'figure',image:'/uploads/test-avif.avif',alt:'AVIF test image',caption:'Test fixture'}];save(p,project);
  save('src/content/projects/test-draft.json',{...project,slug:'test-draft',draft:true,cover:'/uploads/test-draft.png',coverAlt:'Private draft fixture'});
  ok('validate.mjs');ok('media.mjs');
  const manifest=json('src/data/media-manifest.json');
  // Derive the expected unique references from the fixture workspace, including real content.
  const expected=new Set();
  const add=ref=>{if(ref)expected.add(ref);};
  const collection=name=>readdirSync(join(temp,'src/content',name)).filter(f=>f.endsWith('.json')).map(f=>json('src/content/'+name+'/'+f));
  const site=json('src/data/site.json');
  add(site.seo.image);for(const page of Object.values(site.pageSeo||{}))add(page.image);
  for(const domain of collection('domains'))add(domain.seo?.image);
  for(const item of collection('projects').filter(p=>!p.draft)){
    add(item.cover);add(item.seo?.image);
    for(const block of item.blocks||[])if(block.type==='figure')add(block.image);
  }
  for(const post of collection('posts').filter(p=>!p.draft))add(post.cover);
  check('All published media references included exactly once; drafts excluded',()=>{
    for(const ref of [blog.cover,project.cover,'/uploads/test-small.webp','/uploads/test-rotated.jpg','/uploads/test-avif.avif'])assert(manifest[ref],ref);
    assert(!manifest['/uploads/test-draft.png']);
    assert.deepEqual(Object.keys(manifest).sort(),[...expected].sort());
  });
  check('Responsive widths 480, 768, 1200, 1920',()=>assert.match(manifest[project.cover].srcset,/480w.*768w.*1200w.*1920w/));
  check('Small images never enlarged',()=>{assert.equal(manifest['/uploads/test-small.webp'].width,320);assert.equal(manifest['/uploads/test-small.webp'].height,240);});
  check('EXIF rotation reflected in dimensions',()=>{assert.equal(manifest['/uploads/test-rotated.jpg'].width,1000);assert.equal(manifest['/uploads/test-rotated.jpg'].height,600);});
  for(const [ref,m] of Object.entries(manifest)){
    for(const s of m.srcset.split(', ')){
      const [url,w]=s.split(' ');const meta=await sharp(join(temp,'public',url)).metadata();
      assert.equal(meta.format,'webp');assert.equal(meta.width,Number.parseInt(w));assert.equal(meta.exif,undefined);assert.equal(meta.orientation,undefined);
      if(url===m.src)assert.equal(meta.height,m.height);
    }
  }results.push('Every generated WebP decodes; dimensions match manifest; EXIF removed');
  const first=JSON.stringify(manifest);ok('media.mjs');check('Stable content-hashed filenames on repeat build',()=>assert.equal(JSON.stringify(json('src/data/media-manifest.json')),first));
  ok('static-preview.mjs');const html=readFileSync(join(temp,'preview/index.html'),'utf8');
  check('Rendered responsive srcset, explicit dimensions, alt text and lazy loading',()=>{assert.match(html,/srcset="[^"]+480w/);assert.match(html,/width="1920" height="960" alt="Synthetic test cover"/);assert.match(html,/loading="lazy"/);});
  check('No raw originals or draft route in public preview',()=>{assert(!existsSync(join(temp,'preview/uploads')));assert(!html.includes('id="project-test-draft"'));assert(!manifest['/uploads/test-draft.png']);});
  project.coverAlt='';save(p,project);check('Missing alt text rejected',()=>assert.notEqual(run('validate.mjs').status,0));project.coverAlt='Synthetic test cover';
  project.cover='/uploads/../escape.png';save(p,project);check('Path traversal rejected',()=>assert.notEqual(run('media.mjs').status,0));
  project.cover='/uploads/test-missing.png';save(p,project);check('Missing original rejected',()=>assert.notEqual(run('media.mjs').status,0));
  project.cover='/uploads/test-corrupt.png';writeFileSync(join(uploads,'test-corrupt.png'),'not an image');save(p,project);check('Corrupted image rejected',()=>assert.notEqual(run('media.mjs').status,0));
  project.cover='/uploads/test-oversize.png';writeFileSync(join(uploads,'test-oversize.png'),Buffer.alloc(5*1024*1024+1));save(p,project);check('Upload over 5 MiB rejected',()=>assert.notEqual(run('media.mjs').status,0));
  const report={sharp:sharp.versions.sharp,tests:results.length,passed:results,fixture:'Synthetic images in temporary workspace; no test assets shipped.'};
  console.log(JSON.stringify(report,null,2));
} finally {rmSync(temp,{recursive:true,force:true});}
