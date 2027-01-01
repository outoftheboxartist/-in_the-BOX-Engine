from pathlib import Path
import math, random, json, subprocess
R=random.Random(1631)
OUT=Path(__file__).parent
T=math.tau
def xy(x,y):return f'{x:.2f} {y:.2f}'
def blob(cx,cy,rx,ry,rot=0,ph=0,amp=.07,N=112):
    th=math.radians(rot); out=[]
    for i in range(N):
        a=i*T/N;rad=1+amp*(.57*math.cos(3*a+ph)+.28*math.sin(5*a+1.4*ph)+.15*math.sin(8*a-.8*ph))
        x=rx*rad*math.cos(a);y=ry*rad*math.sin(a)
        out.append((cx+x*math.cos(th)-y*math.sin(th),cy+x*math.sin(th)+y*math.cos(th)))
    return out
def poly_path(p):return 'M '+' L '.join(xy(*v) for v in p)+' Z'
def path(p):
    # soft smooth quadratics, through midpoints; explicit geometric contour in metadata.
    return 'M '+xy((p[-1][0]+p[0][0])/2,(p[-1][1]+p[0][1])/2)+' '+' '.join(
        'Q '+xy(*q)+' '+xy((q[0]+p[(i+1)%len(p)][0])/2,(q[1]+p[(i+1)%len(p)][1])/2) for i,q in enumerate(p))+' Z'
def point(p,a):return p[int((a%T)/T*len(p))%len(p)]
def stroke(d,c,w=1,o=1,fill='none',extra=''):return f'<path d="{d}" fill="{fill}" stroke="{c}" stroke-width="{w}" stroke-opacity="{o}" stroke-linecap="round" stroke-linejoin="round" {extra}/>'
def fillpath(d,f,opacity=1,extra=''):return f'<path d="{d}" fill="{f}" opacity="{opacity}" {extra}/>'
def circle(x,y,r,f,extra=''):return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{f}" {extra}/>'
def mix(a,b,t):
    a,b=a.strip('#'),b.strip('#');return '#'+''.join(f'{round(int(a[i:i+2],16)*(1-t)+int(b[i:i+2],16)*t):02x}' for i in (0,2,4))
def rg(id,stops,cx='36%',cy='30%',r='74%'):
    return f'<radialGradient id="{id}" cx="{cx}" cy="{cy}" r="{r}">'+''.join(f'<stop offset="{x}%" stop-color="{y}" stop-opacity="{o}"/>' for x,y,o in stops)+'</radialGradient>'
defs=[]; art=[]; regions=[]
O=(500,500,455)
defs.append('<clipPath id="disk"><circle cx="500" cy="500" r="455"/></clipPath>')
defs.append(rg('base',[(0,'#101324',1),(52,'#0a101d',1),(78,'#05080f',1),(100,'#010207',1)],'46%','44%','74%'))
defs.append(rg('diskrim',[(0,'#000000',0),(86,'#000000',0),(95,'#063946',.35),(98,'#1c5362',.5),(100,'#03050b',.9)],'50%','50%','50%'))
art.append('<rect width="1000" height="1000" fill="#030409"/>')
art.append('<g clip-path="url(#disk)">')
art.append(circle(500,500,455,'url(#base)'))
# flowing, sparse cytoplasmic filaments from irregular kinetic curves, no grids or diagram rows.
curves=[
 ('M 92 468 C 170 522 171 578 263 589 S 386 542 474 569 S 548 629 615 628 S 800 554 901 583','#2cb7a9'),
 ('M 76 568 C 168 569 195 676 298 668 S 383 605 457 650 S 536 760 673 791 S 799 764 844 739','#7452c7'),
 ('M 161 187 C 238 138 318 176 372 201 S 447 290 495 284 S 567 185 664 178 S 820 211 862 284','#376e9d'),
 ('M 273 839 C 321 790 339 758 331 719 S 285 641 304 609 S 377 569 419 532 S 450 435 517 414 S 586 427 616 463','#f18964'),
 ('M 877 444 C 766 459 793 538 704 559 S 587 500 520 518 S 399 579 378 646 S 398 791 470 916','#4fd9bd'),
 ('M 169 756 C 237 724 255 656 226 620 S 109 576 123 519 S 201 486 203 408 S 159 295 224 225','#635bda'),
 ('M 388 86 C 457 111 483 150 465 203 S 455 325 496 361 S 596 375 635 426 S 610 502 691 527 S 820 486 893 438','#c6438a')
]
for d,c in curves:
    art.append(stroke(d,c,8,.018));art.append(stroke(d,c,3,.085));art.append(stroke(d,c,.8,.38))
