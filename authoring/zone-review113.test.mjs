import test from 'node:test'
import assert from 'node:assert/strict'
import {makeHalftoneProject,nearestHalftone} from '../web/halftone-studio/project.mjs'
import {regionReadiness,reviewMetadata,decodeReview,encodeReview,paintReviewOverlay} from '../web/halftone-studio/zone-review.mjs'
const o={width:80,height:20,pitch:2,angle:90}
const zone=(i,frames,extra={})=>({id:'halftone-region-'+i,d:'M '+(i*10)+' 0L '+(i*10+10)+' 0L '+(i*10+10)+' 20L '+(i*10)+' 20Z',frames,count:40,polarity:'normal',gap80:.3,bar80:1.7,cx:i*10+5,cy:10,...extra})
test('sub-capacity or excluded optics are explicitly mapped, not offered animation slots',()=>{
 const z=[zone(1,3),zone(2,1),zone(3,0),zone(4,4),zone(5,2,{gap80:0}),zone(6,3,{count:0})],excluded=new Set(['halftone-region-4'])
 const info=reviewMetadata(z,o,excluded)
 assert.deepEqual(info.ready,['halftone-region-1'])
 assert.deepEqual(info.regions.map(r=>[r.reason,r.frames]),[['capacity',1],['capacity',0],['excluded',4],['opening',2],['unsampled',null]])
 assert.deepEqual(decodeReview(encodeReview(info)),info)
 assert.equal(regionReadiness(z[1],o,excluded).ready,false)
})
test('review data leaves fabrication path and actual animation row IDs unaltered',()=>{
 const z=[zone(1,3),zone(2,1),zone(3,4),zone(4,0)]
 const args={options:o,zones:z,front:'data:image/png;base64,AA==',ink:'M 0 0L 0 1L 1 1Z'}
 const p=makeHalftoneProject(args),r=decodeReview(p.svgContent.match(/data-hf-review="([^"]+)"/)[1])
 assert.deepEqual(p.zones.map(x=>x.id),['halftone-region-1','halftone-region-2'])
 assert.equal(r.regions.length,2)
 assert.equal(p.svgContent.match(/data-hf-ink="([^"]+)"/)[1],'80|20|'+args.ink)
 assert.equal((p.svgContent.match(/data-zone-id=/g)||[]).length,2)
 assert(!p.svgContent.includes('data-hf-review-overlay'))
})
test('clicks in missing coverage cannot silently choose a neighboring zone',()=>{
 globalThis.DOMPoint=class {constructor(x,y){this.x=x;this.y=y}}
 const rect=(x1,x2,id)=>({tagName:'path',isPointInFill:p=>p.x>=x1&&p.x<x2,getAttribute:()=>id})
 const svg={viewBox:{baseVal:{x:0,y:0,width:30,height:20}},querySelectorAll:()=>[rect(0,10,'a'),rect(20,30,'b')]}
 assert.equal(nearestHalftone(svg,5,6),'a')
 assert.equal(nearestHalftone(svg,15,6),null)
 assert.equal(nearestHalftone(svg,25,6),'b')
})
test('legacy diagnostic is a display-only mask and new exact regions get gray paths',()=>{
 class El {
   constructor(tag,attrs={}){this.tagName=tag;this.attrs=attrs;this.children=[]}
   setAttribute(k,v){this.attrs[k]=v}
   getAttribute(k){return this.attrs[k]??null}
   hasAttribute(k){return k in this.attrs}
   append(...nodes){this.children.push(...nodes)}
   prepend(...nodes){this.children.unshift(...nodes)}
 }
 const active=new El('path',{'data-hf-region-id':'halftone-region-1',d:zone(1,3).d}),svg=new El('svg')
 svg.viewBox={baseVal:{x:0,y:0,width:80,height:20}};svg.ownerDocument={createElementNS:(_,tag)=>new El(tag)}
 svg.querySelectorAll=()=>[active]
 const labels=new El('g');paintReviewOverlay(svg,labels,[],1)
 assert.equal(labels.children[0].children[0].tagName,'defs')
 assert.equal(labels.children[0].attrs['pointer-events'],'none')
 assert(!svg.hasAttribute('data-hf-review'))
 svg.setAttribute('data-hf-review',encodeReview(reviewMetadata([zone(1,3),zone(2,1)],o)))
 const labels2=new El('g');paintReviewOverlay(svg,labels2,[],1)
 assert.equal(labels2.children[0].children[0].tagName,'path')
 assert.equal(labels2.children[0].children[1].textContent,'1 slot')
})
