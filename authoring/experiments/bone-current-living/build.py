import math, re, io, json, base64, subprocess, tempfile
from pathlib import Path
from PIL import Image, ImageFilter, ImageChops, ImageDraw
root=Path(__file__).resolve().parent
p=json.loads((root/'attachment-geometry.json').read_text())
header='<svg xmlns="http://www.w3.org/2000/svg" width="480" height="379" viewBox="100 83 480 379">'
zones=re.findall(r'<(?:ellipse|path)\b[^>]*/>',p['svgContent'])
assert len(zones)==8 and all(f'data-zone-id="zone-{i}"' in a for i,a in enumerate(zones))
def raster(s,ratio):
    with tempfile.TemporaryDirectory() as d:
        a=Path(d)/'v.svg'; b=Path(d)/'v.png';a.write_text(header+s+'</svg>')
        subprocess.run(['inkscape',str(a),f'--export-filename={b}',f'--export-width={480*ratio}'],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        return Image.open(b).convert('RGBA')
def path(d,fill='none',stroke='none',w=1):
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>'
def circ(x,y,r,fill):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}"/>'
def oval(x,y,a,b,fill):
    return f'<ellipse cx="{x}" cy="{y}" rx="{a}" ry="{b}" fill="{fill}"/>'
def group(s,x,y,scale=1,angle=0):
    return f'<g transform="translate({x} {y}) rotate({angle}) scale({scale})">{s}</g>'
white='#f6f3eb'; shadow='#a8aaa6'; bg='#000000'
# Hand-shaped beam and ribs with a clearance margin around whole animation windows.
bones=path('M143 249 Q183 253 232 249 Q303 253 355 244 Q408 239 453 244',stroke=white,w=6)
bones+=path('M149 246 Q133 231 131 210 Q140 198 156 192 M148 255 Q135 268 138 285 Q145 296 159 298',stroke=white,w=4)
bones+=path('M132 210 Q141 239 173 244 M137 280 Q150 260 171 254',stroke=shadow,w=2)
bones+=path('M449 246 Q465 228 491 226 Q523 226 548 248 Q558 256 548 262 L528 269 L548 275 Q548 282 535 287 Q511 309 478 304 Q456 299 450 274 Q450 258 449 246Z',stroke=white,w=6)
bones+=path('M459 248 Q470 256 467 268 Q463 279 470 291 M523 237 Q515 245 515 259 Q515 269 525 273 M480 292 Q505 299 520 285 M532 252 L541 254',stroke=white,w=3.3)
bones+=f'<ellipse cx="494.5" cy="267" rx="23.5" ry="18.4" fill="none" stroke="{white}" stroke-width="3"/>'
for i in range(16):
    x=160+i*18.6;y=250-math.sin(i/15*math.pi/2)*5
    bones+=path(f'M{x-4} {y-3} Q{x} {y-9} {x+4} {y-3} L{x+5} {y+3} Q{x} {y+8} {x-4} {y+3}Z',white)
for d in ['M232 248 Q238 226 251 216 Q293 205 317 195','M251 248 Q222 274 234 307 Q241 334 266 357','M262 249 Q274 255 300 255 Q337 251 360 245','M323 248 Q346 236 377 240 Q417 238 441 247','M350 246 Q370 264 374 297 Q385 316 408 324','M446 246 Q454 273 442 304 Q429 325 415 335','M252 213 Q264 180 293 161 Q335 133 364 136 Q398 129 424 158 Q436 170 444 195','M401 345 Q368 368 322 371 Q281 377 251 356']:
    bones+=path(d,stroke=white,w=3.8)
for i in range(7):
    x=478+i*6;y=306-(i-2)**2*.85
    bones+=path(f'M{x} {y-5} l2 5 -4 0Z',white)
ink=raster(bones,3)
geom=raster(''.join(zones),3).getchannel('A')
clear=geom.filter(ImageFilter.MaxFilter(9))
ink.putalpha(ImageChops.multiply(ink.getchannel('A'),ImageChops.invert(clear)))
assert ImageChops.multiply(ink.getchannel('A'),geom).getbbox() is None
def url(im,fmt='PNG'):
    data=io.BytesIO();im.save(data,fmt,**({'lossless':True,'method':4} if fmt=='WEBP' else {'optimize':True}))
    return 'data:image/'+fmt.lower()+';base64,'+base64.b64encode(data.getvalue()).decode()
