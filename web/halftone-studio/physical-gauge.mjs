export const RULER_KEY='inthebox.screen-ruler.v1', PROFILE_KEY='inthebox.screen-ruler.profile.v1', LIMIT_KEY='inthebox.fabrication.min-slit.v1'
const FALLBACK=189
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
export function screenSignature(w){
 const s=w.screen||{},axis=[s.width||0,s.height||0].sort((a,b)=>a-b)
 return JSON.stringify([axis,w.devicePixelRatio||1,w.visualViewport?.scale||1])
}
export function loadRuler(storage,signature){
 try{const n=Number(storage.getItem(RULER_KEY)),raw=storage.getItem(PROFILE_KEY),p=raw?JSON.parse(raw):null
 if(Number.isInteger(n)&&n>=75&&n<=350)return {pixels:n,verified:p?.signature===signature&&p?.pixels===n,status:p?.signature===signature&&p?.pixels===n?'calibrated':'recheck'}
 }catch{}
 return {pixels:FALLBACK,verified:false,status:'estimate'}
}
export function gaugeMetrics(pitch,opening,pixels,limit){
 return {pitchPx:pitch*pixels/50,openingPx:opening*pixels/50,webPx:Math.max(0,pitch-opening)*pixels/50,caution:opening<limit?'below':opening<limit*1.15?'near':'clear'}
}
// CSS angle 0 points up and 90 right. The stored angle is the line tangent
// in screen coordinates, so the CSS gradient normal is exactly that angle.
// The movement/reveal angle is tangent minus 90°, matching the dial.
export function gaugePreview(zone,pixels,limit){
 const metrics=gaugeMetrics(zone.pitch,zone.opening,pixels,limit),angle=((Number(zone.angle)||0)%360+360)%360,reveal=(angle+270)%360;
 return {...metrics,angle,reveal,frames:zone.frames,gradient:`repeating-linear-gradient(${angle}deg,var(--gauge-slit) 0px,var(--gauge-slit) ${metrics.openingPx}px,#141820 ${metrics.openingPx}px,#141820 ${metrics.pitchPx}px)`}
}
// Keep the sample present while a pointer is held, and for precisely
// half a second after the last pointer release or keyboard/number change.
export function gaugeLifetime(onChange,{delay=500,schedule=setTimeout,cancel=clearTimeout}={}){
 const pointers=new Set();let active=false,timer=null
 const clear=()=>{if(timer!==null){cancel(timer);timer=null}}
 const set=v=>{if(active!==v){active=v;onChange(v)}}
 const linger=()=>{clear();if(!pointers.size)timer=schedule(()=>{timer=null;set(false)},delay)}
 return {begin(id){pointers.add(id);clear();set(true)},pulse(){clear();set(true);if(!pointers.size)linger()},end(id){if(pointers.delete(id)&&!pointers.size)linger()},reset(){pointers.clear();clear();set(false)}}
}
const el=(tag,attrs={},txt='')=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);e.textContent=txt;return e}
const button=(text,fn,attrs={})=>{const b=el('button',{type:'button',...attrs},text);b.onclick=fn;return b}
export function createPhysicalGauge({onLimitChange=()=>{}}={}){
 const wrap=el('aside',{class:'itb-physical-gauge','aria-label':'Physical slit size gauge'}),top=el('div',{class:'itb-pg-top'}),caption=el('strong',{},'Slit gauge'),cal=button('Calibrate',toggle,{'aria-expanded':'false'}),sample=el('div',{class:'itb-pg-sample','aria-label':'Actual size slit sample'}),stripe=el('div',{class:'itb-pg-stripes'}),directionReadout=el('div',{class:'itb-pg-direction'}),arrow=el('span',{class:'itb-pg-arrow','aria-hidden':'true'},'→'),directionText=el('span'),dims=el('div',{class:'itb-pg-dimensions'}),status=el('div',{class:'itb-pg-status',role:'status'}),panel=el('section',{class:'itb-pg-calibration'}),head=el('div',{class:'itb-pg-panelhead'}),rulerArea=el('div',{class:'itb-pg-ruler-area'}),line=el('div',{class:'itb-pg-ruler'}),scale=el('input',{type:'range',min:75,max:350,step:1,'aria-label':'50 mm screen ruler slider'}),scaleNum=el('input',{type:'number',min:75,max:350,step:1,'aria-label':'50 mm ruler width in pixels',inputmode:'numeric'}),cutLimit=el('input',{type:'number',min:.05,max:5,step:.01,'aria-label':'Caution below slit width in mm',inputmode:'decimal'}),limitLabel=el('label',{},'Caution below (mm)'),save=button('Save calibration',saveRuler,{class:'itb-im-primary'}),hint=el('small',{},'Match the line to a real 50 mm ruler. Recheck after changing display, zoom or device.')
 let state=loadRuler(localStorage,screenSignature(window)),z=null,limit=.3,open=false,draft=state.pixels,active=false;
 function visibility(){wrap.dataset.popup=String(active&&!!z);wrap.dataset.calibrating=String(open);wrap.hidden=false;wrap.setAttribute('aria-hidden',String(!active&&!open))}
 const life=gaugeLifetime(v=>{active=v;visibility()});visibility()
 try{const n=Number(localStorage.getItem(LIMIT_KEY));if(n>=.05&&n<=5)limit=n}catch{}
 cutLimit.value=limit;scale.value=scaleNum.value=draft
 top.append(caption,cal);sample.append(stripe);directionReadout.append(arrow,directionText);head.append(el('strong',{},'Screen ruler'),button('Close',()=>toggle(false)));rulerArea.append(line);limitLabel.append(cutLimit);panel.append(head,hint,rulerArea,scale,scaleNum,limitLabel,el('small',{},'Cut limit is your chosen caution threshold, not a guarantee of material or blade performance.'),save);panel.hidden=true;wrap.append(top,sample,directionReadout,dims,status,panel)
 function toggle(force){open=typeof force==='boolean'?force:!open;panel.hidden=!open;visibility();cal.setAttribute('aria-expanded',String(open));if(open){draft=state.pixels;scale.value=scaleNum.value=draft;updateLine()}}
 function updateLine(){line.style.width=draft+'px';line.textContent='50 mm';line.title=draft+' CSS px';}
 function adjust(v){if(!Number.isFinite(v))return;draft=clamp(Math.round(v),75,350);scale.value=scaleNum.value=draft;updateLine()}
 scale.oninput=()=>adjust(+scale.value);scaleNum.onchange=()=>adjust(+scaleNum.value)
 cutLimit.onchange=()=>{limit=clamp(+cutLimit.value||.3,.05,5);cutLimit.value=limit;try{localStorage.setItem(LIMIT_KEY,String(limit))}catch{};update(z);onLimitChange()}
 function saveRuler(){try{localStorage.setItem(RULER_KEY,String(draft));localStorage.setItem(PROFILE_KEY,JSON.stringify({signature:screenSignature(window),pixels:draft}));state=loadRuler(localStorage,screenSignature(window));toggle(false);update(z)}catch{status.textContent='Could not save screen calibration.'}}
 function resize(){state=loadRuler(localStorage,screenSignature(window));update(z)}
 window.addEventListener('resize',resize);window.visualViewport?.addEventListener('resize',resize)
 function update(zone){if(zone?.id!==z?.id||!zone)life.reset();z=zone;visibility();if(!z)return;state=loadRuler(localStorage,screenSignature(window));const p=gaugePreview(z,state.pixels,limit)
 stripe.style.width='100%';stripe.style.backgroundSize='auto';stripe.style.backgroundImage=p.gradient;arrow.style.transform='rotate('+p.reveal+'deg)';directionText.textContent=p.reveal+'° · '+z.frames+'F';sample.style.setProperty('--gauge-slit',p.caution==='below'?'#ff5776':p.caution==='near'?'#ffc66a':'#00f0ff')
 wrap.dataset.caution=p.caution;dims.textContent=z.opening.toFixed(2)+' / '+z.pitch.toFixed(2)+' mm';dims.title='Slit opening / center-to-center pitch (mm)';caption.textContent=state.verified?'1:1 slit gauge':state.status==='recheck'?'Saved scale · verify':'Slit gauge · estimate'
 status.textContent=p.caution==='below'?'⚠ Below '+limit.toFixed(2)+' mm':p.caution==='near'?'Near your cut limit':'Cut limit '+limit.toFixed(2)+' mm';cal.textContent='Ruler';cal.setAttribute('aria-label','Calibrate screen ruler and cut limit');sample.setAttribute('aria-label',caption.textContent+', direction '+p.reveal+' degrees, '+z.frames+' frames, slit '+z.opening.toFixed(2)+' millimeters, pitch '+z.pitch.toFixed(2)+' millimeters')
 }
 const release=e=>life.end(e.pointerId),blur=()=>life.reset()
 window.addEventListener('pointerup',release,true);window.addEventListener('pointercancel',release,true);window.addEventListener('blur',blur);
 return {wrap,update,openCalibration:()=>toggle(true),pulse:()=>{if(z)life.pulse()},bindControl(control){control?.addEventListener('pointerdown',e=>{if(z)life.begin(e.pointerId)})},caution(zone){return gaugeMetrics(zone.pitch,zone.opening,state.pixels,limit).caution},destroy(){life.reset();window.removeEventListener('pointerup',release,true);window.removeEventListener('pointercancel',release,true);window.removeEventListener('blur',blur);window.removeEventListener('resize',resize);window.visualViewport?.removeEventListener('resize',resize)}}
}
