# ChatGPT がユーザーのために作った住宅インテリアの台本（okayama-life-blender-residences.zip の build_residential.py）から、
# 家具・水回り・建具などの形を作る部分だけを取り出したもの。ユーザーが「真似して使っていい」と渡したもの。
# 変えた所: init() はシーンを消さずに材質だけ作る。木目などの絵のノードに "albedo" と名前を付ける（焼き込みの台本が使う）。
# 座標は Blender（Z が上）。ゲームの (x, y, z) は Blender の (x, -z, y)。
import bpy, math, random, os, sys, json
from mathutils import Vector
from math import sin,cos,pi
import numpy as np
random.seed(23)
M={}; group=None; decks=[]; ceiling=[]; roof=[]; lights=[]
def mat(name,c,rough=.55,metal=0,alpha=1):
 m=bpy.data.materials.new(name);m.diffuse_color=(*c,alpha);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal;p.inputs['Alpha'].default_value=alpha
 if alpha<1: m.surface_render_method='DITHERED'
 M[name]=m;return m
def texmat(name,c,rough,kind,seed):
 m=mat(name,c,rough); rng=np.random.default_rng(seed); n=512; y,x=np.mgrid[0:n,0:n]/n
 if kind=='wood':   # まっすぐな木目（行ごとの濃さを少しずつ変え、横にゆっくり揺らす）
  g=np.convolve(rng.normal(size=n*2),np.ones(4)/4,'same')[:n]; ix=((np.arange(n)[:,None]+(3*np.sin(np.arange(n)[None,:]/n*2*pi*2+rng.uniform(0,6)))).astype(int))%n
  f=.045*g[ix]+.008*rng.normal(size=(n,n))
 elif kind=='cloth':f=.021*np.sin(x*2*pi*128)*np.sin(y*2*pi*128)+.016*rng.normal(size=(n,n))
 elif kind=='stone':f=.022*np.sin((x+y)*18+2*np.sin(x*9))+ .014*rng.normal(size=(n,n))
 else:f=.012*rng.normal(size=(n,n))
 arr=np.empty((n,n,4),dtype=np.float32)
 for i in range(3):arr[:,:,i]=np.clip(c[i]+f,0,1)**(1/2.2)
 arr[:,:,3]=1;im=bpy.data.images.new(name+'_color',width=n,height=n,alpha=False);im.pixels.foreach_set(arr.ravel());im.pack()
 nodes=m.node_tree.nodes;t=nodes.new('ShaderNodeTexImage');t.name='albedo';t.image=im;m.node_tree.links.new(t.outputs['Color'],nodes.get('Principled BSDF').inputs['Base Color']);return m
def init():
 M.clear();ceiling.clear();roof.clear();decks.clear();lights.clear()
 for k,c,r,metal in [('wall',(.77,.76,.70),.85,0),('white',(.88,.87,.81),.55,0),('ceiling',(.89,.88,.83),.88,0),('trim',(.79,.78,.72),.55,0),('black',(.025,.028,.031),.36,0),('metal',(.32,.35,.37),.25,.83),('chrome',(.65,.67,.68),.15,.93),('counter',(.82,.80,.74),.31,0),('ceramic',(.89,.88,.84),.26,0),('navy',(.055,.10,.14),.8,0),('sage',(.22,.32,.24),.8,0),('rust',(.48,.20,.11),.8,0),('tan',(.55,.40,.22),.7,0),('leaf',(.09,.25,.08),.65,0),('leaf2',(.21,.39,.10),.68,0),('soil',(.09,.057,.035),.9,0),('concrete',(.35,.36,.35),.9,0),('roof',(.085,.10,.13),.64,0),('outside',(.65,.62,.55),.7,0),('screen',(.014,.021,.027),.18,.2),('water',(.19,.31,.32),.13,.2),('paper',(.87,.84,.73),.85,0),('blue',(.12,.27,.43),.55,0),('red',(.56,.09,.07),.6,0),('yellow',(.76,.52,.12),.65,0),('pink',(.54,.36,.31),.77,0)]:mat(k,c,r,metal)
 for k,c,kind in [('oak',(.47,.30,.15),'wood'),('darkwood',(.23,.135,.072),'wood'),('floor1',(.48,.31,.175),'wood'),('floor2',(.52,.35,.20),'wood'),('floor3',(.45,.285,.155),'wood'),('linen',(.67,.65,.57),'cloth'),('sofa',(.43,.46,.43),'cloth'),('curtain',(.83,.81,.72),'cloth'),('rug',(.50,.48,.40),'cloth'),('tile',(.62,.62,.57),'stone'),('tatami',(.42,.46,.25),'cloth'),('stone',(.62,.60,.54),'stone')]:texmat(k,c,.79 if kind=='cloth' else .48,kind,len(M))
 mat('glass',(.57,.71,.76),.12,0,.18);mat('mirror',(.65,.69,.70),.05,1)
 m=mat('lamp',(.94,.86,.65),.35);p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Emission Color'].default_value=(1,.80,.51,1);p.inputs['Emission Strength'].default_value=2.5
