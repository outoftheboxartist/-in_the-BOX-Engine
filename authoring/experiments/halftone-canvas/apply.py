from pathlib import Path
dist=Path(__file__).resolve().parents[3]/'dist'
p=dist/'workbench-live/index-trace-registered-v1.js'
s=p.read_text()
def one(a,b):
    global s
    assert s.count(a)==1, (a[:100],s.count(a))
    s=s.replace(a,b)
s='import {makeHalftoneProject,nearestHalftone} from "../halftone-studio/project.mjs?v=2";\n'+s
# Only a halftone document receives an opaque printed field and cuts in activated patches.
one('const b=(e==null?void 0:e.includes(zd))||(e==null?void 0:e.includes(\'data-inthebox-otb-fireflies="true"\'))',
    'const hfPlate=!!e?.includes(\'data-inthebox-halftone-zones="true"\'),b=hfPlate||(e==null?void 0:e.includes(zd))||(e==null?void 0:e.includes(\'data-inthebox-otb-fireflies="true"\'))')
one('const M=n[C.id],W=E[C.id];if(!(!M||!W||W.polygonMm.length<3))',
    'const M=n[C.id],W=E[C.id];if(!(!M||!W||W.polygonMm.length<3||hfPlate&&M.isStatic))')
# Add document backed up and editable, keeping the uploader from mutating another project.
one('[Ra,ds]=J.useState("bars"),As=', '[Ra,ds]=J.useState("bars"),[hfGuides,setHfGuides]=J.useState(!0),As=')
one('const Lt=(N,le="success")=>{Ie({text:N,type:le})},[Qa,fr]',
    '''const Lt=(N,le="success")=>{Ie({text:N,type:le})},[Qa,fr]''')
needle='const Dt=()=>({schemaVersion:m3,projectName:e,fileName:n,'
i=s.index(needle)
s=s[:i]+'''async function applyHalftoneCanvas(input){
    const gap=Math.max(1,Math.min(200,Se.plateGapMm||15)),distance=Math.max(gap+100,Se.calibrationDistanceMm||600);
    const fresh=makeHalftoneProject({...input,basePrint:Se,gap,distance});
    const parsed=oo(fresh);
    if(!parsed.ok||!parsed.project)throw new Error("The halftone could not be converted to an editable sheet.");
    if(Q&&(ne.length||$.length||Q.includes('data-inthebox-mask-art='))){
      const old=Dt(),backup={id:"before-halftone-"+crypto.randomUUID(),name:old.projectName+" · before halftone",data:old,count:la(old),thumbnail:""};
      try{await Sh(backup);m(prev=>[backup,...prev])}catch{throw Error("Couldn’t back up the open project. Save JSON before adding the halftone.")}
    }
    pa("local-work");ve("editor");xe("canvas");ae("composer");setHfGuides(!0);ti(parsed.project);
    Lt(fresh.zones.length?"Halftone added. Pick a zone and draw or import its frames.":"Halftone added. Change pitch or contrast to find openings that support two or more frames.");
  }
''' +s[i:]
one('import("../halftone-studio/studio.mjs?v=1").then(N=>N.openHalftoneStudio({widthMm:Se.widthMm,heightMm:Se.heightMm}))',
    'import("../halftone-studio/studio.mjs?v=2").then(N=>N.openHalftoneStudio({widthMm:Se.widthMm,heightMm:Se.heightMm,onAddToCanvas:applyHalftoneCanvas,hasArtwork:!!(ne.length||$.length||Q?.includes(\'data-inthebox-mask-art=\'))}))')
# Show candidate frame counts as a view-only overlay; click still selects with guides off.
one('commonAnchor:p,boundaryHandles:E,dimensionsLabel:q}){var ce;', 'commonAnchor:p,boundaryHandles:E,dimensionsLabel:q,halftoneGuides=!0,toggleHalftoneGuides}){var ce;')
one('function hy({svgContent:t,zones:e,selectedZoneId:i','function hy({svgContent:t,zones:e,selectedZoneId:i')
one('const[K,G]=J.useState("select"),[Z,ee]=J.useState(null);J.useEffect(()=>{t&&!E&&T()},[t])','const[K,G]=J.useState("select"),[Z,ee]=J.useState(null),isHalftone=!!t?.includes(\'data-inthebox-halftone-zones="true"\');J.useEffect(()=>{t&&!E&&T()},[t])')
one('const Be=o[Me.id];if(dl(Me,Be)){Ke.setAttribute("opacity","0.0")',
    '''const Be=o[Me.id];if(isHalftone&&Ke.hasAttribute("data-halftone-zone")){
      Ke.setAttribute("fill-opacity",halftoneGuides?".14":"0");
      Ke.setAttribute("fill",Ke.getAttribute("data-halftone-polarity")==="inverse"?"#ff1689":"#009fae");
      Ke.setAttribute("stroke",halftoneGuides?(Ke.getAttribute("data-halftone-polarity")==="inverse"?"#ff65af":"#00d6df"):"none");
      Ke.setAttribute("stroke-width",Me.id===i?".7":".35");
      Ke.setAttribute("pointer-events","all");return
    }if(dl(Me,Be)){Ke.setAttribute("opacity","0.0")''')
