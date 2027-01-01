// Shared compact color well and direct artwork transform for both drawing entry points.
export const swatches=[
 '#000000','#252525','#60656c','#afb5bd','#e7ebf0','#ffffff',
 '#ff3355','#ff007f','#ff8da1','#ff6b23','#ffb800','#fff26b',
 '#bfeb15','#45ee65','#14bd88','#00f0ff','#42a8ff','#1764fb',
 '#6c45ff','#b257f4','#d244d8','#ffa3d9','#a3734c','#edc6a0',
 '#772233','#a44417','#647222','#1b524f','#1e386e','#49245d'
]
export function ColorWell({React,label,value,onPick,inherit,clear,makeSolid,compact=false}){
 const e=React.createElement,{useState,useRef,useEffect}=React
 const [open,set]=useState(false),[custom,setCustom]=useState(value),[pos,setPos]=useState({left:8,top:0,width:240}),root=useRef(null),trigger=useRef(null)
 const close=()=>set(false)
 const toggle=()=>{
   if(open){close();return}
   const b=trigger.current.getBoundingClientRect(),width=Math.min(246,window.innerWidth-16)
   setPos({width,left:Math.max(8,Math.min(b.left,window.innerWidth-width-8)),top:b.bottom+5})
   setCustom(value);set(true)
 }
 useEffect(()=>{if(!open)return;const outside=ev=>{if(!root.current?.contains(ev.target))close()},key=ev=>{if(ev.key==='Escape'){ev.stopPropagation();close();trigger.current?.focus()}};document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',key,true);return()=>{document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',key,true)}},[open])
 const select=c=>{onPick(c);close()}
 return e('div',{ref:root,className:'ink-color113'},e('button',{type:'button',ref:trigger,onClick:toggle,'aria-label':label,'aria-expanded':open,title:label+' · '+value,className:'ink-well113'},e('i',{style:{background:value},'aria-hidden':true}),compact?null:e('span',{},'Base')),
 open&&e('section',{role:'group','aria-label':label+' palette',className:'ink-palette113',style:{...pos,maxHeight:'min(51dvh,calc(100dvh - '+(pos.top+8)+'px))'}},
  e('header',{},e('b',{},label),e('code',{},value.toUpperCase())),
  e('div',{className:'ink-colors113'},...swatches.map(c=>e('button',{key:c,type:'button','aria-label':'Choose '+c,'aria-pressed':c.toLowerCase()===value.toLowerCase(),style:{background:c},onClick:()=>select(c)}))),
  e('div',{className:'ink-custom113'},e('label',{},'Custom',e('input',{type:'color',value:custom,'aria-label':'Custom '+label,onChange:ev=>setCustom(ev.currentTarget.value)})),e('button',{type:'button',onClick:()=>select(custom)},'Apply')),
  (clear||makeSolid)&&e('div',{className:'ink-custom113'},clear&&e('button',{type:'button',onClick:()=>{clear();close()}},inherit?'Use original':'Clear fill'),makeSolid&&e('button',{type:'button',onClick:()=>{makeSolid();close()},title:'Replace only the current pose’s artwork with the base color'},'Make solid'))
 ))
}
export const neutralMove={x:0,y:0,scale:1}
export function gestureMeasure(points){
 const [a,b=a]=points
 return a?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}:null
}
export function gesturePose(start,current,base){
 const raw=start.d>1e-6?current.d/start.d:1
 const scale=Math.max(.04,Math.min(16,base.scale*raw)),ratio=scale/base.scale
 return {x:current.x+(base.x-start.x)*ratio,y:current.y+(base.y-start.y)*ratio,scale}
}
export function composeMove(previous,delta){return {x:delta.x+previous.x*delta.scale,y:delta.y+previous.y*delta.scale,scale:previous.scale*delta.scale}}
