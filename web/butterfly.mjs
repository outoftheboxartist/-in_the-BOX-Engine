import {paintReef,reefPhase} from './reef.mjs';
import {fly} from './wing.mjs';
import {BASE_W,BASE_D,PITCH,FRAMES,REF,REFERENCE_GAP,CAM,PLATE,clamp,phase,corners,basis,lens,dot,modeFor,turn} from './geometry.mjs';
const $=id=>document.getElementById(id),canvas=$('scene'),ctx=canvas.getContext('2d',{alpha:true});
const n=window.matchMedia('(prefers-reduced-motion: reduce)'), CL=corners(BASE_W/2,BASE_D/2);
const TOP_PITCH=PITCH*(REF-REFERENCE_GAP)/REF, X=BASE_W/2,Y=BASE_D/2,TW=488,TH=382;
const plate={...PLATE}, cam={...CAM};
let mode='auto', walk=false, from=0,savedAz,savedElev,print=false,gesture=null,blocked=false;
let scene='reef',poseLens,poseBasis,quad=[],data,queued=false;
const pointer=new Map(), vars=['x','y','gap','twist','tilt','zoom'];
const limits={x:[-36,36],y:[-30,30],gap:[17,90],twist:[-65,65],tilt:[-26,26],zoom:[.64,1.65]};
function set(id,v){(id==='zoom'?cam:plate)[id]=clamp(v,...limits[id]);}
try {const s=JSON.parse(localStorage.getItem('butterfly-plate-v1'));if(s)for(const id of vars.slice(0,-1))if(Number.isFinite(s[id]))set(id,s[id]);}catch{}
function save(){try{localStorage.setItem('butterfly-plate-v1',JSON.stringify(plate))}catch{}}
function texturesFor(kind){return Array.from({length:FRAMES},(_,i)=>{
 const el=document.createElement('canvas');el.width=TW;el.height=TH;
 const g=el.getContext('2d',{willReadFrequently:true});
 if(kind==='reef'){paintReef(g,TW,TH,i,FRAMES);return g.getImageData(0,0,TW,TH).data;}
 const sh=g.createRadialGradient(TW*.5,TH*.48,10,TW*.5,TH*.5,TH*.62);
 sh.addColorStop(0,'#725786');sh.addColorStop(.65,'#493552');sh.addColorStop(1,'#322740');
 g.fillStyle=sh;g.fillRect(0,0,TW,TH);
 g.strokeStyle='#726181';g.lineWidth=1;g.setLineDash([4,6]);g.beginPath();g.moveTo(0,TH/2);g.lineTo(TW,TH/2);g.moveTo(TW/2,0);g.lineTo(TW/2,TH);g.stroke();g.setLineDash([]);
 g.translate(TW/2,TH/2);fly(g,i,FRAMES,TH*1.13);
 return g.getImageData(0,0,TW,TH).data;
});}
const texturesByScene={reef:texturesFor('reef'),butterfly:texturesFor('butterfly')};
function size(){const box=canvas.getBoundingClientRect(),sc=Math.min(1,520/box.width,420/box.height);
 const w=Math.max(1,Math.round(box.width*sc)),h=Math.max(1,Math.round(box.height*sc));
 if(canvas.width!==w||canvas.height!==h||!data){canvas.width=w;canvas.height=h;data=ctx.createImageData(w,h);}request();}
