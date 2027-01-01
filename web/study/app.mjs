import {baseW,baseD,stripe,frameCount,maskW,maskD,pitch,slit,makeRig,corners,segments,footprint} from './optics.mjs';
const $=id=>document.getElementById(id), ids=['tilt','yaw','gap','shiftX','shiftY','eye','eyeY'];
const C=$('view'), ctx=C.getContext('2d'), print=document.createElement('canvas'); print.width=C.width;print.height=C.height;
const g=print.getContext('2d'), scale=C.width/baseW;
const px=([x,y])=>[C.width/2+x*scale,C.height/2-y*scale];
for(let k=0;k<frameCount;k++){
 g.save();g.beginPath();for(let x=-baseW/2+k*stripe;x<baseW/2;x+=stripe*frameCount)g.rect((x+baseW/2)*scale,0,stripe*scale,C.height);g.clip();
 g.fillStyle='#282038';g.fillRect(0,0,C.width,C.height);
 g.strokeStyle='#392e4c';g.lineWidth=2;for(let y=45;y<360;y+=45){g.beginPath();g.moveTo(0,y);g.lineTo(480,y);g.stroke()}
 const x=135+k*70,y=181-[0,32,48,25][k];g.fillStyle=['#e6ff93','#93edff','#ff9ae2','#ffa77a'][k];
 g.beginPath();g.arc(x,y,46,0,Math.PI*2);g.fill();g.fillStyle='#211531';g.beginPath();g.arc(x-15,y-11,5,0,7);g.arc(x+15,y-11,5,0,7);g.fill();
 g.restore();
}
const bars=segments(), base=corners(baseW,baseD);
const iso=([x,y,z])=>[197+x*1.29+y*.77,184+x*.25-y*.44-z*1.64];
const points=ps=>ps.map(p=>iso(p).join(',')).join(' ');
const line=(a,b,color,width)=>'<line x1="'+iso(a)[0]+'" y1="'+iso(a)[1]+'" x2="'+iso(b)[0]+'" y2="'+iso(b)[1]+'" stroke="'+color+'" stroke-width="'+width+'" stroke-linecap="round"/>';
const region=(a,b,top)=>[top(a,-maskD/2),top(b,-maskD/2),top(b,maskD/2),top(a,maskD/2)];
function draw(){
 const [tilt,yaw,gap,shiftX,shiftY,eye,eyeY]=ids.map(id=>+$(id).value);
 const r=makeRig(tilt,yaw,gap,eye,shiftX,shiftY,eyeY);
 $('tiltv').textContent=tilt+'°';$('yawv').textContent=yaw+'°';$('gapv').textContent=Math.round(r.center)+' mm';for(const id of ['shiftX','shiftY','eye','eyeY'])$(id+'v').textContent=$(id).value+' mm';
 $('foot').textContent=footprint(r).toFixed(2)+' mm';$('limits').textContent=r.min.toFixed(0)+'–'+r.max.toFixed(0)+' mm';
 const top=corners(maskW,maskD,r.top);
 $('rig').innerHTML='<polygon points="'+points(base)+'" fill="#493566" stroke="#bba7dc" stroke-width="2"/>'+
 base.map((p,i)=>line(p,top[i],'#cdb4ff',3)+'<circle cx="'+iso(p)[0]+'" cy="'+iso(p)[1]+'" r="4" fill="#d4fa86"/>').join('')+
 '<polygon points="'+points(top)+'" fill="#d4fa86" fill-opacity=".27" stroke="#e2ffad" stroke-width="2"/>'+
 bars.map(([a,b])=>'<polygon points="'+points(region(a,b,r.top))+'" fill="#21192e" fill-opacity=".88"/>').join('')+top.map(p=>'<circle cx="'+iso(p)[0]+'" cy="'+iso(p)[1]+'" r="3.5" fill="#e7ffb8"/>').join('');
 ctx.drawImage(print,0,0);
 // Keep actual opaque regions as projected polygons; outside the finite mask the print remains exposed.
 ctx.fillStyle='#100c18';
 for(const [a,b] of bars){ const pp=region(a,b,r.top).map(r.project).map(px);ctx.beginPath();ctx.moveTo(...pp[0]);for(const p of pp.slice(1))ctx.lineTo(...p);ctx.closePath();ctx.fill(); }
}
let sweeper=0;
for(const [surface,xid,yid,mm] of [[$('rig'),'shiftX','shiftY',.25],[C,'eye','eyeY',1.65]]){
 let drag;
 surface.addEventListener('pointerdown',e=>{if(xid==='eye')stop();drag=[e.pointerId,e.clientX,e.clientY,+$(xid).value,+$(yid).value];surface.setPointerCapture(e.pointerId)});
 surface.addEventListener('pointermove',e=>{if(drag?.[0]!==e.pointerId)return;$(xid).value=Math.round(drag[3]+(e.clientX-drag[1])*mm);$(yid).value=Math.round(drag[4]-(e.clientY-drag[2])*mm);draw()});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(type,()=>{drag=null});
}
function stop(){cancelAnimationFrame(sweeper);sweeper=0;$('sweep').setAttribute('aria-pressed','false');$('sweep').textContent='Sweep viewer';}
for(const id of ids)$(id).addEventListener('input',()=>{if(id==='eye'||id==='eyeY')stop();draw()});
$('reset').onclick=()=>{stop();[0,0,35,0,0,0,0].forEach((v,i)=>$(ids[i]).value=v);draw()};
$('sweep').onclick=()=>{if(sweeper){stop();return}const start=performance.now();$('sweep').setAttribute('aria-pressed','true');$('sweep').textContent='Pause sweep'; const frame=t=>{$('eye').value=Math.round(83*Math.sin((t-start)/980));draw();sweeper=requestAnimationFrame(frame)};sweeper=requestAnimationFrame(frame)};
draw();
