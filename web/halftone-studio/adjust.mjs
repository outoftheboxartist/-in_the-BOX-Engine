export function adjust(row,x=0,y=0,turn=0,zoom=0){
 const t=row.frameTransform||{}
 const scale=t.scale??1
 return {...row,lockToCommonAnchor:false,frameTransform:{opacity:1,...t,
 offsetXMm:(t.offsetXMm||0)+x,offsetYMm:(t.offsetYMm||0)+y,
 rotationDeg:((t.rotationDeg||0)+turn+360)%360,
 scale:zoom?Math.max(.02,Math.min(20,scale*(1.1**zoom))):scale}}
}
export function Controls({react:R,row,change}){
 const h=R.createElement,[fine,set]=R.useState(false),step=fine?.1:1,deg=fine?1:5
 const t=row.frameTransform||{}
 function key(label,icon,...args){
  return h('button',{type:'button','aria-label':label,title:label,onClick:()=>change(adjust(row,...args)),style:{touchAction:'manipulation',height:44,minWidth:0,padding:0,fontSize:23,borderRadius:5,border:'1px solid #395058',background:'#101c22',color:args.length>2?'#ff80b7':'#00edff'}},icon)
 }
 return h('div',{style:{flex:'1 0 100%',display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(144px,1fr))',gap:5}},
 h('div',{style:{gridColumn:'1/-1',display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(42px,1fr))',gap:3}},
 key('Left','←',-step),key('Up','↑',0,-step),key('Down','↓',0,step),key('Right','→',step),
 key('Rotate left','↶',0,0,-deg),key('Rotate right','↷',0,0,deg),
 key('Shrink','−',0,0,0,fine?-.1:-1),key('Enlarge','+',0,0,0,fine?.1:1)),
 h('div',{style:{gridColumn:'1/-1',display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}},
 h('button',{type:'button','aria-pressed':fine,onClick:()=>set(!fine),style:{padding:7,color:fine?'#ff80b7':'#00edff',border:'1px solid currentColor'}},fine?'Fine · 0.1 mm':'Step · 1 mm'),
 h('output',null,'X '+(t.offsetXMm||0).toFixed(1)+'  Y '+(t.offsetYMm||0).toFixed(1)+' mm · '+Math.round(t.rotationDeg||0)+'° · Size '+((t.scale??1)*100).toFixed(1)+'%')))
}
