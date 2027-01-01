import * as pc from '../motion-lab/polygon-clipping.js'
import {makeLineBands,fitFrames} from './math.mjs?v=95'
import {measureRegion,polygonsFromPath,ringsFromPath,direction} from './directional.mjs?v=95'
import {imageBox} from './regions.mjs'
import {rasterTone} from './halftone-preview.mjs'
import {currentSource} from './current-source.mjs?v=102'
const cp=()=>globalThis.polygonClipping||pc.default
const fmt=x=>String(+x.toFixed(5))
const extent=r=>({x:Math.min(...r.map(p=>p[0])),y:Math.min(...r.map(p=>p[1])),X:Math.max(...r.map(p=>p[0])),Y:Math.max(...r.map(p=>p[1]))})
const overlaps=(a,b)=>a.x<b.X&&a.X>b.x&&a.y<b.Y&&a.Y>b.y
const pathOf=polys=>polys.flatMap(poly=>poly.map(r=>'M'+r.slice(0,-1).map(([x,y])=>fmt(x)+' '+fmt(y)).join('L')+'Z')).join('')
export function patchInk(ink,shapeD,bands,W,H,mode){
 const shape=polygonsFromPath(shapeD),bounds=extent(ringsFromPath(shapeD).flat()),box=[[[0,0],[W,0],[W,H],[0,H],[0,0]]],out=[];
 if(!shape.length)throw Error('The selected region has no closed boundary.');
 for(const m of ink.matchAll(/M[^Z]+Z/g)){
  const ring=ringsFromPath(m[0])[0];if(!ring)continue;
  if(!overlaps(extent(ring),bounds)){out.push(m[0]);continue}
  const remaining=cp().difference([ring],shape);if(remaining.length)out.push(pathOf(remaining))
 }
 for(const ring of mode==='inverse'?bands.gaps:bands.bars)if(overlaps(extent(ring),bounds)){
  const clipped=cp().intersection([ring],shape,box);if(clipped.length)out.push(pathOf(clipped))
 }
 return out.join('')
}
export function canRotateRegion(project,id){
 const src=currentSource(project);return !!(src?.halftone&&src.hasRawHalftone&&src.halftoneSettings&&project.svgContent.includes('data-hf-ink=')&&id?.startsWith('halftone-'))
}
export async function rotateRegion(project,id,lineAngle){
 const source=currentSource(project),row=project.settings[id]
 if(!canRotateRegion(project,id)||!row)throw Error('Original halftone source unavailable.')
 const doc=new DOMParser().parseFromString(project.svgContent,'image/svg+xml'),root=doc.documentElement,zone=[...root.querySelectorAll('[data-zone-id]')].find(v=>v.getAttribute('data-zone-id')===id);
 const d=zone?.getAttribute('d'),raw=zone?.getAttribute('data-hf-region-id');if(!d||!raw)throw Error('This region has no stored contour.')
 const stamp=root.getAttribute('data-hf-ink').split('|'),W=+stamp[0],H=+stamp[1],ink=stamp[2],s=source.halftoneSettings,controls=s.controls||{},pitch=+row.slitPitchMm;
 if(!ink||![W,H,pitch].every(v=>Number.isFinite(v)&&v>0))throw Error('The stored cut is incomplete.')
 const a=direction(lineAngle),prior=direction((row.revealDirection?.angle||0)+90);if(a===prior)return null;
 const opts={width:W,height:H,pitch,angle:a,min:Math.min(pitch*.45,Number(controls.min??.18)),contrast:Number(controls.contrast??1),gamma:Number(controls.gamma??1),invert:!!s.invert,guard:Number(controls.guard??.10),fill:!!s.fill,zoom:Number(controls.zoom??100),panX:Number(controls.panX??0),panY:Number(controls.panY??0),outputMode:s.outputMode==='inverse'?'inverse':'normal'};
 const im=new Image();im.src=source.photo;await im.decode();
 const c=document.createElement('canvas'),scale=780/Math.max(W,H);c.width=Math.round(W*scale);c.height=Math.round(H*scale);
 const ctx=c.getContext('2d',{willReadFrequently:true}),b=imageBox(c.width,c.height,im.naturalWidth,im.naturalHeight,opts);
 ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(im,b.x,b.y,b.width,b.height);
 const tone=rasterTone(ctx.getImageData(0,0,c.width,c.height).data,c.width,c.height,opts),bands=makeLineBands(opts,tone);
 const z=measureRegion({d,cx:Number(zone.getAttribute('data-label-x')),cy:Number(zone.getAttribute('data-label-y'))},opts,bands,a);
 const polarity=zone.getAttribute('data-halftone-polarity')||z.polarity,opening=polarity==='inverse'?z.bar80:z.gap80;
 const capacity=fitFrames(pitch,opening,opts.guard);if(capacity<1)throw Error('No clear optical slot at this angle. The existing cut has not changed. Try another angle or adjust pitch in Create.');const count=Math.min(row.frameCount,capacity);
 const changed=patchInk(ink,d,bands,W,H,opts.outputMode);
 if(!changed)throw Error('The new angle produced no usable cut.')
 const p=document.createElement('canvas'),r=1800/Math.max(W,H);p.width=Math.round(W*r);p.height=Math.round(H*r);const g=p.getContext('2d');
 g.fillStyle='#fff';g.fillRect(0,0,p.width,p.height);g.scale(p.width/W,p.height/H);g.fillStyle='#000';g.fill(new Path2D(changed),'evenodd');
 root.setAttribute('data-hf-ink',W+'|'+H+'|'+changed);
 const overrides=new Map(s.overrides||[]);if(a===Number(controls.angle??90))overrides.delete(raw);else overrides.set(raw,a);
 root.setAttribute('data-hf-settings',encodeURIComponent(JSON.stringify({...s,overrides:[...overrides]})).replace(/'/g,'%27'));
 root.querySelector('image[data-inthebox-mask-art]')?.setAttribute('href',p.toDataURL('image/png'));
 zone.setAttribute('data-halftone-count',String(capacity));
 const reveal=(a+270)%360,rad=reveal*Math.PI/180,indices=row.selectedFrameIndices;
 const updated={...row,revealDirection:{angle:reveal,dx:Math.cos(rad),dy:Math.sin(rad)},frameCount:count,measuredSlots:capacity,matchedSlots:count,windowWidth:Math.min(Math.max(.05,opening),pitch/count*.9),isStatic:!!row.isStatic||count===1,selectedFrameIndices:indices?.length&&count!==row.frameCount?Array.from({length:count},(_,i)=>indices[Math.floor(i*indices.length/count)]):indices};
 return {svg:new XMLSerializer().serializeToString(root),row:updated,capacity,reduced:count<row.frameCount}
}