def col(name):
 global group
 group=bpy.data.collections.new(name);bpy.context.scene.collection.children.link(group)
def put(o,name,material):
 o.name=name
 if group:
  for c in list(o.users_collection):c.objects.unlink(o)
  group.objects.link(o)
 if material:o.data.materials.append(M[material])
 return o
def box(name,loc,size,m='white',bev=.015,rot=0):
 sx,sy,sz=[v/2 for v in size]
 verts=[(-sx,-sy,-sz),(sx,-sy,-sz),(sx,sy,-sz),(-sx,sy,-sz),(-sx,-sy,sz),(sx,-sy,sz),(sx,sy,sz),(-sx,sy,sz)]
 faces=[(3,2,1,0),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)]
 me=bpy.data.meshes.new(name);me.from_pydata(verts,[],faces);me.update();uv=me.uv_layers.new(name='UVMap')
 dims=[(2*sx,2*sy),(2*sx,2*sz),(2*sy,2*sz),(2*sx,2*sz),(2*sy,2*sz),(2*sx,2*sy)]   # 面の大きさに合わせて絵を繰り返す（0.7 m で 1 枚。大きな面で木目が伸びないように）
 for poly in me.polygons:
  du,dv=[max(.05,v/.7) for v in dims[poly.index]]
  for i,li in enumerate(poly.loop_indices):uv.data[li].uv=[(0,0),(du,0),(du,dv),(0,dv)][i]
 o=bpy.data.objects.new(name,me);group.objects.link(o);o.location=loc;o.rotation_euler[2]=rot;o.data.materials.append(M[m])
 if bev and min(size)>bev*1.2:
  mod=o.modifiers.new('soft edges','BEVEL');mod.width=min(bev,min(size)*.19);mod.segments=2 if max(size)>.5 and bev>=.02 else 1;mod.affect='EDGES'
  mod=o.modifiers.new('weighted normals','WEIGHTED_NORMAL')
 return o
def cyl(name,loc,r,depth,m='metal',verts=24,rot=None,r2=None):
 if r2 is None:bpy.ops.mesh.primitive_cylinder_add(vertices=verts,radius=r,depth=depth,location=loc)
 else:bpy.ops.mesh.primitive_cone_add(vertices=verts,radius1=r,radius2=r2,depth=depth,location=loc)
 o=put(bpy.context.object,name,m)
 if rot:o.rotation_euler=rot
 for p in o.data.polygons:p.use_smooth=True
 mod=o.modifiers.new('rounded rim','BEVEL');mod.width=min(.006,r*.13,depth*.15);mod.segments=1
 return o
def ball(name,loc,scale,m='leaf'):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,location=loc);o=bpy.context.object;o.scale=scale;put(o,name,m)
 for p in o.data.polygons:p.use_smooth=True
 return o
def line(name,a,b,r,m='metal'):
 a,b=Vector(a),Vector(b);o=cyl(name,(a+b)/2,r,(b-a).length,m,12);o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler();return o
