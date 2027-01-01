"""Matching artwork and optically sliced concept for The Gallery Wall."""
from pathlib import Path
from math import sin, cos, pi, exp, radians, hypot
from PIL import Image, ImageDraw, ImageFilter
import numpy as np, json, base64, io, os
D=Path(__file__).resolve().parent
DIST=D.parents[2]/'dist'
OUT=DIST/'gallery-wall'
Z=[('Horizon', (67,144,693,425),0,5,10,1.72),
   ('Undertow',(67,460,693,920),12,7,10,1.21),
   ('Afterglow',(67,958,693,1246),-24,5,10,1.75)]
W,H=760,1368
S=1.5
BW,BH=1140,2052
COLD=(71,224,242);HOT=(255,108,164);GOLD=(255,179,93);ICE=(211,228,224)
def lerp(a,b,t): return tuple(round(x+(y-x)*t) for x,y in zip(a,b))
def art(i,p):
 name,(x,y,a,b),angle,count,step,opening=Z[i]
 w,h=round((a-x)*S),round((b-y)*S)
 out=Image.new('RGB',(w,h),(6,9,13));d=ImageDraw.Draw(out)
 def P(pts):return [(round(xx*w),round(yy*h)) for xx,yy in pts]
 def line(f,col,width,n=210):
  coords=P([f(v/(n-1)) for v in range(n)])
  d.line(coords,fill=col,width=width,joint='curve')
 q=abs(p); light=COLD if p<0 else HOT
 if i==0:
  for j in range(11):
   mid=(j-5)*.018
   line(lambda t:(.04+.92*t,.49+mid+(q*.23+.018)*sin(2*pi*(t*.76+.23*p)+j*.12)*sin(pi*t)),
        lerp((25,40,47),lerp(ICE,light,q*.84),.78-abs(j-5)*.079),2 if j!=5 else 4)
  for j in range(13):
   u=.055+.073*j;v=.72+.035*sin(j*1.4)
   d.line(P([(u,v),(u,v+.009+j%3*.004)]),fill=lerp((30,39,44),light,.17+.20*q),width=2)
 elif i==1:
  for j in range(37):
   k=j/36
   line(lambda t:(.06+.88*t+.048*sin(pi*t)*sin(j*.4),
      .51+(k-.5)*(.70+.13*q)+(q*.29+.055)*sin(2*pi*(t*(.72+.25*k)+p*.28)+k*3.3)*sin(pi*t)**.95),
       lerp((12,23,31),lerp(ICE,light,q*.99),.28+.69*sin(pi*k)**.8),2 if j%6 else 3)
  for j in range(23):
   u=(j*.618033+.1)%1;v=(j*.377+.17)%1
   r=2+(j%4==0)*2
   xx,yy=P([(.09+.82*u,.10+.80*v)])[0]
   d.ellipse((xx-r,yy-r,xx+r,yy+r),fill=lerp((21,28,37),GOLD,.32+.55*q))
 else:
  for j in range(17):
   k=j/16
   line(lambda t:(.50+(.19+k*.225)*cos((.05+.90*t)*pi)*(.85+.15*q)+.05*p,
                    .66-(.19+k*.36)*sin((.05+.90*t)*pi)+.044*p*cos(pi*t)),
        lerp((23,28,34),lerp(ICE,GOLD,q),.23+.62*(1-k)),2 if j%4 else 3)
  line(lambda t:(.16+t*.68,.76-.013*sin(pi*t)),lerp((23,30,38),light,.35+q*.35),2)
 return out
def sheet(p,glow=True):
 out=Image.new('RGB',(BW,BH),(7,10,13));d=ImageDraw.Draw(out)
 for i,(_, (x,y,a,b), ang, n, pitch, opening) in enumerate(Z):
  block=art(i,p); region=np.asarray(block).astype(np.float32)
  yy,xx=np.indices((block.height,block.width),dtype=np.float32)
  # Fine horizontal / diagonal modulation suggests the actual slit mask in the studio render.
  wave=((xx*cos(radians(ang))+yy*sin(radians(ang)))/(4.15+i*.35))%1
  weight=.49+.51*(wave<.58)
  region=region*weight[:,:,None]
  block=Image.fromarray(np.uint8(region))
  out.paste(block,(round(x*S),round(y*S)))
  d.rectangle(tuple(round(v*S) for v in (x-2,y-2,a+2,b+2)),outline=(26,33,42),width=2)
  d.line((round(x*S),round((y-11)*S),round((x+55)*S),round((y-11)*S)),
      fill=lerp((40,66,71),COLD if p<0 else GOLD,.40*abs(p)),width=3)
 d.line((100,1925,1040,1925), fill=(33,54,61),width=2)
 for j in range(18):
  x=100+j*55;d.line((x,1937,x,1941+(j%4==0)*6),fill=(59,94,97),width=2)
 return out
