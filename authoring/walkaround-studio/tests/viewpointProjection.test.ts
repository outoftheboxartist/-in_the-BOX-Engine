import test from "node:test";
import assert from "node:assert/strict";
import {applyViewpointProjection,createViewpointSampler} from "../src/utils/viewpointProjection";

const sheet={widthMm:4,heightMm:1,gapMm:2};
const eye={xMm:0,yMm:0,zMm:10};

test("face-on drawing aligns with the mask and scales onto the rear",()=>{
  const sample=createViewpointSampler(sheet,eye);
  assert.deepEqual(sample.uv(0,0,2),[.5,.5]);
  assert.deepEqual(sample.uv(1,0,2),[.75,.5]);
  assert.deepEqual(sample.frontIntersection(1.25,0),[1,0]);
  assert.deepEqual(sample.uv(1.25,0,0),[.75,.5]);
});

test("an off-axis ray reaches the same drawing UV on either plane",()=>{
  const sample=createViewpointSampler(sheet,{xMm:30,yMm:5,zMm:50});
  const [x,y]=sample.frontIntersection(-1.1,.2);
  const a=sample.uv(-1.1,.2,0)!;
  const b=sample.uv(x,y,2)!;
  assert.ok(Math.abs(a[0]-b[0])<1e-10);
  assert.ok(Math.abs(a[1]-b[1])<1e-10);
});

function fakeCanvas(width:number,height:number,initial:Uint8ClampedArray){
  const pixel={width,height,data:initial};
  return {width,height,pixel,getContext:()=>({
    drawImage(){},
    getImageData:()=>pixel,
    putImageData(){},
  })};
}
const flat=(rgba:number[],n:number)=>new Uint8ClampedArray(Array.from({length:n},()=>rgba).flat());

test("front paint leaves clear slits untouched; rear paint only occupies rays through slits",async()=>{
  const oldDoc=globalThis.document,oldImg=globalThis.Image;
  const source=fakeCanvas(4,1,flat([20,100,220,255],4));
  Object.defineProperty(globalThis,"document",{value:{createElement:()=>source},configurable:true});
  Object.defineProperty(globalThis,"Image",{value:class {
    naturalWidth=4;naturalHeight=1;
    onload?:()=>void;
    set src(_url:string){this.onload?.();}
  },configurable:true});
  try{
    const m=fakeCanvas(4,1,new Uint8ClampedArray([0,0,0,255, 0,0,0,0, 0,0,0,255, 0,0,0,0]));
    const r=fakeCanvas(4,1,flat([0,0,0,255],4));
    const apply=applyViewpointProjection(r as unknown as HTMLCanvasElement,m as unknown as HTMLCanvasElement,sheet,[
      {...eye,plane:"front",imageUrl:"mock"},
      {...eye,plane:"back",imageUrl:"mock"},
      {...eye,plane:"back",imageUrl:"mock"},
    ]);
    const result=await apply;
    assert.deepEqual(result.map(k=>[k.paintedPixels,k.coverage,k.conflictPixels]),[[2,.5,0],[2,.5,0],[2,.5,2]]);
    assert.deepEqual([...m.pixel.data],[20,100,220,255,0,0,0,0,20,100,220,255,0,0,0,0]);
    assert.deepEqual([...r.pixel.data],[0,0,0,255,20,100,220,255,0,0,0,255,20,100,220,255]);
  }finally{
    Object.defineProperty(globalThis,"document",{value:oldDoc,configurable:true});
    Object.defineProperty(globalThis,"Image",{value:oldImg,configurable:true});
  }
});