# tiny particulate haze scattered mostly in interstitial negative space, not even coverage.
for i in range(160):
    a=R.uniform(0,T);rr=R.uniform(160,447);x=500+math.cos(a)*rr;y=500+math.sin(a)*rr
    c=R.choice(['#6d8ba6','#4cb5b3','#a977ae','#c2b28f']);r=R.uniform(.35,1.55)
    art.append(circle(round(x,2),round(y,2),round(r,2),c, f'opacity="{R.uniform(.04,.25):.2f}"'))
def region(id,name,p,angle,pitch,n,motion,holes=(),center=None):
    d=poly_path(p)+''.join(' '+poly_path(h) for h in holes)
    if center is None:center=[sum(x for x,y in p)/len(p),sum(y for x,y in p)/len(p)]
    regions.append(dict(id=id,name=name,path=d,revealDirection=angle,slitPitchMm=pitch,frameCount=n,windowWidthMm=round(pitch/n*.76,2),motion=motion,center=[round(x,2) for x in center],fillRule='evenodd'))
def vesicle(id,cx,cy,r,clr,bright,ph,angle,pitch,n,motion,active=True):
    pp=blob(cx,cy,r,r*.91,ph*17,ph,.055,56)
    defs.append(rg(id+'g',[(0,bright,.93),(22,clr,.88),(54,mix(clr,'#060a12',.56),.96),(77,mix(clr,'#03060e',.54),.96),(90,clr,.82),(96,bright,.8),(100,clr,.36)],'33%','25%','71%'))
    art.extend([fillpath(path(pp),'url(#'+id+'g)'),stroke(path(pp),bright,.66,.75)])
    # faint irregular shell highlight
    if r>12:
        aa=point(pp,3.5);bb=point(pp,4.7);cc=point(pp,5.4)
        art.append(stroke('M '+xy(*aa)+' Q '+xy(cx-r*.10,cy-r*1.18)+' '+xy(*cc),bright,1.3,.32))
        art.append(circle(round(cx-r*.25,2),round(cy-r*.28,2),round(r*.13,2),bright,'opacity=".58"'))
        if r>25:
            for j in range(3):
                aa=j*2.1+ph;xx=cx+math.cos(aa)*r*.40;yy=cy+math.sin(aa)*r*.37
                art.append(circle(round(xx,2),round(yy,2),round(r*.09,2),bright,'opacity=".39"'))
    if active:region(id,id.replace('-',' ').title(),pp,angle,pitch,n,motion,center=[cx,cy])
    return pp

