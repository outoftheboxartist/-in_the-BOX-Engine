"""Build editable, parallax-driven animation using the existing photo-mask engine.
Source image and region outlines are original artwork. No timer or baked video.
Acrylic/print suitability has not been physically verified.
"""
import json, math, io, base64, argparse, re
from pathlib import Path
from datetime import datetime,timezone
import numpy as np
from PIL import Image,ImageDraw,ImageFilter,ImageChops
from svgpathtools import parse_path
here=Path(__file__).resolve().parent
root=here.parents[2]
parser=argparse.ArgumentParser();parser.add_argument('--art',default=str(here/'Artwork.png'));parser.add_argument('--regions',default=str(here/'Regions.json'));args=parser.parse_args()
meta=json.loads(Path(args.regions).read_text())
regions=meta['regions'] if isinstance(meta,dict) else meta
# Physical box front, preserving a true circle in the 7.5 x 9.5 in portrait sheet.
W,H=190.5,241.3; square=750; width=square;height=round(square*H/W);yoff=(height-square)//2;offset=(H-W)/2
dist,gap=600,47.625;stamp=datetime.now(timezone.utc).isoformat()
source=Image.open(args.art).convert('RGB').resize((square,square),Image.Resampling.LANCZOS)
art=Image.new('RGB',(width,height),(3,4,8));art.paste(source,(0,yoff))
image=np.asarray(art,dtype=np.float32)
def url(im,quality=87):
 buf=io.BytesIO();im.save(buf,'WEBP',quality=quality,method=2)
 return 'data:image/webp;base64,'+base64.b64encode(buf.getvalue()).decode()
front=url(art,94)
def geometry(d):
 if re.fullmatch(r'[MLZ0-9. \-]+',d):
  return [[complex(float(x),float(y)) for x,y in re.findall(r'([\-\d.]+)\s+([\-\d.]+)',ring)] for ring in re.findall(r'M([^Z]+)Z',d)]
 rings=[]
 for sub in parse_path(d).continuous_subpaths():
  pts=[]
  for seg in sub:
   n=max(2,min(80,math.ceil(seg.length(error=.3)/5)))
   pts.extend(seg.point(i/n) for i in range(n))
  if len(pts)>=3:rings.append(pts)
 if not rings:raise ValueError('Missing closed paths')
 return rings
def path_mm(rings):
 return ' '.join(' '.join(('M' if i==0 else 'L')+' '+str(round(p.real*W/1000,5))+' '+str(round(offset+p.imag*W/1000,5)) for i,p in enumerate(r))+' Z' for r in rings)
def mask_for(rings):
 m=Image.new('1',(width,height))
 for ring in rings:
  component=Image.new('1',(width,height));ImageDraw.Draw(component).polygon([(p.real*square/1000,p.imag*square/1000+yoff) for p in ring],fill=1)
  m=ImageChops.logical_xor(m,component)
 return m.convert('L')
def sample(sx,sy):
 sx=np.clip(sx,0,width-1.001);sy=np.clip(sy,0,height-1.001);ix=np.floor(sx).astype(int);iy=np.floor(sy).astype(int)
 dx=(sx-ix)[...,None];dy=(sy-iy)[...,None]
 return (image[iy,ix]*(1-dx)+image[iy,ix+1]*dx)*(1-dy)+(image[iy+1,ix]*(1-dx)+image[iy+1,ix+1]*dx)*dy
