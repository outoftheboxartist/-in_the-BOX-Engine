// Motion is evaluated at discrete optical slots, independent of playback rate.
const tau=Math.PI*2,clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export const effects=['Flow','Wave','Ripple','Vortex','Breathe','Sway','Glitch','Field']
export const defaults={effect:'Flow',angle:0,cx:.5,cy:.5,strength:6,frequency:3,phase:0,seed:17}
export function random(seed){
 let n=seed>>>0
 return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}
}
export function evolve(p,seed){
 const rand=random(seed)
 return [-1,0,1].map((side,i)=>({...p,seed:Math.floor(rand()*100000),angle:(p.angle+360+Math.round((rand()-.5)*96))%360,
 strength:clamp(Math.round(p.strength*(1+side*.35)+rand()*2),1,18),
 frequency:clamp(Math.round(p.frequency+side*2+rand()),1,10),phase:Math.round(rand()*359),
 effect:i===2?effects[(effects.indexOf(p.effect)+1+Math.floor(rand()*7))%8]:p.effect}))
}
export function dimensions(ratio,edge){
 if(!Number.isFinite(ratio)||ratio<=0)throw Error('Choose a zone with a visible outline.')
 return [Math.max(1,Math.round(edge*Math.min(1,ratio))),Math.max(1,Math.round(edge*Math.min(1,1/ratio)))]
}
export function paintMask(w,h,strokes){
 const field=new Float32Array(w*h),pins=new Float32Array(w*h)
 if(!strokes.some(s=>s.tool==='paint'))field.fill(1)
 for(const s of strokes){
  const r=Math.max(1,s.radius*Math.min(w,h)),map=s.tool==='pin'?pins:field
  let last
  for(const [x,y] of s.points){
   const X=x*(w-1),Y=y*(h-1),[lx,ly]=last||[X,Y]
   const steps=Math.max(1,Math.ceil(Math.hypot(X-lx,Y-ly)/Math.max(1,r*.28)))
   for(let j=1;j<=steps;j++){
    const a=lx+(X-lx)*j/steps,b=ly+(Y-ly)*j/steps
    for(let v=Math.max(0,Math.ceil(b-r));v<=Math.min(h-1,b+r);v++){
     for(let u=Math.max(0,Math.ceil(a-r));u<=Math.min(w-1,a+r);u++){
      const k=v*w+u,d=((u-a)**2+(v-b)**2)/(r*r)
      if(d>1)continue
      const t=clamp((1-d)*1.55,0,1),q=t*t*(3-2*t)
      if(s.tool==='erase'){pins[k]*=1-q;field[k]*=1-q}
      else map[k]=Math.max(map[k],q)
     }
    }
   }
   last=[X,Y]
  }
 }
 for(let k=0;k<field.length;k++)field[k]*=1-pins[k]
 return {field,pins}
}
export function pose(src,out,w,h,mask,p,phase){
 const rad=p.angle*tau/360,ux=Math.cos(rad),uy=Math.sin(rad),size=Math.min(w,h),amp=p.strength*size/100
 const t=tau*(phase-Math.floor(phase)+p.phase/360),k=tau*p.frequency,pulse=Math.sin(t+.65),side=Math.cos(t+.65)
 const rand=random(p.seed),bands=Array.from({length:Math.ceil(p.frequency*9)+1},()=>rand()*tau)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,idx=i*4,m=mask[i]*amp
  if(m===0){for(let c=0;c<4;c++)out[idx+c]=src[idx+c];continue}
  const a=(x-p.cx*(w-1))/size,b=(y-p.cy*(h-1))/size,u=ux*a+uy*b,v=-uy*a+ux*b
  let dx=0,dy=0
  switch(p.effect){
   case 'Wave':dy=Math.sin(k*u-t+.53);break
   case 'Ripple':{const r=Math.sqrt(u*u+v*v),s=Math.sin(k*r-t+.62)/Math.max(r,.04);dx=u*s;dy=v*s;break}
   case 'Vortex':{const r=Math.sqrt(u*u+v*v),angle=2.8*m/size*pulse*Math.exp(-r*p.frequency*.45)
    const c=Math.cos(angle),s=Math.sin(angle);dx=(u*(1-c)-v*s)*size/m;dy=(v*(1-c)+u*s)*size/m;break}
   case 'Breathe':dx=u*pulse*1.7;dy=v*pulse*1.7;break
   case 'Sway':dx=Math.sin(t+.5+v*p.frequency*.4)*clamp(-v*1.8,-1,1);break
   case 'Glitch':{const z=bands[Math.floor((v*size/Math.hypot(w,h)+1)*.5*(bands.length-1))]??0
    dx=Math.sin(t+z)*Math.pow(Math.abs(Math.cos(z)),5);break}
   case 'Field':dx=Math.sin(k*v+Math.cos(k*u+t)+p.seed)*side;dy=Math.cos(k*u+Math.sin(k*v-t))*pulse;break
   default:dx=.75*Math.sin(k*u-t+.65)+.25*Math.cos(k*v-t);dy=.24*Math.sin(k*v+t)
  }
  const X=clamp(x-m*(ux*dx-uy*dy),0,w-1),Y=clamp(y-m*(uy*dx+ux*dy),0,h-1)
  const l=Math.floor(X),top=Math.floor(Y),fx=X-l,fy=Y-top,A=(top*w+l)*4,B=A+(l<w-1?4:0),C=A+(top<h-1?w*4:0),D=C+B-A
  const wa=(1-fx)*(1-fy)*src[A+3],wb=fx*(1-fy)*src[B+3],wc=(1-fx)*fy*src[C+3],wd=fx*fy*src[D+3],alpha=wa+wb+wc+wd
  for(let c=0;c<3;c++)out[idx+c]=alpha?(src[A+c]*wa+src[B+c]*wb+src[C+c]*wc+src[D+c]*wd)/alpha:0
  out[idx+3]=alpha
 }
 return out
}
// Original seeded line studies also serve as a built-in brush test source.
export function study(ctx,w,h,mode,seed){
 const rnd=random(seed),s=Math.min(w,h),a=rnd()*tau,b=rnd()*tau
 ctx.fillStyle='#06080e';ctx.fillRect(0,0,w,h)
 const grad=ctx.createLinearGradient(0,0,w,.35*h)
 ;['#2c65ff','#46fcff','#f6ffec','#ffbf4f','#ff377e','#9164ff'].forEach((c,i)=>grad.addColorStop(i/5,c))
 ctx.strokeStyle=grad;ctx.lineWidth=s*.0026;ctx.lineJoin='round'
 for(let j=0;j<100;j++){
  const f=j/99;ctx.globalAlpha=.25+.72*Math.pow(Math.cos(f*9+a),2);ctx.beginPath()
  for(let i=0;i<=320;i++){
   const u=i/320,t=u*tau
   if(mode==='Bloom'){
    const r=s*(.04+f*.38)*(.92+.18*Math.sin(5*t+b+f*3)+.06*Math.cos(9*t+a))
    ctx.lineTo(w/2+r*Math.cos(t+f*.6),h/2+r*Math.sin(t+f*.6))
   }else{
    const y=.5+(f-.5)*(.62+.32*Math.sin(t+b))+.14*Math.sin(1.4*t+a+f*3)+.085*Math.cos(t*2.5-f*4+b)
    ctx.lineTo(u*w,y*h)
   }
  }
  ctx.stroke()
 }
 ctx.globalAlpha=1
}
export function attachMotion(row,source,transform){
 const n=source.frames.length
 if(n<2||n>32||!source.frames.every(f=>f.startsWith('data:image/')))throw Error('Invalid generated poses.')
 if(row.frameCount>1&&row.frameCount!==n)throw Error('Zone count changed. Reopen Generate.')
 const pitch=row.slitPitchMm>0?row.slitPitchMm:n*(row.windowWidth||.6)
 return {...row,frameCount:n,sourceId:source.id,isStatic:false,muted:false,lockToCommonAnchor:false,
  ...(row.frameCount>1?{}:{slitPitchMm:pitch,windowWidth:Math.min(row.windowWidth||.6,pitch*.9/n)}),
  frameTransform:{...transform},mediaRatio:source.width/source.height,freePlacement:false,allowSpill:false,
  selectedFrameIndices:Array.from({length:n},(_,i)=>i),trimRange:[0,n-1],trimPoses:n}
}