function request(){if(!queued){queued=true;requestAnimationFrame(draw)}}
function text(){
 for(const id of vars){const v=(id==='zoom'?cam:plate)[id];$(id).value=v;
 $(id+'Out').textContent=id==='zoom'?v.toFixed(2)+'×':id==='twist'||id==='tilt'?Math.round(v)+'°':Math.round(id==='gap'?poseBasis.gap:v)+' mm';}
 $('state').textContent=gesture?.kind==='plate'?'Moving top plate':gesture?.kind==='orbit'?'Orbiting':walk?'Walking past':print?'Lower print':mode==='plate'?'Plate controls':'Orbit view';
}
function poly(points, color, fill=false){
 ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);ctx.closePath();if(fill){ctx.fillStyle=color;ctx.fill();}else{ctx.strokeStyle=color;ctx.stroke();}
}
function draw(now=performance.now()){
 queued=false;
 if(!data)return;if(walk){const t=(now-from)/1200;cam.az=savedAz+Math.sin(t)*.64;cam.elev=clamp(savedElev+Math.sin(t*.81)*.19,.4,1.48);}
 const w=canvas.width,h=canvas.height,reef=scene==='reef',L=poseLens=lens(cam,w,h,reef),B=poseBasis=basis(plate);
 const textures=texturesByScene[scene], lower=reef?reefPhase:phase;
 const upper=reef?(x,y)=>reefPhase(x,y,TOP_PITCH/PITCH):(x,y)=>phase(x,y,TOP_PITCH);
 const {E,F,R,U,project,scale,x0,y0}=L,{u,v,n,gap,to}=B;
 const a=E[0]-plate.x,b=E[1]-plate.y,c=E[2]-gap,tNumer=-(a*n[0]+b*n[1]+c*n[2]);
 const pix=data.data;
 for(let j=0;j<h;j++){
  const sy=(y0-j-.5)/scale,fx=F[0]+U[0]*sy,fy=F[1]+U[1]*sy,fz=F[2]+U[2]*sy;
  for(let i=0;i<w;i++){
   const sx=(i+.5-x0)/scale,dx=fx+R[0]*sx,dy=fy+R[1]*sx,dz=fz+R[2]*sx,idx=(j*w+i)*4;
   const t0=-E[2]/dz,bx=E[0]+dx*t0,by=E[1]+dy*t0,base=t0>0&&Math.abs(bx)<X&&Math.abs(by)<Y;
   let mask=false,opaque=false,edge=false,seam=false,frame=0,tx=0,ty=0;
   if(!print){
    const tt=tNumer/(dx*n[0]+dy*n[1]+dz*n[2]);
    if(tt>0&&tt<t0){const px=a+dx*tt,py=b+dy*tt,pz=c+dz*tt;
     tx=px*u[0]+py*u[1]+pz*u[2];ty=px*v[0]+py*v[1]+pz*v[2];
     mask=Math.abs(tx)<X&&Math.abs(ty)<Y;
     if(mask){opaque=upper(tx,ty)>=1/FRAMES;edge=X-Math.abs(tx)<.85||Y-Math.abs(ty)<.85;seam=!reef&&(Math.abs(tx)<.32||Math.abs(ty)<.32);}
    }
   }
   if(base){
    frame=Math.floor(lower(bx,by)*FRAMES);
    const ti=((Math.floor((Y-by)/BASE_D*TH))*TW+Math.floor((bx+X)/BASE_W*TW))*4,t=textures[frame];
    const shade=mask&&opaque?(reef?.48:.37):1.13;
    pix[idx]=Math.min(255,t[ti]*shade);pix[idx+1]=Math.min(255,t[ti+1]*shade);pix[idx+2]=Math.min(255,t[ti+2]*shade);pix[idx+3]=255;
   }else if(mask&&opaque){pix[idx]=29;pix[idx+1]=22;pix[idx+2]=43;pix[idx+3]=220;}
   else{pix[idx+3]=0;}
   if(edge||seam){pix[idx]=edge?163:220;pix[idx+1]=edge?145:178;pix[idx+2]=edge?191:235;pix[idx+3]=edge?238:155;}
  }
 }
 ctx.putImageData(data,0,0);
 const base=CL.map(([x,y])=>project([x,y,0]));
 quad=CL.map(([x,y])=>project(to(x,y)));
 ctx.lineWidth=1.3;poly(base,'#746285');if(!print)poly(quad,gesture?.kind==='plate'?'#ffcf68':'#d9bbee');
 if(!print)for(let i=0;i<4;i++){
  const A=base[i],B=quad[i];ctx.strokeStyle='#ad8dbcbd';ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(...A);ctx.lineTo(...B);ctx.stroke();
  for(const p of [A,B]){ctx.beginPath();ctx.fillStyle=p===B?'#ffcb69':'#a986c4';ctx.arc(...p,3.1,0,Math.PI*2);ctx.fill();}
 }
 text();
 if(walk)request();
}
function stop(){if(walk){walk=false;$('walk').setAttribute('aria-pressed','false');$('walk').textContent='Walk past';request();}}
function coords(e){const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height];}
function stats(list){const [a,b]=list;return b?{x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,len:Math.max(1,Math.hypot(b[0]-a[0],b[1]-a[1])),ang:Math.atan2(b[1]-a[1],b[0]-a[0])}:{x:a[0],y:a[1],len:1,ang:0};}
function begin(){const pts=[...pointer.values()];if(!pts.length||!poseLens)return;
 gesture={kind:print?'orbit':modeFor(mode,pts,quad),stats:stats(pts),cam:{...cam},plate:{...plate},lens:poseLens,count:pts.length};
 request();
}
canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0||pointer.size>=2)return;
 stop();canvas.setPointerCapture(e.pointerId);pointer.set(e.pointerId,coords(e));if(!blocked)begin();});
