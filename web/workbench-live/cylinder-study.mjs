// First-order concentric optics in air. The glass is a mechanical housing.
const turn=2*Math.PI, readoutKey='inthebox.cylinder-study.v1';
const mod=(v,n)=>((v%n)+n)%n;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const num=(v,f)=>Number.isFinite(Number(v))?Number(v):f;
export const cylinderDefaults=Object.freeze({diameter:89,height:171,gap:3,frames:3,angle:0});
export function cylinderSettings(data={}){
 const diameter=clamp(num(data.diameter,89),40,200), height=clamp(num(data.height,171),60,330);
 return {diameter,height,gap:clamp(num(data.gap,3),1,Math.min(12,diameter*.15)),frames:Math.round(clamp(num(data.frames,3),2,4)),angle:mod(num(data.angle,0),360)};
}
// The ray goes from (0,D) towards (q,0), intercepted by the near side of a ring.
export function hitRing(q,D,r){
 const slope=q/D,a=1+slope*slope,k=D*D-a*(D*D-r*r);
 if(k<0)return null;
 const depth=(D-Math.sqrt(k))/a;
 return {angle:Math.atan2(depth*slope,D-depth),depth};
}
export function slitCount(radius){return clamp(Math.round(turn*radius/4.7),24,160);}
export function column(q,distance,outer,inner,view,n,slots){
 const outerHit=hitRing(q,distance,outer);
 if(!outerHit)return null;
 const rearHit=hitRing(q,distance,inner);
 const a=outerHit.angle+view;
 const visible=Math.abs(mod(a*n/turn+.5,1)-.5)<.38/slots;
 const rear=rearHit?rearHit.angle+view:a;
 const frame=Math.floor(mod(rear*n/turn+.5/slots,1)*slots);
 return {outerHit,rearHit,visible,frame,u:mod(rear/turn,1)};
}
function canvas(w,h){const e=document.createElement('canvas');e.width=w;e.height=h;return e;}
const tones=[['#8df3f9','#20758d','#d6fff8'],['#f99bbc','#a8446e','#ffdee4'],['#ffcc8d','#a16139','#fff2ba'],['#bdadff','#5b4ab4','#eee4ff']];
function paintFish(ctx,x,y,s,pose,tone){
 const tail=[-16,2,20,3][pose%4], shift=[-8,1,9,3][pose%4];
 ctx.save();ctx.translate(x+shift*s,y);ctx.scale(s*1.31,s);ctx.rotate([-.075,.008,.065,.022][pose%4]);
 const paint=ctx.createLinearGradient(-48,-16,58,23);
 paint.addColorStop(0,tone[1]);paint.addColorStop(.5,tone[0]);paint.addColorStop(1,tone[2]);
 ctx.fillStyle=paint;ctx.beginPath();ctx.moveTo(-40,0);ctx.bezierCurveTo(-58,-5,-64,tail-23,-83,tail-18);
 ctx.bezierCurveTo(-81,tail+2,-73,tail+3,-81,tail+19);ctx.bezierCurveTo(-58,tail+17,-56,7,-40,4);ctx.closePath();ctx.fill();
 ctx.beginPath();ctx.moveTo(-56,0);ctx.bezierCurveTo(-33,-18,-22,-24,8,-24);ctx.bezierCurveTo(32,-24,50,-14,60,0);
 ctx.bezierCurveTo(44,17,21,25,-3,23);ctx.bezierCurveTo(-29,19,-41,11,-56,0);ctx.fill();
 ctx.globalAlpha=.78;ctx.beginPath();ctx.moveTo(-21,-15);ctx.quadraticCurveTo(-6,-44,20,-20);ctx.quadraticCurveTo(4,-14,-21,-15);ctx.fill();
 ctx.beginPath();ctx.moveTo(1,9);ctx.quadraticCurveTo(-15,34,-19,17);ctx.quadraticCurveTo(-1,11,1,9);ctx.fill();
 ctx.globalAlpha=.42;ctx.strokeStyle=tone[2];ctx.lineWidth=1.7;
 ctx.beginPath();ctx.moveTo(-43,0);ctx.quadraticCurveTo(0,7,46,1);ctx.stroke();
 ctx.globalAlpha=1;ctx.fillStyle='#0a1c2a';ctx.beginPath();ctx.arc(43,-5,4.4,0,turn);ctx.fill();ctx.fillStyle='#e9fffc';ctx.beginPath();ctx.arc(44,-6,1.35,0,turn);ctx.fill();ctx.restore();
}
function atlas(n){
 // One motif per quarter. Their world locations never move with the camera.
 return Array.from({length:n},(_,i)=>{
  const c=canvas(2048,540),ctx=c.getContext('2d'),pose=n===2?i*2:i;
  const bg=ctx.createLinearGradient(0,50,0,540);bg.addColorStop(0,'#0b1924');bg.addColorStop(.52,'#123349');bg.addColorStop(1,'#09141f');
  ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,c.height);
  for(let k=-1;k<=4;k++){
   const x=k*512, palette=tones[mod(k,4)];
   for(let j=0;j<12;j++){
    const dx=((j*71+21)%303)-151,y=71+(j*43%360),r=(j%3)+.8;
    ctx.fillStyle=j%4===0?'#b7e7e54d':'#7fbfdb2f';ctx.beginPath();ctx.arc(x+dx,y,r,0,turn);ctx.fill();
   }
   ctx.globalAlpha=.19;paintFish(ctx,x+72,184+i*4,.49,pose,palette);ctx.globalAlpha=1;
   paintFish(ctx,x+10,267+[-29,3,31,2][pose],1.58,pose,palette);
  }
  return c;
 });
}
function render(target,s,mode,sources){
 const ctx=target.getContext('2d'),w=target.width,h=target.height;
 if(!ctx)return;
 const dark=ctx.createRadialGradient(w*.5,h*.39,30,w*.5,h*.52,h*.66);
 dark.addColorStop(0,'#183345');dark.addColorStop(.62,'#0a1722');dark.addColorStop(1,'#070a0e');
 ctx.fillStyle=dark;ctx.fillRect(0,0,w,h);
 const R=s.diameter*.5,r=R-s.gap,D=Math.max(270,R*5.4);
 const far=mode==='rear', rad=far?r:R,edge=D*rad/Math.sqrt(D*D-rad*rad);
 const scale=Math.min(w*.271/edge,h*.74/(s.height*D/(D-rad))),half=Math.floor(edge*scale),cx=Math.round(w/2),mid=h*.48;
 const v=s.angle*Math.PI/180, count=slitCount(R), tall=s.height*.5;
 const foot=Math.max(7,Math.min(27,R*.35*scale)),left=cx-half,right=cx+half;
 const cH=tall*scale*D/(D-rad);
 ctx.save();ctx.shadowColor='#061016';ctx.shadowBlur=30;ctx.fillStyle='#05070b';ctx.beginPath();ctx.ellipse(cx,mid+cH+foot*.85,half*1.25,foot,.01,0,turn);ctx.fill();ctx.restore();
 ctx.fillStyle='#334f61';ctx.beginPath();ctx.ellipse(cx,mid+cH,half,foot,0,0,turn);ctx.fill();
 for(let x=left;x<right;x++){
  const q=(x+.5-cx)/scale, z=column(q,D,R,r,v,count,s.frames);
  if(!z||(far&&!z.rearHit))continue;
  const t=far?z.rearHit.depth:z.outerHit.depth;
  const fH=tall*D/t*scale, start=mid-fH,end=mid+fH;
  const shine=Math.max(0,1-Math.abs(x-(left+half*.16))/(half*.20));
  const bar='rgb('+Math.round(8+17*shine)+','+Math.round(14+23*shine)+','+Math.round(21+30*shine)+')';
  ctx.fillStyle=bar;ctx.fillRect(x,start,1,end-start);
  if((far||z.visible)&&z.rearHit){
    const im=sources[z.frame],srcX=Math.floor(im.width*z.u);
    const rearH=tall*D/z.rearHit.depth*scale, ry=mid-rearH;
    ctx.globalAlpha=.85;ctx.drawImage(im,srcX,0,1,im.height,x,ry,1,rearH*2);ctx.globalAlpha=1;
  }
 }
 // Lips and the roughly 9.5 mm heavy glass foot are cues, not optical surfaces.
 const rim=ctx.createLinearGradient(cx-half,0,cx+half,0);
 rim.addColorStop(0,'#40596c');rim.addColorStop(.19,'#a3c8d7');rim.addColorStop(.43,'#527387');rim.addColorStop(.78,'#82a9bc');rim.addColorStop(1,'#344b65');
 ctx.strokeStyle=rim;ctx.lineWidth=2;
 const eH=Math.min(24,half*.145);
 ctx.beginPath();ctx.ellipse(cx,mid-cH+eH*.45,half,eH,0,0,turn);ctx.stroke();
 ctx.globalAlpha=.64;ctx.beginPath();ctx.ellipse(cx,mid+cH+5,half,foot,0,0,Math.PI);ctx.stroke();ctx.globalAlpha=1;
 ctx.strokeStyle='#7badc362';ctx.beginPath();ctx.moveTo(cx-half,mid-cH+eH*.45);ctx.lineTo(cx-half,mid+cH+5);ctx.moveTo(cx+half,mid-cH+eH*.45);ctx.lineTo(cx+half,mid+cH+5);ctx.stroke();
}
let dialog=null;
export function openCylinderStudy(){
 if(dialog?.open){dialog.focus();return;}
 const css=document.querySelector('link[data-cylinder-style]')||Object.assign(document.createElement('link'),{rel:'stylesheet',href:new URL('./cylinder-study.css?v=1',import.meta.url).href});
 if(!css.isConnected){css.setAttribute('data-cylinder-style','');document.head.append(css);}
 let remembered={};try{remembered=JSON.parse(localStorage.getItem(readoutKey))||{}}catch{}
 let state=cylinderSettings({...cylinderDefaults,...remembered}),mode='mask',images=atlas(state.frames),ticket=0,drag=null,saveTimer=0;
 const d=document.createElement('dialog');dialog=d;d.className='cyl-studio93';d.setAttribute('aria-labelledby','cyl-title93');
 d.innerHTML=`
  <header><div><p class="cyl-tag93">[inthe]BOX / OPTICS STUDIES</p><h1 id="cyl-title93">Cylinder study</h1></div><button class="cyl-close93" type="button" aria-label="Close Cylinder study">Close</button></header>
  <div class="cyl-body93">
   <section class="cyl-main93" aria-label="Cylindrical preview">
    <div class="cyl-stage93"><canvas width="736" height="560" aria-label="A fish wraps around a cylindrical vase. Drag sideways or use the Viewing angle slider."></canvas><span class="cyl-badge93">360° VIEW</span></div>
    <label class="cyl-angle93"><span>Viewing angle <output data-out="angle">0°</output></span><input type="range" data-cyl="angle" min="0" max="359" step="1"></label>
   </section>
   <section class="cyl-side93" aria-label="Cylinder settings">
    <p class="cyl-tag93">LOOK THROUGH THE VASE</p>
    <div class="cyl-segment93" aria-label="View layers"><button type="button" data-layer="mask" aria-pressed="true">Through slits</button><button type="button" data-layer="rear" aria-pressed="false">Rear slices</button></div>
    <label>Frame count <select data-cyl="frames"><option>2</option><option>3</option><option>4</option></select></label>
    <label><span>Layer gap <output data-out="gap">3 mm</output></span><input type="range" data-cyl="gap" min="1" max="12" step=".25"></label>
    <details><summary>Vase size</summary><div class="cyl-size93"><label>Diameter (mm)<input data-cyl="diameter" type="number" min="40" max="200" step=".5"></label><label>Inside height (mm)<input data-cyl="height" type="number" min="60" max="330" step=".5"></label></div></details>
    <button type="button" class="cyl-reset93">Reset study</button>
    <p class="cyl-note93">Two concentric sleeves. Size is estimated from the photos; glass refraction isn’t modeled. This is a preview, not a cut template.</p>
   </section>
  </div>`;
 const pic=d.querySelector('canvas');
 const inputs=[...d.querySelectorAll('[data-cyl]')],outs=[...d.querySelectorAll('[data-out]')],views=[...d.querySelectorAll('[data-layer]')];
 function sync(){
  for(const e of inputs){const k=e.dataset.cyl;e.value=state[k];if(k==='gap')e.max=Math.min(12,state.diameter*.15);}
  for(const e of outs){const k=e.dataset.out;e.textContent=k==='angle'?Math.round(state.angle)+'°':state.gap+' mm';}
  for(const e of views)e.setAttribute('aria-pressed',String(mode===e.dataset.layer));
  if(!ticket)ticket=requestAnimationFrame(()=>{ticket=0;render(pic,state,mode,images)});
 }
 function save(){try{localStorage.setItem(readoutKey,JSON.stringify(state));}catch{}}
 function change(p){
  const before=state.frames;state=cylinderSettings({...state,...p});
  if(before!==state.frames)images=atlas(state.frames);
  sync();clearTimeout(saveTimer);saveTimer=setTimeout(save,160);
 }
 for(const e of inputs)e.addEventListener(e.type==='range'?'input':'change',()=>{if(e.value!=='')change({[e.dataset.cyl]:+e.value});else sync()});
 for(const e of views)e.addEventListener('click',()=>{mode=e.dataset.layer;sync();});
 d.querySelector('.cyl-reset93').addEventListener('click',()=>{mode='mask';change(cylinderDefaults)});
 d.querySelector('.cyl-close93').addEventListener('click',()=>d.close());
 pic.addEventListener('pointerdown',e=>{if(e.button!==0)return;drag={id:e.pointerId,x:e.clientX,angle:state.angle};try{pic.setPointerCapture(e.pointerId)}catch{}});
 pic.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId)change({angle:Math.round(drag.angle-(e.clientX-drag.x)*.63)});});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])pic.addEventListener(event,e=>{if(drag?.id===e.pointerId)drag=null;});
 d.addEventListener('close',()=>{save();cancelAnimationFrame(ticket);clearTimeout(saveTimer);d.remove();if(dialog===d)dialog=null;},{once:true});
 document.body.append(d);d.showModal();sync();
}
