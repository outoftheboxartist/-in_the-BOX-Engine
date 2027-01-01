const base=new URL("./clips/",import.meta.url);
const storageKey="inthebox.motion-lab.ratings.v1";
const matrixFrames=[2,4,8,12],matrixAngles=[0,45,90,135];
const inFlight=new Set(),dismissed=new Set();
let manifest=[],dialog=null,bar=null,active="";
const indexPromise=()=>manifest.length?Promise.resolve(manifest):fetch(new URL("index.json",base)).then(r=>{
  if(!r.ok)throw Error("Could not load motion samples.");
  return r.json();
}).then(v=>manifest=v);
function node(tag,attrs={},label){
  const e=document.createElement(tag);for(const [key,v] of Object.entries(attrs))e.setAttribute(key,v);
  if(label)e.textContent=label;return e;
}
const button=(s,on,attrs={})=>{const el=node("button",{type:"button",...attrs},s);el.onclick=on;return el;};
function read(){try{return JSON.parse(localStorage.getItem(storageKey)||"{}")||{}}catch{return {}}}
function save(id,key,rating){const db=read();db[id]??={};db[id][key]=rating;try{localStorage.setItem(storageKey,JSON.stringify(db));return true}catch{return false}}
const canonical=(count,angle)=>matrixFrames.includes(+count)&&matrixAngles.includes(((+angle%180)+180)%180);
const total=id=>Object.keys(read()[id]||{}).filter(x=>canonical(...x.split(":"))).length;
function create(title){
  dialog?.close();
  const d=node("dialog",{class:"itb-motion-dialog","aria-label":title});
  const previous=document.activeElement;
  d.addEventListener("close",()=>{d.remove();if(dialog===d)dialog=null;if(previous?.isConnected)previous.focus();},{once:true});
  document.body.append(d);dialog=d;return d;
}
function report(id){
  const logs=read()[id]||{};
  const details=node("details",{class:"itb-motion-tests"});
  details.append(node("summary",{},`Test coverage · ${total(id)}/16`));
  const table=node("table",{"aria-label":"Frame count by reveal direction"});
  const row=(labels,header)=>{const r=node("tr");labels.forEach((l,i)=>r.append(node(header||i===0?"th":"td",{},l)));return r;};
  table.append(row(["Frames",...matrixAngles.map(a=>a+"°")],true));
  matrixFrames.forEach(n=>table.append(row([String(n),...matrixAngles.map(a=>logs[n+":"+a]||"Untested")])));
  details.append(table,node("p",{},"Ratings are yours; these are test targets, not simulated results."));
  return details;
}
function applyFile(input,file){
  if(!input.isConnected)throw Error("The import control closed. Reopen it to try again.");
  const dt=new DataTransfer();dt.items.add(file);input.files=dt.files;
  input.dispatchEvent(new Event("change",{bubbles:true}));
}
export function openMotionLibrary(input,kind="gif"){
  if(!input||dialog?.open)return;
  const d=create(kind==="image"?"Import image":"Import GIF");
  const header=node("header");
  const icon=(el,path)=>{
    const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
    for(const [key,value] of Object.entries({viewBox:"0 0 24 24",width:"17",height:"17",fill:"none",stroke:"currentColor","stroke-width":"1.7","stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true"}))svg.setAttribute(key,value);
    const shape=document.createElementNS(svg.namespaceURI,"path");shape.setAttribute("d",path);svg.append(shape);el.prepend(svg);return el;
  };
  header.append(node("h2",{},kind==="image"?"Import image":"Import GIF"),
    icon(button("",()=>d.close(),{class:"itb-motion-icon","aria-label":"Close import",title:"Close"}),"M6 6l12 12M18 6 6 18"));
  const file=icon(button("Select File",()=>{d.close();input.click();},{class:"itb-motion-bright itb-motion-file",autofocus:""}),
    "M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5");
  const alternatives=node("div",{class:"itb-motion-alternatives","aria-label":"Other import options"});
  const library=button("",toggleLibrary,{class:"itb-motion-icon","aria-label":"Motion Library","aria-expanded":"false","aria-controls":"itb-motion-samples",title:"Motion Library"});
  icon(library,"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z");
  const giphy=node("a",{class:"itb-motion-icon",href:"https://giphy.com/",target:"_blank",rel:"noopener noreferrer","aria-label":"Browse GIPHY (opens a new tab)",title:"Browse GIPHY"});
  icon(giphy,"M13 4h7v7m0-7-8 8m5 1v7H4V7h7");
  alternatives.append(library,giphy);
  const selector=node("section",{id:"itb-motion-samples",hidden:"","aria-label":"Motion Library"});
  const note=node("p",{class:"itb-motion-note"},kind==="image"?"Motion Library · imports a still":"Motion Library · preview a loop or use its GIF");
  const filters=node("div",{class:"itb-motion-actions"});
  const search=node("input",{type:"search",placeholder:"Search motion…","aria-label":"Search motion samples"});
  const family=node("select",{"aria-label":"Motion family"});
  const results=node("div",{class:"itb-motion-grid"});
  const msg=node("p",{role:"status",class:"itb-motion-note"},"Loading samples…");
  filters.append(search,family);
  selector.append(note,filters,msg,results);
  d.append(header,file,alternatives,selector);
  let loaded=false;
  function toggleLibrary(){
    selector.hidden=!selector.hidden;
    library.setAttribute("aria-expanded",String(!selector.hidden));
    if(selector.hidden){current?.stop();return;}
    if(loaded)return;
    loaded=true;
    indexPromise().then(data=>{
      if(!d.open)return;v=data;family.replaceChildren(node("option",{value:""},"All motion families"));
      for(const f of new Set(v.map(m=>m.family)))family.append(node("option",{value:f},f));render();
    }).catch(()=>{loaded=false;msg.textContent="Samples couldn’t load. Select File still works.";});
  }
  let v=[],current=null;
  function render(){
    current=null;results.replaceChildren();
    const query=search.value.trim().toLowerCase();
    const filtered=v.filter(m=>(!family.value||m.family===family.value)&&(m.label+" "+m.family).toLowerCase().includes(query));
    msg.textContent=filtered.length?filtered.length+" motion samples":"No matches.";
    for(const m of filtered){
      const card=node("article");
      const img=node("img",{src:new URL(m.id+".png",base),alt:"",loading:"lazy",width:"192",height:"144"});
      const preview=button("",()=>play(current!==card),{"aria-label":"Play "+m.label,"aria-pressed":"false",class:"itb-motion-preview"});preview.append(img);
      function play(on){
        if(on&&current&&current!==card)current.stop();
        current=on?card:null;img.src=new URL(m.id+(on?".gif":".png"),base);
        preview.setAttribute("aria-pressed",String(on));preview.setAttribute("aria-label",(on?"Pause ":"Play ")+m.label);
      }
      card.stop=()=>play(false);
      const importBtn=button(kind==="image"?"Use still":"Use GIF",async()=>{
        if(inFlight.has(d))return;
        inFlight.add(d);importBtn.disabled=true;msg.textContent="Opening "+m.label+"…";
        try{
          const ext=kind==="image"?"png":"gif", response=await fetch(new URL(m.id+"."+ext,base));
          if(!response.ok)throw Error("Couldn’t open the sample. Try again.");
          const blob=await response.blob(); if(!d.open)return;
          d.close();
          applyFile(input,new File([blob],`Motion Lab - ${m.id}.${ext}`,{type:"image/"+ext}));
        }catch(e){if(d.open)msg.textContent=e.message||"Couldn’t import the sample.";}
        finally{inFlight.delete(d);importBtn.disabled=false;}
      },{"aria-label":`Use ${m.label} ${kind==="image"?"still":"GIF"}`});
      card.append(preview,node("h3",{},m.label),node("small",{},m.family),importBtn,report(m.id));
      results.append(card);
    }
  }
  family.onchange=search.oninput=render;
  d.showModal();
}
export function observeOpticalTest(mode,id,source,frames,angle){
  const match=String(source||"").match(/Motion Lab - ([a-z]+)(?=\.|$| )/);
  const clip=match?.[1];
  const dir=((Math.round((Number(angle)||0)*10)/10%180)+180)%180, key=frames+":"+dir;
  const eligible=mode==="walkaround-3d"&&clip&&id&&frames>=2&&!read()[clip]?.[key]&&!dismissed.has(clip+"/"+key)&&total(clip)<16;
  if(!eligible){bar?.remove();bar=null;active="";return;}
  const token=clip+"/"+key;
  if(active===token&&bar?.isConnected)return;
  bar?.remove();active=token;
  bar=node("details",{class:"itb-motion-rating","aria-label":"Optional motion check"});
  bar.append(node("summary",{},"Rate this motion · "+frames+" frames · "+dir+"°"));
  const controls=node("div",{class:"itb-motion-actions"}),caption=node("p",{},"After you walk the reveal, how did it read?");
  for(const rating of ["Worked","Mixed","Didn’t work"]){
    controls.append(button(rating,()=>{if(save(clip,key,rating)){bar.remove();bar=null;}else caption.textContent="Ratings couldn’t be saved in this browser.";}));
  }
  controls.append(button("Later",()=>{dismissed.add(token);bar.remove();bar=null;}));
  bar.append(caption,controls);
  document.body.append(bar);
}
