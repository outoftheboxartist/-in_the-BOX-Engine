import {cloudSession} from '/workbench-live/cloud-projects.mjs?v=2'
const $=id=>document.getElementById(id),base='/api/project-cloud/images',select=$('folderSelect'),grid=$('imageGrid'),form=$('create'),msg=$('imageStatus')
let account,serial=0,busy=false
const uuid=()=>crypto.randomUUID().replaceAll('-','')
function lock(v){
 busy=v
 select.disabled=v||!select.value
 $('upload').disabled=v||!select.value
 $('newFolder').disabled=form.querySelector('button').disabled=v||!account
}
async function send(path,name,body){
 const res=await fetch(base+'/'+path,{method:'PUT',headers:{'x-itb-cloud':'1','x-itb-account':account,'x-image-name':encodeURIComponent(name)},body})
 if(!res.ok)throw Error((await res.json()).error||'Upload failed')
}
async function list(path){
 const res=await fetch(base+path,{cache:'no-store'})
 if(!res.ok)throw Error('Could not load images. Reopen Image folders to retry.')
 return (await res.json()).items
}
async function display(message=''){
 const token=++serial,folder=select.value
 grid.replaceChildren()
 if(!folder){msg.textContent='Create a folder to add reference images.';return}
 msg.textContent='Loading image list…'
 try{
 const files=await list('/'+folder)
 if(token!==serial)return
 msg.textContent=message|| (files.length?files.length+' images':'Add PNG, JPEG, WebP or GIF files up to 20 MB each.')
 for(const f of files){
 const src=base+'/'+folder+'/'+f.id,button=document.createElement('button'),img=new Image(),label=document.createElement('span'),art=document.createElement('span')
 button.className='tile';art.className='art';label.className='details';label.textContent=f.name;img.loading='lazy';img.alt='';img.src=src+'/thumb'
 art.append(img);button.append(art,label);grid.append(button)
 button.onclick=()=>{const p=$('preview'),image=p.querySelector('img');image.src=src;image.alt=f.name;$('download').href=src;$('download').download=f.name;p.showModal()}
 }
 }catch(e){if(token===serial)msg.textContent=e.message}
}
async function init(){
 lock(true);grid.replaceChildren();select.replaceChildren();msg.textContent='Loading folders…'
 try{
 account=await cloudSession()
 if(!account){msg.textContent='Sign in to open your private image folders.';return}
 for(const f of await list(''))select.add(new Option(f.name,f.id))
 await display()
 }catch(e){msg.textContent=e.message}finally{lock(false)}
}
$('folders').ontoggle=()=>{if($('folders').open&&!busy)init()}
$('newFolder').onclick=()=>{form.hidden=!form.hidden;if(!form.hidden)$('folderName').focus()}
form.onsubmit=async e=>{
 e.preventDefault();const name=$('folderName').value.trim()
 if(!name||[...select.options].some(o=>o.text.toLowerCase()===name.toLowerCase())){msg.textContent='Choose a unique folder name.';return}
 const id=uuid();lock(true)
 try{await send(id,name,'');select.add(new Option(name,id),0);select.value=id;form.reset();form.hidden=true;await display()}
 catch(e){msg.textContent=e.message}finally{lock(false)}
}
select.onchange=()=>display()
$('closePreview').onclick=()=>$('preview').close()
$('preview').onclose=()=>$('preview').querySelector('img').removeAttribute('src')
$('upload').onclick=()=>$('images').click()
async function thumbnail(file){
 if(!file.size||file.size>20*1024*1024)throw Error('Choose an image up to 20 MB')
 const url=URL.createObjectURL(file),img=new Image()
 try{
 img.src=url;await img.decode()
 const c=document.createElement('canvas'),ratio=Math.min(1,320/Math.max(img.naturalWidth,img.naturalHeight))
 c.width=Math.max(1,Math.round(img.naturalWidth*ratio));c.height=Math.max(1,Math.round(img.naturalHeight*ratio));c.getContext('2d').drawImage(img,0,0,c.width,c.height)
 const blob=await new Promise(resolve=>c.toBlob(resolve,'image/webp',.8))
 if(!blob)throw Error('Cannot make preview')
 return blob
 }finally{URL.revokeObjectURL(url)}
}
$('images').onchange=async e=>{
 const files=[...e.target.files],folder=select.value
 e.target.value='';if(!folder||!files.length)return
 lock(true);let added=0,errors=[]
 for(const [i,file] of files.entries()){
 msg.textContent='Uploading '+(i+1)+' of '+files.length+' · '+file.name
 try{const key=folder+'/'+uuid(),thumb=await thumbnail(file)
 await send(key+'/thumb',file.name,thumb);await send(key,file.name,file);added++
 }catch(err){errors.push(file.name+' ('+err.message+')')}
 }
 await display(added+' added.'+(errors.length?' Failed to add '+errors.join(', '):''));lock(false)
}
