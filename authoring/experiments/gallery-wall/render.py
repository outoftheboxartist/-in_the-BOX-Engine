"""Offline Cycles gallery render; no Blender runtime in the app."""
import bpy, math, os
from pathlib import Path
from mathutils import Vector
D=Path(__file__).resolve().parent; OUT=D.parents[2]/'dist/gallery-wall'
PLATES=Path(os.environ.get('GALLERY_PLATES','/tmp/gallery-wall-plates'))
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene;sc.render.engine='CYCLES'
sc.cycles.samples=int(os.environ.get('WALL_SAMPLES','18'));sc.cycles.use_denoising=False
sc.cycles.max_bounces=5;sc.cycles.diffuse_bounces=2;sc.cycles.glossy_bounces=2
sc.render.resolution_x=1400;sc.render.resolution_y=1040
sc.render.resolution_percentage=int(os.environ.get('WALL_RES','100'))
sc.render.image_settings.file_format='PNG'
sc.world=bpy.data.worlds.new('Near-dark room');sc.world.use_nodes=True
sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.15,.19,.25,1)
sc.world.node_tree.nodes['Background'].inputs[1].default_value=.035
sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast';sc.view_settings.exposure=.20
def solid(name,c,rough=.65,metal=0,noise=0,scale=20):
 m=bpy.data.materials.new(name);m.use_nodes=True
 t=m.node_tree;n=t.nodes; l=t.links
 p=n.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1)
 p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
 if noise:
  tc=n.new('ShaderNodeTexCoord');tex=n.new('ShaderNodeTexNoise');tex.inputs['Scale'].default_value=scale;tex.inputs['Detail'].default_value=4;l.new(tc.outputs['Object'],tex.inputs['Vector'])
  bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.28;bump.inputs['Distance'].default_value=noise
  l.new(tex.outputs['Fac'],bump.inputs['Height']);l.new(bump.outputs['Normal'],p.inputs['Normal'])
  ramp=n.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].position=.16;ramp.color_ramp.elements[0].color=(*[v*.46 for v in c],1);ramp.color_ramp.elements[1].position=.86;ramp.color_ramp.elements[1].color=(*[v*1.37 for v in c],1);l.new(tex.outputs['Fac'],ramp.inputs[0]);l.new(ramp.outputs[0],p.inputs['Base Color'])
 return m
def box(name,loc,dims,mat,bevel=0):
 x,y,z=[v*.5 for v in dims]
 mesh=bpy.data.meshes.new(name)
 mesh.from_pydata([(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)],[],[(3,2,1,0),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)])
 mesh.update()
 o=bpy.data.objects.new(name,mesh);sc.collection.objects.link(o);o.location=loc;o.data.materials.append(mat)
 if bevel:
  mod=o.modifiers.new('Soft machined corners','BEVEL');mod.width=bevel;mod.segments=3
  o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
 return o
def object_mesh(name,pts,mat):
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(pts,[],[(0,1,2,3)]);mesh.update()
 o=bpy.data.objects.new(name,mesh);sc.collection.objects.link(o);o.data.materials.append(mat)
 uv=mesh.uv_layers.new(name='Mapped full plate')
 for l,t in zip(uv.data,[(0,0),(1,0),(1,1),(0,1)]):l.uv=t
 return o
def emit(name,color,strength):
 m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes
 p=n.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Emission Color'].default_value=(*color,1);p.inputs['Emission Strength'].default_value=strength
 return m
con=solid('Charcoal polished concrete',(.055,.062,.068),.37,0,.055,9)
plaster=solid('Gunmetal floated plaster',(.046,.049,.054),.75,0,.021,15)
dark=solid('Graphite ceiling',(.037,.04,.045),.75)
black=solid('Black anodized aluminum',(.021,.027,.033),.26,.72,0)
rubber=solid('Deep black recess',(.006,.009,.013),.85)
warm=emit('Recessed spotlight optics',(1,.83,.59),3.5)
diff=emit('Full-height rear diffuser edge',(.24,.58,.70),1.35)
box('Polished gallery floor',(0,-2.6,-.09),(10,11,.18),con,.022)
box('Ceiling and track mount',(0,-2.6,2.92),(10,11,.16),dark)
box('Broad concrete display wall',(0,.18,1.43),(10,.33,2.86),plaster)
brickM=[solid('Kiln variation '+str(i),(.081+i*.009,.040+i*.004,.030+i*.004),.84,0,.026,31) for i in range(6)]
mortar=solid('Mortar in shadow',(.021,.025,.028),.87)
box('Left return',( -4.15,-1,1.42),(.22,4,2.84),mortar)
box('Right return',(4.15,-1,1.42),(.22,4,2.84),mortar)
import random
r=random.Random(27)
for side in [-1,1]:
 box('Masonry backing',(side*2.8,.01,1.43),(3.53,.08,2.86),mortar)
 for row in range(29):
  z=.052+row*.097
  for col in range(13):
   start=1.035+col*.268-(row%2)*.134
   lo=max(1.035,start);hi=min(4.65,start+.257)
   if hi-lo>.026:box('Recessed brick',(side*(lo+hi)/2,-.052+r.uniform(-.011,.009),z),(hi-lo,.122,.087),r.choice(brickM),.006)
