export const studios = Object.freeze([
 {id:'gallery',label:'Gallery'},
 {id:'underground',label:'Underground'}
]);
export const defaultStudio = 'underground';
export function readStudio(){
 try {const id=localStorage.getItem('itb.room.121');if(studios.some(s=>s.id===id))return id}catch{}
 return defaultStudio
}
export function saveStudio(id){try{localStorage.setItem('itb.room.121',id)}catch{}}

export const underground = Object.freeze({
 id:'underground', background:0x070b12, floor:0x1d2b3b, lamp:0xa1ccff,
 lights:[
  [0x9dbfff,0x26324a,.38],
  [0xbcd9ff,null,880],
  [0x65a1ff,null,760],
  [0x88b7ff,null,.25]
 ]
});
export function studioPreset(id) { return id===underground.id ? underground : null; }
// Baked lighting and masonry in one wall texture. Created only when selected.
export function paintUnderground(ctx){
 const {width:w,height:h}=ctx.canvas;
 const brickW=w/15, brickH=h/20, mortar=2.1;
 let seed=41337;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 ctx.fillStyle='#101820';ctx.fillRect(0,0,w,h);
 for(let r=0;r<21;r++)for(let c=-1;c<15;c++){
  const x=c*brickW+r%2*brickW/2,y=r*brickH;
  const v=Math.floor(17+random()*11);
  const g=ctx.createLinearGradient(0,y,0,y+brickH);
  g.addColorStop(0,`rgb(${v+7} ${v+9} ${v+12})`);
  g.addColorStop(.13,`rgb(${v+1} ${v+3} ${v+7})`);
  g.addColorStop(.86,`rgb(${v} ${v+2} ${v+5})`);
  g.addColorStop(1,`rgb(${v-5} ${v-3} ${v})`);
  ctx.fillStyle=g;ctx.fillRect(x+mortar,y+mortar,brickW-mortar*1.6,brickH-mortar*1.5);
  for(let k=0;k<48;k++){
   ctx.fillStyle=random()>.5?'#c3d2e721':'#050b155a';
   ctx.fillRect(x+4+random()*(brickW-8),y+4+random()*(brickH-8),random()*2+1,.7+random()*1.4);
  }
 }
 // Two restrained pools above the artwork and the cool spill low on the wall.
 ctx.globalCompositeOperation='screen';
 const glow=(x,y,xScale,yScale,rgb,alpha)=>{
   ctx.save();ctx.translate(x*w,y*h);ctx.scale(w*xScale,h*yScale);
   const g=ctx.createRadialGradient(0,0,0,0,0,1);
   g.addColorStop(0,`rgba(${rgb},${alpha})`);g.addColorStop(.42,`rgba(${rgb},${alpha*.39})`);
   g.addColorStop(1,`rgba(${rgb},0)`);ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
 };
 glow(.438,.419,.18,.34,'80,156,233',.29);
 glow(.558,.423,.23,.36,'64,114,208',.24);
 glow(.50,.69,.31,.15,'24,104,216',.31);
 ctx.globalCompositeOperation='source-over';
 const v=ctx.createLinearGradient(0,0,w,0);
 v.addColorStop(0,'#030509e8');v.addColorStop(.31,'#03050930');v.addColorStop(.54,'#03050900');v.addColorStop(.73,'#03050938');v.addColorStop(1,'#030509e8');
 ctx.fillStyle=v;ctx.fillRect(0,0,w,h);
}
