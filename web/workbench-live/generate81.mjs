import {defaults,dimensions,pose,paintMask,study,effects,evolve} from './motion81.mjs'
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})
function range(id,name,min,max,step=1){
 return '<label class="g-slider">'+name+'<output id="'+id+'Text"></output><input type="range" id="'+id+'" min="'+min+'" max="'+max+'" step="'+step+'"></label>'
}
export function openMotion({name,ratio,count,initial,commit,blank}){
 if(document.querySelector('.g81'))return
 const locked=count>=2
 const d=document.createElement('dialog')
 d.className='g81';d.setAttribute('aria-label','Generate motion')
 const q=s=>d.querySelector(s),act=s=>q('[data-act="'+s+'"]')
 d.innerHTML=`<div class="g-top"><strong><span>✳</span> Motion Brush</strong><div class="g-title"></div><button data-act="close" aria-label="Close Motion Brush">✕</button></div>
 <div class="g-body"><section class="g-main">
 <div class="g-tools"><button data-tool="paint">Paint</button><button data-tool="pin">Anchor</button><button data-tool="arrow">Direction</button><button data-tool="erase">Erase</button><button data-act="undo" aria-label="Undo brush change">↶</button><button data-act="clear">Clear</button></div>
 <div class="g-stage"><canvas aria-label="Paint on the source or drag to set direction"></canvas></div>
 <div class="g-hint"></div>
 <div class="g-row g-player"><button data-act="play">▶ Play</button><input type="range" aria-label="Preview frame" min="1" value="1"><output></output><button data-act="map">Map</button></div>
 </section><section class="g-side">
 <div class="g-source"><label class="g-upload">+ Image<input type="file" accept="image/png,image/jpeg,image/webp,image/avif" aria-label="Upload a still image"></label>
 <select aria-label="Source image"><option value="zone">Zone still</option><option value="Ribbons">Ribbons</option><option value="Bloom">Bloom</option><option value="upload" disabled>Upload</option></select>
 <button data-act="seed" title="New pattern" aria-label="New pattern">⟳</button></div>
 <div class="g-row"><select aria-label="Image fit" id="fit"><option value="contain">Fit image</option><option value="cover">Fill zone</option></select><select aria-label="Pose count" id="count"></select></div>
 <div class="g-effects"></div>
 <div class="g-control">${range('radius','Brush',2,45)}${range('strength','Strength',1,18)}${range('frequency','Frequency',1,10)}${range('angle','Angle',0,359)}${range('speed','Preview speed',.25,2,.25)}${range('phase','Phase',0,359)}</div>
 <div class="g-row g-line"><button data-act="evolve">✳ Evolve</button><button data-act="original">Original</button></div>
 <div class="g-choices" hidden></div>
 <div class="g-hint">Evolve makes three alternatives. Tap one to try it. Original restores your starting image and settings.</div>
 </section></div>
 <div class="g-foot"><div role="status" class="g-note"></div><button data-act="apply">Add to zone</button><button data-act="view">Apply & view 3D</button></div>`
 const view=q('.g-stage canvas'),stage=q('.g-stage'),ctx=view.getContext('2d'),source=q('.g-source select'),scrub=q('.g-player input'),amount=q('#count'),fit=q('#fit'),choices=q('.g-choices')
 const [w,h]=dimensions(ratio,440),buffer=canvas(w,h),bc=buffer.getContext('2d',{willReadFrequently:true})
 view.width=w;view.height=h
 const note=(msg,warn=false)=>{q('.g-note').textContent=msg;q('.g-note').classList.toggle('g-warn',warn)}
 const standard=()=>note(locked?'Uses '+count+' existing slots. Mask unchanged.':blank?'Creates one full-sheet zone.':'Activates motion in this static zone. Check pitch before cutting.')
 let p={...defaults},radius=14,speed=1,n=locked?count:6,tool='paint',strokes=[],line=null,drag=null,show=true,playing=false,frame=0,seed=17,generation=0,busy=false,loading=false,src,field,pins,images={},history=[],variants=[],timer,version=0
 const snapshot=()=>({p:{...p},strokes:[...strokes],line,seed,mode:source.value,fit:fit.value,n})
 const remember=()=>{history.push(snapshot());if(history.length>24)history.shift()}
 const nextSeed=()=>Math.floor(Math.random()*2147483647)
 function resize(){const scale=Math.min(stage.clientWidth/w,stage.clientHeight/h);view.style.width=w*scale+'px';view.style.height=h*scale+'px'}
 function base(c,W,H,options=snapshot()){
  c.clearRect(0,0,W,H)
  const img=images[options.mode]
  if(img){const scale=(options.fit==='cover'?Math.max:Math.min)(W/img.width,H/img.height)
   c.drawImage(img,(W-img.width*scale)/2,(H-img.height*scale)/2,img.width*scale,img.height*scale)
  }else study(c,W,H,options.mode,options.seed)
  return c.getImageData(0,0,W,H)
 }
 function updateMask(){({field,pins}=paintMask(w,h,strokes))}
 const imgOut=ctx.createImageData(w,h)
 function draw(){
  if(!src||!d.open)return
  const edit=show&&!playing
  if(edit)ctx.putImageData(src,0,0)
  else{pose(src.data,imgOut.data,w,h,field,p,frame/n);ctx.putImageData(imgOut,0,0)}
  if(edit){
   const list=drag?.points?[...strokes,drag]:strokes
   for(const s of list){
    ctx.strokeStyle=s.tool==='pin'?'#ff569d9a':s.tool==='paint'?'#00efff58':'#11131cc0'
    ctx.lineWidth=2*s.radius*Math.min(w,h);ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath()
    for(const [x,y] of s.points)ctx.lineTo(x*w,y*h)
    const [x,y]=s.points.at(-1);ctx.lineTo(x*w+.01,y*h);ctx.stroke()
   }
   const a=drag?.a?drag:line
   if(a){const [x,y]=a.a,[X,Y]=a.b,angle=Math.atan2((Y-y)*h,(X-x)*w)
    ctx.save();ctx.lineWidth=2;ctx.strokeStyle='#ffcf57';ctx.fillStyle='#ffcf57';ctx.shadowColor='#000';ctx.shadowBlur=3;ctx.beginPath();ctx.moveTo(x*w,y*h);ctx.lineTo(X*w,Y*h);ctx.stroke();ctx.translate(X*w,Y*h);ctx.rotate(angle);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-11,5);ctx.lineTo(-11,-5);ctx.fill();ctx.restore()}
  }
  scrub.value=frame+1;q('.g-player output').textContent=(frame+1)+' / '+n
  for(const b of d.querySelectorAll('[data-tool]'))b.setAttribute('aria-pressed',String(edit&&b.dataset.tool===tool))
  act('map').setAttribute('aria-pressed',String(edit));act('play').textContent=playing?'Ⅱ Pause':'▶ Play'
  q('.g-main .g-hint').textContent=edit?({paint:'Paint where motion belongs. Unpainted areas stay still.',pin:'Mark fixed areas in pink. Anchors override motion.',arrow:'Drag from the motion center in the direction of travel.',erase:'Brush away motion and anchors. Clear resets the map.'})[tool]:strokes.some(s=>s.tool==='paint')?'Previewing the painted area. Tap Map to edit.':'Whole image moves except anchors. Tap Paint to isolate an area.'
 }
 function stop(){playing=false;clearInterval(timer)}
 function play(){stop();show=false;playing=true;draw();timer=setInterval(()=>{frame=(frame+1)%n;draw()},Math.max(50,1600/n/speed))}
 function clearVariants(){if(variants.length){if(!playing)clearInterval(timer);standard()}variants=[];choices.hidden=true;choices.replaceChildren()}
 function sync(){
  act('apply').textContent=blank?'Add to sheet':'Add to zone'
  amount.value=n;scrub.max=n;frame=frame%n
  for(const k of ['angle','phase','frequency','strength','radius','speed']){
   const val=k==='radius'?radius:k==='speed'?speed:p[k]
   q('#'+k).value=val;q('#'+k+'Text').textContent=val+({angle:'°',phase:'°',strength:'%',speed:'×',radius:'%'}[k]||'')
  }
  for(const b of q('.g-effects').children)b.setAttribute('aria-pressed',String(b.textContent===p.effect))
  act('undo').disabled=!history.length;act('seed').hidden=!!images[source.value];fit.disabled=!images[source.value]
  act('apply').disabled=act('view').disabled=loading||busy
 }
 function rebuild(){src=base(bc,w,h);updateMask();clearVariants();sync();draw()}
 function restore(state){stop();p={...state.p};strokes=state.strokes;line=state.line;seed=state.seed;source.value=state.mode;fit.value=state.fit;oldFit=state.fit;n=state.n;show=true;frame=0;rebuild();standard()}
 function chooseTool(t){stop();show=true;tool=t;draw()}
 const point=e=>{const b=view.getBoundingClientRect();return [Math.min(1,Math.max(0,(e.clientX-b.left)/b.width)),Math.min(1,Math.max(0,(e.clientY-b.top)/b.height))]}
 view.onpointerdown=e=>{
  if(drag||busy||loading||e.button!==0)return
  if(!show||playing){chooseTool(tool);return}
  view.setPointerCapture(e.pointerId)
  const a=point(e);drag=tool==='arrow'?{id:e.pointerId,a,b:a}:{id:e.pointerId,tool,radius:radius/100,points:[a]};draw()
 }
 view.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return
  if(drag.a)drag.b=point(e);else drag.points.push(point(e));draw()}
 view.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId)return
  const done=drag;drag=null;remember()
  if(done.a){
   done.b=point(e);line=done;const [x,y]=done.a,[X,Y]=done.b
   p={...p,cx:x,cy:y,angle:(360+Math.round(Math.atan2((Y-y)*h,(X-x)*w)*180/Math.PI))%360}
  }else{done.points.push(point(e));strokes.push(done);updateMask()}
  clearVariants();sync();draw()
 }
 view.onpointercancel=view.onlostpointercapture=e=>{if(drag?.id===e.pointerId){drag=null;draw()}}
 for(const b of d.querySelectorAll('[data-tool]'))b.onclick=()=>chooseTool(b.dataset.tool)
 for(const label of effects){const b=document.createElement('button');b.textContent=label;b.onclick=()=>{remember();p={...p,effect:label};sync();clearVariants();play()};q('.g-effects').append(b)}
 for(const k of ['angle','phase','frequency','strength','radius','speed']){
  const control=q('#'+k)
  control.onpointerdown=()=>{if(k!=='radius'&&k!=='speed')remember()}
  control.oninput=()=>{const value=Number(control.value)
   if(k==='radius'){radius=value;chooseTool(tool==='arrow'?'paint':tool)}
   else if(k==='speed'){speed=value;play()}
   else{p={...p,[k]:value};if(k==='angle')line=null;clearVariants();if(!playing)play()}
   sync()
  }
 }
 for(let i=2;i<=32;i++)amount.add(new Option(i+' frames'+(locked&&i===n?' · matched':''),i))
 amount.disabled=locked
 amount.onchange=()=>{remember();n=Number(amount.value);frame=0;sync();clearVariants();play()}
 scrub.oninput=()=>{stop();frame=Number(scrub.value)-1;show=false;draw()}
 act('play').onclick=()=>{if(playing){stop();draw()}else play()}
 act('map').onclick=()=>{stop();show=!show;draw()}
 act('clear').onclick=()=>{remember();strokes=[];line=null;p={...p,angle:0,cx:.5,cy:.5};updateMask();clearVariants();sync();chooseTool('paint')}
 act('undo').onclick=()=>{if(history.length)restore(history.pop())}
 let original,oldFit=fit.value
 function resetSource(){stop();drag=null;strokes=[];line=null;frame=0;tool='paint';show=true;p={...defaults};history=[];oldFit=fit.value;original=snapshot();rebuild();standard()}
 act('original').onclick=()=>{remember();restore(original)}
 act('seed').onclick=()=>{remember();seed=nextSeed();rebuild()}
 source.onchange=()=>{if(loading)return;seed=17;resetSource()}
 fit.onchange=()=>{remember();history.at(-1).fit=oldFit;oldFit=fit.value;rebuild()}
 async function importStill(url,mode){
  const rev=++version;loading=true;source.disabled=true;sync();note('Reading image…')
  try{
   const img=new Image();img.src=url;await img.decode()
   if(rev!==version||!d.open)return
   if(!img.naturalWidth)throw Error()
   images[mode]=img;source.querySelector('[value="'+mode+'"]').disabled=false;source.value=mode;resetSource()
  }catch{if(rev===version)note('Could not read that image. Try a PNG, JPEG or WebP.',true)}
  finally{if(rev===version){loading=false;source.disabled=false;sync()}}
 }
 q('input[type=file]').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;e.target.value=''
  const url=URL.createObjectURL(f)
  try{await importStill(url,'upload')}finally{URL.revokeObjectURL(url)}
 }
 act('evolve').onclick=()=>{
  stop();show=false;draw();clearVariants();variants=evolve(p,nextSeed());generation++
  const [W,H]=dimensions(ratio,132),small=canvas(W,H),ctxS=small.getContext('2d'),image=base(ctxS,W,H),map=paintMask(W,H,strokes).field
  for(const [i,v] of variants.entries()){
   const thumb=canvas(W,H),c=thumb.getContext('2d'),btn=document.createElement('button')
   const frames=Array.from({length:Math.min(n,6)},(_,j)=>{const x=c.createImageData(W,H);pose(image.data,x.data,W,H,map,v,Math.floor(j*n/Math.min(n,6))/n);return x})
   const render=j=>c.putImageData(frames[j%frames.length],0,0)
   render(0);btn.render=render;btn.append(thumb,document.createTextNode((i+1)+' '+v.effect))
   btn.onclick=()=>{remember();p={...v};line=null;sync();clearVariants();play();standard()}
   choices.append(btn)
  }
  choices.hidden=false;let idx=0;timer=setInterval(()=>{idx++;for(const b of choices.children)b.render(idx)},240)
  choices.scrollIntoView({block:'nearest'});note('Round '+generation+' · Choose a variation, or keep editing.')
 }
 async function apply(preview){
  if(busy||loading)return
  busy=true;stop();clearVariants();const data=snapshot(),[W,H]=dimensions(ratio,Math.min(1200,Math.floor(Math.sqrt(12500000/n))))
  q('.g-body').inert=true;act('close').disabled=true;sync()
  try{
   const out=canvas(W,H),c=out.getContext('2d',{willReadFrequently:true}),image=base(c,W,H,data),map=paintMask(W,H,data.strokes).field
   const still=data.mode==='zone'?null:out.toDataURL('image/webp',.98)
   const output=c.createImageData(W,H),frames=[]
   if(!map.some(x=>x>0))throw Error('Everything is anchored. Clear the map or erase a pin.')
   for(let i=0;i<n;i++){
    note('Generating pose '+(i+1)+' / '+n+'…')
    await new Promise(r=>setTimeout(r,12))
    pose(image.data,output.data,W,H,map,data.p,i/n);c.putImageData(output,0,0)
    frames.push(out.toDataURL('image/webp',.96))
   }
   if(new Set(frames).size<2)throw Error('Poses look identical. Try stronger motion or a larger area.')
   await commit({frames,width:W,height:H,effect:p.effect,still},preview)
   d.close()
  }catch(e){note(e.message||'Could not generate. Try again.',true)}
  finally{busy=false;q('.g-body').inert=false;act('close').disabled=false;sync()}
 }
 act('view').onclick=()=>apply(true);act('apply').onclick=()=>apply(false)
 act('close').onclick=()=>d.close()
 d.oncancel=e=>{if(busy)e.preventDefault()}
 d.onkeydown=e=>{e.stopPropagation();if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!busy){e.preventDefault();act('undo').click()}}
 const ro=new ResizeObserver(resize)
 d.onclose=()=>{stop();version++;ro.disconnect();d.remove()}
 q('.g-title').textContent=name
 source.querySelector('[value=zone]').disabled=true;source.value='Ribbons'
 document.body.append(d);d.showModal();ro.observe(stage);resize();resetSource()
 if(initial)importStill(initial,'zone')
}
