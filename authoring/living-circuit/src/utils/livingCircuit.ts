import { instrumentSVG } from "../svgParser";
import type { ProjectData, ViewerPath } from "../types";
import { makeCleanMeasuredFrame, MEASURED_FRAME } from "./measuredFrame";
import { CIRCUIT, circuitEye, circuitArtCompensation, circuitZoneOptics } from "./livingCircuitOptics";

type P=[number,number];
type Trace={points:P[];color:string;delay:number};
const COLORS=["#63efff","#937bff","#ff71b1","#ffbc66","#96f3b0","#64a8ff"];
const TRACES:Trace[]=[-1,1].flatMap(s=>{
  const rows=s<0?[-73,-56,-39,-23,-7,8,26,43,60,73]:[-76,-60,-42,-26,-8,8,23,39,55,73];
  return rows.map((y,i)=>{
    const edge=[104,92,109,99,111,106,99,109,91,104][i];
    const bend=[23,32,43,61,71,78,64,52,37,26][i];
    const anchorY=5*(i-4.5);
    return {points:[[s*8,anchorY],[s*bend,anchorY],[s*(bend+Math.min(23,Math.abs(y-anchorY))),y],[s*edge,y]] as P[],
      color:COLORS[(i+(s===1?3:0))%COLORS.length],delay:[.085,.05,.12,.17,0,.02,.15,.10,.075,.13][i]+(s===1?.035:0)};
  });
});
export const GLITCHES=[{pose:3,x:-57,y:-39,w:11},{pose:4,x:74,y:24,w:11},{pose:5,x:-81,y:60,w:12},{pose:6,x:84,y:-42,w:11}];
export function branchProgress(pose:number,delay:number){
  return Math.max(0,Math.min(1,(pose/(CIRCUIT.poses-1)-delay)/(1-delay)));
}
function prefix(points:P[],p:number):P[]{
  const dist=points.slice(1).map((b,i)=>Math.hypot(b[0]-points[i][0],b[1]-points[i][1]));
  let n=dist.reduce((a,b)=>a+b,0)*p;
  const out=[points[0]];
  for(let i=0;i<dist.length;i++){
    const a=points[i],b=points[i+1],k=Math.min(1,n/dist[i]);
    out.push([a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k]);
    n-=dist[i]; if(n<=0)break;
  }
  return out;
}
const BLACK="#07090d";
function paintPose(pose:number,ctx:CanvasRenderingContext2D){
  const {widthMm:w,heightMm:h}=MEASURED_FRAME;
  ctx.setTransform(ctx.canvas.width/w,0,0,ctx.canvas.height/h,0,0);
  ctx.fillStyle=BLACK;ctx.fillRect(0,0,w,h);
  const offset=circuitArtCompensation(pose);
  ctx.translate(w/2+offset.x,h/2+offset.y);
  ctx.lineCap="round";ctx.lineJoin="round";
  const stroke=(pts:P[],color:string,width:number,opacity=1)=>{
    ctx.globalAlpha=opacity;ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
    ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();ctx.globalAlpha=1;
  };
  const dot=([x,y]:P,r:number,c:string)=>{ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();};
  const drawTraces=()=>{
    for(const trace of TRACES){
      const {points,color,delay}=trace;
      const progress=branchProgress(pose,delay);
      if(!progress)continue;
      const active=prefix(points,progress);
      stroke(active,color,5,.15);stroke(active,color,2.45,.84);stroke(active,color,.72,1);
      const head=active.at(-1)!;
      dot(head,progress===1?2:1.65,color);dot(head,.68,"#fcf4f5");
    }
    if(pose>0){
      const span=12+Math.min(93,pose*15);
      stroke([[-span,0],[span,0]],"#53eaff",5,.18);
      stroke([[-span,0],[span,0]],"#88f8ff",2.9);
      stroke([[-span,0],[span,0]],"#ffffff",.8,.8);
    }
  };
  drawTraces();
  const glitch=GLITCHES.find(g=>g.pose===pose);
  if(glitch){
    const delta=pose%2?CIRCUIT.glitchMm:-CIRCUIT.glitchMm;
    const {x,y,w:gw}=glitch;
    ctx.fillStyle=BLACK;ctx.fillRect(x-gw/2,y-4,gw,8);
    ctx.save();ctx.beginPath();ctx.rect(x-gw/2,y-4,gw,8);ctx.clip();
    ctx.translate(0,delta);drawTraces();ctx.restore();
  }
  // The core is drawn across the two center squares; the real center rib remains intact.
  ctx.fillStyle="#1c1025";ctx.fillRect(-8,-8,16,16);
  ctx.lineWidth=1.7;ctx.strokeStyle=pose===0?"#8c4a80":"#ff8bca";ctx.strokeRect(-8,-8,16,16);
  ctx.fillStyle=pose===0?"#b068a2":"#ffc8e7";ctx.fillRect(-4.8,-3.1,9.6,6.2);
}
export function makeLivingCircuit():ProjectData{
  const p=makeCleanMeasuredFrame(), canvas=document.createElement("canvas");
  canvas.width=1440;canvas.height=Math.round(canvas.width*MEASURED_FRAME.heightMm/MEASURED_FRAME.widthMm);
  const ctx=canvas.getContext("2d");if(!ctx)throw new Error("Cannot draw circuit poses.");
  const frames=Array.from({length:CIRCUIT.poses},(_,i)=>{paintPose(i,ctx);return canvas.toDataURL("image/webp",.95);});
  const svg=p.originalSvgContent.replace("<svg ","<svg data-inthebox-registered-mural=\"true\" data-inthebox-living-circuit=\"mixed\" ");
  const paths:ViewerPath[]=[{id:"circuit-center-out",name:"Ignition · diagonal right",preset:"custom",viewingDistanceMm:CIRCUIT.distanceMm,
    waypoints:[circuitEye(0),circuitEye(CIRCUIT.poses-1)]}];
  return {...p,projectName:"Living Circuit · Measured Box",fileName:"living-circuit.svg",originalSvgContent:svg,svgContent:instrumentSVG(svg).instrumentedSvgContent,
    frameSources:{"living-circuit":{id:"living-circuit",name:"Center-out circuit · 8 registered poses",kind:"procedural",
      width:canvas.width,height:canvas.height,frames,createdAt:new Date().toISOString()}},
    settings:Object.fromEntries(Object.entries(p.settings).map(([id,v])=>{
      const optics=circuitZoneOptics(v.revealDirection.angle);
      return [id,{...v,phase:0,frameCount:CIRCUIT.poses,slitPitchMm:optics.slitPitchMm,windowWidth:optics.windowWidth,
        notes:"Original square direction. Pitch follows the diagonal route so all eight circuit poses align. Glitch is in the rear artwork, not the slit geometry.",
        sourceId:"living-circuit",selectedFrameIndices:optics.order}];
    })),
    viewerPaths:paths,printSpec:{...p.printSpec!,paperColor:BLACK},updatedAt:new Date().toISOString()};
}
