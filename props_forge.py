"""Build high-detail hard-surface game props (Hunter Drone, Supply Pod, Phase Blade Hilt) in Blender.
Run in background with --factory-startup. Outputs Props.blend, props.bin, and props.json."""
import bpy, bmesh, math, struct, os, json
from math import sin, cos, pi, sqrt
from mathutils import Vector as V, Matrix as M
from mathutils.bvhtree import BVHTree

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
root = os.path.dirname(os.path.abspath(__file__))

# Palette aligned with ink.js STYLE==5 comic clearcoat shader
# C (0x50ffff): self-lit cyan plasma; E (0xff1838): self-lit crimson visor
R = 0xd01c32  # hero crimson accent
D = 0xa8182c  # deep crimson
B = 0x181c2c  # dark ink chassis
A = 0x3b4258  # gunmetal armor
S = 0x8a9bb0  # brushed steel
W = 0xf5ecd8  # warm highlight
Y = 0xffb524  # wasp gold-amber
G = 0xd47d14  # deep ochre-gold
C = 0x50ffff  # glowing cyan core (self-lit)
E = 0xff1838  # glowing crimson optics (self-lit)
H = 0x0d111d  # deep recess / seam

SCALE = 6000  # int16 quantization: covers +/-5.46m at 0.167mm precision
parts = {}
palette = {}
parents = {}
part = None

def axis(v):
    return V((v[0], -v[2], v[1]))

def pivot(name, pos=(0, 0, 0)):
    ob = bpy.data.objects.new(name, None)
    ob.empty_display_type = 'PLAIN_AXES'
    ob.empty_display_size = 0.25
    scene.collection.objects.link(ob)
    ob.location = axis(pos)
    parents[name] = ob
    return ob

def use(name):
    global part
    part = name
    parts[name] = []

def piece(name, col, verts, faces, bev=0.0, smooth=False, xform=None):
    mesh = bpy.data.meshes.new(name)
    pts = [axis(v) for v in verts]
    if xform is not None:
        pts = [xform @ p for p in pts]
    mesh.from_pydata(pts, [], faces)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    if bev:
        edges = [e for e in bm.edges if e.calc_face_angle(0) > 0.52]
        if edges:
            bmesh.ops.bevel(bm, geom=edges, offset=bev, segments=2, affect='EDGES', clamp_overlap=True)
    for f in bm.faces:
        f.smooth = smooth or bool(bev)
    for e in bm.edges:
        e.smooth = e.calc_face_angle(0) < 0.90
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    if col not in palette:
        m = bpy.data.materials.new('mat_%06x' % col)
        m.diffuse_color = tuple((((col >> k) & 255) / 255) ** 2.2 for k in (16, 8, 0)) + (1,)
        palette[col] = m
    mesh.materials.append(palette[col])
    ob = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(ob)
    ob.parent = parents[part]
    parts[part].append((mesh, col))

def hull(name, col, rings, bev=0.0, smooth=True, xform=None):
    n = len(rings[0])
    end = (len(rings) - 1) * n
    faces = [list(range(n))[::-1], list(range(end, end + n))]
    for j in range(0, end, n):
        for k in range(n):
            i = j + k
            l = j + (k + 1) % n
            faces.append((i, l, l + n, i + n))
    piece(name, col, sum(rings, []), faces, bev, smooth, xform)

def loft_z(name, col, profile, ex=0.76, bev=0.012, n=24, xform=None):
    """Hermite-lofted shell along the game Z axis: rows are (z, x, y, rx, ry[, tilt])."""
    def p(x):
        return math.copysign(abs(x) ** ex, x)
    knots = [row if len(row) == 6 else (*row, 0.0) for row in profile]
    def tangent(i, k):
        a, b = knots[max(0, i - 1)], knots[min(i + 1, len(knots) - 1)]
        dz = b[0] - a[0]
        return (b[k] - a[k]) / dz if abs(dz) > 1e-6 else 0.0
    def sample(i, u):
        a, b = knots[i], knots[i + 1]
        h = b[0] - a[0]
        return [
            a[k] + (b[k] - a[k]) * u * u * (3 - 2 * u) + h * u * (1 - u) * ((1 - u) * tangent(i, k) - u * tangent(i + 1, k))
            for k in range(6)
        ]
    segs = 3 if col in (Y, G, R, A) else 2
    rows = [sample(i, j / segs) for i in range(len(knots) - 1) for j in range(segs)] + [knots[-1]]
    rings = []
    for z, x, y, rx, ry, tilt in rows:
        rings.append([
            (x + rx * p(cos(a * 2 * pi / n)), y + ry * p(sin(a * 2 * pi / n)), z + tilt * p(sin(a * 2 * pi / n)))
            for a in range(n)
        ])
    hull(name, col, rings, bev, True, xform)

