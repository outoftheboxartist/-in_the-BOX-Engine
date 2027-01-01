import {instrumentSVG} from "../svgParser";
import {DEFAULT_GRID_POSE_3D,DEFAULT_PRINT_SPEC,type FrameSource,type ProjectData} from "../types";
import {writeEditorArt} from "./editorArtLayers";
import {MARK_ROUTE} from "./walkaroundStudioState";
import {POND_D,POND_GAP,POND_H,POND_MARKER,POND_MARKS,POND_TITLE,POND_W,POND_X,POND_Y,POND_ZONES,pondArtState,pondPhase,type PondZone} from "./pondWatchOptics";

const W=POND_W,H=POND_H, x=(p:number)=>p/1411*W,y=(p:number)=>p/1114*H;
const sheet=()=>{const c=document.createElement("canvas");c.width=1600;c.height=Math.round(c.width*H/W);return c;};
function context(c:HTMLCanvasElement){
  const g=c.getContext("2d",{willReadFrequently:true});if(!g)throw Error("Canvas is unavailable.");
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,c.width,c.height);return g;
}
async function load(name:string){
  const im=new Image();
  im.src=new URL(`./pond-watch/${name}`,window.location.href).href;
  await im.decode();return im;
}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const smooth=(a:number,b:number,v:number)=>{const x=Math.max(0,Math.min(1,(v-a)/(b-a)));return x*x*(3-2*x);};