def url(img):
 b=io.BytesIO();img.save(b,format='PNG',optimize=True)
 return 'data:image/png;base64,'+base64.b64encode(b.getvalue()).decode()
def project():
 from datetime import datetime,timezone
 now=datetime.now(timezone.utc).isoformat()
 svg=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 1368" data-inthebox-gallery-wall="true">']
 zones=[]; settings={}; sources={}
 for i,(name,(x,y,a,b),angle,n,pitch,opening) in enumerate(Z):
  key='zone-'+str(i);oid=name.lower()
  svg.append(f'<rect data-zone-id="{key}" id="{oid}" x="{x}" y="{y}" width="{a-x}" height="{b-y}" fill="#0a1118"/>')
  zones.append(dict(id=key,tagName='rect',originalId=oid,defaultName=name))
  src='wall-'+oid
  frames=[art(i,2*j/(n-1)-1).resize((626,b-y),Image.Resampling.LANCZOS) for j in range(n)]
  sources[src]=dict(id=src,name=name+' study',kind='images',width=frames[0].width,height=frames[0].height,frames=[url(im) for im in frames],createdAt=now)
  m=n//2
  settings[key]=dict(zoneId=key,tagName='rect',originalId=oid,zoneName=name,frameCount=n,windowWidth=opening,slitPitchMm=pitch,phase=0,revealDirection=dict(angle=angle,dx=cos(radians(angle)),dy=sin(radians(angle))),sourceId=src,selectedFrameIndices=list(range(m,n))+list(range(m)),zOrder=i,lockToCommonAnchor=False,notes='Gallery Wall editable study at 1:2. Full-size render is a presentation concept.')
 svg=''.join(svg)+'</svg>'
 positions=[-960,-480,0,480,960]
 gap=45
 pose=dict(gapMm=gap,shiftXMm=0,shiftYMm=0,tiltXDeg=0,tiltYDeg=0,twistZDeg=0)
 j=dict(schemaVersion='2.0',projectName='The Gallery Wall',fileName='gallery-wall.svg',svgContent=svg,originalSvgContent=svg,updatedAt=now,zones=zones,settings=settings,frameSources=sources,commonAnchor=dict(x=380,y=684),
        printSpec=dict(widthMm=762,heightMm=1371.6,marginMm=0,dpi=72,paperColor='#070a0d',plateGapMm=gap,includeRegistrationMarks=False,calibrationDistanceMm=1800,registerRearArtwork=True,frontSurface=dict(color="#111a23",ink="")),
        gridPose3D=pose,savedGridPoses=[dict(id='gallery-wall-closed',name='Gallery wall · closed',pose=pose)],
        viewerPaths=[dict(id='gallery-wall-walk',name='Cross the gallery',preset='custom',viewingDistanceMm=1800,waypoints=[dict(xMm=x,yMm=0) for x in positions])],
        walkaroundStudio=dict(marks=[dict(id='@home' if x==0 else f'gallery-wall-{i+1}',eye=dict(xMm=x,yMm=0,zMm=1800),target=dict(xMm=0,yMm=0,zMm=0),holdS=0,fovDeg=56) for i,x in enumerate(positions)],ink=[],timing={},printInk=False))
 (DIST/'gallery-wall-project.json').write_text(json.dumps(j,separators=(',',':')))
if __name__=='__main__':
 OUT.mkdir(exist_ok=True)
 dest=Path(os.environ.get('GALLERY_PLATES','/tmp/gallery-wall-plates'));dest.mkdir(exist_ok=True)
 for i,p in enumerate([-1,0,1]): sheet(p).save(dest/f'plate-{i}.png')
 project()
