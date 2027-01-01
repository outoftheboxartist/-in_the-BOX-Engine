import muralUrl from "./blueUndertowAsset";
import { instrumentSVG } from "../svgParser";
import { DEFAULT_GRID_POSE_3D, DEFAULT_PRINT_SPEC, type FrameSource, type ProjectData, type ViewerPath } from "../types";
import { FRAME_OPENING, FRAME_VIEW_DISTANCE } from "./laptopFrame";
import { UNDERTOW_GAP, UNDERTOW_STEP, UNDERTOW_DROP, UNDERTOW_STOPS, makeUndertowZones } from "./undertowOptics";

const W=1220, H=963, Y=37;
const swimOutline="M590 445 Q609 410 641 389 Q654 392 665 416 Q693 398 720 371 Q740 354 747 321 Q751 285 774 281 Q811 284 863 294 Q899 303 929 289 Q974 272 1009 249 Q1056 216 1107 201 Q1139 202 1166 232 Q1185 245 1184 282 L1182 349 Q1161 356 1118 367 Q1079 383 1047 412 Q1026 448 1038 500 Q1044 543 1062 576 Q1046 613 991 626 Q965 648 945 691 Q909 755 883 769 L875 803 Q856 798 838 783 Q817 761 792 741 Q758 712 729 668 Q693 627 684 579 Q669 534 662 506 Q637 479 590 445 Z";
const spillOutline="M467 421 Q477 448 463 484 Q466 528 471 549 Q492 564 503 586 Q480 609 451 623 Q400 642 370 671 Q340 696 332 744 Q326 786 295 818 Q281 836 267 846 Q244 818 234 787 Q226 765 242 728 L250 699 Q228 691 197 693 L197 679 Q211 663 234 673 Q267 682 277 652 Q296 624 306 599 Q315 577 327 557 Q339 548 362 567 Q380 563 389 540 Q411 494 428 469 Q443 439 467 421Z";
const capOutline="M972 56 Q986 27 1006 15 L1042 45 L1072 12 Q1087 17 1101 54 L1126 65 L1117 105 L1083 147 L1069 154 L1048 134 L1014 157 L1004 129 L989 103 Z";
const portal="M657 432 Q679 415 706 411 Q722 421 711 444 Q693 467 667 469 Q647 457 657 432Z";
const bubbleMarks=[[883,80,47],[902,198,41],[794,209,42],[576,202,43],[423,198,44]] as const;
const bonePoses=[[1016,352,.15,1.28],[970,470,.12,1.38],[926,596,.25,1.23]] as const;
const swimEnds=[[691,432],[701,492],[732,543]] as const;
const fishColors=[["#fffbd2","#fff15a","#f8a928"],["#e3fffb","#6bffe7","#05a8b7"],["#fff0fb","#ff82cb","#de3993"]] as const;
const ink = "#9ed9fa";
const svgRound=(x:number,y:number,r:number)=>`cx="${x}" cy="${y+Y}" r="${r}"`;

function trace(p:CanvasRenderingContext2D,d:string, fill:string, stroke?:string, width=1) {
  const path=new Path2D(d);p.fillStyle=fill;p.fill(path);
  if(stroke){p.strokeStyle=stroke;p.lineWidth=width;p.lineJoin="round";p.stroke(path);}
}
function setFish(p:CanvasRenderingContext2D,i:number,dx=0,dy=0,k=1,rotate=0){
  const [x,y,a,s]=bonePoses[i];p.translate(x+dx,y+dy);p.rotate(a+rotate);p.scale(-s*k,s*k);
}
function bones(p:CanvasRenderingContext2D,i:number,rear=false){
  p.save();setFish(p,i);p.strokeStyle=rear?"#a3d8ec":ink;p.fillStyle=p.strokeStyle;p.lineWidth=5.1;p.lineCap="round";
  p.beginPath();p.moveTo(25,0);p.quadraticCurveTo(4,-2,-39,0);p.moveTo(-39,0);p.lineTo(-51,-15);p.moveTo(-39,0);p.lineTo(-50,15);
  for(let x=-29;x<25;x+=11){const h=17-Math.abs(x)*.22;p.moveTo(x,0);p.quadraticCurveTo(x-2,-h*.7,x-9,-h);p.moveTo(x,0);p.quadraticCurveTo(x-2,h*.7,x-9,h);}
  p.stroke();
  trace(p,"M22 0 Q30-15 49-11 Q62-5 58 5 Q49 14 26 8 Z",rear?"#a3d8ec":ink);
  p.beginPath();p.fillStyle="#0b2543";p.arc(47,-2,3.5,0,2*Math.PI);p.fill();p.restore();
}

