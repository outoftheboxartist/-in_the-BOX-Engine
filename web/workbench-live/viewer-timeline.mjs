// Camera-only music timing. Track blobs never leave this browser.
const clip=(a,b,c)=>Math.max(b,Math.min(c,a));
export function markProgress(marks,seconds){
 const d=marks.slice(1).map((m,i)=>Math.hypot(...['xMm','yMm','zMm'].map(k=>m.eye[k]-marks[i].eye[k])));
 const total=d.reduce((a,b)=>a+b,0),time=Math.max(1,seconds||1),holds=marks.reduce((a,m)=>a+(m.holdS||0),0);
 let elapsed=0;
 return marks.map((m,i)=>{
  const p=elapsed/(time+holds);
  if(i<d.length)elapsed+=(m.holdS||0)+(total?time*d[i]/total:time/d.length);
  return p;
 });
}
export function timedPosition(cues,t,duration){
 const valid=[...cues].filter(c=>Number.isFinite(c.time)&&c.time>=0&&c.time<=duration).sort((a,b)=>a.time-b.time);
 if(!valid.length)return clip(t/Math.max(duration,.01),0,1);
 const points=[{time:0,p:0},...valid,{time:duration,p:1}];
 if(valid[0].p===0)points[0].p=valid[0].p;
 if(valid.at(-1).p===1)points.at(-1).p=1;
 if(t<=0)return valid[0].time===0?valid[0].p:0;
 for(let i=1;i<points.length;i++){
  const b=points[i],a=points[i-1];
  if(t===b.time)return b.p;
  if(t<b.time)return a.p+(b.p-a.p)*clip((t-a.time)/(b.time-a.time),0,1);
 }
 return 1;
}
export function cueRange(stops,selected,cues,duration){
 const at=stops.findIndex(s=>s.id===selected);let min=0,max=duration;
 if(at<0)return {min,max};
 for(let i=0;i<stops.length;i++){
  const value=cues[stops[i].id];
  if(!Number.isFinite(value)||value<0||value>duration)continue;
  if(i<at)min=Math.max(min,value+.01);
  if(i>at)max=Math.min(max,value-.01);
 }
 return {min:Math.ceil((min-1e-8)*100)/100,max:Math.floor((max+1e-8)*100)/100};
}
// Keep the actual recent selection order, not the order of frames in the route.
export function rememberStop(history,id){
 return [...history.filter(key=>key!==id),id].slice(-4);
}
export function eyeMap(stops){
 const eyes=stops.map(s=>s.mark.eye).filter(p=>Number.isFinite(p.xMm)&&Number.isFinite(p.yMm));
 const xSpan=Math.max(24,...eyes.map(p=>Math.abs(p.xMm))),ySpan=Math.max(24,...eyes.map(p=>Math.abs(p.yMm)));
 return eye=>[48+eye.xMm/xSpan*38,34-eye.yMm/ySpan*25];
}
function PositionWindow({R,stops,active,visited}){
 const h=R.createElement,point=eyeMap(stops),byId=new Map(stops.map(s=>[s.id,s]));
 const previous=visited.filter(id=>id!==active?.id&&byId.has(id)).slice(-3);
 const eye=active?.mark.eye;
 const dots=previous.map((id,i)=>({coords:point(byId.get(id).mark.eye),i,id}));
 const here=eye?point(eye):null,where=eye?[
  Math.abs(eye.xMm)<.5?'Center':Math.abs(Math.round(eye.xMm))+' '+(eye.xMm<0?'L':'R'),
  Math.abs(eye.yMm)<.5?'':Math.abs(Math.round(eye.yMm))+' '+(eye.yMm<0?'↓':'↑')
 ].filter(Boolean).join(' · '):'No view';
 return h('aside',{className:'vpt-map','aria-label':'Viewer position and previous positions'},
  h('strong',null,'Position'),
  h('svg',{viewBox:'0 0 96 67',role:'img','aria-label':eye?'Viewer '+where+', distance '+Math.round(eye.zMm)+' millimeters. '+previous.length+' previous positions.':'No saved viewer position'},
   h('path',{d:'M8 34H88M48 5V61',className:'vpt-map-grid'}),
   h('rect',{x:31,y:23,width:34,height:22,rx:2,className:'vpt-map-frame'}),
   h('polyline',{points:stops.map(s=>point(s.mark.eye).join(',')).join(' '),className:'vpt-map-route'}),
   dots.length>0&&here&&h('polyline',{points:[...dots.map(d=>d.coords),here].map(x=>x.join(',')).join(' '),className:'vpt-map-trail'}),
   ...dots.map(d=>h('circle',{key:d.id,cx:d.coords[0],cy:d.coords[1],r:4,opacity:.27+.22*(d.i+1),className:'vpt-map-ghost','data-position-ghost':d.id})),
   here&&h('circle',{cx:here[0],cy:here[1],r:4.5,className:'vpt-map-active'})),
  h('small',null,where,eye&&' · '+Math.round(eye.zMm)+' mm'));
}
const prefix='inthebox.viewer-cues.v1:';
const saved=k=>{try{return JSON.parse(localStorage.getItem(prefix+k))||{}}catch{return {}}};
function css(){
 if(document.getElementById('itb-viewer-timeline-css'))return;
 const link=document.createElement('link');link.rel='stylesheet';link.href=new URL('./viewer-timeline.css?v=2',import.meta.url).href;
 link.id='itb-viewer-timeline-css';document.head.append(link);
}
export function isVideoSoundtrack(file) {
 if(!file)return false;
 if(file.type?.startsWith('video/'))return true;
 if(file.type?.startsWith('audio/'))return false;
 return /\.(mp4|m4v|webm|mov|ogv|mkv)$/i.test(file.name||'');
}
function timeFormat(x){return (Number.isFinite(x)?x:0).toFixed(2)+' s';}
async function waveform(file){
 const AudioCtx=window.AudioContext||window.webkitAudioContext;
 if(!AudioCtx||file.size>40e6)return [];
 const ctx=new AudioCtx();
 try{
 const decoded=await ctx.decodeAudioData(await file.arrayBuffer()),a=decoded.getChannelData(0),out=[];
 for(let i=0;i<96;i++){
  const start=Math.floor(i*a.length/96),end=Math.floor((i+1)*a.length/96);let peak=0;
  for(let j=start;j<end;j+=Math.max(1,Math.floor((end-start)/170)))peak=Math.max(peak,Math.abs(a[j]));
  out.push(peak);
 }return out;
 }finally{await ctx.close().catch(()=>{})}
}
export function ViewerTimeline({R,stops,revision,enabled,capture,route,routeLabel,project,onSelect,onEdit,onMark,onSeek,onPlayStart,onMode,progress,transport,compact=false,initialOpen=false,plainPlaying=false,plainDuration=0,onPlainToggle,onPlainScrub,haltPlayback}){
 const h=R.createElement,[selected,setSelected]=R.useState(null),[shots,setShots]=R.useState({}),
 [file,setFile]=R.useState(null),[peaks,setPeaks]=R.useState([]),[dur,setDur]=R.useState(0),
 [clock,setClock]=R.useState(0),[playing,setPlaying]=R.useState(false),[error,setError]=R.useState(''),
 [opened,setOpened]=R.useState(initialOpen),[music,setMusic]=R.useState(false),[visited,setVisited]=R.useState([]),[draft,setDraft]=R.useState(''),[cueState,saveCueState]=R.useState({key:null,data:{}});
 const videoSource=isVideoSoundtrack(file);
 const audio=R.useRef(null),raf=R.useRef(0),captureRef=R.useRef(capture),seek=R.useRef(onSeek),update=R.useRef(null);
 captureRef.current=capture;seek.current=onSeek;
 const storageKey=JSON.stringify([project,route,file?.name||'',file?.size||0,file?.lastModified||0]),
 cues=cueState.key===storageKey?cueState.data:{},
 active=stops.find(x=>x.id===selected)||stops.reduce((a,b)=>!a||Math.abs(b.p-progress)<Math.abs(a.p-progress)?b:a,null),
 stopKey=JSON.stringify(stops.map(s=>[s.id,s.mark.eye,s.mark.target,s.mark.fovDeg])),
 timed=stops.flatMap(s=>Number.isFinite(cues[s.id])?[{p:s.p,time:cues[s.id]}]:[]),
 range=cueRange(stops,active?.id,cues,dur);
 const pause=()=>audio.current?.pause();
 const follow=t=>{setClock(t);seek.current(timedPosition(timed,t,dur));};
 update.current=follow;
 R.useEffect(css,[]);
 R.useEffect(()=>{saveCueState({key:storageKey,data:saved(storageKey)});pause();setClock(0);if(audio.current)audio.current.currentTime=0;},[storageKey]);
 R.useEffect(()=>{setSelected(null);setVisited([])},[route,project]);
 R.useEffect(()=>{setDraft(Number.isFinite(cues[active?.id])?String(cues[active.id]):'')},[active?.id,cues[active?.id],storageKey]);
 R.useEffect(()=>{
  let valid=true;
  setShots({});
  if(!enabled||!stops.length||(compact&&!opened))return;
  let index=0,queue=0,pending={};
  const next=()=>{
   if(!valid)return;
   const row=stops[index++];
   const result=captureRef.current(row.mark,230);
   if(result)pending[row.id]=result;
   if(index<stops.length)queue=requestAnimationFrame(next);
   else setShots(pending);
  };
  const timer=setTimeout(()=>{queue=requestAnimationFrame(next)},140);
  return ()=>{valid=false;clearTimeout(timer);cancelAnimationFrame(queue)};
 },[revision,stopKey,enabled,compact,opened]);
 R.useEffect(()=>{
  if(!file){setPlaying(false);return;}
  setPlaying(false);
  let active=true; const url=URL.createObjectURL(file),player=audio.current;
  setPeaks([]);setDur(0);setClock(0);setError('');
  player.src=url;player.load();
  if(!videoSource)waveform(file).then(result=>{if(active)setPeaks(result)}).catch(()=>{});
  return ()=>{active=false;player.pause();player.removeAttribute('src');player.load();URL.revokeObjectURL(url)};
 },[file,videoSource]);
 R.useEffect(()=>{
  if(!playing)return;
  let prior=-1;
  const tick=()=>{const t=audio.current?.currentTime||0;if(t!==prior){prior=t;update.current(t)}raf.current=requestAnimationFrame(tick)};
  raf.current=requestAnimationFrame(tick);return ()=>cancelAnimationFrame(raf.current);
 },[playing]);
 function openStop(row){
  pause();setVisited(history=>rememberStop(history,active?.id||row.id));setVisited(history=>rememberStop(history,row.id));setSelected(row.id);onSelect(row);
 }
 function setCue(value){
  if(!active||!dur||value===''||!Number.isFinite(+value))return;
  if(range.max<range.min){setError('There is no room between these neighboring cues. Move one first.');return;}
  const time=clip(Math.round(+value*100)/100,range.min,range.max),data={...cues,[active.id]:time};
  setError('');setDraft(String(time));saveCueState({key:storageKey,data});
  try{localStorage.setItem(prefix+storageKey,JSON.stringify(data))}catch{}
 }
 function clearCue(){
  const data={...cues};delete data[active?.id];saveCueState({key:storageKey,data});setDraft('');
  try{localStorage.setItem(prefix+storageKey,JSON.stringify(data))}catch{}
 }
 const btn=(label,fn,props={})=>h('button',{type:'button',onClick:fn,...props},label);
 const cueTime=Number.isFinite(cues[active?.id])?cues[active.id]:null;
 const nav=R.useId();
 const trackMode=compact&&dur>0;
 const playTrack=()=>{
  if(playing){pause();return;}onPlayStart?.();if(audio.current.currentTime>=dur-.025){audio.current.currentTime=0;follow(0);}
  audio.current.play().catch(()=>setError('Could not start that audio. Choose a supported file.'));
 };
 const control=(label,fn,signal,props={})=>btn(label,fn,{className:'box-signal-control vpt-native','data-signal':signal,...props});
 const cards=stops.length>0&&h('div',{className:'itb-livepaths-strip','aria-label':'Frames in viewing order'},stops.map((row,index)=>btn(
  [h('div',{key:'view',className:'vpt-image'},shots[row.id]?h('img',{src:shots[row.id],alt:''}):h('span',null,enabled?'Preview':'Close hatch')),
   h('span',{key:'name'},h('b',null,String(index+1).padStart(2,'0')+' · '+row.name),Number.isFinite(cues[row.id])&&h('small',null,timeFormat(cues[row.id])))],
  ()=>openStop(row),{key:row.id,'aria-pressed':active?.id===row.id,className:'vpt-card',title:'Jump to '+row.name})));
 const useFile=e=>{const next=e.target.files?.[0];if(next){pause();haltPlayback?.();setFile(next);}e.target.value='';};
 const musicPanel=h('div',null,
   h('div',{className:'vpt-soundbar'},h('label',{className:'vpt-file'},'Choose audio',h('input',{type:'file',accept:'audio/*,.m4a,.mp3,.wav,.ogg',onChange:useFile})),
    h('label',{className:'vpt-file'},'Use audio from video',h('input',{type:'file',accept:'video/*,.mp4,.mov,.webm,.m4v',onChange:useFile})),
    file&&h('span',{className:'vpt-track',title:file.name},file.name),
    compact&&file&&control('Remove audio',()=>{pause();setFile(null);setDur(0);setPeaks([]);setError('');},'amber'),
    !compact&&dur>0&&btn(playing?'Pause music preview':'Play with music',playTrack,{className:'vpt-pink',disabled:!enabled||stops.length<2})),
   dur>0&&h('div',{className:'vpt-wave',style:{'--head':clip(100*clock/dur,0,100)+'%'}},
    h('svg',{viewBox:'0 0 384 32',preserveAspectRatio:'none','aria-hidden':true},peaks.map((p,j)=>h('line',{key:j,x1:j*4+2,x2:j*4+2,y1:16-Math.max(1,14*p),y2:16+Math.max(1,14*p)}))),
    ...timed.map((c,j)=>h('i',{key:j,style:{left:clip(c.time/dur*100,0,100)+'%'},title:timeFormat(c.time)})),
    !compact&&h('input',{type:'range',min:0,max:dur,step:.01,value:Math.min(clock,dur),'aria-label':'Scrub soundtrack',onChange:e=>{pause();audio.current.currentTime=+e.target.value;follow(+e.target.value)}})),
   dur>0&&!compact&&h('p',{className:'vpt-now'},timeFormat(clock)+' / '+timeFormat(dur)),
   dur>0&&active&&h('div',{className:'vpt-cue'},
     h('b',null,active.name),btn('Set beat here',()=>setCue(clock),{className:'vpt-cyan',disabled:playing||range.min>range.max}),
     h('label',null,'Cue (seconds)',h('input',{type:'number',min:range.min,max:range.max,step:.01,value:draft,
      'aria-label':'Cue time in seconds',onChange:e=>setDraft(e.target.value),onBlur:()=>{if(draft!=='')setCue(draft)},onKeyDown:e=>{if(e.key==='Enter'){e.preventDefault();e.target.blur();}}})),
     cueTime!==null&&h('input',{type:'range',min:range.min,max:range.max,step:.01,value:clip(cueTime,range.min,range.max),'aria-label':'Move selected beat cue',disabled:range.min>range.max,onChange:e=>setCue(e.target.value)}),
     cueTime!==null&&btn('Remove cue',clearCue)),
   error&&h('p',{role:'status',className:'vpt-error'},error),
   h('p',{className:'vpt-local'},'Files stay on this device. Video is used as sound only. Choose the same file to restore its cues.'));
 const audioEl=h(videoSource?'video':'audio',{preload:'metadata',hidden:true,playsInline:videoSource,ref:audio,onLoadedMetadata:e=>{const t=e.currentTarget.duration;setDur(Number.isFinite(t)?t:0)},onPlay:()=>setPlaying(true),onPause:()=>setPlaying(false),onEnded:()=>{setPlaying(false);update.current(audio.current.duration)},onError:()=>{setPlaying(false);setDur(0);if(audio.current?.hasAttribute('src'))setError(videoSource?'This browser could not read that video. Try an MP4 with an audio track, or use MP3.':'This browser could not read that audio file. Try MP3 or WAV.')}});
 if(compact){
  const running=trackMode?playing:plainPlaying;
  const scrub=e=>{const p=+e.target.value;if(trackMode){pause();audio.current.currentTime=p;follow(p);}else{setSelected(null);onPlainScrub?.(p);}};
  return h('section',{className:'vpt-unified','aria-label':'Viewer Paths timeline'},
   audioEl,
   h('div',{className:'vpt-bar'},
    control(opened?'Timeline ⌃':'Timeline ⌄',()=>setOpened(!opened),'cyan',{'aria-expanded':opened,'aria-controls':nav}),
    control(running?'Ⅱ':'▶',trackMode?playTrack:()=>{setSelected(null);onPlainToggle?.();},'pink',{'aria-label':running?'Pause viewing path':'Play viewing path',disabled:!enabled||stops.length<2}),
    h('input',{type:'range','aria-label':trackMode?'Scrub soundtrack and viewing path':'Scrub viewing path',min:0,max:trackMode?dur:1,step:trackMode?.01:.001,value:trackMode?Math.min(clock,dur):progress,onChange:scrub,disabled:stops.length<2}),
    h('output',{title:trackMode?'Soundtrack time':'Path time'},timeFormat(trackMode?clock:progress*plainDuration)),
    control('♫',()=>{setOpened(true);setMusic(!music||!opened);},'pink',{'aria-label':'Music and beat cues','aria-expanded':opened&&music})),
   opened&&h('div',{id:nav,className:'vpt-expanded'},
    h('div',{className:'vpt-strip-row'},cards||h('p',null,'Use Mark to save a viewing position.'),h(PositionWindow,{R,stops,active,visited})),
    music&&h('div',{className:'vpt-music-expanded vpt-audio'},musicPanel)));
 }
 return h('section',{className:'itb-livepaths','aria-label':'Viewer Paths timeline'},
  audioEl,h('header',null,h('strong',null,'Viewer Paths'),routeLabel&&h('span',{title:routeLabel},routeLabel),
   h('div',{className:'itb-livepaths-actions'},onMode,onMark&&btn('+ Mark view',()=>{pause();onMark()},{className:'vpt-cyan'}),
   onEdit&&btn('Edit art from here',()=>{if(active){openStop(active);onEdit(active)}},{disabled:!active||!enabled,className:'vpt-pink'}))),
  cards,h('div',{onPointerDownCapture:pause,onKeyDownCapture:pause},transport),h('details',{className:'vpt-audio'},h('summary',null,'Music & beat cues'),musicPanel));
}
