from pathlib import Path
import json,base64
from datetime import datetime,timezone
from PIL import Image
D=Path(__file__).resolve().parent
OUT=D.parent/'.sites-checkout'/'dist'
now=datetime.now(timezone.utc).isoformat()
def img(p):
 return 'data:image/png;base64,'+base64.b64encode((D/p).read_bytes()).decode()
water=img('front.png')
zone='zone-0'
svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 790" data-inthebox-registered-mural="true" data-inthebox-laptop-frame="true"><image data-inthebox-mask-art="true" x="0" y="0" width="1000" height="790" href="'+water+'"/><path data-zone-id="zone-0" id="waterline-optics" d="M92 177H908V612H92Z" fill="#07090c"/></svg>'
z,gap,step,pitch=600,31.75,.60,5.4
travel=step*z/gap
positions=[-4*travel,-3*travel,-2*travel,-travel,0,travel,2*travel,3*travel,4*travel]
def num(v):return round(v,5)
layout={
 'schemaVersion':'2.0','projectName':'The Waterline','fileName':'the-waterline.svg','svgContent':svg,'originalSvgContent':svg,'updatedAt':now,
 'zones':[{'id':zone,'tagName':'path','originalId':'waterline-optics','defaultName':'The Waterline'}],
 'settings':{zone:{'zoneId':zone,'tagName':'path','originalId':'waterline-optics','zoneName':'The Waterline · nine sightlines','frameCount':9,'windowWidth':.54,'slitPitchMm':pitch,'revealDirection':{'angle':0,'dx':1,'dy':0},'sourceId':'waterline-poses','lockToCommonAnchor':True,'phase':0,'zOrder':0,'selectedFrameIndices':[4,5,6,7,8,0,1,2,3],'notes':'Move sideways: fish on the left, silver line at Home, birds on the right. Each pose center is 11.34 mm apart at the calibrated distance.'}},
 'printSpec':{'widthMm':241.3,'heightMm':190.5,'marginMm':0,'dpi':300,'plateGapMm':gap,'includeRegistrationMarks':False,'paperColor':'#040608','calibrationDistanceMm':z,'registerRearArtwork':True,'frontSurface':{'color':None,'ink':water}},
 'commonAnchor':{'x':500,'y':395},
 'frameSources':{'waterline-poses':{'id':'waterline-poses','name':'Three bodies · nine sightlines','kind':'images','width':1440,'height':1137,'frames':[img(f'pose-{i:02d}.png') for i in range(9)],'createdAt':now}},
 'gridPose3D':{'gapMm':gap,'shiftXMm':0,'shiftYMm':0,'tiltXDeg':0,'tiltYDeg':0,'twistZDeg':0},
 'savedGridPoses':[{'id':'waterline-parallel','name':'Hinged box · closed','pose':{'gapMm':gap,'shiftXMm':0,'shiftYMm':0,'tiltXDeg':0,'tiltYDeg':0,'twistZDeg':0}}],
 'viewerPaths':[{'id':'waterline-walk','name':'Water → air','preset':'custom','viewingDistanceMm':z,'waypoints':[{'xMm':num(x),'yMm':0} for x in positions]}],
 'walkaroundStudio':{'marks':[{'id':'@home' if i==4 else f'waterline-{i+1}','eye':{'xMm':num(x),'yMm':0,'zMm':z},'target':{'xMm':0,'yMm':0,'zMm':0},'holdS':0} for i,x in enumerate(positions)],'ink':[],'timing':{'waterline-walk':{'speed':0.7,'durationS':12}},'printInk':False}
}
(OUT/'the-waterline-project.json').write_text(json.dumps(layout,separators=(',',':')))
html=(OUT/'primary-mirage.html').read_text()
html=html.replace('content="primary-mirage"','content="the-waterline"').replace('<title>In the Box Engine</title>','<title>The Waterline | In the Box Engine</title>').replace('v=basepaint1','v=waterline1')
(OUT/'the-waterline.html').write_text(html)
# Condensed, recognizable Library thumbnail. These are source poses, not fabricated results.
canvas=Image.new('RGB',(660,400),(4,6,8))
for j,idx in enumerate([1,7]):
 im=Image.open(D/f'pose-{idx:02d}.png').convert('RGB').crop((235,260,1195,880)).resize((660,426))
 if j==0:canvas.paste(im.crop((0,213,660,426)),(0,187))
 else:canvas.paste(im.crop((0,0,660,213)),(0,0))
canvas.save(OUT/'the-waterline.webp',quality=90)
code=OUT/'workbench-live'/'index-trace-registered-v1.js'
s=code.read_text()
s=s.replace('const zb={"all-walks":','const zb={"the-waterline":1,"all-walks":',1)
s=s.replace('{id:"primary-mirage",name:"Primary Mirage"}','{id:"primary-mirage",name:"Primary Mirage"},{id:"the-waterline",name:"The Waterline"}',1)
s=s.replace('"blackout-bloom","primary-mirage","all-walks"].includes(Kt)','"blackout-bloom","primary-mirage","all-walks","the-waterline"].includes(Kt)',1)
s=s.replace('thumbnail:N.id==="all-walks"?','thumbnail:N.id==="the-waterline"?"./the-waterline.webp":N.id==="all-walks"?',1)
if s.count('the-waterline')!=5:print('route lookup coverage occurrences',s.count('the-waterline'))
code.write_text(s)
for p in OUT.glob('*.html'):
 t=p.read_text()
 if 'v=basepaint1' in t:p.write_text(t.replace('v=basepaint1','v=waterline1'))
