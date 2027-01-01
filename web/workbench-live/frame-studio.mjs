export function insertFrame(state, blank, selected) {
  const frames = state.frames.slice(), order = state.order.slice()
  const at = state.at + 1
  frames.push(blank ?? frames[order[state.at]])
  order.splice(at,0,frames.length-1)
  return {frames,order,at}
}
export function paintFrame(state, value, at=state.at) {
  const frames=state.frames.slice()
  frames[state.order[at]]=value
  return {...state,frames,at}
}
export async function edit(source, indices, index, commit, fixed) {
  const selected=indices.includes(index)
  let state={frames:source.frames.slice(),order:selected?[...indices]:source.frames.map((_,i)=>i),at:selected?indices.indexOf(index):index}
  const dlg=document.createElement('dialog')
  dlg.className='itbFrames'
  dlg.setAttribute('aria-label','Edit animation frames')
  dlg.innerHTML=`<style>
.itbFrames::backdrop{background:#000d}
.itbFrames{margin:auto;background:#09090b;color:#eee;border:1px solid #48434b;border-radius:12px;padding:0;width:min(650px,100vw);max-width:100vw;max-height:100dvh;font:14px monospace;color-scheme:dark;overscroll-behavior:contain}
.itbFrames *{box-sizing:border-box}
.itbFrames section,.itbFrames header,.itbFrames footer{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;padding:6px 10px}
.itbFrames header,.itbFrames footer{position:sticky;background:#101013;z-index:3;top:0}
.itbFrames footer{top:auto;bottom:0}
.itbFrames button,.itbFrames .file{font:inherit;color:#eee;background:#19191d;border:1px solid #414147;padding:7px;border-radius:5px;min-height:40px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex:1;white-space:nowrap}
.itbFrames button:disabled{opacity:.35}
.itbFrames button[aria-pressed=true],.itbFrames .file{color:#ff82bf;border-color:#ff409f}
.itbFrames button.save{background:#00efff;color:black;font-weight:bold}
.itbFrames label{display:flex;align-items:center;gap:3px}
.itbFrames input{accent-color:#00efff;min-width:0}
.itbFrames input[type=range]{width:72px;flex:1}
.itbFrames input[type=checkbox]{width:17px;height:17px}
.itbFrames input[type=color]{width:38px;height:38px;padding:1px;background:none;border:0}
.itbFrames strong{color:#00efff}
.itbFrames .stage{height:clamp(180px,39dvh,520px);display:grid;place-items:center;background:#030304;overflow:hidden}
.itbFrames .board{position:relative;background:repeating-conic-gradient(#222 0% 25%,#171717 0% 50%) 0 0/18px 18px}
.itbFrames canvas,.itbFrames .ghost{width:100%;height:100%;position:absolute;inset:0;touch-action:none}
.itbFrames .ghost{pointer-events:none;mix-blend-mode:screen}
.itbFrames small{display:block;font:12px/1.4 monospace;color:#bbb;padding:4px 12px}
.itbFrames .strip{display:flex;gap:5px;overflow:auto;padding:6px 10px}
.itbFrames .strip button{flex:none;width:54px;padding:2px;position:relative}
.itbFrames .strip img{height:46px;width:48px;object-fit:contain}
.itbFrames .strip span{position:absolute;bottom:0;left:0;background:#000b;padding:2px}
</style>
<header><button data-k="prev">‹ Prev</button><strong></strong><button data-k="next">Next ›</button></header>
<div class="stage"><div class="board"><canvas></canvas><img class="ghost" alt=""><img class="ghost" alt=""></div></div>
<div class="strip"></div>
<section><label><input type="checkbox" data-k="onion" checked>Onion skin</label><label><input type="checkbox" data-k="before" checked>Prev</label><label><input type="checkbox" data-k="after">Next</label><input aria-label="Onion opacity" type="range" min="0" max="100" value="32" data-k="alpha"></section>
<section><button data-k="pen">Brush</button><button data-k="rub">Erase</button><input type="color" value="#ff1684" aria-label="Brush color"><input type="range" data-k="size" min="1" max="100" value="12" aria-label="Brush size"><button data-k="undo">Undo</button><button data-k="redo">Redo</button></section>
<section><label class="file">Add image<input hidden type="file" accept="image/*"></label><label class="file">Replace<input hidden type="file" accept="image/*"></label><button data-k="clear">Clear</button></section>
<section><button data-k="copy">Copy to next</button><button data-k="dup">Duplicate</button><button data-k="blank">+ Blank</button></section>
<section><button data-k="play">Play loop</button><input type="range" data-k="fps" aria-label="Frames per second" min="1" max="24" value="6"><output>6 fps</output></section>
<small role="status"></small>
<footer><button data-k="cancel">Cancel</button><button class="save" data-k="save">Apply edits</button></footer>`
  document.body.append(dlg)
  const q=x=>dlg.querySelector(x), $=x=>q('[data-k="'+x+'"]'), c=q('canvas'),g=c.getContext('2d'),strip=q('.strip'),ghosts=dlg.querySelectorAll('.ghost')
  const back=[],forward=[]
  let timer=null,eraser=false,busy=false,pointer=null,version=0
  const limit=selected&&!fixed&&state.order.length<24
  const current=()=>state.frames[state.order[state.at]]
  function fit(){
    const box=q('.stage'),k=Math.min(box.clientWidth/c.width,box.clientHeight/c.height)
    Object.assign(q('.board').style,{width:c.width*k+'px',height:c.height*k+'px'})
  }
  const obs=new ResizeObserver(fit)
  function onion(){
    ghosts.forEach((im,j)=>{
      const i=state.at+(j?1:-1),enabled=!timer&&$('onion').checked&&$(j?'after':'before').checked&&i>=0&&i<state.order.length
      im.hidden=!enabled
      if(enabled){
        im.src=state.frames[state.order[i]]
        im.style.opacity=$('alpha').value/100
        im.style.filter=j?'grayscale(1) sepia(1) saturate(5) hue-rotate(270deg)':'grayscale(1) sepia(1) saturate(5) hue-rotate(135deg)'
      }
    })
  }
  function controls(){
    const lock=busy||!!timer||pointer!==null
    dlg.querySelectorAll('button,input').forEach(b=>b.disabled=lock&&!['cancel','fps','play'].includes(b.dataset.k))
    $('play').disabled=busy&&!timer||pointer!==null
    $('prev').disabled=lock||!state.at
    $('next').disabled=lock||state.at===state.order.length-1
    $('dup').disabled=$('blank').disabled=lock||!limit||state.order.length>=24
    $('copy').disabled=lock||$('next').disabled&&$('dup').disabled
    $('undo').disabled=lock||!back.length
    $('redo').disabled=lock||!forward.length
    $('save').disabled=lock||!back.length
    $('pen').setAttribute('aria-pressed',!eraser)
    $('rub').setAttribute('aria-pressed',eraser)
    $('play').textContent=timer?'Stop':'Play loop'
    q('strong').textContent=(selected?'Pose ':'Frame ')+(state.at+1)+' / '+state.order.length
  }
  async function show(){
    const token=++version,im=new Image()
    busy=true;controls();onion()
    im.src=current()
    try{
      await im.decode()
      if(token!==version)return
      c.width=im.naturalWidth;c.height=im.naturalHeight
      g.drawImage(im,0,0);fit()
      strip.replaceChildren(...state.order.map((id,i)=>{
        const b=document.createElement('button')
        b.innerHTML='<img alt=""><span></span>'
        b.firstChild.src=state.frames[id];b.lastChild.textContent=i+1
        b.setAttribute('aria-pressed',i===state.at)
        b.title='Source frame '+(id+1);b.onclick=()=>go(i);return b
      }))
      if(!timer)strip.children[state.at].scrollIntoView({block:'nearest',inline:'nearest'})
      q('small').textContent='Source #'+(state.order[state.at]+1)+(selected?' · Playback order':' · Unpicked frame, source order')+' · '+(!limit?'Frame count locked. ':'')+'Use Add to Projects to keep a demo copy.'
      busy=false;controls()
    }catch{q('small').textContent='Frame could not load. Cancel to keep your original.'}
  }
  function go(at){if(!busy&&at>=0&&at<state.order.length){state={...state,at};show()}}
  function change(next){
    back.push(state);if(back.length>20)back.shift();forward.length=0
    state=next;show()
  }
  function finish(){change(paintFrame(state,c.toDataURL('image/png')))}
  function close(){clearInterval(timer);version++;obs.disconnect();dlg.close();dlg.remove()}
  function stop(){clearInterval(timer);timer=null;onion();controls()}
  function play(){timer=setInterval(()=>go((state.at+1)%state.order.length),1000/+$('fps').value);controls();onion()}
  $('play').onclick=()=>timer?stop():play()
  $('fps').oninput=()=>{q('output').textContent=$('fps').value+' fps';if(timer){stop();play()}}
  for(const key of ['onion','before','after','alpha'])$(key).oninput=onion
  $('prev').onclick=()=>go(state.at-1);$('next').onclick=()=>go(state.at+1)
  $('undo').onclick=()=>{forward.push(state);state=back.pop();show()}
  $('redo').onclick=()=>{back.push(state);state=forward.pop();show()}
  $('pen').onclick=()=>{eraser=false;controls()};$('rub').onclick=()=>{eraser=true;controls()}
  $('dup').onclick=()=>change(insertFrame(state))
  $('blank').onclick=()=>{g.clearRect(0,0,c.width,c.height);change(insertFrame(state,c.toDataURL()))}
  $('copy').onclick=()=>{
    if(state.at===state.order.length-1)return $('dup').click()
    if(confirm('Replace '+(selected?'pose ':'frame ')+(state.at+2)+' with this artwork? You can undo this.'))change(paintFrame(state,current(),state.at+1))
  }
  $('clear').onclick=()=>{g.clearRect(0,0,c.width,c.height);finish()}
  dlg.querySelectorAll('input[type=file]').forEach((input,j)=>input.onchange=async()=>{
    const file=input.files[0];input.value='';if(!file)return
    busy=true;controls()
    const url=URL.createObjectURL(file),im=new Image();im.src=url
    try{
      await im.decode()
      if(!dlg.isConnected)return
      const k=Math.min(c.width/im.width,c.height/im.height),w=im.width*k,h=im.height*k
      if(j)g.clearRect(0,0,c.width,c.height)
      g.drawImage(im,(c.width-w)/2,(c.height-h)/2,w,h);finish()
    }catch{busy=false;controls();q('small').textContent='Could not load this image. Try PNG or JPEG.'}
    finally{URL.revokeObjectURL(url)}
  })
  let last
  function point(e){
    const r=c.getBoundingClientRect()
    return [(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height]
  }
  function line(e){
    if(pointer!==e.pointerId)return
    const end=point(e)
    g.save();g.globalCompositeOperation=eraser?'destination-out':'source-over'
    g.lineCap='round';g.lineWidth=+$('size').value;g.strokeStyle=q('input[type=color]').value
    g.beginPath();g.moveTo(...last);g.lineTo(...end);g.stroke();g.restore();last=end
  }
  c.onpointerdown=e=>{
    if(timer||busy||pointer!==null||e.button!==0)return
    pointer=e.pointerId;c.setPointerCapture(pointer);last=point(e);last[0]-=.01;line(e);controls()
  }
  c.onpointermove=line
  c.onlostpointercapture=c.onpointerup=c.onpointercancel=e=>{if(pointer===e.pointerId){pointer=null;finish()}}
  $('save').onclick=()=>{commit(state.frames,selected?state.order:indices);close()}
  $('cancel').onclick=()=>{if(!back.length||confirm('Discard your frame edits?'))close()}
  dlg.oncancel=e=>{e.preventDefault();$('cancel').click()}
  dlg.onkeydown=e=>e.stopPropagation()
  dlg.showModal();obs.observe(q('.stage'));show()
}
