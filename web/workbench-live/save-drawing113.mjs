// Visible drawing editor is the source of truth for a manual project save.
// No global save may silently snapshot only the previously committed poses.
export const COMMIT_DRAWING='itb-commit-visible-drawing'
const paint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
export async function commitVisibleDrawing(){
 for(let step=0;step<3;step++){
  const editor=[...document.querySelectorAll('[data-frame-editor]')].find(el=>el.getClientRects().length>0)
  if(!editor)return true
  const detail={commit:null}
  editor.dispatchEvent(new CustomEvent(COMMIT_DRAWING,{detail}))
  if(!detail.commit)return false
  const result=await detail.commit()
  if(result==='clean')return true
  if(result!==true)return false
  await paint()
  // Top-mask save may reveal a rear editor with additional unsaved edits.
  if(editor.isConnected&&editor.getClientRects().length)return true
 }
 return false
}
export function preferredSvg(project){
 const valid=v=>typeof v==='string'&&v.trim().length>0
 return valid(project.svgContent)?project.svgContent:valid(project.originalSvgContent)?project.originalSvgContent:null
}
