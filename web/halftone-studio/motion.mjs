import {match,measured} from './free.mjs?v=72'
export function sample(start,end,count){
  return Array.from({length:count},(_,i)=>Math.round(start+(end-start)*i/Math.max(1,count-1)))
}
export function detach(row){
  return {...row,frameCount:measured(row),manualSlots:0,matchedSlots:null,freePlacement:false,trimRange:null,trimPoses:null,windowWidth:row.originalAperture||row.windowWidth,sourceId:null,selectedFrameIndices:undefined,isStatic:true,muted:false,allowSpill:false,frameTransform:undefined}
}
export function move(rows,id,to){
  if(!rows[to]||rows[to].sourceId||!rows[id]?.sourceId)return rows
  const r=rows[id],d=rows[to],indices=r.selectedFrameIndices
  return {...rows,[id]:detach(r),[to]:{...d,isStatic:false,sourceId:r.sourceId,muted:false,allowSpill:false,
    frameTransform:{...r.frameTransform,offsetXMm:0,offsetYMm:0},lockToCommonAnchor:false,
    selectedFrameIndices:indices?.length?sample(0,indices.length-1,d.frameCount).map(i=>indices[i]):undefined}}
}
export function motionList({react,rows,sources,update,focus,remove}){
  const h=react.createElement,ref=react.useRef(null)
  const zones=Object.values(rows).filter(r=>r.zoneId.startsWith('halftone-'))
  const active=zones.filter(r=>sources[r.sourceId]?.frames?.length)
  const button=(label,click,accent=false)=>h('button',{type:'button',onClick:click,style:{background:accent?'#00edff':'#211d29',color:accent?'black':'#ff8bc1',padding:'8px',border:'1px solid #44404e',borderRadius:4,fontWeight:700}},label)
  const pick=(label,value,items,change)=>h('label',{style:{display:'grid',gap:4}},label,h('select',{value,onChange:e=>change(e.target.value),style:{background:'#211d29',color:'white',padding:8,border:'1px solid #474150',minWidth:0}},items.map(([v,l])=>h('option',{key:v,value:v},l))))
  const range=(from,to)=>Array.from({length:to-from+1},(_,i)=>[from+i,from+i])
  return h(react.Fragment,null,button('Motion ('+active.length+')',()=>ref.current.showModal()),h('dialog',{ref,style:{margin:'auto',width:'min(94vw,440px)',maxHeight:'80dvh',overflowY:'auto',background:'#100f16',border:'1px solid #504657',color:'white',font:'13px monospace',padding:16,borderRadius:8},onKeyDown:e=>e.stopPropagation()},
    h('header',{style:{display:'flex',justifyContent:'space-between',alignItems:'center'}},h('strong',{style:{color:'#00edff'}},'Motion · '+active.length),button('Done',()=>ref.current.close())),
    h('p',{style:{margin:'12px 0',lineHeight:1.5}},active.length?'Start and length trim the source. Poses repeat as needed to fill the measured slots.':'Select a zone and add a GIF or draw frames to see them here.'),
    ...active.map(r=>{
      const id=r.zoneId,src=sources[r.sourceId],n=src.frames.length
      const idx=r.selectedFrameIndices?.length?r.selectedFrameIndices:sample(0,n-1,r.frameCount)
      const a=idx[0],b=Math.max(a,idx.at(-1)),k=new Set(idx).size
      const trim=(start,end,poses)=>{
        const list=sample(start,end,Math.min(poses,end-start+1,r.frameCount))
        update({...rows,[id]:{...r,trimRange:[start,end],trimPoses:poses,selectedFrameIndices:sample(0,list.length-1,r.frameCount).map(i=>list[i])}})
      }
      const go=target=>{ref.current.close();focus(target)}
      return h('section',{key:id,style:{display:'grid',gap:10,padding:'14px 0',borderTop:'1px solid #40384a'}},
        h('div',{style:{display:'flex',gap:10,alignItems:'center'}},h('img',{src:src.frames[a],alt:'',width:46,height:52,style:{objectFit:'contain',height:52}}),h('div',{style:{overflowWrap:'anywhere'}},h('strong',null,src.name),h('div',{style:{color:'#ff78b9',marginTop:5}},(src.kind==='gif'?'GIF':src.id.startsWith('zone-ink-')?'Drawing':'Images')+' · '+n+' frames · '+r.zoneName))),
        h('div',{style:{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:8}},
          pick('Start',a+1,range(1,n),v=>trim(v-1,Math.min(n-1,v-1+b-a),r.frameCount)),
          pick('Length',b-a+1,range(1,n-a),v=>trim(a,a+Number(v)-1,r.frameCount)),
          pick('Poses',k,range(1,Math.min(r.frameCount,b-a+1)),v=>trim(a,b,+v))),
        pick('Grid frames',r.manualSlots||0,[[0,'Auto · '+(r.matchedSlots||measured(r))],...range(1,32)],v=>update({...rows,[id]:match(r,src,+v,r.matchedSlots)})),
        pick('Move to zone',id,zones.filter(z=>!z.sourceId||z===r).map(z=>[z.zoneId,z.zoneName]),to=>{if(id!==to){const next=move(rows,id,to);next[to]=match({...next[to],trimRange:r.trimRange,trimPoses:r.trimPoses},src,r.manualSlots);update(next)}go(to)}),
        h('div',{style:{display:'flex',justifyContent:'space-between'}},button('Select & position',()=>go(id),true),button('Remove',()=>remove(id))))
    })))
}
