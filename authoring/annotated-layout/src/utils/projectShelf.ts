import type {ProjectData} from "../types";

export type ShelfRecord = {id:string; name:string; count:number; thumbnail:string; data:ProjectData};
export type ProjectCard = {id:string;name:string;count:number;thumbnail:string;open:()=>void;active?:boolean};

async function withShelf<T>(mode:IDBTransactionMode, handler:(s:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{
    const r=indexedDB.open("inthebox-project-library",1);
    r.onupgradeneeded=()=>r.result.createObjectStore("projects",{keyPath:"id"});
    r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
  try {
    return await new Promise<T>((resolve,reject)=>{
      const tx=db.transaction("projects",mode);
      const r=handler(tx.objectStore("projects"));
      tx.oncomplete=()=>resolve(r.result); tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
    });
  } finally {db.close();}
}
export const saveShelfRecord=(record:ShelfRecord)=>withShelf("readwrite",s=>s.put(record));
export const listShelfRecords=()=>withShelf<ShelfRecord[]>("readonly",s=>s.getAll());

export async function artworkThumbnail(project:ProjectData):Promise<string>{
  const image=new Image();
  const svg=URL.createObjectURL(new Blob([project.originalSvgContent||project.svgContent],{type:"image/svg+xml"}));
  try {
    image.src=svg;await image.decode();
    const c=document.createElement("canvas");c.width=224;c.height=160;
    const ctx=c.getContext("2d")!;
    ctx.fillStyle="#171e29";ctx.fillRect(0,0,c.width,c.height);
    const k=Math.min(c.width/image.naturalWidth,c.height/image.naturalHeight);
    const w=k*image.naturalWidth,h=k*image.naturalHeight;
    ctx.drawImage(image,(c.width-w)/2,(c.height-h)/2,w,h);
    return c.toDataURL("image/webp",.8);
  } catch {return "";} finally {URL.revokeObjectURL(svg);}
}
