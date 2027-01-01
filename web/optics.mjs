export const baseW=160, baseD=120, stripe=2, frameCount=4, eyeZ=450, maskW=166, maskD=122;
export const pitch=(eyeZ-35)/eyeZ*stripe*frameCount, slit=pitch/frameCount;
const rad=d=>d*Math.PI/180;
export function makeRig(tilt,yaw,gap,eyeX,shiftX=0,shiftY=0,eyeY=0) {
 const a=rad(tilt),b=rad(yaw),c=Math.cos(a),s=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
 const center=Math.max(gap,3+maskW/2*Math.abs(s));
 const top=(u,v)=>[shiftX+u*c*cb-v*sb,shiftY+u*c*sb+v*cb,center+u*s];
 // Central perspective: extend the eye-to-mask ray down to z=0.
 const project=([x,y,z])=>{const k=eyeZ/(eyeZ-z);return [eyeX+(x-eyeX)*k,eyeY+(y-eyeY)*k,0]};
 return {top,project,center,min:center-maskW/2*Math.abs(s),max:center+maskW/2*Math.abs(s)};
}
export const corners=(w,d,f=(x,y)=>[x,y,0])=>[f(-w/2,-d/2),f(w/2,-d/2),f(w/2,d/2),f(-w/2,d/2)];
export function segments() {
 const result=[];
 for(let i=-Math.ceil(maskW/pitch);i<=Math.ceil(maskW/pitch);i++){
  // Center the first slit on the center of frame stripe 1.
  const lo=Math.max(-maskW/2,i*pitch+slit),hi=Math.min(maskW/2,(i+1)*pitch);
  if(lo<hi)result.push([lo,hi]);
 }
 return result;
}
export function footprint({top,project}) {
 const p=project(top(0,0)),q=project(top(slit,0));return Math.hypot(q[0]-p[0],q[1]-p[1]);
}
