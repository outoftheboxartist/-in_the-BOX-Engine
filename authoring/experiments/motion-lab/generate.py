from PIL import Image, ImageDraw
from math import *
from pathlib import Path
import sys,json
OUT=Path(sys.argv[1]); OUT.mkdir(parents=True,exist_ok=True)
families={
'Mechanical': [('gear','Gear rotation'),('piston','Piston shuttle'),('ratchet','Indexed ratchet'),('hinge','Hinged flap')],
'Physical': [('bounce','Impact bounce'),('spring','Damped spring'),('pendulum','Pendulum swing'),('orbit','Elliptical orbit'),('squash','Squash and stretch')],
'Fluid': [('wave','Traveling wave'),('ripple','Radial ripples'),('flow','Laminar flow'),('vortex','Vortex'),('droplet','Drop and splash')],
'Organic': [('fish','Fish tail beat'),('wing','Butterfly wingbeat'),('bloom','Flower bloom'),('heartbeat','Heartbeat'),('walk','Walking cycle'),('creep','Inchworm')],
'Graphic': [('square','Tumbling square'),('wipe','Reveal wipe'),('morph','Shape morph'),('stagger','Staggered relay'),('parallax','Layered parallax'),('glitch','Signal breakup'),('flip','Positive / negative flip'),('pulse','Brightness pulse'),('spark','Particle burst'),('route','Circuit trace')]}
gold='#ffb500'; cyan='#00f0ff'; pink='#ff298f'; white='#f3f7ff'; navy='#141625'; off='#000000'
def paint(k,t):
    p=t*tau; s=sin(p); c=cos(p); a=(1-c)/2; im=Image.new('RGB',(192,144),off); d=ImageDraw.Draw(im)
    def dot(x,y,r,f): d.ellipse((x-r,y-r,x+r,y+r),fill=f)
    def oval(x,y,rx,ry,f): d.ellipse((x-rx,y-ry,x+rx,y+ry),fill=f)
    def poly(x,y,r,n,q,f): d.polygon([(x+r*cos(q+i*tau/n),y+r*sin(q+i*tau/n)) for i in range(n)],fill=f)
    def line(pts,f,w=3): d.line(pts,fill=f,width=w,joint='curve')
    def ring(x,y,r,f,w=3): d.ellipse((x-r,y-r,x+r,y+r),outline=f,width=w)
    def box(x,y,w,h,f): d.rectangle((x-w/2,y-h/2,x+w/2,y+h/2),fill=f)
    if k in ('gear','ratchet'):
        q=p if k=='gear' else floor(t*6)*tau/6+0.08*sin(p*6); d.polygon([(96+(39 if i%4<2 else 48)*cos(q+i*tau/48),72+(39 if i%4<2 else 48)*sin(q+i*tau/48)) for i in range(48)],fill=white); dot(96,72,25,off); line([(96,72),(96+42*cos(q),72+42*sin(q))],cyan,5); dot(96,72,6,pink)
    elif k=='piston':
        x=42+105*a; line([(23,72),(170,72)],navy,13); line([(23,72),(x,72)],gold,6); box(x,72,34,35,cyan); box(x-9,72,4,30,white)
    elif k=='hinge':
        q=-1.2+2.4*a; line([(40,72),(146,72)],navy,5); line([(42,72),(42+84*cos(q),72+84*sin(q))],gold,11); dot(42,72,7,white)
    elif k in ('spring','bounce','squash'):
        u=1-abs(2*t-1); y=111-78*(1-(1-u)**2)
        if k=='spring': y=70; x=44+105*a+14*sin(p*4)*a; line([(20+i*(x-20)/24,70+(0 if i in (0,24) else 8*(-1)**i)) for i in range(25)],cyan,3); dot(x,y,15,white)
        else:
            line([(25,126),(167,126)],navy,3); flatten=(1-u)**8
            if k=='bounce': dot(96,y,12,gold)
            else: oval(96,y+5*flatten,14+12*flatten,14-8*flatten,pink)
    elif k=='pendulum':
        q=.97*s; x=96+83*sin(q);y=23+83*cos(q);line([(96,23),(x,y)],white,3);dot(96,23,4,white);dot(x,y,13,gold)
    elif k=='orbit':
        d.ellipse((35,40,157,104),outline=navy,width=2);dot(96,72,13,gold);dot(96+61*c,72+32*s,9,cyan)
    elif k=='wave':
        for lane,f in enumerate((cyan,pink,gold)): line([(x,42+lane*28+12*sin(x*.057-p-lane*.55)) for x in range(14,179)],f,4)
    elif k=='ripple':
        for j,f in enumerate((cyan,white,pink)): ring(96,72,4+54*((t+j/3)%1),f,3)
    elif k=='flow':
        for j in range(19):
            z=(t+j/19)%1; x=9+174*z; y=38+(j%4)*23+11*sin(6*z);oval(x,y,5+9*sin(pi*z),3,[cyan,gold,pink,white][j%4])
    elif k=='vortex':
        for i in range(4): line([(96+r*cos(r*.075+p+i*tau/4),72+r*sin(r*.075+p+i*tau/4)) for r in range(6,58,2)],[cyan,pink,gold,white][i],4)
    elif k=='droplet':
        line([(32,115),(160,115)],navy,3)
        if t<.52: oval(96,22+88*(t/.52)**2,7,11,cyan)
        else:
            u=(t-.52)/.48; oval(96,113,7+49*u,4,cyan)
            for i in range(5): dot(96+(i-2)*28*u,111-32*sin(pi*u)*(1-.1*abs(i-2)),4,white)
    elif k=='fish':
        x=94+9*s;y=72+6*sin(p+.7);d.polygon([(x-26,y),(x-65,y-22+16*s),(x-59,y+21+16*s)],fill=cyan);oval(x,y,39,18,cyan);dot(x+24,y-4,4,off)
    elif k=='wing':
        w=12+38*a
        for j in (-1,1):
            d.polygon([(96,77),(96+j*w,33),(96+j*(w+9),48),(96+j*(w*.72),74),(96+j*w*.83,101),(96+j*w*.40,109)],fill=pink if j<0 else cyan)
        oval(96,74,5,25,white)
    elif k=='bloom':
        for i in range(7):
            q=i*tau/7+p/8; dot(96+(8+29*a)*cos(q),67+(8+29*a)*sin(q),9+6*a,pink)
        line([(96,76),(96-7*s,124)],cyan,5);dot(96,67,13,gold)
    elif k=='heartbeat':
        z=1+.21*max(0,cos(p))**6+.10*max(0,cos(p-1.15))**10
        d.polygon([(96+2.6*z*16*sin(u)**3,69-2.6*z*(13*cos(u)-5*cos(2*u)-2*cos(3*u)-cos(4*u))) for u in [i*tau/100 for i in range(100)]],fill=pink)
    elif k=='walk':
        y=69+3*cos(2*p); dot(96,y-36,9,white);line([(96,y-26),(96,y+10)],white,7)
        for j,f in [(1,cyan),(-1,gold)]:
            line([(96,y+8),(96+18*s*j,y+26),(96+32*s*j,y+49-12*max(0,c*j))],f,6);line([(96,y-18),(96-21*s*j,y),(96-28*s*j,y+11)],f,5)
    elif k=='creep':
        pts=[(40+i*(19-6*a)+35*a,103-40*a*sin(pi*i/5)) for i in range(6)];line(pts,cyan,13)
        for x,y in pts: dot(x,y,7,cyan)
        dot(pts[-1][0]+2,pts[-1][1]-2,2,white)
    elif k=='square':
        poly(96+26*s,72-7*c,41,4,p*.25+pi/4,cyan); poly(96+26*s,72-7*c,29,4,p*.25+pi/4,off);dot(96+26*s,72-7*c,6,gold)
    elif k=='wipe':
        box(96,72,135,70,navy);d.rectangle((29,37,29+134*a,107),fill=cyan);line([(29+134*a,34),(29+134*a,110)],white,4)
    elif k=='morph':
        pts=[]
        for i in range(120):
            q=i*tau/120;r=43*(1-a)+a*36/max(abs(sin(q)),abs(cos(q)));pts.append((96+r*cos(q),72+r*sin(q)))
        d.polygon(pts,fill=cyan)
    elif k=='stagger':
        for j in range(6):
            y=88-46*(max(0,cos(p-j*.7))**2);box(29+27*j,y,17,21,[cyan,pink,gold][j%3])
    elif k=='parallax':
        for j,(dx,y,f) in enumerate(((13,53,navy),(30,76,pink),(57,98,cyan))): box(96+dx*s,y,50-j*11,19,f)
    elif k=='glitch':
        for j in range(8):
            x=96+int((sin(j*17+p*3)*32)*a**4);box(x,36+j*10,48-3*j,8,[pink,cyan,white][j%3])
    elif k=='flip':
        f=white if t<.5 else off; g=off if t<.5 else white
        box(96,72,130,98,f);poly(96,72,39,3,-pi/2,g)
    elif k=='pulse':
        b=int(255*(.09+.91*a));dot(96,72,42,(b,b,b))
    elif k=='spark':
        for j in range(12):
            r=55*((t+j/12)%1)**.7;q=j*2.4;dot(96+r*cos(q),72+r*sin(q),3+j%4,[cyan,pink,gold][j%3])
    elif k=='route':
        for j,f in enumerate((cyan,gold,pink)):
            y=32+j*40; x=70+j*20; line([(18,72),(x,72),(x,y),(174,y)],navy,3)
            z=(t+j*.18)%1
            if z<.33: dot(18+(x-18)*z/.33,72,6,f)
            elif z<.60: dot(x,72+(y-72)*(z-.33)/.27,6,f)
            else: dot(x+(174-x)*(z-.60)/.4,y,6,f)
    return im
manifest=[]
for family,seqs in families.items():
    for k,label in seqs:
        frames=[paint(k,i/24) for i in range(24)]
        frames[0].save(OUT/(k+'.gif'),save_all=True,append_images=frames[1:],duration=70,loop=0,optimize=True,disposal=2)
        frames[3].save(OUT/(k+'.png'),optimize=True)
        manifest.append(dict(id=k,label=label,family=family))
(OUT/'index.json').write_text(json.dumps(manifest))
