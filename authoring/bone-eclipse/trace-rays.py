from PIL import Image,ImageDraw
from scipy.ndimage import convolve,label,gaussian_filter1d,distance_transform_edt
import numpy as np,json
from pathlib import Path
img=Image.open('src/assets/bone-current/bones.png')
alpha=np.asarray(img)[:,:,3]
H,W=alpha.shape
regions={
 'Dorsal fin':[(258,189),(284,149),(349,130),(410,142),(440,191),(422,206),(375,191),(335,193),(293,208)],
 'Upper ribs':[(245,228),(298,208),(351,188),(399,197),(440,209),(447,229),(437,233),(388,232),(349,234),(281,245)],
 'Lower ribs':[(247,258),(325,257),(366,250),(394,254),(435,255),(440,281),(422,312),(371,323),(319,323),(270,292)],
 'Belly fin':[(239,316),(260,296),(282,307),(318,328),(350,334),(387,322),(410,328),(401,348),(348,367),(276,364),(241,348)],
 'Tail upper':[(147,190),(172,188),(201,207),(236,222),(235,240),(207,237),(154,230)],
 'Tail lower':[(150,266),(189,257),(234,253),(240,268),(219,284),(174,292),(145,299)],
}
def thinner(values):
 z=np.pad(values,1)
 while True:
  prev=z.sum()
  for part in range(2):
   p=[np.roll(z, (i,j),(0,1)) for i,j in [(1,0),(1,-1),(0,-1),(-1,-1),(-1,0),(-1,1),(0,1),(1,1)]]
   count=sum(m.astype(int) for m in p)
   new=sum((~p[i]&p[(i+1)%8]).astype(int) for i in range(8))
   pair=((~(p[0]&p[2]&p[4]))&(~(p[2]&p[4]&p[6]))) if part==0 else ((~(p[0]&p[2]&p[6]))&(~(p[0]&p[4]&p[6])))
   z &= ~((count>=2)&(count<=6)&(new==1)&pair)
  if z.sum()==prev:break
 return z[1:-1,1:-1]
S=np.ones((3,3),dtype=int)
rays=[]
for name,verts in regions.items():
 mask=Image.new('1',(W,H));ImageDraw.Draw(mask).polygon([(x-100,y-83) for x,y in verts],fill=1)
 m=np.asarray(mask)&(alpha>152)
 z=thinner(m.copy())
 deg=convolve(z.astype(int),S)-z
 # Require room between each real ray and its junction; the printed spine is never in the cut data.
 z &= (deg<=2)
 ids,n=label(z,S)
 routes=[]
 for i in range(1,n+1):
  yy,xx=np.where(ids==i)
  if len(xx)<11:continue
  nodes=set(zip(yy.tolist(),xx.tolist()))
  near=lambda p:[(p[0]+dy,p[1]+dx) for dx in [-1,0,1] for dy in [-1,0,1] if (dx or dy) and (p[0]+dy,p[1]+dx) in nodes]
  ends=[q for q in nodes if len(near(q))==1]
  if len(ends)<2:continue
  at=min(ends); walked=[at]
  while True:
   options=[q for q in near(at) if q not in walked]
   if not options:break
   at=options[0];walked.append(at)
  walked=np.array(walked[1:-1],dtype=float)
  if len(walked)<10:continue
  walked=gaussian_filter1d(walked,1.3,axis=0,mode='nearest')
  length=np.linalg.norm(np.diff(walked,axis=0),axis=1).sum()
  if length<10.4:continue
  routes.append((length,walked))
 # Remove near duplicates and short splinters, leave at least about .8mm of wood/vinyl between neighboring openings.
 occupied=np.zeros((H,W),bool)
 count=0
 for length,p in sorted(routes,key=lambda d:-d[0]):
  idx=np.round(p).astype(int)
  if occupied.any() and distance_transform_edt(~occupied)[idx[:,0],idx[:,1]].min()<2.9:continue
  occupied[idx[:,0],idx[:,1]]=True
  # Coordinates follow the same measured skull image as the print; 1 SVG unit ~= .5mm.
  thin=p[np.r_[np.arange(0,len(p)-1,3),len(p)-1]]
  center=np.stack([thin[:,1]+100,thin[:,0]+83],axis=1)
  normal=np.gradient(center,axis=0);normal=np.stack([-normal[:,1],normal[:,0]],axis=1)
  normal/=np.linalg.norm(normal,axis=1).clip(.001)[:,None]
  edge=np.vstack([center+normal*.51,(center-normal*.51)[::-1]])
  rays.append({'region':name,'poly':np.round(edge,2).tolist(),'axis':float(np.degrees(np.arctan2(center[-1,1]-center[0,1],center[-1,0]-center[0,0])))})
  count+=1
 print(name,count)
assert 40<=len(rays)<220,len(rays)
Path('src/assets/ray-eclipse/rays.json').write_text(json.dumps(rays,separators=(',',':')))
base=Image.new('RGBA',img.size,'#f9f8f4');base.alpha_composite(img)
base.thumbnail((224,160));base.convert('RGB').save('src/assets/project-thumbs/ray-eclipse.webp',quality=90)
print(len(rays),'real bone centerline apertures')