def wall_h(name,y,x1,x2,z=0,h=2.62,t=.13,m='wall'):
 if x2-x1<.015:return
 box(name,((x1+x2)/2,y,z+h/2),(x2-x1,t,h),m,.005)
 if z==0 and h>1:
  for s in [-1,1]:box('baseboard',((x1+x2)/2,y+s*(t/2+.009),.045),(x2-x1,.018,.09),'trim',.004)
def wall_v(name,x,y1,y2,z=0,h=2.62,t=.13,m='wall'):
 if y2-y1<.015:return
 box(name,(x,(y1+y2)/2,z+h/2),(t,y2-y1,h),m,.005)
 if z==0 and h>1:
  for s in [-1,1]:box('baseboard',(x+s*(t/2+.009),(y1+y2)/2,.045),(.018,y2-y1,.09),'trim',.004)
def wh(y,a,b,holes):
 cur=a
 for x,w,lo,hi,typ in sorted(holes):
  l=x-w/2;r=x+w/2;wall_h('wall',y,cur,l);wall_h('over opening',y,l,r,hi,2.62-hi)
  if lo>0:wall_h('under window',y,l,r,0,lo)
  if typ=='window':window_h(x,y,w,lo,hi)
  else:door_h(x,y,w,hi,typ)
  cur=r
 wall_h('wall',y,cur,b)
def wv(x,a,b,holes):
 cur=a
 for y,w,lo,hi,typ in sorted(holes):
  l=y-w/2;r=y+w/2;wall_v('wall',x,cur,l);wall_v('over opening',x,l,r,hi,2.62-hi)
  if lo>0:wall_v('under window',x,l,r,0,lo)
  if typ=='window':
   box('window glass',(x,y,(lo+hi)/2),(.018,w-.10,hi-lo-.09),'glass',.002)
   for q in [l+.035,y,r-.035]:box('window vertical frame',(x,q,(lo+hi)/2),(.13,.045,hi-lo),'black',.005)
   for q in [lo+.03,hi-.03]:box('window horizontal frame',(x,y,q),(.13,w,.06),'black',.005)
  else:
   for q in [l+.025,r-.025]:box('door jamb',(x,q,hi/2),(.17,.05,hi),'oak',.006)
   box('door header',(x,y,hi),(.17,w,.06),'oak',.005)
   # pocket/sliding door parked along partition, leaving full traversable opening
   box('open sliding door',(x+.085,r+w/2-.04,hi/2),(.045,w-.08,hi-.04),'oak',.008)
   box('recessed pull',(x+.112,r+.11,1.04),(.018,.04,.12),'metal',.004)
  cur=r
 wall_v('wall',x,cur,b)
def window_h(x,y,w,lo,hi):
 box('glazing',(x,y,(lo+hi)/2),(w-.09,.022,hi-lo-.08),'glass',.002)
 for q in [x-w/2+.035,x,x+w/2-.035]:box('sash vertical',(q,y,(lo+hi)/2),(.045,.14,hi-lo),'black',.005)
 for q in [lo+.03,hi-.03]:box('sash horizontal',(x,y,q),(w,.14,.06),'black',.005)
 box('window sill',(x,y+.02,lo),(w+.12,.22,.04),'trim',.006)
def door_h(x,y,w,hi,typ):
 for q in [x-w/2+.025,x+w/2-.025]:box('door jamb',(q,y,hi/2),(.05,.17,hi),'oak',.006)
 box('door header',(x,y,hi),(w,.17,.055),'oak',.005)
 if typ=='entry':
  # aperture left open; metal door at 90 degrees
  box('entry door opened',(x-w/2+.04,y-.38,hi/2),(.055,w-.07,hi-.04),'darkwood',.008)
  box('entry handle',(x-w/2+.075,y-.65,1.04),(.03,.12,.028),'chrome',.006)
 else:
  box('door pocket leaf',(x+w/2+w/2-.05,y+.085,hi/2),(w-.08,.045,hi-.04),'oak',.008)
  box('door pull',(x+w/2+.1,y+.11,1.04),(.04,.02,.11),'metal',.003)