def organism(id,cx,cy,rx,ry,rot,ph,colors,core_params,children,angle,n,pitch,motion):
    rim,bright,mid=colors
    shell=blob(cx,cy,rx,ry,rot,ph,.12)
    core_cx,core_cy,core_rx,core_ry,core_rot,core_colors=core_params
    core=blob(core_cx,core_cy,core_rx,core_ry,core_rot,ph+2.4,.11)
    defs.append(f'<clipPath id="{id}c"><path d="{path(shell)}"/></clipPath>')
    defs.append(rg(id+'body',[(0,mid,.54),(30,'#0b1421',.95),(53,'#111525',.96),(66,mix(rim,'#09111d',.66),.75),(78,rim,.44),(90,mix(rim,'#0a101d',.39),.87),(96,bright,.70),(100,rim,.38)],'39%','33%','70%'))
    defs.append(rg(id+'depth',[(0,'#02060f',.5),(49,'#030910',.7),(84,rim,.02),(100,bright,.56)],'54%','48%','62%'))
    cr,cb,cm=core_colors
    defs.append(rg(id+'core',[(0,cb,.86),(12,cr,.92),(38,cr,.82),(55,cm,.97),(80,mix(cr,'#080713',.50),.96),(90,cr,.83),(97,cb,.92),(100,cr,.54)],'35%','28%','72%'))
    art.append(fillpath(path(shell),'url(#'+id+'body)'))
    art.append(f'<g clip-path="url(#{id}c)">')
    art.append(fillpath(path(shell),'url(#'+id+'depth)',.55))
    # Layered translucent ribbons with irregular folds. Their widths and hues vary
    # locally, lending the membrane a fluid rather than diagrammatic structure.
    membrane_count=6 if id=='Aurelia' else 4
    for k in range(membrane_count):
        a=ph+.48+k*T/membrane_count+R.uniform(-.23,.23); u=point(shell,a); v=point(shell,a+R.uniform(.85,1.5))
        vx=v[0]-cx;vy=v[1]-cy;ux=u[0]-cx;uy=u[1]-cy
        t1=R.uniform(.46,.69); t2=R.uniform(.40,.66); t3=R.uniform(.72,.87)
        c1=(cx+ux*t1+R.uniform(-20,20),cy+uy*t1+R.uniform(-20,20));c2=(cx+vx*t2+R.uniform(-16,16),cy+vy*t2+R.uniform(-16,16))
        w1=(cx+vx*t3,cy+vy*t3);w2=(cx+ux*.88,cy+uy*.88)
        end=(u[0]+(v[0]-u[0])*.05,u[1]+(v[1]-u[1])*.05)
        d='M '+xy(*u)+' C '+xy(*c1)+' '+xy(*c2)+' '+xy(*v)+' Q '+xy(*w1)+' '+xy(*w2)+' Q '+xy(*u)+' '+xy(*end)+' Z'
        depth_id=id+'ribbon'+str(k)
        defs.append(rg(depth_id,[(0,bright,.04),(44,rim,.15),(79,bright,.22),(100,rim,.03)],'32%','25%','75%'))
        art.append(fillpath(d,'url(#'+depth_id+')'))
        d='M '+xy(*u)+' C '+xy(*c1)+' '+xy(*c2)+' '+xy(*v)
        art.append(stroke(d,rim,10,.058)); art.append(stroke(d,rim,4,.16)); art.append(stroke(d,bright,.93,.39))
    # A few off-center, liquid caustic loops and internal translucent bubbles.
    # They rest within the shell, not extra optical channels.
    for k in range(4 if id=='Aurelia' else 2):
        a=ph+1.7+k*2.07; q=point(shell,a);px=cx+(q[0]-cx)*.71;py=cy+(q[1]-cy)*.71
        rr=min(rx,ry)*R.uniform(.07,.13)
        lp=blob(px,py,rr,rr*R.uniform(.75,1.4),a*28,a,.17,52);ld=path(lp)
        loopid=id+'vac'+str(k)
        defs.append(rg(loopid,[(0,'#01040a',.03),(64,'#0d101d',.17),(83,rim,.12),(96,bright,.45),(100,rim,.15)],'41%','34%','63%'))
        art.append(fillpath(ld,'url(#'+loopid+')'));art.append(stroke(ld,rim,2,.13));art.append(stroke(ld,bright,.58,.50))
    # Irregular translucent internal septa: arcs from shell-edge to inner membranes,
    # layered fine strands rather than concentric rings; each structure has varying density.
    for k in range(8):
        a=ph+k*T/8+R.uniform(-.13,.13);u=point(shell,a);v=point(shell,a+R.uniform(.55,1.25))
        t=.32+R.random()*.35
        cp1=(cx+(u[0]-cx)*t+R.uniform(-20,20),cy+(u[1]-cy)*t+R.uniform(-20,20))
        cp2=(cx+(v[0]-cx)*t+R.uniform(-20,20),cy+(v[1]-cy)*t+R.uniform(-20,20))
        d='M '+xy(*u)+' C '+xy(*cp1)+' '+xy(*cp2)+' '+xy(*v)
        art.append(stroke(d,rim,8,.045));art.append(stroke(d,rim,2,.15));art.append(stroke(d,bright,.62,.37))
    # a few longer inner folded sheets (not full outlines)
    for k in range(5):
        a=ph+k*1.3;p0=point(shell,a);p3=point(shell,a+2.4)
        p1=(cx+(p0[0]-cx)*.15,cy+(p0[1]-cy)*.20)
        p2=(cx+(p3[0]-cx)*.22,cy+(p3[1]-cy)*.22)
        art.append(stroke('M '+xy(*p0)+' C '+xy(*p1)+' '+xy(*p2)+' '+xy(*p3),mid,9,.06))
    # core membrane with nested spheres.
    art.append(fillpath(path(core),'url(#'+id+'core)'))
    art.append(stroke(path(core),cb,2,.5))
    crp=blob(core_cx-2,core_cy+1,core_rx*.89,core_ry*.86,core_rot,ph+.4,.16)
    art.append(stroke(path(crp),cb,.75,.21))
    # sparse curled internal threads inside core (not a target boundary).
    for i in range(11):
        angle2=i*2.399+ph; a=point(core,angle2);b=point(core,angle2+1.9)
        q=(core_cx+math.sin(i*1.8)*core_rx*.48,core_cy+math.cos(i*2.1)*core_ry*.40)
        art.append(stroke('M '+xy(*a)+' Q '+xy(*q)+' '+xy(*b),cb,.56,.23))
    core_holes=[]
    for j,(vx,vy,vr,vc,vb,va,vp,vn,vm) in enumerate(children):
        core_holes.append(vesicle(id+'-seed-'+str(j+1),vx,vy,vr,vc,vb,ph+j*.9,va,vp,vn,vm))
    # small floating shell satellites; lighter than surrounding deep body
    for k in range(5):
        aa=ph+k*1.19
        q=point(shell,aa)
        px=cx+(q[0]-cx)*.72;py=cy+(q[1]-cy)*.72
        rr=min(rx,ry)*R.uniform(.032,.063)
        art.append(circle(round(px,2),round(py,2),round(rr,2),rim,'opacity=".45"'))
        art.append(circle(round(px-rr*.20,2),round(py-rr*.24,2),round(rr*.28,2),bright,'opacity=".45"'))
    art.append('</g>')
    # bright thin overlapping contour, asymmetric layered thickness, and rim caustic upper left.
    art.append(stroke(path(shell),rim,3.4,.30));art.append(stroke(path(shell),bright,1.2,.69))
    # Short edge caustics: luminous and imperfect, with locally varying thickness.
    for k in range(7):
        a=ph+k*2.28+R.uniform(-.28,.28); q0=point(shell,a); q1=point(shell,a+.11); q2=point(shell,a+.25);q3=point(shell,a+.42)
        d='M '+xy(*q0)+' C '+xy(*q1)+' '+xy(*q2)+' '+xy(*q3)
        art.append(stroke(d,rim,5,.12));art.append(stroke(d,bright,R.uniform(1.1,2.7),R.uniform(.39,.75)))
    inn=blob(cx,cy,rx*.943,ry*.94,rot,ph+.14,.12)
    art.append(stroke(path(inn),rim,.6,.27))
    for k in [3.35,4.4,5.1]:
        a=point(shell,k+ph*.3);b=point(shell,k+.45+ph*.3);c=point(shell,k+.8+ph*.3)
        art.append(stroke('M '+xy(*a)+' Q '+xy(*b)+' '+xy(*c),bright,2.7,.42))
    region(id+'-shell',id.title()+' • living membrane',shell,angle,pitch,n,motion,[core],[cx,cy])
    region(id+'-core',id.title()+' • nucleus',core,(angle+47)%360,max(2,pitch-.7),max(3,n-1),'pulsating nucleus; organic expansion and contraction',core_holes,[core_cx,core_cy])

