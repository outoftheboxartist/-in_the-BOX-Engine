import inkSource from "../assets/bone-current/bones.png?inline";
import rays from "../assets/ray-eclipse/rays.json";
import {lunarFrame} from "./phaseStudies";
import {instrumentSVG} from "../svgParser";
import {DEFAULT_FRAME_TRANSFORM,DEFAULT_GRID_POSE_3D,DEFAULT_PRINT_SPEC,type FrameSource,type ProjectData,type ViewerPath} from "../types";

const X0=100,Y0=83,W=480,H=379,D=600,G=15;
const PAPER="#f9f8f4",INK="#090a0c";
const EYE="M478.5 267 Q478.6 260 484.7 256.5 Q488 253.1 495 253.6 Q504.6 253.2 507.4 260.4 Q510.7 268.0 508.6 273.4 Q503.2 279.8 494.0 280.1 Q484.8 281.0 481.0 275.2 Q478.8 272.5 478.5 267 Z";
const TOP="M235 232 C253 218 268 193 285 174 C306 151 324 134 350 133 C371 131 392 139 411 158 C435 182 454 212 478 234";
const BOTTOM="M235 263 C249 276 264 300 277 321 C303 355 328 370 353 365 C384 360 408 347 430 327 C456 305 472 291 483 286";
const stamp="2026-12-15T12:18:00.000Z";
export const RAY_PEEKS=[
  {name:"Center",xMm:0,yMm:0},
  {name:"Crescent",xMm:0,yMm:-24},
  {name:"Up · living outline",xMm:0,yMm:-48},
  {name:"Down · living outline",xMm:0,yMm:48},
] as const;
const image=async(u:string)=>{const i=new Image();i.src=u;await i.decode();return i;};
function paper(){
 const c=document.createElement("canvas");c.width=W*2;c.height=H*2;
 const p=c.getContext("2d")!;p.scale(2,2);p.translate(-X0,-Y0);
 return {c,p};
}
function opaque(p:CanvasRenderingContext2D,color=PAPER){p.fillStyle=color;p.fillRect(X0,Y0,W,H);}
function ribbon(d:string,half:number){
 // Trace each drawing stroke to an actual closed cut contour, not a bundle of parallel slices.
 const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg"),path=document.createElementNS(ns,"path");
 svg.style.cssText="position:fixed;left:-12000px;top:-12000px;opacity:0;pointer-events:none";
 svg.append(path);document.body.append(svg);path.setAttribute("d",d);
 let points:number[][]=[];
 try{
  const len=path.getTotalLength(),front:number[][]=[],back:number[][]=[];
  const n=Math.ceil(len/3);
  for(let j=0;j<=n;j++){
    const t=len*j/n,q=path.getPointAtLength(t),a=path.getPointAtLength(Math.max(0,t-.4)),b=path.getPointAtLength(Math.min(len,t+.4));
    const s=Math.hypot(b.x-a.x,b.y-a.y)||1,x=-(b.y-a.y)/s*half,y=(b.x-a.x)/s*half;
    front.push([q.x+x,q.y+y]);back.push([q.x-x,q.y-y]);
  }
  points=front.concat(back.reverse());
 }finally{svg.remove();}
 return points;
}
const verts=(p:number[][])=>p.map(v=>v.map(x=>Number(x.toFixed(2))).join(",")).join(" ");
async function eyePoses(){
 const moon=await image(lunarFrame(6));
 return [0,1,2,3,4].map(i=>{
   const {c,p}=paper();opaque(p);
   p.fillStyle=i===0?PAPER:INK;p.fillRect(473,248,43,39);
   if(i===1||i===4){
    p.save();p.translate(494.5,267);if(i===4)p.scale(-1,1);
    p.drawImage(moon,-16.5,-16.5,33,33);p.restore();
   }
   return c.toDataURL("image/png");
 });
}
export async function makeRayEclipse():Promise<ProjectData>{
 const original=await image(inkSource);
 const front=paper();opaque(front.p);front.p.drawImage(original,X0,Y0,W,H);
 // The socket is painted ink black; all white, crescent and dark poses come from the five rear strips.
 front.p.fillStyle=INK;front.p.fill(new Path2D(EYE));
 const exact=paper();exact.p.drawImage(original,X0,Y0,W,H);
 exact.p.globalCompositeOperation="destination-out";exact.p.fill(new Path2D(EYE));
 const contour=paper();contour.p.strokeStyle=INK;contour.p.lineWidth=1.9;contour.p.lineCap="round";contour.p.stroke(new Path2D(TOP));contour.p.stroke(new Path2D(BOTTOM));
 const direct=rays.map((ray,i)=>({id:`bone-ray-${i+1}`,points:ray.poly,name:`${ray.region} · bone ray ${i+1}`,tangent:ray.axis}));
 direct.push({id:"live-contour-top",points:ribbon(TOP,.72),name:"Upper living contour",tangent:0},{id:"live-contour-bottom",points:ribbon(BOTTOM,.72),name:"Lower living contour",tangent:0});
 const ims=[
   ["data-inthebox-mask-art",front.c.toDataURL("image/png"),""],
   ["data-inthebox-rear-ink",exact.c.toDataURL("image/png"),'display="none"'],
   ["data-inthebox-offset-ink",contour.c.toDataURL("image/png"),'display="none"'],
 ].map(([attr,url,hidden])=>`<image ${attr}="true" href="${url}" ${hidden} x="${X0}" y="${Y0}" width="${W}" height="${H}" pointer-events="none"/>`).join("");
 const raw=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${X0} ${Y0} ${W} ${H}" width="${W}" height="${H}" data-inthebox-registered-mural="true" data-inthebox-phase-field="bone-eclipse" data-inthebox-color-match="true">${ims}${direct.map(q=>`<polygon id="${q.id}" points="${verts(q.points)}" fill="${PAPER}"/>`).join("")}<path id="eclipse-socket" fill="#090a0c" d="${EYE}"/></svg>`;
 const {zones,instrumentedSvgContent}=instrumentSVG(raw);
 const frames=await eyePoses();
 const source:FrameSource={id:"socket-eclipse",name:"Eclipse Array · mirrored crescent in the socket",kind:"procedural",width:W*2,height:H*2,frames,createdAt:stamp};
 const paths:ViewerPath[]=[[-48,"Raise your view", "eclipse-rise"],[48,"Lower your view","eclipse-drop"]].map(([y,n,id])=>({id:String(id),name:String(n),preset:"custom",viewingDistanceMm:D,waypoints:[{xMm:0,yMm:0},{xMm:0,yMm:Number(y)}]}));
 const settings=Object.fromEntries(zones.map((z,i)=>{
   const cut=direct.find(q=>q.id===z.originalId),angle=cut?(cut.tangent+450)%360:90,a=angle*Math.PI/180;
   return [z.id,{zoneId:z.id,tagName:z.tagName,originalId:z.originalId,zoneName:cut?.name??"Freehand eye socket · horizontal eclipse",
     frameCount:cut?1:5,windowWidth:cut ? (cut.id.startsWith("live-") ? .724 : .51) : .62,
     slitPitchMm:cut?null:3,phase:0,zOrder:i,isStatic:!!cut,
     revealDirection:{angle,dx:Math.cos(a),dy:Math.sin(a)},sourceId:cut?null:source.id,selectedFrameIndices:cut?undefined:[0,1,2,3,4],
     lockToCommonAnchor:true,frameTransform:{...DEFAULT_FRAME_TRANSFORM},
     notes:cut?.id.startsWith("live-")?"Single thin outline opening. Reveals black rear ink only when looking above or below center.":cut?"The curved opening follows a traced bone. The spine and joints remain intact.":"White → crescent → black on either side, through horizontal slits."}];
 }));
 return {schemaVersion:"2.0",projectName:"Bone Eclipse",fileName:"bone-eclipse.svg",updatedAt:stamp,svgContent:instrumentedSvgContent,originalSvgContent:raw,zones,settings,frameSources:{[source.id]:source},
    printSpec:{...DEFAULT_PRINT_SPEC,widthMm:241.3,heightMm:190.5,marginMm:0,dpi:300,includeRegistrationMarks:false,calibrationDistanceMm:D,plateGapMm:G,paperColor:PAPER},
    commonAnchor:{x:X0+W/2,y:Y0+H/2},viewerPaths:paths,gridPose3D:{...DEFAULT_GRID_POSE_3D,gapMm:G},
    savedGridPoses:[{id:"eclipse-flat",name:"Flat 15 mm",pose:{...DEFAULT_GRID_POSE_3D,gapMm:G}}]};
}