def loft_y(name, col, profile, ex=0.78, bev=0.008, n=24, xform=None):
    """Hermite-lofted shell along the game Y axis: rows are (y, x, z, rx, rz[, slope])."""
    def p(x):
        return math.copysign(abs(x) ** ex, x)
    knots = [row if len(row) == 6 else (*row, 0.0) for row in profile]
    def tangent(i, k):
        a, b = knots[max(0, i - 1)], knots[min(i + 1, len(knots) - 1)]
        dy = b[0] - a[0]
        return (b[k] - a[k]) / dy if abs(dy) > 1e-6 else 0.0
    def sample(i, u):
        a, b = knots[i], knots[i + 1]
        h = b[0] - a[0]
        return [
            a[k] + (b[k] - a[k]) * u * u * (3 - 2 * u) + h * u * (1 - u) * ((1 - u) * tangent(i, k) - u * tangent(i + 1, k))
            for k in range(6)
        ]
    segs = 3 if col in (Y, G, R, A) else 2
    rows = [sample(i, j / segs) for i in range(len(knots) - 1) for j in range(segs)] + [knots[-1]]
    rings = []
    for y, x, z, rx, rz, slope in rows:
        rings.append([
            (x + rx * p(cos(a * 2 * pi / n)), y + slope * p(sin(a * 2 * pi / n)), z + rz * p(sin(a * 2 * pi / n)))
            for a in range(n)
        ])
    hull(name, col, rings, bev, True, xform)

def box(col, pos, dims, bev=0.0, rot=(0, 0, 0), name='Panel', xform=None):
    x, y, z = pos
    w, h, d = [a * 0.5 for a in dims]
    rx, ry, rz = rot
    # Euler XYZ rotation in game coords
    cx, sx = cos(rx), sin(rx)
    cy, sy = cos(ry), sin(ry)
    cz, sz = cos(rz), sin(rz)
    def tf(u, v, k):
        # X
        v1, k1 = v * cx - k * sx, v * sx + k * cx
        # Y
        u2, k2 = u * cy + k1 * sy, -u * sy + k1 * cy
        # Z
        u3, v3 = u2 * cz - v1 * sz, u2 * sz + v1 * cz
        return (x + u3, y + v3, z + k2)
    rings = [[tf(u, v, k) for u, v in [(-w, -h), (w, -h), (w, h), (-w, h)]] for k in (-d, d)]
    hull(name, col, rings, bev, False, xform)

def tube(col, p, q, r, r2=None, n=16, name='Tube', bev=0.0, xform=None):
    a, b = V(p), V(q)
    v = (b - a).normalized()
    u = v.orthogonal().normalized()
    w = v.cross(u)
    r2 = r if r2 is None else r2
    hull(name, col, [[o + s * (u * cos(i * 2 * pi / n) + w * sin(i * 2 * pi / n)) for i in range(n)] for o, s in [(a, r), (b, r2)]], bev, True, xform)

def bolt(p, normal_dir, r=0.032, col_ring=H, col_cap=S):
    a = V(p)
    n = V(normal_dir).normalized()
    tube(col_ring, a, a + n * (r * 0.65), r, r * 0.92, 8, 'BoltRing')
    tube(col_cap, a + n * (r * 0.55), a + n * (r * 1.05), r * 0.56, r * 0.56, 6, 'BoltCap')

def inlay(name, col, pts, radius):
    P = list(map(V, pts))
    rings = []
    for i, o in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(0, i - 1)]).normalized()
        ref = V((0, 1, 0)) if abs(t.y) < 0.9 else V((1, 0, 0))
        x = t.cross(ref).normalized()
        y = t.cross(x)
        rings.append([o + radius * (x * cos(a * pi / 4) + y * sin(a * pi / 4)) for a in range(8)])
    hull(name, col, rings, 0.0, True)


# ==============================================================================
# 1. HUNTER DRONE (猎蜂 · Wasp Interceptor)
#    Fits inside collision.js droneHull:
#      hull: [-0.59, 0.09, 0]..[0.59, 0.09, 0] r=0.98
#      wings: [-2, 0, 0]..[2, 0, 0] r=0.36
#      engines: [+-1.77, -0.46, 0]..[+-2.21, 0.72, 0] r=0.49
#    Local +Z faces the player (via f.o.lookAt(pos)).
# ==============================================================================
pivot('drone')
use('drone')

