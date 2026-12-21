import test from 'node:test';
import assert from 'node:assert/strict';
import {assertSlug,makeDraft,brandedSvg,imagePath,draftBranch,graphicPath,graphicPublicPath} from './core.js';
test('drafts cannot accidentally publish',()=>{
 const a=makeDraft({title:'Hello',slug:'hello-world',excerpt:'Summary',body:'Actual notes'});
 assert.equal(a.draft,true);assert.equal(a.publishToLinkedIn,false);assert.equal(a.source,'manual');
 assert.equal(draftBranch('hello-world'),'ai-content/hello-world');
 assert.equal(imagePath('hello-world'),'media/uploads/ai-hello-world.webp');
});
test('slug cannot escape staging area',()=>{
 for(const slug of ['../main','Foo','hello/world','', 'a--b'])assert.throws(()=>assertSlug(slug));
});
test('graphics escape injected text and obey sizes',()=>{
 const svg=brandedSvg({title:'Building <things>',subtitle:'Work & learning',format:'landscape'});
 assert(svg.includes('Building &lt;things&gt;'));assert(svg.includes('Work &amp; learning'));
 assert(svg.includes('width="1200" height="627"'));
 assert(!svg.includes('<things>'));
});
test('invalid input is rejected',()=>{
 assert.throws(()=>makeDraft({title:'',slug:'ok',excerpt:'Summary',body:'Yes'}));
 assert.throws(()=>brandedSvg({title:'x '.repeat(100),subtitle:'ok'}));
});

 test('generated graphic paths are restricted to staged slugs',()=>{assert.equal(graphicPath('hello-world'),'media/uploads/ai-hello-world.svg');assert.equal(graphicPublicPath('hello-world'),'/uploads/ai-hello-world.svg');assert.throws(()=>graphicPath('../bad'));});
