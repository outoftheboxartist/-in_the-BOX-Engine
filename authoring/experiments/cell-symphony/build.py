import json, math, io, base64
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
from svgpathtools import parse_path
root=Path(__file__).resolve().parents[3]
src=root/'dist/halftone-studio/cell-symphony.png'
meta=json.loads(Path(__file__).with_name('Cell-Symphony-Regions.json').read_text())
W,H=203.2,254.0; width,height=640,800; dist,gap=600,47.625
art=Image.open(src).convert('RGB').resize((width,height),Image.Resampling.LANCZOS)
def url(im):
 b=io.BytesIO();im.save(b,'WEBP',quality=88,method=4);return 'data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
front=url(art)
# Regions are sampled as closed polygons using original designed boundaries.
# No two nested / overlapping channels are activated together.
ids=['nucleolus','golgi-1','golgi-2','golgi-3','golgi-4','mitochondrion-main','peroxisome','reticulum-1','reticulum-2','reticulum-3','lysosome','mitochondrion-secondary','vesicle-1','vesicle-3','vesicle-5','vesicle-4']
regions=[r for r in meta['regions'] if r['id'] in ids]
def geometry(path):
 rings=[]
 for sub in parse_path(path).continuous_subpaths():
  pts=[]
  for seg in sub:
   n=max(2,int(seg.length(error=.1)/5))
   pts.extend(seg.point(i/n) for i in range(n))
  rings.append(pts)
 return rings
def dpath(rings):
 return ' '.join(' '.join(('M' if i==0 else 'L')+' '+str(round(p.real*W/1000,4))+' '+str(round(p.imag*H/1250,4)) for i,p in enumerate(r))+' Z' for r in rings)
def mask_for(rings):
 m=Image.new('L',(width,height))
 for ring in rings:
  d=ImageDraw.Draw(m);d.polygon([(p.real*width/1000,p.imag*height/1250) for p in ring],fill=255)
 return m
def layer_frame(r,n,k,rings):
 mask=mask_for(rings);x0,y0,x1,y1=mask.getbbox();cx,cy=(x0+x1)/2,(y0+y1)/2;rw,rh=x1-x0,y1-y0
 t=math.tau*k/n; id=r['id']; bg=(6,8,13)
 # Entire region moves underneath its window; perimeter remains registered.
 live=art.copy();d=ImageDraw.Draw(live)
 radius=max(4,min(rw,rh)*.16)
 if id=='nucleolus':
  # A bright orbiting nucleus, breathing / dark eclipse, loop with 4 phases.
  d.ellipse((x0-4,y0-4,x1+4,y1+4),fill='#7b153d')
  rad=min(rw,rh)*(.29+.1*math.cos(t));d.ellipse((cx-rad,cy-rad,cx+rad,cy+rad),fill='#ffca58')
  rad2=rad*.67;ox=rad*.7*math.cos(t);oy=rad*.35*math.sin(t);d.ellipse((cx+ox-rad2,cy+oy-rad2,cx+ox+rad2,cy+oy+rad2),fill='#181227')
 elif id.startswith('golgi') or id.startswith('reticulum'):
  # A flowing light stream that changes phase along each curved organelle.
  for x in range(x0-16,x1+16, max(12,int(rw/5))):
   y=cy+rh*.32*math.sin((x-x0)/max(1,rw)*math.tau+t)
   d.ellipse((x-radius,y-radius,x+radius,y+radius),fill=['#fffac8','#3ff9e9','#f85ca4'][k%3])
 elif id.startswith('mitochondrion'):
  # Fast rhythmic bright current travels down internal folds.
  for j in range(4):
   x=x0+(j+.5)*rw/4; y=cy+rh*.24*math.sin(t+j*1.4)
   d.ellipse((x-radius*1.15,y-radius*1.15,x+radius*1.15,y+radius*1.15),fill='#fcffb5' if (j+k)%3 else '#ff4e96')
 elif id=='lysosome' or id=='peroxisome':
  a=min(rw,rh)*(.2+.13*math.sin(t));d.ellipse((cx-a,cy-a,cx+a,cy+a),fill='#dbff78' if k%2 else '#1cfbf2')
  x=cx+rw*.25*math.cos(t);y=cy+rh*.2*math.sin(t);d.ellipse((x-radius,y-radius,x+radius,y+radius),fill='#ffca6c')
 else:
  # Tiny vesicles switch state on different diagonals, away from static outer skin.
  if k%3==1:d.ellipse((x0-3,y0-3,x1+3,y1+3),fill='#04060b')
  elif k%3==2:d.ellipse((x0-3,y0-3,x1+3,y1+3),fill='#adfaff')
  else:d.ellipse((cx-radius,cy-radius,cx+radius,cy+radius),fill='#ffffff')
 # modest bleed supports oblique view. Keep unrelated channels empty.
 clip=mask.filter(ImageFilter.MaxFilter(15))
 return url(Image.composite(live,Image.new('RGB',art.size,bg),clip))
