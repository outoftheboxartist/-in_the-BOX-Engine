from pathlib import Path
import json, re, shutil, sys
root=Path(sys.argv[1])
lab=root/'dist/motion-lab'
src=Path(__file__).parent
lab.mkdir(parents=True,exist_ok=True)
# Browser bundle for svgpath's six small CommonJS source modules. No runtime CDN.
lib=src/'unpacked/package/lib'
mods=','.join(json.dumps('./'+f.stem)+':(module,exports,require)=>{\n'+f.read_text()+'\n}' for f in sorted(lib.glob('*.js')))
(lab/'svgpath.js').write_text('(()=>{const modules={'+mods+'},cache={};function load(k){if(!cache[k]){const m={exports:{}};cache[k]=m;modules[k](m,m.exports,load)}return cache[k].exports}window.itbSvgPath=load("./svgpath")})();\n')
shutil.copy(lib.parent/'LICENSE',lab/'svgpath.LICENSE')
for p in (src/'vendor').iterdir():shutil.copy(p,lab/p.name)
for k in ['geometry.js','motion-library.js','motion-library.css']:shutil.copy(src/k,lab/k)
shutil.copytree(src/'clips',lab/'clips',dirs_exist_ok=True)

original=root/'dist/workbench-live/index-DUS9nhEV.js'
out=root/'dist/workbench-live/index-motion-lab-v1.js'
if not original.exists():
    raise SystemExit('Reapply against the verified predecessor bundle (version 55).')
s=original.read_text()
def once(a,b):
    global s
    if s.count(a)!=1:raise ValueError(f'{s.count(a)} matches: {a}')
    s=s.replace(a,b,1)
