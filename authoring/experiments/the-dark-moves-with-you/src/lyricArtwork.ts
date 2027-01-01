import {instrumentSVG} from "../svgParser";
import type {FrameSource,ProjectData} from "../types";
import {loadReference} from "../components/ReferenceStudio";
import {writeEditorArt} from "./editorArtLayers";
import {makeCleanMeasuredFrame,MEASURED_FRAME} from "./measuredFrame";
import {MARK_ROUTE} from "./walkaroundStudioState";
import {LYRIC_ANGLE,LYRIC_MARKER,LYRIC_NORMAL,LYRIC_PITCH,LYRIC_ROUTE,LYRIC_SLOT_FRAMES,LYRIC_TITLE,LYRIC_TRANSIT_SECONDS,LYRIC_WINDOW,LYRIC_WORDS,lyricOptics} from "./lyricOptics";
import signature from "../assets/split-smile/front-signature.png?inline";

const {widthMm:W,heightMm:H}=MEASURED_FRAME;
const newCanvas=(w:number,h:number)=>{const c=document.createElement("canvas");c.width=w;c.height=h;return c;};
const palettes=[
  [],
  ["#86b9df","#507ea2"],
  ["#79f4d6","#6385ed"],
  ["#ec8c77","#ae65b6"],
  ["#f4bd54","#f57283","#7ab9ff","#76ecc4","#9783ee"],
];
function artwork(g:CanvasRenderingContext2D,index:number){
  const palette=palettes[index];
  if(index){
    g.lineCap="round";
    for(let j=0;j<(index===4?7:2);j++){
      g.strokeStyle=palette[j%palette.length];g.lineWidth=(index===4?3.6:2.55)+(j%2)*.9;
      g.globalAlpha=index===4?.78:.48;
      g.beginPath();
      for(let x=-112;x<=112;x+=1.7){
        const envelope=Math.min(1,Math.abs(x)/77);
        const y=(j%2===0?-1:1)*(17+j*3.4+envelope*(11+index*2.5)*
          Math.sin(x*.026+(index-1)*.54+j*.34));
        if(x===-112)g.moveTo(x,y);else g.lineTo(x,y);
      }
      g.stroke();
    }
    g.globalAlpha=1;
    if(index===4){
      const aura=g.createRadialGradient(0,0,8,0,0,66);
      aura.addColorStop(0,"#4c3372");aura.addColorStop(.53,"#251734");aura.addColorStop(1,"#00000000");
      g.fillStyle=aura;g.fillRect(-66,-66,132,132);
    }
  }
  const word=LYRIC_WORDS[index];
  g.textAlign="center";g.textBaseline="middle";g.font=`900 ${[31,42,39,39,56][index]}px sans-serif`;
  g.lineJoin="round";
  g.lineWidth=[2,4,3.7,3.8,4.2][index];
  g.strokeStyle=["#777981","#bbdaf0","#a2ffed","#ffdacc","#fff9e9"][index];
  g.fillStyle=["#777981","#e6f4ff","#ebfffa","#fff2e6","#fff9e9"][index];
  g.strokeText(word,0,1.2);
  g.fillText(word,0,1.2);
}

export async function makeLyricArtwork():Promise<ProjectData>{
  const p=makeCleanMeasuredFrame();
  const logo=newCanvas(121,46), g=logo.getContext("2d")!;
  g.drawImage(await loadReference(signature),458,379,121,46,0,0,121,46);
  const pixels=g.getImageData(0,0,121,46);
  for(let i=0;i<pixels.data.length;i+=4)pixels.data.set((i/4)%121<40?[255,50,66]:(i/4)%121<73?[60,248,105]:[255,223,44],i);
  g.putImageData(pixels,0,0);
  const raw=p.originalSvgContent.replace("<svg ",`<svg ${LYRIC_MARKER} data-inthebox-plain-gallery="true" data-inthebox-color-match="true" data-inthebox-registered-mural="true" `);
  const doc=new DOMParser().parseFromString(raw,"image/svg+xml");
  await writeEditorArt(doc.documentElement,[{id:"lyric-signature",name:"OTB · red / green / yellow",side:"top",photo:logo.toDataURL(),x:38.75,y:39.5,scale:.167,rotation:0,hidden:false}],["top"]);
  const svg=new XMLSerializer().serializeToString(doc);
  const c=newCanvas(1680,Math.round(1680*H/W)),ctx=c.getContext("2d")!;
  const frames=LYRIC_WORDS.map((_,i)=>{
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,c.width,c.height);
    ctx.setTransform(c.width/W,0,0,c.height/H,0,0);
    const o=lyricOptics(LYRIC_ROUTE[i].eye);
    ctx.translate(W/2-o.shiftX,H/2-o.shiftY);ctx.scale(o.sourceScale,o.sourceScale);
    artwork(ctx,i);
    return c.toDataURL("image/webp",.96);
  });
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,c.width,c.height);
  frames.push(c.toDataURL("image/png"));
  const now=new Date().toISOString();
  const src:FrameSource={id:"lyrics-master",name:"THE / DARK / MOVES / WITH / YOU + blackout",kind:"procedural",width:c.width,height:c.height,frames,createdAt:now};
  const settings=Object.fromEntries(Object.entries(p.settings).map(([id,v])=>[id,{...v,
    frameCount:6,slitPitchMm:LYRIC_PITCH,windowWidth:LYRIC_WINDOW,phase:0,sourceId:src.id,
    revealDirection:{angle:LYRIC_ANGLE,dx:LYRIC_NORMAL.x,dy:LYRIC_NORMAL.y},
    selectedFrameIndices:LYRIC_SLOT_FRAMES,notes:"Editable interlaced words. Match the closed 31.75 mm gap and marked viewing stops."}]));
  return {...p,projectName:LYRIC_TITLE,fileName:"the-dark-moves-with-you.svg",svgContent:instrumentSVG(svg).instrumentedSvgContent,originalSvgContent:svg,
    settings,frameSources:{...p.frameSources,[src.id]:src},printSpec:{...p.printSpec!,paperColor:"#000000"},viewerPaths:[],
    walkaroundStudio:{marks:LYRIC_ROUTE,ink:[],timing:{[MARK_ROUTE]:{speed:1,durationS:LYRIC_TRANSIT_SECONDS}},printInk:true},updatedAt:now};
}
