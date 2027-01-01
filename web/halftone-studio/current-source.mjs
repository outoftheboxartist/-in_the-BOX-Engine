// Recover the actual registered image and region settings from the open project,
// without needing to upload the source again. All data stays in the browser.
import {sessionFromSvg} from './import-session.mjs?v=100'
const imageURL=/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/
const attr=(tag,key)=>tag?.match(new RegExp('(?:^|\\s)'+key+'=(?:"([^"]*)"|\'([^\']*)\')'))?.slice(1).find(v=>v!==undefined)
const tags=(svg,name)=>[...String(svg||'').matchAll(new RegExp('<'+name+'\\b[^>]*>','g'))].map(m=>m[0])
const unescape=v=>String(v||'').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&')
const numbers=v=>v?String(v).trim().split(/[| ,]+/).map(Number):[]
const clamp=(v,min,max,fallback)=>Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback
export function currentSource(project){
 const svg=project?.svgContent||'',imgs=tags(svg,'image'),root=tags(svg,'svg')[0],halftone=attr(root,'data-inthebox-halftone-zones')==='true';
 const registered=imgs.find(i=>attr(i,'data-inthebox-mask-art')==='true'),raw=imgs.find(i=>attr(i,'data-hf-source-art')==='true');
 const photo=attr(raw||registered,'href');if(!imageURL.test(photo||''))return null
 const name=(project.projectName||'Current artwork').replace(/ · (Photo Mask|Halftone)$/,'')
 let halftoneSettings=null;try{halftoneSettings=JSON.parse(decodeURIComponent(attr(root,'data-hf-settings')||''))}catch{}
 const photoMask=attr(root,'data-inthebox-photo-mask')==='true'
 const [x,y,W,H]=numbers(attr(root,'viewBox')),width=project.printSpec?.widthMm||W,height=project.printSpec?.heightMm||H
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)return null
 const restored=[]
 if(photoMask){for(const node of tags(svg,'path')){
  const id=attr(node,'data-zone-id')||attr(node,'id'),d=unescape(attr(node,'d')),s=project.settings?.[id]
  if(!id?.startsWith('photo-zone-')||!s||!d||!/^[MLZ0-9. -]+$/.test(d))continue
  const config=numbers(attr(node,'data-trace-config')),seed=numbers(attr(node,'data-trace-seed')),color=attr(node,'data-trace-color'),anchor=numbers(attr(node,'data-trace-anchor'))
  restored.push({id:id.slice('photo-zone-'.length),d,angle:((s.revealDirection?.angle||0)+90)%360,pitch:s.slitPitchMm,opening:s.windowWidth,frames:s.frameCount,color:/^#[0-9a-f]{6}$/i.test(color||'')?color:'#141419',partition:null,traceConfig:{tolerance:clamp(config[0],1,70,12),detail:clamp(config[1],0,100,85),smoothing:clamp(config[2],0,100,20),noise:clamp(config[3],0,100,0)},traceSeed:seed.length===2&&seed.every(Number.isFinite)?seed:undefined,anchor:anchor.length===2&&anchor.every(Number.isFinite)?anchor:undefined})
 }}
 const safePhoto=photoMask&&restored.length===(project.zones||[]).length||!halftone&&!(project.zones||[]).length
 return {photo,name,width,height,photoMask,halftone,halftoneSettings,safePhoto,restored,session:sessionFromSvg(svg),hasRear:imgs.some(i=>attr(i,'data-editor-rear-art')==='true'),hasRawHalftone:!!raw}
}
// Restore the full registered original + editable art layers, not a fresh
// lossy PNG. Preserve the rear composite unless the user changes Copy front.
export function preserveRegisteredArt(fresh,previous,{keepRear=true}={}){
 if(typeof DOMParser==='undefined')return fresh
 const prior=new DOMParser().parseFromString(previous.svgContent,'image/svg+xml').documentElement
 const next=new DOMParser().parseFromString(fresh.svgContent,'image/svg+xml').documentElement
 const source=prior.querySelector('image[data-inthebox-mask-art]')
 if(source){const target=next.querySelector('image[data-inthebox-mask-art]');target?.replaceWith(next.ownerDocument.importNode(source,true))}
 if(keepRear){
  next.querySelectorAll('image[data-editor-rear-art]').forEach(n=>n.remove())
  for(const node of prior.querySelectorAll('image[data-editor-rear-art]'))next.prepend(next.ownerDocument.importNode(node,true))
 }
 for(const node of prior.querySelectorAll('image[data-editor-art-layer]'))if(keepRear||node.getAttribute('data-side')==='top')next.append(next.ownerDocument.importNode(node,true))
 const svg=new XMLSerializer().serializeToString(next);return {...fresh,svgContent:svg,originalSvgContent:svg}
}