palette=[(255,146,62),(98,238,255),(238,95,196),(226,251,137),(166,125,255),(255,99,106)]
def pose_frames(r,n,mask,idx):
 # Render one continuous, cyclic source deformation at N distinct phase samples.
 # Every phase begins on the unmodified original at Home, without duplicate endpoints.
 x0,y0,x1,y1=mask.getbbox();cx=(x0+x1)/2;cy=(y0+y1)/2;rw=x1-x0;rh=y1-y0;rad=max(3,min(rw,rh)/2);extent=max(rw,rh)
 bleed=max(15,round(extent*.14));L=max(0,x0-bleed);T=max(0,y0-bleed);R=min(width,x1+bleed);B=min(height,y1+bleed)
 yy,xx=np.mgrid[T:B,L:R].astype(np.float32);dx=xx-cx;dy=yy-cy;nx=dx/max(3,rw/2);ny=dy/max(3,rh/2);rho=np.sqrt(nx*nx+ny*ny);theta=np.arctan2(ny,nx)
 # Soft falloff preserves nearby membrane landmarks. Region itself may contain holes.
 taper=np.exp(-np.maximum(0,rho-0.65)**2*2.1)
 rgb=np.array(palette[idx%len(palette)],dtype=np.float32)
 name=(str(r.get('motion',''))+' '+r.get('name','')).lower()
 role='flash' if n==2 else 'pulse' if 'pulse' in name or 'breath' in name or 'nucleus' in name else 'flow' if 'flow' in name or 'ripple' in name or 'wave' in name or 'membrane' in name else 'orbit' if 'orbit' in name or 'rotate' in name or 'swirl' in name else 'flash' if 'flash' in name or 'blink' in name or 'flicker' in name else 'amoeba' if rad>24 else 'orbit'
 frames=[]
 for k in range(n):
  t=math.tau*k/n;s=math.sin(t);b=1-math.cos(t)
  if k==0:tile=image[T:B,L:R].copy()
  else:
   if role in ('pulse','amoeba'):
    # Amoeboid contraction and release, irregular 3-lobed waves; fluid rather than mechanical scales.
    wave=.11*s+.085*(np.sin(theta*3-t)-np.sin(theta*3)) +.055*b
    xs=xx-dx*wave*taper-rad*.09*s*taper
    ys=yy-dy*wave*taper-rad*.065*b*np.cos(theta)*taper
   elif role=='flow':
    xs=xx-rw*.075*s*taper-rw*.026*(np.sin(ny*3.2-t)-np.sin(ny*3.2))*taper
    ys=yy-rh*.11*(np.sin(nx*4.1-t)-np.sin(nx*4.1))*taper
   elif role=='flash':
    xs=xx-rad*.11*b*taper;ys=yy-rad*.12*s*taper
   else:
    rot=.27*s+.17*b
    xs=cx+(dx*np.cos(rot)+dy*np.sin(rot))-rad*.10*s*taper
    ys=cy+(-dx*np.sin(rot)+dy*np.cos(rot))-rad*.14*b*taper
   tile=sample(xs,ys)
   # A soft internal light follows the cycling texture, not a graphic pasted on top.
   gx=cx+rw*.20*math.sin(t+idx*.7);gy=cy+rh*.21*math.cos(t+idx*.7)
   glow=np.exp(-((xx-gx)**2/(max(3,rw*.23)**2)+(yy-gy)**2/(max(3,rh*.23)**2))*2)*(.45 if role=='flash' else .25)*b
   tile=tile*(1-glow[...,None])+rgb*glow[...,None]
   if role=='flash':tile*=.65+.23*math.cos(t)
   elif role=='pulse':tile*=1+.13*b
  tile=np.uint8(np.clip(tile,0,255))
  im=Image.new('RGB',(width,height),(3,4,8));im.paste(Image.fromarray(tile),(L,T));frames.append(url(im))
 if len(set(frames))!=n:raise RuntimeError(f'Identical cycle poses for {r["id"]}')
 return frames,role
