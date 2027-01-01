import { POSE_PNG_LIMIT } from "./drawingViewport";
export interface StudioPoint {xMm:number;yMm:number;zMm:number}
export interface StudioMark {id:string; eye:StudioPoint; target:StudioPoint; holdS:number; fovDeg?:number}
export interface StudioInk {id:string; label:string; layer:"front"|"back"; frames:string[]; markIds:string[]; hideAtHome?:boolean}
export interface StudioTiming {speed:number; durationS:number}
export interface StudioState {marks:StudioMark[]; ink:StudioInk[]; timing:Record<string,StudioTiming>; printInk?:boolean}
export const EMPTY_STUDIO:StudioState={marks:[],ink:[],timing:{}};
export const DEFAULT_TIMING:StudioTiming={speed:1,durationS:8};
export const MARK_ROUTE="@numbered-stops";
const finite=(v:unknown,min:number,max:number):v is number=>typeof v==="number"&&Number.isFinite(v)&&v>=min&&v<=max;
const obj=(v:unknown):Record<string,unknown>=>v&&typeof v==="object"?v as Record<string,unknown>:{};
const point=(v:unknown):StudioPoint|null=>{
  const p=obj(v);return finite(p.xMm,-10000,10000)&&finite(p.yMm,-10000,10000)&&finite(p.zMm,-10000,10000)
    ?{xMm:p.xMm,yMm:p.yMm,zMm:p.zMm}:null;
};
export function sanitizeStudio(v:unknown):StudioState {
  const s=obj(v), marks:StudioMark[]=[], ink:StudioInk[]=[], timing:Record<string,StudioTiming>=Object.create(null);
  const seen=new Set<string>();
  for(const raw of (Array.isArray(s.marks)?s.marks:[]).slice(0,41)){
    const m=obj(raw),eye=point(m.eye),target=point(m.target);
    if(typeof m.id!=="string"||seen.has(m.id)||!eye||eye.zMm<1||!target)continue;
    seen.add(m.id);marks.push({id:m.id.slice(0,80),eye,target,holdS:finite(m.holdS,0,15)?m.holdS:0,...(finite(m.fovDeg,10,175)?{fovDeg:m.fovDeg}:{})});
  }
  for(const raw of (Array.isArray(s.ink)?s.ink:[]).slice(0,16)){
    const d=obj(raw);
    if(typeof d.id!=="string"||typeof d.label!=="string"||(d.layer!=="front"&&d.layer!=="back")||!Array.isArray(d.frames)||!Array.isArray(d.markIds))continue;
    const frames:string[]=[],markIds:string[]=[];
    for(let i=0;i<Math.min(d.frames.length,d.markIds.length,24);i++){
      const f=d.frames[i],m=d.markIds[i];
      if(typeof f==="string"&&f.length<=POSE_PNG_LIMIT&&/^data:image\/png;base64,[a-zA-Z0-9+/=]+$/.test(f)&&typeof m==="string"&&marks.some(q=>q.id===m)){frames.push(f);markIds.push(m);}
    }
    if(frames.length)ink.push({id:d.id.slice(0,80),label:d.label.slice(0,80),layer:d.layer,frames,markIds,...(d.hideAtHome===true?{hideAtHome:true}:{})});
  }
  for(const [id,val] of Object.entries(obj(s.timing)).slice(0,80)){
    const t=obj(val);
    if(finite(t.speed,.1,4)&&finite(t.durationS,1,120))timing[id]={speed:t.speed,durationS:t.durationS};
  }
  return {marks,ink,timing,printInk:s.printInk===true};
}
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
export function sampleStudioRoute(marks:StudioMark[],t:number,durationS:number):StudioMark|null {
  if(!marks.length)return null;
  if(marks.length===1)return marks[0];
  const distances=marks.slice(1).map((m,i)=>Math.hypot(m.eye.xMm-marks[i].eye.xMm,m.eye.yMm-marks[i].eye.yMm,m.eye.zMm-marks[i].eye.zMm));
  const total=distances.reduce((a,b)=>a+b,0);
  const travel=Math.max(1,durationS);
  const all=travel+marks.reduce((a,m)=>a+m.holdS,0);
  let since=Math.max(0,Math.min(1,t))*all;
  for(let i=0;i<marks.length-1;i++){
    const a=marks[i],b=marks[i+1];
    if(since<=a.holdS)return a;
    since-=a.holdS;
    const span=total>0?travel*distances[i]/total:travel/(marks.length-1);
    if(since<=span&&span>0){
      const mix=(u:StudioPoint,v:StudioPoint):StudioPoint=>({xMm:lerp(u.xMm,v.xMm,since/span),yMm:lerp(u.yMm,v.yMm,since/span),zMm:lerp(u.zMm,v.zMm,since/span)});
      return {...a,eye:mix(a.eye,b.eye),target:mix(a.target,b.target),fovDeg:a.fovDeg===undefined||b.fovDeg===undefined?undefined:lerp(a.fovDeg,b.fovDeg,since/span)};
    }
    since-=span;
  }
  return marks[marks.length-1];
}

export const HOME_MARK="@home";
export function studioHome(zMm:number):StudioMark {
  return {id:HOME_MARK,eye:{xMm:0,yMm:0,zMm},target:{xMm:0,yMm:0,zMm:0},holdS:0};
}
export function sameStudioView(a:StudioMark,b:StudioMark):boolean {
  return (["eye","target"] as const).every(k=>Math.hypot(
    a[k].xMm-b[k].xMm,a[k].yMm-b[k].yMm,a[k].zMm-b[k].zMm)<0.1);
}
