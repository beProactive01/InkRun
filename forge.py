"""Build an original articulated interceptor in Blender. Run in background with --factory-startup."""
import bpy, bmesh, math, struct, os, json
from math import sin, cos, pi, sqrt
from mathutils import Vector as V, Matrix as M
from mathutils.bvhtree import BVHTree

bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
root=os.path.dirname(os.path.abspath(__file__))
R,D,B,A,S,W,Y,C,H=0xd01c32,0xa8182c,0x161929,0x393e53,0x8898ad,0xf7ebd6,0xffa41a,0x50ffff,0x0c101b
parts={}; palette={}; parents={}
def axis(v): return V((v[0],-v[2],v[1]))
def pivot(name, pos, parent=None, tilt=0):
    ob=bpy.data.objects.new(name,None)
    ob.empty_display_type='PLAIN_AXES';ob.empty_display_size=.085
    scene.collection.objects.link(ob)
    ob.parent=parents.get(parent);ob.location=axis(pos)
    ob.rotation_euler.x=tilt
    parents[name]=ob
    return ob
def use(name):
    global part
    part=name
    parts[name]=[]
def piece(name,col,verts,faces,bev=0,smooth=False):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([axis(v) for v in verts],[],faces)
    bm=bmesh.new();bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    if bev:
        bmesh.ops.bevel(bm,geom=[e for e in bm.edges if e.calc_face_angle(0)>.54],offset=bev,segments=2,affect='EDGES',clamp_overlap=True)
    for f in bm.faces: f.smooth=smooth or bool(bev)
    for e in bm.edges:e.smooth=e.calc_face_angle(0)<.93
    bm.to_mesh(mesh);bm.free();mesh.update()
    if col not in palette:
        m=bpy.data.materials.new('coat_%06x'%col)
        m.diffuse_color=tuple((((col>>k)&255)/255)**2.2 for k in (16,8,0))+(1,)
        palette[col]=m
    mesh.materials.append(palette[col])
    ob=bpy.data.objects.new(name,mesh);scene.collection.objects.link(ob)
    ob.parent=parents[part];parts[part].append((mesh,col))
def hull(name,col,rings,bev=0,smooth=True):
    n=len(rings[0]);end=(len(rings)-1)*n
    faces=[list(range(n))[::-1],list(range(end,end+n))]
    for j in range(0,end,n):
        for k in range(n):
            i=j+k;l=j+(k+1)%n
            faces.append((i,l,l+n,i+n))
    piece(name,col,sum(rings,[]),faces,bev,smooth)
def shell(name,col,profile,ex=.78,bev=.008,n=24):
    # Cubic Hermite section loft. One shared tangent per profile knot keeps
    # the silhouette and the clearcoat reflection smooth across sections.
    def p(x): return math.copysign(abs(x)**ex,x)
    knots=[row if len(row)==6 else (*row,0.) for row in profile]
    def tangent(i,k):
        a,b=knots[max(0,i-1)],knots[min(i+1,len(knots)-1)]
        return (b[k]-a[k])/(b[0]-a[0])
    def sample(i,u):
        a,b=knots[i],knots[i+1]
        h=b[0]-a[0]
        return [a[k]+(b[k]-a[k])*u*u*(3-2*u)+h*u*(1-u)*((1-u)*tangent(i,k)-u*tangent(i+1,k)) for k in range(6)]
    segments=4 if col in (R,D,A) else 2
    n=2*n if col in (R,D,A) else n
    rows=[sample(i,j/segments) for i in range(len(knots)-1) for j in range(segments)]+[knots[-1]]
    rings=[]
    for y,x,z,w,d,slope in rows:
        rings.append([(x+w*p(cos(a*2*pi/n)),y+slope*p(sin(a*2*pi/n)),z+d*p(sin(a*2*pi/n))) for a in range(n)])
    hull(name,col,rings,bev)

def inlay(name,col,pts,radius):
    # Form a continuous tubular bead running over the curved panel.
    P=list(map(V,pts));rings=[]
    for i,o in enumerate(P):
        t=(P[min(i+1,len(P)-1)]-P[max(0,i-1)]).normalized()
        x=t.cross(V((0,0,1))).normalized();y=t.cross(x)
        rings.append([o+radius*(x*cos(a*pi/4)+y*sin(a*pi/4)) for a in range(8)])
    hull(name,col,rings)

