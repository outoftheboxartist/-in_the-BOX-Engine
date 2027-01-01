export type DrawingPoint={x:number;y:number};
export const DRAWING_RASTER=1536;
export const POSE_PNG_LIMIT=2_500_000;

export function detailBrushWidth(size:number, rasterLongEdge:number, zoom:number){
  return Math.max(.85, size*rasterLongEdge/500 / Math.pow(Math.max(1,zoom),.8));
}

export function constrainDrawingPan(position:DrawingPoint, width:number, height:number, zoom:number):DrawingPoint{
  // Give edge and corner details a little breathing room. At least most of the
  // viewport still intersects the paper even when the hand tool is used at Fit.
  const limit=(length:number)=>length*((Math.max(1,zoom)-1)/2+.18);
  const x=limit(width),y=limit(height);
  return {x:Math.max(-x,Math.min(x,position.x)),y:Math.max(-y,Math.min(y,position.y))};
}

export function anchorDrawingZoom(pan:DrawingPoint, from:number, to:number, start:DrawingPoint, end:DrawingPoint):DrawingPoint{
  const ratio=to/Math.max(1,from);
  return {x:end.x-(start.x-pan.x)*ratio,y:end.y-(start.y-pan.y)*ratio};
}
