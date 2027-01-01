import {cubicBezier} from "motion";
import {instrumentSVG} from "../svgParser";
import type {FrameSource, ProjectData} from "../types";
import {loadReference} from "../components/ReferenceStudio";
import {writeEditorArt} from "./editorArtLayers";
import {makeCleanMeasuredFrame,MEASURED_FRAME} from "./measuredFrame";
import {type StudioInk,type StudioMark,studioHome,MARK_ROUTE} from "./walkaroundStudioState";
import {BALL,CHAPTERS,D,DIR,EYE_STEP,MICRO_CELLS,MICRO_FRAME_COUNT,MICRO_PITCH,MICRO_WIDTH,REAR_STEP,STEPS,THRESHOLD,thresholdSlot,microEye} from "./thresholdOptics";
import signature from "../assets/split-smile/front-signature.png?inline";

const {widthMm:W,heightMm:H}=MEASURED_FRAME;
const PALETTE=["#6aeaff","#4edbae","#d3ff75","#ffd85d","#ff8457","#ff6faa","#b388ff","#558dff"];
const release=cubicBezier(.77,0,.175,1);
const font="900";
const make=(w:number,h:number)=>{const c=document.createElement("canvas");c.width=w;c.height=h;return c;};
const master=()=>make(1440,Math.round(1440*H/W));
const radians=Math.PI*2;
function reset(c:HTMLCanvasElement){
 const ctx=c.getContext("2d")!;
 ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,c.width,c.height);
 ctx.setTransform(c.width/W,0,0,c.height/H,0,0);
 return ctx;
}
function ellipse(g:CanvasRenderingContext2D,x:number,y:number,a:number,b:number,angle:number,color:string){
 g.beginPath();g.ellipse(x,y,a,b,angle,0,radians);g.fillStyle=color;g.fill();
}
function stroke(g:CanvasRenderingContext2D,p:Path2D,color:string,width:number,opacity=1){
 g.globalAlpha=opacity;g.lineWidth=width;g.lineCap="round";g.lineJoin="round";g.strokeStyle=color;g.stroke(p);g.globalAlpha=1;
}
function bloom(g:CanvasRenderingContext2D,frame:number){
 const t=release(Math.min(1,(Math.abs(frame)+.2)/3.3));
 const direction=frame<0?-1:1;
 // Full-width color lobes survive the narrow apertures much better than filigree.
 for(let k=0;k<7;k++){
   const a=direction*(k*.76-1.95)+t*.35,rx=(19+35*t),ry=(6.5+4*t);
   const x=Math.cos(a)*rx*1.05,y=Math.sin(a)*rx*.66;
   g.save();g.translate(x,y);g.rotate(a+1.12);
   const halo=g.createRadialGradient(0,0,0,0,0,19);
   const color=PALETTE[(k+(frame<0?4:0))%PALETTE.length];
   halo.addColorStop(0,color);halo.addColorStop(.48,color+"b0");halo.addColorStop(1,color+"00");
   g.scale(1.35,ry/14);g.fillStyle=halo;
   g.beginPath();g.ellipse(0,0,25,19,0,0,radians);g.fill();g.restore();
 }
 // A single illuminated ribbon breaks into color only as the viewer supplies travel.
 for(let j=0;j<12;j++){
   const p=new Path2D(),q=new Path2D();
   const color=PALETTE[(j+(frame<0?4:0))%PALETTE.length];
   const turn=(j-5.5)*.26+direction*t*1.1;
   const span=(.20+.80*t)*(42+((j*19)%62));
   const start=(j-5.5)*1.5;
   let x=0,y=0;
   for(let i=0;i<=66;i++){
     const u=i/66;
     x=direction*(2+(span*u)*Math.cos(turn+.87*u));
     y=start+span*u*Math.sin(turn+.87*u)*.78+direction*Math.sin(u*4.6+j*.5)*(3+8*t)*u;
     if(i===0)p.moveTo(x,y);else p.lineTo(x,y);
     if(i===57)q.moveTo(x,y);if(i>57)q.lineTo(x,y);
   }
   stroke(g,p,color,8,.20+.15*t);stroke(g,p,color,4.0,.78);stroke(g,q,"#f8fff0",1.45,.80);
   ellipse(g,x,y,1.5+t*1.03,1.5+t*1.03,0,color);
 }
 // Facets are deterministic. At a stop they freeze, never shimmer on a timer.
 for(let j=0;j<31;j++){
   const a=j*2.399963+frame*.021, r=(19+((j*37)%72))*(.20+.80*t);
   const x=Math.cos(a)*r*1.18,y=Math.sin(a)*r*.82;
   if(Math.abs(x)<18&&Math.abs(y)<16)continue;
   g.fillStyle=PALETTE[j%PALETTE.length];g.globalAlpha=.27+.38*t;
   g.fillRect(x,y,.8+(j%3)*.52,.8+(j%3)*.45);g.globalAlpha=1;
 }
}
function number(g:CanvasRenderingContext2D,n:number,dim:boolean){
 g.save();g.translate(8.6,-.75);
 // A quiet graphite index at Home, brighter mathematical coordinates off-axis.
 g.textAlign="center";g.textBaseline="middle";g.font=font+" 17px monospace";
 g.lineWidth=4.2;g.strokeStyle="#000000";g.strokeText(String(n),0,0);
 g.fillStyle=dim?"#66686e":"#e9fff8";g.fillText(String(n),0,0);g.restore();
}
function rearMonogram(g:CanvasRenderingContext2D,logo:HTMLCanvasElement,k:number){
 const t=.82;
 g.save();g.translate(-13,29);g.rotate(-.14+t*.14);
 const w=65+36*t,h=w*46/121;
 const path=new Path2D();
 for(let j=0;j<6;j++){
   const x=-w/2+j*w/5,y=h/2+5+j*.4;
   path.moveTo(x,y);path.lineTo(x,y+5);path.lineTo(x+(j-2.5)*4,y+13);
 }
 stroke(g,path,"#73e2d8",.85,.7);
 const box=new Path2D();
 box.roundRect(-w*.54,-h*.58,w*1.08,h*1.16,3);
 g.fillStyle="#000";g.fill(box);stroke(g,box,"#82f0f2",.58,.70);
 g.drawImage(logo,-w/2,-h/2,w,h);g.restore();
}
function illustrations(g:CanvasRenderingContext2D,kind:"moth"|"nautilus"){
 if(kind==="moth"){
   g.translate(-63,-45);g.rotate(-.16);g.scale(1.12,1.12);g.lineJoin="round";
   for(const mirror of [-1,1]) {
     g.save();g.scale(mirror,1);
     const fore=new Path2D("M0 2 C8 -10 15 -23 33 -22 C39 -15 28 2 22 6 C15 12 7 9 0 5Z");
     const back=new Path2D("M1 4 C10 3 19 2 22 9 C27 19 20 23 15 23 C8 22 4 15 1 4Z");
     const fill=g.createLinearGradient(1,5,32,-20);fill.addColorStop(0,"#ff698b");fill.addColorStop(.49,"#a97dff");fill.addColorStop(.82,"#46e8e2");fill.addColorStop(1,"#f6ffad");
     g.fillStyle=fill;g.fill(fore);g.fillStyle="#f7a654";g.fill(back);stroke(g,fore,"#d7ffff",.9);stroke(g,back,"#ffc77f",.75);
     for(let j=0;j<4;j++){
       const vein=new Path2D();vein.moveTo(2,4);vein.quadraticCurveTo(12+j*1.2,1-j*4,19+j*3.9,-3-j*4.7);
       stroke(g,vein,"#283464",.56,.8);
     }
     ellipse(g,20,-10,4,2.2,-.55,"#172c57");ellipse(g,20,-10,1.4,1.1,-.55,"#f4ed9c");
     stroke(g,new Path2D("M0 -4 Q7 -18 12 -14"),"#f6eea0",.78);
     g.restore();
   }
   ellipse(g,0,2,2.5,10,0,"#f3ffd0");
 }else{
   g.translate(58,-43);g.rotate(.23);g.scale(1.14,1.14);
   const shell=new Path2D();
   for(let i=0;i<=150;i++){const a=i/150*5.8*Math.PI,r=1.6*Math.exp(a*.146),x=r*Math.cos(a),y=r*Math.sin(a);if(i===0)shell.moveTo(x,y);else shell.lineTo(x,y);}
   ellipse(g,0,0,22,18,0,"#35122b");stroke(g,shell,"#ff6ca9",5.6,.5);stroke(g,shell,"#ffca78",2.45,.98);stroke(g,shell,"#fff7ca",.85);
   for(let j=0;j<13;j++){const a=j*.49,p=new Path2D();p.moveTo(Math.cos(a)*7,Math.sin(a)*6);p.quadraticCurveTo(Math.cos(a+.3)*14,Math.sin(a+.3)*12,Math.cos(a+.50)*20,Math.sin(a+.50)*16);stroke(g,p,PALETTE[(j+2)%8],.7,.94);}
   for(let j=0;j<5;j++){const p=new Path2D();p.moveTo(15,4+j*1.7);p.bezierCurveTo(24,10+j,26,3+j*3,32,9+j*2.7);stroke(g,p,"#ff9472",1-j*.12,.94);}
 }
}
function drawBall(c:HTMLCanvasElement,i:number){
 const g=reset(c), pose=BALL[i];if(!pose)return;
 const zone=MICRO_CELLS[pose.zone],x=zone.x+zone.side*.50,y=zone.y+zone.side*.5+pose.offset;
 ellipse(g,x,y,pose.rx+1.38,pose.ry+1.38,.08,pose.color+"66");
 ellipse(g,x,y,pose.rx,pose.ry,.08,pose.color);
 ellipse(g,x-.7,y-.60,1.04,.86,.06,"#f8ffe5");
 if(i===1||i===3||i===4)ellipse(g,x+1.1,y+(i===4?-3.7:3.8),.58,1.02,.15,pose.color+"bb");
}
export async function makeThresholdArtwork():Promise<ProjectData>{
 const p=makeCleanMeasuredFrame(), logo=make(121,46),ctx=logo.getContext("2d")!;
 const im=await loadReference(signature);ctx.drawImage(im,458,379,121,46,0,0,121,46);
 const ink=ctx.getImageData(0,0,121,46);
 for(let i=0;i<ink.data.length;i+=4)ink.data.set((i/4)%121<40?[255,50,66]:(i/4)%121<73?[60,248,105]:[255,223,44],i);
 ctx.putImageData(ink,0,0);
 const raw=p.originalSvgContent.replace("<svg ",`<svg ${THRESHOLD}="true" data-inthebox-plain-gallery="true" data-inthebox-color-match="true" data-inthebox-registered-mural="true" `);
 const doc=new DOMParser().parseFromString(raw,"image/svg+xml");
 await writeEditorArt(doc.documentElement,[{id:"signature-front",name:"OTB · red / green / yellow",side:"top",photo:logo.toDataURL(),x:38.75,y:39.5,scale:.167,rotation:0,hidden:false}],["top"]);
 const svg=new XMLSerializer().serializeToString(doc);
 const c=master(),frames=STEPS.map(k=>{
   const g=reset(c);
   g.translate(W/2-k*REAR_STEP*DIR.x,H/2-k*REAR_STEP*DIR.y);
   if(k!==0)bloom(g,k);
   if(k===3)rearMonogram(g,logo,k);
   const n=CHAPTERS.findIndex(x=>x.k===k);
   if(n!==-1)number(g,n+1,k===0);
   return c.toDataURL("image/webp",.95);
 });
 const now=new Date().toISOString();
 const source:FrameSource={id:"threshold-master",name:"Threshold · opening, spectrum & rear OTB",kind:"procedural",width:c.width,height:c.height,frames,createdAt:now};
 const chapterMarks:StudioMark[]=CHAPTERS.map(({k},i)=>i===0?{...studioHome(D),holdS:.65}:{
    id:`threshold-${i+1}`,eye:{xMm:k*DIR.x*EYE_STEP,yMm:-k*DIR.y*EYE_STEP,zMm:D},target:{xMm:0,yMm:0,zMm:0},holdS:i===2||i===4?1.3:.55,
 });
 const microMarks:StudioMark[]=Array.from({length:MICRO_FRAME_COUNT},(_,i)=>{
   const eye=microEye(i);
   return {id:`threshold-micro-${i+1}`,eye,target:{...eye,zMm:0},holdS:.16,fovDeg:42};
 });
 const pause=(kind:"moth"|"nautilus",mark:StudioMark):StudioInk=>{
   const g=reset(c);g.translate(W/2,H/2);illustrations(g,kind);
   return {id:`threshold-${kind}-ink`,label:kind==="moth"?"Lantern moth · pause 3":"Nautilus · pause 5",layer:"back",frames:[c.toDataURL()],markIds:[mark.id],hideAtHome:true};
 };
 const drawings=[pause("moth",chapterMarks[2]),pause("nautilus",chapterMarks[4]),{
   id:"threshold-micro-ink",label:"Micro bounce · 8/3 → gap → 10/3",layer:"back" as const,hideAtHome:true,
   frames:microMarks.map((_,i)=>{drawBall(c,i);return c.toDataURL();}),markIds:microMarks.map(m=>m.id)
 }];
 const settings=Object.fromEntries(Object.entries(p.settings).map(([id,v])=>{
   const micro=MICRO_CELLS.find(cell=>cell.id===id);
   if(micro)return [id,{...v,frameCount:MICRO_FRAME_COUNT,slitPitchMm:MICRO_PITCH,windowWidth:MICRO_WIDTH,sourceId:"square-signals",
     phase:0,selectedFrameIndices:Array(MICRO_FRAME_COUNT).fill(0),notes:"Micro bounce pair. Both squares use identical vertical slits; the intervening square is a deliberate dark gap."}];
   if(id==="square-9-3")return [id,{...v,windowWidth:.12,notes:"Intentional dark gap between the two bounce windows."}];
   const o=thresholdSlot(v.revealDirection.angle);
   return [id,{...v,frameCount:STEPS.length,phase:0,slitPitchMm:o.pitch,windowWidth:o.width,sourceId:source.id,selectedFrameIndices:o.indices,
     notes:"Position-driven spectrum. The viewer’s movement advances the printed frames."}];
 }));
 return {...p,projectName:"OTB / Threshold",fileName:"otb-threshold.svg",svgContent:instrumentSVG(svg).instrumentedSvgContent,originalSvgContent:svg,
   settings,frameSources:{...p.frameSources,[source.id]:source},printSpec:{...p.printSpec!,paperColor:"#000000"},
   viewerPaths:[{id:"threshold-sweep",name:"Forward through color",preset:"custom",viewingDistanceMm:D,waypoints:chapterMarks.slice(0,4).map(m=>({xMm:m.eye.xMm,yMm:-m.eye.yMm}))}],
   walkaroundStudio:{marks:[...chapterMarks,...microMarks],ink:drawings,timing:{[MARK_ROUTE]:{speed:.75,durationS:11}},printInk:true},updatedAt:now};
}