function makeFront(base:HTMLImageElement) {
  const c=sheet(),g=context(c);g.drawImage(base,0,0,c.width,c.height);
  const im=g.getImageData(0,0,c.width,c.height),d=im.data,raw=d.slice();
  const pitch=c.width/W*1.46;
  for(let j=0;j<c.height;j++){
    for(let col=0;col* pitch<c.width;col++){
      const center=(col+.5)*pitch, ref=Math.min(c.width-1,Math.floor(center));
      const i=(j*c.width+ref)*4, lum=(.2126*raw[i]+.7152*raw[i+1]+.0722*raw[i+2])/255;
      const fraction=.12+.80*Math.sqrt(lum);
      for(let px=Math.round(col*pitch);px<Math.min(c.width,Math.round((col+1)*pitch));px++){
        const k=(j*c.width+px)*4, dist=Math.abs(px+.5-center)/(pitch*.5);
        const line=1-smooth(fraction-.067,fraction+.067,dist);
        // In low-lit bark the line width carries the grain; on lit fur preserve detail,
        // and never use these decorative periods to cut an opening.
        const u=px/c.width,v=j/c.height;
        // Give only the quiet hiding areas more headroom for the backlit animal.
        const shadow=(xx:number,yy:number,rx:number,ry:number)=>1-smooth(.13,1,((u-xx)/rx)**2+((v-yy)/ry)**2);
        const pocket=.27*shadow(.139,.346,.140,.235)+.26*shadow(.811,.687,.17,.080)+.18*shadow(.51,.868,.44,.108);
        const gain=(.76+.24*line)*(1-pocket);
        const l=.2126*raw[k]+.7152*raw[k+1]+.0722*raw[k+2];
        for(let a=0;a<3;a++)d[k+a]=mix(raw[k+a],l,.11)*gain;
      }
    }
  }
  g.putImageData(im,0,0);return c;
}
function spriteFrames(atlas:HTMLImageElement){
  const rows=[0,365,655,1024];
  return Array.from({length:3},(_,r)=>Array.from({length:3},(_,col)=>{
    const c=document.createElement("canvas");c.width=512;c.height=rows[r+1]-rows[r];
    const g=context(c);
    g.drawImage(atlas,col/3*atlas.width,rows[r]/1024*atlas.height,atlas.width/3,c.height/1024*atlas.height,0,0,c.width,c.height);
    const im=g.getImageData(0,0,c.width,c.height),d=im.data;
    let x0=c.width,y0=c.height,x1=0,y1=0;
    for(let py=0;py<c.height;py++)for(let px=0;px<c.width;px++){
      const i=(py*c.width+px)*4, rb=Math.max(d[i],d[i+2]),ex=d[i+1]-rb;
      d[i+3]=Math.round(255*(1-smooth(8,110,ex)));
      if(ex>0)d[i+1]=Math.min(d[i+1],rb+8);
      if(d[i+3]>16){x0=Math.min(x0,px);x1=Math.max(x1,px);y0=Math.min(y0,py);y1=Math.max(y1,py);}
    }
    if(x1<=x0||y1<=y0)throw Error("An animal pose has no foreground.");
    g.putImageData(im,0,0);
    const out=document.createElement("canvas");out.width=x1-x0+1;out.height=y1-y0+1;
    out.getContext("2d")!.drawImage(c,x0,y0,out.width,out.height,0,0,out.width,out.height);
    return out;
  }));
}
function animal(g:CanvasRenderingContext2D,c:HTMLCanvasElement,cx:number,cy:number,w:number,rotation=0,filter="none",opacity=1,flip=false) {
  const width=x(w),height=width*c.height/c.width;
  g.save();g.translate(x(cx),y(cy));g.rotate(rotation);if(flip)g.scale(-1,1);
  g.globalAlpha=opacity;g.filter=filter;
  g.drawImage(c,-width/2,-height/2,width,height);g.restore();
}
function gaze(g:CanvasRenderingContext2D,front:HTMLCanvasElement,z:PondZone,amount:number){
  const [a,b,c,d]=z.bounds,cx=(a+c)/2,cy=(b+d)/2,rx=(c-a)*.47,ry=(d-b)*.45;
  const aX=cx-rx, w=rx*2, k=front.width/W, l=front.height/H;
  // Warp the sampled iris horizontally; pin the eyelids and the outside of each eye.
  // One source pixel strips consistently keep the real iris rings and existing catchlight.
  g.save();g.beginPath();g.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);g.clip();
  for(let i=0;i<Math.ceil(w*k);i++){
    const u=i/(w*k),dx=amount*.87*Math.sin(Math.PI*u);
    const n=aX+i/k;
    const rx0=n-dx;
    g.drawImage(front,rx0*k,(cy-ry)*l,1.3,ry*2*l,n,cy-ry,1.32/k,ry*2);
  }
  g.restore();
}
function pose(front:HTMLCanvasElement,sprites:HTMLCanvasElement[][],z:PondZone,i:number) {
  const c=sheet(),g=context(c),[a,b,right,bottom]=z.bounds, p=pondArtState(z,i);
  g.scale(c.width/W,c.height/H);g.beginPath();g.rect(a-8,b-8,right-a+16,bottom-b+16);g.clip();
  const k=z.kind==="fish"?i:[-3,-2,-1,0,1,2,3].find(n=>pondPhase(z,n)===i)??0;
  if(z.angle===90)g.translate(0,-POND_Y*k);else g.translate(-POND_X*k,0);
  g.drawImage(front,0,0,W,H);
  if(z.kind==="eye"&&p!==0)gaze(g,front,z,p);
  if(z.kind==="squirrel"&&p>0){
    animal(g,sprites[0][p-1],[157,209,283][p-1],[454,370,299][p-1],[147,159,145][p-1],
      [-.23,-.37,-.12][p-1],"brightness(1.71) saturate(1.12)",[.93,1,.86][p-1]);
  }
  if(z.kind==="mouse"&&p>0){
    animal(g,sprites[1][p-1],[1018,1117,1218][p-1],[788,766,773][p-1],[111,129,119][p-1],
      [-.10,-.06,.13][p-1],"brightness(1.65) saturate(.89)");
    // Smaller second mouse reacts one beat later and runs the other way.
    if(p>=2)animal(g,sprites[1][p-2],[0,1314,1290][p-1],[0,812,815][p-1],76,.05,
      "brightness(1.62) saturate(.68)",.89,true);
  }
  if(z.kind==="fish"&&p>0){
    animal(g,sprites[2][p-1],[852,697,525][p-1],[958,948,965][p-1],[264,282,305][p-1],
      [0,-.10,.06][p-1],"brightness(1.45) saturate(1.39)",.95);
    animal(g,sprites[2][(p+1)%3],[393,495,610][p-1],[1011,1019,1019][p-1],159,
      [.02,.12,-.05][p-1],"hue-rotate(174deg) saturate(1.56) brightness(1.48)",.83,true);
    if(p>=2)animal(g,sprites[2][p-2],[0,1035,1000][p-1],[0,995,983][p-1],128,.24,
      "saturate(1.6) hue-rotate(301deg) brightness(1.35)",.81);
  }
  return c.toDataURL("image/webp",.91);
}

