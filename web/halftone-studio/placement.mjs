import {hold,freeRow,match} from './free.mjs?v=116'
// Keep media selection separate from the number of physical slots.
export function slots(row){
  const original=Number(row.zoneName?.match(/·\s*[+−-](\d+)$/)?.[1]||row.notes?.match(/(\d+) optical slots/)?.[1])
  return Math.min(32,Math.max(2,Math.round(row.frameCount>1?row.frameCount:original||2)))
}
export function fit(row,src){
  return match({...row,trimRange:null,trimPoses:null},src,row.manualSlots,row.matchedSlots)
}
export function repair(project){
  if(!project.svgContent?.includes('data-inthebox-halftone-zones'))return project.settings
  const rows={...project.settings}
  for(const [id,r] of Object.entries(rows)){
    const src=project.frameSources?.[r.sourceId]
    if(id.startsWith('halftone-')&&src?.frames.length>1&&!r.manualSlots&&(r.frameCount===1||r.isStatic&&r.selectedFrameIndices?.length===1)){
      const measured=project.svgContent.match(new RegExp('data-zone-id="'+id.replace(/[^a-z0-9-]/gi,'')+'"[^>]*data-halftone-count="(\\d+)"'))
      rows[id]=fit({...r,frameCount:Number(measured?.[1])||slots(r)},src)
    }
  }
  return rows
}
export function placement(b,src,row){
  const t=row.frameTransform||{},scale=t.scale??1,angle=t.rotationDeg||0
  const ratio=src.width/src.height||1,w=Math.max(b.width,b.height*ratio)*scale,h=w/ratio
  const x=b.x+b.width/2+(t.offsetXMm||0),y=b.y+b.height/2+(t.offsetYMm||0)
  const a=angle*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a))
  const outside=Math.abs(x-b.x-b.width/2)*2+w*c+h*s>b.width+.01||Math.abs(y-b.y-b.height/2)*2+h*c+w*s>b.height+.01
  return {x,y,w,h,angle,outside}
}
export function rear(svg,rows,sources,selected,opacity,hidden,solo,change,select,pan,phase,armed,setArmed){
  if(svg.__moving)return
  svg.querySelectorAll('[data-placement-ui]').forEach(el=>el.remove())
  const plate=svg.querySelector('image[data-inthebox-mask-art]')
  if(!plate)return
  plate.style.opacity=opacity==null?'1':String(opacity/100)
  if(opacity==null)return
  const add=(parent,name,attrs)=>{
    const el=document.createElementNS(svg.namespaceURI,name)
    for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v)
    parent.append(el);return el
  }
  const layer=add(svg,'g',{'data-placement-ui':'','pointer-events':'none'})
  svg.insertBefore(layer,plate)
  const tools=add(svg,'g',{'data-placement-ui':'','pointer-events':'none'})
  const px=1/(Math.hypot(svg.getScreenCTM()?.a,svg.getScreenCTM()?.b)||1)
  for(const rect of svg.querySelectorAll('[data-halftone-zone]')){
    const id=rect.getAttribute('data-zone-id'),r=rows[id],src=sources[r?.sourceId]
    if(!src?.frames?.length||r.muted||hidden[id]||solo&&solo!==id)continue
    const b=rect.getBBox(),v=placement(b,src,r),{w,h,x,y,angle}=v
    const group=add(layer,'g',{})
    if(!r.allowSpill&&!(armed&&id===selected)){
      const clip=add(group,'clipPath',{id:'crop-'+id})
      if(rect.hasAttribute('d'))add(clip,'path',{d:rect.getAttribute('d'),'clip-rule':'evenodd'})
      else add(clip,'rect',{x:b.x,y:b.y,width:b.width,height:b.height})
      group.setAttribute('clip-path','url(#crop-'+id+')')
    }
    const index=r.selectedFrameIndices?.[phase%r.frameCount]??0
    const photo=add(group,'image',{href:src.frames[index]||src.frames[0],x:-w/2,y:-h/2,width:w,height:h,opacity:r.frameTransform?.opacity??1,preserveAspectRatio:'none'})
    const active=id===selected
    if(active&&armed)layer.append(group)
    const gizmo=add(tools,'g',{})
    const transform=(cx,cy,deg)=>[photo,gizmo].forEach(node=>node.setAttribute('transform','translate('+cx+' '+cy+') rotate('+deg+')'))
    transform(x,y,angle)
    const border=add(gizmo,'rect',{x:-w/2,y:-h/2,width:w,height:h,fill:'transparent',stroke:active?'#00f0ff':'#fff','stroke-width':px*(active?2:1),'stroke-dasharray':active?'none':3*px})
    if(pan)continue
    function drag(node,mode){
      node.style.cssText='pointer-events:all;touch-action:none;cursor:'+(mode==='move'?'move':'grab')
      node.onpointerdown=ev=>{
        ev.preventDefault();ev.stopPropagation()
        if(!active){select(id);return}
        const inverse=svg.getScreenCTM().inverse(),point=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(inverse),start=point(ev)
        const theta=p=>Math.atan2(p.y-y,p.x-x)*180/Math.PI
        let next=null
        const move=e=>{
          if(e.pointerId!==ev.pointerId)return
          const p=point(e),dx=mode==='move'?p.x-start.x:0,dy=mode==='move'?p.y-start.y:0
          const deg=mode==='turn'?Math.round(angle+theta(p)-theta(start)):angle
          transform(x+dx,y+dy,deg)
          next={...r,frameTransform:{...r.frameTransform,offsetXMm:(r.frameTransform?.offsetXMm||0)+dx,offsetYMm:(r.frameTransform?.offsetYMm||0)+dy,rotationDeg:((deg%360)+360)%360}}
        }
        const end=e=>{
          if(e.pointerId!==ev.pointerId)return
          window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',end);window.removeEventListener('pointercancel',end)
          if(next&&e.type==='pointerup')change(next);else transform(x,y,angle)
        }
        window.addEventListener('pointermove',move);window.addEventListener('pointerup',end);window.addEventListener('pointercancel',end)
      }
    }
    if(!active){
      border.style.pointerEvents='none'
      border.onpointerdown=e=>{e.stopPropagation();e.preventDefault();select(id)}
      continue
    }
    svg.append(tools)
    border.style.pointerEvents='none'
    const reach=Math.max(h/2+14*px,36*px)
    add(gizmo,'line',{x1:0,y1:0,x2:0,y2:-reach,stroke:'#fff','stroke-width':px})
    for(const [cy,color,mode] of [[0,'#00f0ff','move'],[-reach,'#ff65af','turn']]){
      add(gizmo,'circle',{cx:0,cy,r:8*px,fill:color,stroke:'#101018','stroke-width':2*px})
      const handle=add(gizmo,'circle',{cx:0,cy,r:22*px,fill:'transparent'})
      if(mode==='turn')drag(handle,mode)
      else hold(handle,svg,photo,group,border,gizmo,v,p=>{
        const boxes=Array.from(svg.querySelectorAll('[data-halftone-zone]'),el=>{
          const {x,y,width,height}=el.getBBox()
          return {x,y,width,height,contains:(a,b)=>el.isPointInFill(new DOMPoint(a,b)),id:el.getAttribute('data-zone-id')}
        })
        change(freeRow(r,src,boxes,rows,p.x,p.y,p.w))
      },armed,setArmed)
      if(mode==='move'&&armed){
        border.style.cssText='pointer-events:all;touch-action:none;cursor:move;user-select:none'
        border.onpointerdown=handle.onpointerdown
        border.oncontextmenu=handle.oncontextmenu
        tools.append(gizmo)
      }
    }
  }
}