def floor(name,x1,x2,y1,y2,style='wood'):
 if style=='wood':
  # actual plank seams, randomized stagger
  box('structural floor',((x1+x2)/2,(y1+y2)/2,-.07),(x2-x1,y2-y1,.14),'concrete',0)
  y=y1; j=0
  while y<y2-.02:
   w=min(.19,y2-y); x=x1; first=.45+(j%3)*.43
   while x<x2-.015:
    l=min(first if x==x1 else 1.38,x2-x);box('oak flooring', (x+l/2,y+w/2,.008),(max(.005,l-.006),max(.005,w-.004),.016),random.choice(['floor1','floor2','floor3']),.001)
    x+=l
   y+=w;j+=1
 elif style=='tile':
  box('tile base',((x1+x2)/2,(y1+y2)/2,.013),(x2-x1,y2-y1,.026),'concrete',0)
  x=x1
  while x<x2-.01:
   w=min(.31,x2-x); y=y1
   while y<y2-.01:
    d=min(.31,y2-y);box('porcelain tile',(x+w/2,y+d/2,.027),(w-.006,d-.006,.019),'tile',.002);y+=d
   x+=w
 elif style=='tatami':
  for i in range(3):
   for j in range(2):
    w=(x2-x1)/3;d=(y2-y1)/2;box('tatami mat',(x1+(i+.5)*w,y1+(j+.5)*d,.045),(w-.012,d-.012,.075),'tatami',.008)
    for s in [-1,1]:box('tatami woven border',(x1+(i+.5)*w+s*(w/2-.025),y1+(j+.5)*d,.085),(.045,d-.012,.008),'sage',.001)
def light(name,loc,energy,size=1,color=(1,.88,.72),target=None):
 bpy.ops.object.light_add(type='AREA',location=loc);o=bpy.context.object;o.name=name;o.data.energy=energy;o.data.shape='DISK';o.data.size=size;o.data.color=color
 if target:o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
 lights.append(o);return o
def pendant(x,y,z=2.25):
 line('pendant cable',(x,y,2.62),(x,y,z),.006,'black');cyl('pendant shade',(x,y,z-.09),.22,.18,'white',48,r2=.14);cyl('diffuser',(x,y,z-.184),.19,.015,'lamp',40);light('pendant pool',(x,y,z-.20),55,.34)
def downlight(x,y):
 cyl('recessed light',(x,y,2.58),.070,.026,'white',32);cyl('lit diffuser',(x,y,2.562),.049,.008,'lamp',32);light('downlight',(x,y,2.53),34,.085)
def curtain(x,y,w):
 # two gathered pleated panels beside glass, leaving middle open
 box('curtain track',(x,y+.13,2.49),(w+.28,.035,.04),'white',.003)
 for side in [-1,1]:
  x0=x+side*(w/2-.02);width=.40;verts=[];faces=[];nx=36;nz=12
  for j in range(nz+1):
   z=.13+(2.33*j/nz)
   for i in range(nx+1):
    u=i/nx; xx=x0+(u-.5)*width;yy=y+.15+.046*sin(u*pi*14)+.014*sin(j/nz*pi*3+u*9);verts.append((xx,yy,z))
  for j in range(nz):
   for i in range(nx):
    q=j*(nx+1)+i;faces.append((q,q+1,q+nx+2,q+nx+1))
  mesh=bpy.data.meshes.new('fabric mesh');mesh.from_pydata(verts,[],faces);mesh.update();o=bpy.data.objects.new('pleated curtain',mesh);group.objects.link(o);mesh.materials.append(M['curtain']);s=o.modifiers.new('fabric thickness','SOLIDIFY');s.thickness=.008
def plant(x,y,s=1):
 cyl('ceramic planter',(x,y,.22*s),.18*s,.44*s,'ceramic',32,r2=.23*s);cyl('soil',(x,y,.44*s),.19*s,.015,'soil',28)
 for j in range(6):
  a=j*pi*2/6;top=(x+.16*s*cos(a),y+.16*s*sin(a),(.92+.13*(j%3))*s);line('stem',(x,y,.42*s),top,.009*s,'leaf')
  for k in range(3):
   f=.45+.18*k;cx=x+(top[0]-x)*f;cy=y+(top[1]-y)*f;zz=.42*s+(top[2]-.42*s)*f
   o=ball('leaf',(cx+.10*s*cos(a),cy+.10*s*sin(a),zz),(.16*s,.07*s,.021*s),random.choice(['leaf','leaf2']));o.rotation_euler=(.3, .45, a)
