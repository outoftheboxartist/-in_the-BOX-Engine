export type ViewpointProjectionPose = {
  xMm: number; yMm: number; zMm: number;
  target?: {xMm:number;yMm:number;zMm:number};
  hideFromEye?:{xMm:number;yMm:number;zMm:number};
  plane: 'front'|'back'; imageUrl: string; opacity?:number; alternateEyes?:Array<{number:number;xMm:number;yMm:number;zMm:number}>;
};
export type ViewpointProjectionSheet = {widthMm:number;heightMm:number;gapMm:number};
export type ViewpointProjectionReport = {paintedPixels:number;blockedPixels:number;usedPixels:number;coverage:number;conflictPixels:number; leakage?:Array<{position:number;fraction:number}>};
type V = [number,number,number];
const sub=(a:V,b:V):V=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot=(a:V,b:V)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=(v:V):V=>{const n=Math.hypot(...v)||1;return [v[0]/n,v[1]/n,v[2]/n];};

/** All lengths are mm, Y up; the rear picture is at Z=0. */
export function createViewpointSampler(sheet:ViewpointProjectionSheet, pose:Omit<ViewpointProjectionPose,'imageUrl'|'plane'>){
  const eye:V=[pose.xMm,pose.yMm,pose.zMm];
  const center:V=[0,0,sheet.gapMm];
  const target:V=pose.target?[pose.target.xMm,pose.target.yMm,pose.target.zMm]:center;
  const axis=unit(sub(eye,target));
  let right=unit(cross([0,1,0],axis));
  if(Math.hypot(...right)<1e-8)right=[1,0,0];
  const up=unit(cross(axis,right));
  const numerator=dot(sub(center,eye),axis);
  return {
    destination(u:number,v:number,z:number):[number,number]|null{
      const a=(u-.5)*sheet.widthMm,b=(.5-v)*sheet.heightMm;
      const x=center[0]+right[0]*a+up[0]*b,y=center[1]+right[1]*a+up[1]*b;
      const surfaceZ=center[2]+right[2]*a+up[2]*b;
      const t=(z-eye[2])/(surfaceZ-eye[2]);
      return t>0&&Number.isFinite(t)?[eye[0]+t*(x-eye[0]),eye[1]+t*(y-eye[1])]:null;
    },
    frontIntersection(x:number,y:number,z=0):[number,number]{
      const t=(sheet.gapMm-eye[2])/(z-eye[2]);
      return [eye[0]+t*(x-eye[0]),eye[1]+t*(y-eye[1])];
    },
    uv(x:number,y:number,z:number,result:[number,number]=[0,0]):[number,number]|null{
      const dx=x-eye[0],dy=y-eye[1],dz=z-eye[2];
      const denominator=dx*axis[0]+dy*axis[1]+dz*axis[2];
      if(Math.abs(denominator)<1e-8)return null;
      const t=numerator/denominator;
      if(t<=0)return null;
      const px=eye[0]+t*dx,py=eye[1]+t*dy,pz=eye[2]+t*dz-center[2];
      result[0]=.5+(px*right[0]+py*right[1]+pz*right[2])/sheet.widthMm;
      result[1]=.5-(px*up[0]+py*up[1]+pz*up[2])/sheet.heightMm;
      return result;
    },
  };
}

async function readSource(url:string,maxWidth:number,maxHeight:number){
  const image=new Image();
  await new Promise<void>((resolve,reject)=>{image.onload=()=>resolve();image.onerror=()=>reject(new Error('Unable to load viewpoint drawing'));image.src=url;});
  const canvas=document.createElement('canvas');
  const ratio=Math.min(1,maxWidth/image.naturalWidth,maxHeight/image.naturalHeight);
  canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio));
  canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));
  const ctx=canvas.getContext('2d',{willReadFrequently:true})!;
  ctx.drawImage(image,0,0,canvas.width,canvas.height);
  return ctx.getImageData(0,0,canvas.width,canvas.height);
}

