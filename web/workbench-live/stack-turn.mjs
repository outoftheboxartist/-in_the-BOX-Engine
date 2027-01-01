const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
export const turnDuration=280
// Direction from artwork to viewer, expressed in plate-local space.
export function reversePose({x=0,y=0,z=1}={}){
 if(![x,y,z].every(Number.isFinite)||Math.hypot(x,y,z)<1e-6)return {yaw:159,pitch:32}
 const azimuth=Math.atan2(x,z)*180/Math.PI
 const elevation=Math.atan2(y,Math.hypot(x,z))*180/Math.PI
 // Dead straight would hide the separation between planes. Bias only that pose.
 if(Math.abs(azimuth)<9&&Math.abs(elevation)<9)return {yaw:160-azimuth,pitch:19-elevation}
 return {yaw:180-azimuth,pitch:clamp(-elevation,-58,58)}
}

// Two independent phases keep the layer spread from overlapping the flip.
export const spreadDuration=225
export function stackChoreography({rear,spread,closed,reduced=()=>false,after=setTimeout,cancel=clearTimeout}){
 let phase='loading',wanted=true,timer
 const stop=()=>{if(timer!==undefined){cancel(timer);timer=undefined}}
 const wait=(ms,fn)=>{stop();if(reduced()){fn();return}timer=after(()=>{timer=undefined;fn()},ms)}
 const finish=()=>{phase='closed';closed()}
 const forward=()=>{
  phase='turning';rear(true)
  wait(turnDuration,()=>{if(wanted){phase='expanded';spread(true)}})
 }
 const reverse=()=>{
  phase='returning';rear(false)
  wait(turnDuration,()=>{if(!wanted)finish()})
 }
 const open=()=>{
  if(wanted||phase==='closed')return
  wanted=true;stop()
  if(phase==='collapsing'){phase='expanded';spread(true)}
  else if(phase==='returning')forward()
 }
 const close=()=>{
  if(!wanted||phase==='closed')return
  wanted=false;stop()
  if(phase==='loading'){finish();return}
  if(phase==='turning'){reverse();return}
  phase='collapsing';spread(false)
  wait(spreadDuration,()=>{if(!wanted)reverse()})
 }
 return {ready(){if(phase==='loading'&&wanted)forward()},open,close,get wanted(){return wanted},dispose(){stop();phase='closed'}}
}
