"""Build the editable project from the engine's saved square sheet and original face ink."""
from pathlib import Path
from PIL import Image, ImageDraw
from io import BytesIO
from base64 import b64encode
import datetime,json,math,re,sys
root=Path(__file__).resolve().parents[4]
src=root/'inthebox-work'
dist=root/'swivel/dist'
out=dist/'split-smile-neon-project.json'
p=json.loads((dist/'all-black-154-squares-project.json').read_text())
name='Split Smile: Neon Afterimage'
W,H,G,D=241.3,190.5,47.625,600
Q=6
pitch=5.4
step=pitch/3
stamp=datetime.datetime.now(datetime.timezone.utc).isoformat()
def canvas():return Image.new('RGBA',(round(W*Q),round(H*Q)))
def data(im):
 b=BytesIO();im.save(b,'PNG',optimize=True);return 'data:image/png;base64,'+b64encode(b.getvalue()).decode()
assets=src/'src/assets/split-smile'
face=Image.open(assets/'exact-blue-ink.png').convert('RGBA').resize(canvas().size,Image.Resampling.LANCZOS)
signature=Image.open(assets/'front-signature.png').convert('RGBA').resize(canvas().size,Image.Resampling.LANCZOS)
top=Image.new('RGBA',canvas().size,'#101319')
a=ImageDraw.Draw(top);a.rectangle((2*Q,2*Q,(W-2)*Q,(H-2)*Q),outline='#343c49',width=3)
a.rectangle((4*Q,4*Q,(W-4)*Q,(H-4)*Q),outline='#222a36',width=2)
for x in (7,W-7):
 for y in (7,H-7):
  a.line((Q*(x-2),Q*y,Q*(x+2),Q*y),fill='#596373',width=3)
  a.line((Q*x,Q*(y-2),Q*x,Q*(y+2)),fill='#596373',width=3)
top.alpha_composite(face);top.alpha_composite(signature)
top_data=data(top);face_data=data(face)
def sheet(s):
 s=s.replace('241.3,190.5,31.75,11,14,1.5','241.3,190.5,47.625,11,14,1.5')
 s=s.replace('data-inthebox-plain-gallery="true" ','')
 head=s.index('>')+1
 return s[:head]+f'<image data-inthebox-mask-art="true" href="{top_data}" width="{W}" height="{H}"/><image data-inthebox-rear-ink="true" href="{face_data}" width="{W}" height="{H}" display="none"/>'+s[head:]
def paint(axis,k):
 im=canvas()
 if not k:return im
 d=ImageDraw.Draw(im)
 dx=-step*(k/2) if axis=='x' else 0;dy=-step*(k/2) if axis=='y' else 0
 def pt(x,y):return ((x+dx)*Q,(y+dy)*Q)
 def line(points,color,width):d.line([pt(*v) for v in points],fill=color,width=round(width*Q),joint='curve')
 def poly(points,color):d.polygon([pt(*v) for v in points],fill=color)
 def dot(x,y,r,c):d.ellipse([pt(x-r,y-r),pt(x+r,y+r)],fill=c)
 full=abs(k)==2
 if axis=='x' and k<0: # fuchsia lightning on the left
  x=0 if full else 5
  poly([(43+x,57),(17+x,98),(33+x,98),(20+x,136 if full else 121),(55+x,89),(38+x,89)],'#f9008c')
  poly([(37+x,79),(27+x,94),(39+x,94),(32+x,109),(46+x,92),(35+x,92)],'#ffc4f1')
  if full:
   line([(13,106),(9,117),(9,131)],'#922bff',4)
   dot(47,106,3.4,'#ff6deb');dot(56,111,2.7,'#ff6deb')
 elif axis=='x': # amber machine eye on the right
  z=0 if full else 5
  poly([(175,95),(191,81+z),(211,81+z),(229,95),(211,111-z),(190,111-z)],'#ed7c15')
  poly([(181,95),(194,86+z),(208,86+z),(222,95),(207,106-z),(194,106-z)],'#ffc943')
  dot(202,95,7 if full else 4.5,'#352010');dot(202,95,3,'#fff5b4')
  if full:
   line([(196,117),(196,128),(213,128),(220,135)],'#ff9127',5);dot(224,139,3.5,'#ffcb60')
   line([(207,76),(207,65),(222,65),(230,57)],'#ff9127',5)
 elif k<0: # violet/cyan waveform overhead
  a=18 if full else 10
  points=[(49,29),(74,29),(87,29-a*.6),(101,29+a*.5),(116,29-a),(137,29+a*.66),(151,29-a*.43),(166,29),(192,29)]
  line(points,'#8b2bff',9);line(points,'#e0bcff',4)
  if full:dot(38,29,3.8,'#56ebff');dot(204,29,3.8,'#56ebff')
 else: # acid-lime scan bars below the mouth
  for i,l in enumerate([11,19,32,44,29,21,12]):
   x=77+i*13
   line([(x,178),(x,179-l*(.53 if full else .34))],'#baff28' if i%2 else '#24e6a1',7)
  if full:line([(70,181),(162,181)],'#77fc53',3)
 return im
