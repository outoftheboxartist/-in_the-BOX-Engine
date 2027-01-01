export const tau=Math.PI*2
export function layout(x,y,r){
 const arc=(a,b,r)=>Array.from({length:97},(_,i)=>{
   let theta=a+(b-a)*i/96
   return [(x+r*Math.cos(theta))*190.5,(y+r*Math.sin(theta))*190.5].map(n=>n.toFixed(5)).join(' ')
 })
 const half=(a,b)=>[...arc(a,b,r),...arc(b,a,r*.56)]
 return [['Gaze',0,[...arc(0,Math.PI,r*.56),...arc(Math.PI,tau,r*.56).slice(1,-1)]],
 ['Crown',90,half(Math.PI,tau)],['Undertow',135,half(0,Math.PI)]]
}
export function makeProject({x,y,r,title},front,frames){
 const zones=[],settings={},frameSources={},updatedAt=new Date().toISOString()
 let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 190.5 190.5" width="100%" height="100%" data-editor-layout="sheet" data-inthebox-photo-mask="true" data-witness="true"><image data-inthebox-mask-art="true" href="'+front+'" width="190.5" height="190.5" x="0" y="0" pointer-events="none" preserveAspectRatio="none"/>'
 frameSources.iris={id:'iris',kind:'images',name:'Iris cycle',width:1200,height:1200,frames,createdAt:updatedAt}
 layout(x,y,r).forEach(([name,angle,points],i)=>{
   const id='optic-'+i,z={id,originalId:id,tagName:'path',defaultName:name}
   zones.push(z)
   svg+='<path id="'+id+'" data-zone-id="'+id+'" data-trace-outline="true" fill="#050509" fill-opacity="0" fill-rule="evenodd" pointer-events="all" d="M '+points.join(' L ')+' Z"/>'
   settings[id]={zoneId:id,originalId:id,tagName:'path',zoneName:name,frameCount:4,windowWidth:.34,slitPitchMm:1.6,revealDirection:{angle,dx:Math.cos(angle*tau/360),dy:Math.sin(angle*tau/360)},phase:0,zOrder:i,isStatic:false,sourceId:'iris',selectedFrameIndices:[0,1,2,3],lockToCommonAnchor:true,frameTransform:{offsetXMm:0,offsetYMm:0,scale:1,rotationDeg:0,opacity:1},notes:'Optical FX · Four cyclic poses'}
 })
 svg+='</svg>'
 return {schemaVersion:'2.0',projectName:title,fileName:'optical-fx.svg',svgContent:svg,originalSvgContent:svg,zones,settings,frameSources,updatedAt,commonAnchor:{x:95.25,y:95.25},printSpec:{widthMm:190.5,heightMm:190.5,marginMm:0,paperColor:'#050509',plateGapMm:24,calibrationDistanceMm:600,registerRearArtwork:true},gridPose3D:{gapMm:24,shiftXMm:0,shiftYMm:0,tiltXDeg:0,tiltYDeg:0,twistZDeg:0},viewerPaths:[{id:'eye-orbit',name:'Around the iris',preset:'custom',viewingDistanceMm:600,waypoints:[[0,0],[10,0],[20,0],[0,10],[-10,0],[0,-10],[0,0]].map(([xMm,yMm])=>({xMm,yMm}))}]}
}