def book(x,y,z,w=.12,d=.18,h=.027,m='navy',rot=0):
 box('book',(x,y,z+h/2),(w,d,h),m,.003,rot);box('pages',(x,y,z+h/2),(w*.91,d*.91,h*.70),'paper',.002,rot)
def mug(x,y,z,m='white'):
 cyl('mug',(x,y,z+.05),.042,.10,m,24);cyl('coffee',(x,y,z+.101),.035,.004,'darkwood',24)
 bpy.ops.mesh.primitive_torus_add(major_radius=.030,minor_radius=.007,major_segments=20,minor_segments=8,location=(x+.051,y,z+.055),rotation=(pi/2,0,0));put(bpy.context.object,'mug handle',m)
def plate(x,y,z):
 cyl('ceramic plate',(x,y,z+.016),.105,.025,'ceramic',32,r2=.125);cyl('plate center',(x,y,z+.029),.082,.005,'white',32)
def rug(x,y,w,d):
 box('woven area rug',(x,y,.034),(w,d,.035),'rug',.012)
 for i in range(2):
  for j in range(2):box('rug woven border',(x+(i*2-1)*(w/2-.045),y+(j*2-1)*(d/2-.045),.053),(.035,.035,.006),'linen',0)
def sofa(x,y,w=2.25,rot=0):
 def p(a,b,z):return (x+a*cos(rot)-b*sin(rot),y+a*sin(rot)+b*cos(rot),z)
 box('sofa upholstered plinth',p(0,0,.28),(w,.89,.30),'sofa',.09,rot)
 for a in [-w/2+.10,w/2-.10]:
  for b in [-.32,.32]:box('sofa timber foot',p(a,b,.095),(.09,.09,.16),'darkwood',.01,rot)
 box('sofa back structure',p(0,.36,.63),(w,.18,.73),'sofa',.085,rot)
 for a in [-w/2+.12,w/2-.12]:box('rolled sofa arm',p(a,0,.51),(.24,.84,.47),'sofa',.10,rot)
 n=3
 for i in range(n):
  a=(i-(n-1)/2)*(w-.49)/n
  box('seat cushion',p(a,-.07,.46),((w-.50)/n-.015,.66,.18),'sofa',.075,rot)
  o=box('back cushion',p(a,.22,.77),((w-.51)/n-.018,.22,.47),'linen',.09,rot);o.rotation_euler[0]=-.10
 for a,m in [(-w*.29,'rust'),(w*.28,'sage')]:
  o=box('throw pillow',p(a,.05,.71),(.35,.15,.35),m,.075,rot);o.rotation_euler[1]=.12
def table(x,y,w,d,h=.73,m='oak'):
 box('table top',(x,y,h),(w,d,.045),m,.022)
 for a in [-1,1]:
  for b in [-1,1]:box('table leg',(x+a*(w/2-.11),y+b*(d/2-.10),h/2),(.055,.055,h-.045),'darkwood',.008)
def chair(x,y,rot=0):
 def p(a,b,z):return(x+a*cos(rot)-b*sin(rot),y+a*sin(rot)+b*cos(rot),z)
 box('chair seat',p(0,0,.45),(.43,.43,.07),'oak',.036,rot)
 box('chair seat upholstery',p(0,-.025,.49),(.39,.36,.055),'linen',.025,rot)
 for a in [-.16,.16]:
  for b in [-.16,.16]:line('chair leg',p(a,b,.44),p(a*1.15,b*1.12,.03),.026,'darkwood')
  line('chair upright',p(a,.16,.42),p(a,.20,.86),.025,'oak')
 box('curved backrest',p(0,.21,.80),(.42,.065,.18),'oak',.025,rot)