ink.save(root/'white-bones.png')
raw=header[:-1]+' data-inthebox-registered-mural="true" data-inthebox-phase-field="bone-current" data-bone-living="true">'
raw+=f'<image data-inthebox-mask-art="true" x="100" y="83" width="480" height="379" pointer-events="none" href="{url(ink)}"/>'+''.join(zones)+'</svg>'
def fish(x,y,L,t,color,phi):
    b=math.sin(t+phi); c=math.sin(t+phi-.9)
    shape=path(f'M-12 0 Q-7 -5 1 -4 Q9 -4 12 -1 Q14 0 12 2 Q7 6 0 4 Q-7 4 -12 0 L{-18-1.8*b} {-5+4*c} Q{-17+b} {3*c} {-18+1.7*b} {5+4*c} Z',color)
    shape+=path(f'M-2 -3 Q-3 {-6+b} -6 {-7+b} Q-1 -8 4 -3Z',color)+path(f'M3 0 Q1 {7+b} -2 {5+b} Q-1 2 3 0Z','#62a6b0')
    shape+=path('M-10 0 Q0 -1 8 0',stroke='#f5ffff',w=.52)+circ(9,-1.2,.9,'#071418')
    return group(shape,x,y,L/32,4*math.sin(t+phi-.35))
def pose(i,t):
    if i==0:
        cx=494.5+5*math.cos(t); cy=267+1.2*math.sin(t)
        return circ(cx,cy,10.0,'#ed8429')+circ(cx,cy,8.2,'#ffe9a3')+circ(cx+4.4*math.sin(t),cy+.6,7.4,'#000000')+circ(cx-6.4,cy-5.9,1.18,'#ffffff')
    if i==3:
        pulse=(.5+.5*math.cos(t))**2
        heart=path('M1 22 C-9 15 -20 7 -20 -3 C-20 -15 -7 -19 0 -9 C7 -21 21 -15 20 -3 C19 7 12 17 1 22Z','#fd294b','#ffe4c3',1.4)
        heart+=path('M-3 -8 Q-7 -17 -6 -22 M1 -8 Q1 -17 7 -21 M-13 -4 Q-8 4 -1 6 Q6 8 10 2 M-1 6 L2 15',stroke='#ffb7a3',w=2)
        return group(heart,411,283,.84+.28*pulse,-13+8*math.sin(t))
    if i==4:
        coords=[(275,280),(289,272),(316,271),(345,267),(356,273),(350,281),(327,284),(305,286),(299,292),(312,300),(333,306),(350,303),(359,294),(353,289),(331,291),(311,280),(288,282)]
        points=[]
        for n,(x,y) in enumerate(coords):
            x0,y0=coords[n-1];points.append(f'Q{x0} {y0} {(x0+x)/2} {(y0+y)/2}')
        a=coords[-1]; b=coords[0]
        d=f'M{(a[0]+b[0])/2} {(a[1]+b[1])/2} '+' '.join(points)+' Z'
        arc=[math.dist(coords[k],coords[(k+1)%len(coords)]) for k in range(len(coords))]
        target=t/(2*math.pi)*sum(arc)
        for k,L in enumerate(arc):
            if target<L: break
            target-=L
        a=coords[k];b=coords[(k+1)%len(coords)];u=target/arc[k]
        x=a[0]+u*(b[0]-a[0]);y=a[1]+u*(b[1]-a[1])
        return path(d,stroke='#563997',w=10)+path(d,stroke='#c4a8ff',w=2.2)+circ(x,y,7.6,'#ffcf52')+circ(x-1.9,y-2,2.5,'#ffffff')
    if i in [6,7]:
        high=i==6; q=math.sin(t-.37)
        y=204 if high else 282
        out=path(f'M139 {y-13} Q167 {y-16} 196 {y-6} L245 {y+16 if high else y-22} Q211 {y+9 if high else y} 157 {y+14}Z','#89ffe5')
        for k in range(5):
            yy=y-10+k*6
            out+=path(f'M151 {yy} Q170 {yy-1} 198 {y+3} L238 {y+(16 if high else -16)}',stroke='#125d60',w=1.6)
        xx=173+19*q; out+=path(f'M{xx-7} {y-26} Q{xx-2} {y} {xx-13} {y+28} L{xx+3} {y+28} Q{xx+12} {y} {xx+7} {y-26} Z',bg)
        return out
    if i==1:
        out=path('M260 193 Q292 160 325 151 Q371 130 403 155 Q430 168 441 196 L420 195 Q371 176 345 188 Q315 198 295 203Z','#00dfef')
        for k in range(7):
            x=275+22*k
            out+=path(f'M{x} {184-29*math.sin(k*.47)} q10 6 26 24',stroke='#b2ffff',w=1.5)
        out+=path(f'M256 184 Q295 {158+4*math.sin(t)} 319 {149+4*math.sin(t+.6)} Q363 {122+7*math.sin(t+1.4)} 401 {147+4*math.sin(t+2.1)} Q433 166 445 187',stroke=bg,w=9)
        return out+fish(386+14*math.sin(t),169+4.5*math.sin(t+.8),44,t,'#ffd852',.4)
    if i==5:
        out=path('M247 295 Q282 318 308 333 Q335 346 396 327 L403 341 Q380 359 340 366 Q271 372 244 340Z','#00c8e7')
        for k in range(7):
            x=253+21*k
            out+=path(f'M{x} 323 q6 18 24 35',stroke='#8df6ff',w=1.5)
        out+=path(f'M240 335 Q259 {354+5*math.sin(t+.9)} 294 {367+4*math.sin(t)} Q336 {379+6*math.sin(t+1.4)} 404 {341+5*math.sin(t+2.4)}',stroke=bg,w=13)
        return out+fish(278+12*math.sin(t),335+5*math.sin(t-.6),40,t,'#ffbd42',.8)+fish(334-10*math.sin(t),349-4*math.sin(t+.9),42,t,'#ff858b',2.3)
    return fish(307+18*math.sin(t),224+4*math.sin(t+.85),50,t,'#ffde45',0)+fish(391+13*math.sin(t-.9),216-4*math.sin(t),56,t,'#84ffe8',2)
