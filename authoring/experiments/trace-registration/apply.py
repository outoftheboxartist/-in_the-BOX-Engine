from pathlib import Path
import shutil,sys
root=Path(sys.argv[1])
src=Path(__file__).parent
output=root/'dist/trace-registration'
output.mkdir(exist_ok=True)
for p in ['trace-registration.js','trace-registration.css']:
    shutil.copy(src/p,output/p)
prior=root/'dist/workbench-live/index-motion-lab-v1.js'
latest=root/'dist/workbench-live/index-trace-registered-v1.js'
s='import {rasterFitSize,tracePoint,colorTrace,placementPath,blackWhiteTrace} from "../trace-registration/trace-registration.js";\n'+prior.read_text()
def swap(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:140])
    s=s.replace(a,b)
# One source pixel-to-screen transform for both the raster and its selection.
swap('const ae=se.getBoundingClientRect(),Y=Math.floor((L.clientX-ae.left)/ae.width*Ae.width),Ee=Math.floor((L.clientY-ae.top)/ae.height*Ae.height);', 'const coord=tracePoint(L.clientX,L.clientY,se,Ae);if(!coord)return;const Y=coord.x,Ee=coord.y;',2)
swap('b({x:L.clientX-ae.left,y:L.clientY-ae.top})','b({x:coord.ox,y:coord.oy})')
swap('At=Vy(Ae,Y,Ee,{r:Be,g:et,b:Mt},f,U,p)','At=colorTrace(Ae,Y,Ee,{r:Be,g:et,b:Mt},f,U,p,Ig)')
swap('const Se=i(At.pathD,At.colorHex,At.colorName,Ae.width,Ae.height);','const Se=i(placementPath(At,Ae,se),At.colorHex,At.colorName,se.naturalWidth||Ae.width,se.naturalHeight||Ae.height);')
swap('const ae=400;let Y=L.naturalWidth||L.width,Ee=L.naturalHeight||L.height;(Y>ae||Ee>ae)&&(Y>Ee?(Ee=Math.round(Ee*ae/Y),Y=ae):(Y=Math.round(Y*ae/Ee),Ee=ae)),se.width=Y','const {width:Y,height:Ee}=rasterFitSize(L.naturalWidth||L.width,L.naturalHeight||L.height);se.width=Y')
swap('h-[480px] w-full flex flex-col items-center justify-center p-4 bg-[#0c0c0c] rounded border border-[#262626] relative overflow-hidden shrink-0','itb-trace-color-panel')
swap('absolute top-3 left-3 text-[8.5px] font-mono bg-black/80 border border-[#262626] text-stone-400 px-2 py-0.5 rounded uppercase font-bold tracking-widest z-10 flex items-center gap-1.5','itb-trace-instructions')
swap('CLICK COGNATE COLOR ISLAND TO VECTOR-SPLIT — EACH CLICK ADDS ONE CONTIGUOUS SHAPE','Tap inside a color to capture that connected shape.')
swap('relative inline-block cursor-crosshair max-w-full max-h-[420px] border border-[#ff007f]/20 hover:border-[#ff007f]/50 transition-colors overflow-hidden select-none','itb-trace-stage itb-trace-color-stage select-none')
swap('block max-w-full max-h-[420px] w-auto h-auto pointer-events-none select-none','pointer-events-none select-none')
swap('className:"absolute top-0 left-0 w-full h-full pointer-events-none",viewBox:`0 0 ${S.width} ${S.height}`,preserveAspectRatio:"xMidYMid meet"','className:"itb-trace-overlay",viewBox:`0 0 ${S.width} ${S.height}`,preserveAspectRatio:"none","aria-label":"Aligned color-trace outline"')
swap('fill:L.colorHex,fillOpacity:"0.45",stroke:L.colorHex,strokeWidth:"2",strokeLinecap:"round",strokeLinejoin:"round"','fill:L.colorHex,fillOpacity:"0.20",stroke:M===L.id?"#fff2f8":L.colorHex,strokeWidth:"1.25",strokeLinecap:"round",strokeLinejoin:"round",fillRule:"evenodd",clipRule:"evenodd"')
swap('className:"absolute pointer-events-none rounded-none border-2 shadow-lg flex flex-col items-center justify-center font-mono z-20",style:{left:`${R.x}px`','className:"itb-trace-hover absolute pointer-events-none rounded-none border-2 shadow-lg flex flex-col items-center justify-center font-mono z-20",style:{left:`${R.x}px`')
swap('className:"md:col-span-8 p-6 flex flex-col min-h-[380px] bg-black"','className:"itb-trace-column md:col-span-8 p-6 flex flex-col min-h-[380px] bg-black"')
# B&W derives closed outlines including holes in original image coordinates.
swap('const z=Math.min(1,420/Math.max(G.naturalWidth,G.naturalHeight)),k=Math.max(1,Math.round(G.naturalWidth*z)),ie=Math.max(1,Math.round(G.naturalHeight*z));','const {width:k,height:ie}=rasterFitSize(G.naturalWidth,G.naturalHeight);')
swap('const $=Iy(Z,h,g,E,C);','const $=blackWhiteTrace(Z,h,g,E,C,G.naturalWidth,G.naturalHeight);')
swap('className:"md:col-span-8 p-6 flex flex-col min-h-[360px] bg-black"','className:"itb-trace-column md:col-span-8 p-6 flex flex-col min-h-[360px] bg-black"')
a=s.index('A.jsxs("div",{className:"grid grid-cols-2 gap-4 flex-1 min-h-0 bg-[#0c0c0c]')
b=s.index(',A.jsxs("div",{className:"mt-4 p-3.5',a)
s=s[:a]+'''A.jsxs("div",{className:"itb-trace-bw-panel",children:[
 A.jsx("span",{className:"itb-trace-instructions",children:"Trace overlay · outlines stay on the source image"}),
 A.jsxs("div",{className:"itb-trace-stage",children:[
  A.jsx("img",{src:o,alt:"Source artwork with aligned black and white trace"}),
  x&&A.jsx("div",{className:"itb-trace-overlay","aria-label":"Aligned black and white trace outline",dangerouslySetInnerHTML:{__html:x}})
 ]}),
 !x&&A.jsx("div",{role:"status",className:"itb-trace-proxy",children:b?"Tracing…":W||"Choose an image to trace."})
]})'''+s[b:]
swap('children:"420PX MAX"','children:"768 PX SAMPLING"')
# Persist ring metadata through editor import, hit testing and the shared optical compiler.
swap('y5=new Set("d points x y rx ry cx cy r width height transform fill fill-opacity fill-rule stroke stroke-width stroke-opacity stroke-linejoin opacity".split(" "))','y5=new Set("d points x y rx ry cx cy r width height transform fill fill-opacity fill-rule clip-rule data-trace-outline stroke stroke-width stroke-opacity stroke-linejoin opacity".split(" "))')
swap('ea.setAttribute("d",N),W5(ea,Ce,Ye,ht)','ea.setAttribute("d",N),ea.setAttribute("fill-rule","evenodd"),ea.setAttribute("clip-rule","evenodd"),ea.setAttribute("data-trace-outline","true"),W5(ea,Ce,Ye,ht)')
swap('ea.setAttribute("stroke-width","2"),ea.setAttribute("data-zone-id",Di)','ea.setAttribute("stroke-width",String(Math.max(Ce,Ye)/650)),ea.setAttribute("data-zone-id",Di)')
# Do not resample freshly created compound boundaries as a single polyline.
swap('const p=yq(f),E=f.tagName.toLowerCase(),q=[];if(E==="rect")','const p=yq(f),E=f.tagName.toLowerCase(),q=[],compound=f.hasAttribute("data-negative-space")||f.hasAttribute("data-trace-outline");if(compound){}else if(E==="rect")')
swap('const negative=f.hasAttribute("data-negative-space")?generatedRings','const negative=compound?generatedRings')
# Open with defaults on the mobile width and preserve artwork from unrelated modes.
latest.write_text(s)
for page in (root/'dist').rglob('*.html'):
    h=page.read_text()
    if prior.name in h:
        prefix='../' * (len(page.relative_to(root/'dist').parts)-1) or './'
        page.write_text(h.replace(prior.name,latest.name).replace('</head>',f'<link rel="stylesheet" href="{prefix}trace-registration/trace-registration.css"></head>',1))
prior.unlink()