s='import "../motion-lab/polygon-clipping.js";\nimport "../motion-lab/svgpath.js";\nimport {makeBackground,generatedRings,cutBackground,contourD,beginZone,zoneContains,maskPolygons,compoundOverlap,BACKGROUND_ID} from "../motion-lab/geometry.js";\nimport {openMotionLibrary,observeOpticalTest} from "../motion-lab/motion-library.js";\n'+s
once('gr=N=>{var le;zr.current=N,(le=Wi.current)==null||le.click()}','gr=N=>{zr.current=N;openMotionLibrary(Wi.current)}')
once('return(te=Mt.current)==null?void 0:te.click()},children:A.jsx(_7','return openMotionLibrary(Mt.current,"image")},children:A.jsx(_7')
once('return(te=At.current)==null?void 0:te.click()},children:"Add GIF"','return openMotionLibrary(At.current)},children:"Add GIF"')
once('return(te=Se.current)==null?void 0:te.click()},children:"Import image sequence"','return openMotionLibrary(Se.current,"image")},children:"Import image sequence"')
once('return(Y=y.current)==null?void 0:Y.click()},children:[A.jsx(_7','return openMotionLibrary(y.current)},children:[A.jsx(_7')
once('return(V=o.current)==null?void 0:V.click()},disabled:c','return openMotionLibrary(o.current)},disabled:c')
once('return(K=V.current)==null?void 0:K.click()},className:"w-full py-2.5 px-4 rounded bg-[#121212]','return openMotionLibrary(V.current,"image")},className:"w-full py-2.5 px-4 rounded bg-[#121212]')
once('return(L=B.current)==null?void 0:L.click()},className:"py-2 px-3 rounded bg-[#121212]','return openMotionLibrary(B.current,"image")},className:"py-2 px-3 rounded bg-[#121212]')
# Publish a rating affordance only after a library source is assigned to an optical zone in 3D.
once('J.useEffect(()=>Ga(null),[Kt]);const Si=', '''J.useEffect(()=>Ga(null),[Kt]);
J.useEffect(()=>{const setting=j[L], source=setting?.sourceId?pt[setting.sourceId]:null;
observeOpticalTest(ze,L,source?.name,setting?.frameCount,setting?.revealDirection?.angle)},[ze,L,j,pt]);
const Si=''')
# Add a non-destructive editor operation. Keep all existing files, transforms and sources.
start='},Mo=(N,le)=>{const re=Q??""'
once(start,'''},addNegative=async()=>{if(addNegative.busy)return;addNegative.busy=true;try{
const ctx=Q,raw=await makeBackground(ctx,Se.widthMm,Se.heightMm,yq);
const built=Sa(raw), all=rf(built.zones,j), bg=all[BACKGROUND_ID], previous=j[BACKGROUND_ID];
all[BACKGROUND_ID]=previous?{...previous,zoneId:BACKGROUND_ID}:{
...bg,zoneName:"Negative Space",frameCount:4,windowWidth:.85,slitPitchMm:4,zOrder:Math.min(0,...Object.values(j).map(s=>s.zOrder||0))-1,
notes:"Document outline minus existing foreground zones. Refresh this zone after editing its foreground."};
K(built.instrumentedSvgContent);Z(raw);T(built.zones);ce(all);se(BACKGROUND_ID);ve("editor");
Lt(previous?"Negative Space refreshed. Its animation was kept.":"Negative Space added as an editable scanimation zone.","success");
}catch(err){Lt(err instanceof Error?err.message:"Could not make the background zone.","error")}finally{addNegative.busy=false}
},Mo=(N,le)=>{const re=Q??""''')
# Add it in Layers directly above the existing sidebar so it works on mobile and desktop.
a='A.jsx('
i=s.index('onOpenColorTracer:')
print('sidebar',s[i-520:i+190],file=sys.stderr)
# Hook multi-ring bounding and Cricut clipping without changing ordinary artwork geometry.
once('if(q.length<3)return;const x=q.map(S=>Im(q5(p,S),e));','''const negative=f.hasAttribute("data-negative-space")?generatedRings(f.getAttribute("d")||"",(x,y)=>Im(q5(p,{x,y}),e)):null;
if((negative?negative.flat().length:q.length)<3)return;const x=negative?negative.flat():q.map(S=>Im(q5(p,S),e));''')
once('i[g]={zoneId:g,polygonMm:x,bboxMm:', 'i[g]={zoneId:g,negativeRings:negative,polygonMm:x,bboxMm:')
once('const Z=E5(G.centerLine,U.polygonMm);w.push(...Z)','const Z=U.negativeRings?cutBackground(G.centerLine,U.negativeRings):E5(G.centerLine,U.polygonMm);w.push(...Z)')
once('K=U.polygonMm.map((G,Z)=>`${Z===0?"M":"L"} ${G.x.toFixed(3)} ${G.y.toFixed(3)}`).join(" ")+" Z";','K=U.negativeRings?contourD(U.negativeRings):U.polygonMm.map((G,Z)=>`${Z===0?"M":"L"} ${G.x.toFixed(3)} ${G.y.toFixed(3)}`).join(" ")+" Z";')
# Compound geometry in texture renderer, hit testing, SVG and PNG output.
once('g.beginPath(),E.polygonMm.forEach((R,b)=>{const y=(R.x-s.artRectMm.x)/s.artRectMm.width*m,C=(R.y-s.artRectMm.y)/s.artRectMm.height*m;b===0?g.moveTo(y,C):g.lineTo(y,C)}),g.closePath(),g.fill();','beginZone(g,E,1,R=>[(R.x-s.artRectMm.x)/s.artRectMm.width*m,(R.y-s.artRectMm.y)/s.artRectMm.height*m]),g.fill("evenodd");')
once('w={...w,polygonMm:w.polygonMm.map($),bboxMm:', 'w={...w,negativeRings:w.negativeRings?.map(r=>r.map($)),polygonMm:w.polygonMm.map($),bboxMm:')
once('if(R.save(),ng(R,w.polygonMm,u),R.clip(),','if(R.save(),beginZone(R,w,u),R.clip("evenodd"),')
once('ng(R,w.polygonMm,u),R.fill();','beginZone(R,w,u),R.fill("evenodd");')
once('R.save(),ng(R,W.polygonMm,c),R.clip(),','R.save(),beginZone(R,W,c),R.clip("evenodd"),')
once('V={...V,polygonMm:V.polygonMm.map(j=>Z(j.x,j.y)),bboxMm:', 'V={...V,negativeRings:V.negativeRings?.map(r=>r.map(j=>Z(j.x,j.y))),polygonMm:V.polygonMm.map(j=>Z(j.x,j.y)),bboxMm:')
once('const k=`zone-clip-${W.id}`;x+=','if(V.negativeRings)ee=`<path d="${contourD(V.negativeRings)}" clip-rule="evenodd" fill-rule="evenodd"/>`;const k=`zone-clip-${W.id}`;x+=')
once('if(m==="slits"&&(i!=null&&i.includes(zd)', '''if(U.negativeRings){
const paths=maskPolygons(U,W.isStatic?null:gd(U.bboxMm,g,W,m==="slits"?"slit":"bar"));
q+=`<g id="negative-space-cut">${paths.map(d=>`<path d="${d}" fill="#000000" fill-rule="evenodd"/>`).join("")}</g>`;
x+=paths.length;continue;
}if(m==="slits"&&(i!=null&&i.includes(zd)''')
once('return cU(Zt,((Ya=zr[kt.id])==null?void 0:Ya.polygonMm)??[])','return zoneContains(Zt,zr[kt.id],cU)')
once('function Wq(t,e,i=1){if(', 'function Wq(t,e,i=1){if(t.negativeRings)return t;if(')
# Saved playable proof, not a replacement app.
once('{id:"bone-current-living",name:"Bone Current: Living Anatomy"}','{id:"bone-current-living",name:"Bone Current: Living Anatomy"},{id:"motion-lab-proof",name:"Motion Lab · Negative Space Proof"}')
once('if(Kt==="bone-current-living")return fetch("./bone-current-living-project.json"', '''if(Kt==="motion-lab-proof")return fetch("./motion-lab-proof-project.json",{cache:"no-cache"}).then(async re=>{if(!re.ok)throw Error("Motion Lab proof couldn’t load.");const Ce=oo(await re.json());if(!Ce.ok||!Ce.project)throw Error(Ce.errors.join("; "));N||(ti(Ce.project),ve("walkaround-3d"))}).catch(re=>{N||_({fileName:"Motion Lab · Negative Space Proof",errors:[String(re)]})}),()=>{N=!0};if(Kt==="bone-current-living")return fetch("./bone-current-living-project.json"''')
once('count:N.id==="first-step"?4:', 'count:N.id==="motion-lab-proof"?9:N.id==="first-step"?4:')
once('thumbnail:N.id==="first-step"||', 'thumbnail:N.id==="motion-lab-proof"?"./motion-lab/clips/wave.png":N.id==="first-step"||')

