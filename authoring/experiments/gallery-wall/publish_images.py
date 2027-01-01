"""Pack finished gallery view assets and the first Project Library image."""
from PIL import Image, ImageFilter
import numpy as np
from pathlib import Path
import os
D=Path(__file__).resolve().parent
dst=D.parents[2]/'dist/gallery-wall'
src=Path(os.environ.get('GALLERY_OUTPUT',os.environ.get('GALLERY_PLATES','/tmp/gallery-wall-plates')))
for key in os.environ.get('WALL_VIEWS','left,center,right,dark').split(','):
 im=Image.open(src/f'{key}.png').convert('RGB')
 # Reduce isolated bright samples without softening machined edges or the silhouette.
 soft=im.filter(ImageFilter.MedianFilter(3))
 orig=np.asarray(im).astype(np.float32)
 basis=np.asarray(soft).astype(np.float32)
 # Higher weights in the shadow surfaces; leave the fine luminous lines intact.
 w=(.29+.48*np.exp(-((basis.max(axis=2))/56)**2))[:,:,None]
 a=orig*(1-w)+basis*w
 # Lift brick and concrete a little while retaining a low-key black point.
 if key!='dark':
  a=a+12*(1-np.exp(-a/7))*np.exp(-a/83)
 im=Image.fromarray(np.uint8(np.clip(a,0,255)))
 im.save(dst/f'{key}.webp',quality=91,method=6)
 if key=='left':
  w,h=im.size
  im=im.crop((int(w*.215),int(h*.12),int(w*.785),int(h*.91)))
  im.thumbnail((330,240),Image.Resampling.LANCZOS)
  im.save(dst/'thumb.webp',quality=87,method=6)