def cabinet(x,y,w,d,h=0.73,m='oak'):
 box('cabinet carcass',(x,y,h/2+.06),(w,d,h),m,.009)
 n=max(1,round(w/.45))
 for i in range(n):
  xx=x+(i-(n-1)/2)*w/n;box('cabinet door',(xx,y-d/2-.016,h/2+.06),(w/n-.014,.028,h-.025),m,.006)
  box('cabinet pull',(xx,y-d/2-.038,h-.07),(.12,.026,.018),'metal',.005)
 box('cabinet top',(x,y,h+.075),(w+.035,d+.03,.045),'counter',.012)
def kitchen(x,y,w=3.1):
 # wall backing north, facing south
 cabinet(x,y,w,.62,.81,'oak')
 box('worktop',(x,y,.91),(w+.06,.67,.045),'stone',.012)
 # sink basin depressed visually with rim and dark bottom; no Boolean countertop visible in recess via inset
 box('sink recessed bowl',(x-.66,y,.933),(.62,.43,.018),'metal',.025)
 box('sink inset',(x-.66,y,.945),(.49,.32,.013),'black',.035)
 for a in [-1,1]:box('stainless sink rim',(x-.66+a*.275,y,.956),(.04,.43,.02),'chrome',.009)
 line('tap riser',(x-.66,y+.23,.95),(x-.66,y+.23,1.23),.018,'chrome');line('tap spout',(x-.66,y+.23,1.23),(x-.66,y+.04,1.23),.016,'chrome');line('tap nozzle',(x-.66,y+.04,1.23),(x-.66,y+.04,1.16),.014,'chrome')
 box('IH glass',(x+.75,y,.94),(.60,.50,.022),'screen',.012)
 for a,b in [(-.14,.10),(.14,.10),(0,-.12)]:
  bpy.ops.mesh.primitive_torus_add(major_radius=.092,minor_radius=.003,major_segments=32,minor_segments=6,location=(x+.75+a,y+b,.954));put(bpy.context.object,'IH cooking ring','metal')
 box('backsplash',(x,y+.335,1.15),(w,.035,.46),'tile',.008)
 for i in range(3):box('upper cabinet',(x-w/2+.33+i*.65,y+.10,1.96),(.63,.36,.60),'white',.008)
 box('extractor hood',(x+.75,y+.04,1.74),(.72,.52,.14),'metal',.018);box('hood chimney',(x+.75,y+.16,2.14),(.28,.30,.70),'metal',.009)
 # kitchen objects
 box('cutting board',(x+.05,y-.05,.966),(.28,.19,.025),'oak',.01);mug(x+.01,y+.18,.94,'sage')
 for i,m in enumerate(['red','yellow','sage']):
  cyl('condiment jar',(x-.20-i*.09,y+.22,.99),.032,.10,m,18);cyl('jar lid',(x-.20-i*.09,y+.22,1.045),.034,.015,'black',18)
def fridge(x,y):
 box('refrigerator',(x,y,.94),(.68,.68,1.88),'white',.04)
 for z,h in [(1.28,1.05),(.38,.67)]:box('fridge door',(x,y-.35,z),(.65,.05,h),'white',.025);box('fridge handle',(x+.24,y-.39,z+.15),(.035,.045,.32),'metal',.009)
 box('fridge control',(x+.08,y-.38,1.51),(.12,.015,.07),'screen',.008)
def dining(x,y):
 table(x,y,1.48,.86)
 for xx in [-.43,.43]:
  chair(x+xx,y-.72,pi);chair(x+xx,y+.72,0)
 for xx in [-.44,.44]:
  for yy in [-.23,.23]:plate(x+xx,y+yy,.76);mug(x+xx+.13,y+yy,.76,'white')
 cyl('vase',(x,y,.89),.065,.24,'ceramic',24,r2=.04)
 for i in range(4):line('flower stem',(x,y,.98),(x+.08*cos(i*1.7),y+.08*sin(i*1.7),1.20+.04*i),.005,'leaf');ball('flower',(x+.08*cos(i*1.7),y+.08*sin(i*1.7),1.20+.04*i),(.04,.04,.034),'pink')
 pendant(x,y)