names=['Eye · orbiting eclipse','Dorsal · ripple and scout','Upper ribs · swimming companions','Gill chamber · beating heart','Lower ribs · digestive loop','Ventral · ripple and two fish','Upper tail · sweeping vane','Lower tail · sweeping vane']
gifdir=root/'Loops';gifdir.mkdir(exist_ok=True)
p.update(projectName='Bone Current: Living Anatomy',fileName='bone-current-living.svg',svgContent=raw,originalSvgContent=raw,updatedAt='2026-12-18T20:53:00Z',walkaroundStudio=None)
p['frameSources']={};p['printSpec']['paperColor']=bg
overview=Image.new('RGB',(960, (8+1)*166),'black')
d=ImageDraw.Draw(overview)
d.text((16,14),'BONE CURRENT / LIVING ANATOMY     •     SOURCE POSES',fill='white')
for i,(z,name) in enumerate(zip(p['settings'].values(),names)):
    n=z['frameCount']; sid=f'living-{i}'
    mask=raster(zones[i],2).getchannel('A')
    frames=[raster(f'<rect x="100" y="83" width="480" height="379" fill="{bg}"/>'+pose(i, k*math.tau/n),2).convert('RGB') for k in range(n)]
    enc=[]
    aa=Image.new('RGB',frames[0].size,bg)
    bleed=mask.filter(ImageFilter.MaxFilter(37))
    for f in frames:
        # Keep light a little beyond the frame boundary for oblique projection.
        keep=Image.composite(f,aa,bleed)
        enc.append(url(keep,'WEBP'))
    p['frameSources'][sid]=dict(id=sid,name=name,kind='images',width=960,height=758,frames=enc,createdAt=p['updatedAt'])
    z["windowWidth"]=min(z["windowWidth"],.92*z["slitPitchMm"]/n)
    z.update(sourceId=sid,zoneName=name,selectedFrameIndices=list(range(n)),lockToCommonAnchor=True,notes=f'{n} discrete poses. View across its original reveal axis; the last sample cycles into the first.')
    x0,y0,x1,y1=mask.getbbox(); box=(x0-3,y0-3,x1+3,y1+3)
    clips=[Image.composite(f,aa,mask).crop(box) for f in frames]
    # GIF timings are for the standalone source; in the engine movement selects the pose.
    clips[0].save(gifdir/f'{i+1:02d}-{sid}.gif',save_all=True,append_images=clips[1:],duration=100,loop=0,disposal=2,optimize=False)
    y=42+i*166;d.text((16,y),f'{name}   |   {n} poses   |   {z["revealDirection"]["angle"]} deg',fill='white')
    for k,im in enumerate(clips):
        im.thumbnail((112,112));overview.paste(im,(16+k*117,y+23));d.text((16+k*117,y+143),str(k+1),fill='#999999')
p['viewerPaths']=[]
dist=p['printSpec']['calibrationDistanceMm']; gap=p['printSpec']['plateGapMm']
for i,(z,name) in enumerate(zip(p['settings'].values(),names)):
    a=z['revealDirection']; k=z['frameCount']; length=(k-1)*z['slitPitchMm']/k*dist/gap
    p['viewerPaths'].append(dict(id=f'living-inspect-{i}',name=f'{i+1} · {name}',preset='custom',viewingDistanceMm=dist,
      waypoints=[dict(xMm=0,yMm=0),dict(xMm=a['dx']*length,yMm=a['dy']*length)]))
(root/'Bone Current - Living Anatomy.json').write_text(json.dumps(p,separators=(',',':')))
overview.save(root/'Bone Current - Source Poses.png')
import zipfile
with zipfile.ZipFile(root/'Bone Current - Eight Loops.zip','w',zipfile.ZIP_DEFLATED) as zz:
    for file in sorted(gifdir.glob('*.gif')): zz.write(file,file.name)
print('Generated',sum(z['frameCount'] for z in p['settings'].values()),'poses; white/slit overlap: 0')