function livingFish(p:CanvasRenderingContext2D,i:number,k:number){
  const travel=[0,0,.12,.26,.43,.64,.83,1,1][k];
  if(k===0||k>=8)return;
  const [x,y]=bonePoses[i], [tx,ty]=swimEnds[i];
  const [hi,bodyColor,shadeColor]=fishColors[i];
  const drift=travel*Math.sin(k*1.7+i*2.8);
  const beat=Math.sin((k-1)*1.83+i*.93)*17;
  const fade=k===7?.48:1;
  p.save();setFish(p,i,(tx-x)*travel,(ty-y)*travel+24*drift,1-.27*travel,drift*.25);
  p.globalAlpha=fade;
  trace(p,`M-28 -7 Q-44 ${-8+beat*.4} -61 ${-22+beat} Q-56 ${-3+beat} -57 ${3+beat} L-61 ${22+beat} Q-47 ${13+beat*.7} -28 7Z`,shadeColor,"#0a1426",3.6);
  const g=p.createLinearGradient(0,-24,10,24);g.addColorStop(0,hi);g.addColorStop(.52,bodyColor);g.addColorStop(1,shadeColor);
  const body=new Path2D("M-38 1 Q-21-20 4-23 Q37-24 57-7 Q69-1 58 8 Q39 23 10 22 Q-21 21-38 1Z");
  p.fillStyle=g;p.strokeStyle="#172941";p.lineWidth=4;p.fill(body);p.stroke(body);
  p.save();p.clip(body);p.strokeStyle="#1b2449";p.lineWidth=6;
  for(const x of [-13,1,17]){p.beginPath();p.moveTo(x-4,-28);p.quadraticCurveTo(x+13,-5,x+1,27);p.stroke();}
  p.restore();trace(p,"M4-20 Q12-37 30-21 L23-17Z",bodyColor,"#172941",2.5);
  trace(p,"M16 8 Q8 17 22 24 Q26 16 30 9Z",shadeColor);
  p.beginPath();p.arc(46,-5,4.7,0,Math.PI*2);p.fillStyle="#050a14";p.fill();
  p.beginPath();p.arc(47,-6,1.4,0,Math.PI*2);p.fillStyle=hi;p.fill();p.restore();
}

