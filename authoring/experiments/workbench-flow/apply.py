from pathlib import Path
root=Path(__file__).resolve().parents[3]
dist=root/'dist'
p=dist/'workbench-live/index-trace-registered-v1.js'
s=p.read_text()
def one(a,b):
    global s
    assert s.count(a)==1,(a[:90],s.count(a))
    s=s.replace(a,b)
one('requestStudioDraw:o,onToggleLayerVisibility:c','requestStudioDraw:o,requestScreenDisplay:flowScreenRequest,onScreenOpened:flowScreenOpened,onToggleLayerVisibility:c')
one('[oe,Ie]=J.useState(!1),Xe="inthebox.screen-ruler.v1"','[oe,Ie]=J.useState(!1),flowSeenScreen=J.useRef(0),Xe="inthebox.screen-ruler.v1"')
# Run only when the requested project is visible and its interlaced plate is ready.
i=s.index('const Nc=Math.round(Mi*8)')
s=s[:i]+'''J.useEffect(()=>{if(!flowScreenRequest||flowSeenScreen.current===flowScreenRequest||!te||hs||!ve.current)return;flowSeenScreen.current=flowScreenRequest;ze(ve.current.toDataURL("image/png"));Ie(!0);flowScreenOpened?.()},[flowScreenRequest,te,hs]);'''+s[i:]
one('[Xt,ue]=J.useState(0),[pt,Nt]','[Xt,ue]=J.useState(0),[flowMake,setFlowMake]=J.useState(!1),[flowScreen,setFlowScreen]=J.useState(0),[pt,Nt]')
one('requestStudioDraw:Xt,studioSaveLabel','requestStudioDraw:Xt,requestScreenDisplay:ze==="walkaround-3d"?flowScreen:0,onScreenOpened:()=>setFlowScreen(0),studioSaveLabel')
# First visit opens setup, while repeat visits restore the existing editable draft.
one('if(re){const Ce=oo(JSON.parse(re));Ce.ok&&Ce.project&&ti(Ce.project)}}catch{Lt("Couldn’t restore this browser’s draft. Open a Library copy or load JSON.","info")}return}',
    'if(re){const Ce=oo(JSON.parse(re));if(Ce.ok&&Ce.project){ti(Ce.project);return}}if(document.querySelector(\'meta[name="inthebox-workbench-home"]\'))un()}catch{Lt("Couldn’t restore this browser’s draft. Open a Library copy or load JSON.","info")}return}')