p.update(projectName=name,fileName='split-smile-neon.svg',updatedAt=stamp,
 originalSvgContent=sheet(p['originalSvgContent']),svgContent=sheet(p['svgContent']))
p['frameSources']={}
for axis in ['x','y']:
 id='neon-'+axis
 p['frameSources'][id]=dict(id=id,name={'x':'Side reveals · 3 poses','y':'Vertical reveals · 3 poses'}[axis],kind='procedural',width=top.width,height=top.height,createdAt=stamp,frames=[data(paint(axis,k)) for k in [0,2,-2]])
for id,s in p['settings'].items():
 r,c=map(int,id.split('-')[1:])
 axis='y' if r<=3 or r>=10 else 'x'
 if (axis=='x' and 5<=c<=10) or (axis=='y' and r>=10 and c>=11):
  s.update(notes='Original cyan face and white OTB; no neon beneath this window.')
  continue
 s.update(frameCount=3,windowWidth=1.55,slitPitchMm=pitch,phase=0,revealDirection=dict(angle=0 if axis=='x' else 90,dx=int(axis=='x'),dy=int(axis=='y')),sourceId='neon-'+axis,selectedFrameIndices=[0,1,2],notes='Black at Home; a differently colored graphic is interlaced into either side of this axis.')
# Leave the quiet cells' original mixed directions intact.
blank=json.loads((dist/'all-black-154-squares-project.json').read_text())['frameSources']['square-signals']
p['frameSources']['square-signals']=blank
p['printSpec'].update(plateGapMm=G,registerRearArtwork=True,calibrationDistanceMm=D,paperColor='#030408')
for pose in [p['gridPose3D']]+[x['pose'] for x in p['savedGridPoses']]:pose['gapMm']=G
def point(x,y):return dict(xMm=x,yMm=y)
v=step*D/G
p['viewerPaths']=[dict(id=id,name=label,preset='custom',viewingDistanceMm=D,waypoints=[point(0,0),point(x,y)]) for id,label,x,y in [
 ('west','Left · Magenta strike',-v,0),('east','Right · Amber eye',v,0),('up','Up · Violet frequency',0,-v),('down','Down · Acid spectrum',0,v),('diagonal','Up-right · Two signals',v,-v)]]
# Saved marks use the walkaround's world-space y-up coordinates.
for i,(label,x,y) in enumerate([(q['name'],q['waypoints'][1]['xMm'],q['waypoints'][1]['yMm']) for q in p['viewerPaths'][:4]],1):
 p['walkaroundStudio']['marks'].append(dict(id='neon-mark-'+str(i),eye=dict(xMm=x,yMm=-y,zMm=D),target=dict(xMm=0,yMm=0,zMm=0),holdS=.45))
out.write_text(json.dumps(p,separators=(',',':')))
thumb=top.copy();thumb.thumbnail((240,190));thumb.convert('RGB').save(src/'src/assets/project-thumbs/split-smile-neon.webp',quality=91)
print(out,out.stat().st_size)