canvas.addEventListener('pointermove',e=>{if(!pointer.has(e.pointerId))return;pointer.set(e.pointerId,coords(e));
 if(blocked||!gesture)return;const now=stats([...pointer.values()]),old=gesture.stats,dx=now.x-old.x,dy=now.y-old.y;
 const scale=Math.min(canvas.width/195,canvas.height/153)*gesture.cam.zoom;
 if(gesture.kind==='plate'){
  const {R,U}=gesture.lens, inv=1/Math.max(.60,Math.sin(gesture.cam.elev));
  set('x',gesture.plate.x+(R[0]*dx-U[0]*dy*inv)/scale);
  set('y',gesture.plate.y+(R[1]*dx-U[1]*dy*inv)/scale);
  if(gesture.count===2){set('twist',gesture.plate.twist-turn(now.ang,old.ang)*180/Math.PI);set('gap',gesture.plate.gap+(now.len-old.len)/scale);}
 }else{
  cam.az=gesture.cam.az-dx*.009;cam.elev=clamp(gesture.cam.elev+dy*.008,.40,1.49);
  if(gesture.count===2){set('zoom',gesture.cam.zoom*now.len/old.len);cam.roll=gesture.cam.roll+turn(now.ang,old.ang);}
 }
 request();
});
function release(e){if(!pointer.delete(e.pointerId))return;
 if(gesture?.kind==='plate'){save();if(pointer.size)blocked=true;}
 gesture=null;if(!pointer.size)blocked=false;else if(!blocked)begin();request();
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,release);
canvas.addEventListener('wheel',e=>{e.preventDefault();stop();set('zoom',cam.zoom*Math.exp(-e.deltaY*.002));request()},{passive:false});
canvas.addEventListener('keydown',e=>{
 const X=(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0),Y=(e.key==='ArrowUp'?1:e.key==='ArrowDown'?-1:0);
 if(X||Y){e.preventDefault();stop();if(mode==='plate'&&!print){set('x',plate.x+X*2);set('y',plate.y+Y*2);save();}else{cam.az-=X*.055;cam.elev=clamp(cam.elev+Y*.045,.4,1.49);}request();}
 if(e.key==='+'||e.key==='-'||e.key==='='){e.preventDefault();set('zoom',cam.zoom+(e.key==='-'?-.09:.09));request();}
});
for(const btn of document.querySelectorAll('[data-mode]'))btn.onclick=()=>{mode=btn.dataset.mode;for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b===btn));request();};
for(const v of vars){$(v).oninput=()=>{stop();set(v,+$(v).value);request()};$(v).onchange=save;}
$('resetView').onclick=()=>{stop();Object.assign(cam,CAM);request()};
$('resetPlate').onclick=()=>{Object.assign(plate,PLATE);save();request()};
$('print').onclick=()=>{print=!print;$('print').setAttribute('aria-pressed',String(print));$('print').textContent=print?'Show slotted plate':'Show lower print';request()};
$('walk').onclick=()=>{if(walk){stop();return;} savedAz=cam.az;savedElev=cam.elev;from=performance.now();walk=true;$('walk').setAttribute('aria-pressed','true');$('walk').textContent='Pause';request();};
n.addEventListener?.('change',e=>{if(e.matches)stop()});
function chooseScene(newScene){
 scene=newScene;document.body.dataset.scene=scene;stop();
 const rf=scene==='reef';
 $('title').innerHTML=rf?'Scanimation <em>Reef</em>':'Butterfly <em>in four directions</em>';
 $('desc').textContent=rf?'Glide past the reef, then get closer. Tiny schools flicker between bigger jellyfish and octopuses.':'One butterfly cut into four motion zones. Walk the camera around it, then move the slotted plate and look again.';
 $('directions').hidden=rf;
 canvas.setAttribute('aria-label',rf?'Interactive 3D scanimation reef. Use arrow keys to orbit, plus or minus to move closer. In Plate mode arrows move the upper grid.':'Interactive perspective view of a four-section scanimation butterfly. Use arrow keys to orbit, plus or minus to zoom. In Plate mode arrows move the upper grid.');
 for(const btn of document.querySelectorAll('[data-select]'))btn.setAttribute('aria-pressed',String(btn.dataset.select===scene));request();
}
for(const btn of document.querySelectorAll('[data-select]'))btn.onclick=()=>chooseScene(btn.dataset.select);
chooseScene(new URLSearchParams(location.search).get('scene')==='butterfly'?'butterfly':'reef');
new ResizeObserver(size).observe(canvas);size();
