import {regionReadiness,reviewMetadata,encodeReview} from './zone-review.mjs?v=114'
import {makePhotoMaskProject} from './photo-mask.mjs?v=102'
// Converts measured halftone patches into ordinary engine zones.
// All zones share the same halftone cut. Motion only changes the rear layer.
export function makeHalftoneProject({options:o,ink,zones:measurements,front,name,basePrint={},gap=15,distance=600,photoRegions,copyColor,importSession,sourceImage,halftoneSettings}){
  if(photoRegions)return makePhotoMaskProject({options:o,front,photoRegions,copyColor,name,basePrint,gap,distance,importSession});
  if(!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(front))throw Error('Missing halftone artwork.');
  if(![o.width,o.height,o.pitch].every(x=>Number.isFinite(x)&&x>0))throw Error('Invalid halftone dimensions.');
  const W=o.width,H=o.height,tw=W/8,th=H/6;
  const angle=((o.angle-90)%360+360)%360,a=angle*Math.PI/180,zones=[],settings={};
  if(ink&&!/^[MLZ0-9. -]+$/.test(ink))throw Error('Invalid cut path')
  const stamp=ink?' data-hf-ink="'+W+'|'+H+'|'+ink+'"':''
  const sourceStamp=halftoneSettings?' data-hf-settings="'+encodeURIComponent(JSON.stringify(halftoneSettings)).replace(/'/g,'%27')+'"':'';
  const excluded=new Set(halftoneSettings?.excludedRegions||[]);
  const reviewStamp=' data-hf-review="'+encodeReview(reviewMetadata(measurements,o,excluded))+'"';
  const xml=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" width="100%" height="100%" data-editor-layout="sheet" data-inthebox-halftone-zones="true"'+stamp+sourceStamp+reviewStamp+'>','<image data-inthebox-mask-art="true" href="'+front+'" x="0" y="0" width="'+W+'" height="'+H+'" pointer-events="none" preserveAspectRatio="none"/>'];
  if(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(sourceImage||''))xml.push('<image data-hf-source-art="true" href="'+sourceImage+'" display="none" pointer-events="none"/>');
  const clean=n=>String(+n.toFixed(5));
  let serial=0,trial=0;
  for(const z of measurements){
    // Keep the existing serial sequence, including deliberately excluded slots.
    if(!z.count)continue;
    const state=regionReadiness(z,o,excluded);
    const id=z.d?('halftone-region-'+(z.frames<2?'trial-'+(++trial):++serial)):'halftone-r'+(z.row+1)+'-c'+(z.col+1),inverse=z.polarity==='inverse';
    const zoneAngle=((z.angle??o.angle)-90+360)%360,za=zoneAngle*Math.PI/180;
    const n=state.frames,aperture=Math.min(z.polarity==='normal'?z.gap80:z.bar80,o.pitch/n*.9);
    if(!state.ready||!(aperture>0))continue;
    const x=z.col*tw,y=z.row*th;const tagName=z.d?'path':'rect';const title=(z.d?'Region '+z.id.split('-').pop():'Zone '+(z.row+1)+'·'+(z.col+1))+' · '+(inverse?'−':'+')+n;
    zones.push({id,originalId:id,tagName,defaultName:title});
    settings[id]={zoneId:id,originalId:id,tagName,zoneName:title,frameCount:n,windowWidth:aperture,slitPitchMm:o.pitch,
      revealDirection:{angle:zoneAngle,dx:Math.cos(za),dy:Math.sin(za)},phase:inverse!==(o.outputMode==='inverse')?0:.5,zOrder:zones.length,
      isStatic:true,sourceId:null,lockToCommonAnchor:false,notes:state.experimental?'Two-frame trial. Frames may overlap.':'Halftone · '+(inverse?'inverse / dark bar':'normal / light gap')+
      ' · '+n+' optical slots. Select this zone and draw or import frame art behind the halftone.'};
    if(z.d){
      if(!/^[MLZ0-9. ]+$/.test(z.d))throw Error('Invalid contour')
      xml.push('<path id="'+id+'" data-zone-id="'+id+'" data-halftone-zone="true" data-hf-region-id="'+z.id+'" data-halftone-polarity="'+z.polarity+'" data-halftone-count="'+n+'" fill="#101419" fill-opacity="0" data-label-x="'+clean(z.cx)+'" data-label-y="'+clean(z.cy)+'" fill-rule="evenodd" clip-rule="evenodd" pointer-events="all" d="'+z.d+'"/>')
    }else xml.push('<rect id="'+id+'" data-zone-id="'+id+'" data-halftone-zone="true" data-halftone-polarity="'+(inverse?'inverse':'normal')+'" data-halftone-count="'+n+'" fill="#101419" fill-opacity="0" pointer-events="all" x="'+clean(x)+'" y="'+clean(y)+'" width="'+clean(tw)+'" height="'+clean(th)+'"/>');
  }
  xml.push('</svg>');
  const svg=xml.join(''),len=o.pitch*distance/gap;
  const paths=zones.length?[{id:'halftone-walk',name:'Across the lines · one cycle',preset:'custom',viewingDistanceMm:distance,
    waypoints:[{xMm:-Math.cos(a)*len*.5,yMm:-Math.sin(a)*len*.5},{xMm:Math.cos(a)*len*.5,yMm:Math.sin(a)*len*.5}]}]:[];
  return {schemaVersion:'2.0',projectName:(name||'Untitled')+' · Halftone',fileName:'line-halftone.svg',
    svgContent:svg,originalSvgContent:svg,zones,settings,frameSources:{},commonAnchor:{x:W/2,y:H/2},updatedAt:new Date().toISOString(),
    printSpec:{...basePrint,widthMm:W,heightMm:H,marginMm:0,paperColor:'#07090d',plateGapMm:gap,calibrationDistanceMm:distance,registerRearArtwork:true},
    gridPose3D:{gapMm:gap,shiftXMm:0,shiftYMm:0,tiltXDeg:0,tiltYDeg:0,twistZDeg:0},viewerPaths:paths};
}
export function nearestHalftone(svg,x,y){
  const bounds=svg.viewBox.baseVal;
  if(x<bounds.x||x>bounds.x+bounds.width||y<bounds.y||y>bounds.y+bounds.height)return null;
  // A click in an unmapped/insufficient region must not silently select a
  // different region. Closed-path holes and excluded areas remain empty.
  for(const r of svg.querySelectorAll('[data-halftone-zone]')){
    if(r.isPointInFill?.(new DOMPoint(x,y)))return r.getAttribute('data-zone-id');
    if(!r.isPointInFill&&r.tagName?.toLowerCase()==='rect'){const b=r.getBBox();if(x>=b.x&&x<=b.x+b.width&&y>=b.y&&y<=b.y+b.height)return r.getAttribute('data-zone-id')}
  }
  return null;
}