def box(col,pos,dims,bev=0,angle=0,name='Panel'):
    x,y,z=pos;w,h,d=[a*.5 for a in dims]
    hull(name,col,[[(x+u*cos(angle)-v*sin(angle),y+u*sin(angle)+v*cos(angle),z+k) for u,v in [(-w,-h),(w,-h),(w,h),(-w,h)]] for k in (-d,d)],bev,False)
def tube(col,p,q,r,r2=None,n=14,name='Piston'):
    a=V(p);b=V(q);v=(b-a).normalized();u=v.orthogonal().normalized();w=v.cross(u)
    hull(name,col,[[o+s*(u*cos(i*2*pi/n)+w*sin(i*2*pi/n)) for i in range(n)] for o,s in [(a,r),(b,r2 or r)]])
def disk(c,x,y,z,r,d=.012,n=16):
    tube(c,(x,y,z),(x,y,z+d),r,n=n,name='Hub')
def bolt(x,y,z,r=.015):
    disk(H,x,y,z,r,.01,8);disk(S,x,y,z+.01,r*.56,.006,6)
def joint(x,y,z,r):
    for i,(c,s) in enumerate([(H,1),(A,.86),(S,.68),(B,.57),(A,.44),(H,.23)]):disk(c,x,y,z+i*.017,s*r,.023,24)
    for i in range(6):bolt(x+r*.763*cos(i*pi/3),y+r*.763*sin(i*pi/3),z+.037,.011)
def engine(x,y,z,r):
    for i,(c,d,f) in enumerate([(H,0,1),(A,.05,.97),(B,.10,1.04),(S,.14,.97),(B,.157,.82),(C,.164,.67),(W,.169,.48)]):
        disk(c,x,y,z+d,r*f,.054 if i<3 else .019,28)
    for k in range(16):
        a=k*pi/8
        box(S if k%2 else A,(x+.97*r*cos(a),y+.97*r*sin(a),z+.073),(.022,.034,.122),0,a,'Turbine fin')

# Half-body subassemblies are instanced across the sagittal plane.
pivot('core',(0,0,0));pivot('pack',(0,0,0),'core')
pivot('cap',(.60,.69,0),'core');pivot('shoulder',(.60,.69,0),'core');pivot('glove',(0,-.54,0),'shoulder')
pivot('thigh',(.238,-.29,0),'core');pivot('boot',(0,-.71,0),'thigh',-.82)
use('core')
shell('Thoracic frame',B,[(.04,0,0,.245,.21),(.36,0,0,.479,.316),(.72,0,0,.58,.32),(.9,0,0,.34,.276)])
shell('Scarlet cuirass',R,[(.15,0,-.06,.313,.248),(.42,0,-.07,.509,.307),(.72,0,-.065,.578,.349),(.861,0,-.044,.476,.316),(.93,0,-.035,.274,.24)])
shell('Yoke seam',H,[(.64,0,.024,.59,.342,.065),(.847,0,.02,.514,.294),(.946,0,0,.298,.251)])
shell('Floating dorsal pauldron',R,[(.675,0,.038,.594,.345,.065),(.806,0,.035,.559,.33,.03),(.908,0,.009,.433,.287),(.956,0,0,.275,.248)],.74,.012)
for i in range(6):
    y=.177-i*.066
    tube(A if i%2 else B,(0,y,0),(0,y-.06,0),.253-i*.006,.244-i*.005,24)
# Sweep the back cover and its inset bands over one shared surface.
# v follows the arch across the shoulders, u follows the spine.
def fairing(u,v,offset=0):
    a=v*1.84
    t=sin(pi*u)
    x=(.395+.135*t+.021*u+offset)*sin(a)
    y=.178+.742*u-(.054+.122*t)*(1-cos(a))
    z=.206+(.279+.117*t-.056*u+offset)*cos(a)
    return x,y,z
def plate(name,c,lo,hi,off):
    rows=[]
    for i in range(10):
        a=lo+(hi-lo)*i/9
        front=[fairing(a,k/32,off) for k in range(-32,33)]
        back=[fairing(a,k/32,off-.022) for k in range(32,-33,-1)]
        rows.append(front+back)
    hull(name,c,rows,.002)
