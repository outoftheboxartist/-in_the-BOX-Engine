// A single reserved recovery card, independent of named projects. All writes
// carry timestamps so delayed tabs cannot replace a newer recovery copy.
export const AUTO_ID='@inthebox:autosave:v1';
export const backupInterval=60_000;
export function autoCard(project,draft=null,at=Date.now()){
 const name=draft?.data?.name||project?.projectName||'Untitled';
 return {id:AUTO_ID,name:'Auto Save',auto:true,sourceName:name,savedAt:at,
  count:draft?.mode==='photo'?(draft.data.staged?.length||0):project?.zones?.length||0,
  data:project?.svgContent?project:null,createDraft:draft,thumbnail:''}
}
export function newestBackup(old,next){return !old||Number(next.savedAt)>=Number(old.savedAt||0)?next:old}
export function pinFirst(cards,backup){return [backup,...cards.filter(c=>c.id!==AUTO_ID)]}
export function backupQueue({persist,onSaved=()=>{},onError=()=>{},delay=300,now=Date.now,setTimer=setTimeout,clearTimer=clearTimeout}){
 let queued=null,running=null,timer=null,failed=false,firstQueued=0;
 function enqueue(card){
  if(!queued)firstQueued=now();
  queued=newestBackup(queued,card);clearTimer(timer);
  // Even uninterrupted edits are checkpointed within a minute.
  timer=setTimer(()=>void flush(),Math.min(delay,Math.max(0,backupInterval-(now()-firstQueued))));
 }
 function flush(){
  clearTimer(timer);timer=null;
  if(running)return running;
  if(!queued)return Promise.resolve(!failed);
  const card=queued;queued=null;firstQueued=0;
  running=Promise.resolve().then(()=>persist(card)).then(result=>{failed=false;onSaved(result||card);return true},error=>{
   failed=true;queued=newestBackup(card,queued||card);onError(error);return false
  }).finally(()=>{running=null;if(queued&&!failed)void flush()});
  return running;
 }
 return {enqueue,flush,pending:()=>!!(queued||running)||failed,failed:()=>failed}
}
export function useAutoBackup(R,{project,persist,onSaved,notify}){
 const latest=R.useRef(null),queue=R.useRef(null),errorShown=R.useRef(false);
 latest.current={project,persist,onSaved,notify};
 if(!queue.current)queue.current=backupQueue({
  persist:c=>latest.current.persist(c),onSaved:c=>{errorShown.current=false;latest.current.onSaved(c)},
  onError:()=>{if(!errorShown.current){errorShown.current=true;latest.current.notify('Auto Save failed. Keep this page open and use Save JSON.','error')}}
 });
 const capture=(data=latest.current.project,draft=null,at=Date.now())=>{
  if(!data?.svgContent&&!draft)return;
  queue.current.enqueue(autoCard(data,draft,at))
 };
 R.useEffect(()=>{
  const saveDraft=e=>{const {mode,data}=e.detail||{};if(data?.source)capture(latest.current.project,{mode,data},data.time||Date.now())};
  const flush=()=>{void queue.current.flush()};
  const visibility=()=>{if(document.hidden)flush()};
  const leave=e=>{if(queue.current.pending()){flush();e.preventDefault();e.returnValue=''}};
  const interval=setInterval(flush,backupInterval);
  window.addEventListener('itb-create-draft-saved',saveDraft);
  window.addEventListener('pagehide',flush);window.addEventListener('beforeunload',leave);document.addEventListener('visibilitychange',visibility);
  return ()=>{clearInterval(interval);window.removeEventListener('itb-create-draft-saved',saveDraft);window.removeEventListener('pagehide',flush);window.removeEventListener('beforeunload',leave);document.removeEventListener('visibilitychange',visibility);flush()}
 },[]);
 return {capture,flush:()=>queue.current.flush(),pending:()=>queue.current.pending()}
}
