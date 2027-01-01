import {makeField} from './math.mjs?v=95'
import {rasterTone} from './halftone-preview.mjs'
self.onmessage=({data:{id,options,pixels,width,height}})=>{
 try{const field=makeField(options,rasterTone(pixels,width,height,options));self.postMessage({id,field})}
 catch(e){self.postMessage({id,error:e?.message||'Could not calculate halftone'})}
}
