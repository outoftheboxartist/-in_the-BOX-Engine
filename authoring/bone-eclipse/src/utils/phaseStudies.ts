import {instrumentSVG} from "../svgParser";
import {DEFAULT_FRAME_TRANSFORM,DEFAULT_GRID_POSE_3D,DEFAULT_PRINT_SPEC,type FrameSource,type ProjectData,type ViewerPath} from "../types";
import {binaryOptics,PHASE_DISTANCE,PHASE_GAP,PHASE_STOPS,ROUND_GLYPHS,SQUARE_GLYPHS,satelliteOptics,WITNESS_OPTICS,type PhaseOptics} from "./phaseGlyphs";
export type PhaseStudy = "eclipse-array" | "signal-pixels";
export const PHASE_TITLES={"eclipse-array":"Eclipse Array","signal-pixels":"Signal Pixels"} as const;
export const PHASE_COUNTS={"eclipse-array":91,"signal-pixels":102} as const;
const W=241.3,H=190.5,cx=W/2,cy=H/2,DARK="#090a0d";
const STAMP="2026-12-15T00:00:00.000Z";
type Cell={id:string;x:number;y:number;r:number;angleArt:number;optics:PhaseOptics;poses:number[];circle:boolean;name:string;note:string;src:string};
const guides:ViewerPath[]=PHASE_STOPS.slice(1).map((s,i)=>({
  id:`phase-path-${i+1}`,name:s.name,preset:"custom",viewingDistanceMm:PHASE_DISTANCE,
  waypoints:[{xMm:0,yMm:0},{xMm:s.xMm,yMm:s.yMm}],
}));
const phaseFor=(fraction:number)=>2+Math.max(0,Math.min(8,Math.round(fraction*8)));
const bright=[0,1] as const;
export function phaseCells(which:PhaseStudy):Cell[]{
  const circle=which==="eclipse-array", cells:Cell[]=[];
  const glyphs=circle?ROUND_GLYPHS:SQUARE_GLYPHS;
  for (let y=0;y<9;y++) for (let x=0;x<11;x++){
    if(circle&&x>=4&&x<=6&&y>=3&&y<=5)continue;
    const index=y*11+x, shuffle=(index*79+7)%183;
    const flags=glyphs.map(g=>g[y][x]==="#"),tag=flags.reduce((p,f,i)=>p+(f?2**i:0),0);
    const id=`cell-${x+1}-${y+1}`,u=cx+(x-5)*(circle?18.5:17.7),v=cy+(y-4)*(circle?17:15.45)-(circle?0:4.5);
    if(circle){
      const frames=[4,5,6,7,8][(index+Math.floor(index/7))%5], optics=satelliteOptics(frames,shuffle);
      const poses=Array.from({length:frames},(_,i)=>phaseFor(((i*3+index)%11)/10));
      poses[0]=phaseFor(.12+(index%5)*.085);
      flags.forEach((f,i)=>{poses[optics.slots[i+1]]=f?1:0;});
      cells.push({id,x:u,y:v,r:4.91+((index*11)%7)*.20,angleArt:Math.round(Math.atan2(v-cy,u-cx)*180/Math.PI)+(index%5-2)*15,optics,poses,circle,name:`Satellite ${y+1}·${x+1}`,src:"lunar-cycle",note:"The same eclipse changes speed with slit pitch and turns around its own rotated axis."});
    }else{
      const optics=binaryOptics(tag,shuffle);
      cells.push({id,x:u,y:v,r:5.20,angleArt:0,optics,poses:[...bright],circle,name:`Pixel ${y+1}·${x+1}`,src:"black-white",note:"Two rear images only: black and white. Angle and pitch control which one the viewer sees."});
    }
  }
  if(circle){
    const optics=satelliteOptics(9,8);
    const poses=[14,phaseFor(.34),phaseFor(.86),1,phaseFor(.74),phaseFor(.16),11,12,phaseFor(.48)];
    poses[optics.slots[1]]=12; // thin corona
    poses[optics.slots[2]]=13; // one off-axis egress
    poses[optics.slots[3]]=11; // nearly full disk
    cells.push({id:"anchor-eclipse",x:cx,y:cy,r:23.2,angleArt:0,optics,poses,circle,name:"Anchor eclipse · nine poses",src:"lunar-cycle",note:"The registered center crescent is based on the supplied black-and-white eclipse."});
  }else{
    WITNESS_OPTICS.forEach((optics,i)=>cells.push({
      id:`witness-${i}`,x:cx+(i-1)*17.7,y:164.8,r:4.75,optics,poses:[...bright],circle:false,angleArt:0,name:["Side-step witness","Half-light witness · 45°","Low-view witness"][i],src:"black-white",
      note:"Compare at Side step and Low view. The middle witness reads at the seam between the black and white strips.",
    }));
  }
  return cells;
}
function image(side:number,draw:(ctx:CanvasRenderingContext2D)=>void) {
  const c=document.createElement("canvas");c.width=c.height=side;draw(c.getContext("2d")!);
  return c.toDataURL("image/png");
}
export function lunarFrame(i:number) {
  return image(132,p=>{
    p.fillStyle=i===1?"#fffefa":DARK;p.fillRect(0,0,132,132);
    if(i<=1)return;
    if(i===14){
      // Clean, oriented crescent silhouette at the reference position.
      p.fillStyle="#fffefa";p.beginPath();p.moveTo(34,15);
      p.bezierCurveTo(109,-14,152,77,98,111);p.bezierCurveTo(78,125,57,128,34,117);
      p.bezierCurveTo(75,92,80,47,34,15);p.fill();return;
    }
    const t=(i-2)/8;
    const radius=58;
    const circle=(x:number,y:number,r:number)=>{p.beginPath();p.arc(x,y,r,0,2*Math.PI);p.fill();};
    if(i===12){
      const glow=p.createRadialGradient(66,66,49,66,66,65);
      glow.addColorStop(0,DARK);glow.addColorStop(.66,"#fff9e4");glow.addColorStop(1,DARK);
      p.fillStyle=glow;circle(66,66,65);p.fillStyle=DARK;circle(66,66,56.5);
      p.fillStyle="#fffefa";circle(115,34,4.5);return;
    }
    p.save();p.beginPath();p.arc(66,66,radius,0,2*Math.PI);p.clip();
    p.fillStyle="#fffefa";p.fillRect(0,0,132,132);p.fillStyle=DARK;
    if(i===13)circle(106,69,67);
    else if(i!==11)circle(66-(8+117*Math.max(0,Math.min(1,t))),65,65);
    p.restore();
  });
}
function makeSources():Record<string,FrameSource>{
  return {
    "black-white":{id:"black-white",name:"Off / On · monochrome",kind:"procedural",width:16,height:16,createdAt:STAMP,frames:[DARK,"#fffefa"].map(color=>image(16,p=>{p.fillStyle=color;p.fillRect(0,0,16,16);}))},
    "lunar-cycle":{id:"lunar-cycle",name:"Original eclipse phases",kind:"procedural",width:132,height:132,createdAt:STAMP,frames:Array.from({length:15},(_,i)=>lunarFrame(i))},
  };
}
function face(which:PhaseStudy,cells:Cell[]):string{
  const c=document.createElement("canvas"),mult=4;c.width=Math.round(W*mult);c.height=Math.round(H*mult);
  const p=c.getContext("2d")!;p.scale(mult,mult);
  const round=which==="eclipse-array";
  const g=p.createLinearGradient(0,0,W,H);g.addColorStop(0,"#1d1d21");g.addColorStop(.42,"#0d1015");g.addColorStop(1,"#18191c");
  p.fillStyle=g;p.fillRect(0,0,W,H);
  p.strokeStyle="#5f5d58";p.lineWidth=.4;p.strokeRect(3,3,W-6,H-6);
  p.strokeStyle="#35353a";p.lineWidth=.30;p.strokeRect(5,5,W-10,H-10);
  // Crisp blueprint rails and subtle corner registration marks stay on the top material.
  for(const x of [9.5,W-9.5])for(const y of [9.5,H-9.5]){
    p.strokeStyle="#7d7870";p.lineWidth=.42;
    p.beginPath();p.moveTo(x-2.2,y);p.lineTo(x+2.2,y);p.moveTo(x,y-2.2);p.lineTo(x,y+2.2);p.stroke();
  }
  for(const q of cells){
    p.fillStyle="#090a0d";
    p.strokeStyle=q.id==="anchor-eclipse"?"#77736a":"#333338";
    p.lineWidth=q.id==="anchor-eclipse"?.52:.33;
    if(q.circle){
      p.beginPath();p.arc(q.x,q.y,q.r+1,0,Math.PI*2);p.fill();p.stroke();
    }else{
      const r=q.r+.7;p.fillRect(q.x-r,q.y-r,r*2,r*2);p.strokeRect(q.x-r,q.y-r,r*2,r*2);
    }
  }
  if(round){
    p.strokeStyle="#77706a";p.lineWidth=.3;
    for(let i=0;i<48;i++){
      const a=i*Math.PI*2/48,r=i%4===0?28.4:27.1;
      p.beginPath();p.moveTo(cx+25.65*Math.cos(a),cy+25.65*Math.sin(a));p.lineTo(cx+r*Math.cos(a),cy+r*Math.sin(a));p.stroke();
    }
  }else{
    p.fillStyle="#797672";p.font='2.4px monospace';p.textAlign="center";
    ["X","45°","Y"].forEach((l,i)=>p.fillText(l,cx+(i-1)*17.7,173.9));
  }
  p.font='bold 4.35px monospace';p.textAlign="left";p.fillStyle="#ddd7cb";p.fillText(round?"ECLIPSE ARRAY":"SIGNAL PIXELS",16,13.8);
  p.fillStyle="#827e77";p.font='2.8px monospace';p.textAlign="right";
  p.fillText(round?"01 / LUNAR FIELD":"02 / BINARY FIELD",W-16,13.8);
  p.fillText("SHIFT TO REVEAL",W-16,181.2);p.textAlign="left";
  p.fillText("OUT THE BOX / 15 MM",16,181.2);
  return c.toDataURL("image/webp",.91);
}
export function makePhaseStudy(which:PhaseStudy):ProjectData{
  const cells=phaseCells(which);const top=face(which,cells);
  const raw=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" data-inthebox-registered-mural="true" data-inthebox-phase-field="${which}"><image data-inthebox-mask-art="true" href="${top}" x="0" y="0" width="${W}" height="${H}" pointer-events="none"/>${cells.map(c=>c.circle
    ?`<circle id="${c.id}" cx="${c.x}" cy="${c.y}" r="${c.r}" fill="#242631"/>`
    :`<rect id="${c.id}" x="${c.x-c.r}" y="${c.y-c.r}" width="${c.r*2}" height="${c.r*2}" fill="#242631"/>`).join("")}</svg>`;
  const {zones,instrumentedSvgContent}=instrumentSVG(raw);
  const byId=new Map(cells.map(c=>[c.id,c]));
  const settings=Object.fromEntries(zones.map((z,i)=>{
    const c=byId.get(z.originalId!)!;const o=c.optics,a=o.angle*Math.PI/180;
    return [z.id,{zoneId:z.id, tagName:z.tagName, originalId:z.originalId,zoneName:c.name,
      frameCount:o.frames,windowWidth:o.pitch/o.frames*o.aperture,slitPitchMm:o.pitch,
      phase:((i*13)%17)/17,zOrder:i,revealDirection:{angle:o.angle,dx:Math.cos(a),dy:Math.sin(a)},
      sourceId:c.src,selectedFrameIndices:c.poses,lockToCommonAnchor:false,
      frameTransform:{...DEFAULT_FRAME_TRANSFORM,rotationDeg:c.angleArt},notes:c.note,
    }];
  }));
  return {schemaVersion:"2.0",projectName:PHASE_TITLES[which],fileName:which+".svg",
    svgContent:instrumentedSvgContent,originalSvgContent:raw,zones,settings,frameSources:makeSources(),
    commonAnchor:{x:cx,y:cy},printSpec:{...DEFAULT_PRINT_SPEC,widthMm:W,heightMm:H,marginMm:0,plateGapMm:15,calibrationDistanceMm:600,paperColor:DARK,includeRegistrationMarks:false},
    viewerPaths:guides,gridPose3D:{...DEFAULT_GRID_POSE_3D,gapMm:PHASE_GAP},
    savedGridPoses:[PHASE_GAP,20].map(gap=>({id:`phase-gap-${gap}`,name:`Flat · ${gap} mm`,pose:{...DEFAULT_GRID_POSE_3D,gapMm:gap}})),updatedAt:STAMP};
}
