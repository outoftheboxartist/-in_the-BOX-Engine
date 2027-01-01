import {test} from 'node:test'
import assert from 'node:assert/strict'
import {makePhotoMaskProject} from '../web/halftone-studio/photo-mask.mjs'
import {makeHalftoneProject} from '../web/halftone-studio/project.mjs'
import {currentSource} from '../web/halftone-studio/current-source.mjs'
import {mergePhotoSession} from '../web/halftone-studio/import-session.mjs'
const front='data:image/png;base64,AA==',d='M 5 5 L 15 5 L 15 15 L 5 15 Z',region={key:'cat-eye',d,pitch:3.6,opening:.7,angle:137,frames:4,color:'#fe1000',traceConfig:{tolerance:23,detail:91,smoothing:12,noise:4},traceSeed:[8,9],anchor:[10,10]}
test('reopen accepted photo with registered source, exact zone identity and region-specific controls',()=>{
 const project=makePhotoMaskProject({options:{width:190.5,height:241.3},name:'Glitch Cat',front,photoRegions:[region],importSession:'cat'})
 const source=currentSource(project)
 assert.equal(source.photo,front);assert.equal(source.name,'Glitch Cat');assert.equal(source.session,'cat');assert.equal(source.safePhoto,true);assert.equal(source.restored[0].id,'cat-eye');assert.equal(source.restored[0].angle,137);assert.equal(source.restored[0].frames,4);assert.deepEqual(source.restored[0].traceConfig,region.traceConfig);assert.deepEqual(source.restored[0].traceSeed,[8,9])
})
test('legacy photo mask can be reopened with same ids and preserved source frames',()=>{
 const prev=makePhotoMaskProject({options:{width:190.5,height:241.3},name:'Old cat',front,photoRegions:[{...region,traceConfig:undefined}]})
 const {restored}=currentSource(prev);assert.equal(restored.length,1);assert.equal(restored[0].id,'1');assert.equal(restored[0].traceConfig.tolerance,12)
 prev.settings['photo-zone-1'].sourceId='eye';prev.frameSources.eye={frames:['a','b']};const fresh=makePhotoMaskProject({options:{width:190.5,height:241.3},name:'Cat',front,photoRegions:[{...region,key:'1'}],importSession:'new-session'})
 const merged=mergePhotoSession(fresh,prev,{allowLegacy:true});assert.equal(merged.projectName,prev.projectName);assert.equal(merged.settings['photo-zone-1'].sourceId,'eye')
})
test('halftone retains raw source and all directional settings for re-entry',()=>{
 const settings={controls:{pitch:3,angle:90},overrides:[['region-1',37]],outputMode:'inverse',fill:false}
 const p=makeHalftoneProject({options:{width:190.5,height:241.3,pitch:3,angle:90},front,sourceImage:'data:image/webp;base64,AAAA',halftoneSettings:settings,zones:[],name:'Cat tone'})
 const source=currentSource(p);assert.equal(source.halftone,true);assert.equal(source.hasRawHalftone,true);assert.equal(source.photo,'data:image/webp;base64,AAAA');assert.deepEqual(source.halftoneSettings,settings)
})
test('existing non-photo geometry is not silently converted into a photo mask',()=>{
 const p={svgContent:'<svg viewBox="0 0 10 10"><image data-inthebox-mask-art="true" href="'+front+'"/><rect id="square"/></svg>',zones:[{id:'square'}],printSpec:{widthMm:10,heightMm:10}}
 assert.equal(currentSource(p).safePhoto,false)
})