# Lower armored chassis / belly core
loft_z('DroneChassis', B, [
    (-1.05, 0, -0.04, 0.34, 0.24),
    (-0.62, 0, -0.10, 0.98, 0.54),
    ( 0.00, 0, -0.06, 1.38, 0.74),
    ( 0.65, 0, -0.04, 1.12, 0.62),
    ( 1.06, 0,  0.02, 0.58, 0.36),
], ex=0.68, bev=0.02, n=20)

# Ventral keel fin & sensor pod
box(A, (0, -0.72, 0.04), (0.58, 0.24, 1.24), 0.03, name='VentralKeel')
box(H, (0, -0.82, 0.16), (0.34, 0.10, 0.86), 0.015, name='KeelVent')
tube(S, (0, -0.76, -0.62), (0, -0.66, -1.04), 0.16, 0.10, 12, 'RearExhaustPipe')
tube(C, (0, -0.66, -1.02), (0, -0.64, -1.08), 0.09, 0.06, 12, 'RearExhaustCore')

# Sculpted Golden-Amber Wasp Carapace (dorsal armor plates)
loft_z('DroneCarapace', Y, [
    (-1.02, 0, 0.20, 0.44, 0.22, -0.06),
    (-0.48, 0, 0.36, 1.12, 0.52, -0.05),
    ( 0.05, 0, 0.42, 1.38, 0.64,  0.00),
    ( 0.58, 0, 0.36, 1.18, 0.54,  0.06),
    ( 1.04, 0, 0.24, 0.68, 0.28,  0.08),
], ex=0.62, bev=0.022, n=22)

# Stepped rear abdomen armor segment (wasp stripe)
loft_z('DroneRearPlate', G, [
    (-1.12, 0, 0.10, 0.28, 0.16),
    (-0.82, 0, 0.24, 0.82, 0.40),
    (-0.42, 0, 0.32, 1.18, 0.50),
], ex=0.65, bev=0.018, n=18)

# Dark ink seam band separating front/rear carapace
loft_z('DroneSeamBand', H, [
    (-0.46, 0, 0.34, 1.21, 0.53),
    (-0.32, 0, 0.37, 1.29, 0.57),
], ex=0.64, bev=0.006, n=20)

# Dorsal armored spine ridge & twin cooling louvers
box(A, (0, 0.94, -0.06), (0.46, 0.22, 1.32), 0.03, (-0.08, 0, 0), 'DorsalSpine')
box(H, (0, 1.04, -0.10), (0.30, 0.08, 1.02), 0.01, (-0.08, 0, 0), 'SpineSlot')
for k in range(5):
    box(S, (0, 1.03 - k * 0.015, 0.26 - k * 0.19), (0.28, 0.055, 0.08), 0.008, (-0.25, 0, 0), 'DorsalLouver')

# Forward predator brow cowl & recessed glowing crimson visor (+Z)
loft_z('DroneHeadCowl', B, [
    (0.62, 0, 0.08, 0.94, 0.49),
    (0.92, 0, 0.10, 0.84, 0.44),
    (1.16, 0, 0.13, 0.62, 0.28),
], ex=0.58, bev=0.018, n=18)

# Armored visor brow hood (gold accent)
box(Y, (0, 0.34, 1.06), (0.98, 0.15, 0.38), 0.025, (0.24, 0, 0), 'VisorBrow')
box(H, (0, 0.12, 1.13), (0.92, 0.26, 0.14), 0.015, (0.08, 0, 0), 'VisorRecess')
# Glowing crimson predator eye bar (self-lit E)
box(E, (0, 0.12, 1.20), (0.76, 0.14, 0.08), 0.018, (0.06, 0, 0), 'VisorCore')
# Center optic bridge dividing the visor into menacing twin eyes
box(H, (0, 0.13, 1.24), (0.11, 0.20, 0.06), 0.01, (0.06, 0, 0), 'VisorBridge')
# Chin armor plate
box(A, (0, -0.14, 1.05), (0.72, 0.18, 0.34), 0.025, (-0.20, 0, 0), 'ChinGuard')

