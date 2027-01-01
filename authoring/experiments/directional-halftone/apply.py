from pathlib import Path
dist=Path(__file__).resolve().parents[3]/'dist'
p=dist/'workbench-live/index-trace-registered-v1.js'
s=p.read_text()
pairs=[
('library:h,onNewDocument:f,onOpenReference:g,onReshape:p','library:h,onNewDocument:f,onOpenReference:g,onOpenHalftone:openHalftone,onReshape:p'),
('" Color select trace"]})]}),makeNegative&&','" Color select trace"]})]}),openHalftone&&A.jsx("button",{type:"button",onClick:openHalftone,className:Ou+" "+Pu.magenta,title:"Turn an image into angled halftone lines and inspect candidate slit widths",children:"Line Halftone"}),makeNegative&&'),
('onNewDocument:un,onOpenReference:','onNewDocument:un,onOpenHalftone:()=>void import("../halftone-studio/studio.mjs?v=1").then(N=>N.openHalftoneStudio({widthMm:Se.widthMm,heightMm:Se.heightMm})).catch(()=>Lt("Couldn’t open Line Halftone. Refresh and try again.","error")),onOpenReference:'),
]
for a,b in pairs:
 assert s.count(a)==1
 s=s.replace(a,b)
p.write_text(s)
for page in dist.glob('*.html'):
 s=page.read_text()
 if 'index-trace-registered-v1.js?v=flow1' in s:page.write_text(s.replace('index-trace-registered-v1.js?v=flow1','index-trace-registered-v1.js?v=halftone1'))
