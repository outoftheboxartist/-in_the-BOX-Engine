from pathlib import Path
from PIL import Image, ImageDraw
from io import BytesIO
from base64 import b64encode
import copy, json, math
root=Path(__file__).resolve().parents[3]
dist=root/'dist'
p=json.loads((dist/'split-smile-neon-project.json').read_text())
W,H=241.3,190.5
w,h=1448,1143
def render(style,axis,k):
    im=Image.new('RGBA',(w,h))
    if not k:return im
    d=ImageDraw.Draw(im)
    def point(x,y):return ((x-(1.8*k if axis=='x' else 0))*w/W,(y-(1.8*k if axis=='y' else 0))*h/H)
    def line(pts,c,s):d.line([point(*xy) for xy in pts],fill=c,width=round(s*w/W),joint='curve')
    def dot(x,y,r,c):d.ellipse([point(x-r,y-r),point(x+r,y+r)],fill=c)
    def poly(pts,c):d.polygon([point(*xy) for xy in pts],fill=c)
    t=1 if k==1 else 0
    if style=='tide':
        cols=['#b6fff6','#2af3e6','#a66fff'] if t else ['#fff4ff','#fa65ff','#8256ff']
        if axis=='x':
            for side in (-1,1):
                for j,c in enumerate(cols[::-1]):
                    pts=[(120.65+side*(70+(12+4*t+j*2)*math.sin(y/22+1.1*t+j*.64)),y) for y in range(55,153)]
                    line(pts,c,7-j*1.1)
                dot(120.65+side*(79+26*t),105+19*t,5,cols[0])
        else:
            for side in (-1,1):
                for j,c in enumerate(cols[::-1]):
                    pts=[(x,95.25+side*(60+(11+4*t+j*1.5)*math.sin(x/26+1.25*t+j*.51))) for x in range(21,221)]
                    line(pts,c,7-j)
    else:
        c='#ffeb28' if t else '#ff69b8'
        hi='#fff7c0' if t else '#ffe2f1'
        if axis=='x':
            for side in (-1,1):
                cx=120.65+side*(91 if t else 65)
                cy=101 if t else 113
                sx=14 if t else 10;sy=8 if t else 14
                poly([(cx+side*sx,cy),(cx-side*sx,cy-sy),(cx-side*sx+side*6,cy),(cx-side*sx,cy+sy)],c)
                dot(cx+side*(16 if t else 10),cy,3.2,hi)
                line([(cx-side*(23 if t else 12),cy-16),(cx-side*12,cy-16)],hi,2)
        else:
            for i,x in enumerate([40,67,94,121,148,175,202]):
                for side in (-1,1):
                    y=95.25+side*((77 if i%2==0 else 58) if t else (57 if i%2==0 else 72))
                    rx=8 if t else 12; ry=11 if t else 5
                    poly([(x-rx,y-ry),(x+rx,y-ry),(x+rx,y+ry),(x-rx,y+ry)],c)
                    dot(x,y,3.6,hi)
    return im
def png(im):
    b=BytesIO();im.save(b,format='PNG',optimize=True);return 'data:image/png;base64,'+b64encode(b.getvalue()).decode()
for style,title,word1,word2 in [('tide','Split Smile · Liquid Tide','Tide opens','Tide curls'),('spring','Split Smile · Spring Snap','Kick out','Rebound')]:
    q=copy.deepcopy(p)
    q['projectName']=title;q['fileName']='split-smile-'+style+'.svg'
    for axis in ('x','y'):
        src=q['frameSources']['neon-'+axis]
        src['name']=title+' · '+axis.upper()+' · 3 poses'
        src['frames']=[png(render(style,axis,k)) for k in (0,1,-1)]
    for path,label in zip(q['viewerPaths'],[f'Left · {word2}',f'Right · {word1}',f'Up · {word2}',f'Down · {word1}', 'Diagonal · Crossfade']):
        path['name']=label
    assert all(q[key]==p[key] for key in ['svgContent','originalSvgContent','zones','settings','printSpec','gridPose3D','commonAnchor','savedGridPoses'])
    slug='split-smile-'+style
    (dist/(slug+'-project.json')).write_text(json.dumps(q,separators=(',',':')))
    (dist/(slug+'.html')).write_text((dist/'split-smile-neon.html').read_text().replace('content="split-smile-neon"','content="'+slug+'"'))