one('Ke.setAttribute("stroke-width",Me.id===i?"3":"1.5")}),!c)return;',
    '''Ke.setAttribute("stroke-width",Me.id===i?"3":"1.5")}),isHalftone){
      if(halftoneGuides){
        const ns="http://www.w3.org/2000/svg",labels=document.createElementNS(ns,"g");
        labels.setAttribute("id","scanimation-live-overlay");labels.setAttribute("pointer-events","none");
        for(const rect of se.querySelectorAll("[data-halftone-zone]")){
          const box=rect.getBBox(),id=rect.getAttribute("data-zone-id"),row=o[id],label=document.createElementNS(ns,"text");
          label.setAttribute("x",String(box.x+box.width*.5));label.setAttribute("y",String(box.y+box.height*.54));
          label.setAttribute("text-anchor","middle");label.setAttribute("font-size",String(Math.min(box.width,box.height)*.28));
          label.setAttribute("font-family","monospace");label.setAttribute("font-weight","800");
          label.setAttribute("fill",rect.getAttribute("data-halftone-polarity")==="inverse"?"#ff99d1":"#aaffff");
          label.setAttribute("stroke","#101018");label.setAttribute("stroke-width",String(Math.min(box.width,box.height)*.024));label.setAttribute("paint-order","stroke");
          label.textContent=(rect.getAttribute("data-halftone-polarity")==="inverse"?"−":"+")+(row?.frameCount||rect.getAttribute("data-halftone-count"))+(row?.sourceId?" •":"");
          labels.append(label)
        }
        se.append(labels)
      }
      return
    }if(!c)return;''')
one('[i,e,o,c,u,m,h,M,U,t,f,g,p]);const z=L=>','[i,e,o,c,u,m,h,M,U,t,f,g,p,isHalftone,halftoneGuides]);const z=L=>')
one('Y&&dl(Y,Ee)?n(null):n(ae)}else n(null)}},$=L=>',
    'Y&&dl(Y,Ee)?n(null):n(ae)}else if(isHalftone){const svg=R.current?.querySelector("svg"),mat=svg?.getScreenCTM();if(svg&&mat){const pt=new DOMPoint(L.clientX,L.clientY).matrixTransform(mat.inverse());n(nearestHalftone(svg,pt.x,pt.y))}else n(null)}else n(null)}},$=L=>')
one('children:"VIEWPORT"}),t&&A.jsxs("span"', 'children:"VIEWPORT"}),isHalftone&&A.jsx("button",{type:"button",className:"box-console-action border px-2 py-1","data-signal":"pink","aria-pressed":halftoneGuides,onClick:toggleHalftoneGuides,children:"Frame-count zones"}),t&&A.jsxs("span"')
one('children:A.jsx(hy,{svgContent:Q,zones:ne,selectedZoneId:L','children:A.jsx(hy,{svgContent:Q,zones:ne,halftoneGuides:hfGuides,toggleHalftoneGuides:()=>setHfGuides(v=>!v),selectedZoneId:L')
one('children:"Frame count first"}),A.jsx("button",{type:"button","data-signal":"pink",className:"box-console-action min-h-9 border px-2",onClick:()=>hi(L)',
    'children:L.startsWith("halftone-")?`${j[L].frameCount} matched slots`:"Frame count first"}),A.jsx("button",{type:"button","data-signal":"pink",className:"box-console-action min-h-9 border px-2",onClick:()=>hi(L)')
# Auto-activate assigned halftone regions. Re-use native frame fitting and selectors.
one('[le.zoneId]:{...le,sourceId:re.id,lockToCommonAnchor:!1,frameTransform:{...dr},selectedFrameIndices:Id(0,re.frames.length-1,le.frameCount,re.frames.length)}',
    '[le.zoneId]:{...le,...le.zoneId.startsWith("halftone-")?{isStatic:!1}:{},sourceId:re.id,lockToCommonAnchor:!1,frameTransform:{...dr},selectedFrameIndices:Id(0,re.frames.length-1,le.frameCount,re.frames.length)}')
one('const tt=GA(Xs(Ye),Math.min(Ye.frameCount,N.frames.length),Ye.windowWidth,"auto");return{...Ce,[le]:{...Ye,...tt,sourceId:N.id,selectedFrameIndices:Id(0,N.frames.length-1,tt.frameCount,N.frames.length)}}',
    'const ht=le.startsWith("halftone-"),tt=ht?{frameCount:Ye.frameCount,isStatic:!1,lockToCommonAnchor:!1,frameTransform:{...dr}}:GA(Xs(Ye),Math.min(Ye.frameCount,N.frames.length),Ye.windowWidth,"auto");return{...Ce,[le]:{...Ye,...tt,sourceId:N.id,selectedFrameIndices:Id(0,N.frames.length-1,tt.frameCount,N.frames.length)}}')
one('fixed top-16 right-4 z-50 max-w-md shadow-2xl','pointer-events-none fixed top-16 right-4 z-50 max-w-md shadow-2xl')
p.write_text(s)
for page in dist.glob('*.html'):
    page.write_text(page.read_text().replace('index-trace-registered-v1.js?v=halftone1','index-trace-registered-v1.js?v=halftone2'))