function spill(p:CanvasRenderingContext2D,k:number){
  p.fillStyle=k<4?"#473b43":"#23121c";p.fillRect(173,390,362,480);
  if(k<4)return;
  const progress=(k-3)/5;
  const gradient=p.createLinearGradient(0,500,0,839);
  gradient.addColorStop(0,"#ed3850");gradient.addColorStop(.74,"#b61c3c");gradient.addColorStop(1,"#621729");
  const level=843-365*progress;
  const pool=new Path2D(`M171 ${level+10} Q250 ${level-7} 320 ${level+3} T533 ${level-9} V873 H171Z`);
  p.fillStyle=gradient;p.fill(pool);
  for(const [n,x,y] of [[0,437,469],[1,356,576],[2,276,678]]){
    const reach=(43+70*progress)*(1-n*.23);
    trace(p,`M${x-7} ${y} C${x-5} ${y+reach*.5} ${x-14} ${y+reach} ${x} ${y+reach} C${x+9} ${y+reach} ${x+1} ${y+reach*.4} ${x+6} ${y}Z`,"#e53c50");
  }
}
function windowAt(p:CanvasRenderingContext2D,k:number){
  const g=p.createLinearGradient(600,280,1130,760);
  const shadows=k>=7;
  g.addColorStop(0,shadows?"#061020":"#142c4b");
  g.addColorStop(.65,shadows?"#030916":"#0d2242");
  g.addColorStop(1,shadows?"#02050e":"#08172e");
  p.fillStyle=g;p.fillRect(558,165,660,666);
  if(k>2) {
    const alpha=p.globalAlpha;p.globalAlpha=Math.min(1,(k-2)*.23);
    trace(p,portal,"#020813");p.globalAlpha=alpha;
  }
  if(k===0){p.save();p.globalAlpha=.50;for(let i=0;i<3;i++)bones(p,i,true);p.restore();}
  else for(let i=0;i<3;i++)livingFish(p,i,k);
}
const bubbleRanges=[[0,1],[2,3],[4,5],[6,7],[8,8]] as const;
// White ink follows the centers of the real opaque mask bars, not the holes.
function paintRibs(p:CanvasRenderingContext2D,preview=false) {
  const {angle,pitch,slit}=makeUndertowZones()[1];
  const a=angle*Math.PI/180, nx=Math.cos(a), ny=Math.sin(a), tx=-ny, ty=nx;
  const sx=W/FRAME_OPENING.w, sy=H/FRAME_OPENING.h;
  const x0=W/2, y0=H/2-Y;
  const ribs=new Path2D(spillOutline);
  p.save();p.clip(ribs);
  for(let i=-26;i<=34;i++){
    const s=(i+.5)*pitch;
    const x=x0+s*nx*sx,y=y0+s*ny*sy;
    p.beginPath();p.moveTo(x-200*tx*sx,y-200*ty*sy);p.lineTo(x+200*tx*sx,y+200*ty*sy);
    p.lineCap="round";p.strokeStyle=preview?"#ece8e3":"#fcf7ed";
    p.lineWidth=Math.max(2,(pitch-slit)*sx*(preview?.36:.65));
    if(i%3===0)p.strokeStyle=preview?"#d6d1cb":"#e5ded8";
    p.stroke();
  }
  p.restore();
}
function countAt(p:CanvasRenderingContext2D,b:number,k:number){
  const [x,y,r]=bubbleMarks[b];p.fillStyle="#121c28";p.fillRect(x-r-6,y-r-6,(r+6)*2,(r+6)*2);
  const [lo,hi]=bubbleRanges[b];
  if(k<lo||k>hi)return;
  p.fillStyle="#fff2c7";p.strokeStyle="#fff2c7";p.font=`950 ${r*1.66}px system-ui`;
  p.textAlign="center";p.textBaseline="middle";p.lineWidth=1.8;
  p.strokeText(String(k+1),x,y+.06*r);p.fillText(String(k+1),x,y+.06*r);
}

function capAt(p:CanvasRenderingContext2D,k:number){
  p.fillStyle="#291b2a";p.fillRect(967,6,168,157);
  if(k<5)return;
  const height=(k-4)*25;
  const liquid=new Path2D(`M955 ${158-height} Q1006 ${169-height} 1049 ${155-height} T1139 ${156-height} V172 H955Z`);
  p.fillStyle="#f34264";p.fill(liquid);
  trace(p,`M1057 60 Q1058 ${82+height/3} 1065 ${80+height/3} Q1074 ${80+height/3} 1069 54Z`,"#ff6174");
}
function canvas(){
  const c=document.createElement("canvas");c.width=W;c.height=H;return [c,c.getContext("2d")!] as const;
}

// Unsliced story proof: this is deliberately separate from the true physical mask.
export async function readUndertowStory(top:string,k:number){
  const [c,p]=canvas();
  const im=new Image();im.src=top;await im.decode();p.drawImage(im,0,0,W,H);p.translate(0,Y);
  const clip=(path:string,draw:()=>void)=>{p.save();p.clip(new Path2D(path));draw();p.restore();};
  clip(swimOutline,()=>windowAt(p,k));
  clip(spillOutline,()=>spill(p,k));
  paintRibs(p,true);
  clip(capOutline,()=>capAt(p,k));
  for(const [i,[x,y,r]] of bubbleMarks.entries()){
    p.save();p.beginPath();p.arc(x,y,r,0,Math.PI*2);p.clip();countAt(p,i,k);p.restore();
  }
  return c;
}

