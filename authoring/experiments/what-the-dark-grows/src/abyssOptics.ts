import {MEASURED_FRAME} from "./measuredFrame";
import {studioHome,type StudioMark,type StudioPoint} from "./walkaroundStudioState";
export const ABYSS_MARKER='data-inthebox-abyss-study="true"';
export const ABYSS_TITLE="What the Dark Grows";
export const ABYSS_GAP=MEASURED_FRAME.gapMm;
export const ABYSS_D=600;
export const ABYSS_ANGLE=57;
export const ABYSS_STEP=.71;
export const ABYSS_PITCH=5*ABYSS_STEP;
export const ABYSS_APERTURE=.63;
const theta=ABYSS_ANGLE*Math.PI/180;
export const ABYSS_NORMAL={x:Math.cos(theta),y:Math.sin(theta)};
export const ABYSS_FRAMES=[0,2,4,3,1];
export const ABYSS_LABELS=["Eye","Gaze into the abyss","Gazes back","You"] as const;
const home=studioHome(ABYSS_D);
const fanBase=ABYSS_D/(ABYSS_D-ABYSS_GAP);
const travel=ABYSS_STEP*ABYSS_D/ABYSS_GAP;
function view(i:number,slot:number,xMm:number,zMm:number,holdS:number):StudioMark{
  const phaseMm=slot*ABYSS_STEP*fanBase*(zMm-ABYSS_GAP)/ABYSS_GAP;
  return {id:`abyss-${i}`,eye:{xMm,yMm:(xMm*ABYSS_NORMAL.x-phaseMm)/ABYSS_NORMAL.y,zMm},target:home.target,holdS};
}
export const ABYSS_MARKS=[
  {...home,holdS:.8},
  view(2,-1,-travel/ABYSS_NORMAL.x,ABYSS_D,1.6),
  view(3,1,travel/ABYSS_NORMAL.x*.92,ABYSS_D,1.35),
  view(4,3,travel/ABYSS_NORMAL.x*.92,588,1.65),
  {...home,id:"abyss-return"},
];
export const ABYSS_TRANSIT=7;
export const ABYSS_BUD=view(5,2,travel/ABYSS_NORMAL.x*.92,594,0);
export const ABYSS_CENTER={x:26,y:46,width:189.3,height:98.5};
export const ABYSS_EDGE_PITCH=2*(-ABYSS_MARKS[3].eye.yMm)*ABYSS_GAP/(ABYSS_MARKS[3].eye.zMm-ABYSS_GAP)/fanBase;
export function abyssOptics(eye:StudioPoint){
  const fan=ABYSS_GAP/(eye.zMm-ABYSS_GAP);
  const shiftX=eye.xMm*fan/fanBase,shiftY=-eye.yMm*fan/fanBase;
  return {shiftX,shiftY,scale:(1+fan)/fanBase,slot:(shiftX*ABYSS_NORMAL.x+shiftY*ABYSS_NORMAL.y)/ABYSS_STEP};
}
