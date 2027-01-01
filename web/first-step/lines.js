// Raster line screen. The cell center stays fixed along y. The two edges move
// symmetrically with luminance, so vertical strokes never change phase mid-line.
export function screenLines(source,{lines=168,flow=22,contrast=110,min=4,max=96,invert=false}={}){
 const w=source.width,h=source.height, out=document.createElement('canvas')
 out.width=w;out.height=h
 const g=out.getContext('2d'),im=source.getContext('2d').getImageData(0,0,w,h),d=im.data
 const edge=n=>Math.round(w*(n+flow/100*Math.sin(6*Math.PI*n/lines)*lines/(6*Math.PI))/lines)
 for(let n=0;n<lines;n++){
  let l=edge(n),r=edge(n+1),width=r-l
  for(let y=0;y<h;y++){
   let a=0,L=0
   for(let x=l;x<r;x++){const i=(y*w+x)*4; a+=d[i+3];L+=(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2])*d[i+3]}
   if(!a)continue
   let t=Math.min(1,Math.max(0,.5+(L/a/255-.5)*contrast/100))
   if(invert)t=1-t
   const half=width*(min+(max-min)*t)/200
   for(let x=l;x<r;x++){
    const i=(y*w+x)*4,v=255*Math.min(1,2*half,Math.max(0,half+.5-Math.abs(x+.5-(l+r)/2)))
    d[i]=d[i+1]=d[i+2]=v
   }
  }
 }
 g.putImageData(im,0,0);return out
}
export function toneDialog(src,apply){
 const panel=document.createElement('dialog')
 panel.style='background:#101014;color:white;border:1px solid #0ad;max-height:88dvh;width:min(94vw,540px);padding:16px;border-radius:12px;font:14px monospace;overflow:auto;margin:auto'
 panel.innerHTML='<strong style="color:cyan">Vertical line halftone</strong><p style="margin:8px 0">Ink only · slit geometry stays clear</p><div id="proof"></div>'
 const opts={lines:148,flow:22,contrast:115,min:3,max:97}, proof=panel.querySelector('#proof')
 let result
 function render(){
  result=screenLines(src,opts)
  result.style='width:100%;max-height:36dvh;object-fit:contain;background:#292934'
  proof.replaceChildren(result)
 }
 for(const [key,name,lo,hi] of [['lines','Lines',12,Math.max(16,Math.floor(src.width/3))],['flow','Spacing variation %',0,65],['contrast','Contrast %',25,300],['min','Dark width %',0,45],['max','Light width %',55,100]]){
  const lab=document.createElement('label')
  lab.style='display:block;margin:8px 0'
  lab.innerHTML=name+' <output style="color:cyan">'+opts[key]+'</output><input style="width:100%;display:block;accent-color:#ff007f" type="range" min="'+lo+'" max="'+hi+'" value="'+opts[key]+'">'
  lab.oninput=e=>{opts[key]=+e.target.value;lab.querySelector('output').value=opts[key];render()}
  panel.append(lab)
 }
 for(const [label,act] of [['Invert',()=>{opts.invert=!opts.invert;render()}],['Cancel',()=>panel.close()],['Apply to pose',()=>{apply(result);panel.close()}]]){
  let b=document.createElement('button');b.textContent=label;b.style='border:1px solid #00dbe5;color:cyan;margin:4px;padding:10px;border-radius:6px';b.onclick=act;panel.append(b)
 }
 panel.onclose=()=>panel.remove();document.body.append(panel);render();panel.showModal()
}
