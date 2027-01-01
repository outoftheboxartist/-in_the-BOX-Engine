import {cubicBezier} from "motion";
import {instrumentSVG} from "../svgParser";
import {DEFAULT_GRID_POSE_3D,DEFAULT_PRINT_SPEC,type ProjectData,type FrameSource} from "../types";
import {writeEditorArt} from "./editorArtLayers";
import {MEASURED_FRAME} from "./measuredFrame";
import {MARK_ROUTE} from "./walkaroundStudioState";
import {ABYSS_BUD,ABYSS_ANGLE,ABYSS_APERTURE,ABYSS_CENTER,ABYSS_D,ABYSS_EDGE_PITCH,ABYSS_FRAMES,ABYSS_MARKER,ABYSS_MARKS,ABYSS_NORMAL,ABYSS_PITCH,ABYSS_TITLE,ABYSS_TRANSIT,abyssOptics} from "./abyssOptics";

const {widthMm:W,heightMm:H,gapMm}=MEASURED_FRAME;
const TAU=2*Math.PI;
const bend=cubicBezier(.25,1,.5,1);
const make=()=>{const c=document.createElement("canvas");c.width=1850;c.height=Math.round(c.width*H/W);return c;};
const layer=(c:HTMLCanvasElement)=>{
  const g=c.getContext("2d")!;
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,c.width,c.height);
  g.setTransform(c.width/W,0,0,c.height/H,c.width/2,c.height/2);
  return g;
};
const dot=(g:CanvasRenderingContext2D,x:number,y:number,r:number,color:string)=>{
  g.beginPath();g.arc(x,y,r,0,TAU);g.fillStyle=color;g.fill();
};
function line(g:CanvasRenderingContext2D,d:string,c:string,w:number) {
  g.strokeStyle=c;g.lineWidth=w;g.lineCap="round";g.lineJoin="round";g.stroke(new Path2D(d));
}
function leaf(g:CanvasRenderingContext2D,x:number,y:number,theta:number,size:number,tone:string){
  g.save();g.translate(x,y);g.rotate(theta);g.scale(size,size);
  const p=new Path2D("M0 0 C-4 -5 -3 -13 0 -18 C4 -13 5 -4 0 0Z");
  g.fillStyle=tone;g.fill(p);
  line(g,"M0 0 Q.8 -8 .1 -15","#c3ad7765",.62);
  g.restore();
}
function flower(g:CanvasRenderingContext2D,x:number,y:number,s:number,open:number,warm:boolean){
  g.save();g.translate(x,y);g.scale(s,s);
  const grown=bend(open);
  for(let i=0;i<9;i++){
    g.save();g.rotate(i*TAU/9+.15);g.scale(.65+.35*grown,.32+.68*grown);
    const petal=new Path2D("M-.8 1 C-5 -3 -9 -10 -5.3 -16 C-3.7 -21 4.1 -20 6 -14 C7 -9 4.9 -4 .7 1Z");
    const petalInk=g.createLinearGradient(0,1,0,-20);
    petalInk.addColorStop(0,warm?"#783a49":"#315861");petalInk.addColorStop(.58,warm?"#ecb77f":"#91dbcf");petalInk.addColorStop(1,warm?"#fff1ce":"#f4ffeb");
    g.fillStyle=petalInk;g.fill(petal);line(g,"M0 .1 Q-1.3 -7 .4 -16",warm?"#fff0c887":"#d1fff2a0",.48);g.restore();
  }
  dot(g,0,0,3.15,warm?"#513123":"#344f57");
  for(let i=0;i<13;i++){const t=i*2.39996,r=Math.sqrt(i)*.73;dot(g,Math.cos(t)*r,Math.sin(t)*r,.42+(i%3)*.14,warm?"#ffc86a":"#ffc881");}
  g.restore();
}
const almond="M-56 -.4 C-30 -24 35 -23 56 -.4 C29 20 -31 22 -56 -.4Z";
function roots(g:CanvasRenderingContext2D){
  // The deep center is unprinted black. Minutely different layered strokes form the root-eye.
  const halo=g.createRadialGradient(0,0,7,0,0,84);
  halo.addColorStop(0,"#000000");halo.addColorStop(.32,"#241716");halo.addColorStop(.69,"#100f18");halo.addColorStop(1,"#00000000");
  g.fillStyle=halo;g.fillRect(-84,-84,168,168);
  g.fillStyle="#030306";g.fill(new Path2D(almond));line(g,almond,"#96724f",.72);
  line(g,"M-68 -2 Q-35 -37 0 -29 Q36 -38 67 -2 M-62 10 Q-29 33 0 29 Q38 35 59 11","#674047",.58);
  for(let i=0;i<27;i++){
    const theta=i*TAU/27, sign=i%2===0?1:-1, reach=47+(i*17)%34;
    const x=Math.cos(theta),y=Math.sin(theta);
    const d=`M${x*9} ${y*12} C${x*19-y*6} ${y*23+x*6} ${x*31+y*8} ${y*35-x*8} ${x*reach} ${y*reach*.68}`;
    line(g,d,["#b16e47","#775745","#be895a","#6d6373"][i%4],.28+(i%5)*.20);
    if(i%2===0)line(g,`M${x*reach*.62} ${y*reach*.47} Q${x*reach*.88+y*6} ${y*reach*.51-x*6} ${x*reach*.94-y*10*sign} ${y*reach*.62+x*10*sign}`,"#845744",.29);
  }
  g.save();g.scale(.71,1);dot(g,0,0,14,"#000000");g.restore();
  line(g,"M-9 9 C-18 -3 -8 -17 0 -15 C12 -15 19 -1 9 9","#ba806c",.68);
  for(let j=0;j<62;j++){
    const t=j*2.39996,r=20+(j*17)%61,x=Math.cos(t)*r,y=Math.sin(t)*r*.8;
    dot(g,x,y,.13+(j%6)*.067,j%7===0?"#a97e55":"#463c41");
  }
}
function openPainting(c:HTMLCanvasElement){
  const g=layer(c);roots(g);
  // Exactly two intentionally un-interlaced continuous vines.
  line(g,"M-12 11 C-43 32 -61 71 -90 59 C-112 49 -101 17 -97 23 C-87 39 -111 29 -104 11","#203831",3.25);
  line(g,"M-12 11 C-43 32 -61 71 -90 59 C-112 49 -101 17 -97 23 C-87 39 -111 29 -104 11","#83a57b",1.08);
  line(g,"M11 -10 C43 -32 65 -73 92 -61 C109 -53 105 -25 102 -24 C94 -20 93 -43 105 -36 C109 -32 111 -19 104 -11","#244142",3.17);
  line(g,"M11 -10 C43 -32 65 -73 92 -61 C109 -53 105 -25 102 -24 C94 -20 93 -43 105 -36 C109 -32 111 -19 104 -11","#89afa0",1.1);
  for(const p of [[-41,35,2.1,.83],[-54,49,-.56,.65],[-72,58,2.51,.94],[-98,53,.87,.67],[-104,35,-2.18,.69],[39,-33,-1.04,.73],[51,-48,2.35,.88],[70,-62,-.65,1.03],[91,-61,1.02,.79],[105,-49,2.8,.7]]){
    leaf(g,p[0],p[1],p[2],p[3],p[0]>0?"#6c9890":"#779274");
  }
  line(g,"M-75 61 Q-85 68 -97 73 M-103 45 Q-110 47 -112 53 M72 -64 Q71 -77 72 -78 M99 -54 Q110 -57 113 -64","#95a57d",.86);
  flower(g,-97,73,.53,.99,true);flower(g,-112,53,.28,.71,true);flower(g,-104,11,.39,.83,true);
  flower(g,72,-78,.62,1,false);flower(g,113,-64,.29,.66,false);flower(g,104,-11,.42,1,false);
  g.strokeStyle="#a48a6260";g.lineWidth=.36;g.strokeRect(-115.2,-89,W-11.3,H-12.5);
  g.fillStyle="#b7a082";g.font="600 2.35px monospace";g.textAlign="center";g.fillText("WHAT THE DARK GROWS",0,83.7);
  return c.toDataURL("image/webp",.96);
}
function eye(g:CanvasRenderingContext2D,phase:number){
  g.save();g.translate(0,-5);
  const iris=phase===0?0:phase===1?-9:phase===2?10:0;
  const border=new Path2D(almond);
  g.save();g.clip(border);
  const light=g.createRadialGradient(iris,0,4,iris,0,55);
  light.addColorStop(0,"#02030b");light.addColorStop(.2,"#19203a");light.addColorStop(1,"#0b0c1600");
  g.fillStyle=light;g.fillRect(-58,-25,116,50);
  for(let i=0;i<23;i++){
    const a=i*TAU/23;
    const radius=phase===2?22:16,c=Math.cos(a),s=Math.sin(a);
    line(g,`M${iris+c*7.8} ${s*11} Q${iris+c*radius+s*3} ${s*radius*.78} ${iris+c*(radius+7)} ${s*radius*.72}`,
      ["#53658e","#5a435d","#827a99"][i%3],.78+(i%3)*.19);
  }
  g.save();g.translate(iris,0);g.scale(.72,1);dot(g,0,0,11.6,"#000000");g.restore();
  dot(g,iris+4,-6,1.7,"#e4eaf69c");
  g.restore();
  line(g,almond,phase===0?"#848ba5":"#a6b4d0",phase===0?2.45:1.75);
  g.restore();
}
function typography(g:CanvasRenderingContext2D,word:string,size:number,y:number,color:string){
  g.textAlign="center";g.textBaseline="middle";g.font=`900 ${size}px sans-serif`;g.fillStyle=color;
  g.lineJoin="round";g.lineWidth=size/15;g.strokeStyle=color;g.strokeText(word,0,y);g.fillText(word,0,y);
}
function drawMotion(c:HTMLCanvasElement,i:number){
  const g=layer(c), o=abyssOptics((i===4?ABYSS_BUD:ABYSS_MARKS[i]).eye);
  g.translate(-o.shiftX,-o.shiftY);g.scale(o.scale,o.scale);
  if(i===0){eye(g,0);return;}
  if(i===1){
    eye(g,1);typography(g,"GAZE INTO",15.1,-39,"#d4e0f4");
    typography(g,"THE ABYSS",16.65,36,"#e4ecfa");
  }else if(i===2){
    eye(g,2);
    line(g,"M-40 8 Q-59 30 -82 17 M28 -15 Q50 -40 77 -37","#856b82",2.1);
    g.save();g.translate(79,-35);g.rotate(.42);leaf(g,0,0,-.32,.59,"#529489");g.restore();
    line(g,"M15 -7 Q49 -27 56 -31","#65878b",1.13);
    flower(g,56,-31,.45,.23,true);
    typography(g,"GAZES BACK",16.7,-39,"#e4d6ea");
  }else if(i===3){
    // A pale rim flower grows from the eye without replacing the black pupil.
    g.save();g.translate(0,-5);line(g,almond,"#8b91ad",2);
    line(g,"M-16 9 Q-42 25 -66 5 M13 -8 Q44 -25 70 -20","#5ea09b",3.35);
    flower(g,56,-26,1.10,1,true);
    leaf(g,-45,10,-1.8,.67,"#7eacc0");
    leaf(g,45,-23,-.72,.86,"#99c5ac");
    g.restore();
    typography(g,"YOU",24,20,"#fff1d8");
  }else if(i===4){
    g.save();g.translate(0,-5);line(g,almond,"#7b7c95",1.8);
    line(g,"M13 -8 Q44 -25 62 -28","#608c85",2.2);flower(g,56,-29,.78,.53,true);g.restore();
  }
}
function edges(c:HTMLCanvasElement){
  const g=layer(c),o=abyssOptics(ABYSS_MARKS[3].eye);
  g.translate(-o.shiftX,-o.shiftY);
  for(const [x,y,shade] of [[-103,-44,"#67e6cc"],[-104,-14,"#ffc473"],[-102,16,"#f495ad"],[-100,45,"#a6bfff"],[103,-43,"#fdc283"],[105,-15,"#7beac9"],[104,15,"#fd92a9"],[102,43,"#a2a7ff"]] as const){
    const glow=g.createRadialGradient(x,y,0,x,y,10);
    glow.addColorStop(0,shade);glow.addColorStop(.42,shade+"93");glow.addColorStop(1,shade+"00");
    g.fillStyle=glow;g.fillRect(x-10,y-10,20,20);dot(g,x,y,2.4,"#fff3cf");
  }
}

