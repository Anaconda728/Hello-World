"""NEON TOKYO — render a quick night-time preview of the graybox kit assembled into a street.

Usage:
    blender --background --python Tools/Blender/render_kit_preview.py -- <pack.blend> <out.png>
    python Tools/Blender/render_kit_preview.py <pack.blend> <out.png>      # with `pip install bpy`

<pack.blend> is the file written by build_first_asset_pack.py. Uses Cycles on the CPU so it
also works on machines without a GPU (about 15 s at 1280x720).
"""
import math
import sys

import bpy
from mathutils import Vector
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
bpy.ops.wm.open_mainfile(filepath=ARGS[0])
src={o.name:o for o in bpy.data.objects if o.name.startswith('SM_')}
for o in list(bpy.data.objects): o.hide_render=True
coll=bpy.data.collections.new('Street'); bpy.context.scene.collection.children.link(coll)
def put(name,x,y,z=0,rz=0):
    o=bpy.data.objects.new(name+'_i',src[name].data); o.location=(x,y,z); o.rotation_euler=(0,0,math.radians(rz)); coll.objects.link(o)
# street along X: road y -7..0, curb 0..3, building facade at y=3
for i in range(-1,4):
    put('SM_Tokyo_Road_Segment_01',i*4,-7); put('SM_Tokyo_Sidewalk_Curb_01',i*4,0)
row=['SM_Tokyo_Wall_Window_01','SM_Tokyo_Wall_Doorway_01','SM_Tokyo_Wall_Window_01','SM_Tokyo_Wall_Straight_01']
for i,n in enumerate(row):
    put(n,i*4,3,0.15); put('SM_Tokyo_Wall_Window_01' if i!=3 else 'SM_Tokyo_Wall_Straight_01',i*4,3,3.65)
put('SM_Tokyo_Wall_Corner_01',-1.0,3,0.15); put('SM_Tokyo_Wall_Corner_01',-1.0,3,3.65)
put('SM_Prop_VendingMachine_01',3.4,2.6,0.15); put('SM_Prop_UtilityBox_01',9.5,1.0,0.15)
put('SM_Prop_SignFrame_01',4.2,3,0.15); put('SM_Prop_SignFrame_01',12.2,3,0.15)
# materials
for m in bpy.data.materials:
    m.use_nodes=True; nt=m.node_tree; b=nt.nodes.get('Principled BSDF')
    if b is None: continue
    b.inputs['Base Color'].default_value=m.diffuse_color
    if 'Emissive' in m.name:
        b.inputs['Emission Color'].default_value=(1.0,0.2,0.6,1) if 'Sign' in m.name else (0.2,0.8,1.0,1)
        b.inputs['Emission Strength'].default_value=6
    if 'Asphalt' in m.name: b.inputs['Roughness'].default_value=0.15
    if 'Glass' in m.name: b.inputs['Base Color'].default_value=(0.05,0.08,0.1,1); b.inputs['Roughness'].default_value=0.05
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=48; sc.cycles.device='CPU'
sc.render.resolution_x=1280; sc.render.resolution_y=720
w=bpy.data.worlds.new('W'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(0.02,0.025,0.06,1); w.node_tree.nodes['Background'].inputs[1].default_value=1.0
ld=bpy.data.lights.new('moon','SUN'); ld.energy=1.2; ld.color=(0.7,0.75,1.0); l=bpy.data.objects.new('moon',ld); l.rotation_euler=(math.radians(50),0,math.radians(-30)); coll.objects.link(l)
pd=bpy.data.lights.new('street','POINT'); pd.energy=1500; pd.color=(1,0.75,0.45); p=bpy.data.objects.new('lamp',pd); p.location=(6,-1,5); coll.objects.link(p)
cd=bpy.data.cameras.new('cam'); cd.lens=24; cam=bpy.data.objects.new('cam',cd); coll.objects.link(cam); sc.camera=cam
cam.location=(-4.5,-6.0,1.7); d=Vector((7,3,2.8))-cam.location; cam.rotation_euler=d.to_track_quat('-Z','Y').to_euler()
sc.render.filepath=ARGS[1]; bpy.ops.render.render(write_still=True)
