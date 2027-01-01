import {BASE_W,BASE_D,wrap} from './geometry.mjs';
const tau=Math.PI*2;
const clusters=[
 // normalized center, direction in degrees, spacing on the print, field color
 [.17,.22,12,6.2,'#0c455c'], [.47,.23,55,9,'#442856'], [.78,.23,-28,6.8,'#55333e'],
 [.24,.56,85,9.3,'#3f2858'], [.56,.53,-57,11.5,'#0a4955'], [.85,.57,30,6.3,'#233c6d'],
 [.18,.83,-22,5.45,'#255064'], [.49,.82,20,6,'#59334f'], [.77,.83,100,8.1,'#244536']
].map(([x,y,a,p,bg])=>({x,y,c:Math.cos(a*Math.PI/180)/p,s:Math.sin(a*Math.PI/180)/p,bg}));
const N=192;
const atlas=new Uint8Array(N*N);
for(let j=0;j<N;j++)for(let i=0;i<N;i++){
 const x=i/(N-1),y=j/(N-1);let best=1e9,cell=0;
 for(let k=0;k<clusters.length;k++){
  const r=clusters[k],d=(x-r.x)**2+(y-r.y)**2;
  if(d<best){best=d;cell=k;}
 }
 atlas[j*N+i]=cell;
}
function field(x,y){
 const i=Math.min(N-1,Math.max(0,(x*(N-1))|0)),j=Math.min(N-1,Math.max(0,(y*(N-1))|0));
 return atlas[j*N+i];
}
export function reefPhase(x,y,ratio=1){
 const k=field(x/(BASE_W*ratio)+.5,.5-y/(BASE_D*ratio)),r=clusters[k];
 return wrap((x*r.c+y*r.s)/ratio);
}
export const animals=[
 // type, normalized center, relative size, rotation, color
 ['fish',.12,.23,.126,-.36,'#ffbc64'],['fish',.26,.21,.16,.16,'#ffdf8b'],['fish',.16,.32,.075,-.25,'#fb925c'],
 ['fish',.30,.30,.082,.36,'#ffd49b'],['fish',.08,.34,.068,-.46,'#ffb674'],['fish',.31,.15,.067,.50,'#ffdd7d'],
 ['jelly',.48,.25,.25,-.30,'#bdfd9e'],['jelly',.57,.18,.12,.45,'#d9ffb9'],['fish',.44,.12,.063,-.37,'#aaf7bd'],
 ['jelly',.74,.23,.14,.35,'#a5f4ff'],['fish',.82,.23,.18,-.65,'#92e8ff'],['fish',.91,.15,.086,-.35,'#b2f3ff'],
 ['jelly',.21,.52,.21,.43,'#75ffff'],['fish',.11,.47,.082,-.34,'#92eaff'],['fish',.30,.50,.119,-1.07,'#87e1ff'],
 ['octopus',.55,.53,.43,.31,'#ff9b69'],['fish',.64,.48,.13,.63,'#f9d29b'],['fish',.43,.62,.087,-2.25,'#ffd081'],
 ['jelly',.86,.55,.25,-.64,'#ffd48a'],['fish',.92,.49,.073,.30,'#ffe0a4'],['fish',.78,.54,.096,-2.74,'#ffd082'],
 ['octopus',.18,.81,.25,-.47,'#fca476'],['fish',.11,.74,.075,.40,'#ffbf77'],['fish',.24,.70,.083,-.20,'#ffd489'],
 ['fish',.43,.81,.14,-.34,'#aef5ff'],['fish',.54,.81,.115,-.54,'#80ffe5'],['fish',.39,.90,.068,-.70,'#aff6ff'],
 ['jelly',.75,.84,.17,.68,'#f9a3ff'],['fish',.84,.84,.16,2.42,'#f3acff'],['fish',.91,.79,.089,2.95,'#ffc5f0'],
 ['fish',.71,.76,.074,.22,'#f9b0ed'],['jelly',.54,.36,.14,1.03,'#efffaa'],['fish',.53,.49,.104,-.36,'#cef5ff']
];
function jelly(g,t,color){
 const bell=.91+.11*Math.cos(t);
 for(let i=0;i<7;i++){const x=-.27+i*.09;g.beginPath();g.moveTo(x,.04);g.bezierCurveTo(x+Math.sin(t+i)*.17,.19,x-Math.cos(t+i)*.17,.33,x+Math.sin(t+.6*i)*.19,.58+.08*Math.sin(i*1.9+t));g.strokeStyle=i%2?'#ffe3ed':color;g.lineWidth=i%2?.014:.025;g.stroke();}
 g.save();g.scale(bell,1);g.beginPath();g.moveTo(-.44,.095);g.bezierCurveTo(-.44,-.44,.44,-.44,.44,.095);g.quadraticCurveTo(.20,.23,0,.125);g.quadraticCurveTo(-.24,.23,-.44,.095);g.fillStyle=color;g.fill();g.strokeStyle='#120f24';g.lineWidth=.027;g.stroke();g.beginPath();g.ellipse(-.079,-.12,.24,.094,-.19,0,tau);g.fillStyle='#fff8e499';g.fill();g.restore();
}
function fish(g,t,color){
 g.beginPath();g.moveTo(-.24,-.04);g.lineTo(-.52,-.24+.12*Math.sin(t));g.quadraticCurveTo(-.44,.01,-.52,.23+.1*Math.sin(t));g.lineTo(-.23,.052);g.fillStyle=color;g.strokeStyle='#0e1425';g.lineWidth=.032;g.fill();g.stroke();
 g.beginPath();g.moveTo(-.32,0);g.bezierCurveTo(-.08,-.31,.33,-.25,.48,0);g.bezierCurveTo(.35,.24,-.10,.27,-.32,0);g.fill();g.stroke();
 g.beginPath();g.moveTo(-.11,.02);g.lineTo(.11,.125+.058*Math.sin(t));g.lineTo(.24,.035);g.strokeStyle='#29213f';g.lineWidth=.024;g.stroke();
 g.beginPath();g.arc(.30,-.045,.042,0,tau);g.fillStyle='#16132a';g.fill();g.beginPath();g.arc(.314,-.059,.015,0,tau);g.fillStyle='#ffffff';g.fill();
}
function octopus(g,t,color){
 for(let i=0;i<8;i++){const a=.19+i*.39,dx=Math.cos(a),dy=Math.sin(a),w=Math.sin(t+i*.65)*.23;
  g.beginPath();g.moveTo(dx*.14,dy*.14-.07);g.bezierCurveTo(dx*.40,dy*.22,dx*.59+.08*Math.cos(t+i),dy*.38+w,dx*.56-w,dy*.46+.07*Math.sin(t+i));g.strokeStyle='#181123';g.lineWidth=.108;g.lineCap='round';g.stroke();g.strokeStyle=color;g.lineWidth=.074;g.stroke();
  g.setLineDash([.012,.043]);g.strokeStyle='#fff7bfbd';g.lineWidth=.025;g.stroke();g.setLineDash([]);
 }
 g.fillStyle=color;g.beginPath();g.ellipse(0,-.13,.26,.28+.027*Math.cos(t),.08,0,tau);g.fill();g.lineWidth=.033;g.strokeStyle='#141124';g.stroke();
 for(const x of [-.091,.093]){g.beginPath();g.arc(x,-.096,.046,0,tau);g.fillStyle='#fff9dd';g.fill();g.beginPath();g.arc(x+.011,-.09,.023,0,tau);g.fillStyle='#15122a';g.fill();}
}
export function paintReef(g,width,height,f,count){
 const tex=g.createImageData(width,height),data=tex.data;
 const cols=clusters.map(({bg})=>[parseInt(bg.slice(1,3),16),parseInt(bg.slice(3,5),16),parseInt(bg.slice(5),16)]);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const a=x/width,b=y/height,col=cols[field(a,b)],i=(y*width+x)*4;
  const grain=(Math.sin(x*12.7+y*19.3)*Math.sin(x*.19-y*.35)+1)*2,light=(1-.43*b)+.06*Math.cos(15*a+27*b);
  data[i]=col[0]*light+grain;data[i+1]=col[1]*light+grain;data[i+2]=col[2]*light+grain;data[i+3]=255;
 }g.putImageData(tex,0,0);
 let seed=91274;const r=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296};
 for(let i=0;i<112;i++){const x=r()*width,y=r()*height,rr=.4+r()*2.6;
  g.beginPath();g.arc(x,y,rr,0,tau);g.strokeStyle=i%4?'#bcdfed30':'#edfff998';g.lineWidth=.65;g.stroke();}
 for(const [i,[type,x,y,s,a,color]] of animals.entries()){
  const t=tau*f/count+i*.49,sz=s*height;
  g.save();g.translate(x*width+Math.sin(t)*sz*.095,y*height+Math.cos(t+.45)*sz*.09);
  g.rotate(a+.11*Math.sin(t));g.scale(sz,sz);
  ({fish,jelly,octopus})[type](g,t,color);g.restore();
 }
}
