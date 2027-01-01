import { instrumentSVG } from "../svgParser";
import type { ProjectData, ViewerPath } from "../types";
import { makeCleanMeasuredFrame, MEASURED_FRAME } from "./measuredFrame";
import { CIRCUIT, circuitEye, circuitArtCompensation, circuitZoneOptics, STEP_MM, REAR_UNIT_MM } from "./livingCircuitOptics";
import { writeEditorArt } from "./editorArtLayers";
import { loadReference } from "../components/ReferenceStudio";
import signedOTB from "../assets/split-smile/front-signature.png?inline";

const BLACK="#06070b";
type P=[number,number];
type Flight={points:[P,P,P,P];delay:number;color:string;size:number};
const ORIGIN:P=[92,65];
const paths:Flight[]=[
  {points:[ORIGIN,[58,35],[8,86],[-59,49]],delay:0,color:"#4ddfff",size:6.7},
  {points:[ORIGIN,[118,20],[86,-30],[51,-67]],delay:.13,color:"#ffc35b",size:6.4},
  {points:[ORIGIN,[70,46],[56,3],[-26,-13]],delay:.29,color:"#f978d9",size:6.1},
];
function position(f:Flight,t:number):P{
  const u=1-t;
  const w=[u*u*u,3*u*u*t,3*u*t*t,t*t*t];
  return [0,1].map(i=>f.points.reduce((n,p,j)=>n+w[j]*p[i],0)) as P;
}
function flightDot(ctx:CanvasRenderingContext2D,f:Flight,p:number){
  const head=position(f,p);
  if(p>.035){
    const tail=Math.max(0,p-.115);
    ctx.lineCap="round";
    for(let i=0;i<8;i++){
      const a=position(f,tail+(p-tail)*i/8), b=position(f,tail+(p-tail)*(i+1)/8);
      ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);
      ctx.strokeStyle=f.color;ctx.globalAlpha=.42+.07*i;ctx.lineWidth=1.05+i*.32;ctx.stroke();
    }
    ctx.globalAlpha=1;
  }
  ctx.fillStyle=f.color;ctx.beginPath();ctx.arc(...head,f.size,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#fff7dd";ctx.beginPath();ctx.arc(...head,f.size*.47,0,Math.PI*2);ctx.fill();
}
function paintPose(pose:number,ctx:CanvasRenderingContext2D){
  const {widthMm:w,heightMm:h}=MEASURED_FRAME;
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);
  ctx.setTransform(ctx.canvas.width/w,0,0,ctx.canvas.height/h,0,0);
  const o=circuitArtCompensation(pose);
  ctx.translate(w/2+o.x,h/2+o.y);
  for(const flight of paths){
    const active=(pose-1)/4;
    if(pose===0||pose>5||active<flight.delay)continue;
    const local=(active-flight.delay)/(1-flight.delay);
    const p=local*.76+(local*local*(3-2*local))*.24;
    flightDot(ctx,flight,p);
  }
}
// These two reveals use separate, signed viewing axes; the rounded turns in
// the animal are authored as poses, not motion layered over the optical preview.
const ZONES=[
  {id:"turtle",name:"Upper-right · Sea turtle",angle:-22.5,x:74,y:-51,columns:[10,13],rows:[1,4]},
  {id:"fish",name:"Lower-left · Reef fish",angle:157.5,x:-70,y:45,columns:[2,5],rows:[7,10]},
] as const;
type Animal=typeof ZONES[number];
const axis=(z:Animal)=>({x:Math.cos(z.angle*Math.PI/180),y:Math.sin(z.angle*Math.PI/180)});
function animalEye(z:Animal,k:number){
  const u=axis(z);return {xMm:k*STEP_MM*u.x,yMm:k*STEP_MM*u.y};
}
function animalOptics(angle:number,z:Animal,count:number){
  const u=axis(z), r=angle*Math.PI/180,dot=u.x*Math.cos(r)+u.y*Math.sin(r),slot=REAR_UNIT_MM*Math.abs(dot);
  return {pitch:count*slot,width:slot*1.12,order:Array.from({length:count},(_,j)=>{
    const k=dot<0?(count-j)%count:j;
    return k>=3&&k<=7?k:0;
  })};
}
function drawAnimal(ctx:CanvasRenderingContext2D,z:Animal,k:number){
  const {widthMm:w,heightMm:h}=MEASURED_FRAME;
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);
  if(!k)return;
  ctx.setTransform(ctx.canvas.width/w,0,0,ctx.canvas.height/h,0,0);
  const u=axis(z);
  ctx.translate(w/2-k*REAR_UNIT_MM*u.x,h/2-k*REAR_UNIT_MM*u.y);
  const t=(k-3)/4;
  const x=z.x+(z.id==="turtle"?-1:1)*(t-.5)*15,y=z.y+2.7*Math.sin(t*5.9);
  const oval=(x:number,y:number,rx:number,ry:number,rot:number,fill:string)=>{
    ctx.fillStyle=fill;ctx.beginPath();ctx.ellipse(x,y,rx,ry,rot,0,Math.PI*2);ctx.fill();
  };
  const limb=(side:number,back:boolean,sweep:number)=>{
    ctx.save();ctx.translate(back?-11:7,side*(back?7:8));ctx.rotate(side*sweep);
    oval(back?-4:1,side*(back?4:8),back?7:5,back?4.1:11,side*.4,back?"#419a7a":"#77e3b2");ctx.restore();
  };
  const render=()=>{
    ctx.save();ctx.translate(x,y);ctx.rotate(z.id==="turtle"?-.64+Math.sin(t*4)*.10:-.14+Math.sin(t*5)*.12);
    if(z.id==="turtle"){
      const f=Math.sin(t*Math.PI*4);
      limb(-1,false,.52+f*.42);limb(1,false,.52-f*.42);limb(-1,true,.68-f*.20);limb(1,true,.68+f*.20);
      oval(15,0,7,4,0,"#62bd92");oval(20.7,0,6,4.7,0,"#9df3c5");
      oval(0,0,17,12,0,"#38b984");oval(1,0,13.2,9.5,0,"#8be9a5");
      ctx.strokeStyle="#327d66";ctx.lineWidth=1.3;
      ctx.beginPath();ctx.moveTo(-13,0);ctx.lineTo(-5,-6);ctx.lineTo(5,-6);ctx.lineTo(13,0);ctx.lineTo(5,6);ctx.lineTo(-5,6);ctx.closePath();
      ctx.moveTo(-6,6);ctx.lineTo(-5,-6);ctx.moveTo(5,-6);ctx.lineTo(5,6);ctx.stroke();
      oval(22,-2,.9,.8,0,"#091411");
    }else{
      const tail=Math.sin(t*Math.PI*3.4)*6;
      ctx.fillStyle="#ff9f65";ctx.beginPath();ctx.moveTo(-13,0);
      ctx.quadraticCurveTo(-24,tail*.55,-32,tail-10);ctx.lineTo(-29,tail);ctx.lineTo(-32,tail+10);
      ctx.quadraticCurveTo(-22,tail*.40,-13,3);ctx.fill();
      oval(-1,0,19,9,0,"#fa8366");oval(0,2,15.5,5.2,-.04,"#ffca86");
      oval(-4,-8,10,3,-.28,"#ff9c72");oval(-4,8,8,2,.25,"#ed7697");
      ctx.strokeStyle="#ffe1a6";ctx.lineWidth=2.5;
      for(const a of [-10,-4,2]){ctx.beginPath();ctx.moveTo(a,-7);ctx.quadraticCurveTo(a+5,0,a,6);ctx.stroke();}
      oval(11,-2,2,2,0,"#130f1a");oval(11.5,-2.5,.66,.66,0,"#fff1c6");
    }
    ctx.restore();
  };
  if(k===7){
    // Brief optical edge breakup, confined to the same cluster.
    for(let i=0;i<4;i++){
      ctx.save();ctx.beginPath();ctx.rect(x-40,y-17+i*8,82,5.3);ctx.clip();
      ctx.translate((i%2===0?1:-1)*(3+i*2),0);ctx.globalAlpha=.66;render();ctx.restore();
    }
  }else render();
}
export async function makeOTBFireflies():Promise<ProjectData>{
  const p=makeCleanMeasuredFrame(),canvas=document.createElement("canvas");
  canvas.width=1440;canvas.height=Math.round(canvas.width*MEASURED_FRAME.heightMm/MEASURED_FRAME.widthMm);
  const ctx=canvas.getContext("2d");if(!ctx)throw new Error("Cannot draw firefly poses.");
  const frames=Array.from({length:CIRCUIT.poses},(_,i)=>{paintPose(i,ctx);return canvas.toDataURL("image/webp",.94);});
  const animalFrames=Object.fromEntries(ZONES.map(z=>[z.id,Array.from({length:8},(_,i)=>{drawAnimal(ctx,z,i>=3?i:0);return canvas.toDataURL("image/webp",.94);})]));
  const svg=p.originalSvgContent.replace("<svg ","<svg data-inthebox-otb-fireflies=\"true\" data-inthebox-registered-mural=\"true\" data-inthebox-living-circuit=\"mixed\" ");
  const doc=new DOMParser().parseFromString(svg,"image/svg+xml");
  const logo=await loadReference(signedOTB);
  const crop=document.createElement("canvas");
  crop.width=121;crop.height=46;crop.getContext("2d")!.drawImage(logo,458,379,121,46,0,0,121,46);
  const ink=crop.getContext("2d")!,pixels=ink.getImageData(0,0,121,46);
  for(let i=0;i<pixels.data.length;i+=4){
    const x=(i/4)%121; const color=x<40?[255,58,63]:x<73?[255,222,36]:[52,143,255];
    pixels.data.set(color,i);
  }
  ink.putImageData(pixels,0,0);
  // One continuous rear decal, not interlaced or painted over the front cutouts.
  await writeEditorArt(doc.documentElement,[{id:"otb-rear-signature",name:"OTB signature · unsliced rear",side:"bottom",
    photo:crop.toDataURL("image/png"),x:34,y:39,scale:.255,rotation:0,hidden:false}],["bottom"]);
  const raw=new XMLSerializer().serializeToString(doc);
  const viewerPaths:ViewerPath[]=[{id:"otb-flight",name:"Follow the lights · diagonal right",preset:"custom",viewingDistanceMm:CIRCUIT.distanceMm,
    waypoints:[circuitEye(0),circuitEye(6)]},
    ...ZONES.map(z=>({id:z.id,name:z.name,preset:"custom" as const,viewingDistanceMm:CIRCUIT.distanceMm,waypoints:[animalEye(z,0),animalEye(z,7)]}))];
  return {...p,projectName:"OTB Fireflies · Measured Box",fileName:"otb-fireflies.svg",originalSvgContent:raw,svgContent:instrumentSVG(raw).instrumentedSvgContent,
    frameSources:{"otb-fireflies":{id:"otb-fireflies",name:"Three firefly routes · 8 registered poses",kind:"procedural",
      width:canvas.width,height:canvas.height,frames,createdAt:new Date().toISOString()},
      ...Object.fromEntries(ZONES.map(z=>[z.id,{id:z.id,name:z.name,kind:"procedural" as const,width:canvas.width,height:canvas.height,frames:animalFrames[z.id],createdAt:new Date().toISOString()}]))},
    settings:Object.fromEntries(Object.entries(p.settings).map(([id,v])=>{
      const [,r,c]=id.split("-").map(Number);
      const z=ZONES.find(z=>r>=z.rows[0]&&r<=z.rows[1]&&c>=z.columns[0]&&c<=z.columns[1]);
      if(z){
        const count=(r+c)%2===0?8:12;
        const o=animalOptics(v.revealDirection.angle,z,count);
        return [id,{...v,phase:0,frameCount:count,slitPitchMm:o.pitch,windowWidth:o.width,
          notes:z.name+" comes together off-axis; pose 0 is dark.",sourceId:z.id,selectedFrameIndices:o.order}];
      }
      const optics=circuitZoneOptics(v.revealDirection.angle);
      if(r>=10&&c>=11){
        // This stationary mark does not need narrow single-pose sampling.
        // Keep the same front directions / pitch, but allow more of the ink through.
        return [id,{...v,phase:0,frameCount:CIRCUIT.poses,slitPitchMm:optics.slitPitchMm,windowWidth:optics.slitPitchMm*.29,
          notes:"Wider corner slits to read the continuous rear OTB signature.",sourceId:"otb-fireflies",selectedFrameIndices:optics.order.map(()=>0)}];
      }
      return [id,{...v,phase:0,frameCount:CIRCUIT.poses,slitPitchMm:optics.slitPitchMm,windowWidth:optics.windowWidth,
        notes:"Unchanged mixed-direction front slits. Only the lights are interlaced; the OTB signature is continuous rear art.",
        sourceId:"otb-fireflies",selectedFrameIndices:optics.order}];
    })),
    viewerPaths,printSpec:{...p.printSpec!,paperColor:BLACK},updatedAt:new Date().toISOString()};
}