xml=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="100%" height="100%" data-editor-layout="sheet" data-inthebox-photo-mask="true" data-living-circle="true">',f'<image data-editor-rear-art="true" display="none" href="{front}" x="0" y="0" width="{W}" height="{H}" pointer-events="none" preserveAspectRatio="none"/>',f'<image data-inthebox-mask-art="true" href="{front}" x="0" y="0" width="{W}" height="{H}" pointer-events="none" preserveAspectRatio="none"/>']
zones=[];settings={};sources={};paths=[];summary=[]
for i,r in enumerate(regions):
 rid=r['id'];name=r['name'];rings=geometry(r['path']);mask=mask_for(rings)
 if not mask.getbbox():continue
 d=path_mm(rings);angle=float(r['revealDirection'])%360;a=math.radians(angle);n=2 if rid in ('drift-04','Nereid-seed-2') else int(r['frameCount']);p=float(r['slitPitchMm']);opening=min(float(r['windowWidthMm']),p/n-.065);sid='circle-'+rid
 # Need more than two apertures across each zone. Adapt the pitch if micro-zone size is limiting.
 allpts=[v for ring in rings for v in ring];along=[(v.real*math.cos(a)+v.imag*math.sin(a))*W/1000 for v in allpts];span=max(along)-min(along)
 if span/p<3:
  p=max(0.65,span/3)
  n=min(n,max(2,math.floor(p/.4)))
  opening=min(opening,p/n*.82)
 opening=round(opening,3);p=round(p,3)
 if opening<=0 or opening>=p/n:raise RuntimeError('Invalid optical geometry')
 frames,role=pose_frames(r,n,mask,i)
 xml.append(f'<path id="{rid}" data-zone-id="{rid}" data-trace-outline="true" fill="#141419" fill-opacity="0" fill-rule="evenodd" clip-rule="evenodd" pointer-events="all" d="{d}"/>')
 zones.append(dict(id=rid,originalId=rid,tagName='path',defaultName=name))
 settings[rid]=dict(zoneId=rid,originalId=rid,tagName='path',zoneName=name,frameCount=n,windowWidth=opening,slitPitchMm=p,revealDirection=dict(angle=angle,dx=math.cos(a),dy=math.sin(a)),phase=0,zOrder=i,isStatic=False,sourceId=sid,selectedFrameIndices=list(range(n)),lockToCommonAnchor=True,frameTransform=dict(offsetXMm=0,offsetYMm=0,scale=1,rotationDeg=0,opacity=1),notes=f'{role}; {n} cyclic poses, independent view phase. Home source pose preserves original photo. Verify physical calibration before fabrication.')
 sources[sid]=dict(id=sid,name=name,kind='images',width=width,height=height,frames=frames,createdAt=stamp)
 length=p*(dist-gap)/gap
 paths.append(dict(id='circle-walk-'+rid,name=name+' · one optical cycle',preset='custom',viewingDistanceMm=dist,waypoints=[dict(xMm=0,yMm=0),dict(xMm=math.cos(a)*length,yMm=math.sin(a)*length)]))
 summary.append({'zone':name,'frames':n,'pitchMm':p,'openingMm':opening,'revealAngle':angle,'role':role,'periodApproxMm':round(length,1)})
xml.append('</svg>');raw=''.join(xml)
# Start at Home, spiral outward, orbit, then return along the same path.
way=[dict(xMm=0,yMm=0)]
for k in range(1,33):
 t=k/32*math.tau*1.25
 radius=15+65*min(1,k/10)
 way.append(dict(xMm=round(radius*math.cos(t),3),yMm=round(radius*.72*math.sin(t),3)))
way.append(dict(xMm=0,yMm=0))
paths.insert(0,dict(id='living-circle-orbit',name='Home → hidden life → Home',preset='custom',viewingDistanceMm=dist,waypoints=way))
proj=dict(schemaVersion='2.0',projectName='The Living Circle',fileName='living-circle.svg',svgContent=raw,originalSvgContent=raw,zones=zones,settings=settings,frameSources=sources,commonAnchor=dict(x=W/2,y=H/2),updatedAt=stamp,printSpec=dict(widthMm=W,heightMm=H,marginMm=0,paperColor='#030408',plateGapMm=gap,calibrationDistanceMm=dist,registerRearArtwork=True),gridPose3D=dict(gapMm=gap,shiftXMm=0,shiftYMm=0,tiltXDeg=0,tiltYDeg=0,twistZDeg=0),viewerPaths=paths)
out=root/'dist/living-circle-project.json';out.write_text(json.dumps(proj,separators=(',',':')))
thumb=art.copy();thumb.thumbnail((360,450));thumb.save(root/'dist/living-circle-thumb.webp',quality=90)
(here/'motion-report.json').write_text(json.dumps(summary,indent=2))
print(len(zones),'zones',sum(z['frameCount'] for z in settings.values()),'poses',out.stat().st_size,'bytes')
