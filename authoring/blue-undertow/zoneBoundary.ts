export type Affine2D=[number,number,number,number,number,number];
export type BoundaryPlacement={xMm:number;yMm:number;widthPct:number;heightPct:number;rotationDeg:number};
export const NEUTRAL_BOUNDARY:BoundaryPlacement={xMm:0,yMm:0,widthPct:100,heightPct:100,rotationDeg:0};

export function mulAffine(a:Affine2D,b:Affine2D):Affine2D {
  return [a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],
    a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
}
export function invertAffine(a:Affine2D):Affine2D {
  const det=a[0]*a[3]-a[1]*a[2];
  if(!Number.isFinite(det)||Math.abs(det)<1e-9)throw new Error("This zone’s parent transform cannot be edited.");
  return [a[3]/det,-a[1]/det,-a[2]/det,a[0]/det,(a[2]*a[5]-a[3]*a[4])/det,(a[1]*a[4]-a[0]*a[5])/det];
}
export const mapAffine=(a:Affine2D,x:number,y:number)=>({x:a[0]*x+a[2]*y+a[4],y:a[1]*x+a[3]*y+a[5]});
export function boundaryMatrix(p:BoundaryPlacement,cx:number,cy:number,mmPerSvg:number):Affine2D {
  if(![p.xMm,p.yMm,p.widthPct,p.heightPct,p.rotationDeg,cx,cy,mmPerSvg].every(Number.isFinite)||mmPerSvg<=0||p.widthPct<=0||p.heightPct<=0)
    throw new Error("Enter a valid boundary size and position.");
  const rad=p.rotationDeg*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad);
  const a=c*p.widthPct/100,b=s*p.widthPct/100,d=-s*p.heightPct/100,e=c*p.heightPct/100;
  return [a,b,d,e,cx+p.xMm/mmPerSvg-a*cx-d*cy,cy+p.yMm/mmPerSvg-b*cx-e*cy];
}
export function parentSpaceDelta(rootDelta:Affine2D,parent:Affine2D) {
  return mulAffine(invertAffine(parent),mulAffine(rootDelta,parent));
}
