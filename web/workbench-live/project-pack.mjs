// A portable lossless envelope. This changes storage, never image data.
export const compactFormat='inthebox-project-assets-1';
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const media=x=>typeof x==='string'&&x.startsWith('data:image/')&&x.includes(';base64,',0);
export function packProject(project){
 if(!record(project))throw new TypeError('Invalid project to save.');
 const sources=Object.entries(record(project.frameSources)?project.frameSources:{});
 const counts=new Map();
 const note=v=>{if(media(v)&&v.length>=1024)counts.set(v,(counts.get(v)||0)+1);};
 for(const [,r] of sources)if(Array.isArray(r?.frames))for(const f of r.frames)note(f);
 const ids=new Map(),assets=[];
 for(const [v,n] of counts)if(n>1){ids.set(v,assets.length);assets.push(v);}
 if(!assets.length)return project;
 return {format:compactFormat,assets,project:{...project,frameSources:Object.fromEntries(sources.map(([k,r])=>[
  k,Array.isArray(r?.frames)?{...r,frames:r.frames.map(f=>ids.has(f)?ids.get(f):f)}:r
 ]))}};
}
export function unpackProject(input){
 if(!record(input)||input.format!==compactFormat)return input;
 const {assets,project}=input;
 if(!Array.isArray(assets)||!record(project)||!record(project.frameSources)||!assets.every(media)){
  throw new Error('Invalid compact project or missing image data.');
 }
 let totalExpanded=0;
 const frameSources=Object.fromEntries(Object.entries(project.frameSources).map(([k,r])=>[
  k,Array.isArray(r?.frames)?{...r,frames:r.frames.map(v=>{
   if(typeof v==='string'){totalExpanded+=v.length;return v;}
   if(!Number.isSafeInteger(v)||v<0||v>=assets.length)throw new Error('A compact project image reference is missing.');
   totalExpanded+=assets[v].length;
   return assets[v];
  })}:r
 ]));
 // Reject a malformed table that tries to blow up downstream image decoding.
 if(totalExpanded>1_000_000_000)throw new Error('This compact project refers to too much image data.');
 return {...project,frameSources};
}