export async function makePondWatch():Promise<ProjectData>{
  const [base,atlas]=await Promise.all([load("pond-base.jpg"),load("pond-sprites.png")]);
  const front=makeFront(base),sprites=spriteFrames(atlas),now=new Date().toISOString(),ink=front.toDataURL("image/webp",.93);
  const geo=POND_ZONES.map(z=>`<path id="${z.id}" d="${z.path}" ${z.kind==="eye"?'data-pond-eye="true"':""} fill="#24241a"/>`).join("");
  const doc=new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}mm" height="${H}mm" ${POND_MARKER} data-inthebox-laptop-frame="true" data-inthebox-plain-gallery="true" data-inthebox-color-match="true" data-inthebox-registered-mural="true">${geo}</svg>`,"image/svg+xml");
  await writeEditorArt(doc.documentElement,[
    {id:"pond-photo-tone",side:"top",name:"Pond · variable-width photo halftone",photo:ink,x:0,y:0,scale:1,rotation:0,hidden:false,baked:true},
    {id:"pond-photo-rear",side:"bottom",name:"Pond · color-matched rear base",photo:ink,x:0,y:0,scale:1,rotation:0,hidden:false,baked:true}
  ],["top","bottom"]);
  const svg=new XMLSerializer().serializeToString(doc),{zones,instrumentedSvgContent}=instrumentSVG(svg);
  const frameSources:Record<string,FrameSource>={};
  const settings:ProjectData["settings"]=Object.fromEntries(zones.map((z,n)=>{
    const q=POND_ZONES.find(q=>q.id===z.originalId);
    if(!q) throw Error("The optical region could not be mapped.");
    const id=q.id+"-poses",indices=Array.from({length:q.count},(_,i)=>i);
    frameSources[id]={id,name:q.name,kind:"procedural",width:front.width,height:front.height,frames:indices.map(i=>pose(front,sprites,q,i)),createdAt:now};
    const angle=q.angle;
    const phase=q.kind==="eye"?((q.bounds[0]+q.bounds[2])/2-W/2)/(q.slot*q.count)%1:0;
    return [z.id,{zoneId:z.id,tagName:z.tagName,originalId:z.originalId,zoneName:q.name,
      frameCount:q.count,windowWidth:q.open,slitPitchMm:q.slot*q.count,phase,zOrder:n,
      lockToCommonAnchor:true,revealDirection:{angle,dx:angle===0?1:0,dy:angle===90?1:0},
      sourceId:id,selectedFrameIndices:indices,
      notes:`Actual ${q.count} calibrated bands at ${(q.slot*q.count).toFixed(2)} mm pitch. Decorative halftone over the opaque plate doesn't create any extra slit.`}];
  }));
  const gridPose3D={...DEFAULT_GRID_POSE_3D,gapMm:POND_GAP};
  return {schemaVersion:"2.0",projectName:POND_TITLE,fileName:"pond-watch.svg",originalSvgContent:svg,svgContent:instrumentedSvgContent,
    zones,settings,frameSources,commonAnchor:{x:W/2,y:H/2},gridPose3D,
    printSpec:{...DEFAULT_PRINT_SPEC,widthMm:W,heightMm:H,plateGapMm:POND_GAP,calibrationDistanceMm:POND_D,marginMm:0,
      includeRegistrationMarks:false,paperColor:"#171b16"},
    savedGridPoses:[{id:"pond-watch-closed",name:"Measured · closed",pose:gridPose3D}],viewerPaths:[],
    walkaroundStudio:{marks:POND_MARKS,ink:[],timing:{[MARK_ROUTE]:{speed:1,durationS:11}},printInk:true},updatedAt:now};
}
