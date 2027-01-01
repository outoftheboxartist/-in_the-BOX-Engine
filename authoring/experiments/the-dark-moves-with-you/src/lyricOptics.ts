import { MEASURED_DISTANCE as D, MEASURED_FRAME } from "./measuredFrame";
import { studioHome, type StudioMark, type StudioPoint } from "./walkaroundStudioState";

export const LYRIC_MARKER='data-inthebox-lyric-study="true"';
export const LYRIC_TITLE="The Dark Moves With You";
export const LYRIC_WORDS=["THE","DARK","MOVES","WITH","YOU"] as const;
export const LYRIC_ANGLE=58;
const a=LYRIC_ANGLE*Math.PI/180;
export const LYRIC_NORMAL={x:Math.cos(a),y:Math.sin(a)};
export const LYRIC_STEP=.59;
export const LYRIC_PITCH=6*LYRIC_STEP;
export const LYRIC_WINDOW=.50;
export const LYRIC_GAP=MEASURED_FRAME.gapMm;
// An opaque strip on position 4 keeps the last word from immediately wrapping into DARK.
export const LYRIC_SLOT_FRAMES=[0,2,3,4,5,1];
const home=studioHome(D);
const x=LYRIC_STEP*D/LYRIC_GAP/LYRIC_NORMAL.x;
const y=LYRIC_STEP*D/LYRIC_GAP/LYRIC_NORMAL.y;
const near=584;
const mark=(n:number, xMm:number, yMm:number, zMm:number, holdS:number):StudioMark=>({
  id:`lyric-${n}`, eye:{xMm,yMm,zMm},target:home.target,holdS,
});
export const LYRIC_ROUTE:StudioMark[]=[
  {...home,holdS:.9},
  mark(2,-x,0,D,1.25),
  mark(3,x,0,D,1.15),
  mark(4,x,-y,D,.85),
  mark(5,x*1.38,-(3*LYRIC_STEP*(near-LYRIC_GAP)/(D-LYRIC_GAP)*D/LYRIC_GAP-x*1.38*LYRIC_NORMAL.x)/LYRIC_NORMAL.y,near,1.4),
  mark(6,0,0,D,0),
];
export const LYRIC_TRANSIT_SECONDS=6.45;
export function lyricOptics(eye:StudioPoint){
  const p=LYRIC_GAP/(eye.zMm-LYRIC_GAP);
  const projected=(eye.xMm*LYRIC_NORMAL.x-eye.yMm*LYRIC_NORMAL.y)*p;
  const scale=D/(D-LYRIC_GAP);
  return {slot:projected/(LYRIC_STEP*scale),shiftX:eye.xMm*p/scale,shiftY:-eye.yMm*p/scale,
    sourceScale:(1+p)/scale};
}