# Dorsal panel inlays & rivets
for s in (-1, 1):
    inlay('CarapaceSeam', H, [
        (s * 0.46, 0.92,  0.48),
        (s * 0.72, 0.84,  0.12),
        (s * 0.78, 0.72, -0.35),
        (s * 0.56, 0.55, -0.78),
    ], 0.018)
    bolt((s * 0.62, 0.85, 0.32), (s * 0.35, 0.9, 0.2), 0.036)
    bolt((s * 0.74, 0.76, -0.14), (s * 0.45, 0.88, 0.0), 0.036)
    # Swept dorsal telemetry antennas
    tube(H, (s * 0.28, 0.98, -0.45), (s * 0.46, 1.38, -0.96), 0.032, 0.012, 8, 'Antenna')
    # Cheek sensor intakes
    box(H, (s * 0.68, 0.06, 0.88), (0.24, 0.22, 0.28), 0.015, (0, s * 0.35, 0), 'CheekIntake')
    box(S, (s * 0.72, 0.06, 0.92), (0.14, 0.14, 0.06), 0.01, (0, s * 0.35, 0), 'CheekLens')

    # Swept Armored Wing Pylons (connecting fuselage to nacelles)
    box(B, (s * 1.48, 0.06, 0.00), (1.16, 0.28, 0.68), 0.028, (0, 0, s * 0.08), 'WingSpar')
    box(A, (s * 1.44, 0.21, 0.04), (1.02, 0.12, 0.48), 0.02, (0, 0, s * 0.08), 'WingUpperPlate')
    box(Y, (s * 1.42, 0.28, 0.06), (0.72, 0.07, 0.34), 0.015, (0, 0, s * 0.08), 'WingTrim')
    # Wing root mechanical joint & hydraulic strut
    tube(S, (s * 0.98, -0.18, 0.12), (s * 1.72, -0.24, 0.08), 0.055, 0.045, 10, 'WingStrut')
    tube(H, (s * 1.18, 0.06, 0.36), (s * 1.18, 0.06, -0.36), 0.16, 0.16, 14, 'WingHinge')
    tube(S, (s * 1.18, 0.06, 0.38), (s * 1.18, 0.06, -0.38), 0.09, 0.09, 12, 'WingHingePin')

    # Twin Vectored Thruster Nacelles (angled to match droneHull engine capsules)
    # Engine capsule goes from (s*1.77, -0.46, 0) to (s*2.21, 0.72, 0) -> center (s*1.99, 0.13, 0), tilt -s*0.36
    tilt = -s * 0.36
    nx, ny = s * 1.99, 0.14
    # Main armored cowling
    box(Y, (nx, ny, 0.00), (0.64, 1.68, 1.12), 0.06, (0, 0, tilt), 'NacelleShell')
    box(G, (nx + s * 0.08, ny - 0.18, -0.04), (0.56, 1.24, 0.96), 0.04, (0, 0, tilt), 'NacelleLower')
    box(B, (nx - s * 0.14, ny, 0.00), (0.38, 1.56, 0.88), 0.03, (0, 0, tilt), 'NacelleInner')
    # Intake grille & cowl rim at top-front of nacelle
    ux, uy = sin(tilt), cos(tilt)
    top_x, top_y = nx - ux * 0.82, ny + uy * 0.82
    bot_x, bot_y = nx + ux * 0.82, ny - uy * 0.82
    box(H, (top_x, top_y, 0.00), (0.52, 0.22, 0.94), 0.02, (0, 0, tilt), 'NacelleIntake')
    box(S, (top_x - ux * 0.08, top_y + uy * 0.08, 0.00), (0.58, 0.10, 1.02), 0.02, (0, 0, tilt), 'NacelleIntakeRim')
    # Exhaust nozzle & glowing cyan thruster ring at bottom of nacelle
    box(H, (bot_x, bot_y, 0.00), (0.50, 0.28, 0.84), 0.02, (0, 0, tilt), 'NacelleNozzle')
    box(S, (bot_x + ux * 0.12, bot_y - uy * 0.12, 0.00), (0.44, 0.10, 0.76), 0.015, (0, 0, tilt), 'NacelleNozzleRim')
    box(C, (bot_x + ux * 0.16, bot_y - uy * 0.16, 0.00), (0.32, 0.06, 0.62), 0.01, (0, 0, tilt), 'NacelleGlow')
    # Outer vertical stabilizer winglet + glowing navigation tip
    box(A, (nx + s * 0.36, ny + 0.10, -0.14), (0.12, 1.44, 0.72), 0.02, (0, 0, tilt - s * 0.10), 'Winglet')
    box(E, (nx + s * 0.40, ny + 0.62, 0.16), (0.08, 0.24, 0.10), 0.01, (0, 0, tilt), 'NavBeacon')

    # Under-slung Twin Rotary Pulse Cannons (x = s*0.86, y = -0.48, z = 0.63)
    gx, gy = s * 0.86, -0.48
    box(B, (gx, gy + 0.12, 0.26), (0.34, 0.30, 0.66), 0.025, name='GunMount')
    tube(A, (gx, gy, 0.12), (gx, gy, 0.82), 0.22, 0.20, 14, 'GunShroud', 0.012)
    tube(H, (gx, gy, 0.80), (gx, gy, 0.96), 0.21, 0.18, 14, 'GunCollar')
    # Tri-barrel rotary cluster
    for k in range(3):
        ang = k * 2 * pi / 3 + pi / 6
        bx, by = gx + 0.085 * cos(ang), gy + 0.085 * sin(ang)
        tube(S, (bx, by, 0.84), (bx, by, 1.38), 0.048, 0.042, 10, 'GunBarrel')
    tube(H, (gx, gy, 1.24), (gx, gy, 1.32), 0.16, 0.16, 12, 'BarrelClamp')
    tube(E, (gx, gy, 1.36), (gx, gy, 1.41), 0.075, 0.055, 10, 'MuzzleGlow')