/** Overlays prewarped crops using the production mask's alpha, without altering aperture alpha.
 * Flat parallel plates only; re-project at the calibrated closed gap. Coverage is measured
 * over the projected authored footprint within the sheet, not over the full source stroke.
 * Conflicts count destination-pixel overlap between authored poses on this layer;
 * later poses win at opaque overlapping pixels. No camera-triggered texture changes. */
export async function applyViewpointProjection(rear:HTMLCanvasElement,mask:HTMLCanvasElement,sheet:ViewpointProjectionSheet,poses:readonly ViewpointProjectionPose[]):Promise<ViewpointProjectionReport[]>{
  if(!poses.length)return [];
  if(!Number.isFinite(sheet.widthMm+sheet.heightMm+sheet.gapMm)||sheet.widthMm<=0||sheet.heightMm<=0||sheet.gapMm<0)throw new Error('Invalid projection sheet dimensions');
  const rc=rear.getContext('2d',{willReadFrequently:true}),mc=mask.getContext('2d',{willReadFrequently:true});
  if(!rc||!mc)throw new Error('Projection requires 2D layer canvases');
  const fw=mask.width,fh=mask.height,rw=rear.width,rh=rear.height;
  const front=mc.getImageData(0,0,fw,fh);
  const back=rc.getImageData(0,0,rw,rh);
  const occupancy={front:new Uint8Array(fw*fh),back:new Uint8Array(rw*rh)};
  const reports:ViewpointProjectionReport[]=[];
  let frontDirty=false,backDirty=false;
  for(const pose of poses){
    const report:ViewpointProjectionReport={paintedPixels:0,blockedPixels:0,usedPixels:0,coverage:0,conflictPixels:0};
    reports.push(report);
    if(!Number.isFinite(pose.xMm+pose.yMm+pose.zMm)||pose.zMm<=sheet.gapMm||!pose.imageUrl)continue;
    const isFront=pose.plane==='front', out=isFront?front:back;
    const w=out.width,h=out.height,z=isFront?sheet.gapMm:0;
    const source=await readSource(pose.imageUrl,w,h);
    const sampler=createViewpointSampler(sheet,pose);
    const eyeRatio=(pose.zMm-sheet.gapMm)/pose.zMm;
    const hide=!isFront&&pose.hideFromEye&&pose.hideFromEye.zMm>sheet.gapMm?pose.hideFromEye:null;
    const hideRatio=hide?(hide.zMm-sheet.gapMm)/hide.zMm:0;
    const opacity=Math.max(0,Math.min(1,pose.opacity??1));
    const sampleUV:[number,number]=[0,0];
    let minX=source.width,maxX=-1,minY=source.height,maxY=-1;
    for(let j=0;j<source.height;j++)for(let i=0;i<source.width;i++)if(source.data[4*(j*source.width+i)+3]>0){
      minX=Math.min(minX,i);maxX=Math.max(maxX,i);minY=Math.min(minY,j);maxY=Math.max(maxY,j);
    }
    if(maxX<0)continue;
    const uvCorners=[[minX/source.width,minY/source.height],[(maxX+1)/source.width,minY/source.height],
      [minX/source.width,(maxY+1)/source.height],[(maxX+1)/source.width,(maxY+1)/source.height]];
    const projected=uvCorners.map(([u,v])=>sampler.destination(u,v,z));
    const bounds=projected.every(p=>p!==null)?projected as [number,number][]:null;
    const sx=bounds?Math.max(0,Math.floor(Math.min(...bounds.map(p=>(.5+p[0]/sheet.widthMm)*w)))-1):0;
    const ex=bounds?Math.min(w,Math.ceil(Math.max(...bounds.map(p=>(.5+p[0]/sheet.widthMm)*w)))+1):w;
    const sy=bounds?Math.max(0,Math.floor(Math.min(...bounds.map(p=>(.5-p[1]/sheet.heightMm)*h)))-1):0;
    const ey=bounds?Math.min(h,Math.ceil(Math.max(...bounds.map(p=>(.5-p[1]/sheet.heightMm)*h)))+1):h;
    const probes=isFront?[]:(pose.alternateEyes??[]).filter(e=>e.zMm>sheet.gapMm).map(e=>({...e,visible:0,ratio:(e.zMm-sheet.gapMm)/e.zMm}));
    let sampled=0;
    for(let j=sy;j<ey;j++){
      const y=(.5-(j+.5)/h)*sheet.heightMm;
      const my=Math.floor((.5-(pose.yMm+(y-pose.yMm)*eyeRatio)/sheet.heightMm)*fh);
      for(let i=sx;i<ex;i++){
        const x=((i+.5)/w-.5)*sheet.widthMm;
        const uv=sampler.uv(x,y,z,sampleUV);
        if(!uv||uv[0]<0||uv[0]>=1||uv[1]<0||uv[1]>=1)continue;
        const si=4*(Math.min(source.width-1,Math.floor(uv[0]*source.width))+Math.min(source.height-1,Math.floor(uv[1]*source.height))*source.width);
        const a=source.data[si+3]/255*opacity;
        if(a<.004)continue;
        const index=j*w+i,di=index*4;
        report.usedPixels++;
        const mx=Math.floor((.5+(pose.xMm+(x-pose.xMm)*eyeRatio)/sheet.widthMm)*fw);
        const maskAlpha=isFront?front.data[di+3]:(mx<0||mx>=fw||my<0||my>=fh?255:front.data[4*(my*fw+mx)+3]);
        if(isFront?maskAlpha===0:maskAlpha>=128){report.blockedPixels++;continue;}
        if(hide){
          const hx=Math.floor((.5+(hide.xMm+(x-hide.xMm)*hideRatio)/sheet.widthMm)*fw);
          const hy=Math.floor((.5-(hide.yMm+(y-hide.yMm)*hideRatio)/sheet.heightMm)*fh);
          // Guard one mask pixel per side against filtering along the aperture edges.
          let homeLeaks=false;
          for(let dy=-1;dy<=1&&!homeLeaks;dy++)for(let dx=-1;dx<=1;dx++){
            const u=hx+dx,v=hy+dy;
            if(u<0||u>=fw||v<0||v>=fh||front.data[4*(v*fw+u)+3]<160){homeLeaks=true;break;}
          }
          if(homeLeaks){report.blockedPixels++;continue;}
        }
        if(occupancy[pose.plane][index])report.conflictPixels++;
        occupancy[pose.plane][index]=1;
        report.paintedPixels++;
        if(probes.length&&((i*5+j*3)%13===0)){
          sampled++;
          for(const p of probes){
            const ax=Math.floor((.5+(p.xMm+(x-p.xMm)*p.ratio)/sheet.widthMm)*fw);
            const ay=Math.floor((.5-(p.yMm+(y-p.yMm)*p.ratio)/sheet.heightMm)*fh);
            if(ax>=0&&ax<fw&&ay>=0&&ay<fh&&front.data[4*(ay*fw+ax)+3]<128)p.visible++;
          }
        }
        if(isFront){
          for(let c=0;c<3;c++)out.data[di+c]=Math.round(source.data[si+c]*a+out.data[di+c]*(1-a));
          frontDirty=true;
        }else{
          const oldA=out.data[di+3]/255,nextA=a+oldA*(1-a);
          if(nextA>0)for(let c=0;c<3;c++)out.data[di+c]=Math.round((source.data[si+c]*a+out.data[di+c]*oldA*(1-a))/nextA);
          out.data[di+3]=Math.round(nextA*255);backDirty=true;
        }
      }
    }
    if(sampled>0)report.leakage=probes.map(p=>({position:p.number,fraction:p.visible/sampled}));
    report.coverage=report.usedPixels?report.paintedPixels/report.usedPixels:0;
  }
  if(frontDirty)mc.putImageData(front,0,0);
  if(backDirty)rc.putImageData(back,0,0);
  return reports;
}
