import { instrumentSVG } from "../svgParser";
import { DEFAULT_GRID_POSE_3D, DEFAULT_PRINT_SPEC, type FrameSource, type ProjectData } from "../types";

export type SquareFrameSpec = { widthMm:number; heightMm:number; gapMm:number; rows:number; columns:number; ribMm:number };
export const MM_PER_INCH = 25.4;
export const MEASURED_FRAME:SquareFrameSpec={widthMm:241.3,heightMm:190.5,gapMm:31.75,rows:11,columns:14,ribMm:1.5};
export const MEASURED_DISTANCE=600;
export const FRAME_MARKER='data-inthebox-square-frame="true"';
const STAMP="2026-12-15T18:19:40.000Z";
const DARK="#080b10";
const values=(s:SquareFrameSpec)=>[s.widthMm,s.heightMm,s.gapMm,s.rows,s.columns,s.ribMm];
const number=(v:number)=>Number(v.toFixed(6));

export function squareFrameCells(s:SquareFrameSpec){
  if(!values(s).every(Number.isFinite)||s.widthMm<15||s.heightMm<15||s.gapMm<1||s.gapMm>200||
    !Number.isInteger(s.rows)||!Number.isInteger(s.columns)||Math.min(s.rows,s.columns)<1||
    s.rows*s.columns>256||s.ribMm<.25)throw Error("Use positive measurements and at most 256 square windows.");
  const side=Math.min((s.widthMm-(s.columns+1)*s.ribMm)/s.columns,(s.heightMm-(s.rows+1)*s.ribMm)/s.rows);
  if(side<2)throw Error("That leaves less than 2 mm per square. Use fewer windows or thinner ribs.");
  const pitch=side+s.ribMm, x0=(s.widthMm-(s.columns*pitch-s.ribMm))/2,y0=(s.heightMm-(s.rows*pitch-s.ribMm))/2;
  return Array.from({length:s.rows*s.columns},(_,i)=>{
    const row=Math.floor(i/s.columns),col=i%s.columns;
    return {row,col,id:`square-${row+1}-${col+1}`,x:number(x0+col*pitch),y:number(y0+row*pitch),side:number(side)};
  });
}
export function isSquareFrame(svg:string|null|undefined){return Boolean(svg?.includes(FRAME_MARKER));}
export function readSquareFrame(svg:string|null|undefined):SquareFrameSpec|null{
  if(!isSquareFrame(svg))return null;
  const params=svg?.match(/data-square-layout="([\d.,]+)"/)?.[1].split(",").map(Number);
  if(params?.length!==6)return null;
  const [widthMm,heightMm,gapMm,rows,columns,ribMm]=params;
  const s={widthMm,heightMm,gapMm,rows,columns,ribMm};
  try{squareFrameCells(s);return s;}catch{return null;}
}
export function squareTravelMm(pitch:number,count:number,gap:number,distance=MEASURED_DISTANCE){
  return gap>0?pitch/count*distance/gap:0;
}
function source():FrameSource{
  const canvas=document.createElement("canvas");canvas.width=canvas.height=12;
  const ctx=canvas.getContext("2d")!;
  return {id:"square-signals",name:"Off / ivory / cyan",kind:"procedural",width:12,height:12,createdAt:STAMP,
    frames:[DARK,"#f7f5e8","#45e5ff"].map(color=>{ctx.fillStyle=color;ctx.fillRect(0,0,12,12);return canvas.toDataURL("image/png");})};
}
export function makeMeasuredFrame(s:SquareFrameSpec=MEASURED_FRAME,previous?:ProjectData):ProjectData{
  const cells=squareFrameCells(s);
  const base=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s.widthMm} ${s.heightMm}" data-inthebox-laptop-frame="true" ${FRAME_MARKER} data-square-layout="${values(s).join(",")}"><g data-frame-child="mask">${cells.map(c=>`<rect id="${c.id}" data-zone-id="${c.id}" x="${c.x}" y="${c.y}" width="${c.side}" height="${c.side}" fill="#202731"/>`).join("")}</g></svg>`;
  let raw=base;
  if(previous?.originalSvgContent){
    const parser=new DOMParser(),doc=parser.parseFromString(base,"image/svg+xml"),old=parser.parseFromString(previous.originalSvgContent,"image/svg+xml");
    const originalSpec=readSquareFrame(previous.originalSvgContent);
    const sx=originalSpec?s.widthMm/originalSpec.widthMm:1,sy=originalSpec?s.heightMm/originalSpec.heightMm:1;
    const extras=doc.createElementNS(doc.documentElement.namespaceURI,"g");
    extras.setAttribute("data-frame-extras","true");
    for(const el of Array.from(old.documentElement.children)){
      if(el.getAttribute("data-frame-child")==="mask")continue;
      const next=doc.importNode(el,true);
      if(next.hasAttribute("data-inthebox-mask-art")||next.hasAttribute("data-editor-rear-art")){
        next.setAttribute("x","0");next.setAttribute("y","0");next.setAttribute("width",String(s.widthMm));next.setAttribute("height",String(s.heightMm));
        doc.documentElement.prepend(next);
      }else extras.append(next);
    }
    if(extras.childElementCount){
      if(sx!==1||sy!==1)extras.setAttribute("transform",`scale(${sx} ${sy})`);
      doc.documentElement.append(extras);
    }
    raw=new XMLSerializer().serializeToString(doc);
  }
  const {zones,instrumentedSvgContent}=instrumentSVG(raw);
  const byId=new Map(cells.map(c=>[c.id,c]));
  const mid=Math.floor(s.columns/2);
  const steps=new Map([[0,1],[1,2],[2,3],[4,3]]);
  const originRow=Math.max(0,Math.floor(s.rows/2)-2);
  const settings:ProjectData["settings"]=Object.fromEntries(zones.map((z,i)=>{
    const c=byId.get(z.id);
    const old=previous?.settings[z.id];
    if(old)return [z.id,{...old}];
    if(!c)return [z.id,{zoneId:z.id,tagName:z.tagName,originalId:z.originalId,zoneName:z.defaultName,frameCount:2,windowWidth:1,revealDirection:{angle:0,dx:1,dy:0},zOrder:i}];
    const slot=(c.col===mid||c.col===mid+1)?steps.get(c.row-originRow):undefined;
    const count=slot!==undefined?4:((c.row+c.col)%4===0?3:2);
    const angle=slot!==undefined?90:[0,90,45,135][(c.col+2*c.row)%4];
    const rad=angle*Math.PI/180, pitch=slot!==undefined?(c.row-originRow===4?4.8:3.8):[3.8,4.6,5.4][(c.col+c.row)%3];
    const intro=Array.from({length:count},(_,index)=>index===slot?(c.col===mid+1?2:1):0);
    return [z.id,{zoneId:z.id,originalId:z.originalId,tagName:z.tagName,
      zoneName:`Square ${c.row+1} · ${c.col+1}`,frameCount:count,windowWidth:pitch/count*.86,slitPitchMm:pitch,
      phase:0,zOrder:i,revealDirection:{angle,dx:Math.cos(rad),dy:Math.sin(rad)},lockToCommonAnchor:true,
      sourceId:"square-signals",selectedFrameIndices:intro,notes:"Square shape fixed. Only its optical settings vary."}];
  }));
  const builtInPath:ProjectData["viewerPaths"]=[{id:"measured-square-sweep",name:"Vertical square relay",preset:"custom" as const,viewingDistanceMm:MEASURED_DISTANCE,
    waypoints:[{xMm:0,yMm:0},{xMm:0,yMm:squareTravelMm(4.8,4,s.gapMm)*3}]}];
  const path=previous?.viewerPaths?.length ? previous.viewerPaths.map(p=>p.id===builtInPath[0].id?builtInPath[0]:p) : builtInPath;
  const pose={...(previous?.gridPose3D??DEFAULT_GRID_POSE_3D),gapMm:s.gapMm};
  return {...previous,schemaVersion:"2.0",projectName:previous?.projectName??"Measured Square Frame",fileName:previous?.fileName??"measured-square-frame.svg",
    svgContent:instrumentedSvgContent,originalSvgContent:raw,zones,settings,frameSources:previous?.frameSources??{"square-signals":source()},
    commonAnchor:{x:s.widthMm/2,y:s.heightMm/2},printSpec:{...(previous?.printSpec??DEFAULT_PRINT_SPEC),widthMm:s.widthMm,heightMm:s.heightMm,
      plateGapMm:s.gapMm,marginMm:0,includeRegistrationMarks:false,calibrationDistanceMm:MEASURED_DISTANCE,paperColor:DARK},
    viewerPaths:path,gridPose3D:pose,savedGridPoses:previous?.savedGridPoses??[
      {id:"closed-fit",name:"Measured · closed",pose},{id:"gentle-tilt",name:"Compare · small tilt",pose:{...pose,tiltXDeg:2}}
    ],updatedAt:STAMP};
}

export function makeCleanMeasuredFrame(s:SquareFrameSpec=MEASURED_FRAME):ProjectData{
  const p=makeMeasuredFrame(s);
  const blank=document.createElement("canvas");blank.width=blank.height=12;
  const sample=p.frameSources?.["square-signals"];
  if(sample)sample.frames[0]=blank.toDataURL("image/png");
  for(const settings of Object.values(p.settings))settings.selectedFrameIndices=Array(settings.frameCount).fill(0);
  return {...p,projectName:"Untitled Square Frame",updatedAt:new Date().toISOString()};
}
