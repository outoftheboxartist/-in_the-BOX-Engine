// Retain the original project database. Only keys and tiny metadata are read on startup.
const DB='inthebox-project-library',STORE='projects',META='itb-card-meta-v2:',AUTO='@inthebox:autosave:v1';
async function access(mode,fn){
 const db=await new Promise((resolve,reject)=>{const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>req.result.createObjectStore(STORE,{keyPath:'id'});req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
 try{return await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,mode),r=fn(tx.objectStore(STORE));tx.oncomplete=()=>resolve(r.result);tx.onabort=tx.onerror=()=>reject(tx.error||Error('Local project database unavailable'))})}finally{db.close()}
}
export function rememberCard(card){
 if(!card?.id)return;
 const metadata={id:card.id,name:card.name||card.id,sourceName:card.sourceName,auto:!!card.auto,count:card.count||0,savedAt:card.savedAt||Date.parse(card.data?.updatedAt)||0,thumbnail:typeof card.thumbnail==='string'&&card.thumbnail.length<90000?card.thumbnail:''};
 try{localStorage.setItem(META+card.id,JSON.stringify(metadata))}catch{}
 return metadata;
}
export async function localKeys(){return access('readonly',store=>store.getAllKeys())}
export async function localRead(id){const card=await access('readonly',store=>store.get(id));if(card)rememberCard(card);return card}
export async function localWrite(card){await access('readwrite',store=>store.put(card));return rememberCard(card)}
export async function localCatalog(){
 const keys=await localKeys();
 return keys.map(id=>{try{const m=JSON.parse(localStorage.getItem(META+id)||'null');if(m?.id===id)return m}catch{}
 return {id,name:id===AUTO?'Auto Save':String(id),auto:id===AUTO,savedAt:id===AUTO?1:0,thumbnail:'',count:0,legacy:true}
 }).sort((a,b)=>b.savedAt-a.savedAt);
}
export function sessionCard(){
 try{const data=JSON.parse(localStorage.getItem('inthebox_v2_project')||'null');if(data?.svgContent)return {id:'active-session-'+(data.projectName||'Untitled'),name:data.projectName+' · Active session',data,count:data.zones?.length||0,thumbnail:''}}catch{}
 return null;
}
