import {instrumentSVG} from "../svgParser";
import {DEFAULT_GRID_POSE_3D,DEFAULT_PRINT_SPEC,type FrameSource,type ProjectData} from "../types";
import {writeEditorArt} from "./editorArtLayers";
import {MEASURED_FRAME} from "./measuredFrame";
import {MARK_ROUTE} from "./walkaroundStudioState";
import {CAT_D,CAT_LAYERS,CAT_MARKER,CAT_MARKS,CAT_OPEN,CAT_PHASES,CAT_PITCH,CAT_SLOT,CAT_TITLE,catScene} from "./catHalftoneOptics";

const {widthMm:W,heightMm:H,gapMm}=MEASURED_FRAME, tau=Math.PI*2;
const canvas=()=>{const c=document.createElement("canvas");c.width=1850;c.height=Math.round(H/W*c.width);return c;};
function reset(c:HTMLCanvasElement){const g=c.getContext("2d")!;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,c.width,c.height);g.setTransform(c.width/W,0,0,c.height/H,c.width/2,c.height/2);return g;}
function stroke(g:CanvasRenderingContext2D,d:string,color:string,w:number){g.strokeStyle=color;g.lineWidth=w;g.lineCap="round";g.lineJoin="round";g.stroke(new Path2D(d));}
function ellipse(g:CanvasRenderingContext2D,x:number,y:number,rx:number,ry:number,ink:string){g.beginPath();g.ellipse(x,y,rx,ry,0,0,tau);g.fillStyle=ink;g.fill();}
const shape="M-99 51 C-112 24 -100 -5 -76 -30 C-82 -49 -88 -77 -76 -81 Q-68 -86 -36 -56 Q0 -65 38 -56 Q68 -86 78 -81 C87 -77 84 -49 77 -30 C99 -5 108 24 96 51 C84 70 47 78 6 76 C-40 76 -86 75 -99 51Z";
function shade(x:number,y:number){
  const spot=(cx:number,cy:number,rx:number,ry:number)=>Math.exp(-(((x-cx)/rx)**2+((y-cy)/ry)**2));
  const brow=.38*spot(0,-57,53,24),jaw=.39*spot(-54,31,43,43)+.33*spot(54,30,43,43);
  const snout=.47*spot(0,9,29,20);
  const stripes=Math.cos(y*.174+Math.abs(x)*.105)*(.22*spot(0,-52,90,21)+.21*spot(0,32,101,35));
  const eyeDark=.26*spot(-29,-35,22,13)+.26*spot(29,-35,22,13);
  return Math.min(.98, Math.max(.025,.20+brow+jaw+snout+stripes-eyeDark+.04*Math.sin(x*.31+y*.62)));
}
function front(c:HTMLCanvasElement){
  const g=reset(c);
  const cat=new Path2D(shape);
  const portrait=g.createLinearGradient(-99,-60,94,64);
  portrait.addColorStop(0,"#6ac3c2");portrait.addColorStop(.24,"#d1eceb");portrait.addColorStop(.53,"#ede8d8");portrait.addColorStop(.76,"#e2af82");portrait.addColorStop(1,"#b98089");
  g.save();g.clip(cat);
  for(let col=-25;col<=25;col++){
    const x=col*CAT_PITCH,bar=new Path2D(),r:number[]=[];
    for(let j=0;j<=330;j++){
      const y=-85+j*.5;
      const inPatch=CAT_LAYERS.some(p=>((x-p.cx)/p.rx)**2+((y-p.cy)/p.ry)**2<1);
      const rim=CAT_LAYERS.some(p=>p.id.startsWith("cat-eye")&&((x-p.cx)/(p.rx*.91))**2+((y-p.cy)/(p.ry*.82))**2<1);
      const w=rim?.22:inPatch?Math.max(2.01,3.65*shade(x,y)):Math.max(.24,3.85*shade(x,y));
      r.push(w/2);
      if(j===0)bar.moveTo(x-r[j],y);else bar.lineTo(x-r[j],y);
    }
    for(let j=330;j>=0;j--)bar.lineTo(x+r[j],-85+j*.5);
    bar.closePath();g.fillStyle=portrait;g.fill(bar);
  }
  for(const p of CAT_LAYERS.filter(p=>!p.id.startsWith("cat-eye"))){
    g.save();g.translate(p.cx,p.cy);g.scale(1,p.ry/p.rx);
    g.globalCompositeOperation="source-atop";
    const shadow=g.createRadialGradient(0,0,0,0,0,p.rx*1.28);
    const ink=p.id==="cat-fish"?"#12353d":"#382b3c";
    shadow.addColorStop(0,ink);shadow.addColorStop(.70,ink);shadow.addColorStop(1,ink+"00");
    g.fillStyle=shadow;g.fillRect(-p.rx*1.28,-p.rx*1.28,p.rx*2.56,p.rx*2.56);g.restore();
  }
  g.restore();
  // A few hand-shaped details give the high-contrast print a readable expression at Home.
  stroke(g,shape,"#b7caca42",.52);
  stroke(g,"M-57 -33 Q-33 -50 -9 -32 Q-31 -20 -50 -27 M9 -32 Q34 -51 56 -34 Q34 -19 11 -31","#e1dfc5",1.13);
  stroke(g,"M-73 -73 Q-66 -72 -49 -55 M72 -72 Q64 -67 50 -54","#d4a7a985",.98);
  g.fillStyle="#07151a";
  g.fill(new Path2D("M-11 -2 Q0 -6 10 -2 Q9 3 0 7 Q-9 5 -11 -2Z"));
  stroke(g,"M-10 -1 Q0 -4 10 -1 M0 6 Q0 14 -4 16 Q-12 19 -21 13 M0 6 Q0 15 4 16 Q12 20 21 13","#e2c5b2",1.24);
  for(let j=0;j<3;j++){
    const y=-1+j*2.2;stroke(g,`M-18 ${y} Q-46 ${y-j*3} -91 ${y-13+j*11}`,"#c7e1dd7a",.5);
    stroke(g,`M18 ${y} Q45 ${y-j*3} 91 ${y-11+j*10}`,"#f0d6b078",.5);
  }
  g.strokeStyle="#90a5ac72";g.lineWidth=.36;g.strokeRect(-112,-85,224,170);
  g.font="600 2.55px monospace";g.textAlign="center";g.fillStyle="#cac5af";g.fillText("W H I L E   T H E   C A T   L O O K S   A W A Y",0,83);
  return c.toDataURL("image/webp",.96);
}
function fish(g:CanvasRenderingContext2D,x:number,y:number,s:number,t:number,a:number,base:string,wing:string,bright:string){
  g.save();g.translate(x,y);g.rotate(a);g.scale(s,s);
  const sweep=Math.sin(t)*7;
  const body=new Path2D("M-16 0 C-10 -5.5 -4 -10 7 -9 C18 -8 23 -4 23 1 C22 7 12 10 1 8 C-7 7 -12 3 -16 0Z");
  const fin=new Path2D(`M-13 -1 Q-21 ${sweep-2} -32 ${sweep-12} Q-30 ${sweep-1} -33 ${sweep+9} Q-23 ${sweep+6} -13 3Z`);
  const grad=g.createLinearGradient(-24,-6,22,9);grad.addColorStop(0,wing);grad.addColorStop(.5,base);grad.addColorStop(1,bright);
  g.fillStyle=grad;g.fill(fin);
  g.fill(new Path2D("M-7 -5 Q-2 -14 5 -15 Q11 -14 13 -7Z M-6 5 Q-2 12 8 12 L12 6Z"));
  g.fill(body);g.lineWidth=.86;g.strokeStyle=bright;g.stroke(body);stroke(g,"M-14 0 Q1 -3 15 -3",bright,1.15);
  stroke(g,"M8 -8 Q4 -2 10 6",wing,.9);
  for(let i=0;i<4;i++)stroke(g,`M${-7+i*4} ${-4+i*.35} Q${-5+i*4} 0 ${-7+i*4} 4`,bright+"73",.66);
  ellipse(g,17,-1.9,2.95,2.75,"#ffefd0");ellipse(g,17.65,-1.9,1.72,1.62,"#07121a");ellipse(g,18.15,-2.56,.68,.63,"#fff9ed");
  g.restore();
}
function mouse(g:CanvasRenderingContext2D,x:number,y:number,s:number,frame:number,a:number,coat:string,light:string){
  g.save();g.translate(x,y);g.rotate(a);g.scale(s,Math.abs(s));
  const stride=[-6,4,9][frame];
  stroke(g,`M-18 3 C-31 ${12+stride*.42} -41 ${-3-stride*.6} -52 ${5+stride*.32}`,"#ffa8b5",2.4);
  stroke(g,`M-12 3 Q${-12+stride} 10 ${-14+stride} 13 M8 3 Q${7-stride} 9 ${13-stride} 11`,light,3.05);
  const grad=g.createLinearGradient(0,-11,0,9);grad.addColorStop(0,light);grad.addColorStop(1,coat);
  const pose=new Path2D("M-23 3 C-22 -9 -14 -13 -2 -12 C7 -11 11 -7 16 -6 C22 -5 30 -1 31 2 C27 6 18 7 12 6 C2 11 -17 10 -23 3Z");g.fillStyle=grad;g.fill(pose);g.lineWidth=1.3;g.strokeStyle=light;g.stroke(pose);
  ellipse(g,9,-9,6.4,6.9,light);ellipse(g,10,-9,3.85,4.65,"#ed9ca7");
  ellipse(g,20,-1.86,2.4,2.45,"#231721");ellipse(g,20.6,-2.6,.76,.76,"#fff5e3");ellipse(g,30.9,1.7,1.75,1.44,"#f4a5af");
  stroke(g,"M25 3 L33 4 M24 2 L33 .9","#fff1dfbd",.55);
  g.restore();
}
function eyes(g:CanvasRenderingContext2D,gaze:number){
  for(const x of [-29,29]){
    const rim=new Path2D(`M${x-19} -34 Q${x-1} -52 ${x+19} -34 Q${x-1} -17 ${x-19} -34Z`);
    g.save();g.clip(rim);g.fillStyle="#6b6c3c";g.fillRect(x-21,-48,42,30);
    const cx=x+gaze*9;
    ellipse(g,cx,-34,12.5,11,"#ffdd65");ellipse(g,cx,-34,9.8,10,"#bcf784");ellipse(g,cx+.5,-34,5.35,10.5,"#011217");ellipse(g,cx-3.4,-38.6,2.25,1.59,"#fff1c7");
    g.restore();
  }
}
function cover(g:CanvasRenderingContext2D,side:"fish"|"mice"){
  const p=CAT_LAYERS.find(x=>x.id==="cat-"+side)!;
  const tint=side==="fish"?"#183b42":"#433040";
  g.save();g.beginPath();g.ellipse(p.cx,p.cy,p.rx+3,p.ry+3,0,0,tau);g.clip();
  g.globalAlpha=.77;g.fillStyle=tint;
  for(let col=-25;col<=25;col++){
    const x=col*CAT_PITCH;
    for(let y=p.cy-p.ry-3;y<=p.cy+p.ry+3;y+=.55){
      const v=shade(x,y);
      g.globalAlpha=.83+v*.14;
      g.fillRect(x-2.35,y,4.7,.57);
    }
  }
  g.restore();
}
function darkPocket(g:CanvasRenderingContext2D,side:"fish"|"mice"){
  const p=CAT_LAYERS.find(x=>x.id==="cat-"+side)!;
  const glow=g.createRadialGradient(p.cx,p.cy,4,p.cx,p.cy,p.rx);
  glow.addColorStop(0,side==="fish"?"#022128":"#2b171d");glow.addColorStop(.76,"#0c1118");glow.addColorStop(1,"#141119");
  g.fillStyle=glow;g.fillRect(p.cx-p.rx-5,p.cy-p.ry-3,p.rx*2+10,p.ry*2+6);
}
function drawPhase(c:HTMLCanvasElement,k:number){
  const g=reset(c), {fish:showFish,mice:showMice,gaze}=catScene(k);
  g.translate(-k*CAT_SLOT,0);
  if(showFish)darkPocket(g,"fish");else cover(g,"fish");
  if(showMice)darkPocket(g,"mice");else cover(g,"mice");
  eyes(g,gaze);
  if(showFish){
    const i=-k-1;
    fish(g,-63+8*i,11+[0,-5,0][i],.92,i*2.45,.09-i*.15,"#ff9a32","#7156ed","#ffda74");
    fish(g,-51+6*i,29-[0,3,7][i],.62,i*2.72+.4,-.23+i*.08,"#1598ef","#7b5fff","#67f3ff");
    fish(g,-55-6*i,-1-[0,2,-2][i],.46,i*1.7+1,Math.PI+.16,"#7ee650","#168e93","#dfff9d");
  }
  if(showMice){
    const i=k-1;
    mouse(g,49+12*i,[23,17,23][i],.69,i,-.21+i*.14,"#b55767","#ffd198");
    mouse(g,69-9*i,[6,12,5][i],-.44,i,Math.PI*.035,"#7868b2","#ede5ff");
  }
  return c.toDataURL("image/webp",.96);
}