# Three distinctive bodies, enough negative space between; nested daughter vesicles do not overlap.
organism('Aurelia',344,332,155,149,-18,.62,
         ('#1397ce','#b9fcff','#176f96'),
         (337,334,81,73,8,('#ff5e38','#fff0b8','#a13358')),
         [(319,317,19,'#e66b42','#ffe8a4',13,2.5,4,'small seed rotates and glows'),
          (365,350,15,'#d43d71','#ffadcb',88,2.1,3,'quick phosphorescent bloom')],
          24,6,5.7,'slow asymmetrical amoeba breathing, shifting folds')
organism('Vesper',690,337,101,154,24,2.13,
         ('#a950a0','#ffb6da','#68488b'),
         (689,322,59,87,23,('#dd7550','#ffe09b','#6a274e')),
         [(670,306,15,'#b23c72','#ffd0bb',125,2.5,4,'tiny vesicle contracts'),
          (701,352,17,'#a76bdc','#ffe0fc',67,2.5,3,'rhythmic flicker and drift')],
          114,5,5.2,'soft ribbon folding, irregular membrane drift')
organism('Nereid',561,680,162,111,19,3.17,
         ('#208e78','#baf7b4','#287980'),
         (548,673,79,56,18,('#3e9e97','#c0ffb5','#193d5c')),
         [(526,663,17,'#e4a745','#fff6b4',192,2.7,4,'slow rolling luminous seed'),
          (576,685,12,'#4b63c4','#a6ccff',295,2.1,3,'brief electrical sparkle')],
          72,5,5.0,'gel-like spreading and recoiling; gentle flowing')
