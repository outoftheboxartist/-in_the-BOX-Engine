from pathlib import Path
from PIL import Image, ImageDraw
from io import BytesIO
from base64 import b64encode
from collections import Counter
import json, math, re
root=Path(__file__).resolve().parents[3]
dist=root/'dist'
p=json.loads((dist/'split-smile-neon-project.json').read_text())
W,H=241.3,190.5
G,D=47.625,600
w,h=1208,954
settings=p['settings']
geometries={k:{a:v for a,v in s.items() if a not in ('sourceId','selectedFrameIndices','notes')} for k,s in settings.items()}
# Strip the two artwork images only; the SVG geometry is untouched.
for key in ('svgContent','originalSvgContent'):
    before=p[key]
    p[key],n=re.subn(r'<image data-inthebox-(?:mask-art|rear-ink)="true"[^>]*?/>','',before)
    assert n==2
p['projectName']='Blackout Bloom'
p['fileName']='blackout-bloom.svg'
p['printSpec']['paperColor']='#000000'
p['walkaroundStudio']['ink']=[]
def frame(k):
    im=Image.new('RGB',(w,h),'#000000')
    if k==0:return im
    d=ImageDraw.Draw(im)
    def xy(x,y):return(x*w/W,y*h/H)
    def line(pts,c,t):d.line([xy(*v) for v in pts],fill=c,width=round(t*w/W),joint='curve')
    def dot(x,y,r,c):d.ellipse([xy(x-r,y-r),xy(x+r,y+r)],fill=c)
    cx,cy=W/2,H/2
    col=[None,('#04ede4','#bafff5','#7537df','#218687'),('#ff5baf','#ffd1e9','#a533fa','#962263'),('#ffbd1b','#fff6be','#ff6269','#98452b')][k]
    # Three expanding/curling poses of the same spiral: a clean center, broad ribbons and spring pulses.
    phase=[0,.05,.47,.83][k]
    for arm in range(4):
        ang=arm*math.pi/2
        pts=[]
        for i in range(171):
            t=i/170
            a=ang+phase+2.8*t
            r=6+117*t
            pts.append((cx+1.14*r*math.cos(a),cy+.91*r*math.sin(a)))
        line(pts,col[3],13)
        line(pts,col[0] if arm%2==0 else col[2],8)
        line(pts,col[1],2)
        for t in (.36,.62,.87):
            j=min(170,round((t+.029*(k-1))*170))
            x,y=pts[j];dot(x,y,4.2,col[1]);dot(x,y,1.45,'#ffffff')
    # Two split, rounded spring marks cross the middle and rebound away from the core.
    sep=(17,23,29)[k-1]
    for sign in (-1,1):
        pts=[(cx+sign*(sep+x),cy+sign*6+y) for x,y in [(0,0),(7,-7),(15,7),(22,-7),(29,0)]]
        line(pts,col[3],10);line(pts,col[1],4.2)
    dot(cx,cy,6.7,col[0]);dot(cx,cy,3,'#ffffff')
    return im
def data(im):
    b=BytesIO();im.save(b,format='PNG',optimize=True);return 'data:image/png;base64,'+b64encode(b.getvalue()).decode()
p['frameSources']={'blackout-poses':dict(id='blackout-poses',name='Blackout Bloom · rear poses',kind='procedural',width=w,height=h,createdAt=p['updatedAt'],frames=[data(frame(k)) for k in range(4)])}
def phase_at(s,x,y):
    a=math.radians(s['revealDirection']['angle']);n=s['frameCount']
    return (x*math.cos(a)+y*math.sin(a))*(G/D)*n/s['slitPitchMm']
def score(x,y):
    return sum(1 if round((q:=phase_at(s,x,y)))%s['frameCount'] and abs(q-round(q))<=.31 else 0 for s in settings.values())
x,y=max(((x,y) for x in range(17,34) for y in range(17,34)),key=lambda v:(score(*v),-sum(abs(a-23) for a in v)))
for s in settings.values():
    n=s['frameCount']
    k=round(phase_at(s,x,y))%n
    order=[0]+list(range(1,n))
    if k>1:order[1],order[k]=order[k],order[1]
    s.update(sourceId='blackout-poses',selectedFrameIndices=order,notes='Pose 0 is black; all remaining poses reveal rear art only.')
    assert len(order)==n and order[0]==0
assert geometries=={k:{a:v for a,v in s.items() if a not in ('sourceId','selectedFrameIndices','notes')} for k,s in settings.items()}
def point(x,y):return dict(xMm=x,yMm=y)
marks=[(x,y),(-x,-y),(22.677,0),(0,-22.677)]
p['viewerPaths']=[dict(id='bloom-'+str(i),name=name,preset='custom',viewingDistanceMm=D,
    waypoints=[point(0,0),point(a,b),point(0,0)]) for i,(name,(a,b)) in enumerate(zip(
    ['Diagonal · Full bloom','Opposite diagonal · Rebound','Right · Side ripple','Up · Rising signal'],marks),1)]
p['walkaroundStudio']['marks']=p['walkaroundStudio']['marks'][:1]+[dict(
    id='blackout-'+str(i),eye=dict(xMm=a,yMm=-b,zMm=D),target=dict(xMm=0,yMm=0,zMm=0),holdS=.45)
    for i,(a,b) in enumerate(marks,1)]
(dist/'blackout-bloom-project.json').write_text(json.dumps(p,separators=(',',':')))
(dist/'blackout-bloom.html').write_text((dist/'split-smile-neon.html').read_text().replace('content="split-smile-neon"','content="blackout-bloom"'))
print('Zones',len(settings),'counts',Counter(s['frameCount'] for s in settings.values()),'peak',x,y,score(x,y))