once('const V=Math.min(W,U);if(V===0||M<4)continue;const S=M/V;if(S<.02)continue;', 'const V=Math.min(W,U),negativeRatio=(q.id===BACKGROUND_ID||x.id===BACKGROUND_ID)?compoundOverlap(o[q.id],o[x.id]):null;if(negativeRatio===null&&(V===0||M<4))continue;const S=negativeRatio??M/V;if(S<.02)continue;')
# Append action to the Start Here section using dedicated prop.
once('onOpenColorTracer:()=>', 'onNegativeSpace:Q?addNegative:void 0,hasNegativeSpace:!!j[BACKGROUND_ID],onOpenColorTracer:()=>')
once('onOpenImageTracer:E,onOpenColorTracer:q,hiddenZoneIds:', 'onOpenImageTracer:E,onOpenColorTracer:q,onNegativeSpace:makeNegative,hasNegativeSpace:isNegative,hiddenZoneIds:')
once('h,p&&A.jsx("button",{type:"button",className:Ou+" "+Pu.cyan,onClick:p,children:"Edit selected boundary"})','''h,makeNegative&&A.jsx("button",{type:"button",className:Ou+" "+Pu.amber,onClick:()=>void makeNegative(),title:"Add a scanimation zone in the sheet area outside all existing outlines",children:isNegative?"Refresh Negative Space":"Add Negative Space"}),p&&A.jsx("button",{type:"button",className:Ou+" "+Pu.cyan,onClick:p,children:"Edit selected boundary"})''')
out.write_text(s)
for page in (root/'dist').rglob('*.html'):
    html=page.read_text()
    if original.name not in html:continue
    href=('./' if page.parent==root/'dist' else '../')+'motion-lab/motion-library.css'
    page.write_text(html.replace(original.name,out.name).replace('</head>',f'<link rel="stylesheet" href="{href}"></head>',1))
# Preserve historical recoverability via the prior verified Site commit, not a second 9.7 MB deploy payload.
original.unlink()