# Dimensions: 1524 mm × 2743 mm outer frame, ~43 mm above finished floor.
bot,top=.041,2.784; cx=0; mid=(bot+top)/2; half=.762
box('Full-size backlight chassis',(0,-.116,mid),(1.524,.24,top-bot),black,.018)
box('Rear diffuser',(0,-.23,mid),(1.479,.023,top-bot-.045),diff,.009)
box('Inset optical backing',(0,-.252,mid),(1.462,.025,top-bot-.063),rubber,.008)
for x in [-half+.022,half-.022]:
 box('Standing front frame',(x,-.286,mid),(.044,.068,top-bot),black,.008)
for z in [bot+.022,top-.022]:
 box('Top and bottom rails',(0,-.286,z),(1.506,.068,.044),black,.008)
imMat=bpy.data.materials.new('Backlit image plate');imMat.use_nodes=True
nodes=imMat.node_tree.nodes;links=imMat.node_tree.links
pp=nodes.get('Principled BSDF');pp.inputs['Roughness'].default_value=.43;pp.inputs['Specular IOR Level'].default_value=.18
image=nodes.new('ShaderNodeTexImage');image.interpolation='Linear'
links.new(image.outputs['Color'],pp.inputs['Base Color']);links.new(image.outputs['Color'],pp.inputs['Emission Color']);pp.inputs['Emission Strength'].default_value=2.3
object_mesh('Front image surface with directional zones',[(-.72,-.277,bot+.043),(.72,-.277,bot+.043),(.72,-.277,top-.043),(-.72,-.277,top-.043)],imMat)
for x in [-.735,.735]:
 box('Exposed diffuser pinline',(x,-.269,mid),(.005,.01,top-bot-.095),diff,.001)
def aim(o,target):o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
def lamp(name,typ,loc,target,power,color):
 d=bpy.data.lights.new(name,typ);d.energy=power;d.color=color
 o=bpy.data.objects.new(name,d);sc.collection.objects.link(o);o.location=loc;aim(o,target);return o
box('Overhead track',(0,-1.02,2.785),(2.45,.038,.033),black,.008)
lights=[]
for x in [-.49,.49]:
 target=(x*.55,-.27,1.38)
 fix=box('Light mount',(x,-1.02,2.74),(.065,.065,.105),black,.009)
 def tube(name,radius,dep,loc,mat):
  bpy.ops.mesh.primitive_cylinder_add(vertices=40,radius=radius,depth=dep,location=loc)
  o=bpy.context.object;o.name=name;o.data.materials.append(mat);aim(o,target);return o
 loc=Vector((x,-1.02,2.65)); ax=(Vector(target)-loc).normalized()
 tube('Adjustable spot head',.049,.127,loc,black)
 tube('Warm optical face',.043,.006,loc+.065*ax,warm)
 o=lamp('Light restricted to art','SPOT',loc+.071*ax,target,250,(1,.84,.66));o.data.spot_size=math.radians(43);o.data.spot_blend=.74;o.data.shadow_soft_size=.06;lights.append(o)
bounce=lamp('Backlight spilling toward floor','AREA',(0,-.41,.70),(0,-2.2,0),29,(.40,.71,1));bounce.data.shape='RECTANGLE';bounce.data.size=1.43;bounce.data.size_y=1.35
ambient=lamp('Minimal low room bounce','AREA',(0,-3.75,2.36),(0,-.3,1.1),18,(.68,.76,1));ambient.data.size=4
camdata=bpy.data.cameras.new('Architectural camera');camdata.lens=44;camera=bpy.data.objects.new('Gallery walking line',camdata);sc.collection.objects.link(camera);sc.camera=camera
cameras=[(-1.83,-5.39,1.56),(0,-5.4,1.52),(1.83,-5.39,1.56)]
req=os.environ.get('WALL_VIEWS','center,left,right,dark').split(',')
for name in req:
 i={'left':0,'center':1,'right':2,'dark':1}[name]
 camera.location=cameras[i];aim(camera,(0,-.2,1.44))
 image.image=bpy.data.images.load(str(PLATES/f'plate-{i}.png'),check_existing=True)
 for light in lights:light.hide_render=name=='dark'
 warm.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=0 if name=='dark' else 3.5
 ambient.hide_render=name=='dark'
 sc.render.filepath=str(Path(os.environ.get('GALLERY_OUTPUT',str(PLATES)))/f'{name}.png')
 bpy.ops.render.render(write_still=True)
