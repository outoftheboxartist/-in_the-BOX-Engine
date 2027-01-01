const names=['left','center','right'];
const details={
 left:['Left','Cool cyan currents rise through the three windows.'],
 center:['Center','The three zones settle to silver.'],
 right:['Right','Rose and amber traces open on the far side.'],
 dark:['Backlight only','The overhead spots are off; only the rear panel glows.']
};
const variants={
 left:'Gallery viewed from the left with cyan currents across the backlit wall.',
 center:'Floor-to-ceiling backlit artwork at center, flanked by brick in a dark gallery.',
 right:'Gallery viewed from the right as pink and amber forms reveal.',
 dark:'The floor-to-ceiling wall glowing on backlight alone in the dark gallery.'
};
const image=document.querySelector('#view'),stage=document.querySelector('#stage'),caption=document.querySelector('#caption'),place=document.querySelector('#place'),lights=document.querySelector('#lights'),lightState=document.querySelector('#lightState');
const buttons=[...document.querySelectorAll('[data-view]')];
const file=k=>new URL(`./${k}.webp`,import.meta.url).href;
const cache=new Map();
function prefetch(k){
 if(!cache.has(k)){
  const asset=new Image();asset.src=file(k);
  cache.set(k,asset.decode().then(()=>true,()=>false));
 }
 return cache.get(k);
}
let key='center',lit=true,request=0,start=null;
async function render(){
 const v=lit?key:'dark',q=++request;
 for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.view===(lit?key:'center')));
 lights.setAttribute('aria-pressed',String(lit));lightState.textContent=lit?'on':'off';
 if(!await prefetch(v)||q!==request)return;
 image.src=file(v);image.alt=variants[v];place.textContent=details[v][0];caption.textContent=details[v][1];
}
function choose(v){key=v;lit=true;render()}
function step(d){const i=names.indexOf(lit?key:'center');choose(names[Math.min(names.length-1,Math.max(0,i+d))])}
for(const b of buttons)b.addEventListener('click',()=>choose(b.dataset.view));
lights.addEventListener('click',()=>{lit=!lit;render()});
stage.addEventListener('pointerdown',e=>{start={x:e.clientX,y:e.clientY,id:e.pointerId}});
stage.addEventListener('pointerup',e=>{
 if(!start||e.pointerId!==start.id)return;
 const x=e.clientX-start.x,y=e.clientY-start.y;start=null;
 if(Math.abs(x)>=48&&Math.abs(x)>Math.abs(y)*1.25)step(x<0?1:-1);
});
stage.addEventListener('pointercancel',()=>{start=null});
document.querySelector('#positions').addEventListener('keydown',e=>{
 if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
 e.preventDefault();step(e.key==='ArrowLeft'?-1:1);buttons[names.indexOf(key)].focus();
});
if(!navigator.connection?.saveData)window.addEventListener('load',()=>{setTimeout(()=>['left','right','dark'].forEach(prefetch),300)},{once:true});