def living(x,y):
 rug(x,y,2.65,2.05)
 sofa(x,y-.62,2.25,pi)
 table(x,y+.07,1.13,.52,.40,'oak')
 book(x-.27,y+.07,.425,.20,.22,.03,'navy',.12);mug(x+.22,y+.08,.425)
 cabinet(x,y+1.16,1.80,.36,.32,'oak')
 box('TV',(x,y+1.15,.84),(1.29,.055,.73),'black',.012);box('TV screen',(x,y+1.115,.84),(1.23,.009,.68),'screen',.004)
 for a in [-.42,.42]:box('TV foot',(x+a,y+1.14,.443),(.22,.16,.033),'black',.005)
 plant(x+1.43,y+1.03,.86)
def bed(x,y,w=1.4):
 box('bed frame',(x,y,.245),(w+0.10,2.08,.29),'oak',.03)
 for xx in [-w/2+.10,w/2-.10]:
  for yy in [-.85,.85]:box('bed legs',(x+xx,y+yy,.10),(.085,.085,.18),'darkwood',.01)
 box('mattress',(x,y,.445),(w,1.99,.22),'white',.085);box('headboard',(x,y+.99,.65),(w+.13,.10,1.18),'oak',.045)
 box('duvet',(x,y-.29,.59),(w-.03,1.30,.16),'linen',.09)
 for i in range(2 if w>1.1 else 1):
  xx=x+(i-.5)*w*.48 if w>1.1 else x
  box('pillow',(xx,y+.62,.61),(w*.44 if w>1.1 else .64,.42,.16),'white',.07)
 box('folded blanket',(x,y-.73,.69),(w-.04,.39,.07),'sage',.025)
def closet(x,y,w=1.40):
 box('wardrobe',(x,y,1.16),(w,.59,2.28),'oak',.009)
 for a in [-1,1]:
  box('wardrobe sliding panel',(x+a*w/4,y-.309,1.17),(w/2-.012,.037,2.23),'white',.008)
  box('wardrobe pull',(x+a*.075,y-.34,1.10),(.035,.025,.25),'metal',.007)
def desk(x,y):
 table(x,y,1.02,.52,.74)
 box('monitor',(x,y+.15,1.11),(.53,.04,.32),'black',.009);box('monitor display',(x,y+.125,1.11),(.50,.008,.29),'screen',.004)
 box('monitor stand',(x,y+.15,.89),(.045,.05,.12),'black',.004);box('keyboard',(x,y-.09,.78),(.38,.12,.022),'black',.004)
 chair(x,y-.51,pi);book(x+.35,y+.03,.78,.15,.16,.025,'navy')
def bath(x,y):
 # freestanding deep Japanese tub: actual hollow geometry using layers, tub footprint 1.45x.78
 box('tub base',(x,y,.11),(1.44,.77,.18),'ceramic',.04)
 for s in [-1,1]:
  box('tub long side',(x,y+s*.34,.39),(1.44,.10,.48),'ceramic',.04)
  box('tub end',(x+s*.67,y,.39),(.10,.78,.48),'ceramic',.04)
  box('tub rim long',(x,y+s*.34,.62),(1.49,.14,.075),'white',.025);box('tub rim end',(x+s*.67,y,.62),(.14,.78,.075),'white',.025)
 box('tub interior base',(x,y,.21),(1.22,.58,.08),'white',.025)
 line('tub tap',(x+.55,y+.30,.65),(x+.55,y+.30,.86),.019,'chrome');line('spout',(x+.55,y+.30,.86),(x+.55,y+.12,.86),.017,'chrome')
def sink(x,y):
 cabinet(x,y,.70,.48,.75,'white')
 box('basin bowl',(x,y,.85),(.62,.42,.045),'ceramic',.034);box('basin inset',(x,y,.874),(.44,.28,.012),'tile',.035);line('spout',(x,y+.14,.88),(x,y+.14,1.07),.016,'chrome');line('spout head',(x,y+.14,1.07),(x,y+.04,1.07),.015,'chrome')
 box('mirror',(x,y+.26,1.36),(.59,.024,.73),'mirror',.008)