plate('Exhaust lip',D,.012,.194,.008)
plate('Exhaust reveal',H,.19,.231,-.002)
plate('Spinal shell',R,.225,.736,.011)
plate('Pauldron reveal',B,.728,.808,-.004)
plate('Swept shoulder yoke',R,.80,.998,.024)
inlay('Forged outer edge',H,[fairing(.231,k/32,.014) for k in range(-30,31)],.009)
inlay('Copper return',0xf49b68,[fairing(.243,k/32,.018) for k in range(-28,29)],.005)
for side in (-1,1):
    inlay('Side panel',D,[fairing(.258+i*.022,side*(.389+.002*i),.014) for i in range(21)],.008)
    for u,v in ((.458,.311),(.882,.439)):
        x,y,z=fairing(u,v*side,.023)
        bolt(x,y,z,.02)
shell('Waist seal',H,[(-.151,0,.02,.179,.149),(.134,0,.057,.205,.166),(.225,0,.054,.286,.193)],.69)
for i in range(4):
    box(A,(0,.115-i*.064,.214),(.277,.033,.07),.007)
shell('Pelvis',D,[(-.405,0,0,.25,.201),(-.274,0,0,.362,.252),(-.172,0,0,.312,.218)],.62,.018)
box(B,(0,-.24,.243),(.275,.17,.083),.02)
for i in range(3):box(S,(0,-.199-i*.04,.289),(.193,.013,.013))
for c,y,r in [(B,.924,.254),(S,.973,.205),(H,1,.231)]:
    tube(c,(0,y,0),(0,y+.06,0),r,n=32)
shell('Visor',H,[(1.01,0,-.086,.181,.211),(1.116,0,-.088,.298,.304),(1.258,0,-.095,.276,.299),(1.346,0,-.09,.221,.221)])
shell('Crown',R,[(1.136,0,-.07,.299,.3,.058),(1.288,0,-.076,.295,.308,.02),(1.39,0,-.067,.263,.272),(1.482,0,-.061,.174,.177),(1.51,0,-.057,.071,.076)],.91,.009,32)
shell('Helmet rim',H,[(1.123,0,-.071,.303,.304,.058),(1.153,0,-.071,.301,.306,.052)],.92,.004,32)
shell('Nape',D,[(1.027,0,.061,.162,.101),(1.108,0,.068,.245,.15),(1.158,0,.078,.26,.151)],.59)
box(B,(0,1.261,.233),(.099,.043,.014),.006)

use('pack')
tube(B,(.268,1.169,-.074),(.316,1.169,-.074),.122,n=24)
tube(R,(.315,1.169,-.074),(.339,1.169,-.074),.091,n=24)
tube(A,(.336,1.169,-.074),(.347,1.169,-.074),.058,n=24)
# Pinstripes on the helmet and a split signal light on each cheek
inlay('Helmet cut line',B,[(.125,1.217,.211),(.121,1.273,.213),(.115,1.344,.202),(.106,1.397,.179),(.098,1.447,.142),(.082,1.492,.056)],.005)

box(Y,(.161,1.105,.197),(.042,.022,.017))

tube(S,(.182,-.14,.16),(.303,.282,.195),.036)
tube(B,(.235,-.139,.13),(.364,.271,.133),.04)
shell('Hip guard',R,[(-.416,.318,.024,.092,.134),(-.283,.314,.03,.138,.182),(-.142,.303,.014,.111,.169)],.67)
shell('Undertray',B,[(.11,.208,.192,.123,.124),(.29,.224,.205,.197,.178),(.562,.231,.185,.228,.202),(.782,.255,.133,.131,.123)],.83)
# A vent pod leans inboard and follows the curvature of the rib cage.
def badge(name,col,cx,cy,cz,w,h,d,bevel):
    x,y,z=cx,cy,cz
    rings=[]
    for depth in (-d/2,d/2):
        ring=[]
        for a,b in ((-w/2,-h/2),(w/2,-h/2),(w/2,h/2),(-w/2,h/2)):
            q=a*cos(.38)+b*sin(.38)
            ring.append((x+.77*q+.638*depth,y+b*cos(.38)-a*sin(.38),z+.77*depth-.638*q))
        rings.append(ring)
    hull(name,col,rings,bevel,False)
