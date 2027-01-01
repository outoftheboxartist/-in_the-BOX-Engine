import { HOME_MARK, type StudioState } from "./walkaroundStudioState";
import { applyViewpointProjection, type ViewpointProjectionReport } from "./viewpointProjection";

export async function projectStudioInk(
  rear:HTMLCanvasElement,mask:HTMLCanvasElement,
  sheet:{widthMm:number;heightMm:number;gapMm:number},
  studio:StudioState,mix:Record<string,number>={},diagnostics=false,
){
  const home=studio.marks.find(m=>m.id===HOME_MARK);
  const jobs=studio.ink.flatMap(layer=>layer.frames.flatMap((imageUrl,i)=>{
    const mark=studio.marks.find(m=>m.id===layer.markIds[i]);
    const opacity=mix[layer.id]??1;
    const alternateEyes=diagnostics&&mark?studio.marks.map((m,j)=>({id:m.id,number:j+1,...m.eye}))
      .filter(m=>m.id!==mark.id).sort((a,b)=>Math.hypot(a.xMm-mark.eye.xMm,a.yMm-mark.eye.yMm,a.zMm-mark.eye.zMm)-Math.hypot(b.xMm-mark.eye.xMm,b.yMm-mark.eye.yMm,b.zMm-mark.eye.zMm)).slice(0,5):[];
    return mark&&opacity>0?[{layerId:layer.id,...mark.eye,target:mark.target,plane:layer.layer,imageUrl,opacity,alternateEyes,hideFromEye:layer.hideAtHome?home?.eye:undefined}]:[];
  }));
  const reports:ViewpointProjectionReport[]=await applyViewpointProjection(rear,mask,sheet,jobs);
  return reports.map((report,i)=>({...report,layerId:jobs[i].layerId}));
}
