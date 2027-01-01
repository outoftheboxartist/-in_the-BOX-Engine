import {instrumentSVG} from "../svgParser";
import {BONE_DISTANCE,BONE_FRAMES,BONE_GAP,BONE_STOPS,BONE_ZONES,boneGeometry} from "./boneOptics";
import {DEFAULT_FRAME_TRANSFORM,DEFAULT_GRID_POSE_3D,DEFAULT_PRINT_SPEC,type FrameSource,type ProjectData,type ViewerPath} from "../types";
import boneImage from "../assets/bone-current/bones.png?inline";

const spriteFiles=import.meta.glob("../assets/bone-current/fish-*.png",{eager:true,query:"?inline",import:"default"}) as Record<string,string>;
const X0=100,Y0=83,W=480,H=379,PAPER="#f9f8f4",STAMP="2026-12-15T12:00:00.000Z";
export const BONE_CURRENT_NAME="Bone Current";
const load=async(u:string)=>{const i=new Image();i.src=u;await i.decode();return i;};

function canvas(ratio=1.6){
 const surface=document.createElement("canvas");surface.width=Math.round(W*ratio);surface.height=Math.round(H*ratio);
 const p=surface.getContext("2d")!;
 p.scale(surface.width/W,surface.height/H);p.translate(-X0,-Y0);
 return {surface,p};
}
const ellipse=(p:CanvasRenderingContext2D,x:number,y:number,rx:number,ry:number)=>{
 p.beginPath();p.ellipse(x,y,rx,ry,0,0,Math.PI*2);p.fill();
};
function front(bones:HTMLImageElement){
 const {surface,p}=canvas(2.3);
 p.fillStyle=PAPER;p.fillRect(X0,Y0,W,H);
 p.drawImage(bones,X0,Y0,W,H);
 return surface.toDataURL("image/png");
}
function toned(im:HTMLImageElement,k:number){
 const c=document.createElement("canvas");c.width=im.width;c.height=im.height;
 const p=c.getContext("2d")!;p.drawImage(im,0,0);
 const data=p.getImageData(0,0,c.width,c.height), d=data.data;
 const tone=[0,.02,.22,.45,.72,.91,1][k];
 const negative=[0,0,.12,.32,.68,.92,1][k];
 for(let x=0;x<d.length;x+=4){
   const lum=d[x]/255;
   const charcoal=12+155*lum,pink=113+142*Math.pow(lum,.60), rose=9+76*lum, blue=68+130*lum;
   const grey=charcoal*(1-negative)+(16+216*lum)*negative;
   d[x]=grey+(pink-grey)*tone;d[x+1]=grey+(rose-grey)*tone;d[x+2]=grey+(blue-grey)*tone;
 }
 p.putImageData(data,0,0);return c;
}
function swim(p:CanvasRenderingContext2D,sprite:HTMLCanvasElement,x:number,y:number,width:number,t:number,i:number,roll:number,alpha=1){
 const height=sprite.height/sprite.width*width;
 p.save();p.globalAlpha=alpha;p.translate(x,y);p.rotate(roll);
 // The photo faces right. Flip before applying a delayed wave that strengthens toward the real tail.
 p.scale(-1,1);
 const n=Math.max(16,Math.round(width*.8));
 const frequency=1.33+i%3*.23;
 for(let j=0;j<n;j++){
   const from=sprite.width*j/n,span=sprite.width/n;
   const u=j/(n-1),a=Math.pow(1-u,1.82);
   const bend=Math.sin(t*frequency*2*Math.PI-u*4.6+i*.81)*a*height*.24;
   p.drawImage(sprite,from,0,Math.min(span+.4,sprite.width-from),sprite.height,-width*.5+u*(width-width/n),-height*.5+bend,width/n+.40,height);
 }
 p.restore();
}
const school=[
 {x:474,y:208,width:72,pace:85,amp:6,size:1},
 {x:418,y:274,width:78,pace:82,amp:8,size:1},
 {x:360,y:303,width:78,pace:111,amp:11,size:1},
 {x:425,y:329,width:72,pace:97,amp:8,size:1},
 {x:293,y:226,width:53,pace:126,amp:4,size:1},
 {x:507,y:311,width:55,pace:138,amp:9,size:1},
 {x:384,y:166,width:76,pace:53,amp:6,size:1},
];
function shoalFrame(bones:HTMLImageElement,sprites:HTMLImageElement[],k:number){
 const {surface,p}=canvas(),t=k/(BONE_FRAMES-1);
 if(k===0){p.fillStyle=PAPER;p.fillRect(X0,Y0,W,H);p.drawImage(bones,X0,Y0,W,H);return surface.toDataURL("image/webp",.94);}
 const backdrop=[250,244,215,153,82,25,7][k];
 p.fillStyle=`rgb(${backdrop},${backdrop},${backdrop})`;p.fillRect(X0,Y0,W,H);
 if(k<5){
  p.save();p.globalAlpha=[1,.32,.22,.13,.07][k];p.drawImage(bones,X0,Y0,W,H);p.restore();
 }
 for(let i=0;i<school.length;i++){
  const f=school[i], u=(t*.89+t*t*.11),dy=Math.sin(2*Math.PI*(t*(i%3*.22+.68)+i*.17));
  const x=f.x-f.pace*u+(i%2===0?2:-2)*Math.sin(t*4),y=f.y+f.amp*dy+i%3*(t-.5);
  swim(p,toned(sprites[i],k),x,y,f.width*(.94+.06*dy),t,i,.10*dy-.018*i,k===1?.80:1);
 }
 return surface.toDataURL("image/webp",.94);
}
function drawShark(p:CanvasRenderingContext2D,x:number,y:number,d:number,k:number){
 const wave=Math.sin(k*1.6)*4.1,tw=Math.sin(k*1.6-1.1);
 p.save();p.translate(x,y);p.rotate(Math.sin(k*.83)*.11);p.scale(d,d);
 const shape=()=>{
  p.beginPath();p.moveTo(0,-15);p.bezierCurveTo(-4.6,-15,-5.8,-11.6,-4.9,-7.1);p.lineTo(-4.3,-3.0);
  p.bezierCurveTo(-5.5,-1.1,-10.0,1.6,-11.8,4.9);p.quadraticCurveTo(-8.6,4.9,-4.7,3.1);
  p.bezierCurveTo(-3.4,7.2,-2.4,10.7,wave*.77,14.1);
  p.bezierCurveTo(wave*.77-2,16.9,wave*1.30-2,20.2,wave*1.20-1.9,21.1);
  p.bezierCurveTo(wave*1.33-1,20.5,wave*1.52+1.9,16.3,wave*.85+1.1,13.9);
  p.bezierCurveTo(3.8,9.9,4.7,6.5,5.0,3.3);p.quadraticCurveTo(8.9,3.9,11.0,5.3);
  p.bezierCurveTo(11.1,1.6,6.9,-.6,4.9,-2.7);p.bezierCurveTo(4.4,-7.0,6.0,-13.9,0,-15);p.closePath();
 };
 p.save();p.translate(2.2,1.2);p.fillStyle="rgba(4,9,15,.31)";shape();p.fill();p.restore();
 const g=p.createLinearGradient(-7,0,7,0);g.addColorStop(0,"#414851");g.addColorStop(.48,"#a1a7a7");g.addColorStop(1,"#292f36");
 p.fillStyle=g;shape();p.fill();
 p.strokeStyle="#15171b";p.lineWidth=.54;p.stroke();
 p.fillStyle="#101318";ellipse(p,-3.4,-9.8,.6,.56);ellipse(p,3.6,-9.6,.6,.56);
 p.strokeStyle="rgba(234,239,240,.66)";p.lineWidth=.44;
 p.beginPath();p.moveTo(-.3,-11.9);p.bezierCurveTo(-1.8,-6,1.4,4.2,wave*.68,11.7);p.stroke();
 p.strokeStyle="rgba(20,25,29,.45)";p.lineWidth=.45;
 for(let i=0;i<4;i++){const sy=-5.2+i*.71;p.beginPath();p.moveTo(-3.7,sy);p.lineTo(-2.0,sy+.7);p.moveTo(3.6,sy);p.lineTo(2.2,sy+.7+tw*.08);p.stroke();}
 p.restore();
}
function eyeFrame(bones:HTMLImageElement,k:number){
 const {surface,p}=canvas(1.75);p.fillStyle=PAPER;p.fillRect(X0,Y0,W,H);p.drawImage(bones,X0,Y0,W,H);
 if(k>0){
  const shade=p.createLinearGradient(478,251,511,282);shade.addColorStop(0,"#a5adb2");shade.addColorStop(1,"#687884");
  p.fillStyle=shade;p.fillRect(472,249,46,38);
  p.save();p.beginPath();p.rect(472,249,46,38);p.clip();
  for(let i=0;i<13;i++){
   const y=246+i*3.4+k*.55;p.strokeStyle=i%2?"rgba(230,240,246,.55)":"rgba(224,232,241,.33)";p.lineWidth=.38;
   p.beginPath();p.moveTo(469,y);p.bezierCurveTo(483,y-3,496,y+6,511,y+.8);p.lineTo(522,y-2);p.stroke();
  }
  drawShark(p,493+Math.sin(k*.8)*1.8,277-(k-1)*4.2,.78-k*.023,k);
  p.restore();
 }
 return surface.toDataURL("image/webp",.95);
}

