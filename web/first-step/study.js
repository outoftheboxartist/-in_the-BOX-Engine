import {screenLines} from './lines.js'
const W=241.3,H=190.5,D=600,gap=31.75,TAU=Math.PI*2
function paper(){
 const c=document.createElement('canvas');c.width=1900;c.height=1500
 const g=c.getContext('2d');g.scale(10,10);g.fillStyle='black';g.fillRect(0,0,190,150)
 g.fillStyle=g.strokeStyle='white';g.lineCap='round';g.lineJoin='round'
 return g
}
function front(evolution){
 const g=paper()
 for(const x of [57,133]){
  g.save();g.translate(x,35)
  g.rotate(x<95?-.13:.13)
  const grad=g.createRadialGradient(0,0,1,0,0,24)
  grad.addColorStop(0,'white');grad.addColorStop(.54,'#ddd');grad.addColorStop(1,'#555')
  g.strokeStyle=grad;g.lineWidth=10
  for(let sign of [-1,1]){
   g.beginPath();g.moveTo(-13,-13*sign);g.quadraticCurveTo(1,sign*2,13,sign*13);g.stroke()
  }
  g.restore()
 }
 // Four registration crosses inside the opening, clear of both moving zones.
 const c=screenLines(g.canvas,{lines:180,flow:32,min:0,max:97,contrast:100})
 const p=c.getContext('2d');p.fillStyle='#fff'
 if(!evolution){
  // Fixed ink occupies only the area shared by all eight fish poses.
  const core=paper(),ctx=core.canvas.getContext('2d')
  let mask
  for(let i=0;i<8;i++){
   const fg=paper();fish(fg,i*TAU/8)
   const pixels=fg.getImageData(0,0,1900,1500).data
   if(!mask)mask=pixels
   else for(let j=0;j<mask.length;j+=4)mask[j]=Math.min(mask[j],pixels[j])
  }
  const data=ctx.createImageData(1900,1500)
  for(let y=510;y<1100;y++)for(let x=510;x<1550;x++){
   const i=(y*1900+x)*4
   if(mask[i]>240){
    let a=Math.min(1,(x-510)/800)
    const width=.16+.65*a*a
    if(Math.abs((x%40)-20)<20*width){
     data.data[i]=data.data[i+1]=data.data[i+2]=255;data.data[i+3]=255
    }
   }
  }
  ctx.putImageData(data,0,0);p.drawImage(core.canvas,0,0)
 }
 for(const x of [55,1845])for(const y of [55,1445]){p.fillRect(x-17,y-2,34,4);p.fillRect(x-2,y-17,4,34)}
 return c
}
// Integrate a travelling curvature wave from snout to peduncle, preserving
// segment length. The fork pivots about the last joint with a phase lag.
export function spine(t){
 let x=151+1.7*Math.sin(t),y=80+1.4*Math.cos(t),a=0,points=[]
 for(let i=0;i<=100;i++){
  let u=i/100;a=.4*u*u*Math.sin(t+3.3*(1-u))-.04*Math.cos(t)
  points.push([x,y,a]);x-=.94*Math.cos(a);y+=.94*Math.sin(a)
 }
 return points
}
function fish(g,t){
 const P=spine(t)
 function pt(i,r){let [x,y,a]=P[i];return [x+Math.sin(a)*r,y+Math.cos(a)*r]}
 g.beginPath()
 for(let sign of [-1,1])for(let j=0;j<=100;j++){
  let i=sign===1?j:100-j,u=i/100
  const r=16*Math.pow(Math.sin(Math.PI*u),.64)*(1.18-.82*u)+2.6*u
  g.lineTo(...pt(i,sign*r))
 }
 g.closePath();g.fill()
 for(let [i,r,path] of [[36,-10,'M 0 0 Q -6 -11 -25 -11 Q -19 -6 -23 3 L 0 3Z'],[46,9,'M 0 0 Q -6 9 -17 11 L -12 -3Z'],[74,5,'M 0 0 L -13 7 L -11 -3Z']]){
  g.save();g.translate(...pt(i,r));g.rotate(-P[i][2]);g.fill(new Path2D(path));g.restore()
 }
 g.save();g.translate(...pt(100,0));g.rotate(-.54*Math.sin(t-.5))
 g.fill(new Path2D('M 5 -3 C -5 -2 -12 -15 -24 -14 Q -20 -5 -15 0 Q -21 9 -24 14 C -12 15 -5 2 5 3Z'))
 g.restore()
 g.fillStyle='black';g.beginPath();g.arc(...pt(15,-3),2.35,0,TAU);g.fill()
}
function emblem(g,atlas,k){
 const c=paper(),a=c.getTransform();c.resetTransform()
 c.drawImage(atlas,k%3*418,Math.floor(k/3)*418,418,418,0,0,418,418)
 const im=c.getImageData(0,0,418,418)
 for(let i=0;i<im.data.length;i+=4){const v=im.data[i]<144?255:0;im.data[i]=im.data[i+1]=im.data[i+2]=v}
 c.putImageData(im,0,0);c.setTransform(a)
 g.drawImage(c.canvas,0,0,418,418,5+Math.floor(k/3)*61,49,58,58)
}
export async function study(evolution,writeArt,instrument){
 const title=evolution?'The First Step':'Undertow · The Smile',slug=evolution?'first-step':'undertow-smile'
 const atlas=new Image()
 if(evolution){atlas.src=new URL('./poses.png',import.meta.url);await atlas.decode()}
 const n=evolution?3:8,slot=evolution?.8466666667:.635
 const zonespec=[
  ['current',evolution?'Water / Land / Air':'Tail beat',n,slot,0,evolution?'M 30 44 H 160 V 108 H 30 Z':'M 17 42 H 40 L 74 56 H 161 Q 176 78 160 103 H 85 L 48 112 H 17 Z'],
  ['feeling','Smile / Still / Frown',3,1.27,90,'M 34 117 Q 95 105 156 117 L 156 136 Q 95 151 34 136 Z']
 ]
 if(evolution)zonespec.splice(0,1,...['Water','Land','Air'].map((name,k)=>{
  const x=4+61*k
  return ['crossing-'+k,name,3,slot,0,'M '+x+' 48 h 60 v 60 h -60 Z']
 }))
 // Scale the design coordinates to measured millimetres.
 const geo=zonespec.map(([id,,,,,path])=>'<path id="'+id+'" d="'+path.replace(/[0-9]+/g,x=>(+x*1.27).toFixed(3))+'" fill="#000000"/>').join('')
 const doc=new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 241.3 190.5" width="241.3mm" height="190.5mm" data-inthebox-laptop-frame="true" data-inthebox-plain-gallery="true" data-inthebox-color-match="true" data-inthebox-registered-mural="true">'+geo+'</svg>','image/svg+xml')
 const ink=front(evolution).toDataURL(),now=new Date().toISOString()
 await writeArt(doc.documentElement,['top','bottom'].map(side=>({id:slug+side,side,name:'Tapered X · '+side,photo:ink,x:0,y:0,scale:1,rotation:0,hidden:false,baked:true})),['top','bottom'])
 const svg=new XMLSerializer().serializeToString(doc),{zones,instrumentedSvgContent}=instrument(svg),frameSources={},settings={}
 zones.forEach((z,index)=>{
  const [id,name,count,pitch,angle]=zonespec[index],sourceId=slug+id,indices=Array.from({length:count},(_,i)=>i)
  const frames=indices.map(i=>{
   const g=paper(),step=i>count/2?i-count:i
   if(angle===0){
    g.translate(-step*pitch/1.27,0)
    if(evolution)emblem(g,atlas,index*3+step+1)
    else fish(g,TAU*i/n)
   }else{
    g.translate(0,-step);g.lineWidth=5.5
    const bend=[1,-1,0][i];g.beginPath();g.moveTo(44,126-7*bend);g.quadraticCurveTo(95,126+30*bend,146,126-7*bend);g.stroke()
   }
   return g.canvas.toDataURL()
  })
  frameSources[sourceId]={id:sourceId,name,kind:'procedural',width:1900,height:1500,frames,createdAt:now}
  settings[z.id]={zoneId:z.id,tagName:z.tagName,originalId:id,zoneName:name,frameCount:count,windowWidth:pitch*.86,slitPitchMm:pitch*count,phase:0,zOrder:index,lockToCommonAnchor:true,revealDirection:{angle,dx:angle?0:1,dy:angle?1:0},sourceId,selectedFrameIndices:indices,notes:'Black mask, white backlight. View from 600 mm.'}
 })
 const gridPose3D={gapMm:gap,shiftXMm:0,shiftYMm:0,tiltXDeg:0,tiltYDeg:0,twistZDeg:0}
 const route=evolution?[0,-1,0,1,0,-1,0,1,0]:[0,1,2,3,4,5,6,7,8,7,6,5,4,3,2,1,0]
 let marks=route.concat([0,0,0]).map((s,i)=>({id:i?'beat-'+i:'@home',eye:{xMm:s*slot*D/gap,yMm:([1,-1,0][i-route.length]||0)*1.27*D/gap,zMm:D},target:{xMm:0,yMm:0,zMm:0},holdS:i>=route.length?.45:.12}))
 return {schemaVersion:'2.0',projectName:title,fileName:slug+'.svg',originalSvgContent:svg,svgContent:instrumentedSvgContent,zones,settings,frameSources,commonAnchor:{x:W/2,y:H/2},gridPose3D,printSpec:{widthMm:W,heightMm:H,plateGapMm:gap,calibrationDistanceMm:D,marginMm:0,dpi:300,includeRegistrationMarks:true,paperColor:'#000000'},savedGridPoses:[{id:slug+'-closed',name:'Closed',pose:gridPose3D}],viewerPaths:[],walkaroundStudio:{marks,ink:[],timing:{'@numbered-stops':{speed:1,durationS:evolution?10:7}},printInk:true},updatedAt:now}
}
