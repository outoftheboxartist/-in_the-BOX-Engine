import {test} from 'node:test'
import assert from 'node:assert/strict'
import {makePhotoMaskProject} from '../web/halftone-studio/photo-mask.mjs'
import {mergePhotoSession,sessionFromSvg,sessionZoneId} from '../web/halftone-studio/import-session.mjs'
const front='data:image/png;base64,AA==',region=(key,frames=3)=>({key,d:'M 5 5 L 15 5 L 15 15 L 5 15 Z',pitch:4,opening:.6,angle:45,frames})
const create=(regions,session='session-test')=>makePhotoMaskProject({front,options:{width:80,height:100},photoRegions:regions,name:'Trace',importSession:session})
test('accepted import has stable zone keys and preserves existing sources across a new preview',()=>{
 const first=create([region('a1-1'),region('a1-2')]),id=sessionZoneId('a1-1')
 assert.equal(sessionFromSvg(first.svgContent),'session-test')
 first.projectName='User renamed it';first.settings[id].sourceId='motion-sample';first.settings[id].selectedFrameIndices=[0,2,4];first.settings[id].zoneName='My motion';first.frameSources['motion-sample']={frames:['a','b','c','d','e']}
 const next=create([region('a1-1',5),region('new',2)]),m=mergePhotoSession(next,first)
 assert.equal(m.settings[id].sourceId,'motion-sample');assert.equal(m.settings[id].selectedFrameIndices.length,5)
 assert.equal(m.projectName,'User renamed it');assert.equal(m.settings[id].zoneName,'My motion');assert.equal(m.settings[id].frameCount,5)
 assert.equal(m.settings[sessionZoneId('new')].sourceId,null);assert(!m.settings[sessionZoneId('a1-2')])
 assert(m.frameSources['motion-sample'])
})
test('different import session does not merge unrelated saved artwork',()=>{
 const first=create([region('same')]),second=create([region('same')],'session-other')
 assert.equal(mergePhotoSession(second,first),second)
})