export async function makeAbyssArtwork():Promise<ProjectData>{
  const c=make(),back=openPainting(c),now=new Date().toISOString();
  const edgeZones=Array.from({length:8},(_,i)=>{
    const col=i<4?0:1, row=i%4, x=col?212+6:7, y=42+row*29;
    return `<rect id="abyss-edge-${i+1}" x="${x}" y="${y}" width="17" height="19" fill="#111016"/>`;
  }).join("");
  const b=ABYSS_CENTER;
  const raw=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" ${ABYSS_MARKER} data-inthebox-laptop-frame="true" data-inthebox-plain-gallery="true" data-inthebox-color-match="true" data-inthebox-registered-mural="true"><rect id="abyss-center" x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" fill="#111016"/>${edgeZones}</svg>`;
  const doc=new DOMParser().parseFromString(raw,"image/svg+xml");
  await writeEditorArt(doc.documentElement,[{id:"abyss-botanical",name:"The root-eye and its two vines (continuous)",side:"bottom",photo:back,x:0,y:0,scale:1,rotation:0,hidden:false,baked:true}],["bottom"]);
  const svg=new XMLSerializer().serializeToString(doc),{zones,instrumentedSvgContent}=instrumentSVG(svg);
  const frames=Array.from({length:5},(_,i)=>{drawMotion(c,i);return c.toDataURL("image/webp",.95);});
  layer(c);const blank=c.toDataURL("image/png");
  edges(c);const fireflies=c.toDataURL("image/webp",.92);
  const src:FrameSource={id:"abyss-optical",name:"Eye → Gaze → Gaze back → Flower",kind:"procedural",width:c.width,height:c.height,frames,createdAt:now};
  const edge:FrameSource={...src,id:"abyss-fireflies",name:"Dark → Fireflies",frames:[blank,fireflies]};
  const settings:ProjectData["settings"]=Object.fromEntries(zones.map((z,i)=>{
    const center=z.originalId==="abyss-center";
    return [z.id,{zoneId:z.id,tagName:z.tagName,originalId:z.originalId,zoneName:center?"Open center · the eye and words":`Firefly window ${i}`,frameCount:center?5:2,
      phase:0,zOrder:i,windowWidth:center?ABYSS_APERTURE:ABYSS_EDGE_PITCH*.33,slitPitchMm:center?ABYSS_PITCH:ABYSS_EDGE_PITCH,
      revealDirection:center?{angle:ABYSS_ANGLE,dx:ABYSS_NORMAL.x,dy:ABYSS_NORMAL.y}:{angle:90,dx:0,dy:1},
      sourceId:center?src.id:edge.id,selectedFrameIndices:center?ABYSS_FRAMES:[0,1],lockToCommonAnchor:true,
      notes:center?"Wide center without square ribs. The root-eye and vines are a separate continuous rear art layer.":"Two-state slot. Edge color is timed by actual vertical head motion."}];
  }));
  const gridPose3D={...DEFAULT_GRID_POSE_3D,gapMm};
  return {schemaVersion:"2.0",projectName:ABYSS_TITLE,fileName:"what-the-dark-grows.svg",originalSvgContent:svg,svgContent:instrumentedSvgContent,zones,settings,
    frameSources:{[src.id]:src,[edge.id]:edge},gridPose3D,commonAnchor:{x:W/2,y:H/2},
    printSpec:{...DEFAULT_PRINT_SPEC,widthMm:W,heightMm:H,plateGapMm:gapMm,marginMm:0,includeRegistrationMarks:false,calibrationDistanceMm:ABYSS_D,paperColor:"#000000"},
    savedGridPoses:[{id:"abyss-closed",name:"Measured · closed",pose:gridPose3D}],viewerPaths:[],
    walkaroundStudio:{marks:ABYSS_MARKS,ink:[],timing:{[MARK_ROUTE]:{speed:1,durationS:ABYSS_TRANSIT}},printInk:true},updatedAt:now};
}
