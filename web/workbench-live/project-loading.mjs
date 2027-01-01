// The uploaded brand animation is 5,460 ms after web optimization.
// Keep it on screen for a complete cycle, independently of project load latency.
export const LOOP_MS = 5600;
export const loadingArt = '/loading-mark.webp';
export function remainingLoop(start, now = performance.now()) {
 return Math.max(0, LOOP_MS - Math.max(0, now - start));
}
let current = null, timeout, finishTimer;
const box = () => document.getElementById('editor-project-loading');
function ensureBox(){
 let el=box();
 if(el)return el;
 if(!document.querySelector('link[href="/project-loading.css?v=42"]')){
  const css=document.createElement('link');css.rel='stylesheet';css.href='/project-loading.css?v=42';document.head.append(css);
 }
 el=document.createElement('div');el.id='editor-project-loading';el.hidden=true;el.dataset.error='false';
 el.setAttribute('role','status');el.setAttribute('aria-live','polite');
 el.innerHTML='<div><img class="loading-mark" src="/loading-mark.webp" alt="" width="224" height="224"><h2>Opening artwork</h2><p>Preparing the editor…</p><a href="/">Back to library</a><a class="retry" href="">Retry</a></div>';
 document.body.append(el);return el;
}
const painted=()=>new Promise(resolve=>{
 // The fallback handles an inactive tab; do not wedge the project operation.
 let timer=setTimeout(resolve,200);requestAnimationFrame(()=>requestAnimationFrame(()=>{clearTimeout(timer);resolve()}))
});
async function ready(el,token){
 const img=el.querySelector('.loading-mark');
 if(img&&!img.complete){
  await new Promise(resolve=>{
   let timer;const done=()=>{clearTimeout(timer);img.removeEventListener('load',done);img.removeEventListener('error',done);resolve()};
   img.addEventListener('load',done,{once:true});img.addEventListener('error',done,{once:true});timer=setTimeout(done,5000);
   if(img.complete)done();
  })
 }
 // Animation starts when it's actually rendered; don't count network wait.
 await painted();token.started=performance.now();
}
export function startLoading(name='Artwork',title='Opening artwork',restart=false){
 const el=ensureBox();el.hidden=false;el.dataset.error='false';
 el.querySelector('h2').textContent=title;el.querySelector('p').textContent=name;
 if(current&&!restart)return current.ready;
 clearTimeout(timeout);clearTimeout(finishTimer);
 const token={started:0,ready:null};current=token;
 // A fresh image element starts each new in-page loading operation.
 if(restart){const image=el.querySelector('.loading-mark');if(image)image.replaceWith(image.cloneNode(true))}
 token.ready=ready(el,token);
 timeout=setTimeout(()=>{if(current===token)failLoading('This project is taking longer than expected. Your saved copy is safe. Return to the library or retry.')},60000);
 return token.ready;
}
export function finishLoading({immediate=false}={}){
 const el=box();if(!el)return;
 if(immediate){current=null;clearTimeout(timeout);clearTimeout(finishTimer);el.hidden=true;return}
 const token=current;if(!token||token.finishing)return;
 token.finishing=true;clearTimeout(timeout);
 void token.ready.then(()=>{
  if(current!==token)return;
  finishTimer=setTimeout(()=>{if(current===token){el.hidden=true;current=null}},remainingLoop(token.started))
 });
}
export function failLoading(message){
 clearTimeout(timeout);clearTimeout(finishTimer);current=null;
 const el=ensureBox();el.hidden=false;el.dataset.error='true';
 el.querySelector('h2').textContent='Could not finish opening';el.querySelector('p').textContent=message;
}
// The editor's HTML renders this immediately, before the large bundle loads.
if(typeof document!=='undefined'&&box()&&!box().hidden)startLoading(box().querySelector('p').textContent,box().querySelector('h2').textContent);
