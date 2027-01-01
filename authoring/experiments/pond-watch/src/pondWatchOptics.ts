import { MEASURED_FRAME } from "./measuredFrame";
import { studioHome, type StudioMark } from "./walkaroundStudioState";

export const POND_MARKER='data-inthebox-pond-watch="true"';
export const POND_TITLE="While the Cat Looks Away · Pond Watch";
export const POND_D=600;
export const {widthMm:POND_W,heightMm:POND_H,gapMm:POND_GAP}=MEASURED_FRAME;
export const POND_X=.90;
export const POND_Y=.88;
export type PondKind="squirrel"|"mouse"|"eye"|"fish";
export type PondZone={id:string;name:string;kind:PondKind;angle:0|90;count:number;slot:number;open:number;path:string;bounds:[number,number,number,number]};
const sx=POND_W/1411,sy=POND_H/1114;
const path=(input:string)=>input.replace(/-?\d+(?:\.\d+)?\s+-?\d+(?:\.\d+)?/g,(p)=>{const [x,y]=p.split(/\s+/).map(Number);return `${(x*sx).toFixed(4)} ${(y*sy).toFixed(4)}`;});
const zone=(id:string,name:string,kind:PondKind,angle:0|90,count:number,slot:number,open:number,input:string,b:[number,number,number,number]):PondZone=>({id,name,kind,angle,count,slot,open,path:path(input),bounds:[b[0]*sx,b[1]*sy,b[2]*sx,b[3]*sy]});
export const POND_ZONES=[
  zone("pond-bark","Bark · squirrel", "squirrel",0,7,POND_X,.80,
    "M 88 126 Q 167 102 257 126 Q 325 160 330 249 L 320 410 Q 321 500 306 545 Q 220 561 119 524 Q 69 493 79 402 L 71 235 Q 73 173 88 126 Z",[69,100,331,562]),
  zone("pond-grass","Grass · field mice","mouse",0,7,POND_X/2,.39,
    "M 957 752 Q 992 738 1030 729 Q 1112 689 1232 674 Q 1334 682 1368 733 Q 1385 781 1346 821 Q 1248 841 1132 823 L 1034 832 Q 957 831 943 798 Q 939 773 957 752 Z",[938,672,1385,841]),
  zone("pond-left-eye","Left eye · averted glances","eye",0,7,POND_X/2,.39,
    "M 739 470 Q 744 457 755 457 Q 767 457 774 469 Q 767 484 754 485 Q 744 484 739 470 Z",[737,455,775,486]),
  zone("pond-right-eye","Right eye · averted glances","eye",0,7,POND_X/2,.39,
    "M 798 468 Q 805 454 817 454 Q 829 454 835 467 Q 831 480 818 484 Q 804 484 798 468 Z",[797,453,836,485]),
  zone("pond-water","Water · colorful koi","fish",90,4,POND_Y,.77,
    "M 162 943 Q 205 906 382 909 Q 545 882 834 891 Q 1133 874 1247 925 Q 1286 955 1242 995 Q 1189 1033 996 1055 Q 827 1084 577 1058 Q 357 1078 241 1024 Q 164 1002 162 943 Z",[159,873,1287,1087]),
] as const;
export function pondPhase(zone:PondZone,anchorStep:number){
  const steps=(zone.kind==="mouse"||zone.kind==="eye")?2*anchorStep:anchorStep;
  return (steps%zone.count+zone.count)%zone.count;
}
export function pondArtState(zone:PondZone,index:number){
  if(zone.kind==="fish")return index;
  const step=[-3,-2,-1,0,1,2,3].find(k=>pondPhase(zone,k)===index)??0;
  if(zone.kind==="squirrel")return Math.max(0,-step);
  if(zone.kind==="mouse")return Math.max(0,step);
  return step===0?0:-Math.sign(step)*(Math.abs(step)===2?1:Math.abs(step)===1?.62:.83);
}
const travel=(step:number,slot:number)=>step*slot*POND_D/POND_GAP;
export const POND_HOME={...studioHome(POND_D),holdS:.45};
export const POND_STOPS=[
  {id:"pond-squirrel-1",label:"Bark 1",x:-1,y:0},{id:"pond-squirrel-2",label:"Bark 2",x:-2,y:0},{id:"pond-squirrel-3",label:"Bark 3",x:-3,y:0},
  {id:"pond-mice-1",label:"Grass 1",x:1,y:0},{id:"pond-mice-2",label:"Grass 2",x:2,y:0},{id:"pond-mice-3",label:"Grass 3",x:3,y:0},
  {id:"pond-fish-1",label:"Pond 1",x:0,y:1},{id:"pond-fish-2",label:"Pond 2",x:0,y:2},{id:"pond-fish-3",label:"Pond 3",x:0,y:3},
] as const;
const mark=(s:(typeof POND_STOPS)[number]):StudioMark=>({id:s.id,eye:{
  xMm:travel(s.x,POND_X),yMm:-travel(s.y,POND_Y),zMm:POND_D
},target:POND_HOME.target,holdS:.34});
export const POND_MARKS:StudioMark[]=[POND_HOME,...POND_STOPS.slice(0,3).map(mark),{...POND_HOME,id:"pond-center-2",holdS:.18},
  ...POND_STOPS.slice(3,6).map(mark),{...POND_HOME,id:"pond-center-3",holdS:.18},...POND_STOPS.slice(6).map(mark),
  {...POND_HOME,id:"pond-return",holdS:0}];