export async function makeBoneCurrent():Promise<ProjectData>{
  const bones=await load(boneImage);
  const sprites=await Promise.all(Array.from({length:7},(_,i)=>load(spriteFiles[`../assets/bone-current/fish-${i}.png`])));
  const ink=front(bones);
  const raw=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${X0} ${Y0} ${W} ${H}" data-inthebox-registered-mural="true" data-inthebox-phase-field="bone-current" data-inthebox-color-match="true"><image data-inthebox-mask-art="true" href="${ink}" x="${X0}" y="${Y0}" width="${W}" height="${H}" pointer-events="none"/>${BONE_ZONES.map(z=>z.path).join("")}</svg>`;
  const {zones,instrumentedSvgContent}=instrumentSVG(raw);
  const frames=Array.from({length:BONE_FRAMES},(_,k)=>shoalFrame(bones,sprites,k));
  const shark=Array.from({length:BONE_FRAMES},(_,k)=>eyeFrame(bones,k));
  const frameSources:Record<string,FrameSource>={
    "tailbound-shoal":{id:"tailbound-shoal",name:"Tailbound school · black to pink",kind:"images",width:768,height:606,frames,createdAt:STAMP},
    "upward-shark":{id:"upward-shark",name:"Shark from above · swimming up",kind:"images",width:840,height:663,frames:shark,createdAt:STAMP},
  };
  const viewerPaths:ViewerPath[]=BONE_STOPS.slice(1).map((v,i)=>({id:`bone-route-${i}`,name:v.name,preset:"custom",viewingDistanceMm:BONE_DISTANCE,waypoints:[{xMm:0,yMm:0},{xMm:v.xMm,yMm:v.yMm}]}));
  return {schemaVersion:"2.0",fileName:"bone-current.svg",projectName:BONE_CURRENT_NAME,updatedAt:STAMP,svgContent:instrumentedSvgContent,originalSvgContent:raw,zones,
    settings:Object.fromEntries(zones.map((z,i)=>{
      const q=BONE_ZONES.find(z0=>z0.id===z.originalId)!;
      const frames=q.id.startsWith("tail-")?4:5;
      return [z.id,{zoneId:z.id,tagName:z.tagName,originalId:z.originalId,zoneName:q.name,...boneGeometry(q.angle,q.eye,frames),phase:0,zOrder:i,
        sourceId:q.eye?"upward-shark":"tailbound-shoal",selectedFrameIndices:frames===4?[0,2,4,6]:[0,2,3,4,6],lockToCommonAnchor:true,frameTransform:{...DEFAULT_FRAME_TRANSFORM},
        notes:q.eye?"The skull around the socket is opaque. Raise your view; the shark swims toward the top.":"At center the original bone artwork is registered. A left walk toward the tail reveals the swimming school through clear slits."}];
    })),frameSources,viewerPaths,commonAnchor:{x:X0+W/2,y:Y0+H/2},
    printSpec:{...DEFAULT_PRINT_SPEC,widthMm:241.3,heightMm:190.5,marginMm:0,plateGapMm:BONE_GAP,calibrationDistanceMm:BONE_DISTANCE,paperColor:"#08090b",includeRegistrationMarks:false},
    gridPose3D:{...DEFAULT_GRID_POSE_3D,gapMm:BONE_GAP},
    savedGridPoses:[{id:"bone-flat",name:"Registered flat · 15 mm",pose:{...DEFAULT_GRID_POSE_3D,gapMm:BONE_GAP}}]
  };
}