one('" New document"]}),g&&','" New Design"]}),g&&')
i=s.index('A.jsxs("div",{className:"flex items-center bg-[#0d0d0d] border border-[#262626] rounded p-0.5 gap-0.5 shrink-0",children:[')
j=s.index('A.jsxs("div",{className:"justify-self-end flex items-center gap-1.5 shrink-0"',i)
s=s[:i]+'''A.jsxs("nav",{"aria-label":"Workbench steps",className:"itb-flow-nav",children:[
A.jsxs("button",{type:"button",className:"itb-flow-step","data-flow":"start","aria-expanded":x,onClick:()=>{setFlowMake(!1),un()},children:[A.jsx("span",{className:"itb-flow-num","aria-hidden":"true",children:"01"}),"Start"]}),
A.jsxs("button",{type:"button",className:"itb-flow-step","data-flow":"design","aria-pressed":ze==="editor"&&!x,onClick:()=>{setFlowMake(!1),ve("editor")},children:[A.jsx("span",{className:"itb-flow-num","aria-hidden":"true",children:"02"}),"Design"]}),
A.jsxs("button",{type:"button",className:"itb-flow-step","data-flow":"preview","aria-pressed":ze!=="editor",disabled:!Q||Yt,onClick:()=>{setFlowMake(!1),ve("walkaround-3d")},children:[A.jsx("span",{className:"itb-flow-num","aria-hidden":"true",children:"03"}),"Preview"]}),
A.jsxs("button",{type:"button",className:"itb-flow-step","data-flow":"make","aria-expanded":flowMake,"aria-controls":flowMake?"itb-make-menu":void 0,disabled:!Q||Yt,onClick:()=>setFlowMake(!flowMake),children:[A.jsx("span",{className:"itb-flow-num","aria-hidden":"true",children:"04"}),"Make"]})]}),
'''+s[j:]
# Keep the print eye shortcut and existing import/save commands; group Preview's two modes near the artwork.
one('children:"PRINT EXPORT"})]})]})]}),E&&', 'children:"PRINT EXPORT"})]})]})]}),flowMake&&A.jsxs("section",{id:"itb-make-menu",className:"itb-flow-make",role:"region","aria-label":"Make your piece",onKeyDown:N=>{N.key==="Escape"&&setFlowMake(!1)},children:[A.jsxs("header",{children:[A.jsx("strong",{children:"Make your piece"}),A.jsx("button",{type:"button","aria-label":"Close Make options",onClick:()=>setFlowMake(!1),children:"×"})]}),A.jsxs("button",{type:"button",className:"itb-flow-choice cyan",disabled:ot,onClick:()=>{setFlowMake(!1),void Os()},children:["Print / Cut",A.jsx("small",{children:"Export matching print layers and cut geometry."})]}),A.jsxs("button",{type:"button",className:"itb-flow-choice pink",onClick:()=>{setFlowMake(!1),ve("walkaround-3d"),setFlowScreen(Date.now())},children:["Show on Laptop",A.jsx("small",{children:"Open just the rear artwork with the size ruler."})]})]}),ze!=="editor"&&A.jsxs("nav",{"aria-label":"Preview mode",className:"itb-preview-modes",children:[A.jsx("button",{type:"button","aria-pressed":ze==="walkaround-3d",onClick:()=>ve("walkaround-3d"),children:"3D Walkaround"}),A.jsx("button",{type:"button","aria-pressed":ze==="viewer-path",onClick:()=>ve("viewer-path"),children:"Viewer Paths"})]}),E&&')
# Make the fixed size sheet a clear first action with other templates and existing paths nearby.
one('className:"grid w-full max-w-sm gap-3 rounded-xl border border-[#333] bg-[#0c0c0c] p-5 text-slate-100 shadow-xl",children:', 'className:"itb-start-panel grid w-full max-w-md gap-3 rounded-lg border border-[#333] bg-[#0c0c0c] p-5 text-slate-100 shadow-xl",children:')
one('children:"New document"}),A.jsx("button",{type:"button",autoFocus:!0,disabled:b,"aria-label":"Cancel new document"', 'children:"New Design"}),A.jsx("button",{type:"button",disabled:b,"aria-label":"Close Start"')
one('children:"Start clean. Changes to the current artwork are backed up in your Project Library first."', 'children:Q?"Choose your canvas. Starting a new design backs up the current one in Project Library first.":"Choose a canvas size. Next, draw or import your artwork in Design."')
one('["Fixed sheet ",A.jsx("span",{className:"block text-xs text-slate-400",children:"Start with rectangular glass at the size above."})]}),A.jsxs("button"', '["Create blank sheet",A.jsx("span",{className:"block text-xs text-slate-300",children:"Start from scratch at the size above."})]}),A.jsxs("details",{className:"itb-start-other",children:[A.jsx("summary",{children:"Other canvas types"}),A.jsxs("button"')
one('children:"Keep the hinged box and evenly spaced squares, without sample artwork."})]})]})}),w&&', 'children:"Start a blank hinged box with evenly spaced squares."})]})]}),A.jsxs("div",{className:"itb-start-existing",children:[A.jsx("span",{children:"Already have a design?"}),A.jsx("button",{type:"button",onClick:()=>{R(!1),c(!0)},children:"Project Library"}),A.jsx("button",{type:"button",onClick:()=>{R(!1),Iu()},children:"Import project JSON"})]})]})}),w&&')
one('["Sheet width",A.jsx("input",{type:"number",inputMode:"decimal",step:"any",value:W','["Sheet width",A.jsx("input",{autoFocus:!0,type:"number",inputMode:"decimal",step:"any",value:W')
p.write_text(s)
base=(dist/'blackout-bloom.html').read_text()
home=base.replace('name="inthebox-portable-demo" content="blackout-bloom"','name="inthebox-workbench-home" content="true"')
for page in (dist/'index.html',dist/'workbench.html'):
    if page.name=='index.html':
        old=page.read_text()
        if 'Scanimation Reef' in old:
            (dist/'scanimation-reef.html').write_text(old)
    page.write_text(home)
# Fresh entry uses the same local-work draft semantics as every existing deep link.
one('new URLSearchParams(window.location.search).has("work")?"local-work":new URLSearchParams(window.location.search).get("demo")',
    'new URLSearchParams(window.location.search).has("work")?"local-work":new URLSearchParams(window.location.search).get("demo")||(document.querySelector(\'meta[name="inthebox-workbench-home"]\')?"local-work":null)')
p.write_text(s)
for html in dist.glob('*.html'):
    page=html.read_text()
    if 'index-trace-registered-v1.js' in page:
        page=page.replace('index-trace-registered-v1.js','index-trace-registered-v1.js?v=flow1').replace('</head>','<link rel="stylesheet" href="./workbench-flow/flow.css"></head>')
        html.write_text(page)

for before,after in [('A.jsxs("section",{"aria-label":"Start Here"', 'A.jsxs("section",{"aria-label":"Add artwork"'), ('children:"Start Here"}),(f||g)&&A.jsxs("div",{className:"grid grid-cols-2 gap-1.5",children:[f&&A.jsxs("button",{type:"button",onClick:f,className:Ou+" "+Pu.neutral,children:[A.jsx(SM,{size:14,"aria-hidden":"true"})," New Design"]}),g&&A.jsxs("button",{type:"button",onClick:g,className:Ou+" "+Pu.cyan,children:[A.jsx(Rc,{size:14,"aria-hidden":"true"})," Image or GIF reference"]})]}),', 'children:"Add artwork"}),Q.length===0&&A.jsx("p",{className:"text-xs text-stone-400",children:"Import an SVG or trace an image to make your first slit zone. A reference is just a guide until you place it."}),g&&A.jsxs("button",{type:"button",onClick:g,className:Ou+" "+Pu.cyan,children:[A.jsx(Rc,{size:14,"aria-hidden":"true"})," Image or GIF reference"]}),'), ('" Color select trace"]})]}),h,makeNegative&&', '" Color select trace"]})]}),makeNegative&&'), ('A.jsx("span",{className:"hidden sm:inline",children:"PRINT EXPORT"})', 'A.jsx("span",{className:"sr-only",children:"Print Export"})')]:
    one(before,after)
p.write_text(s)