export async function makeUndertowProject():Promise<ProjectData>{
  const im=new Image();im.src=muralUrl;await im.decode();
  const [top,p]=canvas();
  p.fillStyle="#151a20";p.fillRect(0,0,W,H);
  p.drawImage(im,0,Y,W,889);
  p.translate(0,Y);
  // Precisely traced from the marked boundaries; no rough marker strokes in the production art.
  // Darker opaque bars harmonize with the brighter translucent rear in the closed, neutral view.
  const blue=p.createLinearGradient(620,430,1090,650);
  blue.addColorStop(0,"#091831");blue.addColorStop(.57,"#0b1c39");blue.addColorStop(1,"#061226");
  p.fillStyle=blue;p.fill(new Path2D(swimOutline));p.strokeStyle="#2b405d";p.lineWidth=1.6;p.stroke(new Path2D(swimOutline));
  trace(p,spillOutline,"#332a35","#947078",1.9);
  paintRibs(p);
  trace(p,capOutline,"#271924","#9b6172",2);
  // Counter bubbles borrow existing black circles from the source art.
  for(const [x,y,r] of bubbleMarks){
    p.beginPath();p.arc(x,y,r,0,2*Math.PI);p.fillStyle="#151d25";p.fill();p.strokeStyle="#768383";p.lineWidth=1.2;p.stroke();
  }
  const topArt=top.toDataURL("image/webp",.93);
  const configs=makeUndertowZones();
  const frameSources:Record<string,FrameSource>={};
  for(const [i,cfg] of configs.entries()){
    const [frame,q]=canvas();q.translate(0,Y);
    const frames:string[]=[];
    for(let j=0;j<UNDERTOW_STOPS;j++){
      q.fillStyle="#08101a";q.fillRect(0,-Y,W,H);
      if(i===0)windowAt(q,j);
      else if(i===1)spill(q,j);
      else if(i===configs.length-1)capAt(q,j);
      else countAt(q,i-2,j);
      frames.push(frame.toDataURL("image/webp",.9));
    }
    frameSources[cfg.id]={id:cfg.id,name:cfg.name,kind:"procedural",width:W,height:H,frames,createdAt:new Date().toISOString()};
  }
  const raw=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" data-inthebox-registered-mural="true" data-inthebox-laptop-frame="true"><image data-inthebox-mask-art="true" x="0" y="0" width="${W}" height="${H}" href="${topArt}"/><g fill="none" stroke="#dceefb" stroke-width="2"><path id="blue-water" transform="translate(0 ${Y})" d="${swimOutline}"/><path id="red-channel" transform="translate(0 ${Y})" d="${spillOutline}"/>${bubbleMarks.map(([x,y,r],i)=>`<circle id="bubble-${i+1}" ${svgRound(x,y,r)}/>`).join("")}<path id="red-cap" transform="translate(0 ${Y})" d="${capOutline}"/></g></svg>`;
  const {zones,instrumentedSvgContent}=instrumentSVG(raw);
  if(zones.length!==configs.length)throw Error("A hand-traced zone failed to load.");
  const view:ViewerPath={id:"undertow-count",name:"Follow 1 → 9 · right and down",preset:"diag-nw",viewingDistanceMm:FRAME_VIEW_DISTANCE,waypoints:[{xMm:0,yMm:0},{xMm:UNDERTOW_STEP*8,yMm:UNDERTOW_DROP*8}]};
  const grid={...DEFAULT_GRID_POSE_3D,gapMm:UNDERTOW_GAP};
  return {schemaVersion:"2.0",projectName:"Blue Undertow",fileName:"Blue Undertow - Trace.svg",originalSvgContent:raw,svgContent:instrumentedSvgContent,
    zones, settings:Object.fromEntries(zones.map((z,i)=>{
      const c=configs[i];
      return [z.id,{zoneId:z.id,tagName:z.tagName,originalId:z.originalId,zoneName:c.name,frameCount:UNDERTOW_STOPS,windowWidth:c.slit,slitPitchMm:c.pitch,
        revealDirection:{angle:c.angle,dx:Math.cos(c.angle*Math.PI/180),dy:Math.sin(c.angle*Math.PI/180)},sourceId:c.id,lockToCommonAnchor:true,phase:0,zOrder:i,
        notes:c.notes}];
    })),frameSources,commonAnchor:{x:W/2,y:H/2},gridPose3D:grid,savedGridPoses:[{id:"undertow-15",name:"Flat 15 mm",pose:grid}],
    printSpec:{...DEFAULT_PRINT_SPEC,widthMm:FRAME_OPENING.w,heightMm:FRAME_OPENING.h,marginMm:0,paperColor:"#071321",plateGapMm:UNDERTOW_GAP,calibrationDistanceMm:FRAME_VIEW_DISTANCE,includeRegistrationMarks:false},
    viewerPaths:[view],updatedAt:new Date().toISOString()};
}
