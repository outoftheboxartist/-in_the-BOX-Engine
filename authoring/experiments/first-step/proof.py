from PIL import Image
import zipfile,io,numpy as np
z=zipfile.ZipFile('dist/first-step/Undertow.zip')
rear,front=[np.array(Image.open(io.BytesIO(z.read(f)))) for f in z.namelist()[:2]]
print('alpha',np.mean(front[:,:,3]<127))
for x,y in [(0,0),(24,0),(72,0),(0,24),(0,-24)]:
 u=np.rint((np.arange(2850)-1424.5)*(1+31.75/600)+1424.5-x*.625).astype(int).clip(0,2849)
 v=np.rint((np.arange(2250)-1124.5)*(1+31.75/600)+1124.5+y*.625).astype(int).clip(0,2249)
 lit=(front[:,:,3]<127)&(rear[v[:,None],u[None,:],0]>150)
 print(x,y,[(len(a),round(a.mean(),2)) for a in [np.where(lit[615:1740,310:820])[0],np.where(lit[1650:2140,1320:1530])[0]]])
from scipy.ndimage import label,find_objects
boxes=find_objects(label(front[:,:,3]<128)[0])
print(len(boxes))
paths=[]
for y,x in boxes:
 w=x.stop-x.start;h=y.stop-y.start
 assert min(w,h)<=14 and max(w,h)>20,(x,y)
 a,b=(x.start+x.stop)*25.4/600,(y.start+y.stop)*25.4/600
 dx,dy=(.5461,h*25.4/300) if w<h else (w*25.4/300,1.0922)
 paths.append(f'M{a-dx/2:.4f} {b-dy/2:.4f}h{dx:.4f}v{dy:.4f}h{-dx:.4f}Z')
svg='<svg xmlns="http://www.w3.org/2000/svg" width="241.3mm" height="190.5mm" viewBox="0 0 241.3 190.5"><path fill-rule="evenodd" d="M0 0H241.3V190.5H0Z'+''.join(paths)+'"/></svg>'
open('dist/first-step/Undertow-Cut.svg','w').write(svg)
