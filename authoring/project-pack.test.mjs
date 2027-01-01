import test from 'node:test';
import assert from 'node:assert/strict';
import {compactFormat,packProject,unpackProject} from '../web/workbench-live/project-pack.mjs';
const A='data:image/png;base64,'+'A'.repeat(4000),B='data:image/png;base64,'+'B'.repeat(3600);
const input={schemaVersion:'2.0',projectName:'test',svgContent:'<svg />',settings:{window:{frameCount:4,sourceId:'one',selectedFrameIndices:[2,0,1,2]}},
 frameSources:{one:{id:'one',frames:[A,B,A],frameDelaysMs:[60,150,100]},two:{id:'two',frames:[A,B],createdAt:'untouched'},unused:{id:'unused',frames:[]}},
 viewerPaths:[{id:'walk',waypoints:[{xMm:5,yMm:40},{xMm:44,yMm:0}]}],printSpec:{plateGapMm:9},walkaroundStudio:{marks:[{id:'home'}],ink:[]},metadata:{extra:true}};
test('compact JSON keeps distinct source IDs, every pose, timing and all metadata',()=>{
 const packed=packProject(input), json=JSON.stringify(packed);
 assert.equal(packed.format,compactFormat);
 assert.deepEqual(packed.project.frameSources.one.frames,[0,1,0]);
 assert.deepEqual(unpackProject(JSON.parse(json)),input);
 assert.ok(json.length<JSON.stringify(input).length*.6);
});
test('plain older projects open unchanged, and compact adds no size for unique arrays',()=>{
 const raw={frameSources:{one:{frames:[A,B]}}};
 assert.equal(unpackProject(raw),raw);
 assert.equal(packProject(raw),raw);
});
test('bad references are rejected instead of silently losing frames',()=>{
 const p=packProject(input);
 p.project.frameSources.one.frames[1]=20;
 assert.throws(()=>unpackProject(p),/image reference/);
 assert.throws(()=>unpackProject({format:compactFormat,project:input,assets:['https://invalid']}),/Invalid compact/);
});
