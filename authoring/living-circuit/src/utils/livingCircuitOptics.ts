import { MEASURED_DISTANCE, MEASURED_FRAME, squareTravelMm } from "./measuredFrame";

export const CIRCUIT={poses:8,glitchMm:1.1,gapMm:MEASURED_FRAME.gapMm,distanceMm:MEASURED_DISTANCE};
const routeAngle=Math.PI/8;
export const WALK={x:Math.cos(routeAngle),y:Math.sin(routeAngle)};
export const REAR_UNIT_MM=.80;
export const STEP_MM=squareTravelMm(REAR_UNIT_MM,1,CIRCUIT.gapMm,CIRCUIT.distanceMm);
export const circuitEye=(pose:number)=>({xMm:pose*STEP_MM*WALK.x,yMm:pose*STEP_MM*WALK.y});
export const circuitArtCompensation=(pose:number)=>({x:-pose*REAR_UNIT_MM*WALK.x,y:-pose*REAR_UNIT_MM*WALK.y});

export function circuitZoneOptics(angle:number){
  const r=angle*Math.PI/180, projected=WALK.x*Math.cos(r)+WALK.y*Math.sin(r);
  const slot=Math.abs(projected)*REAR_UNIT_MM;
  const order=Array.from({length:CIRCUIT.poses},(_,i)=>projected<0?(CIRCUIT.poses-i)%CIRCUIT.poses:i);
  return {projected,slot,order,slitPitchMm:slot*CIRCUIT.poses,windowWidth:slot*.68};
}

// Registered rear cell ownership is centered along the route rather than allowing
// overlapping bands of unlike orientations to paint over one another.
export const MID_REAR_OFFSET=circuitArtCompensation((CIRCUIT.poses-1)/2);