badge('Vent gasket',B,.372,.371,.431,.344,.186,.112,.016)
badge('Vent fairing',D,.389,.374,.453,.318,.16,.113,.016)
badge('Intake',H,.438,.36,.484,.072,.114,.026,.006)
bolt(.377,.407,.523,.02)
engine(.229,.22,.392,.151)
use('shoulder')
tube(H,(0,.112,0),(0,-.186,0),.222,.184,24)
use('cap')
shell('Shoulder gasket',B,[(-.155,.034,0,.278,.251,.009),(.046,.051,0,.32,.303),(.212,.035,0,.215,.201)])
shell('Shoulder shell',R,[(-.075,.053,0,.329,.293,-.023),(.073,.051,0,.341,.309),(.204,.039,-.003,.295,.26),(.284,.018,0,.197,.173),(.317,-.006,0,.107,.099),(.328,-.006,0,.031,.028)],.91,.011)
inlay('Shoulder hem',H,[(.053+.33*cos(i*pi/32),-.074-.022*sin(i*pi/32),.298*sin(i*pi/32)) for i in range(33)],.012)
inlay('Shoulder panel',D,[(.188,.267,.121),(.222,.222,.193),(.257,.162,.223),(.295,.102,.216),(.319,-.022,.181)],.007)
for x in (-.093,.185):bolt(x,-.01,.285,.021)
box(W,(.048,.086,.307),(.106,.017,.009))
box(W,(.014,.118,.305),(.042,.014,.009))
box(W,(.084,.053,.306),(.033,.012,.015))
bolt(.034,.193,.263,.014)
use('shoulder')
tube(B,(0,-.165,0),(0,-.55,0),.138,.117)
for side in [-1,1]:
    tube(S,(side*.087,-.15,.111),(side*.066,-.45,.096),.032)
    tube(A,(side*.087,-.179,.111),(side*.078,-.331,.103),.046)
for y in (-.197,-.405):tube(A,(0,y,0),(0,y-.054,0),.164,.155,18)
disk(H,0,-.539,-.155,.166,.31,24)
joint(0,-.541,.141,.131)
use('glove')
shell('Forearm chassis',B,[(-.6,0,0,.111,.114),(-.165,0,0,.186,.178),(-.079,0,0,.147,.141)])
shell('Vambrace',R,[(-.484,0,0,.142,.147),(-.316,.014,0,.182,.176),(-.157,.025,.013,.222,.204),(-.061,.046,.004,.182,.138,-.027)],.67)
shell('Carpal ridge',D,[(-.436,0,.126,.054,.028),(-.224,.01,.168,.104,.057),(-.14,.014,.184,.096,.044)],.55)
disk(B,.013,-.211,.207,.068,.023);disk(A,.013,-.211,.23,.045);disk(C,.013,-.211,.243,.029)
for y,c,r in [(-.456,H,.156),(-.49,S,.154),(-.532,B,.128)]:tube(c,(0,y,0),(0,y-.047,0),r,n=18)
box(B,(0,-.68,0),(.253,.247,.238),.046)
box(R,(.082,-.679,.078),(.137,.224,.144),.027)
for j in range(4):
    y=-.596-j*.06
    box(A,(-.054,y,.112),(.151,.053,.099),.012)
    box(B,(-.132,y,.049),(.069,.056,.124),.01)
box(A,(.072,-.618,-.125),(.104,.212,.091),.021,.34)
use('thigh')
shell('Femur',B,[(-.69,0,0,.131,.142),(-.393,0,.014,.202,.202),(-.104,0,0,.21,.21),(.019,0,0,.157,.162)])
shell('Thigh fairing',R,[(-.552,.064,-.019,.147,.164),(-.431,.068,0,.217,.207),(-.253,.074,0,.249,.253),(-.137,.067,0,.233,.243),(-.05,.048,0,.201,.208),(-.021,.021,0,.106,.114)],.94,.012)
shell('Hip bearing',B,[(-.065,.012,0,.175,.17),(-.03,.01,0,.172,.172),(.03,.01,0,.137,.137)],.91)

