// A double tap is two releases on the same region, close in space and time.
// Never count drags, pinches or clicks on controls.
export function doubleTap(previous,id,x,y,time=Date.now()){
 const next={id,x,y,time};
 return id&&previous?.id===id&&time-previous.time>=0&&time-previous.time<=350&&Math.hypot(x-previous.x,y-previous.y)<=32?{hit:true,next:null}:{hit:false,next:id?next:null}
}
export function opticalValues(row,change={}){
 const frames=Math.max(1,Math.min(32,Math.round(Number(change.frames??row.frameCount)||1)));
 const pitch=Math.max(.2,frames*.05,Math.min(200,Number(change.pitch??row.slitPitchMm)||1));
 const opening=Math.max(.05,Math.min(Number(change.opening??row.windowWidth)||.05,pitch/frames));
 const angle=((Number(change.angle??row.revealDirection?.angle)||0)%360+360)%360;
 return {frames,pitch,opening,angle}
}
export function QuickOptics({R,row,halftone,canRotate=true,onApply,onClose}){
 const h=R.createElement,[values,set]=R.useState(()=>opticalValues(row)),[busy,working]=R.useState(false),[error,fail]=R.useState(''),dialog=R.useRef(null);
 const initialLine=((values.angle+90)%180+180)%180;
 const angle=halftone?initialLine:values.angle;
 R.useEffect(()=>{dialog.current?.showModal();return()=>dialog.current?.close()},[]);
 const change=(k,v)=>{if(!Number.isFinite(v))return;set(old=>opticalValues(row,{...old,[k]:v}))};
 const setAngle=v=>change('angle',halftone?((v-90)%360+360)%360:v);
 function dial(e){const b=e.currentTarget.getBoundingClientRect();setAngle((Math.round(Math.atan2(e.clientY-b.top-b.height/2,e.clientX-b.left-b.width/2)*180/Math.PI)+360)%(halftone?180:360))}
 const field=(key,label,min,max,step)=>h('label',{className:'quick-opt-field'},h('span',null,label),h('input',{type:'range',min,max,step,value:values[key],onChange:e=>change(key,+e.target.value),'aria-label':label+' slider'}),h('input',{type:'number',min,max,step:key==='frames'?1:'any',value:+values[key].toFixed(3),onChange:e=>{if(e.target.value!=='')change(key,+e.target.value)},'aria-label':label,inputMode:'decimal'}));
 async function apply(e){e.preventDefault();if(busy||halftone&&!canRotate)return;working(true);fail('');try{await onApply(halftone?{lineAngle:angle}:values);onClose()}catch(err){fail(err.message||'Unable to update this region. Your artwork was kept.')}finally{working(false)}}
 return h('dialog',{className:'quick-opt-sheet',ref:dialog,'aria-label':'Segment settings',onCancel:e=>{e.preventDefault();if(!busy)onClose()},onClick:e=>{if(e.target===dialog.current&&!busy)onClose()}},
  h('form',{onSubmit:apply},h('header',null,h('div',null,h('small',null,halftone?'HALFTONE · LINE DIRECTION':'OPTICAL REGION'),h('strong',null,row.zoneName)),h('button',{type:'button',disabled:busy,onClick:onClose,'aria-label':'Close segment settings'},'×')),
  h('div',{className:'quick-opt-direction'},h('svg',{viewBox:'-42 -42 84 84',width:76,height:76,role:'img','aria-label':'Direction dial',onPointerDown:e=>{e.currentTarget.setPointerCapture(e.pointerId);dial(e)},onPointerMove:e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))dial(e)}},
   h('circle',{r:38,fill:'#102128',stroke:'#367883'}),h('path',{d:'M-36 0H36 M0 -36V36 M-25 -25L25 25 M-25 25L25 -25',stroke:'#254b53'}),h('path',{d:halftone?'M-30 0H30':'M-7 0H29L17 -10M29 0L17 10',transform:'rotate('+angle+')',fill:'none',stroke:'#00f0ff',strokeWidth:4,strokeLinecap:'round'})),
   h('label',null,halftone?'Line angle':'Reveal direction',h('input',{type:'range',min:0,max:halftone?179:359,step:1,value:angle,onChange:e=>setAngle(+e.target.value),'aria-label':halftone?'Line angle slider':'Reveal direction slider'})),
   h('input',{type:'number',min:0,max:halftone?179:359,step:1,value:Math.round(angle),onChange:e=>{if(e.target.value!=='')setAngle(+e.target.value)},'aria-label':halftone?'Line angle':'Reveal direction',inputMode:'numeric'})),
  halftone?h('p',{className:'quick-opt-note'},canRotate?'Only this region’s lines rotate. Physical pitch and other artwork stay in place.':'This older halftone has no saved tonal source or vector region. Reopen the original image in Line Halftone to change its cut safely.'):
   h('div',{className:'quick-opt-fields'},field('frames','Frame count',1,32,1),field('pitch','Slit pitch (mm)',.2,Math.max(25,values.pitch),.05),field('opening','Opening (mm)',.05,Math.max(.05,values.pitch/values.frames),.01)),
  error&&h('p',{role:'alert'},error),h('footer',null,h('button',{type:'button',disabled:busy,onClick:onClose},'Cancel'),h('button',{type:'submit',disabled:busy||halftone&&!canRotate},busy?'Updating…':'Apply'))))
}