def washer(x,y):
 box('washer body',(x,y,.47),(.59,.63,.91),'white',.036)
 cyl('washer door',(x,y-.325,.46),.21,.045,'chrome',48,rot=(pi/2,0,0));cyl('washer door glass',(x,y-.35,.46),.163,.022,'screen',48,rot=(pi/2,0,0))
 box('washer display',(x+.08,y-.322,.79),(.32,.018,.10),'black',.008);cyl('selector',(x-.17,y-.344,.79),.052,.026,'metal',24,rot=(pi/2,0,0))
def toilet(x,y):
 box('toilet pedestal',(x,y,.22),(.39,.58,.43),'ceramic',.10)
 box('toilet tank',(x,y+.23,.60),(.40,.18,.52),'ceramic',.045)
 o=ball('toilet bowl',(x,y-.07,.43),(.25,.34,.13),'ceramic');box('toilet seat lid',(x,y-.065,.54),(.40,.49,.047),'white',.07)
 box('flush button',(x,y+.23,.865),(.09,.06,.019),'chrome',.006)
def genkan(x,y):
 box('shoe storage',(x-.50,y,.64),(.36,1.11,1.28),'oak',.012)
 for z in [.32,.72,1.10]:box('shoe cabinet pulls',(x-.30,y,z),(.023,.10,.022),'metal',.004)
 for i in range(2):
  for j in range(2):box('slippers',(x+.13+i*.15,y-.13+j*.18,.055),(.105,.23,.06),'tan',.035)
 box('entrance mat',(x+.15,y+.38,.027),(.62,.47,.018),'rug',.01)
def art(x,y,z,w=.55,h=.45):
 box('frame',(x,y,z),(w,.038,h),'darkwood',.009);box('mat board',(x,y-.025,z),(w-.06,.012,h-.06),'white',.002)
 for i,c in enumerate(['sage','tan','navy']):box('abstract print',(x-w*.18+i*w*.17,y-.033,z-.08+i*.059),(w*.19,.008,h*.30),c,.002)
def aircon(x,y):
 box('split AC',(x,y,2.32),(.87,.24,.29),'white',.045);box('air outlet',(x,y-.13,2.24),(.76,.018,.035),'black',.005)
def exterior_plant(x,y):
 plant(x,y,1.4)
def camera(name,loc,target,lens=25):
 bpy.ops.object.camera_add(location=loc);o=bpy.context.object;o.name=name;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();o.data.lens=lens;o.data.clip_end=200;return o
def setup_scene():
 s=bpy.context.scene;s.unit_settings.system='METRIC';s.render.engine='CYCLES';s.cycles.samples=48;s.cycles.use_denoising=False;s.cycles.max_bounces=7;s.cycles.diffuse_bounces=3;s.cycles.glossy_bounces=3;s.cycles.transparent_max_bounces=8;s.render.resolution_x=960;s.render.resolution_y=640;s.render.resolution_percentage=100;s.render.image_settings.file_format='PNG';s.render.threads_mode='FIXED';s.render.threads=8
 s.world.use_nodes=True;bg=s.world.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.55,.68,.90,1);bg.inputs[1].default_value=.38
 s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
 bpy.ops.object.light_add(type='SUN', location=(0,-8,10));o=bpy.context.object;o.rotation_euler=(math.radians(33),math.radians(-23),math.radians(-18));o.data.energy=2.4;o.data.angle=.12

def placed(fn, x, y, rot=0.0, *a, **k):
 """fn を原点・向き 0 で作り、できた物をまとめて (x, y) に動かし Z 軸で rot 回す（Blender の座標）"""
 from mathutils import Matrix
 before=set(bpy.data.objects); fn(0.0, 0.0, *a, **k)
 bpy.context.view_layer.update()   # 置いたばかりの物の matrix_world を最新にする（しないと原点に飛ぶ）
 T=Matrix.Translation((x, y, 0))@Matrix.Rotation(rot, 4, 'Z')
 for o in bpy.data.objects:
  if o not in before and o.parent is None: o.matrix_world=T@o.matrix_world
