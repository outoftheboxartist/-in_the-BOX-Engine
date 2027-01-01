from pathlib import Path
import math, subprocess
from concurrent.futures import ThreadPoolExecutor
from PIL import Image,ImageDraw,ImageFont
D=Path(__file__).resolve().parent
W,H=1440,1137
svghead=f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 1000 790">'
water='<path d="M98 394.8H902" stroke="#b7c5d0" stroke-width="2.25" stroke-linecap="round"/><path d="M230 396.8H697" stroke="#667582" stroke-opacity=".72" stroke-width=".85"/>'
colors=[('#42d9fa','#85eff6','#c7fff8'),('#ecac5d','#ffc277','#fff0ad'),('#ed719c','#ff9fb5','#ffd3df')]
spots=[(490,28,1.15),(326,76,.83),(645,65,.89)]
def render(k,overlay=False):
 el=[svghead]
 if not overlay:el+=['<rect width="100%" height="100%" fill="#040608"/>']
 el+=[water]
 if k:
  a=abs(k)
  for j,((x,y,scale),(c,d,light)) in enumerate(zip(spots,colors)):
   depth=y+(a-1)*(17 if j==0 else 12)
   sx=x+k*(14+j*1.4)
   sy=395+(1 if k<0 else -1)*depth+math.sin(.9*k+1.3*j)*7
   tint=1 if a>1 else .68
   gid=f'p{j}'
   el += [f'<defs><linearGradient id="{gid}" x1="0%" y1="0%" x2="10%" y2="100%"><stop offset="0%" stop-color="{light}"/><stop offset="47%" stop-color="{c}"/><stop offset="100%" stop-color="{d}" stop-opacity=".63"/></linearGradient></defs>']
   if k<0:
    tail=math.sin(k*1.55+j*1.25)*11
    arch=math.sin(k*.94+j)*2
    el += [f'''
    <g transform="translate({sx:.2f} {sy:.2f}) rotate({(-5+j*4)+arch:.2f}) scale({scale*1.17} {scale})" opacity="{tint}">
     <path d="M-53 -2 C-69 {-10+tail} -79 {-25+tail} -97 {-28+tail} Q-86 {-10+tail} -88 {tail*.42} Q-90 {14+tail} -97 {27+tail} C-79 {23+tail} -68 {9+tail} -53 2Z" fill="url(#{gid})" fill-opacity=".83"/>
     <path d="M-58 -2 C-41 -6 -37 -21 -16 -26 Q-3 -31 7 -16 C28 -18 49 -9 57 -1 C48 12 19 19 -9 17 C-30 17 -48 7 -58 2Z" fill="url(#{gid})"/>
     <path d="M-8 4 Q0 20 -25 23 Q-11 12 -8 4Z" fill="{d}" opacity=".8"/>
     <path d="M-52 -1 Q1 13 49 0 M-84 {-13+tail} Q-72 {-7+tail} -60 0 M-84 {14+tail} Q-73 {8+tail} -60 0" fill="none" stroke="{light}" stroke-width="1.2" opacity=".69"/>
     <path d="M27 -9 Q19 -2 27 8" fill="none" stroke="#071219" stroke-width="1.8" opacity=".72"/>
     <circle cx="41" cy="-4" r="3.4" fill="#080c14"/><circle cx="42" cy="-5" r="1.05" fill="{light}"/>
    </g>''']
    # Thin reflections grow into rings near the threshold, severed into brief tracer lines.
    for i in range(3):
     ry=sy-(sy-395)*.62-5+i*5
     el += [f'<path d="M{sx-48-i*13:.1f} {ry:.1f} q{63+i*8} {-8+i} {125+i*20} 0" stroke="{c}" stroke-width="{1.4-i*.25}" fill="none" opacity="{.40-i*.10}"/>']
   else:
    f=math.sin((k-1)*1.52+j*.57)
    u=-37-42*f
    v=32-35*f
    rot=-15-j*2+f*6
    el += [f'''
    <g transform="translate({sx:.2f} {sy:.2f}) rotate({rot:.2f}) scale({scale*1.17} {scale})" opacity="{tint}">
      <path d="M19 0 C1 -12 -20 {u*.28:.2f} -35 {u*.63:.2f} Q-62 {u*.94:.2f} -102 {u:.2f} Q-80 {u*.75+13:.2f} -72 {u*.56+19:.2f} Q-47 {u*.22+17:.2f} -25 7 Z" fill="url(#{gid})"/>
      <path d="M12 5 C-20 5 -34 {v*.74:.2f} -48 {v:.2f} Q-68 {v*1.12:.2f} -86 {v*.89:.2f} Q-62 {v*.55-4:.2f} -38 9 Q-10 15 12 5Z" fill="{d}" opacity=".71"/>
      <path d="M-24 3 L-56 -6 -47 3 -69 14 -20 9 Q10 12 27 0 Q43 -4 53 -8 L36 -10 Q22 -17 11 -10 Q4 -4 -24 3Z" fill="url(#{gid})"/>
      <path d="M-88 {u*.94+5:.2f} Q-60 {u*.73+6:.2f} -16 1 M-75 {v*.87:.2f} Q-54 {v*.67:.2f} -34 5" fill="none" stroke="{light}" stroke-width="1.6" stroke-linecap="round" opacity=".78"/>
      <circle cx="33" cy="-8" r="2.2" fill="#060b10"/>
    </g>''']
    for i in range(2):
     ry=395-(395-sy)*.26+i*5
     el += [f'<path d="M{sx-70-i*16:.1f} {ry:.1f} q{64+i*9} {-6+i} {124+i*15} 0" stroke="{c}" stroke-width="{1.1-i*.23}" fill="none" opacity="{.27-i*.09}"/>']
 el+=['</svg>']
 return ''.join(el)
def make(k):
 tag='front' if k=='front' else f'pose-{k+4:02d}'
 src=D/f'{tag}.svg';src.write_text(render(0,True) if k=='front' else render(k))
 subprocess.run(['inkscape',str(src),'--export-filename='+str(D/f'{tag}.png')],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
if __name__=='__main__':
 with ThreadPoolExecutor(max_workers=4) as ex: list(ex.map(make,[*range(-4,5),'front']))
