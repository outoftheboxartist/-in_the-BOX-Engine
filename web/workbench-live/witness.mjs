import {tau,makeProject} from './witness-project.mjs'
const defaults={x:.495,y:.483,r:.154,title:'The Witness',bands:20,split:1,dither:8,wave:35,palette:0}
const inks=[['#050509','#2245ae','#fffbed','#ffbf00'],['#070516','#9b004e','#fffcf6','#00eddb'],['#030208','#58575b','#ffffff','#c6c2b8']]
function plate(n){
 const a=document.createElement('canvas');a.width=a.height=n;return a.getContext('2d',{willReadFrequently:true})
}
function background(img,p,n){
 const c=plate(n),s=Math.min(img.width,img.height)
 c.fillStyle='#030308';c.fillRect(0,0,n,n)
 c.drawImage(img,(img.width-s)/2,(img.height-s)/2,s,s,0,0,n,n)
 const pixels=c.getImageData(0,0,n,n),d=pixels.data,raw=d.slice(),bayer=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5]
 for(let j=0;j<n;j++){
   let v=Math.floor(j*200/n),shift=Math.round(p.split*n/1200*(v%17===0?5:1))
   for(let i=0;i<n;i++){
     let k=4*(j*n+i),b=(bayer[(Math.floor(j*600/n)%4)*4+Math.floor(i*600/n)%4]-7.5)/16
     for(let f=0;f<3;f++){
       let val=raw[k+f+4*(Math.min(n-1,Math.max(0,i+(f-1)*shift))-i)]
       d[k+f]=val+(Math.round(val/85+b)*85-val)*p.dither/100
     }
   }
 }
 c.putImageData(pixels,0,0);return c.canvas
}
function iris(c,p,h,v,lower=(v-h)*Math.SQRT1_2){
 const n=c.canvas.width,colors=inks[p.palette],black=colors[0],white=colors[2]
 c.save();c.translate(n*p.x,n*p.y);c.scale(n*p.r,n*p.r)
 function disk(x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,tau);c.fill()}
 disk(0,0,1,black)
 // Each half uses its own projected viewing coordinate, matching the three source regions.
 for(let side of [-1,1]){
   let phase=side<0?v:lower
   c.save();c.beginPath();c.rect(-1,0,2,side);c.clip()
   for(let row=0;row<3;row++){
     const sign=row%2?-1:1,rad=.98-row*.14,count=p.bands-row*3
     for(let i=0;i<count*4;i++){
       let a=(i/4+sign*phase+row*.21)*tau/count
       c.fillStyle=colors[(sign*i+count*4)%4];c.beginPath()
       c.arc(0,0,rad,a,a+tau/count/4+.002)
       c.arc(0,0,rad-.132,a+tau/count/4+.054,a+.052,true)
       c.closePath();c.fill()
     }
   }
   c.restore()
 }
 disk(0,0,.56,black)
 c.save();c.beginPath();c.arc(0,0,.545,0,tau);c.clip()
 c.translate(.19*Math.sin(h*tau),0)
 for(let i=0;i<132;i++){
   const a=i*tau/132,r=.45+.067*Math.sin(19*a+tau*h)+.025*Math.cos(41*a)
   c.rotate(tau/132);c.fillStyle=i%3?colors[3]:white
   c.beginPath();c.moveTo(.16,-.014);c.lineTo(r,.012);c.lineTo(.21,.006);c.fill()
 }
 disk(0,0,.27,black)
 // A second, smaller eye contracts to reveal a heart.
 let t=(1-Math.cos(h*tau))/2
 c.save();c.scale(1,1-.93*t);c.fillStyle=white
 c.beginPath();c.moveTo(-.25,0);c.quadraticCurveTo(0,-.29,.25,0);c.quadraticCurveTo(0,.29,-.25,0);c.fill()
 disk(0,0,.13,'#00bebe');disk(0,0,.086,black);disk(-.038,-.04,.031,white);c.restore()
 if(t>.25){
   c.save();c.scale(t,t);c.fillStyle='#ff254b';c.beginPath();c.moveTo(0,.185)
   c.bezierCurveTo(-.36,-.073,-.115,-.235,0,-.105);c.bezierCurveTo(.115,-.235,.36,-.073,0,.185);c.fill();c.restore()
 }
 c.restore()
 // Paired radial gratings create an adjustable, stationary interference fringe.
 if(p.wave){
   c.globalAlpha=p.wave/100
   for(let j=0;j<2;j++){
     c.strokeStyle=j?white:black;c.lineWidth=.009
     c.beginPath()
     for(let i=0;i<101+j*7;i++){
       let a=tau*i/(101+j*7)
       c.moveTo(.58*Math.cos(a),.58*Math.sin(a));a+=j*.11
       c.lineTo(.99*Math.cos(a),.99*Math.sin(a))
     }
     c.stroke()
   }
 }
 c.restore()
}
function project(img,p){
 const frames=[]
 for(let i=0;i<4;i++){
   const c=plate(1200)
   // Both arcs must encode pose i when their own local slot is i.
   iris(c,p,i/4,i/4,i/4)
   frames.push(c.canvas.toDataURL('image/webp',.97))
 }
 const front=background(img,p,1200)
 const face=front.getContext("2d");iris(face,p,0,0);face.fillStyle="#030308";face.beginPath();face.arc(p.x*1200,p.y*1200,p.r*1200*.56,0,tau);face.fill()
 return makeProject(p,front.toDataURL('image/webp',.94),frames)
}
export async function studio(apply){
 const dialog=document.createElement('dialog')
 dialog.setAttribute('aria-label','Optical FX Studio')
 const host=document.createElement('div');dialog.append(host);const root=host.attachShadow({mode:'open'})
 dialog.style.cssText='position:fixed;inset:0;margin:0;padding:0;max-width:none;max-height:none;width:100%;height:100dvh;background:#08090e;color:#f6f5f3;border:0;overflow:auto'
 root.innerHTML=`<style>
 *{box-sizing:border-box}main{font:15px/1.35 system-ui,sans-serif;max-width:1480px;margin:auto;padding:0 24px 20px}header,footer,nav,label,.row{display:flex;align-items:center;justify-content:space-between;gap:8px}
 header{height:64px;border-bottom:1px solid #30313a}strong{letter-spacing:.09em;font-size:14px}b,output{color:#54e5e2}output{font:14px monospace}section{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:32px;align-items:center;margin:20px auto}figure{margin:0;text-align:center}canvas{width:min(100%,calc(100dvh - 155px));aspect-ratio:1;touch-action:none;cursor:crosshair;display:block;margin:auto}figcaption,p{font-size:14px;color:#b8becb;margin:12px 0}
 h1{font-size:34px;line-height:1;margin:8px 0 10px;letter-spacing:-.04em;overflow-wrap:anywhere}button{font:600 14px system-ui;color:inherit;background:#171921;border:1px solid #353745;cursor:pointer;border-radius:7px;padding:10px 13px}button:hover,button[aria-pressed=true]{border-color:#4ee2e0;color:#4ee2e0}button:disabled{opacity:.6}nav button,footer button{flex:1}nav{margin:14px 0}label{margin-top:9px}input[type=range]{width:100%;margin:0;accent-color:#49dad6;cursor:pointer;height:24px;display:block}footer{margin:16px 0 10px}#build{color:#110914;background:#ff5397;border:none;width:100%;padding:14px}small{color:#9fa5b8;letter-spacing:.14em;font-weight:700}#note{color:#ffb8cd}#palette{display:flex;gap:3px}i{display:block;width:14px;height:14px;border-radius:50%}
 @media(max-width:800px){main{padding:0 12px 24px}section{display:block;margin:10px 0}header{height:52px}figure{position:sticky;top:0;background:#08090e;z-index:1;padding:5px 0}canvas{width:min(100%,47dvh)}figcaption{margin:6px;font-size:13px}h1{font-size:24px}aside{max-width:500px;margin:auto}small{display:none}nav{margin:8px 0}button{padding:9px}#knobs{display:grid;grid-template-columns:1fr 1fr;gap:0 14px}}
 </style><main><header><strong>[inthe]BOX &nbsp; <b>Optical FX</b></strong><button id="exit">Close</button></header>
 <section><figure><canvas width="1000" height="1000" tabindex="0" aria-label="The Witness. Drag or use arrow keys to change viewpoint."></canvas><figcaption>Drag sideways to shift the gaze. Move up to turn the crown.</figcaption></figure>
 <aside><small>OUT THE BOX ARTIST</small><h1>The Witness</h1>
 <div class="row"><button id="pick">Use my image</button><input hidden type="file" accept="image/png,image/jpeg,image/webp"><button id="reset">Reset artwork</button></div>
 <nav><button id="view" aria-pressed="true">Viewpoint</button><button id="place" aria-pressed="false">Place iris</button><button id="still">Center</button></nav>
 <div class="row"><span>Drift palette</span><button id="palette" aria-label="Cycle drift palette"></button></div>
 <div id="knobs"></div>
 <footer><button id="png">Save PNG</button><button id="json">Project JSON</button></footer>
 <button id="build">Open in Experience</button>
 <p id="note" role="status"></p><p>Preview blends viewpoints continuously. Experience uses four poses per region on a 7.5″ square with a 24 mm gap.</p></aside></section></main>`
 document.body.append(dialog);dialog.showModal()
 const $=s=>root.querySelector(s),can=$('canvas'),ctx=can.getContext('2d'),original=new Image();can.width=can.height=matchMedia("(max-width:800px)").matches?600:1000
 let img=original,p={...defaults},base,h=0,v=0,place=false
 const keys=[['r','Iris size',6,40,100],['bands','Drift cells',12,36,1],['wave','Interference',0,100,1],['split','RGB split',0,14,1],['dither','Dither',0,100,1]]
 function draw(){
   if(!base)return
   ctx.drawImage(base,0,0);iris(ctx,p,h,v)
 }
 function refresh(){
   base=background(img,p,can.width);draw()
 }
 function move(x,y){
   const limit=q=>Math.max(p.r,Math.min(1-p.r,q))
   if(place){p.x=limit(x);p.y=limit(y)}else{h=x-.5;v=y-.5}
   draw()
 }
 function mode(on){
   place=on
   $('#place').setAttribute('aria-pressed',on);$('#view').setAttribute('aria-pressed',!on)
   $('figcaption').textContent=on?'Tap or drag to place the iris.':'Drag sideways to shift the gaze. Move up to turn the crown.'
 }
 function sync(){
   $('h1').textContent=p.title
   $('#palette').innerHTML=inks[p.palette].map(c=>'<i style="background:'+c+'"></i>').join('')
   for(const [k,,,,scale] of keys){
     $('#'+k).value=Math.round(p[k]*scale);$('#out'+k).value=$('#'+k).value
   }
 }
 for(const [key,label,min,max,scale] of keys){
   $('#knobs').insertAdjacentHTML('beforeend','<div><label for="'+key+'">'+label+'<output id="out'+key+'"></output></label><input type="range" min="'+min+'" max="'+max+'" id="'+key+'"></div>')
   $('#'+key).oninput=e=>{
     p[key]=+e.target.value/scale;sync()
     if(key==='r'){p.x=Math.max(p.r,Math.min(1-p.r,p.x));p.y=Math.max(p.r,Math.min(1-p.r,p.y))}
     if(['split','dither'].includes(key))refresh();else draw()
   }
 }
 const pointer=e=>{const b=can.getBoundingClientRect();move(Math.max(0,Math.min(1,(e.clientX-b.left)/b.width)),Math.max(0,Math.min(1,(e.clientY-b.top)/b.height)))}
 can.onpointerdown=e=>{can.setPointerCapture(e.pointerId);pointer(e)}
 can.onpointermove=e=>{if(can.hasPointerCapture(e.pointerId))pointer(e)}
 can.onkeydown=e=>{if(e.key.startsWith('Arrow')){e.preventDefault();e.stopPropagation();move((place?p.x:h+.5)+.05*((e.key==='ArrowRight')-(e.key==='ArrowLeft')),(place?p.y:v+.5)+.05*((e.key==='ArrowDown')-(e.key==='ArrowUp')))}}
 $('#view').onclick=()=>mode(false);$('#place').onclick=()=>mode(true)
 $('#still').onclick=()=>{h=v=0;mode(false);draw()}
 $('#palette').onclick=()=>{p.palette=(p.palette+1)%inks.length;sync();draw()}
 $('#reset').onclick=()=>{p={...defaults};img=original;h=v=0;mode(false);sync();refresh()}
 const file=$('input[type=file]')
 $('#pick').onclick=()=>file.click()
 file.onchange=async()=>{
   const f=file.files[0];if(!f)return
   const url=URL.createObjectURL(f),a=new Image();a.src=url
   try{await a.decode();img=a;p.title='Optical study';p.x=p.y=.5;h=v=0;mode(true);sync();refresh();$('#note').textContent='Centered square crop. Your image stays on this device.'}
   catch{$('#note').textContent='Try a JPEG, PNG or WebP image.'}finally{URL.revokeObjectURL(url);file.value=''}
 }
 const download=(href,ext)=>{const a=document.createElement('a');a.href=href;a.download=p.title+'.'+ext;a.click()}
 const fullSource=async()=>{if(img!==original)return img;const full=new Image();full.src=new URL('witness.png',import.meta.url).href;await full.decode();return full};
 $('#png').onclick=async()=>{const c=plate(2400);c.drawImage(background(await fullSource(),p,2400),0,0);iris(c,p,h,v);download(c.canvas.toDataURL(),'png')}
 for(const id of ['build','json'])$('#'+id).onclick=async()=>{
   $('#note').textContent='Rendering four poses…'
   try{
     await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const data=project(await fullSource(),p)
     if(id==='json'){const u=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));download(u,'json');setTimeout(()=>URL.revokeObjectURL(u),30000);$('#note').textContent='Project prepared for import.'}
     else{await apply(data);dialog.close();dialog.remove()}
   }catch(e){$('#note').textContent=e.message}
 }
 dialog.oncancel=e=>{e.preventDefault();$('#exit').click()}
 $('#exit').onclick=()=>{dialog.remove();location.replace(location.pathname.endsWith('witness-preview.html')?'/':'/editor.html?work=1')}
 sync();
 const controls=root.querySelectorAll('button:not(#exit),input');controls.forEach(e=>e.disabled=true);
 root.querySelector("#note").textContent='Loading artwork…';original.src=new URL('witness-preview.webp',import.meta.url).href;try{await original.decode();refresh();controls.forEach(e=>e.disabled=false);root.querySelector("#note").textContent=''}catch{ root.querySelector("#note").textContent='Could not load artwork. Refresh to retry.' }
}
