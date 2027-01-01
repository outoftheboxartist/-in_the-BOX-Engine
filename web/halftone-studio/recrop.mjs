// The crop is the inverse of the shared camera, not a screenshot.
// It preserves the physical document dimensions and maps every retained
// contour through the same affine transform before clipping to the sheet.
import * as pc from '../motion-lab/polygon-clipping.js'
import {polygonsFromPath} from './directional.mjs?v=95'
const clip=()=>globalThis.polygonClipping||pc.default
const fmt=v=>String(+v.toFixed(5))
export function cropTransform(view,backingWidth,backingHeight,documentWidth,documentHeight){
 const z=view.zoom
 if(![z,backingWidth,backingHeight,documentWidth,documentHeight].every(v=>Number.isFinite(v)&&v>0))throw Error('Invalid crop geometry.')
 return {scale:z,tx:((1-z)/2+view.panX/backingWidth)*documentWidth,ty:((1-z)/2+view.panY/backingHeight)*documentHeight,width:documentWidth,height:documentHeight}
}
export function mapCropPoint(p,t){return [p[0]*t.scale+t.tx,p[1]*t.scale+t.ty]}
export function cropRegion(region,t){
 const poly=polygonsFromPath(region.d).map(p=>p.map(r=>r.map(v=>mapCropPoint(v,t))))
 if(!poly.length)return null
 const sheet=[[[0,0],[t.width,0],[t.width,t.height],[0,t.height],[0,0]]]
 const cut=clip().intersection(poly,sheet)
 if(!cut.length)return null
 const d=cut.flatMap(p=>p.map(r=>r.slice(0,-1).map(([x,y],i)=>(i?'L ':'M ')+fmt(x)+' '+fmt(y)).join(' ')+' Z')).join(' ')
 if(!d)return null
 const anchor=region.anchor?mapCropPoint(region.anchor,t):undefined
 const traceSeed=region.traceSeed?mapCropPoint(region.traceSeed,t):undefined;const inside=traceSeed&&traceSeed[0]>=0&&traceSeed[0]<=t.width&&traceSeed[1]>=0&&traceSeed[1]<=t.height;return {...region,d,anchor,traceSeed:inside?traceSeed:undefined,partition:null}
}
export function cropRegions(regions,t){return regions.map(z=>cropRegion(z,t)).filter(Boolean)}
export function paintCroppedImage(ctx,original,box,t,background='#08090c'){
 const {width,height}=ctx.canvas
 ctx.save()
 ctx.resetTransform()
 ctx.fillStyle=background;ctx.fillRect(0,0,width,height)
 ctx.translate(t.tx/t.width*width,t.ty/t.height*height)
 ctx.scale(t.scale,t.scale)
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high'
 ctx.drawImage(original,box.x,box.y,box.width,box.height)
 ctx.restore()
}
