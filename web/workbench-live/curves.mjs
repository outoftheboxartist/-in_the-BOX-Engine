export const shapes=['Straight','Curve','Sine','Zigzag','Organic','Custom']
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
export const wave=Array.from({length:33},(_,i)=>Math.sin(i*Math.PI/16))
export function profile(z){
 const c=z.slitCurve||{}
 const kind=shapes.includes(c.kind)?c.kind:'Straight'
 const points=Array.isArray(c.points)&&c.points.length===33&&c.points.every(Number.isFinite)?c.points.map(x=>clamp(x,-1,1)):wave.slice()
 points[32]=points[0]
 return {kind,points,amplitude:clamp(+c.amplitude||.6,.05,2),frequency:clamp(+c.frequency||1,.25,4)}
}
export function value(c,t){
 const a=t*2*Math.PI
 switch(c.kind){
 case 'Curve':return 1-8*(t-.5)**2
 case 'Sine':return Math.sin(a)
 case 'Organic':return .59*Math.sin(a)+.27*Math.sin(2*a+.8)+.14*Math.cos(3*a)
 case 'Zigzag':return 1-4*Math.abs(t-.5)
 case 'Custom':{const i=Math.min(31,Math.floor(t*32));return c.points[i]+(c.points[i+1]-c.points[i])*(t*32-i)}
 default:return 0
 }
}
// Sample the same transverse knots on both plates in calibrated coordinates.
export function bands(i,g,U,V,b,y,K,x,w,point){
 const c=profile(i),amp=g*c.amplitude,period=12*g/c.frequency
 const n=c.kind==='Zigzag'?2:c.kind==='Organic'?64:32,step=period/n
 const knots=[]
 for(let a=Math.floor(U/step);a<=Math.ceil(V/step);a++)
  knots.push([a*step,amp*value(c,((a%n+n)%n)/n)])
 const out=[]
 for(let a=Math.floor((b-amp-K)/g-x-w);a<=Math.ceil((y+amp+K)/g-x-w);a++){
  const mid=(a+x+w)*g
  const edge=k=>knots.map(([v,d])=>point(mid+d+k,v))
  out.push({corners:edge(-K).concat(edge(K).reverse()),widthMm:2*K})
 }
 return out
}
export function traceBand(ctx,band,scale){
 band.corners.forEach(({x,y},i)=>i?ctx.lineTo(x*scale,y*scale):ctx.moveTo(x*scale,y*scale))
 ctx.closePath()
}
export const bandPath=band=>'M '+band.corners.map(p=>p.x.toFixed(3)+' '+p.y.toFixed(3)).join(' L ')+' Z'
