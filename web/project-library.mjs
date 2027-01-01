import {localCatalog} from '/workbench-live/local-projects.mjs';
import {cloudList,cloudStatus,cloudSession,migrateLocal,cloudHooks,cloudKeyForLocal} from '/workbench-live/cloud-projects.mjs?v=2';
const $=id=>document.getElementById(id),status=$('status'),auth=$('auth');let built=[],locals=[],remote=[],opening=false;
const symbols={fx:'◉',local:'◈',cloud:'☁',builtin:'◫',session:'↺'};
function link(card){
 if(card.id==='gallery-wall')return '/gallery-wall.html';
 if(card.type==='fx')return '/witness-preview.html';
 if(card.type==='cloud')return '/editor.html?work=1&cloud='+encodeURIComponent(card.key);
 if(card.type==='local')return '/editor.html?work=1&local='+encodeURIComponent(card.id);
 if(card.type==='session')return '/editor.html?work=1';
 if(card.id.startsWith('template-')||['external-example','motion-fossils','butterfly-4zone'].includes(card.id))return '/editor.html?work=1&template='+encodeURIComponent(card.id);
 return '/editor.html?demo='+encodeURIComponent(card.id);
}
function navigateWithLoader(a,name,title='Opening artwork'){
 if(opening)return;opening=true;$('project-load-name').textContent=name;
 $('project-load').querySelector('h2').textContent=title;$('project-load').hidden=false;
 requestAnimationFrame(()=>requestAnimationFrame(()=>{if(opening)location.assign(a.href)}));
}
function tile(card){
 const a=document.createElement('a');a.className='tile';a.href=link(card);
 const art=document.createElement('div');art.className='art';art.textContent=symbols[card.type]||symbols.builtin;
 if(card.thumbnail){art.textContent='';const img=new Image();img.loading='lazy';img.decoding='async';img.alt='';img.src=card.thumbnail;img.onerror=()=>{img.remove();art.textContent=symbols[card.type]||symbols.builtin};art.append(img)}
 const info=document.createElement('div');info.className='details';const icon=document.createElement('i');icon.textContent=symbols[card.type]||symbols.builtin;const name=document.createElement('span');name.textContent=card.sourceName?card.sourceName+' · Recovery':card.name;info.append(icon,name);a.append(art,info);
 a.addEventListener('click',e=>{if(e.ctrlKey||e.metaKey||e.shiftKey)return;e.preventDefault();navigateWithLoader(a,card.name)});
 return a;
}
function render(){
 const q=$('search').value.toLowerCase().trim(),match=c=>(c.name+' '+(c.sourceName||'')).toLowerCase().includes(q);
 const unique=[],remoteNames=new Set(remote.map(x=>x.name.replace(/^☁ /,'')));
 for(const c of remote)unique.push({...c,type:'cloud',name:c.name.replace(/^☁ /,'')});
 for(const c of locals)if(!remote.some(r=>r.key===cloudKeyForLocal(c)))unique.push({...c,type:'local'});
 try{if(localStorage.getItem('inthebox_v2_project')&&!unique.some(c=>c.auto))unique.unshift({id:'session',name:'Current session',type:'session'})}catch{}
 const shown=unique.filter(match);$('saved').hidden=!shown.length;$('savedCount').textContent=unique.length;$('savedGrid').replaceChildren(...shown.map(tile));
 $('builtCount').textContent=built.length;$('builtGrid').replaceChildren(...built.filter(match).map(c=>tile({...c,type:c.type||'builtin'})));$('builtGrid').setAttribute('aria-busy','false')
}
for(const a of document.querySelectorAll('a[href^="/editor.html?"]')){
 a.addEventListener('click',e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();navigateWithLoader(a,a.textContent.trim(),a.href.includes('new=1')?'New project':'Opening artwork')});
}
$('search').addEventListener('input',render);$('cancelLoad').onclick=()=>{opening=false;$('project-load').hidden=true};addEventListener('pageshow',()=>{opening=false;$('project-load').hidden=true});
async function refresh(){try{locals=await localCatalog()}catch{};try{remote=await cloudList();const account=await cloudSession();auth.textContent=account?'Sign out':'Sign in';auth.href=account?'/signout-with-chatgpt?return_to=%2F':'/signin-with-chatgpt?return_to=%2F';status.textContent=account?'Cloud projects · saved automatically':'Engine projects are ready. Sign in once to access your private projects.'}catch(e){status.textContent='Cloud unavailable — local projects are safe.'}render()}
cloudHooks(()=>void refresh(),s=>status.textContent=s);
fetch('/project-catalog.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{built=data;render();status.textContent='Projects ready'}).catch(()=>status.textContent='Could not load engine projects. Reload to retry.');
void refresh().then(()=>migrateLocal({canContinue:()=>!opening&&!document.hidden,onProgress:msg=>status.textContent=msg}));addEventListener('focus',()=>void refresh());