export async function makeCatHalftone():Promise<ProjectData>{
  const c=canvas(),top=front(c), now=new Date().toISOString();
  const geometry=CAT_LAYERS.map(p=>`<ellipse id="${p.id}" cx="${W/2+p.cx}" cy="${H/2+p.cy}" rx="${p.rx}" ry="${p.ry}" fill="#131a1d"/>`).join("");
  const raw=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" ${CAT_MARKER} data-inthebox-laptop-frame="true" data-inthebox-plain-gallery="true" data-inthebox-color-match="true" data-inthebox-registered-mural="true">${geometry}</svg>`;
  const doc=new DOMParser().parseFromString(raw,"image/svg+xml");
  await writeEditorArt(doc.documentElement,[{id:"cat-portrait",name:"Vertical-line portrait · variable-width bars",side:"top",photo:top,x:0,y:0,scale:1,rotation:0,hidden:false,baked:true}],["top"]);
  const svg=new XMLSerializer().serializeToString(doc),{zones,instrumentedSvgContent}=instrumentSVG(svg);
  const art:FrameSource={id:"cat-hunt",name:"Idle · mice × 3 · fish × 3 · 3 glances",kind:"procedural",width:c.width,height:c.height,frames:CAT_PHASES.map(k=>drawPhase(c,k)),createdAt:now};
  const settings:ProjectData["settings"]=Object.fromEntries(zones.map((z,i)=>[z.id,{zoneId:z.id,tagName:z.tagName,originalId:z.originalId,
    zoneName:CAT_LAYERS.find(p=>p.id===z.originalId)?.name??z.defaultName,frameCount:7,windowWidth:CAT_OPEN,slitPitchMm:CAT_PITCH,phase:0,
    zOrder:i,lockToCommonAnchor:true,revealDirection:{angle:0,dx:1,dy:0},sourceId:art.id,selectedFrameIndices:[0,1,2,3,4,5,6],
    notes:"Vertical slits run through the thick bars. Looking into one cheek reveals prey while the pupils deflect toward the other."}]));
  const gridPose3D={...DEFAULT_GRID_POSE_3D,gapMm};
  return {schemaVersion:"2.0",projectName:CAT_TITLE,fileName:"while-the-cat-looks-away.svg",originalSvgContent:svg,svgContent:instrumentedSvgContent,
    zones,settings,frameSources:{[art.id]:art},commonAnchor:{x:W/2,y:H/2},gridPose3D,
    printSpec:{...DEFAULT_PRINT_SPEC,widthMm:W,heightMm:H,plateGapMm:gapMm,calibrationDistanceMm:CAT_D,marginMm:0,paperColor:"#090a0d",includeRegistrationMarks:false},
    savedGridPoses:[{id:"cat-closed",name:"Measured · closed",pose:gridPose3D}],viewerPaths:[],
    walkaroundStudio:{marks:CAT_MARKS,ink:[],timing:{[MARK_ROUTE]:{speed:1,durationS:7.2}},printInk:true},updatedAt:now};
}
