from pathlib import Path
p=Path('dist/workbench-live/index-VC5ax8AC.js')
s=p.read_text()
def patch(a,b):
 global s
 assert s.count(a)==1,a
 s=s.replace(a,b)
patch('S7=[{id:', 'S7=[{id:"undertow-smile",name:"Undertow · The Smile"},{id:"first-step",name:"The First Step"},{id:')
patch('count:N.id==="pond-watch"', 'count:N.id==="first-step"?4:N.id==="undertow-smile"?2:N.id==="pond-watch"')
patch('thumbnail:kA[`./assets/project-thumbs/${N.id===','thumbnail:["undertow-smile","first-step"].includes(N.id)?"./first-step/"+N.id+".svg":kA[`./assets/project-thumbs/${N.id===')
patch('if(Pt==="pond-watch")','''if(Pt==="first-step"||Pt==="undertow-smile")return import("../first-step/study.js").then(module=>module.study(Pt==="first-step",tl,Ka)).then(project=>{if(!N){oi(project);xe("walkaround-3d")}}).catch(err=>{if(!N)_({fileName:Pt,errors:[String(err)]})}),()=>{N=!0};if(Pt==="pond-watch")''')
patch('children:"Remove background"})','''children:"Remove background"}),A.jsx("button",{className:es,disabled:!f[R]||!Ee,onClick:()=>import("../first-step/lines.js").then(mod=>mod.toneDialog(Be.current,output=>{Zt(f.map((v,i)=>i===R?Mh(output):v));C("brush");k("Vertical halftone applied. Undo restores the original pose.")})),children:"Vertical halftone"})''')
p.write_text(s)
for slug in ['first-step','undertow-smile']:
 Path('dist/'+slug+'.html').write_text(Path('dist/split-smile.html').read_text().replace('content="split-smile"','content="'+slug+'"'))