# ==============================================================================
# 2. SUPPLY POD (补给舱 · Orbital Resupply Canister)
#    Height ~1.72m, Radius ~0.72m (centered at origin)
# ==============================================================================
pivot('pod')
use('pod')

# Central glowing cyan plasma core + bright inner rings
loft_y('PodCore', C, [
    (-0.56, 0, 0, 0.44, 0.44),
    (-0.42, 0, 0, 0.50, 0.50),
    ( 0.00, 0, 0, 0.52, 0.52),
    ( 0.42, 0, 0, 0.50, 0.50),
    ( 0.56, 0, 0, 0.44, 0.44),
], ex=0.92, bev=0.005, n=16)

# Containment rings around the plasma core
for y in (-0.30, 0.0, 0.30):
    tube(H, (0, y - 0.055, 0), (0, y + 0.055, 0), 0.555, 0.555, 16, 'CoreBand', 0.008)
    tube(S, (0, y - 0.025, 0), (0, y + 0.025, 0), 0.575, 0.575, 16, 'CoreRim')

# Upper & lower chamfered octagonal hazard end caps
for s in (-1, 1):
    loft_y('PodCap', Y, [
        (s * 0.48, 0, 0, 0.62, 0.62),
        (s * 0.64, 0, 0, 0.68, 0.68),
        (s * 0.78, 0, 0, 0.56, 0.56),
        (s * 0.84, 0, 0, 0.38, 0.38),
    ], ex=0.72, bev=0.018, n=16)
    tube(B, (0, s * 0.76, 0), (0, s * 0.89, 0), 0.34, 0.26, 12, 'PodDockRing', 0.012)
    tube(C, (0, s * 0.87, 0), (0, s * 0.91, 0), 0.16, 0.14, 12, 'PodBeacon')

# 4 heavy vertical armored exo-ribs + corner bumpers + lifting lugs
for k in range(4):
    a = k * pi / 2 + pi / 4
    ca, sa = cos(a), sin(a)
    box(B, (ca * 0.58, 0, sa * 0.58), (0.20, 1.34, 0.16), 0.02, (0, -a, 0), 'ExoRib')
    box(A, (ca * 0.64, 0, sa * 0.64), (0.12, 1.06, 0.10), 0.015, (0, -a, 0), 'ExoRibArmor')
    for s in (-1, 1):
        box(G, (ca * 0.63, s * 0.56, sa * 0.63), (0.24, 0.22, 0.22), 0.022, (0, -a, 0), 'CapBumper')
        bolt((ca * 0.69, s * 0.32, sa * 0.69), (ca, 0, sa), 0.032)


# ==============================================================================
# 3. PHASE BLADE HILT (相位光刃剑柄 · Emitter & Guard)
#    Mounted on sword group at elbows[1] (0, -0.68, 0), blade extends toward -Y.
#    Origin is hilt pivot; grip around y in [-0.45..0.15], emitter at y ~ -0.45..-0.68
# ==============================================================================
pivot('hilt')
use('hilt')

# Fluted dark-carbon grip shaft
loft_y('BladeGrip', H, [
    (-0.56, 0, 0, 0.095, 0.078),
    (-0.22, 0, 0, 0.088, 0.072),
    ( 0.14, 0, 0, 0.084, 0.068),
    ( 0.34, 0, 0, 0.102, 0.082),
], ex=0.72, bev=0.008, n=16)