# Asymmetrical ambient satellites, placed only in gaps. Color balance repeats dominant hues.
ambient=[
 ('drift-01',245,535,21,'#9a498d','#ffd8e8',.8,154,3.3,4,'wandering phosphorescent pulse'),
 ('drift-02',165,642,27,'#2673a2','#9af0ff',1.4,248,3.6,5,'vesicle gently rotates and reshapes'),
 ('drift-03',356,566,15,'#d98a42','#ffd98c',3,28,2.3,3,'rapid rotating glint'),
 ('drift-04',520,205,16,'#4775a9','#b0e7ff',1,330,2.3,3,'tiny brightness surge'),
 ('drift-05',773,561,26,'#658b59','#ceffb7',2.12,19,3.4,4,'edge vesicle swells'),
 ('drift-06',411,818,18,'#9a638f','#ffb5c8',2.34,105,2.6,4,'small irregular contraction')
]
for row in ambient:vesicle(*row)
# Only a handful of quiet micro satellites for depth, not animation zones.
for x,y,r,c,b,p in [(203,556,7,'#41a6aa','#bbfffa',.2),(311,589,5,'#d87650','#ffe0b2',1),(134,625,7,'#7c60b4','#baadff',3),(485,147,7,'#436f95','#c4f7ff',2),(752,532,9,'#5a9b83','#d4ffad',2),(781,605,7,'#8760b3','#e6c8ff',3),(389,799,7,'#cc7670','#ffe2d2',2),(438,835,5,'#52a6a3','#d2fff1',1),(227,746,9,'#377994','#c1e3ff',2)]:
    vesicle('micro-'+str(x),x,y,r,c,b,p,0,2,2,'static',False)
# one circle encloses the entire artwork, sharpened subtly only near illuminated regions.
art.append(circle(500,500,455,'url(#diskrim)'))
art.append('</g>')
art.append('<circle cx="500" cy="500" r="454" stroke="#437e83" stroke-width="1.5" stroke-opacity=".48" fill="none"/>')
art.append('<path d="M 111 267 A 454 454 0 0 1 408 55" stroke="#94d5d8" stroke-opacity=".5" stroke-width="2" fill="none"/>')
art.append('<path d="M 886 737 A 454 454 0 0 1 621 938" stroke="#8564b0" stroke-opacity=".4" stroke-width="2" fill="none"/>')
svg='<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 1000 1000"><defs>'+''.join(defs)+'</defs>'+''.join(art)+'</svg>'
(OUT/'Circular-Microcosm.svg').write_text(svg)
(OUT/'Circular-Microcosm-Regions.json').write_text(json.dumps({'title':'Microcosm • Inside Life','viewBox':[0,0,1000,1000],'recommendedSheetMm':[203.2,203.2],'source':'Original procedural vector artwork; fictional organic forms; circular disk 455px radius','regions':regions},indent=2))
subprocess.run(['inkscape',str(OUT/'Circular-Microcosm.svg'),'--export-type=png','--export-width=1000','--export-height=1000','--export-filename='+str(OUT/'Circular-Microcosm.png')],check=True,stdout=subprocess.DEVNULL)
print(len(regions),'zones',sum(x['frameCount'] for x in regions),'poses')