xml=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="100%" height="100%" data-editor-layout="sheet" data-inthebox-photo-mask="true">',f'<image data-editor-rear-art="true" display="none" href="{front}" x="0" y="0" width="{W}" height="{H}" pointer-events="none" preserveAspectRatio="none"/>',f'<image data-inthebox-mask-art="true" href="{front}" x="0" y="0" width="{W}" height="{H}" pointer-events="none" preserveAspectRatio="none"/>']
zones=[];settings={};sources={};paths=[]
for i,r in enumerate(regions):
 rid=r['id'];rings=geometry(r['path']);d=dpath(rings);name=r['name'];angle=r['revealDirection'];a=math.radians(angle);n=r['frameCount'];p=r['slitPitchMm'];opening=min(r['windowWidthMm'],p/n-.07);sid='cell-'+rid
 xml.append(f'<path id="{rid}" data-zone-id="{rid}" data-trace-outline="true" fill="#141419" fill-opacity="0" fill-rule="evenodd" clip-rule="evenodd" pointer-events="all" d="{d}"/>')
 zones.append(dict(id=rid,originalId=rid,tagName='path',defaultName=name))
 settings[rid]=dict(zoneId=rid,originalId=rid,tagName='path',zoneName=name,frameCount=n,windowWidth=opening,slitPitchMm=p,revealDirection=dict(angle=angle,dx=math.cos(a),dy=math.sin(a)),phase=0,zOrder=i,isStatic=False,sourceId=sid,selectedFrameIndices=list(range(n)),lockToCommonAnchor=True,frameTransform=dict(offsetXMm=0,offsetYMm=0,scale=1,rotationDeg=0,opacity=1),notes=r['motion']+'; independent view phase (not timer playback).')
 sources[sid]=dict(id=sid,name=name,kind='images',width=width,height=height,frames=[layer_frame(r,n,k,rings) for k in range(n)],createdAt='2026-12-23T01:38:00Z')
 length=p*dist/gap
 paths.append(dict(id='cell-walk-'+rid,name=name+' · one cycle',preset='custom',viewingDistanceMm=dist,waypoints=[dict(xMm=0,yMm=0),dict(xMm=math.cos(a)*length,yMm=math.sin(a)*length)]))
xml.append('</svg>');raw=''.join(xml)
paths.insert(0,dict(id='cell-orbit',name='Cell symphony · elliptical walk',preset='custom',viewingDistanceMm=dist,waypoints=[dict(xMm=70*math.cos(t),yMm=46*math.sin(t)) for t in [q*math.tau/20 for q in range(21)]]))
proj=dict(schemaVersion='2.0',projectName='Cell Symphony',fileName='cell-symphony.svg',svgContent=raw,originalSvgContent=raw,zones=zones,settings=settings,frameSources=sources,commonAnchor=dict(x=W/2,y=H/2),updatedAt='2026-12-23T01:38:00Z',printSpec=dict(widthMm=W,heightMm=H,marginMm=0,paperColor='#08090c',plateGapMm=gap,calibrationDistanceMm=dist,registerRearArtwork=True),gridPose3D=dict(gapMm=gap,shiftXMm=0,shiftYMm=0,tiltXDeg=0,tiltYDeg=0,twistZDeg=0),viewerPaths=paths)
out=root/'dist/cell-symphony-project.json';out.write_text(json.dumps(proj,separators=(',',':')))
art.thumbnail((360,450));art.save(root/'dist/cell-symphony-thumb.webp',quality=90)
print(len(zones),'independent zones',sum(z['frameCount'] for z in settings.values()),'poses',out.stat().st_size,'bytes')
