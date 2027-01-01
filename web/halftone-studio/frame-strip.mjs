export function editPose(row,source,slot,url,id){
 const frames=source.frames.slice(),indices=Array.from({length:row.frameCount},(_,i)=>row.selectedFrameIndices?.[i]??i%frames.length)
 const index=indices[slot]
 if(indices.some((v,i)=>i!==slot&&v===index))indices[slot]=frames.length
 frames[indices[slot]]=url
 return {source:{...source,id,frames},row:{...row,sourceId:id,isStatic:false,muted:false,selectedFrameIndices:indices}}
}
export function Strip({react:R,row,media,pose,select,change,save,stop,box,moving}){
 const h=R.createElement,[draw,open]=R.useState(false),[color,tint]=R.useState('#ffffff'),[width,size]=R.useState(5),[erase,rub]=R.useState(false)
 const [browse,show]=R.useState(false)
 const canvas=R.useRef(),pen=R.useRef(),history=R.useRef([]),[ready,loaded]=R.useState(false)
 const count=Math.max(1,row.frameCount||2),slot=pose%count
 const index=i=>row.selectedFrameIndices?.[i]??i%(media?.frames.length||1)
 const image=media?.frames[index(slot)]
 const ratio=box?.width/box?.height||1
 const w=media?.width||Math.max(1,Math.round(768*Math.min(1,ratio))),ht=media?.height||Math.max(1,Math.round(768*Math.min(1,1/ratio)))
 const button=(text,fn,on=false)=>h('button',{type:'button',onClick:fn,'aria-pressed':on,style:{height:34,padding:'0 9px',border:'1px solid '+(on?'#00edfa':'#34414a'),color:on?'#00edfa':'white',background:'#101b20',whiteSpace:'nowrap',touchAction:'manipulation'}},text)
 R.useLayoutEffect(()=>{
   const c=canvas.current;if(!c||!draw)return
   if(pen.current)return
   loaded(false)
   const ctx=c.getContext('2d')
   ctx.clearRect(0,0,w,ht)
   if(!image){loaded(true);return}
   const im=new Image()
   im.onload=()=>{ctx.drawImage(im,0,0,w,ht);loaded(true)}
   im.src=image
   return ()=>{im.onload=null}
 },[draw,slot,image,w,ht])
 R.useEffect(()=>{history.current=[]},[slot])
 function commit(url){
   const src=media||{name:'Frame drawing',kind:'procedural',width:w,height:ht,createdAt:new Date().toISOString(),frames:Array(count).fill(blank(w,ht))}
   save(row,src,slot,url)
 }
 function point(e){
   const b=canvas.current.getBoundingClientRect()
   return [(e.clientX-b.left)*w/b.width,(e.clientY-b.top)*ht/b.height]
 }
 function start(e){
   if(!ready||pen.current||e.button!==0)return
   const c=canvas.current;c.setPointerCapture(e.pointerId)
   const ctx=c.getContext('2d')
   ctx.globalCompositeOperation=erase?'destination-out':'source-over'
   ctx.strokeStyle=color;ctx.lineWidth=width*w/c.getBoundingClientRect().width;ctx.lineCap='round'
   pen.current={id:e.pointerId,p:point(e),before:c.toDataURL()}
   move(e)
 }
 function move(e){
   const stroke=pen.current;if(stroke?.id!==e.pointerId)return
   const ctx=canvas.current.getContext('2d'),p=point(e)
   ctx.beginPath();ctx.moveTo(...stroke.p);ctx.lineTo(p[0]+.001,p[1]);ctx.stroke();stroke.p=p
 }
 function end(e){
   const stroke=pen.current;if(stroke?.id!==e.pointerId)return
   pen.current=null
   const c=canvas.current;c.getContext('2d').globalCompositeOperation='source-over'
   if(e.type==='pointercancel'){commit(stroke.before);return}
   history.current.push(stroke.before);if(history.current.length>10)history.current.shift()
   commit(c.toDataURL())
 }
 const [copy,setCopy]=R.useState(null)
 R.useLayoutEffect(()=>{if(moving)open(false)},[moving])
 function download(){
   const im=new Image(),name='frame-'+(slot+1)+'.png'
   im.onload=()=>{
     const out=document.createElement('canvas')
     out.width=im.naturalWidth;out.height=im.naturalHeight
     out.getContext('2d').drawImage(im,0,0)
     out.toBlob(blob=>{
       if(!blob)return alert('Could not save frame')
       const a=document.createElement('a')
       a.download=name;a.href=URL.createObjectURL(blob);document.body.append(a);a.click();a.remove()
       setTimeout(()=>URL.revokeObjectURL(a.href),60000)
     },'image/png')
   }
   im.onerror=()=>alert('Could not load frame')
   im.src=image
 }
 const flex={display:'flex',gap:5,alignItems:'center',overflowX:'auto',maxWidth:'100%'}
 return h('div',{style:{flex:'1 0 100%',minWidth:0,width:'100%'}},
   h('div',{style:flex},button(draw?'Done':'Draw frame',()=>{stop();open(!draw)},draw),
   h('div',{style:flex},Array.from({length:count},(_,i)=>h('button',{key:i,type:'button','aria-label':'Frame '+(i+1),'aria-pressed':slot===i,onClick:()=>select(i),style:{flex:'0 0 48px',height:44,position:'relative',border:slot===i?'2px solid #00efff':'1px solid #415158',background:'#172127',touchAction:'manipulation'}},
   media?.frames[index(i)]&&h('img',{src:media.frames[index(i)],alt:'',style:{width:'100%',height:'100%',objectFit:'contain'}}),
   h('span',{style:{position:'absolute',bottom:0,left:0,padding:'1px 4px',color:'white',background:'#081014da'}},i+1))))),
   image&&h('div',{style:{...flex,marginTop:4}},button('Save PNG',download),button('Copy '+(slot+1),()=>setCopy({image,slot})),copy&&copy.slot!==slot&&button('Paste '+(copy.slot+1)+' → '+(slot+1),()=>{history.current.push(image);commit(copy.image);setCopy(null)})),
   media?.frames.length>count&&h('div',null,
    button('Source '+(index(slot)+1)+' / '+media.frames.length,()=>show(!browse),browse),
    browse&&h('div',{style:flex},media.frames.map((url,k)=>h('button',{key:k,type:'button','aria-label':'Use source '+(k+1)+' for frame '+(slot+1),style:{flex:'0 0 48px',color:'white',border:k===index(slot)?'2px solid cyan':'1px solid #345'},onClick:()=>{
     const indices=Array.from({length:count},(_,i)=>i===slot?k:index(i))
     history.current=[];change({...row,selectedFrameIndices:indices});show(false)
    }},h('img',{src:url,loading:'lazy',alt:'',style:{width:44,height:32,objectFit:'contain'}}),k+1)))),
   draw&&h('div',null,h('div',{style:{...flex,margin:'4px 0'}},'Frame '+(slot+1),
   h('input',{type:'color','aria-label':'Brush color',value:color,onChange:e=>{tint(e.target.value);rub(false)},style:{width:36,height:32,flexShrink:0}}),
   h('input',{type:'range','aria-label':'Brush size',min:1,max:32,value:width,onChange:e=>size(+e.target.value),style:{width:75,accentColor:'#00efff'}}),
   button('Erase',()=>rub(!erase),erase),button('Undo',()=>{if(ready&&history.current.length)commit(history.current.pop())})),
   h('canvas',{ref:canvas,width:w,height:ht,'aria-label':'Draw on frame '+(slot+1),onPointerDown:start,onPointerMove:move,onPointerUp:end,onPointerCancel:end,style:{display:'block',margin:'auto',width:'min(100%, '+(32*w/ht)+'dvh)',height:'auto',touchAction:'none',background:'#283338',outline:'1px solid #41636c',cursor:'crosshair'}})))
}
function blank(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c.toDataURL()}
