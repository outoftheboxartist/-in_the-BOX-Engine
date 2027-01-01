import {contours,cutSVG} from './cut.mjs'
import {regions} from './regions.mjs';
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const quantile=(samples,p)=>samples.length?samples[Math.ceil(p*(samples.length-1))]:0;
// Counts are geometric candidates only. Buffer is an allowance for bleed and placement error.
export function fitFrames(pitch,opening,buffer=.1){
  if(!(pitch>0 && opening>0 && buffer>=0))return 0;
  return Math.min(12,Math.floor((pitch+1e-9)/(opening+buffer)));
}
export function makeLineBands(o,tone){
  const {width:W,height:H,pitch:p,angle,min,contrast,gamma,invert,guard}=o;
  const angleRad=angle*Math.PI/180, ux=Math.cos(angleRad),uy=Math.sin(angleRad),nx=Math.sin(angleRad),ny=-Math.cos(angleRad);
  const base=([n,t])=>[W/2+nx*n+ux*t,H/2+ny*n+uy*t];
  const normalSpan=(Math.abs(nx)*W+Math.abs(ny)*H)/2;
  const tangentSpan=(Math.abs(ux)*W+Math.abs(uy)*H)/2;
  const count=Math.ceil(normalSpan/p)+1;
  const steps=Math.max(12,Math.min(Math.ceil(2*tangentSpan/Math.max(.35,Math.min(p*.48,1.2)))+2, Math.floor(110000/(2*count+1))));
  const pitchT=(tangentSpan*2+2)/steps;
  const lines=[];
  const bars=[],gaps=[];
  let prev=null;
  for(let i=-count;i<=count;i++){
    const n=i*p,line=[],left=[],right=[];
    for(let j=0;j<=steps;j++){
      const t=-tangentSpan-1+j*pitchT;
      const [x,y]=base([n,t]);
      let light=clamp((tone(clamp(x,0,W),clamp(y,0,H))-.5)*contrast+.5,0,1);
      if(invert)light=1-light;
      const bar=min+Math.pow(1-light,gamma)*(p-min*2);
      line.push(bar);left.push(base([n-bar/2,t]));right.push(base([n+bar/2,t]));
    }
    lines.push(line);
    bars.push(left.concat(right.slice().reverse()));
    if(prev)gaps.push(prev.right.concat(left.slice().reverse()));
    prev={line,right};
  }
  const sample=(x,y)=>{
    const n=clamp((nx*x+ny*y)/p+count,0,lines.length-1.000001)
    const t=clamp((ux*x+uy*y+tangentSpan+1)/pitchT,0,steps-.000001)
    const j=Math.floor(t),k=Math.floor(n),f=n-k
    const at=i=>{const q=lines[clamp(i,0,lines.length-1)];return q[j]+(q[j+1]-q[j])*(t-j)}
    const a=at(k),b=at(k+1),mid=(a+b)/2
    const other=f<.5?(at(k-1)+a)/2:(b+at(k+2))/2
    return [a+(b-a)*f,p-mid-(other-mid)*Math.abs(f-.5)]
  };
  return {bars,gaps,sampleAt:(x,y)=>sample(x-W/2,y-H/2)};
}
export function makeField(o,tone){
  const bands=makeLineBands(o,tone),p=o.pitch,guard=o.guard;
  const {bars,gaps}=bands;
  const zones=regions(o,(x,y)=>bands.sampleAt(x+o.width/2,y+o.height/2),fitFrames);
  const bins=new Map();
  for(const z of zones){
    const swapped=o.outputMode==='inverse';
    if(swapped)[z.bars,z.gaps]=[z.gaps,z.bars];
    z.bars.sort((a,b)=>a-b);z.gaps.sort((a,b)=>a-b);
    z.bar=quantile(z.bars,.5);z.gap=quantile(z.gaps,.5);
    z.bar80=quantile(z.bars,.8);z.gap80=quantile(z.gaps,.8);
    z.barFrames=fitFrames(p,z.bar80,guard);z.gapFrames=fitFrames(p,z.gap80,guard);
    z.polarity=!z.gaps.length?'inverse':!z.bars.length||(swapped?z.gap<z.bar:z.gap<=z.bar)?'normal':'inverse';
    z.opening=z.polarity==='normal'?z.gap:z.bar;
    z.frames=z.polarity==='normal'?z.gapFrames:z.barFrames;
    z.signedFrames=z.polarity==='normal'?z.frames:-z.frames;
    z.count=z.polarity==='normal'?z.gaps.length:z.bars.length;
    z.spread=z.polarity==='normal'?z.gap80-quantile(z.gaps,.2):z.bar80-quantile(z.bars,.2);
    if(z.count){
      const width=Math.round(z.opening*10)/10;
      const key=[width,z.polarity,z.frames].join(':');
      const group=bins.get(key)||{opening:width,polarity:z.polarity,frames:z.frames,tiles:0};
      group.tiles++;bins.set(key,group);
    }
    delete z.gaps;delete z.bars;
  }
  return {bars,gaps,zones,groups:[...bins.values()].sort((a,b)=>b.tiles-a.tiles||b.frames-a.frames)};
}
export function vectorSVG(field,o,mode,unit='mm'){
  return cutSVG(contours(field,o,mode),o.width,o.height,unit)
}
