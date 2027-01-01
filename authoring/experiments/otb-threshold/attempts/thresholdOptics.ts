import {MEASURED_FRAME, MEASURED_DISTANCE, squareFrameCells, squareTravelMm} from "./measuredFrame";
export const THRESHOLD = "data-inthebox-threshold";
export const DIR = {x:2/Math.sqrt(5),y:-1/Math.sqrt(5)};
export const STEPS = [0,1,2,3,4,5,6,7,-2,-1] as const;
export const REAR_STEP=1.14, GAP=MEASURED_FRAME.gapMm, D=MEASURED_DISTANCE;
export const EYE_STEP=squareTravelMm(REAR_STEP,1,GAP,D);
export const MICRO_D=110, MICRO_PITCH=4.2, MICRO_WIDTH=.44;
export const MICRO_CELLS=squareFrameCells(MEASURED_FRAME).filter(c=>c.id==="square-8-3"||c.id==="square-10-3");
export const MICRO_X=MICRO_CELLS[0].x+MICRO_CELLS[0].side/2;
export const MICRO_Y=MICRO_CELLS.reduce((n,c)=>n+c.y+c.side/2,0)/2;
export const MICRO_FRAME_COUNT=7;
export const CHAPTERS=[
 {k:0,label:"1 · Black / Home"},
 {k:2,label:"2 · First light"},
 {k:4,label:"3 · Lantern moth"},
 {k:6,label:"4 · Rear OTB"},
 {k:-2,label:"5 · Nautilus"},
] as const;
export function thresholdSlot(angle:number){
 const a=angle*Math.PI/180,q=DIR.x*Math.cos(a)+DIR.y*Math.sin(a);
 // The engine puts slot k at -k/N. A signed walking projection reverses the order.
 const slot=Math.abs(q)*REAR_STEP;
 return {pitch:STEPS.length*slot,width:slot*.76,indices:STEPS.map((_,i)=>q>=0?i:(STEPS.length-i)%STEPS.length)};
}
export function microEye(i:number){
 const x=MICRO_X-MEASURED_FRAME.widthMm/2+(i-3)*MICRO_D/GAP*MICRO_PITCH/MICRO_FRAME_COUNT;
 const y=MEASURED_FRAME.heightMm/2-MICRO_Y;
 return {xMm:x,yMm:y,zMm:MICRO_D};
}
export const BALL=[
 {zone:1,offset:4,rx:3.1,ry:1.7,color:"#ff375d"},
 {zone:1,offset:-4,rx:2.3,ry:3.3,color:"#ffb22b"},
 null,
 {zone:0,offset:-3.7,rx:2.8,ry:2.6,color:"#56f3a0"},
 {zone:0,offset:3.8,rx:2.75,ry:3,color:"#56dfff"},
 null,
 {zone:1,offset:4,rx:3.2,ry:1.65,color:"#ff65cb"},
] as const;
