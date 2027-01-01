export const normalizeDirection=v=>((Math.round(v)%360)+360)%360
export function directionDial({get,set,label='Reveal direction',period=360}){
 const box=document.createElement('span');box.className='itb-dial-wrap'
 const b=document.createElement('button');b.type='button';b.className='itb-dial-button';b.setAttribute('aria-label',label+' dial');b.setAttribute('aria-expanded','false')
 const glyph=document.createElement('span');glyph.textContent='→';glyph.className='itb-dial-glyph';b.append(glyph)
 const panel=document.createElement('div');panel.className='itb-dial-bubble';panel.setAttribute('role','slider');panel.setAttribute('aria-label',label);panel.setAttribute('aria-valuemin','0');panel.setAttribute('aria-valuemax',String(period-1));panel.tabIndex=0
 const needle=document.createElement('div');needle.className='itb-dial-needle';const read=document.createElement('output');panel.append(needle,read)
 for(let i=0;i<24;i++){const tick=document.createElement('i');tick.style.transform='rotate('+i*15+'deg)';panel.append(tick)}
 let expanded=false,pointer=null
 function update(){const val=normalizeDirection(get())%period;glyph.style.transform='rotate('+val+'deg)';needle.style.transform='rotate('+val+'deg)';read.value=val+'°';panel.setAttribute('aria-valuenow',String(val));b.title=label+': '+val+'°'}
 function close(){expanded=false;pointer=null;b.setAttribute('aria-expanded','false');box.dataset.open='false'}
 function open(){expanded=true;b.setAttribute('aria-expanded','true');box.dataset.open='true';const r=b.getBoundingClientRect(),size=Math.min(148,window.innerWidth-24);panel.style.width=panel.style.height=size+'px';panel.style.left=Math.max(8,Math.min(window.innerWidth-size-8,r.left))+'px';panel.style.top=Math.max(8,Math.min(window.innerHeight-size-8,r.bottom-size))+'px';update()}
 function rotate(e){const r=panel.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;if(Math.hypot(x,y)<12)return;set(normalizeDirection(Math.atan2(y,x)*180/Math.PI)%period);update()}
 b.onclick=()=>expanded?close():open()
 panel.onpointerdown=e=>{e.preventDefault();pointer=e.pointerId;panel.setPointerCapture(pointer);rotate(e)}
 panel.onpointermove=e=>{if(pointer===e.pointerId)rotate(e)}
 panel.onpointerup=e=>{if(pointer===e.pointerId){rotate(e);close();b.focus({preventScroll:true})}}
 panel.onpointercancel=close
 panel.onkeydown=e=>{if(e.key==='Escape'||e.key==='Enter'){close();b.focus();return}if(['ArrowLeft','ArrowDown','ArrowRight','ArrowUp'].includes(e.key)){e.preventDefault();set((normalizeDirection(get()+(['ArrowLeft','ArrowDown'].includes(e.key)?-1:1)))%period);update()}}
 b.onkeydown=e=>{if(e.key==='Escape')close();if(e.key==='ArrowDown'&&!expanded){e.preventDefault();open();panel.focus()}}
 const dismiss=e=>{if(expanded&&!box.contains(e.target))close()};document.addEventListener('pointerdown',dismiss)
 box.append(b,panel);update()
 return {box,update,close,destroy:()=>document.removeEventListener('pointerdown',dismiss)}
}