# Grip ribs & pommel cap
for k in range(5):
    y = 0.22 - k * 0.095
    box(A, (0, y, 0), (0.20, 0.042, 0.165), 0.008, name='GripRib')
box(B, (0, 0.37, 0), (0.22, 0.10, 0.19), 0.018, name='Pommel')
box(C, (0, 0.42, 0), (0.12, 0.04, 0.10), 0.006, name='PommelCell')

# Swept armored crossguard / handguard (matches hero crimson + gunmetal)
box(B, (0, -0.22, 0), (0.34, 0.18, 0.24), 0.025, name='GuardCore')
box(R, (0, -0.24, 0), (0.38, 0.12, 0.20), 0.02, name='GuardPlate')
for s in (-1, 1):
    # Swept forward emitter fins flanking the blade root
    box(A, (s * 0.18, -0.44, 0), (0.09, 0.38, 0.18), 0.016, (0, 0, -s * 0.18), 'EmitterFin')
    box(S, (s * 0.22, -0.50, 0), (0.05, 0.26, 0.12), 0.01, (0, 0, -s * 0.18), 'EmitterTrim')
    # Glowing cyan plasma capacitor vents
    box(C, (s * 0.13, -0.34, 0), (0.04, 0.18, 0.14), 0.006, (0, 0, -s * 0.12), 'PlasmaVent')

# Emitter throat nozzle
tube(H, (0, -0.30, 0), (0, -0.58, 0), 0.13, 0.105, 16, 'EmitterThroat', 0.01)
tube(C, (0, -0.55, 0), (0, -0.62, 0), 0.095, 0.08, 16, 'EmitterRing')


# ==============================================================================
# Export indexed binary vertex stream with 18-ray BVH baked local AO
# ==============================================================================
def game(v):
    return (v.x, v.z, -v.y)

out = bytearray()
meta = {}
for name, objects in parts.items():
    coords = []
    tris = []
    for m, _ in objects:
        start = len(coords)
        coords.extend(v.co.copy() for v in m.vertices)
        tris.extend(tuple(i + start for i in t.vertices) for t in m.loop_triangles)
    bvh = BVHTree.FromPolygons(coords, tris, all_triangles=True)
    verts = {}
    indices = []
    for m, col in objects:
        ns = m.corner_normals
        for tri in m.loop_triangles:
            for li in tri.loops:
                co = m.vertices[m.loops[li].vertex_index].co
                norm = ns[li].vector
                gx, gy, gz = game(co)
                nx, ny, nz = game(norm)
                key = struct.pack(
                    '<hhhbbbBBB',
                    max(-32767, min(32767, round(gx * SCALE))),
                    max(-32767, min(32767, round(gy * SCALE))),
                    max(-32767, min(32767, round(gz * SCALE))),
                    max(-127, min(127, round(nx * 127))),
                    max(-127, min(127, round(ny * 127))),
                    max(-127, min(127, round(nz * 127))),
                    col >> 16, (col >> 8) & 255, col & 255
                )
                if key not in verts:
                    ao = 0.0
                    if col not in (C, E):
                        u = norm.orthogonal().normalized()
                        v = norm.cross(u)
                        ray_len = 0.42 if name == 'drone' else 0.28
                        for i in range(18):
                            r = sqrt((i + 0.5) / 18)
                            d = norm * sqrt(1 - r * r) + (u * sin(i * 2.4) + v * cos(i * 2.4)) * r
                            hit = bvh.ray_cast(co + 0.003 * norm, d, ray_len)[3]
                            if hit is not None:
                                ao += 1.0 - hit / ray_len
                    out.extend(key)
                    out.append(max(95, round(255 * (1.0 - ao * 0.038))))
                    verts[key] = len(verts)
                indices.append(verts[key])
    assert len(verts) < 65536, f'{name} has {len(verts)} vertices (>65535)'
    meta[name] = [len(verts), len(indices)]
    out.extend(struct.pack('<%dH' % len(indices), *indices))

print('Props sections:', meta, 'bytes:', len(out))
with open(os.path.join(root, 'props.bin'), 'wb') as f:
    f.write(out)
with open(os.path.join(root, 'props.json'), 'w') as f:
    json.dump({'scale': SCALE, 'sections': meta}, f)

scene.tool_settings.transform_pivot_point = 'INDIVIDUAL_ORIGINS'
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(root, 'Props.blend'), compress=True)