inlay('Thigh rim',B,[(.071+.23*cos(i*pi/32),-.125+.015*cos(i*pi/32),.24*sin(i*pi/32)) for i in range(33)],.009)
shell('Split rear plate',D,[(-.463,.097,.098,.062,.062),(-.28,.113,.145,.136,.106),(-.139,.128,.129,.119,.108)],.63)
joint(.146,-.243,.212,.099)
for s in [-1,1]:
    tube(A,(s*.081,-.393,.092),(s*.081,-.687,.098),.039)
    tube(S,(s*.081,-.478,.092),(s*.081,-.61,.098),.042)
disk(H,0,-.71,-.117,.162,.233,24)
joint(0,-.71,.111,.137)
use('boot')
shell('Greave',R,[(-.712,0,0,.126,.123),(-.537,0,0,.144,.153),(-.242,.019,-.03,.204,.208),(-.081,.02,-.047,.177,.161)],.75)
shell('Rear greave',A,[(-.647,0,.077,.067,.087),(-.361,.007,.105,.128,.134),(-.222,.012,.106,.14,.112),(-.148,.01,.075,.119,.074)],.76)
for k in range(4):box(H,(0,-.303-k*.041,.236-k*.006),(.13,.022,.013))
for x in (-.107,.107):tube(S,(x,-.245,.139),(x*.72,-.607,.103),.021)
tube(B,(0,-.647,0),(0,-.816,0),.161,.131,18)
shell('Tread chassis',H,[(-1.024,0,-.099,.164,.316),(-.976,0,-.099,.193,.34),(-.91,0,-.098,.189,.321)],.43,.006)
shell('Boot fairing',R,[(-.951,0,-.097,.185,.324),(-.859,0,-.079,.189,.321),(-.788,0,-.039,.179,.249),(-.73,0,-.011,.149,.167)],.58,.01)
for i in range(7):
    for k in (-1,1):box(A,(.081*k,-1.031,-.343+i*.08),(.141,.025,.051),.006)
for k in (-1,1):
    box(D,(.157*k,-.986,-.256),(.039,.116,.316),.008)
    bolt(k*.144,-.938,.198,.017)
engine(0,-.862,.179,.157)
# Export custom indexed vertex streams with baked local occlusion.
def game(v):
    return (v.x,v.z,-v.y)
out=bytearray()
meta={}
for name,objects in parts.items():
    coords=[];tris=[]
    for m,c in objects:
        start=len(coords)
        coords.extend(v.co.copy() for v in m.vertices)
        tris.extend(tuple(i+start for i in t.vertices) for t in m.loop_triangles)
    bvh=BVHTree.FromPolygons(coords,tris,all_triangles=True)
    verts={};indices=[]
    for m,col in objects:
        ns=m.corner_normals
        for tri in m.loop_triangles:
            for li in tri.loops:
                co=m.vertices[m.loops[li].vertex_index].co
                norm=ns[li].vector
                key=struct.pack('<hhhbbbBBB',*[round(x*14000) for x in game(co)],*[round(x*127) for x in game(norm)],col>>16,(col>>8)&255,col&255)
                if key not in verts:
                    ao=0.
                    if col!=C:
                        u=norm.orthogonal().normalized();v=norm.cross(u)
                        for i in range(18):
                            r=sqrt((i+.5)/18)
                            d=norm*sqrt(1-r*r)+(u*sin(i*2.4)+v*cos(i*2.4))*r
                            hit=bvh.ray_cast(co+.002*norm,d,.19)[3]
                            if hit is not None:ao+=1.-hit/.19
                    out.extend(key);out.append(round(255*(1.-ao*.036)))
                    verts[key]=len(verts)
                indices.append(verts[key])
    assert len(verts)<65536
    meta[name]=[len(verts),len(indices)]
    out.extend(struct.pack('<%dH'%len(indices),*indices))
print('Sections:',meta, 'bytes',len(out))
with open(os.path.join(root,'saber.bin'),'wb') as f:f.write(out)
with open(os.path.join(root,'saber.json'),'w') as f:json.dump(meta,f)
for name in ('pack','cap','shoulder','thigh'):
    def reflect(ob,parent):
        new=ob.copy();scene.collection.objects.link(new);new.parent=parent
        if ob==parents[name]:
            new.location.x*=-1;new.scale.x=-1
        for child in ob.children:reflect(child,new)
    reflect(parents[name],parents['core'])
scene.tool_settings.transform_pivot_point='INDIVIDUAL_ORIGINS'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(root,'Saber.blend'),compress=True)
