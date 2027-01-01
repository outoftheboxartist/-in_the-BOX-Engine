// Measured regions with insufficient optical clearance still belong to the
// artwork, and can use a two-frame trial with an overlap warning.
const pathPattern=/^[MLZ0-9. -]+$/;
const fmt=n=>String(+n.toFixed(5));
export function regionReadiness(z,o,excluded=new Set()){
  const opening=z.polarity==='normal'?z.gap80:z.bar80;
  const frames=Number.isFinite(z.frames)?Math.max(0,Math.floor(z.frames)):null;
  if(excluded.has(z.id))return {ready:false,reason:'excluded',frames};
  if(!z.count||frames===null)return {ready:false,reason:'unsampled',frames:null};
  if(!(Number.isFinite(opening)&&opening>0))return {ready:false,reason:'opening',frames};
  if(frames<2)return {ready:true,experimental:true,frames:2,measured:frames};
  return {ready:true,frames};
}
export function reviewMetadata(measurements,o,excluded=new Set()){
  const regions=[],ready=[];
  for(const z of measurements){
    const state=regionReadiness(z,o,excluded);
    if(state.ready){ready.push(z.id);continue}
    let d=z.d;
    const x=z.col*o.width/8,y=z.row*o.height/6,w=o.width/8,h=o.height/6;
    if(!d&&[x,y,w,h].every(Number.isFinite))d='M'+fmt(x)+' '+fmt(y)+'L'+fmt(x+w)+' '+fmt(y)+'L'+fmt(x+w)+' '+fmt(y+h)+'L'+fmt(x)+' '+fmt(y+h)+'Z';
    if(!d||!pathPattern.test(d))continue;
    const cx=Number.isFinite(z.cx)?z.cx:x+w/2,cy=Number.isFinite(z.cy)?z.cy:y+h/2;
    regions.push({id:String(z.id||''),d,cx:Number.isFinite(cx)?cx:null,cy:Number.isFinite(cy)?cy:null,reason:state.reason,frames:state.frames});
  }
  return {version:1,regions,ready};
}
export function encodeReview(metadata){return encodeURIComponent(JSON.stringify(metadata)).replace(/'/g,'%27')}
export function decodeReview(value){
  try{const data=JSON.parse(decodeURIComponent(value||''));
    return data?.version===1&&Array.isArray(data.regions)&&Array.isArray(data.ready)?data:null;
  }catch{return null}
}
export const reviewCaption=state=>state.reason==='excluded'?'Excluded · no animation':state.reason==='capacity'?'Not animation-ready · '+state.frames+' optical '+(state.frames===1?'slot':'slots')+'; needs 2 or more':state.reason==='opening'?'Not animation-ready · no valid opening':'Not animation-ready · not sampled';
export const reviewLabel=state=>state.reason==='excluded'?'×':state.reason==='capacity'?String(state.frames)+' slot'+(state.frames===1?'':'s'):'?';
export const REVIEW_LEGEND='Cyan + / pink −: measured animation slots. Gray: tap in See through to recover missing regions. Excluded areas stay off.';
let counter=0;
const node=(doc,tag,attributes={})=>{const el=doc.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attributes))el.setAttribute(k,String(v));return el};
// This is deliberately a transient screen guide, never part of the exported
// source or an animation row. Legacy projects retain their exact current cut.
// Their missing coverage is highlighted as unmapped, with no guessed capacity.
export function paintReviewOverlay(svg,labels,usedLabels=[],unit=1){
  const metadata=decodeReview(svg.getAttribute('data-hf-review'));
  const doc=svg.ownerDocument;
  const box=svg.viewBox.baseVal;
  const active=Array.from(svg.querySelectorAll('[data-halftone-zone]'));
  const group=node(doc,'g',{'data-hf-review-overlay':'true','pointer-events':'none','aria-hidden':'true'});
  const activeIds=new Set(active.map(z=>z.getAttribute('data-hf-region-id')));
  const complete=metadata&&metadata.ready.length===active.length&&metadata.ready.every(id=>activeIds.has(id));
  if(!complete){
    // Masking uses union-of-covered regions rather than XOR, so overlapping
    // old/user-created zones cannot be mistaken for a gap in coverage.
    const id='hf-review-mask-'+(++counter),bounds={x:box.x,y:box.y,width:box.width,height:box.height};
    const defs=node(doc,'defs'),mask=node(doc,'mask',{id,...bounds,maskUnits:'userSpaceOnUse',maskContentUnits:'userSpaceOnUse'});
    mask.append(node(doc,'rect',{...bounds,fill:'#fff'}));
    for(const shape of active){
      const path=shape.tagName.toLowerCase()==='path';
      const attrs=Object.fromEntries((path?['d','transform']:['x','y','width','height','rx','ry','transform']).filter(a=>shape.hasAttribute(a)).map(a=>[a,shape.getAttribute(a)]));
      mask.append(node(doc,path?'path':'rect',{...attrs,'fill-rule':'evenodd',fill:'#000'}));
    }
    defs.append(mask);group.append(defs,node(doc,'rect',{...bounds,fill:'#939eab','fill-opacity':'.15',mask:'url(#'+id+')'}));
  }
  for(const r of metadata?.regions||[]){
    if(!r?.d||!pathPattern.test(r.d)||activeIds.has(r.id))continue;
    const shape=node(doc,'path',{d:r.d,fill:'#939eab','fill-opacity':'.13','fill-rule':'evenodd',stroke:'#8895a4','stroke-opacity':'.9','stroke-width':unit*.08,'stroke-dasharray':unit*.36+' '+unit*.22});
    const title=node(doc,'title');title.textContent=reviewCaption(r);shape.append(title);group.append(shape);
    if(!Number.isFinite(r.cx)||!Number.isFinite(r.cy)||usedLabels.some(([x,y])=>Math.abs(r.cx-x)<unit*2.8&&Math.abs(r.cy-y)<unit*1.3))continue;
    usedLabels.push([r.cx,r.cy]);const label=node(doc,'text',{x:r.cx,y:r.cy,'dominant-baseline':'central','text-anchor':'middle','font-size':unit*.72,'font-family':'monospace','font-weight':'700',fill:'#c1c9d1',stroke:'#101018','stroke-width':unit*.08,'paint-order':'stroke'});label.textContent=reviewLabel(r);group.append(label);
  }
  labels.prepend(group);
}
