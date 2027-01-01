import {MEASURED_FRAME} from "./measuredFrame";
import {studioHome,type StudioMark} from "./walkaroundStudioState";

export const CAT_MARKER='data-inthebox-cat-halftone="true"';
export const CAT_TITLE="While the Cat Looks Away";
export const CAT_D=600;
export const CAT_GAP=MEASURED_FRAME.gapMm;
export const CAT_SLOT=.52;
export const CAT_PITCH=7*CAT_SLOT;
export const CAT_OPEN=.48;
export const CAT_HOME=studioHome(CAT_D);
export const CAT_LAYERS=[
  {id:"cat-eye-left",name:"Left eye · 3 unique glances",cx:-29,cy:-34,rx:20,ry:12},
  {id:"cat-eye-right",name:"Right eye · 3 unique glances",cx:29,cy:-34,rx:20,ry:12},
  {id:"cat-fish",name:"Left cheek · swimming fish",cx:-51,cy:15,rx:40,ry:28},
  {id:"cat-mice",name:"Right cheek · darting mice",cx:51,cy:15,rx:40,ry:28},
] as const;
export const CAT_PHASES=[0,1,2,3,-3,-2,-1] as const;
export const CAT_REVEALS=[
  {phase:-1,label:"Fish · 1"},{phase:-2,label:"Fish · 2"},{phase:-3,label:"Fish · 3"},
  {phase:1,label:"Mice · 1"},{phase:2,label:"Mice · 2"},{phase:3,label:"Mice · 3"},
] as const;
export function catScene(k:number){
  return {fish:k<0,mice:k>0,gaze:k<0?1:k>0?-1:0};
}
export function catEye(k:number){return k*CAT_SLOT*CAT_D/CAT_GAP;}
export function catView(k:number,id:string,holdS=.44):StudioMark{
  return {id,eye:{xMm:catEye(k),yMm:0,zMm:CAT_D},target:CAT_HOME.target,holdS};
}
export const CAT_MARKS=[{...CAT_HOME,holdS:.55},...CAT_REVEALS.map(r=>catView(r.phase,`cat-phase-${r.phase}`)),catView(0,"cat-return",0)];
